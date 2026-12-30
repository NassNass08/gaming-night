"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Bouton, Champ } from "@/components/ui";

/** Sur la TV, on tape une adresse courte, puis les 4 lettres. */
export default function Page() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState(false);
  function valider(e: FormEvent) {
    e.preventDefault();
    if (!/^[A-Z]{4}$/.test(code)) return setErreur(true);
    router.push(`/tv/${code}`);
  }
  return (
    <main className="grid h-dvh place-items-center bg-nuit px-4 text-[clamp(20px,2.4vw,40px)]">
      <form onSubmit={valider} noValidate className="w-full max-w-[15em] space-y-[0.8em]">
        <label htmlFor="code" className="titre block text-center text-[2.7em]">Quelle soirée&nbsp;?</label>
        <Champ id="code" aide="aide-tv" valeur={code} onChange={(v) => { setCode(v); setErreur(false); }} erreur={erreur} code={4} />
        <p id="aide-tv" role="status" className="text-center text-brume">{erreur ? "Le code fait 4 lettres." : "Le code est sur le téléphone de l'hôte."}</p>
        <Bouton type="submit">Allumer la TV</Bouton>
      </form>
    </main>
  );
}
