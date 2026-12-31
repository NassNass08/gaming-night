// Les Enveloppes (docs/enveloppes-v2), en fonctions pures.
import { annonceDe, annonceEquipe, annoncePacte, nommer, DEMASQUER, enveloppe, ENVELOPPES, ligneDePacte, RYTHME, tailleDe, type Cible, type Effet, type Famille, type Lettre } from "./contenu";
import { classer } from "./regles";
import { actifs, compter, exiger, GRACE, heureLibre, LETTRE, MINUIT, SOUS_PLI, tempsLibre, total, type AB, type Annonce, type Etat, type Mission, type Pacte, type Pli, type Soiree } from "./soiree";
import { hasard, melanger } from "./tirage";

const MIN = 60_000;
/** On prévient 5 s avant : la TV et le téléphone de l'hôte sonnent ensemble. */
export const PREVENIR = 5000;
export const OUVERTURE = 3 * MIN;
export const LECTURE = 45_000;
/** Le temps d'aller négocier un pacte, depuis l'arrivée. */
export const PACTE = 5 * MIN;
/** Un duel sans réponse n'a pas de vainqueur. Un témoin sans réponse passe la main. */
export const REPONSE = 2 * MIN;
export const DUREE_ANNONCE = 7000;
/** Après un jeu, le courrier attend. */
export const RETOUR = RYTHME.reprisApresJeuMin * MIN;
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
const troisPremiers = (s: Soiree) => rangs(s).slice(0, 3).map((r) => r.siege);
const troisDerniers = (s: Soiree) => rangs(s).slice(-3).map((r) => r.siege);

/** Chaque condition de contenu.json, mot pour mot. */
export const CONDITIONS: Record<string, (s: Soiree, siege: number, t: number) => boolean> = {
  "moi n'est pas premier": (s, siege) => !premiers(s).includes(siege),
  "moi n'est pas dernier": (s, siege) => !derniers(s).includes(siege),
  "moi n'est pas dans les trois premiers": (s, siege) => !troisPremiers(s).includes(siege),
  "moi n'est pas dans les trois derniers": (s, siege) => !troisDerniers(s).includes(siege),
  "moi a perdu des points par une enveloppe": (s, siege) => s.etat.courrier.pertes.some((p) => p.siege === siege),
  "avant 23 h 30": (s, _, t) => s.etat.minuit.heure !== null && t < s.etat.minuit.heure - 30 * MIN,
};
const permise = (s: Soiree, l: Lettre, siege: number, t: number) => !(l.lieu && s.etat.courrier.lieuxFermes.includes(l.lieu)) && (!l.condition || CONDITIONS[l.condition](s, siege, t));
/** Une seule mission à la fois, équipes et duels compris. */
const occupe = (s: Soiree, siege: number) => s.etat.courrier.missions.some((m) => m.sieges.includes(siege));

/** Chaque cible de contenu.json. À égalité, le sort choisit, jamais le destinataire. */
export const CIBLES: Record<Cible, (s: Soiree, pli: Pli, alea: () => number) => number[]> = {
  moi: (_, pli) => [pli.siege],
  tous: (s) => actifs(s),
  autres: (s, pli) => actifs(s).filter((j) => j !== pli.siege),
  premier: (s, pli, alea) => melanger(premiers(s), alea).filter((j) => j !== pli.siege).slice(0, 1),
  dernier: (s, pli, alea) => melanger(derniers(s), alea).filter((j) => j !== pli.siege).slice(0, 1),
  trois_premiers: (s, pli) => troisPremiers(s).filter((j) => j !== pli.siege),
  trois_derniers: (s) => troisDerniers(s),
  hasard: (s, pli, alea) => melanger(actifs(s), alea).filter((j) => j !== pli.siege).slice(0, 1),
  X: (_, pli) => (pli.x === null ? [] : [pli.x]),
  Y: (_, pli) => (pli.y === null ? [] : [pli.y]),
};

/* ---------- Les points ---------- */
const LIMITE = RYTHME.pertesMaxParJoueur;
/** Ce qu'une lettre peut encore prendre à ce joueur. */
export function perdable(s: Soiree, siege: number) {
  const p = s.etat.courrier.pertes.filter((x) => x.siege === siege);
  return p.length >= LIMITE.fois ? 0 : Math.max(0, LIMITE.points - p.reduce((t, x) => t + x.points, 0));
}
function perdre(s: Soiree, siege: number, points: number, par: number[]) {
  const juste = Math.min(points, perdable(s, siege), total(s, siege));
  if (juste <= 0) return;
  compter(s, siege, -juste, LETTRE);
  s.etat.courrier.pertes.push({ siege, points: juste, par });
}
/** Un gain que personne d'autre ne doit voir : il n'entre au classement qu'au podium. */
function empocher(s: Soiree, siege: number, points: number) {
  if (!points || !actifs(s).includes(siege)) return;
  compter(s, siege, points, SOUS_PLI);
  s.etat.courrier.record = Math.max(s.etat.courrier.record, points);
}

/**
 * Applique des effets et rend la cible à nommer. `ouvert` : la lettre révèle son destinataire, ses points sont publics.
 * Sinon, ce que gagnent « moi » et « autres » reste sous pli : le classement trahirait le destinataire.
 */
export function appliquer(s: Soiree, pli: Pli, effets: Effet[], ouvert: boolean): number | null {
  const presents = actifs(s);
  let nommee: number | null = null;
  // Toutes les cibles se lisent avant le premier point : un effet ne change pas la cible du suivant.
  const vises = effets.map((e, i) => ({ e, sieges: CIBLES[e.cible](s, pli, hasard(`${s.etat.graine}:${s.etat.partie}:${pli.id}:${i}`)) }));
  for (const { e, sieges } of vises) {
    if (["premier", "dernier", "hasard"].includes(e.cible)) nommee = sieges[0] ?? null;
    for (const j of sieges) {
      if (!presents.includes(j)) continue;
      if (e.points < 0) { perdre(s, j, -e.points, [pli.siege]); continue; }
      compter(s, j, e.points, !ouvert && (e.cible === "moi" || e.cible === "autres") ? SOUS_PLI : LETTRE);
      if (j === pli.siege) s.etat.courrier.record = Math.max(s.etat.courrier.record, e.points);
    }
  }
  return nommee;
}

/** Une nouvelle pour lui seul. On garde les trois dernières. */
function glisser(s: Soiree, siege: number, titre: string, detail: string) {
  const c = s.etat.courrier;
  const autres = c.billets.filter((b) => b.siege === siege).slice(0, -2);
  c.billets = [...c.billets.filter((b) => !autres.includes(b)), { siege, titre, detail }];
}

/* ---------- Le rythme ---------- */
export function programmer(e: Etat, t: number) {
  const c = e.courrier;
  const [min, max] = RYTHME.intervalleMin;
  const attente = Math.round((c.n ? min + (max - min) * hasard(`${e.graine}:${e.partie}:rythme:${c.n}`)() : RYTHME.premiereVagueMin) * MIN);
  c.prochaine = tempsLibre(e, t) + attente * (c.mode === "rare" ? 2 : 1);
}

/** Le temps libre reprend : l'horloge repart, et rien ne tombe tout de suite. */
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

/** L'hôte a fixé une heure de fin, et elle est passée. Ce qui est déjà parti se termine normalement. */
export const courrierFini = (e: Etat, t: number) => e.courrier.arret !== null && t >= MINUIT + e.courrier.arret * 60 * MIN;

/** Un texte ne sert qu'une fois ; une trahison, deux. */
const restant = (vus: string[], l: Lettre) => Math.max(0, (l.type === "trahison" ? 2 : 1) - vus.filter((id) => id === l.id).length);
export const lettresRestantes = (vus: string[]) => ENVELOPPES.reduce((n, l) => n + restant(vus, l), 0);

function peser<T extends string>(poids: Record<T, number>, alea: () => number): T {
  const l = Object.entries(poids) as [T, number][];
  let r = alea() * l.reduce((t, [, p]) => t + p, 0);
  return (l.find(([, p]) => (r -= p) < 0) ?? l.at(-1)!)[0];
}

/** Les prénoms cités : jamais un destinataire, jamais quelqu'un qui n'a plus rien à perdre. null : la lettre ne peut pas partir. */
function citer(s: Soiree, l: Lettre, exclus: number[], visibles: number[], alea: () => number): { x: number | null; y: number | null } | null {
  const tout = JSON.stringify(l);
  const perd = (cible: Cible) => (cible === "X" && Object.values(l.groupe?.bareme ?? {}).some((v) => (v.cible ?? 0) < 0)) || [l.A, l.B].some((o) => o.effets.some((f) => f.cible === cible && f.points < 0));
  const libres = melanger(visibles.filter((j) => !exclus.includes(j)), alea);
  if (l.cible === "premier") {
    const x = melanger(premiers(s), alea).find((j) => !exclus.includes(j));
    return x === undefined ? null : { x, y: null };
  }
  const prendre = (cible: "X" | "Y", sauf: number | null) => {
    if (!tout.includes(`{${cible}}`)) return null;
    return libres.find((j) => j !== sauf && (!perd(cible) || perdable(s, j) > 0) && (cible === "Y" || !l.duel || !s.etat.courrier.missions.some((m) => m.genre === "duel" && m.x === j)));
  };
  const x = prendre("X", null);
  const y = prendre("Y", x ?? null);
  return x === undefined || y === undefined ? null : { x, y };
}

/** Choisit les lettres d'une vague. */
export function distribuer(s: Soiree, t: number, combien: number): Pli[] {
  const e = s.etat;
  const c = e.courrier;
  const alea = hasard(`${e.graine}:${e.partie}:vague:${c.n}`);
  const presents = actifs(s);
  const veilles = presents.filter((j) => t - s.joueurs.find((x) => x.siege === j)!.vu < LONGUE_ABSENCE);
  // Presque tout le monde dort : on n'écrit pas au seul éveillé, il serait démasqué.
  const lecteurs = veilles.length < 3 ? presents : veilles;
  // Un retardataire, ou quelqu'un qui dormait, repart au minimum des autres.
  const minimum = Math.min(...lecteurs.filter((j) => c.recus[j] !== undefined).map((j) => c.recus[j]), Infinity);
  const plancher = minimum === Infinity ? 0 : minimum;
  for (const j of presents) if (c.recus[j] === undefined || !lecteurs.includes(j)) c.recus[j] = Math.max(c.recus[j] ?? 0, plancher);

  // D'abord les lettres rangées, dès que leur destinataire a repris son téléphone.
  const plis: Pli[] = [];
  for (const r of [...c.rangees]) {
    const { le, ...pli } = r;
    const la = s.joueurs.find((j) => j.siege === r.siege)!;
    if (la.retire) c.rangees.splice(c.rangees.indexOf(r), 1);
    else if (plis.length < combien && la.vu > le && !c.derniers.includes(r.siege) && !plis.some((p) => p.siege === r.siege)) {
      const l = enveloppe(r.id);
      if (l.type === "mission" && occupe(s, r.siege)) continue;
      c.rangees.splice(c.rangees.indexOf(r), 1);
      if (permise(s, l, r.siege, t) && [r.x, r.y].every((j) => j === null || presents.includes(j))) plis.push(pli);
      else c.recus[r.siege] = Math.max(0, c.recus[r.siege] - 1);
    }
  }
  const repris = plis.length;

  const attendent = lecteurs.filter((j) => !plis.some((p) => p.siege === j) && !c.rangees.some((r) => r.siege === j) && c.recus[j] < plancher + RYTHME.ecartMax);
  const reposes = attendent.filter((j) => !c.derniers.includes(j));
  // À une toute petite table, la dernière vague a pu servir tout le monde.
  const ordre = melanger(reposes.length || presents.length > 5 ? reposes : attendent, alea).sort((a, b) => c.recus[a] - c.recus[b]);
  const nombre = Math.min(combien - repris, ordre.length);

  if (!repris && nombre > 1 && alea() < RYTHME.partLiee) {
    for (const l of melanger(ENVELOPPES.filter((x) => tailleDe(x) === nombre && restant(c.vus, x) && !(x.lieu && c.lieuxFermes.includes(x.lieu))), alea)) {
      const sieges = melanger((l.groupe ? ordre : ordre.filter((j) => !occupe(s, j))).slice(0, nombre), alea);
      const cites = sieges.length === nombre && citer(s, l, sieges, lecteurs, alea);
      if (!cites) continue;
      // Les sièges sont déjà mélangés : le premier est le saboteur, ou reçoit l'ordre A du duel.
      plis.push(...sieges.map((siege, i): Pli => ({ id: l.id, siege, ...cites, ...(l.duel ? { camp: i ? "B" : "A" } : {}), ...(l.equipe?.saboteur && !i ? { saboteur: true } : {}) })));
      break;
    }
  }
  if (plis.length === repris)
    for (const siege of ordre) {
      if (plis.length >= combien) break;
      const pli = ecrire(s, siege, t, lecteurs, alea);
      if (!pli) continue;
      plis.push(pli);
      if (enveloppe(pli.id).type === "trahison") c.trahis[pli.id] = [...(c.trahis[pli.id] ?? []), ...[pli.siege, pli.x, pli.y].filter((j) => j !== null)];
      c.vus.push(pli.id);
    }
  else if (plis.length > repris) c.vus.push(plis[0].id);
  for (const p of plis.slice(repris)) c.recus[p.siege]++;
  if (plis.length) c.derniers = plis.map((p) => p.siege);
  return plis;
}

function ecrire(s: Soiree, siege: number, t: number, lecteurs: number[], alea: () => number): Pli | null {
  const c = s.etat.courrier;
  const poids: Partial<Record<Famille, number>> = { ...RYTHME.mixSeul };
  if (occupe(s, siege)) delete poids.mission;
  // Plus rien dans cette famille pour lui : on tire parmi les autres.
  while (Object.keys(poids).length) {
    const famille = peser(poids as Record<Famille, number>, alea);
    delete poids[famille];
    for (const l of melanger(ENVELOPPES.filter((x) => x.type === famille), alea)) {
      const deja = c.trahis[l.id] ?? [];
      if (!restant(c.vus, l) || deja.includes(siege) || !permise(s, l, siege, t)) continue;
      const cites = citer(s, l, [siege, ...deja], lecteurs, alea);
      if (cites) return { id: l.id, siege, ...cites };
    }
  }
  return null;
}

/** Fait partir une vague. Rend faux si personne ne reçoit rien. */
export function envoyer(s: Soiree, t: number): boolean {
  const e = s.etat;
  const c = e.courrier;
  const alea = hasard(`${e.graine}:${e.partie}:nombre:${c.n}`);
  const plis = distribuer(s, t, Number(peser(RYTHME.tailles, alea)));
  c.n++;
  programmer(e, t);
  if (!plis.length) {
    if (!lettresRestantes(c.vus) && !c.rangees.length) c.prochaine = null;
    return false;
  }
  const debut = t + PREVENIR;
  c.vague = { n: c.n, debut, fin: debut + OUVERTURE, plis, table: actifs(s), ouvertes: {}, choix: {}, suspens: [] };
  // Les joueurs simulés ouvrent et choisissent tout de suite.
  for (const j of robots(s)) {
    c.vague.ouvertes[j] = debut;
    c.vague.choix[j] = alea() < 0.5 ? "A" : "B";
  }
  return true;
}
const robots = (s: Soiree) => actifs(s).filter((j) => s.etat.robots.includes(j));

/* ---------- Une vague ---------- */
const enLecture = (e: Etat) => {
  const v = e.courrier.vague!;
  return Object.keys(v.ouvertes).map(Number).filter((j) => !v.choix[j]);
};
const pacteDe = (e: Etat) => { const p = e.courrier.vague?.plis[0]; return p && enveloppe(p.id).groupe ? e.courrier.vague!.plis : []; };

/** Prochaine échéance de la vague : une lecture trop longue, ou la fermeture. */
export function finDeVague(e: Etat): { t: number; quoi: "relance" | "fermer" } {
  const v = e.courrier.vague!;
  const lectures = enLecture(e).map((j) => v.ouvertes[j] + LECTURE + GRACE);
  return lectures.length ? { t: Math.min(...lectures), quoi: "relance" } : { t: v.fin, quoi: "fermer" };
}

/** Le temps est écoulé : A ou B, au hasard, pour qui n'a pas choisi. */
const sort = (e: Etat, cle: string | number, siege: number): AB => (hasard(`${e.graine}:${e.partie}:sort:${cle}:${siege}`)() < 0.5 ? "A" : "B");
/** Lui seul l'apprend, dans son courrier. */
const avouer = (s: Soiree, { id, siege, x, y }: Pli, choix: AB) =>
  glisser(s, siege, `Le sort a choisi ${choix} pour toi.`, `${nommer(enveloppe(id)[choix].texte, nomDe(s, x), nomDe(s, y)).replaceAll("{moi}", nomDe(s, siege))}.`);

/** Ouverte sans réponse : le sort choisit. Pour une lettre vide aussi, rien ne doit distinguer les deux. Un pacte, lui, attend encore. */
export function relancer(e: Etat, t: number) {
  const v = e.courrier.vague!;
  for (const j of enLecture(e)) {
    if (v.ouvertes[j] + LECTURE + GRACE > t) continue;
    v.choix[j] = sort(e, v.n, j);
    if (pacteDe(e).some((p) => p.siege === j)) v.suspens.push(j);
    else (v.sort ??= []).push(j);
  }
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
export const enumerer = (noms: string[]) => (noms.length < 2 ? (noms[0] ?? "") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`);
const NOMBRES = ["Zéro", "Une", "Deux", "Trois", "Quatre", "Cinq"];

/** La vague se ferme : les effets tombent, les lettres jamais ouvertes sont rangées. Rend ce qu'il faut annoncer. */
export function fermer(s: Soiree, t: number): Annonce[] {
  const e = s.etat;
  const c = e.courrier;
  const v = c.vague!;
  const lies = pacteDe(e).length || enveloppe(v.plis[0].id).equipe || enveloppe(v.plis[0].id).duel ? v.plis : [];
  c.vague = null;
  // Une question posée pendant la vague n'a été vue de personne.
  for (const m of c.missions) if (m.limite !== null) m.limite = Math.max(m.limite, tempsLibre(e, t) + REPONSE);
  const annonces: Annonce[] = lies.length ? lier(s, lies, v, t) : [];
  let fermees = 0;
  let acceptees = 0;
  let refusees = 0;
  for (const pli of lies.length ? [] : v.plis) {
    if (!actifs(s).includes(pli.siege)) continue;
    // Son téléphone a vu passer l'enveloppe et les 3 minutes sont finies : le sort l'ouvre pour lui. Un jeu qui commence, ou un téléphone éteint, la range.
    const oubli = !v.choix[pli.siege] && t >= v.debut + OUVERTURE && s.joueurs.find((j) => j.siege === pli.siege)!.vu >= v.debut;
    const choix = v.choix[pli.siege] ?? (oubli ? sort(e, v.n, pli.siege) : undefined);
    if (choix && (oubli || v.sort?.includes(pli.siege))) avouer(s, pli, choix);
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
      glisser(s, pli.siege, gagne ? "Pile, tu gagnes." : "Face, tu perds.", gagne ? `+${o.hasard.effets[0].points}, sous pli.` : "Pas un point.");
    }
    if (o.differe) c.differes.push({ ...pli, choix });
    if (o.revelation) {
      const par = c.pertes.findLast((p) => p.siege === pli.siege)?.par ?? [];
      glisser(s, pli.siege, `${enumerer(par.map((j) => nomDe(s, j)))}.`, par.length > 1 ? "Ce sont eux qui t'ont volé en dernier." : "C'est ce nom que tu cherchais : ton dernier voleur.".replace(" :", "\u00a0:"));
    }
    if (o.mission) {
      c.missions.push({ id: pli.id, genre: "mission", sieges: [pli.siege], saboteur: null, x: pli.x, y: pli.y, fin: tempsLibre(e, t) + o.mission.minutes * MIN, juge: null, limite: null });
      acceptees++;
      continue;
    }
    if (lettre.type === "mission") {
      refusees++;
      continue;
    }
    const [p, q] = melanger([pli.siege, pli.y], hasard(`${e.graine}:${pli.id}:${v.n}:suspects`)).map((j) => nomDe(s, j));
    annonces.push(annonceDe(pli.id, choix, { D: nomDe(s, pli.siege), C: nomDe(s, cible) || "Le guichet", X: nomDe(s, pli.x), Y: nomDe(s, pli.y), P: p, Q: q }, gagne));
  }
  // Cinq missions ne font pas cinq annonces.
  if (acceptees) annonces.push({ titre: acceptees > 1 ? `${NOMBRES[acceptees]} personnes ont une mission.` : "Quelqu'un a une mission.", detail: "Méfie-toi des conversations bizarres." });
  if (refusees) annonces.push({ titre: refusees > 1 ? `${NOMBRES[refusees]} personnes ont refusé une mission.` : "Quelqu'un a refusé une mission.", detail: "La nuit est encore longue." });
  if (!annonces.length && fermees) annonces.push({ titre: fermees > 1 ? `${NOMBRES[fermees]} lettres sont restées fermées.` : "Une lettre est restée fermée.", detail: "Le facteur repassera." });
  annonces.push(...c.aDire);
  c.aDire = [];
  // La cible a pu partir pendant la vague.
  oublier(s, t);
  return annonces;
}

/** Une lettre liée commence, qu'elle ait été ouverte ou non : chacun la retrouve dans son courrier. */
function lier(s: Soiree, plis: Pli[], v: NonNullable<Etat["courrier"]["vague"]>, t: number): Annonce[] {
  const e = s.etat;
  const c = e.courrier;
  const { id, x, y } = plis[0];
  const l = enveloppe(id);
  const la = plis.map((p) => p.siege).filter((j) => actifs(s).includes(j));
  if (x !== null && !actifs(s).includes(x)) return [];
  if (l.groupe) {
    if (!la.length) return [];
    // Un membre parti compte comme loyal, mais ne touche rien.
    const choix = Object.fromEntries(plis.flatMap(({ siege: j }) => (!la.includes(j) ? [[j, "B"]] : v.choix[j] && !v.suspens.includes(j) ? [[j, v.choix[j]]] : []))) as Record<number, AB>;
    const p: Pacte = { id, sieges: plis.map((q) => q.siege), x, arrive: v.debut, fin: tempsLibre(e, v.debut) + PACTE, choix };
    c.pactes.push(p);
    if (complet(p)) p.fin = tempsLibre(e, t);
    return complet(p) ? [] : [{ titre: "Quelque chose se trame.", detail: "Tu sauras dans quelques minutes." }];
  }
  const partenaires = la.length === plis.length || (l.equipe && la.length > 1);
  if (!partenaires || (y !== null && !actifs(s).includes(y))) return [];
  c.missions.push({ id, genre: l.duel ? "duel" : "equipe", sieges: l.duel ? [...plis].sort((a, b) => (a.camp! < b.camp! ? -1 : 1)).map((p) => p.siege) : la, saboteur: plis.find((p) => p.saboteur && la.includes(p.siege))?.siege ?? null, x, y, fin: tempsLibre(e, t) + (l.duel ?? l.equipe)!.minutes * MIN, juge: null, limite: null });
  return [l.duel ? { titre: "Deux ordres viennent de partir.", detail: "Ils disent exactement le contraire." } : { titre: "Une équipe s'est formée.", detail: "Regarde bien qui chuchote." }];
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

/* ---------- Les pactes ---------- */
const complet = (p: Pacte) => p.sieges.every((j) => p.choix[j]);

/** Décider plus tard, depuis son courrier. */
export function trancher(s: Soiree, siege: number, id: string, valeur: AB, t: number) {
  const p = s.etat.courrier.pactes.find((x) => x.id === id && x.sieges.includes(siege));
  exiger(p, "Ce pacte est déjà joué.");
  if (p!.choix[siege]) return;
  p!.choix[siege] = valeur;
  if (complet(p!)) p!.fin = Math.min(p!.fin, tempsLibre(s.etat, t));
}

function denouer(s: Soiree, p: Pacte, tirer: boolean): Annonce {
  const presents = p.sieges.filter((j) => actifs(s).includes(j));
  // Qui n'a pas regardé son téléphone depuis l'arrivée du pacte, ou qui est parti, reste loyal. De même si l'hôte ferme la soirée avant l'heure.
  if (tirer) for (const j of presents) if (!p.choix[j] && s.joueurs.find((k) => k.siege === j)!.vu >= (p.arrive ?? Infinity)) {
    p.choix[j] = sort(s.etat, `${p.id}:${p.fin}`, j);
    avouer(s, { id: p.id, siege: j, x: p.x, y: null }, p.choix[j]);
  }
  const loyaux = p.sieges.filter((j) => p.choix[j] !== "A");
  const [cle, ligne] = ligneDePacte(p.id, p.sieges.length - loyaux.length);
  for (const j of presents) {
    const points = loyaux.includes(j) ? ligne.loyal : ligne.traitre;
    empocher(s, j, points);
    glisser(s, j, `${enveloppe(p.id).titre}\u00a0: ${points ? `+${points}` : "0"}.`, points ? "C'est sous pli, jusqu'au podium." : "Rien pour toi, cette fois.");
  }
  if (ligne.cible && p.x !== null && actifs(s).includes(p.x)) perdre(s, p.x, -ligne.cible, loyaux);
  const noms = (l: number[]) => enumerer(l.map((j) => nomDe(s, j)));
  if (ligne.reveler === "loyaux_a_X" && p.x !== null) glisser(s, p.x, "Un complot te visait.", `${noms(loyaux)} en faisaient partie.`);
  return annoncePacte(p.id, cle, { N: noms(ligne.reveler === "tous" ? p.sieges : ligne.reveler === "loyaux" ? loyaux : []), X: nomDe(s, p.x) });
}
/** Les pactes qui doivent se dénouer maintenant ; `tous` : la soirée se ferme. */
export function denouerPactes(s: Soiree, t: number, tous = false): Annonce[] {
  const c = s.etat.courrier;
  const murs = c.pactes.filter((p) => tous || p.fin <= tempsLibre(s.etat, t));
  c.pactes = c.pactes.filter((p) => !murs.includes(p));
  return murs.map((p) => denouer(s, p, !tous));
}
export function finDePacte(e: Etat): number | null {
  return e.courrier.pactes.length ? heureLibre(e, Math.min(...e.courrier.pactes.map((p) => p.fin))) : null;
}

/* ---------- Missions, équipes et duels ---------- */
const bout = (m: Mission) => (m.juge === null ? m.fin : (m.limite ?? Infinity));
export function finDeMission(e: Etat): number | null {
  const fin = Math.min(...e.courrier.missions.map(bout), Infinity);
  return fin === Infinity ? null : heureLibre(e, fin);
}
const oter = (s: Soiree, m: Mission) => { s.etat.courrier.missions = s.etat.courrier.missions.filter((x) => x !== m); };

/** Un délai est passé : mission perdue, question du duel, ou témoin qui dort. */
export function expirer(s: Soiree, t: number): Annonce[] {
  const e = s.etat;
  const dites: Annonce[] = [];
  for (const m of e.courrier.missions.filter((x) => bout(x) <= tempsLibre(e, t))) {
    if (m.genre === "duel") {
      if (m.juge === null) {
        Object.assign(m, { juge: m.x, limite: tempsLibre(e, t) + REPONSE });
        if (robots(s).includes(m.x!)) dites.push(...juger(s, m, hasard(`${e.graine}:${m.id}:${m.fin}`)() < 0.5));
      } else {
        oter(s, m);
        for (const j of m.sieges) glisser(s, j, "Duel sans vainqueur.", `${nomDe(s, m.x)} n'a pas répondu.`);
      }
    } else if (m.juge !== null) appelerTemoin(s, m, t);
    else if (m.genre === "equipe") dites.push(...juger(s, m, false));
    else {
      oter(s, m);
      glisser(s, m.sieges[0], "Mission perdue.", "Les 20 minutes sont passées.");
    }
  }
  return dites;
}

/** Un témoin hors du coup, de préférence quelqu'un qui a son téléphone en main. */
function appelerTemoin(s: Soiree, m: Mission, t: number) {
  const dehors = actifs(s).filter((j) => !m.sieges.includes(j));
  const vu = (j: number) => s.joueurs.find((x) => x.siege === j)!.vu;
  const autres = dehors.filter((j) => j !== m.juge);
  const neutres = autres.filter((j) => j !== m.x && j !== m.y && !robots(s).includes(j));
  const alertes = neutres.filter((j) => t - vu(j) < MIN);
  const [juge] = melanger([alertes, neutres, autres, dehors].find((l) => l.length) ?? [], hasard(`${s.etat.graine}:${m.id}:${Math.round(t)}:temoin`));
  exiger(juge, "Il faut un témoin, et il n'y a personne.");
  Object.assign(m, { juge, limite: tempsLibre(s.etat, t) + REPONSE });
}

/** Quelqu'un est parti : ce qui le visait n'a plus de sens. */
export function oublier(s: Soiree, t: number) {
  const la = actifs(s);
  const c = s.etat.courrier;
  for (const m of c.missions) if (m.genre === "equipe") {
    m.sieges = m.sieges.filter((j) => la.includes(j));
    if (m.saboteur !== null && !la.includes(m.saboteur)) m.saboteur = null;
  }
  // Sans personne en dehors du coup, plus de témoin possible.
  const tient = (m: Mission) => [...m.sieges, m.x, m.y].every((j) => j === null || la.includes(j)) && m.sieges.length > Number(m.genre === "equipe") && la.some((j) => !m.sieges.includes(j));
  const annuler = (sieges: number[], titre: string) => { for (const j of sieges) if (la.includes(j)) glisser(s, j, titre, "Quelqu'un a quitté la soirée."); };
  for (const m of c.missions) if (!tient(m)) annuler(m.sieges, "Mission annulée.");
  c.missions = c.missions.filter(tient);
  for (const m of [...c.missions]) if (m.juge !== null && !la.includes(m.juge)) appelerTemoin(s, m, t);
  for (const p of c.pactes) {
    for (const j of p.sieges) if (!la.includes(j)) p.choix[j] ??= "B";
    if (complet(p)) p.fin = Math.min(p.fin, tempsLibre(s.etat, t));
  }
  const vit = (p: Pacte) => p.sieges.some((j) => la.includes(j)) && (p.x === null || la.includes(p.x));
  for (const p of c.pactes) if (!vit(p)) annuler(p.sieges, "Pacte annulé.");
  c.pactes = c.pactes.filter(vit);
}

/** Le joueur dit avoir réussi : X, ou un témoin, doit confirmer. */
export function reclamer(s: Soiree, siege: number, t: number): Annonce[] {
  const m = s.etat.courrier.missions.find((x) => x.sieges.includes(siege));
  exiger(m && m.genre !== "duel", "Tu n'as pas de mission en cours.");
  // Un saboteur ne peut pas faire échouer l'équipe en déclarant trop tôt. Personne ne le remarque.
  if (m!.juge !== null || m!.saboteur === siege) return [];
  if (m!.genre === "mission" && m!.x !== null && enveloppe(m!.id).validateur !== "temoin") m!.juge = m!.x;
  else appelerTemoin(s, m!, t);
  return robots(s).includes(m!.juge!) ? juger(s, m!, true) : [];
}

export function temoigner(s: Soiree, siege: number, id: string, oui: boolean): Annonce[] {
  const m = s.etat.courrier.missions.find((x) => x.id === id && x.juge === siege);
  return m ? juger(s, m, oui) : [];
}

/** Le verdict. Rend ce que tout le monde apprend : le résultat d'une équipe ou d'un duel, jamais celui d'une mission. */
function juger(s: Soiree, m: Mission, oui: boolean): Annonce[] {
  const l = enveloppe(m.id);
  oter(s, m);
  if (m.genre === "mission") {
    const [siege] = m.sieges;
    const gain = l.A.mission!.reussite[0].points;
    if (oui) empocher(s, siege, gain);
    glisser(s, siege, oui ? "Mission réussie." : "Mission ratée.", oui ? `+${gain}, sous pli.` : "On n'a pas voulu confirmer.");
    return [];
  }
  if (m.genre === "duel") {
    const gagnant = m.sieges[Number((oui ? l.duel!.siOui : l.duel!.siNon) === "B")];
    empocher(s, gagnant, l.duel!.gain);
    for (const j of m.sieges) glisser(s, j, j === gagnant ? "Duel gagné." : "Duel perdu.", j === gagnant ? `+${l.duel!.gain}, sous pli.` : "Ton adversaire a été plus malin.");
    return [{ titre: `${nomDe(s, m.x)} était au cœur d'un duel.`, detail: "Deux personnes savent pourquoi." }];
  }
  for (const j of m.sieges) {
    const points = j === m.saboteur ? (oui ? 0 : l.equipe!.saboteur!.siEchec) : oui ? l.equipe!.reussite : 0;
    empocher(s, j, points);
    glisser(s, j, `${l.titre}\u00a0: ${oui ? "réussi" : "raté"}.`, points ? `+${points}, sous pli.` : "Rien pour toi, cette fois.");
  }
  return [annonceEquipe(m.id, oui, nomDe(s, m.x))];
}

/* ---------- Démasquer ---------- */
export const essaisDe = (e: Etat, siege: number) => DEMASQUER.tentatives - e.courrier.accusations.filter((a) => a.par === siege && a.issue === "faux").length;

export function accuser(s: Soiree, par: number, sur: number) {
  const c = s.etat.courrier;
  exiger(sur !== par && actifs(s).includes(sur), "Choisis quelqu'un qui est là.");
  exiger(!c.accusations.some((a) => a.par === par && a.sur === sur), "Une seule accusation par personne et par soirée.");
  exiger(essaisDe(s.etat, par) > 0, "Tu n'as plus d'essai.");
  // Une mission déjà déclarée est arrivée la première.
  const m = c.missions.find((x) => x.genre === "mission" && x.sieges[0] === sur && x.juge === null);
  const issue = !m ? "faux" : enveloppe(m.id).auGrandJour ? "rendu" : "juste";
  c.accusations.push({ par, sur, issue });
  if (issue === "juste") {
    oter(s, m!);
    empocher(s, par, DEMASQUER.bonneAccusation.accusateur);
    glisser(s, sur, `${nomDe(s, par)} t'a démasqué.`, "Ta mission est perdue.");
  } else if (issue === "faux") {
    empocher(s, sur, DEMASQUER.fausseAccusation.accuse);
    glisser(s, sur, `${nomDe(s, par)} t'accuse à tort.`, `+${DEMASQUER.fausseAccusation.accuse}, sous pli.`);
  } else glisser(s, sur, `${nomDe(s, par)} t'accuse pour rien.`, "Ta mission se fait au grand jour. Continue.");
}
