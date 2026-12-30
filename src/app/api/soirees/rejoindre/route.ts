import { rejoindre } from "@/serveur/base";
import { Rejoindre, json, poserJeton, traiter } from "@/serveur/http";

export const POST = (requete: Request) =>
  traiter(requete, Rejoindre, async ({ id, nom, code }) => {
    const { jeton, reponse } = await rejoindre(id, code, nom);
    await poserJeton(jeton);
    return json(reponse);
  });
