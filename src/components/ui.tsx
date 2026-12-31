"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { attendus, ontRepondu, reste, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Cachet } from "./Cachet";
import type { Main } from "@/lib/regles";
import { CachetPose } from "./cire";
import { Timbre } from "./Timbre";

export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Un prénom claque en affiche ; à rallonge, il baisse d'un cran puis passe à la ligne. Jamais coupé. */
export const corps = (nom: string) => (nom.length > 12 ? "consigne" : "affiche");

/** Chiffres seuls. Les 5 dernières secondes, il double et bat. `taille` en em. */
export function Chrono({ taille = 2.8, className = "" }: { taille?: number; className?: string }) {
  const s = reste(usePartie());
  if (s === null) return null;
  return <Chiffres s={s} taille={taille} className={className} />;
}
const Chiffres = ({ s, taille, className = "" }: { s: number; taille: number; className?: string }) => (
  <span className={`chiffres inline-block ${s <= 5 ? "bat" : ""} ${className}`} style={{ fontSize: `${s <= 5 ? taille * 2 : taille}em` }} role="timer">{s <= 5 ? s : minutes(s)}</span>
);
/** Le chrono au centre de l'écran : sa place est réservée, il double sans rien pousser. */
export const GrandChrono = ({ s, taille = 4.5 }: { s?: number; taille?: number }) => (
  <p className="grid shrink-0 place-items-center" style={{ height: `${taille * 1.9}em` }}>{s === undefined ? <Chrono taille={taille} /> : <Chiffres s={s} taille={taille} />}</p>
);

/** Gabarit de tous les écrans : le timbre du jeu et le chrono en haut, la question au milieu, l'action en bas. */
export function Ecran({ children, action, titre, sansChrono = false }: { children: ReactNode; action?: ReactNode; titre?: string; sansChrono?: boolean }) {
  const p = usePartie();
  const { phase, vrai } = p;
  return (
    <section className="flex h-full min-h-0 flex-col px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))]">
      {/* À droite, la place des boutons posés par Telephone. */}
      <header className={`flex h-[64px] shrink-0 items-center gap-[10px] ${vrai ? "pr-[96px]" : "pr-[52px]"}`}>
        <span className="w-[33px] shrink-0 [&>svg]:h-auto [&>svg]:w-full"><Timbre motif={phase.motif} /></span>
        <span className="titre min-w-0 flex-1 text-[1.1em] text-brume">{titre ?? phase.chapitre}</span>
        {!sansChrono && reste(p) !== null && <span className="relative h-full w-[4.5em] shrink-0"><Chrono className="absolute right-0 top-[7px] origin-top-right" /></span>}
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

const BOUTON = "touche min-h-[56px] w-full rounded-lettre px-[0.8em] py-[0.5em] font-semibold leading-[1.2] text-papier";

/** L'action de l'écran, d'une touche : une seule par écran, et jamais à côté d'un sceau. */
export function Bouton({ children, onClick, type = "button", disabled }: { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean }) {
  return <button type={type} onClick={onClick} disabled={disabled} className={`${BOUTON} bg-cire-sombre disabled:bg-nuit-haute disabled:text-brume`}>{children}</button>;
}

/** Bouton secondaire : un simple contour. */
export const Second = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className={`${BOUTON} border-2 border-trait-nuit disabled:border-nuit-haute disabled:text-brume`}>{children}</button>
);

/** Le sceau : 96 px de cire, son libellé dessous. Une seule décision à prendre sur l'écran. */
export function Sceller({ children, onScelle, muet }: { children: ReactNode; onScelle: () => void; muet?: boolean }) {
  return (
    <Cachet onScelle={onScelle} muet={muet} className="sceau-seul w-full">
      <span className="flex flex-col items-center gap-[0.25em]">
        <CachetPose taille={96} />
        <span className="libelle font-semibold leading-[1.2]">{children}</span>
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

/** Deux lettres à cacheter, strictement identiques de loin : seuls le mot et le dessin changent. */
export function Tuiles({ choix, onChoix, hauteur = "9em" }: { choix: { valeur: string; mot: string; main?: Main }[]; onChoix: (v: string) => void; hauteur?: string }) {
  return (
    <div className="flex gap-[16px]">
      {choix.map((c) => (
        <Cachet key={c.valeur} className="min-w-0 flex-1" onScelle={() => onChoix(c.valeur)}>
          <span className="relative flex flex-col items-start justify-end gap-[0.4em] rounded-lettre bg-papier p-[0.7em] text-left" style={{ height: hauteur }}>
            <span className="avion absolute inset-x-0 top-0 h-[0.4em]" />
            {c.main && <Picto main={c.main} className="h-[2.4em] w-[2.4em]" />}
            <span className="consigne">{c.mot}</span>
          </span>
        </Cachet>
      ))}
    </div>
  );
}

/** Une lettre par ligne, à cacheter. */
export const Pli = ({ children, onScelle }: { children: ReactNode; onScelle: () => void }) => (
  <Cachet className="w-full" onScelle={onScelle}>
    <span className="relative flex min-h-[64px] items-center rounded-lettre bg-papier py-[0.4em] pl-[1.1em] pr-[0.7em] text-left font-semibold leading-[1.2]">
      <span className="avion absolute inset-y-0 left-0 w-[0.4em]" />
      {children}
    </span>
  </Cachet>
);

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
      <ul className="grid w-full max-w-[17em] grid-cols-8 gap-[0.25em]">
        {table.map((j) => (
          <li key={j} aria-label={`${p.joueurs[j]} : ${faits[j] ? "a répondu" : "réfléchit"}`} className={`relative grid aspect-[3/4] place-items-center ${faits[j] ? "bg-papier text-encre" : "bg-nuit-haute text-brume"}`}>
            <span className="titre text-[1em]">{initiales(p.joueurs[j])}</span>
            {faits[j] && (
              <svg viewBox="0 0 40 53" className="oblitere absolute inset-0 h-full w-full" fill="none" stroke="var(--color-encre-douce)" strokeWidth="2.5" aria-hidden>
                <circle cx="30" cy="40" r="13" />
                <path d="M-2 34q5-4 10 0t10 0M-2 40q5-4 10 0t10 0M-2 46q5-4 10 0t10 0" />
              </svg>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-[0.7em] text-brume" role="status">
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
      <p className="flex h-[1.7em] shrink-0 items-center gap-[0.4em] text-brume" aria-hidden>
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

/** Une ligne du classement : place, nom, points. Le premier a un filet d'or, la mienne est en gras. */
export function Rang({ place, nom, points, moi = false, retard }: { place: number; nom: string; points: number; moi?: boolean; retard?: number }) {
  return (
    <motion.li layout="position" transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }} className="h-[2.3em]">
      <span style={retard === undefined ? undefined : ({ "--retard": `${retard}ms` } as CSSProperties)} className={`${retard === undefined ? "" : "monte"} flex h-full items-center gap-[0.5em] border-b-2 ${place === 1 ? "border-or" : "border-transparent"} ${moi ? "font-bold" : ""}`}>
        <span className="w-[1.4em] shrink-0 tabular-nums text-brume">{place}</span>
        <span className="min-w-0 flex-1 truncate">{nom}</span>
        <span className="chiffres text-[2em]">{points}</span>
      </span>
    </motion.li>
  );
}

/** Une ligne de gain, sur papier. */
export const Gain = ({ nom, points, retard }: { nom: string; points: number; retard: number }) => (
  <li className="monte flex items-center justify-between gap-[0.6em] rounded-lettre bg-papier px-[0.8em] py-[0.4em] text-encre" style={{ "--retard": `${retard}ms` } as CSSProperties}>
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
    <div className="relative rounded-lettre bg-papier px-[0.8em] pb-[0.8em] pt-[0.9em]">
      <span className="avion absolute inset-x-0 top-0 h-[0.4em]" />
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
        className={`titre w-full border-b-2 border-encre-douce bg-transparent py-[0.1em] text-encre caret-encre outline-none focus:border-encre ${code ? "tracking-[0.12em]" : ""}`}
        style={{ fontSize: valeur.length > 20 ? "1em" : "2em" }}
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
