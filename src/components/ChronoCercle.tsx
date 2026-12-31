import type { ReactNode } from "react";

/** Le temps qui reste, en anneau. Il avance d'un cran par seconde. `taille` en em. */
export function ChronoCercle({ reste, duree, taille, or = false, children }: { reste: number; duree: number; taille: number; or?: boolean; children?: ReactNode }) {
  const part = Math.max(0, Math.min(1, reste / Math.max(1, duree))) * 100;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: `${taille}em`, height: `${taille}em` }}>
      <svg viewBox="0 0 300 300" className="chrono-cercle absolute inset-0 h-full w-full" data-or={or} aria-hidden>
        <circle cx="150" cy="150" r="140" />
        {part > 0 && <circle cx="150" cy="150" r="140" pathLength="100" strokeDasharray={`${part} 100`} transform="rotate(-90 150 150)" />}
      </svg>
      <div className="relative grid place-items-center">{children}</div>
    </div>
  );
}

export const BarresPause = () => <svg viewBox="0 0 24 24" className="h-[3em] w-[3em]" fill="currentColor" aria-hidden><rect x="5" y="4" width="5" height="16" rx="1.6" /><rect x="14" y="4" width="5" height="16" rx="1.6" /></svg>;
