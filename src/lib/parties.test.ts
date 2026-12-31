import { describe, expect, test } from "vitest";
import { actifs, agir as agirVraiment, avancer, completer, coeursPurs, echeance, etatInitial, instant, mancheEnCours, MINUIT, Refus, RETABLIR, SOUS_PLI, sousPli, total, type Action, type Etape, type Etat, type Jeu, type Soiree } from "./moteur";
import { vuePour } from "./vue";

const T0 = MINUIT - 4 * 3_600_000;
type Sans<A> = A extends { partie: number } ? Omit<A, "partie"> : A;
const agir = (s: Soiree, siege: number, a: Sans<Action>, t: number) => agirVraiment(s, siege, { partie: s.etat.compteur, ...a } as Action, t);
const dire = (s: Soiree) => s.etat.avis.texte;

function soiree(n = 8): Soiree {
  const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial("g"), joueurs: Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: T0 })), points: [] };
  agir(s, 1, { type: "ouvrir" }, T0);
  agir(s, 1, { type: "courrier", mode: "pause" }, T0);
  return s;
}
function tic(s: Soiree) {
  const t = echeance(s.etat)!;
  if (s.etat.etape === "choix") {
    const m = mancheEnCours(s)!;
    for (const j of actifs(s)) if (m.parieur === j || m.paires.flat().includes(j)) agir(s, j, { type: "choisir", manche: m.numero, valeur: m.parieur === j ? "un-vol" : j % 3 ? "partage" : "vol" }, s.etat.debut + 1);
  }
  avancer(s, echeance(s.etat)!);
  return t;
}
const jusqua = (s: Soiree, ok: (e: Etat) => boolean) => { for (let i = 0; !ok(s.etat); i++) { expect(i).toBeLessThan(200); tic(s); } return s.etat.debut + 500; };
const scores = (s: Soiree) => s.joueurs.map((j) => total(s, j.siege));
const jouer = (s: Soiree, jeu: Jeu, t = s.etat.debut + 1000) => { agir(s, 1, { type: "lancer", jeu }, t); return jusqua(s, (e) => e.etape === "bilan"); };
/** Une partie du jeu, arrêtée à l'étape voulue. Des points existent déjà avant elle. */
function en(jeu: Jeu, etape: Etape, n = 8) {
  const s = soiree(n);
  jouer(s, "pov");
  const avant = scores(s);
  let t = s.etat.debut + 1000;
  agir(s, 1, { type: "lancer", jeu }, t);
  t = jusqua(s, (e) => e.etape === etape && e.ouvert);
  return { s, avant, t };
}
const EN_JEU: Etape[] = ["rencontre", "nego", "choix", "revel"];
const JEUX: Jeu[] = ["pov", "finale"];
const cas = JEUX.flatMap((jeu) => EN_JEU.map((etape) => [jeu, etape] as const));

describe.each(cas)("%s, pendant « %s »", (jeu, etape) => {
  test("pause et reprise : le chrono, les choix et l'écoute se figent", () => {
    const { s, t } = en(jeu, etape, 9);
    const reste = echeance(s.etat)! - t;
    agir(s, 1, { type: "pause" }, t);
    agir(s, 1, { type: "pause" }, t + 5);
    expect([vuePour(s, 2).pause, vuePour(s, null).pause]).toEqual([t, t]);
    expect(avancer(s, t + 3_600_000)).toBe(false);
    const m = mancheEnCours(s)!;
    if (etape === "rencontre") expect(() => agir(s, m.parieur!, { type: "ecouter", manche: m.numero, paire: 1 }, t + 10)).toThrow(Refus);
    expect(() => agir(s, 2, { type: "choisir", manche: m.numero, valeur: "vol" }, t + 10)).toThrow(Refus);
    agir(s, 1, { type: "reprendre" }, t + 60_000);
    expect(echeance(s.etat)! - (t + 60_000)).toBe(reste);
  });

  test("passer : la suite arrive, et une pause reste une pause", () => {
    for (const pause of [false, true]) {
      const { s, t } = en(jeu, etape);
      if (pause) agir(s, 1, { type: "pause" }, t);
      const a: Action = { type: "passer", partie: s.etat.compteur, instant: instant(s.etat) };
      agirVraiment(s, 1, a, t + 10);
      agirVraiment(s, 1, a, t + 20);
      const suivante: Record<string, Etape> = { rencontre: "nego", nego: "choix", choix: "revel", revel: "revel" };
      expect(s.etat.etape).toBe(suivante[etape]);
      expect(s.etat.pause !== null).toBe(pause);
      if (etape === "choix") expect(Object.values(mancheEnCours(s)!.choix).every((v) => v === "partage")).toBe(true);
      expect(dire(s)).toBe("L'hôte passe à la suite.");
    }
  });

  test("annuler : temps libre, aucun point, rien de révélé, la partie est gardée avec son statut", () => {
    const { s, avant, t } = en(jeu, etape);
    const journal = s.points.length;
    const manches = s.etat.manches.length;
    const deja = vuePour(s, null).historiques.flat().length;
    agir(s, 1, { type: "annuler" }, t);
    expect([s.etat.etape, scores(s), dire(s)]).toEqual(["libre", avant, "La partie est annulée. Aucun point."]);
    // On n'efface rien : le journal ne fait que s'allonger.
    expect(s.points.length).toBeGreaterThanOrEqual(journal);
    const p = s.etat.parties.at(-1)!;
    expect([p.statut, p.ecartees.length + s.etat.manches.length, s.etat.manches.length]).toEqual(["annulee", manches, 4]);
    for (const qui of [1, 2, null]) {
      const v = vuePour(s, qui);
      expect(v.manche).toBeNull();
      expect(v.historiques.flat().length).toBeLessThanOrEqual(deja);
      expect(JSON.stringify(v)).not.toMatch(/"(ecartees|codes|parties|archives|lignes|choix)"/);
    }
    expect([vuePour(s, 1).retour?.quoi, vuePour(s, 2).retour, vuePour(s, null).retour]).toEqual(["partie", null, null]);
  });

  test("rétablir : 30 s, au même instant, en pause, avec les mêmes points", () => {
    const { s, t } = en(jeu, etape);
    const [points, manche, reste] = [scores(s), structuredClone(mancheEnCours(s)), echeance(s.etat)! - t];
    agir(s, 1, { type: "annuler" }, t);
    const trop = structuredClone(s);
    expect(() => agir(trop, 1, { type: "retablir" }, t + RETABLIR + 1)).toThrow(Refus);
    agir(s, 1, { type: "retablir" }, t + 20_000);
    agir(s, 1, { type: "retablir" }, t + 20_010);
    expect([s.etat.etape, s.etat.pause, scores(s), mancheEnCours(s)]).toEqual([etape, t, points, manche]);
    agir(s, 1, { type: "reprendre" }, t + 25_000);
    expect(echeance(s.etat)! - (t + 25_000)).toBe(reste);
    jusqua(s, (e) => e.etape === "bilan");
    expect(s.etat.parties.at(-1)!.statut).toBe("finie");
  });

  test("recommencer trois fois de suite : mêmes joueurs, nouveau tirage, aucun point, et la partie va au bout", () => {
    const { s, avant, t } = en(jeu, etape, 13);
    const tirages = [JSON.stringify(s.etat.manches.slice(4)[0].paires)];
    for (let i = 1; i <= 3; i++) {
      const a: Action = { type: "recommencer", partie: s.etat.compteur };
      agirVraiment(s, 1, a, t + i * 1000);
      // Double appui : une seule nouvelle partie.
      agirVraiment(s, 1, a, t + i * 1000 + 50);
      expect([s.etat.etape, scores(s), s.etat.manches.length, s.etat.compteur]).toEqual(["rencontre", avant, 5, 2 + i]);
      expect(mancheEnCours(s)!.choix).toEqual({});
      tirages.push(JSON.stringify(mancheEnCours(s)!.paires));
    }
    if (jeu === "pov") expect(new Set(tirages).size).toBe(4);
    expect(s.etat.parties.map((p) => p.statut)).toEqual(["finie", "annulee", "annulee", "annulee", "en-cours"]);
    jusqua(s, (e) => e.etape === "bilan");
    expect(s.etat.manches.length).toBe(jeu === "pov" ? 8 : 5);
  });

  test("changer les réglages : la partie s'arrête sans point, la suivante les applique", () => {
    const { s, avant, t } = en(jeu, etape);
    agir(s, 1, { type: "annuler", reglages: true }, t);
    expect([s.etat.etape, scores(s), vuePour(s, 1).reglages]).toEqual(["libre", avant, { manches: 4, nego: 60 }]);
    agir(s, 1, { type: "lancer", jeu, reglages: { manches: 2, nego: 90 } }, t + 5000);
    jusqua(s, (e) => e.etape === "nego");
    expect(s.etat.fin! - s.etat.debut).toBe(90_000);
    jusqua(s, (e) => e.etape === "bilan");
    expect(s.etat.manches.length - 4).toBe(jeu === "pov" ? 2 : 1);
    expect(vuePour(s, 1).reglages).toEqual({ manches: 2, nego: 90 });
  });

  test("une action en retard d'une partie annulée est ignorée sans message", () => {
    const { s, t } = en(jeu, etape);
    const partie = s.etat.compteur;
    const m = mancheEnCours(s)!.numero;
    const retard: Action[] = [
      { type: "choisir", partie, manche: m, valeur: "vol" }, { type: "ecouter", partie, manche: m, paire: 0 }, { type: "pause", partie }, { type: "reprendre", partie },
      { type: "passer", partie, instant: instant(s.etat) }, { type: "annuler", partie }, { type: "recommencer", partie }, { type: "arreter", partie },
    ];
    agir(s, 1, { type: "annuler" }, t);
    const verifier = () => { const avant = JSON.stringify([s.etat, s.points]); for (const a of retard) agirVraiment(s, 1, a, t + 100); expect(JSON.stringify([s.etat, s.points])).toBe(avant); };
    verifier();
    agir(s, 1, { type: "lancer", jeu: "pov" }, t + 200);
    verifier();
  });

  test("seul l'hôte commande, et l'hôte peut changer en pleine partie", () => {
    const { s, t } = en(jeu, etape);
    const commandes: Sans<Action>[] = [
      { type: "pause" }, { type: "reprendre" }, { type: "passer", instant: instant(s.etat) }, { type: "annuler" }, { type: "recommencer" }, { type: "arreter" }, { type: "annuler-points" }, { type: "lancer", jeu: "pov" },
      { type: "zero" }, { type: "retablir" }, { type: "resync" }, { type: "clore" }, { type: "rouvrir" }, { type: "rejouer" }, { type: "corriger", siege: 2, points: 50 },
      { type: "retirer", siege: 3 }, { type: "ramener", siege: 3 }, { type: "confier", siege: 2 }, { type: "code", siege: 3 }, { type: "renommer", siege: 3, nom: "Zut" },
    ];
    const avant = JSON.stringify(s);
    for (const a of commandes) expect(() => agir(s, 2, a, t), a.type).toThrow("Seul l'hôte peut faire ça.");
    expect(JSON.stringify(s)).toBe(avant);
    agir(s, 1, { type: "confier", siege: 2 }, t);
    expect([s.etat.hote, s.etat.etape, dire(s)]).toEqual([2, etape, "J2 devient l'hôte."]);
    expect(() => agir(s, 1, { type: "annuler" }, t)).toThrow(Refus);
    agir(s, 2, { type: "annuler" }, t);
    expect(s.etat.etape).toBe("libre");
  });

  test("les commandes de soirée attendent la fin de la partie, avec une phrase claire", () => {
    const { s, t } = en(jeu, etape);
    for (const type of ["zero", "clore", "rejouer", "annuler-points"] as const) expect(() => agir(s, 1, { type }, t), type).toThrow("Termine ou annule d'abord la partie.");
    expect(() => agir(s, 2, { type: "renommer", siege: 2, nom: "Zoé" }, t)).toThrow("Attends la fin de la partie.");
    agir(s, 1, { type: "resync" }, t);
    expect([vuePour(s, 2).resync, s.etat.etape]).toEqual([1, etape]);
  });
});

describe("arrêter et compter", () => {
  test("seules les manches finies comptent, même au milieu d'une révélation", () => {
    const s = soiree();
    agir(s, 1, { type: "lancer", jeu: "pov" }, T0 + 1000);
    let t = jusqua(s, (e) => e.etape === "nego");
    expect(() => agir(s, 1, { type: "arreter" }, t)).toThrow("Aucune manche n'est finie.");
    jusqua(s, (e) => e.manches.length === 3 && e.etape === "rencontre");
    const compte = scores(s);
    t = jusqua(s, (e) => e.etape === "revel" && e.ouvert && e.manches.at(-1)!.revelees === 2);
    expect(scores(s)).not.toEqual(compte);
    agir(s, 1, { type: "arreter" }, t);
    expect([s.etat.etape, scores(s), s.etat.manches.length, s.etat.parties[0].statut]).toEqual(["bilan", compte, 2, "arretee"]);
    expect(vuePour(s, 1).mesGains.reduce((a, g) => a + g.points, 0)).toBe(compte[0]);
    expect(vuePour(s, 1).menu.finale).toBe(true);
    // Annuler ensuite ces points ne retire que ce qui restait.
    agir(s, 1, { type: "annuler-points" }, t + 1000);
    expect([scores(s), s.etat.etape]).toEqual([compte.map(() => 0), "libre"]);
    agir(s, 1, { type: "retablir" }, t + 2000);
    expect([scores(s), s.etat.manches.length, s.etat.parties[0].ecartees.length]).toEqual([compte, 2, 1]);
  });
  test("jamais pour la Grande Finale", () => {
    const { s, t } = en("finale", "nego");
    expect(() => agir(s, 1, { type: "arreter" }, t)).toThrow(Refus);
  });
});

describe("à la fin d'une partie", () => {
  test("rejouer, une autre partie, ou le retour : l'hôte choisit, et sinon la soirée reprend seule", () => {
    for (const jeu of JEUX) {
      const s = soiree();
      const t = jouer(s, "pov");
      const points = scores(s);
      const a: Action = { type: "lancer", partie: s.etat.compteur, jeu };
      agirVraiment(s, 1, a, t);
      agirVraiment(s, 1, a, t + 30);
      expect([s.etat.etape, s.etat.compteur, scores(s)]).toEqual(["rencontre", 2, points]);
    }
    const s = soiree();
    const t = jouer(s, "pov");
    const seul = structuredClone(s);
    agir(s, 1, { type: "passer", instant: instant(s.etat) }, t);
    expect(s.etat.etape).toBe("libre");
    tic(seul);
    expect(seul.etat.etape).toBe("libre");
  });
  test("le butin affiché est celui de la dernière partie, pas de toute la soirée", () => {
    const s = soiree();
    jouer(s, "pov");
    const avant = scores(s);
    jouer(s, "pov");
    expect(vuePour(s, 1).mesGains.reduce((a, g) => a + g.points, 0)).toBe(total(s, 1) - avant[0]);
  });
  test("six Partage ou Vol de suite à 10 et 15 : les tirages restent instantanés, sans revanche dans une partie", () => {
    for (const n of [10, 15]) {
      const s = soiree(n);
      for (let k = 0; k < 6; k++) jouer(s, "pov");
      for (let k = 0; k < 6; k++) { const d = s.etat.manches.slice(k * 4, k * 4 + 4).flatMap((m) => m.paires.map((p) => [...p].sort((a, b) => a - b).join())); expect(new Set(d).size).toBe(d.length); }
    }
  });
});

describe("les scores", () => {
  test("annuler les points de la dernière partie, puis les rétablir ; le Cœur pur suit", () => {
    const s = soiree();
    jouer(s, "pov");
    const avant = scores(s);
    let t = jouer(s, "finale");
    const apres = scores(s);
    expect(s.etat.coeurTombe).toBe(true);
    const a: Action = { type: "annuler-points", partie: s.etat.compteur };
    agirVraiment(s, 1, a, t);
    agirVraiment(s, 1, a, t + 10);
    expect([scores(s), s.etat.coeurTombe, s.etat.manches.length]).toEqual([avant, false, 4]);
    agir(s, 1, { type: "retablir" }, (t += 5000));
    expect([scores(s), s.etat.coeurTombe, s.etat.manches.length, s.etat.etape]).toEqual([apres, true, 5, "libre"]);
  });
  test("une annulation après une correction ne passe jamais sous 0, et se rétablit au point près", () => {
    const s = soiree();
    const t = jouer(s, "pov");
    agir(s, 1, { type: "corriger", siege: 1, points: -(total(s, 1) - 1) }, t);
    const apres = scores(s);
    agir(s, 1, { type: "annuler-points" }, t + 10);
    expect(total(s, 1)).toBe(0);
    agir(s, 1, { type: "retablir" }, t + 20);
    expect(scores(s)).toEqual(apres);
  });
  test("remise à zéro : tout le monde à 0, plis compris ; rétablir rend tout, une nouvelle partie l'interdit", () => {
    const s = soiree();
    const t = jouer(s, "pov");
    s.points.push({ siege: 4, points: 3, motif: SOUS_PLI });
    const [avant, lignes] = [scores(s), s.points.length];
    agir(s, 1, { type: "zero" }, t);
    expect([scores(s), sousPli(s, 4), s.etat.etape, s.joueurs.length]).toEqual([avant.map(() => 0), 0, "libre", 8]);
    expect(s.points.length).toBeGreaterThan(lignes);
    expect(() => agir(s, 1, { type: "annuler-points" }, t + 5)).toThrow(Refus);
    const autre = structuredClone(s);
    agir(s, 1, { type: "retablir" }, t + 10);
    expect([scores(s), sousPli(s, 4), vuePour(s, 1).partie.derniere]).toEqual([avant, 3, "pov"]);
    agir(autre, 1, { type: "lancer", jeu: "pov" }, t + 10);
    agir(autre, 1, { type: "retablir" }, t + 20);
    expect(autre.etat.etape).toBe("rencontre");
  });
});

describe("les joueurs", () => {
  test("quitter garde le score, et on revient sous le même nom ; retiré par l'hôte, c'est l'hôte qui ramène", () => {
    const s = soiree();
    const t = jouer(s, "pov");
    const score = total(s, 3);
    agir(s, 3, { type: "quitter" }, t);
    expect([actifs(s).includes(3), dire(s), vuePour(s, 3).quitte]).toEqual([false, "J3 quitte la soirée. Son score est gardé.", true]);
    expect(() => agir(s, 3, { type: "mission" }, t)).toThrow(Refus);
    agir(s, 3, { type: "revenir" }, t + 10);
    expect([actifs(s).includes(3), total(s, 3)]).toEqual([true, score]);
    agir(s, 1, { type: "retirer", siege: 3 }, t + 20);
    expect(() => agir(s, 3, { type: "revenir" }, t + 30)).toThrow("Demande à l'hôte");
    agir(s, 1, { type: "ramener", siege: 3 }, t + 40);
    expect([actifs(s).includes(3), total(s, 3)]).toEqual([true, score]);
    expect(() => agir(s, 1, { type: "quitter" }, t + 50)).toThrow("Confie d'abord le rôle d'hôte.");
  });
  test("renommer : soi-même hors partie, un autre par l'hôte, jamais un prénom pris", () => {
    const s = soiree();
    agir(s, 2, { type: "renommer", siege: 2, nom: "Léa B." }, T0 + 10);
    expect(vuePour(s, 5).joueurs[1].nom).toBe("Léa B.");
    expect(() => agir(s, 3, { type: "renommer", siege: 3, nom: "léa" }, T0 + 20)).toThrow("Ce prénom est pris.");
    expect(() => agir(s, 3, { type: "renommer", siege: 4, nom: "Paul" }, T0 + 20)).toThrow("Seul l'hôte");
    agir(s, 1, { type: "renommer", siege: 4, nom: "Paul" }, T0 + 30);
    expect(dire(s)).toBe("J4 s'appelle maintenant Paul.");
  });
});

describe("la soirée", () => {
  test("fermer : lecture seule ; rouvrir reprend tout, et le Cœur pur ne tombe qu'une fois", () => {
    const s = soiree();
    let t = jouer(s, "pov");
    const avant = scores(s);
    agir(s, 1, { type: "clore" }, t);
    t = jusqua(s, (e) => e.etape === "podium" && e.ouvert);
    const podium = scores(s);
    for (const a of [{ type: "corriger", siege: 2, points: 5 }, { type: "lancer", jeu: "pov" }, { type: "zero" }, { type: "retirer", siege: 2 }] as Sans<Action>[]) expect(() => agir(s, 1, a, t), a.type).toThrow("La soirée est fermée.");
    agir(s, 1, { type: "rouvrir" }, t);
    expect([s.etat.etape, scores(s), s.etat.coeurTombe]).toEqual(["libre", avant, false]);
    agir(s, 1, { type: "clore" }, t + 1000);
    jusqua(s, (e) => e.etape === "podium" && e.ouvert);
    expect(scores(s)).toEqual(podium);
    expect(coeursPurs(s).length).toBeGreaterThan(0);
  });
  test("nouvelle soirée avec les mêmes joueurs : même code, tout à zéro, et une action de l'ancienne est ignorée", () => {
    const s = soiree(13);
    const t = jouer(s, "pov");
    const vieille: Action = { type: "lancer", partie: 0, jeu: "pov" };
    agir(s, 1, { type: "rejouer" }, t);
    agir(s, 1, { type: "rejouer" }, t + 10);
    expect([s.code, s.etat.etape, s.etat.partie, s.points.length, actifs(s).length, s.etat.archives[0].manches.length, s.etat.archives[0].parties.length]).toEqual(["BCDF", "salon", 2, 0, 13, 4, 1]);
    agir(s, 1, { type: "ouvrir" }, t + 100);
    agirVraiment(s, 1, vieille, t + 200);
    expect(s.etat.etape).toBe("libre");
    agir(s, 1, { type: "lancer", jeu: "pov" }, t + 300);
    expect(s.etat.compteur).toBe(2);
  });
  test("une soirée enregistrée avant cette étape continue", () => {
    const s = soiree();
    agir(s, 1, { type: "lancer", jeu: "pov" }, T0 + 1000);
    const t = jusqua(s, (e) => e.manches.length === 2 && e.etape === "nego");
    const vieux = structuredClone(s.etat) as Partial<Etat>;
    for (const k of ["parties", "compteur", "reglages", "retour", "archives", "avis", "resync", "partis", "codes", "fermeture"] as const) delete vieux[k];
    s.etat = completer(vieux as Etat);
    const points = scores(s);
    agir(s, 1, { type: "annuler" }, t);
    expect(scores(s)).toEqual(points.map(() => 0));
    agir(s, 1, { type: "retablir" }, t + 10);
    agir(s, 1, { type: "reprendre" }, t + 20);
    expect(scores(s)).toEqual(points);
    jusqua(s, (e) => e.etape === "bilan");
    expect(s.etat.manches.length).toBe(4);
  });
});

describe("avec le courrier et minuit", () => {
  test("après une annulation, l'enveloppe et la mission reprennent où elles en étaient", () => {
    const s = soiree();
    agir(s, 1, { type: "courrier", mode: "normal" }, T0);
    s.etat.courrier.missions = [{ id: "E13", genre: "mission", sieges: [4], saboteur: null, x: 5, y: null, fin: 20 * 60_000, juge: null, limite: null }];
    const { prochaine } = s.etat.courrier;
    agir(s, 1, { type: "lancer", jeu: "pov" }, T0 + 60_000);
    jusqua(s, (e) => e.etape === "revel" && e.ouvert);
    const t = T0 + 20 * 60_000;
    agir(s, 1, { type: "annuler" }, t);
    // 1 min de temps libre a passé avant la partie : il en reste 19 à la mission.
    expect(vuePour(s, 4).poche.mission!.fin).toBe(t + 19 * 60_000);
    expect(s.etat.courrier.prochaine).toBe(prochaine);
    expect(echeance(s.etat)).toBe(t + prochaine! - 60_000);
  });
  test("annuler pendant le vote de minuit : le vote va au bout, puis la soirée reprend en temps libre", () => {
    const s = soiree();
    agir(s, 1, { type: "lancer", jeu: "pov" }, MINUIT - 10 * 60_000 - 5000);
    const t = MINUIT - 10 * 60_000 + 1000;
    agir(s, 1, { type: "minuit" }, t);
    for (const a of [{ type: "pause" }, { type: "recommencer" }] as Sans<Action>[]) expect(() => agir(s, 1, a, t)).toThrow("Minuit passe d'abord.");
    agir(s, 1, { type: "annuler" }, t + 1000);
    expect([s.etat.etape, vuePour(s, 2).minuit.vote !== null, s.etat.libre.depuis]).toEqual(["libre", true, null]);
    agir(s, 2, { type: "voter", valeur: "A" }, t + 2000);
    jusqua(s, (e) => e.minuit.etat === "tranche" && !e.annonce);
    expect(s.etat.libre.depuis).not.toBeNull();
    jusqua(s, (e) => e.minuit.heure === null);
    expect(scores(s)).toEqual(Array(8).fill(5));
  });
});
