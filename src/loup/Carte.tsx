"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PERSONNAGES, type Personnage } from "@/lib/loup";

/** Silhouettes découpées, deux couleurs : la nuit et la lune. Même masse claire partout : de loin, rien ne distingue deux cartes. */
const N = "var(--color-noirceur)";
const L = "var(--color-lune)";

const DESSINS: Record<Personnage, ReactNode> = {
  // De face, à contre-jour : on ne voit que ses yeux.
  loup: (
    <>
      <path d="M50 110H8Q10 92 24 84L22 66 17 57 23 49 20 18 37 36Q43 33 50 33T63 36L80 18 77 49 83 57 78 66 76 84Q90 92 92 110Z" fill={N} />
      <path d="M27 30 34 39 28 46ZM73 30 66 39 72 46Z" fill={L} />
      <path d="M31 57 44 63 34 65ZM69 57 56 63 66 65Z" fill={L} />
      <path d="M50 66V74M44 84 50 88 56 84M50 78 45 74H55Z" fill={L} stroke={L} strokeWidth="1.6" strokeLinejoin="round" />
    </>
  ),
  // Chapeau de paille, fourche sur l'épaule.
  villageois: (
    <>
      <path d="M79 110 73 34M62 12 65 33Q73 38 81 31L80 10M72 10 73 36" fill="none" stroke={N} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 110Q12 82 34 76L38 68Q32 62 32 52H60Q60 62 54 68L58 76Q80 82 80 110Z" fill={N} />
      <path d="M12 53Q30 45 33 43L36 29Q46 24 56 29L59 43Q62 45 80 53 46 61 12 53Z" fill={N} />
      <path d="M34 43Q46 48 58 43L59 47Q46 52 33 47Z" fill={L} />
      <path d="M32 82 46 96 60 82" fill="none" stroke={L} strokeWidth="2.4" strokeLinejoin="round" />
    </>
  ),
  // Une boule de verre où s'ouvre un œil.
  voyante: (
    <>
      <path d="M10 110Q8 78 28 66 24 24 50 14 76 24 72 66 92 78 90 110Z" fill={N} />
      <path d="M38 50Q36 32 50 26 64 32 62 50 58 60 50 61 42 60 38 50Z" fill={L} />
      <path d="M41 45h6M53 45h6M47 54h6" stroke={N} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="50" cy="85" r="19" fill={L} />
      <path d="M36 85Q50 71 64 85 50 99 36 85Z" fill={N} />
      <circle cx="50" cy="85" r="5" fill={L} />
      <path d="M16 108Q24 94 36 102M84 108Q76 94 64 102" fill="none" stroke={L} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // Deux fioles : une pleine, une vide.
  sorciere: (
    <>
      <path d="M14 110Q14 84 34 78L40 70Q30 60 34 46H64Q66 60 58 70L64 78Q86 84 86 110Z" fill={N} />
      <path d="M10 50Q30 44 34 40L46 12 64 4 58 16 64 40Q70 44 90 50 50 62 10 50Z" fill={N} />
      <path d="M35 38Q49 44 63 37L64 42Q49 49 33 43Z" fill={L} />
      <path d="M32 82h8v7l6 12a3 3 0 0 1-3 4H29a3 3 0 0 1-3-4l6-12Z" fill={L} />
      <path d="M60 82h8v7l6 12a3 3 0 0 1-3 4H57a3 3 0 0 1-3-4l6-12Z" fill="none" stroke={L} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M31 80h10M59 80h10" stroke={L} strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  // Fusil en travers, plume au chapeau.
  chasseur: (
    <>
      <path d="M12 110Q12 84 36 77L40 69Q33 62 34 50H62Q63 62 56 69L60 77Q86 84 86 110Z" fill={N} />
      <path d="M16 50Q32 48 35 45 34 28 48 27 62 28 61 45 66 49 84 46 70 58 48 57 28 57 16 50Z" fill={N} />
      <path d="M58 40Q60 18 78 8 80 26 62 42Z" fill={N} />
      <path d="M61 39Q66 24 75 15" fill="none" stroke={L} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M35 45Q48 49 61 45" fill="none" stroke={L} strokeWidth="2.4" />
      <path d="M18 108 27 100 80 60" fill="none" stroke={L} strokeWidth="3" strokeLinecap="round" />
      <path d="M12 112 20 96 32 92 37 97 27 108Z" fill={L} />
    </>
  ),
  // L'arc bandé, deux ailes.
  cupidon: (
    <>
      <path d="M46 64Q10 64 0 34 16 40 26 38 40 44 48 58ZM54 64Q90 64 100 34 84 40 74 38 60 44 52 58Z" fill={N} />
      <path d="M39 32H61Q62 48 55 51L56 62H44L45 51Q38 48 39 32Z" fill={N} />
      {[[40, 28], [45, 21], [54, 20], [60, 27], [50, 27]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6.500" fill={N} />)}
      <path d="M4 110Q6 72 34 65L50 56 66 65Q94 72 96 110Z" fill={N} />
      <path d="M14 94Q20 88 24 82 50 62 76 82 80 88 86 94" fill="none" stroke={L} strokeWidth="4" strokeLinecap="round" />
      <path d="M15 94 50 106 85 94" fill="none" stroke={L} strokeWidth="1.5" />
      <path d="M50 107V74" stroke={L} strokeWidth="3" />
      <path d="M50 80Q37 71 41 62 47 57 50 64 53 57 59 62 63 71 50 80Z" fill={L} />
    </>
  ),
  // Un bouclier, une étoile qui veille.
  salvateur: (
    <>
      <path d="M8 110Q8 74 32 66 26 26 50 16 74 26 68 66 92 74 92 110Z" fill={N} />
      <path d="M40 48Q39 34 50 30 61 34 60 48 57 56 50 57 43 56 40 48Z" fill={L} />
      <path d="M43 44h5M52 44h5" stroke={N} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M50 64Q62 71 75 70 77 96 50 110 23 96 25 70 38 71 50 64Z" fill={L} />
      <path d="M50 72 53.5 82 64 82 55.5 88.500 59 99 50 92.500 41 99 44.500 88.500 36 82 46.500 82Z" fill={N} />
    </>
  ),
  // De profil, il hurle, la gorge offerte à la lune.
  "loup-noir": (
    <>
      <path d="M10 110 20 100 18 92 27 86 25 77 34 70Q36 60 33 52L23 40 17 27Q27 38 38 39L31 22 27 9 34 5Q46 12 54 25L60 30Q70 27 85 33 78 42 68 46 78 58 81 72L90 78 88 88 97 96 98 110Z" fill={N} />
      <path d="M41 24 50 32" stroke={L} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M64 34 77 35 67 40Z" fill={L} />
      <path d="M44 58 49 66 47 74 55 80 53 90 62 96M62 60 66 68 64 75" fill="none" stroke={L} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    </>
  ),
  // Bonnet à deux pointes, grelots, et un sourire que rien n'atteint.
  idiot: (
    <>
      <path d="M12 110Q14 86 36 78L40 70Q32 62 33 48H67Q68 62 60 70L64 78Q86 86 88 110Z" fill={N} />
      <path d="M31 50Q34 34 28 26 20 18 12 26 14 8 32 10 46 12 50 28 54 12 68 10 86 8 88 26 80 18 72 26 66 34 69 50Q50 42 31 50Z" fill={N} />
      <circle cx="12" cy="31" r="6" fill={N} /><circle cx="88" cy="31" r="6" fill={N} />
      <path d="M50 28V45" stroke={L} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40 54h6M54 54h6" stroke={L} strokeWidth="3" strokeLinecap="round" />
      <path d="M39 61Q50 73 61 61Q50 66 39 61Z" fill={L} />
      <path d="M22 88 32 80 38 92 50 82 62 92 68 80 78 88 74 100 62 96 50 106 38 96 26 100Z" fill={L} />
    </>
  ),
  // Un œil dans l'entrebâillement d'une porte.
  "petite-fille": (
    <>
      <path d="M0 0H46V110H0Z" fill={N} />
      <path d="M8 8H38V48H8ZM8 58H38V102H8Z" fill="none" stroke={L} strokeWidth="1.6" />
      <circle cx="41" cy="55" r="2.6" fill={L} />
      <path d="M46 28Q66 22 72 40 75 54 66 64 78 72 80 110H46Z" fill={N} />
      <path d="M68 58Q80 60 78 72 74 80 80 90" fill="none" stroke={N} strokeWidth="7" strokeLinecap="round" />
      <path d="M46 42Q60 38 63 46 64 60 46 64Z" fill={L} />
      <path d="M48 52Q54 46 60 52 54 57 48 52Z" fill={N} />
      <path d="M72 74 82 71" stroke={L} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
};

const Disque = () => <circle cx="50" cy="54" r="45" fill={L} />;

/** `entier` : tout le dessin, même dans une case très basse. */
export const Portrait = ({ qui, className = "", entier }: { qui: Personnage; className?: string; entier?: boolean }) => (
  <svg viewBox="0 0 100 110" className={className} preserveAspectRatio={entier ? "xMidYMax meet" : "xMidYMax slice"} aria-hidden>
    <path d="M0 0H100V110H0Z" fill="var(--color-foret)" />
    <Disque />
    {DESSINS[qui]}
  </svg>
);

/** Le dos, le même pour tous : la lune prise dans des branches. */
const Dos = () => (
  <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full" aria-hidden>
    <path d="M0 0H100V140H0Z" fill={L} />
    <path d="M5 5H95V135H5Z" fill="var(--color-foret)" />
    <circle cx="50" cy="66" r="31" fill={L} />
    <g fill="none" stroke={N} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 128Q18 96 30 88T58 62 78 34" strokeWidth="5" />
      <path d="M30 88Q26 70 32 56T30 26M58 62Q72 62 95 50M45 74Q52 86 68 90M32 56 20 44" strokeWidth="3" />
      <path d="M95 118Q80 112 72 98M68 90 80 82M78 34 74 18M78 34 90 26M30 26 38 14M72 62 82 72M31 40 42 34M50 69 50 52 57 44" strokeWidth="2" />
    </g>
    <path d="M8 8H92V132H8Z" fill="none" stroke={L} strokeWidth="1" />
  </svg>
);

/** Format 5:7. `visible` : la face. Toutes les faces ont le même papier, le même dessin de cadre et la même place de texte. */
export function Carte({ qui, visible, className = "" }: { qui: Personnage; visible: boolean; className?: string }) {
  const p = PERSONNAGES[qui];
  return (
    <div className={`carte [container-type:inline-size] ${className}`} data-visible={visible}>
      <div className="carte-corps">
        <div className="carte-face overflow-hidden rounded-lettre"><Dos /></div>
        <div className="carte-face carte-recto flex flex-col overflow-hidden rounded-lettre bg-lune p-[3cqw] text-noirceur" aria-hidden={!visible}>
          <Portrait qui={qui} className="min-h-0 w-full flex-1" />
          <div className="shrink-0 px-[2cqw] pt-[3cqw] text-left">
            <p className="titre whitespace-nowrap text-[13cqw]">{p.nom}</p>
            <p className="mt-[2cqw] min-h-[31cqw] text-[8.4cqw] leading-[1.2]">{p.texte}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Garder le doigt appuyé retourne la carte ; relâcher, ou perdre la fenêtre, la referme. */
export function useAppui() {
  const [tenu, setTenu] = useState(false);
  const doigt = useRef<number | null>(null);
  useEffect(() => {
    const fermer = () => setTenu(false);
    window.addEventListener("blur", fermer);
    document.addEventListener("visibilitychange", fermer);
    return () => {
      window.removeEventListener("blur", fermer);
      document.removeEventListener("visibilitychange", fermer);
    };
  }, []);
  const lacher = () => {
    doigt.current = null;
    setTenu(false);
  };
  const touche = (e: React.KeyboardEvent) => e.key === " " || e.key === "Enter";
  return {
    tenu,
    gestes: {
      type: "button" as const,
      "aria-expanded": tenu,
      "aria-description": "Garde appuyé pour lire, relâche pour refermer",
      style: { touchAction: "none" as const },
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onPointerDown: (e: React.PointerEvent) => {
        if (doigt.current !== null || e.button !== 0) return;
        doigt.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setTenu(true);
      },
      onPointerUp: lacher,
      onPointerCancel: lacher,
      onBlur: lacher,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (!touche(e)) return;
        e.preventDefault();
        setTenu(true);
      },
      onKeyUp: (e: React.KeyboardEvent) => {
        if (!touche(e)) return;
        e.preventDefault();
        lacher();
      },
      // Lecteur d'écran : un clic sans pointeur ouvre, un autre referme.
      onClick: (e: React.MouseEvent) => {
        if (e.detail === 0) setTenu((t) => !t);
      },
    },
  };
}
