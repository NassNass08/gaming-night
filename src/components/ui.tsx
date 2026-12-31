"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { attendus, ontRepondu, reste, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Cachet } from "./Cachet";
import type { Main } from "@/lib/regles";
import { ChronoCercle } from "./ChronoCercle";
import { initiales, Pastille } from "./Pastille";
import { Empreinte } from "./Sceau";
import { Pilule } from "./Verre";

export { Bouton, Second } from "./Bouton";
export { initiales };

export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Un prénom claque en affiche ; à rallonge, il baisse d'un cran puis passe à la ligne. Jamais coupé. */
export const corps = (nom: string) => (nom.length > 12 ? "consigne" : "affiche");

/** Chiffres seuls. Les 5 dernières secondes, il bat. `taille` en em. */
export function Chrono({ taille = 2, className = "" }: { taille?: number; className?: string }) {
  const s = reste(usePartie());
  if (s === null) return null;
  return <Chiffres s={s} taille={taille} className={className} />;
}
const Chiffres = ({ s, taille, className = "" }: { s: number; taille: number; className?: string }) => (
  <span className={`chiffres inline-block ${s <= 5 ? "bat" : ""} ${className}`} style={{ fontSize: `${taille}em` }} role="timer">{minutes(s)}</span>
);
/** Le chrono au centre de l'écran. Celui de la phase s'entoure de son anneau. */
export function GrandChrono({ s, taille = 4.5 }: { s?: number; taille?: number }) {
  const p = usePartie();
  const r = reste(p);
  if (s !== undefined || r === null) return <p className="grid shrink-0 place-items-center" style={{ height: `${taille * 1.5}em` }}>{s !== undefined && <Chiffres s={s} taille={taille} />}</p>;
  return <div className="grid shrink-0 place-items-center"><ChronoCercle reste={r} duree={p.phase.duree!} taille={taille * 2.6}><Chiffres s={r} taille={taille * 0.72} /></ChronoCercle></div>;
}

/** Gabarit de tous les écrans : le contexte et le chrono en haut, la question au milieu, l'action en bas. */
export function Ecran({ children, action, titre, sansChrono = false, className = "" }: { children: ReactNode; action?: ReactNode; titre?: ReactNode; sansChrono?: boolean; className?: string }) {
  const p = usePartie();
  const contenu = titre ?? p.phase.chapitre;
  return (
    <section className={`flex h-full min-h-0 flex-col px-[20px] pb-[calc(20px+env(safe-area-inset-bottom))] ${className}`}>
      {/* À droite, la place du bouton posé par Telephone. */}
      <header className="flex h-[64px] shrink-0 items-center justify-between gap-[10px] pr-[54px]">
        {p.phase.motif === "poste" ? <span className="titre min-w-0 text-[25px]">{contenu}</span> : <Pilule>{contenu}</Pilule>}
        {!sansChrono && <Chrono className="shrink-0" />}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      {action && <footer className="shrink-0 pt-[16px]">{action}</footer>}
    </section>
  );
}

/** La seule question de l'écran. */
export function Consigne({ children, aide, corps: taille = "consigne", className = "" }: { children: ReactNode; aide?: ReactNode; corps?: "affiche" | "consigne"; className?: string }) {
  return (
    <div className={className}>
      <h1 className={taille}>{children}</h1>
      {aide && <p className="mt-[0.5em] text-pretty text-brume">{aide}</p>}
    </div>
  );
}

export const Centre = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`flex min-h-0 flex-1 flex-col justify-center gap-[1.2em] ${className}`}>{children}</div>
);

/** Le sceau posé, son libellé dessous. Une seule décision à prendre sur l'écran. */
export function Sceller({ children, onScelle, muet }: { children: ReactNode; onScelle: () => void; muet?: boolean }) {
  return (
    <Cachet onScelle={onScelle} muet={muet} className="sceau-seul w-full">
      <span className="flex flex-col items-center gap-[4px]">
        <Empreinte taille={96} pose />
        <span className="libelle pt-[8px] text-[19px] font-bold leading-[1.2]">{children}</span>
        <span aria-hidden className="leading-[1.2] text-brume">Garde le doigt appuyé</span>
      </span>
    </Cachet>
  );
}

/** Une pièce coupée en deux, ou une pièce entière qui file. */
export const Picto = ({ main, className = "" }: { main: Main; className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {main === "partage" ? <path d="M20 8a16 16 0 0 0 0 32ZM28 8a16 16 0 0 1 0 32Z" /> : <><circle cx="15" cy="24" r="11" /><path d="M32 24H45M39 17l7 7-7 7" /></>}
  </svg>
);

/** Deux papiers à cacheter, strictement identiques de loin : seul le mot change. */
export function Tuiles({ choix, onChoix }: { choix: { valeur: string; mot: string }[]; onChoix: (v: string) => void }) {
  return (
    <div className="flex gap-[12px]">
      {choix.map((c) => (
        <Cachet key={c.valeur} className="min-w-0 flex-1" onScelle={() => onChoix(c.valeur)}>
          <span className="papier flex h-[104px] items-center justify-center gap-[14px] rounded-carte px-[10px]">
            <span className="consigne">{c.mot}</span>
            <Empreinte taille={58} />
          </span>
        </Cachet>
      ))}
    </div>
  );
}

/** Un papier par ligne, à cacheter. */
export const Pli = ({ children, onScelle }: { children: ReactNode; onScelle: () => void }) => (
  <Cachet className="w-full" onScelle={onScelle}>
    <span className="papier flex min-h-[72px] items-center justify-between gap-[14px] rounded-carte py-[8px] pl-[20px] pr-[16px] text-left">
      <span className="titre text-[1.3em]">{children}</span>
      <Empreinte taille={46} />
    </span>
  </Cachet>
);

/** Une pastille par joueur, éteinte tant qu'il n'a pas répondu. Montre qui, jamais quoi. */
export function Attente({ phase, verbe = "ont répondu" }: { phase: PhaseId; verbe?: string }) {
  const p = usePartie();
  const faits = ontRepondu(p, phase);
  const table = attendus(p);
  const manquants = table.filter((j) => !faits[j]).map((j) => p.joueurs[j]);
  const nb = table.length - manquants.length;
  return (
    <div className="w-full">
      <ul className="flex w-full max-w-[23em] flex-wrap gap-[0.45em]">
        {table.map((j) => <li key={j} aria-label={`${p.joueurs[j]} : ${faits[j] ? "a répondu" : "réfléchit"}`} className={`attend ${faits[j] ? "" : "attend-non"}`}><Pastille j={j} taille={2.4} /></li>)}
      </ul>
      <p className="mt-[0.7em] text-brume" role="status">
        {manquants.length === 0 ? "Tout le monde est prêt." : manquants.length === 1 ? `On attend ${manquants[0]}.` : `${nb} sur ${table.length} ${verbe}.`}
      </p>
    </div>
  );
}

/**
 * Liste défilante. Un fondu de bord dit qu'il y a une suite ; le défilement s'aligne sur les lignes.
 * `vers` : la ligne à montrer d'emblée (la mienne).
 */
export function Liste({ children, label, vers = 0 }: { /** Hauteur d'une ligne. */ pas?: string; children: ReactNode; label: string; vers?: number }) {
  const ref = useRef<HTMLOListElement>(null);
  const [suite, setSuite] = useState({ haut: false, bas: false });
  function compter() {
    const l = ref.current;
    if (l) setSuite({ haut: l.scrollTop > 4, bas: l.scrollHeight - l.scrollTop - l.clientHeight > 4 });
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
    <ol ref={ref} aria-label={label} tabIndex={suite.haut || suite.bas ? 0 : undefined} onScroll={compter} data-haut={suite.haut} data-bas={suite.bas} className="liste relative max-h-full min-h-0 w-full snap-y overflow-y-auto overscroll-contain text-left [&>li]:snap-start [scrollbar-width:none]">
      {children}
    </ol>
  );
}

export const PAS_RANG = "var(--rang, 52px)";

/** Une ligne du classement : place, pastille, nom, points. */
export function Rang({ place, j, nom, points, moi = false, retard }: { place: number; j: number; nom: string; points: number; moi?: boolean; retard?: number }) {
  return (
    <motion.li layout="position" transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }} className="filet h-[var(--rang,52px)]">
      <span style={retard === undefined ? undefined : ({ "--retard": `${retard}ms` } as CSSProperties)} className={`${retard === undefined ? "" : "monte"} flex h-full items-center gap-[0.7em] ${moi ? "font-bold" : ""}`}>
        <span className="chiffres w-[1.25em] shrink-0 text-brume">{place}</span>
        <Pastille j={j} taille={1.9} />
        <span className={`min-w-0 flex-1 truncate ${nom.length > 22 ? "text-[0.88em]" : ""}`}>{nom}</span>
        <span className="chiffres text-[1.2em]">{points}</span>
      </span>
    </motion.li>
  );
}

/** Une ligne de gain, sur papier. */
export const Gain = ({ nom, points, retard }: { nom: string; points: number; retard: number }) => (
  <li className="monte flex items-center justify-between gap-[0.6em] papier rounded-moyen px-[1em] py-[0.6em]" style={{ "--retard": `${retard}ms` } as CSSProperties}>
    <span className="font-semibold leading-[1.2]">{nom}</span>
    <span className="chiffres text-[2em]">+{points}</span>
  </li>
);

/** On écrit sur une lettre. `code` : lettres capitales, sans correction automatique. */
export function Champ({ id, aide, valeur, onChange, erreur, code = 0 }: { id: string; aide: string; valeur: string; onChange: (v: string) => void; erreur: boolean; code?: number }) {
  const champ = useRef<HTMLInputElement>(null);
  // Une réponse refusée ramène au champ, clavier ouvert.
  useEffect(() => {
    if (erreur) champ.current?.focus();
  }, [erreur]);
  return (
    <div className="papier rounded-carte px-[24px] py-[14px]">
      <input
        ref={champ}
        id={id}
        name={code ? "code" : "prenom"}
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
        className={`titre w-full bg-transparent py-[0.1em] text-encre caret-cire outline-none ${code ? "tracking-[0.12em]" : ""}`}
        style={{ fontSize: valeur.length > 20 ? "1.1em" : "1.8em" }}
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
  // Ouverte au doigt, elle rend le focus sans contour ; ouverte au clavier, avec.
  const retour: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible: avant?.matches(":focus-visible") ?? false };
  feuille?.focus({ preventScroll: true });
  return () => {
    const ici = document.activeElement;
    if (!ici || ici === document.body || feuille?.contains(ici)) avant?.focus?.(retour);
  };
}
