import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { agir, avancer, completer, echeance, etatInitial, MAX_JOUEURS, Refus, revenir, SILENCE, veiller, type Action, type Etat, type Joueur, type Ligne, type Soiree } from "@/lib/moteur";
import { memePrenom, nomExact } from "@/lib/noms";
import { vuePour, type Vue } from "@/lib/vue";

/** Le projet Supabase « gaming-night ». Le serveur refuse toute autre base distante. */
const PROJET = "awrvhkaavzmsmfzrblcg";

let pool: Pool | undefined;
function base() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manque : voir .env.example");
  const { hostname } = new URL(url);
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  if (!local && projetVise() !== PROJET) throw new Error(`Base refusée : ${projetVise()} n'est pas le projet du jeu`);
  // Le pooler de Supabase chiffre la connexion ; son certificat est signé par sa propre autorité.
  pool = new Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false }, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5000 });
  pool.on("error", (e) => console.error("Connexion perdue", e.message));
  return pool;
}

/** Identifiant du projet Supabase visé, lu dans l'adresse. Ce n'est pas un secret. */
export function projetVise() {
  try {
    const { username, hostname } = new URL(process.env.DATABASE_URL ?? "");
    return username.split(".")[1] ?? hostname.match(/^db\.(\w+)\.supabase\.co$/)?.[1] ?? hostname;
  } catch {
    return null;
  }
}
export const verifierBase = () => base().query("select 1 from public.soirees limit 1");

const empreinte = (texte: string) => createHash("sha256").update(texte).digest("hex");
const nouveauJeton = () => randomBytes(32).toString("base64url");
const LETTRES = "BCDFGHJKLMNPQRSTVWXZ";
const SIGNES = "BCDFGHJKLMNPQRSTVWXZ23456789";
/** Le code de reprise se déduit du jeton : le serveur peut le redonner à son propriétaire sans jamais le stocker. */
export const codeDeReprise = (jeton: string) => [...createHash("sha256").update(`reprise:${jeton}`).digest().subarray(0, 8)].map((o) => SIGNES[o % SIGNES.length]).join("");
const nouveauCode = () => [...randomBytes(4)].map((o) => LETTRES[o % LETTRES.length]).join("");

const HEURE = "(extract(epoch from clock_timestamp()) * 1000)::float8";

type Chargee = { id: string; s: Soiree; maintenant: number };

const LIRE = `
  select s.id, s.code, s.version, s.etat, ${HEURE} as maintenant,
    (select json_agg(json_build_object('siege', siege, 'nom', nom, 'retire', retire, 'vu', extract(epoch from vu_le) * 1000) order by siege) from public.joueurs where soiree_id = s.id) as joueurs,
    (select coalesce(json_agg(json_build_object('siege', siege, 'points', points, 'motif', motif) order by id), '[]') from public.points where soiree_id = s.id and partie = (s.etat->>'partie')::int) as points
  from public.soirees s where s.id = $1`;

async function charger(c: Pool | PoolClient, id: string): Promise<Chargee> {
  const { rows: [r] } = await c.query(LIRE, [id]);
  return { id, maintenant: Math.floor(r.maintenant), s: { code: r.code, version: r.version, etat: completer(r.etat as Etat), joueurs: (r.joueurs ?? []) as Joueur[], points: r.points as Ligne[] } };
}

async function transaction<T>(f: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await base().connect();
  try {
    await c.query("begin");
    const r = await f(c);
    await c.query("commit");
    c.release();
    return r;
  } catch (e) {
    // Une connexion qui ne sait plus annuler ne retourne pas dans le lot.
    await c.query("rollback").then(() => c.release(), () => c.release(true));
    throw e;
  }
}

/** Verrouille la soirée : une seule requête à la fois la modifie, les autres attendent leur tour. */
async function verrouiller(c: PoolClient, id: string) {
  await c.query("select 1 from public.soirees where id = $1 for update", [id]);
  return charger(c, id);
}

async function enregistrer(c: PoolClient, { id, s }: Chargee, avant: ReturnType<typeof photo>) {
  s.version++;
  const nouvelles = s.points.slice(s.etat.partie === avant.partie ? avant.points : 0);
  if (nouvelles.length)
    await c.query(
      "insert into public.points (soiree_id, partie, siege, points, motif) select $1, $2, l.siege, l.points, l.motif from json_to_recordset($3::json) as l(siege int, points int, motif text)",
      [id, s.etat.partie, JSON.stringify(nouvelles)],
    );
  for (const j of s.joueurs) {
    const a = avant.joueurs.find((x) => x.siege === j.siege);
    if (a && (a.nom !== j.nom || a.retire !== j.retire)) await c.query("update public.joueurs set nom = $3, retire = $4 where soiree_id = $1 and siege = $2", [id, j.siege, j.nom, j.retire]);
  }
  // Des joueurs simulés viennent d'arriver. Leur jeton n'est connu de personne : aucun téléphone ne peut prendre leur place.
  for (const j of s.joueurs.slice(avant.joueurs.length)) await c.query("insert into public.joueurs (soiree_id, siege, nom, jeton, reprise) values ($1, $2, $3, $4, $5)", [id, j.siege, j.nom, empreinte(nouveauJeton()), empreinte(nouveauJeton())]);
  await c.query("update public.soirees set etat = $2, version = $3, echeance = $4 where id = $1", [id, JSON.stringify(s.etat), s.version, echeance(s.etat)]);
}

const photo = (s: Soiree) => ({ partie: s.etat.partie, points: s.points.length, joueurs: s.joueurs.map((j) => ({ ...j })) });

/** Rend vrai si l'action est nouvelle, faux si elle a déjà été reçue. */
async function premiereFois(c: PoolClient, action: string, soiree: string, siege: number) {
  const { rowCount } = await c.query("insert into public.actions (id, soiree_id, siege) values ($1, $2, $3) on conflict do nothing", [action, soiree, siege]);
  return rowCount === 1;
}

export type Reponse = { t: number; absents: number[]; /** La TV est ouverte en ce moment. */ tv: boolean; vue?: Vue; reprise?: string; /** Code de reprise d'un autre joueur, montré à l'hôte qui vient de le demander. */ code?: string };

const absentsDe = (l: Chargee) => l.s.joueurs.filter((j) => !j.retire && !l.s.etat.robots.includes(j.siege) && l.maintenant - j.vu >= 30_000).map((j) => j.siege);
const reponse = (l: Chargee, siege: number | null, jeton?: string): Reponse => ({ t: l.maintenant, absents: absentsDe(l), tv: l.maintenant - l.s.etat.tv <= SILENCE, vue: vuePour(l.s, siege), ...(jeton ? { reprise: codeDeReprise(jeton) } : {}) });

/** La lecture d'un téléphone (jeton) ou de la TV (code). Minuscule quand rien n'a changé. */
export async function lire(qui: { jeton: string } | { code: string }, version: number): Promise<Reponse | null> {
  const jeton = "jeton" in qui ? qui.jeton : undefined;
  // Pas de colonne pour la TV : son passage est noté dans l'état, sans changer la version.
  if ("code" in qui) await base().query(`update public.soirees set etat = jsonb_set(etat, '{tv}', to_jsonb(floor(${HEURE}))) where code = $1 and coalesce((etat->>'tv')::float8, 0) < ${HEURE} - 4000`, [qui.code]);
  const { rows: [r] } = await base().query(
    `with s as (${jeton
      ? "select s.id, s.version, s.echeance, s.etat, j.siege, j.vu_le from public.joueurs j join public.soirees s on s.id = j.soiree_id where j.jeton = $1"
      : "select s.id, s.version, s.echeance, s.etat, null::int as siege, null::timestamptz as vu_le from public.soirees s where s.code = $1"}),
    vu as (update public.joueurs j set vu_le = now() from s where j.soiree_id = s.id and j.siege = s.siege and s.vu_le < now() - interval '5 seconds')
    select s.id, s.version, s.siege, s.echeance::float8 as echeance, ${HEURE} as maintenant,
      ${HEURE} - coalesce((s.etat->>'tv')::float8, 0) <= ${SILENCE} as tv,
      s.etat->>'etape' = 'loup' and s.etat->>'pause' is null and ${HEURE} - ${SILENCE} > case when (s.etat->'loup'->>'voix')::int = 0 then coalesce((s.etat->>'tv')::float8, 0)
        else coalesce((select extract(epoch from vu_le) * 1000 from public.joueurs where soiree_id = s.id and siege = (s.etat->'loup'->>'voix')::int and not retire), 0) end as silence,
      (select coalesce(json_agg(siege), '[]') from public.joueurs where soiree_id = s.id and not retire and siege is distinct from s.siege and not coalesce(s.etat->'robots', '[]') @> to_jsonb(siege) and vu_le < now() - interval '30 seconds') as absents
    from s`,
    [jeton ? empreinte(jeton) : "code" in qui ? qui.code : ""],
  );
  if (!r) return null;
  if (r.silence || (r.echeance !== null && r.maintenant >= r.echeance)) {
    const l = await transaction(async (c) => {
      const l = await verrouiller(c, r.id);
      const avant = photo(l.s);
      if (veiller(l.s, l.maintenant) || avancer(l.s, l.maintenant)) await enregistrer(c, l, avant);
      return l;
    });
    if (l.s.version !== version) return reponse(l, r.siege, jeton);
  } else if (r.version !== version) return reponse(await charger(base(), r.id), r.siege, jeton);
  return { t: Math.floor(r.maintenant), absents: r.absents, tv: r.tv };
}

export async function jouer(jeton: string, id: string, action: Action): Promise<Reponse | null> {
  const { rows: [j] } = await base().query("select soiree_id, siege from public.joueurs where jeton = $1", [empreinte(jeton)]);
  if (!j) return null;
  return transaction(async (c) => {
    const l = await verrouiller(c, j.soiree_id);
    // Tiré de l'identifiant de la demande, que seul le téléphone de l'hôte connaît : un renvoi donne le même code.
    const donne = action.type === "code" ? codeDeReprise(id) : undefined;
    if (await premiereFois(c, id, l.id, j.siege)) {
      const avant = photo(l.s);
      avancer(l.s, l.maintenant);
      agir(l.s, j.siege, action, l.maintenant);
      if (action.type === "code") l.s.etat.codes[action.siege] = empreinte(donne!);
      await enregistrer(c, l, avant);
    }
    return { ...reponse(l, j.siege, jeton), ...(donne ? { code: donne } : {}) };
  });
}

type Entree = { jeton: string; reponse: Reponse };

/** Redonne une place : un nouveau jeton remplace l'ancien, qui ne vaut plus rien. */
async function changerJeton(c: PoolClient, l: Chargee, siege: number): Promise<Entree> {
  const jeton = nouveauJeton();
  await c.query("update public.joueurs set jeton = $3, reprise = $4, vu_le = now() where soiree_id = $1 and siege = $2", [l.id, siege, empreinte(jeton), empreinte(codeDeReprise(jeton))]);
  return { jeton, reponse: reponse(l, siege, jeton) };
}

async function dejaEntre(c: PoolClient, action: string): Promise<Entree | null> {
  const { rows: [a] } = await c.query("select soiree_id, siege from public.actions where id = $1", [action]);
  return a ? changerJeton(c, await verrouiller(c, a.soiree_id), a.siege) : null;
}

async function asseoir(c: PoolClient, id: string, action: string, siege: number, nom: string): Promise<Entree> {
  const jeton = nouveauJeton();
  await c.query("insert into public.joueurs (soiree_id, siege, nom, jeton, reprise) values ($1, $2, $3, $4, $5)", [id, siege, nom, empreinte(jeton), empreinte(codeDeReprise(jeton))]);
  await premiereFois(c, action, id, siege);
  await c.query("update public.soirees set version = version + 1 where id = $1", [id]);
  return { jeton, reponse: reponse(await charger(c, id), siege, jeton) };
}

export const creer = (action: string, nom: string) =>
  transaction(async (c) => {
    const deja = await dejaEntre(c, action);
    if (deja) return deja;
    for (let essai = 0; essai < 20; essai++) {
      const { rows: [s] } = await c.query("insert into public.soirees (code, etat) values ($1, $2) on conflict (code) do nothing returning id", [nouveauCode(), JSON.stringify(etatInitial(randomBytes(16).toString("hex")))]);
      if (s) return asseoir(c, s.id, action, 1, nom);
    }
    throw new Refus("Tous les guichets sont pris. Réessaie.");
  });

export const rejoindre = (action: string, code: string, nom: string) =>
  transaction(async (c) => {
    const { rows: [r] } = await c.query("select id from public.soirees where code = $1 for update", [code]);
    if (!r) throw new Refus("Aucune soirée ne porte ce code.");
    const deja = await dejaEntre(c, action);
    if (deja) return deja;
    const l = await charger(c, r.id);
    const { s } = l;
    if (s.etat.etape === "podium") throw new Refus("Cette soirée est fermée. L'hôte peut la rouvrir.");
    // Parti de lui-même, il revient sous le même nom et retrouve son score.
    const revenant = s.joueurs.find((j) => j.retire && s.etat.partis.includes(j.siege) && nomExact(j.nom, nom));
    if (revenant) {
      const avant = photo(s);
      revenir(s, revenant.siege, l.maintenant);
      await enregistrer(c, l, avant);
      await premiereFois(c, action, r.id, revenant.siege);
      return changerJeton(c, l, revenant.siege);
    }
    const presents = s.joueurs.filter((j) => !j.retire);
    if (presents.length >= MAX_JOUEURS) throw new Refus("La salle est pleine : 16 joueurs au plus.");
    if (s.joueurs.some((j) => memePrenom(j.nom, nom))) throw new Refus("Ce prénom est pris. Ajoute une initiale. Si c'est toi, reviens en arrière et touche « Reprendre ta place ».");
    return asseoir(c, r.id, action, s.joueurs.length + 1, nom);
  });

export const reprendre = (code: string, reprise: string) =>
  transaction(async (c) => {
    const { rows: [j] } = await c.query(
      "select j.soiree_id, j.siege from public.joueurs j join public.soirees s on s.id = j.soiree_id where s.code = $1 and $2 in (j.reprise, s.etat->'codes'->>j.siege::text) and not j.retire",
      [code, empreinte(reprise)],
    );
    if (!j) throw new Refus("Ces deux codes ne vont pas ensemble.");
    const l = await verrouiller(c, j.soiree_id);
    // Un code donné par l'hôte ne sert qu'une fois.
    if (l.s.etat.codes[j.siege]) {
      const avant = photo(l.s);
      delete l.s.etat.codes[j.siege];
      await enregistrer(c, l, avant);
    }
    return changerJeton(c, l, j.siege);
  });
