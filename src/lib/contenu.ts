import brut from "../../docs/contenu.json";

/** Espaces insécables devant la ponctuation double : jamais un « : » seul en début de ligne. */
const contenu: typeof brut = JSON.parse(JSON.stringify(brut).replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"));

type Effet = { cible: string; points: number };
export type Option = { texte: string; effets: Effet[]; mission?: { minutes: number; reussite: Effet[] }; regle?: string };
export type Enveloppe = { type?: string; texte: string; A: Option; B: Option };

const enveloppes = contenu.enveloppes as (Enveloppe & { id: string })[];
export const ENVELOPPE_DE_MINUIT = contenu.enveloppeDeMinuit as Enveloppe;

const trouver = <T extends { id: string }>(liste: T[], id: string): T => {
  const x = liste.find((e) => e.id === id);
  if (!x) throw new Error(`Contenu introuvable : ${id}`);
  return x;
};

/** Pire cas : les textes les plus longs du contenu. */
export const enveloppeDuSoir = (pire: boolean) => trouver(enveloppes, pire ? "E27" : "E01");
export const regleDuSoir = (pire: boolean, autre: boolean) => trouver(contenu.regles, autre ? "R14" : pire ? "R18" : "R05");
/** La mission déjà acceptée, visible dans la poche. */
export const MISSION = trouver(enveloppes, "E13");
/** Trois idées de questions, prises dans les exemples du contenu. */
export const idees = (tour: number) => [0, 1, 2].map((i) => contenu.regles[(tour * 3 + i) % contenu.regles.length].exempleQuestion);

const CIBLES: Record<string, string> = {
  moi: "toi",
  autres: "tous les autres",
  premier: "le premier",
  dernier: "le dernier",
  trois_derniers: "les trois derniers",
  hasard: "un joueur au hasard",
  tous: "tout le monde",
};

const signe = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

export function decrire(o: Option, x: string, y: string): string {
  const cible = (c: string) => (c === "X" ? x : c === "Y" ? y : (CIBLES[c] ?? c));
  if (o.mission) return `${signe(o.mission.reussite[0].points)} si c'est réussi en ${o.mission.minutes} min`;
  return o.effets.map((e) => `${signe(e.points)} pour ${cible(e.cible)}`).join(", ");
}

export const nommer = (texte: string, x: string, y: string) => texte.replaceAll("{X}", x).replaceAll("{Y}", y);

/** Phrases d'ambiance pour ceux qui n'ont pas reçu de vraie lettre. */
export const AMBIANCE = [
  "La guichetière te fait un clin d'œil. Rien pour toi, cette fois.",
  "Une enveloppe vide. Elle sent un peu la cire et la nuit.",
  "Le facteur s'est trompé de poche. Garde l'air mystérieux.",
  "Un vieux timbre, sans lettre. Quelqu'un d'autre a eu mieux.",
];
