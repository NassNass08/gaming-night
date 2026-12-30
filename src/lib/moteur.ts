// Le déroulé de la soirée, en fonctions pures : aucune base, aucune horloge. L'heure est toujours un argument (ms).
import { clorePlusTot, decacheter, DECOMPTE, envoyer, expirer, fermer, finDeMission, finDeVague, minuitProche, oublier, payerDifferes, programmer, reclamer, relancer, reprendreHorloge, sceller, temoigner, VOTE_AVANT, DUREE_ANNONCE } from "./enveloppes";
import { classer, gains, ordreRevelation, resultatPari, type Main } from "./regles";
import { actifs, arreterHorloge, compter, etatInitial, exiger, FINALE, GRACE, heureLibre, mainsRevelees, mancheEnCours, MINUIT, minuitNeuf, participants, partieNeuve, sousPli, total, type AB, type Annonce, type Etape, type Etat, type Jeu, type Manche, type Soiree } from "./soiree";
import { hasard, tirerFinale, tirerPaires } from "./tirage";

export * from "./soiree";

export const MAX_JOUEURS = 16;
export const MANCHES = 4;
export const AVANCE = 2000;
export const ABSENCE = 30_000;
export const DUREES: Partial<Record<Etape, number>> = { rencontre: 15_000, nego: 60_000, choix: 15_000, revel: 8000, bilan: 12_000, bonus: 10_000, moments: 15_000 };
const CAGNOTTES = [2, 2, 4, 4];
export const VOTE = 60_000;
/** Le grand spectacle. Les effets de minuit tombent juste après. */
export const VOEUX = 12_000;

/** Une soirée enregistrée avant l'étape 3 n'a pas de courrier : elle en reçoit un vide. */
export const completer = (e: Etat): Etat => ({ ...etatInitial(e.graine), ...e });

export const peutJouer = (s: Soiree) => s.etat.manches.length < MANCHES;
export const peutFinale = (s: Soiree) => s.etat.manches.length === MANCHES;

export const coeursPurs = (s: Soiree) => actifs(s).filter((j) => {
  const mains = mainsRevelees(s, j);
  return mains.length > 0 && mains.every((m) => m === "partage");
});

const enJeu = (e: Etat) => ["rencontre", "nego", "choix", "revel", "bilan"].includes(e.etape);

/** Heure à laquelle le jeu ou le podium avance tout seul. */
function finDuJeu(e: Etat): number | null {
  if (e.pause !== null) return null;
  if (!e.ouvert) return e.debut;
  return e.fin === null ? null : e.fin + (e.etape === "choix" ? GRACE : 0);
}

type Evenement = { t: number; quoi: "minuit" | "decompte" | "vote" | "depouiller" | "annonce" | "relance" | "fermer" | "mission" | "vague" | "jeu" };

/** Le prochain rendez-vous de la soirée. À la même heure, le premier de la liste passe d'abord. */
function rendezVous(e: Etat): Evenement | null {
  const m = e.minuit;
  if (m.gele !== null) return m.etat === "vote" ? { t: m.fin + GRACE, quoi: "depouiller" } : { t: m.heure! + VOEUX, quoi: "minuit" };
  const liste: Evenement[] = [];
  const noter = (quoi: Evenement["quoi"], t: number | null) => { if (t !== null) liste.push({ t, quoi }); };
  if (m.heure !== null && (enJeu(e) || e.etape === "libre")) {
    noter("decompte", m.heure - DECOMPTE);
    if (m.etat === "attend" && e.etape === "libre" && e.apres === null) noter("vote", m.heure - VOTE_AVANT);
  }
  if (e.etape === "libre") {
    const c = e.courrier;
    if (e.annonce) noter("annonce", e.annonce.fin);
    else if (c.vague) { const f = finDeVague(e); noter(f.quoi, f.t); }
    else if (c.prochaine !== null && c.mode !== "pause") {
      const t = heureLibre(e, c.prochaine);
      if (t !== null && !minuitProche(e, t)) noter("vague", t);
    }
    noter("mission", finDeMission(e));
  } else noter("jeu", finDuJeu(e));
  return liste.reduce<Evenement | null>((a, b) => (a && a.t <= b.t ? a : b), null);
}

/** Heure à laquelle la partie doit avancer toute seule. */
export const echeance = (e: Etat): number | null => rendezVous(e)?.t ?? null;

/** Ce qu'un téléphone a le droit de savoir : l'heure de la prochaine enveloppe et la fin d'une mission restent secrètes. */
export function echeancePublique(e: Etat): number | null {
  const r = rendezVous(e);
  return !r || r.quoi === "vague" || r.quoi === "mission" || r.quoi === "relance" ? null : r.t;
}

function entrer(e: Etat, etape: Etape, debut: number, ouvert = true) {
  const duree = DUREES[etape];
  Object.assign(e, { etape, debut, ouvert, fin: duree === undefined ? null : debut + duree, pause: null });
  if (etape === "libre") reprendreHorloge(e, debut);
  else arreterHorloge(e, debut);
}

/* ---------- Le courrier et minuit ---------- */
function annoncer(e: Etat, textes: Annonce[], t: number) {
  if (textes.length) e.annonce = { textes, debut: t, fin: t + textes.length * DUREE_ANNONCE };
}

/** Le courrier est fini : on lance ce qui attendait. */
function enchainer(s: Soiree, t: number) {
  const e = s.etat;
  const { apres } = e;
  if (!apres || e.annonce || e.courrier.vague) return;
  e.apres = null;
  if (apres === "minuit") ouvrirVote(s, t);
  else nouvelleManche(s, e.manches.length + 1, t);
}

/** L'enveloppe ouverte se termine d'abord, 45 s au plus. Les enveloppes fermées sont rangées tout de suite. */
function apresLeCourrier(s: Soiree, quoi: Jeu | "minuit", t: number) {
  const e = s.etat;
  e.apres = quoi;
  const v = e.courrier.vague;
  if (v) v.fin = Math.min(v.fin, t);
  enchainer(s, t);
}

function geler(e: Etat, t: number) {
  if (e.minuit.gele !== null) return;
  e.minuit.gele = t;
  if (e.etape === "libre") arreterHorloge(e, t);
}
function degeler(e: Etat, t: number) {
  const depuis = e.minuit.gele!;
  e.minuit.gele = null;
  if (e.etape === "libre") reprendreHorloge(e, t);
  else if (e.pause === null) decaler(e, t - depuis);
}

/** Trop tard pour un vote de 15 s avant le compte à rebours. */
const voteTropTard = (e: Etat, t: number) => e.minuit.heure === null || e.minuit.heure - DECOMPTE - GRACE - t < 15_000;
function ouvrirVote(s: Soiree, t: number) {
  const m = s.etat.minuit;
  if (voteTropTard(s.etat, t)) {
    m.etat = "tranche";
    return;
  }
  geler(s.etat, t);
  Object.assign(m, { etat: "vote", debut: t, fin: Math.min(t + VOTE, m.heure! - DECOMPTE - GRACE), voix: {} });
}

/** Majorité ; égalité, ou aucun vote : A. */
function depouiller(s: Soiree) {
  const voix = Object.values(s.etat.minuit.voix);
  s.etat.vote = voix.filter((v) => v === "B").length > voix.length / 2 ? "B" : "A";
}

function passerMinuit(s: Soiree, t: number) {
  const e = s.etat;
  const simule = e.minuit.simule;
  if (e.vote === null) depouiller(s);
  degeler(e, t);
  e.minuit = simule && t < MINUIT - DECOMPTE ? minuitNeuf() : minuitNeuf(null);
  if (e.vote === "A") for (const j of actifs(s)) compter(s, j, 5, "Minuit");
  const dus = payerDifferes(s);
  if (e.etape === "libre")
    annoncer(e, [
      e.vote === "A" ? { titre: "+5 points pour tous.", detail: "La table en avait décidé ainsi." } : { titre: "La finale vaut 10.", detail: "La table en avait décidé ainsi." },
      ...(dus ? [{ titre: "Les lettres de minuit sont payées.", detail: "Regarde dans ta poche." }] : []),
    ], t);
}

function traiter(s: Soiree, r: Evenement, t: number, retard: boolean) {
  const e = s.etat;
  switch (r.quoi) {
    case "jeu": return suite(s, t, retard);
    case "vote": return e.courrier.vague || e.annonce ? apresLeCourrier(s, "minuit", t) : ouvrirVote(s, t);
    case "depouiller":
      depouiller(s);
      e.minuit.etat = "tranche";
      degeler(e, t);
      if (e.etape === "libre") annoncer(e, [{ titre: "La table a tranché.", detail: e.vote === "A" ? "À minuit, 5 points pour tout le monde." : "La Grande Finale vaudra 10 points." }], t);
      return;
    case "decompte":
      geler(e, t);
      e.minuit.etat = "decompte";
      return;
    case "minuit": return passerMinuit(s, t);
    case "annonce":
      e.annonce = null;
      return enchainer(s, t);
    case "relance":
      relancer(e, t);
      return clorePlusTot(s, t);
    case "fermer":
      annoncer(e, fermer(s, t), t);
      return enchainer(s, t);
    case "mission": return expirer(e, t);
    case "vague": return void envoyer(s, t);
  }
}

function nouvelleManche(s: Soiree, numero: number, debut: number) {
  const e = s.etat;
  const joueurs = actifs(s);
  if (joueurs.length < 2) return entrer(e, e.manches.length ? "bilan" : "libre", debut);
  const finale = numero === FINALE;
  const rangs = classer(joueurs.map(String), joueurs.map((j) => total(s, j))).map((c) => joueurs[c.index]);
  const tirage = finale ? tirerFinale(rangs, e.manches) : tirerPaires(joueurs, e.manches, hasard(`${e.graine}:${e.partie}:${numero}`));
  e.manches.push({ ...tirage, numero, cagnotte: finale ? (e.vote === "B" ? 10 : 6) : CAGNOTTES[numero - 1], ecoute: 0, choix: {}, oublis: [], ordre: [], revelees: 0 });
  entrer(e, "rencontre", debut);
}

function fermerChoix(m: Manche) {
  const joueurs = m.paires.flat();
  m.oublis = joueurs.filter((j) => !m.choix[j]);
  for (const j of m.oublis) m.choix[j] = "partage";
  const ordonnees = ordreRevelation(m.paires, (j) => m.choix[j] as Main);
  m.ordre = ordonnees.map((p) => m.paires.indexOf(p));
}

export function resultat(m: Manche, i: number) {
  const [a, b] = m.paires[i];
  const mains: [Main, Main] = [m.choix[a] as Main, m.choix[b] as Main];
  const parieur = m.parieur !== null && m.ecoute === i ? { siege: m.parieur, gagne: m.choix[m.parieur] === resultatPari(...mains) } : null;
  return { a, b, mains, gains: gains(...mains, m.cagnotte), parieur };
}

/** Le cachet cède : à partir d'ici, et pas avant, le résultat de la paire est public et ses points sont comptés. */
function reveler(s: Soiree) {
  const m = mancheEnCours(s)!;
  const { a, b, gains: [ga, gb], parieur } = resultat(m, m.ordre[m.revelees]);
  m.revelees++;
  const motif = m.numero === FINALE ? "Grande Finale" : `Partage ou Vol, manche ${m.numero}`;
  if (ga) s.points.push({ siege: a, points: ga, motif });
  if (gb) s.points.push({ siege: b, points: gb, motif });
  if (parieur?.gagne) s.points.push({ siege: parieur.siege, points: m.cagnotte / 2, motif: `${motif}, pari` });
}

function coeurs(s: Soiree) {
  if (s.etat.coeurTombe) return;
  s.etat.coeurTombe = true;
  for (const siege of coeursPurs(s)) s.points.push({ siege, points: 4, motif: "Cœur pur" });
}

/** Passe à la suite. `debut` : l'heure à laquelle la suite commence. */
function suite(s: Soiree, debut: number, saute: boolean) {
  const e = s.etat;
  const m = mancheEnCours(s);
  switch (e.etape) {
    case "rencontre": return entrer(e, "nego", debut);
    case "nego": return entrer(e, "choix", debut);
    case "choix":
      fermerChoix(m!);
      return entrer(e, "revel", debut + AVANCE, false);
    case "revel":
      if (!e.ouvert) {
        e.ouvert = true;
        return reveler(s);
      }
      if (m!.revelees < m!.ordre.length) {
        // En temps normal, l'heure du duel suivant est connue depuis 8 s : il s'enchaîne. S'il est avancé, on prévient 2 s avant.
        entrer(e, "revel", saute ? debut + AVANCE : debut, !saute);
        return saute ? undefined : reveler(s);
      }
      if (m!.numero < MANCHES) return nouvelleManche(s, m!.numero + 1, debut);
      if (m!.numero === FINALE) coeurs(s);
      return entrer(e, "bilan", debut);
    case "bilan": return entrer(e, "libre", debut);
    case "bonus": return entrer(e, "moments", debut);
    case "moments": return entrer(e, "podium", debut + AVANCE, false);
    case "podium":
      e.ouvert = true;
      return;
  }
}

/** Avance si l'échéance est passée. Une seule étape à la fois, et jamais deux fois la même. */
export function avancer(s: Soiree, maintenant: number): boolean {
  const r = rendezVous(s.etat);
  if (!r || maintenant < r.t) return false;
  const prevue = r.t;
  // Tout le monde dormait : on reprend à maintenant au lieu de dérouler la partie d'un coup.
  const enRetard = maintenant - prevue > 3000;
  if (enRetard && r.quoi === "jeu" && !s.etat.ouvert) decaler(s.etat, maintenant - prevue);
  traiter(s, r, enRetard ? maintenant : prevue, enRetard);
  return true;
}

function decaler(e: Etat, ms: number) {
  e.debut += ms;
  if (e.fin !== null) e.fin += ms;
}

/** Désigne l'instant exact du jeu : une action en retard ne touche pas l'instant suivant. */
export const instant = (e: Etat) => `${e.partie}:${e.etape}:${e.manches.length}:${e.manches.at(-1)?.revelees ?? 0}:${Number(e.ouvert)}`;

export type Action =
  | { type: "ouvrir" | "pause" | "reprendre" | "clore" | "rejouer" | "guichet" }
  | { type: "enveloppe" | "minuit" | "simuler" | "mission" }
  | { type: "courrier"; mode: "normal" | "rare" | "pause" }
  | { type: "decacheter"; vague: number }
  | { type: "sceller"; vague: number; valeur: AB }
  | { type: "temoin"; mission: string; oui: boolean }
  | { type: "voter"; valeur: AB }
  | { type: "lancer"; jeu: Jeu }
  | { type: "passer"; instant: string }
  | { type: "retirer"; siege: number }
  | { type: "corriger"; siege: number; points: number }
  | { type: "ecouter"; manche: number; paire: number }
  | { type: "choisir"; manche: number; valeur: string };

export function agir(s: Soiree, siege: number, a: Action, maintenant: number) {
  const e = s.etat;
  const m = mancheEnCours(s);
  const moi = s.joueurs.find((j) => j.siege === siege);
  exiger(moi && !moi.retire, "Tu n'es plus dans la soirée.");

  // Pendant le vote et le compte à rebours, tout le reste attend.
  exiger(e.minuit.gele === null || ["guichet", "voter", "retirer", "corriger"].includes(a.type), "Minuit passe d'abord.");
  switch (a.type) {
    case "decacheter": return decacheter(s, siege, a.vague, maintenant);
    case "sceller": return sceller(s, siege, a.vague, a.valeur, maintenant);
    case "mission": return reclamer(s, siege, maintenant);
    case "temoin": return temoigner(s, siege, a.mission, a.oui, maintenant);
    case "voter": {
      const { minuit } = e;
      exiger(minuit.etat === "vote", "Le vote est fermé.");
      minuit.voix[siege] ??= a.valeur;
      if (actifs(s).every((j) => minuit.voix[j])) minuit.fin = Math.min(minuit.fin, maintenant + 1200 - GRACE);
      return;
    }
    case "guichet": {
      const hote = s.joueurs.find((j) => j.siege === e.hote);
      if (siege === e.hote) return;
      exiger(!hote || hote.retire || maintenant - hote.vu >= ABSENCE, "Le guichet est déjà tenu.");
      e.hote = siege;
      return;
    }
    case "ecouter":
      exiger(m && m.numero === a.manche && m.parieur === siege && e.etape === "rencontre" && m.paires[a.paire], "Trop tard pour changer de paire.");
      m!.ecoute = a.paire;
      return;
    case "choisir": {
      exiger(e.etape === "choix" && e.pause === null && m && m.numero === a.manche, "Trop tard, les cachets sont fermés.");
      exiger((siege === m!.parieur ? ["partage", "un-vol", "deux-vols"] : m!.paires.flat().includes(siege) ? ["partage", "vol"] : []).includes(a.valeur), "Ce choix n'existe pas.");
      // Ce qui est cacheté l'est pour de bon.
      if (m!.choix[siege]) return;
      m!.choix[siege] = a.valeur;
      // Tout le monde a répondu : le temps de voir le dernier sceau, et on enchaîne.
      const partis = s.joueurs.filter((j) => j.retire).map((j) => j.siege);
      if (participants(m!).every((j) => m!.choix[j] || partis.includes(j))) e.fin = Math.min(e.fin!, maintenant + 1200 - GRACE);
      return;
    }
  }

  exiger(siege === e.hote, "Seul le guichet peut faire ça.");
  switch (a.type) {
    case "ouvrir":
      exiger(e.etape === "salon", "La soirée est déjà ouverte.");
      if (e.minuit.heure !== null && maintenant >= e.minuit.heure) e.minuit = minuitNeuf(null);
      entrer(e, "libre", maintenant);
      return programmer(e, maintenant);
    case "courrier": {
      if (e.courrier.mode === a.mode) return;
      e.courrier.mode = a.mode;
      if (e.courrier.prochaine !== null) programmer(e, maintenant);
      return;
    }
    case "enveloppe":
      exiger(e.etape === "libre" && !e.apres, "Le courrier attend la fin du jeu.");
      exiger(!e.courrier.vague && !e.annonce, "Une enveloppe est déjà en route.");
      exiger(!minuitProche(e, maintenant), "Minuit approche. Le facteur attend.");
      exiger(envoyer(s, maintenant), "Plus aucune lettre à distribuer pour l'instant.");
      return;
    case "minuit":
      exiger(enJeu(e) && e.minuit.etat === "attend" && e.minuit.heure !== null && maintenant >= e.minuit.heure - VOTE_AVANT, "Ce n'est pas encore l'heure.");
      return ouvrirVote(s, maintenant);
    case "simuler":
      exiger(e.etape === "libre" || enJeu(e), "Ouvre d'abord la soirée.");
      exiger(!e.courrier.vague && !e.annonce && !e.apres, "Attends la fin du courrier.");
      e.vote = null;
      e.minuit = minuitNeuf(maintenant + 120_000, true);
      return;
    case "lancer":
      exiger(e.etape === "libre" && !e.apres, "Un jeu est déjà en cours.");
      exiger(actifs(s).length >= 2, "Il faut être au moins deux.");
      exiger(a.jeu === "finale" ? peutFinale(s) : peutJouer(s), "Ce jeu n'est pas disponible.");
      return apresLeCourrier(s, a.jeu, maintenant);
    case "passer":
      if (a.instant !== instant(e) || !e.ouvert || e.fin === null) return;
      return suite(s, maintenant, true);
    case "pause":
      exiger(e.fin !== null || !e.ouvert, "Rien à mettre en pause.");
      e.pause ??= maintenant;
      return;
    case "reprendre":
      if (e.pause === null) return;
      decaler(e, maintenant - e.pause);
      e.pause = null;
      return;
    case "retirer": {
      exiger(a.siege !== e.hote, "Le guichet ne peut pas se retirer lui-même.");
      const j = s.joueurs.find((x) => x.siege === a.siege);
      exiger(j, "Joueur introuvable.");
      j!.retire = true;
      oublier(s);
      if (e.courrier.vague) clorePlusTot(s, maintenant);
      return;
    }
    case "corriger": {
      exiger(s.joueurs.some((j) => j.siege === a.siege), "Joueur introuvable.");
      return compter(s, a.siege, a.points, "Correction");
    }
    case "clore": {
      exiger(e.etape === "libre" && !e.apres, "Termine d'abord le jeu en cours.");
      exiger(!e.courrier.vague && !e.annonce, "Attends la fin du courrier.");
      // Les lettres promises pour minuit sont payées si la soirée finit avant.
      payerDifferes(s);
      const reste = (!e.coeurTombe && coeursPurs(s).length > 0) || actifs(s).some((j) => sousPli(s, j));
      coeurs(s);
      return e.manches.length || e.courrier.n ? entrer(e, reste ? "bonus" : "moments", maintenant) : entrer(e, "podium", maintenant + AVANCE, false);
    }
    case "rejouer":
      exiger(e.etape === "podium", "La soirée n'est pas finie.");
      Object.assign(e, { partie: e.partie + 1, ...partieNeuve(e.courrier.vus) });
      s.points = [];
      return entrer(e, "salon", maintenant);
  }
}
