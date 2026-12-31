import { describe, expect, test } from "vitest";
import { JOUEURS_MIN, lecture, LONGUEUR, pointsLettre, type GesteAnonymes } from "./anonymes";
import { SUJETS, valider } from "./bonus";
import brut from "./bonus.json";
import { DECOMPTE } from "./enveloppes";
import { agir as agirVraiment, avancer, completer, echeance, etatInitial, GRACE, MINUIT, Refus, tempsLibre, total, type Action, type Etat, type Soiree } from "./moteur";
import { vuePour } from "./vue";

const T0 = 1_000_000;
type Sans<A> = A extends { partie: number } ? Omit<A, "partie"> : A;
const agir = (s: Soiree, siege: number, a: Sans<Action>, t: number) => agirVraiment(s, siege, { partie: s.etat.compteur, ...a } as Action, t);
type Reste = { cible?: number; sujet?: number; texte?: string; n?: number };
const geste = (s: Soiree, siege: number, g: GesteAnonymes, t: number, reste: Reste = {}) => agir(s, siege, { type: "anonymes", geste: g, n: s.etat.anonymes!.n, ...reste }, t);
function soiree(n: number, graine = "g"): Soiree {
  const joueurs = Array.from({ length: n }, (_, i) => ({ siege: i + 1, nom: `J${i + 1}`, retire: false, vu: T0 }));
  const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial(graine), joueurs, points: [] };
  agir(s, 1, { type: "ouvrir" }, T0);
  agir(s, 1, { type: "lancer", jeu: "anonymes" }, T0);
  return s;
}
const q = (s: Soiree) => s.etat.anonymes!;
const secret = (j: number, k = 0) => `aveu-${j}-${k}.`;
const ecrire = (s: Soiree, j: number, t = T0, texte?: string) => {
  const cible = q(s).lettres.filter((l) => l.auteur === j).length;
  geste(s, j, "envoyer", t, { cible, sujet: j % 24, texte: texte ?? secret(j, cible) });
};
const presents = (s: Soiree) => s.joueurs.filter((j) => !j.retire).map((j) => j.siege);
/** Passe à l'étape suivante, à l'heure exacte. Rend l'heure. */
function tomber(s: Soiree) { const t = echeance(s.etat)!; expect(avancer(s, t)).toBe(true); return t; }
/** Tout le monde a écrit ; la première lettre est ouverte. */
function ouverte(n: number, graine?: string) {
  const s = soiree(n, graine);
  for (let k = 0; k < q(s).parAuteur; k++) for (const j of presents(s)) ecrire(s, j);
  tomber(s);
  return s;
}
const auteur = (s: Soiree) => q(s).ouverte!.auteur;
/** Rien, chez personne d'autre que lui, ne distingue l'auteur : les vues sont les mêmes si un autre avait écrit. */
function discrete(s: Soiree) {
  const autre = q(s).candidats.find((j) => j !== auteur(s))!;
  const double = structuredClone(s);
  double.etat.anonymes!.ouverte!.auteur = autre;
  for (const j of [null, ...presents(s)]) expect(vuePour(double, j)).toEqual(vuePour(s, j));
  for (const j of [null, ...presents(s)]) {
    expect(vuePour(s, j).anonymes!.revele).toBeNull();
    // Une lettre pas encore ouverte n'existe que chez celui qui l'a écrite.
    for (const l of q(s).lettres) if (l.auteur !== j) expect(JSON.stringify(vuePour(s, j))).not.toContain(l.texte);
  }
}
const sansLettre = (s: Soiree) => expect(JSON.stringify(s)).not.toContain("aveu-");

test("le contenu est vérifié", () => {
  expect(valider(structuredClone(brut)).sujets).toHaveLength(24);
  expect(() => valider({ ...brut, sujets: brut.sujets.slice(1) })).toThrow("24 sujets");
  expect(() => valider({ ...brut, defis: brut.defis.map((d, i) => (i ? d : { ...d, minimum: 0 })) })).toThrow("minimum");
  expect(() => valider({ ...brut, defis: brut.defis.map((d) => ({ ...d, texte: "x" })) })).toThrow("50 défis");
});

describe("Les Lettres anonymes", () => {
  test.each([[5, 2], [7, 2], [8, 1], [13, 1], [16, 1]])("à %i joueurs : %i lettre(s) chacun, toutes lues, jamais deux de suite du même auteur", (n, chacun) => {
    for (const graine of ["a", "b", "c", "d", "e"]) {
      const s = ouverte(n, graine);
      expect(q(s).parAuteur).toBe(chacun);
      const lus: string[] = [];
      let dernier = 0;
      for (;;) {
        expect(q(s).phase).toBe("lecture");
        discrete(s);
        lus.push(q(s).ouverte!.texte);
        expect(auteur(s)).not.toBe(dernier);
        dernier = auteur(s);
        let t = tomber(s);
        expect(q(s).phase).toBe("vote");
        for (const j of presents(s)) { geste(s, j, "voter", t, { cible: j === dernier ? (dernier % n) + 1 : dernier }); if (j < 2) discrete(s); }
        discrete(s);
        t = tomber(s);
        expect(q(s).phase).toBe("votes");
        expect(vuePour(s, null).anonymes!.voix).toHaveLength(n);
        discrete(s);
        t = tomber(s);
        expect(vuePour(s, null).anonymes!.revele).toMatchObject({ auteur: dernier - 1 });
        expect(s.etat.fin).toBeNull();
        geste(s, 1, "suivante", t);
        if (s.etat.etape !== "anonymes") break;
      }
      expect(new Set(lus).size).toBe(n * chacun);
      expect(lus).toHaveLength(n * chacun);
      expect(s.etat.etape).toBe("bilan");
      // Chacun a trouvé toutes les lettres des autres.
      for (const j of presents(s)) expect(total(s, j)).toBe((n * chacun - chacun) * (2 / chacun));
      sansLettre(s);
    }
  });

  test("points : 2 pour qui trouve, 1 par personne trompée, 4 au plus", () => {
    expect([0, 1, 4, 12].map((k) => pointsLettre(1, k))).toEqual([0, 1, 4, 4].map((gain) => ({ parVotant: 2, gain })));
    expect([0, 1, 2, 3, 4, 9].map((k) => pointsLettre(2, k).gain)).toEqual([0, 0, 1, 1, 2, 2]);
    expect(pointsLettre(2, 0).parVotant).toBe(1);
    const s = ouverte(13);
    const a = auteur(s);
    const autres = presents(s).filter((j) => j !== a);
    const t = tomber(s);
    // Deux trouvent, sept se trompent, trois ne votent pas ; l'auteur vote pour un autre.
    autres.slice(0, 2).forEach((j) => geste(s, j, "voter", t, { cible: a }));
    autres.slice(2, 9).forEach((j) => geste(s, j, "voter", t, { cible: autres[0] }));
    geste(s, a, "voter", t, { cible: autres[1] });
    expect(s.points).toEqual([]);
    tomber(s);
    expect(s.points).toEqual([]);
    tomber(s);
    expect(autres.map((j) => total(s, j))).toEqual([2, 2, ...Array(10).fill(0)]);
    expect(total(s, a)).toBe(4);
  });

  test("personne ne vote, ou l'auteur seul : aucun point", () => {
    const s = ouverte(8);
    const a = auteur(s);
    const t = tomber(s);
    geste(s, a, "voter", t, { cible: (a % 8) + 1 });
    expect(echeance(s.etat)).toBe(t + 30_000 + GRACE);
    tomber(s); tomber(s);
    expect(s.points).toEqual([]);
  });

  test("égalité de votes : chacun compte à part, sans départage", () => {
    const s = ouverte(8);
    const a = auteur(s);
    const [b, ...reste] = presents(s).filter((j) => j !== a);
    const t = tomber(s);
    [b, reste[0], reste[1]].forEach((j) => geste(s, j, "voter", t, { cible: a }));
    reste.slice(2, 5).forEach((j) => geste(s, j, "voter", t, { cible: b }));
    tomber(s); tomber(s);
    expect([b, reste[0], reste[1]].map((j) => total(s, j))).toEqual([2, 2, 2]);
    expect(total(s, a)).toBe(3);
  });

  test("les sujets : trois au choix, puis d'autres, chacun les siens", () => {
    const s = soiree(8);
    const page = () => vuePour(s, 2).anonymes!.sujets.map((x) => x.id);
    const vus = new Set<number>();
    for (let k = 0; k < 8; k++) { page().forEach((x) => vus.add(x)); geste(s, 2, "sujets", T0, { cible: k }); geste(s, 2, "sujets", T0, { cible: k }); expect(q(s).pages[2]).toBe(k + 1); }
    expect(vus.size).toBe(SUJETS.length);
    expect(page()).toHaveLength(3);
    expect(vuePour(s, 3).anonymes!.page).toBe(0);
    expect(vuePour(s, null).anonymes!.sujets).toEqual([]);
  });

  test("une lettre : ni vide, ni trop longue, ni double, texte gardé tel quel", () => {
    const s = soiree(8);
    expect(() => ecrire(s, 2, T0, " \n ")).toThrow(Refus);
    expect(() => ecrire(s, 2, T0, "a".repeat(LONGUEUR + 1))).toThrow("trop longue");
    expect(() => geste(s, 2, "envoyer", T0, { cible: 0, sujet: 24, texte: "a" })).toThrow("sujet");
    ecrire(s, 2, T0, "<b>Moi</b>\n\u0000 & \ud83d\u202etoi 🎉");
    expect(q(s).lettres[0].texte).toBe("<b>Moi</b> & toi 🎉");
    geste(s, 2, "envoyer", T0, { cible: 0, sujet: 1, texte: "double" });
    geste(s, 2, "envoyer", T0, { cible: 1, sujet: 1, texte: "double" });
    expect(q(s).lettres).toHaveLength(1);
    const deux = soiree(5);
    const envoi = { cible: 0, sujet: 1, texte: "double" };
    geste(deux, 2, "envoyer", T0, envoi); geste(deux, 2, "envoyer", T0, envoi);
    expect(q(deux).lettres).toHaveLength(1);
    expect(lecture("a")).toBe(10_000);
    expect(lecture("a".repeat(200))).toBe(15_000);
  });

  test("on enchaîne dès que tous ont écrit ; une lettre partie à la dernière seconde compte", () => {
    const s = soiree(8);
    for (let j = 1; j < 8; j++) ecrire(s, j, T0 + 1000);
    expect(echeance(s.etat)).toBe(T0 + 240_000 + GRACE);
    ecrire(s, 8, T0 + 240_000 + 1000);
    expect(q(s).lettres).toHaveLength(8);
    tomber(s);
    expect(q(s).phase).toBe("lecture");
  });

  test("lettre retirée avant l'ouverture : elle disparaît sans un mot, partout", () => {
    const s = ouverte(8);
    const a = auteur(s);
    const b = presents(s).find((j) => j !== a)!;
    const { id, texte } = q(s).lettres.find((l) => l.auteur === b)!;
    const avis = s.etat.avis.n;
    // Un autre ne peut pas la retirer. L'étape vient de changer : ça marche quand même.
    geste(s, a, "retirer", T0, { cible: id });
    expect(q(s).lettres).toHaveLength(7);
    geste(s, b, "retirer", T0, { cible: id, n: 0 });
    expect(q(s).lettres).toHaveLength(6);
    expect(s.etat.avis.n).toBe(avis);
    expect(JSON.stringify(s)).not.toContain(texte);
    // Ouverte, c'est trop tard, et seul son auteur l'apprend.
    expect(() => geste(s, a, "retirer", T0, { cible: q(s).ouverte!.id })).toThrow("Trop tard");
    geste(s, b, "retirer", T0, { cible: q(s).ouverte!.id });
    expect(q(s).ouverte!.auteur).toBe(a);
  });

  test("retirée pendant l'écriture : on peut en écrire une autre", () => {
    const s = soiree(8);
    ecrire(s, 3);
    geste(s, 3, "retirer", T0, { cible: q(s).lettres[0].id });
    expect(vuePour(s, 3).anonymes!.miennes).toEqual([]);
    ecrire(s, 3, T0, "aveu-nouveau");
    expect(q(s).lettres.map((l) => l.texte)).toEqual(["aveu-nouveau"]);
  });

  test("l'hôte passe une lettre : aucun point, l'auteur reste inconnu, même en pause", () => {
    const s = ouverte(8);
    for (const phase of ["lecture", "vote", "votes"]) {
      while (q(s).phase !== phase) tomber(s);
      const { texte } = q(s).ouverte!;
      expect(() => geste(s, 2, "passer", T0)).toThrow("hôte");
      if (phase === "vote") agir(s, 1, { type: "pause" }, s.etat.debut);
      geste(s, 1, "passer", s.etat.debut);
      expect(q(s).phase).toBe("lecture");
      expect(JSON.stringify(s)).not.toContain(texte);
      if (phase === "vote") { expect(s.etat.pause).not.toBeNull(); agir(s, 1, { type: "reprendre" }, s.etat.debut); }
    }
    expect(s.points).toEqual([]);
    expect(q(s).rang).toBe(4);
  });

  test("lettre non écrite : on vote quand même, et on peut voter pour lui", () => {
    const s = soiree(8);
    for (let j = 1; j <= 6; j++) ecrire(s, j);
    tomber(s);
    expect(q(s).candidats).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const t = tomber(s);
    geste(s, 7, "voter", t, { cible: 8 });
    expect(q(s).voix[7]).toBe(8);
  });

  test("moins de 4 lettres : 2 minutes de plus, autant qu'il faut, ou on arrête", () => {
    const s = soiree(8);
    for (let j = 1; j <= 3; j++) ecrire(s, j);
    let t = tomber(s);
    expect(q(s).phase).toBe("manque");
    expect(s.etat.fin).toBeNull();
    expect(() => geste(s, 2, "prolonger", t)).toThrow("hôte");
    geste(s, 1, "prolonger", t);
    expect(s.etat.fin).toBe(t + 120_000);
    ecrire(s, 4, t);
    t = tomber(s);
    expect(q(s).phase).toBe("lecture");
    agir(s, 1, { type: "annuler" }, t);
    expect(s.etat).toMatchObject({ etape: "libre", anonymes: null, retour: null });
    sansLettre(s);
  });

  test("un vote ne compte qu'une fois, jamais pour soi, jamais trop tard", () => {
    const s = ouverte(8);
    expect(() => geste(s, 2, "voter", T0, { cible: 3 })).toThrow("fermé");
    const t = tomber(s);
    expect(() => geste(s, 2, "voter", t, { cible: 2 })).toThrow(Refus);
    expect(() => geste(s, 2, "voter", t, { cible: 99 })).toThrow(Refus);
    geste(s, 2, "voter", t, { cible: 3 });
    geste(s, 2, "voter", t, { cible: 4 });
    expect(q(s).voix[2]).toBe(3);
    const n = q(s).n;
    tomber(s); tomber(s);
    geste(s, 3, "voter", t, { cible: 4, n });
    expect(q(s).voix[3]).toBeUndefined();
    // Deux « Lettre suivante » : une seule lettre s'ouvre.
    const fin = q(s).n;
    geste(s, 1, "suivante", t, { n: fin }); geste(s, 1, "suivante", t, { n: fin });
    expect(q(s).rang).toBe(2);
  });

  test("auteur parti : sa lettre fermée s'en va ; ouverte, le vote se termine et rien ne le trahit", () => {
    const s = ouverte(8);
    const [a, b] = [auteur(s), q(s).lettres[0].auteur];
    for (const j of [a, b]) if (j === 1) agir(s, 1, { type: "confier", siege: presents(s).find((x) => x !== a && x !== b)! }, T0);
    agir(s, b, { type: "quitter" }, T0);
    expect(q(s).lettres.some((l) => l.auteur === b)).toBe(false);
    const t = tomber(s);
    const vueAvant = vuePour(s, null).anonymes!.candidats.length;
    agir(s, a, { type: "quitter" }, t);
    const v = vuePour(s, null);
    // Les deux partis restent dans la liste : l'absence ne désigne personne.
    expect(v.anonymes!.candidats).toHaveLength(vueAvant);
    expect(v.anonymes!.candidats).not.toContain(-1);
    discrete(s);
    for (const j of presents(s)) geste(s, j, "voter", t, { cible: a });
    expect(echeance(s.etat)).toBe(t + 1200);
    tomber(s); tomber(s);
    expect(v.joueurs[vuePour(s, null).anonymes!.revele!.auteur].siege).toBe(a);
    for (const j of presents(s)) expect(total(s, j)).toBe(2);
  });

  test("le dernier attendu s'en va : on n'attend plus", () => {
    const s = soiree(8);
    for (let j = 1; j < 8; j++) ecrire(s, j);
    agir(s, 8, { type: "quitter" }, T0 + 5000);
    expect(echeance(s.etat)).toBe(T0 + 5000 + 1200);
  });

  test("retardataire : il vote, sans écrire, et personne ne peut le soupçonner", () => {
    const s = soiree(8);
    s.joueurs.push({ siege: 9, nom: "J9", retire: false, vu: T0 });
    expect(vuePour(s, 9).anonymes).toMatchObject({ ecrit: false, sujets: [] });
    ecrire(s, 9);
    expect(q(s).lettres).toEqual([]);
    for (let j = 1; j <= 8; j++) ecrire(s, j);
    tomber(s);
    const t = tomber(s);
    expect(q(s).candidats).not.toContain(9);
    geste(s, 9, "voter", t, { cible: auteur(s) });
    tomber(s); tomber(s);
    expect(total(s, 9)).toBe(2);
  });

  test("arrêter : les lettres lues comptent, tout le reste s'efface ; annuler et recommencer effacent aussi", () => {
    const joue = () => { const s = ouverte(8); const t = tomber(s); const a = auteur(s); geste(s, (a % 8) + 1, "voter", t, { cible: a }); tomber(s); tomber(s); return s; };
    const s = joue();
    agir(s, 1, { type: "arreter" }, T0);
    expect(s.etat).toMatchObject({ etape: "bilan", anonymes: null });
    expect(s.points).toHaveLength(1);
    sansLettre(s);
    agir(s, 1, { type: "annuler-points" }, T0);
    expect(s.points.reduce((t, l) => t + l.points, 0)).toBe(0);
    for (const type of ["annuler", "recommencer"] as const) {
      const x = joue();
      agir(x, 1, { type }, T0);
      expect(x.points.reduce((t, l) => t + l.points, 0)).toBe(0);
      expect(x.etat.retour).toBeNull();
      sansLettre(x);
      expect(x.etat.etape).toBe(type === "annuler" ? "libre" : "anonymes");
    }
  });

  test("il faut 5 joueurs et l'interrupteur ouvert", () => {
    expect(JOUEURS_MIN).toBe(5);
    const s = ouverte(5);
    agir(s, 1, { type: "annuler" }, T0);
    agir(s, 1, { type: "interrupteur", oui: false, jeu: "anonymes" }, T0);
    expect(vuePour(s, 1).menu).toMatchObject({ anonymes: false, loup: true });
    expect(() => agir(s, 1, { type: "lancer", jeu: "anonymes" }, T0)).toThrow("fermé");
    agir(s, 1, { type: "interrupteur", oui: true, jeu: "anonymes" }, T0);
    agir(s, 5, { type: "quitter" }, T0);
    expect(() => agir(s, 1, { type: "lancer", jeu: "anonymes" }, T0)).toThrow("au moins 5");
    // Une soirée ouverte avant l'arrivée du jeu.
    const { anonymes: _, fermes: __, ...ancien } = etatInitial("g");
    void _; void __;
    expect(completer(ancien as Etat)).toMatchObject({ anonymes: null, fermes: [] });
  });

  test("enveloppes et missions gelées pendant le jeu, puis reprises", () => {
    const s = ouverte(8);
    expect(tempsLibre(s.etat, T0 + 3_600_000)).toBe(0);
    expect(() => agir(s, 1, { type: "enveloppe" }, T0)).toThrow("Le courrier attend");
    agir(s, 1, { type: "annuler" }, T0 + 60_000);
    expect(tempsLibre(s.etat, T0 + 61_000)).toBe(1000);
  });

  test("minuit passe pendant un vote, puis le vote reprend", () => {
    const s = ouverte(8);
    const t = MINUIT - DECOMPTE - 10_000;
    s.etat.minuit.etat = "tranche";
    Object.assign(s.etat, { debut: t - 10_000, fin: t });
    tomber(s);
    expect(q(s).phase).toBe("vote");
    const fin = s.etat.fin!;
    for (let i = 0; i < 5 && (s.etat.minuit.etat as string) !== "passe"; i++) tomber(s);
    expect(s.etat.minuit.etat).toBe("passe");
    expect(q(s).phase).toBe("vote");
    expect(s.etat.fin).toBeGreaterThan(fin);
  });

  test("les joueurs simulés écrivent et votent tout seuls", () => {
    const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial("g"), joueurs: [{ siege: 1, nom: "J1", retire: false, vu: T0 }], points: [] };
    agir(s, 1, { type: "ouvrir" }, T0);
    agir(s, 1, { type: "simules", combien: 9 }, T0);
    agir(s, 1, { type: "lancer", jeu: "anonymes" }, T0);
    ecrire(s, 1);
    expect(q(s).lettres).toHaveLength(10);
    tomber(s);
    const t = tomber(s);
    expect(Object.keys(q(s).voix)).toHaveLength(9);
    for (const [j, c] of Object.entries(q(s).voix)) expect(c).not.toBe(Number(j));
    geste(s, 1, "voter", t, { cible: 2 });
    expect(echeance(s.etat)).toBe(t + 1200);
  });
});
