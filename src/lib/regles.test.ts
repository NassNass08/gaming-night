import assert from "node:assert/strict";
import { test } from "vitest";
import { maPlace } from "./partie";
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
test("répartition et points de Trouve la règle", () => {
  assert.deepEqual([10, 11, 12, 13, 14, 15].map(nbEnqueteurs), [3, 3, 3, 4, 4, 4]);
  assert.equal(pointsRegle("enqueteur", 1, 5, 0), 7);
  assert.equal(pointsRegle("enqueteur", null, 0, 0), 0);
  assert.equal(pointsRegle("suspect", null, 1, 0), 3);
  assert.equal(pointsRegle("suspect", 2, 1, 1), 0);
  assert.equal(pointsRegle("arbitre", 3, 0, 0), 2);
});

test("ma place : retard, avance, égalités", () => {
  const dit = (points: number[], moi: number) => maPlace(classer(["Léa", "Tom", "Inès"], points), moi);
  assert.equal(dit([0, 0, 0], 1), "Tout reste à jouer");
  assert.equal(dit([5, 3, 1], 2), "3e, à 2 points de Tom");
  assert.equal(dit([5, 4, 1], 1), "2e, à 1 point de Léa");
  assert.equal(dit([5, 3, 1], 0), "En tête, avec 2 points d'avance");
  assert.equal(dit([5, 5, 1], 1), "En tête, à égalité avec Léa");
});
