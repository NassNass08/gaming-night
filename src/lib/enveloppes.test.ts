import { describe, expect, test } from "vitest";
import { AMBIANCE, annonceDe, annoncePacte, decrirePacte, enveloppe, ENVELOPPES, ligneDePacte, tailleDe, TEMOIN, type Cible, type Lettre } from "./contenu";
import { appliquer, CIBLES, CONDITIONS, distribuer, DUREE_ANNONCE, essaisDe, fermer, LECTURE, lettresRestantes, OUVERTURE, PACTE, payerDifferes, perdable, PREVENIR, REPONSE, RETOUR } from "./enveloppes";
import { actifs, agir as agirVraiment, avancer, coeursPurs, completer, DUREES, echeance, etatInitial, GRACE, instant, LETTRE, mancheEnCours, MINUIT, Refus, SOUS_PLI, sousPli, tempsLibre, total, VOEUX, VOTE, type AB, type Action, type Pli, type Soiree } from "./moteur";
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
  s.etat.courrier.vague = { n: 1, debut: t, fin: t + OUVERTURE, plis: [pli], table: actifs(s), ouvertes: { [pli.siege]: t }, choix: { [pli.siege]: choix }, suspens: [] };
  return fermer(s, t);
}
const SOLO = ENVELOPPES.filter((l) => tailleDe(l) === 1);
const PACTES = ENVELOPPES.filter((l) => l.groupe);
/** Une lettre liée pour ces sièges, comme si la vague venait de s'ouvrir. */
function lier(s: Soiree, id: string, sieges: number[], x: number | null = null, y: number | null = null, t = H20 + 1000) {
  const l = enveloppe(id);
  const plis = sieges.map((siege, i): Pli => ({ id, siege, x, y, ...(l.duel ? { camp: i ? "B" : "A" } : {}), ...(l.equipe?.saboteur && !i ? { saboteur: true } : {}) }));
  s.etat.courrier.n = 1;
  s.etat.courrier.vague = { n: 1, debut: t, fin: t + OUVERTURE, plis, table: actifs(s), ouvertes: {}, choix: {}, suspens: [] };
  s.etat.courrier.mode = "pause";
  return t;
}
/** Tout le monde ouvre et scelle ; `voix` : le choix de chacun, B sinon. */
function sceller(s: Soiree, t: number, voix: Partial<Record<number, AB>> = {}) {
  for (const j of actifs(s)) { agir(s, j, { type: "decacheter", vague: 1 }, t); agir(s, j, { type: "sceller", vague: 1, valeur: voix[j] ?? "B" }, t + 100); }
}
const gagnes = (s: Soiree) => actifs(s).map((j) => s.points.filter((l) => l.siege === j && l.motif !== "Correction").reduce((a, l) => a + l.points, 0));

test("le contenu est entier : 76 lettres, et chacune a de quoi se jouer", () => {
  const nombre = (type: string) => ENVELOPPES.filter((l) => l.type === type).length;
  expect([ENVELOPPES.length, nombre("mission"), nombre("dilemme"), nombre("trahison"), nombre("groupe"), nombre("equipe"), nombre("duel")]).toEqual([76, 38, 13, 5, 9, 5, 6]);
  for (const l of ENVELOPPES) {
    if (l.condition && !l.groupe) expect(CONDITIONS[l.condition], l.condition).toBeTypeOf("function");
    for (const o of [l.A, l.B]) {
      for (const e of [...o.effets, ...(o.hasard?.effets ?? []), ...(o.differe?.effets ?? []), ...(o.mission?.reussite ?? [])]) expect(CIBLES[e.cible], e.cible).toBeTypeOf("function");
      if (o.mission) expect(TEMOIN[l.id], l.id).toBeTruthy();
    }
    if (l.equipe) expect(TEMOIN[l.id], l.id).toBeTruthy();
  }
  expect(new Set(AMBIANCE).size).toBe(30);
  expect(lettresRestantes([])).toBe(81);
});

test("les conditions", () => {
  const s = classee();
  const ok = (c: string, j: number, t = H20) => CONDITIONS[c](s, j, t);
  expect([ok("moi n'est pas premier", 1), ok("moi n'est pas premier", 2)]).toEqual([false, true]);
  expect([ok("moi n'est pas dernier", 8), ok("moi n'est pas dernier", 7)]).toEqual([false, true]);
  expect([5, 6, 7, 8].map((j) => ok("moi n'est pas dans les trois derniers", j))).toEqual([true, false, false, false]);
  expect([3, 4].map((j) => ok("moi n'est pas dans les trois premiers", j))).toEqual([false, true]);
  s.etat.courrier.pertes = [{ siege: 2, points: 1, par: [3] }];
  expect([1, 2].map((j) => ok("moi a perdu des points par une enveloppe", j))).toEqual([false, true]);
  expect([ok("avant 23 h 30", 1, MINUIT - 31 * MIN), ok("avant 23 h 30", 1, MINUIT - 30 * MIN)]).toEqual([true, false]);
  // Tous à égalité : tout le monde est premier et dernier.
  const egaux = classee([]);
  expect(CONDITIONS["moi n'est pas premier"](egaux, 3, H20) || CONDITIONS["moi n'est pas dernier"](egaux, 3, H20)).toBe(false);
});

describe("chaque lettre pour une personne, pour J4, avec J5 et J6 dans le texte", () => {
  const vises: Record<Exclude<Cible, "hasard">, number[]> = { moi: [4], autres: [1, 2, 3, 5, 6, 7, 8], premier: [1], dernier: [8], trois_premiers: [1, 2, 3], trois_derniers: [6, 7, 8], tous: [1, 2, 3, 4, 5, 6, 7, 8], X: [5], Y: [6] };
  test.each(SOLO.flatMap((l) => (["A", "B"] as const).map((c) => [l.id, c] as const)))("%s, %s", (id, c) => {
    const s = classee();
    const pli = { id, siege: 4, x: 5, y: 6 };
    const lettre = enveloppe(id);
    const o = lettre[c];
    const annonces = poser(s, pli, c);
    expect(annonces).toHaveLength(1);
    const dit = annonces[0].titre + annonces[0].detail;
    expect(dit).not.toMatch(/[{}]|undefined/);
    // Le destinataire n'est nommé que si sa lettre le prévoyait.
    expect(dit.includes("J4")).toBe(lettre.revelerSi === c || o.annonceSuspects !== undefined);
    if (o.differe) {
      expect(gagnes(s)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
      expect(payerDifferes(s)).toBe(true);
    }
    if (o.mission) {
      expect(gagnes(s)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
      expect(s.etat.courrier.missions[0].fin).toBe(tempsLibre(s.etat, H20 + 1000) + 20 * MIN);
      expect(s.joueurs.every((j) => vuePour(s, j.siege).temoin === null)).toBe(true);
      agir(s, 4, { type: "mission" }, H20 + 2000);
      const { juge } = s.etat.courrier.missions[0];
      if (lettre.validateur === "temoin") expect(vuePour(s, juge!).temoin!.question).toMatch(/^[^{}]*J4[^{}]*$|^[^{}]*$/);
      else expect([juge, JSON.stringify(vuePour(s, 5).temoin).includes("J4")]).toEqual([5, false]);
      expect(juge).not.toBe(4);
      expect(vuePour(s, juge!).temoin!.question).not.toMatch(/[{}]|undefined/);
      agir(s, juge!, { type: "temoin", mission: id, oui: true }, H20 + 3000);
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

test("les lettres prennent au plus 2 fois et 4 points à quelqu'un, et jamais sous 0", () => {
  const s = classee([10, 1]);
  const voler = (x: number) => appliquer(s, { id: "E04", siege: 3, x, y: null }, enveloppe("E04").A.effets, true);
  voler(2);
  // Le gain du voleur ne change pas.
  expect([total(s, 2), total(s, 3), perdable(s, 2)]).toEqual([0, 2, 3]);
  s.points.push({ siege: 2, points: 9, motif: "Correction" });
  voler(2);
  expect([total(s, 2), perdable(s, 2)]).toEqual([7, 0]);
  voler(2);
  expect(total(s, 2)).toBe(7);
  // La troisième mort du premier : 3 points d'un coup, puis un seul.
  s.etat.courrier.pertes = [{ siege: 1, points: 3, par: [3] }];
  voler(1);
  expect(total(s, 1)).toBe(9);
});

test("« Dis-moi son nom » : le dernier voleur, pour la victime seule", () => {
  const s = classee();
  poser(s, { id: "E31", siege: 6, x: 4, y: null }, "A");
  poser(s, { id: "E31", siege: 7, x: 4, y: null }, "A");
  poser(s, { id: "E35", siege: 4, x: null, y: null }, "A");
  expect(vuePour(s, 4).poche.billets[0].titre).toBe("J7.");
  for (const j of [null, 1, 2, 3, 5, 6, 7, 8]) expect(JSON.stringify([vuePour(s, j).poche, vuePour(s, j).annonce])).not.toContain("J7.");
});

test("deux suspects : les deux noms, dans les deux ordres", () => {
  const dits = new Set<string>();
  for (let g = 0; g < 30; g++) { const s = classee(); s.etat.graine = `s${g}`; dits.add(poser(s, { id: "E32", siege: 4, x: 5, y: 6 }, "A")[0].detail); }
  expect([...dits].sort()).toEqual(["C'est J4 ou J6.", "C'est J6 ou J4."]);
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
  /** La première vague dont les lettres ne sont pas liées. */
  function separees() {
    for (let g = 0; ; g++) { const o = ouverte(8, `sep${g}`); if (o.v.plis.every((p) => tailleDe(enveloppe(p.id)) === 1)) return o; }
  }

  test("la première tombe après 8 min, les suivantes toutes les 6 à 15 min, avec une à cinq lettres", () => {
    const tailles = new Set<number>();
    for (let g = 0; g < 100; g++) {
      const { s, v, t } = ouverte(10, `r${g}`);
      tailles.add(v.plis.length);
      expect(t - PREVENIR - H20).toBe(8 * MIN);
      const attente = s.etat.courrier.prochaine! - 8 * MIN;
      expect(attente).toBeGreaterThanOrEqual(6 * MIN);
      expect(attente).toBeLessThanOrEqual(15 * MIN);
      expect(v.debut).toBe(t);
      expect(new Set(v.plis.map((p) => p.siege)).size).toBe(v.plis.length);
    }
    expect([...tailles].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  test("moins souvent : deux fois moins ; pause : plus rien ; reprise : ça repart", () => {
    for (let g = 0; g < 30; g++) {
      const s = soiree(10, `m${g}`);
      agir(s, 1, { type: "courrier", mode: "rare" }, H20);
      const t = jusqua(s, (x) => vague(x) !== null) - H20;
      expect(t).toBe(16 * MIN);
      expect(s.etat.courrier.prochaine! - t).toBeGreaterThanOrEqual(12 * MIN);
    }
    const s = soiree(10);
    agir(s, 1, { type: "courrier", mode: "pause" }, H20);
    expect(echeance(s.etat)).toBe(MINUIT - 10 * MIN);
    agir(s, 1, { type: "courrier", mode: "normal" }, H20 + 60 * MIN);
    expect(echeance(s.etat)!).toBeLessThanOrEqual(H20 + 75 * MIN);
    expect(() => agir(s, 2, { type: "enveloppe" }, H20)).toThrow(Refus);
  });

  test("une enveloppe maintenant, une seule à la fois", () => {
    const s = soiree(8);
    agir(s, 1, { type: "enveloppe" }, H20 + 1000);
    expect(vague(s)!.debut).toBe(H20 + 1000 + PREVENIR);
    expect(() => agir(s, 1, { type: "enveloppe" }, H20 + 2000)).toThrow(Refus);
  });

  test("45 s pour lire : sans réponse, le sort choisit, que la lettre soit vide ou non", () => {
    const { s, t, v } = ouverte();
    for (const j of actifs(s)) agir(s, j, { type: "decacheter", vague: v.n }, t + 1000);
    expect(echeance(s.etat)).toBe(t + 1000 + LECTURE + GRACE);
    tic(s);
    expect(Object.keys(v.choix)).toHaveLength(8);
    // Un vrai tirage, le même pour tous les écrans ; chacun ne voit que le sien.
    expect(new Set(Object.values(v.choix))).toEqual(new Set(["A", "B"]));
    for (const j of actifs(s)) expect(vuePour(s, j).vague).toMatchObject({ sort: true, monChoix: v.choix[j] });
    expect(vuePour(s, null).vague).toMatchObject({ sort: false, monChoix: null });
    const { choix } = v;
    tic(s);
    expect(vague(s)).toBeNull();
    expect(s.etat.annonce!.textes).toHaveLength(v.plis.length);
    // Seuls les vrais destinataires ont une nouvelle dans leur courrier.
    for (const j of actifs(s)) expect(vuePour(s, j).poche.billets.filter((b) => b.titre === `Le sort a choisi ${choix[j]} pour toi.`)).toHaveLength(Number(v.plis.some((p) => p.siege === j)));
  });

  test("jamais ouverte par un joueur présent : le sort choisit ; si un jeu commence, elle est rangée", () => {
    const { s, t, v } = separees();
    s.joueurs.forEach((j) => (j.vu = t));
    const jeu = structuredClone(s);
    tic(s);
    expect(s.etat.courrier.rangees).toEqual([]);
    for (const p of v.plis) expect(vuePour(s, p.siege).poche.billets.some((b) => /^Le sort a choisi [AB] pour toi\.$/.test(b.titre))).toBe(true);
    agir(jeu, 1, { type: "lancer", jeu: "pov" }, t + 2000);
    jusqua(jeu, (x) => x.etat.etape === "rencontre");
    expect(jeu.etat.courrier.rangees).toHaveLength(v.plis.length);
  });

  test("jamais ouverte : rangée sans pénalité, elle revient à la même personne quand elle est là", () => {
    const { s, t, v } = separees();
    // Téléphones éteints depuis avant la vague.
    s.joueurs.forEach((j) => (j.vu = t - 1));
    expect(avancer(s, echeance(s.etat)!)).toBe(true);
    // Une seule annonce, quel que soit le nombre de lettres.
    expect(s.etat.annonce!.textes).toEqual([{ titre: v.plis.length > 1 ? expect.stringMatching(/lettres sont restées fermées\.$/) : "Une lettre est restée fermée.", detail: "Le facteur repassera." }]);
    expect(s.points).toEqual([]);
    const { rangees } = s.etat.courrier;
    expect(rangees.map((r) => r.id)).toEqual(v.plis.map((p) => p.id));
    // Pas revenu : elle attend. Revenu : elle repart en premier.
    const { siege, id } = rangees[0];
    // Jamais deux vagues de suite pour la même personne.
    s.joueurs.forEach((j) => (j.vu = t + 9 * MIN));
    expect(distribuer(structuredClone(s), t + 10 * MIN, 5).map((p) => p.siege)).not.toContain(siege);
    s.etat.courrier.derniers = [];
    s.joueurs.forEach((j) => (j.vu = t + 10 * MIN));
    s.joueurs.find((j) => j.siege === siege)!.vu = t;
    const sans = structuredClone(s);
    expect(distribuer(sans, t + 10 * MIN, 2).map((p) => p.siege)).not.toContain(siege);
    s.joueurs.find((j) => j.siege === siege)!.vu = t + 9 * MIN;
    expect(distribuer(s, t + 10 * MIN, 2).find((p) => p.siege === siege)).toMatchObject({ siege, id });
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
    const { s, t, v } = separees();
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
    agir(s, 5, { type: "temoin", mission: "E13", oui: true }, H20 + 10 * MIN);
    expect(sousPli(s, 4)).toBe(3);
  });
  test("refusée : 0 point, et elle est perdue", () => {
    const s = avec();
    agir(s, 4, { type: "mission" }, H20 + 5 * MIN);
    agir(s, 5, { type: "temoin", mission: "E13", oui: false }, H20 + 6 * MIN);
    expect([sousPli(s, 4), s.etat.courrier.missions]).toEqual([0, []]);
    expect(vuePour(s, 4).poche.billets[0].titre).toBe("Mission ratée.");
  });
  test("un témoin tiré au sort, qui passe la main s'il dort 2 min ; jamais le joueur lui-même", () => {
    for (let g = 0; g < 30; g++) {
      const s = classee();
      s.etat.graine = `t${g}`;
      s.etat.courrier.mode = "pause";
      poser(s, { id: "E44", siege: 4, x: null, y: null }, "A");
      expect(s.joueurs.every((j) => !vuePour(s, j.siege).temoin)).toBe(true);
      agir(s, 4, { type: "mission" }, H20 + 5 * MIN);
      const { juge } = s.etat.courrier.missions[0];
      expect(juge).not.toBe(4);
      expect(vuePour(s, 4).poche.mission!.temoin).toBe(`J${juge}`);
      expect(tic(s)).toBe(H20 + 5 * MIN + REPONSE);
      expect([4, juge]).not.toContain(s.etat.courrier.missions[0].juge);
      agir(s, juge!, { type: "temoin", mission: "E44", oui: true }, H20 + 8 * MIN);
      expect(sousPli(s, 4)).toBe(0);
    }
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
    for (let g = 0; g < 100; g++) {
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
  const familles = new Set<string>();
  for (let g = 0; g < 400; g++) {
    const s = classee([10, 9, 8, 7, 6, 5, 4, 3]);
    s.etat.graine = `f${g}`;
    agir(s, 1, { type: "enveloppe" }, H20 + 1000);
    s.etat.courrier.mode = "pause";
    const v = vague(s)!;
    const vrai = v.plis[0];
    const l = enveloppe(vrai.id);
    const faux = actifs(s).find((j) => ![vrai.x, vrai.y, ...v.plis.map((p) => p.siege)].includes(j) && (!l.condition || l.groupe || CONDITIONS[l.condition](s, j, H20)));
    // Le hasard peut tomber sur l'un des deux : le tirage change, pas le secret.
    if (!faux || vrai.id === "E30") continue;
    familles.add(l.type);
    // Les choix qui nomment quelqu'un sont prévus par la lettre : on prend l'autre.
    const valeur = l.groupe || l.revelerSi === "A" || l.A.annonceSuspects ? "B" : "A";
    for (const j of actifs(s)) { agir(s, j, { type: "decacheter", vague: v.n }, v.debut); agir(s, j, { type: "sceller", vague: v.n, valeur: j === vrai.siege || j === faux || l.groupe ? valeur : "B" }, v.debut + 1); }
    const s2 = structuredClone(s);
    vague(s2)!.plis[0].siege = faux;
    const temoins = [null, ...actifs(s).filter((j) => ![faux, ...v.plis.map((p) => p.siege)].includes(j))];
    // Jusqu'au dénouement des pactes, des équipes et des duels.
    for (let i = 0; i < 8; i++) {
      for (const j of temoins) { expect(vuePour(s2, j), `${vrai.id} vu par ${j}, étape ${i}`).toEqual(vuePour(s, j)); compares++; }
      const t = echeance(s.etat)!;
      expect(echeance(s2.etat)).toBe(t);
      if (t > H20 + 60 * MIN) break;
      for (const x of [s, s2]) avancer(x, t);
    }
  }
  expect([...familles].sort()).toEqual(["dilemme", "duel", "equipe", "groupe", "mission", "trahison"]);
  expect(compares).toBeGreaterThan(5000);
});

describe("les pactes", () => {
  test.each(PACTES.flatMap((l) => Array.from({ length: l.groupe!.taille + 1 }, (_, n) => [l.id, n] as const)))("%s avec %i traîtres suit son barème", (id, n) => {
    const s = classee();
    const l = enveloppe(id);
    const sieges = [2, 3, 4, 5, 6].slice(0, l.groupe!.taille);
    const x = JSON.stringify(l).includes("{X}") ? 8 : l.cible ? 1 : null;
    const t = lier(s, id, sieges, x);
    sceller(s, t, Object.fromEntries(sieges.map((j, i) => [j, i < n ? "A" : "B"])));
    tic(s);
    // Tout le monde a répondu : le résultat tombe tout de suite.
    expect(tic(s)).toBe(t + 1300);
    const [cle, ligne] = ligneDePacte(id, n);
    expect(cle === String(n) || (cle.endsWith("+") && n >= parseInt(cle))).toBe(true);
    expect(sieges.map((j) => sousPli(s, j))).toEqual(sieges.map((_, i) => (i < n ? ligne.traitre : ligne.loyal)));
    expect(x === null ? 0 : total(s, x) - (x === 1 ? 10 : 3)).toBe(ligne.cible ?? 0);
    const dit = JSON.stringify(s.etat.annonce!.textes);
    expect(dit).not.toMatch(/[{]\w[}]|undefined/);
    // Seuls les noms prévus par la lettre sortent.
    const nommes = ligne.reveler === "tous" ? sieges : ligne.reveler === "loyaux" ? sieges.slice(n) : [];
    expect(sieges.filter((j) => dit.includes(`J${j}`))).toEqual(nommes);
    if (ligne.reveler === "loyaux_a_X") expect(vuePour(s, x).poche.billets[0].detail).toBe("J3 et J4 en faisaient partie.");
    expect(s.etat.courrier.pactes).toEqual([]);
  });

  test("on peut aller négocier : 5 min depuis l'arrivée, sans que les autres le voient", () => {
    const s = classee();
    const t = lier(s, "G01", [2, 3]);
    for (const j of actifs(s)) agir(s, j, { type: "decacheter", vague: 1 }, t);
    for (const j of actifs(s)) if (j > 3) agir(s, j, { type: "sceller", vague: 1, valeur: "A" }, t + 100);
    agir(s, 2, { type: "sceller", vague: 1, valeur: "A" }, t + 100);
    tic(s);
    // Lecture finie : pour tous les autres, J3 a répondu.
    expect(vuePour(s, 5).vague!.repondu).toHaveLength(8);
    expect([vuePour(s, 3).vague!.suspens, vuePour(s, 5).vague!.suspens]).toEqual([true, false]);
    tic(s);
    expect(vague(s)).toBeNull();
    expect([vuePour(s, 2).poche.pacte, vuePour(s, 5).poche.pacte]).toEqual([null, null]);
    expect(vuePour(s, 3).poche.pacte).toMatchObject({ id: "G01", fin: t + PACTE });
    expect(() => agir(s, 5, { type: "trancher", pacte: "G01", valeur: "A" }, t + 60_000)).toThrow(Refus);
    tic(s);
    const s2 = structuredClone(s);
    agir(s, 3, { type: "trancher", pacte: "G01", valeur: "A" }, t + 90_000);
    agir(s, 3, { type: "trancher", pacte: "G01", valeur: "B" }, t + 90_001);
    expect(tic(s)).toBe(t + 90_000);
    expect([sousPli(s, 2), sousPli(s, 3)]).toEqual([0, 0]);
    // Présent sans réponse : le sort choisit, à parts égales, et il l'apprend.
    const tires = { A: 0, B: 0 };
    for (let g = 0; g < 40; g++) {
      const s3 = structuredClone(s2);
      s3.etat.graine = `sort${g}`;
      tic(s3);
      const c = (["A", "B"] as const).find((k) => vuePour(s3, 3).poche.billets.some((b) => b.titre === `Le sort a choisi ${k} pour toi.`))!;
      expect([sousPli(s3, 2), sousPli(s3, 3)]).toEqual(c === "A" ? [0, 0] : [5, 0]);
      expect(vuePour(s3, 2).poche.billets.some((b) => b.titre.includes("sort"))).toBe(false);
      tires[c]++;
    }
    expect(Math.min(tires.A, tires.B)).toBeGreaterThan(8);
    // Téléphone éteint : loyal.
    s2.joueurs.find((j) => j.siege === 3)!.vu = t - 1;
    expect(echeance(s2.etat)).toBe(t + PACTE);
    expect(avancer(s2, t + PACTE)).toBe(true);
    expect([sousPli(s2, 2), sousPli(s2, 3)]).toEqual([5, 0]);
  });

  test("un jeu gèle le pacte ; un membre qui s'en va compte comme loyal ; fermer la soirée le dénoue", () => {
    const s = classee();
    const t = lier(s, "G02", [2, 3, 4]);
    jusqua(s, (x) => !vague(x) && !x.etat.annonce);
    const t1 = t + OUVERTURE + DUREE_ANNONCE;
    expect(s.etat.courrier.rangees).toEqual([]);
    agir(s, 1, { type: "lancer", jeu: "pov" }, t1);
    expect(() => agir(s, 3, { type: "trancher", pacte: "G02", valeur: "A" }, t1 + 10)).toThrow(Refus);
    const retour = jusqua(s, (x) => x.etat.etape === "libre");
    agir(s, 3, { type: "trancher", pacte: "G02", valeur: "A" }, retour);
    agir(s, 1, { type: "retirer", siege: 4 }, retour);
    expect(vuePour(s, 2).poche.pacte!.fin! - retour).toBe(t + PACTE - t1);
    agir(s, 1, { type: "clore" }, retour + 10);
    expect([sousPli(s, 2), sousPli(s, 3), sousPli(s, 4)]).toEqual([0, 6, 0]);
  });

  test("chaque issue a son annonce, et l'effet se lit sans dire qui trahit", () => {
    for (const l of PACTES) {
      for (const cle of Object.keys(l.groupe!.bareme)) expect(annoncePacte(l.id, cle, { N: "Léa B.", X: "Tom" }).titre).toMatch(/\.$/);
      for (const c of ["A", "B"] as const) expect(decrirePacte(l, c)).not.toMatch(/undefined|traître/);
    }
    expect(decrirePacte(enveloppe("G06"), "A").replaceAll("\u00a0", " ")).toBe("Seul : +5. À deux : +2. Sinon 0");
    expect(decrirePacte(enveloppe("G01"), "B").replaceAll("\u00a0", " ")).toBe("0 A : +3. Sinon 0");
  });
});

describe("les équipes", () => {
  const lancer = (id: string) => { const s = classee(); const n = tailleDe(enveloppe(id)); const t = lier(s, id, [2, 3, 4, 5, 6].slice(0, n), id === "Q02" ? 8 : null); sceller(s, t); tic(s); tic(s); return { s, n, t: t + 9000 }; };
  test.each(ENVELOPPES.filter((l) => l.equipe).map((l) => l.id))("%s : réussie, ou ratée au bout de 15 min", (id) => {
    const l = enveloppe(id);
    for (const reussie of [true, false]) {
      const { s, n, t } = lancer(id);
      const sab = l.equipe!.saboteur ? 2 : null;
      expect(s.etat.courrier.missions[0]).toMatchObject({ genre: "equipe", saboteur: sab });
      // Le saboteur est seul à le savoir.
      expect(actifs(s).filter((j) => /c'est toi qui les sabotes/i.test(JSON.stringify(vuePour(s, j))))).toEqual(sab ? [2] : []);
      if (reussie) {
        // S'il déclare trop tôt, il ne se passe rien.
        if (sab) { agir(s, 2, { type: "mission" }, t); expect(s.etat.courrier.missions[0].juge).toBeNull(); }
        agir(s, 3, { type: "mission" }, t);
        const { juge } = s.etat.courrier.missions[0];
        expect(juge === 1 || juge! > n + 1).toBe(true);
        agir(s, juge!, { type: "temoin", mission: id, oui: true }, t + 1000);
      } else jusqua(s, (x) => !x.etat.courrier.missions.length);
      const recus = Array.from({ length: n }, (_, i) => sousPli(s, i + 2));
      expect(recus).toEqual(recus.map((_, i) => (sab === i + 2 ? (reussie ? 0 : 5) : reussie ? 3 : 0)));
      expect(JSON.stringify(s.etat.annonce!.textes)).not.toMatch(/J[2-6]|[{]\w/);
    }
  });
  test("un membre s'en va : l'équipe continue, jusqu'à deux", () => {
    const { s, t } = lancer("Q01");
    agir(s, 1, { type: "retirer", siege: 2 }, t);
    expect(s.etat.courrier.missions[0].sieges).toEqual([3, 4]);
    agir(s, 1, { type: "retirer", siege: 3 }, t);
    expect(s.etat.courrier.missions).toEqual([]);
  });
});

describe("les duels", () => {
  function duel(id = "D06") { const s = classee(); const t = lier(s, id, [2, 3], 5, id === "D06" ? 6 : null); sceller(s, t); tic(s); tic(s); return s; }
  test.each(ENVELOPPES.filter((l) => l.duel).map((l) => l.id))("%s : la question tombe après 10 min, et X tranche", (id) => {
    for (const oui of [true, false]) {
      const s = duel(id);
      expect(vuePour(s, 5).temoin).toBeNull();
      expect(vuePour(s, 2).poche.mission!.texte).not.toBe(vuePour(s, 3).poche.mission!.texte);
      // Chacun sait qu'il a un adversaire, pas lequel.
      expect(JSON.stringify(vuePour(s, 2).poche)).not.toContain("J3");
      expect(() => agir(s, 2, { type: "mission" }, H20 + 5 * MIN)).toThrow(Refus);
      const t = tic(s);
      expect(t).toBe(H20 + 2300 + 10 * MIN);
      expect(vuePour(s, 5).temoin!.question).not.toMatch(/[{}]|undefined/);
      agir(s, 5, { type: "temoin", mission: id, oui }, t + 1000);
      expect([sousPli(s, 2), sousPli(s, 3)]).toEqual(oui ? [4, 0] : [0, 4]);
    }
  });
  test("sans réponse en 2 min : personne", () => {
    const s = duel();
    const t = tic(s);
    expect(tic(s)).toBe(t + REPONSE);
    expect([sousPli(s, 2), sousPli(s, 3), s.etat.courrier.missions]).toEqual([0, 0, []]);
    expect(vuePour(s, 5).temoin).toBeNull();
  });
});

describe("démasquer", () => {
  const T = H20 + 5 * MIN;
  const mission = (id = "E13") => { const s = classee(); poser(s, { id, siege: 4, x: 5, y: null }, "A"); return s; };
  test("juste : mission perdue, 2 points, essai gardé ; un seul essai par personne", () => {
    const s = mission();
    agir(s, 2, { type: "accuser", siege: 4 }, T);
    expect([sousPli(s, 2), s.etat.courrier.missions, essaisDe(s.etat, 2)]).toEqual([2, [], 3]);
    expect(vuePour(s, 2).demasquer).toEqual({ essais: 3, faites: [{ siege: 4, issue: "juste" }] });
    expect(vuePour(s, 4).poche.billets[0].titre).toBe("J2 t'a démasqué.");
    // Personne d'autre n'en sait rien.
    for (const j of [null, 1, 3, 5, 6, 7, 8]) expect([vuePour(s, j).demasquer.faites, vuePour(s, j).poche.billets, vuePour(s, j).annonce]).toEqual([[], [], null]);
    expect(() => agir(s, 2, { type: "accuser", siege: 4 }, T)).toThrow(Refus);
    expect(() => agir(s, 4, { type: "mission" }, T)).toThrow(Refus);
  });
  test("faux : l'essai est perdu, l'accusé gagne 1 point ; trois essais pour la soirée", () => {
    const s = mission();
    for (const j of [5, 6, 7]) agir(s, 2, { type: "accuser", siege: j }, T);
    expect([5, 6, 7].map((j) => sousPli(s, j))).toEqual([1, 1, 1]);
    expect(essaisDe(s.etat, 2)).toBe(0);
    expect(() => agir(s, 2, { type: "accuser", siege: 4 }, T)).toThrow(Refus);
    expect(() => agir(s, 3, { type: "accuser", siege: 3 }, T)).toThrow(Refus);
  });
  test("au grand jour : essai rendu, aucun point, la mission continue", () => {
    const s = mission("E47");
    agir(s, 2, { type: "accuser", siege: 4 }, T);
    expect([essaisDe(s.etat, 2), sousPli(s, 2), sousPli(s, 4), s.etat.courrier.missions.length]).toEqual([3, 0, 0, 1]);
  });
  test("la réussite arrivée la première l'emporte ; pas d'accusation pendant un jeu", () => {
    const s = mission();
    agir(s, 4, { type: "mission" }, T);
    agir(s, 5, { type: "accuser", siege: 4 }, T);
    expect([sousPli(s, 5), sousPli(s, 4), s.etat.courrier.missions.length]).toEqual([0, 1, 1]);
    agir(s, 1, { type: "lancer", jeu: "pov" }, T);
    expect(() => agir(s, 6, { type: "accuser", siege: 4 }, T + 1)).toThrow("Le courrier attend");
  });
  test("une équipe ou un duel ne se démasque pas", () => {
    const s = classee();
    sceller(s, lier(s, "D01", [2, 3], 5));
    tic(s);
    agir(s, 6, { type: "accuser", siege: 2 }, T);
    expect([essaisDe(s.etat, 6), sousPli(s, 2)]).toEqual([2, 1]);
  });
});

test("un lieu fermé par l'hôte ne sert plus", () => {
  const tirees = new Set<string | undefined>();
  for (let g = 0; g < 150; g++) {
    const s = soiree(12, `lieu${g}`);
    for (const lieu of ["etage", "cuisine", "couloir"] as const) agir(s, 1, { type: "lieu", lieu, ouvert: false }, H20);
    agir(s, 1, { type: "lieu", lieu: "couloir", ouvert: true }, H20);
    for (const p of distribuer(s, H20, 5)) tirees.add(enveloppe(p.id).lieu);
  }
  expect(tirees.has("etage") || tirees.has("cuisine")).toBe(false);
  expect(tirees.has("canape")).toBe(true);
});

test("une soirée commencée avec la version 1 continue", () => {
  const s = soiree(8);
  const { n, prochaine } = s.etat.courrier;
  const ancien = { ...s.etat, courrier: { mode: "rare", n, prochaine, vus: ["E01"], servis: [1], connus: [1], perdants: [], rangees: [], vague: null, missions: [{ id: "E13", siege: 4, x: 5, y: null, fin: 9e6, reste: null, refusee: false }], differes: [{ id: "E09", siege: 3, x: null, y: null, choix: "B" }], record: 3 } };
  s.etat = completer(ancien as unknown as Soiree["etat"]);
  expect(s.etat.courrier).toMatchObject({ mode: "rare", prochaine, vus: ["E01"], recus: {}, missions: [], record: 3 });
  tic(s);
  expect(vague(s)!.plis.length).toBeGreaterThan(0);
});

test("une trahison ressert une fois, avec d'autres prénoms ; les autres textes, jamais", () => {
  for (let g = 0; g < 40; g++) {
    const s = classee();
    s.etat.graine = `tr${g}`;
    const lettres: Pli[] = [];
    // Seules les trahisons restent.
    s.etat.courrier.vus = ENVELOPPES.filter((l) => l.type !== "trahison").map((l) => l.id);
    for (let i = 0; i < 12; i++) { s.etat.courrier.n++; lettres.push(...distribuer(s, H20, 2)); }
    for (const l of ENVELOPPES.filter((x: Lettre) => x.type === "trahison")) {
      const noms = lettres.filter((p) => p.id === l.id).flatMap((p) => [p.siege, p.x, p.y].filter((j) => j !== null));
      expect(lettres.filter((p) => p.id === l.id).length).toBeLessThanOrEqual(2);
      expect(new Set(noms).size).toBe(noms.length);
    }
  }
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
    if (e.minuit.gele === null && e.etape === "libre") {
      for (const m of [...e.courrier.missions]) {
        if (m.juge !== null) { if (alea() < 1 / 60) agir(s, m.juge, { type: "temoin", mission: m.id, oui: alea() < 0.7 }, t); }
        else if (m.genre !== "duel" && alea() < 1 / 900) agir(s, m.sieges[0], { type: "mission" }, t);
      }
      for (const p of [...e.courrier.pactes]) for (const j of p.sieges) if (actifs(s).includes(j) && alea() < 1 / 120) agir(s, j, { type: "trancher", pacte: p.id, valeur: alea() < 0.4 ? "A" : "B" }, t);
      const [par, sur] = [1, 1].map(() => actifs(s)[Math.floor(alea() * actifs(s).length)]);
      if (alea() < 1 / 600 && par !== sur && essaisDe(e, par) > 0 && !e.courrier.accusations.some((a) => a.par === par && a.sur === sur)) agir(s, par, { type: "accuser", siege: sur }, t);
      // Une seule mission par personne, équipes et duels compris ; X n'est visé que par un duel.
      const pris = e.courrier.missions.flatMap((m) => m.sieges);
      expect(new Set(pris).size).toBe(pris.length);
      const vises = e.courrier.missions.filter((m) => m.genre === "duel").map((m) => m.x);
      expect(new Set(vises).size).toBe(vises.length);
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
      // Une lettre liée, une trahison deux fois : le reste ne sert qu'une fois.
      for (const l of ENVELOPPES) expect(lettres.filter((x) => x.startsWith(`${l.id}:`)).length).toBeLessThanOrEqual(l.type === "trahison" ? 2 : tailleDe(l));
      for (const { plis } of vagues) for (const p of plis) for (const cite of [p.x, p.y]) expect(plis.filter((q) => q.id === p.id).map((q) => q.siege)).not.toContain(cite);
      expect(voeux).toBeGreaterThan(60);
      expect(s.etat.manches.length).toBeGreaterThanOrEqual(4);
      expect(s.etat.vote).not.toBeNull();
      // Par tours : personne n'a deux lettres d'avance sur un autre, hors retardataire et partant.
      const parts = actifs(s).filter((j) => j <= n).map((j) => compte.get(j) ?? 0);
      expect(Math.min(...parts)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(2);
      expect(compte.get(n + 1) ?? 0).toBeGreaterThanOrEqual(1);
      for (let i = 1; i < vagues.length; i++) expect(vagues[i].t - vagues[i - 1].t).toBeGreaterThanOrEqual(6 * MIN - 1000);
      for (let i = 1; i < vagues.length; i++) expect(vagues[i].plis.filter((p) => vagues[i - 1].plis.some((q) => q.siege === p.siege))).toEqual([]);
      for (const v of vagues) expect(v.plis.length).toBeLessThanOrEqual(5);
      // Deux pertes et 4 points au plus par personne.
      for (const j of s.joueurs) {
        const pertes = s.points.filter((l) => l.siege === j.siege && l.motif === LETTRE && l.points < 0);
        expect(pertes.length).toBeLessThanOrEqual(2);
        expect(pertes.reduce((x, l) => x - l.points, 0)).toBeLessThanOrEqual(4);
      }
      expect(coeursPurs(s).length).toBeGreaterThanOrEqual(0);
    }
  }, 30_000);
});

test("après un jeu, le courrier attend au moins deux minutes", () => {
  const s = soiree(8);
  s.etat.courrier.prochaine = 10_000;
  agir(s, 1, { type: "lancer", jeu: "pov" }, H20 + 5000);
  const retour = jusqua(s, (x) => x.etat.etape === "libre");
  expect([echeance(s.etat), RETOUR]).toEqual([retour + 2 * MIN, 2 * MIN]);
});

test("paquet épuisé : plus de vague, et rejouer n'y remet aucun texte déjà lu", () => {
  const s = classee();
  s.etat.courrier.vus = ENVELOPPES.flatMap((l) => (l.type === "trahison" ? [l.id, l.id] : [l.id]));
  expect(() => agir(structuredClone(s), 1, { type: "enveloppe" }, H20)).toThrow(Refus);
  expect(tic(s)).toBe(H20 + 8 * MIN);
  expect(s.etat.courrier.prochaine).toBeNull();
  agir(s, 1, { type: "clore" }, H20);
  jusqua(s, (x) => x.etat.etape === "podium" && x.etat.ouvert);
  agir(s, 1, { type: "rejouer" }, H20 + MIN);
  expect(s.etat.courrier.vus).toHaveLength(81);
});

test("les annonces nomment les bonnes personnes", () => {
  expect(annonceDe("E04", "A", { D: "Léa", C: "", X: "Tom", Y: "" }, false).titre).toBe("Léa a pris 2 points à Tom.");
  expect(annonceDe("E04", "A", { D: "Léa M.", C: "", X: "Léa B.", Y: "" }, false).titre).toBe("Léa M. a pris 2 points à Léa B.");
});

describe("l'heure de fin", () => {
  test("passé l'heure, plus de vague, même envoyée à la main ; ce qui est parti se termine, et on peut prolonger", () => {
    const s = soiree(8, "fin", MINUIT + 30 * MIN);
    s.etat.minuit = { ...s.etat.minuit, heure: null, etat: "passe" };
    agir(s, 1, { type: "arret", heure: 1 }, MINUIT + 30 * MIN);
    expect([vuePour(s, 1).courrier!.arret, vuePour(s, 2).courrier]).toEqual([1, null]);
    const departs: number[] = [];
    for (let n = 0; echeance(s.etat) !== null; ) { const t = tic(s); if (vague(s) && s.etat.courrier.n !== n) { n = s.etat.courrier.n; departs.push(t); } }
    expect(departs.length).toBeGreaterThan(0);
    expect(Math.max(...departs)).toBeLessThan(MINUIT + 60 * MIN);
    expect([vague(s), s.etat.annonce, s.etat.courrier.missions, s.etat.courrier.pactes]).toEqual([null, null, [], []]);
    expect(() => agir(s, 1, { type: "enveloppe" }, MINUIT + 90 * MIN)).toThrow("Le facteur a fini sa nuit.");
    // Prolonger ne fait pas tomber une vague à l'instant.
    agir(s, 1, { type: "arret", heure: null }, MINUIT + 90 * MIN);
    expect(echeance(s.etat)).toBeGreaterThanOrEqual(MINUIT + 96 * MIN - 1000);
  });
  test("à l'heure pile, plus rien ne part ; minuit et les autres jeux ne changent pas", () => {
    const s = soiree(8);
    const avant = echeance(s.etat);
    agir(s, 1, { type: "arret", heure: 1 }, H20);
    expect(echeance(s.etat)).toBe(avant);
    s.etat.courrier.mode = "pause";
    jusqua(s, (x) => x.etat.minuit.etat === "passe" && !x.etat.annonce);
    s.etat.courrier.mode = "normal";
    s.etat.courrier.prochaine = tempsLibre(s.etat, MINUIT + 60 * MIN);
    expect(echeance(s.etat)).toBeNull();
    agir(s, 1, { type: "lancer", jeu: "pov" }, MINUIT + 61 * MIN);
    expect(s.etat.etape).toBe("rencontre");
  });
  test("une soirée ouverte avant ce réglage n'a pas de fin", () => {
    const s = soiree(8);
    const { arret, ...ancien } = s.etat.courrier;
    expect([arret, completer({ ...s.etat, courrier: ancien as typeof s.etat.courrier }).courrier]).toEqual([null, s.etat.courrier]);
  });
});

test("le témoin d'une équipe part et il ne reste qu'elle : il peut partir, l'équipe est annulée et prévenue", () => {
  const s = soiree(4);
  s.etat.courrier.missions = [{ id: "Q03", genre: "equipe", sieges: [1, 2, 3], saboteur: null, x: null, y: null, fin: 60 * MIN, juge: 4, limite: 50 * MIN }];
  agir(s, 4, { type: "quitter" }, H20 + MIN);
  expect([actifs(s), s.etat.courrier.missions]).toEqual([[1, 2, 3], []]);
  expect(vuePour(s, 2).poche.billets[0].titre).toBe("Mission annulée.");
});
test("départs et retours à tout moment, avec du courrier en cours : rien ne se bloque, chacun garde ses points", () => {
  const vus = { equipe: 0, duel: 0, mission: 0, pacte: 0, vague: 0, retour: 0 };
  for (let g = 0; g < 100; g++) {
    const alea = hasard(`depart${g}`);
    const s = soiree(10, `depart${g}`);
    for (let i = 0; i < 250 && s.etat.minuit.etat === "attend"; i++) {
      const t = echeance(s.etat)!;
      // Un téléphone éteint n'agit pas et ne donne plus signe de vie : siège 9.
      s.joueurs.forEach((j) => { if (j.siege !== 9) j.vu = t; });
      expect(avancer(s, t)).toBe(true);
      const c = s.etat.courrier;
      if (c.vague) for (const j of actifs(s)) if (j !== 9 && c.vague.table.includes(j) && !c.vague.ouvertes[j] && alea() < 0.8 && t <= c.vague.debut) { const { n, debut } = c.vague; agir(s, j, { type: "decacheter", vague: n }, debut); if (alea() < 0.6) agir(s, j, { type: "sceller", vague: n, valeur: alea() < 0.6 ? "A" : "B" }, debut + 1000); }
      const cible = 2 + Math.floor(alea() * 9);
      const j = s.joueurs[cible - 1];
      const avant = total(s, cible) + sousPli(s, cible);
      if (j.retire) { agir(s, s.etat.partis.includes(cible) ? cible : 1, s.etat.partis.includes(cible) ? { type: "revenir" } : { type: "ramener", siege: cible }, t); vus.retour++; }
      else if (alea() < 0.5 && actifs(s).length > 3) {
        for (const m of c.missions) if (m.sieges.includes(cible)) vus[m.genre]++;
        if (c.pactes.some((p) => p.sieges.includes(cible))) vus.pacte++;
        if (c.vague?.plis.some((p) => p.siege === cible)) vus.vague++;
        if (alea() < 0.5) agir(s, cible, { type: "quitter" }, t); else agir(s, 1, { type: "retirer", siege: cible }, t);
      }
      expect(total(s, cible) + sousPli(s, cible)).toBe(avant);
      expect(new Set(s.etat.courrier.missions.flatMap((m) => m.sieges)).size).toBe(s.etat.courrier.missions.flatMap((m) => m.sieges).length);
      const la = actifs(s);
      for (const m of s.etat.courrier.missions) for (const k of [...m.sieges, m.x, m.y, m.juge]) if (k !== null) expect(la).toContain(k);
      for (const p of s.etat.courrier.pactes) if (p.x !== null) expect(la).toContain(p.x);
      for (const k of la) expect(() => vuePour(s, k)).not.toThrow();
    }
    expect(s.etat.minuit.etat).not.toBe("attend");
  }
  for (const [quoi, n] of Object.entries(vus)) expect(n, quoi).toBeGreaterThan(5);
});
