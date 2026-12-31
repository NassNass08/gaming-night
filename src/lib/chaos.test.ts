// Des soirées jouées n'importe comment : arrivées, départs, doubles appuis, minuit au mauvais moment. Rien ne doit figer la table.
import { describe, expect, test } from "vitest";
import { TOUS, parDefaut } from "./loup";
import { actifs, agir, avancer, completer, echeance, etatInitial, instant, MINUIT, Refus, revenir, total, veiller, type Action, type Soiree } from "./moteur";
import { hasard } from "./tirage";
import { vuePour } from "./vue";

/** Une position est -1 quand quelqu'un manque à la liste : l'écran afficherait « undefined ». */
function verifierVue(s: Soiree, siege: number | null) {
  const v = vuePour(s, siege);
  const n = v.joueurs.length;
  const places = [...(v.manche ? [...v.manche.paires.flat(), ...v.manche.repondu, ...(v.manche.duel?.paire ?? [])] : []), ...(v.enquete ? [...v.enquete.enqueteurs, ...(v.enquete.auteur === null ? [] : [v.enquete.auteur])] : []), ...(v.anonymes ? [...v.anonymes.candidats, ...v.anonymes.repondu, ...v.anonymes.voix.flat(), ...(v.anonymes.revele ? [v.anonymes.revele.auteur] : [])] : []), ...v.coeurs, ...(v.vague ? [...v.vague.table, ...v.vague.repondu] : []), ...(v.vol ? [v.vol.voleur, v.vol.vole] : []), ...(v.loup ? [...v.loup.annonces, ...v.loup.prets, ...v.loup.pouvoir.meute.map((m) => m.j), ...(v.loup.elu === null ? [] : [v.loup.elu])] : []), ...(v.minuit.vote?.repondu ?? [])];
  expect(places.every((p) => p >= 0 && p < n), `${s.etat.etape} ${JSON.stringify(places)}`).toBe(true);
  // Le dernier parti emporte le guichet : n'importe qui peut alors le reprendre.
  if (s.joueurs.some((j) => j.siege === s.etat.hote && !j.retire)) expect(v.hote).toBeGreaterThanOrEqual(0);
  expect(v.joueurs.every((j) => j.points >= 0)).toBe(true);
  expect(JSON.stringify([v.annonce, v.poche, v.temoin, v.avis])).not.toMatch(/undefined|\{[A-Z]\}|null (a|est)/);
}

const GRAINES = Number(process.env.CHAOS ?? 60);
describe("le chaos", () => {
  test.each(Array.from({ length: GRAINES }, (_, i) => i + Number(process.env.CHAOS_DEPUIS ?? 0)))("soirée %i", (g) => {
    const alea = hasard(`chaos:${g}`);
    const entier = (n: number) => Math.floor(alea() * n);
    const parmi = <T,>(l: readonly T[]) => l[entier(l.length)];
    const ab = () => parmi(["A", "B"] as const);
    let t = MINUIT - 3 * 3_600_000 + entier(3 * 3_600_000);
    const s: Soiree = { code: "BCDF", version: 1, etat: etatInitial(`g${g}`), joueurs: [], points: [] };
    const arriver = () => { if (actifs(s).length < 16) s.joueurs.push({ siege: s.joueurs.length + 1, nom: `J${s.joueurs.length + 1}`, retire: false, vu: t }); };
    for (let i = 0; i < 3 + entier(13); i++) arriver();
    const journal: string[] = [];

    const action = (): [number, Action] => {
      const e = s.etat;
      const partie = alea() < 0.95 ? e.compteur : e.compteur - 1;
      const la = actifs(s);
      const siege = parmi(la.length ? la : [1]);
      const cible = parmi(s.joueurs).siege;
      const l = e.loup;
      const q = e.enquete;
      const c = e.courrier;
      const v = c.vague;
      const quotidien: [number, Action][] = [];
      if (v) quotidien.push([siege, { type: "decacheter", vague: v.n }], [siege, { type: "sceller", vague: v.n, valeur: ab() }]);
      if (c.missions[0]) { const m = parmi(c.missions); quotidien.push([parmi(m.sieges), { type: "mission" }], [m.juge ?? siege, { type: "temoin", mission: m.id, oui: alea() < 0.5 }], [siege, { type: "accuser", siege: cible }]); }
      if (c.pactes[0]) { const p = parmi(c.pactes); quotidien.push([parmi(p.sieges), { type: "trancher", pacte: p.id, valeur: ab() }]); }
      if (e.minuit.etat === "vote") quotidien.push([siege, { type: "voter", valeur: ab() }]);
      const m = e.manches.at(-1);
      if (m && e.etape === "choix") for (let i = 0; i < 3; i++) quotidien.push([siege, { type: "choisir", partie, manche: m.numero, valeur: siege === m.parieur ? "un-vol" : parmi(["partage", "vol"]) }]);
      if (m && e.etape === "rencontre") quotidien.push([siege, { type: "ecouter", partie, manche: m.numero, paire: entier(3) }]);
      if (l) {
        const seul = l.phase === "distribution" ? siege : (la.find((j) => l.cartes[j] === l.appels[l.rang]) ?? l.chasseur ?? siege);
        for (const geste of ["pret", "regarder", "viser", "devorer", "infecter", "sauver", "empoisonner", "tirer"] as const) quotidien.push([alea() < 0.8 ? seul : siege, { type: "loup", partie, geste, n: l.n, cible: alea() < 0.2 ? null : cible }]);
        for (const geste of ["commencer", "voter", "designer", "designer", "designer", "egalite", "corriger", "voix", "repeter", "prolonger"] as const) quotidien.push([e.hote, { type: "loup", partie, geste, n: l.n, cible: alea() < 0.2 ? null : cible }]);
      }
      if (q) for (const geste of ["ecrire", "entrer", "tenter", "renoncer", "trouve", "rate", "annuler", "reveler"] as const) quotidien.push([siege, { type: "regle", partie, geste, n: q.n, texte: "Une règle" }]);
      const a = e.anonymes;
      if (a) {
        const miennes = a.lettres.filter((x) => x.auteur === siege);
        for (const geste of ["envoyer", "envoyer", "envoyer", "sujets", "retirer", "voter", "voter", "voter"] as const) quotidien.push([siege, { type: "anonymes", partie, geste, n: a.n, sujet: entier(24), texte: "aveu", cible: geste === "envoyer" ? miennes.length : geste === "sujets" ? (a.pages[siege] ?? 0) : geste === "retirer" ? (miennes[0]?.id ?? entier(9)) : cible }]);
        for (const geste of ["suivante", "suivante", "passer", "prolonger"] as const) quotidien.push([e.hote, { type: "anonymes", partie, geste, n: a.n }]);
      }
      if (quotidien.length && alea() < 0.75) return parmi(quotidien);
      const n = la.length;
      const duGuichet: Action[] = [
        { type: "ouvrir" }, { type: "ouvrir" }, { type: "enveloppe" }, { type: "enveloppe" }, { type: "enveloppe" }, { type: "simuler" }, { type: "minuit" }, { type: "clore" }, { type: "rouvrir" }, { type: "rejouer" }, { type: "zero" }, { type: "retablir" }, { type: "resync" },
        { type: "lancer", partie, jeu: "pov" }, { type: "lancer", partie, jeu: "pov", reglages: { manches: parmi([1, 2, 3, 4] as const), nego: 30 } }, { type: "lancer", partie, jeu: "finale" },
        { type: "lancer", partie, jeu: "loup", loup: { ...parDefaut(n), voix: parmi(["hote", "tv"] as const) } }, { type: "lancer", partie, jeu: "loup", loup: { ...parDefaut(n), voix: "hote" } },
        { type: "lancer", partie, jeu: "regle", regle: { minutes: 8, enqueteurs: la.slice(0, 1 + entier(4)) } },
        { type: "lancer", partie, jeu: "anonymes" }, { type: "lancer", partie, jeu: "anonymes" }, { type: "interrupteur", jeu: "anonymes", oui: alea() < 0.7 },
        { type: "pause", partie }, { type: "reprendre", partie }, { type: "reprendre", partie }, { type: "recommencer", partie }, { type: "arreter", partie }, { type: "annuler", partie }, { type: "annuler", partie, reglages: true }, { type: "annuler-points", partie },
        { type: "passer", partie, instant: instant(e) }, { type: "passer", partie, instant: instant(e) }, { type: "retirer", siege: cible }, { type: "ramener", siege: cible }, { type: "confier", siege: cible }, { type: "corriger", siege: cible, points: entier(20) - 10 }, { type: "renommer", siege: cible, nom: `N${entier(99)}` },
        { type: "courrier", mode: parmi(["normal", "rare", "pause"] as const) }, { type: "arret", heure: parmi([null, 1, 2]) }, { type: "simules", combien: entier(4) }, { type: "essai", ou: "tv" },
      ];
      return alea() < 0.15 ? [siege, parmi<Action>([{ type: "quitter" }, { type: "guichet" }, { type: "revenir" }])] : [e.hote, parmi(duGuichet)];
    };

    try {
      for (let i = 0; i < 700; i++) {
        t += parmi([50, 400, 1500, 5000, 20_000, 70_000]);
        // Comme le serveur : un relevé fait avancer d'un cran, sans jamais échouer.
        for (let k = 0; k < 6; k++) {
          const avant = JSON.stringify(s.etat);
          if (!veiller(s, t) && !avancer(s, t)) break;
          expect(JSON.stringify(s.etat), "avancer n'a rien changé").not.toBe(avant);
        }
        for (const j of s.joueurs) if (alea() < 0.8) j.vu = t;
        if (alea() < 0.02) arriver();
        if (alea() < 0.03) { const parti = s.joueurs.find((j) => j.retire && s.etat.partis.includes(j.siege)); if (parti) try { revenir(s, parti.siege, t); } catch (e) { if (!(e instanceof Refus)) throw e; } }
        const [siege, a] = action();
        // Un refus annule tout, comme la transaction du serveur.
        const secours = structuredClone(s);
        try {
          avancer(s, t);
          journal.push(`${s.etat.etape} ${siege} ${JSON.stringify(a)}`);
          agir(s, siege, a, t);
        } catch (e) {
          if (!(e instanceof Refus)) throw e;
          Object.assign(s, secours);
        }
        s.etat = completer(JSON.parse(JSON.stringify(s.etat)));
        for (const j of [null, ...s.joueurs.map((x) => x.siege)]) if (j === null || i % 10 === 0 || j === siege) verifierVue(s, j);
        expect(s.joueurs.every((j) => total(s, j.siege) >= 0)).toBe(true);
        // Un jeu qui n'attend personne a toujours une suite prévue.
        const { etape, pause, loup, enquete } = s.etat;
        if (pause === null && ["rencontre", "nego", "choix", "revel", "bilan", "bonus", "moments"].includes(etape)) expect(echeance(s.etat)).not.toBeNull();
        if (pause === null && loup && !["distribution", "designation"].includes(loup.phase)) expect(echeance(s.etat)).not.toBeNull();
        if (pause === null && enquete && ["enquete", "verdict"].includes(enquete.phase)) expect(echeance(s.etat)).not.toBeNull();
        const { anonymes } = s.etat;
        if (pause === null && anonymes && !["manque", "auteur"].includes(anonymes.phase)) expect(echeance(s.etat)).not.toBeNull();
        // Dès que le jeu n'est plus là, plus une lettre nulle part.
        expect(etape === "anonymes").toBe(anonymes !== null);
        if (!anonymes) expect(JSON.stringify(s)).not.toContain("aveu");
        if (loup) expect(Object.values(loup.cartes).every((c) => TOUS.includes(c))).toBe(true);
      }
    } catch (e) {
      throw new Error(`${(e as Error).message}\n${journal.slice(-14).join("\n")}\n${(e as Error).stack?.split("\n").slice(1, 6).join("\n")}`);
    }
  });
});
