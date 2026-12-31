import { expect, test } from "@playwright/test";

// Un téléphone sans rendu 3D ignore `backface-visibility` : la carte de rôle se lisait sans le doigt, et les deux choix se confondaient.
test("une face cachée l'est aussi sans rendu 3D", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    document.body.innerHTML = [false, true].map((oui) => `
      <div class="retourne" style="height:80px" data-dos="${oui}"><div class="face">Partage ${oui}</div><div class="face face-dos">Dos ${oui}</div></div>
      <div class="carte" style="width:100px" data-visible="${oui}"><div class="carte-corps"><div class="carte-face carte-dos">Lune ${oui}</div><div class="carte-face carte-recto">Loup ${oui}</div></div></div>`).join("");
  });
  for (const vu of ["Partage false", "Dos true", "Lune false", "Loup true"]) await expect(page.getByText(vu)).toBeVisible();
  for (const cache of ["Dos false", "Partage true", "Loup false", "Lune true"]) await expect(page.getByText(cache)).toBeHidden();
});
