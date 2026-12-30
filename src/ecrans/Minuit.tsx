"use client";

import type { CSSProperties } from "react";
import { CachetPose } from "@/components/cire";
import { Obliteration, Timbre, type Motif } from "@/components/Timbre";
import { Attente, Centre, Consigne, Ecran, Sceller } from "@/components/ui";
import { ENVELOPPE_DE_MINUIT } from "@/lib/contenu";
import { lire, reste, useMoi, usePartie, voteMinuit } from "@/lib/partie";

export function VoteMinuit() {
  const p = usePartie();
  const moi = useMoi();
  if (lire(p, "minuit-vote", moi))
    return (
      <Ecran>
        <Centre>
          <CachetPose taille={132} className="clac" />
          <Consigne aide="La majorité l'emporte.">Ton vote est cacheté.</Consigne>
          <Attente phase="minuit-vote" verbe="ont voté" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran>
      <Centre>
        <Consigne taille="3em" aide="Il est presque minuit. Toute la table décide.">Que devient le classement&nbsp;?</Consigne>
      </Centre>
      <div className="space-y-[0.6em]">
        {(["A", "B"] as const).map((c) => (
          <Sceller key={c} onScelle={() => p.repondre("minuit-vote", moi, c)}>
            {c === "A" ? ENVELOPPE_DE_MINUIT.A.texte : "La Grande Finale vaut 10 points"}
          </Sceller>
        ))}
      </div>
    </Ecran>
  );
}

/** Une aiguille qui rejoint le sommet du cadran : un cran par seconde. */
function Cadran({ s }: { s: number }) {
  return (
    <svg viewBox="-100 -100 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={i ? "M0-94V-82" : "M0-96V-74"} stroke={i ? "#9fb0da" : "#ffc23c"} strokeWidth={i ? 3 : 7} strokeLinecap="round" transform={`rotate(${i * 30})`} />
      ))}
      <g style={{ transform: `rotate(${-s * 6}deg)`, transition: "transform 200ms var(--ease-sortie)" }}>
        <circle cy="-88" r="6" fill="#ffc23c" />
      </g>
    </svg>
  );
}

export function Decompte() {
  const s = reste(usePartie()) ?? 0;
  return (
    <section className="flex h-full flex-col items-center justify-center gap-[1.4em] px-[0.8em] text-center">
      <h1 className="titre text-[2.2em]">{s > 10 ? "Levez les yeux. Ça vient." : "Tous ensemble !"}</h1>
      <div className="relative grid aspect-square w-[min(92cqw,60cqh)] place-items-center">
        <Cadran s={s} />
        <span key={s} className="chiffres clac text-[9.5em] font-black text-or" role="timer">{s}</span>
      </div>
    </section>
  );
}

const PLUIE: { motif: Motif; x: number; retard: number; r: number }[] = Array.from({ length: 14 }, (_, i) => ({
  motif: (["minuit", "enveloppes", "partage", "regle"] as const)[i % 4],
  x: (i * 37) % 100,
  retard: (i * 230) % 1700,
  r: ((i * 53) % 90) - 45,
}));

export function Voeux() {
  const p = usePartie();
  return (
    <section className="relative flex h-full flex-col items-center justify-center gap-[0.8em] overflow-hidden bg-or px-[0.8em] text-center text-nuit">
      <div className="absolute inset-0" aria-hidden>
        {PLUIE.map((g, i) => (
          <span key={i} className="pluie absolute top-0 h-full w-[2.6em] -ml-[1.3em] [&>svg]:h-auto [&>svg]:w-full" style={{ left: `${g.x}%`, "--retard": `${g.retard}ms`, "--r": `${g.r}deg` } as CSSProperties}><Timbre motif={g.motif} /></span>
        ))}
      </div>
      <h1 className="titre clac relative text-[5.2em] font-black leading-[0.85]">Bonne année<br />2027</h1>
      <p className="relative text-balance text-[1.15em] font-semibold">{voteMinuit(p) === "A" ? "La table a voté : +5 points pour tous." : "La table a voté : 10 points en finale."}</p>
      <Obliteration taille={96} haut="Minuit" bas="01.01" className="oblitere relative -rotate-6" />
    </section>
  );
}
