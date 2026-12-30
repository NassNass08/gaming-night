"use client";

import type { PhaseId } from "@/lib/phases";
import type { Role } from "@/lib/regles";
import type { useMaquette } from "./useMaquette";

type M = ReturnType<typeof useMaquette>;

const Fleche = ({ sens }: { sens: 1 | -1 }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `scaleX(${sens})` }} aria-hidden><path d="M9 5l7 7-7 7" /></svg>
);

/** Outils de maquette, hors du jeu : écran précédent, liste, suivant, pire cas. */
export function Barre({ m }: { m: M }) {
  const { partie, etat, agir, avancer } = m;
  const chapitres = [...new Set(partie.phases.map((f) => f.chapitre))];
  const touche = "grid h-11 shrink-0 place-items-center bg-nuit text-papier active:scale-95 transition-transform duration-150";
  return (
    <nav aria-label="Outils de la maquette" className="shrink-0 bg-nuit-claire text-base">
      <div className="flex h-12 items-center gap-1 px-1">
        <button type="button" className={`${touche} w-11`} aria-label="Écran précédent" onClick={() => agir({ type: "precedent" })}><Fleche sens={-1} /></button>
        <select aria-label="Aller à l'écran" value={etat.id} onChange={(e) => agir({ type: "aller", id: e.target.value as PhaseId })} className="h-11 min-w-0 flex-1 bg-nuit px-2 text-base text-papier">
          {chapitres.map((c) => (
            <optgroup key={c} label={c}>
              {partie.phases.filter((f) => f.chapitre === c).map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </optgroup>
          ))}
        </select>
        <button type="button" className={`${touche} w-11`} aria-label="Écran suivant" onClick={avancer}><Fleche sens={1} /></button>
        <PireCas m={m} />
      </div>
    </nav>
  );
}

export function PireCas({ m, className = "h-11 px-3" }: { m: M; className?: string }) {
  return (
    <button type="button" aria-pressed={m.etat.pire} onClick={() => m.agir({ type: "pire" })} className={`shrink-0 font-semibold transition-transform duration-150 active:scale-95 ${m.etat.pire ? "bg-vermillon-fonce text-papier" : "bg-nuit text-papier"} ${className}`}>
      Pire cas
    </button>
  );
}

const ROLES: { role: Role; nom: string }[] = [{ role: "enqueteur", nom: "Enquêteur" }, { role: "suspect", nom: "Suspect" }, { role: "arbitre", nom: "Arbitre" }];

export function Roles({ m }: { m: M }) {
  return (
    <div role="group" aria-label="Voir comme" className="flex h-11 shrink-0 gap-1 bg-nuit-claire px-1 pb-1 text-base">
      {ROLES.map((r) => (
        <button key={r.role} type="button" aria-pressed={m.etat.role === r.role} onClick={() => m.agir({ type: "role", role: r.role })} className={`flex-1 font-semibold ${m.etat.role === r.role ? "bg-papier text-nuit" : "bg-nuit text-papier"}`}>{r.nom}</button>
      ))}
    </div>
  );
}
