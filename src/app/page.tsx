import { redirect } from "next/navigation";

// Étape 1 : seules les maquettes existent.
export default function Page() {
  redirect("/maquettes");
}
