import brut from "../../docs/contenu.json";

/** Espaces insécables devant la ponctuation double : jamais un « : » seul en début de ligne. */
const contenu: typeof brut = JSON.parse(JSON.stringify(brut).replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"));

export type Cible = "moi" | "autres" | "premier" | "dernier" | "trois_derniers" | "hasard" | "tous" | "X" | "Y";
export type Effet = { cible: Cible; points: number };
export type Option = {
  texte: string;
  effets: Effet[];
  hasard?: { chance: number; effets: Effet[] };
  differe?: { quand: "minuit"; effets: Effet[] };
  mission?: { minutes: number; reussite: Effet[] };
  regle?: string;
};
export type Enveloppe = { type?: string; texte: string; A: Option; B: Option; condition?: string; revelerSi?: "A" | "B" };

export const ENVELOPPES = contenu.enveloppes as (Enveloppe & { id: string })[];
export const ENVELOPPE_DE_MINUIT = contenu.enveloppeDeMinuit as Enveloppe;

const trouver = <T extends { id: string }>(liste: T[], id: string): T => {
  const x = liste.find((e) => e.id === id);
  if (!x) throw new Error(`Contenu introuvable : ${id}`);
  return x;
};

export const enveloppe = (id: string) => trouver(ENVELOPPES, id);

/** Pire cas : les textes les plus longs du contenu. */
export const enveloppeDuSoir = (pire: boolean) => trouver(ENVELOPPES, pire ? "E27" : "E01");
export const regleDuSoir = (pire: boolean, autre: boolean) => trouver(contenu.regles, autre ? "R14" : pire ? "R18" : "R05");
/** La mission déjà acceptée, visible dans la poche. */
export const MISSION = trouver(ENVELOPPES, "E13");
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
  if (o.hasard) return "Une chance sur deux";
  if (o.differe) return `${signe(o.differe.effets[0].points)} pour toi, à minuit`;
  return o.effets.map((e) => `${signe(e.points)} pour ${cible(e.cible)}`).join(", ");
}

export const nommer = (texte: string, x: string, y: string) => texte.replaceAll("{X}", x).replaceAll("{Y}", y);

/** Phrases d'ambiance pour ceux qui n'ont pas reçu de vraie lettre. */
export const AMBIANCE = [
  "La guichetière te fait un clin d'œil. Rien pour toi, cette fois.",
  "Une enveloppe vide. Elle sent un peu la cire et la nuit.",
  "Le facteur s'est trompé de poche. Garde l'air mystérieux.",
  "Un vieux timbre, sans lettre. Quelqu'un d'autre a eu mieux.",
  "Courrier non distribué. Motif : tu souriais trop.",
  "Cette lettre s'est perdue en 1987. Elle te salue quand même.",
  "Rien à lire. Hoche la tête comme si c'était grave.",
  "Le guichet a ton nom, mais plus ton courrier. C'est la nuit.",
  "Juste un trombone. Il est à toi maintenant.",
  "Une carte postale blanche. Il devait faire très beau.",
  "On t'a écrit, puis on a réfléchi. Dommage.",
  "Accusé de réception de rien du tout. Signé : personne.",
  "Le tampon a glissé, l'encre aussi. Tout est illisible.",
  "Ta lettre est restée coincée dans la boîte. Avec une chaussette.",
  "Une publicité pour des parapluies. Il ne pleut même pas.",
  "Fausse alerte. Souris, quelqu'un t'observe.",
  "Le préposé dort. Ne le réveille pas, il écrit mal.",
  "Un seul mot : « bientôt ». Le reste est resté au tri.",
  "Enveloppe de rechange. Elle n'a pas encore d'histoire.",
  "La réponse est non. On a perdu la question.",
  "Le sort t'a choisi. Pour rien, mais avec élégance.",
  "Un pigeon a relu ta lettre. Il a préféré la garder.",
  "Tarif de nuit : une lettre vide, un regard lourd de sens.",
  "Le facteur est passé. Tu étais déjà là. Il a paniqué.",
  "Pas de nouvelles, bonnes nouvelles. C'est écrit au dos.",
  "Cette page est vide exprès. Range-la avec les autres.",
  "Un cheveu, un timbre, aucun indice. Bonne chance.",
  "On cherche ton courrier. On cherche aussi le facteur.",
  "Quelqu'un a une vraie lettre. Ce n'est pas toi, mais fais semblant.",
  "La poste te remercie de ta patience. Et de ta discrétion.",
].map((t) => t.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"));

/** Ce que la poste annonce à tous. {X}, {Y} et {C} (la cible) sont nommés ; le destinataire, {D}, seulement si sa lettre le prévoyait. */
const ANNONCES: Record<string, Record<"A" | "B", [titre: string, detail: string]>> = {
  E01: { A: ["Quelqu'un a tout gardé.", "Et ne dira rien."], B: ["Quelqu'un a partagé.", "+1 point sous pli pour tous les autres."] },
  E02: { A: ["Quelqu'un a volé le premier.", "{C} y laisse 2 points."], B: ["Quelqu'un est resté sage.", "Le premier ne saura jamais que c'était son tour."] },
  E03: { A: ["{D}", "Voilà. Son nom en grand, et 4 points."], B: ["Quelqu'un fuit la gloire.", "Et empoche en silence."] },
  E04: { A: ["{D} a pris 2 points à {X}.", "À visage découvert."], B: ["Quelqu'un gâte {X}.", "+1 point, sans explication."] },
  E05: { A: ["Quelqu'un a laissé le dernier se noyer.", "Chacun pour soi."], B: ["Quelqu'un a aidé le dernier.", "+3 points pour {C}."] },
  E06: { A: ["Quelqu'un a lancé une pièce.", ""], B: ["Quelqu'un n'aime pas le hasard.", "La pièce est restée dans sa poche."] },
  E07: { A: ["Quelqu'un a partagé avec {X}.", "2 points chacun."], B: ["Quelqu'un n'a pensé qu'à soi.", "3 points, zéro remords."] },
  E08: { A: ["{D} avait une lettre.", "3 points contre un secret."], B: ["Quelqu'un garde un secret.", "Tu ne sauras pas lequel."] },
  E09: { A: ["Quelqu'un n'a pas su attendre.", "2 points, tout de suite."], B: ["Quelqu'un attend minuit.", "Une lettre reste cachetée jusque-là."] },
  E10: { A: ["{D} a donné 3 points à {X}.", "Demande-toi pourquoi."], B: ["{X} a failli être riche.", "Quelqu'un en a décidé autrement."] },
  E28: { A: ["{X} passe devant {Y}.", "+2 points pour {X}."], B: ["{Y} passe devant {X}.", "+2 points pour {Y}."] },
  E29: { A: ["Quelqu'un a pensé aux trois derniers.", "+2 points chacun."], B: ["Quelqu'un a oublié les derniers.", "Ils s'en souviendront."] },
  E30: { A: ["Le hasard a choisi {C}.", "+4 points, et aucun mérite."], B: ["Quelqu'un n'a pas tenté le hasard.", "Un inconnu vient de perdre 4 points."] },
};
export function annonceDe(id: string, choix: "A" | "B", noms: { D: string; C: string; X: string; Y: string }, gagne: boolean) {
  const lettre = enveloppe(id);
  const [titre, sinon] = ANNONCES[id]?.[choix] ?? (choix === "A" ? ["Quelqu'un a une mission.", "Méfie-toi des conversations bizarres."] : ["Quelqu'un a refusé une mission.", "La nuit est encore longue."]);
  const detail = !lettre[choix].hasard ? sinon : gagne ? "Elle est tombée du bon côté." : "Elle est tombée du mauvais côté.";
  const dire = (t: string) => t.replace(/\{(\w)\}/g, (_, c: string) => noms[c as "D" | "C" | "X" | "Y"]).replace(/\.\.$/, "."); // « Léa B. » finit déjà par un point.
  return { titre: dire(titre), detail: dire(detail) };
}

/** Ce qu'on demande à la cible quand quelqu'un dit avoir réussi sa mission. */
export const TEMOIN: Record<string, string> = {
  E11: "As-tu dit « évidemment » ?",
  E12: "As-tu raconté un souvenir de vacances ?",
  E13: "As-tu chanté une phrase d'une chanson ?",
  E14: "As-tu deviné un film préféré ?",
  E15: "As-tu expliqué quelque chose en détail ?",
  E16: "As-tu fait un compliment sur une tenue ?",
  E17: "As-tu porté un toast ?",
  E18: "As-tu dit un pays, une couleur et un animal ?",
  E19: "As-tu imité une célébrité ?",
  E20: "As-tu échangé ta place ?",
  E21: "As-tu avoué ta pire résolution ?",
  E22: "As-tu pris une photo de groupe ?",
  E23: "As-tu dit deux fois « tu as raison » ?",
  E24: "As-tu ri d'une blague ratée ?",
  E25: "As-tu pris une résolution pour 2027 ?",
  E26: "As-tu applaudi sans savoir pourquoi ?",
  E27: "Avez-vous eu une conversation absurde ?",
};
