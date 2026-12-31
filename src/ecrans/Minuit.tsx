"use client";

import { useEffect } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { DosScelles } from "@/components/Papier";
import { Sceau } from "@/components/Sceau";
import { Attente, Centre, Consigne, Ecran, Pli } from "@/components/ui";
import { ENVELOPPE_DE_MINUIT } from "@/lib/contenu";
import { lire, reste, useMoi, usePartie, voteMinuit } from "@/lib/partie";
import { sonMinuit } from "@/lib/son";

export function VoteMinuit() {
  const p = usePartie();
  const moi = useMoi();
  if (lire(p, "minuit-vote", moi))
    return (
      <Ecran>
        <Centre>
          <DosScelles taille={7} className="clac pb-[0.8em]" />
          <Consigne aide="La majorité l'emporte.">C&apos;est scellé.</Consigne>
          <Attente phase="minuit-vote" verbe="ont voté" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran>
      <Centre>
        <Enveloppe taille="min(13em,28cqh)" className="-rotate-3" />
        <Consigne aide="Garde le doigt appuyé sur ton choix.">Que devient le classement&nbsp;?</Consigne>
      </Centre>
      <div className="space-y-[16px]">
        {(["A", "B"] as const).map((c) => (
          <Pli key={c} onScelle={() => p.repondre("minuit-vote", moi, c)}>
            {c === "A" ? ENVELOPPE_DE_MINUIT.A.texte : "La Grande Finale vaut 10 points"}
          </Pli>
        ))}
      </div>
    </Ecran>
  );
}

/** La grande et la petite aiguille se rejoignent en haut du cadran, un cran par seconde. */
export function Cadran({ s }: { s: number }) {
  const aiguille = (degres: number) => ({ transform: `rotate(${degres}deg)`, transition: "transform 200ms var(--ease-navigation)" });
  return (
    <div className="verre w-[min(76cqw,42cqh)] rounded-full p-[4%]">
      <svg viewBox="-100 -100 200 200" className="block h-full w-full" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={i % 3 ? "M0-94V-84" : "M0-94V-76"} stroke="var(--color-or)" opacity={i % 3 ? 0.55 : 1} strokeWidth={i % 3 ? 4 : 5} strokeLinecap="round" transform={`rotate(${i * 30})`} />)}
        <g style={aiguille(s * 1.5)}><path d="M0 0V-50" stroke="var(--color-papier)" strokeWidth="8" strokeLinecap="round" /></g>
        <g style={aiguille(-s * 6)}><path d="M0 0V-74" stroke="var(--color-papier)" strokeWidth="5.5" strokeLinecap="round" /></g>
        <circle r="8" fill="var(--color-cire)" />
      </svg>
    </div>
  );
}

/** Sur la TV, le chiffre suffit : il se lit du fond de la pièce. */
export function Decompte({ tv = false }: { tv?: boolean }) {
  const s = reste(usePartie()) ?? 0;
  const mot = s > 10 ? "Levez les yeux. Ça vient." : "Tous ensemble !";
  const chiffre = <span key={s} className={`chiffres clac block ${tv ? "text-[11em]" : "text-[min(6.6em,17cqh)]"}`} role="timer">{s}</span>;
  if (tv) return <section className="flex h-full flex-col items-center justify-center gap-[0.6em] text-center"><p className="text-[1.6em] font-semibold">2026 s&apos;en va dans</p>{chiffre}<h1 className="titre text-[1.8em]">{mot}</h1></section>;
  return (
    <section className="flex h-full flex-col items-center justify-center gap-[min(1.4em,3cqh)] px-[24px] text-center">
      <Cadran s={s} />
      {chiffre}
      <h1 className="titre text-[1.5em]">{mot}</h1>
    </section>
  );
}

/** Minuit : le sceau géant claque partout au même instant, puis l'or envahit l'écran. */
export function Voeux() {
  const p = usePartie();
  // Sur le mur des maquettes, quatorze écrans ne sonnent pas ensemble.
  const sonne = p.vrai !== undefined;
  useEffect(() => {
    if (sonne) sonMinuit();
  }, [sonne]);
  return (
    <section className="relative flex h-full flex-col items-center justify-center gap-[min(1.8em,5cqh)] overflow-hidden px-[24px] text-center text-encre">
      <div className="relative w-[min(12em,36cqh)]">
        <span className="maree absolute left-1/2 top-1/2 -ml-[60cqmax] -mt-[60cqmax] h-[120cqmax] w-[120cqmax] rounded-full" aria-hidden />
        <span className="minuit-sceau relative z-20 block"><Sceau /></span>
      </div>
      <div className="minuit-mot relative z-20">
        <h1 className="titre text-[min(3.2em,9cqh)]">Bonne<br />année 2027</h1>
        <p className="mt-[0.8em] text-balance font-semibold">{voteMinuit(p) === "A" ? "La table a voté : +5 points pour tous." : "La table a voté : 10 points en finale."}</p>
      </div>
    </section>
  );
}
