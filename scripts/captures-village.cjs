// Captures d'une vraie partie de Loup-Garou, sur une base locale : npm start, puis DATABASE_URL=… node scripts/captures-village.cjs
// Les cartes et les heures sont changées directement dans la base locale, pour voir chaque écran en une minute.
const { chromium } = require("playwright");
const { Client } = require("pg");
const { mkdirSync } = require("node:fs");
const { NOMS, dodo, controler } = require("./captures-commun.cjs");
const BASE = process.env.BASE ?? "http://localhost:3000";
if (!/@localhost[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Base locale seulement.");

(async () => {
  const db = new Client(process.env.DATABASE_URL);
  await db.connect();
  const n = await chromium.launch();
  mkdirSync("captures/village", { recursive: true });
  const nouvelle = async (l, h, adresse) => {
    const p = await (await n.newContext({ viewport: { width: l, height: h } })).newPage();
    p.on("pageerror", (e) => console.log("ERREUR", e.message));
    await p.goto(BASE + adresse, { waitUntil: "networkidle" });
    return p;
  };
  const defauts = new Set();
  const [hote, ami, grand] = await Promise.all([nouvelle(375, 667, "/"), nouvelle(375, 667, "/"), nouvelle(430, 932, "/")]);
  await hote.click("text=Ouvrir ta soirée"); await hote.fill("input", NOMS[0]); await hote.keyboard.press("Enter"); await hote.waitForSelector("text=Le salon");
  const lire = (p) => p.evaluate(async () => (await (await fetch("/api/etat?v=0")).json()).vue);
  const { code } = await lire(hote);
  const entrer = (p, nom) => p.context().request.post(`${BASE}/api/soirees/rejoindre`, { data: { id: crypto.randomUUID(), nom, code } });
  await entrer(ami, "Jo"); await entrer(grand, "Léa B."); await Promise.all([ami.reload(), grand.reload()]);
  for (const nom of NOMS.slice(3)) { const c = await n.newContext(); await c.request.post(`${BASE}/api/soirees/rejoindre`, { data: { id: crypto.randomUUID(), nom, code } }); }
  const tv = await nouvelle(1920, 1080, `/tv/${code}`);
  const vues = [[hote, "hote"], [ami, "ami"], [grand, "grand"], [tv, "tv"]];
  const voir = async (nom, qui = vues) => {
    await dodo(1500);
    await Promise.all(qui.map(async ([p, suffixe]) => {
      await p.screenshot({ path: `captures/village/${nom}-${suffixe}.png` });
      (await p.evaluate(controler)).forEach((x) => defauts.add(`${nom}-${suffixe} ${x}`));
    }));
  };
  const agir = async (p, action) => { const v = await lire(p); const r = await p.context().request.post(`${BASE}/api/action`, { data: { id: crypto.randomUUID(), action: { partie: v.partie.id, ...action } } }); if (!r.ok()) console.log(action.type, action.geste, await r.text()); };
  const geste = async (p, g, cible = null) => agir(p, { type: "loup", geste: g, n: (await lire(p)).loup.n, cible });
  /** Change l'état dans la base locale. */
  const changer = (f, ...v) => db.query(`update public.soirees set etat = ${f}, version = version + 1 where code = '${code}'`, v);
  const carte = (siege, qui) => changer("jsonb_set(etat, $1, $2)", ["loup", "cartes", String(siege)], JSON.stringify(qui));
  /** Va au bout du moment en cours, ou à la fin de la phrase. */
  const sauter = async () => { const t = Date.now(); await db.query(`update public.soirees set etat = jsonb_set(etat, '{fin}', to_jsonb($1::bigint)), echeance = $1, version = version + 1 where code = '${code}'`, [t]); await dodo(2300); };
  const parler = async () => { const v = await lire(hote); const d = Date.now() - v.debut - v.loup.action - 300; if (d < 0) await db.query(`update public.soirees set etat = jsonb_set(jsonb_set(etat, '{debut}', to_jsonb(((etat->>'debut')::bigint + $1::bigint))), '{fin}', to_jsonb(((etat->>'fin')::bigint + $1::bigint))), version = version + 1 where code = '${code}'`, [Math.round(d)]); };
  const appel = async (qui) => { for (let i = 0; i < 12; i++) { const { loup } = await lire(hote); if (loup.phase === "appel" && loup.appel === qui) return parler(); await sauter(); } throw new Error(qui); };
  const jusqua = async (ph) => { for (let i = 0; i < 12; i++) { if ((await lire(hote)).loup.phase === ph) return; await sauter(); } throw new Error(ph); };

  await agir(hote, { type: "ouvrir" });
  await dodo(1200);
  await hote.click("[aria-label='Ouvrir le guichet']"); for (let i = 0; i < 5; i++) await hote.click("text=Gérer la soirée");
  await voir("01-repetition", [vues[0]]);
  await hote.keyboard.press("Escape"); await hote.click("text=Lancer la suite"); await voir("02-suite", [vues[0]]);
  await hote.click("text=Préparer un Loup-Garou"); await voir("03-personnages", [vues[0]]);
  await hote.click("text=Mystère"); await voir("04-mystere", [vues[0]]);
  await hote.click("text=Régler les temps"); await voir("05-temps", [vues[0]]);
  await hote.click("text=Vérifier la voix"); await voir("06-voix", [vues[0]]);
  await hote.click("text=Faire parler la voix"); await hote.click("text=On l'entend bien"); await hote.click("text=Lancer le Loup-Garou");
  await dodo(1500);
  // Les cartes : 1 et 4 loups avec 5 ; le 2 change de carte à chaque appel.
  for (let j = 1; j <= 15; j++) await carte(j, j === 4 ? "loup-noir" : [5, 6].includes(j) ? "loup" : "villageois");
  await carte(2, "voyante"); await carte(3, "chasseur"); await carte(7, "sorciere");
  await grand.click("[aria-label='Retourner ma carte']"); await grand.click("text=J'ai vu ma carte");
  await voir("10-distribution");
  await geste(hote, "commencer"); await voir("11-tombee");
  await appel("voyante"); await ami.click("button:has-text('Hugo')"); await voir("12-voyante"); await geste(ami, "regarder", 4); await voir("13-vision", [vues[1], vues[3]]);
  await carte(7, "villageois"); await appel("loup"); await carte(2, "loup"); await dodo(1200); await ami.click("button:has-text('Marie-Charlotte')"); await voir("14-loups", [vues[1], vues[2]]);
  await changer("jsonb_set(etat, '{loup,choix}', $1)", JSON.stringify({ 2: 1, 4: 1, 5: 1, 6: 1 })); await voir("15-devorer", [vues[1]]);
  await carte(2, "loup-noir"); await carte(4, "loup"); await geste(ami, "devorer", 1); await voir("16-mordre", [vues[1]]); await geste(ami, "infecter"); await voir("16-fini", [vues[1]]); await carte(4, "loup-noir");
  await carte(2, "sorciere"); await appel("sorciere"); await voir("17-sauver", [vues[1]]); await geste(ami, "sauver"); await voir("18-poison", [vues[1]]); await ami.click("button:has-text('Léa B.')"); await voir("19-poison-choisi", [vues[1]]);
  await geste(ami, "empoisonner", 3);
  await jusqua("aube"); await voir("20-aube"); await jusqua("annonce"); await voir("21-annonce");
  await jusqua("tir"); await parler(); await voir("22-tir"); await geste(grand, "tirer", 4); await dodo(2500); await voir("23-emporte");
  await jusqua("relire"); await voir("23-relire"); const relire = await hote.locator("[aria-label='Relire ma carte']").boundingBox(); await hote.mouse.move(relire.x + 40, relire.y + 60); await hote.mouse.down(); await voir("23-relire-ouverte", [vues[0]]); await hote.mouse.up(); await jusqua("debat"); await voir("24-debat"); await hote.click("[aria-label='Ouvrir le guichet']"); await voir("25-menu", [vues[0]]); await hote.keyboard.press("Escape");
  await geste(hote, "voter"); await voir("26-vote"); await jusqua("designation"); await voir("27-designation"); await hote.click("button:has-text('Égalité')"); await voir("28-egalite", [vues[0]]);
  await carte(2, "idiot"); await geste(hote, "designer", 2); await voir("29-verdict"); await jusqua("annonce"); await voir("30-idiot");
  await jusqua("tombee"); await agir(hote, { type: "pause" }); await voir("31-pause"); await agir(hote, { type: "reprendre" });
  await appel("loup"); await carte(2, "loup"); await dodo(1200); await jusqua("debat"); await carte(2, "idiot"); await geste(hote, "voter"); await voir("26-vote-idiot", [vues[1]]); await jusqua("designation"); await geste(hote, "designer", 5); await jusqua("annonce"); await voir("31-elimine"); await carte(2, "villageois"); await carte(6, "villageois"); await sauter(); await dodo(1500); await voir("32-fin");
  await agir(hote, { type: "passer", instant: (await lire(hote)).instant }); await voir("33-bilan");
  console.log(defauts.size ? [...defauts].join("\n") : "Aucun défaut.");
  await n.close(); await db.end();
})().catch((e) => { console.log(e); process.exit(1); });
