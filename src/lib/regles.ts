// Règles pures (docs/JEUX.md). Aucun accès au contenu ni à l'écran.

export type Main = "partage" | "vol";
export type Pari = "partage" | "un-vol" | "deux-vols";
export type Role = "enqueteur" | "suspect" | "arbitre";
export type Classe = { index: number; nom: string; points: number; place: number };

/** Classement avec places partagées : 1, 1, 3… */
export function classer(noms: string[], points: number[]): Classe[] {
  return noms
    .map((nom, index) => ({ index, nom, points: points[index] ?? 0 }))
    .sort((a, b) => b.points - a.points || a.index - b.index)
    .map((j, _, tous) => ({ ...j, place: tous.findIndex((k) => k.points === j.points) + 1 }));
}

export function gains(a: Main, b: Main, cagnotte: number): [number, number] {
  if (a === "partage" && b === "partage") return [cagnotte / 2, cagnotte / 2];
  if (a === "vol" && b === "vol") return [0, 0];
  return a === "vol" ? [cagnotte, 0] : [0, cagnotte];
}

export function resultatPari(a: Main, b: Main): Pari {
  const vols = Number(a === "vol") + Number(b === "vol");
  return vols === 0 ? "partage" : vols === 1 ? "un-vol" : "deux-vols";
}

/** Paires voisines dans l'ordre donné ; le dernier est parieur si le nombre est impair. */
export function apparier(ordre: number[]): { paires: [number, number][]; parieur: number | null } {
  const paires: [number, number][] = [];
  for (let i = 0; i + 1 < ordre.length; i += 2) paires.push([ordre[i], ordre[i + 1]]);
  return { paires, parieur: ordre.length % 2 ? ordre[ordre.length - 1] : null };
}

/** La révélation la plus surprenante passe en dernier : partages, doubles vols, puis trahisons. */
export function ordreRevelation(paires: [number, number][], main: (j: number) => Main): [number, number][] {
  const surprise = { partage: 0, "deux-vols": 1, "un-vol": 2 };
  const note = ([a, b]: [number, number]) => surprise[resultatPari(main(a), main(b))];
  return [...paires].sort((p, q) => note(p) - note(q));
}

/** Nombre d'enquêteurs de la première manche, pour 10 à 15 joueurs. */
export const nbEnqueteurs = (joueurs: number) => Math.ceil(joueurs / 4);

/** Points d'une manche de Trouve la règle. `essai` : numéro de l'essai gagnant, ou null. */
export function pointsRegle(role: Role, essai: number | null, fautesTotal: number, mesFautes: number) {
  if (role === "arbitre") return 2;
  if (role === "enqueteur") return (essai ? 6 - essai : 0) + Math.min(2, fautesTotal);
  return (essai ? 0 : 2) + (mesFautes === 0 ? 1 : 0);
}
