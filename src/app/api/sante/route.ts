import { connection } from "next/server";
import { projetVise, verifierBase } from "@/serveur/base";
import { json } from "@/serveur/http";

/** Dit quel projet Supabase est visé, et si ses tables sont là. Aucun secret. */
export async function GET() {
  await connection();
  const projet = projetVise();
  try {
    await verifierBase();
    return json({ projet, base: "prête" });
  } catch (e) {
    console.error(e);
    return json({ projet, base: projet ? "injoignable ou tables absentes" : "DATABASE_URL manque" }, 503);
  }
}
