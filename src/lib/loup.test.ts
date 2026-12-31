import { expect, test } from "vitest";
import { blocage, MYSTERE_EN_PLUS, proposer, total } from "./loup";

test.each(Array.from({ length: 9 }, (_, i) => i + 8))("les compositions proposées à %i joueurs se lancent telles quelles", (n) => {
  for (const mode of ["exact", "mystere"] as const) {
    const { reserve, loups } = proposer(n, mode);
    expect(total(reserve)).toBe(n + (mode === "mystere" ? MYSTERE_EN_PLUS : 0));
    expect(blocage(n, mode, reserve, loups)).toBeNull();
  }
});

test("un réglage impossible est refusé avec sa raison", () => {
  const e = proposer(13, "exact").reserve;
  const m = proposer(13, "mystere").reserve;
  const f = { min: 2, max: 4 };
  const p = proposer(3, "exact");
  expect([p.reserve.villageois, blocage(3, "exact", p.reserve, p.loups)]).toEqual([0, "Il faut être au moins 8."]);
  expect(blocage(13, "exact", { ...e, villageois: e.villageois - 1 }, f)).toBe("Il manque 1 carte.");
  expect(blocage(13, "exact", { ...e, loup: 4 }, f)).toBe("Il y a 2 cartes en trop.");
  expect(blocage(13, "exact", { ...e, loup: 0, "loup-noir": 0, villageois: e.villageois + 3 }, f)).toBe("Il faut au moins un loup.");
  expect(blocage(13, "mystere", { ...m, villageois: m.villageois - 3 }, f)).toBe("Ajoute au moins 1 carte.");
  expect(blocage(13, "mystere", m, { min: 0, max: 4 })).toBe("Le minimum est d'un loup.");
  expect(blocage(13, "mystere", m, { min: 4, max: 3 })).toBe("Le minimum dépasse le maximum.");
  expect(blocage(13, "mystere", m, { min: 5, max: 6 })).toBe("La réserve n'a que 4 loups.");
  expect(blocage(13, "mystere", { ...m, loup: 7, villageois: 2 }, f)).toBe("Il sortirait au moins 7 loups.");
});
