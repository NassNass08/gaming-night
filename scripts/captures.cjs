// Captures de tous les écrans et contrôle des règles d'écran (débordement, 15 px, cibles de 56 px).
// Usage : npm run build && npm start, puis npm run captures. Images dans captures/.
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");

const BASE = process.env.BASE ?? "http://localhost:3000";
const SORTIE = "captures";
const JEU = /^(env|pv|tr|minuit|fin)-/;

function controler(jeu) {
  const cadre = document.querySelector("[class*='container-type']");
  // La cire déborde exprès du bouton : on ne la mesure pas.
  const cires = [...cadre.querySelectorAll(".tampon, .sceau, .creux, .face-dos, .deborde")];
  cires.forEach((x) => (x.style.display = "none"));
  const c = cadre.getBoundingClientRect();
  const defauts = [];
  const dit = (e, m) => defauts.push(`${m} « ${(e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 40)} »`);
  if (document.documentElement.scrollWidth > innerWidth || c.right > innerWidth + 1 || c.left < -1) defauts.push("plus large que l'écran");
  if (document.documentElement.scrollHeight > innerHeight + 1) defauts.push("la page défile");
  for (const e of cadre.querySelectorAll("*")) {
    if (e.closest("svg, .sr-only") || e.closest("[aria-hidden=true]:not(.feuille)")) continue;
    const b = e.getBoundingClientRect();
    if (!b.width) continue;
    const texte = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const s = getComputedStyle(e);
    if (texte && (b.left < c.left - 1 || b.right > c.right + 1)) dit(e, "trop large :");
    if (texte && !e.closest("[class*=overflow-y-auto]") && (b.bottom > c.bottom + 1 || b.top < c.top - 1)) dit(e, "sort du cadre :");
    if (texte && jeu && parseFloat(s.fontSize) < 14.9) dit(e, `texte de ${s.fontSize} :`);
    if (e.tagName === "BUTTON" && b.height < 55.5) dit(e, `cible de ${Math.round(b.height)} px :`);
    if (s.overflowY === "hidden" && e.scrollHeight > e.clientHeight + 1 && !e.classList.contains("truncate") && !e.querySelector(".pluie")) dit(e, `contenu coupé de ${e.scrollHeight - e.clientHeight} px :`);
    if (e.classList.contains("min-h-0") && s.overflowY === "visible" && e.scrollHeight > e.clientHeight + 2 && !e.querySelector(".feuille, .rev-bas")) dit(e, `déborde de ${e.scrollHeight - e.clientHeight} px :`);
    const parent = e.parentElement;
    if (e.classList.contains("question") && parent.classList.contains("relative") && e.scrollHeight > e.clientHeight + 2 && !e.querySelector("ol")) dit(e, `question trop haute de ${e.scrollHeight - e.clientHeight} px :`);
  }
  cires.forEach((x) => (x.style.display = ""));
  return [...new Set(defauts)];
}

async function parcours(navigateur, l, h, pire) {
  const page = await navigateur.newPage({ viewport: { width: l, height: h } });
  page.on("pageerror", (e) => console.log("ERREUR", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 300)));
  await page.goto(`${BASE}/maquettes`, { waitUntil: "networkidle" });
  if (pire) await page.click("text=Pire cas");
  const dossier = `${SORTIE}/${l}x${h}${pire ? "-pire" : ""}`;
  mkdirSync(dossier, { recursive: true });
  const phases = await page.$$eval("select option", (o) => o.map((x) => x.value));
  const defauts = [];
  let n = 0;
  const voir = async (id, suffixe = "") => {
    await page.screenshot({ path: `${dossier}/${String(++n).padStart(2, "0")}-${id}${suffixe}.png` });
    for (const d of await page.evaluate(controler, JEU.test(id))) defauts.push(`${l}x${h}${pire ? " pire" : ""} ${id}${suffixe} : ${d}`);
  };
  for (const id of phases) {
    await page.selectOption("select", id);
    const roles = id.startsWith("tr-") ? ["Enquêteur", "Suspect", "Arbitre"] : [null];
    for (const r of roles) {
      if (r) await page.click(`text="${r}"`);
      await page.waitForTimeout(id.endsWith("-revel") && !r ? 3600 : id === "salon" ? 13000 : id === "pod-podium" ? 4200 : id === "tr-revel" ? 2000 : id === "pod-bonus" ? 1600 : 700);
      await voir(id, r ? `-${r}` : "");
      const lettre = page.getByLabel("Lire la lettre");
      if (await lettre.count()) {
        const b = await lettre.first().boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(350);
        await voir(id, `${r ? `-${r}` : ""}-lue`);
        await page.mouse.up();
      }
      if (/choix$|vote$|lettre$/.test(id)) {
        const b = await page.locator(".cachet").first().boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(850);
        await voir(id, "-sceau");
        await page.mouse.up();
        await page.waitForTimeout(700);
        await voir(id, "-attente");
      }
    }
  }
  for (const id of ["libre", "env-arrivee", "tr-tour", "pv-nego"]) {
    await page.selectOption("select", id);
    await page.waitForTimeout(400);
    await page.click('[aria-label="Lire les règles"]');
    await page.waitForTimeout(500);
    await voir(id, "-regles");
    await page.locator("article").evaluate((a) => a.scrollTo(0, a.scrollHeight));
    await voir(id, "-regles-bas");
    await page.click("text=Revenir au jeu");
  }
  await page.close();
  return defauts;
}

async function mur(navigateur, pire, moitie) {
  const page = await navigateur.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => console.log("ERREUR", e.message));
  await page.goto(`${BASE}/maquettes/mur`, { waitUntil: "networkidle" });
  if (pire) await page.click("text=Pire cas");
  mkdirSync(`${SORTIE}/mur${pire ? "-pire" : ""}`, { recursive: true });
  mkdirSync(`${SORTIE}/tv${pire ? "-pire" : ""}`, { recursive: true });
  const curseur = page.getByLabel("Phase de la soirée");
  const max = Number(await curseur.getAttribute("max"));
  for (let i = 0; i <= max; i++) {
    if (i % 2 !== moitie) continue;
    await curseur.fill(String(i));
    await page.waitForTimeout([10, 23, 26].includes(i) ? 3900 : 1500);
    const nom = String(i + 1).padStart(2, "0");
    await page.screenshot({ path: `${SORTIE}/mur${pire ? "-pire" : ""}/${nom}.png` });
    await page.click("text=Agrandir la TV");
    await page.waitForTimeout([10, 23, 26].includes(i) ? 3900 : 1000);
    await page.screenshot({ path: `${SORTIE}/tv${pire ? "-pire" : ""}/${nom}.png` });
    await page.keyboard.press("Escape");
  }
  await page.close();
  return [];
}

(async () => {
  const navigateur = await chromium.launch();
  const quoi = process.argv[2];
  const taches = quoi === "mur" ? [mur(navigateur, false, 0), mur(navigateur, false, 1), mur(navigateur, true, 0), mur(navigateur, true, 1)] : [parcours(navigateur, 375, 667, false), parcours(navigateur, 375, 667, true), parcours(navigateur, 430, 932, false), parcours(navigateur, 430, 932, true)];
  const defauts = (await Promise.all(taches)).flat();
  await navigateur.close();
  console.log(defauts.length ? defauts.join("\n") : "Aucun défaut.");
  process.exitCode = defauts.length ? 1 : 0;
})();
