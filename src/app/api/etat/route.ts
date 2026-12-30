import { lire } from "@/serveur/base";
import { garder, json, lireJeton } from "@/serveur/http";

export async function GET(requete: Request) {
  const jeton = await lireJeton();
  if (!jeton) return json({ message: "Pas encore entré." }, 401);
  const v = Number(new URL(requete.url).searchParams.get("v")) || 0;
  return garder(async () => {
    const r = await lire({ jeton }, v);
    return r ? json(r) : json({ message: "Cette place a été reprise ailleurs." }, 401);
  });
}
