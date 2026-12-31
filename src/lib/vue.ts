// Ce que le serveur accepte de dire à un téléphone (ou à la TV). Tout ce qui n'est pas ici reste secret.
import { AMBIANCE, decrire, decrirePacte, enveloppe, nommer, questionDe, type Lieu, type Option } from "./contenu";
import { enumerer, essaisDe, LECTURE, lettresRestantes, nomDe, VOTE_AVANT } from "./enveloppes";
import { actifs, affiches, coeursPurs, echeancePublique, FINALE, heureLibre, sousPli, instant, mainsRevelees, mancheEnCours, participants, dernierePartie, enCours, lignesDe, manchesFinies, peutFinale, resultat, total, type AB, type Annonce, type Courrier, type Etape, type Jeu, type Reglages, type Soiree } from "./moteur";
import type { Main } from "./regles";
import { hasard } from "./tirage";
import type { ReglagesLoup } from "./loup";
import { MINUTES, proposer, SUSPECTS_MIN, vueEnquete, type ReglagesEnquete, type VueEnquete } from "./enquete";
import { vueAnonymes, type VueAnonymes } from "./anonymes";
import { vueLoup, type VueLoup } from "./village";

/** Ce que lit un destinataire. `choix` absent : A ou B ne change rien. `note` : ce que le texte ne dit pas. */
export type LettreLue = { titre?: string; texte: string; note?: string; choix?: Record<AB, { texte: string; effet: string }> };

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
  menu: { pov: boolean; finale: boolean; loup: boolean; regle: boolean; anonymes: boolean };
  loup: VueLoup | null;
  enquete: VueEnquete | null;
  anonymes: VueAnonymes | null;
  /** Réservé à l'hôte : les enquêteurs proposés, dans l'ordre, et la durée de la dernière partie. */
  equipe: null | { ordre: number[]; minutes: ReglagesEnquete["minutes"] };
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
    /** Nombre de vraies lettres : c'est annoncé à tous. */
    nombre: number;
    table: number[];
    repondu: number[];
    /** Fin de ma lecture. null : je n'ai pas ouvert. */
    lecture: number | null;
    monChoix: AB | null;
    /** Mon pacte attend encore ma décision : elle se prend dans mon courrier. */
    suspens: boolean;
    /** Trop tard : le sort a choisi pour moi. */
    sort: boolean;
    /** Ma lettre, une fois ouverte. */
    lettre: null | LettreLue;
  };
  annonce: null | { textes: Annonce[]; debut: number; fin: number };
  /** Un jeu, ou minuit, attend la fin du courrier. */
  attente: boolean;
  /** Mon courrier : tout ce que personne d'autre ne voit. */
  poche: {
    /** Un pacte où je n'ai pas encore décidé. */
    pacte: null | (LettreLue & { id: string; fin: number | null });
    /** `attend` : quelqu'un doit confirmer. `temoin` : son nom, si ce n'est pas la personne visée. */
    mission: null | { genre: "mission" | "equipe" | "duel"; titre: string; texte: string; note: string; points: number; fin: number | null; attend: boolean; temoin: string | null };
    /** Les dernières nouvelles, la plus récente d'abord. */
    billets: Annonce[];
    points: number;
  };
  /** Mes accusations de la soirée. */
  demasquer: { essais: number; faites: { siege: number; issue: "juste" | "faux" | "rendu" }[] };
  /** On me demande de confirmer quelque chose. */
  temoin: null | { mission: string; question: string; aide: string };
  record: number;
  /** Réservé au guichet. */
  courrier: null | { mode: Courrier["mode"]; arret: number | null; reste: number; lieuxFermes: Lieu[] };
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

/** Le texte d'une lettre pour l'un de ses destinataires. `sieges` : tous ceux qui l'ont reçue. */
function lireLettre(s: Soiree, id: string, siege: number, sieges: number[], x: number | null, y: number | null, camp?: AB, saboteur = false): LettreLue {
  const l = enveloppe(id);
  const [nx, ny] = [nomDe(s, x), nomDe(s, y)];
  const noms = (t: string) => nommer(t, nx, ny).replaceAll("{premier}", nx).replaceAll("{moi}", nomDe(s, siege)).replaceAll("{equipe}", enumerer(sieges.filter((j) => j !== siege).map((j) => nomDe(s, j))));
  if (l.duel) return { titre: `Un duel\u00a0: ${l.titre!.toLowerCase()}`, texte: noms(l[camp!].texte), note: `${l.duel.minutes} minutes. Quelqu'un a reçu l'ordre contraire. +${l.duel.gain} au vainqueur.` };
  if (l.equipe) return { titre: l.titre, texte: noms(l.texte), note: `${l.equipe.minutes} minutes. ${saboteur ? `C'est toi qui les sabotes\u00a0: +${l.equipe.saboteur!.siEchec} si l'équipe rate.` : `+${l.equipe.reussite} chacun si un témoin confirme.`}` };
  const dire = (c: AB, o: Option) => ({ texte: noms(o.texte), effet: l.groupe ? decrirePacte(l, c) : decrire(o, nx, ny) });
  return {
    ...(l.titre ? { titre: l.titre } : {}),
    texte: noms(l.texte),
    ...(l.groupe ? { note: "On compte les A. Tu as 5 minutes." } : l.auGrandJour ? { note: "Au grand jour\u00a0: personne ne peut te démasquer." } : {}),
    choix: { A: dire("A", l.A), B: dire("B", l.B) },
  };
}

function courrierPour(s: Soiree, siege: number | null, place: (j: number) => number) {
  const e = s.etat;
  const c = e.courrier;
  const v = c.vague;
  let vague: Vue["vague"] = null;
  if (v) {
    const ouverte = siege === null ? undefined : v.ouvertes[siege];
    const pli = v.plis.find((p) => p.siege === siege);
    vague = {
      n: v.n,
      debut: v.debut,
      fin: v.fin,
      nombre: v.plis.length,
      table: v.table.map(place).filter((i) => i >= 0),
      repondu: v.table.filter((j) => v.choix[j]).map(place).filter((i) => i >= 0),
      lecture: ouverte === undefined ? null : ouverte + LECTURE,
      monChoix: siege === null ? null : (v.choix[siege] ?? null),
      suspens: siege !== null && v.suspens.includes(siege),
      sort: siege !== null && !!v.sort?.includes(siege),
      lettre: ouverte === undefined ? null : pli
        ? lireLettre(s, pli.id, pli.siege, v.plis.filter((p) => p.id === pli.id).map((p) => p.siege), pli.x, pli.y, pli.camp, pli.saboteur)
        : { texte: ambiance(e.graine, siege!, v.n) },
    };
  }
  const p = siege === null ? undefined : c.pactes.find((k) => k.sieges.includes(siege) && !k.choix[siege]);
  const m = siege === null ? undefined : c.missions.find((k) => k.sieges.includes(siege));
  const lue = m && lireLettre(s, m.id, siege!, m.sieges, m.x, m.y, m.sieges[0] === siege ? "A" : "B", m.saboteur === siege);
  const l = m && enveloppe(m.id);
  const q = siege === null ? undefined : c.missions.find((k) => k.juge === siege);
  return {
    vague,
    annonce: e.annonce,
    attente: e.apres !== null,
    poche: {
      pacte: p ? { id: p.id, fin: heureLibre(e, p.fin), ...lireLettre(s, p.id, siege!, p.sieges, p.x, null) } : null,
      mission: m ? {
        genre: m.genre,
        titre: lue!.titre ?? "Ta mission",
        texte: lue!.texte,
        note: m.genre === "mission" ? "" : lue!.note!,
        points: m.genre === "mission" ? l!.A.mission!.reussite[0].points : 0,
        fin: m.juge === null ? heureLibre(e, m.fin) : null,
        // Les duellistes savent que la question est posée ; ils n'ont rien à déclarer.
        attend: m.juge !== null,
        temoin: m.juge !== null && m.juge !== m.x ? nomDe(s, m.juge) : null,
      } : null,
      billets: siege === null ? [] : c.billets.filter((b) => b.siege === siege).map(({ titre, detail }) => ({ titre, detail })).reverse(),
      points: siege === null ? 0 : sousPli(s, siege),
    },
    demasquer: siege === null ? { essais: 0, faites: [] } : { essais: essaisDe(e, siege), faites: c.accusations.filter((a) => a.par === siege).map(({ sur, issue }) => ({ siege: sur, issue })) },
    temoin: q ? {
      mission: q.id,
      question: questionDe(q.id, { D: q.genre === "mission" && q.juge !== q.x ? nomDe(s, q.sieges[0]) : "", X: nomDe(s, q.x), Y: nomDe(s, q.y) }),
      aide: q.genre === "duel" ? "Deux personnes se le disputent. Réponds franchement." : q.juge === q.x ? "Quelqu'un avait parié là-dessus. Réponds franchement." : "Tu es témoin. Réponds franchement.",
    } : null,
    record: ["moments", "podium"].includes(e.etape) ? c.record : 0,
    courrier: siege === e.hote ? { mode: c.mode, arret: c.arret, reste: lettresRestantes(c.vus), lieuxFermes: c.lieuxFermes } : null,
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
    menu: { pov: actifs(s).length >= 2, finale: peutFinale(s) && actifs(s).length >= 2, loup: !e.sansLoup, regle: actifs(s).length >= 1 + SUSPECTS_MIN, anonymes: !e.fermes.includes("anonymes") },
    anonymes: vueAnonymes(s, siege, place),
    enquete: vueEnquete(s, siege, place),
    equipe: siege === e.hote && (e.etape === "libre" || e.etape === "bilan") ? { ordre: proposer(s), minutes: e.reglagesRegle?.minutes ?? MINUTES.defaut } : null,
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
