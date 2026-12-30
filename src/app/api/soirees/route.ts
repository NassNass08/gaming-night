import { creer } from "@/serveur/base";
import { Creer, json, poserJeton, traiter } from "@/serveur/http";

export const POST = (requete: Request) =>
  traiter(requete, Creer, async ({ id, nom }) => {
    const { jeton, reponse } = await creer(id, nom);
    await poserJeton(jeton);
    return json(reponse);
  });
