/** Le Loup-Garou : les personnages et la composition d'une partie. Fait foi : docs/LOUP-GAROU.md, sections 2 et 3. */
import { melanger } from "./tirage";

export type Personnage = "loup" | "villageois" | "voyante" | "sorciere" | "chasseur" | "cupidon" | "salvateur" | "petite-fille" | "loup-noir" | "idiot";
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
  "loup-noir": { nom: "Loup Noir", camp: "Loups", texte: "Un loup. Une fois, ta victime change de camp." },
  idiot: { nom: "Idiot", camp: "Village", texte: "Si le village t'élimine, tu restes. Une fois." },
};
/** Le Loup Noir chasse avec la meute et compte comme un loup, partout. */
export const estLoup = (p: Personnage) => PERSONNAGES[p].camp === "Loups";
export const loupsDe = (r: Reserve) => r.loup + (r["loup-noir"] ?? 0);
export const TOUS = Object.keys(PERSONNAGES) as Personnage[];
/** Les personnages terminés : les autres n'apparaissent pas dans la grille, un Villageois les remplace. */
export const PRETS: Personnage[] = ["loup", "villageois", "voyante", "sorciere", "chasseur", "cupidon", "petite-fille", "loup-noir", "idiot"];

export const JOUEURS_MIN = 8;
/** `voix` : qui parle, la TV ou le téléphone de l'hôte. Les durées sont en secondes. */
export type ReglagesLoup = { mode: Mode; reserve: Reserve; loups: Fourchette; debat: number; nuit: 15 | 20 | 30; reveler: boolean; voix: "tv" | "hote" };
export const LOUPS_EN_PLUS = 15;
/** Le Loup Noir décide après la meute. La réserve est publique : ce délai ne trahit rien. */
export const NOIR_EN_PLUS = 10;
/** Cupidon scelle deux noms, pas un. */
export const CUPIDON_EN_PLUS = 10;
export const parDefaut = (joueurs: number): ReglagesLoup => ({ mode: "exact", ...proposer(joueurs, "exact"), debat: 240, nuit: 20, reveler: true, voix: "tv" });

export const MYSTERE_EN_PLUS = 3;
export const total = (r: Reserve) => TOUS.reduce((n, p) => n + (r[p] ?? 0), 0);

/** Les compositions proposées (section 2.1). Les villageois complètent. */
export function proposer(joueurs: number, mode: Mode): { reserve: Reserve; loups: Fourchette } {
  const rang = joueurs <= 9 ? 0 : joueurs <= 11 ? 1 : joueurs <= 15 ? 2 : 3;
  const loup = (mode === "exact" ? [2, 2, 3, 4] : [2, 3, 4, 5])[rang];
  const noir = rang > 1 ? 1 : 0;
  const r: Reserve = { loup: loup - noir, "loup-noir": noir, idiot: rang > 0 ? 1 : 0, villageois: 0, voyante: 1, sorciere: 1, chasseur: 1, cupidon: rang > 0 ? 1 : 0, salvateur: rang > 1 ? 1 : 0, "petite-fille": rang > 2 ? 1 : 0 };
  for (const p of TOUS) if (!PRETS.includes(p)) r[p] = 0;
  r.villageois = Math.max(0, joueurs + (mode === "mystere" ? MYSTERE_EN_PLUS : 0) - total(r));
  return { reserve: r, loups: [{ min: 2, max: 2 }, { min: 2, max: 3 }, { min: 2, max: 4 }, { min: 3, max: 5 }][rang] };
}

const cartes = (n: number) => `${n} carte${n > 1 ? "s" : ""}`;

/** Ce qui empêche de lancer, en clair. `null` : on peut y aller. */
export function blocage(joueurs: number, mode: Mode, r: Reserve, loups: Fourchette): string | null {
  if (joueurs < JOUEURS_MIN) return `Il faut être au moins ${JOUEURS_MIN}.`;
  const n = total(r);
  if (mode === "exact") {
    if (n < joueurs) return `Il manque ${cartes(joueurs - n)}.`;
    if (n > joueurs) return `Il y a ${cartes(n - joueurs)} en trop.`;
    return loupsDe(r) ? null : "Il faut au moins un loup.";
  }
  if (n <= joueurs) return `Ajoute au moins ${cartes(joueurs + 1 - n)}.`;
  if (loups.min < 1) return "Le minimum est d'un loup.";
  if (loups.min > loups.max) return "Le minimum dépasse le maximum.";
  const meute = loupsDe(r);
  if (loups.min > meute) return `La réserve n'a que ${meute} loup${meute > 1 ? "s" : ""}.`;
  // Sans assez d'autres cartes, le tirage prend forcément plus de loups que le maximum.
  const forces = joueurs - (n - meute);
  return forces > loups.max ? `Il sortirait au moins ${forces} loups.` : null;
}

/**
 * Distribue une carte par joueur. En mode mystère, on tire dans la réserve et on recommence jusqu'à respecter la fourchette.
 * Le reste est écarté, sans le dire à personne.
 */
export function distribuer(joueurs: number, { mode, reserve, loups }: Pick<ReglagesLoup, "mode" | "reserve" | "loups">, alea: () => number): { cartes: Personnage[]; ecartees: Personnage[] } {
  const paquet = TOUS.flatMap((p) => Array<Personnage>(reserve[p] ?? 0).fill(p));
  for (let essai = 0; essai < 20_000; essai++) {
    const melange = melanger(paquet, alea);
    const cartes = melange.slice(0, joueurs);
    const n = cartes.filter(estLoup).length;
    if (mode === "exact" || (n >= loups.min && n <= loups.max)) return { cartes, ecartees: melange.slice(joueurs) };
  }
  // Réglage possible mais presque jamais tiré : on prend le nombre de loups permis le plus proche, puis le sort fait le reste.
  const autres = melanger(paquet.filter((p) => !estLoup(p)), alea);
  const meute = melanger(paquet.filter(estLoup), alea);
  const n = Math.min(meute.length, loups.max, Math.max(loups.min, joueurs - autres.length));
  const cartes = melanger([...meute.slice(0, n), ...autres.slice(0, joueurs - n)], alea);
  return { cartes, ecartees: [...meute.slice(n), ...autres.slice(joueurs - n)] };
}
