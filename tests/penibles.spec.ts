// Les invités pénibles : tout ce qu'un vrai réveillon fait subir à l'application.
import { expect, test } from "@playwright/test";
import { etape, sceller, telephone, type Joueur } from "./aide";

const VERROU = Number(process.env.VERROU ?? 20) * 1000;
const noms = (j: Joueur) => j.vue.joueurs.map((x) => x.nom);
const entrer = async (j: Joueur, code: string, nom = j.nom) => {
  await j.page.goto(`/s/${code}`);
  await j.page.getByRole("button", { name: "Pousser la porte" }).click();
  await j.page.locator("input").fill(nom);
  await j.page.getByRole("button", { name: "Signer le registre" }).click();
};
/** Dix appuis dans la même seconde, sans attendre que l'écran réagisse. */
const mitrailler = (j: Joueur, nom: string) => j.page.getByRole("button", { name: nom, exact: true }).first().evaluate((b: HTMLElement) => { for (let i = 0; i < 10; i++) b.click(); });
/** Un téléphone verrouillé : la page est cachée, plus rien ne part. */
const verrouiller = (j: Joueur, oui: boolean) => j.page.evaluate((h) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
  document.dispatchEvent(new Event("visibilitychange"));
}, oui);

test("les invités pénibles", async ({ browser }) => {
  test.setTimeout(900_000);
  const T = [["Ana", "Zoé Éléonore", "🎉 Hugo", "Marie-Charlotte de la Rochefoucauld", "Karim", "Tom"], ["Retard"]];
  const [ana, zoe, hugo, marie, karim, tom] = await Promise.all(T[0].map((n) => telephone(browser, n.length > 30 ? n : `TEST ${n}`)));
  const tous = [ana, zoe, hugo, marie, karim, tom];

  // ---------- Ouvrir : dix appuis, une seule soirée ----------
  await ana.page.goto("/");
  await ana.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await ana.page.locator("input").fill(ana.nom);
  await mitrailler(ana, "Signer le registre");
  await expect.poll(() => ana.vue?.code).toBeTruthy();
  const { code } = ana.vue;
  console.log(`soirée ${code}`);

  // ---------- Mauvais codes, mauvais prénoms ----------
  await zoe.page.goto("/");
  await zoe.page.getByRole("button", { name: "Rejoindre une soirée" }).click();
  await zoe.page.locator("input").fill("AB");
  await zoe.page.getByRole("button", { name: "Entrer le code" }).click();
  await expect(zoe.page.getByText("Le code fait 4 lettres.")).toBeVisible();
  await zoe.page.locator("input").fill("ZZZZ");
  await zoe.page.getByRole("button", { name: "Entrer le code" }).click();
  await zoe.page.locator("input").fill(zoe.nom);
  await zoe.page.getByRole("button", { name: "Signer le registre" }).click();
  await expect(zoe.page.getByRole("status").filter({ hasText: "Aucune soirée ne porte ce code." })).toBeVisible();
  for (const [nom, mot] of [["     ", "Écris ton prénom pour entrer."], ["\u200b\u200b", "Écris ton prénom pour entrer."], ["TEST Ana", "Ce prénom est pris."], ["  test  ANA ", "Reprendre ta place"], ["x".repeat(60), ""]]) {
    await entrer(zoe, code, nom);
    if (mot) await expect(zoe.page.getByRole("status").filter({ hasText: mot })).toBeVisible();
  }
  // Un champ trop long est coupé ou refusé, jamais accepté en entier.
  await expect.poll(async () => zoe.vue ? zoe.vue.joueurs.at(-1)!.nom.length <= 36 : (await zoe.page.getByText("Ce nom est trop long.").count()) > 0).toBe(true);
  if (zoe.vue) { await ana.page.waitForTimeout(100); await zoe.contexte.clearCookies(); }

  // Tout le monde s'inscrit au même instant, chacun en appuyant dix fois.
  await Promise.all([zoe, hugo, marie, karim, tom].map(async (j) => {
    await j.page.goto(`/s/${code}`);
    await j.page.getByRole("button", { name: "Pousser la porte" }).click();
    await j.page.locator("input").fill(j.nom);
    await mitrailler(j, "Signer le registre");
    await expect.poll(() => (j.vue ? noms(j)[j.vue.moi!] : "")).toBe(j.nom);
  }));
  await expect.poll(() => tous.every((j) => noms(ana).filter((n) => n === j.nom).length === 1), { timeout: 10_000 }).toBe(true);
  const table = noms(ana).length;

  // ---------- L'icône sur l'écran d'accueil d'un iPhone : une mémoire neuve, la même personne ----------
  await karim.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  const reprise = (await karim.page.evaluate(async () => (await (await fetch("/api/etat?v=0")).json()).reprise)) as string;
  const icone = await telephone(browser, karim.nom);
  await entrer(icone, code);
  await expect(icone.page.getByRole("status").filter({ hasText: "Si c'est toi, reviens en arrière et touche « Reprendre ta place »." })).toBeVisible();
  if (process.env.DOSSIER) await icone.page.screenshot({ path: `${process.env.DOSSIER}/prenom-pris.png` });
  await icone.page.getByRole("button", { name: "Revenir en arrière" }).click();
  await icone.page.getByRole("button", { name: "Reprendre ta place" }).click();
  await icone.page.locator("input").fill(reprise);
  await icone.page.getByRole("button", { name: "Reprendre ta place" }).click();
  await expect.poll(() => icone.vue?.moi).toBe(karim.vue.moi);
  await expect.poll(() => ana.vue.joueurs.length).toBe(table);
  await karim.contexte.close();
  const la = tous.map((j) => (j === karim ? icone : j));

  await mitrailler(ana, "Ouvrir la soirée");
  await etape(la, "libre");

  // ---------- Bouton retour, deux onglets ----------
  await hugo.page.goBack().catch(() => {});
  await hugo.page.waitForTimeout(1500);
  await hugo.page.goto(`/s/${code}`);
  await expect(hugo.page.getByRole("list", { name: "Classement" })).toBeVisible();
  const onglet = { ...hugo, page: await hugo.contexte.newPage(), fuites: [] } as Joueur;
  onglet.page.on("response", async (r) => { const v = r.url().includes("/api/") && (await r.json().catch(() => null))?.vue; if (v) onglet.vue = v; });
  await onglet.page.goto("/");
  await expect(onglet.page.getByRole("list", { name: "Classement" })).toBeVisible();
  expect(onglet.vue.moi).toBe(hugo.vue.moi);

  // ---------- Dix appuis sur Lancer ; un retardataire entre en plein jeu ----------
  // Son téléphone est déjà à la porte : la rencontre ne dure que 15 s.
  const retard = await telephone(browser, `TEST ${T[1][0]}`);
  await retard.page.goto(`/s/${code}`);
  await retard.page.getByRole("button", { name: "Pousser la porte" }).click();
  await retard.page.locator("input").fill(retard.nom);
  await ana.page.getByRole("button", { name: /^Choisir un jeu/ }).click();
  await mitrailler(ana, "Lancer Partage ou Vol");
  await etape(la, "rencontre");
  expect(ana.vue.partie.id).toBe(1);
  await retard.page.getByRole("button", { name: "Signer le registre" }).click();
  await expect.poll(() => retard.vue?.moi ?? -1).toBeGreaterThan(0);
  console.log("en retard :", (await retard.page.locator("main").innerText()).replace(/\s+/g, " "));
  expect(ana.vue.manche!.paires.flat().length).toBeLessThanOrEqual(table);

  // ---------- Verrouillé, sans réseau, réseau très lent, tous en même temps ----------
  const passer = async () => { await ana.page.getByRole("button", { name: "Ouvrir le guichet" }).click(); await ana.page.getByRole("dialog").getByRole("button", { name: "Passer cette étape" }).click(); await ana.page.getByRole("dialog").getByRole("button", { name: "Passer cette étape", exact: true }).click(); };
  await verrouiller(marie, true);
  await tom.contexte.setOffline(true);
  await icone.page.route("**/api/**", async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue().catch(() => {}); });
  await expect(tom.page.getByText("Réseau perdu. On réessaie…")).toBeVisible();
  // Une machine chargée peut arriver après la fin de la rencontre : on ne passe que ce qui dure encore.
  if (ana.vue.etape === "rencontre") await passer();
  await expect.poll(() => ["nego", "choix"].includes(ana.vue.etape)).toBe(true);
  if (ana.vue.etape === "nego") await passer();
  await etape([ana, zoe, hugo, icone], "choix");
  // Le réseau lent n'empêche pas de choisir ; la page rechargée en plein vote garde le choix.
  await Promise.all([zoe, icone].map((j) => sceller(j.page, j.vue.manche!.parieur === j.vue.moi ? "Miser sur un vol" : "Vol")));
  await expect.poll(() => icone.vue.manche?.monChoix, { timeout: 15_000 }).toBeTruthy();
  await zoe.page.reload();
  await expect.poll(() => zoe.vue.manche?.monChoix).toBeTruthy();
  await expect(zoe.page.getByRole("heading", { name: /Trop tard pour|C'est scellé/ })).toBeVisible();
  // Quelqu'un quitte pour de bon pendant les choix.
  await hugo.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  await hugo.page.getByRole("button", { name: "Quitter la soirée" }).click();
  await hugo.page.getByRole("button", { name: "Quitter la soirée" }).click();
  await expect(hugo.page.getByText("Tu as quitté la soirée.")).toBeVisible();
  await etape([ana, zoe, icone], "revel");
  await ana.page.waitForTimeout(VERROU);

  // ---------- L'hôte annule et relance aussitôt ----------
  if (!["bilan", "libre"].includes(ana.vue.etape)) {
    await ana.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
    await ana.page.getByRole("dialog").getByRole("button", { name: "Annuler la partie" }).click();
    await ana.page.getByRole("dialog").getByRole("button", { name: "Annuler la partie", exact: true }).click();
  } else if (ana.vue.etape === "bilan") await ana.page.getByRole("button", { name: "Revenir à la soirée" }).click();
  await etape([ana, zoe], "libre");
  await ana.page.getByRole("button", { name: /^Choisir un jeu/ }).click();
  await ana.page.getByRole("button", { name: "Préparer Trouve la règle" }).click();
  await mitrailler(ana, "Lancer Trouve la règle");
  await etape([ana, zoe], "enquete");
  const partie = ana.vue.partie.id;

  // ---------- Ils reviennent : tout le monde est au même endroit ----------
  const retour = Date.now();
  await verrouiller(marie, false);
  await tom.contexte.setOffline(false);
  await icone.page.unroute("**/api/**");
  await etape([marie, tom, icone, retard], "enquete");
  console.log(`revenus en ${Date.now() - retour} ms`);
  expect([marie, tom, icone, retard].map((j) => j.vue.partie.id)).toEqual([partie, partie, partie, partie]);
  await expect(tom.page.getByText("Réseau perdu. On réessaie…")).toBeHidden();

  // ---------- L'hôte perd son téléphone, puis reprend son rôle ----------
  await ana.contexte.close();
  await expect.poll(() => zoe.vue.etape).toBe("enquete");
  await zoe.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  await zoe.page.getByRole("dialog").getByRole("button", { name: "Tenir le guichet" }).click({ timeout: 45_000 });
  await expect(zoe.page.getByRole("button", { name: "Ouvrir le guichet" })).toBeVisible();
  await zoe.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await zoe.page.getByRole("dialog").getByRole("button", { name: "Arrêter la partie" }).click();
  await zoe.page.getByRole("dialog").getByRole("button", { name: "Arrêter la partie", exact: true }).click();
  await etape([zoe, tom], "libre");
  const joueur = async (nom: string) => { await zoe.page.getByRole("button", { name: "Ouvrir le guichet" }).click(); await zoe.page.getByRole("button", { name: "Gérer les joueurs" }).click(); await zoe.page.getByRole("dialog").getByRole("button", { name: nom }).click(); };
  await joueur(ana.nom);
  await zoe.page.getByRole("button", { name: "Donner un code de reprise" }).click();
  const donne = (await zoe.page.getByRole("dialog").getByText(/^[A-Z0-9]{4} [A-Z0-9]{4}$/).innerText()).replace(" ", "");
  await zoe.page.keyboard.press("Escape");
  const neuf = await telephone(browser, ana.nom);
  await neuf.page.goto(`/s/${code}`);
  await neuf.page.getByRole("button", { name: "Reprendre ta place" }).click();
  await neuf.page.locator("input").fill(donne);
  await neuf.page.getByRole("button", { name: "Reprendre ta place" }).click();
  await expect.poll(() => neuf.vue?.moi).toBe(0);
  await joueur(ana.nom);
  await zoe.page.getByRole("button", { name: "Confier le rôle d'hôte" }).click();
  await zoe.page.getByRole("button", { name: "Confier le rôle d'hôte" }).click();
  await expect(neuf.page.getByRole("button", { name: /^Choisir un jeu/ })).toBeVisible();
  expect(noms(neuf).filter((n) => n === ana.nom)).toHaveLength(1);

  for (const j of [...tous, icone, retard, neuf]) expect.soft([j.nom, j.fuites]).toEqual([j.nom, []]);
  await Promise.all([zoe, hugo, marie, tom, icone, retard, neuf].map((j) => j.contexte.close()));
});
