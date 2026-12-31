// Le déroulé de la soirée, en fonctions pures : aucune base, aucune horloge. L'heure est toujours un argument (ms).
import { accuser, clorePlusTot, courrierFini, decacheter, DECOMPTE, denouerPactes, envoyer, expirer, fermer, finDeMission, finDePacte, finDeVague, minuitProche, oublier, payerDifferes, programmer, reclamer, relancer, reprendreHorloge, sceller, temoigner, trancher, VOTE_AVANT, DUREE_ANNONCE } from "./enveloppes";
import type { Lieu } from "./contenu";
import { classer, gains, ordreRevelation, resultatPari, type Main } from "./regles";
import { actifs, arreterHorloge, compter, courrierNeuf, dernierePartie, etatInitial, exiger, FINALE, GRACE, heureLibre, lignesDe, mainsRevelees, mancheEnCours, mancheFinie, manchesDe, manchesFinies, MINUIT, minuitNeuf, participants, partieNeuve, REGLAGES, SOUS_PLI, sousPli, tempsLibre, total, type AB, type Annonce, type Etape, type Etat, type Jeu, type JeuBonus, type Ligne, type Manche, type PartieLancee, type Reglages, type Soiree } from "./soiree";
import { memePrenom } from "./noms";
import { hasard, tirerFinale, tirerPaires } from "./tirage";
import { blocage, type ReglagesLoup } from "./loup";
import { agirEnquete, ouvrirEnquete, sansEnqueteur, solder, suiteEnquete, SUSPECTS_MIN, verifierEnquete, type GesteEnquete, type ReglagesEnquete } from "./enquete";
import { agirAnonymes, JOUEURS_MIN, ouvrirAnonymes, quitterAnonymes, suiteAnonymes, type EnvoiAnonymes } from "./anonymes";
import { agirVillage, finVillage, gagnants, NOCTURNES, ouvrirVillage, quitterVillage, suiteVillage, verifierReglages, type Geste } from "./village";

export * from "./soiree";

export const MAX_JOUEURS = 16;
/** Pour se raviser après une annulation. */
export const RETABLIR = 30_000;
export const AVANCE = 2000;
export const ABSENCE = 30_000;
export const DUREES: Partial<Record<Etape, number>> = { rencontre: 15_000, nego: 60_000, choix: 15_000, revel: 8000, bilan: 60_000, bonus: 10_000, moments: 15_000 };
const CAGNOTTES = [2, 2, 4, 4];
export const VOTE = 60_000;
/** Le grand spectacle. Les effets de minuit tombent juste après. */
export const VOEUX = 12_000;

/** Une soirée enregistrée par une version précédente reçoit ce qui lui manque. */
export function completer(e: Etat): Etat {
  const complet = { ...etatInitial(e.graine), ...e };
  // Le courrier de la première version : on garde ce qui reste vrai, le reste repart.
  if (e.courrier && !e.courrier.recus) {
    const { mode, n, prochaine, vus, differes, record } = e.courrier;
    complet.courrier = { ...courrierNeuf(vus), mode, n, prochaine, differes, record };
  }
  else if (e.courrier) complet.courrier = { ...e.courrier, arret: e.courrier.arret ?? null };
  if (!e.parties && e.manches?.length) {
    const jeu: Jeu = e.manches.at(-1)!.numero === FINALE ? "finale" : "pov";
    complet.parties = [{ id: 1, jeu, reglages: REGLAGES, statut: ["libre", "bilan", "bonus", "moments", "podium"].includes(e.etape) ? "finie" : "en-cours", premiere: jeu === "finale" ? e.manches.length - 1 : 0, du: 0, au: null, ecartees: [] }];
    complet.compteur = 1;
  }
  return complet;
}

/** La Grande Finale ferme un Partage ou Vol déjà joué. */
export const peutFinale = (s: Soiree) => s.etat.manches.some((m) => m.numero !== FINALE);
export const enCours = (e: Etat) => (dernierePartie(e)?.statut === "en-cours" ? dernierePartie(e)! : null);

export const coeursPurs = (s: Soiree) => actifs(s).filter((j) => {
  const mains = mainsRevelees(s, j);
  return mains.length > 0 && mains.every((m) => m === "partage");
});

const enJeu = (e: Etat) => ["rencontre", "nego", "choix", "revel", "bilan", "loup", "enquete", "anonymes"].includes(e.etape);

/** Heure à laquelle le jeu ou le podium avance tout seul. */
function finDuJeu(e: Etat): number | null {
  if (e.pause !== null) return null;
  if (!e.ouvert) return e.debut;
  if (e.etape === "loup") return finVillage(e);
  return e.fin === null ? null : e.fin + (e.etape === "choix" || e.enquete?.phase === "enquete" || e.anonymes?.phase === "ecriture" || e.anonymes?.phase === "vote" ? GRACE : 0);
}

type Evenement = { t: number; quoi: "minuit" | "decompte" | "vote" | "depouiller" | "annonce" | "relance" | "fermer" | "pacte" | "mission" | "vague" | "jeu" };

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
    else {
      noter("pacte", finDePacte(e));
      const t = c.prochaine === null || c.mode === "pause" ? null : heureLibre(e, c.prochaine);
      if (t !== null && !minuitProche(e, t) && !courrierFini(e, t)) noter("vague", t);
    }
    // Pendant une vague, personne ne verrait la question d'un duel.
    if (!c.vague) noter("mission", finDeMission(e));
  } else noter("jeu", finDuJeu(e));
  return liste.reduce<Evenement | null>((a, b) => (a && a.t <= b.t ? a : b), null);
}

/** Heure à laquelle la partie doit avancer toute seule. */
export const echeance = (e: Etat): number | null => rendezVous(e)?.t ?? null;

/** Ce qu'un téléphone a le droit de savoir : l'heure de la prochaine enveloppe et la fin d'une mission ou d'un pacte restent secrètes. */
export function echeancePublique(e: Etat): number | null {
  const r = rendezVous(e);
  return !r || ["vague", "mission", "pacte", "relance"].includes(r.quoi) ? null : r.t;
}

function entrer(e: Etat, etape: Etape, debut: number, ouvert = true) {
  const duree = etape === "nego" ? e.reglages.nego * 1000 : DUREES[etape];
  Object.assign(e, { etape, debut, ouvert, fin: duree === undefined ? null : debut + duree, pause: null });
  if (etape === "libre") reprendreHorloge(e, debut);
  else arreterHorloge(e, debut);
}

/* ---------- Le courrier et minuit ---------- */
function annoncer(e: Etat, textes: Annonce[], t: number) {
  if (textes.length) e.annonce = { textes, debut: t, fin: t + textes.length * DUREE_ANNONCE };
}

/** Une lettre se dénoue en temps libre : on l'annonce, ou on attend que la vague ou l'annonce en cours se termine. */
function dire(e: Etat, textes: Annonce[], t: number) {
  if (!textes.length) return;
  if (e.courrier.vague) e.courrier.aDire.push(...textes);
  else if (e.annonce) e.annonce = { ...e.annonce, textes: [...e.annonce.textes, ...textes], fin: e.annonce.fin + textes.length * DUREE_ANNONCE };
  else annoncer(e, textes, t);
}

/** Le courrier est fini : on lance ce qui attendait. */
function enchainer(s: Soiree, t: number) {
  const e = s.etat;
  const { apres } = e;
  if (!apres || e.annonce || e.courrier.vague) return;
  e.apres = null;
  if (apres === "minuit") ouvrirVote(s, t);
  else demarrer(s, apres, t);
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
      ...e.courrier.aDire.splice(0),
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
      // Ce qu'on était en train d'annoncer sera dit après les vœux.
      if (e.annonce) e.courrier.aDire.push(...e.annonce.textes.slice(Math.floor((t - e.annonce.debut) / DUREE_ANNONCE)));
      e.annonce = null;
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
    case "pacte": return dire(e, denouerPactes(s, t), t);
    case "mission": return dire(e, expirer(s, t), t);
    case "vague": return void envoyer(s, t);
  }
}

/* ---------- Les parties ---------- */
function demarrer(s: Soiree, jeu: Jeu, t: number) {
  const e = s.etat;
  if (actifs(s).length < 2) return entrer(e, "libre", t);
  if (jeu === "regle") {
    // Des joueurs ont pu partir pendant que le courrier se terminait.
    const la = e.reglagesRegle!.enqueteurs.filter((j) => actifs(s).includes(j)).length;
    if (!la || actifs(s).length - la < SUSPECTS_MIN) {
      aviser(e, "Des joueurs sont partis. L'hôte choisit d'autres enquêteurs.", t);
      return entrer(e, "libre", t);
    }
  }
  if (jeu === "anonymes" && actifs(s).length < JOUEURS_MIN) {
    aviser(e, `Il faut être au moins ${JOUEURS_MIN} pour ce jeu.`, t);
    return entrer(e, "libre", t);
  }
  if (jeu === "loup") {
    // Une arrivée ou un départ pendant le courrier : il n'y a plus une carte par joueur.
    const { mode, reserve, loups } = e.reglagesLoup!;
    if (blocage(actifs(s).length, mode, reserve, loups)) {
      aviser(e, "Le nombre de joueurs a changé. Relance le Loup-Garou.", t);
      return entrer(e, "libre", t);
    }
  }
  e.retour = null;
  e.parties.push({ id: ++e.compteur, jeu, reglages: e.reglages, statut: "en-cours", premiere: e.manches.length, du: s.points.length, au: null, ecartees: [] });
  if (jeu === "loup") {
    arreterHorloge(e, t);
    return ouvrirVillage(s, e.reglagesLoup!, t);
  }
  if (jeu === "regle") return ouvrirEnquete(s, e.reglagesRegle!, t);
  if (jeu === "anonymes") return ouvrirAnonymes(s, t);
  nouvelleManche(s, jeu === "finale" ? FINALE : 1, t);
}

/** La partie est jouée : 5 points pour chaque membre du camp vainqueur, morts compris. */
function finirVillage(s: Soiree, t: number) {
  const l = s.etat.loup!;
  const presents = actifs(s);
  for (const siege of gagnants(l)) if (presents.includes(siege)) s.points.push({ siege, points: 5, motif: "Loup-Garou" });
  enCours(s.etat)!.village = l;
  finir(s, "finie", t);
  s.etat.loup = null;
}

/** La règle est révélée à tous, avec les points. */
function finirEnquete(s: Soiree, t: number) {
  solder(s);
  enCours(s.etat)!.enquete = s.etat.enquete!;
  finir(s, "finie", t);
  s.etat.enquete = null;
}

/** Plus une lettre en base : seuls les points restent. */
function finirAnonymes(s: Soiree, statut: "finie" | "arretee", t: number) {
  finir(s, statut, t);
  s.etat.anonymes = null;
}

function finir(s: Soiree, statut: "finie" | "arretee", t: number) {
  Object.assign(enCours(s.etat)!, { statut, au: s.points.length });
  entrer(s.etat, "bilan", t);
}

/** Le journal ne s'efface pas : on ajoute la ligne inverse. Rend de quoi la défaire. */
function contrePasser(s: Soiree, lignes: Ligne[], motif: string): Ligne[] {
  const defaire: Ligne[] = [];
  for (const { siege } of s.joueurs) {
    const avant = s.points.length;
    compter(s, siege, -lignes.reduce((t, l) => (l.siege === siege ? t + l.points : t), 0), motif);
    for (const l of s.points.slice(avant)) defaire.push({ ...l, points: -l.points, motif: "Rétablissement" });
  }
  return defaire;
}

/** La dernière partie ne compte plus : ses points s'annulent, ses manches sont mises de côté. */
function ecarter(s: Soiree, p: PartieLancee, t: number) {
  const e = s.etat;
  const joue = p.statut === "en-cours";
  const { etape, debut, fin, ouvert, pause, coeurTombe, loup, enquete } = e;
  const lignes = lignesDe(s, p);
  e.retour = { fin: t + RETABLIR, quoi: "partie", statut: p.statut, ici: joue ? { etape, debut, fin, ouvert, pause: pause ?? t, loup, enquete } : null, coeurTombe, manches: e.manches.length - p.premiere, lignes: contrePasser(s, lignes, "Partie annulée") };
  if (lignes.some((l) => l.motif === "Cœur pur")) e.coeurTombe = false;
  p.ecartees.push(...e.manches.splice(p.premiere));
  p.au ??= s.points.length;
  p.statut = "annulee";
  if (loup) p.village = loup;
  e.loup = null;
  if (enquete) p.enquete = enquete;
  e.enquete = null;
  // Les lettres s'effacent tout de suite : cette partie ne se rétablit pas.
  if (e.anonymes) e.retour = null;
  e.anonymes = null;
}

const aviser = (e: Etat, texte: string, t: number) => { e.avis = { n: e.avis.n + 1, texte, t }; };
export const LIEU: Record<Jeu, string> = { pov: "Partage ou Vol", finale: "Grande Finale", loup: "Loup-Garou", regle: "Trouve la règle", anonymes: "Les Lettres anonymes" };

/** Le temps libre reprend. Si minuit passe en ce moment, son horloge attend encore. */
function liberer(e: Etat, t: number) {
  entrer(e, "libre", t);
  if (e.minuit.gele !== null) arreterHorloge(e, t);
}

/** Quelqu'un revient à sa place, avec son score. */
export function revenir(s: Soiree, siege: number, t: number) {
  const j = s.joueurs.find((x) => x.siege === siege)!;
  if (!j.retire) return;
  exiger(s.etat.etape !== "podium", "La soirée est fermée.");
  exiger(actifs(s).length < MAX_JOUEURS, "La salle est pleine : 16 joueurs au plus.");
  j.retire = false;
  j.vu = t;
  s.etat.partis = s.etat.partis.filter((x) => x !== siege);
  aviser(s.etat, `${j.nom} revient dans la soirée.`, t);
}

function sortir(s: Soiree, siege: number, t: number) {
  const j = s.joueurs.find((x) => x.siege === siege)!;
  if (j.retire) return;
  quitterVillage(s, siege, t);
  j.retire = true;
  quitterAnonymes(s, siege, t);
  oublier(s, t);
  if (s.etat.courrier.vague) clorePlusTot(s, t);
  aviser(s.etat, `${j.nom} quitte la soirée. Son score est gardé.`, t);
  if (sansEnqueteur(s) && s.etat.pause === null) {
    s.etat.pause = s.etat.minuit.gele ?? t;
    aviser(s.etat, "Il n'y a plus d'enquêteur. La partie est en pause.", t);
  }
}

function renommer(s: Soiree, siege: number, nom: string, t: number) {
  const j = s.joueurs.find((x) => x.siege === siege);
  exiger(j, "Joueur introuvable.");
  if (j!.nom === nom) return;
  exiger(!s.joueurs.some((x) => x !== j && memePrenom(x.nom, nom)), "Ce prénom est pris. Ajoute une initiale.");
  aviser(s.etat, `${j!.nom} s'appelle maintenant ${nom}.`, t);
  j!.nom = nom;
}

function nouvelleManche(s: Soiree, numero: number, debut: number) {
  const e = s.etat;
  const joueurs = actifs(s);
  if (joueurs.length < 2) return finir(s, "finie", debut);
  const partie = enCours(e)!;
  const finale = numero === FINALE;
  const rangs = classer(joueurs.map(String), joueurs.map((j) => total(s, j))).map((c) => joueurs[c.index]);
  const tirage = finale ? tirerFinale(rangs, e.manches) : tirerPaires(joueurs, manchesDe(e, partie), hasard(`${e.graine}:${e.partie}:${partie.id}:${numero}`));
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
      if (m!.numero < enCours(e)!.reglages.manches) return nouvelleManche(s, m!.numero + 1, debut);
      if (m!.numero === FINALE) coeurs(s);
      return finir(s, "finie", debut);
    case "loup": return suiteVillage(s, debut) ? finirVillage(s, debut) : undefined;
    case "enquete": return suiteEnquete(s, debut) ? finirEnquete(s, debut) : undefined;
    case "anonymes": return suiteAnonymes(s, debut) ? finirAnonymes(s, "finie", debut) : undefined;
    case "bilan": return entrer(e, "libre", debut);
    case "bonus": return entrer(e, "moments", debut);
    case "moments": return entrer(e, "podium", debut + AVANCE, false);
    case "podium":
      e.ouvert = true;
      return;
  }
}

/** Au-delà, l'appareil qui parle est considéré comme parti. */
export const SILENCE = 12_000;
export function voixPerdue(s: Soiree, t: number) {
  const l = s.etat.loup;
  if (!l) return false;
  const vu = l.voix === 0 ? s.etat.tv : (s.joueurs.find((j) => j.siege === l.voix && !j.retire)?.vu ?? 0);
  return t - vu > SILENCE;
}
const entendre = (e: Etat, r: ReglagesLoup, t: number) => exiger(r.voix === "hote" || t - e.tv <= SILENCE, "La TV ne répond pas. Fais parler ton téléphone.");
/** La voix s'est tue : la partie s'arrête plutôt que de se jouer dans le silence. */
export function veiller(s: Soiree, t: number): boolean {
  const e = s.etat;
  if (e.etape !== "loup" || e.pause !== null || e.minuit.gele !== null || e.loup?.phase === "fin" || !voixPerdue(s, t)) return false;
  e.pause = t;
  aviser(e, "La voix s'est tue. La partie est en pause.", t);
  return true;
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
export const instant = (e: Etat) => `${e.partie}:${e.compteur}:${e.etape}:${e.manches.length}:${e.manches.at(-1)?.revelees ?? 0}:${Number(e.ouvert)}${e.loup ? `:${e.loup.n}` : e.enquete ? `:${e.enquete.n}` : e.anonymes ? `:${e.anonymes.n}` : ""}`;

export type Action =
  | { type: "ouvrir" | "clore" | "rouvrir" | "rejouer" | "guichet" | "quitter" | "revenir" | "resync" | "zero" | "retablir" }
  | { type: "enveloppe" | "minuit" | "simuler" | "mission" }
  | { type: "courrier"; mode: "normal" | "rare" | "pause" }
  | { type: "arret"; heure: number | null }
  | { type: "decacheter"; vague: number }
  | { type: "sceller"; vague: number; valeur: AB }
  | { type: "temoin"; mission: string; oui: boolean }
  | { type: "trancher"; pacte: string; valeur: AB }
  | { type: "accuser"; siege: number }
  | { type: "lieu"; lieu: Lieu; ouvert: boolean }
  | { type: "voter"; valeur: AB }
  /** `partie` : la dernière partie connue de ce téléphone. Si le serveur en est à une autre, l'action arrive trop tard. */
  | { type: "lancer"; partie: number; jeu: Jeu; reglages?: Reglages; loup?: ReglagesLoup; regle?: ReglagesEnquete }
  /** `n` : l'étape vue par ce téléphone. */
  | { type: "regle"; partie: number; geste: GesteEnquete; n: number; texte?: string }
  | ({ type: "anonymes"; partie: number } & EnvoiAnonymes)
  /** `n` : la phase vue par ce téléphone. */
  | { type: "loup"; partie: number; geste: Geste; n: number; cible: number | null }
  | { type: "essai"; ou: "tv" | "hote" }
  | { type: "simules"; combien: number }
  | { type: "interrupteur"; oui: boolean; /** Sans jeu : le Loup-Garou. */ jeu?: JeuBonus }
  | { type: "pause" | "reprendre" | "recommencer" | "arreter" | "annuler-points"; partie: number }
  | { type: "annuler"; partie: number; reglages?: boolean }
  | { type: "passer"; partie: number; instant: string }
  | { type: "retirer" | "ramener" | "confier" | "code"; siege: number }
  | { type: "renommer"; siege: number; nom: string }
  | { type: "corriger"; siege: number; points: number }
  | { type: "ecouter"; partie: number; manche: number; paire: number }
  | { type: "choisir"; partie: number; manche: number; valeur: string };

export function agir(s: Soiree, siege: number, a: Action, maintenant: number) {
  const e = s.etat;
  const m = mancheEnCours(s);
  const moi = s.joueurs.find((j) => j.siege === siege);
  if (a.type === "revenir") {
    exiger(moi && (!moi.retire || e.partis.includes(siege)), "Demande à l'hôte de te faire revenir.");
    return revenir(s, siege, maintenant);
  }
  exiger(moi && !moi.retire, "Tu n'es plus dans la soirée.");

  // Une action d'une partie annulée ou remplacée arrive trop tard : sans un mot, le téléphone se remet à jour.
  const dePartie = ["pause", "reprendre", "passer", "annuler", "recommencer", "arreter", "choisir", "ecouter", "loup", "regle", "anonymes"].includes(a.type);
  if ("partie" in a && a.partie !== e.compteur) return;
  if (dePartie && e.etape === "libre" && e.parties.at(-1)?.statut === "annulee") return;
  exiger(e.etape !== "podium" || !e.ouvert || ["guichet", "rejouer", "rouvrir", "confier", "resync", "quitter"].includes(a.type), "La soirée est fermée. L'hôte peut la rouvrir.");

  // Pendant le vote et le compte à rebours, tout le reste attend.
  exiger(e.minuit.gele === null || ["guichet", "voter", "retirer", "ramener", "corriger", "renommer", "confier", "code", "resync", "quitter", "annuler"].includes(a.type), "Minuit passe d'abord.");
  switch (a.type) {
    case "decacheter": return decacheter(s, siege, a.vague, maintenant);
    case "sceller": return sceller(s, siege, a.vague, a.valeur, maintenant);
    // Pendant un jeu, tout le courrier est gelé.
    case "mission":
    case "temoin":
    case "trancher":
    case "accuser":
      exiger(e.etape === "libre", "Le courrier attend la fin du jeu.");
      if (a.type === "accuser") return accuser(s, siege, a.siege);
      if (a.type === "trancher") return trancher(s, siege, a.pacte, a.valeur, maintenant);
      return dire(e, a.type === "temoin" ? temoigner(s, siege, a.mission, a.oui) : reclamer(s, siege, maintenant), maintenant);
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
      return aviser(e, `${moi!.nom} devient l'hôte.`, maintenant);
    }
    case "loup":
      if (!e.loup) return;
      return agirVillage(s, siege, a.geste, a.n, a.cible, maintenant);
    case "regle":
      return agirEnquete(s, siege, a.geste, a.n, a.texte ?? "", maintenant) ? finirEnquete(s, maintenant) : undefined;
    case "anonymes":
      return agirAnonymes(s, siege, a, maintenant) ? finirAnonymes(s, "finie", maintenant) : undefined;
    case "quitter":
      exiger(siege !== e.hote || actifs(s).length === 1, "Confie d'abord le rôle d'hôte.");
      sortir(s, siege, maintenant);
      e.partis.push(siege);
      return;
    case "renommer":
      if (a.siege !== siege) break;
      exiger(siege === e.hote || !enCours(e), "Attends la fin de la partie.");
      return renommer(s, siege, a.nom, maintenant);
    case "ecouter":
      exiger(m && m.numero === a.manche && m.parieur === siege && e.etape === "rencontre" && e.pause === null && m.paires[a.paire], "Trop tard pour changer de paire.");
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

  exiger(siege === e.hote, "Seul l'hôte peut faire ça.");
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
    case "arret": {
      e.courrier.arret = a.heure;
      // Une vague en retard sur l'ancienne fin ne tombe pas à l'instant où l'on prolonge.
      const { prochaine } = e.courrier;
      if (prochaine !== null && prochaine <= tempsLibre(e, maintenant)) programmer(e, maintenant);
      return;
    }
    case "lieu":
      e.courrier.lieuxFermes = [...e.courrier.lieuxFermes.filter((l) => l !== a.lieu), ...(a.ouvert ? [] : [a.lieu])];
      return;
    case "enveloppe":
      exiger(e.etape === "libre" && !e.apres, "Le courrier attend la fin du jeu.");
      exiger(!e.courrier.vague && !e.annonce, "Une enveloppe est déjà en route.");
      exiger(!courrierFini(e, maintenant), "Le facteur a fini sa nuit. Change l'heure de fin.");
      exiger(!minuitProche(e, maintenant), "Minuit approche. Le facteur attend.");
      exiger(envoyer(s, maintenant), "Personne ne peut recevoir de lettre tout de suite.");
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
      exiger((e.etape === "libre" || e.etape === "bilan") && !e.apres, "Une partie est déjà en cours.");
      exiger(actifs(s).length >= 2, "Il faut être au moins deux.");
      exiger(a.jeu !== "finale" || peutFinale(s), "Joue d'abord un Partage ou Vol.");
      if (a.jeu === "loup") {
        exiger(!e.sansLoup, "Le village est fermé ce soir.");
        const r = a.loup ?? e.reglagesLoup;
        exiger(r, "Choisis d'abord les personnages.");
        verifierReglages(r!, actifs(s).length);
        entendre(e, r!, maintenant);
        e.reglagesLoup = r!;
      }
      if (a.jeu === "anonymes") {
        exiger(!e.fermes.includes("anonymes"), "Ce jeu est fermé ce soir.");
        exiger(actifs(s).length >= JOUEURS_MIN, `Il faut être au moins ${JOUEURS_MIN} pour ce jeu.`);
      }
      if (a.jeu === "regle") {
        const r = a.regle ?? e.reglagesRegle;
        exiger(r, "Choisis d'abord les enquêteurs.");
        verifierEnquete(s, r!);
        e.reglagesRegle = r!;
      }
      if (a.reglages) e.reglages = a.reglages;
      return apresLeCourrier(s, a.jeu, maintenant);
    case "passer": {
      if (a.instant !== instant(e) || !e.ouvert || e.fin === null) return;
      exiger(!e.enquete, "Révèle plutôt la règle.");
      exiger(!e.loup || !NOCTURNES.includes(e.loup.phase), "La nuit va jusqu'au bout. Tu peux la mettre en pause.");
      const enPause = e.pause !== null;
      if (enCours(e)) aviser(e, "L'hôte passe à la suite.", maintenant);
      suite(s, maintenant, true);
      // Passer une étape ne relance pas les chronos que l'hôte avait arrêtés.
      if (enPause && enCours(e)) e.pause = maintenant;
      return;
    }
    case "annuler":
    case "recommencer": {
      const p = enCours(e);
      if (!p) return;
      if (a.type === "recommencer") exiger(actifs(s).length >= 2, "Il faut être au moins deux.");
      if (a.type === "recommencer" && p.jeu === "loup") {
        verifierReglages(e.reglagesLoup!, actifs(s).length);
        entendre(e, e.reglagesLoup!, maintenant);
      }
      if (a.type === "recommencer" && p.jeu === "regle") verifierEnquete(s, e.reglagesRegle!);
      if (a.type === "recommencer" && p.jeu === "anonymes") exiger(actifs(s).length >= JOUEURS_MIN, `Il faut être au moins ${JOUEURS_MIN} pour ce jeu.`);
      ecarter(s, p, maintenant);
      if (a.type === "recommencer") {
        aviser(e, "On recommence la partie. Aucun point pour la précédente.", maintenant);
        return demarrer(s, p.jeu, maintenant);
      }
      aviser(e, "reglages" in a && a.reglages ? "L'hôte change les réglages. Partie annulée, aucun point." : "La partie est annulée. Aucun point.", maintenant);
      return liberer(e, maintenant);
    }
    case "arreter": {
      const p = enCours(e);
      if (!p) return;
      exiger(p.jeu !== "finale", "La Grande Finale n'a qu'une manche.");
      exiger(p.jeu !== "regle", "Révèle la règle, ou annule la partie.");
      exiger(p.jeu !== "loup", "Au village, on va jusqu'au bout, ou on annule.");
      if (e.anonymes) {
        aviser(e, "La partie s'arrête ici. Les lettres déjà lues comptent.", maintenant);
        return finirAnonymes(s, "arretee", maintenant);
      }
      exiger(manchesFinies(e, p) > 0, "Aucune manche n'est finie. Annule plutôt la partie.");
      if (!mancheFinie(m!)) {
        contrePasser(s, lignesDe(s, p).filter((l) => l.motif.startsWith(`Partage ou Vol, manche ${m!.numero}`)), "Manche arrêtée");
        p.ecartees.push(e.manches.pop()!);
      }
      aviser(e, "La partie s'arrête ici. Les manches finies comptent.", maintenant);
      return finir(s, "arretee", maintenant);
    }
    case "annuler-points": {
      const p = dernierePartie(e);
      exiger(e.etape === "libre" || e.etape === "bilan", "Termine ou annule d'abord la partie.");
      if (e.parties.at(-1) !== p || !p) return;
      exiger(!p.soldee, "Les scores sont déjà repartis de zéro.");
      ecarter(s, p, maintenant);
      aviser(e, "Les points de la dernière partie sont annulés.", maintenant);
      return e.etape === "bilan" ? entrer(e, "libre", maintenant) : undefined;
    }
    case "zero": {
      exiger(e.etape === "libre" || e.etape === "bilan", "Termine ou annule d'abord la partie.");
      const lignes: Ligne[] = [];
      for (const { siege: j } of s.joueurs) {
        const avant = s.points.length;
        const pli = sousPli(s, j);
        compter(s, j, -total(s, j), "Remise à zéro");
        if (pli) s.points.push({ siege: j, points: -pli, motif: SOUS_PLI });
        lignes.push(...s.points.slice(avant).map((l) => ({ ...l, points: -l.points, motif: l.motif === SOUS_PLI ? SOUS_PLI : "Rétablissement" })));
      }
      e.retour = { fin: maintenant + RETABLIR, quoi: "scores", statut: "finie", ici: null, coeurTombe: e.coeurTombe, manches: 0, lignes };
      if (e.parties.length) e.parties.at(-1)!.soldee = true;
      aviser(e, "Tous les scores repartent de zéro.", maintenant);
      return e.etape === "bilan" ? entrer(e, "libre", maintenant) : undefined;
    }
    case "retablir": {
      const r = e.retour;
      if (!r) return;
      exiger(maintenant <= r.fin && e.etape === "libre", "Trop tard pour rétablir.");
      exiger(!r.ici || (!e.courrier.vague && !e.annonce && !e.apres), "Attends la fin du courrier.");
      e.retour = null;
      s.points.push(...r.lignes);
      e.coeurTombe = r.coeurTombe;
      if (r.quoi === "scores") delete e.parties.at(-1)?.soldee;
      if (r.quoi === "scores") return aviser(e, "Les scores sont rétablis.", maintenant);
      const p = e.parties.at(-1)!;
      p.statut = r.statut;
      e.manches.push(...p.ecartees.splice(p.ecartees.length - r.manches));
      if (!r.ici) return aviser(e, "Les points sont rétablis.", maintenant);
      p.au = null;
      arreterHorloge(e, maintenant);
      Object.assign(e, r.ici);
      return aviser(e, "La partie est rétablie, en pause.", maintenant);
    }
    case "essai":
      e.essai = { n: e.essai.n + 1, ou: a.ou === "tv" ? 0 : siege };
      return;
    case "interrupteur":
      if (a.jeu) e.fermes = [...e.fermes.filter((j) => j !== a.jeu), ...(a.oui ? [] : [a.jeu])];
      else e.sansLoup = !a.oui;
      return;
    case "simules": {
      exiger(!enCours(e) && !e.apres && e.etape !== "podium", "Termine ou annule d'abord la partie.");
      const la = e.robots.filter((j) => actifs(s).includes(j));
      for (const j of la.slice(a.combien)) s.joueurs.find((x) => x.siege === j)!.retire = true;
      const places = Math.min(a.combien - la.length, MAX_JOUEURS - actifs(s).length);
      for (let i = 0; i < places; i++) {
        const ancien = s.joueurs.find((x) => x.retire && e.robots.includes(x.siege));
        if (ancien) { ancien.retire = false; continue; }
        const j = s.joueurs.length + 1;
        s.joueurs.push({ siege: j, nom: `Simulé ${e.robots.length + 1}`, retire: false, vu: maintenant });
        e.robots.push(j);
      }
      return;
    }
    case "resync":
      e.resync++;
      return aviser(e, "Tous les écrans sont remis à jour.", maintenant);
    case "code":
      exiger(s.joueurs.some((j) => j.siege === a.siege && !j.retire), "Fais d'abord revenir ce joueur.");
      return;
    case "confier": {
      const j = s.joueurs.find((x) => x.siege === a.siege && !x.retire);
      exiger(j, "Ce joueur n'est plus là.");
      if (a.siege === e.hote) return;
      e.hote = a.siege;
      return aviser(e, `${j!.nom} devient l'hôte.`, maintenant);
    }
    case "ramener":
      exiger(s.joueurs.some((j) => j.siege === a.siege), "Joueur introuvable.");
      return revenir(s, a.siege, maintenant);
    case "renommer":
      return renommer(s, a.siege, a.nom, maintenant);
    case "pause":
      exiger(e.fin !== null || !e.ouvert || e.loup || e.enquete || e.anonymes, "Rien à mettre en pause.");
      e.pause ??= maintenant;
      return;
    case "reprendre":
      if (e.pause === null) return;
      // Repartir sans voix : la partie se remettrait en pause aussitôt.
      exiger(!e.loup || !voixPerdue(s, maintenant), "La voix ne répond plus. Prends la voix sur ton téléphone.");
      exiger(!sansEnqueteur(s), "Il n'y a plus d'enquêteur. Arrête la partie.");
      decaler(e, maintenant - e.pause);
      e.pause = null;
      return;
    case "retirer": {
      exiger(a.siege !== e.hote, "Confie d'abord le rôle d'hôte.");
      exiger(s.joueurs.some((x) => x.siege === a.siege), "Joueur introuvable.");
      return sortir(s, a.siege, maintenant);
    }
    case "corriger": {
      const j = s.joueurs.find((x) => x.siege === a.siege);
      exiger(j, "Joueur introuvable.");
      aviser(e, `L'hôte corrige le score de ${j!.nom}.`, maintenant);
      return compter(s, a.siege, a.points, "Correction");
    }
    case "clore": {
      exiger((e.etape === "libre" || e.etape === "bilan") && !e.apres, "Termine ou annule d'abord la partie.");
      exiger(!e.courrier.vague && !e.annonce, "Attends la fin du courrier.");
      // Les lettres promises pour minuit sont payées si la soirée finit avant. Les pactes en cours se dénouent.
      payerDifferes(s);
      denouerPactes(s, maintenant, true);
      e.retour = null;
      e.fermeture = s.points.length;
      aviser(e, "L'hôte ferme la soirée.", maintenant);
      const reste = (!e.coeurTombe && coeursPurs(s).length > 0) || actifs(s).some((j) => sousPli(s, j));
      coeurs(s);
      return e.manches.length || e.courrier.n ? entrer(e, reste ? "bonus" : "moments", maintenant) : entrer(e, "podium", maintenant + AVANCE, false);
    }
    case "rouvrir":
      exiger(e.etape === "podium" && e.ouvert, "La soirée n'est pas fermée.");
      // Le Cœur pur tombé à la fermeture peut encore se perdre : il retombera à la prochaine.
      if (e.coeurTombe && !e.manches.some((x) => x.numero === FINALE)) {
        contrePasser(s, s.points.slice(e.fermeture).filter((l) => l.motif === "Cœur pur"), "Cœur pur repris");
        e.coeurTombe = false;
      }
      aviser(e, "La soirée est rouverte.", maintenant);
      return entrer(e, "libre", maintenant);
    case "rejouer":
      if (e.etape === "salon") return;
      exiger((e.etape === "podium" || e.etape === "libre" || e.etape === "bilan") && !e.apres, "Termine ou annule d'abord la partie.");
      exiger(!e.courrier.vague && !e.annonce, "Attends la fin du courrier.");
      e.archives.push({ soiree: e.partie, parties: e.parties, manches: e.manches });
      aviser(e, "Nouvelle soirée. Tout le monde repart de zéro.", maintenant);
      Object.assign(e, { partie: e.partie + 1, ...partieNeuve(e.courrier.vus) });
      s.points = [];
      return entrer(e, "salon", maintenant);
  }
}
