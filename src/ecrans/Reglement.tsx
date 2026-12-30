"use client";

import { useEffect, useRef, useState } from "react";
import { Timbre } from "@/components/Timbre";
import { Chrono, Second, garderFocus } from "@/components/ui";
import { usePartie } from "@/lib/partie";
import { REGLEMENT } from "@/lib/reglement";

/** Les règles de tous les jeux, ouvertes sur celui en cours. La partie continue derrière : le chrono reste visible. */
export function Reglement({ fermer }: { fermer: () => void }) {
  const { phase } = usePartie();
  const [i, setI] = useState(() => Math.max(0, REGLEMENT.findIndex((c) => c.motif === phase.motif)));
  const c = REGLEMENT[i];
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    return garderFocus(boite.current);
  }, []);
  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label="Le règlement" onKeyDown={(e) => e.key === "Escape" && fermer()} className="flex h-full flex-col bg-nuit px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))] outline-none">
      <header className="flex h-[64px] shrink-0 items-center justify-between">
        <h1 className="consigne">Le règlement</h1>
        <Chrono taille={1.4} />
      </header>
      <div className="grid shrink-0 grid-cols-4 gap-[0.4em]" role="group" aria-label="Choisir un jeu">
        {REGLEMENT.map((r, k) => (
          <button key={r.motif} type="button" aria-label={r.nom} aria-pressed={k === i} onClick={() => setI(k)} className={`grid min-h-[72px] place-items-center border-b-4 touche ${k === i ? "border-papier" : "border-transparent opacity-50"}`}>
            <span className="w-[2.3em] [&>svg]:h-auto [&>svg]:w-full"><Timbre motif={r.motif} /></span>
          </button>
        ))}
      </div>
      <article key={c.motif} tabIndex={0} aria-label={c.nom} className="mt-[0.6em] grid min-h-0 flex-1 grid-cols-1 content-start gap-[1em] overflow-y-auto overscroll-contain rounded-lettre bg-papier px-[0.9em] py-[1em] text-encre">
        <h2 className="consigne">{c.nom}</h2>
        <p className="font-semibold">{c.accroche}</p>
        <ol className="space-y-[0.7em]">
          {c.etapes.map((e, k) => (
            <li key={e} className="flex gap-[0.6em]"><span className="chiffres w-[1em] shrink-0 text-[1.4em] text-cire-sombre">{k + 1}</span><span>{e}</span></li>
          ))}
        </ol>
        <h3 className="titre text-[1.4em]">Ce que ça rapporte</h3>
        <dl>
          {c.points.map(([quoi, combien]) => (
            <div key={quoi} className="flex items-baseline justify-between gap-[0.8em] border-t-2 border-papier-ombre py-[0.4em]"><dt>{quoi}</dt><dd className="max-w-[45%] shrink-0 text-right font-semibold">{combien}</dd></div>
          ))}
        </dl>
        <h3 className="titre text-[1.4em]">Bon à savoir</h3>
        <ul className="space-y-[0.6em]">{c.bon.map((b) => <li key={b}>{b}</li>)}</ul>
        <p className="border-t-2 border-papier-ombre pt-[0.8em] font-semibold"><span className="block text-cire-sombre">Le conseil du guichet</span>{c.conseil}</p>
      </article>
      <footer className="shrink-0 pt-[16px]"><Second onClick={fermer}>Revenir au jeu</Second></footer>
    </div>
  );
}
