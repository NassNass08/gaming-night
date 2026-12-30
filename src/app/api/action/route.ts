import { jouer } from "@/serveur/base";
import { ActionRecue, json, lireJeton, traiter } from "@/serveur/http";

export async function POST(requete: Request) {
  const jeton = await lireJeton();
  if (!jeton) return json({ message: "Pas encore entré." }, 401);
  return traiter(requete, ActionRecue, async ({ id, action }) => {
    const r = await jouer(jeton, id, action);
    return r ? json(r) : json({ message: "Cette place a été reprise ailleurs." }, 401);
  });
}
