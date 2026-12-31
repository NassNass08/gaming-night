import assert from "node:assert/strict";
import { test } from "vitest";
import { maPlace } from "./partie";
import { initiales } from "../components/Pastille";
import { memePrenom, nettoyer } from "./noms";
import { apparier, classer, gains, nbEnqueteurs, ordreRevelation, pointsRegle, resultatPari } from "./regles";

test("les ex æquo partagent leur place", () => {
  assert.deepEqual(classer(["a", "b", "c", "d"], [5, 9, 9, 1]).map((j) => [j.nom, j.place]), [["b", 1], ["c", 1], ["a", 3], ["d", 4]]);
});
test("gains de Partage ou Vol", () => {
  assert.deepEqual(gains("partage", "partage", 4), [2, 2]);
  assert.deepEqual(gains("vol", "partage", 4), [4, 0]);
  assert.deepEqual(gains("partage", "vol", 4), [0, 4]);
  assert.deepEqual(gains("vol", "vol", 4), [0, 0]);
  assert.equal(resultatPari("vol", "partage"), "un-vol");
});
test("un parieur seulement si le nombre est impair", () => {
  for (let n = 10; n <= 15; n++) {
    const { paires, parieur } = apparier([...Array(n).keys()]);
    assert.equal(paires.length, Math.floor(n / 2));
    assert.equal(parieur, n % 2 ? n - 1 : null);
  }
});
test("la trahison est révélée en dernier", () => {
  const mains = ["vol", "partage", "vol", "vol", "partage", "partage"] as const;
  assert.deepEqual(ordreRevelation([[0, 1], [2, 3], [4, 5]], (j) => mains[j]), [[4, 5], [2, 3], [0, 1]]);
});
test("points de Trouve la règle", () => {
  assert.deepEqual([3, 4, 5, 10, 13, 16].map(nbEnqueteurs), [1, 1, 2, 3, 4, 4]);
  assert.deepEqual([1, 2, 3, null].map((e) => pointsRegle("enqueteur", e)), [5, 4, 3, 0]);
  assert.deepEqual([1, 2, 3, null].map((e) => pointsRegle("suspect", e)), [0, 0, 0, 2]);
});

test("ma place : retard, avance, égalités", () => {
  const dit = (points: number[], moi: number) => maPlace(classer(["Léa", "Tom", "Inès"], points), moi);
  assert.equal(dit([0, 0, 0], 1), "Tout reste à jouer");
  assert.equal(dit([5, 3, 1], 2), "3e, à 2 points de Tom");
  assert.equal(dit([5, 4, 1], 1), "2e, à 1 point de Léa");
  assert.equal(dit([5, 3, 1], 0), "En tête, avec 2 points d'avance");
  assert.equal(dit([5, 5, 1], 1), "En tête, à égalité avec Léa");
});
test("prénoms : signes invisibles, espaces, emoji", () => {
  assert.equal(nettoyer(" \u200b\ufeff "), "");
  assert.equal(nettoyer("Lé\u200ba   B."), "Léa B.");
  assert.equal(nettoyer("👩‍🎤 Zoé"), "👩‍🎤 Zoé");
  assert.ok(memePrenom("Léa", "Lé\u200ba"));
  assert.equal(initiales("🎉 Zoé"), "🎉Z");
  assert.equal(initiales("🎉🎉"), "🎉🎉");
  assert.equal(initiales("Jean-Marc"), "JM");
});
