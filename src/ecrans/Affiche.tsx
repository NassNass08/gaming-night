"use client";

import { useSyncExternalStore } from "react";
import { renderSVG } from "uqr";
import { usePartie } from "@/lib/partie";

const rien = () => () => {};
export const useAdresse = () => useSyncExternalStore(rien, () => window.location.host, () => "");

/** Le QR code qui mène à la soirée. */
export function Qr({ code, className = "" }: { code: string; className?: string }) {
  const hote = useAdresse();
  if (!hote) return null;
  const svg = renderSVG(`${window.location.protocol}//${hote}/s/${code}`, { border: 1, blackColor: "var(--color-nuit)", whiteColor: "transparent" });
  return <div role="img" aria-label="QR code pour entrer" className={`papier rounded-moyen p-[0.5em] [&_svg]:block [&_svg]:h-auto [&_svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** L'entrée sur la TV : le code et le QR code, lisibles du fond de la pièce. */
export function Affiche() {
  const p = usePartie();
  const { code } = p.vrai!.vue;
  const hote = useAdresse();
  return (
    <section className="grid h-full grid-cols-[1.25fr_1fr] items-center gap-[2em] px-[96px] py-[54px]">
      <div className="flex min-h-0 min-w-0 flex-col gap-[1em]">
        <h1 className="titre whitespace-nowrap text-[4em]">La Poste<br />de Minuit</h1>
<ul className="columns-2 gap-[1.2em]">
          {p.joueurs.map((n) => <li key={n} className="monte truncate py-[0.12em] text-[1.2em] font-semibold">{n}</li>)}
        </ul>
      </div>
      <div className="flex flex-col items-center gap-[0.5em] text-center">
        <Qr code={code} className="w-[11.5em]" />
        <p className="text-brume">ou {hote}, code</p>
        <p className="chiffres text-[4.8em] tracking-[0.08em]">{code}</p>
      </div>
    </section>
  );
}
