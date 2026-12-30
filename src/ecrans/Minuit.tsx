"use client";

import { useEffect, type CSSProperties } from "react";
import { CachetPose } from "@/components/cire";
import { Timbre, type Motif } from "@/components/Timbre";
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
          <CachetPose taille={96} className="clac" />
          <Consigne aide="La majorité l'emporte.">C&apos;est scellé.</Consigne>
          <Attente phase="minuit-vote" verbe="ont voté" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran>
      <Centre>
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
function Cadran({ s }: { s: number }) {
  const aiguille = (degres: number) => ({ transform: `rotate(${degres}deg)`, transition: "transform 200ms var(--ease-navigation)" });
  return (
    <svg viewBox="-100 -100 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={i ? "M0-96V-86" : "M0-98V-80"} stroke={i ? "var(--color-brume)" : "var(--color-or)"} strokeWidth={i ? 3 : 7} strokeLinecap="round" transform={`rotate(${i * 30})`} />
      ))}
      <g style={aiguille(s * 1.5)}><path d="M0-62V-74" stroke="var(--color-papier)" strokeWidth="7" strokeLinecap="round" /></g>
      <g style={aiguille(-s * 6)}><path d="M0-62V-92" stroke="var(--color-or)" strokeWidth="5" strokeLinecap="round" /></g>
    </svg>
  );
}

export function Decompte() {
  const s = reste(usePartie()) ?? 0;
  return (
    <section className="flex h-full flex-col items-center justify-center gap-[1.4em] px-[24px] text-center">
      <h1 className="consigne">{s > 10 ? "Levez les yeux. Ça vient." : "Tous ensemble !"}</h1>
      <div className="relative grid aspect-square w-[min(92cqw,60cqh)] place-items-center">
        <Cadran s={s} />
        <span key={s} className="chiffres clac text-[7.4em] font-black text-or" role="timer">{s}</span>
      </div>
    </section>
  );
}

const PLUIE: { motif: Motif; x: number; retard: number; r: number }[] = Array.from({ length: 18 }, (_, i) => ({
  motif: (["minuit", "enveloppes", "partage", "regle"] as const)[i % 4],
  // De part et d'autre des vœux, pour les laisser lisibles.
  x: ((i * 37) % 24) + (i % 2 ? 76 : 0),
  retard: 1500 + ((i * 230) % 3400),
  r: ((i * 53) % 90) - 45,
}));

/** Minuit : le sceau géant claque partout au même instant, l'or envahit l'écran, puis des timbres retombent. */
export function Voeux() {
  const p = usePartie();
  // Sur le mur des maquettes, quatorze écrans ne sonnent pas ensemble.
  const sonne = p.vrai !== undefined;
  useEffect(() => {
    if (sonne) sonMinuit();
  }, [sonne]);
  return (
    <section className="relative flex h-full flex-col items-center justify-center gap-[min(1.2em,4cqh)] overflow-hidden px-[24px] text-center text-encre">
      <div className="relative w-[min(9em,34cqh)]">
        <span className="maree absolute left-1/2 top-1/2 -ml-[60cqmax] -mt-[60cqmax] h-[120cqmax] w-[120cqmax] rounded-full bg-or" aria-hidden />
        <span className="minuit-sceau relative z-20 block [&>svg]:h-auto [&>svg]:w-full"><CachetPose taille={180} /></span>
      </div>
      <div className="absolute inset-0 z-10" aria-hidden>
        {PLUIE.map((g, i) => (
          <span key={i} className="pluie absolute top-0 h-full w-[2.6em] -ml-[1.3em] [&>svg]:h-auto [&>svg]:w-full" style={{ left: `${g.x}%`, "--retard": `${g.retard}ms`, "--r": `${g.r}deg` } as CSSProperties}><Timbre motif={g.motif} /></span>
        ))}
      </div>
      <div className="minuit-mot relative z-20">
        <h1 className="affiche">Bonne année<br />2027</h1>
        <p className="mt-[0.8em] text-balance font-semibold">{voteMinuit(p) === "A" ? "La table a voté : +5 points pour tous." : "La table a voté : 10 points en finale."}</p>
      </div>
    </section>
  );
}
