/** Le Loup-Garou : les personnages et la composition d'une partie. Fait foi : docs/LOUP-GAROU.md, sections 2 et 3. */
export type Personnage = "loup" | "villageois" | "voyante" | "sorciere" | "chasseur" | "cupidon" | "salvateur" | "petite-fille";
export type Mode = "exact" | "mystere";
export type Fourchette = { min: number; max: number };
export type Reserve = Record<Personnage, number>;

export const PERSONNAGES: Record<Personnage, { nom: string; camp: "Loups" | "Village"; texte: string }> = {
  loup: { nom: "Loup-Garou", camp: "Loups", texte: "Chaque nuit, dévore un villageois avec ta meute." },
  villageois: { nom: "Villageois", camp: "Village", texte: "Aucun pouvoir. Observe, parle, et vote juste." },
  voyante: { nom: "Voyante", camp: "Village", texte: "Chaque nuit, regarde la carte d'un joueur." },
  sorciere: { nom: "Sorcière", camp: "Village", texte: "Une potion sauve, l'autre tue. Une fois chacune." },
  chasseur: { nom: "Chasseur", camp: "Village", texte: "À ta mort, tu emportes un joueur avec toi." },
  cupidon: { nom: "Cupidon", camp: "Village", texte: "La première nuit, lie deux joueurs par l'amour." },
  salvateur: { nom: "Salvateur", camp: "Village", texte: "Chaque nuit, protège un joueur des loups." },
  "petite-fille": { nom: "Petite Fille", camp: "Village", texte: "Entrouvre les yeux quand les loups chassent." },
};
export const TOUS = Object.keys(PERSONNAGES) as Personnage[];

export const MYSTERE_EN_PLUS = 3;
export const total = (r: Reserve) => TOUS.reduce((n, p) => n + r[p], 0);

/** Les compositions proposées (section 2.1). Les villageois complètent. */
export function proposer(joueurs: number, mode: Mode): { reserve: Reserve; loups: Fourchette } {
  const rang = joueurs <= 9 ? 0 : joueurs <= 11 ? 1 : joueurs <= 15 ? 2 : 3;
  const loup = (mode === "exact" ? [2, 2, 3, 4] : [2, 3, 4, 5])[rang];
  const r: Reserve = { loup, villageois: 0, voyante: 1, sorciere: 1, chasseur: 1, cupidon: rang > 0 ? 1 : 0, salvateur: rang > 1 ? 1 : 0, "petite-fille": rang > 2 ? 1 : 0 };
  r.villageois = joueurs + (mode === "mystere" ? MYSTERE_EN_PLUS : 0) - total(r);
  return { reserve: r, loups: [{ min: 2, max: 2 }, { min: 2, max: 3 }, { min: 2, max: 4 }, { min: 3, max: 5 }][rang] };
}

const cartes = (n: number) => `${n} carte${n > 1 ? "s" : ""}`;

/** Ce qui empêche de lancer, en clair. `null` : on peut y aller. */
export function blocage(joueurs: number, mode: Mode, r: Reserve, loups: Fourchette): string | null {
  const n = total(r);
  if (mode === "exact") {
    if (n < joueurs) return `Il manque ${cartes(joueurs - n)}.`;
    if (n > joueurs) return `Il y a ${cartes(n - joueurs)} en trop.`;
    return r.loup ? null : "Il faut au moins un loup.";
  }
  if (n <= joueurs) return `Ajoute au moins ${cartes(joueurs + 1 - n)}.`;
  if (loups.min < 1) return "Le minimum est d'un loup.";
  if (loups.min > loups.max) return "Le minimum dépasse le maximum.";
  if (loups.min > r.loup) return `La réserve n'a que ${r.loup} loup${r.loup > 1 ? "s" : ""}.`;
  // Sans assez d'autres cartes, le tirage prend forcément plus de loups que le maximum.
  const forces = joueurs - (n - r.loup);
  return forces > loups.max ? `Il sortirait au moins ${forces} loups.` : null;
}
