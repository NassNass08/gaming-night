import { useId, type CSSProperties } from "react";
import { Sceau } from "./Sceau";

/** Le papier et ses plis. Les dessins s'étirent ; les coins et le liseré restent nets. */
function Plis({ id, rabat }: { id: string; rabat: boolean }) {
  return (
    <svg viewBox="0 0 350 232" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}f`} x1=".3" y1="0" x2=".5" y2="1"><stop stopColor="#FDFEFE" /><stop offset="1" stopColor="#E4E9ED" /></linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2=".2"><stop stopColor="#E9EDF0" /><stop offset="1" stopColor="#D5DCE4" /></linearGradient>
        <filter id={`${id}o`} x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#1B2A5C" floodOpacity=".34" /></filter>
      </defs>
      <path d="M0 0 150 122Q175 138 200 122L350 0V232H0Z" fill={`url(#${id}c)`} />
      <path d="M0 232 146 118Q175 98 204 118L350 232Z" fill={`url(#${id}f)`} filter={`url(#${id}o)`} />
      {rabat && <path d="M-6-6H356L200 128Q175 148 150 128Z" fill={`url(#${id}f)`} filter={`url(#${id}o)`} />}
    </svg>
  );
}

/** Fermée et cachetée. La même pour tous. `taille` : largeur, en em ou en %. */
export function Enveloppe({ taille, sceau = true, className = "" }: { taille: string; sceau?: boolean; className?: string }) {
  const id = useId();
  return (
    <div className={`enveloppe relative aspect-[350/232] ${className}`} style={{ width: taille }} aria-hidden>
      <div className="enveloppe-corps absolute inset-0 overflow-hidden"><Plis id={id} rabat /><span className="avion" /></div>
      {sceau && <span className="absolute left-1/2 top-[56%] w-[38%] -translate-x-1/2 -translate-y-1/2"><Sceau /></span>}
    </div>
  );
}

/** Les trois couches d'une enveloppe qui s'ouvre : le dos, le devant, et le rabat qui pivote. La lettre glisse entre les deux premières. */
export function EnveloppeOuvrante({ sceau }: { /** Diamètre du sceau, en px. */ sceau: number }) {
  const id = useId();
  return (
    <>
      <span className="pli-dos" aria-hidden />
      <span className="pli-devant" aria-hidden><Plis id={id} rabat={false} /><span className="avion" /></span>
      <span className="pli-rabat" aria-hidden>
        <svg viewBox="0 0 350 150" preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <defs><linearGradient id={`${id}r`} x1=".3" y1="0" x2=".5" y2="1"><stop stopColor="#FDFEFE" /><stop offset="1" stopColor="#E4E9ED" /></linearGradient></defs>
          <path d="M18 5H332Q345 6 336 17L200 133Q175 153 150 133L14 17Q5 6 18 5Z" fill="#1B2A5C" opacity=".16" />
          <path d="M18 0H332Q345 1 336 12L200 128Q175 148 150 128L14 12Q5 1 18 0Z" fill={`url(#${id}r)`} />
        </svg>
        <span className="pli-sceau" style={{ "--t": `${sceau}px` } as CSSProperties}><Sceau /></span>
      </span>
    </>
  );
}
