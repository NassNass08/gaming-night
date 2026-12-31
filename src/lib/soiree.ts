// Ce que contient une soirée, et les questions qu'on lui pose. Aucune horloge : l'heure est toujours un argument (ms).
import type { Lieu } from "./contenu";
import type { Main } from "./regles";
import type { ReglagesLoup } from "./loup";
import type { Paires } from "./tirage";
import type { Enquete, ReglagesEnquete } from "./enquete";
import type { Anonymes } from "./anonymes";
import type { Village } from "./village";

export type Etape = "salon" | "libre" | "rencontre" | "nego" | "choix" | "revel" | "bilan" | "loup" | "enquete" | "anonymes" | "bonus" | "moments" | "podium";
export type Jeu = "pov" | "finale" | "loup" | "regle" | "anonymes";
/** Les jeux que l'hôte peut retirer du menu depuis ses réglages. */
export type JeuBonus = "anonymes";
export type AB = "A" | "B";

export type Manche = Paires & {
  /** 1 à 4, puis 5 pour la Grande Finale. */
  numero: number;
  cagnotte: number;
  /** Paire écoutée par le parieur. */
  ecoute: number;
  /** Par siège : partage ou vol, ou le pari du parieur. */
  choix: Record<number, string>;
  /** Sièges qui n'ont pas choisi à temps. */
  oublis: number[];
  /** Ordre de révélation, en indices de paires. */
  ordre: number[];
  /** Paires déjà révélées à tous. Le reste ne sort jamais du serveur. */
  revelees: number;
};

/** Une lettre distribuée. `x` et `y` : les sièges cités dans son texte. Plusieurs plis du même texte forment une lettre liée. */
export type Pli = { id: string; siege: number; x: number | null; y: number | null; /** Duel : l'ordre reçu. */ camp?: AB; saboteur?: true };
export type Vague = {
  n: number;
  debut: number;
  /** Après cette heure, une enveloppe fermée ne s'ouvre plus. */
  fin: number;
  /** Les vraies lettres. Leurs destinataires ne sortent jamais du serveur. */
  plis: Pli[];
  /** Tous ceux qui reçoivent une enveloppe, vraie ou vide. */
  table: number[];
  /** Par siège : l'heure d'ouverture. */
  ouvertes: Record<number, number>;
  choix: Record<number, AB>;
  /** Membres d'un pacte dont la lecture est finie sans décision : pour les autres, ils ont répondu comme tout le monde. */
  suspens: number[];
  /** Ceux pour qui le sort a choisi, faute de réponse. */
  sort?: number[];
};
/** Une mission acceptée, une équipe ou un duel. `fin` et `limite` se lisent sur l'horloge du temps libre. */
export type Mission = {
  id: string;
  genre: "mission" | "equipe" | "duel";
  /** Duel : d'abord celui qui a reçu A. */
  sieges: number[];
  saboteur: number | null;
  x: number | null;
  y: number | null;
  fin: number;
  /** Celui qui doit confirmer. Tant qu'il réfléchit, le chrono de la mission est arrêté. */
  juge: number | null;
  /** Après cette heure, la question passe à quelqu'un d'autre, ou tombe. */
  limite: number | null;
};
/** `arrive` : l'heure vraie de l'arrivée. Qui n'a pas regardé son téléphone depuis est absent. */
export type Pacte = { id: string; sieges: number[]; x: number | null; arrive?: number; fin: number; choix: Record<number, AB> };
export type Courrier = {
  mode: "normal" | "rare" | "pause";
  /** Heure de Paris, le 1er janvier, après laquelle plus aucune vague ne part. null : pas de fin. */
  arret: number | null;
  /** Nombre de vagues déjà parties. */
  n: number;
  /** Prochaine vague, sur l'horloge du temps libre. */
  prochaine: number | null;
  /** Textes déjà distribués, même en rejouant. Une trahison peut y figurer deux fois. */
  vus: string[];
  /** Par siège : nombre de lettres reçues dans la soirée. */
  recus: Record<number, number>;
  /** Servis par la dernière vague : pas deux fois de suite. */
  derniers: number[];
  /** Points perdus par une lettre, et qui les a pris. */
  pertes: { siege: number; points: number; par: number[] }[];
  /** Sièges déjà mêlés à chaque trahison : elle ne ressert qu'avec d'autres prénoms. */
  trahis: Record<string, number[]>;
  lieuxFermes: Lieu[];
  /** Lettres jamais ouvertes : elles attendent le retour de leur destinataire. */
  rangees: (Pli & { le: number })[];
  vague: Vague | null;
  missions: Mission[];
  pactes: Pacte[];
  accusations: { par: number; sur: number; issue: "juste" | "faux" | "rendu" }[];
  /** Nouvelles pour un seul joueur, dans son courrier. */
  billets: ({ siege: number } & Annonce)[];
  /** Ce qui s'est dénoué pendant une vague : annoncé juste après. */
  aDire: Annonce[];
  /** Lettres dont l'effet tombe à minuit. */
  differes: (Pli & { choix: AB })[];
  /** Le plus gros gain d'une lettre, sans nom. */
  record: number;
};
export type Annonce = { titre: string; detail: string };
export type Minuit = {
  /** null : minuit est passé. */
  heure: number | null;
  simule: boolean;
  etat: "attend" | "vote" | "tranche" | "decompte" | "passe";
  debut: number;
  fin: number;
  voix: Record<number, AB>;
  /** Heure à laquelle la soirée s'est arrêtée pour laisser passer minuit. */
  gele: number | null;
};

/** Ce que l'hôte peut régler sans changer les règles : par défaut, celles de docs/JEUX.md. */
export type Reglages = { manches: 1 | 2 | 3 | 4; nego: 30 | 60 | 90 };
export const REGLAGES: Reglages = { manches: 4, nego: 60 };

/** Un jeu lancé dans la soirée. Annulé, il garde ses manches ici : rien ne se supprime. */
export type PartieLancee = {
  id: number;
  jeu: Jeu;
  reglages: Reglages;
  statut: "en-cours" | "finie" | "arretee" | "annulee";
  /** Sa part de `manches` commence ici. */
  premiere: number;
  /** Sa part du journal des points. `au` : null tant qu'elle dure. */
  du: number;
  au: number | null;
  /** Manches qui ne comptent plus. */
  ecartees: Manche[];
  /** Ses points sont déjà partis dans une remise à zéro. */
  soldee?: true;
  /** Ce qui s'est passé au village. */
  village?: Village;
  /** Une partie de Trouve la règle terminée. */
  enquete?: Enquete;
};

/** De quoi revenir en arrière pendant 30 s. `ici` : l'instant exact où la partie s'est arrêtée. */
export type Retour = {
  fin: number;
  quoi: "partie" | "scores";
  statut: PartieLancee["statut"];
  ici: null | Pick<Etat, "etape" | "debut" | "fin" | "ouvert" | "pause" | "loup" | "enquete">;
  coeurTombe: boolean;
  /** Nombre de manches à remettre. */
  manches: number;
  lignes: Ligne[];
};

export type Etat = {
  /** Numéro de la soirée : il change quand on repart de zéro avec les mêmes joueurs. */
  partie: number;
  graine: string;
  hote: number;
  etape: Etape;
  /** Début et fin affichés. `ouvert` : faux pendant les 2 s qui précèdent une révélation. */
  debut: number;
  fin: number | null;
  ouvert: boolean;
  /** Heure de mise en pause. */
  pause: number | null;
  /** Les manches qui comptent, toutes parties confondues. */
  manches: Manche[];
  parties: PartieLancee[];
  /** Identifiant de la dernière partie lancée. Il ne repart jamais de zéro : une action en retard se reconnaît. */
  compteur: number;
  reglages: Reglages;
  retour: Retour | null;
  /** Longueur du journal des points quand la soirée a été fermée. */
  fermeture: number;
  /** Les soirées précédentes de cette table. */
  archives: { soiree: number; parties: PartieLancee[]; manches: Manche[] }[];
  /** La dernière action de l'hôte, en une phrase, pour tous les écrans. */
  avis: { n: number; texte: string; t: number };
  /** Change quand l'hôte demande à tous les écrans de repartir de ce que dit le serveur. */
  resync: number;
  /** Sièges partis d'eux-mêmes : ils reviennent quand ils veulent. */
  partis: number[];
  /** Par siège : empreinte d'un code de reprise donné par l'hôte. */
  codes: Record<number, string>;
  coeurTombe: boolean;
  /** Vote de minuit : B, la Grande Finale vaut 10. */
  vote: AB | null;
  /** L'horloge du temps libre : elle s'arrête pendant un jeu. */
  libre: { cumul: number; depuis: number | null };
  courrier: Courrier;
  annonce: { textes: Annonce[]; debut: number; fin: number } | null;
  /** Ce qui attend la fin du courrier en cours. */
  apres: Jeu | "minuit" | null;
  minuit: Minuit;
  /** La partie de Loup-Garou en cours : tout y est secret. */
  loup: Village | null;
  /** Les réglages de la dernière, pour rejouer. */
  reglagesLoup: ReglagesLoup | null;
  /** La partie de Trouve la règle en cours. Le texte de la règle y est secret. */
  enquete: Enquete | null;
  reglagesRegle: ReglagesEnquete | null;
  /** Les Lettres anonymes en cours. Tout s'efface à la fin : rien n'est gardé dans `parties`. */
  anonymes: Anonymes | null;
  /** L'interrupteur des jeux bonus. */
  fermes: JeuBonus[];
  /** L'interrupteur : le Loup-Garou disparaît du menu sans redéployer. */
  sansLoup: boolean;
  /** Joueurs simulés, pour essayer à quelques-uns. */
  robots: number[];
  /** Dernière fois que la TV a donné signe de vie. */
  tv: number;
  /** « Vous m'entendez ? » : 0, c'est la TV qui le dit ; sinon, ce siège. */
  essai: { n: number; ou: number };
};

export type Joueur = { siege: number; nom: string; retire: boolean; vu: number };
export type Ligne = { siege: number; points: number; motif: string };
export type Soiree = { code: string; version: number; etat: Etat; joueurs: Joueur[]; points: Ligne[] };

export class Refus extends Error {}
export const exiger = (ok: unknown, message: string) => {
  if (!ok) throw new Refus(message);
};

/** Un choix scellé à la dernière seconde a encore le temps d'arriver. */
export const GRACE = 1500;
export const FINALE = 5;
/** Le 31 décembre 2026 à minuit, heure de Paris. */
export const MINUIT = Date.UTC(2026, 11, 31, 23);

export const courrierNeuf = (vus: string[]): Courrier => ({ mode: "normal", arret: null, n: 0, prochaine: null, vus, recus: {}, derniers: [], pertes: [], trahis: {}, lieuxFermes: [], rangees: [], vague: null, missions: [], pactes: [], accusations: [], billets: [], aDire: [], differes: [], record: 0 });
/** Tout ce qui repart de zéro quand on rejoue. Les textes déjà lus restent exclus. */
export const partieNeuve = (vus: string[] = []) => ({ manches: [], parties: [], retour: null, fermeture: 0, coeurTombe: false, vote: null, libre: { cumul: 0, depuis: null }, courrier: courrierNeuf(vus), annonce: null, apres: null, loup: null, enquete: null, anonymes: null }) satisfies Partial<Etat>;
export const minuitNeuf = (heure: number | null = MINUIT, simule = false): Minuit => ({ heure, simule, etat: heure === null ? "passe" : "attend", debut: 0, fin: 0, voix: {}, gele: null });
export const etatInitial = (graine: string): Etat => ({ partie: 1, graine, hote: 1, etape: "salon", debut: 0, fin: null, ouvert: true, pause: null, compteur: 0, reglages: REGLAGES, archives: [], avis: { n: 0, texte: "", t: 0 }, resync: 0, partis: [], codes: {}, ...partieNeuve(), minuit: minuitNeuf(), reglagesLoup: null, reglagesRegle: null, sansLoup: false, fermes: [], robots: [], tv: 0, essai: { n: 0, ou: 0 } });

export const actifs = (s: Soiree) => s.joueurs.filter((j) => !j.retire).map((j) => j.siege);
export const mancheEnCours = (s: Soiree): Manche | undefined => s.etat.manches.at(-1);
/** La dernière partie qui compte encore, en cours ou finie. */
export const dernierePartie = (e: Etat) => e.parties.findLast((p) => p.statut !== "annulee");
export const manchesDe = (e: Etat, p: PartieLancee) => (p === dernierePartie(e) ? e.manches.slice(p.premiere) : []);
/** Les points que cette partie a distribués. */
export const lignesDe = (s: Soiree, p: PartieLancee) => s.points.slice(p.du, p.au ?? undefined).filter((l) => (p.jeu === "loup" ? /^Loup-Garou/ : p.jeu === "regle" ? /^Trouve la règle/ : p.jeu === "anonymes" ? /^Lettres anonymes/ : p.jeu === "finale" ? /^(Grande Finale|Cœur pur)/ : /^(Partage ou Vol|Manche arrêtée)/).test(l.motif));
/** Une manche est finie quand son dernier duel est ouvert. */
export const mancheFinie = (m: Manche) => m.ordre.length > 0 && m.revelees === m.ordre.length;
export const manchesFinies = (e: Etat, p: PartieLancee) => manchesDe(e, p).filter(mancheFinie).length;
export const participants = (m: Manche) => [...m.paires.flat(), ...(m.parieur === null ? [] : [m.parieur])];

/**
 * Un gain sous pli n'est connu que de son destinataire : s'il montait au classement, tout le monde saurait qui a reçu la lettre.
 * Il s'ajoute au total de tous au podium.
 */
export const SOUS_PLI = "Lettre sous pli";
export const LETTRE = "Lettre";
const denouement = (e: Etat) => e.etape === "bonus" || e.etape === "moments" || e.etape === "podium";
/** Le total affiché à tous. Jamais sous 0. */
export const total = (s: Soiree, siege: number) => s.points.reduce((t, l) => (l.siege === siege && (l.motif !== SOUS_PLI || denouement(s.etat)) ? Math.max(0, t + l.points) : t), 0);
export const sousPli = (s: Soiree, siege: number) => s.points.reduce((t, l) => (l.siege === siege && l.motif === SOUS_PLI ? t + l.points : t), 0);
/** Ajoute des points sans jamais faire passer un total sous 0. */
export function compter(s: Soiree, siege: number, points: number, motif: string) {
  const juste = Math.max(-total(s, siege), points);
  if (juste) s.points.push({ siege, points: juste, motif });
}

/** Tous ceux qui comptent encore : les présents, et les partis qui ont joué. */
export const affiches = (s: Soiree) => s.joueurs.filter((j) => !j.retire || s.points.some((l) => l.siege === j.siege && l.motif !== SOUS_PLI) || s.etat.manches.some((m) => participants(m).includes(j.siege)) || s.etat.loup?.cartes[j.siege] !== undefined || s.etat.anonymes?.candidats.includes(j.siege));

export function mainsRevelees(s: Soiree, siege: number): Main[] {
  return s.etat.manches.flatMap((m) => m.ordre.slice(0, m.revelees).flatMap((i) => (m.paires[i].includes(siege) ? [m.choix[siege] as Main] : [])));
}

/* ---------- L'horloge du temps libre ---------- */
export const tempsLibre = (e: Etat, t: number) => e.libre.cumul + (e.libre.depuis === null ? 0 : Math.max(0, t - e.libre.depuis));
/** L'heure vraie d'un instant de temps libre. null : l'horloge est arrêtée. */
export const heureLibre = (e: Etat, x: number) => (e.libre.depuis === null ? null : e.libre.depuis + x - e.libre.cumul);
export function arreterHorloge(e: Etat, t: number) {
  e.libre = { cumul: tempsLibre(e, t), depuis: null };
}
