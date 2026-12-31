import "server-only";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { LONGUEUR } from "@/lib/anonymes";
import { ENQUETEURS_MAX, MINUTES } from "@/lib/enquete";
import { nettoyer } from "@/lib/noms";
import { Refus } from "@/lib/moteur";

const COOKIE = "poste";
const SANS_CACHE = { "Cache-Control": "no-store" };

export const lireJeton = async () => (await cookies()).get(COOKIE)?.value ?? null;
export async function poserJeton(jeton: string) {
  // Safari refuse un cookie « Secure » en http : seul le poste local est concerné.
  const secure = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(COOKIE, jeton, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 3 });
}

export const json = (corps: unknown, status = 200) => Response.json(corps, { status, headers: SANS_CACHE });

const siege = z.number().int().min(1).max(999);
const manche = z.number().int().min(1).max(5);
const vague = z.number().int().min(1).max(9999);
const partie = z.number().int().min(0).max(9999);
const reglages = z.object({ manches: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), nego: z.union([z.literal(30), z.literal(60), z.literal(90)]) });
const cartes = z.number().int().min(0).max(30);
const loup = z.object({
  mode: z.enum(["exact", "mystere"]),
  reserve: z.object({ loup: cartes, villageois: cartes, voyante: cartes, sorciere: cartes, chasseur: cartes, cupidon: cartes, salvateur: cartes, "petite-fille": cartes, "loup-noir": cartes.default(0), idiot: cartes.default(0) }),
  loups: z.object({ min: cartes, max: cartes }),
  debat: z.number().int().min(60).max(600).multipleOf(30),
  nuit: z.union([z.literal(15), z.literal(20), z.literal(30)]),
  reveler: z.boolean(),
  voix: z.enum(["tv", "hote"]),
});
const regle = z.object({ minutes: z.number().int().min(MINUTES.min).max(MINUTES.max), enqueteurs: z.array(siege).min(1).max(ENQUETEURS_MAX) });
const ab = z.enum(["A", "B"]);
const code = z.string().trim().toUpperCase().regex(/^[A-Z]{4}$/, "Le code fait 4 lettres.");
const nom = z.string().max(80).transform(nettoyer).pipe(z.string().min(1, "Écris ton prénom pour entrer.").max(36, "Ce nom est trop long."));

export const Code = code;
export const Creer = z.object({ id: z.uuid(), nom });
export const Rejoindre = z.object({ id: z.uuid(), nom, code });
export const Reprendre = z.object({ code, reprise: z.string().trim().toUpperCase().transform((r) => r.replace(/[\s-]/g, "")).pipe(z.string().regex(/^[A-Z0-9]{8}$/, "Le code de reprise fait 8 signes.")) });
export const ActionRecue = z.object({
  id: z.uuid(),
  action: z.discriminatedUnion("type", [
    z.object({ type: z.enum(["ouvrir", "clore", "rouvrir", "rejouer", "guichet", "quitter", "revenir", "resync", "zero", "retablir", "enveloppe", "minuit", "simuler", "mission"]) }),
    z.object({ type: z.literal("courrier"), mode: z.enum(["normal", "rare", "pause"]) }),
    z.object({ type: z.literal("arret"), heure: z.number().int().min(1).max(4).nullable() }),
    z.object({ type: z.literal("decacheter"), vague }),
    z.object({ type: z.literal("sceller"), vague, valeur: ab }),
    z.object({ type: z.literal("temoin"), mission: z.string().max(8), oui: z.boolean() }),
    z.object({ type: z.literal("trancher"), pacte: z.string().max(8), valeur: ab }),
    z.object({ type: z.literal("accuser"), siege }),
    z.object({ type: z.literal("lieu"), lieu: z.enum(["salon", "canape", "table", "cuisine", "couloir", "etage"]), ouvert: z.boolean() }),
    z.object({ type: z.literal("voter"), valeur: ab }),
    z.object({ type: z.literal("lancer"), partie, jeu: z.enum(["pov", "finale", "loup", "regle", "anonymes"]), reglages: reglages.optional(), loup: loup.optional(), regle: regle.optional() }),
    z.object({ type: z.literal("regle"), partie, n: z.number().int().min(0).max(9999), geste: z.enum(["ecrire", "entrer", "tenter", "renoncer", "trouve", "rate", "annuler", "reveler"]), texte: z.string().max(1000).optional() }),
    z.object({ type: z.literal("anonymes"), partie, n: z.number().int().min(0).max(9999), geste: z.enum(["sujets", "envoyer", "retirer", "voter", "suivante", "passer", "prolonger"]), cible: z.number().int().min(0).max(9999).optional(), sujet: z.number().int().min(0).max(99).optional(), texte: z.string().max(LONGUEUR * 5).optional() }),
    z.object({ type: z.literal("loup"), partie, n: z.number().int().min(0).max(9999), cible: siege.nullable(), geste: z.enum(["pret", "regarder", "viser", "devorer", "infecter", "sauver", "empoisonner", "tirer", "lier", "commencer", "prolonger", "voter", "designer", "egalite", "corriger", "voix", "repeter"]) }),
    z.object({ type: z.literal("essai"), ou: z.enum(["tv", "hote"]) }),
    z.object({ type: z.literal("simules"), combien: z.number().int().min(0).max(15) }),
    z.object({ type: z.literal("interrupteur"), oui: z.boolean(), jeu: z.enum(["anonymes"]).optional() }),
    z.object({ type: z.enum(["pause", "reprendre", "recommencer", "arreter", "annuler-points"]), partie }),
    z.object({ type: z.literal("annuler"), partie, reglages: z.boolean().optional() }),
    z.object({ type: z.literal("passer"), partie, instant: z.string().max(60) }),
    z.object({ type: z.enum(["retirer", "ramener", "confier", "code"]), siege }),
    z.object({ type: z.literal("renommer"), siege, nom }),
    z.object({ type: z.literal("corriger"), siege, points: z.number().int().min(-50).max(50) }),
    z.object({ type: z.literal("ecouter"), partie, manche, paire: z.number().int().min(0).max(7) }),
    z.object({ type: z.literal("choisir"), partie, manche, valeur: z.enum(["partage", "vol", "un-vol", "deux-vols"]) }),
  ]),
});

/** Corps validé, refus expliqué au joueur, panne réessayable. */
export async function traiter<T>(requete: Request, schema: z.ZodType<T>, f: (corps: T) => Promise<Response>): Promise<Response> {
  const lu = schema.safeParse(await requete.json().catch(() => null));
  if (!lu.success) return json({ message: lu.error.issues[0]?.code === "invalid_type" ? "Demande illisible." : lu.error.issues[0].message }, 400);
  return garder(() => f(lu.data));
}

export async function garder(f: () => Promise<Response>): Promise<Response> {
  try {
    return await f();
  } catch (e) {
    if (e instanceof Refus) return json({ message: e.message }, 409);
    // Jamais l'objet entier : une erreur de la base peut citer l'état, donc une lettre ou un rôle.
    console.error(e instanceof Error ? (e.stack ?? e.message) : "Panne inconnue", (e as { code?: string } | null)?.code ?? "");
    return json({ message: "Le guichet ne répond pas." }, 503);
  }
}
