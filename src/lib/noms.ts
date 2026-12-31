/** Les signes invisibles feraient un prénom vide, ou deux prénoms identiques à l'œil. */
export const nettoyer = (nom: string) => nom.replace(/[\u00ad\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "").trim().replace(/\s+/g, " ");
const forme = (nom: string) => nettoyer(nom).toLocaleLowerCase("fr").replace(/\.$/, "");
export const nomExact = (deja: string, nom: string) => forme(deja) === forme(nom);
/** « Léa » est pris dès qu'une « Léa B. » est là : chacune doit avoir son initiale. */
export const memePrenom = (deja: string, nom: string) => forme(deja) === forme(nom) || forme(deja).replace(/ \p{L}$/u, "") === forme(nom);
