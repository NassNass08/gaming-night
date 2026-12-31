import { describe, expect, test } from "vitest";
import { LONGUEUR, nettoyerRegle, REMORDS } from "./enquete";
import { agir as agirVraiment, avancer, completer, echeance, etatInitial, MINUIT, Refus, total, type Action, type Etat, type Soiree } from "./moteur";
import { vuePour } from "./vue";

const T0 = 1_000_000;
const MIN = 60_000;
const SECRET = "On touche son oreille avant de mentir";
type Sans<A> = A extends { partie: number } ? Omit<A, "partie"> : A;
const agir = (s: Soiree, siege: number, a: Sans<Action>, t: number) => agirVraiment(s, siege, { partie: s.etat.compteur, ...a } as Action, t);
type G = Extract<Action, { type: "regle" }>["geste"];
const geste = (s: Soiree, siege: number, g: G, t: number, texte?: string, n = s.etat.enquete!.n) => agir(s, siege, { type: "regle", geste: g, n, texte }, t);
function soiree(n = 6): Soiree {
  const joueurs = Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: T0 }));
  const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial("g"), joueurs, points: [] };
  agir(s, 1, { type: "ouvrir" }, T0);
  return s;
}
const lancer = (s: Soiree, enqueteurs = [5, 6], minutes = 10, t = T0) => agir(s, 1, { type: "lancer", jeu: "regle", regle: { minutes, enqueteurs } }, t);
/** L'enquête démarre à T0 : la règle est écrite et verrouillée. */
function enquete(enqueteurs = [5, 6], n = 6) {
  const s = soiree(n);
  lancer(s, enqueteurs);
  geste(s, 1, "ecrire", T0, SECRET);
  geste(s, 2, "entrer", T0);
  return s;
}
/** Un essai jugé par le siège 1, verdict tombé. Rend l'heure. */
function essai(s: Soiree, verdict: "trouve" | "rate", t: number) {
  geste(s, 5, "tenter", t);
  geste(s, 1, verdict, t + 1000);
  avancer(s, t + 1000 + REMORDS);
  return t + 1000 + REMORDS;
}
const points = (s: Soiree) => s.joueurs.map((j) => total(s, j.siege));
/** La règle ne sort ni vers un enquêteur, ni vers la TV, ni vers un inconnu. */
const discrete = (s: Soiree, enqueteurs = [5, 6]) => { for (const j of [null, ...enqueteurs]) expect(JSON.stringify(vuePour(s, j))).not.toContain("oreille"); };

describe("Trouve la règle", () => {
  test.each([[1, 5], [2, 4], [3, 3]])("trouvée au %ie essai : +%i pour chaque enquêteur, rien aux suspects", (rang, gain) => {
    const s = enquete();
    let t = T0 + MIN;
    for (let i = 1; i < rang; i++) { t = essai(s, "rate", t) + MIN; expect(s.etat.enquete!.rates).toBe(i); discrete(s); }
    essai(s, "trouve", t);
    expect(s.etat.etape).toBe("bilan");
    expect(points(s)).toEqual([0, 0, 0, 0, gain, gain]);
    for (const j of [null, 1, 5]) expect(vuePour(s, j).enquete).toMatchObject({ phase: "fin", regle: SECRET, trouvee: rang });
  });

  test("trois essais ratés : +2 pour chaque suspect", () => {
    const s = enquete();
    let t = T0 + MIN;
    for (let i = 0; i < 3; i++) { expect(s.etat.etape).toBe("enquete"); t = essai(s, "rate", t); }
    expect(s.etat.etape).toBe("bilan");
    expect(points(s)).toEqual([2, 2, 2, 2, 0, 0]);
  });

  test("temps écoulé : +2 pour chaque suspect, et la règle est révélée", () => {
    const s = enquete();
    expect(s.etat.fin).toBe(T0 + 10 * MIN);
    expect(avancer(s, T0 + 10 * MIN - 1)).toBe(false);
    avancer(s, echeance(s.etat)!);
    expect(s.etat.etape).toBe("bilan");
    expect(points(s)).toEqual([2, 2, 2, 2, 0, 0]);
    expect(vuePour(s, null).enquete!.regle).toBe(SECRET);
  });

  test("un essai commencé avant la fin va au bout, même longtemps après", () => {
    const s = enquete();
    const t = T0 + 10 * MIN - 500;
    geste(s, 6, "tenter", t);
    expect(s.etat.fin).toBeNull();
    avancer(s, t + 30 * MIN);
    expect(s.etat.enquete!.phase).toBe("essai");
    geste(s, 3, "rate", t + 30 * MIN);
    avancer(s, t + 30 * MIN + REMORDS);
    // Raté : il reste une demi-seconde, puis c'est fini.
    expect(s.etat.fin! - s.etat.debut).toBe(10 * MIN);
    expect(s.etat.fin).toBe(t + 30 * MIN + REMORDS + 500);
    avancer(s, echeance(s.etat)!);
    expect(points(s)).toEqual([2, 2, 2, 2, 0, 0]);
  });

  test("la règle : vide refusée, 140 signes gardés, du texte simple sur une ligne", () => {
    const s = soiree();
    lancer(s);
    for (const vide of ["", "   ", "\n\t"]) expect(() => geste(s, 1, "ecrire", T0, vide)).toThrow(Refus);
    expect(() => geste(s, 1, "entrer", T0)).toThrow("Écris d'abord la règle.");
    expect(() => geste(s, 1, "ecrire", T0, "x".repeat(LONGUEUR + 1))).toThrow(Refus);
    geste(s, 1, "ecrire", T0, "é".repeat(LONGUEUR));
    expect(vuePour(s, 2).enquete!.regle).toHaveLength(140);
    expect(nettoyerRegle(" <b>dire</b>\n  « euh »\u202e ")).toBe("<b>dire</b> « euh »");
  });

  test("deux suspects écrivent en même temps : le dernier enregistrement compte, puis tout est verrouillé", () => {
    const s = soiree();
    lancer(s);
    const { n } = s.etat.enquete!;
    geste(s, 1, "ecrire", T0, "la première", n);
    geste(s, 2, "ecrire", T0, SECRET, n);
    expect(vuePour(s, 3).enquete).toMatchObject({ regle: SECRET, auteur: 1 });
    discrete(s);
    // Les deux font entrer les enquêteurs, et une dernière correction arrive trop tard.
    geste(s, 1, "entrer", T0 + 10, undefined, n);
    geste(s, 2, "entrer", T0 + 900, undefined, n);
    geste(s, 1, "ecrire", T0 + 950, "trop tard", n);
    expect([s.etat.fin, s.etat.enquete!.regle]).toEqual([T0 + 10 + 10 * MIN, SECRET]);
  });

  test("deux appuis simultanés ne comptent qu'une fois", () => {
    const s = enquete();
    const { n } = s.etat.enquete!;
    geste(s, 5, "tenter", T0 + MIN, undefined, n);
    geste(s, 6, "tenter", T0 + MIN + 5, undefined, n);
    const m = s.etat.enquete!.n;
    geste(s, 1, "rate", T0 + 2 * MIN, undefined, m);
    geste(s, 2, "trouve", T0 + 2 * MIN + 5, undefined, m);
    geste(s, 3, "rate", T0 + 2 * MIN + 9, undefined, m);
    avancer(s, T0 + 2 * MIN + REMORDS);
    expect(s.etat.enquete).toMatchObject({ rates: 1, phase: "enquete", reste: 9 * MIN });
    expect(s.etat.fin).toBe(T0 + 2 * MIN + REMORDS + 9 * MIN);
  });

  test("la réponse s'annule pendant 5 s, la tentative tant que personne n'a répondu", () => {
    const s = enquete();
    geste(s, 5, "tenter", T0 + MIN);
    geste(s, 6, "renoncer", T0 + 3 * MIN);
    expect(s.etat.enquete).toMatchObject({ phase: "enquete", rates: 0 });
    expect(s.etat.fin).toBe(T0 + 12 * MIN);
    geste(s, 5, "tenter", T0 + 3 * MIN);
    geste(s, 1, "trouve", T0 + 3 * MIN);
    geste(s, 5, "renoncer", T0 + 3 * MIN + 10);
    expect([vuePour(s, 1).enquete!.verdict, vuePour(s, 5).enquete!.verdict, vuePour(s, null).enquete!.verdict]).toEqual(["trouve", null, null]);
    geste(s, 2, "annuler", T0 + 3 * MIN + 4000);
    avancer(s, T0 + 4 * MIN);
    expect(s.etat.enquete).toMatchObject({ phase: "essai", rates: 0, verdict: null });
    geste(s, 1, "rate", T0 + 4 * MIN);
    avancer(s, T0 + 4 * MIN + REMORDS);
    expect(s.etat.enquete!.rates).toBe(1);
  });

  test("chacun son geste : un enquêteur ne juge pas, un suspect ne tente pas", () => {
    const s = soiree();
    lancer(s);
    expect(() => geste(s, 5, "ecrire", T0, "x")).toThrow(Refus);
    expect(() => geste(s, 5, "entrer", T0)).toThrow(Refus);
    geste(s, 1, "ecrire", T0, SECRET);
    geste(s, 1, "entrer", T0);
    expect(() => geste(s, 1, "tenter", T0)).toThrow(Refus);
    geste(s, 5, "tenter", T0);
    expect(() => geste(s, 5, "trouve", T0)).toThrow(Refus);
    expect(() => geste(s, 2, "reveler", T0)).toThrow(Refus);
  });

  test("pause : le chrono repart d'où il en était, et rien ne bouge entre-temps", () => {
    const s = enquete();
    agir(s, 1, { type: "pause" }, T0 + 4 * MIN);
    expect(() => geste(s, 5, "tenter", T0 + 5 * MIN)).toThrow("La partie est en pause.");
    avancer(s, T0 + 40 * MIN);
    agir(s, 1, { type: "reprendre" }, T0 + 40 * MIN);
    expect(s.etat.fin! - (T0 + 40 * MIN)).toBe(6 * MIN);
    // Une pause pendant l'écriture et pendant un essai, qui n'ont pas de chrono.
    geste(s, 5, "tenter", T0 + 41 * MIN);
    agir(s, 1, { type: "pause" }, T0 + 42 * MIN);
    agir(s, 1, { type: "reprendre" }, T0 + 43 * MIN);
    essaiFini(s, T0 + 44 * MIN);
    expect(s.etat.fin! - s.etat.debut).toBe(10 * MIN);
    expect(s.etat.enquete!.reste).toBe(5 * MIN);
  });
  const essaiFini = (s: Soiree, t: number) => { geste(s, 1, "rate", t); avancer(s, t + REMORDS); };

  test("un enquêteur part : le jeu continue ; ils partent tous : arrêt, sans points", () => {
    const s = enquete();
    agir(s, 6, { type: "quitter" }, T0 + MIN);
    expect([s.etat.pause, vuePour(s, 1).enquete!.enqueteurs]).toEqual([null, [4]]);
    agir(s, 5, { type: "quitter" }, T0 + 2 * MIN);
    expect(s.etat.pause).not.toBeNull();
    expect(vuePour(s, 1).enquete!.enqueteurs).toEqual([]);
    expect(() => agir(s, 1, { type: "reprendre" }, T0 + 3 * MIN)).toThrow(Refus);
    agir(s, 1, { type: "annuler" }, T0 + 3 * MIN);
    expect([s.etat.etape, points(s)]).toEqual(["libre", [0, 0, 0, 0, 0, 0]]);
  });

  test("l'hôte enquêteur ne voit pas la règle ; la révéler met fin à la partie, +2 aux suspects", () => {
    const s = soiree();
    lancer(s, [1, 6]);
    geste(s, 2, "ecrire", T0, SECRET);
    discrete(s, [1, 6]);
    geste(s, 3, "entrer", T0);
    discrete(s, [1, 6]);
    geste(s, 1, "reveler", T0 + MIN);
    expect([s.etat.etape, vuePour(s, 1).enquete!.regle, points(s)]).toEqual(["bilan", SECRET, [0, 2, 2, 2, 2, 0]]);
  });

  test("arrêter la partie ne donne aucun point", () => {
    const s = enquete();
    agir(s, 1, { type: "annuler" }, T0 + MIN);
    expect([s.etat.etape, points(s)]).toEqual(["libre", [0, 0, 0, 0, 0, 0]]);
    expect(vuePour(s, 1).enquete).toBeNull();
  });

  test("un retardataire devient suspect", () => {
    const s = enquete();
    s.joueurs.push({ siege: 7, nom: "J7", retire: false, vu: T0 });
    expect(vuePour(s, 7).enquete).toMatchObject({ role: "suspect", regle: SECRET });
    essai(s, "rate", T0 + MIN);
    geste(s, 7, "ecrire", T0 + 2 * MIN, "trop tard");
    avancer(s, echeance(s.etat)!);
    expect(points(s)).toEqual([2, 2, 2, 2, 0, 0, 2]);
  });

  test("réglages : 1 à 4 enquêteurs, présents, et au moins 2 suspects", () => {
    const s = soiree();
    for (const e of [[], [1, 2, 3, 4, 5], [9], [2, 2]]) expect(() => lancer(s, e)).toThrow(Refus);
    const trois = soiree(3);
    expect(() => lancer(trois, [1, 2])).toThrow("Il faut au moins deux suspects.");
    lancer(trois, [2], 8);
    geste(trois, 1, "ecrire", T0, SECRET);
    geste(trois, 1, "entrer", T0);
    expect(trois.etat.fin).toBe(T0 + 8 * MIN);
    expect(vuePour(soiree(2), 1).menu.regle).toBe(false);
  });

  test("recommencer, puis rejouer : une autre équipe est proposée, les points s'ajoutent", () => {
    const s = enquete();
    agir(s, 1, { type: "recommencer" }, T0 + MIN);
    expect(s.etat.enquete).toMatchObject({ phase: "ecriture", regle: "", rates: 0, enqueteurs: [5, 6] });
    geste(s, 1, "ecrire", T0 + MIN, SECRET);
    geste(s, 1, "entrer", T0 + MIN);
    essai(s, "trouve", T0 + 2 * MIN);
    const { ordre } = vuePour(s, 1).equipe!;
    expect(ordre.slice(-2).sort()).toEqual([5, 6]);
    expect(vuePour(s, 2).equipe).toBeNull();
    lancer(s, ordre.slice(0, 2), 12, s.etat.debut + 1000);
    expect([s.etat.etape, s.etat.enquete!.duree, points(s)]).toEqual(["enquete", 12 * MIN, [0, 0, 0, 0, 5, 5]]);
  });

  test("les enveloppes se taisent pendant la partie et reprennent après", () => {
    const s = soiree(8);
    const temps = () => s.etat.courrier && JSON.stringify(s.etat.courrier);
    lancer(s, [5, 6]);
    geste(s, 1, "ecrire", T0, SECRET);
    geste(s, 1, "entrer", T0);
    const avant = temps();
    for (let t = T0; t < T0 + 9 * MIN; t += 20_000) avancer(s, t);
    expect(temps()).toBe(avant);
    essai(s, "trouve", T0 + 9 * MIN);
    agir(s, 1, { type: "passer", instant: vuePour(s, 1).instant }, T0 + 10 * MIN);
    expect(s.etat.etape).toBe("libre");
  });

  test.each(["enquete", "essai", "verdict"])("minuit tombe pendant « %s » : tout se fige, puis reprend", (phase) => {
    const s = soiree();
    const t = MINUIT - 3 * MIN;
    lancer(s, [5, 6], 10, t);
    geste(s, 1, "ecrire", t, SECRET);
    geste(s, 1, "entrer", t);
    const essaiA = MINUIT - MIN - 2000;
    if (phase !== "enquete") geste(s, 5, "tenter", essaiA);
    if (phase === "verdict") geste(s, 1, "rate", essaiA + 1000);
    for (let i = essaiA; i <= MINUIT + 5 * MIN && s.etat.enquete; i += 1000) avancer(s, i);
    expect(s.etat.minuit.gele).toBeNull();
    expect(s.etat.enquete).toMatchObject({ phase: phase === "essai" ? "essai" : "enquete", rates: phase === "verdict" ? 1 : 0 });
    discrete(s);
    if (phase === "enquete") expect(s.etat.fin! - (t + 10 * MIN)).toBeGreaterThan(MIN);
  });

  test("une soirée ouverte avant cette version continue", () => {
    const s = soiree();
    const vieux = JSON.parse(JSON.stringify(s.etat)) as Partial<Etat>;
    delete vieux.enquete;
    delete vieux.reglagesRegle;
    s.etat = completer(vieux as Etat);
    expect(vuePour(s, 1)).toMatchObject({ enquete: null, menu: { regle: true } });
    lancer(s);
    expect(s.etat.etape).toBe("enquete");
  });
});
