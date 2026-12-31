// Captures d'une vraie partie de Trouve la règle, sur une base locale : npm start, puis DATABASE_URL=… node scripts/captures-regle.cjs
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");
const { NOMS, dodo, controler } = require("./captures-commun.cjs");
const BASE = process.env.BASE ?? "http://localhost:3000";
if (!/@localhost[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Base locale seulement.");
const LONGUE = "Avant de répondre, on regarde toujours la personne assise à sa gauche, puis on glisse le nom d'un fromage dans la phrase, l'air très sérieux ok";
const TAILLES = [[375, 667], [390, 844], [430, 932]];

(async () => {
  const n = await chromium.launch();
  mkdirSync("captures/regle", { recursive: true });
  const defauts = new Set();
  const [hc, sc, tc] = await Promise.all([n.newContext(), n.newContext(), n.newContext({ viewport: { width: 1920, height: 1080 } })]);
  const nouvelle = async (c, l, h) => { const p = await c.newPage(); await p.setViewportSize({ width: l, height: h }); p.on("pageerror", (e) => console.log("ERREUR", e.message)); return p; };
  const hote = await nouvelle(hc, 390, 844);
  await hote.goto(BASE); await hote.click("text=Ouvrir ta soirée"); await hote.fill("input", NOMS[0]); await hote.keyboard.press("Enter"); await hote.waitForSelector("text=Le salon");
  const lire = (c) => c.request.get(`${BASE}/api/etat?v=0`).then((r) => r.json()).then((r) => r.vue);
  const { code } = await lire(hc);
  const entrer = (c, nom) => c.request.post(`${BASE}/api/soirees/rejoindre`, { data: { id: crypto.randomUUID(), nom, code } });
  await entrer(sc, "Jo");
  for (const nom of NOMS.slice(2, 13)) await entrer(await n.newContext(), nom);
  const agir = async (c, action) => { const v = await lire(c); const r = await c.request.post(`${BASE}/api/action`, { data: { id: crypto.randomUUID(), action: { partie: v.partie.id, ...action } } }); if (!r.ok()) console.log(action.type, action.geste, await r.text()); };
  const geste = async (c, g, texte) => agir(c, { type: "regle", geste: g, n: (await lire(c)).enquete.n, texte });
  await agir(hc, { type: "ouvrir" });
  const suspect = await nouvelle(sc, 390, 844);
  const tv = await nouvelle(tc, 1920, 1080);
  await suspect.goto(`${BASE}/s/${code}`); await tv.goto(`${BASE}/tv/${code}`); await dodo(2500);
  const roles = { enqueteur: hote, suspect };
  const voir = async (nom, qui = ["enqueteur", "suspect", "tv"]) => {
    await dodo(1700);
    for (const [l, h] of TAILLES) {
      await Promise.all(Object.values(roles).map((p) => p.setViewportSize({ width: l, height: h }))); await dodo(250);
      await Promise.all(qui.filter((q) => q !== "tv").map(async (q) => {
        await roles[q].screenshot({ path: `captures/regle/${nom}-${q}-${l}.png` });
        (await roles[q].evaluate(controler)).forEach((x) => defauts.add(`${nom}-${q}-${l} ${x}`));
      }));
    }
    if (qui.includes("tv")) { await tv.screenshot({ path: `captures/regle/${nom}-tv.png` }); (await tv.evaluate(controler)).forEach((x) => defauts.add(`${nom}-tv ${x}`)); }
  };
  await hote.click("text=Choisir un jeu"); await voir("00-choix", ["enqueteur"]);
  await hote.click("[aria-label='Préparer Trouve la règle']"); await voir("01-reglages", ["enqueteur"]);
  await hote.keyboard.press("Escape");
  const ordre = [1, 5, 11];
  await agir(hc, { type: "lancer", jeu: "regle", regle: { minutes: 10, enqueteurs: ordre } });
  await voir("02-ecriture");
  await suspect.fill("textarea", "On touche son oreille avant de mentir"); await voir("03-tapee", ["suspect"]);
  await suspect.click("text=Enregistrer la règle"); await voir("04-enregistree", ["suspect"]);
  await suspect.click("text=Faire entrer les enquêteurs"); await voir("05-verrou", ["suspect"]);
  await suspect.click("text=Corriger la règle"); await suspect.fill("textarea", LONGUE); await voir("06-longue", ["suspect"]);
  await suspect.click("text=Enregistrer la règle"); await dodo(800); await suspect.click("text=Faire entrer les enquêteurs"); await voir("07-verrou-longue", ["suspect"]); await suspect.click("text=Faire entrer les enquêteurs");
  await voir("08-enquete");
  const lettre = async (nom) => { const b = suspect.locator("button.lettre, .lettre button, [aria-description]").first(); await b.focus(); await suspect.keyboard.down("Enter"); await voir(nom, ["suspect"]); await suspect.keyboard.up("Enter"); };
  await lettre("09-relire");
  await hote.click("[aria-label='Ouvrir le guichet']"); await voir("10-guichet", ["enqueteur"]); await hote.keyboard.press("Escape");
  await geste(hc, "tenter"); await voir("11-essai"); await lettre("12-relire-essai");
  await geste(sc, "rate"); await dodo(300); await voir("13-verdict", ["enqueteur", "suspect"]); await dodo(4500);
  await voir("14-enquete-un-rate");
  await agir(hc, { type: "pause" }); await voir("15-pause"); await agir(hc, { type: "reprendre" });
  await geste(hc, "tenter"); await geste(sc, "trouve"); await dodo(5500); await voir("16-revelee-longue");
  await hote.click("text=Rejouer avec d'autres enquêteurs"); await voir("17-rejouer", ["enqueteur"]); await hote.keyboard.press("Escape");
  await agir(hc, { type: "lancer", jeu: "regle", regle: { minutes: 8, enqueteurs: [1] } });
  await geste(sc, "ecrire", "On touche son oreille avant de mentir"); await geste(sc, "entrer"); await geste(hc, "reveler"); await dodo(1500); await voir("18-revelee");
  console.log(defauts.size ? [...defauts].join("\n") : "Aucun défaut.");
  await n.close();
})().catch((e) => { console.log(e); process.exit(1); });
