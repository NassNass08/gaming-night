"use client";

import { createContext, useContext } from "react";
import { apparier, classer, gains, nbEnqueteurs, ordreRevelation, resultatPari, type Classe, type Main, type Role } from "./regles";
import type { Action } from "./moteur";
import type { Vue } from "./vue";
import { listerPhases, SECONDES_PAR_PAIRE, type Phase, type PhaseId } from "./phases";

export const NOMS = ["Camille", "Karim", "Inès", "Hugo", "Sarah", "Tom", "Léa", "Yanis", "Chloé", "Malik", "Zoé", "Paul", "Jade"];
/** Les deux Léa : l'app refuse un prénom déjà pris et demande une initiale (écran Prénom). */
export const NOMS_PIRES = ["Jo", "Marie-Charlotte de la Rochefoucauld", "Léa B.", "Léa M.", "Karim", "Inès", "Hugo", "Sarah", "Tom", "Yanis", "Chloé", "Malik", "Zoé", "Paul", "Jade"];
const POINTS = [14, 11, 17, 9, 12, 6, 16, 8, 10, 13, 5, 7, 4];
const POINTS_PIRES = [18, 18, 18, 14, 14, 14, 14, 9, 9, 7, 5, 5, 0, 0, 0];

/** La vraie partie : ce que le serveur a dit. Absent sur les maquettes, qui simulent tout. */
export type Vrai = {
  vue: Vue;
  /** Positions des joueurs dont le téléphone ne répond plus depuis 30 s. */
  absents: number[];
  reprise: string;
  reseauPerdu: boolean;
  /** Le guichet doit choisir entre le jeu en cours et le vote de minuit. */
  minuitDabord: boolean;
  /** Heure du serveur, à quelques millisecondes près. */
  maintenant: () => number;
  /** La dernière action de l'hôte, en une phrase. Vide au bout de quelques secondes. */
  avis: string;
  /** La TV est ouverte en ce moment. */
  tv: boolean;
  /** Ce téléphone a refusé de garder son écran allumé. */
  sEteint?: boolean;
  /** Rend null si le serveur a refusé. */
  agir: (a: Action) => Promise<{ code?: string } | null>;
};

export type Partie = {
  vrai?: Vrai;
  pire: boolean;
  joueurs: string[];
  phase: Phase;
  phases: Phase[];
  t: number;
  /** Joueur tenu par la personne qui regarde ; les autres répondent tout seuls. null sur le mur. */
  manuel: number | null;
  roleManuel: Role;
  reponses: Record<string, string>;
  /** Essais ratés, et numéro de l'essai gagnant. */
  rates: number;
  trouvee: number | null;
  fautes: Record<number, number>;
  repondre: (phase: PhaseId, joueur: number, valeur: string) => void;
  suivant: () => void;
  signaler: (joueur: number) => void;
  tenter: () => void;
  juger: (bon: boolean) => void;
  nommer: (nom: string) => void;
};

export const PartieCtx = createContext<Partie | null>(null);
export const MoiCtx = createContext(0);

export function usePartie(): Partie {
  const p = useContext(PartieCtx);
  if (!p) throw new Error("PartieCtx manquant");
  return p;
}
export const useMoi = () => useContext(MoiCtx);

/** Le destinataire de la vraie lettre. */
export const DESTINATAIRE = 0;

export function phasesPour(pire: boolean): Phase[] {
  const n = (pire ? NOMS_PIRES : NOMS).length;
  return listerPhases(Math.floor(n / 2), n - nbEnqueteurs(n) - 1);
}

const rang = (p: Partie, id: PhaseId) => p.phases.findIndex((f) => f.id === id);

const VOLEURS = new Set([1, 4, 5, 8]);
const VOLEURS_FINALE = new Set([1, 5, 9, 10]);

function simuler(p: Partie, id: PhaseId, j: number): string {
  if (id === "pv-choix" || id === "fin-choix") {
    const { parieur } = paires(p, id === "fin-choix");
    if (j === parieur) return "un-vol";
    return (id === "pv-choix" ? VOLEURS : VOLEURS_FINALE).has(j) ? "vol" : "partage";
  }
  return j % 3 ? "B" : "A";
}

/** Réponse d'un joueur, ou null s'il réfléchit encore. */
export function lire(p: Partie, id: PhaseId, j: number): string | null {
  if (id === "lg-jour") return p.vrai?.vue.loup?.prets.includes(j) ? "fait" : null;
  if (p.vrai && j !== p.manuel) {
    const { manche, vague, minuit } = p.vrai.vue;

    return (id === "env-lettre" ? vague : id === "minuit-vote" ? minuit.vote : manche)?.repondu.includes(j) ? "fait" : null;
  }
  const dite = p.reponses[`${id}:${j}`];
  if (dite) return dite;
  if (p.vrai) return null;
  const [ici, la] = [p.phases.indexOf(p.phase), rang(p, id)];
  if (ici < la) return null;
  const passee = ici > la;
  if (j === p.manuel) {
    // Valeurs par défaut de JEUX.md : partage au jeu, B pour une lettre ouverte sans réponse.
    if (!passee) return null;
    return id === "env-lettre" ? "B" : id === "pv-choix" || id === "fin-choix" ? "partage" : null;
  }
  return passee || p.t >= 2 + ((j * 5) % 8) ? simuler(p, id, j) : null;
}

/** Ceux dont on attend une réponse : pas les retardataires, ni les partis. */
export function attendus(p: Partie): number[] {
  const tous = p.joueurs.map((_, j) => j);
  if (!p.vrai) return tous;
  const { vue } = p.vrai;
  if (p.phase.id === "env-lettre") return vue.vague?.table.filter((j) => !vue.joueurs[j].retire) ?? [];
  if (p.phase.id === "lg-jour" && vue.loup) return tous.filter((j) => vue.loup!.dansLeJeu[j] && !vue.joueurs[j].retire);
  if (p.phase.id === "minuit-vote") return tous.filter((j) => !vue.joueurs[j].retire);
  const enJeu = [...(vue.manche?.paires.flat() ?? []), vue.manche?.parieur];
  return tous.filter((j) => enJeu.includes(j) && !vue.joueurs[j].retire);
}

export const ontRepondu = (p: Partie, id: PhaseId) => p.joueurs.map((_, j) => lire(p, id, j) !== null);

export function classement(p: Partie): Classe[] {
  return classer(p.joueurs, p.vrai ? p.vrai.vue.joueurs.map((j) => j.points) : p.pire ? POINTS_PIRES : POINTS);
}

/** Ma place en une phrase, avec l'écart qui me sépare du suivant. */
export function maPlace(rangs: Classe[], moi: number): string {
  const points = (n: number) => `${n} point${n > 1 ? "s" : ""}`;
  const mien = rangs.find((r) => r.index === moi)!;
  if (rangs.every((r) => r.points === mien.points)) return "Tout reste à jouer";
  const devant = rangs.findLast((r) => r.points > mien.points);
  if (devant) return `${mien.place}e, à ${points(devant.points - mien.points)} de ${devant.nom}`;
  const second = rangs.find((r) => r.index !== moi)!;
  return second.points === mien.points ? `En tête, à égalité avec ${second.nom}` : `En tête, avec ${points(mien.points - second.points)} d'avance`;
}

export function paires(p: Partie, finale: boolean): ReturnType<typeof apparier> {
  if (p.vrai) return p.vrai.vue.manche ?? { paires: [], parieur: null };
  return apparier(finale ? classement(p).map((c) => c.index) : p.joueurs.map((_, i) => i));
}

export const cagnotte = (p: Partie, finale: boolean) => p.vrai?.vue.manche?.cagnotte ?? (finale ? (voteMinuit(p) === "B" ? 10 : 6) : 4);

/** Majorité ; égalité, A. */
export function voteMinuit(p: Partie): "A" | "B" {
  if (p.vrai) return p.vrai.vue.minuit.resultat ?? "A";
  const voix = p.joueurs.map((_, j) => lire(p, "minuit-vote", j));
  return voix.filter((v) => v === "B").length > voix.filter((v) => v === "A").length ? "B" : "A";
}

export const main = (p: Partie, finale: boolean, j: number): Main => (lire(p, finale ? "fin-choix" : "pv-choix", j) === "vol" ? "vol" : "partage");

/** Historique public : manches 1 et 2, puis 3 et 4 pour la finale. */
export function historique(p: Partie, finale: boolean, j: number): Main[] {
  if (p.vrai) return p.vrai.vue.historiques[j];
  const passe = (m: number): Main => ((j * 3 + m * 2) % 5 < 2 ? "vol" : "partage");
  return finale ? [passe(1), passe(2), main(p, false, j), passe(4)] : [passe(1), passe(2)];
}

export function pointsFinaux(p: Partie): Classe[] {
  if (p.pire || p.vrai) return classement(p);
  const total = classement(p).reduce<number[]>((acc, c) => ((acc[c.index] = c.points), acc), []);
  if (voteMinuit(p) === "A") p.joueurs.forEach((_, j) => (total[j] += 5));
  for (const [a, b] of paires(p, true).paires) {
    const [ga, gb] = gains(main(p, true, a), main(p, true, b), cagnotte(p, true));
    total[a] += ga;
    total[b] += gb;
  }
  coeursPurs(p).forEach((j) => (total[j] += 4));
  return classer(p.joueurs, total);
}

export const coeursPurs = (p: Partie) => p.vrai?.vue.coeurs ?? p.joueurs.map((_, j) => j).filter((j) => [...historique(p, true, j), main(p, true, j)].every((m) => m === "partage"));

/** Une équipe d'enquêteurs, un arbitre, et tous les autres suspects. */
export function roles(p: Partie): Role[] {
  const moi = p.manuel ?? 0;
  const r: Role[] = p.joueurs.map(() => "suspect");
  r[moi] = p.roleManuel;
  const autres = p.joueurs.map((_, j) => j).filter((j) => j !== moi);
  if (p.roleManuel !== "arbitre") r[autres.pop()!] = "arbitre";
  let k = nbEnqueteurs(p.joueurs.length) - (p.roleManuel === "enqueteur" ? 1 : 0);
  for (const j of autres) if (k-- > 0) r[j] = "enqueteur";
  return r;
}

export const avecRole = (p: Partie, role: Role) => roles(p).flatMap((r, j) => (r === role ? [j] : []));

export type Duel = { rang: number; total: number; paire: [number, number]; mains: [Main, Main] | null; /** Mon pari sur ce duel, s'il y en a un. */ pari: boolean | null };

export function duelEnCours(p: Partie, finale: boolean, moi: number | null): Duel | null {
  if (p.vrai) return p.vrai.vue.manche?.duel ?? null;
  const { paires: toutes, parieur } = paires(p, finale);
  const ordre = ordreRevelation(toutes, (j) => main(p, finale, j));
  const rang = Math.min(ordre.length - 1, Math.floor(p.t / SECONDES_PAR_PAIRE));
  const paire = ordre[rang];
  const mains: [Main, Main] = [main(p, finale, paire[0]), main(p, finale, paire[1])];
  const pari = moi !== null && moi === parieur && paireEcoutee(p, finale, moi) === paire ? lire(p, finale ? "fin-choix" : "pv-choix", moi) === resultatPari(...mains) : null;
  return { rang, total: ordre.length, paire, mains, pari };
}

/** La paire que le parieur a choisi d'écouter (la première s'il n'a rien dit). */
export function paireEcoutee(p: Partie, finale: boolean, moi: number) {
  const { paires: toutes } = paires(p, finale);
  return toutes[Number(p.reponses[`${finale ? "fin" : "pv"}-rencontre:${moi}`] ?? 0)] ?? toutes[0];
}

/** La place des deux boutons change d'un téléphone et d'une manche à l'autre : le geste ne dit rien au voisin. */
export const boutonsInverses = (p: Partie, finale: boolean, moi: number) => p.vrai?.vue.manche?.inverse ?? (moi * 7 + (finale ? 1 : 0)) % 3 === 0;

export const tientLeGuichet = (p: Partie, moi: number) => (p.vrai ? p.vrai.vue.hote === moi : moi === 0);

/** La pause de l'hôte ne cache jamais minuit. */
export const enPause = (p: Partie) => p.vrai !== undefined && p.vrai.vue.pause !== null && !p.phase.id.startsWith("minuit");

export const reste = (p: Partie) => (p.phase.duree === null ? null : Math.max(0, p.phase.duree - p.t));
