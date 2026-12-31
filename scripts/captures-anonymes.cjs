// Captures d'une vraie partie des Lettres anonymes, sur une base locale : npm start, puis DATABASE_URL=… node scripts/captures-anonymes.cjs
const { chromium } = require("playwright");
const { Client } = require("pg");
const { mkdirSync } = require("node:fs");
const { NOMS, dodo, controler } = require("./captures-commun.cjs");
const BASE = process.env.BASE ?? "http://localhost:3000";
if (!/@localhost[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Base locale seulement.");
const LONGUE = "J'ai dit à toute ma famille que j'avais raté mon train, alors que je regardais la fin d'une série dans ma voiture, garée devant leur maison, avec un sandwich au thon et la radio à fond. Deux heures. Oui.";
const TAILLES = [[375, 667], [390, 844], [430, 932]];

(async () => {
  const pg = new Client(process.env.DATABASE_URL);
  await pg.connect();
  const n = await chromium.launch();
  mkdirSync("captures/anonymes", { recursive: true });
  const defauts = new Set();
  const [hc, sc, tc] = await Promise.all([n.newContext(), n.newContext(), n.newContext({ viewport: { width: 1920, height: 1080 } })]);
  const nouvelle = async (c, l, h) => { const p = await c.newPage(); await p.setViewportSize({ width: l, height: h }); p.on("pageerror", (e) => console.log("ERREUR", e.message)); return p; };
  const hote = await nouvelle(hc, 390, 844);
  await hote.goto(BASE); await hote.click("text=Ouvrir ta soirée"); await hote.fill("input", NOMS[0]); await hote.keyboard.press("Enter"); await hote.waitForSelector("text=Le salon");
  const lire = (c) => c.request.get(`${BASE}/api/etat?v=0`).then((r) => r.json()).then((r) => r.vue);
  const { code } = await lire(hc);
  const entrer = (c, nom) => c.request.post(`${BASE}/api/soirees/rejoindre`, { data: { id: crypto.randomUUID(), nom, code } });
  await entrer(sc, "Jo");
  const autres = [];
  for (const nom of NOMS.slice(2)) { const c = await n.newContext(); await entrer(c, nom); autres.push(c); }
  const agir = async (c, action) => { const v = await lire(c); const r = await c.request.post(`${BASE}/api/action`, { data: { id: crypto.randomUUID(), action: { partie: v.partie.id, ...action } } }); if (!r.ok()) console.log(action.type, action.geste, await r.text()); };
  const geste = async (c, g, reste = {}) => agir(c, { type: "anonymes", geste: g, n: (await lire(c)).anonymes.n, ...reste });
  const etat = async () => (await pg.query("select etat from soirees where code = $1", [code])).rows[0].etat;
  /** L'étape dure le temps des captures. */
  const figer = () => pg.query("update soirees set etat = jsonb_set(etat, '{fin}', to_jsonb((etat->>'fin')::bigint + 300000)), echeance = echeance + 300000, version = version + 1 where code = $1", [code]);
  const avancer = async () => { const { n } = (await etat()).anonymes; await pg.query("update soirees set etat = jsonb_set(etat, '{fin}', to_jsonb((extract(epoch from now()) * 1000)::bigint - 1500)), echeance = (extract(epoch from now()) * 1000)::bigint, version = version + 1 where code = $1", [code]); while ((await etat()).anonymes.n === n) await dodo(100); };
  await agir(hc, { type: "ouvrir" });
  const joueur = await nouvelle(sc, 390, 844);
  const tv = await nouvelle(tc, 1920, 1080);
  await joueur.goto(`${BASE}/s/${code}`); await tv.goto(`${BASE}/tv/${code}`); await dodo(2500);
  const roles = { hote, joueur };
  const voir = async (nom, qui = ["hote", "joueur", "tv"], attente = 1900) => {
    await dodo(attente);
    for (const [l, h] of TAILLES) {
      await Promise.all(Object.values(roles).map((p) => p.setViewportSize({ width: l, height: h }))); await dodo(250);
      await Promise.all(qui.filter((q) => q !== "tv").map(async (q) => {
        await roles[q].screenshot({ path: `captures/anonymes/${nom}-${q}-${l}.png` });
        (await roles[q].evaluate(controler)).forEach((x) => defauts.add(`${nom}-${q}-${l} ${x}`));
      }));
    }
    if (qui.includes("tv")) { await tv.screenshot({ path: `captures/anonymes/${nom}-tv.png` }); (await tv.evaluate(controler)).forEach((x) => defauts.add(`${nom}-tv ${x}`)); }
  };
  const guichet = () => hote.click("[aria-label='Ouvrir le guichet']");
  await guichet(); await voir("00-soiree", ["hote"], 700);
  await hote.click("text=Choisir les jeux du menu"); await voir("01-interrupteur", ["hote"], 700); await hote.keyboard.press("Escape");
  await hote.click("text=Choisir un jeu"); await voir("02-choix", ["hote"], 700);
  await hote.click("[aria-label='Préparer Les Lettres anonymes']"); await voir("03-lancer", ["hote"], 700);
  await hote.click("text=Lancer Les Lettres anonymes");
  await voir("04-sujets");
  await joueur.click("text=Autres sujets"); await dodo(700);
  await joueur.locator("main ul button").first().click(); await voir("05-plume", ["joueur"], 700);
  await joueur.fill("textarea", LONGUE.slice(0, 200)); await voir("06-plume-longue", ["joueur"], 500);
  // Le clavier d'un iPhone couvre le bas de la page.
  await joueur.setViewportSize({ width: 375, height: 667 });
  await joueur.evaluate(() => { const v = window.visualViewport; Object.defineProperty(v, "height", { configurable: true, get: () => innerHeight - 300 }); v.dispatchEvent(new Event("resize")); });
  await dodo(400); await joueur.screenshot({ path: "captures/anonymes/07-clavier-joueur-375.png" });
  await joueur.evaluate(() => { delete window.visualViewport.height; window.visualViewport.dispatchEvent(new Event("resize")); });
  await joueur.click("text=Envoyer ma lettre"); await voir("08-envoyee");
  { const b = joueur.locator("[aria-description]").first(); await b.focus(); await joueur.keyboard.down("Enter"); await voir("09-relire", ["joueur"], 700); await joueur.keyboard.up("Enter"); }
  await guichet(); await voir("10-guichet", ["hote"], 700); await hote.keyboard.press("Escape");
  await joueur.click("[aria-label='Ouvrir ton menu']"); await voir("11-menu", ["joueur"], 700); await joueur.click("text=Relire ou retirer ta lettre"); await voir("12-ma-lettre", ["joueur"], 700); await joueur.keyboard.press("Escape");
  await avancer(); await voir("13-presque-vide");
  await hote.click("text=Donner 2 minutes de plus"); await dodo(500);
  for (const [i, c] of autres.entries()) await geste(c, "envoyer", { cible: 0, sujet: 9 + i % 3, texte: i % 2 ? "J'ai fait semblant de parler italien pendant tout un dîner." : LONGUE.slice(0, 200) });
  const tard = await n.newContext(); await tard.request.post(`${BASE}/api/soirees/rejoindre`, { data: { id: crypto.randomUUID(), nom: "Retard", code } });
  await avancer();
  // On garde une lettre longue d'un autre que l'hôte et Jo.
  for (let k = 0; k < 30; k++) { const o = (await etat()).anonymes.ouverte; if (o.auteur > 2 && o.texte.length > 150) break; await geste(hc, "passer"); }
  await figer(); await voir("14-lecture");
  await avancer(); await figer(); await voir("15-vote");
  const { auteur } = (await etat()).anonymes.ouverte;
  const nom = NOMS[auteur - 1];
  // La phase « votes » ne dure que 4 s.
  await joueur.locator("main ul button", { hasText: nom }).first().click(); await voir("16-vise", ["joueur"], 400);
  await joueur.click("text=/^Voter pour/"); await voir("17-vote-fait", ["joueur", "tv"], 700);
  for (const [i, c] of autres.entries()) if (i % 4 !== 3) await geste(c, "voter", { cible: i + 3 === 1 + (i % 7) ? 2 : 1 + (i % 7) });
  await avancer(); await figer(); await voir("18-votes");
  await avancer(); await voir("19-auteur");
  await guichet(); await voir("20-guichet-lettre", ["hote"], 700); await hote.keyboard.press("Escape"); await dodo(500);
  await hote.click("text=Lettre suivante"); await dodo(500); await avancer(); await avancer(); await avancer(); await voir("21-sans-vote");
  await agir(hc, { type: "arreter" }); await voir("22-bilan");
  await joueur.click("[aria-label='Ouvrir ton menu']"); await joueur.click("text=Relire les règles du jeu"); await voir("23-regles", ["joueur"], 700);
  // À cinq : deux lettres chacun.
  await joueur.keyboard.press("Escape");
  for (const j of (await lire(hc)).joueurs.slice(5)) await agir(hc, { type: "retirer", siege: j.siege });
  await agir(hc, { type: "lancer", jeu: "anonymes" }); await dodo(800);
  await geste(sc, "envoyer", { cible: 0, sujet: 9, texte: LONGUE.slice(0, 200) }); await voir("24-seconde", ["joueur"], 1500);
  await geste(sc, "envoyer", { cible: 1, sujet: 10, texte: LONGUE.slice(0, 200) }); await dodo(1500);
  { const b = joueur.locator("[aria-description]").first(); await b.focus(); await joueur.keyboard.down("Enter"); await voir("25-relire-deux", ["joueur"], 700); await joueur.keyboard.up("Enter"); }
  await agir(hc, { type: "annuler" });
  console.log(JSON.stringify(await etat()).match(/train|italien/) ? "LETTRE ENCORE EN BASE" : "Aucune lettre en base.");
  console.log(defauts.size ? [...defauts].join("\n") : "Aucun défaut.");
  await pg.end();
  await n.close();
})().catch((e) => { console.log(e); process.exit(1); });
