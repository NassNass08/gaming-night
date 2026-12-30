// Ce que le serveur accepte de dire à un téléphone (ou à la TV). Tout ce qui n'est pas ici reste secret.
import { actifs, affiches, coeursPurs, echeance, FINALE, instant, mainsRevelees, mancheEnCours, participants, peutFinale, peutJouer, resultat, total, type Etape, type Soiree } from "./moteur";
import type { Main } from "./regles";
import { hasard } from "./tirage";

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
  menu: { pov: boolean; finale: boolean };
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
  mesGains: { nom: string; points: number }[];
  vol: null | { voleur: number; vole: number; points: number };
};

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

  const parMotif = new Map<string, number>();
  for (const l of s.points.filter((x) => x.siege === siege && x.motif !== "Correction")) {
    const nom = l.motif.startsWith("Partage ou Vol") ? "Partage ou Vol" : l.motif.replace(/, pari$/, "");
    parMotif.set(nom, (parMotif.get(nom) ?? 0) + l.points);
  }

  return {
    v: s.version,
    code: s.code,
    etape: e.etape,
    instant: instant(e),
    debut: e.debut,
    fin: e.fin,
    relire: echeance(e),
    ouvert: e.ouvert,
    pause: e.pause,
    moi: siege === null ? null : place(siege),
    hote: place(e.hote),
    joueurs: liste.map((j) => ({ siege: j.siege, nom: j.nom, points: total(s, j.siege), retire: j.retire })),
    menu: { pov: peutJouer(s) && actifs(s).length >= 2, finale: peutFinale(s) && actifs(s).length >= 2 },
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
    coeurs: e.coeurTombe ? coeursPurs(s).map(place) : [],
    mesGains: [...parMotif].map(([nom, points]) => ({ nom, points })),
    vol,
  };
}
