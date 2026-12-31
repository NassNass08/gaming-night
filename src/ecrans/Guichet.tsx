"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Lettre } from "@/components/Lettre";
import { Bouton, Centre, Champ, Consigne, corps, Ecran, Liste, Rang, Sceller, Second, garderFocus } from "@/components/ui";
import { classement, tientLeGuichet, useMoi, usePartie, type Vrai } from "@/lib/partie";
import { JOUEURS_MIN } from "@/lib/anonymes";
import type { Action, Jeu } from "@/lib/moteur";
import { nettoyer } from "@/lib/noms";
import { couperSon, estMuet } from "@/lib/son";
import type { Vue } from "@/lib/vue";
import { Compteur, Interrupteur, Segments } from "@/components/Reglage";
import { BarresPause, ChronoCercle } from "@/components/ChronoCercle";
import { Enveloppe } from "@/components/Enveloppe";
import { Jeton } from "@/components/Jeton";
import { Papier } from "@/components/Papier";
import { Pastille } from "@/components/Pastille";
import { PileDeJetons } from "@/components/PileDeJetons";
import { Sceau } from "@/components/Sceau";
import { Verre } from "@/components/Verre";
import { PreparerLoup } from "@/loup/Reglages";
import { useVoix } from "@/loup/Telephone";
import { Qr } from "./Affiche";
import { PageDemasquer, PageLettres, PageLieux } from "./Courrier";
import { Cadran } from "./Minuit";
import { Marches } from "./Podium";
import { EnAttendant, Poche } from "./Soiree";
import { PageMaLettre, PreparerAnonymes } from "./LettresAnonymes";
import { PreparerEnquete } from "./TrouveLaRegle";

export function useVrai(): Vrai {
  const { vrai } = usePartie();
  if (!vrai) throw new Error("Réservé à la vraie partie");
  return vrai;
}

const Info = ({ children }: { children: ReactNode }) => <p className="flex min-h-[56px] items-center text-brume">{children}</p>;

/** En bas du salon et du temps libre : ce que fait l'hôte, ou qui il est. */
export function PiedDeSalle({ hote, attente }: { hote: ReactNode; attente?: string }) {
  const p = usePartie();
  const v = useVrai();
  if (tientLeGuichet(p, useMoi())) return hote;
  const nom = p.joueurs[v.vue.hote];
  if (v.absents.includes(v.vue.hote)) return <Bouton onClick={() => v.agir({ type: "guichet" })}>Tenir le guichet</Bouton>;
  return <Info>{attente ?? `${nom} tient le guichet.`}</Info>;
}

export function SalonVrai() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const ordre = [moi, ...p.joueurs.map((_, j) => j).filter((j) => j !== moi)];
  const seul = ordre.length < 2;
  return (
    <Ecran titre="Le salon" action={<PiedDeSalle hote={<Bouton disabled={seul} onClick={() => v.agir({ type: "ouvrir" })}>{seul ? "Attendre un ami" : "Ouvrir la soirée"}</Bouton>} />}>
      <div className="flex shrink-0 items-center gap-[16px] pb-[min(18px,2cqh)] pt-[6px]">
        <Qr code={v.vue.code} className="w-[104px] shrink-0" />
        <div className="min-w-0">
          <h1 className="titre text-[1.75em]">{seul ? "Tu ouvres le registre" : `${ordre.length} au guichet`}</h1>
          <p className="pt-[6px] text-brume">Pour entrer, code <b className="chiffres text-[1.2em] tracking-[0.06em] text-papier" aria-label={v.vue.code.split("").join(" ")}>{v.vue.code}</b></p>
        </div>
      </div>
      <Presents ordre={ordre} />
    </Ecran>
  );
}

/** Le registre : une pastille par arrivée, qui tombe à sa place. */
export function Presents({ ordre }: { ordre: number[] }) {
  const { joueurs } = usePartie();
  const moi = useMoi();
  return (
    <ul className="grid min-h-0 flex-1 grid-cols-4 content-start gap-x-[4px] gap-y-[min(16px,1.7cqh)] overflow-y-auto overscroll-contain pt-[2px]">
      {ordre.map((j) => (
        <li key={j} className="flex min-w-0 flex-col items-center gap-[6px] text-center text-[15px] font-semibold leading-[1.1]">
          <Pastille j={j} taille={4} className="arrive" />
          <span className="line-clamp-2 max-w-full px-[2px] [overflow-wrap:anywhere]"><span>{joueurs[j]}</span>{j === moi && <span className="sr-only"> (toi)</span>}</span>
        </li>
      ))}
    </ul>
  );
}

export function LibreVrai({ guichet }: { guichet: (page?: Page) => void }) {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const { pacte, mission, billets, points } = v.vue.poche;
  const dans = (fin: number | null) => (fin === null ? null : Math.max(0, Math.ceil((fin - v.maintenant()) / 1000)));
  const { retour } = v.vue;
  const encore = retour ? Math.ceil((retour.fin - v.maintenant()) / 1000) : 0;
  const hote = tientLeGuichet(p, moi);
  return (
    <EnAttendant
      poche={<Poche points={points} billets={billets} pacte={pacte && { titre: pacte.titre, reste: dans(pacte.fin) }} mission={mission && { ...mission, reste: dans(mission.fin) }} />}
      courrier={() => guichet({ nom: "lettres" })}
      demasquer={() => guichet({ nom: "demasquer" })}
    >
      {retour && encore > 0 && <Second onClick={() => v.agir({ type: "retablir" })}>{retour.quoi === "partie" ? "Rétablir la partie" : "Rétablir les scores"} ({encore} s)</Second>}
      {(hote || v.absents.includes(v.vue.hote)) && <PiedDeSalle hote={<Bouton onClick={() => guichet({ nom: "suite" })}>Choisir un jeu<span className="block text-[15px] font-medium">Partage ou Vol, Trouve la règle{v.vue.menu.loup && ", Loup-Garou"}</span></Bouton>} />}
    </EnAttendant>
  );
}

/** Arrivé en cours de manche. */
export function Spectateur({ finale }: { finale: boolean }) {
  return <Ecran><Centre><Pastille j={useMoi()} taille={6.4} /><Consigne aide={finale ? "Regarde-les se trahir." : "Observe bien qui ment."}>{finale ? "La finale se joue sans toi." : "Tu entres à la prochaine manche."}</Consigne></Centre></Ecran>;
}

export function PodiumArrive() {
  return (
    <section className="flex h-full flex-col justify-end gap-[1.6em] px-[20px] text-center">
      <h1 className="affiche clac">Et maintenant,<br />le podium…</h1>
      <div className="mx-auto w-full max-w-[30em]"><Marches rangs={[]} debut={0} /></div>
    </section>
  );
}

export function Pause({ guichet }: { guichet: () => void }) {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const hote = tientLeGuichet(p, moi);
  const voix = useVoix();
  // Plus d'enquêteur : il ne reste qu'à arrêter, sans points.
  const seuls = v.vue.enquete?.enqueteurs.length === 0;
  const reprendre = () => v.agir({ type: "reprendre", partie: v.vue.partie.id });
  return (
    <div className="fond-nuit absolute inset-0 z-20">
      <Ecran sansChrono action={<PiedDeSalle hote={<div className="space-y-[12px]"><Second onClick={guichet}>{v.vue.partie.jeu ? "Gérer la partie" : "Gérer la soirée"}</Second>{voix.perdue ? <Bouton onClick={async () => { if (await voix.prendre()) void reprendre(); }}>Prendre la voix et repartir</Bouton> : seuls ? <Bouton onClick={() => v.agir({ type: "annuler", partie: v.vue.partie.id })}>Arrêter la partie</Bouton> : <Bouton onClick={reprendre}>Reprendre la partie</Bouton>}</div>} />}>
        <Centre>
          <ChronoCercle reste={3} duree={4} taille={8}><BarresPause /></ChronoCercle>
          <Consigne corps="affiche" aide={seuls ? "Les enquêteurs sont tous partis." : voix.perdue ? "L'appareil qui parle ne répond plus." : hote ? "Les chronos t'attendent." : "Les chronos sont arrêtés."}>Pause.</Consigne>
        </Centre>
      </Ecran>
    </div>
  );
}

/** Sorti, mais jamais sans issue : revenir, ou aller ailleurs. */
export function Sorti({ sortir }: { sortir: () => void }) {
  const v = useVrai();
  const { quitte, etape } = v.vue;
  const revenir = quitte && etape !== "podium";
  return (
    <Ecran sansChrono titre="Dehors" action={<div className="space-y-[12px]">{revenir && <Bouton onClick={() => v.agir({ type: "revenir" })}>Revenir dans la soirée</Bouton>}<Second onClick={sortir}>Rejoindre une autre soirée</Second></div>}>
      <Centre><Enveloppe taille="13em" className="-rotate-3" /><Consigne aide={revenir ? "Ton score t'attend." : quitte ? "La soirée est fermée. Ton score est gardé." : "Ton score est gardé. L'hôte peut te faire revenir."}>{quitte ? "Tu as quitté la soirée." : "Ton guichet est fermé."}</Consigne></Centre>
    </Ecran>
  );
}

export type Page =
  | { nom: "partie" | "soiree" | "suite" | "joueurs" | "scores" | "courrier" | "repetition" | "moi" | "place" | "village" | "lettres" | "demasquer" | "lieux" | "malettre" | "jeux" }
  | { nom: "reglages"; jeu: Jeu }
  | { nom: "joueur" | "renommer" | "code"; siege: number }
  | { nom: "confirmer"; quoi: Question };
type Question = "passer" | "passer-lettre" | "reveler" | "recommencer" | "annuler" | "reglages" | "arreter" | "annuler-points" | "zero" | "rejouer" | "clore" | "quitter" | { retirer: number } | { confier: number };

const TITRES: Record<Page["nom"], string> = { partie: "Gérer la partie", soiree: "Gérer la soirée", suite: "On joue à quoi\u00a0?", joueurs: "Les joueurs", scores: "Les scores", courrier: "Le courrier", repetition: "La répétition", moi: "Ton menu", place: "Ta place", reglages: "Les réglages", joueur: "Son dossier", renommer: "Le registre", code: "Son code", confirmer: "Une seconde", village: "Le village", lettres: "Ton courrier", demasquer: "Démasquer", lieux: "Les lieux", malettre: "Ta lettre", jeux: "Les jeux du menu" };
const LANCER: Record<Jeu, string> = { pov: "Lancer Partage ou Vol", finale: "Lancer la Grande Finale", loup: "Lancer le Loup-Garou", regle: "Lancer Trouve la règle", anonymes: "Lancer Les Lettres anonymes" };
const JEUX: Record<Jeu, string> = { pov: "Partage ou Vol", finale: "la Grande Finale", loup: "Loup-Garou", regle: "Trouve la règle", anonymes: "Les Lettres anonymes" };
/** La page où l'on règle ce jeu. */
export const reglagesDe = (jeu: Jeu): Page => (jeu === "loup" ? { nom: "village" } : { nom: "reglages", jeu });
const combien = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** Ce qui sera perdu, en une phrase, puis un bouton qui dit ce qu'il fait. `sceau` : les décisions les plus lourdes. */
function demander(vue: Vue, q: Question): { titre: string; perdu: string; bouton: string; action: Action; sceau?: true; siege?: number } {
  const { partie, etape, joueurs, instant, enquete, anonymes } = vue;
  const points = partie.points ? `Les ${partie.points} points déjà distribués dans cette partie sont retirés.` : "Aucun point n'a encore été distribué.";
  if (typeof q === "object") {
    const siege = "retirer" in q ? q.retirer : q.confier;
    const nom = joueurs.find((j) => j.siege === siege)?.nom ?? "";
    return "retirer" in q
      ? { titre: `Retirer ${nom} ?`, perdu: "Son téléphone sort de la soirée. Son score est gardé, et tu peux le faire revenir.", bouton: `Retirer ${nom}`, action: { type: "retirer", siege }, siege }
      : { titre: `Confier la soirée à ${nom} ?`, perdu: "Tu perds toutes tes commandes d'hôte. Seul le nouvel hôte pourra te les rendre.", bouton: "Confier le rôle d'hôte", action: { type: "confier", siege }, siege };
  }
  switch (q) {
    case "passer": return { titre: "Passer cette étape ?", perdu: { rencontre: "Le temps de se retrouver est perdu. La négociation commence tout de suite.", nego: "Le reste de la négociation est perdu. Tout le monde choisit tout de suite.", choix: "Ceux qui n'ont pas encore choisi partagent.", loup: "La fin de ce moment est perdue. Le village passe à la suite.", anonymes: anonymes?.phase === "ecriture" ? "Les lettres pas encore envoyées ne partiront pas." : "La suite arrive tout de suite." }[etape as string] ?? "La fin de ce duel est perdue. La suite arrive tout de suite.", bouton: "Passer cette étape", action: { type: "passer", partie: partie.id, instant } };
    case "passer-lettre": return { titre: "Passer cette lettre ?", perdu: "Personne ne saura qui l'a écrite. Elle s'efface, sans aucun point.", bouton: "Passer cette lettre", action: { type: "anonymes", partie: partie.id, n: anonymes?.n ?? 0, geste: "passer" } };
    case "reveler": return { titre: "Révéler la règle ?", perdu: `${enquete?.role === "enqueteur" ? "Tu es enquêteur : tu la découvres aussi. " : ""}La partie s'arrête là, et chaque suspect gagne 2 points.`, bouton: "Révéler la règle", action: { type: "regle", partie: partie.id, n: enquete?.n ?? 0, geste: "reveler" } };
    case "recommencer": return { titre: "Recommencer la partie ?", perdu: `${points} ${enquete ? "Mêmes enquêteurs, nouvelle règle à écrire." : anonymes ? "Les lettres s'effacent, il faudra en écrire d'autres." : "Mêmes joueurs, nouveau tirage."}`, bouton: "Recommencer la partie", action: { type: "recommencer", partie: partie.id } };
    case "annuler": return { titre: enquete ? "Arrêter la partie ?" : "Annuler la partie ?", perdu: `${points} ${anonymes ? "Les lettres s'effacent. " : ""}Tout le monde retourne en temps libre.`, bouton: enquete ? "Arrêter la partie" : "Annuler la partie", action: { type: "annuler", partie: partie.id } };
    case "reglages": return { titre: "Changer les réglages ?", perdu: `La partie en cours s'arrête. ${points}`, bouton: "Changer les réglages", action: { type: "annuler", partie: partie.id, reglages: true } };
    case "arreter": return { titre: "Arrêter ici ?", perdu: anonymes ? "Les lettres déjà révélées comptent. Toutes les autres s'effacent sans être lues." : `${partie.finies > 1 ? `Les ${partie.finies} manches finies comptent` : "La manche finie compte"}. La manche en cours est perdue.`, bouton: "Compter les points", action: { type: "arreter", partie: partie.id } };
    case "annuler-points": return { titre: "Annuler ces points ?", perdu: `Les ${partie.points} points de la dernière partie, ${JEUX[partie.derniere ?? "pov"]}, sont retirés.`, bouton: "Annuler les points", action: { type: "annuler-points", partie: partie.id } };
    case "quitter": return { titre: "Quitter la soirée ?", perdu: "Tu ne joues plus, mais ton score est gardé. Tu peux revenir sous le même nom.", bouton: "Quitter la soirée", action: { type: "quitter" } };
    case "zero": return { titre: "Tout remettre à zéro ?", perdu: "Tous les scores tombent à 0, lettres sous pli comprises. Les joueurs restent.", bouton: "Remettre à zéro", action: { type: "zero" }, sceau: true };
    case "rejouer": return { titre: "Ouvrir une nouvelle soirée ?", perdu: "Le classement actuel est perdu. Le code et les téléphones restent les mêmes.", bouton: "Ouvrir une nouvelle soirée", action: { type: "rejouer" }, sceau: true };
    case "clore": return { titre: "Fermer la soirée ?", perdu: "Place au podium. Les scores se figent, mais tu pourras rouvrir.", bouton: "Fermer la soirée", action: { type: "clore" }, sceau: true };
  }
}

const Paire = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-[8px] [&>button]:px-[0.4em]">{children}</div>;
/** Ce qui détruit est en haut, loin du pouce, et séparé du reste. */
const Loin = ({ children }: { children: ReactNode }) => <div className="mb-auto shrink-0 border-b border-trait-nuit pb-[16px]">{children}</div>;

function Reglette<T extends number>({ titre, valeurs, valeur, unite = "", choisir }: { titre: string; valeurs: readonly T[]; valeur: T; unite?: string; choisir: (v: T) => void }) {
  return (
    <div>
      <p className="pb-[8px] font-semibold" aria-hidden>{titre}</p>
      <Segments nom={titre} options={valeurs.map((v) => ({ v, nom: <span className="chiffres text-[1.25em]">{v}{unite}</span> }))} valeur={valeur} choisir={choisir} />
    </div>
  );
}

function PageReglages({ jeu, fermer }: { jeu: Jeu; fermer: () => void }) {
  const v = useVrai();
  const [r, setR] = useState(v.vue.reglages);
  return (
    <>
      <Centre>
        {/* L'anneau suit le réglage : on voit le temps qu'on donne. */}
        <div className="grid place-items-center [font-size:min(17px,2cqh)]"><ChronoCercle reste={r.nego} duree={90} taille={11.5} or><PileDeJetons valeur={jeu === "pov" ? r.manches + 1 : 6} taille={4.4} /></ChronoCercle></div>
        {jeu === "pov" && <Reglette titre="Nombre de manches" valeurs={[1, 2, 3, 4] as const} valeur={r.manches} choisir={(manches) => setR({ ...r, manches })} />}
        <Reglette titre="Temps de négociation" valeurs={[30, 60, 90] as const} valeur={r.nego} unite=" s" choisir={(nego) => setR({ ...r, nego })} />
      </Centre>
      <Bouton onClick={() => { void v.agir({ type: "lancer", partie: v.vue.partie.id, jeu, reglages: r }); fermer(); }}>{LANCER[jeu]}</Bouton>
    </>
  );
}

function PageNom({ siege, fini }: { siege: number; fini: () => void }) {
  const v = useVrai();
  const moi = v.vue.joueurs[useMoi()].siege === siege;
  const [nom, setNom] = useState(v.vue.joueurs.find((j) => j.siege === siege)?.nom ?? "");
  const [envoi, setEnvoi] = useState(false);
  const valider = async (e: FormEvent) => {
    e.preventDefault();
    if (!nettoyer(nom) || envoi) return;
    setEnvoi(true);
    const ok = await v.agir({ type: "renommer", siege, nom: nettoyer(nom) });
    setEnvoi(false);
    if (ok) fini();
  };
  return (
    <form onSubmit={valider} noValidate className="flex min-h-0 flex-1 flex-col">
      <Centre>
        <Pastille j={v.vue.joueurs.findIndex((j) => j.siege === siege)} taille={5} />
        <label htmlFor="nom" className="consigne">{moi ? "Tu t'appelles comment\u00a0?" : "Quel est son prénom\u00a0?"}</label>
        <Champ id="nom" aide="aide-nom" valeur={nom} onChange={setNom} erreur={false} />
        <p id="aide-nom" className="text-brume">{nettoyer(nom) ? "Le score ne change pas." : "Écris un prénom."}</p>
      </Centre>
      <Bouton type="submit" disabled={envoi || !nettoyer(nom)}>Changer le prénom</Bouton>
    </form>
  );
}

const Code = ({ children }: { children: string }) => <p className="consigne py-[0.25em] tracking-[0.04em]">{children.slice(0, 4)} {children.slice(4)}</p>;

function PageCode({ siege }: { siege: number }) {
  const v = useVrai();
  const nom = v.vue.joueurs.find((j) => j.siege === siege)?.nom;
  const [code, setCode] = useState<string | null>(null);
  const { agir } = v;
  useEffect(() => {
    let ici = true;
    void agir({ type: "code", siege }).then((r) => ici && setCode(r?.code ?? ""));
    return () => { ici = false; };
  }, [agir, siege]);
  return (
    <Centre>
      <Consigne aide="Sur son nouveau téléphone : « Reprendre ta place », le code de la soirée, puis celui-ci. Il ne sert qu'une fois.">Montre ce code à {nom}.</Consigne>
      <div className="papier rounded-carte px-[1.2em] py-[1em]" role="status">
        <p>Soirée {v.vue.code}</p>
        {code === null ? <p className="consigne py-[0.25em]">On l&apos;écrit…</p> : code ? <Code>{code}</Code> : <p className="py-[0.6em]">Pas de code. Reviens en arrière et réessaie.</p>}
      </div>
    </Centre>
  );
}

/** Le jeu conseillé est ouvert, sur papier ; les autres attendent dessous. */
function ChoixDuJeu({ lancer, regler, minuit }: { lancer: (jeu: "pov" | "finale") => () => void; regler: (jeu: Jeu) => void; minuit: ReactNode }) {
  const { menu, reglages, minuit: { resultat }, joueurs } = useVrai().vue;
  const presents = joueurs.filter((j) => !j.retire).length;
  const [choisi, setChoisi] = useState<"pov" | "finale">(menu.finale ? "finale" : "pov");
  const jeu = menu.finale ? choisi : "pov";
  // Un fondu en bas dit qu'il reste des jeux dessous.
  const boite = useRef<HTMLDivElement>(null);
  const [suite, setSuite] = useState(false);
  const voir = () => { const b = boite.current; if (b) setSuite(b.scrollHeight - b.scrollTop - b.clientHeight > 4); };
  useEffect(() => { const o = new ResizeObserver(voir); if (boite.current) o.observe(boite.current); return () => o.disconnect(); }, []);
  const autre = jeu === "pov" ? "finale" : "pov";
  const jeux = {
    pov: { nom: "Partage ou Vol", texte: "Promets de partager, les yeux dans les yeux. Puis fais ce que tu veux.", mesure: `${combien(reglages.manches, "manche")}, ${reglages.nego} s pour négocier`, or: 4 },
    finale: { nom: "Grande Finale", texte: "Un dernier duel, face à ton voisin de classement.", mesure: `${resultat === "B" ? 10 : 6} points à se disputer`, or: resultat === "B" ? 10 : 6 },
  };
  const ligne = "touche filet flex min-h-[60px] w-full items-center gap-[16px] text-left";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[14px]">
      {/* La finale et minuit ajoutent deux lignes : sur un petit écran, le haut défile, jamais les boutons. */}
      <div ref={boite} onScroll={voir} data-bas={suite} className="liste -mx-[20px] flex min-h-0 flex-1 flex-col gap-[14px] overflow-y-auto overscroll-contain px-[20px] [scrollbar-width:none]">
      <Papier className="flex shrink-0 flex-col gap-[6px] px-[22px] pb-[14px] pt-[16px]">
        <div className="flex items-end gap-[14px] pb-[4px]"><PileDeJetons valeur={jeux[jeu].or} taille={2.2} /><h2 className="titre text-[1.65em]">{jeux[jeu].nom}</h2></div>
        <p className="leading-[1.3] text-encre-douce">{jeux[jeu].texte}</p>
        <p className="font-semibold">{jeux[jeu].mesure}</p>
      </Papier>
        <Verre className="shrink-0 px-[18px] py-[2px]">
          {menu.finale && <button type="button" onClick={() => setChoisi(autre)} className={ligne}><Jeton taille={2.6} /><span><b className="block">{jeux[autre].nom}</b><span className="text-[15px] text-brume">{jeux[autre].mesure}</span></span></button>}
          {menu.loup && <button type="button" aria-label="Préparer un Loup-Garou" onClick={() => regler("loup")} className={ligne}><span className="lune h-[2.6em] w-[2.6em] shrink-0 rounded-full" /><span><b className="block">Loup-Garou</b><span className="text-[15px] text-brume">Choisir les personnages</span></span></button>}
          <button type="button" aria-label="Préparer Trouve la règle" disabled={!menu.regle} onClick={() => regler("regle")} className={`${ligne} disabled:opacity-60`}><Sceau taille={44} className="shrink-0" /><span><b className="block">Trouve la règle</b><span className="text-[15px] text-brume">{menu.regle ? "Une équipe sort, les autres cachent une règle" : "À partir de 3 joueurs"}</span></span></button>
          {menu.anonymes && <button type="button" aria-label="Préparer Les Lettres anonymes" disabled={presents < JOUEURS_MIN} onClick={() => regler("anonymes")} className={`${ligne} disabled:opacity-60`}><span className="grid w-[2.6em] shrink-0 place-items-center"><Enveloppe taille="2.6em" sceau={false} /></span><span><b className="block">Les Lettres anonymes</b><span className="text-[15px] text-brume">{presents < JOUEURS_MIN ? `À partir de ${JOUEURS_MIN} joueurs` : "Des aveux sans nom, et des soupçons"}</span></span></button>}
        </Verre>
      </div>
      <div className="shrink-0 space-y-[12px]">
        {minuit}
        <Second onClick={() => regler(jeu)}>Régler {jeu === "pov" ? "Partage ou Vol" : "la Grande Finale"}</Second>
        <Bouton disabled={jeu === "pov" && !menu.pov} onClick={lancer(jeu)}>{LANCER[jeu]}</Bouton>
      </div>
    </div>
  );
}

/** Les commandes de l'hôte ; pour les autres, leur menu. Rien de secret n'y paraît. */
export function Guichet({ fermer, depart, regles }: { fermer: () => void; depart?: Page; regles: () => void }) {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const hote = tientLeGuichet(p, moi);
  const { etape, fin, ouvert, instant, pause, courrier, partie, joueurs } = v.vue;
  const mon = joueurs[moi];
  const enCours = partie.jeu !== null;
  const [pile, setPile] = useState<Page[]>(depart ? [depart] : []);
  const racine: Page = { nom: !hote ? "moi" : enCours ? "partie" : "soiree" };
  const DE_TOUS = ["moi", "place", "lettres", "demasquer", "malettre"];
  const derniere = pile.at(-1);
  // Le rôle d'hôte a pu changer de main pendant que la feuille était ouverte.
  const permise = derniere && (hote || DE_TOUS.includes(derniere.nom) || (derniere.nom === "renommer" && derniere.siege === mon.siege) || (derniere.nom === "confirmer" && derniere.quoi === "quitter"));
  const page = permise ? derniere : racine;
  const ouvrir = (x: Page) => setPile((l) => [...l, x]);
  // Le courrier s'ouvre depuis la soirée : il y revient, sans passer par le menu.
  const duJeu = page.nom === "lettres" || page.nom === "demasquer";
  const retour = permise && !duJeu ? () => setPile((l) => l.slice(0, -1)) : null;
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => garderFocus(boite.current), []);
  // Le bouton touché disparaît avec sa page : on garde le clavier dans la feuille.
  useEffect(() => { if (!boite.current?.contains(document.activeElement)) boite.current?.focus({ preventScroll: true }); }, [page.nom]);

  // Réglage caché, pour la répétition : cinq appuis sur le titre.
  const voix = useVoix();
  const appuis = useRef(0);
  const compter = () => { if (++appuis.current >= 5) { appuis.current = 0; ouvrir({ nom: "repetition" }); } };
  const [muet, setMuet] = useState(estMuet);
  const faire = (a: Action) => () => { void v.agir(a); fermer(); };
  const sur = (quoi: Question) => () => ouvrir({ nom: "confirmer", quoi });
  const joueur = "siege" in page ? joueurs.find((j) => j.siege === page.siege) : undefined;
  const question = page.nom === "confirmer" ? demander(v.vue, page.quoi) : null;
  const confirmer = async () => {
    if (page.nom !== "confirmer") return;
    const { quoi } = page;
    if (quoi === "reglages") return (await v.agir(question!.action)) ? setPile([reglagesDe(partie.jeu ?? "pov")]) : undefined;
    void v.agir(question!.action);
    if (typeof quoi === "object" && "retirer" in quoi) setPile([{ nom: "joueurs" }]);
    else fermer();
  };
  const calme = etape === "libre" || etape === "bilan";
  // Un jeu commence : le courrier se range.
  const range = duJeu && etape !== "libre";
  useEffect(() => { if (range) fermer(); }, [range, fermer]);
  const minuit = v.minuitDabord && <Bouton onClick={faire({ type: "minuit" })}>Minuit d&apos;abord</Bouton>;

  // Trois écrans pleins, aux couleurs du village.
  if (page.nom === "village") return <div ref={boite} tabIndex={-1} role="dialog" aria-label={TITRES.village} onKeyDown={(e) => e.key === "Escape" && fermer()} className="h-full outline-none"><PreparerLoup retour={retour ?? fermer} fini={fermer} /></div>;

  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label={TITRES[page.nom]} onKeyDown={(e) => e.key === "Escape" && fermer()} className="flex h-full flex-col px-[20px] pb-[calc(24px+env(safe-area-inset-bottom))] outline-none">
      <header className="flex h-[64px] shrink-0 items-center justify-between"><h1 className="consigne" onClick={page === racine && hote ? compter : undefined}>{TITRES[page.nom]}</h1></header>
      <div className="flex min-h-0 flex-1 flex-col">
        {page.nom === "partie" && (
          <div className="flex flex-1 flex-col gap-[12px]">
            <Loin>
              <Paire>
                <Second onClick={sur("annuler")}>{v.vue.enquete ? "Arrêter la partie" : "Annuler la partie"}</Second>
                <Second onClick={sur("recommencer")}>Recommencer</Second>
                {!v.vue.anonymes && <Second onClick={sur("reglages")}>Changer les réglages</Second>}
                {v.vue.anonymes && <div className="col-span-2"><Second onClick={sur("arreter")}>Arrêter et compter</Second></div>}
                {partie.jeu === "pov" && <Second disabled={!partie.finies} onClick={sur("arreter")}>Arrêter et compter</Second>}
              </Paire>
              <p className="pt-[12px] text-brume">{v.vue.loup ? `Nuit ${Math.max(1, v.vue.loup.nuit)}. ${v.vue.loup.vivants.filter(Boolean).length} vivants sur ${v.vue.loup.dansLeJeu.filter(Boolean).length}.` : v.vue.enquete ? `${combien(v.vue.enquete.enqueteurs.length, "enquêteur")}, ${combien(3 - v.vue.enquete.rates, "essai")} en réserve.` : v.vue.anonymes ? (v.vue.anonymes.rang ? `Lettre ${v.vue.anonymes.rang}.` : `${combien(v.vue.anonymes.recues, "lettre")} dans le sac.`) : partie.jeu === "finale" ? "La Grande Finale se joue en une manche." : `${partie.finies ? `${combien(partie.finies, "manche")} finie${partie.finies > 1 ? "s" : ""}` : "Aucune manche finie"} sur ${v.vue.reglages.manches}.`}</p>
            </Loin>
            {minuit}
            {v.vue.anonymes && <Paire><Second onClick={() => ouvrir({ nom: "malettre" })}>Retirer ta lettre</Second><Second disabled={!["lecture", "vote", "votes"].includes(v.vue.anonymes.phase)} onClick={sur("passer-lettre")}>Passer cette lettre</Second></Paire>}
            {v.vue.loup && <Paire><Second onClick={() => { void voix.repeter(); fermer(); }}>Répéter la phrase</Second>{voix.ailleurs ? <Second onClick={() => void voix.prendre()}>Prendre la voix</Second> : <Second disabled={!v.tv} onClick={() => void voix.rendre()}>Rendre la voix à la TV</Second>}</Paire>}
            <Paire>
              <Second onClick={() => ouvrir({ nom: "soiree" })}>Gérer la soirée</Second>
              <Second onClick={regles}>Relire les règles du jeu</Second>
            </Paire>
            {v.vue.enquete ? <Second disabled={v.vue.enquete.phase !== "enquete" && v.vue.enquete.phase !== "essai"} onClick={sur("reveler")}>Révéler la règle</Second> : <Second disabled={!ouvert || fin === null} onClick={sur("passer")}>Passer cette étape</Second>}
            <Bouton onClick={faire({ type: pause === null ? "pause" : "reprendre", partie: partie.id })}>{pause === null ? "Mettre en pause" : "Reprendre la partie"}</Bouton>
          </div>
        )}
        {page.nom === "soiree" && (
          <div className="flex flex-1 flex-col gap-[12px]">
            {etape !== "salon" && (
              <Loin>
                <Paire>
                  {etape === "podium" ? <Second onClick={faire({ type: "rouvrir" })}>Rouvrir la soirée</Second> : <Second disabled={!calme} onClick={sur("clore")}>Fermer la soirée</Second>}
                  <Second disabled={!calme && etape !== "podium"} onClick={sur("rejouer")}>Nouvelle soirée</Second>
                </Paire>
                {enCours && <p className="pt-[12px] text-brume">Finis ou annule d&apos;abord la partie.</p>}
              </Loin>
            )}
            {fin !== null && !enCours && etape !== "bilan" && (
              <Paire>
                <Second disabled={!ouvert} onClick={faire({ type: "passer", partie: partie.id, instant })}>Passer à la suite</Second>
                <Second onClick={faire({ type: pause === null ? "pause" : "reprendre", partie: partie.id })}>{pause === null ? "Mettre en pause" : "Reprendre"}</Second>
              </Paire>
            )}
            <Paire>
              {etape !== "podium" && <Second onClick={() => ouvrir({ nom: "joueurs" })}>Gérer les joueurs</Second>}
              {etape !== "podium" && <Second onClick={() => ouvrir({ nom: "scores" })}>Gérer les scores</Second>}
              <Second onClick={() => ouvrir({ nom: "place" })}>Montrer le QR code</Second>
              <Second onClick={() => ouvrir({ nom: "moi" })}>Ouvrir ton menu</Second>
            </Paire>
            <Paire>
              <Second onClick={regles}>Relire les règles du jeu</Second>
              <Second onClick={faire({ type: "resync" })}>Resynchroniser tout le monde</Second>
            </Paire>
            {etape !== "podium" && (courrier && etape === "libre" ? <Paire><Second onClick={() => ouvrir({ nom: "courrier" })}>Régler les enveloppes</Second><Second onClick={() => ouvrir({ nom: "jeux" })}>Choisir les jeux du menu</Second></Paire> : <Second onClick={() => ouvrir({ nom: "jeux" })}>Choisir les jeux du menu</Second>)}
            {minuit}
            {calme && <Bouton onClick={() => ouvrir({ nom: "suite" })}>Choisir un jeu</Bouton>}
          </div>
        )}
        {page.nom === "suite" && (
          <ChoixDuJeu lancer={(jeu) => faire({ type: "lancer", partie: partie.id, jeu })} regler={(jeu) => ouvrir(reglagesDe(jeu))} minuit={minuit} />
        )}
        {page.nom === "reglages" && (page.jeu === "anonymes" ? <PreparerAnonymes fermer={fermer} /> : page.jeu !== "regle" ? <PageReglages key={page.jeu} jeu={page.jeu} fermer={fermer} /> : v.vue.equipe && <PreparerEnquete fermer={fermer} />)}
        {page.nom === "scores" && (
          <div className="flex min-h-0 flex-1 flex-col gap-[12px]">
            <Loin>
              <div className="space-y-[8px]">
                <Second disabled={!calme} onClick={sur("zero")}>Remettre tout à zéro</Second>
                <Second disabled={!calme || !partie.derniere} onClick={sur("annuler-points")}>Annuler les points de la dernière partie</Second>
              </div>
              {!calme && <p className="pt-[12px] text-brume">Finis ou annule d&apos;abord la partie.</p>}
            </Loin>
            <Verre className="flex min-h-0 flex-1 flex-col overflow-hidden px-[18px] py-[2px]"><Liste label="Classement">{classement(p).map((c) => <Rang key={c.index} j={c.index} place={c.place} nom={c.nom} points={c.points} />)}</Liste></Verre>
            <Second onClick={() => ouvrir({ nom: "joueurs" })}>Corriger un score</Second>
          </div>
        )}
        {page.nom === "courrier" && courrier && (
          <div className="flex min-h-0 flex-1 flex-col gap-[12px]">
            <Centre className="items-center text-center">
            <Enveloppe taille="min(14em,calc(52cqh - 228px))" className="-rotate-3" />
            <p className="text-[18px] text-brume">
              {courrier.mode === "pause" ? "Le facteur est en pause." : `Une vague toutes les ${courrier.mode === "rare" ? "12 à 30" : "6 à 15"} minutes.`} {courrier.reste ? `Il reste ${courrier.reste} lettres.` : "Il ne reste plus de lettre."}
            </p>
            </Centre>
            <div>
              <p className="pb-[6px] text-center text-brume">Dernière enveloppe, heure de Paris</p>
              <Segments nom="Dernière enveloppe" valeur={courrier.arret} choisir={(heure) => void v.agir({ type: "arret", heure })} options={[{ v: null, nom: "Sans fin" }, ...[1, 2, 3, 4].map((h) => ({ v: h, nom: `${h}\u00a0h` }))]} />
            </div>
            <Second onClick={() => ouvrir({ nom: "lieux" })}>Choisir les lieux ouverts</Second>
            <Paire>
            <Second onClick={() => v.agir({ type: "courrier", mode: courrier.mode === "pause" ? "normal" : "pause" })}>{courrier.mode === "pause" ? "Reprendre le courrier" : "Mettre le courrier en pause"}</Second>
            {courrier.mode !== "pause" && <Second onClick={() => v.agir({ type: "courrier", mode: courrier.mode === "rare" ? "normal" : "rare" })}>{courrier.mode === "rare" ? "Revenir au rythme normal" : "Envoyer moins souvent"}</Second>}
            </Paire>
            <Bouton onClick={faire({ type: "enveloppe" })}>Envoyer une enveloppe</Bouton>
          </div>
        )}
        {page.nom === "lieux" && <PageLieux />}
        {page.nom === "malettre" && <PageMaLettre />}
        {page.nom === "jeux" && (
          <Centre>
            <Enveloppe taille="min(13em,26cqh)" className="-rotate-3 self-center" />
            <Verre className="px-[18px] py-[2px]"><Interrupteur nom="Les Lettres anonymes" etat={v.vue.menu.anonymes ? "au menu" : "retiré"} oui={v.vue.menu.anonymes} changer={() => void v.agir({ type: "interrupteur", jeu: "anonymes", oui: !v.vue.menu.anonymes })} /></Verre>
            <p className="text-brume">Un jeu retiré ne se lance plus. Une partie déjà commencée continue.</p>
          </Centre>
        )}
        {page.nom === "lettres" && <PageLettres fermer={fermer} />}
        {page.nom === "demasquer" && <PageDemasquer />}
        {page.nom === "repetition" && (
          <>
            {v.vue.village && (
              <div className="space-y-[12px] border-b border-trait-nuit pb-[16px]">
                <div><p className="pb-[4px] font-semibold">Joueurs simulés</p>{calme ? <Compteur nom="Joueurs simulés" valeur={v.vue.village.simules} max={15} onChange={(n) => void v.agir({ type: "simules", combien: n })} /> : <p className="text-brume">Ouvre la soirée, sans partie en cours.</p>}</div>
                <Second onClick={() => v.agir({ type: "interrupteur", oui: v.vue.village!.ferme })}>{v.vue.village.ferme ? "Remettre le Loup-Garou au menu" : "Retirer le Loup-Garou du menu"}</Second>
              </div>
            )}
            <Centre><Consigne aide="Tout est vrai : le vote, le compte à rebours et les points. Fais-le avant la soirée.">Faire sonner minuit dans 2 minutes&nbsp;?</Consigne></Centre>
            <Sceller onScelle={faire({ type: "simuler" })}>Simuler minuit</Sceller>
          </>
        )}
        {question && (question.sceau ? (
          <>
            <Centre><Consigne aide={question.perdu}>{question.titre.replace(" ?", "\u00a0?")}</Consigne></Centre>
            <Sceller onScelle={confirmer}>{question.bouton}</Sceller>
          </>
        ) : (
          // Le bouton est au milieu : le pouce, en bas, ne trouve que le retour.
          <div className="flex flex-1 flex-col gap-[min(24px,3cqh)]">{question.siege ? <Pastille j={joueurs.findIndex((j) => j.siege === question.siege)} taille={6.4} /> : <Enveloppe taille="min(12em,24cqh)" className="my-[1cqh] -rotate-3" />}<Consigne aide={question.perdu}>{question.titre.replace(" ?", "\u00a0?")}</Consigne><Bouton onClick={confirmer}>{question.bouton}</Bouton></div>
        ))}
        {page.nom === "joueurs" && (
          <Verre className="flex min-h-0 flex-col overflow-hidden px-[18px] py-[2px]"><Liste label="Joueurs">
            {joueurs.map((j, i) => (
              <li key={j.siege} className="filet">
                <button type="button" onClick={() => ouvrir({ nom: "joueur", siege: j.siege })} className="touche flex h-[56px] w-full items-center gap-[0.7em] text-left">
                  <Pastille j={i} taille={2.1} className={j.retire ? "opacity-50" : ""} />
                  <span className="min-w-0 flex-1 truncate font-medium">{j.nom}</span>
                  {(j.retire || v.absents.includes(i)) && <span className="shrink-0 text-brume">{j.retire ? "parti" : "absent"}</span>}
                  <span className="shrink-0 font-semibold tabular-nums">{j.points}</span>
                </button>
              </li>
            ))}
          </Liste></Verre>
        )}
        {page.nom === "joueur" && joueur && (
          <div className="flex min-h-0 flex-1 flex-col gap-[8px]">
            {!joueur.retire && joueur.siege !== mon.siege && <div className="border-b border-trait-nuit pb-[16px]"><Second onClick={sur({ retirer: joueur.siege })}>Retirer de la soirée</Second></div>}
            <Centre>
              <Pastille j={joueurs.indexOf(joueur)} taille={5.4} className="[font-size:min(17px,2cqh)]" />
              <h2 className={corps(joueur.nom)}>{joueur.nom}</h2>
              <div className="flex items-center gap-[0.8em]">
                {([-1, 1] as const).map((d) => (
                  <button key={d} type="button" aria-label={d < 0 ? "Retirer un point" : "Ajouter un point"} disabled={d < 0 && joueur.points === 0} onClick={() => v.agir({ type: "corriger", siege: joueur.siege, points: d })} className={`chiffres touche verre-doux grid h-[64px] w-[64px] place-items-center rounded-full text-[2em] disabled:text-brume ${d > 0 ? "order-3" : ""}`}>{d < 0 ? "−" : "+"}</button>
                ))}
                <p className="order-2 min-w-[3em] text-center"><span className="chiffres block text-[2.8em]" role="status">{joueur.points}</span><span className="text-brume">points</span></p>
              </div>
            </Centre>
            {joueur.retire ? <Bouton onClick={() => v.agir({ type: "ramener", siege: joueur.siege })}>Faire revenir</Bouton> : (
              <Paire>
                <Second onClick={() => ouvrir({ nom: "renommer", siege: joueur.siege })}>Changer son prénom</Second>
                {joueur.siege !== mon.siege && <Second onClick={() => ouvrir({ nom: "code", siege: joueur.siege })}>Donner un code de reprise</Second>}
                {joueur.siege !== mon.siege && <div className="col-span-2"><Second onClick={sur({ confier: joueur.siege })}>Confier le rôle d&apos;hôte</Second></div>}
              </Paire>
            )}
          </div>
        )}
        {page.nom === "renommer" && <PageNom siege={page.siege} fini={() => setPile((l) => l.slice(0, -1))} />}
        {page.nom === "code" && <PageCode siege={page.siege} />}
        {page.nom === "moi" && (
          <div className="flex flex-1 flex-col gap-[12px]">
            <Loin>
              <Second disabled={hote && joueurs.filter((j) => !j.retire).length > 1} onClick={sur("quitter")}>Quitter la soirée</Second>
              {hote && <p className="pt-[12px] text-brume">Pour partir, confie d&apos;abord le rôle d&apos;hôte.</p>}
            </Loin>
            {v.vue.anonymes && <Second onClick={() => ouvrir({ nom: "malettre" })}>Relire ou retirer ta lettre</Second>}
            {/* Pendant un jeu, aucun écran ne le propose : l'hôte perdu bloquerait la table jusqu'au bout. */}
            {!hote && v.absents.includes(v.vue.hote) && <Second onClick={faire({ type: "guichet" })}>Tenir le guichet</Second>}
            <Second disabled={(enCours && !hote) || etape === "podium"} onClick={() => ouvrir({ nom: "renommer", siege: mon.siege })}>{enCours && !hote ? "Changer de prénom après la partie" : "Changer ton prénom"}</Second>
            <Second onClick={() => ouvrir({ nom: "place" })}>Changer de téléphone</Second>
            <Second onClick={() => { couperSon(!muet); setMuet(!muet); }}>{muet ? "Remettre le son" : "Couper le son"}</Second>
            <Second onClick={regles}>Relire les règles du jeu</Second>
          </div>
        )}
        {page.nom === "place" && (
          <div className="flex min-h-0 flex-1 flex-col gap-[0.6em]">
            <div className="flex items-center gap-[0.8em]">
              <Qr code={v.vue.code} className="w-[7em] shrink-0" />
              <div className="min-w-0"><p className="text-brume">Le code de la soirée</p><p className="affiche pt-[0.1em] tracking-[0.06em]">{v.vue.code}</p></div>
            </div>
            <Lettre className="flex-1" repos={<p>Changer de téléphone&nbsp;? Garde le doigt ici, et note ton code.</p>}>
              <p>Ton code de reprise</p>
              <Code>{v.reprise}</Code>
              <p>À garder pour toi.</p>
            </Lettre>
          </div>
        )}
      </div>
      <footer className="shrink-0 pt-[12px]"><Second onClick={retour ?? fermer}>{retour ? "Revenir en arrière" : etape === "salon" ? "Revenir au salon" : enCours ? "Revenir au jeu" : etape === "podium" ? "Revenir au podium" : "Revenir à la soirée"}</Second></footer>
    </div>
  );
}

/** 23 h 50 en plein jeu : seul le guichet le voit, et il choisit. */
export function MinuitDabord({ fermer }: { fermer: () => void }) {
  const v = useVrai();
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => garderFocus(boite.current), []);
  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label="Minuit approche" className="flex h-full flex-col px-[20px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-[20px] outline-none">
      <Centre className="items-center text-center"><Cadran s={10} /><Consigne aide="La table vote pendant une minute. Le jeu se met en pause, puis reprend où il en était.">Minuit approche. On vote maintenant&nbsp;?</Consigne></Centre>
      <div className="space-y-[16px]">
        <Bouton onClick={() => { v.agir({ type: "minuit" }); fermer(); }}>Minuit d&apos;abord</Bouton>
        <Second onClick={fermer}>Finir le jeu d&apos;abord</Second>
      </div>
    </div>
  );
}
