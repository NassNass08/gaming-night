import type { CSSProperties } from "react";

/** Contour organique fermé, calculé une fois (déterministe : même rendu serveur et client). */
function tache(rayon: number, graine: number, relief: number, n = 14): string {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = rayon * (1 + relief * (Math.sin(a * 3 + graine) * 0.6 + Math.sin(a * 5 + graine * 2.3) * 0.4));
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const f = (v: number) => v.toFixed(1);
  const milieu = (i: number) => {
    const [a, b] = [pts[i % n], pts[(i + 1) % n]];
    return `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
  };
  return `M${milieu(n - 1)}` + pts.map((p, i) => `Q${f(p[0])} ${f(p[1])} ${milieu(i)}`).join("") + "Z";
}

const GOUTTES = [
  { d: tache(63, 1, 0.07), dx: 0, dy: 0, retard: 0 },
  { d: tache(30, 2, 0.08), dx: 38, dy: -26, retard: 150 },
  { d: tache(26, 3, 0.08), dx: -34, dy: -38, retard: 230 },
  { d: tache(33, 4, 0.08), dx: -40, dy: 18, retard: 100 },
  { d: tache(27, 5, 0.08), dx: -8, dy: 47, retard: 280 },
  { d: tache(30, 6, 0.08), dx: 40, dy: 24, retard: 210 },
  { d: tache(13, 7, 0.08), dx: 27, dy: 62, retard: 380 },
  { d: tache(10, 8, 0.08), dx: -70, dy: 40, retard: 420 },
];

/** Le motif du bureau : un cadran à douze crans, aiguilles sur minuit, autour d'une lettre. */
export function Embleme({ couleur, epaisseur = 3 }: { couleur: string; epaisseur?: number }) {
  return (
    <g fill="none" stroke={couleur} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round">
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={i === 0 ? "M0-39V-27" : "M0-38V-34"} strokeWidth={i === 0 ? epaisseur * 1.6 : epaisseur} transform={`rotate(${i * 30})`} />
      ))}
      <path d="M-20-10H20V17H-20Z" />
      <path d="M-20-10 0 6 20-10" />
    </g>
  );
}

/** Relief du sceau pressé dans la cire. */
function Relief() {
  return (
    <>
      <circle r="47" fill="var(--color-cire-sombre)" />
      <circle r="45.5" cy="2" fill="var(--color-cire)" />
      <circle r="44" fill="none" stroke="var(--color-cire-sombre)" strokeWidth="2.5" />
      <g transform="translate(0 1.6)" opacity=".35">
        <Embleme couleur="var(--color-papier)" />
      </g>
      <Embleme couleur="var(--color-cire-sombre)" />
    </>
  );
}

export function Cire() {
  const gouttes = GOUTTES.map((g, i) => (
    <path
      key={i}
      className="goutte"
      d={g.d}
      style={{ "--dx": `${g.dx}px`, "--dy": `${g.dy}px`, "--retard": `${g.retard}ms` } as CSSProperties}
    />
  ));
  return (
    <svg viewBox="-84 -84 168 168" width="100%" height="100%" overflow="visible" aria-hidden>
      <circle className="onde" r="70" fill="none" stroke="var(--color-cire)" strokeWidth="5" />
      <g className="masse">
        <g fill="var(--color-cire-sombre)" transform="translate(0 5)">{gouttes}</g>
        <g fill="var(--color-cire)">{gouttes}</g>
        <g className="sceau">
          <Relief />
        </g>
      </g>
    </svg>
  );
}

/** Cachet déjà posé, au repos. `moitie` : cire brisée en deux. */
export function CachetPose({ taille = 84, moitie, className = "" }: { taille?: number; moitie?: "gauche" | "droite"; className?: string }) {
  const coupe = moitie === "gauche" ? "polygon(0 0, 54% 0, 46% 30%, 55% 52%, 45% 74%, 51% 100%, 0 100%)" : "polygon(54% 0, 100% 0, 100% 100%, 51% 100%, 45% 74%, 55% 52%, 46% 30%)";
  return (
    <svg viewBox="-70 -70 140 140" width={taille} height={taille} className={className} style={moitie && { clipPath: coupe }} aria-hidden>
      <path d={tache(62, 1, 0.07)} fill="var(--color-cire-sombre)" transform="translate(0 4)" />
      <path d={tache(62, 1, 0.07)} fill="var(--color-cire)" />
      <Relief />
    </svg>
  );
}

/** Le motif pressé à sec dans le papier : une lettre fermée, sans cire. La cire est réservée aux décisions. */
export const Empreinte = ({ className = "" }: { className?: string }) => (
  <svg viewBox="-50 -50 100 100" className={className} aria-hidden>
    <circle r="47" fill="var(--color-papier-ombre)" />
    <g transform="scale(.9)"><Embleme couleur="var(--color-encre-douce)" /></g>
  </svg>
);
