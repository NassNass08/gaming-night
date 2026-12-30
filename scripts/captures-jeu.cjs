// Captures de la vraie partie, sur une base locale : npm start, puis node scripts/captures-jeu.cjs
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");
const BASE = process.env.BASE ?? "http://localhost:3100";
const NOMS = ["Marie-Charlotte de la Rochefoucauld", "Jo", "Léa B.", "Léa M.", "Karim", "Inès", "Hugo", "Sarah", "Tom", "Yanis", "Chloé", "Malik", "Zoé", "Paul", "Jade"];
const dodo = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const n = await chromium.launch();
  mkdirSync("captures/jeu", { recursive: true });
  const tailles = [[375, 667], [430, 932]];
  const nouvelle = async (l, h, adresse) => {
    const c = await n.newContext({ viewport: { width: l, height: h } });
    const p = await c.newPage();
    p.on("pageerror", (e) => console.log("ERREUR", e.message));
    await p.goto(BASE + adresse, { waitUntil: "networkidle" });
    return p;
  };
  const defauts = new Set();
  const vues = [];
  const voir = async (nom) => {
    await dodo(450);
    for (const [p, suffixe] of vues) {
      await p.screenshot({ path: `captures/jeu/${nom}-${suffixe}.png` });
      const d = await p.evaluate(() => {
        const c = document.querySelector("[class*='container-type']")?.getBoundingClientRect();
        if (!c) return [];
        const r = [];
        if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth) r.push("la page défile");
        for (const e of document.querySelectorAll("main *")) {
          if (e.closest("svg") || e.closest(".cire") || e.closest("[aria-hidden=true]")) continue;
          const b = e.getBoundingClientRect();
          const texte = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim());
          const quoi = (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30);
          if (texte && (b.left < c.left - 1 || b.right > c.right + 1 || (!e.closest("[class*=overflow-y-auto]") && (b.bottom > c.bottom + 1 || b.top < c.top - 1)))) r.push(`sort du cadre : ${quoi}`);
          if (e.tagName === "BUTTON" && b.height && b.height < 55.5) r.push(`cible de ${Math.round(b.height)} px : ${quoi}`);
          if (e.classList.contains("min-h-0") && getComputedStyle(e).overflowY === "visible" && e.scrollHeight > e.clientHeight + 2 && !e.querySelector(".feuille, .rev-bas")) r.push(`déborde de ${e.scrollHeight - e.clientHeight} px : ${quoi}`);
        }
        return [...new Set(r)];
      });
      d.forEach((x) => defauts.add(`${nom}-${suffixe} ${x}`));
    }
  };
  const hote = await nouvelle(...tailles[0], "/");
  const ami = await nouvelle(...tailles[1], "/");
  vues.push([hote, "hote"], [ami, "ami"]);
  await voir("01-porte");
  await hote.click("text=Ouvrir ta soirée");
  await ami.click("text=Rejoindre une soirée");
  await voir("02-registre");
  await hote.fill("input", NOMS[0]); await hote.keyboard.press("Enter");
  await hote.waitForSelector("text=Le salon");
  await voir("03-salon-seul");
  const { vue } = await hote.evaluate(async () => (await fetch("/api/etat?v=0")).json());
  const { code } = vue;
  await ami.fill("input", code); await ami.keyboard.press("Enter");
  await ami.fill("input", "Jo"); await ami.keyboard.press("Enter");
  await ami.waitForSelector("text=Le salon");
  const req = async (id, nom) => { const c = await n.newContext(); const r = await c.request.post(`${BASE}/api/soirees/rejoindre`, { data: { id, nom, code } }); if (!r.ok()) console.log(await r.text()); return c; };
  const autres = [];
  for (const nom of NOMS.slice(2)) autres.push(await req(crypto.randomUUID(), nom));
  const tv = await nouvelle(1920, 1080, `/tv/${code}`);
  vues.push([tv, "tv"]);
  await dodo(1200);
  await voir("04-salon");
  const agir = (c, action) => (c.request ?? c.context().request).post(`${BASE}/api/action`, { data: { id: crypto.randomUUID(), action } });
  await agir(hote, { type: "ouvrir" });
  for (const [siege, points] of [[1, 9], [2, 4], [3, 4], [7, 2]]) await agir(hote, { type: "corriger", siege, points });
  await dodo(1500);
  await voir("05-libre");
  await hote.click("[aria-label='Ouvrir le guichet']"); await ami.click("[aria-label='Voir ta place']");
  await voir("06-guichet");
  await hote.click("text=Gérer les joueurs");
  const b = await ami.locator("[aria-label='Lire la lettre']").boundingBox();
  await ami.mouse.move(b.x + 80, b.y + 60); await ami.mouse.down();
  await voir("07-joueurs");
  await ami.mouse.up();
  await hote.click("button:has-text('Marie-Charlotte')");
  await voir("08-dossier");
  await hote.click("text=Revenir en arrière"); await hote.click("button:has-text('Karim')");
  await voir("09-dossier");
  await hote.keyboard.press("Escape"); await ami.keyboard.press("Escape");
  const etat = () => hote.evaluate(async () => (await (await fetch("/api/etat?v=0")).json()).vue);
  const passer = async () => agir(hote, { type: "passer", instant: (await etat()).instant });
  await agir(hote, { type: "lancer", jeu: "pov" }); await dodo(4300);
  await voir("10-rencontre"); await passer(); await dodo(1200);
  await voir("11-nego");
  await agir(hote, { type: "pause" }); await dodo(1200); await voir("12-pause"); await agir(hote, { type: "reprendre" });
  await passer(); await dodo(1200);
  await voir("13-choix");
  const tous = [hote, ami, ...autres];
  const m = (await etat()).manche;
  await Promise.all(tous.slice(1).map((c, i) => agir(c, { type: "choisir", manche: 1, valeur: i + 1 === m.parieur ? "un-vol" : i % 2 ? "vol" : "partage" })));
  await dodo(1200);
  await voir("14-choix-fait");
  await agir(hote, { type: "choisir", manche: 1, valeur: m.parieur === 0 ? "un-vol" : "partage" });
  await dodo(2300); await voir("15-avant-duel");
  await dodo(4600); await voir("16-duel");
  for (;;) { const v = await etat(); if (v.etape !== "revel") break; await passer(); await dodo(400); }
  // On va vite jusqu'à la fin du jeu.
  for (;;) { const v = await etat(); if (v.etape === "bilan") break; await passer(); await dodo(120); }
  await dodo(1300); await voir("17-bilan"); await passer(); await dodo(4300);
  await hote.click("[aria-label='Ouvrir le guichet']"); await voir("18-guichet-finale"); await hote.keyboard.press("Escape");
  await agir(hote, { type: "clore" }); await dodo(2500); await voir("19-bonus");
  await passer(); await dodo(1500); await voir("20-moments");
  await passer(); await dodo(1200); await voir("21-podium-arrive"); await dodo(5500); await voir("22-podium");
  console.log(defauts.size ? [...defauts].join("\n") : "Aucun défaut.");
  await n.close();
})().catch((e) => { console.log(e); process.exit(1); });
