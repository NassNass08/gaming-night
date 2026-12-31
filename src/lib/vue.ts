// Ce que le serveur accepte de dire à un téléphone (ou à la TV). Tout ce qui n'est pas ici reste secret.
import { AMBIANCE, decrire, enveloppe, ENVELOPPES, nommer, TEMOIN, type Option } from "./contenu";
import { ciblesDe, LECTURE, nomDe, VOTE_AVANT } from "./enveloppes";
import { actifs, affiches, coeursPurs, echeancePublique, FINALE, heureLibre, sousPli, instant, mainsRevelees, mancheEnCours, participants, dernierePartie, enCours, lignesDe, manchesFinies, peutFinale, resultat, total, type AB, type Annonce, type Courrier, type Etape, type Jeu, type Reglages, type Soiree } from "./moteur";
import type { Main } from "./regles";
import { hasard } from "./tirage";
import type { ReglagesLoup } from "./loup";
import { vueLoup, type VueLoup } from "./village";

export type Vue = {
  v: number;
  code: string;
  etape: Etape;
  instant: string;
  debut: number;
  fin: number | null;
  /** Heure à laquelle relire l'état. */
  relire: number | null;
  ouvert: boolean;
  pause: number | null;
  /** Position dans `joueurs`. null pour la TV. */
  moi: number | null;
  hote: number;
  joueurs: { siege: number; nom: string; points: number; retire: boolean }[];
  /** Je suis parti de moi-même : je peux revenir seul. */
  quitte: boolean;
  /** `id` : la dernière partie lancée, à renvoyer avec chaque action. `derniere` : le jeu dont l'hôte peut encore annuler les points. */
  partie: { id: number; jeu: Jeu | null; finies: number; points: number; derniere: Jeu | null };
  reglages: Reglages;
  avis: { n: number; texte: string };
  resync: number;
  /** Réservé à l'hôte : ce qu'il peut encore rétablir, et jusqu'à quand. */
  retour: null | { fin: number; quoi: "partie" | "scores" };
  menu: { pov: boolean; finale: boolean; loup: boolean };
  loup: VueLoup | null;
  /** « Vous m'entendez ? » : `ici`, c'est cet écran qui le dit. */
  essai: { n: number; ici: boolean };
  /** Réservé à l'hôte : la composition de la dernière partie, les joueurs simulés, l'interrupteur. */
  village: null | { reglages: ReglagesLoup | null; simules: number; ferme: boolean };
  manche: null | {
    numero: number;
    finale: boolean;
    cagnotte: number;
    paires: [number, number][];
    parieur: number | null;
    /** Qui a répondu, jamais quoi. */
    repondu: number[];
    /** Mes propres réponses. */
    monChoix: string | null;
    monEcoute: number;
    inverse: boolean;
    duel: null | { rang: number; total: number; paire: [number, number]; mains: [Main, Main] | null; pari: boolean | null };
  };
  historiques: Main[][];
  coeurs: number[];
  /** Le Cœur pur vient de tomber avec la fermeture, pas en finale. */
  coeurNeuf: boolean;
  mesGains: { nom: string; points: number }[];
  vol: null | { voleur: number; vole: number; points: number };
  /** La vague en cours. Rien ici ne dit qu'il existe de vraies lettres, sauf à leur destinataire. */
  vague: null | {
    n: number;
    debut: number;
    fin: number;
    table: number[];
    repondu: number[];
    /** Fin de ma lecture. null : je n'ai pas ouvert. */
    lecture: number | null;
    monChoix: AB | null;
    /** Ma lettre, une fois ouverte. `choix` absent : elle est vide. */
    lettre: null | { texte: string; choix?: Record<AB, { texte: string; effet: string }> };
  };
  annonce: null | { textes: Annonce[]; debut: number; fin: number };
  /** Un jeu, ou minuit, attend la fin du courrier. */
  attente: boolean;
  /** Dans ma poche : ma mission et mes points que personne ne voit. */
  poche: { mission: null | { texte: string; points: number; fin: number | null; reste: number | null; refusee: boolean }; points: number };
  /** Quelqu'un, qu'on ne nomme pas, dit m'avoir fait faire quelque chose. */
  temoin: null | { mission: string; question: string };
  record: number;
  /** Réservé au guichet. */
  courrier: null | { mode: Courrier["mode"]; reste: number };
  minuit: {
    /** Heure du serveur. Les téléphones comptent seuls à partir de là, même sans réseau. */
    heure: number | null;
    vote: null | { debut: number; fin: number; repondu: number[]; monVote: AB | null };
    /** Ce que la table a voté, une fois le vote fermé. */
    resultat: AB | null;
    /** À partir de cette heure, le guichet peut faire passer minuit avant le jeu. */
    avertir: number | null;
    gele: number | null;
  };
};

/** Une lettre qui pourrait être vide : tirée du siège et de la vague, sans jamais répéter une phrase avant 30 vagues. */
const ambiance = (graine: string, siege: number, n: number) => AMBIANCE[(Math.floor(hasard(`${graine}:ambiance:${siege}`)() * AMBIANCE.length) + n * 7) % AMBIANCE.length];

function courrierPour(s: Soiree, siege: number | null, place: (j: number) => number) {
  const e = s.etat;
  const c = e.courrier;
  const v = c.vague;
  let vague: Vue["vague"] = null;
  if (v) {
    const ouverte = siege === null ? undefined : v.ouvertes[siege];
    const pli = v.plis.find((p) => p.siege === siege);
    const dire = (o: Option) => ({ texte: nommer(o.texte, nomDe(s, pli!.x), nomDe(s, pli!.y)), effet: decrire(o, nomDe(s, pli!.x), nomDe(s, pli!.y)) });
    vague = {
      n: v.n,
      debut: v.debut,
      fin: v.fin,
      table: v.table.map(place).filter((i) => i >= 0),
      repondu: v.table.filter((j) => v.choix[j]).map(place).filter((i) => i >= 0),
      lecture: ouverte === undefined ? null : ouverte + LECTURE,
      monChoix: siege === null ? null : (v.choix[siege] ?? null),
      lettre: ouverte === undefined ? null : pli
        ? { texte: nommer(enveloppe(pli.id).texte, nomDe(s, pli.x), nomDe(s, pli.y)), choix: { A: dire(enveloppe(pli.id).A), B: dire(enveloppe(pli.id).B) } }
        : { texte: ambiance(e.graine, siege!, v.n) },
    };
  }
  const m = c.missions.find((k) => k.siege === siege);
  const temoin = c.missions.find((k) => siege !== null && k.reste !== null && ciblesDe(k).includes(siege));
  return {
    vague,
    annonce: e.annonce,
    attente: e.apres !== null,
    poche: {
      mission: m ? { texte: nommer(enveloppe(m.id).texte, nomDe(s, m.x), nomDe(s, m.y)), points: enveloppe(m.id).A.mission!.reussite[0].points, fin: m.reste === null ? heureLibre(e, m.fin) : null, reste: m.reste, refusee: m.refusee } : null,
      points: siege === null ? 0 : sousPli(s, siege),
    },
    temoin: temoin ? { mission: temoin.id, question: TEMOIN[temoin.id] } : null,
    record: ["moments", "podium"].includes(e.etape) ? c.record : 0,
    courrier: siege === e.hote ? { mode: c.mode, reste: ENVELOPPES.length - c.vus.length } : null,
  };
}

export function vuePour(s: Soiree, siege: number | null): Vue {
  const e = s.etat;
  const liste = affiches(s);
  const place = (j: number) => liste.findIndex((x) => x.siege === j);
  const paire = ([a, b]: [number, number]): [number, number] => [place(a), place(b)];
  const m = mancheEnCours(s);
  const enJeu = m && ["rencontre", "nego", "choix", "revel"].includes(e.etape);

  let duel: NonNullable<Vue["manche"]>["duel"] = null;
  if (m && e.etape === "revel") {
    const rang = e.ouvert ? m.revelees - 1 : m.revelees;
    const r = resultat(m, m.ordre[rang]);
    duel = {
      rang,
      total: m.ordre.length,
      paire: paire([r.a, r.b]),
      mains: e.ouvert ? r.mains : null,
      pari: e.ouvert && r.parieur && r.parieur.siege === siege ? r.parieur.gagne : null,
    };
  }

  // Tout ce qui suit ne lit que des duels déjà révélés.
  let vol: Vue["vol"] = null;
  for (const manche of s.etat.manches)
    for (const i of manche.ordre.slice(0, manche.revelees)) {
      const r = resultat(manche, i);
      const k = r.gains.indexOf(manche.cagnotte);
      if (k >= 0 && r.mains[k] === "vol" && manche.cagnotte > (vol?.points ?? 0)) vol = { voleur: place([r.a, r.b][k]), vole: place([r.b, r.a][k]), points: manche.cagnotte };
    }

  const partie = dernierePartie(e);
  const jouee = enCours(e);
  const distribues = partie ? lignesDe(s, partie) : [];
  // Ce que la dernière partie m'a rapporté.
  const parMotif = new Map<string, number>();
  for (const l of distribues.filter((x) => x.siege === siege)) {
    const nom = /^(Partage ou Vol|Manche arrêtée)/.test(l.motif) ? "Partage ou Vol" : l.motif.replace(/, pari$/, "");
    parMotif.set(nom, (parMotif.get(nom) ?? 0) + l.points);
  }

  return {
    v: s.version,
    code: s.code,
    etape: e.etape,
    instant: instant(e),
    debut: e.debut,
    fin: e.fin,
    relire: echeancePublique(e),
    ouvert: e.ouvert,
    pause: e.pause,
    moi: siege === null ? null : place(siege),
    hote: place(e.hote),
    joueurs: liste.map((j) => ({ siege: j.siege, nom: j.nom, points: total(s, j.siege), retire: j.retire })),
    quitte: siege !== null && e.partis.includes(siege),
    partie: { id: e.compteur, jeu: jouee?.jeu ?? null, finies: jouee ? manchesFinies(e, jouee) : 0, points: distribues.reduce((t, l) => t + l.points, 0), derniere: partie && partie === e.parties.at(-1) && !partie.soldee ? partie.jeu : null },
    reglages: e.reglages,
    avis: { n: e.avis.n, texte: e.avis.texte },
    resync: e.resync,
    retour: siege === e.hote && e.retour && e.etape === "libre" ? { fin: e.retour.fin, quoi: e.retour.quoi } : null,
    menu: { pov: actifs(s).length >= 2, finale: peutFinale(s) && actifs(s).length >= 2, loup: !e.sansLoup },
    loup: vueLoup(s, siege, liste.map((j) => j.siege)),
    essai: { n: e.essai.n, ici: siege === null ? e.essai.ou === 0 : siege === e.essai.ou },
    village: siege === e.hote ? { reglages: e.reglagesLoup, simules: e.robots.filter((j) => actifs(s).includes(j)).length, ferme: e.sansLoup } : null,
    manche: enJeu ? {
      numero: m.numero,
      finale: m.numero === FINALE,
      cagnotte: m.cagnotte,
      paires: m.paires.map(paire),
      parieur: m.parieur === null ? null : place(m.parieur),
      repondu: e.etape === "choix" ? participants(m).filter((j) => m.choix[j]).map(place) : [],
      monChoix: siege === null ? null : (m.choix[siege] ?? null),
      monEcoute: siege !== null && siege === m.parieur ? m.ecoute : 0,
      inverse: hasard(`${e.graine}:${e.partie}:${m.numero}:${siege}`)() < 0.5,
      duel,
    } : null,
    historiques: liste.map((j) => mainsRevelees(s, j.siege)),
    coeurNeuf: e.coeurTombe && !e.manches.some((x) => x.numero === FINALE),
    coeurs: e.coeurTombe ? coeursPurs(s).map(place) : [],
    mesGains: [...parMotif].map(([nom, points]) => ({ nom, points })).filter((x) => x.points > 0),
    vol,
    ...courrierPour(s, siege, place),
    minuit: {
      heure: e.minuit.heure,
      vote: e.minuit.etat === "vote" ? {
        debut: e.minuit.debut,
        fin: e.minuit.fin,
        repondu: actifs(s).filter((j) => e.minuit.voix[j]).map(place),
        monVote: siege === null ? null : (e.minuit.voix[siege] ?? null),
      } : null,
      resultat: e.minuit.etat === "vote" ? null : e.vote,
      avertir: siege === e.hote && e.minuit.etat === "attend" && e.minuit.heure !== null ? e.minuit.heure - VOTE_AVANT : null,
      gele: e.minuit.gele,
    },
  };
}
