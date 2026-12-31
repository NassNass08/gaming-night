import { expect, test, type Page } from "@playwright/test";
import type { Vue } from "../src/lib/vue";
import { etape, NOMS, signer, telephone, type Joueur } from "./aide";

/** Une marque par auteur, pour suivre sa lettre dans tout ce que le réseau apporte. */
const marque = (nom: string) => `m${NOMS.indexOf(nom)}m`;
const aveu = (nom: string) => `J'ai triché au Monopoly ${marque(nom)}`;
const BALISE = "<b>gras</b> <img src=x onerror=alert(1)> & une excuse";
/** Avant la signature, une lettre fermée n'existe que chez son auteur, et personne ne reçoit de nom. */
function ecouterLettres(page: Page, j: Pick<Joueur, "fuites"> & Partial<Joueur>) {
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    const texte = await r.text().catch(() => "");
    const v: Vue | undefined = texte.startsWith("{") ? JSON.parse(texte).vue : undefined;
    if (!v) return;
    if (!j.vue || v.v >= j.vue.v) j.vue = v;
    const q = v.anonymes;
    const vues = [...new Set(texte.match(/m\d+m/g) ?? [])];
    for (const m of vues) if (!q?.lettre?.texte.includes(m) && !(j.nom && m === marque(j.nom) && q?.miennes.some((l) => l.texte.includes(m)))) j.fuites.push(`lettre ${m} chez ${j.nom ?? "la TV"} pendant ${q?.phase ?? v.etape}`);
    if (!q || q.phase === "auteur") return;
    if (q.revele !== null || /"auteur":(?!null)/.test(JSON.stringify(q))) j.fuites.push(`auteur visible pendant ${q.phase}`);
    if (q.phase !== "votes" && q.voix.length) j.fuites.push(`votes visibles pendant ${q.phase}`);
  });
}
const phase = (js: Joueur[], p: string, rang?: number) => expect.poll(() => js.every((j) => j.vue.anonymes?.phase === p && (!rang || j.vue.anonymes.rang === rang)), { timeout: 45_000, message: `phase ${p}, lettre ${rang}` }).toBe(true);
/** Ce qu'on voit à deux mètres : les mêmes blocs aux mêmes places, noms mis à part. */
const silhouette = (p: Page) => p.evaluate(() => [...document.querySelectorAll("main h1, main p, main li, main button")].map((e) => e.tagName + (e.tagName === "LI" || e.closest("li") ? "" : (e as HTMLElement).innerText)).join("|"));

test("une partie complète des Lettres anonymes, à 13 et une TV", async ({ browser }) => {
  test.setTimeout(600_000);
  const hote = await telephone(browser, NOMS[0], ecouterLettres);
  await hote.page.goto("/");
  await hote.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(hote);
  const joueurs = [hote, ...(await Promise.all(NOMS.slice(1).map(async (nom) => {
    const j = await telephone(browser, nom, ecouterLettres);
    await j.page.goto(`/s/${hote.vue.code}`);
    await j.page.getByRole("button", { name: "Pousser la porte" }).click();
    await signer(j);
    return j;
  })))];
  const [, karim, , hugo, sarah] = joueurs;
  const ecran = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false })).newPage();
  const tv = { fuites: [] as string[] } as unknown as Joueur;
  ecouterLettres(ecran, tv);
  await ecran.goto(`/tv/${hote.vue.code}`);
  let alerte = false;
  for (const p of [ecran, ...joueurs.map((j) => j.page)]) p.on("dialog", (d) => { alerte = true; void d.dismiss(); });
  await expect(hote.page.getByText("13 au guichet")).toBeVisible();
  await hote.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape(joueurs, "libre");

  // ---------- L'interrupteur retire le jeu du menu, puis le remet ----------
  const jeux = async () => { await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click(); await hote.page.getByRole("button", { name: "Choisir les jeux du menu" }).click(); };
  const inter = hote.page.getByRole("switch", { name: /Les Lettres anonymes/ });
  await jeux();
  await inter.click();
  await expect.poll(() => hote.vue.menu?.anonymes).toBe(false);
  await hote.page.keyboard.press("Escape");
  await hote.page.getByRole("button", { name: "Choisir un jeu" }).click();
  await expect(hote.page.getByRole("button", { name: "Préparer Trouve la règle" })).toBeVisible();
  await expect(hote.page.getByRole("button", { name: "Préparer Les Lettres anonymes" })).toHaveCount(0);
  await hote.page.keyboard.press("Escape");
  await jeux();
  await inter.click();
  await expect.poll(() => hote.vue.menu?.anonymes).toBe(true);
  await hote.page.keyboard.press("Escape");

  // ---------- On écrit ----------
  await hote.page.getByRole("button", { name: "Choisir un jeu" }).click();
  await hote.page.getByRole("button", { name: "Préparer Les Lettres anonymes" }).click();
  await hote.page.getByRole("button", { name: "Lancer Les Lettres anonymes" }).click();
  await phase([...joueurs, tv], "ecriture");
  const ecrire = async (j: Joueur, texte: string) => {
    await j.page.locator("main ul button").first().click();
    await j.page.getByRole("textbox").fill(texte);
  };
  const envoi = (j: Joueur) => j.page.getByRole("button", { name: "Envoyer ma lettre" });
  await Promise.all(joueurs.map((j) => ecrire(j, j === karim ? `${BALISE} ${marque(karim.nom)}` : aveu(j.nom))));

  // Le clavier d'un iPhone couvre le bas de la page : le bouton reste au-dessus.
  await hugo.page.evaluate(() => {
    const v = window.visualViewport!;
    Object.defineProperty(v, "height", { configurable: true, get: () => window.innerHeight - 336 });
    v.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => { const b = (await envoi(hugo).boundingBox())!; return b.y + b.height <= hugo.page.viewportSize()!.height - 336; }).toBe(true);
  await hugo.page.evaluate(() => { delete (window.visualViewport as unknown as Record<string, unknown>).height; window.visualViewport!.dispatchEvent(new Event("resize")); });

  // Dix appuis d'un coup : une seule lettre part.
  await envoi(sarah).evaluate((b: HTMLElement) => { for (let i = 0; i < 10; i++) b.click(); });
  await expect.poll(() => hote.vue.anonymes!.recues).toBe(1);
  // Retirée, puis renvoyée ; un téléphone rechargé retrouve la sienne.
  await sarah.page.getByRole("button", { name: "Retirer ma lettre" }).click();
  await expect(sarah.page.getByRole("textbox")).toHaveValue(aveu(sarah.nom));
  await expect.poll(() => hote.vue.anonymes!.recues).toBe(0);
  await envoi(sarah).click();
  await sarah.page.reload();
  await expect(sarah.page.getByRole("button", { name: "Retirer ma lettre" })).toBeVisible();
  await expect(sarah.page.getByText(aveu(sarah.nom))).toBeHidden();
  await Promise.all(joueurs.filter((j) => j !== sarah).map((j) => envoi(j).click()));

  // ---------- On ouvre, on soupçonne, on signe ----------
  await phase([...joueurs, tv], "lecture", 1);
  const lues: string[] = [];
  let restants = joueurs;
  let attendues = 13;
  for (let rang = 1; ; rang++) {
    await phase([...restants, tv], "lecture", rang);
    const ouverte = hote.vue.anonymes!.lettre!.texte;
    lues.push(ouverte);
    await expect(ecran.getByText(ouverte)).toBeVisible();
    // Un aveu regretté se reprend tant qu'il est fermé : personne ne le lira.
    if (rang === 1) {
      const lache = restants.find((j) => j !== hote && j !== karim && j.vue.anonymes!.miennes.length)!;
      await lache.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
      await lache.page.getByRole("button", { name: "Relire ou retirer ta lettre" }).click();
      await lache.page.getByRole("button", { name: "Retirer ma lettre" }).click();
      await expect(lache.page.getByText("Rien à retirer.")).toBeVisible();
      await lache.page.keyboard.press("Escape");
      attendues--;
    }
    // L'hôte passe la deuxième : ni vote, ni nom.
    if (rang === 2) {
      await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
      await hote.page.getByRole("button", { name: "Passer cette lettre" }).click();
      await hote.page.getByRole("button", { name: "Passer cette lettre" }).last().click();
      continue;
    }
    await phase([...restants, tv], "vote", rang);
    const auteur = restants.find((j) => ouverte.includes(marque(j.nom)))!;
    const autres = restants.filter((j) => j !== auteur);
    if (rang === 1) {
      await Promise.all(restants.map((j) => expect(j.page.getByRole("button", { name: "Choisis un nom" })).toBeVisible()));
      // L'écran de lecture finit de fondre.
      await Promise.all(restants.map((j) => expect(j.page.getByRole("heading", { name: "Une lettre sans nom" })).toHaveCount(0)));
      expect(await silhouette(auteur.page)).toBe(await silhouette(autres.find((j) => j !== hote)!.page));
      await Promise.all([auteur, autres[1]].map((j) => j.page.reload()));
      await ecran.reload();
    }
    // Les trois premiers trouvent, les autres se trompent ; l'auteur vote comme tout le monde.
    await Promise.all(restants.map(async (j) => {
      const vise = j !== auteur && autres.indexOf(j) < 3 ? auteur : restants.filter((x) => x !== j && x !== auteur)[rang % 5];
      await j.page.getByRole("list", { name: "Suspects" }).getByRole("button", { name: vise.nom }).click();
      await j.page.getByRole("button", { name: `Voter pour ${vise.nom}`, exact: true }).evaluate((b: HTMLElement) => { b.click(); b.click(); });
    }));
    await phase([...restants, tv], "votes", rang);
    await expect(ecran.getByText("Vos soupçons")).toBeVisible();
    await expect(ecran.getByText("Signé")).toHaveCount(0);
    await phase([...restants, tv], "auteur", rang);
    const r = hote.vue.anonymes!.revele!;
    expect(hote.vue.joueurs[r.auteur].nom).toBe(auteur.nom);
    await Promise.all([ecran, ...restants.map((j) => j.page)].map((p) => expect(p.getByText("Signé")).toBeVisible()));
    if (rang === 3) {
      // L'auteur d'une lettre encore fermée s'en va : elle part avec lui.
      const parti = restants.find((j) => j !== hote && j !== karim && j.vue.anonymes!.miennes.length)!;
      await parti.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
      await parti.page.getByRole("button", { name: "Quitter la soirée" }).click();
      await parti.page.getByRole("button", { name: "Quitter la soirée" }).click();
      restants = restants.filter((j) => j !== parti);
      attendues--;
      await expect.poll(() => hote.vue.joueurs.filter((j) => !j.retire).length).toBe(12);
    }
    const derniere = hote.vue.anonymes!.derniere;
    await hote.page.getByRole("button", { name: derniere ? "Finir la partie" : "Lettre suivante" }).evaluate((b: HTMLElement) => { b.click(); b.click(); });
    if (derniere) break;
  }
  expect(lues).toHaveLength(attendues);
  expect(new Set(lues).size).toBe(attendues);
  expect(lues).toContain(`${BALISE} ${marque(karim.nom)}`);
  expect(alerte).toBe(false);

  // ---------- Les points, puis plus une lettre nulle part ----------
  await etape(restants, "bilan");
  expect(restants.every((j) => j.vue.mesGains.at(-1)!.points > 0)).toBe(true);
  await hote.page.getByRole("button", { name: "Revenir à la soirée" }).click();
  await etape(restants, "libre");
  await hote.page.reload();
  await expect(hote.page.getByRole("button", { name: "Choisir un jeu" })).toBeVisible();
  for (const j of [...joueurs, tv]) expect([j.nom, j.fuites]).toEqual([j.nom, []]);
});
