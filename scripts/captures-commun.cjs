// Partagé par les scripts de captures de la vraie partie.
const NOMS = ["Marie-Charlotte de la Rochefoucauld", "Jo", "Léa B.", "Léa M.", "Karim", "Inès", "Hugo", "Sarah", "Tom", "Yanis", "Chloé", "Malik", "Zoé", "Paul", "Jade"];
const dodo = (ms) => new Promise((r) => setTimeout(r, ms));

/** Dans la page : débordements et cibles trop petites. */
function controler() {
  const c = document.querySelector("[class*='container-type']")?.getBoundingClientRect();
  if (!c) return document.body.innerText.includes("trébuché") ? ["ÉCRAN PLANTÉ"] : [];
  const r = [];
  // La cire déborde exprès du bouton : on ne la mesure pas.
  const cires = [...document.querySelectorAll(".cire")];
  cires.forEach((x) => (x.style.display = "none"));
  if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth) r.push("la page défile");
  for (const e of document.querySelectorAll("main *")) {
    if (e.closest("svg") || e.closest(".cire") || e.closest("[aria-hidden=true]")) continue;
    const b = e.getBoundingClientRect();
    const texte = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim());
    const quoi = (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30);
    if (texte && (b.left < c.left - 1 || b.right > c.right + 1 || (!e.closest("[class*=overflow-y-auto]") && (b.bottom > c.bottom + 1 || b.top < c.top - 1)))) r.push(`sort du cadre : ${quoi}`);
    if (e.tagName === "BUTTON" && b.height && b.height < 55.5) r.push(`cible de ${Math.round(b.height)} px : ${quoi}`);
    if (e.classList.contains("min-h-0") && getComputedStyle(e).overflowY === "visible" && e.scrollHeight > e.clientHeight + 2 && !e.querySelector(".feuille, .rev-bas")) r.push(`déborde de ${e.scrollHeight - e.clientHeight} px : ${quoi}`);
  }
  cires.forEach((x) => (x.style.display = ""));
  return [...new Set(r)];
}
module.exports = { NOMS, dodo, controler };
