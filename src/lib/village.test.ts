import { describe, expect, test } from "vitest";
import { distribuer, estLoup, parDefaut, proposer, total as cartesDe, type Personnage, type ReglagesLoup } from "./loup";
import { actifs, agir as agirVraiment, avancer, echeance, etatInitial, instant, MINUIT, RETABLIR, SILENCE, total, veiller, type Action, type Soiree } from "./moteur";
import { hasard } from "./tirage";
import { GRACE_NUIT, PAUSE_NUIT, PHRASES, quitterVillage, repliques, vainqueur, type Geste, type PhaseLoup, type Village } from "./village";
import { vuePour } from "./vue";

const T0 = MINUIT - 5 * 3_600_000;
type Sans<A> = A extends { partie: number } ? Omit<A, "partie"> : A;
const agir = (s: Soiree, siege: number, a: Sans<Action>, t: number) => agirVraiment(s, siege, { partie: s.etat.compteur, ...a } as Action, t);
const V = (s: Soiree): Village => s.etat.loup!;

/** Une partie où l'on choisit qui reçoit quoi : `cartes[0]` va au siège 1, l'hôte. */
function village(cartes: string, extra: Partial<ReglagesLoup> = {}, robots: number[] = []) {
  const noms: Record<string, Personnage> = { L: "loup", V: "villageois", Y: "voyante", S: "sorciere", C: "chasseur", N: "loup-noir", I: "idiot", P: "petite-fille", U: "cupidon" };
  const n = cartes.length;
  const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial("g"), joueurs: Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: T0 })), points: [] };
  s.etat.robots = robots;
  agir(s, 1, { type: "ouvrir" }, T0);
  const reserve = proposer(n, "exact").reserve;
  for (const p of Object.keys(reserve) as Personnage[]) reserve[p] = [...cartes].filter((c) => noms[c] === p).length;
  agir(s, 1, { type: "lancer", jeu: "loup", loup: { ...parDefaut(n), reserve, voix: "hote", ...extra } }, T0 + 1000);
  [...cartes].forEach((c, i) => { V(s).cartes[i + 1] = noms[c]; });
  return s;
}
const faire = (s: Soiree, siege: number, geste: Geste, cible: number | null = null, t = s.etat.debut + V(s).action + 100) => agir(s, siege, { type: "loup", geste, n: V(s).n, cible }, t);
const tic = (s: Soiree) => avancer(s, echeance(s.etat)!);
const jusqua = (s: Soiree, phase: PhaseLoup, appel?: Personnage) => {
  for (let i = 0; !(s.etat.loup && V(s).phase === phase && (!appel || V(s).appels[V(s).rang] === appel)); i++) {
    if (i > 60 || !s.etat.loup) throw new Error(`jamais arrivé à ${phase} ${appel ?? ""}`);
    if (echeance(s.etat) === null || V(s).phase === "distribution") faire(s, 1, V(s).phase === "distribution" ? "commencer" : "designer");
    else tic(s);
  }
};
/** Une nuit complète, puis l'annonce. */
function nuit(s: Soiree, { loups, sauver, poison }: { loups?: number; sauver?: boolean; poison?: number } = {}) {
  const de = (p: Personnage) => Object.keys(V(s).cartes).map(Number).filter((j) => V(s).cartes[j] === p && !V(s).morts.includes(j));
  if (V(s).phase !== "tombee") jusqua(s, "tombee");
  jusqua(s, "appel", "loup");
  if (loups) {
    for (const l of de("loup")) faire(s, l, "viser", loups);
    faire(s, de("loup")[0], "devorer", loups);
  }
  if (V(s).appels.includes("sorciere") && (sauver || poison)) {
    jusqua(s, "appel", "sorciere");
    const [w] = de("sorciere");
    faire(s, w, "sauver", sauver ? loups! : null);
    faire(s, w, "empoisonner", poison ?? null);
  }
  jusqua(s, "annonce");
  return V(s).annonces;
}
const voter = (s: Soiree, cible: number | null) => { jusqua(s, "designation"); faire(s, 1, "designer", cible); };
const CLASSIQUE = "VLLYSCVVVV";

describe("distribution", () => {
  test.each([8, 9, 10, 11, 12, 13, 14, 15, 16])("%i joueurs : une carte chacun, dans les deux modes", (n) => {
    for (const mode of ["exact", "mystere"] as const) {
      const r = { mode, ...proposer(n, mode) };
      for (let g = 0; g < 1000; g++) {
        const { cartes, ecartees } = distribuer(n, r, hasard(`${mode}${g}`));
        expect(cartes).toHaveLength(n);
        expect(cartes.length + ecartees.length).toBe(cartesDe(r.reserve));
        const loups = cartes.filter(estLoup).length;
        if (mode === "exact") expect(ecartees).toEqual([]);
        else { expect(loups).toBeGreaterThanOrEqual(r.loups.min); expect(loups).toBeLessThanOrEqual(r.loups.max); }
      }
    }
  });
  test("une fourchette possible mais presque jamais tirée est respectée quand même", () => {
    const reserve = { ...proposer(8, "mystere").reserve, loup: 20, villageois: 1 };
    const { cartes, ecartees } = distribuer(8, { mode: "mystere", reserve, loups: { min: 4, max: 4 } }, hasard("x"));
    expect(cartes.filter((c) => c === "loup")).toHaveLength(4);
    expect(cartes.length + ecartees.length).toBe(24);
  });
  test("réglages refusés : trop peu de joueurs, cartes manquantes, personnage pas encore prêt, TV éteinte, village fermé", () => {
    const s = village(CLASSIQUE);
    agir(s, 1, { type: "annuler" }, T0 + 2000);
    const bon = { ...parDefaut(10), voix: "hote" as const };
    const lancer = (loup: ReglagesLoup) => () => agir(s, 1, { type: "lancer", jeu: "loup", loup }, T0 + 3000);
    expect(lancer({ ...bon, reserve: { ...bon.reserve, villageois: 0 } })).toThrow("Il manque");
    expect(lancer({ ...bon, reserve: { ...bon.reserve, salvateur: 1, villageois: bon.reserve.villageois - 1 } })).toThrow("pas encore arrivé");
    expect(lancer({ ...bon, voix: "tv" })).toThrow("La TV ne répond pas");
    agir(s, 1, { type: "interrupteur", oui: false }, T0);
    expect(vuePour(s, 2).menu.loup).toBe(false);
    expect(lancer(bon)).toThrow("fermé");
    agir(s, 1, { type: "interrupteur", oui: true }, T0);
    for (const j of [8, 9, 10]) agir(s, 1, { type: "retirer", siege: j }, T0);
    expect(lancer(bon)).toThrow("au moins 8");
  });
  test("la nuit tombe quand tout le monde a vu sa carte, ou quand l'hôte le décide", () => {
    const s = village(CLASSIQUE);
    expect(vuePour(s, 1).fin).toBeNull();
    for (let j = 1; j <= 10; j++) faire(s, j, "pret");
    tic(s);
    expect(V(s).phase).toBe("tombee");
    const b = village(CLASSIQUE);
    expect(() => faire(b, 2, "commencer")).toThrow("Seul l'hôte");
    faire(b, 1, "commencer");
    expect(V(b).phase).toBe("tombee");
  });
});

describe("la nuit", () => {
  test("chaque appel dure tout son temps, même fini ou sans personne", () => {
    const durees = (s: Soiree, agit: boolean) => {
      const d: number[] = [];
      for (jusqua(s, "appel"); V(s).phase === "appel" || V(s).phase === "repos"; tic(s)) {
        if (agit && V(s).phase === "appel") {
          const p = V(s).appels[V(s).rang];
          if (p === "voyante") faire(s, 4, "regarder", 2);
          if (p === "loup") { faire(s, 2, "viser", 1); faire(s, 3, "viser", 1); faire(s, 2, "devorer", 1); }
          if (p === "sorciere") { faire(s, 5, "sauver", 1); faire(s, 5, "empoisonner", 3); }
        }
        d.push(s.etat.fin! - s.etat.debut);
      }
      return d;
    };
    const avec = durees(village(CLASSIQUE), true);
    expect(avec).toEqual(durees(village(CLASSIQUE), false));
    expect(avec).toHaveLength(6);
    // Voyante et Sorcière écartées : mêmes appels, mêmes durées.
    const s = village("VLLVVVVVVV", { mode: "mystere", reserve: { ...proposer(10, "mystere").reserve, cupidon: 0 }, loups: { min: 2, max: 3 } });
    expect(V(s).reglages.reserve.voyante).toBe(1);
    Object.assign(V(s).cartes, { 1: "villageois", 2: "loup", 3: "loup", ...Object.fromEntries([4, 5, 6, 7, 8, 9, 10].map((j) => [j, "villageois"])) });
    expect(durees(s, false)).toEqual(avec);
  });

  test("Voyante : une carte par nuit, jamais la sienne, et elle seule la voit", () => {
    const s = village(CLASSIQUE);
    jusqua(s, "appel", "voyante");
    expect(() => faire(s, 1, "regarder", 2)).toThrow("pas ton tour");
    expect(() => faire(s, 4, "regarder", 4)).toThrow("déjà ta carte");
    faire(s, 4, "regarder", 2);
    faire(s, 4, "regarder", 5);
    expect(vuePour(s, 4).loup!.pouvoir.vu).toEqual({ j: 1, qui: "loup" });
    for (const j of [1, 2, 3, 5, null]) expect(vuePour(s, j).loup!.pouvoir).toEqual(vuePour(s, 6).loup!.pouvoir);
  });

  test("Loups : on voit la meute choisir ; unanimes, l'un scelle ; un loup est intouchable", () => {
    const s = village(CLASSIQUE);
    jusqua(s, "appel", "loup");
    expect(() => faire(s, 2, "viser", 3)).toThrow("Un loup ne mange pas un loup");
    faire(s, 2, "viser", 1);
    expect(vuePour(s, 3).loup!.pouvoir.meute).toEqual([{ j: 1, cible: 0 }, { j: 2, cible: null }]);
    faire(s, 2, "devorer", 1);
    expect(V(s).scelle).toBe(false);
    faire(s, 3, "viser", 1);
    faire(s, 3, "devorer", 1);
    expect(V(s).scelle).toBe(true);
    faire(s, 2, "viser", 6);
    jusqua(s, "annonce");
    expect(V(s).annonces).toEqual([1]);
  });
  test("Loups en désaccord : la majorité décide ; égalité ou silence, personne ne meurt", () => {
    const cas: [Record<number, number>, number[]][] = [[{ 2: 1, 3: 1, 4: 5 }, [1]], [{ 2: 1, 3: 5 }, []], [{}, []], [{ 2: 6 }, [6]], [{ 2: 1, 3: 5, 4: 6 }, []]];
    for (const [choix, morts] of cas) {
      const s = village("VLLLVVVVVV");
      jusqua(s, "appel", "loup");
      for (const [j, c] of Object.entries(choix)) faire(s, Number(j), "viser", c);
      jusqua(s, "annonce");
      expect(V(s).annonces).toEqual(morts);
    }
  });

  test("Sorcière : sauver, empoisonner, les deux la même nuit, chacune une seule fois", () => {
    const s = village(CLASSIQUE);
    expect(nuit(s, { loups: 6, sauver: true, poison: 7 })).toEqual([7]);
    voter(s, null);
    jusqua(s, "appel", "loup");
    for (const l of [2, 3]) faire(s, l, "viser", 8);
    faire(s, 2, "devorer", 8);
    jusqua(s, "appel", "sorciere");
    // Potions vides : on ne lui montre plus la victime, et on ne la croit pas.
    const v = vuePour(s, 5).loup!.pouvoir;
    expect([v.visee, v.potions]).toEqual([null, { vie: false, mort: false }]);
    expect(() => faire(s, 5, "sauver", 8)).toThrow();
    expect(() => faire(s, 5, "empoisonner", 2)).toThrow("vide");
    jusqua(s, "annonce");
    expect(V(s).annonces).toEqual([8]);
  });
  test("Sorcière visée : elle peut se sauver ; sans réponse, rien n'est utilisé", () => {
    const s = village(CLASSIQUE);
    expect(nuit(s, { loups: 5, sauver: true })).toEqual([]);
    const b = village(CLASSIQUE);
    expect(nuit(b, { loups: 5 })).toEqual([5]);
    expect(V(b).potions).toEqual({ vie: true, mort: true });
    const c = village(CLASSIQUE);
    jusqua(c, "appel", "sorciere");
    expect(vuePour(c, 5).loup!.pouvoir.visee).toBeNull();
    expect(() => faire(c, 5, "sauver", 6)).toThrow();
  });
  test("la même personne visée et empoisonnée ne meurt qu'une fois", () => {
    expect(nuit(village(CLASSIQUE), { loups: 6, poison: 6 })).toEqual([6]);
    // Sauvée des loups, elle n'échappe pas au poison.
    expect(nuit(village(CLASSIQUE), { loups: 6, sauver: true, poison: 6 })).toEqual([6]);
  });

  test("un mort n'agit plus, mais son personnage est encore appelé si sa carte n'est pas montrée", () => {
    for (const reveler of [true, false]) {
      const s = village(CLASSIQUE, { reveler });
      nuit(s, { loups: 4 });
      voter(s, null);
      jusqua(s, "appel");
      expect(V(s).appels).toEqual(reveler ? ["loup", "sorciere"] : ["voyante", "loup", "sorciere"]);
      if (!reveler) {
        expect(() => faire(s, 4, "regarder", 2)).toThrow("pas ton tour");
        expect(vuePour(s, 1).loup!.cartes.every((c) => c === null)).toBe(true);
      } else expect(vuePour(s, 1).loup!.cartes[3]).toBe("voyante");
    }
  });
});

describe("le jour", () => {
  test("Chasseur : il tire après l'annonce, quelle que soit la cause, sinon personne", () => {
    const s = village(CLASSIQUE);
    nuit(s, { loups: 6 });
    tic(s);
    expect(V(s).phase).toBe("tir");
    expect(() => faire(s, 2, "tirer", 3)).toThrow();
    expect(() => faire(s, 6, "tirer", 6)).toThrow("vivant");
    faire(s, 6, "tirer", 2);
    tic(s);
    expect([V(s).phase, V(s).annonces, V(s).cause]).toEqual(["annonce", [2], "tir"]);
    tic(s);
    expect(V(s).phase).toBe("debat");

    const b = village(CLASSIQUE);
    nuit(b);
    voter(b, 6);
    tic(b);
    expect(V(b).annonces).toEqual([6]);
    tic(b);
    tic(b);
    expect([V(b).phase, V(b).annonces]).toEqual(["annonce", []]);
    tic(b);
    // Après un vote, c'est la nuit, même après un tir.
    expect(V(b).phase).toBe("tombee");
  });

  test("débat : une minute de plus, une fois par jour ; l'hôte peut passer au vote", () => {
    const s = village(CLASSIQUE, { debat: 60 });
    nuit(s);
    jusqua(s, "debat");
    const fin = s.etat.fin!;
    expect(fin - s.etat.debut).toBe(60_000);
    faire(s, 1, "prolonger");
    faire(s, 1, "prolonger");
    expect(s.etat.fin).toBe(fin + 60_000);
    expect(() => faire(s, 2, "voter")).toThrow("Seul l'hôte");
    const n = V(s).n;
    faire(s, 1, "voter");
    // Double appui : le second arrive après le changement de phase, il ne compte pas.
    agir(s, 1, { type: "loup", geste: "voter", n, cible: null }, s.etat.debut + 5);
    expect(V(s).phase).toBe("vote");
    expect(vuePour(s, 1).loup!.dits[0].id).toBe("vote-avance");
  });

  test("désignation : corriger, égalité, personne", () => {
    const s = village(CLASSIQUE);
    nuit(s);
    voter(s, 7);
    expect(vuePour(s, 2).loup!.elu).toBe(6);
    faire(s, 1, "corriger");
    expect(V(s).phase).toBe("designation");
    faire(s, 1, "designer", 8);
    tic(s);
    expect(V(s).annonces).toEqual([8]);
    expect(V(s).morts).toEqual([8]);
    nuit(s);
    jusqua(s, "designation");
    expect(() => faire(s, 1, "designer", 8)).toThrow("plus au village");
    faire(s, 1, "egalite");
    tic(s);
    expect([V(s).phase, V(s).morts]).toEqual(["tombee", [8]]);
  });
});

describe("la fin", () => {
  test("chaque victoire", () => {
    const de = (cartes: string, morts: number[]) => vainqueur({ ...V(village(cartes)), morts });
    expect(de("VLLVVVVV", [2, 3])).toBe("village");
    expect(de("VLLVVVVV", [])).toBeNull();
    expect(de("VLLVVVVV", [1, 4, 5])).toBeNull();
    expect(de("VLLVVVVV", [1, 4, 5, 6])).toBe("loups");
    expect(de("VLLVVVVV", [1, 2, 3, 4, 5, 6, 7, 8])).toBe("personne");
  });
  test("on ne compte qu'après toutes les conséquences : le Chasseur peut encore tuer le dernier loup", () => {
    const s = village("VLCVVVVV");
    nuit(s, { loups: 4 }); voter(s, 5); nuit(s, { loups: 6 }); voter(s, 7);
    // Reste 1, 2 (loup), 3 (chasseur), 8. Les loups prennent le Chasseur : 1 loup contre 2, puis il tire.
    nuit(s, { loups: 3 });
    tic(s);
    faire(s, 3, "tirer", 2);
    tic(s); tic(s);
    expect([V(s).phase, V(s).gagnant]).toEqual(["fin", "village"]);
  });
  test("5 points par membre du camp vainqueur, morts compris ; puis le bilan, et on peut rejouer", () => {
    const s = village(CLASSIQUE);
    nuit(s, { loups: 6 });
    tic(s); faire(s, 6, "tirer", 2); tic(s);
    voter(s, 3);
    jusqua(s, "fin");
    const v = vuePour(s, 6).loup!;
    expect([v.gagnant, v.victoire, vuePour(s, 2).loup!.victoire]).toEqual(["village", true, false]);
    expect(v.cartes.every(Boolean)).toBe(true);
    tic(s);
    expect([s.etat.etape, s.etat.loup]).toEqual(["bilan", null]);
    expect(s.joueurs.map((j) => total(s, j.siege))).toEqual([5, 0, 0, 5, 5, 5, 5, 5, 5, 5]);
    expect(vuePour(s, 6).mesGains).toEqual([{ nom: "Loup-Garou", points: 5 }]);
    agir(s, 1, { type: "lancer", jeu: "loup" }, s.etat.debut + 100);
    expect([V(s).phase, V(s).nuit]).toEqual(["distribution", 0]);
  });
  test("8 à 16 joueurs simulés vont au bout tout seuls", () => {
    for (let n = 8; n <= 16; n++) {
      const s = village("V".repeat(n - 5) + "LLYSC", {}, Array.from({ length: n - 1 }, (_, i) => i + 2));
      for (let i = 0; s.etat.loup && i < 400; i++) {
        if (V(s).phase === "distribution") faire(s, 1, "commencer");
        else if (V(s).phase === "designation") faire(s, 1, "designer", Object.keys(V(s).cartes).map(Number).find((j) => !V(s).morts.includes(j))!);
        else tic(s);
      }
      expect(s.etat.etape).toBe("bilan");
    }
  });
});

describe("Loup Noir et Idiot du village", () => {
  /** La meute scelle, puis le Loup Noir (siège 3) répond. */
  const mordre = (s: Soiree, cible: number, oui = true) => {
    jusqua(s, "appel", "loup");
    for (const l of [2, 3]) if (!V(s).morts.includes(l)) faire(s, l, "viser", cible);
    faire(s, 2, "devorer", cible);
    faire(s, 3, "infecter", oui ? cible : null);
  };
  const relire = (s: Soiree) => jusqua(s, "relire");

  test("Loup Noir : la victime ne meurt pas, elle devient loup et l'apprend seule au matin, une seule fois dans la partie", () => {
    const s = village("VLNYSCVVVVVV");
    mordre(s, 6);
    expect(vuePour(s, 3).loup!.pouvoir).toMatchObject({ noir: false, fait: true });
    expect(V(s).cartes[6]).toBe("chasseur"); // rien avant l'aube
    jusqua(s, "annonce");
    expect(V(s).annonces).toEqual([]);
    relire(s);
    expect(vuePour(s, 6).loup!.maCarte).toBe("loup");
    for (const j of [1, 2, 3, null]) expect(vuePour(s, j).loup!.cartes.some(Boolean)).toBe(false);
    voter(s, null);
    jusqua(s, "appel", "loup");
    // La nouvelle recrue se lève avec la meute, et le pouvoir est vide.
    expect(vuePour(s, 6).loup!.pouvoir.meute).toHaveLength(3);
    for (const l of [2, 3, 6]) faire(s, l, "viser", 7);
    faire(s, 6, "devorer", 7);
    expect(vuePour(s, 3).loup!.pouvoir).toMatchObject({ noir: false, fait: true });
    faire(s, 3, "infecter", 7);
    jusqua(s, "annonce");
    expect(V(s).annonces).toEqual([7]);
  });
  test("Loup Noir : lui seul décide, après la meute ; refuser garde le pouvoir ; la Sorcière peut sauver, le poison tue quand même", () => {
    const s = village("VLNYSCVVVVVV");
    jusqua(s, "appel", "loup");
    expect(() => faire(s, 3, "infecter", 7)).toThrow("pas ton tour");
    for (const l of [2, 3]) faire(s, l, "viser", 7);
    faire(s, 2, "devorer", 7);
    expect(vuePour(s, 3).loup!.pouvoir).toMatchObject({ noir: true, fait: false, visee: 6 });
    expect(vuePour(s, 2).loup!.pouvoir).toMatchObject({ noir: false, fait: true, visee: null });
    expect(() => faire(s, 2, "infecter", 7)).toThrow("pas ton tour");
    expect(() => faire(s, 3, "infecter", 8)).toThrow("victime");
    faire(s, 3, "infecter", null);
    jusqua(s, "annonce");
    expect(V(s).annonces).toEqual([7]);
    voter(s, null);
    mordre(s, 8);
    jusqua(s, "appel", "sorciere");
    faire(s, 5, "sauver", 8);
    jusqua(s, "annonce");
    expect([V(s).annonces, V(s).cartes[8], V(s).noirUtilise]).toEqual([[], "villageois", true]);

    const p = village("VLNYSCVVVVVV");
    mordre(p, 8);
    jusqua(p, "appel", "sorciere");
    faire(p, 5, "sauver", null);
    faire(p, 5, "empoisonner", 8);
    jusqua(p, "annonce");
    expect([V(p).annonces, V(p).cartes[8]]).toEqual([[8], "villageois"]);
  });
  test("Loup Noir : il compte comme un loup pour la victoire et les points, et la morsure peut faire gagner la meute", () => {
    const s = village("VLNYSCVV");
    nuit(s, { loups: 7 }); // 7 vivants, 2 loups
    voter(s, 8);
    mordre(s, 1); // 6 vivants, bientôt 3 loups
    jusqua(s, "fin");
    expect(V(s).gagnant).toBe("loups");
    expect(vuePour(s, 1).loup!.victoire).toBe(true);
    tic(s);
    for (const j of [1, 2, 3]) expect(total(s, j)).toBe(5);
    expect(total(s, 4)).toBe(0);
  });
  test("Petite Fille : au village, jamais appelée, et rien ne la distingue d'un Villageois sauf sa carte", () => {
    const s = village("PLLYSCVVVV");
    const vus = new Set<Personnage | null>();
    jusqua(s, "tombee");
    for (let i = 0; V(s).phase !== "debat" && i < 60; i++) {
      if (V(s).phase === "appel") {
        vus.add(V(s).appels[V(s).rang]);
        const ecran = (j: number) => { const v = vuePour(s, j).loup!; return [v.maCarte, { ...v, maCarte: null, lest: "" }, JSON.stringify(v).length] as const; };
        const [a, b] = [ecran(1), ecran(7)];
        expect([a[0], b[0]]).toEqual(["petite-fille", "villageois"]);
        expect(a[1]).toEqual(b[1]);
        expect(a[2]).toBe(b[2]);
      }
      tic(s);
    }
    expect([...vus]).toEqual(["voyante", "loup", "sorciere"]);
    voter(s, 2); voter(s, 3); jusqua(s, "fin");
    expect(V(s).gagnant).toBe("village");
    tic(s);
    expect(total(s, 1)).toBe(5);
  });
  test("relire sa carte : chaque matin s'il est dans la réserve, même écarté ; plus jamais une fois sa mort montrée", () => {
    const phases = (s: Soiree) => { const vues: PhaseLoup[] = []; jusqua(s, "aube"); while (V(s).phase !== "debat") { vues.push(V(s).phase); tic(s); } return vues; };
    const s = village("VLNYSCVVVVVV");
    expect(phases(s)).toContain("relire");
    voter(s, 3);
    expect(phases(s)).not.toContain("relire");
    expect(phases(village(CLASSIQUE))).not.toContain("relire");
    const cache = village("VLNYSCVVVVVV", { reveler: false });
    voter(cache, 3);
    expect(phases(cache)).toContain("relire");
  });
  test("la réserve avec un Loup Noir donne 10 s de plus aux loups, qu'il soit distribué ou non", () => {
    const duree = (s: Soiree) => { jusqua(s, "appel", "loup"); return s.etat.fin! - s.etat.debut - V(s).action; };
    const s = village("VLNYSCVVVVVV");
    const sans = village("VLNYSCVVVVVV");
    V(sans).cartes[3] = "villageois";
    expect([duree(s), duree(sans), duree(village(CLASSIQUE))]).toEqual([45_000, 45_000, 35_000]);
  });
  test("Idiot : éliminé au vote, il montre sa carte et reste ; la deuxième fois, il part ; la nuit, il meurt comme les autres", () => {
    const s = village("VLLYSIVVVVVV", { reveler: false });
    voter(s, 6);
    jusqua(s, "annonce");
    expect(vuePour(s, 1).loup).toMatchObject({ cause: "idiot", annonces: [5] });
    expect(vuePour(s, 1).loup!.cartes[5]).toBe("idiot");
    expect(vuePour(s, 1).loup!.vivants[5]).toBe(true);
    voter(s, 6);
    jusqua(s, "annonce");
    expect(V(s).cause).toBe("vote");
    expect(V(s).morts).toContain(6);
    expect(nuit(village("VLLYSIVVVVVV"), { loups: 6 })).toEqual([6]);
  });
  test("Idiot gracié puis mordu : tout le monde le croit encore Idiot, et le vote suivant l'élimine", () => {
    const s = village("VLNYSIVVVVVV");
    voter(s, 6);
    mordre(s, 6);
    relire(s);
    expect(vuePour(s, 6).loup!.maCarte).toBe("loup");
    for (const j of [1, null]) expect(vuePour(s, j).loup!.cartes[5]).toBe("idiot");
    voter(s, 6);
    jusqua(s, "annonce");
    expect(V(s).morts).toContain(6);
  });
});

describe("indices", () => {
  test.each(["VLLYSCVVVV", "ILNYSCVVVV"])("rien de secret ne sort, à aucun moment, vers personne (%s)", (cartes) => {
    const noir = cartes.includes("N") ? 1 : 0;
    const s = village(cartes, { mode: "mystere", reserve: { ...proposer(10, "mystere").reserve, loup: 3 - noir, "loup-noir": noir }, loups: { min: 2, max: 3 } });
    V(s).ecartees = ["loup", "villageois", "villageois"];
    let tours = 0;
    const controler = () => {
      if (!s.etat.loup || V(s).phase === "fin") return;
      const l = V(s);
      const poids = new Set<number>();
      for (const j of [...actifs(s), null]) {
        const v = vuePour(s, j).loup!;
        poids.add(JSON.stringify(v).length);
        const appele = l.phase === "appel" ? l.appels[l.rang] : null;
        // Ma carte, et rien d'autre que les cartes montrées à tous.
        expect(v.maCarte).toBe(j === null ? null : l.cartes[j]);
        v.cartes.forEach((c, i) => expect(c).toBe(l.publiques.includes(i + 1) ? l.cartes[i + 1] : i + 1 === l.idiot ? "idiot" : null));
        expect([v.ecartees, v.gagnant]).toEqual([[], null]);
        // Un pouvoir ne sort que vers son propriétaire vivant, pendant son appel.
        const aMoi = j !== null && ((appele !== null && (l.cartes[j] === appele || (appele === "loup" && l.cartes[j] === "loup-noir")) && !l.morts.includes(j)) || (l.phase === "tir" && l.chasseur === j));
        if (!aMoi) expect(v.pouvoir).toEqual({ aMoi: false, fait: false, vu: null, meute: [], visee: null, potions: null, vieDite: false, noir: false });
        // Hors de sa propre carte et de son pouvoir, tout le monde reçoit la même chose, l'hôte compris.
        const commun = { ...v, maCarte: null, pouvoir: null, lest: "" };
        expect(commun).toEqual({ ...vuePour(s, null).loup!, pouvoir: null, lest: "" });
      }
      expect(poids.size).toBe(1);
      tours++;
    };
    for (let i = 0; s.etat.loup && i < 200; i++) {
      controler();
      if (V(s).phase === "distribution") { faire(s, 1, "commencer"); continue; }
      if (V(s).phase === "designation") { faire(s, 1, "designer", Object.keys(V(s).cartes).map(Number).find((j) => !V(s).morts.includes(j))!); continue; }
      const p = V(s).phase === "appel" ? V(s).appels[V(s).rang] : null;
      const la = (j: number) => !V(s).morts.includes(j);
      const cible = [7, 8, 9, 10, 1].find((j) => la(j) && !estLoup(V(s).cartes[j]))!;
      if (p === "voyante" && la(4)) faire(s, 4, "regarder", [2, 3, 5, 7, 8].find(la)!);
      controler();
      if (p === "loup") for (const l of [2, 3].filter(la)) { faire(s, l, "viser", cible); controler(); }
      if (p === "loup" && noir && la(3) && V(s).nuit === 2) { faire(s, 3, "devorer", cible); controler(); faire(s, 3, "infecter", cible); controler(); }
      if (p === "sorciere" && la(5) && V(s).nuit === 1) { faire(s, 5, "sauver", V(s).nuits[0].visee); controler(); faire(s, 5, "empoisonner", 6); controler(); }
      tic(s);
    }
    expect(tours).toBeGreaterThan(30);
  });
  test("l'heure de la suite ne dit pas si quelqu'un a agi", () => {
    const a = village(CLASSIQUE);
    jusqua(a, "appel", "voyante");
    const avant = vuePour(a, 1).relire;
    faire(a, 4, "regarder", 2);
    expect(vuePour(a, 1).relire).toBe(avant);
  });
});

describe("commandes et accidents", () => {
  test("pause la nuit : tout se fige, puis reprend au même endroit ; sauter la nuit est refusé", () => {
    const s = village(CLASSIQUE);
    jusqua(s, "appel", "loup");
    const t = s.etat.debut + 5000;
    const reste = echeance(s.etat)! - t;
    expect(() => agir(s, 1, { type: "passer", instant: instant(s.etat) }, t)).toThrow("La nuit va jusqu'au bout");
    agir(s, 1, { type: "pause" }, t);
    // Plus rien ne bouge avant minuit.
    expect(avancer(s, t + 3_600_000)).toBe(false);
    expect(() => faire(s, 2, "viser", 1)).toThrow("pause");
    s.joueurs[0].vu = t + 60_000;
    agir(s, 1, { type: "reprendre" }, t + 60_000);
    expect(echeance(s.etat)! - (t + 60_000)).toBe(reste);
  });
  test("la voix s'est tue : pause d'elle-même ; l'hôte prend la voix et repart", () => {
    const s = village(CLASSIQUE);
    s.etat.tv = T0;
    V(s).voix = 0;
    jusqua(s, "appel", "loup");
    const t = s.etat.debut + 1000;
    s.etat.tv = t - SILENCE + 1;
    expect(veiller(s, t)).toBe(false);
    expect(veiller(s, t + 100)).toBe(true);
    expect(s.etat.pause).toBe(t + 100);
    s.joueurs[0].vu = t + 5000;
    expect(() => agir(s, 1, { type: "reprendre" }, t + 5000)).toThrow("Prends la voix");
    expect(() => faire(s, 2, "voix", 2)).toThrow("Seul l'hôte");
    faire(s, 1, "voix", 1);
    agir(s, 1, { type: "reprendre" }, t + 5000);
    expect([s.etat.pause, vuePour(s, 3).loup!.voix]).toEqual([null, 0]);
  });
  test("annuler puis rétablir en pleine nuit : les cartes et les choix reviennent, en pause", () => {
    const s = village(CLASSIQUE);
    jusqua(s, "appel", "loup");
    faire(s, 2, "viser", 1);
    const avant = structuredClone(V(s));
    const t = s.etat.debut + 6000;
    agir(s, 1, { type: "annuler" }, t);
    expect([s.etat.etape, vuePour(s, 1).loup]).toEqual(["libre", null]);
    agir(s, 1, { type: "retablir" }, t + RETABLIR - 1);
    expect(V(s)).toEqual(avant);
    expect(s.etat.pause).toBe(t);
  });
  test("départ : refusé la nuit ; le jour, sa carte est montrée, le Chasseur ne tire pas, et la victoire est vérifiée", () => {
    const s = village(CLASSIQUE, { reveler: false });
    jusqua(s, "appel", "loup");
    expect(() => agir(s, 6, { type: "quitter" }, s.etat.debut)).toThrow("Attends le lever du jour");
    expect(() => agir(s, 1, { type: "retirer", siege: 6 }, s.etat.debut)).toThrow("Attends le lever du jour");
    expect(actifs(s)).toContain(6);
    jusqua(s, "debat");
    agir(s, 6, { type: "quitter" }, s.etat.debut + 1000);
    expect([V(s).phase, V(s).chasseur, vuePour(s, 1).loup!.cartes[5]]).toEqual(["debat", null, "chasseur"]);
    agir(s, 1, { type: "retirer", siege: 2 }, s.etat.debut + 2000);
    agir(s, 1, { type: "retirer", siege: 3 }, s.etat.debut + 2000);
    expect([V(s).phase, V(s).gagnant]).toEqual(["fin", "village"]);
  });
  test("minuit passe pendant la nuit du village, et la partie reprend au même endroit", () => {
    const s = village(CLASSIQUE);
    jusqua(s, "appel", "loup");
    const reste = echeance(s.etat)! - s.etat.debut;
    s.etat.minuit.heure = s.etat.debut + 65_000;
    avancer(s, s.etat.debut + 5000);
    expect(s.etat.minuit.gele).not.toBeNull();
    avancer(s, echeance(s.etat)!);
    expect([s.etat.minuit.gele, s.etat.etape, echeance(s.etat)! - s.etat.debut]).toEqual([null, "loup", reste]);
  });
  test("les Enveloppes attendent : aucune ne part pendant une partie", () => {
    const s = village(CLASSIQUE);
    const n = s.etat.courrier.n;
    jusqua(s, "designation");
    expect(s.etat.courrier.n).toBe(n);
    expect(() => agir(s, 1, { type: "enveloppe" }, s.etat.debut)).toThrow("Le courrier attend");
  });
  test("joueurs simulés : ils arrivent, repartent, et ne prennent jamais plus que la salle", () => {
    const s = village("VVVVVVLL");
    agir(s, 1, { type: "annuler" }, T0 + 2000);
    agir(s, 1, { type: "simules", combien: 12 }, T0 + 3000);
    expect(actifs(s)).toHaveLength(16);
    expect(vuePour(s, 1).village!.simules).toBe(8);
    agir(s, 1, { type: "simules", combien: 0 }, T0 + 3000);
    expect(actifs(s)).toHaveLength(8);
    agir(s, 1, { type: "simules", combien: 2 }, T0 + 3000);
    expect([actifs(s).length, s.joueurs.length]).toEqual([10, 16]);
  });
});

test("les réglages de temps changent la durée des appels", () => {
  for (const nuitS of [15, 20, 30] as const) {
    const s = village(CLASSIQUE, { nuit: nuitS });
    jusqua(s, "appel", "voyante");
    expect(s.etat.fin! - s.etat.debut - V(s).action).toBe(nuitS * 1000);
    expect(echeance(s.etat)).toBe(s.etat.fin! + GRACE_NUIT);
    jusqua(s, "repos");
    expect(s.etat.fin! - s.etat.debut).toBeGreaterThanOrEqual(PAUSE_NUIT + 1000);
    jusqua(s, "appel", "loup");
    expect(s.etat.fin! - s.etat.debut - V(s).action).toBe((nuitS + 15) * 1000);
  }
});
test("la voix ne prononce jamais un prénom, et chaque phrase a une durée", () => {
  for (const { texte, ms } of Object.values(PHRASES)) {
    expect(texte).not.toMatch(/\{|Léa|Camille/);
    expect(ms).toBeGreaterThan(500);
  }
});

describe("un jeu qui attend la fin du courrier", () => {
  test.each(["part", "arrive"])("quelqu'un %s pendant une lettre : la soirée ne se fige pas", (quoi) => {
    const n = 10;
    const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial("g"), joueurs: Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: T0 })), points: [] };
    agir(s, 1, { type: "ouvrir" }, T0);
    agir(s, 1, { type: "enveloppe" }, T0 + 1000);
    const t = T0 + 10_000;
    // Une lettre est ouverte : le Loup-Garou attend qu'elle se referme.
    agir(s, 2, { type: "decacheter", vague: 1 }, t);
    agir(s, 1, { type: "lancer", jeu: "loup", loup: { ...parDefaut(n), voix: "hote" } }, t);
    expect([s.etat.etape, s.etat.apres]).toEqual(["libre", "loup"]);
    if (quoi === "part") agir(s, 3, { type: "quitter" }, t + 1000);
    else s.joueurs.push({ siege: 11, nom: "Retard", retire: false, vu: t });
    for (let i = 0; i < 20 && s.etat.apres; i++) tic(s);
    expect([s.etat.etape, s.etat.apres, s.etat.loup]).toEqual(["libre", null, null]);
    expect(s.etat.avis.texte).toMatch(/Relance le Loup-Garou/);
    // L'hôte peut relancer aussitôt.
    agir(s, 1, { type: "lancer", jeu: "loup", loup: { ...parDefaut(actifs(s).length), voix: "hote" } }, s.etat.debut + 60_000);
    expect(s.etat.apres === "loup" || s.etat.etape === "loup").toBe(true);
  });
});

describe("Cupidon et les Amoureux", () => {
  /** Cupidon lie deux sièges, et tout le monde a lu sa lettre. */
  const lier = (s: Soiree, a: number, b: number) => {
    jusqua(s, "appel", "cupidon");
    const c = Number(Object.keys(V(s).cartes).find((j) => V(s).cartes[Number(j)] === "cupidon"));
    faire(s, c, "lier", a);
    faire(s, c, "lier", b);
    return s;
  };
  /** Le reste de la nuit : une victime, puis l'annonce. */
  const tuer = (s: Soiree, victime: number) => {
    jusqua(s, "appel", "loup");
    const meute = Object.keys(V(s).cartes).map(Number).filter((j) => estLoup(V(s).cartes[j]) && !V(s).morts.includes(j));
    for (const l of meute) faire(s, l, "viser", victime);
    faire(s, meute[0], "devorer", victime);
    jusqua(s, "annonce");
  };
  const annonce = (s: Soiree) => [V(s).phase, V(s).cause, V(s).annonces];

  test("il est appelé la première nuit seulement, puis tout le monde reçoit la même lettre", () => {
    const s = village("ULLYSCVVVV");
    const suite: string[] = [];
    for (const nuit of [1, 2]) {
      jusqua(s, "tombee");
      while (V(s).phase !== "aube") { tic(s); if (V(s).phase === "appel") suite.push(`${nuit}:${V(s).appels[V(s).rang]}`); else if (V(s).phase === "amoureux") suite.push("lettre"); }
      if (nuit === 1) voter(s, null);
    }
    expect(suite).toEqual(["1:cupidon", "lettre", "1:voyante", "1:loup", "1:sorciere", "2:voyante", "2:loup", "2:sorciere"]);
  });
  test("la lettre reste ouverte 25 s après la voix, le temps de reprendre son téléphone", () => {
    const s = village("ULLYSCVVVV");
    jusqua(s, "amoureux");
    const [ouvre, ferme] = repliques(s.etat);
    expect(ferme.a - ouvre.a - PHRASES.amoureux.ms).toBe(25_000);
    expect(s.etat.fin! - s.etat.debut).toBeGreaterThan(ferme.a + PHRASES["amoureux-dort"].ms);
  });
  test("écarté en mode mystère, il est appelé quand même et la lettre part, vide pour tous", () => {
    const s = village("VLLVVVVVVV", { mode: "mystere", reserve: { ...proposer(10, "mystere").reserve, cupidon: 1 }, loups: { min: 2, max: 3 } });
    Object.assign(V(s).cartes, { 1: "villageois", 2: "loup", 3: "loup", ...Object.fromEntries([4, 5, 6, 7, 8, 9, 10].map((j) => [j, "villageois"])) });
    jusqua(s, "appel", "cupidon");
    expect(s.etat.fin! - s.etat.debut - V(s).action).toBe(30_000);
    jusqua(s, "amoureux");
    for (let j = 1; j <= 10; j++) expect(vuePour(s, j).loup!.amour).toBeNull();
  });
  test("seuls les deux amoureux savent, après la lettre, et rien d'autre ne les distingue", () => {
    const s = village("ULLYSCVVVV");
    jusqua(s, "appel", "cupidon");
    faire(s, 1, "lier", 7);
    expect(vuePour(s, 1).loup!.pouvoir).toMatchObject({ visee: 6, fait: false });
    faire(s, 1, "lier", 7); // deux fois le même : ignoré
    faire(s, 1, "lier", 8);
    faire(s, 1, "lier", 9); // trop tard
    expect(V(s).couple).toEqual([7, 8]);
    expect(vuePour(s, 7).loup!.amour).toBeNull();
    for (const phase of ["amoureux", "debat"] as const) {
      jusqua(s, phase);
      const vues = [1, 7, 8, 9, 2].map((j) => vuePour(s, j).loup!);
      expect(vues.map((v) => v.amour)).toEqual([null, 7, 6, null, null]);
      expect(vues.every((v) => !v.couple.length)).toBe(true);
      expect(new Set(vues.map((v) => JSON.stringify(v).length)).size).toBe(1);
      expect(vuePour(s, null).loup).toMatchObject({ amour: null, couple: [] });
    }
  });
  test("lui seul lie, il peut se choisir, et un seul nom ne lie personne", () => {
    const s = village("ULLYSCVVVV");
    jusqua(s, "appel", "cupidon");
    expect(() => faire(s, 2, "lier", 7)).toThrow("Ce n'est pas ton tour.");
    faire(s, 1, "lier", 1);
    tic(s);
    expect(V(s).couple).toEqual([]);
    const t = lier(village("ULLYSCVVVV"), 1, 7);
    expect(V(t).couple).toEqual([1, 7]);
  });
  test("chagrin : l'autre meurt juste après, la nuit comme au vote, et la partie continue", () => {
    const s = lier(village("ULLYSCVVVV"), 7, 8);
    tuer(s, 7);
    expect(annonce(s)).toEqual(["annonce", "nuit", [7]]);
    tic(s);
    expect(annonce(s)).toEqual(["annonce", "chagrin", [8]]);
    tic(s);
    expect([V(s).phase, V(s).morts]).toEqual(["debat", [7, 8]]);
    const v = lier(village("ULLYSCVVVV"), 7, 8);
    voter(v, 8);
    jusqua(v, "annonce"); tic(v);
    expect(annonce(v)).toEqual(["annonce", "chagrin", [7]]);
    tic(v);
    expect(V(v).phase).toBe("tombee");
  });
  test("Chasseur amoureux : il meurt de chagrin, puis il tire ; et le tir peut briser un cœur", () => {
    const s = lier(village("ULLYSCVVVV"), 6, 7);
    tuer(s, 7);
    tic(s);
    expect(annonce(s)).toEqual(["annonce", "chagrin", [6]]);
    tic(s);
    expect(V(s).phase).toBe("tir");
    faire(s, 6, "tirer", 2); tic(s);
    expect(annonce(s)).toEqual(["annonce", "tir", [2]]);
    const t = lier(village("ULLYSCVVVV"), 2, 7);
    tuer(t, 6);
    tic(t); faire(t, 6, "tirer", 7); tic(t); tic(t);
    expect(annonce(t)).toEqual(["annonce", "chagrin", [2]]);
  });
  test("Chasseur dévoré dont l'amour a du chagrin : le chagrin d'abord, le tir ensuite", () => {
    const s = lier(village("ULLYSCVVVV"), 6, 7);
    tuer(s, 6);
    tic(s);
    expect(annonce(s)).toEqual(["annonce", "chagrin", [7]]);
    tic(s);
    expect(V(s).phase).toBe("tir");
  });
  test("camps opposés : l'égalité ne fait pas gagner les loups, et ils gagnent à deux", () => {
    const s = lier(village("ULLYSCVV"), 2, 7);
    V(s).morts = [1, 4, 5, 6]; // restent 2 et 3 (loups), 7 et 8
    expect(vainqueur(V(s))).toBeNull();
    V(s).morts = [1, 3, 4, 5, 6];
    expect(vainqueur(V(s))).toBeNull();
    V(s).morts = [1, 3, 4, 5, 6];
    jusqua(s, "debat");
    voter(s, 8); jusqua(s, "fin");
    expect(V(s).gagnant).toBe("amoureux");
    expect(vuePour(s, 1).loup!.couple).toEqual([1, 6]);
    expect([1, 2, 3, 7].map((j) => vuePour(s, j).loup!.victoire)).toEqual([false, true, false, true]);
    expect(repliques(s.etat).map((r) => r.id)).toEqual(["victoire-amoureux"]);
    tic(s);
    expect(s.joueurs.map((j) => total(s, j.siege))).toEqual([0, 5, 0, 0, 0, 0, 5, 0]);
  });
  test("camps opposés, l'un meurt : ils ne gagnent avec personne ; même camp : ils gagnent avec lui", () => {
    const s = lier(village("ULVYSCVV"), 2, 7);
    voter(s, 2); jusqua(s, "fin");
    expect([V(s).gagnant, vuePour(s, 7).loup!.victoire, vuePour(s, 8).loup!.victoire]).toEqual(["village", false, true]);
    const m = lier(village("ULVYSCVV"), 7, 8);
    voter(m, 2); jusqua(m, "fin");
    expect([V(m).gagnant, vuePour(m, 7).loup!.victoire]).toEqual(["village", true]);
  });
  test("un amoureux mordu change de camp : le couple devient opposé", () => {
    const s = lier(village("ULNYSCVVVVVV"), 7, 8);
    V(s).cartes[8] = "loup";
    V(s).morts = [1, 2, 3, 4, 5, 6, 9, 10, 11, 12];
    expect(vainqueur(V(s))).toBe("amoureux");
  });
  test("un amoureux quitte la soirée en plein débat : le chagrin est annoncé, puis on débat", () => {
    const s = lier(village("ULNYSCVVVVVV"), 7, 8);
    jusqua(s, "debat");
    quitterVillage(s, 7, s.etat.debut + 1000);
    expect(annonce(s)).toEqual(["annonce", "chagrin", [8]]);
    tic(s);
    expect([V(s).phase, V(s).morts]).toEqual(["debat", [7, 8]]);
    expect(() => { const n = lier(village("ULLYSCVVVV"), 7, 8); jusqua(n, "amoureux"); quitterVillage(n, 7, n.etat.debut); }).toThrow("Attends le lever du jour.");
  });
  test("Cupidon simulé lie deux personnes tout seul", () => {
    const s = village("ULLYSCVVVV");
    s.etat.robots = [1];
    jusqua(s, "amoureux");
    expect(new Set(V(s).couple).size).toBe(2);
  });
});
