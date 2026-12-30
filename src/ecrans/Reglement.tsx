"use client";

import { useEffect, useRef, useState } from "react";
import { Timbre } from "@/components/Timbre";
import { Bouton, Chrono } from "@/components/ui";
import { usePartie } from "@/lib/partie";
import { REGLEMENT } from "@/lib/reglement";

/** Les règles de tous les jeux, ouvertes sur celui en cours. La partie continue derrière : le chrono reste visible. */
export function Reglement({ fermer }: { fermer: () => void }) {
  const { phase } = usePartie();
  const [i, setI] = useState(() => Math.max(0, REGLEMENT.findIndex((c) => c.motif === phase.motif)));
  const c = REGLEMENT[i];
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    boite.current?.focus({ preventScroll: true });
    return () => avant?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label="Le règlement" onKeyDown={(e) => e.key === "Escape" && fermer()} className="flex h-full flex-col bg-nuit px-[0.8em] pb-[max(0.8em,env(safe-area-inset-bottom))] outline-none">
      <header className="flex h-[64px] shrink-0 items-center justify-between">
        <h1 className="titre text-[1.6em]">Le règlement</h1>
        <Chrono className="text-[2.1em]" />
      </header>
      <div className="grid shrink-0 grid-cols-4 gap-[0.4em]" role="group" aria-label="Choisir un jeu">
        {REGLEMENT.map((r, k) => (
          <button key={r.motif} type="button" aria-label={r.nom} aria-pressed={k === i} onClick={() => setI(k)} className={`grid min-h-[72px] place-items-center border-b-4 transition-transform duration-150 active:scale-95 ${k === i ? "border-papier" : "border-transparent opacity-50"}`}>
            <span className="w-[2.3em] [&>svg]:h-auto [&>svg]:w-full"><Timbre motif={r.motif} /></span>
          </button>
        ))}
      </div>
      <article key={c.motif} tabIndex={0} aria-label={c.nom} className="mt-[0.6em] grid min-h-0 flex-1 grid-cols-1 content-start gap-[1em] overflow-y-auto overscroll-contain bg-papier px-[0.9em] py-[1em] text-nuit">
        <h2 className="titre text-[2.4em]">{c.nom}</h2>
        <p className="font-semibold">{c.accroche}</p>
        <ol className="space-y-[0.7em]">
          {c.etapes.map((e, k) => (
            <li key={e} className="flex gap-[0.6em]"><span className="chiffres w-[0.8em] shrink-0 text-[1.8em] text-vermillon-fonce">{k + 1}</span><span>{e}</span></li>
          ))}
        </ol>
        <h3 className="titre text-[1.6em]">Ce que ça rapporte</h3>
        <dl>
          {c.points.map(([quoi, combien]) => (
            <div key={quoi} className="flex items-baseline justify-between gap-[0.8em] border-t-2 border-brume py-[0.4em]"><dt>{quoi}</dt><dd className="titre max-w-[45%] shrink-0 text-right text-[1.2em]">{combien}</dd></div>
          ))}
        </dl>
        <h3 className="titre text-[1.6em]">Bon à savoir</h3>
        <ul className="space-y-[0.6em]">{c.bon.map((b) => <li key={b}>{b}</li>)}</ul>
        <p className="border-t-2 border-brume pt-[0.8em] font-semibold"><span className="titre block pb-[0.3em] text-[1.2em] text-vermillon-fonce">Le conseil du guichet</span>{c.conseil}</p>
      </article>
      <footer className="shrink-0 pt-[0.7em]"><Bouton onClick={fermer}>Revenir au jeu</Bouton></footer>
    </div>
  );
}
