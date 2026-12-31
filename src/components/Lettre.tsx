"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { EnveloppeOuvrante } from "./Enveloppe";

/**
 * Un secret. Doigt posé sur l'enveloppe : le rabat pivote, la lettre monte ; tout se replie au relâchement.
 * Enveloppe et lettre ont la même taille pour tous, que la lettre soit vide ou pas.
 * `pli` : hauteur de l'enveloppe. `deborde` : ce qui en sort de l'écran, en bas. `haut` : hauteur maximale de la lettre.
 */
export function Lettre({ children, repos, className = "", pli = "7.4em", deborde = "0px", haut = "100%", sceau = 76 }: { children: ReactNode; repos?: ReactNode; className?: string; pli?: string; deborde?: string; haut?: string; sceau?: number }) {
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
    <div className={`lettre relative flex min-h-0 flex-col ${className}`} data-ouverte={ouverte} style={{ "--pli": pli, "--haut": haut, marginBottom: `calc(-1 * ${deborde})` } as CSSProperties}>
      <div className="repos flex min-h-0 flex-1 flex-col justify-center">{repos}</div>
      <EnveloppeOuvrante sceau={sceau} />
      <div className="lettre-fente" aria-hidden={!ouverte} aria-live="polite">
        <div className="feuille papier flex flex-col justify-center text-encre">{children}</div>
      </div>
      <button
        type="button"
        aria-label="Lire la lettre"
        aria-description="Garde appuyé pour lire, relâche pour replier"
        aria-expanded={ouverte}
        className="relative z-[5] h-[var(--pli)] w-full shrink-0 rounded-moyen"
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
      />
    </div>
  );
}
