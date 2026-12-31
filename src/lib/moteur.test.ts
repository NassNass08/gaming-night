import { describe, expect, test } from "vitest";
import { actifs, agir as agirVraiment, AVANCE, avancer, coeursPurs, echeance, etatInitial, FINALE, GRACE, instant, mancheEnCours, Refus, total, type Action, type Soiree } from "./moteur";
import { gains, resultatPari } from "./regles";
import { hasard, tirerPaires, type Paires } from "./tirage";
import { vuePour } from "./vue";

const T0 = 1_000_000;
/** Un téléphone à jour : il joint à chaque action l'identifiant de la dernière partie. */
type Sans<A> = A extends { partie: number } ? Omit<A, "partie"> : A;
const agir = (s: Soiree, siege: number, a: Sans<Action>, t: number) => agirVraiment(s, siege, { partie: s.etat.compteur, ...a } as Action, t);
function soiree(n: number, graine = "g"): Soiree {
  const joueurs = Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: T0 }));
  const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial(graine), joueurs, points: [] };
  agir(s, 1, { type: "ouvrir" }, T0);
  return s;
}
/** Avance l'horloge jusqu'à la prochaine échéance et la déclenche. */
function tic(s: Soiree) {
  const t = echeance(s.etat)!;
  expect(avancer(s, t - 1)).toBe(false);
  expect(avancer(s, t)).toBe(true);
  return t;
}
const jusqua = (s: Soiree, etape: string) => { while (s.etat.etape !== etape) tic(s); };
type Decision = (siege: number, manche: number) => string | null;
function jouer(s: Soiree, jeu: "pov" | "finale", decide: Decision, chaqueManche?: (numero: number) => void) {
  agir(s, s.etat.hote, { type: "lancer", jeu }, s.etat.debut);
  while (s.etat.etape !== "libre") {
    if (s.etat.etape === "choix") {
      const m = mancheEnCours(s)!;
      chaqueManche?.(m.numero);
      for (const j of actifs(s)) {
        const v = m.parieur === j ? "un-vol" : m.paires.flat().includes(j) ? decide(j, m.numero) : null;
        if (v) agir(s, j, { type: "choisir", manche: m.numero, valeur: v }, s.etat.debut + 100);
      }
    }
    tic(s);
  }
}
const cle = ([a, b]: [number, number]) => [a, b].sort((x, y) => x - y).join("-");

describe.each([8, 9, 10, 11, 12, 13, 14, 15, 16])("%i joueurs", (n) => {
  test("300 tirages : jamais deux fois le même adversaire, jamais deux fois le même parieur, tout le monde joue", () => {
    for (let g = 0; g < 300; g++) {
      const passees: Paires[] = [];
      const joueurs = Array.from({ length: n }, (_, i) => i + 1);
      for (let m = 1; m <= 4; m++) passees.push(tirerPaires(joueurs, passees, hasard(`${g}:${m}`)));
      const duels = passees.flatMap((m) => m.paires.map(cle));
      expect(new Set(duels).size).toBe(4 * Math.floor(n / 2));
      const parieurs = passees.map((m) => m.parieur);
      if (n % 2) expect(new Set(parieurs).size).toBe(4);
      else expect(parieurs).toEqual([null, null, null, null]);
      for (const m of passees) expect([...m.paires.flat(), ...(m.parieur ? [m.parieur] : [])].sort((a, b) => a - b)).toEqual(joueurs);
    }
  });

  test("une partie complète : points, finale selon le classement, Cœur pur, podium", () => {
    const s = soiree(n);
    const vole = hasard(`mains${n}`);
    const mains: Record<number, string[]> = {};
    const decide: Decision = (j) => { const v = j <= 2 ? "partage" : vole() < 0.5 ? "vol" : "partage"; (mains[j] ??= []).push(v); return v; };
    jouer(s, "pov", decide);
    expect(s.etat.manches.map((m) => m.cagnotte)).toEqual([2, 2, 4, 4]);
    expect(s.points.some((l) => l.motif === "Cœur pur")).toBe(false);
    expect(vuePour(s, 1).menu).toEqual({ pov: true, finale: true, loup: true, regle: true, anonymes: true });

    const rangs = actifs(s).sort((a, b) => total(s, b) - total(s, a) || a - b);
    const dejaParieurs = s.etat.manches.map((m) => m.parieur);
    jouer(s, "finale", decide);
    const f = s.etat.manches[4];
    expect(f.numero).toBe(FINALE);
    expect(f.cagnotte).toBe(6);
    const attendu = n % 2 ? rangs.findLast((j) => !dejaParieurs.includes(j))! : null;
    expect(f.parieur).toBe(attendu);
    const restants = rangs.filter((j) => j !== attendu);
    expect(f.paires).toEqual(restants.flatMap((j, i) => (i % 2 ? [] : [[j, restants[i + 1]]])));

    // Recalcul indépendant de tous les scores.
    for (const j of actifs(s)) {
      let attenduPoints = mains[j].every((v) => v === "partage") ? 4 : 0;
      for (const m of s.etat.manches) {
        for (const [a, b] of m.paires) if (a === j || b === j) attenduPoints += gains(m.choix[j] as "vol", m.choix[a === j ? b : a] as "vol", m.cagnotte)[0];
        if (m.parieur === j) { const [a, b] = m.paires[m.ecoute]; if (resultatPari(m.choix[a] as "vol", m.choix[b] as "vol") === "un-vol") attenduPoints += m.cagnotte / 2; }
      }
      expect(total(s, j)).toBe(attenduPoints);
    }
    expect(vuePour(s, 1).menu).toEqual({ pov: true, finale: true, loup: true, regle: true, anonymes: true });
    agir(s, 1, { type: "clore" }, s.etat.debut);
    expect(s.etat.etape).toBe("moments");
    jusqua(s, "podium");
    tic(s);
    expect(s.points.filter((l) => l.motif === "Cœur pur").map((l) => l.siege).sort()).toEqual(coeursPurs(s).sort());
    expect(echeance(s.etat)).toBeNull();
  });

  test("fuite : avant la révélation, rien de ce qu'un joueur reçoit ne dépend du choix des autres", () => {
    for (let moi = 1; moi <= n; moi += 3) {
      const [a, b] = [soiree(n), soiree(n)];
      for (const s of [a, b]) agir(s, 1, { type: "lancer", jeu: "pov" }, s.etat.debut);
      jusqua(a, "choix"); jusqua(b, "choix");
      const m = mancheEnCours(a)!;
      for (const j of actifs(a)) {
        const pari = j === m.parieur;
        const [va, vb] = j === moi ? (pari ? ["un-vol", "un-vol"] : ["partage", "partage"]) : pari ? ["partage", "deux-vols"] : ["partage", "vol"];
        agir(a, j, { type: "choisir", manche: 1, valeur: va }, a.etat.debut + j);
        agir(b, j, { type: "choisir", manche: 1, valeur: vb }, b.etat.debut + j);
        expect(vuePour(a, moi)).toEqual(vuePour(b, moi));
        expect(vuePour(a, null)).toEqual(vuePour(b, null));
      }
      tic(a); tic(b);
      expect(a.etat.etape).toBe("revel");
      // Même l'ordre des duels en dit long : on ne compare que ce qui touche aux choix.
      for (const s of [a, b]) {
        const v = vuePour(s, moi);
        expect(v.manche!.duel!.mains).toBeNull();
        expect(v.historiques.flat()).toEqual([]);
        expect(v.joueurs.every((j) => j.points === 0)).toBe(true);
      }
      tic(a);
      expect(vuePour(a, moi).manche!.duel!.mains).toHaveLength(2);
      expect(vuePour(a, moi).historiques.flat()).toHaveLength(2);
    }
  });
});

test("de 2 à 7 joueurs, on joue quand même, avec des revanches", () => {
  for (let n = 2; n <= 7; n++) {
    const s = soiree(n);
    jouer(s, "pov", () => "partage");
    jouer(s, "finale", () => "partage");
    expect(s.etat.manches).toHaveLength(5);
  }
});

test("sans choix à temps : partage, et le Cœur pur est conservé", () => {
  const s = soiree(8);
  jouer(s, "pov", (j) => (j === 1 ? null : "vol"));
  expect(s.etat.manches.every((m) => m.choix[1] === "partage" && m.oublis.includes(1))).toBe(true);
  expect(coeursPurs(s)).toEqual([1]);
});

test("Cœur pur au podium si la finale n'a pas lieu, et une seule fois", () => {
  const s = soiree(8);
  jouer(s, "pov", (j) => (j < 3 ? "partage" : "vol"));
  agir(s, 1, { type: "clore" }, s.etat.debut);
  expect(s.etat.etape).toBe("bonus");
  expect(s.points.filter((l) => l.motif === "Cœur pur").map((l) => l.siege)).toEqual([1, 2]);
});

test("la finale vaut 10 si la table l'a voté", () => {
  const s = soiree(8);
  jouer(s, "pov", () => "partage");
  s.etat.vote = "B";
  jouer(s, "finale", () => "partage");
  expect(s.etat.manches[4].cagnotte).toBe(10);
});

test("départ en pleine négociation : partage par défaut, puis paires recalculées sans lui, score gardé", () => {
  const s = soiree(13);
  let parti = 0;
  jouer(s, "pov", () => "partage", (numero) => {
    if (numero !== 2) return;
    parti = mancheEnCours(s)!.paires[0].find((j) => j !== 1)!;
    agir(s, 1, { type: "retirer", siege: parti }, s.etat.debut);
  });
  const [, m2, m3, m4] = s.etat.manches;
  expect(m2.choix[parti]).toBe("partage");
  for (const m of [m3, m4]) {
    expect([...m.paires.flat(), m.parieur]).not.toContain(parti);
    expect(m.paires).toHaveLength(6);
  }
  expect(new Set(s.etat.manches.flatMap((m) => m.paires.map(cle))).size).toBe(24);
  expect(vuePour(s, 1).joueurs.find((j) => j.siege === parti)!.points).toBeGreaterThan(0);
  expect(() => agir(s, parti, { type: "choisir", manche: 4, valeur: "vol" }, s.etat.debut)).toThrow(Refus);
});

test("un retardataire entre à la manche suivante", () => {
  const s = soiree(9);
  jouer(s, "pov", () => "partage", (numero) => { if (numero === 1) s.joueurs.push({ siege: 10, nom: "Retard", retire: false, vu: T0 }); });
  const [m1, m2] = s.etat.manches;
  expect([...m1.paires.flat(), m1.parieur]).not.toContain(10);
  expect([...m2.paires.flat(), m2.parieur]).toContain(10);
});

test("le choix : une seule fois, à temps, et jamais pour un autre rôle", () => {
  const s = soiree(8);
  agir(s, 1, { type: "lancer", jeu: "pov" }, T0);
  const choisir = (valeur: string, t: number, manche = 1) => agir(s, 2, { type: "choisir", manche, valeur }, t);
  expect(() => choisir("vol", T0)).toThrow(Refus);
  jusqua(s, "choix");
  expect(() => choisir("deux-vols", s.etat.debut)).toThrow(Refus);
  expect(() => choisir("vol", s.etat.debut, 2)).toThrow(Refus);
  choisir("vol", s.etat.debut);
  choisir("partage", s.etat.debut);
  expect(mancheEnCours(s)!.choix[2]).toBe("vol");
  // Un cachet posé à la dernière seconde passe encore.
  expect(avancer(s, s.etat.fin! + GRACE - 1)).toBe(false);
  expect(avancer(s, s.etat.fin! + GRACE)).toBe(true);
  expect(s.etat.debut - (T0 + 90_000 + GRACE)).toBe(AVANCE);
});

test("tout le monde a répondu : la révélation n'attend pas la fin du chrono", () => {
  const s = soiree(9);
  agir(s, 1, { type: "lancer", jeu: "pov" }, T0);
  jusqua(s, "choix");
  const m = mancheEnCours(s)!;
  const t = s.etat.debut + 3000;
  for (const j of actifs(s)) agir(s, j, { type: "choisir", manche: 1, valeur: j === m.parieur ? "un-vol" : "vol" }, t);
  expect(echeance(s.etat)).toBe(t + 1200);
});

test("passer deux fois le même instant ne saute qu'une étape, et prévient 2 s avant un duel", () => {
  const s = soiree(8);
  agir(s, 1, { type: "lancer", jeu: "pov" }, T0);
  const a: Sans<Action> = { type: "passer", instant: instant(s.etat) };
  agir(s, 1, a, T0 + 10);
  agir(s, 1, a, T0 + 20);
  expect(s.etat.etape).toBe("nego");
  jusqua(s, "revel");
  tic(s);
  const t = s.etat.debut + 500;
  agir(s, 1, { type: "passer", instant: instant(s.etat) }, t);
  expect([s.etat.ouvert, s.etat.debut, mancheEnCours(s)!.revelees]).toEqual([false, t + AVANCE, 1]);
  expect(() => agir(s, 2, { type: "passer", instant: instant(s.etat) }, t)).toThrow(Refus);
});

test("la pause fige le chrono et refuse les choix", () => {
  const s = soiree(8);
  agir(s, 1, { type: "lancer", jeu: "pov" }, T0);
  jusqua(s, "choix");
  const { debut } = s.etat;
  agir(s, 1, { type: "pause" }, debut + 5000);
  expect(avancer(s, debut + 1e6)).toBe(false);
  expect(() => agir(s, 2, { type: "choisir", manche: 1, valeur: "vol" }, debut + 6000)).toThrow(Refus);
  agir(s, 1, { type: "reprendre" }, debut + 65_000);
  expect(s.etat.fin).toBe(debut + 75_000);
});

test("tous les téléphones en veille : la partie reprend où elle en était", () => {
  const s = soiree(8);
  agir(s, 1, { type: "lancer", jeu: "pov" }, T0);
  avancer(s, T0 + 3_600_000);
  expect([s.etat.etape, s.etat.debut]).toEqual(["nego", T0 + 3_600_000]);
});

test("le guichet se reprend après 30 s d'absence, pas avant", () => {
  const s = soiree(8);
  s.joueurs.forEach((j) => (j.vu = T0));
  expect(() => agir(s, 2, { type: "guichet" }, T0 + 29_000)).toThrow(Refus);
  agir(s, 2, { type: "guichet" }, T0 + 30_000);
  expect(s.etat.hote).toBe(2);
});

test("une correction ne fait jamais passer un total sous 0", () => {
  const s = soiree(8);
  agir(s, 1, { type: "corriger", siege: 3, points: 2 }, T0);
  agir(s, 1, { type: "corriger", siege: 3, points: -5 }, T0);
  expect(total(s, 3)).toBe(0);
  agir(s, 1, { type: "corriger", siege: 3, points: 1 }, T0);
  expect(total(s, 3)).toBe(1);
});

test("rejouer garde les joueurs et remet les scores à zéro", () => {
  const s = soiree(8);
  jouer(s, "pov", () => "partage");
  agir(s, 1, { type: "clore" }, s.etat.debut);
  jusqua(s, "podium");
  agir(s, 1, { type: "rejouer" }, s.etat.debut);
  expect([s.etat.etape, s.points.length, s.etat.manches.length, s.joueurs.length, s.etat.partie]).toEqual(["salon", 0, 0, 8, 2]);
});
