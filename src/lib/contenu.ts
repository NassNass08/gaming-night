import brut from "../../docs/enveloppes-v2/contenu.json";

/** Espaces insécables devant la ponctuation double : jamais un « : » seul en début de ligne. */
const contenu: typeof brut = JSON.parse(JSON.stringify(brut).replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"));

export type Cible = "moi" | "autres" | "premier" | "dernier" | "trois_premiers" | "trois_derniers" | "hasard" | "tous" | "X" | "Y";
export type Effet = { cible: Cible; points: number };
export type Option = {
  texte: string;
  effets: Effet[];
  hasard?: { chance: number; effets: Effet[] };
  differe?: { quand: "minuit"; effets: Effet[] };
  mission?: { minutes: number; reussite: Effet[] };
  /** Le nom du dernier voleur, pour le destinataire seul. */
  revelation?: "dernier_voleur";
  /** L'app donne deux noms, sans dire lequel. */
  annonceSuspects?: ["moi", "Y"];
  regle?: string;
};
export type Famille = "mission" | "dilemme" | "trahison" | "groupe" | "equipe" | "duel";
export type Lieu = "etage" | "cuisine" | "canape" | "salon" | "table" | "couloir";
export type LigneDePacte = { loyal: number; traitre: number; cible?: number; reveler?: "tous" | "loyaux" | "loyaux_a_X" };
export type Enveloppe = {
  type?: Famille;
  titre?: string;
  texte: string;
  A: Option;
  B: Option;
  condition?: string;
  revelerSi?: "A" | "B";
  lieu?: Lieu;
  auGrandJour?: boolean;
  validateur?: "X" | "temoin";
  /** Un pacte. A trahit, B est loyal. */
  groupe?: { taille: number; bareme: Record<string, LigneDePacte> };
  cible?: "premier";
  equipe?: { taille: number; minutes: number; reussite: number; saboteur?: { nombre: 1; siEchec: number } };
  duel?: { taille: number; minutes: number; gain: number; question: string; siOui: "A" | "B"; siNon: "A" | "B" };
};
export type Lettre = Enveloppe & { id: string; type: Famille };

/** Une équipe n'a rien à choisir, un duel n'a que des ordres : on complète, pour que toutes les lettres aient la même forme. */
export const ENVELOPPES = (contenu.enveloppes as unknown as Lettre[]).map((l): Lettre => ({ ...l, texte: l.texte ?? "", A: { ...l.A, texte: l.A?.texte ?? "", effets: l.A?.effets ?? [] }, B: { ...l.B, texte: l.B?.texte ?? "", effets: l.B?.effets ?? [] } }));
export const ENVELOPPE_DE_MINUIT = contenu.enveloppeDeMinuit as Enveloppe;
export const { rythme: RYTHME, demasquer: DEMASQUER } = contenu;
/** Où l'on peut jouer. Une lettre dont le lieu est fermé n'est pas tirée. */
export const LIEUX: Record<Lieu, string> = { salon: "Le salon", canape: "Le canapé", table: "La table", cuisine: "La cuisine", couloir: "Le couloir", etage: "L'étage" };
/** Combien de joueurs reçoivent cette lettre ensemble. */
export const tailleDe = (l: Enveloppe) => (l.groupe ?? l.equipe ?? l.duel)?.taille ?? 1;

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
  trois_premiers: "chacun des trois premiers",
  trois_derniers: "les trois derniers",
  hasard: "un joueur au hasard",
  tous: "tout le monde",
};

const signe = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

export function decrire(o: Option, x: string, y: string): string {
  const cible = (c: string) => (c === "X" ? x : c === "Y" ? y : (CIBLES[c] ?? c));
  if (o.mission) return `${signe(o.mission.reussite[0].points)} si c'est réussi en ${o.mission.minutes} min`;
  if (o.hasard) return "Une chance sur deux";
  if (o.revelation) return "Un nom, pour toi seul, dans ton courrier";
  if (o.differe) return `${signe(o.differe.effets[0].points)} pour toi, à minuit`;
  return o.effets.map((e) => `${signe(e.points)} pour ${cible(e.cible)}`).join(", ");
}

/** Ce que vaut A ou B dans un pacte, sans dire lequel trahit : le texte de la lettre s'en charge. */
export function decrirePacte(l: Enveloppe, choix: "A" | "B"): string {
  const { bareme } = l.groupe!;
  const compte: Record<string, string> = choix === "A" ? { "1": "Seul", "2": "À deux", "2+": "À deux ou plus", "3": "À trois", "3+": "À trois ou plus" } : { "0": "0 A", "1": "1 A", "2": "2 A", "2+": "2 A ou plus", "3+": "3 A ou plus" };
  const lignes = Object.entries(bareme).flatMap(([n, v]) => (choix === "A" ? n !== "0" : n !== String(l.groupe!.taille)) ? [{ n, points: choix === "A" ? v.traitre : v.loyal }] : []);
  if (lignes.every((x) => x.points === lignes[0].points)) return `${signe(lignes[0].points)}, quoi qu'il arrive`;
  return [...lignes.filter((x) => x.points).map((x) => `${compte[x.n]}\u00a0: ${signe(x.points)}`), ...(lignes.some((x) => !x.points) ? ["Sinon\u00a00"] : [])].join(". ");
}

export const nommer = (texte: string, x: string, y: string) => texte.replaceAll("{X}", x).replaceAll("{Y}", y).replace(/\.\.$/, ".");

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
  E02: { A: ["Quelqu'un a volé le premier.", "{C} devrait recompter ses points."], B: ["Quelqu'un est resté sage.", "Le premier ne saura jamais que c'était son tour."] },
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
  E31: { A: ["On a volé {X}.", "Quelqu'un sourit. Cherche bien."], B: ["Quelqu'un a épargné {X}.", "La tentation était forte."] },
  E32: { A: ["On a volé {X}.", "C'est {P} ou {Q}."], B: ["Quelqu'un a failli voler.", "Et accuser un innocent avec."] },
  E33: { A: ["Quelqu'un a taxé les trois premiers.", "Ils devraient recompter leurs points."], B: ["Les trois premiers l'ont échappé belle.", "Ils ne sauront pas de peu."] },
  E34: { A: ["{X} reçoit un sourire, {Y} un couteau.", "Même expéditeur."], B: ["Quelqu'un n'a fait de mal à personne.", "Ça arrive."] },
  E35: { A: ["Quelqu'un a posé une question.", "La poste a répondu, à voix basse."], B: ["Quelqu'un a choisi de ne pas savoir.", "Contre 2 points."] },
};

/** Le dénouement d'un pacte, selon le nombre de A. {N} : les noms que la lettre permet de révéler. */
const PACTES: Record<string, Record<string, [titre: string, detail: string]>> = {
  G01: { "0": ["Un pacte à deux a tenu.", "Deux personnes de parole. Ça existe."], "1": ["Un pacte à deux vient de casser.", "L'un a tenu parole. L'autre a tout pris."], "2": ["Deux traîtres se sont trouvés.", "Aucun point. Ils se méritent."] },
  G02: { "0": ["Le coffre à trois clés est intact.", "Trois gardiens, et pas un voleur."], "1": ["Le coffre à trois clés est vide.", "Un gardien est parti avec."], "2+": ["Bousculade devant le coffre.", "Trop de voleurs. Personne n'a rien."] },
  G03: { "0": ["Deux personnes se sont tues.", "Elles ne savent même pas avec qui."], "1": ["{N} avait un secret.", "Quelqu'un d'autre l'a dénoncé."], "2": ["{N} se sont dénoncés.", "L'un l'autre, en même temps."] },
  G04: { "0": ["Un complot a dépouillé {X}.", "Trois personnes, et personne n'a parlé."], "1": ["Un complot contre {X} a échoué.", "Quelqu'un a parlé. {X} trouvera des noms dans son courrier."], "2+": ["Un complot contre {X} a échoué.", "Trop de bavards."] },
  G05: { "0": ["Cinq personnes ont fait tomber {X}.", "Unanimes. C'est rare."], "1": ["{X} a senti passer la lame.", "Quelqu'un avait prévenu, un peu tard."], "2+": ["{X} reste debout.", "Le complot avait trop de cœur."] },
  G06: { "0": ["Une cagnotte partagée en quatre.", "À parts égales. La poste est émue."], "1": ["Quelqu'un s'est servi d'abord.", "Trois autres ont eu les miettes."], "2": ["Deux mains dans la même cagnotte.", "Il ne restait rien pour les autres."], "3+": ["La cagnotte a disparu.", "Trop de mains, plus de points."] },
  G07: { "0": ["Cinq personnes raisonnables.", "2 points chacune. Bravo, on s'ennuie."], "1": ["Un gourmand a tout avalé.", "5 points, d'une seule bouchée."], "2": ["Deux gourmands sont passés.", "5 points chacun. Un de plus et c'était la panne."], "3+": ["Trop de gourmands.", "Ils repartent le ventre vide."] },
  G08: { "0": ["Trois volontaires pour un sacrifice.", "Personne n'en demandait autant."], "1": ["Deux personnes se sont sacrifiées.", "La troisième a regardé ailleurs."], "2": ["Quelqu'un s'est sacrifié pour deux autres.", "Ils ne diront pas merci."], "3": ["{N}\u00a0: ce ne sera personne.", "Trois noms, zéro volontaire."] },
  G09: { "0": ["Un mur a tenu.", "Quatre paires de bras, aucun lâche."], "1": ["Un mur a tenu, malgré un lâche.", "Il a même gagné plus que les autres."], "2+": ["Un mur s'est écroulé.", "Il ne supportait qu'un lâche."] },
};
const EQUIPES: Record<string, string> = { Q01: "Les mains gauches, ce n'était pas un hasard.", Q02: "Et {X} n'avait rien oublié du tout.", Q03: "La chanson, c'était un coup monté.", Q04: "Le silence, c'était un coup monté.", Q05: "La ola, c'était un coup monté." };

/** Un nom déjà fini par un point (« Léa B. ») n'en prend pas un second. */
const remplir = (t: string, noms: Record<string, string>) => t.replace(/\{(\w)\}/g, (_, c: string) => noms[c] ?? "").replace(/\.\.$/, ".");
export const ligneDePacte = (id: string, traitres: number): [cle: string, ligne: LigneDePacte] => {
  const bareme = Object.entries(enveloppe(id).groupe!.bareme);
  return bareme.find(([k]) => k === String(traitres)) ?? bareme.findLast(([k]) => k.endsWith("+") && traitres >= parseInt(k))!;
};
export function annoncePacte(id: string, cle: string, noms: { N: string; X: string }) {
  const [titre, detail] = PACTES[id][cle];
  return { titre: remplir(titre, noms), detail: remplir(detail, noms) };
}
export const annonceEquipe = (id: string, reussie: boolean, x: string) =>
  reussie ? { titre: "Une équipe a réussi sa mission.", detail: remplir(EQUIPES[id], { X: x }) } : { titre: "Une équipe a raté sa mission.", detail: enveloppe(id).equipe!.saboteur ? "Quelqu'un y a peut-être veillé." : "Tu n'as rien remarqué ? Eux non plus.".replace(" ?", "\u00a0?") };

export function annonceDe(id: string, choix: "A" | "B", noms: { D: string; C: string; X: string; Y: string; P?: string; Q?: string }, gagne: boolean) {
  const lettre = enveloppe(id);
  const [titre, sinon] = ANNONCES[id]?.[choix] ?? (choix === "A" ? ["Quelqu'un a une mission.", "Méfie-toi des conversations bizarres."] : ["Quelqu'un a refusé une mission.", "La nuit est encore longue."]);
  const detail = !lettre[choix].hasard ? sinon : gagne ? "Elle est tombée du bon côté." : "Elle est tombée du mauvais côté.";
  return { titre: remplir(titre, noms), detail: remplir(detail, noms) };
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
  E36: "T'a-t-on parlé d'une enveloppe contre toi ?",
  E37: "As-tu raconté ta dernière enveloppe ?",
  E38: "As-tu passé un accord contre {Y} ?",
  E39: "As-tu juré de ne jamais voler quelqu'un ?",
  E40: "As-tu accusé {Y} ?",
  E41: "Connais-tu maintenant la personne la plus honnête de la soirée ?",
  E42: "As-tu accusé quelqu'un à tort ?",
  E43: "As-tu vu {D} disparaître cinq minutes à l'étage ?",
  E44: "As-tu vu {D} laver cinq verres ?",
  E45: "Quelqu'un a-t-il demandé à {D}, sur le canapé, si ça allait ?",
  E46: "As-tu vu {D} faire une roulade ?",
  E47: "As-tu visité une pièce avec un agent immobilier ?",
  E48: "As-tu vu quatre personnes sur le canapé, dont {D} ?",
  E49: "Étais-tu dans la cuisine en même temps que {Y} ?",
  E50: "As-tu trouvé une cuillère au salon ?",
  E51: "As-tu débarrassé trois choses de la table ?",
  E52: "As-tu échangé une chaussette ?",
  E53: "As-tu préparé un plateau avec {Y} ?",
  E54: "As-tu défilé dans le couloir avec {Y} ?",
  E55: "As-tu dansé dans la cuisine ?",
  E56: "As-tu cherché à l'étage un objet qui n'existe pas ?",
  Q01: "Toute la table a-t-elle levé la main gauche sur une photo ?",
  Q02: "A-t-on fait croire un oubli important à {X} ?",
  Q03: "Toute la table a-t-elle chanté en même temps ?",
  Q04: "Y a-t-il eu dix secondes de silence complet ?",
  Q05: "Toute la table a-t-elle suivi une ola ?",
};
export const questionDe = (id: string, noms: { D: string; X: string; Y: string }) => remplir(enveloppe(id).duel?.question ?? TEMOIN[id], noms).replace(/ \?$/, "\u00a0?");
