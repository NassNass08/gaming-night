// Le déroulé de la soirée, en fonctions pures : aucune base, aucune horloge. L'heure est toujours un argument (ms).
import { classer, gains, ordreRevelation, resultatPari, type Main } from "./regles";
import { hasard, tirerFinale, tirerPaires, type Paires } from "./tirage";

export type Etape = "salon" | "libre" | "rencontre" | "nego" | "choix" | "revel" | "bilan" | "bonus" | "moments" | "podium";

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

export type Etat = {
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
  manches: Manche[];
  coeurTombe: boolean;
  /** Vote de minuit : B, la Grande Finale vaut 10. */
  vote: "A" | "B" | null;
};

export type Joueur = { siege: number; nom: string; retire: boolean; vu: number };
export type Ligne = { siege: number; points: number; motif: string };
export type Soiree = { code: string; version: number; etat: Etat; joueurs: Joueur[]; points: Ligne[] };

export const MAX_JOUEURS = 16;
export const MANCHES = 4;
export const FINALE = 5;
export const AVANCE = 2000;
/** Un choix scellé à la dernière seconde a encore le temps d'arriver. */
export const GRACE = 1500;
export const ABSENCE = 30_000;
export const DUREES: Partial<Record<Etape, number>> = { rencontre: 15_000, nego: 60_000, choix: 15_000, revel: 8000, bilan: 12_000, bonus: 10_000, moments: 10_000 };
const CAGNOTTES = [2, 2, 4, 4];

export class Refus extends Error {}

export const etatInitial = (graine: string): Etat => ({ partie: 1, graine, hote: 1, etape: "salon", debut: 0, fin: null, ouvert: true, pause: null, manches: [], coeurTombe: false, vote: null });

export const actifs = (s: Soiree) => s.joueurs.filter((j) => !j.retire).map((j) => j.siege);
export const total = (s: Soiree, siege: number) => s.points.reduce((t, l) => (l.siege === siege ? Math.max(0, t + l.points) : t), 0);
export const mancheEnCours = (s: Soiree): Manche | undefined => s.etat.manches.at(-1);

/** Tous ceux qui comptent encore : les présents, et les partis qui ont joué. */
export const affiches = (s: Soiree) => s.joueurs.filter((j) => !j.retire || s.points.some((l) => l.siege === j.siege) || s.etat.manches.some((m) => participants(m).includes(j.siege)));
export const participants = (m: Manche) => [...m.paires.flat(), ...(m.parieur === null ? [] : [m.parieur])];

export const peutJouer = (s: Soiree) => s.etat.manches.length < MANCHES;
export const peutFinale = (s: Soiree) => s.etat.manches.length === MANCHES;

export function mainsRevelees(s: Soiree, siege: number): Main[] {
  return s.etat.manches.flatMap((m) => m.ordre.slice(0, m.revelees).flatMap((i) => (m.paires[i].includes(siege) ? [m.choix[siege] as Main] : [])));
}

export const coeursPurs = (s: Soiree) => actifs(s).filter((j) => {
  const mains = mainsRevelees(s, j);
  return mains.length > 0 && mains.every((m) => m === "partage");
});

/** Heure à laquelle la partie doit avancer toute seule. */
export function echeance(e: Etat): number | null {
  if (e.pause !== null) return null;
  if (!e.ouvert) return e.debut;
  return e.fin === null ? null : e.fin + (e.etape === "choix" ? GRACE : 0);
}

function entrer(e: Etat, etape: Etape, debut: number, ouvert = true) {
  const duree = DUREES[etape];
  Object.assign(e, { etape, debut, ouvert, fin: duree === undefined ? null : debut + duree, pause: null });
}

function nouvelleManche(s: Soiree, numero: number, debut: number) {
  const e = s.etat;
  const joueurs = actifs(s);
  if (joueurs.length < 2) return entrer(e, e.manches.length ? "bilan" : "libre", debut);
  const finale = numero === FINALE;
  const rangs = classer(joueurs.map(String), joueurs.map((j) => total(s, j))).map((c) => joueurs[c.index]);
  const tirage = finale ? tirerFinale(rangs, e.manches) : tirerPaires(joueurs, e.manches, hasard(`${e.graine}:${e.partie}:${numero}`));
  e.manches.push({ ...tirage, numero, cagnotte: finale ? (e.vote === "B" ? 10 : 6) : CAGNOTTES[numero - 1], ecoute: 0, choix: {}, oublis: [], ordre: [], revelees: 0 });
  entrer(e, "rencontre", debut);
}

function fermerChoix(m: Manche) {
  const joueurs = m.paires.flat();
  m.oublis = joueurs.filter((j) => !m.choix[j]);
  for (const j of m.oublis) m.choix[j] = "partage";
  const ordonnees = ordreRevelation(m.paires, (j) => m.choix[j] as Main);
  m.ordre = ordonnees.map((p) => m.paires.indexOf(p));
}

export function resultat(m: Manche, i: number) {
  const [a, b] = m.paires[i];
  const mains: [Main, Main] = [m.choix[a] as Main, m.choix[b] as Main];
  const parieur = m.parieur !== null && m.ecoute === i ? { siege: m.parieur, gagne: m.choix[m.parieur] === resultatPari(...mains) } : null;
  return { a, b, mains, gains: gains(...mains, m.cagnotte), parieur };
}

/** Le cachet cède : à partir d'ici, et pas avant, le résultat de la paire est public et ses points sont comptés. */
function reveler(s: Soiree) {
  const m = mancheEnCours(s)!;
  const { a, b, gains: [ga, gb], parieur } = resultat(m, m.ordre[m.revelees]);
  m.revelees++;
  const motif = m.numero === FINALE ? "Grande Finale" : `Partage ou Vol, manche ${m.numero}`;
  if (ga) s.points.push({ siege: a, points: ga, motif });
  if (gb) s.points.push({ siege: b, points: gb, motif });
  if (parieur?.gagne) s.points.push({ siege: parieur.siege, points: m.cagnotte / 2, motif: `${motif}, pari` });
}

function coeurs(s: Soiree) {
  if (s.etat.coeurTombe) return;
  s.etat.coeurTombe = true;
  for (const siege of coeursPurs(s)) s.points.push({ siege, points: 4, motif: "Cœur pur" });
}

/** Passe à la suite. `debut` : l'heure à laquelle la suite commence. */
function suite(s: Soiree, debut: number, saute: boolean) {
  const e = s.etat;
  const m = mancheEnCours(s);
  switch (e.etape) {
    case "rencontre": return entrer(e, "nego", debut);
    case "nego": return entrer(e, "choix", debut);
    case "choix":
      fermerChoix(m!);
      return entrer(e, "revel", debut + AVANCE, false);
    case "revel":
      if (!e.ouvert) {
        e.ouvert = true;
        return reveler(s);
      }
      if (m!.revelees < m!.ordre.length) {
        // En temps normal, l'heure du duel suivant est connue depuis 8 s : il s'enchaîne. S'il est avancé, on prévient 2 s avant.
        entrer(e, "revel", saute ? debut + AVANCE : debut, !saute);
        return saute ? undefined : reveler(s);
      }
      if (m!.numero < MANCHES) return nouvelleManche(s, m!.numero + 1, debut);
      if (m!.numero === FINALE) coeurs(s);
      return entrer(e, "bilan", debut);
    case "bilan": return entrer(e, "libre", debut);
    case "bonus": return entrer(e, "moments", debut);
    case "moments": return entrer(e, "podium", debut + AVANCE, false);
    case "podium":
      e.ouvert = true;
      return;
  }
}

/** Avance si l'échéance est passée. Une seule étape à la fois, et jamais deux fois la même. */
export function avancer(s: Soiree, maintenant: number): boolean {
  const prevue = echeance(s.etat);
  if (prevue === null || maintenant < prevue) return false;
  // Tout le monde dormait : on reprend à maintenant au lieu de dérouler la partie d'un coup.
  const enRetard = maintenant - prevue > 3000;
  if (enRetard && !s.etat.ouvert) decaler(s.etat, maintenant - prevue);
  suite(s, enRetard ? maintenant : prevue, enRetard);
  return true;
}

function decaler(e: Etat, ms: number) {
  e.debut += ms;
  if (e.fin !== null) e.fin += ms;
}

/** Désigne l'instant exact du jeu : une action en retard ne touche pas l'instant suivant. */
export const instant = (e: Etat) => `${e.partie}:${e.etape}:${e.manches.length}:${e.manches.at(-1)?.revelees ?? 0}:${Number(e.ouvert)}`;

export type Action =
  | { type: "ouvrir" | "pause" | "reprendre" | "clore" | "rejouer" | "guichet" }
  | { type: "lancer"; jeu: "pov" | "finale" }
  | { type: "passer"; instant: string }
  | { type: "retirer"; siege: number }
  | { type: "corriger"; siege: number; points: number }
  | { type: "ecouter"; manche: number; paire: number }
  | { type: "choisir"; manche: number; valeur: string };

const exiger = (ok: unknown, message: string) => {
  if (!ok) throw new Refus(message);
};

export function agir(s: Soiree, siege: number, a: Action, maintenant: number) {
  const e = s.etat;
  const m = mancheEnCours(s);
  const moi = s.joueurs.find((j) => j.siege === siege);
  exiger(moi && !moi.retire, "Tu n'es plus dans la soirée.");

  switch (a.type) {
    case "guichet": {
      const hote = s.joueurs.find((j) => j.siege === e.hote);
      if (siege === e.hote) return;
      exiger(!hote || hote.retire || maintenant - hote.vu >= ABSENCE, "Le guichet est déjà tenu.");
      e.hote = siege;
      return;
    }
    case "ecouter":
      exiger(m && m.numero === a.manche && m.parieur === siege && e.etape === "rencontre" && m.paires[a.paire], "Trop tard pour changer de paire.");
      m!.ecoute = a.paire;
      return;
    case "choisir": {
      exiger(e.etape === "choix" && e.pause === null && m && m.numero === a.manche, "Trop tard, les cachets sont fermés.");
      exiger((siege === m!.parieur ? ["partage", "un-vol", "deux-vols"] : m!.paires.flat().includes(siege) ? ["partage", "vol"] : []).includes(a.valeur), "Ce choix n'existe pas.");
      // Ce qui est cacheté l'est pour de bon.
      if (m!.choix[siege]) return;
      m!.choix[siege] = a.valeur;
      // Tout le monde a répondu : le temps de voir le dernier sceau, et on enchaîne.
      const partis = s.joueurs.filter((j) => j.retire).map((j) => j.siege);
      if (participants(m!).every((j) => m!.choix[j] || partis.includes(j))) e.fin = Math.min(e.fin!, maintenant + 1200 - GRACE);
      return;
    }
  }

  exiger(siege === e.hote, "Seul le guichet peut faire ça.");
  switch (a.type) {
    case "ouvrir":
      exiger(e.etape === "salon", "La soirée est déjà ouverte.");
      return entrer(e, "libre", maintenant);
    case "lancer":
      exiger(e.etape === "libre", "Un jeu est déjà en cours.");
      exiger(actifs(s).length >= 2, "Il faut être au moins deux.");
      exiger(a.jeu === "finale" ? peutFinale(s) : peutJouer(s), "Ce jeu n'est pas disponible.");
      return nouvelleManche(s, e.manches.length + 1, maintenant);
    case "passer":
      if (a.instant !== instant(e) || !e.ouvert || e.fin === null) return;
      return suite(s, maintenant, true);
    case "pause":
      exiger(e.fin !== null || !e.ouvert, "Rien à mettre en pause.");
      e.pause ??= maintenant;
      return;
    case "reprendre":
      if (e.pause === null) return;
      decaler(e, maintenant - e.pause);
      e.pause = null;
      return;
    case "retirer": {
      exiger(a.siege !== e.hote, "Le guichet ne peut pas se retirer lui-même.");
      const j = s.joueurs.find((x) => x.siege === a.siege);
      exiger(j, "Joueur introuvable.");
      j!.retire = true;
      return;
    }
    case "corriger": {
      exiger(s.joueurs.some((j) => j.siege === a.siege), "Joueur introuvable.");
      const points = Math.max(-total(s, a.siege), a.points);
      if (points) s.points.push({ siege: a.siege, points, motif: "Correction" });
      return;
    }
    case "clore": {
      exiger(e.etape === "libre", "Termine d'abord le jeu en cours.");
      const reste = !e.coeurTombe && coeursPurs(s).length > 0;
      coeurs(s);
      return e.manches.length ? entrer(e, reste ? "bonus" : "moments", maintenant) : entrer(e, "podium", maintenant + AVANCE, false);
    }
    case "rejouer":
      exiger(e.etape === "podium", "La soirée n'est pas finie.");
      Object.assign(e, { partie: e.partie + 1, manches: [], coeurTombe: false, vote: null });
      s.points = [];
      return entrer(e, "salon", maintenant);
  }
}
