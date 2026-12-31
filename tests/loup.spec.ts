import { expect, test, type Page } from "@playwright/test";
import type { Vue } from "../src/lib/vue";
import { etape, NOMS, sceller, signer, telephone, type Joueur } from "./aide";

/** Tout ce que le réseau apporte pendant une partie : ma carte, mon pouvoir à mon tour, et rien d'autre. */
function ecouterVillage(page: Page, j: Pick<Joueur, "fuites"> & Partial<Joueur>) {
  const poids = new Set<number>();
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    const corps = await r.json().catch(() => null);
    const v: Vue | undefined = corps?.vue;
    if (!v) return;
    if (!j.vue || v.v >= j.vue.v) j.vue = v;
    const l = v.loup;
    if (!l || l.phase === "fin") return;
    poids.add(JSON.stringify(l).length);
    if (poids.size > 1) j.fuites.push(`réponses de tailles différentes : ${[...poids]}`);
    if (l.ecartees.length || l.gagnant) j.fuites.push("cartes écartées ou vainqueur avant la fin");
    l.cartes.forEach((c, i) => { if (c && l.vivants[i] && c !== "idiot") j.fuites.push(`carte d'un vivant pendant ${l.phase}`); });
    const p = l.pouvoir;
    if (!p.aMoi && (p.vu || p.meute.length || p.visee !== null || p.potions || p.fait)) j.fuites.push(`choix de nuit pendant ${l.phase}`);
    if (p.aMoi && l.phase === "appel" && l.maCarte !== l.appel && !(l.appel === "loup" && l.maCarte === "loup-noir")) j.fuites.push("pouvoir d'un autre");
    if (v.moi === null && (l.maCarte || p.aMoi)) j.fuites.push("la TV en sait trop");
  });
}
const phase = (js: Joueur[], p: string, appel?: string, timeout = 60_000) => expect.poll(() => js.every((j) => j.vue.loup?.phase === p && (!appel || j.vue.loup.appel === appel)), { timeout, message: `phase ${p} ${appel ?? ""}` }).toBe(true);

async function salle(browser: Parameters<typeof telephone>[0], noms: string[]) {
  const hote = await telephone(browser, noms[0], ecouterVillage);
  await hote.page.goto("/");
  await hote.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(hote);
  const joueurs = [hote, ...(await Promise.all(noms.slice(1).map((n) => telephone(browser, n, ecouterVillage))))];
  await Promise.all(joueurs.slice(1).map(async (j) => { await j.page.goto(`/s/${hote.vue.code}`); await j.page.getByRole("button", { name: "Pousser la porte" }).click(); await signer(j); }));
  const contexteTv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false });
  const ecran = await contexteTv.newPage();
  const tv = { fuites: [] as string[] } as unknown as Joueur;
  ecouterVillage(ecran, tv);
  await ecran.goto(`/tv/${hote.vue.code}`);
  await expect(hote.page.getByText(`${noms.length} au guichet`)).toBeVisible();
  await hote.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape(joueurs, "libre");
  // La TV ne parle par défaut que si l'hôte la sait allumée.
  await hote.page.waitForResponse(async (r) => r.url().includes("/api/etat") && (await r.json().catch(() => null))?.tv === true);
  return { hote, joueurs, ecran, tv, contexteTv };
}
/** Les trois écrans de l'hôte, avec les temps les plus courts. */
async function preparer(hote: Joueur, total: number) {
  const { page } = hote;
  await page.getByRole("button", { name: "Choisir un jeu" }).click();
  await page.getByRole("button", { name: "Préparer un Loup-Garou" }).click();
  await expect(page.getByText(`${total} cartes pour ${total} joueurs`)).toBeVisible();
  // Une carte de moins : le bouton se ferme et dit pourquoi.
  await page.getByRole("button", { name: "Moins : Villageois" }).click();
  await expect(page.getByText("Il manque 1 carte.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Régler les temps" })).toBeDisabled();
  // La Petite Fille prend la place du Villageois retiré.
  await page.getByRole("button", { name: "Petite Fille" }).click();
  await expect(page.getByText(`${total} cartes pour ${total} joueurs`)).toBeVisible();
  await page.getByRole("button", { name: "Régler les temps" }).click();
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Moins : Durée du débat" }).click();
  await expect(page.getByText("1:00")).toBeVisible();
  await page.getByRole("button", { name: /^Court/ }).click();
  await page.getByRole("button", { name: "Vérifier la voix" }).click();
  await expect(page.getByRole("button", { name: "On l'entend bien" })).toBeDisabled();
  await page.getByRole("button", { name: "Faire parler la voix" }).click();
  await page.getByRole("button", { name: "On l'entend bien" }).click();
  await page.getByRole("button", { name: "Lancer le Loup-Garou" }).click();
}
async function lireSaCarte(j: Joueur) {
  const carte = j.page.getByRole("button", { name: "Retourner ma carte" });
  await carte.focus();
  await j.page.keyboard.down("Enter");
  await expect(j.page.locator('.carte[data-visible="true"]')).toBeVisible();
  await j.page.keyboard.up("Enter");
  await j.page.getByRole("button", { name: "J'ai vu ma carte" }).click();
}
const viser = async (j: Joueur, cible: string, sceau: string) => {
  await j.page.getByRole("button", { name: cible, exact: true }).click();
  await sceller(j.page, sceau);
};

test("une partie de Loup-Garou, à 13 et une TV", async ({ browser }) => {
  const { hote, joueurs, ecran, tv, contexteTv } = await salle(browser, NOMS);
  const voix = { tv: new Set<string>(), telephones: new Set<string>() };
  ecran.on("request", (r) => { if (r.url().includes("/voix/")) voix.tv.add(r.url().split("/").at(-1)!); });
  for (const j of joueurs) j.page.on("request", (r) => { if (r.url().includes("/voix/")) voix.telephones.add(j.nom); });
  await preparer(hote, 13);
  await etape(joueurs, "loup");
  await expect(ecran.getByText("Le village se remplit. Prenez vos téléphones.")).toBeVisible();
  await Promise.all(joueurs.map(lireSaCarte));

  const de = (c: string) => joueurs.filter((j) => j.vue.loup!.maCarte === c);
  const [voyante, sorciere, chasseur] = ["voyante", "sorciere", "chasseur"].map((c) => de(c)[0]);
  const [noir] = de("loup-noir");
  const loups = [...de("loup"), noir];
  expect([loups.length, de("idiot").length, de("villageois").length, de("petite-fille").length]).toEqual([3, 1, 4, 1]);
  await phase(joueurs, "tombee");
  await expect(ecran.getByText(/Fermez les yeux/)).toBeVisible();
  await expect(hote.page.getByRole("button", { name: "Ouvrir le guichet" })).toBeHidden();

  // ---------- Cupidon lie le Chasseur et la Petite Fille ; tout le monde ouvre la même lettre ----------
  const [cupidon, amour] = [de("cupidon")[0], de("petite-fille")[0]];
  await phase(joueurs, "appel", "cupidon");
  await viser(cupidon, chasseur.nom, `Choisir ${chasseur.nom}`);
  await viser(cupidon, amour.nom, `Lier à ${amour.nom}`);
  await expect(cupidon.page.getByText("C'est fait. Ferme les yeux.")).toBeVisible();
  await phase(joueurs, "amoureux");
  await Promise.all([[amour, `Tu aimes ${chasseur.nom}`], [chasseur, `Tu aimes ${amour.nom}`], [cupidon, "Personne ne t'aime ce soir."]].map(async ([j, texte]) => {
    const { page } = j as Joueur;
    await page.getByRole("button", { name: "Lire la lettre" }).focus();
    await page.keyboard.down("Enter");
    await expect(page.locator('.lettre[data-ouverte="true"]')).toContainText(texte as string);
    await page.keyboard.up("Enter");
  }));
  await expect(ecran.getByText(/Une lettre vous attend/)).toBeVisible();
  // La voix demande de refermer les yeux : tous les écrans redeviennent noirs.
  await expect(amour.page.getByRole("img", { name: "C'est la nuit. Ferme les yeux." })).toBeVisible({ timeout: 25_000 });

  // ---------- La Voyante ; un rechargement en plein appel ----------
  await phase(joueurs, "appel", "voyante");
  await viser(voyante, loups[0].nom, `Regarder ${loups[0].nom}`);
  await expect(voyante.page.getByText(`La carte de ${loups[0].nom}`)).toBeVisible();
  await voyante.page.reload();
  await expect(voyante.page.getByText(`La carte de ${loups[0].nom}`)).toBeVisible();
  const dormeur = de("villageois").find((j) => j !== hote)!;
  await dormeur.page.reload();
  await expect(dormeur.page.getByRole("img", { name: "C'est la nuit. Ferme les yeux." })).toBeVisible();
  // La TV ne montre aucun nom, et tous les autres téléphones montrent le même écran.
  const dit = await ecran.locator("main").innerText();
  for (const n of NOMS) expect(dit).not.toContain(n);
  const ecrans = await Promise.all(joueurs.filter((j) => j !== voyante && j !== hote).map((j) => j.page.locator("main").innerText()));
  expect(new Set(ecrans).size).toBe(1);

  // ---------- Les loups ; un téléphone coupé 20 s ----------
  await phase(joueurs, "appel", "loup");
  await dormeur.contexte.setOffline(true);
  await Promise.all(loups.map((l) => l.page.getByRole("button", { name: chasseur.nom, exact: true }).or(l.page.getByRole("button", { name: `${chasseur.nom}, choisi par` })).first().click()));
  await sceller(loups[1].page, `Dévorer ${chasseur.nom}`);
  // Le Loup Noir décide après la meute, seul : les autres loups ont déjà fini.
  await expect(loups[0].page.getByText("C'est fait. Ferme les yeux.")).toBeVisible();
  await expect(noir.page.getByText(`Changer ${chasseur.nom} en loup ?`)).toBeVisible();
  await noir.page.getByRole("button", { name: "Laisser dévorer" }).click();
  await expect(noir.page.getByText("C'est fait. Ferme les yeux.")).toBeVisible();
  await hote.page.waitForTimeout(20_000);
  await dormeur.contexte.setOffline(false);

  // ---------- Une pause, sur l'écran noir de l'hôte ----------
  await phase(joueurs, "repos", "loup");
  const ecranNoir = hote.page.getByRole("button", { name: "Garder appuyé pour mettre en pause" });
  // Le fondu entre deux écrans noirs est fini.
  await expect(ecranNoir).toHaveCount(1);
  await ecranNoir.focus();
  await hote.page.keyboard.down("Enter");
  await expect(hote.page.getByRole("heading", { name: "Pause." })).toBeVisible();
  await hote.page.keyboard.up("Enter");
  await expect(ecran.getByRole("heading", { name: "Pause." })).toBeVisible();
  await expect(dormeur.page.getByRole("heading", { name: "Pause." })).toBeVisible();
  await hote.page.getByRole("button", { name: "Reprendre la partie" }).click();

  // ---------- La Sorcière : elle laisse mourir, et empoisonne un loup ----------
  await phase(joueurs, "appel", "sorciere");
  await expect(sorciere.page.getByText(`Les loups ont choisi ${chasseur.nom}.`)).toBeVisible();
  await sorciere.page.getByRole("button", { name: "Ne rien faire" }).click();
  await viser(sorciere, loups[0].nom, `Empoisonner ${loups[0].nom}`);
  await expect(sorciere.page.getByText("C'est fait. Ferme les yeux.")).toBeVisible();

  // ---------- L'aube, puis le Chasseur ----------
  await phase(joueurs, "annonce", undefined, 45_000);
  for (const p of [ecran, dormeur.page]) {
    await expect(p.getByRole("heading", { name: "manquent à l'appel" })).toContainText(chasseur.nom);
    await expect(p.getByRole("heading", { name: "manquent à l'appel" })).toContainText(loups[0].nom);
  }
  // Son amour ne lui survit pas : le chagrin passe avant le tir.
  await expect(ecran.getByText(`${amour.nom} meurt de chagrin.`)).toBeVisible({ timeout: 25_000 });
  await phase(joueurs, "tir");
  await expect(dormeur.page.getByText("Le Chasseur vise…")).toBeVisible();
  await viser(chasseur, loups[1].nom, `Tirer sur ${loups[1].nom}`);
  await expect(ecran.getByText(`Le Chasseur emporte ${loups[1].nom.replace(/\.$/, "")}.`)).toBeVisible();

  // ---------- Tout le monde relit sa carte, avec le même écran ----------
  await phase(joueurs, "relire");
  await expect(ecran.getByText("Relisez votre carte.", { exact: true })).toBeVisible();
  const relire = dormeur.page.getByRole("button", { name: "Relire ma carte" });
  await relire.focus();
  await dormeur.page.keyboard.down("Enter");
  await expect(relire.locator('.carte[data-visible="true"]')).toBeVisible();
  await dormeur.page.keyboard.up("Enter");

  // ---------- Le débat, le vote, un verdict corrigé ----------
  await phase(joueurs, "debat");
  // La phrase du conteur reste dans le ciel : plus bas, elle se perd sur les toits.
  const phrase = (await ecran.locator("h1").first().boundingBox())!;
  expect(phrase.y + phrase.height).toBeLessThan(305);
  await expect(loups[1].page.getByText("Tu es mort. Écoute, et tais-toi.")).toBeVisible();
  await hote.page.getByRole("button", { name: "+ 1 min" }).click();
  await expect(hote.page.getByRole("button", { name: "+ 1 min" })).toBeDisabled();
  await hote.page.getByRole("button", { name: "Voter" }).click();
  await phase(joueurs, "designation");
  await expect(ecran.getByText("Le village délibère.")).toBeVisible();
  await expect(dormeur.page.getByText("Attends le verdict.")).toBeVisible();
  await viser(hote, "Égalité", "Déclarer l'égalité");
  await hote.page.getByRole("button", { name: "Corriger" }).click();
  await viser(hote, loups[2].nom, `Éliminer ${loups[2].nom}`);
  await expect(ecran.getByText(`Le village a choisi ${loups[2].nom.replace(/\.$/, "")}.`)).toBeVisible();

  // ---------- La fin ----------
  await phase(joueurs, "fin", undefined, 40_000);
  await Promise.all([ecran, ...joueurs.map((j) => j.page)].map((p) => expect(p.getByRole("heading", { name: "Le Village a gagné." })).toBeVisible()));
  await expect(loups[0].page.getByText("Pas de points pour toi.")).toBeVisible();
  await expect(chasseur.page.getByText("Tu gagnes 5 points.")).toBeVisible();
  await hote.page.getByRole("button", { name: "Passer à la suite" }).click();
  await etape(joueurs, "bilan");
  expect(hote.vue.joueurs.map((x) => x.points)).toEqual(hote.vue.joueurs.map((x) => (loups.some((l) => l.nom === x.nom) ? 0 : 5)));

  // Un seul appareil a parlé : la TV.
  expect(voix.tv.size).toBeGreaterThan(10);
  expect([...voix.telephones]).toEqual([]);
  expect(tv.fuites).toEqual([]);
  for (const j of joueurs) expect(j.fuites, j.nom).toEqual([]);
  await Promise.all([...joueurs.map((j) => j.contexte.close()), contexteTv.close()]);
});

test("trois téléphones, des joueurs simulés, et la TV qui s'éteint", async ({ browser }) => {
  const { hote, joueurs, contexteTv } = await salle(browser, NOMS.slice(0, 3));
  const cinqAppuis = async () => {
    await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
    for (let i = 0; i < 5; i++) await hote.page.getByRole("heading", { name: "Gérer la soirée" }).click();
  };
  await cinqAppuis();
  for (let i = 1; i <= 7; i++) {
    await hote.page.getByRole("button", { name: "Plus : Joueurs simulés" }).click();
    await expect.poll(() => hote.vue.village?.simules).toBe(i);
  }
  await hote.page.keyboard.press("Escape");
  await preparer(hote, 10);
  await etape(joueurs, "loup");
  await Promise.all(joueurs.map(lireSaCarte));
  await phase(joueurs, "tombee");

  // La TV disparaît : la partie s'arrête seule, et l'hôte prend la voix.
  await contexteTv.close();
  await expect(joueurs[1].page.getByRole("heading", { name: "Pause." })).toBeVisible({ timeout: 25_000 });
  const parle = hote.page.waitForRequest((r) => r.url().includes("/voix/"));
  await hote.page.getByRole("button", { name: "Prendre la voix et repartir" }).click();
  await parle;
  await expect(joueurs[1].page.getByRole("heading", { name: "Pause." })).toBeHidden();
  // Cupidon et sa lettre rallongent la première nuit d'environ une minute.
  await phase(joueurs, "debat", undefined, 270_000);

  // Un joueur part en plein jour : sa carte est montrée. Puis on annule tout, et on ferme le village.
  await joueurs[2].page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  await joueurs[2].page.getByRole("button", { name: "Quitter la soirée" }).click();
  await joueurs[2].page.getByRole("button", { name: "Quitter la soirée" }).click();
  await expect.poll(() => hote.vue.loup?.cartes[joueurs[2].vue.moi!] ?? null).not.toBeNull();
  if (hote.vue.loup!.phase !== "fin") {
    await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
    await hote.page.getByRole("button", { name: "Annuler la partie" }).click();
    await hote.page.getByRole("dialog").getByRole("button", { name: "Annuler la partie", exact: true }).click();
  } else await hote.page.getByRole("button", { name: "Passer à la suite" }).click();
  await expect.poll(() => ["libre", "bilan"].includes(hote.vue.etape)).toBe(true);
  await cinqAppuis();
  await hote.page.getByRole("button", { name: "Retirer le Loup-Garou du menu" }).click();
  await expect.poll(() => joueurs[1].vue.menu.loup).toBe(false);
  for (const j of joueurs) expect(j.fuites, j.nom).toEqual([]);
  await Promise.all(joueurs.map((j) => j.contexte.close()));
});
