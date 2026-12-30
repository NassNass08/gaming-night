import { lire } from "@/serveur/base";
import { Code, garder, json } from "@/serveur/http";

export async function GET(requete: Request, { params }: RouteContext<"/api/tv/[code]">) {
  const code = Code.safeParse((await params).code);
  if (!code.success) return json({ message: "Le code fait 4 lettres." }, 404);
  const v = Number(new URL(requete.url).searchParams.get("v")) || 0;
  return garder(async () => {
    const r = await lire({ code: code.data }, v);
    return r ? json(r) : json({ message: "Aucune soirée ne porte ce code." }, 404);
  });
}
