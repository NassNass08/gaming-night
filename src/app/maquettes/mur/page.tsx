"use client";

import { MotionConfig } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Telephone } from "@/ecrans/Telephone";
import { Television } from "@/ecrans/Television";
import { PartieCtx } from "@/lib/partie";
import { PireCas } from "@/maquette/Barre";
import { useMaquette } from "@/maquette/useMaquette";

/** Rend un écran à sa vraie taille, puis le réduit à la largeur disponible. */
function Reduit({ largeur, hauteur, children, className = "" }: { largeur: number; hauteur: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setEchelle(e.contentRect.width / largeur));
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [largeur]);
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`} style={{ aspectRatio: `${largeur} / ${hauteur}` }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: largeur, height: hauteur, transform: `scale(${echelle})`, visibility: echelle ? "visible" : "hidden" }}>{children}</div>
    </div>
  );
}

export default function Mur() {
  const m = useMaquette(true);
  const { partie: p, etat, agir } = m;
  const [plein, setPlein] = useState(false);
  const i = p.phases.indexOf(p.phase);
  const rejouer = () => agir({ type: "aller", id: "accueil" });
  const touche = "min-h-14 px-5 font-semibold bg-nuit text-papier transition-transform duration-150 active:scale-95";
  return (
    <MotionConfig reducedMotion="user">
      <PartieCtx.Provider value={p}>
        <main className="flex min-h-dvh flex-col gap-4 bg-nuit-claire p-4 xl:h-dvh xl:flex-row xl:overflow-hidden">
          <div className="flex min-w-0 flex-col justify-center gap-5 xl:w-[48%] xl:shrink-0">
            <Reduit largeur={1920} hauteur={1080} className="w-full"><Television /></Reduit>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <h1 className="titre text-4xl">{p.phase.chapitre === p.phase.nom ? p.phase.nom : `${p.phase.chapitre} : ${p.phase.nom}`}</h1>
                <span className="chiffres shrink-0 text-3xl text-brume">{i + 1}/{p.phases.length}</span>
              </div>
              <input type="range" min={0} max={p.phases.length - 1} value={i} onChange={(e) => agir({ type: "aller", id: p.phases[Number(e.target.value)].id })} aria-label="Phase de la soirée" aria-valuetext={`${p.phase.chapitre}, ${p.phase.nom}`} className="curseur w-full" style={{ "--n": p.phases.length - 1 } as CSSProperties} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={touche} onClick={() => agir({ type: "precedent" })}>Reculer</button>
                <button type="button" className={touche} onClick={m.avancer}>Avancer</button>
                <button type="button" className={touche} aria-pressed={etat.pause} onClick={() => agir({ type: "pause" })}>{etat.pause ? "Relancer les chronos" : "Figer les chronos"}</button>
                <button type="button" className={touche} onClick={() => setPlein(true)}>Agrandir la TV</button>
                <PireCas m={m} className="min-h-14 px-5" />
              </div>
            </div>
          </div>
          <ul className="mur grid min-w-0 flex-1 content-center justify-center gap-x-3 gap-y-2">
            {p.joueurs.map((nom, j) => (
              <li key={`${etat.pire}-${j}`} className="min-w-0">
                <Reduit largeur={375} hauteur={667} className="w-full outline-2 outline-brume/40"><Telephone joueur={j} rejouer={rejouer} /></Reduit>
                <p className="truncate pt-1 text-center text-sm">{nom}</p>
              </li>
            ))}
          </ul>
          {plein && (
            <button type="button" autoFocus aria-label="Réduire la TV" onClick={() => setPlein(false)} onKeyDown={(e) => e.key === "Escape" && setPlein(false)} className="fixed inset-0 z-50 grid place-items-center bg-nuit text-left">
              <Reduit largeur={1920} hauteur={1080} className="w-[min(100vw,177.78dvh)]"><Television /></Reduit>
            </button>
          )}
        </main>
      </PartieCtx.Provider>
    </MotionConfig>
  );
}
