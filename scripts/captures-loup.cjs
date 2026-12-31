// Captures des maquettes du Loup-Garou. Usage : BASE=http://localhost:3001 node scripts/captures-loup.cjs [écran…]
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");
const BASE = process.env.BASE ?? "http://localhost:3000";
const voulus = process.argv.slice(2).map(Number);

function controler() {
  const c = document.querySelector("[data-cadre]").getBoundingClientRect();
  const defauts = [];
  if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight + 1) defauts.push("la page déborde");
  for (const e of document.querySelectorAll("[data-cadre] *")) {
    if (e.closest("svg, [aria-hidden=true], .sr-only, .invisible, .cire")) continue;
    const b = e.getBoundingClientRect();
    const texte = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const nom = (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 40);
    if (texte && !e.closest("[class*=overflow-y-auto]") && (b.bottom > c.bottom + 1 || b.top < c.top - 1 || b.right > c.right + 1 || b.left < c.left - 1)) defauts.push(`sort du cadre « ${nom} »`);
    if (texte && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !e.classList.contains("truncate")) defauts.push(`texte trop large « ${nom} »`);
    if (e.tagName === "BUTTON" && b.height < 43.5) defauts.push(`cible de ${Math.round(b.height)} px « ${nom} »`);
    if (e.classList.contains("min-h-0") && getComputedStyle(e).overflowY === "visible" && e.scrollHeight > e.clientHeight + 2) defauts.push(`déborde de ${e.scrollHeight - e.clientHeight} px « ${nom} »`);
  }
  return [...new Set(defauts)];
}

async function serie(nav, l, h, pire) {
  const page = await nav.newPage({ viewport: { width: l, height: h } });
  const dossier = `captures/loup-${l}${pire ? "-pire" : ""}`;
  mkdirSync(dossier, { recursive: true });
  const defauts = [];
  page.on("pageerror", (e) => defauts.push(`ERREUR ${e.message}`));
  await page.goto(`${BASE}/maquettes/loup-garou`, { waitUntil: "networkidle" });
  if (pire) await page.click("text=Pire cas");
  const voir = async (nom) => {
    await page.screenshot({ path: `${dossier}/${nom}.png` });
    for (const d of await page.evaluate(controler)) defauts.push(`${l}${pire ? " pire" : ""} ${nom} : ${d}`);
  };
  const tenir = async (etiquette, ms) => {
    const b = await page.getByLabel(etiquette).first().boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(ms);
  };
  for (let i = 0; i < 7; i++) {
    if (voulus.length && !voulus.includes(i)) continue;
    await page.selectOption("select >> nth=0", String(i));
    await page.waitForTimeout(i === 4 ? 700 : 500);
    await voir(`${i}`);
    if (i === 0) {
      await page.click("text=Mystère");
      await voir("0-mystere");
      await page.getByLabel("Moins : Loups", { exact: true }).click({ clickCount: 3 });
      await voir("0-bloque");
    }
    if (i === 1) for (const r of await page.$$eval("select >> nth=1 >> option", (o) => o.map((x) => x.value))) {
      await page.selectOption("select >> nth=1", r);
      await tenir("Retourner ma carte", 450);
      await voir(`1-${r}`);
      await page.mouse.up();
    }
    if (i === 2) {
      await page.click(pire ? "text=Marie-Charlotte" : "text=Camille").catch(() => {});
      await page.waitForTimeout(100);
      await page.locator("[data-cadre] li button").nth(2).click();
      await page.waitForTimeout(2200);
      await voir("2-accord");
    }
    if (i === 4) for (const [n, ms] of [["aube1", 1300], ["aube2", 900], ["aube3", 2200], ["annonce", 5500]]) { await page.waitForTimeout(ms); await voir(`4-${n}`); }
    if (i === 5) { await tenir("Relire ma carte", 400); await voir("5-carte"); await page.mouse.up(); }
  }
  await page.close();
  return defauts;
}
(async () => {
  const nav = await chromium.launch();
  const d = (await Promise.all([serie(nav, 375, 667), serie(nav, 375, 667, true), serie(nav, 430, 932), serie(nav, 1920, 1080)])).flat();
  await nav.close();
  console.log(d.length ? d.join("\n") : "Aucun défaut.");
})();
