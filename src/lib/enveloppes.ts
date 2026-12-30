// Les Enveloppes (docs/JEUX.md, section 5 ; docs/contenu.json), en fonctions pures.
import { annonceDe, enveloppe, ENVELOPPES, type Cible, type Effet } from "./contenu";
import { classer } from "./regles";
import { actifs, compter, exiger, GRACE, heureLibre, LETTRE, SOUS_PLI, tempsLibre, total, type AB, type Annonce, type Etat, type Pli, type Soiree } from "./soiree";
import { hasard, melanger } from "./tirage";

const MIN = 60_000;
/** On prévient 5 s avant : la TV et le téléphone de l'hôte sonnent ensemble. */
export const PREVENIR = 5000;
export const OUVERTURE = 3 * MIN;
export const LECTURE = 45_000;
export const DUREE_ANNONCE = 7000;
/** Après un jeu, le courrier attend une minute. */
export const RETOUR = MIN;
/** Une vague et ses annonces durent moins de 5 min : elle ne doit mordre ni sur le vote, ni sur le compte à rebours. */
const DUREE_VAGUE = 5 * MIN;
/** Qui n'a pas regardé son téléphone depuis 20 min laisse passer son tour. */
const LONGUE_ABSENCE = 20 * MIN;

export const VOTE_AVANT = 10 * MIN;
export const DECOMPTE = MIN;

const rangs = (s: Soiree) => {
  const l = actifs(s);
  return classer(l.map(String), l.map((j) => total(s, j))).map((c) => ({ siege: l[c.index], place: c.place, points: c.points }));
};
const premiers = (s: Soiree) => rangs(s).filter((r) => r.place === 1).map((r) => r.siege);
const derniers = (s: Soiree) => { const r = rangs(s); return r.filter((x) => x.points === r.at(-1)!.points).map((x) => x.siege); };
const troisDerniers = (s: Soiree) => rangs(s).slice(-3).map((r) => r.siege);

/** Chaque condition de contenu.json, mot pour mot. */
export const CONDITIONS: Record<string, (s: Soiree, siege: number, t: number) => boolean> = {
  "moi n'est pas premier": (s, siege) => !premiers(s).includes(siege),
  "moi n'est pas dernier": (s, siege) => !derniers(s).includes(siege),
  "moi n'est pas dans les trois derniers": (s, siege) => !troisDerniers(s).includes(siege),
  "avant 23 h 30": (s, _, t) => s.etat.minuit.heure !== null && t < s.etat.minuit.heure - 30 * MIN,
};
const permise = (s: Soiree, id: string, siege: number, t: number) => {
  const { condition } = enveloppe(id);
  return !condition || CONDITIONS[condition](s, siege, t);
};

/** Chaque cible de contenu.json. À égalité, le sort choisit, jamais le destinataire. */
export const CIBLES: Record<Cible, (s: Soiree, pli: Pli, alea: () => number) => number[]> = {
  moi: (_, pli) => [pli.siege],
  tous: (s) => actifs(s),
  autres: (s, pli) => actifs(s).filter((j) => j !== pli.siege),
  premier: (s, pli, alea) => melanger(premiers(s), alea).filter((j) => j !== pli.siege).slice(0, 1),
  dernier: (s, pli, alea) => melanger(derniers(s), alea).filter((j) => j !== pli.siege).slice(0, 1),
  trois_derniers: (s) => troisDerniers(s),
  hasard: (s, pli, alea) => melanger(actifs(s), alea).filter((j) => j !== pli.siege).slice(0, 1),
  X: (_, pli) => (pli.x === null ? [] : [pli.x]),
  Y: (_, pli) => (pli.y === null ? [] : [pli.y]),
};

/**
 * Applique des effets et rend la cible à nommer. `ouvert` : la lettre révèle son destinataire, ses points sont publics.
 * Sinon, ce que gagnent « moi » et « autres » reste sous pli : le classement trahirait le destinataire.
 */
export function appliquer(s: Soiree, pli: Pli, effets: Effet[], ouvert: boolean): number | null {
  const { perdants } = s.etat.courrier;
  const presents = actifs(s);
  let nommee: number | null = null;
  // Toutes les cibles se lisent avant le premier point : un effet ne change pas la cible du suivant.
  const vises = effets.map((e, i) => ({ e, sieges: CIBLES[e.cible](s, pli, hasard(`${s.etat.graine}:${s.etat.partie}:${pli.id}:${i}`)) }));
  for (const { e, sieges } of vises) {
    if (["premier", "dernier", "hasard"].includes(e.cible)) nommee = sieges[0] ?? null;
    for (const j of sieges) {
      if (!presents.includes(j)) continue;
      if (e.points < 0) {
        if (perdants.includes(j)) continue;
        perdants.push(j);
      }
      compter(s, j, e.points, !ouvert && (e.cible === "moi" || e.cible === "autres") ? SOUS_PLI : LETTRE);
      if (j === pli.siege) s.etat.courrier.record = Math.max(s.etat.courrier.record, e.points);
    }
  }
  return nommee;
}

/* ---------- Le rythme ---------- */
export function programmer(e: Etat, t: number) {
  const c = e.courrier;
  const attente = Math.round((5 + 3 * hasard(`${e.graine}:${e.partie}:rythme:${c.n}`)()) * MIN);
  c.prochaine = tempsLibre(e, t) + attente * (c.mode === "rare" ? 2 : 1);
}

/** Le temps libre reprend : l'horloge repart, et rien ne tombe avant une minute. */
export function reprendreHorloge(e: Etat, t: number) {
  if (e.libre.depuis !== null) return;
  e.libre.depuis = t;
  const c = e.courrier;
  if (c.prochaine !== null) c.prochaine = Math.max(c.prochaine, e.libre.cumul + RETOUR);
}

/** Aucune vague ne part si elle risque de déborder sur le vote ou sur le compte à rebours. */
export function minuitProche(e: Etat, t: number) {
  const { heure, etat } = e.minuit;
  if (heure === null) return false;
  const butee = etat === "attend" && t < heure - VOTE_AVANT ? heure - VOTE_AVANT : heure - DECOMPTE;
  return t > butee - DUREE_VAGUE;
}

/** Choisit les lettres d'une vague : par tours, une ou deux, jamais deux fois le même texte. */
export function distribuer(s: Soiree, t: number, combien: number): Pli[] {
  const e = s.etat;
  const c = e.courrier;
  const alea = hasard(`${e.graine}:${e.partie}:vague:${c.n}`);
  const presents = actifs(s);
  const plis: Pli[] = [];
  const pris = (j: number) => plis.some((p) => p.siege === j);

  // D'abord les lettres rangées, dès que leur destinataire a repris son téléphone.
  for (const r of [...c.rangees]) {
    const { le, ...pli } = r;
    const la = s.joueurs.find((j) => j.siege === r.siege)!;
    if (la.retire) c.rangees.splice(c.rangees.indexOf(r), 1);
    else if (plis.length < combien && la.vu > le && !pris(r.siege)) {
      c.rangees.splice(c.rangees.indexOf(r), 1);
      if (permise(s, r.id, r.siege, t) && [r.x, r.y].every((j) => j === null || presents.includes(j))) plis.push(pli);
      else c.servis = c.servis.filter((j) => j !== r.siege);
    }
  }

  const veilles = presents.filter((j) => t - s.joueurs.find((x) => x.siege === j)!.vu < LONGUE_ABSENCE);
  // Presque tout le monde dort : on n'écrit pas au seul éveillé, il serait démasqué.
  const lecteurs = veilles.length < 3 ? presents : veilles;
  const attendent = (j: number) => !pris(j) && !c.rangees.some((r) => r.siege === j);
  for (let tour = 0; tour < 2 && plis.length < combien; tour++) {
    const ordre = melanger(lecteurs.filter((j) => attendent(j) && !c.servis.includes(j)), alea);
    for (const siege of [...ordre].sort((a, b) => Number(c.connus.includes(a)) - Number(c.connus.includes(b)))) {
      if (plis.length >= combien) break;
      const pli = ecrire(s, siege, t, alea);
      if (!pli) continue;
      plis.push(pli);
      c.vus.push(pli.id);
      c.servis.push(siege);
      if (!c.connus.includes(siege)) c.connus.push(siege);
    }
    // Un nouveau tour ne commence que lorsque tous les présents ont été servis.
    if (plis.length < combien && lecteurs.every((j) => c.servis.includes(j))) c.servis = [];
    else break;
  }
  return plis;
}

function ecrire(s: Soiree, siege: number, t: number, alea: () => number): Pli | null {
  const c = s.etat.courrier;
  const autres = actifs(s).filter((j) => j !== siege);
  for (const l of melanger(ENVELOPPES, alea)) {
    if (c.vus.includes(l.id) || !permise(s, l.id, siege, t)) continue;
    if (l.type === "mission" && c.missions.some((m) => m.siege === siege)) continue;
    const perd = (cible: Cible) => [l.A, l.B].some((o) => o.effets.some((f) => f.cible === cible && f.points < 0));
    if (perd("premier") && premiers(s).every((j) => c.perdants.includes(j))) continue;
    const tout = JSON.stringify(l);
    const besoin = Number(tout.includes("{X}")) + Number(tout.includes("{Y}"));
    const cites = melanger(autres.filter((j) => !perd("X") || !c.perdants.includes(j)), alea);
    if (cites.length < besoin) continue;
    return { id: l.id, siege, x: besoin ? cites[0] : null, y: besoin > 1 ? cites[1] : null };
  }
  return null;
}

/** Fait partir une vague. Rend faux s'il n'y a plus rien à distribuer. */
export function envoyer(s: Soiree, t: number): boolean {
  const e = s.etat;
  const c = e.courrier;
  const combien = c.mode === "rare" ? 1 : 1 + Math.round(hasard(`${e.graine}:${e.partie}:nombre:${c.n}`)());
  const plis = distribuer(s, t, combien);
  c.n++;
  programmer(e, t);
  if (!plis.length) {
    if (c.vus.length >= ENVELOPPES.length && !c.rangees.length) c.prochaine = null;
    return false;
  }
  const debut = t + PREVENIR;
  c.vague = { n: c.n, debut, fin: debut + OUVERTURE, plis, table: actifs(s), ouvertes: {}, choix: {} };
  return true;
}

/* ---------- Une vague ---------- */
const enLecture = (e: Etat) => {
  const v = e.courrier.vague!;
  return Object.keys(v.ouvertes).map(Number).filter((j) => !v.choix[j]);
};

/** Prochaine échéance de la vague : une lecture trop longue, ou la fermeture. */
export function finDeVague(e: Etat): { t: number; quoi: "relance" | "fermer" } {
  const v = e.courrier.vague!;
  const lectures = enLecture(e).map((j) => v.ouvertes[j] + LECTURE + GRACE);
  return lectures.length ? { t: Math.min(...lectures), quoi: "relance" } : { t: v.fin, quoi: "fermer" };
}

/** Ouverte sans réponse : B. Pour une lettre vide aussi, rien ne doit distinguer les deux. */
export function relancer(e: Etat, t: number) {
  const v = e.courrier.vague!;
  for (const j of enLecture(e)) if (v.ouvertes[j] + LECTURE + GRACE <= t) v.choix[j] = "B";
}

/** Tout le monde a fini : le temps de voir le dernier sceau. */
export function clorePlusTot(s: Soiree, t: number) {
  const v = s.etat.courrier.vague!;
  if (actifs(s).filter((j) => v.table.includes(j)).every((j) => v.choix[j])) v.fin = Math.min(v.fin, t + 1200);
}

export function decacheter(s: Soiree, siege: number, n: number, t: number) {
  const v = s.etat.courrier.vague;
  exiger(v && v.n === n && v.table.includes(siege), "Cette enveloppe est déjà repartie.");
  if (v!.ouvertes[siege]) return;
  exiger(t >= v!.debut && t <= v!.fin, "Trop tard, le facteur est reparti.");
  v!.ouvertes[siege] = t;
}

export function sceller(s: Soiree, siege: number, n: number, valeur: AB, t: number) {
  const v = s.etat.courrier.vague;
  exiger(v && v.n === n && v.ouvertes[siege], "Cette lettre est déjà repartie.");
  if (v!.choix[siege]) return;
  v!.choix[siege] = valeur;
  clorePlusTot(s, t);
}

export const nomDe = (s: Soiree, siege: number | null) => s.joueurs.find((j) => j.siege === siege)?.nom ?? "";

/** La vague se ferme : les effets tombent, les lettres jamais ouvertes sont rangées. Rend ce qu'il faut annoncer. */
export function fermer(s: Soiree, t: number): Annonce[] {
  const e = s.etat;
  const c = e.courrier;
  const v = c.vague!;
  c.vague = null;
  const annonces: Annonce[] = [];
  let fermees = 0;
  for (const pli of v.plis) {
    if (!actifs(s).includes(pli.siege)) continue;
    const choix = v.choix[pli.siege];
    if (!choix) {
      c.rangees.push({ ...pli, le: t });
      fermees++;
      continue;
    }
    const lettre = enveloppe(pli.id);
    const o = lettre[choix];
    const ouvert = lettre.revelerSi === choix;
    let cible = appliquer(s, pli, o.effets, ouvert);
    let gagne = false;
    if (o.hasard) {
      gagne = hasard(`${e.graine}:${e.partie}:${pli.id}:sort`)() < o.hasard.chance;
      if (gagne) cible = appliquer(s, pli, o.hasard.effets, ouvert) ?? cible;
    }
    if (o.differe) c.differes.push({ ...pli, choix });
    if (o.mission) c.missions.push({ ...pli, fin: tempsLibre(e, t) + o.mission.minutes * MIN, reste: null, refusee: false });
    annonces.push(annonceDe(pli.id, choix, { D: nomDe(s, pli.siege), C: nomDe(s, cible) || "Le guichet", X: nomDe(s, pli.x), Y: nomDe(s, pli.y) }, gagne));
  }
  if (!annonces.length && fermees) annonces.push({ titre: "Une lettre est restée fermée.", detail: "Le facteur repassera." });
  return annonces;
}

/** Les effets promis pour minuit. Rend vrai s'il y en avait. */
export function payerDifferes(s: Soiree): boolean {
  const c = s.etat.courrier;
  const dus = c.differes;
  c.differes = [];
  for (const { choix, ...pli } of dus) {
    const lettre = enveloppe(pli.id);
    appliquer(s, pli, lettre[choix].differe!.effets, lettre.revelerSi === choix);
  }
  return dus.length > 0;
}

/* ---------- Les missions ---------- */
/** Fin de la prochaine mission. Une mission en attente de confirmation ne finit pas. */
export function finDeMission(e: Etat): number | null {
  const fins = e.courrier.missions.filter((m) => m.reste === null).map((m) => heureLibre(e, m.fin));
  return fins.length && fins[0] !== null ? Math.min(...(fins as number[])) : null;
}
export const expirer = (e: Etat, t: number) => {
  e.courrier.missions = e.courrier.missions.filter((m) => m.reste !== null || heureLibre(e, m.fin)! > t);
};
/** Quelqu'un est parti : sa mission, ou celle qui le visait, n'a plus de sens. */
export function oublier(s: Soiree) {
  const la = actifs(s);
  const c = s.etat.courrier;
  c.missions = c.missions.filter((m) => la.includes(m.siege) && ciblesDe(m).every((j) => la.includes(j)));
}
export const ciblesDe = (m: Pli) => [m.x, m.y].filter((j) => j !== null);

export function reclamer(s: Soiree, siege: number, t: number) {
  const m = s.etat.courrier.missions.find((x) => x.siege === siege);
  exiger(m, "Tu n'as pas de mission en cours.");
  if (m!.reste !== null) return;
  m!.reste = Math.max(0, m!.fin - tempsLibre(s.etat, t));
  m!.refusee = false;
}

export function temoigner(s: Soiree, siege: number, id: string, oui: boolean, t: number) {
  const c = s.etat.courrier;
  const m = c.missions.find((x) => x.id === id && x.reste !== null && ciblesDe(x).includes(siege));
  if (!m) return;
  if (oui) {
    c.missions = c.missions.filter((x) => x !== m);
    appliquer(s, m, enveloppe(m.id).A.mission!.reussite, false);
  } else Object.assign(m, { fin: tempsLibre(s.etat, t) + m.reste!, reste: null, refusee: true });
}
