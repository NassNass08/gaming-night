"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Empreinte } from "./cire";

/**
 * Un secret. Doigt posé sur l'enveloppe, la feuille sort au-dessus du doigt ; elle se replie au relâchement.
 * Enveloppe et feuille ont la même taille pour tous, que la lettre soit vide ou pas.
 */
export function Lettre({ children, repos, className = "" }: { children: ReactNode; repos?: ReactNode; className?: string }) {
  const [ouverte, setOuverte] = useState(false);
  const doigt = useRef<number | null>(null);

  useEffect(() => {
    const plier = () => setOuverte(false);
    window.addEventListener("blur", plier);
    document.addEventListener("visibilitychange", plier);
    return () => {
      window.removeEventListener("blur", plier);
      document.removeEventListener("visibilitychange", plier);
    };
  }, []);

  function lacher() {
    doigt.current = null;
    setOuverte(false);
  }

  return (
    <div className={`lettre flex min-h-0 flex-col ${className}`} data-ouverte={ouverte}>
      <div className="relative min-h-0 flex-1">
        <div className="pastille absolute inset-0 flex flex-col justify-center">{repos}</div>
        <div className="feuille absolute inset-x-[0.6em] -bottom-[0.6em] top-0 flex flex-col justify-center overflow-hidden rounded-t-lettre bg-papier px-[0.8em] pb-[1em] pt-[0.7em] text-encre" aria-hidden={!ouverte} aria-live="polite">
          {children}
        </div>
      </div>
      <button
        type="button"
        aria-label="Lire la lettre"
        aria-description="Garde appuyé pour lire, relâche pour replier"
        aria-expanded={ouverte}
        className="relative h-[6em] w-full [@media(max-height:700px)]:h-[5em] shrink-0 text-encre"
        style={{ touchAction: "none" }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (doigt.current !== null || e.button !== 0) return;
          doigt.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setOuverte(true);
        }}
        onPointerUp={lacher}
        onPointerCancel={lacher}
        onKeyDown={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          setOuverte(true);
        }}
        onKeyUp={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          lacher();
        }}
        onBlur={lacher}
        // Lecteur d'écran : un clic sans pointeur ouvre, un autre replie.
        onClick={(e) => e.detail === 0 && setOuverte((o) => !o)}
      >
        <svg viewBox="0 0 343 120" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <path d="M0 0H343V120H0Z" fill="var(--color-papier)" />
          <path d="M0 120 130 52M343 120 213 52" stroke="var(--color-brume)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d="M0 1H343" stroke="var(--color-brume)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path className="rabat" d="M0 0 171.5 74 343 0Z" fill="var(--color-papier-ombre)" stroke="var(--color-brume)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="avion absolute inset-x-0 bottom-0 h-[0.4em]" />
        <span className="pastille absolute left-1/2 top-1/2 h-[4em] w-[4em] -translate-x-1/2 -translate-y-1/2 [&>svg]:h-full [&>svg]:w-full">
          <Empreinte />
        </span>
      </button>
    </div>
  );
}
