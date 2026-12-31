import { describe, expect, test } from "vitest";
import { AMBIANCE, annonceDe, enveloppe, ENVELOPPES, TEMOIN, type Cible } from "./contenu";
import { appliquer, CIBLES, CONDITIONS, distribuer, DUREE_ANNONCE, fermer, LECTURE, OUVERTURE, payerDifferes, PREVENIR, RETOUR } from "./enveloppes";
import { actifs, agir as agirVraiment, avancer, coeursPurs, DUREES, echeance, etatInitial, GRACE, instant, LETTRE, mancheEnCours, MINUIT, Refus, SOUS_PLI, sousPli, tempsLibre, total, VOEUX, VOTE, type AB, type Action, type Pli, type Soiree } from "./moteur";
import { hasard } from "./tirage";
import { vuePour } from "./vue";

const MIN = 60_000;
/** Un téléphone à jour : il joint à chaque action l'identifiant de la dernière partie. */
type Sans<A> = A extends { partie: number } ? Omit<A, "partie"> : A;
const agir = (s: Soiree, siege: number, a: Sans<Action>, t: number) => agirVraiment(s, siege, { partie: s.etat.compteur, ...a } as Action, t);
const H20 = MINUIT - 4 * 60 * MIN;

function soiree(n: number, graine = "g", t = H20): Soiree {
  const joueurs = Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: t }));
  const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial(graine), joueurs, points: [] };
  agir(s, 1, { type: "ouvrir" }, t);
  return s;
}
/** Avance jusqu'à la prochaine échéance ; les téléphones sont tous allumés. */
function tic(s: Soiree) {
  const t = echeance(s.etat)!;
  s.joueurs.forEach((j) => (j.vu = t));
  expect(avancer(s, t - 1)).toBe(false);
  expect(avancer(s, t)).toBe(true);
  return t;
}
const jusqua = (s: Soiree, ok: (s: Soiree) => boolean) => { let t = 0; for (let i = 0; !ok(s); i++) { expect(i).toBeLessThan(500); t = tic(s); } return t; };
const vague = (s: Soiree) => s.etat.courrier.vague;
/** Huit joueurs classés : J1 a 10 points, J8 en a 3. */
function classee(points = [10, 9, 8, 7, 6, 5, 4, 3]) {
  const s = soiree(8);
  points.forEach((p, i) => p && s.points.push({ siege: i + 1, points: p, motif: "Correction" }));
  return s;
}
function poser(s: Soiree, pli: Pli, choix: AB, t = H20 + 1000) {
  s.etat.courrier.n = 1;
  s.etat.courrier.vague = { n: 1, debut: t, fin: t + OUVERTURE, plis: [pli], table: actifs(s), ouvertes: { [pli.siege]: t }, choix: { [pli.siege]: choix } };
  return fermer(s, t);
}
const gagnes = (s: Soiree) => actifs(s).map((j) => s.points.filter((l) => l.siege === j && l.motif !== "Correction").reduce((a, l) => a + l.points, 0));

test("chaque cible et chaque condition du contenu a sa fonction, chaque mission sa question", () => {
  for (const l of ENVELOPPES) {
    if (l.condition) expect(CONDITIONS[l.condition], l.condition).toBeTypeOf("function");
    for (const o of [l.A, l.B]) {
      for (const e of [...o.effets, ...(o.hasard?.effets ?? []), ...(o.differe?.effets ?? []), ...(o.mission?.reussite ?? [])]) expect(CIBLES[e.cible], e.cible).toBeTypeOf("function");
      if (o.mission) expect(TEMOIN[l.id], l.id).toBeTruthy();
    }
  }
  expect(new Set(AMBIANCE).size).toBe(30);
});

test("les conditions", () => {
  const s = classee();
  const ok = (c: string, j: number, t = H20) => CONDITIONS[c](s, j, t);
  expect([ok("moi n'est pas premier", 1), ok("moi n'est pas premier", 2)]).toEqual([false, true]);
  expect([ok("moi n'est pas dernier", 8), ok("moi n'est pas dernier", 7)]).toEqual([false, true]);
  expect([5, 6, 7, 8].map((j) => ok("moi n'est pas dans les trois derniers", j))).toEqual([true, false, false, false]);
  expect([ok("avant 23 h 30", 1, MINUIT - 31 * MIN), ok("avant 23 h 30", 1, MINUIT - 30 * MIN)]).toEqual([true, false]);
  // Tous à égalité : tout le monde est premier et dernier.
  const egaux = classee([]);
  expect(CONDITIONS["moi n'est pas premier"](egaux, 3, H20) || CONDITIONS["moi n'est pas dernier"](egaux, 3, H20)).toBe(false);
});

describe("chaque enveloppe, pour J4, avec J5 et J6 dans le texte", () => {
  const vises: Record<Exclude<Cible, "hasard">, number[]> = { moi: [4], autres: [1, 2, 3, 5, 6, 7, 8], premier: [1], dernier: [8], trois_derniers: [6, 7, 8], tous: [1, 2, 3, 4, 5, 6, 7, 8], X: [5], Y: [6] };
  test.each(ENVELOPPES.flatMap((l) => (["A", "B"] as const).map((c) => [l.id, c] as const)))("%s, %s", (id, c) => {
    const s = classee();
    const pli = { id, siege: 4, x: 5, y: 6 };
    const lettre = enveloppe(id);
    const o = lettre[c];
    const annonces = poser(s, pli, c);
    expect(annonces).toHaveLength(1);
    const dit = annonces[0].titre + annonces[0].detail;
    expect(dit).not.toMatch(/[{}]|undefined/);
    // Le destinataire n'est nommé que si sa lettre le prévoyait.
    expect(dit.includes("J4")).toBe(lettre.revelerSi === c);
    if (o.differe) {
      expect(gagnes(s)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
      expect(payerDifferes(s)).toBe(true);
    }
    if (o.mission) {
      expect(gagnes(s)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
      expect(s.etat.courrier.missions[0].fin).toBe(tempsLibre(s.etat, H20 + 1000) + 20 * MIN);
      agir(s, 4, { type: "mission" }, H20 + 2000);
      agir(s, 5, { type: "temoin", mission: id, oui: true }, H20 + 3000);
      expect(s.etat.courrier.missions).toEqual([]);
    }
    const attendu = Array(8).fill(0);
    let auHasard = 0;
    const gagne = o.hasard && dit.includes("du bon côté");
    for (const e of [...o.effets, ...(gagne ? o.hasard!.effets : []), ...(o.differe?.effets ?? []), ...(o.mission?.reussite ?? [])])
      if (e.cible === "hasard") auHasard += e.points;
      else for (const j of vises[e.cible]) attendu[j - 1] += e.points;
    const recu = gagnes(s);
    if (auHasard) {
      const chanceux = recu.findIndex((p, i) => p - attendu[i] === auHasard);
      expect(chanceux).not.toBe(3);
      attendu[chanceux] += auHasard;
    }
    expect(recu).toEqual(attendu);
    // Sans révélation, le classement public ne bouge ni pour le destinataire, ni pour « tous les autres ».
    if (lettre.revelerSi !== c) expect(total(s, 4)).toBe(7);
    expect(s.points.every((l) => l.motif !== SOUS_PLI || !(lettre.revelerSi === c))).toBe(true);
  });
});

test("pile ou face tombe des deux côtés, à peu près une fois sur deux", () => {
  let gagne = 0;
  for (let g = 0; g < 400; g++) {
    const s = classee();
    s.etat.graine = `pile${g}`;
    poser(s, { id: "E06", siege: 4, x: null, y: null }, "A");
    gagne += Number(sousPli(s, 4) === 5);
  }
  expect(gagne).toBeGreaterThan(150);
  expect(gagne).toBeLessThan(250);
});

test("on ne perd des points par une enveloppe qu'une fois, et jamais sous 0", () => {
  const s = classee([10, 1]);
  appliquer(s, { id: "E04", siege: 3, x: 2, y: null }, enveloppe("E04").A.effets, true);
  expect([total(s, 2), total(s, 3)]).toEqual([0, 2]);
  s.points.push({ siege: 2, points: 5, motif: "Correction" });
  appliquer(s, { id: "E04", siege: 3, x: 2, y: null }, enveloppe("E04").A.effets, true);
  expect(total(s, 2)).toBe(5);
});

test("à égalité en tête, le voleur ne se vole jamais lui-même", () => {
  const s = classee([10, 10, 10]);
  for (let g = 0; g < 50; g++) { s.etat.graine = `e${g}`; for (const j of [1, 2, 3]) expect(CIBLES.premier(s, { id: "E02", siege: j, x: null, y: null }, hasard(`${g}`))).not.toContain(j); }
});

test("les points sous pli s'ajoutent au classement au podium", () => {
  const s = classee();
  poser(s, { id: "E01", siege: 4, x: null, y: null }, "A");
  expect([total(s, 4), vuePour(s, 4).poche.points, vuePour(s, 5).poche.points]).toEqual([7, 3, 0]);
  agir(s, 1, { type: "clore" }, H20 + 2000);
  expect(s.etat.etape).toBe("bonus");
  expect(total(s, 4)).toBe(10);
});

describe("une vague", () => {
  /** Une vague vient de s'ouvrir. */
  function ouverte(n = 8, graine = "v") {
    const s = soiree(n, graine);
    const t = jusqua(s, (x) => vague(x) !== null) + PREVENIR;
    return { s, t, v: vague(s)! };
  }

  test("elle tombe entre 5 et 8 min, avec une ou deux lettres, et prévient 5 s avant", () => {
    const tailles = new Set<number>();
    for (let g = 0; g < 60; g++) {
      const { v, t } = ouverte(10, `r${g}`);
      tailles.add(v.plis.length);
      expect(t - PREVENIR - H20).toBeGreaterThanOrEqual(5 * MIN);
      expect(t - PREVENIR - H20).toBeLessThanOrEqual(8 * MIN);
      expect(v.debut).toBe(t);
      expect(new Set(v.plis.map((p) => p.siege)).size).toBe(v.plis.length);
    }
    expect([...tailles].sort()).toEqual([1, 2]);
  });

  test("moins souvent : 10 à 16 min, une seule lettre ; pause : plus rien ; reprise : ça repart", () => {
    for (let g = 0; g < 30; g++) {
      const s = soiree(10, `m${g}`);
      agir(s, 1, { type: "courrier", mode: "rare" }, H20);
      const t = jusqua(s, (x) => vague(x) !== null) - H20;
      expect(t).toBeGreaterThanOrEqual(10 * MIN);
      expect(t).toBeLessThanOrEqual(16 * MIN);
      expect(vague(s)!.plis).toHaveLength(1);
    }
    const s = soiree(10);
    agir(s, 1, { type: "courrier", mode: "pause" }, H20);
    expect(echeance(s.etat)).toBe(MINUIT - 10 * MIN);
    agir(s, 1, { type: "courrier", mode: "normal" }, H20 + 60 * MIN);
    expect(echeance(s.etat)!).toBeLessThanOrEqual(H20 + 68 * MIN);
    expect(() => agir(s, 2, { type: "enveloppe" }, H20)).toThrow(Refus);
  });

  test("une enveloppe maintenant, une seule à la fois", () => {
    const s = soiree(8);
    agir(s, 1, { type: "enveloppe" }, H20 + 1000);
    expect(vague(s)!.debut).toBe(H20 + 1000 + PREVENIR);
    expect(() => agir(s, 1, { type: "enveloppe" }, H20 + 2000)).toThrow(Refus);
  });

  test("45 s pour lire : sans réponse, B s'applique, que la lettre soit vide ou non", () => {
    const { s, t, v } = ouverte();
    for (const j of actifs(s)) agir(s, j, { type: "decacheter", vague: v.n }, t + 1000);
    expect(echeance(s.etat)).toBe(t + 1000 + LECTURE + GRACE);
    tic(s);
    expect(Object.values(v.choix)).toEqual(Array(8).fill("B"));
    tic(s);
    expect(vague(s)).toBeNull();
    expect(s.etat.annonce!.textes).toHaveLength(v.plis.length);
  });

  test("jamais ouverte : rangée sans pénalité, elle revient à la même personne quand elle est là", () => {
    const { s, t, v } = ouverte();
    tic(s);
    expect(s.etat.annonce!.textes[0].titre).toBe("Une lettre est restée fermée.");
    expect(s.points).toEqual([]);
    const { rangees } = s.etat.courrier;
    expect(rangees.map((r) => r.id)).toEqual(v.plis.map((p) => p.id));
    // Pas revenu : elle attend. Revenu : elle repart en premier.
    const { siege, id } = rangees[0];
    s.joueurs.forEach((j) => (j.vu = t + 10 * MIN));
    s.joueurs.find((j) => j.siege === siege)!.vu = t;
    const sans = structuredClone(s);
    expect(distribuer(sans, t + 10 * MIN, 2).map((p) => p.siege)).not.toContain(siege);
    s.joueurs.find((j) => j.siege === siege)!.vu = t + 9 * MIN;
    expect(distribuer(s, t + 10 * MIN, 2)[0]).toMatchObject({ siege, id });
  });

  test("tout le monde a fini : l'annonce n'attend pas les 3 min, et le choix ne se change plus", () => {
    const { s, t, v } = ouverte();
    for (const j of actifs(s)) {
      agir(s, j, { type: "decacheter", vague: v.n }, t + 10);
      agir(s, j, { type: "sceller", vague: v.n, valeur: "A" }, t + 5000);
      agir(s, j, { type: "sceller", vague: v.n, valeur: "B" }, t + 5001);
    }
    expect(Object.values(v.choix)).toEqual(Array(8).fill("A"));
    expect(echeance(s.etat)).toBe(t + 5000 + 1200);
  });

  test("on n'ouvre ni trop tôt, ni trop tard, et on ne scelle pas une lettre fermée", () => {
    const { s, t, v } = ouverte();
    expect(() => agir(s, 2, { type: "decacheter", vague: v.n }, t - 1)).toThrow(Refus);
    expect(() => agir(s, 2, { type: "decacheter", vague: v.n }, v.fin + 1)).toThrow(Refus);
    expect(() => agir(s, 2, { type: "sceller", vague: v.n, valeur: "A" }, t)).toThrow(Refus);
    expect(() => agir(s, 2, { type: "decacheter", vague: v.n + 1 }, t)).toThrow(Refus);
  });

  test("un jeu lancé pendant une lecture attend la réponse, 45 s au plus ; les enveloppes fermées sont rangées", () => {
    const { s, t, v } = ouverte();
    const [lecteur] = v.plis;
    agir(s, lecteur.siege, { type: "decacheter", vague: v.n }, t + 1000);
    agir(s, 1, { type: "lancer", jeu: "pov" }, t + 2000);
    expect(s.etat.etape).toBe("libre");
    const autre = actifs(s).find((j) => j !== lecteur.siege)!;
    expect(() => agir(s, autre, { type: "decacheter", vague: v.n }, t + 6000)).toThrow(Refus);
    expect(() => agir(s, 1, { type: "lancer", jeu: "pov" }, t + 6000)).toThrow(Refus);
    expect(echeance(s.etat)).toBe(t + 1000 + LECTURE + GRACE);
    const debut = jusqua(s, (x) => x.etat.etape === "rencontre");
    expect(debut).toBeLessThanOrEqual(t + 1000 + LECTURE + GRACE + DUREE_ANNONCE);
    expect(s.etat.courrier.rangees).toHaveLength(v.plis.length - 1);
  });

  test("le destinataire s'en va : sa lettre disparaît, la vague se termine", () => {
    const { s, v } = ouverte(8, "v1");
    const parti = v.plis[0].siege === 1 ? null : v.plis[0].siege;
    if (parti) agir(s, 1, { type: "retirer", siege: parti }, v.debut + 10);
    tic(s);
    expect(s.etat.courrier.rangees.map((r) => r.siege)).not.toContain(parti);
  });
});

describe("les missions", () => {
  const avec = () => { const s = classee(); poser(s, { id: "E13", siege: 4, x: 5, y: null }, "A"); return s; };
  test("la cible confirme sans apprendre de qui il s'agit", () => {
    const s = avec();
    expect(vuePour(s, 5).temoin).toBeNull();
    agir(s, 4, { type: "mission" }, H20 + 5 * MIN);
    expect(JSON.stringify(vuePour(s, 5).temoin)).not.toContain("J4");
    // Quelqu'un d'autre ne peut pas confirmer à sa place.
    agir(s, 6, { type: "temoin", mission: "E13", oui: true }, H20 + 5 * MIN);
    expect(sousPli(s, 4)).toBe(0);
    // Refusée : le chrono repart où il en était.
    agir(s, 5, { type: "temoin", mission: "E13", oui: false }, H20 + 9 * MIN);
    expect(s.etat.courrier.missions[0]).toMatchObject({ refusee: true, reste: null, fin: 24 * MIN + 1000 });
    agir(s, 4, { type: "mission" }, H20 + 10 * MIN);
    agir(s, 5, { type: "temoin", mission: "E13", oui: true }, H20 + 10 * MIN);
    expect(sousPli(s, 4)).toBe(3);
  });
  test("20 min de temps libre : le chrono gèle pendant un jeu", () => {
    const s = avec();
    agir(s, 1, { type: "courrier", mode: "pause" }, H20 + 1000);
    agir(s, 1, { type: "lancer", jeu: "pov" }, H20 + 5 * MIN);
    const retour = jusqua(s, (x) => x.etat.etape === "libre");
    expect(retour - H20).toBeGreaterThan(10 * MIN);
    expect(echeance(s.etat)).toBe(retour + 15 * MIN + 1000);
    tic(s);
    expect(s.etat.courrier.missions).toEqual([]);
    expect(() => agir(s, 4, { type: "mission" }, retour + 16 * MIN)).toThrow(Refus);
  });
  test("la cible s'en va : la mission aussi", () => {
    const s = avec();
    agir(s, 1, { type: "retirer", siege: 5 }, H20 + 2000);
    expect(s.etat.courrier.missions).toEqual([]);
  });
});

describe("minuit", () => {
  const voter = (s: Soiree, voix: (j: number) => AB | null, t: number) => { for (const j of actifs(s)) { const v = voix(j); if (v) agir(s, j, { type: "voter", valeur: v }, t); } };
  /** Le courrier est en pause : il ne reste que minuit. */
  function veille(n = 9, t = MINUIT - 60 * MIN) {
    const s = soiree(n, "m", t);
    agir(s, 1, { type: "courrier", mode: "pause" }, t);
    return s;
  }

  test("23 h 50, 23 h 59, minuit : tout tombe à l'heure, puis la table touche 5 points", () => {
    const s = veille();
    s.etat.courrier.differes = [{ id: "E09", siege: 3, x: null, y: null, choix: "B" }];
    expect(tic(s)).toBe(MINUIT - 10 * MIN);
    expect(s.etat.minuit).toMatchObject({ etat: "vote", fin: MINUIT - 10 * MIN + VOTE });
    voter(s, (j) => (j < 5 ? "A" : j < 9 ? "B" : null), MINUIT - 10 * MIN + 1000);
    expect(tic(s)).toBe(MINUIT - 9 * MIN + GRACE);
    // 4 contre 4 : égalité, donc A.
    expect(s.etat.vote).toBe("A");
    tic(s);
    expect(tic(s)).toBe(MINUIT - MIN);
    expect(s.etat.minuit.etat).toBe("decompte");
    expect(s.points).toEqual([]);
    expect(tic(s)).toBe(MINUIT + VOEUX);
    expect(actifs(s).map((j) => total(s, j))).toEqual(Array(9).fill(5));
    expect(sousPli(s, 3)).toBe(4);
    expect(s.etat.minuit.heure).toBeNull();
    expect(s.etat.annonce!.textes).toHaveLength(2);
  });

  test("la majorité choisit B : la Grande Finale vaut 10", () => {
    const s = veille();
    tic(s);
    voter(s, (j) => (j < 5 ? "A" : "B"), MINUIT - 10 * MIN + 1000);
    // Tout le monde a voté : on n'attend pas la minute.
    expect(tic(s)).toBe(MINUIT - 10 * MIN + 2200);
    expect(s.etat.vote).toBe("B");
    jusqua(s, (x) => x.etat.minuit.heure === null);
    expect(s.points).toEqual([]);
    const t = jusqua(s, (x) => !x.etat.annonce);
    agir(s, 1, { type: "lancer", jeu: "pov" }, t);
    const fin = jusqua(s, (x) => x.etat.etape === "libre");
    agir(s, 1, { type: "lancer", jeu: "finale" }, fin);
    expect(mancheEnCours(s)!.cagnotte).toBe(10);
  });

  test("un vote ne se change pas, et personne ne voit celui d'un autre", () => {
    const s = veille();
    tic(s);
    agir(s, 2, { type: "voter", valeur: "B" }, MINUIT - 10 * MIN + 100);
    agir(s, 2, { type: "voter", valeur: "A" }, MINUIT - 10 * MIN + 200);
    expect(vuePour(s, 2).minuit.vote!.monVote).toBe("B");
    expect(vuePour(s, 3).minuit).toMatchObject({ vote: { repondu: [1], monVote: null }, resultat: null });
    expect(vuePour(s, null).minuit.vote!.monVote).toBeNull();
    expect(() => agir(s, 1, { type: "lancer", jeu: "pov" }, MINUIT - 10 * MIN + 300)).toThrow(Refus);
  });

  test("un jeu à 23 h 50 : l'hôte est prévenu ; « Minuit d'abord » fige le jeu, puis le rend à la milliseconde près", () => {
    const s = veille();
    const t0 = MINUIT - 10 * MIN - 20_000;
    agir(s, 1, { type: "lancer", jeu: "pov" }, t0);
    tic(s);
    expect(s.etat.etape).toBe("nego");
    expect([vuePour(s, 1).minuit.avertir, vuePour(s, 2).minuit.avertir]).toEqual([MINUIT - 10 * MIN, null]);
    expect(() => agir(s, 1, { type: "minuit" }, MINUIT - 10 * MIN - 1)).toThrow(Refus);
    const reste = s.etat.fin! - (MINUIT - 10 * MIN + 5000);
    agir(s, 1, { type: "minuit" }, MINUIT - 10 * MIN + 5000);
    expect(s.etat.minuit.etat).toBe("vote");
    expect(() => agir(s, 1, { type: "passer", instant: instant(s.etat) }, MINUIT - 9 * MIN)).toThrow(Refus);
    const t = tic(s);
    expect([s.etat.etape, s.etat.fin! - t, s.etat.annonce]).toEqual(["nego", reste, null]);
  });

  test("minuit pendant un jeu, sans vote : le jeu s'arrête à 23 h 59, reprend après, et tout le monde a 5 points", () => {
    const s = veille();
    agir(s, 1, { type: "lancer", jeu: "pov" }, MINUIT - 90_000);
    jusqua(s, (x) => x.etat.minuit.etat === "decompte");
    const reste = s.etat.fin! - (MINUIT - MIN);
    expect([s.etat.etape, tic(s)]).toEqual(["nego", MINUIT + VOEUX]);
    expect(s.etat.fin! - (MINUIT + VOEUX)).toBe(reste);
    expect(total(s, 2)).toBe(5);
    jusqua(s, (x) => x.etat.etape === "libre");
    expect(s.etat.manches).toHaveLength(4);
  });

  test("un jeu déjà en pause le reste après minuit", () => {
    const s = veille();
    agir(s, 1, { type: "lancer", jeu: "pov" }, MINUIT - 90_000);
    agir(s, 1, { type: "pause" }, MINUIT - 85_000);
    jusqua(s, (x) => x.etat.minuit.heure === null);
    expect(s.etat.pause).toBe(MINUIT - 85_000);
    agir(s, 1, { type: "reprendre" }, MINUIT + 60_000);
    expect(s.etat.fin! - (MINUIT + 60_000)).toBe(DUREES.rencontre! - 5000);
  });

  test("le jeu finit à 23 h 53 : le vote s'ouvre dès le retour au temps libre", () => {
    const s = veille();
    agir(s, 1, { type: "lancer", jeu: "pov" }, MINUIT - 17 * MIN);
    const t = jusqua(s, (x) => x.etat.etape === "libre");
    expect(t).toBeGreaterThan(MINUIT - 10 * MIN);
    avancer(s, t);
    expect(s.etat.minuit.etat).toBe("vote");
  });

  test("aucune vague ne déborde sur le vote ni sur le compte à rebours", () => {
    for (let g = 0; g < 60; g++) {
      const s = soiree(8, `d${g}`, MINUIT - (20 + g / 6) * MIN);
      while (s.etat.minuit.heure) {
        tic(s);
        const { etat } = s.etat.minuit;
        if (etat === "vote" || etat === "decompte") expect([vague(s), s.etat.annonce]).toEqual([null, null]);
      }
    }
    const s = veille();
    expect(() => agir(s, 1, { type: "enveloppe" }, MINUIT - 12 * MIN)).toThrow(Refus);
  });

  test("personne ne répond à minuit (réseau saturé) : les effets tombent quand même, une seule fois", () => {
    const s = veille();
    for (let t = MINUIT + 10 * MIN; avancer(s, t); t += 1000);
    expect(actifs(s).map((j) => total(s, j))).toEqual(Array(9).fill(5));
    expect(s.etat.minuit.heure).toBeNull();
    expect(s.points).toHaveLength(9);
  });

  test("répétition : minuit dans 2 min, puis le vrai minuit reste à venir", () => {
    const s = veille(9, H20);
    agir(s, 1, { type: "simuler" }, H20 + MIN);
    avancer(s, H20 + MIN + 500);
    expect(s.etat.minuit.etat).toBe("vote");
    voter(s, () => "B", H20 + MIN + 2000);
    const t = jusqua(s, (x) => !x.etat.minuit.simule);
    expect(t).toBe(H20 + 3 * MIN + VOEUX);
    expect(s.etat.minuit).toMatchObject({ heure: MINUIT, etat: "attend" });
  });

  test("ouverte après minuit : ni vote, ni compte à rebours", () => {
    const s = soiree(8, "g", MINUIT + MIN);
    expect(s.etat.minuit.heure).toBeNull();
    expect(vuePour(s, 1).minuit.heure).toBeNull();
  });
});

test("fuite : changer le destinataire ne change rien à ce que reçoivent les autres", () => {
  let compares = 0;
  for (let g = 0; g < 150; g++) {
    const s = classee([10, 9, 8, 7, 6, 5, 4, 3]);
    s.etat.graine = `f${g}`;
    agir(s, 1, { type: "enveloppe" }, H20 + 1000);
    const v = vague(s)!;
    const vrai = v.plis[0];
    const faux = actifs(s).find((j) => j !== vrai.siege && ![vrai.x, vrai.y, ...v.plis.map((p) => p.siege)].includes(j) && (!enveloppe(vrai.id).condition || CONDITIONS[enveloppe(vrai.id).condition!](s, j, H20)))!;
    for (const j of actifs(s)) { agir(s, j, { type: "decacheter", vague: v.n }, v.debut); agir(s, j, { type: "sceller", vague: v.n, valeur: enveloppe(vrai.id).revelerSi === "A" ? "B" : "A" }, v.debut + 1); }
    const s2 = structuredClone(s);
    vague(s2)!.plis[0].siege = faux;
    const temoins = [null, ...actifs(s).filter((j) => ![vrai.siege, faux].includes(j))];
    const comparer = () => { for (const j of temoins) { expect(vuePour(s2, j), `${vrai.id} vu par ${j}`).toEqual(vuePour(s, j)); compares++; } };
    comparer();
    // Le hasard peut tomber sur l'un des deux : le tirage change, pas le secret.
    if (vrai.id === "E30") continue;
    for (const x of [s, s2]) avancer(x, echeance(x.etat)!);
    comparer();
    for (const x of [s, s2]) avancer(x, echeance(x.etat)!);
    comparer();
  }
  expect(compares).toBeGreaterThan(2000);
});

/** Une vraie soirée, de 20 h à 1 h 30 : téléphones qui dorment, retardataire, départ, jeux n'importe quand. */
function nuit(n: number, graine: string) {
  const alea = hasard(graine);
  const s = soiree(n, graine);
  const fin = MINUIT + 90 * MIN;
  const eveil = new Map<number, number>();
  const jeux = [40, 70 + alea() * 60, 150 + alea() * 80, 236 + alea() * 6, 300].map((m) => H20 + m * MIN);
  const vagues: { t: number; plis: Pli[] }[] = [];
  const lettres: string[] = [];
  const compte = new Map<number, number>();
  let n0 = 0;
  let voeux = 0;
  let pas = 0;
  for (let t = H20 + 1000; t < fin; t += 1000) {
    if (t === H20 + 90 * MIN) s.joueurs.push({ siege: n + 1, nom: "Retard", retire: false, vu: t });
    if (t === H20 + 200 * MIN) agir(s, 1, { type: "retirer", siege: 3 }, t);
    const e = s.etat;
    // Chacun regarde son téléphone par moments, et presque toujours pendant un jeu ou une vague.
    for (const j of actifs(s)) {
      const p = e.etape !== "libre" || e.courrier.vague ? 0.97 : 0.2;
      if (alea() < 1 / 30) eveil.set(j, Number(alea() < p));
      if (eveil.get(j) ?? 1) s.joueurs.find((x) => x.siege === j)!.vu = t;
    }
    if (jeux.length && t >= jeux[0] && e.etape === "libre" && !e.apres && e.minuit.gele === null) {
      jeux.shift();
      if (e.manches.length < 4) agir(s, 1, { type: "lancer", jeu: "pov" }, t);
      else if (e.manches.length === 4) agir(s, 1, { type: "lancer", jeu: "finale" }, t);
    }
    avancer(s, t);
    // La base n'accepte que des millisecondes entières.
    expect(Number.isInteger(echeance(e) ?? 0)).toBe(true);
    pas++;
    const v = vague(s);
    if (e.etape === "choix" && e.pause === null && e.minuit.gele === null) {
      const m = mancheEnCours(s)!;
      for (const j of actifs(s)) if (!m.choix[j] && alea() < 0.2 && (m.parieur === j || m.paires.flat().includes(j))) agir(s, j, { type: "choisir", manche: m.numero, valeur: m.parieur === j ? "un-vol" : alea() < 0.4 ? "vol" : "partage" }, t);
    }
    if (v && v.n !== n0) {
      n0 = v.n;
      vagues.push({ t, plis: structuredClone(v.plis) });
      for (const p of v.plis) if (!lettres.includes(`${p.id}:${p.siege}`)) { lettres.push(`${p.id}:${p.siege}`); compte.set(p.siege, (compte.get(p.siege) ?? 0) + 1); }
    }
    if (v && t >= v.debut) {
      expect(e.etape).toBe("libre");
      for (const j of actifs(s)) {
        if (!(eveil.get(j) ?? 1) || !v.table.includes(j)) continue;
        if (!v.ouvertes[j]) { if (t <= v.fin && alea() < 0.1) agir(s, j, { type: "decacheter", vague: v.n }, t); }
        else if (!v.choix[j] && alea() < 0.08) agir(s, j, { type: "sceller", vague: v.n, valeur: alea() < 0.5 ? "A" : "B" }, t);
      }
    }
    if (e.minuit.gele === null && e.etape === "libre") for (const m of [...e.courrier.missions]) {
      if (m.reste === null && alea() < 1 / 900) agir(s, m.siege, { type: "mission" }, t);
      else if (m.reste !== null && alea() < 1 / 60) agir(s, m.x!, { type: "temoin", mission: m.id, oui: alea() < 0.7 }, t);
    }
    if (e.minuit.etat === "vote") for (const j of actifs(s)) if (alea() < 0.1) agir(s, j, { type: "voter", valeur: alea() < 0.5 ? "A" : "B" }, t);
    // Entre 23 h 59 et la fin des vœux, rien d'autre n'avance.
    if (t > MINUIT - 59_000 && t < MINUIT + VOEUX) { expect(e.minuit.gele).not.toBeNull(); expect(v).toBeNull(); voeux++; }
    if (pas % 60 === 0) for (const j of s.joueurs) expect(total(s, j.siege)).toBeGreaterThanOrEqual(0);
  }
  return { s, vagues, lettres, compte, voeux, jeux };
}

describe.each([10, 13, 15])("une nuit entière à %i joueurs", (n) => {
  test("20 soirées de 20 h à 1 h 30", () => {
    for (let g = 0; g < 20; g++) {
      const { s, vagues, lettres, compte, voeux } = nuit(n, `nuit${n}-${g}`);
      const textes = lettres.map((l) => l.split(":")[0]);
      expect(new Set(textes).size).toBe(textes.length);
      expect(voeux).toBeGreaterThan(60);
      expect(s.etat.manches.length).toBeGreaterThanOrEqual(4);
      expect(s.etat.vote).not.toBeNull();
      // Par tours : personne n'a deux lettres d'avance sur un autre, hors retardataire et partant.
      const parts = actifs(s).filter((j) => j <= n).map((j) => compte.get(j) ?? 0);
      expect(Math.min(...parts)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(2);
      expect(compte.get(n + 1) ?? 0).toBeGreaterThanOrEqual(1);
      for (let i = 1; i < vagues.length; i++) expect(vagues[i].t - vagues[i - 1].t).toBeGreaterThanOrEqual(5 * MIN - 1000);
      for (const v of vagues) expect(v.plis.length).toBeLessThanOrEqual(2);
      // Une seule perte par personne.
      for (const j of s.joueurs) expect(s.points.filter((l) => l.siege === j.siege && l.motif === LETTRE && l.points < 0).length).toBeLessThanOrEqual(1);
      expect(coeursPurs(s).length).toBeGreaterThanOrEqual(0);
    }
  });
});

test("après un jeu, le courrier attend au moins une minute", () => {
  const s = soiree(8);
  s.etat.courrier.prochaine = 10_000;
  agir(s, 1, { type: "lancer", jeu: "pov" }, H20 + 5000);
  const retour = jusqua(s, (x) => x.etat.etape === "libre");
  expect(echeance(s.etat)).toBe(retour + RETOUR);
});

test("paquet épuisé : plus de vague, et rejouer n'y remet aucun texte déjà lu", () => {
  const s = classee();
  s.etat.courrier.vus = ENVELOPPES.map((l) => l.id);
  expect(() => agir(s, 1, { type: "enveloppe" }, H20)).toThrow(Refus);
  expect(s.etat.courrier.prochaine).toBeNull();
  agir(s, 1, { type: "clore" }, H20);
  jusqua(s, (x) => x.etat.etape === "podium" && x.etat.ouvert);
  agir(s, 1, { type: "rejouer" }, H20 + MIN);
  expect(s.etat.courrier.vus).toHaveLength(30);
});

test("les annonces nomment les bonnes personnes", () => {
  expect(annonceDe("E04", "A", { D: "Léa", C: "", X: "Tom", Y: "" }, false).titre).toBe("Léa a pris 2 points à Tom.");
  expect(annonceDe("E04", "A", { D: "Léa M.", C: "", X: "Léa B.", Y: "" }, false).titre).toBe("Léa M. a pris 2 points à Léa B.");
});
