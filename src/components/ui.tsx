"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { attendus, ontRepondu, reste, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Cachet } from "./Cachet";
import { Embleme } from "./cire";
import { Timbre } from "./Timbre";

export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Corps d'un titre qui contient un nom : un prénom claque, un nom à rallonge rentre. */
export const corps = (texte: string, grand = 3.6) => `${texte.length > 26 ? Math.min(grand, 2.1) : texte.length > 14 ? Math.min(grand, 2.7) : grand}em`;

export function Chrono({ className = "" }: { className?: string }) {
  const s = reste(usePartie());
  if (s === null) return null;
  return (
    <span className={`chiffres inline-block ${s <= 5 ? "bat text-vermillon" : ""} ${className}`} role="timer">
      {minutes(s)}
    </span>
  );
}

/** Gabarit de tous les écrans : le timbre du jeu et le chrono en haut, la question au milieu, l'action en bas. */
export function Ecran({ children, action, titre, sansChrono = false }: { children: ReactNode; action?: ReactNode; titre?: string; sansChrono?: boolean }) {
  const { phase, vrai } = usePartie();
  return (
    <section className="flex h-full min-h-0 flex-col px-[0.8em] pb-[max(0.8em,env(safe-area-inset-bottom))]">
      {/* À droite, la place du bouton Règles, posé par Telephone. */}
      <header className={`flex h-[64px] shrink-0 items-center gap-[0.5em] ${vrai ? "pr-[108px]" : "pr-[60px]"}`}>
        <span className="w-[1.6em] shrink-0 [&>svg]:h-auto [&>svg]:w-full"><Timbre motif={phase.motif} /></span>
        <span className="titre min-w-0 flex-1 text-[1.1em] font-bold text-brume">{titre ?? phase.chapitre}</span>
        {!sansChrono && <Chrono className="text-[2.1em]" />}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      {action && <footer className="shrink-0 pt-[0.7em]">{action}</footer>}
    </section>
  );
}

/** La seule question de l'écran. */
export function Consigne({ children, aide, taille = "2.6em", className = "" }: { children: ReactNode; aide?: ReactNode; taille?: string; className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <h1 className="titre" style={{ fontSize: taille }}>{children}</h1>
      {aide && <p className="mt-[0.5em] text-balance text-brume">{aide}</p>}
    </div>
  );
}

export const Centre = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-[1em] ${className}`}>{children}</div>
);

/** Action simple, d'une touche. Le papier dentelé est réservé aux cachets. */
export function Bouton({ children, onClick, type = "button", disabled }: { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="titre min-h-[64px] w-full bg-vermillon-fonce px-[0.8em] py-[0.5em] text-[1.4em] text-papier transition-transform duration-150 ease-sortie active:scale-[0.97] disabled:bg-nuit-claire disabled:text-brume">
      {children}
    </button>
  );
}

const Emplacement = ({ className = "" }: { className?: string }) => (
  <svg viewBox="-50 -50 100 100" className={className} aria-hidden>
    <circle r="47" fill="none" stroke="#9fb0da" strokeWidth="3" strokeDasharray="7 6" />
    <g transform="scale(.9)"><Embleme couleur="#9fb0da" /></g>
  </svg>
);

/** Action qui engage : papier dentelé, à maintenir. */
export function Sceller({ children, onScelle }: { children: ReactNode; onScelle: () => void }) {
  return (
    <Cachet onScelle={onScelle} className="h-[4.2em] w-full">
      <span className="dentele flex h-full items-center justify-between gap-[0.5em] pl-[0.4em]">
        <span className="titre text-left text-[1.4em]">{children}</span>
        <Emplacement className="h-full shrink-0 p-[0.15em]" />
      </span>
    </Cachet>
  );
}

/** Deux choix ou plus, strictement identiques de loin. */
export function Tuiles({ choix, onChoix, hauteur = "9em" }: { choix: { valeur: string; mot: string }[]; onChoix: (v: string) => void; hauteur?: string }) {
  return (
    <div className="flex gap-[0.6em]">
      {choix.map((c) => (
        <Cachet key={c.valeur} className="min-w-0 flex-1" onScelle={() => onChoix(c.valeur)}>
          <span className="dentele flex flex-col items-center justify-center gap-[0.3em]" style={{ height: hauteur }}>
            <span className="titre text-[1.6em]">{c.mot}</span>
            <Emplacement className="h-[2.8em] w-[2.8em] shrink-0" />
          </span>
        </Cachet>
      ))}
    </div>
  );
}

export function initiales(nom: string) {
  const mots = nom.split(/[\s-]+/).filter(Boolean);
  return mots.length > 1 ? mots[0][0] + mots[1][0].toUpperCase() : nom.slice(0, 2);
}

/** Un petit timbre par joueur, oblitéré quand il a répondu. Montre qui, jamais quoi. */
export function Attente({ phase, verbe = "ont répondu" }: { phase: PhaseId; verbe?: string }) {
  const p = usePartie();
  const faits = ontRepondu(p, phase);
  const table = attendus(p);
  const manquants = table.filter((j) => !faits[j]).map((j) => p.joueurs[j]);
  const nb = table.length - manquants.length;
  return (
    <div className="w-full">
      <ul className="mx-auto grid w-full max-w-[17em] grid-cols-8 gap-[0.25em]">
        {table.map((j) => (
          <li key={j} aria-label={`${p.joueurs[j]} : ${faits[j] ? "a répondu" : "réfléchit"}`} className={`relative grid aspect-[4/5] place-items-center ${faits[j] ? "bg-papier text-nuit" : "bg-nuit-claire text-brume"}`}>
            <span className="titre text-[1em]">{initiales(p.joueurs[j])}</span>
            {faits[j] && (
              <svg viewBox="0 0 40 50" className="oblitere absolute inset-0 h-full w-full" fill="none" stroke="#b8301d" strokeWidth="2" aria-hidden>
                <circle cx="30" cy="40" r="13" />
                <path d="M-2 34q5-4 10 0t10 0M-2 40q5-4 10 0t10 0M-2 46q5-4 10 0t10 0" />
              </svg>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-[0.7em] text-center text-brume" role="status">
        {manquants.length === 0 ? "Tout le monde est prêt." : manquants.length === 1 ? `On attend ${manquants[0]}.` : `${nb} sur ${table.length} ${verbe}.`}
      </p>
    </div>
  );
}

/**
 * Liste défilante qui ne coupe jamais une ligne : sa hauteur est un multiple de `pas`, et le défilement s'aligne dessus.
 * `vers` : la ligne à montrer d'emblée (la mienne).
 */
export function Liste({ pas, children, label, vers = 0 }: { pas: string; children: ReactNode; label: string; vers?: number }) {
  const ref = useRef<HTMLOListElement>(null);
  const [caches, setCaches] = useState(0);
  function compter() {
    const l = ref.current;
    const ligne = l?.firstElementChild?.clientHeight;
    if (l && ligne) setCaches(Math.round((l.scrollHeight - l.scrollTop - l.clientHeight) / ligne));
  }
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    const o = new ResizeObserver(() => {
      const ligne = l.children[vers] as HTMLElement | undefined;
      if (ligne && ligne.offsetTop + ligne.clientHeight > l.clientHeight) l.scrollTop = ligne.offsetTop - (l.clientHeight - ligne.clientHeight) / 2;
      compter();
    });
    o.observe(l);
    return () => o.disconnect();
  }, [vers]);
  return (
    <div className="flex h-full min-h-0 w-full flex-col text-left">
      <div className="min-h-0 flex-1">
        <ol ref={ref} aria-label={label} onScroll={compter} className="relative max-h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [&>li]:snap-start [scrollbar-width:none]" style={{ height: `round(down, 100%, ${pas})` }}>
          {children}
        </ol>
      </div>
      <p className="flex h-[1.7em] shrink-0 items-center justify-center gap-[0.4em] text-brume" aria-hidden>
        {caches > 0 && (
          <>
            {caches === 1 ? "Encore 1, fais glisser" : `Encore ${caches}, fais glisser`}
            <svg viewBox="0 0 24 24" className="h-[0.9em] w-[0.9em]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 9l7 7 7-7" /></svg>
          </>
        )}
      </p>
    </div>
  );
}

export const PAS_RANG = "2.3em";

/** Rangée du classement : place, nom, points. */
export function Rang({ place, nom, points, moi = false, retard }: { place: number; nom: string; points: number; moi?: boolean; retard?: number }) {
  return (
    <li style={retard === undefined ? undefined : ({ "--retard": `${retard}ms` } as CSSProperties)} className={`${retard === undefined ? "" : "monte"} flex h-[2.3em] items-center gap-[0.6em] px-[0.6em] ${moi ? "bg-papier text-nuit" : "border-b border-nuit-claire"}`}>
      <span className="chiffres w-[1.3em] shrink-0 text-[1.3em]">{place}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{nom}</span>
      <span className="chiffres text-[1.3em]">{points}</span>
    </li>
  );
}

/** On écrit sur du papier dentelé. `code` : lettres capitales, sans correction automatique. */
export function Champ({ id, aide, valeur, onChange, erreur, code = 0 }: { id: string; aide: string; valeur: string; onChange: (v: string) => void; erreur: boolean; code?: number }) {
  return (
    <div className="dentele px-[0.4em] pb-[0.4em]">
      <input
        id={id}
        value={valeur}
        onChange={(e) => onChange(code ? e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, code) : e.target.value)}
        maxLength={code ? undefined : 36}
        autoComplete={code ? "off" : "given-name"}
        autoCapitalize={code ? "characters" : "words"}
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        aria-invalid={erreur}
        aria-describedby={aide}
        className={`titre w-full border-b-2 border-brume bg-transparent py-[0.2em] text-center text-nuit caret-vermillon-fonce outline-none focus:border-nuit ${code ? "tracking-[0.12em]" : ""}`}
        style={{ fontSize: valeur.length > 20 ? "1.15em" : valeur.length > 10 ? "1.8em" : "2.4em" }}
      />
    </div>
  );
}

/** Boîte dessinée à taille fixe et mise à l'échelle : la TV, ou un téléphone du mur. */
export function Reduit({ largeur, hauteur, children, className = "" }: { largeur: number; hauteur: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setEchelle(e.contentRect.width / largeur));
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [largeur]);
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`} style={{ aspectRatio: `${largeur} / ${hauteur}` }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: largeur, height: hauteur, transform: `scale(${echelle})`, visibility: echelle ? "visible" : "hidden" }}>{children}</div>
    </div>
  );
}

/** Une feuille prend le clavier et le rend en partant, sauf si un doigt ou une touche agit déjà ailleurs. */
export function garderFocus(feuille: HTMLElement | null) {
  const avant = document.activeElement as HTMLElement | null;
  feuille?.focus({ preventScroll: true });
  return () => {
    const ici = document.activeElement;
    if (!ici || ici === document.body || feuille?.contains(ici)) avant?.focus?.({ preventScroll: true });
  };
}
