import brut from "./bonus.json";

export type Defi = { texte: string; minimum: number; duree: number };

/** Le contenu des jeux bonus (docs/JEUX-BONUS.md). Une faute arrête la construction du site : elle n'arrive jamais en ligne. */
export function valider(c: { sujets: string[]; defis: Defi[] }) {
  const refuser = (ok: boolean, quoi: string) => { if (!ok) throw new Error(`bonus.json : ${quoi}`); };
  const uniques = (l: string[]) => l.every((x) => typeof x === "string" && x.trim() === x && x) && new Set(l).size === l.length;
  const entier = (n: unknown) => Number.isInteger(n) && (n as number) > 0;
  refuser(c.sujets.length === 24 && uniques(c.sujets), "il faut 24 sujets, tous différents");
  refuser(c.defis.length === 50 && uniques(c.defis.map((d) => d.texte)), "il faut 50 défis, tous différents");
  for (const d of c.defis) refuser(entier(d.minimum) && entier(d.duree), `minimum ou durée faux pour « ${d.texte} »`);
  return c;
}

export const { sujets: SUJETS, defis: DEFIS } = valider(brut);
