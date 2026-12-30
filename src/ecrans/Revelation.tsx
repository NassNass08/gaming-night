"use client";

import { useState, type CSSProperties } from "react";
import { CachetPose } from "@/components/cire";
import { Obliteration, TimbreValeur } from "@/components/Timbre";
import { Picto } from "@/components/ui";
import { usePartie, type Duel } from "@/lib/partie";
import { gains, resultatPari, type Main } from "@/lib/regles";

export type Camp = { nom: string; main: Main };

const MOTS: Record<Main, string> = { partage: "Partage", vol: "Vol" };

function verdict(haut: Camp, bas: Camp, aMoi: boolean): string {
  const issue = resultatPari(haut.main, bas.main);
  if (issue === "partage") return aMoi ? "Promesse tenue." : "Ils ont partagé.";
  if (issue === "deux-vols") return aMoi ? "Deux voleurs, zéro point." : "Deux vols, zéro point.";
  if (!aMoi) return "Trahison !";
  return bas.main === "vol" ? "Tu as tout raflé." : "Tu t'es fait voler.";
}

/** Une lettre : son adresse, puis son dos cacheté, puis le choix qu'elle cachait. */
function Pli({ camp, position }: { camp: Camp; position: "haut" | "bas" }) {
  const eclat = (ex: number, ey: number, er: number) => ({ "--ex": `${ex}px`, "--ey": `${ey}px`, "--er": `${er}deg` }) as CSSProperties;
  return (
    <div className={`${position === "haut" ? "rev-haut" : "rev-bas"} relative h-full w-full`}>
      <div className="rev-face absolute inset-0 flex flex-col justify-center gap-[0.6em] rounded-lettre bg-papier pl-[1em]">
        <span className="avion absolute inset-x-0 top-0 h-[0.4em]" />
        {["w-[45%]", "w-[52%]", "w-[30%]"].map((l) => <span key={l} className={`${l} h-[0.3em] bg-papier-ombre`} />)}
      </div>
      <div className="rev-dos absolute inset-0">
        {/* Le dos, identique pour tous. */}
        <div className="rev-cachetee absolute inset-0 overflow-hidden rounded-lettre bg-papier">
          <svg viewBox="0 0 300 130" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            <path d="M0 0 150 78 300 0Z" fill="var(--color-papier-ombre)" />
          </svg>
          <span className="absolute left-1/2 top-1/2 h-[4.4em] w-[4.4em] -translate-x-1/2 -translate-y-1/2 [&>svg]:h-full [&>svg]:w-full">
            <CachetPose />
          </span>
        </div>
        {/* Ouverte : même papier pour les deux choix, l'interface ne juge pas. */}
        <div className="rev-ouverte absolute inset-0 flex items-center gap-[0.4em] rounded-lettre bg-papier px-[0.7em] text-encre">
          <Picto main={camp.main} className="h-[2em] w-[2em] shrink-0" />
          <span className="affiche">{MOTS[camp.main]}</span>
        </div>
        <span className="absolute left-1/2 top-1/2 h-[4.4em] w-[4.4em] -translate-x-1/2 -translate-y-1/2">
          <span className="rev-eclat absolute inset-0 opacity-0 [&>svg]:h-full [&>svg]:w-full" style={eclat(-90, 34, -55)}>
            <CachetPose moitie="gauche" />
          </span>
          <span className="rev-eclat absolute inset-0 opacity-0 [&>svg]:h-full [&>svg]:w-full" style={eclat(90, 30, 60)}>
            <CachetPose moitie="droite" />
          </span>
        </span>
      </div>
    </div>
  );
}

/** Un timbre en marge droite, porté par une boîte haute comme la scène : 27 % de décalage = le centre d'un pli. */
function Jeton({ classe, vers, tourne, ...timbre }: { classe: string; vers?: "haut" | "bas"; tourne?: string; valeur: number; or: boolean }) {
  return (
    <span className={`${classe} absolute inset-y-0 right-[0.2em] flex w-[3.2em] items-center [&>svg]:h-auto [&>svg]:w-full`} style={{ "--my": vers === "haut" ? "-27%" : "27%", "--mr": tourne } as CSSProperties}>
      <TimbreValeur {...timbre} />
    </span>
  );
}

function Cagnotte({ haut, bas, valeur, or }: { haut: Main; bas: Main; valeur: number; or: boolean }) {
  const issue = resultatPari(haut, bas);
  if (issue === "deux-vols") return <Jeton classe="rev-perdue" valeur={valeur} or={or} />;
  if (issue === "un-vol") return <Jeton classe="rev-moitie" vers={haut === "vol" ? "haut" : "bas"} tourne="7deg" valeur={valeur} or={or} />;
  // Deux timbres de la moitié, cachés sous l'entier, partent chacun de leur côté.
  return (
    <>
      <Jeton classe="rev-moitie" vers="haut" tourne="7deg" valeur={valeur / 2} or={or} />
      <Jeton classe="rev-moitie" vers="bas" tourne="-6deg" valeur={valeur / 2} or={or} />
      <Jeton classe="rev-entiere" valeur={valeur} or={or} />
    </>
  );
}

function Etiquette({ camp, gain }: { camp: Camp; gain: number }) {
  return (
    <p className="flex items-baseline justify-between gap-[0.6em]">
      <span className="min-w-0 font-semibold leading-[1.2]">{camp.nom}</span>
      <span className="rev-verdict chiffres shrink-0 text-[2em]">{gain > 0 ? `+${gain}` : "0"}</span>
    </p>
  );
}

/**
 * Révélation d'une paire, en 2,8 s : les lettres se retournent, silence, la première s'ouvre, silence,
 * la seconde s'ouvre, la cagnotte va à qui elle doit aller et le résultat s'oblitère. Tout est en em : le même composant sert au téléphone et à la TV.
 */
export function Revelation({ haut, bas, cagnotte, aMoi = false, or = false, note, avance = 0, attente = false }: { haut: Camp; bas: Camp; cagnotte: number; aMoi?: boolean; or?: boolean; note?: string; /** Millisecondes déjà écoulées : un téléphone en retard rejoint les autres. */ avance?: number; /** Cachets encore fermés, résultat inconnu. */ attente?: boolean }) {
  const [gHaut, gBas] = gains(haut.main, bas.main, cagnotte);
  return (
    <div className={`flex h-full min-h-0 flex-col gap-[0.5em] ${attente ? "rev-attente" : ""}`} style={{ "--avance": `${avance}ms` } as CSSProperties}>
      <div className="relative grid min-h-[4.2em] place-items-center text-center">
        <p className="consigne rev-suspense [grid-area:1/1]">{aMoi ? "Vos lettres s'ouvrent…" : "Les lettres s'ouvrent…"}</p>
        {!attente && <div className="rev-verdict [grid-area:1/1]" role="status">
          <p className="consigne">{verdict(haut, bas, aMoi)}</p>
          {note && <p className="mt-[0.2em] text-brume">{note}</p>}
        </div>}
      </div>
      <Etiquette camp={haut} gain={gHaut} />
      <div className="relative flex min-h-0 flex-1 flex-col justify-between">
        <div className="h-[46%]"><Pli camp={haut} position="haut" /></div>
        <div className="h-[46%]"><Pli camp={bas} position="bas" /></div>
        {attente ? <Jeton classe="" valeur={cagnotte} or={or} /> : <Cagnotte haut={haut.main} bas={bas.main} valeur={cagnotte} or={or} />}
        {!attente && <span className="absolute left-[34%] top-1/2 -translate-y-1/2 -rotate-6 text-trait-nuit"><span className="rev-verdict block w-[8em] [&>svg]:h-auto [&>svg]:w-full"><Obliteration /></span></span>}
      </div>
      <Etiquette camp={bas} gain={gBas} />
    </div>
  );
}

/** Le duel annoncé par le serveur, joué à la même seconde sur tous les écrans. Mon camp est toujours en bas. */
export function DuelSynchrone({ duel, moi, ...reste }: { duel: Duel; moi: number | null; cagnotte: number; or?: boolean; note?: string }) {
  return <Calee key={`${duel.rang}-${duel.mains ? "ouvert" : "ferme"}`} duel={duel} moi={moi} {...reste} />;
}

function Calee({ duel, moi, ...reste }: { duel: Duel; moi: number | null; cagnotte: number; or?: boolean; note?: string }) {
  const p = usePartie();
  // Un léger retard garde son suspense ; après un rechargement, on montre où en sont les autres.
  const [avance] = useState(() => {
    if (!p.vrai || !duel.mains) return 0;
    const ecoule = Math.max(0, p.vrai.maintenant() - p.vrai.vue.debut);
    return ecoule < 2800 ? Math.min(ecoule, 1300) : ecoule;
  });
  const aMoi = moi !== null && duel.paire.includes(moi);
  const camps = duel.paire.map((j, i) => ({ nom: aMoi && j === moi ? "Toi" : p.joueurs[j], main: duel.mains?.[i] ?? ("partage" as const) }));
  if (aMoi && duel.paire[0] === moi) camps.reverse();
  return <Revelation haut={camps[0]} bas={camps[1]} aMoi={aMoi} avance={avance} attente={!duel.mains} {...reste} />;
}
