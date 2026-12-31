import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type { Vue } from "../src/lib/vue";

export const NOMS = ["Camille", "Karim", "Inès", "Hugo", "Sarah", "Tom", "Léa B.", "Léa M.", "Chloé", "Malik", "Zoé", "Marie-Charlotte de la Rochefoucauld", "Jo"];

export type Joueur = { nom: string; page: Page; contexte: BrowserContext; vue: Vue; fuites: string[] };

export const redemander = (page: Page, url: string) => void (/\/api\/(etat|tv)/.test(url) && page.evaluate((u) => fetch(u).then(() => {}), url.replace(/v=\d+/, "v=0")).catch(() => {}));
/** Écoute tout ce que le réseau apporte à une page et vérifie qu'aucun choix ne sort avant l'heure. */
export function ecouter(page: Page, j: Pick<Joueur, "fuites"> & Partial<Joueur>) {
  // Ce qu'on savait de chacun au début de chaque partie : seules les manches finies depuis peuvent s'y ajouter.
  const avant = new Map<number, number>();
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    // WebKit perd parfois le corps d'une réponse : l'oreille la redemande, sinon elle croirait le téléphone en retard.
    const corps = await r.json().catch(() => { if (r.ok()) redemander(page, r.url()); return null; });
    const v: Vue | undefined = corps?.vue;
    if (!v) return;
    if (!j.vue || v.v >= j.vue.v || v.code !== j.vue.code) j.vue = v;
    // Une lettre : seul son destinataire voit deux choix. Le serveur ne nomme jamais personne.
    if (/"(plis|ouvertes|voix|missions|differes|pactes|accusations|trahis|derniers|recus|pertes|aDire|saboteur|sieges|juge|rangees|parties|ecartees|archives|codes|lignes)"/.test(JSON.stringify(v))) j.fuites.push("dessous du courrier visibles");
    const m = v.manche;
    const mains = m?.duel?.mains;
    if (mains && corps.t < v.debut) j.fuites.push(`duel ${m.duel!.rang} reçu ${v.debut - corps.t} ms trop tôt`);
    if (m && ["rencontre", "nego", "choix"].includes(v.etape)) {
      // Seul mon propre choix peut apparaître, sous « monChoix ».
      const reste = JSON.stringify({ ...v, manche: { ...m, monChoix: null }, historiques: [], mesGains: [] });
      // « vol » est aussi un nom de champ de la vue : on ne cherche que des valeurs.
      if (/"(partage|vol|un-vol|deux-vols)"(?!:)/.test(reste)) j.fuites.push(`choix visible pendant ${v.etape}`);
      const connu = Math.max(...v.historiques.map((h) => h.length));
      if (m.numero === 1 && v.etape === "rencontre" && !avant.has(v.partie.id)) avant.set(v.partie.id, connu);
      if (connu > (avant.get(v.partie.id) ?? 0) + m.numero - 1) j.fuites.push("historique en avance");
    }
  });
}

export async function telephone(browser: Browser, nom: string, oreille = ecouter): Promise<Joueur> {
  const contexte = await browser.newContext();
  const page = await contexte.newPage();
  const j = { nom, page, contexte, fuites: [] } as unknown as Joueur;
  page.on("pageerror", (e) => j.fuites.push(`erreur : ${e.message}`));
  // Un écran qui plante se recharge tout seul : sans ceci, le test ne verrait rien.
  page.on("console", (m) => { if (m.type() === "error" && /TypeError|Minified React|undefined/.test(m.text())) j.fuites.push(`plantage : ${m.text().slice(0, 200)}`); });
  oreille(page, j);
  return j;
}
export async function signer(j: Joueur) {
  await j.page.locator("input").fill(j.nom);
  await j.page.getByRole("button", { name: "Signer le registre" }).click();
  await expect(j.page.getByText(j.nom, { exact: true }).first()).toBeVisible();
  await expect.poll(() => j.vue?.code).toBeTruthy();
}
/** Le clavier marche partout, sans dépendre d'un doigt simulé. */
export async function sceller(page: Page, nom: string) {
  const b = page.getByRole("button", { name: nom, exact: true });
  await b.focus();
  await page.keyboard.down("Enter");
  // Comme un vrai joueur : on relâche quand le sceau a claqué.
  await page.waitForFunction((n) => {
    const x = [...document.querySelectorAll<HTMLElement>("button.cachet")].find((e) => e.innerText.replace(/\u00a0/g, " ").trim().startsWith(n));
    return !x || x.dataset.etat === "scelle";
  }, nom, { polling: 30 });
  await page.keyboard.up("Enter");
}
const t0 = Date.now();
export const etape = (js: Joueur[], e: string) => (console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s : ${e}`), expect.poll(() => js.filter((j) => j.vue.etape !== e).map((j) => `${j.nom} : ${j.vue.etape}`), { timeout: 20_000, message: `tout le monde en « ${e} »` }).toEqual([]));
