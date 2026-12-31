import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type { Vue } from "../src/lib/vue";

const NOMS = ["Camille", "Karim", "Inès", "Hugo", "Sarah", "Tom", "Léa B.", "Léa M.", "Chloé", "Malik", "Zoé", "Marie-Charlotte de la Rochefoucauld", "Jo"];

type Joueur = { nom: string; page: Page; contexte: BrowserContext; vue: Vue; fuites: string[] };

/** Écoute tout ce que le réseau apporte à une page et vérifie qu'aucun choix ne sort avant l'heure. */
function ecouter(page: Page, j: Pick<Joueur, "fuites"> & Partial<Joueur>) {
  // Ce qu'on savait de chacun au début de chaque partie : seules les manches finies depuis peuvent s'y ajouter.
  const avant = new Map<number, number>();
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    const corps = await r.json().catch(() => null);
    const v: Vue | undefined = corps?.vue;
    if (!v) return;
    if (!j.vue || v.v >= j.vue.v || v.code !== j.vue.code) j.vue = v;
    // Une lettre : seul son destinataire voit deux choix. Le serveur ne nomme jamais personne.
    if (/"(plis|ouvertes|voix|missions|differes|rangees|parties|ecartees|archives|codes|lignes)"/.test(JSON.stringify(v))) j.fuites.push("dessous du courrier visibles");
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

async function telephone(browser: Browser, nom: string): Promise<Joueur> {
  const contexte = await browser.newContext();
  const page = await contexte.newPage();
  const j = { nom, page, contexte, fuites: [] } as unknown as Joueur;
  page.on("pageerror", (e) => j.fuites.push(`erreur : ${e.message}`));
  // Un écran qui plante se recharge tout seul : sans ceci, le test ne verrait rien.
  page.on("console", (m) => { if (m.type() === "error" && /TypeError|Minified React|undefined/.test(m.text())) j.fuites.push(`plantage : ${m.text().slice(0, 200)}`); });
  ecouter(page, j);
  return j;
}
async function signer(j: Joueur) {
  await j.page.locator("input").fill(j.nom);
  await j.page.getByRole("button", { name: "Signer le registre" }).click();
  await expect(j.page.getByText(j.nom, { exact: true }).first()).toBeVisible();
  await expect.poll(() => j.vue?.code).toBeTruthy();
}
const guichet = async (hote: Joueur, bouton: string) => {
  await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await hote.page.getByRole("dialog").getByRole("button", { name: bouton }).click();
};
const lancer = async (hote: Joueur, bouton: string) => {
  await hote.page.getByRole("button", { name: "Lancer la suite" }).click();
  await hote.page.getByRole("dialog").getByRole("button", { name: bouton }).click();
};
/** Une commande de la partie qui demande confirmation : une phrase, puis un bouton au verbe précis. */
const confirmer = async (hote: Joueur, bouton: string, oui = bouton) => {
  await guichet(hote, bouton);
  await hote.page.getByRole("dialog").getByRole("button", { name: oui, exact: true }).click();
};
const passer = (hote: Joueur) => confirmer(hote, "Passer cette étape");
/** Le clavier marche partout, sans dépendre d'un doigt simulé. */
async function sceller(page: Page, nom: string) {
  const b = page.getByRole("button", { name: nom, exact: true });
  await b.focus();
  await page.keyboard.down("Enter");
  // Comme un vrai joueur : on relâche quand le sceau a claqué.
  await page.waitForFunction((n) => {
    const x = [...document.querySelectorAll<HTMLElement>("button.cachet")].find((e) => e.innerText.trim().startsWith(n));
    return !x || x.dataset.etat === "scelle";
  }, nom, { polling: 30 });
  await page.keyboard.up("Enter");
}
const t0 = Date.now();
const etape = (js: Joueur[], e: string) => (console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s : ${e}`), expect.poll(() => js.every((j) => j.vue.etape === e), { timeout: 20_000, message: `tout le monde en « ${e} »` }).toBe(true));

test("la soirée entière, à 13 et une TV", async ({ browser }) => {
  // ---------- Le salon ----------
  const hote = await telephone(browser, NOMS[0]);
  await hote.page.goto("/");
  await hote.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(hote);
  const code = hote.vue.code;
  const joueurs = [hote, ...(await Promise.all(NOMS.slice(1).map((n) => telephone(browser, n))))];
  await Promise.all(joueurs.slice(1).map(async (j) => {
    await j.page.goto(`/s/${code}`);
    await j.page.getByRole("button", { name: "Pousser la porte" }).click();
    await signer(j);
  }));
  // Ils sont entrés tous ensemble : on les range dans l'ordre des sièges.
  joueurs.sort((a, b) => a.vue.moi! - b.vue.moi!);
  const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false });
  const ecran = await tv.newPage();
  const oreilleTv = { fuites: [] as string[] } as unknown as Joueur;
  ecouter(ecran, oreilleTv);
  await ecran.goto(`/tv/${code}`);
  await expect(ecran.getByText(code, { exact: true })).toBeVisible();
  await expect(ecran.getByText("Marie-Charlotte de la Rochefoucauld")).toBeVisible();

  // Un prénom déjà pris est refusé.
  const intrus = await telephone(browser, "Léa");
  await intrus.page.goto(`/s/${code}`);
  await intrus.page.getByRole("button", { name: "Pousser la porte" }).click();
  await intrus.page.locator("input").fill("Léa");
  await intrus.page.getByRole("button", { name: "Signer le registre" }).click();
  await expect(intrus.page.getByText("Ce prénom est pris. Ajoute une initiale.")).toBeVisible();
  await intrus.contexte.close();

  // Double appui sur « Ouvrir la soirée » : une seule ouverture, aucun message d'erreur bloquant.
  await expect(hote.page.getByText("13 au guichet")).toBeVisible();
  await hote.page.getByRole("button", { name: "Ouvrir la soirée" }).dblclick();
  await etape(joueurs, "libre");

  const parieurs: number[] = [];
  const duels = new Set<string>();

  for (let manche = 1; manche <= 4; manche++) {
    if (manche === 1) await lancer(hote, "Lancer Partage ou Vol");
    await etape(joueurs, "rencontre");
    const m = hote.vue.manche!;
    expect(m.numero).toBe(manche);
    for (const p of m.paires) { const cle = [...p].sort().join(); expect(duels.has(cle)).toBe(false); duels.add(cle); }
    expect(parieurs).not.toContain(m.parieur);
    parieurs.push(m.parieur!);
    await passer(hote);
    await etape(joueurs, "nego");

    if (manche === 2) {
      // Pause : les chronos s'arrêtent partout, puis repartent.
      await guichet(hote, "Mettre en pause");
      await expect(joueurs[5].page.getByRole("heading", { name: "Pause." })).toBeVisible();
      await hote.page.getByRole("button", { name: "Reprendre la partie" }).click();
      await expect(joueurs[5].page.getByRole("heading", { name: "Pause." })).toBeHidden();
    }
    // Manche 3 : 20 s hors ligne en pleine négociation, puis retour dans la partie.
    if (manche === 3) {
      await joueurs[4].contexte.setOffline(true);
      await expect(joueurs[4].page.getByText("Réseau perdu. On réessaie…")).toBeVisible();
      await hote.page.waitForTimeout(20_000);
      await joueurs[4].contexte.setOffline(false);
      await expect(joueurs[4].page.getByText("Réseau perdu. On réessaie…")).toBeHidden();
    }
    await passer(hote);
    await etape(joueurs, "choix");

    if (manche === 1) {
      // Rechargement en plein choix : on retrouve sa place et sa question.
      const r = joueurs[3];
      await r.page.reload();
      await expect(r.page.getByRole("button", { name: /^(Partage|Miser sur un vol)$/ }).first()).toBeVisible();
    }
    // Les 13 choisissent dans la même seconde. Le 2e, 5e… volent.
    const attendu = joueurs.map((_, i) => (i === m.parieur ? "Miser sur un vol" : i % 3 === 1 ? "Vol" : "Partage"));
    const debut = Date.now();
    await Promise.all(joueurs.map((j, i) => sceller(j.page, attendu[i])));
    const duree = Date.now() - debut;
    console.log(`manche ${manche} : 13 choix scellés en ${duree} ms`);
    await etape(joueurs, "revel");
    // La TV suit les duels jusqu'au bout.
    for (let d = 1; d <= 6; d++) {
      await expect.poll(() => hote.vue.manche?.duel?.rang === d - 1 && hote.vue.ouvert, { timeout: 12_000 }).toBeTruthy();
      if (d < 6) await passer(hote);
    }
    // Chaque choix scellé est bien arrivé, une seule fois.
    await expect.poll(() => hote.vue.historiques.flat().length).toBe(manche * 12);
    joueurs.forEach((_, i) => { if (i !== m.parieur) expect(hote.vue.historiques[i].at(-1)).toBe(i % 3 === 1 ? "vol" : "partage"); });
    await passer(hote);
  }
  await etape(joueurs, "bilan");
  await expect(joueurs[5].page.getByText("L'hôte choisit la suite.")).toBeVisible();
  await hote.page.getByRole("button", { name: "Revenir à la soirée" }).click();
  await etape(joueurs, "libre");

  // ---------- Grande Finale ----------
  const rangs = hote.vue.joueurs.map((j, i) => ({ i, points: j.points })).sort((a, b) => b.points - a.points || a.i - b.i).map((x) => x.i);
  await lancer(hote, "Lancer la Grande Finale");
  await etape(joueurs, "rencontre");
  const f = hote.vue.manche!;
  expect(f.cagnotte).toBe(6);
  expect(f.parieur).toBe(rangs.findLast((j) => !parieurs.includes(j)));
  const restants = rangs.filter((j) => j !== f.parieur);
  expect(f.paires).toEqual(restants.flatMap((j, i) => (i % 2 ? [] : [[j, restants[i + 1]]])));

  // Départ en cours : le joueur retiré garde son score, la partie continue.
  const parti = joueurs.findIndex((_, i) => i !== 0 && i !== f.parieur);
  await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await hote.page.getByRole("button", { name: "Gérer la soirée" }).click();
  await hote.page.getByRole("button", { name: "Gérer les joueurs" }).click();
  await hote.page.getByRole("dialog").getByRole("button", { name: joueurs[parti].nom }).click();
  await hote.page.getByRole("button", { name: "Retirer de la soirée" }).click();
  await hote.page.getByRole("button", { name: `Retirer ${joueurs[parti].nom}`, exact: true }).click();
  await expect(joueurs[parti].page.getByText("Ton guichet est fermé.")).toBeVisible();
  await hote.page.keyboard.press("Escape");
  await passer(hote);
  const presents = joueurs.filter((_, i) => i !== parti);
  await etape(presents, "nego");
  await passer(hote);
  await etape(presents, "choix");
  await Promise.all(joueurs.map((j, i) => (i === parti ? null : sceller(j.page, i === f.parieur ? "Miser sur le partage" : i === restants[0] ? "Vol" : "Partage"))));
  await etape(presents, "revel");
  // Sans passer : les duels s'enchaînent seuls, à 8 s d'intervalle, partout au même instant.
  await expect.poll(() => presents.every((j) => j.vue.manche?.duel?.rang === 1), { timeout: 20_000 }).toBeTruthy();
  await hote.page.waitForTimeout(500);
  const departs = (await Promise.all([ecran, ...presents.map((j) => j.page)].map((p) => p.evaluate(() => {
    const a = document.getAnimations().find((x) => ((x.effect as KeyframeEffect)?.target as Element)?.classList.contains("rev-face"));
    return a ? Date.now() - (Number(a.currentTime) - Number(a.effect!.getTiming().delay)) : null;
  })))).filter((x) => x !== null);
  const ecart = Math.max(...departs) - Math.min(...departs);
  console.log(`duel ouvert sur ${departs.length} écrans, écart maximal ${Math.round(ecart)} ms`);
  expect(departs.length).toBe(13);
  expect(ecart).toBeLessThan(400);
  await expect.poll(() => hote.vue.etape, { timeout: 60_000 }).toBe("bilan");
  await hote.page.getByRole("button", { name: "Revenir à la soirée" }).click();
  await etape(presents, "libre");
  expect(hote.vue.coeurs.length).toBeGreaterThan(0);

  // ---------- Podium ----------
  await guichet(hote, "Fermer la soirée");
  await sceller(hote.page, "Fermer la soirée");
  await etape(presents, "moments");
  await expect(ecran.getByText("Le plus gros vol")).toBeVisible();
  await expect.poll(() => hote.vue.etape === "podium" && hote.vue.ouvert, { timeout: 25_000 }).toBeTruthy();
  await expect(presents[1].page.getByRole("heading", { name: /^Tu (gagnes la nuit|finis \d+e)/ })).toBeVisible();
  await expect(ecran.getByText("Le podium")).toBeVisible();

  expect(oreilleTv.fuites).toEqual([]);
  for (const j of joueurs) expect(j.fuites, j.nom).toEqual([]);
  await Promise.all([...joueurs.map((j) => j.contexte.close()), tv.close()]);
});

test("une enveloppe, puis minuit en plein jeu et sans réseau", async ({ browser }) => {
  const hote = await telephone(browser, NOMS[0]);
  await hote.page.goto("/");
  await hote.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(hote);
  const code = hote.vue.code;
  const autres = await Promise.all(NOMS.slice(1, 8).map((n) => telephone(browser, n)));
  await Promise.all(autres.map(async (j) => { await j.page.goto(`/s/${code}`); await j.page.getByRole("button", { name: "Pousser la porte" }).click(); await signer(j); }));
  const joueurs = [hote, ...autres];
  const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false });
  const ecran = await tv.newPage();
  const oreilleTv = { fuites: [] as string[] } as unknown as Joueur;
  ecouter(ecran, oreilleTv);
  await ecran.goto(`/tv/${code}`);
  await expect(hote.page.getByText("8 au guichet")).toBeVisible();
  await hote.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape(joueurs, "libre");

  // ---------- Une enveloppe ----------
  await guichet(hote, "Régler les enveloppes");
  await hote.page.getByRole("dialog").getByRole("button", { name: "Envoyer une enveloppe" }).click();
  await Promise.all([ecran, ...joueurs.map((j) => j.page)].map((p) => expect(p.getByText("Une enveloppe vient d'arriver.")).toBeVisible()));
  await Promise.all(joueurs.map((j) => sceller(j.page, "Ouvrir l'enveloppe")));
  await Promise.all(joueurs.map((j) => expect(j.page.getByText("Lis, puis scelle A ou B.")).toBeVisible()));
  const vraies = joueurs.filter((j) => j.vue.vague!.lettre!.choix);
  console.log(`${vraies.length} vraie(s) lettre(s) sur ${joueurs.length}`);
  expect([1, 2]).toContain(vraies.length);
  // Rechargement pendant la lecture : la même lettre, le même chrono.
  const texte = vraies[0].vue.vague!.lettre!.texte;
  await vraies[0].page.reload();
  await expect.poll(() => vraies[0].vue.vague?.lettre?.texte).toBe(texte);
  for (const j of joueurs) if (j !== vraies[0]) expect(JSON.stringify(j.vue)).not.toContain(JSON.stringify(texte));
  await Promise.all(joueurs.map((j) => sceller(j.page, "B")));
  await expect.poll(() => joueurs.every((j) => j.vue.annonce)).toBeTruthy();
  await expect(ecran.getByText(hote.vue.annonce!.textes[0].titre)).toBeVisible();
  await expect.poll(() => joueurs.every((j) => !j.vue.annonce), { timeout: 20_000 }).toBeTruthy();

  // ---------- Minuit pendant un jeu ----------
  await lancer(hote, "Lancer Partage ou Vol");
  await etape(joueurs, "rencontre");
  await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  for (let i = 0; i < 5; i++) await hote.page.getByRole("heading", { name: "Gérer la partie" }).click();
  await sceller(hote.page, "Simuler minuit");
  await hote.page.getByRole("button", { name: "Minuit d'abord" }).click();
  await Promise.all(joueurs.map((j) => expect(j.page.getByText("Que devient le classement ?")).toBeVisible()));
  await Promise.all(joueurs.map((j, i) => sceller(j.page, i < 3 ? "Tout le monde gagne 5 points" : "La Grande Finale vaut 10 points")));
  await expect.poll(() => joueurs.every((j) => !j.vue.minuit.vote && j.vue.minuit.resultat === "B")).toBeTruthy();
  expect(["rencontre", "nego"]).toContain(hote.vue.etape);

  // Deux téléphones perdent le réseau avant le compte à rebours : ils comptent quand même, et sonnent avec les autres.
  await Promise.all([1, 2].map((i) => joueurs[i].contexte.setOffline(true)));
  const pages = [ecran, ...joueurs.map((j) => j.page)];
  await Promise.all(pages.map((p) => expect(p.getByRole("heading", { name: "Levez les yeux. Ça vient." })).toBeVisible({ timeout: 70_000 })));
  const heures = await Promise.all(pages.map((p) => p.waitForFunction(() => {
    const a = document.getAnimations().find((x) => ((x.effect as KeyframeEffect)?.target as Element)?.classList.contains("minuit-sceau"));
    return a && a.currentTime !== null ? Date.now() - Number(a.currentTime) : 0;
  }, undefined, { timeout: 90_000, polling: 30 }).then((h) => h.jsonValue())));
  const ecart = Math.max(...heures) - Math.min(...heures);
  console.log(`minuit sur ${heures.length} écrans, dont 2 sans réseau : écart ${Math.round(ecart)} ms`);
  expect(ecart).toBeLessThan(400);
  await expect(joueurs[1].page.getByText("La table a voté : 10 points en finale.")).toBeVisible();
  await Promise.all([1, 2].map((i) => joueurs[i].contexte.setOffline(false)));
  // Le jeu reprend là où il en était, avec tout le monde.
  await expect.poll(() => joueurs.every((j) => !j.vue.minuit.gele && ["rencontre", "nego"].includes(j.vue.etape)), { timeout: 30_000 }).toBeTruthy();
  await expect(joueurs[1].page.getByText("Bonne année")).toBeHidden();

  expect(oreilleTv.fuites).toEqual([]);
  for (const j of joueurs) expect(j.fuites, j.nom).toEqual([]);
  await Promise.all([...joueurs.map((j) => j.contexte.close()), tv.close()]);
});

test("double appui, changement de téléphone et reprise du guichet", async ({ browser }) => {
  const [a, b] = await Promise.all([telephone(browser, "Ana"), telephone(browser, "Bob")]);
  await a.page.goto("/");
  await a.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(a);
  await b.page.goto("/");
  await b.page.getByRole("button", { name: "Rejoindre une soirée" }).click();
  await b.page.locator("input").fill(a.vue.code.toLowerCase());
  await b.page.getByRole("button", { name: "Entrer le code" }).click();
  // Double appui en s'inscrivant : une seule place.
  await b.page.locator("input").fill("Bob");
  await b.page.getByRole("button", { name: "Signer le registre" }).dblclick();
  await expect(a.page.getByText("2 au guichet")).toBeVisible();
  await a.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape([a, b], "libre");

  // Corriger un score : quatre appuis rapides, quatre points.
  await a.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await a.page.getByRole("button", { name: "Gérer les joueurs" }).click();
  await a.page.getByRole("button", { name: "Bob" }).click();
  const plus = a.page.getByRole("button", { name: "Ajouter un point" });
  for (let i = 0; i < 4; i++) await plus.click();
  await expect(a.page.getByRole("dialog").getByRole("status").first()).toHaveText("4");
  await a.page.keyboard.press("Escape");

  // Bob change de téléphone avec son code de reprise ; l'ancien ne vaut plus rien.
  await b.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  const reprise = (await b.page.evaluate(async () => (await (await fetch("/api/etat?v=0")).json()).reprise)) as string;
  const c = await telephone(browser, "Bob");
  await c.page.goto(`/s/${a.vue.code}`);
  await c.page.getByRole("button", { name: "Reprendre ta place" }).click();
  await c.page.locator("input").fill(reprise);
  await c.page.getByRole("button", { name: "Reprendre ta place" }).click();
  await expect(c.page.getByRole("list", { name: "Classement" })).toContainText("4");
  await expect(b.page.getByRole("button", { name: "Rejoindre une soirée" })).toBeVisible();

  // L'hôte disparaît : après 30 s, pas avant, un autre tient le guichet.
  await a.contexte.close();
  await c.page.waitForTimeout(20_000);
  await expect(c.page.getByRole("button", { name: "Tenir le guichet" })).toBeHidden();
  await c.page.getByRole("button", { name: "Tenir le guichet" }).click({ timeout: 25_000 });
  await expect(c.page.getByRole("button", { name: "Lancer la suite" })).toBeVisible();
  expect([...a.fuites, ...b.fuites, ...c.fuites]).toEqual([]);
  await b.contexte.close();
  await c.contexte.close();
});

test("l'hôte gère la partie et la soirée, à 13 et une TV", async ({ browser }) => {
  const hote = await telephone(browser, NOMS[0]);
  await hote.page.goto("/");
  await hote.page.getByRole("button", { name: "Ouvrir ta soirée" }).click();
  await signer(hote);
  const code = hote.vue.code;
  const joueurs = [hote, ...(await Promise.all(NOMS.slice(1).map((n) => telephone(browser, n))))];
  await Promise.all(joueurs.slice(1).map(async (j) => { await j.page.goto(`/s/${code}`); await j.page.getByRole("button", { name: "Pousser la porte" }).click(); await signer(j); }));
  joueurs.sort((a, b) => a.vue.moi! - b.vue.moi!);
  const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false });
  const ecran = await tv.newPage();
  const oreilleTv = { fuites: [] as string[] } as unknown as Joueur;
  ecouter(ecran, oreilleTv);
  await ecran.goto(`/tv/${code}`);
  await expect(hote.page.getByText("13 au guichet")).toBeVisible();
  await hote.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape(joueurs, "libre");
  const partout = (texte: string, sauf: Joueur[] = []) => Promise.all([ecran, ...joueurs.filter((j) => !sauf.includes(j)).map((j) => j.page)].map((p) => expect(p.getByText(texte)).toBeVisible()));

  // ---------- Annuler pendant les choix, un téléphone hors ligne ----------
  await lancer(hote, "Lancer Partage ou Vol");
  await etape(joueurs, "rencontre");
  await passer(hote);
  await etape(joueurs, "nego");
  await passer(hote);
  await etape(joueurs, "choix");
  const perdu = joueurs[6];
  await perdu.contexte.setOffline(true);
  await expect(perdu.page.getByText("Réseau perdu. On réessaie…")).toBeVisible();
  await guichet(hote, "Annuler la partie");
  await expect(hote.page.getByText("Aucun point n'a encore été distribué. Tout le monde retourne en temps libre.")).toBeVisible();
  await hote.page.getByRole("dialog").getByRole("button", { name: "Annuler la partie", exact: true }).click();
  await partout("La partie est annulée. Aucun point.", [perdu]);
  // Il scelle quand même, sans réseau : son choix arrivera trop tard, sans un mot, et il apprendra ce qui s'est passé.
  const cachet = perdu.page.locator("button.cachet").first();
  await cachet.focus();
  await perdu.page.keyboard.down("Enter");
  await perdu.page.waitForTimeout(1000);
  await perdu.page.keyboard.up("Enter");
  await perdu.contexte.setOffline(false);
  await expect(perdu.page.getByText("La partie est annulée. Aucun point.")).toBeVisible();
  await etape(joueurs, "libre");
  await expect(perdu.page.getByRole("alert").filter({ hasText: /./ })).toHaveCount(0);

  // ---------- Rétablir, puis recommencer ----------
  await hote.page.getByRole("button", { name: /^Rétablir la partie/ }).click();
  await etape(joueurs, "choix");
  await expect(perdu.page.getByRole("heading", { name: "Pause." })).toBeVisible();
  await hote.page.getByRole("button", { name: "Reprendre la partie" }).click();
  await confirmer(hote, "Recommencer", "Recommencer la partie");
  await etape(joueurs, "rencontre");
  expect(hote.vue.partie.id).toBe(2);
  expect(hote.vue.manche!.numero).toBe(1);

  // ---------- Changer les réglages, double appui sur Lancer ----------
  await guichet(hote, "Changer les réglages");
  await hote.page.getByRole("dialog").getByRole("button", { name: "Changer les réglages" }).click();
  await hote.page.getByRole("group", { name: "Nombre de manches" }).getByRole("button", { name: "1" }).click();
  await hote.page.getByRole("button", { name: "Lancer Partage ou Vol" }).dblclick();
  await etape(joueurs, "rencontre");
  expect([hote.vue.partie.id, hote.vue.reglages.manches]).toEqual([3, 1]);

  // ---------- Un joueur qui n'est pas l'hôte appelle les commandes ----------
  const partie = hote.vue.partie.id;
  for (const action of [{ type: "annuler", partie }, { type: "pause", partie }, { type: "zero" }, { type: "rejouer" }, { type: "confier", siege: 3 }, { type: "code", siege: 1 }, { type: "resync" }]) {
    const r = await joueurs[2].contexte.request.post("/api/action", { data: { id: crypto.randomUUID(), action } });
    expect([r.status(), (await r.json()).message], action.type).toEqual([409, "Seul l'hôte peut faire ça."]);
  }
  // Une action en retard, d'une partie annulée : acceptée en silence, sans effet.
  const retard = await joueurs[2].contexte.request.post("/api/action", { data: { id: crypto.randomUUID(), action: { type: "choisir", partie: 1, manche: 1, valeur: "vol" } } });
  expect(retard.status()).toBe(200);

  // ---------- Fin de partie : l'hôte change, puis rejoue ----------
  for (const e of ["nego", "choix", "revel"]) { await passer(hote); await etape(joueurs, e); }
  for (let d = 1; d <= 6; d++) { await expect.poll(() => hote.vue.manche?.duel?.rang === d - 1 && hote.vue.ouvert, { timeout: 12_000 }).toBeTruthy(); await passer(hote); }
  await etape(joueurs, "bilan");
  await expect(ecran.getByText("L'hôte choisit la suite")).toBeVisible();
  await hote.page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await etape(joueurs, "rencontre");
  await hote.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await hote.page.getByRole("button", { name: "Gérer la soirée" }).click();
  await hote.page.getByRole("button", { name: "Gérer les joueurs" }).click();
  await hote.page.getByRole("dialog").getByRole("button", { name: joueurs[1].nom }).click();
  await hote.page.getByRole("button", { name: "Confier le rôle d'hôte" }).click();
  await hote.page.getByRole("button", { name: "Confier le rôle d'hôte" }).click();
  await partout(`${joueurs[1].nom} devient l'hôte.`);
  const chef = joueurs[1];
  // En pleine négociation : l'écran qui s'en va parle encore de l'adversaire.
  await passer(chef);
  await etape(joueurs, "nego");
  await confirmer(chef, "Annuler la partie");
  await etape(joueurs, "libre");

  // ---------- Partir et revenir ; un code donné par l'hôte ----------
  const parti = joueurs[4];
  await parti.page.getByRole("button", { name: "Ouvrir ton menu" }).click();
  await parti.page.getByRole("button", { name: "Quitter la soirée" }).click();
  await parti.page.getByRole("button", { name: "Quitter la soirée" }).click();
  await expect(parti.page.getByText("Tu as quitté la soirée.")).toBeVisible();
  await parti.page.getByRole("button", { name: "Revenir dans la soirée" }).click();
  await expect(parti.page.getByRole("list", { name: "Classement" })).toBeVisible();
  await chef.page.getByRole("button", { name: "Ouvrir le guichet" }).click();
  await chef.page.getByRole("button", { name: "Gérer les joueurs" }).click();
  await chef.page.getByRole("dialog").getByRole("button", { name: parti.nom }).click();
  await chef.page.getByRole("button", { name: "Donner un code de reprise" }).click();
  const donne = chef.page.getByRole("dialog").getByText(/^[A-Z0-9]{4} [A-Z0-9]{4}$/);
  await expect(donne).toBeVisible();
  const reprise = (await donne.innerText()).replace(" ", "");
  await chef.page.keyboard.press("Escape");
  const neuf = await browser.newContext();
  const essai = () => neuf.request.post("/api/soirees/reprendre", { data: { code, reprise } });
  expect([(await essai()).status(), (await essai()).status()]).toEqual([200, 409]);
  // L'ancien téléphone ne joue plus ; il revient avec un nouveau code.
  await expect(parti.page.getByRole("button", { name: "Pousser la porte" })).toBeVisible();

  // ---------- Resynchroniser, puis nouvelle soirée sans rien rescanner ----------
  const suivants = joueurs.filter((j) => j !== parti);
  await guichet(chef, "Resynchroniser tout le monde");
  await partout("Tous les écrans sont remis à jour.", [parti]);
  await guichet(chef, "Nouvelle soirée");
  await sceller(chef.page, "Ouvrir une nouvelle soirée");
  await etape(suivants, "salon");
  for (const j of suivants) expect([j.vue.code, j.vue.joueurs.length, j.vue.joueurs.every((x) => x.points === 0)]).toEqual([code, 13, true]);
  await expect(ecran.getByText(code, { exact: true })).toBeVisible();
  await chef.page.getByRole("button", { name: "Ouvrir la soirée" }).click();
  await etape(suivants, "libre");

  // ---------- Fermer, puis rouvrir ----------
  await guichet(chef, "Fermer la soirée");
  await sceller(chef.page, "Fermer la soirée");
  await expect.poll(() => chef.vue.etape === "podium" && chef.vue.ouvert, { timeout: 25_000 }).toBeTruthy();
  await chef.page.getByRole("button", { name: "Choisir la suite" }).click();
  await chef.page.getByRole("button", { name: "Rouvrir la soirée" }).click();
  await etape(suivants, "libre");

  expect(oreilleTv.fuites).toEqual([]);
  for (const j of joueurs) expect(j.fuites, j.nom).toEqual([]);
  await Promise.all([...joueurs.map((j) => j.contexte.close()), neuf.close(), tv.close()]);
});
