import { expect, test, type Page } from "@playwright/test";
import type { Vue } from "../src/lib/vue";
import { etape, NOMS, sceller, signer, telephone, type Joueur } from "./aide";

const REGLES = ["On touche son oreille avant de mentir", "<b>Avant de répondre</b>, on regarde à gauche, puis on glisse le nom d'un fromage dans la phrase, sans jamais rire ni expliquer pourquoi, na"];
/** Tout ce que le réseau apporte : la règle n'y est que pour un suspect, ou après la révélation. */
function ecouterRegle(page: Page, j: Pick<Joueur, "fuites"> & Partial<Joueur>) {
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    const texte = await r.text().catch(() => "");
    const v: Vue | undefined = texte.startsWith("{") ? JSON.parse(texte).vue : undefined;
    if (!v) return;
    if (!j.vue || v.v >= j.vue.v) j.vue = v;
    const q = v.enquete;
    if (q && q.phase !== "fin" && q.role !== "suspect" && (q.regle !== null || q.verdict !== null || q.auteur !== null || /oreille|fromage/.test(texte))) j.fuites.push(`règle ou verdict visible pendant ${q.phase}`);
    if (v.moi === null && v.equipe) j.fuites.push("réglages de l'hôte sur la TV");
  });
}
const phase = (js: Joueur[], p: string) => expect.poll(() => js.every((j) => j.vue.enquete?.phase === p), { timeout: 20_000, message: `phase ${p}` }).toBe(true);
/** Les prénoms choisis dans la grille, et eux seuls. */
async function choisir(page: Page, noms: string[]) {
  const grille = page.getByRole("list", { name: "Enquêteurs" });
  for (const b of await grille.getByRole("button", { pressed: true }).all().then(async (l) => Promise.all(l.map((x) => x.innerText())))) await grille.getByRole("button", { name: b.split("\n").at(-1)!, exact: false }).first().click();
  for (const n of noms) await grille.getByRole("button", { name: n }).click();
  await expect(page.getByText(`${noms.length} enquêteurs`)).toBeVisible();
}
async function ecrire(j: Joueur, regle: string) {
  await j.page.getByRole("textbox", { name: "Notre règle secrète" }).fill(regle);
  await j.page.getByRole("button", { name: "Enregistrer la règle" }).click();
}
async function faireEntrer(j: Joueur) {
  await j.page.getByRole("button", { name: "Faire entrer les enquêteurs" }).click();
  await expect(j.page.getByRole("heading", { name: /On verrouille/ })).toBeVisible();
  await j.page.getByRole("button", { name: "Faire entrer les enquêteurs" }).click();
}

test("deux parties de Trouve la règle, à 13 et une TV", async ({ browser }) => {
  const hote = await telephone(browser, NOMS[0], ecouterRegle);
  await hote.page.goto("/");
  await hote.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(hote);
  const pousser = async (nom: string) => { const j = await telephone(browser, nom, ecouterRegle); await j.page.goto(`/s/${hote.vue.code}`); await j.page.getByRole("button", { name: "Pousser la porte" }).click(); return j; };
  const entrer = async (nom: string) => { const j = await pousser(nom); await signer(j); return j; };
  const joueurs = [hote, ...(await Promise.all(NOMS.slice(1, 12).map(entrer)))];
  const ecran = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false })).newPage();
  const tv = { fuites: [] as string[] } as unknown as Joueur;
  ecouterRegle(ecran, tv);
  await ecran.goto(`/tv/${hote.vue.code}`);
  await expect(hote.page.getByText("12 au guichet")).toBeVisible();
  await hote.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape(joueurs, "libre");

  // ---------- L'hôte règle et choisit ; il est enquêteur ----------
  await hote.page.getByRole("button", { name: "Choisir un jeu" }).click();
  await hote.page.getByRole("button", { name: "Préparer Trouve la règle" }).click();
  await choisir(hote.page, ["Camille", "Karim", "Inès"]);
  for (let i = 0; i < 2; i++) await hote.page.getByRole("button", { name: /^Moins/ }).click();
  await expect(hote.page.getByText("8 min")).toBeVisible();
  await hote.page.getByRole("button", { name: "Lancer Trouve la règle" }).click();
  await phase(joueurs, "ecriture");
  const [, karim, ines, hugo, sarah] = joueurs;
  await expect(karim.page.getByRole("heading", { name: /Sortez, on/ })).toBeVisible();
  await expect(ecran.getByRole("heading", { name: /Trois enquêteurs/ })).toBeVisible();

  // ---------- Deux suspects écrivent en même temps ----------
  await expect(hugo.page.getByRole("button", { name: "Enregistrer la règle" })).toBeDisabled();
  await sarah.page.getByRole("textbox").fill("On dit euh");
  await ecrire(hugo, REGLES[0]);
  await expect(sarah.page.getByText("Hugo vient d'en écrire une autre.")).toBeVisible();
  await expect(joueurs[5].page.getByRole("textbox")).toHaveValue(REGLES[0]);
  await sarah.page.getByRole("button", { name: "Enregistrer la règle" }).click();
  await expect(hugo.page.getByRole("textbox")).toHaveValue("On dit euh");
  await ecrire(hugo, REGLES[0]);

  // Le clavier d'un iPhone couvre le bas de la page : le bouton reste au-dessus.
  await hugo.page.evaluate(() => {
    const v = window.visualViewport!;
    Object.defineProperty(v, "height", { configurable: true, get: () => window.innerHeight - 336 });
    v.dispatchEvent(new Event("resize"));
  });
  const bouton = hugo.page.getByRole("button", { name: "Faire entrer les enquêteurs" });
  await expect.poll(async () => { const b = (await bouton.boundingBox())!; return b.y + b.height <= hugo.page.viewportSize()!.height - 336; }).toBe(true);
  await hugo.page.evaluate(() => { delete (window.visualViewport as unknown as Record<string, unknown>).height; window.visualViewport!.dispatchEvent(new Event("resize")); });

  // ---------- Un retardataire est suspect ; deux suspects font entrer ensemble ----------
  const jo = await pousser(NOMS[12]);
  await jo.page.locator("input").fill(jo.nom);
  await jo.page.getByRole("button", { name: "Signer le registre" }).click();
  joueurs.push(jo);
  await expect(jo.page.getByRole("textbox")).toHaveValue(REGLES[0]);
  await Promise.all([faireEntrer(hugo), jo.page.getByRole("button", { name: "Faire entrer les enquêteurs" }).click()]);
  await phase(joueurs, "enquete");
  await expect(ecran.getByRole("timer")).toBeVisible();

  // ---------- Rechargements, et la règle relue sous le doigt ----------
  await Promise.all([karim.page.reload(), sarah.page.reload(), ecran.reload()]);
  await expect(karim.page.getByRole("button", { name: "On tente" })).toBeVisible();
  await expect(sarah.page.getByText(REGLES[0])).toBeHidden();
  const lettre = sarah.page.getByRole("button", { name: /lettre|relire/i }).first();
  await lettre.focus();
  await sarah.page.keyboard.down("Enter");
  await expect(sarah.page.getByText(REGLES[0])).toBeVisible();
  await sarah.page.keyboard.up("Enter");

  // ---------- Pause ----------
  await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await hote.page.getByRole("button", { name: "Mettre en pause" }).click();
  await expect(karim.page.getByRole("heading", { name: "Pause." })).toBeVisible();
  await hote.page.getByRole("button", { name: "Reprendre la partie" }).click();

  // ---------- Deux enquêteurs tentent en même temps, deux suspects répondent en même temps ----------
  for (const j of [karim, ines]) await expect(j.page.getByRole("heading", { name: "Pause." })).toHaveCount(0);
  // Le plus lent peut voir son bouton partir sous son doigt : c'est voulu.
  await Promise.all([karim, ines].map((j) => j.page.getByRole("button", { name: "On tente" }).click({ timeout: 2000 }).catch(() => {})));
  await phase([...joueurs, tv], "essai");
  await expect(ecran.getByRole("heading", { name: "Ils tentent une réponse" })).toBeVisible();
  await Promise.all([hugo, sarah].map((j) => sceller(j.page, "Raté").catch(() => {})));
  await phase(joueurs, "verdict");
  // Annulé, puis répondu pour de bon.
  await jo.page.getByRole("button", { name: /Annuler la réponse/ }).click();
  await phase(joueurs, "essai");
  await sceller(jo.page, "Raté");
  await phase([...joueurs, tv], "enquete");
  expect(joueurs.map((j) => j.vue.enquete!.rates)).toEqual(joueurs.map(() => 1));
  await expect(ecran.getByRole("img", { name: "2 essais restants" })).toBeVisible();

  // ---------- Un enquêteur s'en va, le jeu continue ; trouvé au 2e essai ----------
  await ines.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  await ines.page.getByRole("button", { name: "Quitter la soirée" }).click();
  await ines.page.getByRole("button", { name: "Quitter la soirée" }).click();
  const restants = joueurs.filter((j) => j !== ines);
  await expect.poll(() => hote.vue.enquete!.enqueteurs.length).toBe(2);
  await karim.page.getByRole("button", { name: "On tente" }).click();
  await phase(restants, "essai");
  await sceller(sarah.page, "Trouvé");
  await etape(restants, "bilan");
  for (const p of [ecran, karim.page, hote.page, jo.page]) {
    await expect(p.getByText("Trouvé au deuxième essai")).toBeVisible();
    await expect(p.getByText(REGLES[0])).toBeVisible();
  }
  expect(hote.vue.mesGains.at(-1)?.points).toBe(4);

  // ---------- Rejouer : d'autres enquêteurs, 140 signes, texte simple ; l'hôte révèle ----------
  await hote.page.getByRole("button", { name: "Rejouer avec d'autres enquêteurs" }).click();
  await choisir(hote.page, ["Hugo", "Sarah"]);
  await hote.page.getByRole("button", { name: "Lancer Trouve la règle" }).click();
  await phase(restants, "ecriture");
  expect(REGLES[1]).toHaveLength(140);
  await ecrire(karim, REGLES[1]);
  await faireEntrer(karim);
  await phase(restants, "enquete");
  await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await hote.page.getByRole("button", { name: "Révéler la règle" }).click();
  await hote.page.getByRole("button", { name: "Révéler la règle" }).last().click();
  await etape(restants, "bilan");
  for (const p of [ecran, hugo.page, jo.page]) await expect(p.getByText(REGLES[1])).toBeVisible();
  expect(jo.vue.mesGains.at(-1)?.points).toBe(2);
  await hote.page.getByRole("button", { name: "Retour à la soirée" }).click();
  await etape(restants, "libre");
  for (const j of [...joueurs, tv]) expect([j.nom, j.fuites]).toEqual([j.nom, []]);
});
