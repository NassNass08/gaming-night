"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { sonCire, sonSceau } from "@/lib/son";
import { Cire } from "./cire";

const DUREE = 700;
/** Le temps de voir le sceau posé avant que l'écran ne change. */
const REGARD = 480;
const MARGE = 28;

type Etat = "repos" | "appui" | "scelle";

/**
 * Le geste signature. Doigt appuyé, la cire se répand 700 ms puis le sceau claque.
 * Relâcher, glisser hors du bouton ou perdre la fenêtre annule. Clavier : maintenir Espace ou Entrée.
 */
export function Cachet({
  children,
  onScelle,
  className = "",
  dansListe = false,
  disabled = false,
  "aria-label": label,
}: {
  children: ReactNode;
  onScelle: () => void;
  className?: string;
  /** Laisse le défilement vertical au navigateur (il annule alors le geste). */
  dansListe?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const [etat, setEtat] = useState<Etat>("repos");
  const [point, setPoint] = useState({ x: 50, y: 50 });
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const suite = useRef<ReturnType<typeof setTimeout>>(undefined);
  const couper = useRef<() => void>(() => {});
  const doigt = useRef<number | null>(null);
  const verrou = useRef(false);
  const livre = useRef(false);
  const depuis = useRef(0);
  const rappel = useRef(onScelle);
  useEffect(() => {
    rappel.current = onScelle;
  });

  function claquer() {
    if (verrou.current) return;
    verrou.current = true;
    clearTimeout(minuteur.current);
    couper.current();
    setEtat("scelle");
    sonSceau();
    suite.current = setTimeout(livrer, REGARD);
  }

  function livrer() {
    if (livre.current) return;
    livre.current = true;
    rappel.current();
  }

  function appuyer(x: number, y: number) {
    if (verrou.current || disabled) return;
    setPoint({ x, y });
    setEtat("appui");
    depuis.current = performance.now();
    couper.current();
    couper.current = sonCire();
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(claquer, DUREE);
  }

  function relacher() {
    doigt.current = null;
    if (verrou.current) return;
    // Téléphone chargé : le doigt a tenu 700 ms, mais le minuteur n'a pas encore sonné.
    if (depuis.current && performance.now() - depuis.current >= DUREE) return claquer();
    depuis.current = 0;
    clearTimeout(minuteur.current);
    couper.current();
    setEtat("repos");
  }

  useEffect(() => {
    const annuler = () => {
      clearTimeout(minuteur.current);
      couper.current();
      depuis.current = 0;
      if (!verrou.current) setEtat("repos");
    };
    window.addEventListener("blur", annuler);
    document.addEventListener("visibilitychange", annuler);
    return () => {
      window.removeEventListener("blur", annuler);
      document.removeEventListener("visibilitychange", annuler);
      clearTimeout(minuteur.current);
      clearTimeout(suite.current);
      // Scellé, puis l'écran a changé avant la fin du regard : la décision part quand même.
      if (verrou.current && !livre.current) rappel.current();
      couper.current();
    };
  }, []);

  function surPointeur(e: PointerEvent<HTMLButtonElement>) {
    if (doigt.current !== null || e.button !== 0) return;
    doigt.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const b = e.currentTarget.getBoundingClientRect();
    appuyer(((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100);
  }

  function surMouvement(e: PointerEvent<HTMLButtonElement>) {
    if (e.pointerId !== doigt.current) return;
    const b = e.currentTarget.getBoundingClientRect();
    if (e.clientX < b.left - MARGE || e.clientX > b.right + MARGE || e.clientY < b.top - MARGE || e.clientY > b.bottom + MARGE) relacher();
  }

  const estTouche = (e: KeyboardEvent) => e.key === " " || e.key === "Enter";

  return (
    <button
      type="button"
      className={`cachet ${className}`}
      data-etat={etat}
      disabled={disabled}
      aria-label={label}
      aria-description="Garde appuyé pour cacheter"
      style={{ touchAction: dansListe ? "pan-y" : "none" }}
      onPointerDown={surPointeur}
      onPointerMove={surMouvement}
      onPointerUp={(e) => e.pointerId === doigt.current && relacher()}
      onPointerCancel={(e) => e.pointerId === doigt.current && relacher()}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!estTouche(e)) return;
        e.preventDefault();
        if (!e.repeat) appuyer(50, 50);
      }}
      onKeyUp={(e) => {
        if (!estTouche(e)) return;
        e.preventDefault();
        relacher();
      }}
      onBlur={relacher}
      // Lecteur d'écran : il envoie un clic sans pointeur ni touche, on scelle directement.
      onClick={(e) => e.detail === 0 && !disabled && claquer()}
    >
      {children}
      <span className="cire" style={{ left: `${point.x}%`, top: `${point.y}%` }}>
        <Cire />
      </span>
    </button>
  );
}
