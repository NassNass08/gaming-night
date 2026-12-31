"use client";

import { useState, type CSSProperties } from "react";
import { Jeton } from "@/components/Jeton";
import { Pastille } from "@/components/Pastille";
import { Sceau } from "@/components/Sceau";
import { usePartie, type Duel } from "@/lib/partie";
import { resultatPari, type Main } from "@/lib/regles";

export type Camp = { j: number; nom: string; main: Main };

export const MOTS: Record<Main, string> = { partage: "Partage", vol: "Vol" };

function verdict(haut: Camp, bas: Camp, aMoi: boolean, cagnotte: number): [string, string] {
  const issue = resultatPari(haut.main, bas.main);
  const moitie = `${cagnotte / 2} point${cagnotte > 2 ? "s" : ""} chacun.`;
  if (issue === "partage") return aMoi ? ["Parole tenue", moitie] : ["Ils ont partagé", moitie];
  if (issue === "deux-vols") return ["Personne ne gagne", aMoi ? "Vous vous êtes bien trouvés." : "Deux voleurs, zéro point."];
  const [voleur, vole] = haut.main === "vol" ? [haut, bas] : [bas, haut];
  if (!aMoi) return ["Trahison !", `${voleur.nom} prend tout à ${vole.nom}.`];
  return voleur === bas ? ["Tu as tout raflé", `${vole.nom} s'en souviendra.`] : ["Tu t'es fait voler", `${voleur.nom} garde tout.`];
}

const Qui = ({ camp }: { camp: Camp }) => (
  <span className="flex items-center gap-[0.6em] font-semibold leading-[1.15]"><Pastille j={camp.j} taille={2} /><span className={camp.nom.length > 22 ? "text-[0.9em]" : ""}>{camp.nom}</span></span>
);

/** Une lettre : son dos cacheté, puis le choix qu'elle cachait. Même papier pour les deux choix, l'interface ne juge pas. */
function Pli({ camp, position, tv }: { camp: Camp; position: "haut" | "bas"; tv: boolean }) {
  return (
    <div className={`rev-pli rev-${position} min-h-0 flex-1 ${tv ? "" : "max-h-[11em]"}`}>
      <div className="rev-bascule h-full">
        <div className="rev-face h-full">
          <div className="papier flex flex-col justify-between rounded-carte px-[1.4em] py-[1.2em]">
            <Qui camp={camp} />
            <span className={`titre ${tv ? "text-[4.4em]" : "text-[3.2em]"}`}>{MOTS[camp.main]}</span>
          </div>
          <div className="rev-dos papier rounded-carte px-[1.4em] py-[1.2em]">
            <Qui camp={camp} />
            <span className="absolute left-1/2 top-1/2 h-[7em] w-[7em] -translate-x-1/2 -translate-y-1/2"><Sceau /></span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** L'or, en marge droite, porté par une boîte haute comme la scène : 27 % de décalage = le centre d'une lettre. */
const Piece = ({ classe, vers, taille, tv = false, children }: { classe: string; vers?: "haut" | "bas"; taille: number; tv?: boolean; children: string | number }) => (
  <span className={`${classe} pointer-events-none absolute flex items-center justify-center ${tv ? "inset-0" : "inset-y-0 right-[1.1em] w-[5.8em]"}`} style={{ "--mx": !tv ? 0 : vers === "haut" ? "-6%" : "45%", "--my": tv ? "-40%" : vers === "haut" ? "-27%" : "27%" } as CSSProperties}>
    <Jeton taille={taille}>{children}</Jeton>
  </span>
);

function Cagnotte({ haut, bas, valeur, tv }: { haut: Main; bas: Main; valeur: number; tv: boolean }) {
  const issue = resultatPari(haut, bas);
  if (issue === "deux-vols") return <Piece tv={tv} classe="rev-perdue" taille={5.8}>{valeur}</Piece>;
  if (issue === "un-vol") return <Piece tv={tv} classe="rev-roule" vers={haut === "vol" ? "haut" : "bas"} taille={5.8}>{`+${valeur}`}</Piece>;
  // Deux jetons de la moitié, cachés sous l'entier, roulent chacun de leur côté.
  return (
    <>
      <Piece tv={tv} classe="rev-roule" vers="haut" taille={4.5}>{`+${valeur / 2}`}</Piece>
      <Piece tv={tv} classe="rev-roule" vers="bas" taille={4.5}>{`+${valeur / 2}`}</Piece>
      <Piece tv={tv} classe="rev-entiere" taille={5.8}>{valeur}</Piece>
    </>
  );
}

/**
 * Révélation d'une paire, en 2,8 s : les lettres basculent, silence, la première s'ouvre, silence,
 * la seconde s'ouvre et l'or roule vers qui le mérite. Tout est en em : le même composant sert au téléphone et à la TV.
 */
export function Revelation({ haut, bas, cagnotte, aMoi = false, note, avance = 0, attente = false, tv = false }: { /** Les deux lettres côte à côte. */ tv?: boolean; haut: Camp; bas: Camp; cagnotte: number; aMoi?: boolean; note?: string; /** Millisecondes déjà écoulées : un téléphone en retard rejoint les autres. */ avance?: number; /** Cachets encore fermés, résultat inconnu. */ attente?: boolean }) {
  const [titre, suite] = verdict(haut, bas, aMoi, cagnotte);
  return (
    <div className={`flex h-full min-h-0 flex-col pb-[8%] ${attente ? "rev-attente" : ""}`} style={{ "--avance": `${avance}ms` } as CSSProperties}>
      <div className="relative grid min-h-[7em] flex-1 place-items-center text-center">
        <p className="affiche rev-suspense [grid-area:1/1]">{aMoi ? "Vos lettres s'ouvrent" : "Les lettres s'ouvrent"}</p>
        {!attente && <div className="rev-verdict [grid-area:1/1]" role="status">
          <p className="affiche">{titre}</p>
          <p className="pt-[0.4em] text-[1.06em] leading-[1.25] text-brume">{note ?? suite}</p>
        </div>}
      </div>
      <div className={`relative flex min-h-0 flex-[2.6] ${tv ? "gap-[1.6em]" : "flex-col gap-[1em]"}`}>
        <span className="halo absolute inset-[3em_-4em]" aria-hidden />
        <Pli camp={haut} position="haut" tv={tv} />
        <Pli camp={bas} position="bas" tv={tv} />
        <div className={`absolute inset-x-0 top-0 ${tv ? "h-full" : "h-[min(100%,23em)]"}`}>{attente ? <Piece tv={tv} classe="" taille={5.8}>{cagnotte}</Piece> : <Cagnotte haut={haut.main} bas={bas.main} valeur={cagnotte} tv={tv} />}</div>
      </div>
    </div>
  );
}

/** Le duel annoncé par le serveur, joué à la même seconde sur tous les écrans. Mon camp est toujours en bas. */
export function DuelSynchrone({ duel, moi, ...reste }: { duel: Duel; moi: number | null; cagnotte: number; note?: string; tv?: boolean }) {
  return <Calee key={`${duel.rang}-${duel.mains ? "ouvert" : "ferme"}`} duel={duel} moi={moi} {...reste} />;
}

function Calee({ duel, moi, ...reste }: { duel: Duel; moi: number | null; cagnotte: number; note?: string; tv?: boolean }) {
  const p = usePartie();
  // Un léger retard garde son suspense ; après un rechargement, on montre où en sont les autres.
  const [avance] = useState(() => {
    if (!p.vrai || !duel.mains) return 0;
    const ecoule = Math.max(0, p.vrai.maintenant() - p.vrai.vue.debut);
    return ecoule < 2800 ? Math.min(ecoule, 1300) : ecoule;
  });
  const aMoi = moi !== null && duel.paire.includes(moi);
  const camps = duel.paire.map((j, i) => ({ j, nom: aMoi && j === moi ? "Toi" : p.joueurs[j], main: duel.mains?.[i] ?? ("partage" as const) }));
  if (aMoi && duel.paire[0] === moi) camps.reverse();
  return <Revelation haut={camps[0]} bas={camps[1]} aMoi={aMoi} avance={avance} attente={!duel.mains} {...reste} />;
}
