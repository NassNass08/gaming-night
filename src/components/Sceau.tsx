/* eslint-disable @next/next/no-img-element -- une matière de 27 Ko, déjà à la bonne taille */
import type { CSSProperties } from "react";
import image from "@/matieres/sceau.webp";

/** Le sceau de cire : toujours l'image, jamais redessiné. `moitie` : brisé en deux. */
export function Sceau({ taille, moitie, className = "" }: { /** px, ou rien pour remplir son parent. */ taille?: number; moitie?: "gauche" | "droite"; className?: string }) {
  const coupe = moitie === "gauche" ? "polygon(0 0, 54% 0, 46% 30%, 55% 52%, 45% 74%, 51% 100%, 0 100%)" : "polygon(54% 0, 100% 0, 100% 100%, 51% 100%, 45% 74%, 55% 52%, 46% 30%)";
  return <img src={image.src} alt="" draggable={false} className={`sceau ${className}`} style={{ width: taille ?? "100%", height: taille ?? "100%", ...(moitie && { clipPath: coupe }) }} />;
}

/**
 * La place du sceau dans un `Cachet` : le creux dans le papier, l'anneau qui se remplit en 700 ms, puis la cire qui tombe.
 * `pose` : le sceau est déjà là, on appuie dessus.
 */
export const Empreinte = ({ taille, pose = false, className = "" }: { /** Diamètre du creux, en px. */ taille: number; pose?: boolean; className?: string }) => (
  <span aria-hidden className={`empreinte ${pose ? "empreinte-posee" : ""} ${className}`} style={{ "--t": `${taille}px` } as CSSProperties}>
    {!pose && <span className="creux" />}
    <svg viewBox="0 0 100 100" className="anneau"><circle cx="50" cy="50" r="47" pathLength="100" /></svg>
    <span className="tampon"><Sceau /></span>
  </span>
);
