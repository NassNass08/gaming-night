import type { ComponentProps } from "react";
import { Sceau } from "./Sceau";

/** Ce qui se lit ou se décide : lettre, carte, mission. */
export const Papier = ({ className = "", ...reste }: ComponentProps<"div">) => <div className={`papier rounded-carte ${className}`} {...reste} />;

/** Deux lettres retournées et cachetées : un choix est fait, rien ne dit lequel. `taille` : largeur d'une lettre, en em. */
export const DosScelles = ({ taille, className = "" }: { taille: number; className?: string }) => (
  <span className={`flex shrink-0 justify-center ${className}`} aria-hidden>
    {[-6, 5].map((r, i) => (
      <span key={r} className={`papier grid place-items-center rounded-carte ${i ? "-ml-[0.8em] mt-[0.5em]" : ""}`} style={{ width: `${taille}em`, height: `${taille * 1.3}em`, rotate: `${r}deg` }}><span className="w-[52%]"><Sceau /></span></span>
    ))}
  </span>
);
