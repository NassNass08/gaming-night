import type { ReactNode } from "react";

/** Un choix parmi quelques-uns : un rail creusé, l'option choisie en papier. */
export function Segments<T>({ nom, options, valeur, choisir }: { nom: string; options: { v: T; nom: ReactNode; ferme?: boolean }[]; valeur: T; choisir: (v: T) => void }) {
  return (
    <div role="group" aria-label={nom} className="rail flex rounded-full p-[4px]">
      {options.map((o, i) => (
        <button key={i} type="button" aria-pressed={o.v === valeur} disabled={o.ferme} onClick={() => choisir(o.v)} className={`touche min-h-[56px] flex-1 rounded-full px-[4px] font-semibold leading-[1.15] disabled:opacity-50 ${o.v === valeur ? "rail-choisi" : "text-brume"}`}>{o.nom}</button>
      ))}
    </div>
  );
}

const Signe = ({ plus }: { plus?: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d={plus ? "M12 5V19M5 12H19" : "M5 12H19"} /></svg>
);

/** « moins / valeur / plus » : deux cibles de 56 px. `grand` : la seule valeur qui compte sur l'écran. */
export function Compteur({ nom, valeur, onChange, min = 0, max = 20, pas = 1, ecrire = String, grand = false }: { nom: string; valeur: number; onChange: (n: number) => void; min?: number; max?: number; pas?: number; ecrire?: (n: number) => string; grand?: boolean }) {
  const touche = (plus: boolean, vers: number, bloque: boolean) => (
    <button type="button" className="touche grid h-[56px] w-[56px] shrink-0 place-items-center disabled:opacity-35" aria-label={`${plus ? "Plus" : "Moins"} : ${nom}`} disabled={bloque} onClick={() => onChange(vers)}>
      <span className={`verre-doux grid place-items-center rounded-full ${grand ? "h-[56px] w-[56px]" : "h-[40px] w-[40px]"}`}><Signe plus={plus} /></span>
    </button>
  );
  return (
    <div role="group" aria-label={nom} className={`flex items-center ${grand ? "justify-center gap-[24px]" : "justify-between"}`}>
      {touche(false, valeur - pas, valeur <= min)}
      <span className={`chiffres ${grand ? "text-[88px]" : "text-[1.75em]"}`} role="status">{ecrire(valeur)}</span>
      {touche(true, valeur + pas, valeur >= max)}
    </div>
  );
}
