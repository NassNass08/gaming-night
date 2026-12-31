// Les Lettres anonymes (docs/JEUX-BONUS.md, A). Fonctions pures : l'heure est toujours un argument (ms).
// L'auteur d'une lettre ne sort d'ici que par `vueAnonymes`, à la révélation. Une lettre passée est effacée tout de suite.
import { SUJETS } from "./bonus";
import { nettoyerRegle } from "./enquete";
import { actifs, arreterHorloge, exiger, GRACE, type Etat, type Soiree } from "./soiree";
import { hasard, melanger } from "./tirage";

export const JOUEURS_MIN = 5;
/** En dessous, deux lettres par joueur. */
const UNE_LETTRE = 8;
export const LETTRES_MIN = 4;
export const LONGUEUR = 200;
export const MOTIF = "Lettres anonymes";
const DUREES = { ecriture: 240_000, rallonge: 120_000, vote: 30_000, votes: 4000 };
/** 10 s, et un peu plus pour une lettre longue. */
export const lecture = (texte: string) => 10_000 + Math.max(0, texte.length - 100) * 50;

export type PhaseAnonymes = "ecriture" | "manque" | "lecture" | "vote" | "votes" | "auteur";
type Lettre = { id: number; auteur: number; sujet: number; texte: string };
export type Anonymes = {
  /** Change à chaque étape : une action partie d'un écran dépassé ne compte pas. */
  n: number;
  phase: PhaseAnonymes;
  parAuteur: 1 | 2;
  /** Sièges présents au lancement : eux seuls écrivent. */
  table: number[];
  /** Par siège : combien de fois il a demandé d'autres sujets. */
  pages: Record<number, number>;
  /** Identifiant de la dernière lettre reçue. */
  recue: number;
  /** Pas encore ouvertes. */
  lettres: Lettre[];
  ouverte: Lettre | null;
  /** Numéro de la lettre ouverte. */
  rang: number;
  /** Pour qui l'on peut voter, figé à l'ouverture : un départ ne désigne pas l'auteur. */
  candidats: number[];
  voix: Record<number, number>;
};
export type GesteAnonymes = "sujets" | "envoyer" | "retirer" | "voter" | "suivante" | "passer" | "prolonger";
export type EnvoiAnonymes = { geste: GesteAnonymes; n: number; /** Nombre déjà atteint, lettre ou siège, selon le geste. */ cible?: number; sujet?: number; texte?: string };

const de = (q: Anonymes, siege: number) => q.lettres.filter((l) => l.auteur === siege);
const peutEcrire = (q: Anonymes, siege: number) => q.table.includes(siege) && de(q, siege).length < q.parAuteur;
const tirer = (s: Soiree, quoi: string) => hasard(`${s.etat.graine}:anonymes:${s.etat.compteur}:${quoi}`);

function passerA(e: Etat, q: Anonymes, phase: PhaseAnonymes, debut: number, duree: number | null) {
  q.n++;
  q.phase = phase;
  Object.assign(e, { debut, fin: duree === null ? null : debut + duree, ouvert: true, pause: null });
}

export function ouvrirAnonymes(s: Soiree, t: number) {
  const e = s.etat;
  const table = actifs(s);
  arreterHorloge(e, t);
  e.etape = "anonymes";
  const q: Anonymes = { n: 0, phase: "ecriture", parAuteur: table.length < UNE_LETTRE ? 2 : 1, table, pages: {}, recue: 0, lettres: [], ouverte: null, rang: 0, candidats: [], voix: {} };
  e.anonymes = q;
  // Un joueur simulé écrit et vote tout seul.
  for (const auteur of table.filter((j) => e.robots.includes(j)))
    for (let k = 0; k < q.parAuteur; k++) q.lettres.push({ id: ++q.recue, auteur, sujet: (q.recue - 1) % SUJETS.length, texte: "Lettre d'essai, écrite par un joueur simulé." });
  passerA(e, q, "ecriture", t, DUREES.ecriture);
}

/** Tous ceux qu'on attendait ont fini : le temps de le voir, et on enchaîne. */
function hater(s: Soiree, t: number) {
  const e = s.etat;
  const q = e.anonymes!;
  const fini = q.phase === "ecriture" ? actifs(s).every((j) => e.robots.includes(j) || !peutEcrire(q, j)) : q.phase === "vote" && actifs(s).every((j) => q.voix[j]);
  if (fini) e.fin = Math.min(e.fin!, (e.pause ?? e.minuit.gele ?? t) + 1200 - GRACE);
}

/** La suivante, au hasard, jamais deux de suite du même auteur tant que c'est possible. Rend faux s'il n'en reste pas. */
function ouvrirSuivante(s: Soiree, t: number): boolean {
  const e = s.etat;
  const q = e.anonymes!;
  const dernier = q.ouverte?.auteur;
  q.ouverte = null;
  if (!q.lettres.length) return false;
  const apres = q.lettres.length - 1;
  // Celles qui laissent de quoi alterner jusqu'au bout.
  const sures = q.lettres.filter(({ auteur }) => auteur !== dernier && q.table.every((j) => de(q, j).length - Number(j === auteur) <= (j === auteur ? Math.floor(apres / 2) : Math.ceil(apres / 2))));
  const autres = q.lettres.filter((l) => l.auteur !== dernier);
  const choix = sures.length ? sures : autres.length ? autres : q.lettres;
  q.rang++;
  const lettre = choix[Math.floor(tirer(s, `lettre:${q.rang}`)() * choix.length)];
  Object.assign(q, { ouverte: lettre, lettres: q.lettres.filter((l) => l !== lettre), candidats: actifs(s).filter((j) => q.table.includes(j)), voix: {} });
  passerA(e, q, "lecture", t, lecture(lettre.texte));
  return true;
}

/** Les points d'une lettre. Avec deux lettres par joueur, tout est divisé par deux. */
export const pointsLettre = (parAuteur: 1 | 2, trompes: number) => ({ parVotant: 2 / parAuteur, gain: Math.floor(Math.min(4, trompes) / parAuteur) });
/** Le vote de l'auteur ne compte pas. */
function depouiller(q: Anonymes) {
  const auteur = q.ouverte!.auteur;
  const votants = Object.keys(q.voix).map(Number).filter((j) => j !== auteur);
  const trouve = votants.filter((j) => q.voix[j] === auteur);
  return { auteur, trouve, ...pointsLettre(q.parAuteur, votants.length - trouve.length) };
}

/** L'heure est venue. Rend vrai quand la partie est finie. */
export function suiteAnonymes(s: Soiree, t: number): boolean {
  const e = s.etat;
  const q = e.anonymes!;
  switch (q.phase) {
    case "ecriture":
      if (q.lettres.length >= LETTRES_MIN) return !ouvrirSuivante(s, t);
      passerA(e, q, "manque", t, null);
      return false;
    case "lecture":
      passerA(e, q, "vote", t, DUREES.vote);
      for (const j of e.robots.filter((r) => actifs(s).includes(r))) {
        const autres = q.candidats.filter((c) => c !== j);
        q.voix[j] = autres[Math.floor(tirer(s, `voix:${q.rang}:${j}`)() * autres.length)];
      }
      return false;
    case "vote":
      passerA(e, q, "votes", t, DUREES.votes);
      return false;
    case "votes": {
      const { auteur, trouve, parVotant, gain } = depouiller(q);
      for (const siege of trouve) s.points.push({ siege, points: parVotant, motif: MOTIF });
      if (gain) s.points.push({ siege: auteur, points: gain, motif: MOTIF });
      passerA(e, q, "auteur", t, null);
      return false;
    }
    default: return false;
  }
}

/** Rend vrai quand la partie est finie. */
export function agirAnonymes(s: Soiree, siege: number, a: EnvoiAnonymes, t: number): boolean {
  const e = s.etat;
  const q = e.anonymes;
  if (!q) return false;
  // Retirer sa lettre marche toujours, même quand l'étape vient de changer. Personne n'en est averti.
  if (a.geste === "retirer") {
    exiger(q.ouverte?.id !== a.cible || q.ouverte?.auteur !== siege, "Trop tard, ta lettre est ouverte.");
    q.lettres = q.lettres.filter((l) => l.id !== a.cible || l.auteur !== siege);
    return false;
  }
  // Deux appuis en même temps : le premier compte, l'autre arrive trop tard, sans un mot.
  if (q.n !== a.n) return false;
  const hote = ["suivante", "passer", "prolonger"].includes(a.geste);
  exiger(!hote || siege === e.hote, "Seul l'hôte peut faire ça.");
  exiger(e.pause === null || a.geste === "passer", "La partie est en pause.");
  switch (a.geste) {
    case "sujets":
      if (q.phase === "ecriture" && peutEcrire(q, siege) && a.cible === (q.pages[siege] ?? 0)) q.pages[siege] = a.cible + 1;
      return false;
    case "envoyer": {
      exiger(q.phase === "ecriture", "Trop tard, le sac est fermé.");
      if (!peutEcrire(q, siege) || de(q, siege).length !== a.cible) return false;
      const texte = nettoyerRegle((a.texte ?? "").replace(/\p{Cs}/gu, ""));
      exiger(texte, "Écris d'abord ta lettre.");
      exiger(texte.length <= LONGUEUR, `Ta lettre est trop longue : ${LONGUEUR} signes au plus.`);
      exiger(a.sujet !== undefined && SUJETS[a.sujet], "Choisis d'abord un sujet.");
      q.lettres.push({ id: ++q.recue, auteur: siege, sujet: a.sujet!, texte });
      hater(s, t);
      return false;
    }
    case "voter":
      exiger(q.phase === "vote", "Trop tard, le vote est fermé.");
      exiger(a.cible !== siege && q.candidats.includes(a.cible!), "Ce choix n'existe pas.");
      q.voix[siege] ??= a.cible!;
      hater(s, t);
      return false;
    case "prolonger":
      if (q.phase === "manque") passerA(e, q, "ecriture", t, DUREES.rallonge);
      return false;
    case "suivante":
      return q.phase === "auteur" && !ouvrirSuivante(s, t);
    case "passer": {
      if (!["lecture", "vote", "votes"].includes(q.phase)) return false;
      const enPause = e.pause !== null;
      const finie = !ouvrirSuivante(s, t);
      if (enPause && !finie) e.pause = t;
      return finie;
    }
  }
}

/** Il part avec ses lettres. Celle qui est déjà ouverte reste : la retirer le désignerait. */
export function quitterAnonymes(s: Soiree, siege: number, t: number) {
  const q = s.etat.anonymes;
  if (!q) return;
  q.lettres = q.lettres.filter((l) => l.auteur !== siege);
  hater(s, t);
}

export type VueAnonymes = {
  n: number;
  phase: PhaseAnonymes;
  parAuteur: 1 | 2;
  /** Combien de lettres sont arrivées, pendant l'écriture seulement. Jamais de qui. */
  recues: number;
  rang: number;
  /** Ce téléphone peut écrire ce soir. Faux pour un retardataire. */
  ecrit: boolean;
  page: number;
  sujets: { id: number; texte: string }[];
  /** Les miennes, tant qu'elles ne sont pas ouvertes. */
  miennes: { id: number; sujet: number; titre: string; texte: string }[];
  lettre: null | { sujet: string; texte: string };
  candidats: number[];
  repondu: number[];
  monVote: number | null;
  /** Qui a voté pour qui, une fois le vote fermé. */
  voix: [votant: number, pour: number][];
  /** À la révélation, et pas avant. */
  revele: null | { auteur: number; gain: number; parVotant: number };
  derniere: boolean;
};

export function vueAnonymes(s: Soiree, siege: number | null, place: (j: number) => number): VueAnonymes | null {
  const q = s.etat.anonymes;
  if (!q) return null;
  const ferme = q.phase === "votes" || q.phase === "auteur";
  const page = siege === null ? 0 : (q.pages[siege] ?? 0);
  const ecrit = siege !== null && q.table.includes(siege);
  const r = q.phase === "auteur" ? depouiller(q) : null;
  const debut = (page * 3) % SUJETS.length;
  return {
    n: q.n,
    phase: q.phase,
    parAuteur: q.parAuteur,
    recues: q.phase === "ecriture" || q.phase === "manque" ? q.lettres.length : 0,
    rang: q.rang,
    ecrit,
    page,
    sujets: ecrit && q.phase === "ecriture" ? melanger(SUJETS.map((texte, id) => ({ id, texte })), tirer(s, `sujets:${siege}`)).slice(debut, debut + 3) : [],
    miennes: siege === null ? [] : de(q, siege).map(({ id, sujet, texte }) => ({ id, sujet, titre: SUJETS[sujet], texte })),
    lettre: q.ouverte && { sujet: SUJETS[q.ouverte.sujet], texte: q.ouverte.texte },
    candidats: q.candidats.map(place),
    repondu: Object.keys(q.voix).map(Number).map(place).filter((i) => i >= 0),
    monVote: siege === null || !q.voix[siege] ? null : place(q.voix[siege]),
    voix: ferme ? Object.entries(q.voix).map(([votant, pour]) => [place(Number(votant)), place(pour)] as [number, number]).filter(([v]) => v >= 0) : [],
    revele: r && { auteur: place(r.auteur), gain: r.gain, parVotant: r.parVotant },
    derniere: q.lettres.length === 0,
  };
}
