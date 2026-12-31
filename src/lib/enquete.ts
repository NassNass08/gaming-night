// Trouve la règle (docs/TROUVE-LA-REGLE.md). Fonctions pures : l'heure est toujours un argument (ms).
// Le texte de la règle ne sort d'ici que par `vueEnquete`.
import { actifs, arreterHorloge, dernierePartie, exiger, type Etat, type Soiree } from "./soiree";
import { pointsRegle } from "./regles";
import { hasard, melanger } from "./tirage";

export const MINUTES = { min: 8, max: 15, defaut: 10 };
export const ENQUETEURS_MAX = 4;
export const SUSPECTS_MIN = 2;
export const LONGUEUR = 140;
/** Pour corriger un « Trouvé » ou un « Raté ». */
export const REMORDS = 5000;
export const MOTIF = "Trouve la règle";

export type ReglagesEnquete = { minutes: number; /** Sièges. */ enqueteurs: number[] };
export type PhaseEnquete = "ecriture" | "enquete" | "essai" | "verdict" | "fin";
export type Enquete = {
  /** Change à chaque étape : une action partie d'un écran dépassé ne compte pas. */
  n: number;
  phase: PhaseEnquete;
  enqueteurs: number[];
  regle: string;
  /** Siège du dernier à avoir enregistré la règle. */
  auteur: number | null;
  /** Durée totale et temps qui reste quand le chrono est arrêté, en ms. */
  duree: number;
  reste: number;
  rates: number;
  verdict: "trouve" | "rate" | null;
  /** Numéro de l'essai gagnant. */
  trouvee: number | null;
};
export type GesteEnquete = "ecrire" | "entrer" | "tenter" | "renoncer" | "trouve" | "rate" | "annuler" | "reveler";

/** Une ligne de texte simple. Les signes de contrôle ou de sens de lecture brouilleraient l'écran des autres. */
export const nettoyerRegle = (t: string) => t.replace(/\p{Cc}|[\u2028-\u202e\u2066-\u2069]/gu, " ").trim().replace(/\s+/g, " ");

const presents = (s: Soiree, q: Enquete) => q.enqueteurs.filter((j) => actifs(s).includes(j));

/** Ceux qui n'ont pas encore enquêté d'abord, au hasard. Un joueur simulé ne peut pas mener une enquête : il passe en dernier. */
export function proposer(s: Soiree): number[] {
  const e = s.etat;
  const fois = (j: number) => e.parties.filter((p) => p.statut === "finie" && p.enquete?.enqueteurs.includes(j)).length + (e.robots.includes(j) ? 1000 : 0);
  return melanger(actifs(s), hasard(`${e.graine}:enquete:${e.partie}:${e.compteur}`)).sort((a, b) => fois(a) - fois(b));
}

export function verifierEnquete(s: Soiree, r: ReglagesEnquete) {
  const equipe = new Set(r.enqueteurs.filter((j) => actifs(s).includes(j)));
  exiger(equipe.size === r.enqueteurs.length && equipe.size >= 1, "Choisis à nouveau les enquêteurs.");
  exiger(equipe.size <= ENQUETEURS_MAX, "Quatre enquêteurs au plus.");
  exiger(actifs(s).length - equipe.size >= SUSPECTS_MIN, "Il faut au moins deux suspects.");
}

function passerA(e: Etat, q: Enquete, phase: PhaseEnquete, debut: number, fin: number | null) {
  q.n++;
  q.phase = phase;
  Object.assign(e, { debut, fin, ouvert: true, pause: null });
}
/** Le chrono repart d'où il en était. */
const relancer = (e: Etat, q: Enquete, t: number) => passerA(e, q, "enquete", t + q.reste - q.duree, t + q.reste);

export function ouvrirEnquete(s: Soiree, r: ReglagesEnquete, t: number) {
  const e = s.etat;
  const duree = r.minutes * 60_000;
  arreterHorloge(e, t);
  e.etape = "enquete";
  e.enquete = { n: 0, phase: "ecriture", enqueteurs: r.enqueteurs.filter((j) => actifs(s).includes(j)), regle: "", auteur: null, duree, reste: duree, rates: 0, verdict: null, trouvee: null };
  passerA(e, e.enquete, "ecriture", t, null);
}

/** Rend vrai quand la partie est finie : la règle est révélée. */
export function agirEnquete(s: Soiree, siege: number, geste: GesteEnquete, n: number, texte: string, t: number): boolean {
  const e = s.etat;
  const q = e.enquete;
  // Deux appuis en même temps : le premier compte, l'autre arrive trop tard, sans un mot.
  if (!q || q.n !== n) return false;
  if (geste === "reveler") {
    exiger(siege === e.hote, "Seul l'hôte peut faire ça.");
    return q.phase === "enquete" || q.phase === "essai";
  }
  exiger(e.pause === null, "La partie est en pause.");
  const enqueteur = q.enqueteurs.includes(siege);
  exiger(enqueteur === (geste === "tenter" || geste === "renoncer"), enqueteur ? "C'est aux suspects de répondre." : "C'est aux enquêteurs de tenter.");
  switch (geste) {
    case "ecrire": {
      if (q.phase !== "ecriture") return false;
      const regle = nettoyerRegle(texte);
      exiger(regle, "Écris d'abord la règle.");
      exiger(regle.length <= LONGUEUR, `La règle est trop longue : ${LONGUEUR} signes au plus.`);
      q.regle = regle;
      q.auteur = siege;
      return false;
    }
    case "entrer":
      if (q.phase !== "ecriture") return false;
      exiger(q.regle, "Écris d'abord la règle.");
      relancer(e, q, t);
      return false;
    case "tenter":
      if (q.phase !== "enquete") return false;
      q.reste = Math.max(0, e.fin! - t);
      passerA(e, q, "essai", t, null);
      return false;
    case "renoncer":
      if (q.phase === "essai") relancer(e, q, t);
      return false;
    case "trouve":
    case "rate":
      if (q.phase !== "essai") return false;
      q.verdict = geste;
      passerA(e, q, "verdict", t, t + REMORDS);
      return false;
    case "annuler":
      if (q.phase !== "verdict") return false;
      q.verdict = null;
      passerA(e, q, "essai", t, null);
      return false;
  }
}

/** L'heure est venue : le verdict tombe, ou le temps est écoulé. Rend vrai quand la partie est finie. */
export function suiteEnquete(s: Soiree, t: number): boolean {
  const q = s.etat.enquete!;
  if (q.phase !== "verdict") return true;
  if (q.verdict === "trouve") {
    q.trouvee = q.rates + 1;
    return true;
  }
  q.verdict = null;
  q.rates++;
  if (q.rates === 3) return true;
  relancer(s.etat, q, t);
  return false;
}

/** Les points de la partie. Seuls les présents en reçoivent. */
export function solder(s: Soiree) {
  const q = s.etat.enquete!;
  for (const siege of actifs(s)) {
    const points = pointsRegle(q.enqueteurs.includes(siege) ? "enqueteur" : "suspect", q.trouvee);
    if (points) s.points.push({ siege, points, motif: MOTIF });
  }
  q.phase = "fin";
}

/** Plus personne pour enquêter : le chrono s'arrête, l'hôte arrête la partie. */
export const sansEnqueteur = (s: Soiree) => s.etat.enquete !== null && presents(s, s.etat.enquete).length === 0;

export type VueEnquete = {
  n: number;
  phase: PhaseEnquete;
  role: "enqueteur" | "suspect" | null;
  /** Positions des enquêteurs présents. */
  enqueteurs: number[];
  duree: number;
  /** Temps restant quand le chrono est arrêté par un essai. */
  reste: number;
  rates: number;
  trouvee: number | null;
  /** Les suspects la connaissent ; tous les autres l'apprennent à la fin. */
  regle: string | null;
  auteur: number | null;
  /** Pour les suspects seulement : ce que l'un d'eux vient de répondre. */
  verdict: Enquete["verdict"];
};

export function vueEnquete(s: Soiree, siege: number | null, place: (j: number) => number): VueEnquete | null {
  const e = s.etat;
  const q = e.etape === "bilan" ? dernierePartie(e)?.enquete : e.enquete;
  if (!q) return null;
  const role = siege === null || !actifs(s).includes(siege) ? null : q.enqueteurs.includes(siege) ? "enqueteur" : "suspect";
  const sait = role === "suspect";
  return {
    n: q.n,
    phase: q.phase,
    role,
    enqueteurs: presents(s, q).map(place),
    duree: q.duree,
    reste: q.reste,
    rates: q.rates,
    trouvee: q.trouvee,
    regle: sait || q.phase === "fin" ? q.regle : null,
    auteur: sait && q.auteur !== null && actifs(s).includes(q.auteur) ? place(q.auteur) : null,
    verdict: sait ? q.verdict : null,
  };
}
