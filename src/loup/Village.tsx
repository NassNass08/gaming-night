import type { CSSProperties } from "react";

/** Écarts de taille des maisons : déterministes, même village partout. */
const TAILLES = [1, 1.25, 0.9, 1.1, 1.35, 0.95, 1.2, 1, 1.3, 0.9, 1.15, 1, 1.25, 0.95, 1.1, 1];
const melange = (a: string, part: number, b: string) => `color-mix(in srgb, var(--color-${a}) ${part}%, var(--color-${b}))`;

/**
 * Le décor du jeu : une colline, un village, une fenêtre allumée par vivant.
 * `lune` de 0 (la nuit tombe) à 1 (elle finit). `jour` lance l'aube, qui monte derrière la même colline.
 * `u` : largeur d'une maison ; `sommet` : hauteur du haut de la colline.
 */
export function Village({ largeur, hauteur, u, sommet, vivants, lune = 0.5, jour = false }: { largeur: number; hauteur: number; u: number; sommet: number; vivants: boolean[]; lune?: number; jour?: boolean }) {
  const cx = largeur / 2;
  const creux = largeur * 0.1;
  const y = (x: number) => sommet + creux * ((x - cx) / cx) ** 2;
  const colline = (haut: number, bosse: number) => `M0 ${haut + bosse}Q${cx} ${haut - bosse} ${largeur} ${haut + bosse}V${hauteur}H0Z`;
  const mx = largeur * (0.14 + 0.72 * lune);
  const my = sommet * (0.62 - 0.4 * Math.sin(Math.PI * lune));
  const r = u * 1.15;
  const nappe = (h: number) => `M0 ${h}q${largeur / 4} ${-h} ${largeur / 2} 0t${largeur / 2} 0t${largeur / 2} 0t${largeur / 2} 0V${h * 2}q${-largeur / 4} ${h * 0.6} ${-largeur / 2} 0t${-largeur / 2} 0t${-largeur / 2} 0t${-largeur / 2} 0Z`;
  return (
    <div className="village-decor absolute inset-0 overflow-hidden bg-noirceur" data-jour={jour} aria-hidden>
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <g className="v-lune"><g className="v-course" style={{ transform: `translate(${mx}px, ${my}px)` }}>
          <circle r={r} fill="var(--color-lune)" />
          <circle cx={-r * 0.35} cy={-r * 0.2} r={r * 0.2} fill={melange("lune", 86, "brouillard")} />
          <circle cx={r * 0.3} cy={r * 0.35} r={r * 0.28} fill={melange("lune", 86, "brouillard")} />
        </g></g>
        {/* L'aube : quatre lueurs l'une après l'autre, la dernière remplit le ciel. */}
        {[melange("sang-profond", 45, "noirceur"), melange("sang-profond", 65, "aube"), melange("aube", 72, "sang-profond"), "var(--color-aube)"].map((c, i) => (
          <path key={i} className="v-lueur" style={{ "--retard": `${i * 420}ms` } as CSSProperties} d={`M${-largeur * 0.4} 0Q${cx} ${-hauteur * 0.5} ${largeur * 1.4} 0V${hauteur * 1.2}H${-largeur * 0.4}Z`} fill={c} />
        ))}
        <path d={colline(sommet - u * 0.4, u * 1.5)} fill={melange("foret", 55, "noirceur")} />
        <path className="v-loin" d={colline(sommet - u * 0.4, u * 1.5)} fill={melange("aube", 55, "foret")} />
        {[0.03, 0.1, 0.16, 0.86, 0.92, 0.98].map((p, i) => {
          const [x, h] = [p * largeur, u * [3.2, 2.2, 1.6, 1.7, 2.6, 3.4][i]];
          return <path key={p} d={`M${x} ${y(x) - h}L${x + h * 0.26} ${y(x) + u * 0.3}H${x - h * 0.26}Z`} fill="var(--color-noirceur)" />;
        })}
        {vivants.map((vit, i) => {
          const x = cx + (i - (vivants.length - 1) / 2) * u - u / 2;
          const h = u * TAILLES[i % TAILLES.length];
          const [bas, l] = [y(x + u / 2) + u * 0.5, u * 1.04];
          return (
            <g key={i} transform={`translate(${x} ${bas})`}>
              <path d={`M0 0V${-h}L${l / 2} ${-h - u * 0.62}L${l} ${-h}V0Z`} fill="var(--color-noirceur)" stroke={melange("brouillard", 30, "noirceur")} strokeWidth={u * 0.03} />
              <path d={`M${l * 0.33} ${-h * 0.82}h${l * 0.34}v${u * 0.4}h${-l * 0.34}Z`} fill="var(--color-foret)" />
              <path className="v-fenetre" data-allumee={vit} d={`M${l * 0.33} ${-h * 0.82}h${l * 0.34}v${u * 0.4}h${-l * 0.34}Z`} fill="var(--color-aube)" />
            </g>
          );
        })}
        <path d={`M0 ${y(0) + u * 0.2}Q${cx} ${2 * sommet - y(0) + u * 0.35} ${largeur} ${y(0) + u * 0.2}V${hauteur}H0Z`} fill="var(--color-foret)" />
      </svg>
      {/* Brume sur deux plans : deux formes plates qui glissent, sans flou ni calcul. */}
      {[{ h: u * 0.5, bas: sommet + u * 0.4, d: "110s" }, { h: u * 0.8, bas: sommet + u * 1.6, d: "170s" }].map((b, i) => (
        <svg key={i} viewBox={`0 0 ${largeur * 2} ${b.h * 2.6}`} preserveAspectRatio="none" className="brume absolute left-0 w-[200%]" style={{ top: `${(b.bas / hauteur) * 100}%`, height: `${((b.h * 2.6) / hauteur) * 100}%`, animationDuration: b.d, animationDirection: i ? "reverse" : "normal" }}>
          <path d={nappe(b.h)} fill="var(--color-brouillard)" opacity={i ? 0.1 : 0.14} />
        </svg>
      ))}
    </div>
  );
}
