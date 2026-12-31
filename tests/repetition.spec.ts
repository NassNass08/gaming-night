// La répétition générale, sur l'adresse en ligne : une seule soirée, tous les jeux, de vrais iPhone (WebKit) et Android (Chromium) simulés.
// BASE=https://… JOUEURS=13 npx playwright test repetition. WEBKIT : chemin d'un WebKit déjà téléchargé.
import { appendFileSync, mkdirSync } from "node:fs";
import { chromium, devices, expect, test, webkit, type Browser, type Page } from "@playwright/test";
import type { Vue } from "../src/lib/vue";
import { etape, NOMS, redemander, type Joueur } from "./aide";

const N = Number(process.env.JOUEURS ?? 13);
const COURT = process.env.COURT === "1";
const DOSSIER = process.env.DOSSIER ?? "test-results/repetition";
const PRENOMS = NOMS.concat(["Yanis", "Éléonore"]).slice(0, N).map((n) => (n.length > 30 ? n : `TEST ${n}`));
const TAILLES = [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 430, height: 932 }];
const REGLE = "On touche son oreille avant de mentir";
const T0 = Date.now();
const noter = (fichier: string, ligne: string) => appendFileSync(`${DOSSIER}/${fichier}`, `${ligne}\n`);
const dire = (x: string) => { console.log(`${((Date.now() - T0) / 1000).toFixed(0)} s : ${x}`); noter("journal.txt", `${((Date.now() - T0) / 1000).toFixed(0)} s : ${x}`); };

/** Tout ce que le réseau apporte à un téléphone ou à la TV : rien de secret, jamais, dans aucun jeu. */
function oreille(page: Page, j: Joueur) {
  const poids = new Set<number>();
  const fuite = (x: string) => { if (!j.fuites.includes(x)) j.fuites.push(x); };
  page.on("requestfinished", async (r) => {
    if (!r.url().includes("/api/")) return;
    const [rep, tailles] = await Promise.all([r.response(), r.sizes().catch(() => null)]);
    noter("reseau.csv", [Date.now() - T0, j.nom, r.method(), new URL(r.url()).pathname, rep?.status(), Math.round(r.timing().responseEnd), tailles ? tailles.responseBodySize + tailles.responseHeadersSize : ""].join());
  });
  page.on("requestfailed", (r) => { if (r.url().includes("/api/")) noter("reseau.csv", [Date.now() - T0, j.nom, r.method(), new URL(r.url()).pathname, "ECHEC", r.failure()?.errorText, ""].join()); });
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    const texte = await r.text().catch(() => { if (r.ok()) { noter("journal.txt", `${j.nom} : corps perdu, redemandé`); redemander(page, r.url()); } return ""; });
    if (!texte.startsWith("{")) return;
    const corps = JSON.parse(texte);
    const v: Vue | undefined = corps.vue;
    if (!v) return;
    if (!j.vue || v.v >= j.vue.v || v.code !== j.vue.code) j.vue = v;
    if (/"(plis|ouvertes|voix|missions|differes|pactes|accusations|trahis|derniers|recus|pertes|aDire|saboteur|sieges|juge|rangees|parties|ecartees|archives|codes|lignes|jeton|graine|robots|nuits|morts)":(?!-?\d|\[\])/.test(JSON.stringify({ ...v, loup: null, village: null }))) fuite("dessous de la partie visibles");
    const m = v.manche;
    if (m?.duel?.mains && corps.t < v.debut) fuite("duel reçu trop tôt");
    if (m && ["rencontre", "nego", "choix"].includes(v.etape) && /"(partage|vol|un-vol|deux-vols)"(?!:)/.test(JSON.stringify({ ...v, manche: { ...m, monChoix: null }, historiques: [], mesGains: [] }))) fuite(`choix visible pendant ${v.etape}`);
    const q = v.enquete;
    if (q && q.phase !== "fin" && q.role !== "suspect" && (q.regle !== null || q.verdict !== null || q.auteur !== null || texte.includes("oreille"))) fuite(`règle visible pendant ${q.phase}`);
    const l = v.loup;
    if (l && l.phase !== "fin") {
      poids.add(JSON.stringify(l).length);
      if (poids.size > 1) fuite("réponses de tailles différentes la nuit");
      if (l.ecartees.length || l.gagnant) fuite("fin du village en avance");
      if (l.cartes.some((c, i) => c && l.vivants[i] && c !== "idiot")) fuite("carte d'un vivant");
      const p = l.pouvoir;
      if (!p.aMoi && (p.vu || p.meute.length || p.visee !== null || p.potions || p.fait)) fuite("choix de nuit");
    }
    if (v.moi === null && (v.vague?.lettre || v.poche.mission || v.poche.pacte || v.poche.points || v.poche.billets.length || v.temoin || v.courrier || v.village || v.equipe || l?.maCarte || corps.reprise)) fuite("la TV en sait trop");
    if (v.moi !== null && v.moi !== v.hote && (v.courrier || v.village || v.equipe)) fuite("réglages de l'hôte chez un joueur");
  });
}

async function telephone(b: { ios: Browser; android: Browser }, nom: string, i: number): Promise<Joueur> {
  const ios = i % 2 === 0;
  const contexte = await (ios ? b.ios : b.android).newContext({ ...devices[ios ? "iPhone 13" : "Pixel 7"], viewport: TAILLES[i % 3], deviceScaleFactor: 1, baseURL: process.env.BASE });
  const page = await contexte.newPage();
  page.setDefaultTimeout(25_000);
  const j = { nom, page, contexte, fuites: [] } as unknown as Joueur;
  page.on("pageerror", (e) => j.fuites.push(`erreur : ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && /TypeError|Minified React|undefined/.test(m.text())) j.fuites.push(`plantage : ${m.text().slice(0, 200)}`); });
  oreille(page, j);
  return j;
}

/** Le vrai geste : un doigt posé, tenu, relâché quand le sceau a claqué. */
async function sceller(page: Page, nom: string | RegExp) {
  const b = page.getByRole("button", { name: nom, exact: true }).first();
  await expect(b).toBeVisible();
  // L'écran qui arrive glisse encore pendant 220 ms.
  await page.waitForTimeout(350);
  const r = (await b.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
}
const toucher = (page: Page, nom: string | RegExp) => page.getByRole("button", { name: nom, exact: typeof nom === "string" }).first().click();

test("la soirée complète, dans l'ordre", async () => {
  test.skip(!process.env.BASE, "Se lance à la main, sur l'adresse en ligne : BASE=…");
  test.setTimeout(3_000_000);
  mkdirSync(DOSSIER, { recursive: true });
  const proxy = process.env.BASE!.includes("localhost") || !process.env.HTTPS_PROXY ? undefined : { server: process.env.HTTPS_PROXY };
  const b = { ios: await webkit.launch({ executablePath: process.env.WEBKIT, proxy }), android: await chromium.launch() };

  // ---------- a. Ouvrir, rejoindre avec le code, entrer son prénom ----------
  const joueurs = await Promise.all(PRENOMS.map((n, i) => telephone(b, n, i)));
  const [hote, ...invites] = joueurs;
  const signer = async (j: Joueur) => { await j.page.locator("input").fill(j.nom); await toucher(j.page, "Signer le registre"); await expect.poll(() => j.vue?.code, { timeout: 25_000 }).toBeTruthy(); };
  await hote.page.goto("/");
  await toucher(hote.page, "Ouvrir ta soirée");
  await signer(hote);
  const { code } = hote.vue;
  appendFileSync(process.env.CODES ?? `${DOSSIER}/codes.txt`, `${code} ${new Date().toISOString()} ${N} joueurs ${process.env.BASE}\n`);
  dire(`soirée ${code}`);
  await Promise.all(invites.map(async (j, i) => {
    await j.page.goto(i % 2 ? `/s/${code}` : "/");
    if (i % 2) await toucher(j.page, "Pousser la porte");
    else { await toucher(j.page, "Rejoindre une soirée"); await j.page.locator("input").fill(code.toLowerCase()); await toucher(j.page, "Entrer le code"); }
    await signer(j);
  }));
  const tvc = await b.android.newContext({ viewport: { width: 1920, height: 1080 }, baseURL: process.env.BASE });
  const tv = { nom: "TV", page: await tvc.newPage(), contexte: tvc, fuites: [] } as unknown as Joueur;
  oreille(tv.page, tv);
  await tv.page.goto(`/tv/${code}`);
  const tous = [...joueurs, tv];
  let cliche = 0;
  const photo = async (nom: string, qui = [hote, joueurs[1], joueurs[2], tv]) => {
    const k = String(++cliche).padStart(2, "0");
    await hote.page.waitForTimeout(500);
    await Promise.all(qui.map((j) => { const v = j.page.viewportSize()!; return j.page.screenshot({ path: `${DOSSIER}/${k}-${nom}-${v.width}x${v.height}${j === hote ? "-hote" : ""}.png`, timeout: 15_000 }).catch((e) => dire(`photo ${nom} : ${e.message.split("\n")[0]}`)); }));
  };
  await expect(hote.page.getByText(`${N} au guichet`)).toBeVisible();
  await photo("salon");
  await toucher(hote.page, "Ouvrir la soirée");
  await etape(joueurs, "libre");
  await photo("libre");
  dire("a. tout le monde est entré");

  // ---------- b. Les enveloppes ----------
  const guichet = async (bouton: string) => { await toucher(hote.page, "Ouvrir le guichet"); await hote.page.getByRole("dialog").getByRole("button", { name: bouton }).click(); };
  const calme = () => expect.poll(() => joueurs.every((j) => j.vue.etape === "libre" && !j.vue.annonce && !j.vue.vague), { timeout: 240_000 }).toBe(true);
  const faits = { acceptee: 0, refusee: 0, ignoree: 0, reussie: 0, ratee: 0, demasquee: 0, pacte: 0 };
  // Le tirage est libre : dix vagues sans une seule mission, ça arrive.
  const vagues = COURT ? 1 : 30;
  for (let n = 1; n <= vagues && !(faits.reussie && faits.ratee && faits.demasquee && faits.refusee && faits.ignoree); n++) {
    await guichet("Régler les enveloppes");
    await hote.page.getByRole("dialog").getByRole("button", { name: "Envoyer une enveloppe" }).click();
    await expect.poll(() => joueurs.every((j) => j.vue.vague !== null), { timeout: 20_000 }).toBe(true);
    // À la deuxième vague, une personne ne regarde jamais son téléphone : l'enveloppe attend ses 3 minutes.
    const dormeur = !COURT && n === 2 ? joueurs[4] : null;
    const eveilles = joueurs.filter((j) => j !== dormeur);
    if (n === 1) await photo("enveloppe-arrive");
    await Promise.all(eveilles.map((j) => sceller(j.page, /^Ouvrir l'enveloppe/).catch((e) => { throw new Error(`${j.nom} n'ouvre pas : ${e.message}`); })));
    await expect.poll(() => eveilles.every((j) => j.vue.vague?.lettre), { timeout: 20_000 }).toBe(true);
    const missions = eveilles.filter((j) => /réussi en/.test(j.vue.vague!.lettre!.choix?.A.effet ?? ""));
    const lue = missions[0] ?? eveilles.find((j) => j.vue.vague!.lettre!.choix) ?? hote;
    await lue.page.waitForTimeout(400);
    const env = (await lue.page.getByRole("button", { name: "Lire la lettre" }).boundingBox())!;
    await lue.page.mouse.move(env.x + env.width / 2, env.y + env.height / 2);
    await lue.page.mouse.down();
    await lue.page.waitForTimeout(700);
    await expect(lue.page.locator('.lettre[data-ouverte="true"]')).toBeVisible();
    await photo(`lettre-${n}`, [lue]);
    await lue.page.mouse.up();
    // On refuse la première mission venue, on accepte les autres.
    const refus = !COURT && faits.acceptee > 0 && !faits.refusee ? missions[0] : null;
    await Promise.all(eveilles.map((j) => sceller(j.page, j === refus ? "B" : missions.includes(j) || Math.random() < 0.5 ? "A" : "B")));
    if (refus) faits.refusee++;
    faits.acceptee += missions.length - (refus ? 1 : 0);
    if (dormeur) { dire("une enveloppe ignorée : on attend qu'elle reparte"); faits.ignoree++; }
    await expect.poll(() => !hote.vue.vague, { timeout: 240_000 }).toBe(true);
    if (n === 1) await photo("annonce");
    await calme();
    dire(`vague ${n} : ${JSON.stringify(faits)}`);
    for (const j of joueurs.filter((x) => x.vue.poche.pacte)) { await toucher(j.page, "Ton courrier"); await sceller(j.page, "B"); faits.pacte++; }
    await calme();
    for (const j of joueurs.filter((x) => x.vue.poche.mission?.genre === "mission" && !x.vue.poche.mission.attend)) {
      if (faits.reussie && faits.ratee && !faits.demasquee) {
        // Quelqu'un devine, et l'accuse.
        const flic = joueurs.find((x) => x !== j && x.vue.demasquer.essais && !x.vue.poche.mission)!;
        await toucher(flic.page, "Démasquer");
        await flic.page.getByRole("dialog").getByRole("button", { name: j.nom, exact: true }).click();
        await photo("accuser", [flic]);
        await sceller(flic.page, `Accuser ${j.nom}`);
        await expect(flic.page.getByText(/^(Bien vu|Coup pour rien)\.$/)).toBeVisible();
        if (flic.vue.demasquer.faites.at(-1)?.issue === "juste") faits.demasquee++;
        await toucher(flic.page, "Revenir à la soirée");
        continue;
      }
      if (faits.reussie && faits.ratee) continue;
      const avant = j.vue.poche.points;
      await toucher(j.page, "Ton courrier");
      await photo("courrier", [j]);
      await sceller(j.page, "A");
      await expect.poll(() => joueurs.some((x) => x.vue.temoin), { timeout: 20_000 }).toBe(true);
      const temoin = joueurs.find((x) => x.vue.temoin)!;
      expect(temoin).not.toBe(j);
      if (temoin.vue.temoin!.aide.includes("parié")) expect(JSON.stringify(temoin.vue.temoin)).not.toContain(j.nom);
      await photo("temoin", [temoin]);
      const oui = !faits.reussie;
      await sceller(temoin.page, oui ? /^Oui, c'est vrai/ : /^Non, pas du tout/);
      await expect.poll(() => !j.vue.poche.mission, { timeout: 20_000 }).toBe(true);
      expect(j.vue.poche.points > avant).toBe(oui);
      faits[oui ? "reussie" : "ratee"]++;
      await calme();
    }
  }
  dire(`b. enveloppes : ${JSON.stringify(faits)}`);
  await photo("libre-apres-courrier");
  if (!COURT) expect(faits).toEqual(expect.objectContaining({ refusee: 1, ignoree: 1, reussie: 1, ratee: 1, demasquee: 1 }));

  // ---------- c1. Trouve la règle ----------
  const phaseQ = (p: string) => expect.poll(() => joueurs.every((j) => j.vue.enquete?.phase === p), { timeout: 30_000, message: `enquête ${p}` }).toBe(true);
  await toucher(hote.page, /^Choisir un jeu/);
  await photo("choisir-un-jeu", [hote]);
  await toucher(hote.page, "Préparer Trouve la règle");
  await photo("regler-la-regle", [hote]);
  await toucher(hote.page, "Lancer Trouve la règle");
  await phaseQ("ecriture");
  await photo("regle-ecriture");
  const suspects = () => joueurs.filter((j) => j.vue.enquete!.role === "suspect");
  const plume = suspects()[0];
  await plume.page.getByRole("textbox").fill(REGLE);
  await toucher(plume.page, "Enregistrer la règle");
  await toucher(plume.page, "Faire entrer les enquêteurs");
  await expect(plume.page.getByRole("heading", { name: /On verrouille/ })).toBeVisible();
  await plume.page.waitForTimeout(300);
  await toucher(plume.page, "Faire entrer les enquêteurs");
  await phaseQ("enquete");
  await photo("regle-enquete");
  const enqueteur = joueurs.find((j) => j.vue.enquete!.role === "enqueteur")!;
  for (const reponse of ["Raté", "Trouvé"]) {
    await toucher(enqueteur.page, "On tente");
    await phaseQ("essai");
    await photo(`regle-essai-${reponse === "Raté" ? 1 : 2}`);
    await sceller(suspects().at(-1)!.page, reponse);
    if (reponse === "Raté") { await phaseQ("verdict"); await phaseQ("enquete"); }
  }
  await etape(joueurs, "bilan");
  await photo("regle-revelee");
  for (const j of tous) await expect(j.page.getByText(REGLE)).toBeVisible();
  await toucher(hote.page, "Retour à la soirée");
  await etape(joueurs, "libre");
  dire("c1. Trouve la règle, jusqu'au bout");

  // ---------- c2. Loup-Garou ----------
  if (N >= 8) {
    const phase = (p: string[], t = 90_000) => expect.poll(() => joueurs.every((j) => p.includes(j.vue.loup?.phase ?? "") && j.vue.loup!.n === hote.vue.loup!.n), { timeout: t, message: `village ${p}` }).toBe(true);
    const page = hote.page;
    await toucher(page, /^Choisir un jeu/);
    await toucher(page, "Préparer un Loup-Garou");
    await expect(page.getByText(`${N} cartes pour ${N} joueurs`)).toBeVisible();
    await photo("loup-composition", [hote]);
    await toucher(page, "Régler les temps");
    for (let i = 0; i < 6; i++) await toucher(page, "Moins : Durée du débat");
    await toucher(page, /^Court/);
    await photo("loup-temps", [hote]);
    await toucher(page, "Vérifier la voix");
    await photo("loup-voix", [hote]);
    await toucher(page, "Faire parler la voix");
    await toucher(page, "On l'entend bien");
    await toucher(page, "Lancer le Loup-Garou");
    await etape(joueurs, "loup");
    await photo("loup-carte");
    await Promise.all(joueurs.map(async (j) => {
      const c = j.page.getByRole("button", { name: "Retourner ma carte" });
      await j.page.waitForTimeout(400);
      const r = (await c.boundingBox())!;
      await j.page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await j.page.mouse.down();
      await expect(j.page.locator('.carte[data-visible="true"]')).toBeVisible();
      await j.page.mouse.up();
      await toucher(j.page, "J'ai vu ma carte");
    }));
    const vivant = (j: Joueur) => j.vue.loup!.vivants[j.vue.moi!];
    const de = (...c: string[]) => joueurs.filter((j) => c.includes(j.vue.loup!.maCarte!) && vivant(j));
    const nomDe = (j: Joueur, autre: Joueur) => j.vue.joueurs[autre.vue.moi!].nom;
    let nuit = 0;
    while (hote.vue.loup?.phase !== "fin" && nuit < 8) {
      nuit++;
      await phase(["tombee"]);
      if (nuit === 1) { await photo("loup-nuit"); expect(await tv.page.locator("main").innerText()).not.toMatch(/TEST/); }
      // Chacun joue son rôle quand la voix l'appelle.
      while (["tombee", "appel", "repos"].includes(hote.vue.loup!.phase)) {
        const { phase: ph, appel, n } = hote.vue.loup!;
        if (ph === "appel") {
          const quoi = async () => {
            const meute = de("loup", "loup-noir");
            if (appel === "voyante" && de("voyante")[0]) {
              const v = de("voyante")[0]; const c = joueurs.find((j) => j !== v && vivant(j))!;
              await toucher(v.page, nomDe(v, c));
              if (nuit === 1) await photo("loup-voyante", [v]);
              await sceller(v.page, `Regarder ${c.nom}`);
              await expect(v.page.getByText(`La carte de ${c.nom}`)).toBeVisible();
              if (nuit === 1) await photo("loup-vision", [v]);
            }
            if (appel === "loup") {
              const proie = joueurs.findLast((j) => vivant(j) && !meute.includes(j) && (nuit > 1 || j.vue.loup!.maCarte === "villageois"))!;
              await Promise.all(meute.map((l) => l.page.getByRole("button", { name: new RegExp(`^${proie.nom.replace(/\./g, "\\.")}(, choisi par.*)?$`) }).first().click().catch(() => {})));
              await expect(meute[0].page.getByRole("button", { name: `Dévorer ${proie.nom}` })).toBeVisible();
              if (nuit === 1) await photo("loup-meute", [meute[0]]);
              await sceller(meute[0].page, `Dévorer ${proie.nom}`);
              const noir = de("loup-noir")[0];
              if (noir && nuit === 1) { await sceller(noir.page, /^Changer en loup/); }
              else if (noir) await noir.page.getByRole("button", { name: "Laisser dévorer" }).click({ timeout: 4000 }).catch(() => {});
            }
            if (appel === "sorciere" && de("sorciere")[0]) {
              const s = de("sorciere")[0];
              if (nuit === 1) { await photo("loup-sorciere", [s]); await s.page.getByRole("button", { name: "Ne rien faire" }).or(s.page.getByRole("button", { name: "Passer à l'autre potion" })).first().click(); await s.page.getByRole("button", { name: "Ne rien faire" }).last().click(); }
            }
          };
          const debut = Date.now();
          await expect.poll(() => { const l = joueurs.find((j) => j.vue.loup!.pouvoir.aMoi); return !l || Date.now() - debut > l.vue.loup!.action + 400; }, { timeout: 30_000 }).toBe(true);
          await quoi().catch((e) => { if (hote.vue.loup!.n === n) throw e; dire(`appel ${appel} dépassé par le temps`); });
        }
        await expect.poll(() => hote.vue.loup!.n !== n, { timeout: 90_000 }).toBe(true);
      }
      await phase(["annonce"]);
      if (nuit === 1) await photo("loup-aube");
      // Le jour : le Chasseur tire, on relit sa carte, on débat, l'hôte désigne.
      while (hote.vue.loup && !["tombee", "fin"].includes(hote.vue.loup.phase)) {
        const { phase: ph, n } = hote.vue.loup;
        if (ph === "tir") { const c = joueurs.find((j) => j.vue.loup!.pouvoir.aMoi); if (c) { await c.page.waitForTimeout(c.vue.loup!.action); const v = de("loup")[0] ?? joueurs.find(vivant)!; await toucher(c.page, v.nom).then(() => sceller(c.page, `Tirer sur ${v.nom}`)).catch(() => dire("tir manqué")); } }
        if (ph === "debat") { if (nuit === 1) await photo("loup-debat"); await toucher(page, "Voter"); }
        if (ph === "designation") {
          const coupable = (nuit === 1 && de("idiot")[0]) || de("loup-noir", "loup")[0];
          if (nuit === 1) await photo("loup-designation");
          await toucher(page, coupable.nom);
          await sceller(page, `Éliminer ${coupable.nom}`);
        }
        if (ph === "verdict" && nuit === 1) await photo("loup-verdict");
        await expect.poll(() => hote.vue.loup?.n !== n, { timeout: 90_000 }).toBe(true);
      }
      dire(`nuit ${nuit} : ${hote.vue.loup!.vivants.filter(Boolean).length} vivants`);
    }
    await phase(["fin"]);
    await photo("loup-fin");
    const gagne = joueurs.map((j) => j.vue.loup!.victoire);
    const avant = joueurs.map((j) => j.vue.joueurs[j.vue.moi!].points);
    await toucher(page, "Passer à la suite");
    await etape(joueurs, "bilan");
    expect(joueurs.map((j, i) => j.vue.joueurs[j.vue.moi!].points - avant[i])).toEqual(gagne.map((g) => (g ? 5 : 0)));
    await photo("loup-bilan");
    await toucher(page, "Revenir à la soirée");
    await etape(joueurs, "libre");
    dire("c2. Loup-Garou, jusqu'au bout");
  }

  // ---------- c3. Partage ou Vol, minuit au milieu ----------
  const manche = async (finale: boolean, k: number) => {
    await etape(joueurs, "rencontre");
    const m = hote.vue.manche!;
    if (k === 1) await photo(finale ? "finale-rencontre" : "pov-rencontre");
    const points = hote.vue.joueurs.map((j) => j.points);
    await expect.poll(() => joueurs.every((j) => j.vue.etape === "choix"), { timeout: 130_000 }).toBe(true);
    // Une seule photo avant de sceller : les photos prennent du temps, et les cachets se ferment au bout de 15 s.
    if (k === 1) await photo(finale ? "finale-choix" : "pov-choix", [joueurs[finale ? 1 : 2]]);
    const mains = joueurs.map((j) => (m.parieur === j.vue.moi ? "Miser sur un vol" : (j.vue.moi! + k) % 3 === 1 ? "Vol" : "Partage"));
    await Promise.all(joueurs.map((j, i) => sceller(j.page, mains[i])));
    await etape(joueurs, "revel");
    await expect.poll(() => hote.vue.manche?.duel?.mains, { timeout: 15_000 }).toBeTruthy();
    if (k === 1) await photo(finale ? "finale-revelation" : "pov-revelation");
    await expect.poll(() => hote.vue.etape !== "revel", { timeout: 90_000 }).toBe(true);
    // Les points, recalculés à part : partage + partage = moitié chacun ; vol contre partage = tout.
    const main = (i: number) => mains[joueurs.findIndex((j) => j.vue.moi === i)];
    const gain = points.map(() => 0);
    for (const [x, y] of m.paires) {
      if (main(x) === "Partage" && main(y) === "Partage") { gain[x] += m.cagnotte / 2; gain[y] += m.cagnotte / 2; }
      else if (main(x) === "Vol" && main(y) === "Partage") gain[x] += m.cagnotte;
      else if (main(y) === "Vol" && main(x) === "Partage") gain[y] += m.cagnotte;
    }
    if (m.parieur !== null && m.paires[0].filter((i) => main(i) === "Vol").length === 1) gain[m.parieur] += m.cagnotte / 2;
    const coeurs = hote.vue.coeurs;
    expect(hote.vue.joueurs.map((j, i) => j.points - points[i] - (finale && coeurs.includes(i) ? 4 : 0))).toEqual(gain);
    dire(`${finale ? "finale" : `manche ${k}`} : points exacts`);
  };
  await toucher(hote.page, /^Choisir un jeu/);
  await toucher(hote.page, "Régler Partage ou Vol");
  await photo("regler-pov", [hote]);
  await toucher(hote.page, "30 s");
  if (COURT) await toucher(hote.page, "1");
  await toucher(hote.page, "Lancer Partage ou Vol");
  for (let k = 1; k <= (COURT ? 1 : 4); k++) await manche(false, k);
  await etape(joueurs, "bilan");
  await photo("pov-bilan");
  await toucher(hote.page, "Revenir à la soirée");
  await etape(joueurs, "libre");
  dire("c3. Partage ou Vol, jusqu'au bout");

  // ---------- d. Minuit, Grande Finale, podium ----------
  await toucher(hote.page, "Ouvrir le guichet");
  for (let i = 0; i < 5; i++) await hote.page.getByRole("heading", { name: "Gérer la soirée" }).click();
  await sceller(hote.page, /^Simuler minuit/);
  await expect.poll(() => joueurs.every((j) => j.vue.minuit.vote), { timeout: 30_000 }).toBe(true);
  await photo("minuit-vote");
  await Promise.all(joueurs.map((j, i) => sceller(j.page, i < 2 ? /^Tout le monde gagne 5 points/ : /^La Grande Finale vaut 10 points/)));
  await expect.poll(() => hote.vue.minuit.resultat, { timeout: 80_000 }).toBe("B");
  await Promise.all(tous.map((j) => expect(j.page.getByRole("heading", { name: "Levez les yeux. Ça vient." })).toBeVisible({ timeout: 90_000 })));
  await photo("minuit-decompte");
  await Promise.all(tous.map((j) => expect(j.page.getByRole("heading", { name: /Bonne.*année 2027/ })).toBeVisible({ timeout: 90_000 })));
  await hote.page.waitForTimeout(1500);
  await photo("minuit-voeux");
  await expect.poll(() => joueurs.every((j) => !j.vue.minuit.gele && !j.vue.annonce), { timeout: 60_000 }).toBe(true);
  dire("d. minuit");
  await toucher(hote.page, /^Choisir un jeu/);
  await photo("choisir-la-finale", [hote]);
  await toucher(hote.page, "Lancer la Grande Finale");
  await etape(joueurs, "rencontre");
  expect(hote.vue.manche!.cagnotte).toBe(10);
  await manche(true, 1);
  await etape(joueurs, "bilan");
  await photo("finale-bilan");
  await toucher(hote.page, "Revenir à la soirée");
  await etape(joueurs, "libre");
  await guichet("Fermer la soirée");
  await photo("fermer", [hote]);
  await sceller(hote.page, /^Fermer la soirée/);
  await expect.poll(() => joueurs.every((j) => ["bonus", "moments"].includes(j.vue.etape)), { timeout: 20_000 }).toBe(true);
  await photo("podium-bonus");
  await expect.poll(() => joueurs.every((j) => j.vue.etape === "moments"), { timeout: 30_000 }).toBe(true);
  await photo("podium-moments");
  await expect.poll(() => joueurs.every((j) => j.vue.etape === "podium" && j.vue.ouvert), { timeout: 40_000 }).toBe(true);
  await hote.page.waitForTimeout(3500);
  await photo("podium");
  await Promise.all(joueurs.map((j) => expect(j.page.getByRole("heading", { name: /^Tu (gagnes la nuit|finis \d+e)/ })).toBeVisible()));
  for (const j of joueurs) expect(j.vue.joueurs.map((x) => x.points)).toEqual(hote.vue.joueurs.map((x) => x.points));
  dire(`d. podium : ${hote.vue.joueurs.map((x) => `${x.nom} ${x.points}`).join(", ")}`);
  for (const j of tous) expect.soft([j.nom, j.fuites]).toEqual([j.nom, []]);
  await Promise.all([b.ios.close(), b.android.close()]);
});
