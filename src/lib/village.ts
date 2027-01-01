// Une partie de Loup-Garou (docs/LOUP-GAROU.md), en fonctions pures. L'heure est toujours un argument (ms).
// Tout ce que contient `Village` est secret : seule `vueLoup` décide de ce qui sort.
import { blocage, CUPIDON_EN_PLUS, distribuer, estLoup, JOUEURS_MIN, LOUPS_EN_PLUS, loupsDe, NOIR_EN_PLUS, PRETS, TOUS, type Personnage, type ReglagesLoup } from "./loup";
import { actifs, exiger, type Etat, type Soiree } from "./soiree";
import { hasard, melanger } from "./tirage";
import phrases from "./voix.json";

export type Phrase = keyof typeof phrases;
export const PHRASES: Record<Phrase, { texte: string; ms: number }> = phrases;

export type PhaseLoup = "distribution" | "tombee" | "appel" | "repos" | "amoureux" | "aube" | "annonce" | "tir" | "relire" | "debat" | "vote" | "designation" | "verdict" | "fin";
/** Pendant ces phases, les téléphones sont noirs et muets : rien ne s'ouvre, personne ne sort. */
export const NOCTURNES: PhaseLoup[] = ["tombee", "appel", "repos", "amoureux", "aube"];
export type Camp = "village" | "loups" | "amoureux" | "personne";
/** L'ordre des appels. Un personnage de plus, c'est une ligne dans loup.ts, une ici et son écran. */
export const ORDRE: Personnage[] = ["cupidon", "voyante", "loup", "sorciere"];

export type Nuit = { visee: number | null; vu: { siege: number; qui: Personnage } | null; sauve: boolean; poison: number | null; /** Le Loup Noir a répondu ; sa victime change de camp. */ noirDit?: boolean; infecte?: boolean };
export type Village = {
  reglages: ReglagesLoup;
  phase: PhaseLoup;
  /** Change à chaque phase : une action en retard se reconnaît, une phrase déjà dite aussi. */
  n: number;
  nuit: number;
  cartes: Record<number, Personnage>;
  ecartees: Personnage[];
  morts: number[];
  /** Cartes que tout le monde a vues. */
  publiques: number[];
  prets: number[];
  /** Les appels de cette nuit, et celui en cours. */
  appels: Personnage[];
  rang: number;
  /** Après ce délai depuis le début de la phase, la voix a fini : c'est le moment d'agir. */
  action: number;
  choix: Record<number, number>;
  /** Les loups ont scellé leur victime. */
  scelle: boolean;
  /** Potion par potion, elle a répondu. */
  vieDite: boolean;
  mortDite: boolean;
  potions: { vie: boolean; mort: boolean };
  nuits: Nuit[];
  /** Ceux qu'on annonce en ce moment. */
  annonces: number[];
  cause: "nuit" | "vote" | "tir" | "idiot" | "chagrin";
  /** Ce qui a ouvert la série d'annonces : après la nuit vient le débat, après le vote vient la nuit. */
  suite: "debat" | "nuit";
  /** Le Chasseur mort qui n'a pas encore tiré. */
  chasseur: number | null;
  /** Le Loup Noir a déjà changé quelqu'un de camp. */
  noirUtilise?: boolean;
  /** Chaque matin, tout le monde relit sa carte : la personne mordue l'apprend sans que rien la montre. */
  relire?: boolean;
  /** L'Idiot du village a été gracié : sa carte est connue. */
  idiot?: number | null;
  /** Les deux sièges liés par Cupidon ; un seul tant qu'il n'a pas fini. */
  couple?: number[];
  prolonge: boolean;
  /** L'élu du vote. null : personne. */
  elu: number | null;
  egalite: boolean;
  /** Le débat est allé au bout de son temps. */
  ecoule: boolean;
  gagnant: Camp | null;
  /** 0 : la TV parle. Sinon, le siège dont le téléphone parle. */
  voix: number;
  /** L'hôte a demandé de redire la dernière phrase. */
  repetitions: number;
};

const S = 1000;
/** Temps de silence entre deux appels. */
export const PAUSE_NUIT = 4 * S;
/** La bascule, puis le suspense. */
export const AUBE = 7 * S;
export const TIR = 20 * S;
export const VERDICT = 8 * S;
const ANNONCE = 8 * S;
const FIN = 30 * S;
const RELIRE = 8 * S;
/** Entre les deux phrases : reprendre son téléphone, le rallumer peut-être, puis lire la lettre de Cupidon. */
const LETTRE = 25 * S;
/** Un choix posé à la dernière seconde a encore le temps d'arriver. */
export const GRACE_NUIT = 1200;

const village = (e: Etat) => e.loup!;
export const vivants = (l: Village) => Object.keys(l.cartes).map(Number).filter((j) => !l.morts.includes(j));
/** Qui se réveille à cet appel : le Loup Noir se lève avec la meute. */
const appelDe = (p: Personnage): Personnage => (estLoup(p) ? "loup" : p);
const enVie = (l: Village, qui: Personnage) => vivants(l).filter((j) => appelDe(l.cartes[j]) === qui);
const nuitDe = (l: Village) => l.nuits.at(-1)!;

/** Une phrase parmi ses variantes, toujours la même pour un moment donné. */
export function phrase(graine: string, l: Village, base: string): Phrase {
  if (base in PHRASES) return base as Phrase;
  const variantes = Object.keys(PHRASES).filter((k) => k.replace(/-\d$/, "") === base) as Phrase[];
  return variantes[(l.nuit + Math.floor(hasard(`${graine}:${base}`)() * variantes.length)) % variantes.length];
}

/** Le bruitage de chaque phrase (public/sons), et combien de temps il se fait entendre avant que le conteur parle. Il ne dépend que de ce que tout le monde sait déjà. */
export const DECORS: Record<string, { son: string; avant: number }> = {
  nuit: { son: "nuit", avant: 2600 },
  voyante: { son: "voyante", avant: 1400 },
  loup: { son: "loup", avant: 3200 },
  "loup-dort": { son: "loup-dort", avant: 0 },
  sorciere: { son: "sorciere", avant: 1600 },
  aube: { son: "aube", avant: 2000 },
  mort: { son: "mort", avant: 1200 },
  morts: { son: "mort", avant: 1200 },
  chagrin: { son: "mort", avant: 1200 },
  personne: { son: "calme", avant: 700 },
  chasseur: { son: "chasseur", avant: 1300 },
  tir: { son: "tir", avant: 1000 },
  verdict: { son: "verdict", avant: 900 },
  "verdict-personne": { son: "verdict", avant: 900 },
  egalite: { son: "verdict", avant: 900 },
  dix: { son: "dix", avant: 0 },
  "victoire-village": { son: "victoire-village", avant: 1800 },
  "victoire-amoureux": { son: "victoire-village", avant: 1800 },
  "victoire-loups": { son: "victoire-loups", avant: 1800 },
  "victoire-personne": { son: "victoire-personne", avant: 1800 },
};
export const decorDe = (id: Phrase) => DECORS[id] ?? DECORS[id.replace(/-\d$/, "")];

/** Ce que dit la voix dans cette phase, et quand : en ms depuis le début. Le bruitage passe d'abord. */
export function repliques(e: Etat): { id: Phrase; a: number }[] {
  const l = village(e);
  const dire = (base: string, a = 0) => ({ id: phrase(e.graine, l, base), a: a + (DECORS[base]?.avant ?? 0) });
  const dernier = l.annonces.length;
  switch (l.phase) {
    case "distribution": return [dire("distribution", 500)];
    case "tombee": return [dire("nuit", 600)];
    case "appel": return [dire(l.appels[l.rang])];
    case "repos": return [dire(`${l.appels[l.rang]}-dort`)];
    case "amoureux": return [dire("amoureux"), dire("amoureux-dort", PHRASES.amoureux.ms + LETTRE)];
    case "aube": return [dire("aube", 200)];
    case "annonce":
      if (l.cause === "nuit") return [dire(dernier > 1 ? "morts" : dernier ? "mort" : "personne")];
      if (l.cause === "idiot" || l.cause === "chagrin") return [dire(l.cause)];
      if (l.cause === "tir") return [dire(dernier ? "tir" : "tir-personne")];
      return [dire(l.reglages.reveler ? "carte" : "elimine")];
    case "tir": return [dire("chasseur")];
    case "relire": return [dire("relire")];
    case "debat": {
      const duree = e.fin! - e.debut;
      return [dire("debat"), ...(duree > 90 * S ? [dire("minute", duree - 60 * S)] : []), dire("dix", duree - 10 * S)];
    }
    case "vote": return [dire(l.ecoule ? "vote" : "vote-avance")];
    case "designation": return [];
    case "verdict": return [dire(l.egalite ? "egalite" : l.elu === null ? "verdict-personne" : "verdict")];
    case "fin": return [dire(`victoire-${l.gagnant}`)];
  }
}

function poser(e: Etat, phase: PhaseLoup, t: number, extra: Partial<Village> = {}) {
  const l = village(e);
  Object.assign(l, { phase, n: l.n + 1, action: 0, choix: {}, annonces: [], ...extra });
  Object.assign(e, { etape: "loup", debut: t, fin: null, ouvert: true, pause: null });
  const parle = Math.max(0, ...(phase === "debat" ? [] : repliques(e).map((r) => r.a + PHRASES[r.id].ms)));
  const duree = {
    distribution: null,
    tombee: parle + 3 * S,
    appel: 0,
    repos: parle + PAUSE_NUIT,
    amoureux: parle + PAUSE_NUIT,
    aube: Math.max(AUBE, parle + 2 * S),
    annonce: Math.max(ANNONCE, parle + 4 * S),
    tir: 0,
    relire: parle + RELIRE,
    debat: l.reglages.debat * S,
    vote: parle + S,
    designation: null,
    verdict: VERDICT,
    fin: FIN,
  }[phase];
  if (phase === "appel" || phase === "tir") l.action = parle + 300;
  const agir = phase === "tir" ? TIR : (l.reglages.nuit + (l.appels[l.rang] === "loup" ? LOUPS_EN_PLUS + (l.reglages.reserve["loup-noir"] ? NOIR_EN_PLUS : 0) : l.appels[l.rang] === "cupidon" ? CUPIDON_EN_PLUS : 0)) * S;
  e.fin = duree === null ? null : t + (l.action ? l.action + agir : duree);
}

/** Le temps de lire l'écran après la dernière action. */
export const finVillage = (e: Etat) => (e.fin === null ? null : e.fin + (["appel", "tir"].includes(village(e).phase) ? GRACE_NUIT : 0));

export function verifierReglages(r: ReglagesLoup, joueurs: number) {
  exiger(joueurs >= JOUEURS_MIN, `Il faut être au moins ${JOUEURS_MIN}.`);
  exiger(TOUS.every((p) => PRETS.includes(p) || r.reserve[p] === 0), "Ce personnage n'est pas encore arrivé au village.");
  exiger(PRETS.every((p) => p === "loup" || p === "villageois" || r.reserve[p] <= 1), "Une seule carte de ce personnage.");
  const raison = blocage(joueurs, r.mode, r.reserve, r.loups);
  exiger(!raison, raison ?? "");
}

export function ouvrirVillage(s: Soiree, r: ReglagesLoup, t: number) {
  const e = s.etat;
  const sieges = actifs(s);
  verifierReglages(r, sieges.length);
  const { cartes, ecartees } = distribuer(sieges.length, r, hasard(`${e.graine}:${e.partie}:${e.compteur}:loup`));
  e.loup = {
    reglages: r, phase: "distribution", n: 0, nuit: 0, cartes: Object.fromEntries(sieges.map((j, i) => [j, cartes[i]])), ecartees, morts: [], publiques: [], prets: sieges.filter((j) => e.robots.includes(j)),
    appels: [], rang: 0, action: 0, choix: {}, scelle: false, vieDite: false, mortDite: false, potions: { vie: true, mort: true }, nuits: [], annonces: [], cause: "nuit", suite: "debat", chasseur: null,
    prolonge: false, elu: null, egalite: false, ecoule: false, gagnant: null, voix: r.voix === "tv" ? 0 : e.hote, repetitions: 0,
  };
  poser(e, "distribution", t);
}

function tomber(s: Soiree, t: number) {
  const e = s.etat;
  const l = village(e);
  l.nuit++;
  l.nuits.push({ visee: null, vu: null, sauve: false, poison: null });
  // Tout personnage de la réserve est appelé, même écarté. Il se tait seulement si sa carte a été montrée à tous.
  const montre = (p: Personnage) => l.publiques.some((j) => l.cartes[j] === p);
  l.appels = ORDRE.filter((p) => (p === "loup" ? loupsDe(l.reglages.reserve) > 0 : l.reglages.reserve[p] > 0 && !montre(p) && (p !== "cupidon" || l.nuit === 1)));
  l.relire = l.reglages.reserve["loup-noir"] > 0 && !montre("loup-noir");
  l.rang = 0;
  poser(e, "tombee", t);
}

function appeler(s: Soiree, rang: number, t: number) {
  const e = s.etat;
  const l = village(e);
  l.rang = rang;
  poser(e, "appel", t, { scelle: false, vieDite: false, mortDite: false });
  jouerRobots(s);
}

/** Les loups se mettent d'accord, ou la majorité décide ; égalité ou aucun choix : pas de victime. */
function victime(l: Village): number | null {
  const voix = new Map<number, number>();
  for (const loup of enVie(l, "loup")) if (l.choix[loup]) voix.set(l.choix[loup], (voix.get(l.choix[loup]) ?? 0) + 1);
  const tri = [...voix].sort((a, b) => b[1] - a[1]);
  return tri.length && tri[0][1] !== tri[1]?.[1] ? tri[0][0] : null;
}

function mourir(l: Village, siege: number, publique = l.reglages.reveler) {
  if (l.morts.includes(siege) || !l.cartes[siege]) return false;
  l.morts.push(siege);
  if (publique) l.publiques.push(siege);
  return true;
}

/** À l'aube, dans cet ordre : loups, potion de vie, potion de mort. Une morsure du Loup Noir ne tue pas : elle change la carte. */
function resoudre(l: Village): number[] {
  const { visee, sauve, poison, infecte } = nuitDe(l);
  if (infecte && !sauve && visee !== null && visee !== poison) l.cartes[visee] = "loup";
  return [...new Set([...(visee !== null && !sauve && !infecte ? [visee] : []), ...(poison !== null ? [poison] : [])])].sort((a, b) => a - b).filter((j) => mourir(l, j));
}

/** Deux amoureux de camps opposés forment leur propre camp. */
const opposes = (l: Village) => l.couple?.length === 2 && estLoup(l.cartes[l.couple[0]]) !== estLoup(l.cartes[l.couple[1]]);
/** Celui dont l'amour vient de mourir. */
const veuf = (l: Village) => {
  const restent = l.couple?.length === 2 ? l.couple.filter((j) => !l.morts.includes(j)) : [];
  return restent.length === 1 ? restent[0] : null;
};

export function vainqueur(l: Village): Camp | null {
  const debout = vivants(l);
  if (opposes(l) && l.couple!.every((j) => debout.includes(j))) return debout.length === 2 ? "amoureux" : null;
  const loups = enVie(l, "loup").length;
  if (!debout.length) return "personne";
  if (!loups) return "village";
  return loups >= debout.length - loups ? "loups" : null;
}

function annoncer(e: Etat, morts: number[], cause: Village["cause"], t: number) {
  const l = village(e);
  l.cause = cause;
  l.chasseur ??= morts.find((j) => l.cartes[j] === "chasseur") ?? null;
  poser(e, "annonce", t, { annonces: morts });
}

/** Le chagrin d'amour passe avant le tir du Chasseur. Rend vrai s'il emporte quelqu'un. */
function chagriner(e: Etat, t: number) {
  const l = village(e);
  const seul = veuf(l);
  if (seul === null) return false;
  mourir(l, seul);
  annoncer(e, [seul], "chagrin", t);
  return true;
}

/** Les conséquences sont finies : on regarde si un camp a gagné, sinon la partie continue. */
function continuer(s: Soiree, t: number) {
  const e = s.etat;
  const l = village(e);
  if (chagriner(e, t)) return;
  l.gagnant = vainqueur(l);
  if (l.gagnant) return poser(e, "fin", t);
  if (l.suite === "nuit") return tomber(s, t);
  if (l.relire && l.phase !== "relire") return poser(e, "relire", t);
  poser(e, "debat", t, { prolonge: false, ecoule: false });
}

/** Passe à la suite. Rend vrai quand la partie est finie. */
export function suiteVillage(s: Soiree, t: number): boolean {
  const e = s.etat;
  const l = village(e);
  switch (l.phase) {
    case "distribution": tomber(s, t); break;
    case "tombee": if (l.appels.length) appeler(s, 0, t); else poser(e, "aube", t); break;
    case "appel": {
      const n = nuitDe(l);
      if (l.appels[l.rang] === "loup" && !l.scelle) n.visee = victime(l);
      // Un seul nom scellé : personne n'est amoureux.
      if (l.appels[l.rang] === "cupidon" && l.couple?.length !== 2) l.couple = [];
      poser(e, "repos", t);
      break;
    }
    case "repos":
    case "amoureux":
      if (l.phase === "repos" && l.appels[l.rang] === "cupidon") { poser(e, "amoureux", t); break; }
      if (l.rang + 1 < l.appels.length) appeler(s, l.rang + 1, t);
      else poser(e, "aube", t);
      break;
    case "aube":
      l.suite = "debat";
      annoncer(e, resoudre(l), "nuit", t);
      break;
    case "annonce":
      if (chagriner(e, t)) break;
      if (l.chasseur !== null) {
        const tireur = l.chasseur;
        poser(e, "tir", t);
        // Un joueur parti ne tire pas, mais personne ne le voit : on attend quand même.
        if (e.robots.includes(tireur)) l.choix[tireur] = auSort(s, vivants(l));
      } else continuer(s, t);
      break;
    case "tir": {
      const cible = l.choix[l.chasseur!];
      l.chasseur = null;
      annoncer(e, cible && mourir(l, cible) ? [cible] : [], "tir", t);
      break;
    }
    case "relire": continuer(s, t); break;
    case "debat": poser(e, "vote", t, { ecoule: e.fin !== null }); break;
    case "vote": poser(e, "designation", t, { elu: null, egalite: false }); break;
    case "designation": break;
    case "verdict":
      l.suite = "nuit";
      if (l.elu !== null && l.elu !== l.idiot && l.cartes[l.elu] === "idiot" && !l.morts.includes(l.elu)) {
        l.idiot = l.elu;
        annoncer(e, [l.elu], "idiot", t);
      } else if (l.elu !== null && mourir(l, l.elu)) annoncer(e, [l.elu], "vote", t);
      else continuer(s, t);
      break;
    case "fin": return true;
  }
  return false;
}

/* ---------- Les joueurs simulés ---------- */
const auSort = (s: Soiree, sieges: number[]) => melanger(sieges, hasard(`${s.etat.graine}:robot:${s.etat.compteur}:${village(s.etat).n}`))[0];

/** Un Loup Noir simulé mord dès la deuxième nuit. */
function noirSimule(s: Soiree) {
  const l = village(s.etat);
  const n = nuitDe(l);
  const noir = vivants(l).find((j) => l.cartes[j] === "loup-noir");
  if (!noir || !s.etat.robots.includes(noir) || l.nuit < 2 || l.noirUtilise || n.visee === null) return;
  n.infecte = l.noirUtilise = true;
}

/** Ils décident dès l'appel. Les loups simulés suivent un vrai loup s'il y en a un. */
function jouerRobots(s: Soiree) {
  const { robots } = s.etat;
  const l = village(s.etat);
  const qui = l.appels[l.rang];
  const moi = enVie(l, qui);
  if (!robots.length || !moi.length || !moi.every((j) => robots.includes(j))) return;
  const n = nuitDe(l);
  const autres = vivants(l).filter((j) => appelDe(l.cartes[j]) !== qui);
  if (qui === "cupidon") l.couple = melanger(vivants(l), hasard(`${s.etat.graine}:cupidon:${s.etat.compteur}`)).slice(0, 2);
  if (qui === "voyante") n.vu = { siege: auSort(s, autres), qui: l.cartes[auSort(s, autres)] };
  if (qui === "loup") {
    n.visee = auSort(s, autres);
    l.scelle = true;
    noirSimule(s);
  }
  if (qui === "sorciere" && n.visee !== null && l.potions.vie) {
    n.sauve = true;
    l.potions.vie = false;
  }
}

/* ---------- Ce que chacun peut faire ---------- */
export type Geste = "pret" | "regarder" | "viser" | "devorer" | "infecter" | "sauver" | "empoisonner" | "tirer" | "lier" | "commencer" | "prolonger" | "voter" | "designer" | "egalite" | "corriger" | "voix" | "repeter";
const DE_L_HOTE: Geste[] = ["commencer", "prolonger", "voter", "designer", "egalite", "corriger", "voix", "repeter"];

/** `cible` : un siège, ou null pour « personne ». Une action d'une autre phase arrive trop tard : on l'ignore sans un mot. */
export function agirVillage(s: Soiree, siege: number, geste: Geste, n: number, cible: number | null, t: number) {
  const e = s.etat;
  const l = village(e);
  if (geste === "voix" || geste === "repeter") {
    exiger(siege === e.hote, "Seul l'hôte peut faire ça.");
    if (geste === "repeter") l.repetitions++;
    else l.voix = cible === null ? 0 : siege;
    return;
  }
  if (n !== l.n) return;
  exiger(e.pause === null, "La partie est en pause.");
  if (DE_L_HOTE.includes(geste)) {
    exiger(siege === e.hote, "Seul l'hôte peut faire ça.");
    if (geste === "commencer" && l.phase === "distribution") return tomber(s, t);
    if (geste === "prolonger" && l.phase === "debat" && !l.prolonge) {
      l.prolonge = true;
      e.fin! += 60 * S;
    }
    if (geste === "voter" && l.phase === "debat") poser(e, "vote", t, { ecoule: false });
    if ((geste === "designer" || geste === "egalite") && l.phase === "designation") {
      exiger(cible === null || vivants(l).includes(cible), "Ce joueur n'est plus au village.");
      poser(e, "verdict", t, { elu: geste === "egalite" ? null : cible, egalite: geste === "egalite" });
    }
    if (geste === "corriger" && l.phase === "verdict") poser(e, "designation", t, { elu: null, egalite: false });
    return;
  }

  if (geste === "pret") {
    if (l.phase !== "distribution" || !l.cartes[siege] || l.prets.includes(siege)) return;
    l.prets.push(siege);
    // Le dernier a vu sa carte : le temps de reposer le téléphone, et la nuit tombe.
    if (vivants(l).every((j) => l.prets.includes(j))) e.fin = t + 2 * S;
    return;
  }
  if (geste === "tirer") {
    exiger(l.phase === "tir" && siege === l.chasseur, "Ce n'est pas ton tour.");
    exiger(cible !== null && vivants(l).includes(cible), "Choisis un vivant.");
    if (l.choix[siege]) return;
    l.choix[siege] = cible!;
    e.fin = Math.min(e.fin!, t + 1500 - GRACE_NUIT);
    return;
  }

  // Les pouvoirs de la nuit : seulement les siens, seulement pendant son appel, seulement vivant.
  const appele = l.appels[l.rang];
  exiger(l.phase === "appel" && l.cartes[siege] !== undefined && appelDe(l.cartes[siege]) === appele && !l.morts.includes(siege), "Ce n'est pas ton tour.");
  const nuit = nuitDe(l);
  const vise = () => {
    exiger(cible !== null && vivants(l).includes(cible), "Choisis un vivant.");
    return cible!;
  };
  switch (geste) {
    case "regarder": {
      exiger(appele === "voyante", "Ce n'est pas ton tour.");
      const j = vise();
      exiger(j !== siege, "Tu connais déjà ta carte.");
      nuit.vu ??= { siege: j, qui: l.cartes[j] };
      return;
    }
    // Un nom, puis l'autre ; il peut se choisir.
    case "lier": {
      exiger(appele === "cupidon", "Ce n'est pas ton tour.");
      const j = vise();
      const couple = l.couple ?? [];
      if (couple.length === 2 || couple.includes(j)) return;
      l.couple = [...couple, j];
      return;
    }
    case "viser":
    case "devorer": {
      exiger(appele === "loup", "Ce n'est pas ton tour.");
      if (l.scelle) return;
      const j = vise();
      exiger(!estLoup(l.cartes[j]), "Un loup ne mange pas un loup.");
      l.choix[siege] = j;
      // Les loups simulés suivent.
      for (const r of enVie(l, "loup")) if (e.robots.includes(r)) l.choix[r] = j;
      if (geste === "viser") return;
      // Un autre loup a changé d'avis pendant l'appui : rien n'est scellé.
      if (!enVie(l, "loup").every((x) => l.choix[x] === j)) return;
      l.scelle = true;
      nuit.visee = j;
      noirSimule(s);
      return;
    }
    // Après la meute, une seule fois dans la partie : sa victime ne meurt pas, elle change de camp.
    case "infecter":
      exiger(l.cartes[siege] === "loup-noir" && l.scelle, "Ce n'est pas ton tour.");
      if (nuit.noirDit || l.noirUtilise) return;
      if (cible !== null) {
        exiger(cible === nuit.visee, "Ce n'est pas la victime de cette nuit.");
        nuit.infecte = l.noirUtilise = true;
      }
      nuit.noirDit = true;
      return;
    case "sauver":
      exiger(appele === "sorciere", "Ce n'est pas ton tour.");
      if (l.vieDite) return;
      if (cible !== null) {
        exiger(l.potions.vie && cible === nuit.visee, "Tu ne peux pas sauver cette personne.");
        nuit.sauve = true;
        l.potions.vie = false;
      }
      l.vieDite = true;
      return;
    case "empoisonner":
      exiger(appele === "sorciere", "Ce n'est pas ton tour.");
      if (l.mortDite) return;
      if (cible !== null) {
        exiger(l.potions.mort, "Ta potion de mort est vide.");
        nuit.poison = vise();
        l.potions.mort = false;
      }
      l.mortDite = true;
      return;
  }
}

/** Quelqu'un quitte la soirée, de jour : sa carte est montrée, et il ne tire pas même s'il est Chasseur. */
export function quitterVillage(s: Soiree, siege: number, t: number) {
  const e = s.etat;
  const l = e.loup;
  if (!l || !l.cartes[siege]) return;
  exiger(!NOCTURNES.includes(l.phase), "Attends le lever du jour.");
  mourir(l, siege, true);
  if (!l.publiques.includes(siege)) l.publiques.push(siege);
  if (l.chasseur === siege && l.phase !== "tir") l.chasseur = null;
  if (l.elu === siege && l.phase === "verdict") l.elu = null;
  if (l.phase === "distribution" && vivants(l).every((j) => l.prets.includes(j))) e.fin = t + 2 * S;
  // Pendant une annonce ou un tir, les conséquences ne sont pas finies : on compte après.
  if (!["debat", "vote", "designation"].includes(l.phase)) return;
  // Son amour ne lui survit pas : on l'annonce, puis le débat reprend du début.
  l.suite = "debat";
  l.relire = false;
  if (!chagriner(e, t) && vainqueur(l)) {
    l.gagnant = vainqueur(l);
    poser(e, "fin", t);
  }
}

export const gagnants = (l: Village) => (l.gagnant === "amoureux" ? l.couple! : Object.keys(l.cartes).map(Number).filter((j) => !(opposes(l) && l.couple!.includes(j))).filter((j) => (l.gagnant === "loups" ? estLoup(l.cartes[j]) : l.gagnant === "village" && !estLoup(l.cartes[j]))));

/* ---------- Ce qui sort du serveur ---------- */
export type VueLoup = {
  phase: PhaseLoup;
  n: number;
  nuit: number;
  /** ms après `debut` où l'on peut agir. */
  action: number;
  /** Le personnage que la voix appelle. Le même pour tous, qu'il existe ou non. */
  appel: Personnage | null;
  /** Où en est la lune, de 0 à 1. */
  lune: number;
  /** Par position dans `joueurs`. */
  dansLeJeu: boolean[];
  vivants: boolean[];
  /** Les cartes montrées à tous ; toutes, à la fin. */
  cartes: (Personnage | null)[];
  ecartees: Personnage[];
  maCarte: Personnage | null;
  /** Qui j'aime, une fois la lettre distribuée. */
  amour: number | null;
  /** Les deux amoureux, à la fin seulement. */
  couple: number[];
  prets: number[];
  annonces: number[];
  cause: Village["cause"];
  reglages: ReglagesLoup;
  prolonge: boolean;
  elu: number | null;
  egalite: boolean;
  gagnant: Camp | null;
  /** Ai-je gagné ? */
  victoire: boolean;
  /** Position de qui parle ; -1 : la TV. */
  voix: number;
  repetitions: number;
  dits: { id: Phrase; a: number }[];
  /** Rempli seulement pendant mon propre appel. Même forme pour tous, tout le temps. */
  pouvoir: {
    aMoi: boolean;
    fait: boolean;
    vu: { j: number; qui: Personnage } | null;
    meute: { j: number; cible: number | null }[];
    visee: number | null;
    potions: { vie: boolean; mort: boolean } | null;
    vieDite: boolean;
    /** Le Loup Noir peut encore changer la victime de camp. */
    noir: boolean;
  };
  /** Ramène toutes les réponses à la même taille : leur poids ne dit rien. */
  lest: string;
};
const POIDS = 4096;

export function vueLoup(s: Soiree, siege: number | null, sieges: number[]): VueLoup | null {
  const e = s.etat;
  const l = e.loup;
  if (!l || e.etape !== "loup") return null;
  const place = (j: number) => sieges.indexOf(j);
  const maCarte = siege === null ? null : (l.cartes[siege] ?? null);
  const fini = l.phase === "fin";
  const appel = l.phase === "appel" || l.phase === "repos" ? l.appels[l.rang] : null;
  const aMoi = siege !== null && ((l.phase === "appel" && maCarte !== null && appelDe(maCarte) === appel && !l.morts.includes(siege)) || (l.phase === "tir" && siege === l.chasseur));
  const deNuit = aMoi && l.phase === "appel";
  const nuit = l.nuits.at(-1);
  const pouvoir: VueLoup["pouvoir"] = { aMoi, fait: false, vu: null, meute: [], visee: null, potions: null, vieDite: false, noir: false };
  if (aMoi && l.phase === "tir") pouvoir.fait = l.choix[siege!] !== undefined;
  if (deNuit && appel === "cupidon") {
    pouvoir.visee = l.couple?.length ? place(l.couple[0]) : null;
    pouvoir.fait = l.couple?.length === 2;
  }
  if (deNuit && appel === "voyante") {
    pouvoir.vu = nuit!.vu && { j: place(nuit!.vu.siege), qui: nuit!.vu.qui };
    pouvoir.fait = nuit!.vu !== null;
  }
  if (deNuit && appel === "loup") {
    pouvoir.meute = enVie(l, "loup").map((j) => ({ j: place(j), cible: l.choix[j] ? place(l.choix[j]) : null }));
    pouvoir.noir = maCarte === "loup-noir" && l.scelle && !l.noirUtilise && !nuit!.noirDit;
    if (pouvoir.noir) pouvoir.visee = place(nuit!.visee!);
    pouvoir.fait = l.scelle && !pouvoir.noir;
  }
  if (deNuit && appel === "sorciere") {
    pouvoir.potions = { ...l.potions };
    pouvoir.vieDite = l.vieDite;
    // Sans potion de vie, elle ne sait plus qui les loups ont visé. Celle qui vient de servir compte encore cette nuit.
    if (l.potions.vie || nuit!.sauve) pouvoir.visee = nuit!.visee === null ? null : place(nuit!.visee);
    pouvoir.fait = l.mortDite;
  }
  const pas = l.appels.length + 1;
  // Pendant l'appel de Cupidon, personne n'apprend rien avant sa lettre.
  const aime = siege !== null && appel !== "cupidon" && l.couple?.length === 2 && l.couple.includes(siege) ? l.couple.find((j) => j !== siege) : undefined;
  const vue: VueLoup = {
    phase: l.phase,
    n: l.n,
    nuit: l.nuit,
    action: l.action,
    appel,
    lune: l.phase === "tombee" ? 0 : l.phase === "appel" ? (l.rang + 1) / pas : l.phase === "repos" ? (l.rang + 1.5) / pas : 1,
    dansLeJeu: sieges.map((j) => l.cartes[j] !== undefined),
    vivants: sieges.map((j) => l.cartes[j] !== undefined && !l.morts.includes(j)),
    cartes: sieges.map((j) => (fini || l.publiques.includes(j) ? (l.cartes[j] ?? null) : j === l.idiot && !l.morts.includes(j) ? "idiot" : null)),
    ecartees: fini ? l.ecartees : [],
    maCarte,
    amour: aime === undefined ? null : place(aime),
    couple: fini ? (l.couple ?? []).map(place) : [],
    prets: l.phase === "distribution" ? l.prets.map(place) : [],
    annonces: l.annonces.map(place),
    cause: l.cause,
    reglages: l.reglages,
    prolonge: l.prolonge,
    elu: l.phase === "verdict" && l.elu !== null ? place(l.elu) : null,
    egalite: l.phase === "verdict" && l.egalite,
    gagnant: fini ? l.gagnant : null,
    victoire: fini && siege !== null && gagnants(l).includes(siege),
    voix: l.voix === 0 ? -1 : place(l.voix),
    repetitions: l.repetitions,
    dits: repliques(e),
    pouvoir,
    lest: "",
  };
  vue.lest = ".".repeat(Math.max(0, POIDS - JSON.stringify(vue).length));
  return vue;
}
