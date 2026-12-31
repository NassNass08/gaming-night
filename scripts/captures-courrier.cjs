// Captures des Enveloppes (« lettres ») et de minuit (« minuit ») dans la vraie partie, sur une base locale : DATABASE_URL=… npm start, puis DATABASE_URL=… node scripts/captures-courrier.cjs lettres|minuit
const { chromium } = require("playwright");
const { Pool } = require("pg");
const { mkdirSync } = require("node:fs");
const { NOMS, dodo, controler } = require("./captures-commun.cjs");
const BASE = process.env.BASE ?? "http://localhost:3000";
const sortie = "captures/courrier";

(async () => {
  const url = process.env.DATABASE_URL;
  if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("Base locale seulement");
  const base = new Pool({ connectionString: url });
  const n = await chromium.launch();
  mkdirSync(sortie, { recursive: true });
  const ouvrir = async (l, h, adresse) => {
    const p = await (await n.newContext({ viewport: { width: l, height: h } })).newPage();
    p.on("pageerror", (e) => console.log("ERREUR", e.message));
    await p.goto(BASE + adresse, { waitUntil: "networkidle" });
    return p;
  };
  const post = async (c, chemin, data) => { const r = await c.post(BASE + chemin, { data: { id: crypto.randomUUID(), ...data } }); if (!r.ok()) console.log(chemin, JSON.stringify(data), await r.text()); return r.json(); };
  // L'hôte a le nom le plus long ; l'autre téléphone est grand.
  const hote = await ouvrir(375, 667, "/");
  const { vue: { code } } = await post(hote.context().request, "/api/soirees", { nom: NOMS[0] });
  const ami = await ouvrir(430, 932, "/");
  await post(ami.context().request, "/api/soirees/rejoindre", { nom: NOMS[1], code });
  const reqs = [hote.context().request, ami.context().request];
  for (const nom of NOMS.slice(2)) { const c = await n.newContext(); await post(c.request, "/api/soirees/rejoindre", { nom, code }); reqs.push(c.request); }
  const tv = await ouvrir(1920, 1080, `/tv/${code}`);
  await Promise.all([hote.reload(), ami.reload()]);
  const defauts = new Set();
  const voir = async (nom, attente = 500) => {
    await dodo(attente);
    for (const [p, s] of [[hote, "hote"], [ami, "ami"], [tv, "tv"]]) {
      await p.screenshot({ path: `${sortie}/${nom}-${s}.png` });
      for (const d of await p.evaluate(controler)) defauts.add(`${nom}-${s} ${d}`);
    }
  };
  const agir = async (i, action) => post(reqs[i], "/api/action", { action: { partie: (await etat()).partie.id, ...action } });
  const heure = async () => Number((await base.query("select (extract(epoch from clock_timestamp())*1000)::bigint t")).rows[0].t);
  /** Modifie l'état en base, comme si le temps avait passé. */
  const changer = async (f) => {
    const { rows: [r] } = await base.query("select id, etat, version from public.soirees where code = $1", [code]);
    const t = await heure();
    const ech = f(r.etat, t);
    await base.query("update public.soirees set etat = $2, version = version + 1, echeance = $3 where id = $1", [r.id, JSON.stringify(r.etat), ech]);
  };
  const etat = async () => (await (await reqs[0].get(`${BASE}/api/etat?v=0`)).json()).vue;
  const lire = async (page, suffixe) => {
    const b = await page.getByLabel("Lire la lettre").boundingBox();
    await page.mouse.move(b.x + 80, b.y + 60); await page.mouse.down();
    await voir(suffixe); await page.mouse.up();
  };
  const vague = (plis, ouvertes = {}, choix = {}) => (e, t) => { e.annonce = null; e.apres = null; e.courrier.n++; e.courrier.vague = { n: e.courrier.n, debut: t - 1000, fin: t + 179000, plis, table: NOMS.map((_, i) => i + 1), ouvertes: Object.fromEntries(Object.entries(ouvertes).map(([k]) => [k, t])), choix }; return t + 40000; };

  async function suite() {
  const annonce = (textes) => (e, t) => { e.courrier.vague = null; e.annonce = { textes, debut: t, fin: t + 7000 * textes.length }; return t + 7000 * textes.length; };
  await changer(annonce([{ titre: `${NOMS[0]} a donné 3 points à ${NOMS[2]}`, detail: "Demande-toi pourquoi." }])); await voir("09-annonce", 1500);
  await changer((e, t) => { e.annonce = null; e.courrier.vague = null; e.courrier.missions = [{ id: "E27", siege: 1, x: 2, y: 1, fin: 15 * 60000, reste: null, refusee: true }]; return t + 1e6; });
  await base.query("insert into public.points (soiree_id, partie, siege, points, motif) select id, 1, 1, 7, 'Lettre sous pli' from public.soirees where code = $1", [code]);
  await dodo(4500); await lire(hote, "10-poche");
  await hote.click("text=Valider ta mission"); await ami.click("text=Valider ta mission").catch(() => {}); await voir("11-temoin", 1400);
  await changer((e, t) => { e.courrier.missions = []; e.courrier.prochaine = 1e9; e.minuit.heure = t + 600000 + 1500; e.minuit.etat = "attend"; return t + 1500; });
  await voir("12-vote", 6500);
  await agir(1, { type: "voter", valeur: "B" }); await voir("13-vote-fait", 1500);
  await Promise.all(reqs.map((_, i) => i !== 1 && agir(i, { type: "voter", valeur: "A" }))); await voir("14-vote-ferme", 2600);
  await changer((e, t) => { e.annonce = null; e.minuit.heure = t + 52000; return t - 1; });
  await voir("15-decompte", 5500);
  const h = (await etat()).minuit.heure;
  await dodo(h - (await heure()) - 5000); await voir("16-decompte-fin", 400);
  await dodo(h - (await heure()) - 60);
  for (const x of [250, 600, 1300, 3200]) { await dodo(Math.max(0, h + x - (await heure()))); await Promise.all([[hote, "hote"], [ami, "ami"], [tv, "tv"]].map(([p, s]) => p.screenshot({ path: `${sortie}/17-minuit-${String(x).padStart(4, "0")}-${s}.png` }))); }
  await dodo(h + 13500 - (await heure())); await voir("18-apres-minuit", 500);
  await dodo(8000);
  await agir(0, { type: "lancer", jeu: "pov" }); await dodo(1500);
  await changer((e, t) => { e.minuit = { heure: t + 599000, simule: false, etat: "attend", debut: 0, fin: 0, voix: {}, gele: null }; return t + 14000; });
  await voir("19-minuit-dabord", 2500);
  await hote.click("text=Finir le jeu d'abord"); await hote.click("[aria-label='Ouvrir le guichet']"); await voir("20-guichet-minuit");
  for (let i = 0; i < 5; i++) await hote.click("h1:has-text('Gérer la partie')");
  await voir("21-repetition");
  }

  await agir(0, { type: "ouvrir" });
  for (const [siege, points] of [[1, 9], [2, 4], [3, 4], [7, 2]]) await agir(0, { type: "corriger", siege, points });
  if (process.argv[2] === "minuit") await suite();
  else {
  await voir("01-libre", 5000);
  await hote.click("[aria-label='Ouvrir le guichet']"); await voir("02-guichet");
  await hote.click("text=Régler les enveloppes"); await voir("03-courrier");
  await hote.click("text=Envoyer une enveloppe"); await dodo(6000);
  await voir("04-arrivee", 1500);

  // Chaque lettre du contenu, avec les noms les plus longs, lue sur le petit écran.
  const contenu = require("../docs/contenu.json");
  for (const l of contenu.enveloppes) {
    await changer(vague([{ id: l.id, siege: 1, x: 2, y: 3 }], { 1: 1, 2: 1 }));
    await dodo(1300);
    const nom = `05-lettre-${l.id}`;
    const b = await hote.getByLabel("Lire la lettre").boundingBox();
    await hote.mouse.move(b.x + 80, b.y + 60); await hote.mouse.down(); await dodo(420);
    await hote.screenshot({ path: `${sortie}/${nom}.png` });
    const trop = await hote.evaluate(() => { const f = document.querySelector(".feuille"); return f.scrollHeight - f.clientHeight; });
    if (trop > 1) defauts.add(`${nom} dépasse de ${trop} px`);
    await hote.mouse.up();
  }
  // Pire cas : les deux noms longs cités dans la lettre de Jo.
  await changer(vague([{ id: "E27", siege: 2, x: 1, y: 3 }], { 1: 1, 2: 1 })); await dodo(1300);
  await lire(ami, "06-lettre-longue"); await lire(hote, "07-lettre-vide");
  await agir(0, { type: "sceller", vague: (await etat()).vague.n, valeur: "A" }); await voir("08-scelle", 1500);

  }
  console.log(defauts.size ? [...defauts].join("\n") : "Aucun défaut.");
  await n.close(); await base.end();
})().catch((e) => { console.log(e); process.exit(1); });
