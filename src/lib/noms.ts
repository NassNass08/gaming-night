export const nettoyer = (nom: string) => nom.trim().replace(/\s+/g, " ");
const forme = (nom: string) => nettoyer(nom).toLocaleLowerCase("fr").replace(/\.$/, "");
export const nomExact = (deja: string, nom: string) => forme(deja) === forme(nom);
/** « Léa » est pris dès qu'une « Léa B. » est là : chacune doit avoir son initiale. */
export const memePrenom = (deja: string, nom: string) => forme(deja) === forme(nom) || forme(deja).replace(/ \p{L}$/u, "") === forme(nom);
