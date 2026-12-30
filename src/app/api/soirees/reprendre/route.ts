import { reprendre } from "@/serveur/base";
import { Reprendre, json, poserJeton, traiter } from "@/serveur/http";

export const POST = (requete: Request) =>
  traiter(requete, Reprendre, async ({ code, reprise }) => {
    const { jeton, reponse } = await reprendre(code, reprise);
    await poserJeton(jeton);
    return json(reponse);
  });
