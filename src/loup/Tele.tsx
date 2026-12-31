"use client";

import { Attente } from "@/components/ui";
import { estLoup, PERSONNAGES } from "@/lib/loup";
import { reste, usePartie } from "@/lib/partie";
import { NOCTURNES, PHRASES } from "@/lib/village";
import { Carte } from "./Carte";
import { CarteTv, DebatTv, Dit, Ecriteau } from "./ecrans";
import { annonceDe, annoncerReserve, CAMPS, enumerer, verdictDe } from "./Telephone";
import { Village } from "./Village";

const Grand = ({ children }: { children: string }) => <Ecriteau jour><h1 className={`titre clac pt-[0.4em] ${children.length > 34 ? "text-[3em]" : "text-[4em]"}`}>{children}</h1></Ecriteau>;

/** La TV, maître du jeu. Un seul décor du début à la fin : la lune avance, les fenêtres s'éteignent, l'aube monte. */
export function LoupTv() {
  const p = usePartie();
  const v = p.vrai!;
  const l = v.vue.loup!;
  const s = reste(p) ?? 0;
  const jeu = p.joueurs.map((_, j) => j).filter((j) => l.dansLeJeu[j]);
  const vivants = jeu.map((j) => l.vivants[j]);
  const jour = l.phase === "aube" || !(l.phase === "distribution" || NOCTURNES.includes(l.phase));
  const heure = (v.vue.pause ?? v.maintenant()) - v.vue.debut;
  const dit = PHRASES[(l.dits.filter((d) => d.a <= heure + 150).at(-1) ?? l.dits[0])?.id]?.texte ?? "";
  const { liste, fourchette } = annoncerReserve(l.reglages);
  return (
    <div className="relative h-full overflow-hidden bg-noirceur text-[40px]">
      <Village largeur={1920} hauteur={1080} u={64} sommet={660} vivants={vivants} lune={l.lune} jour={jour} />
      {l.phase === "distribution" && (
        <>
          <Ecriteau>
            <h1 className="titre text-[2.6em]">{dit}</h1>
            <p className="mt-[0.6em] max-w-[34em] text-[1.1em] leading-[1.3] text-brouillard">{liste}. {fourchette}</p>
          </Ecriteau>
          <div className="absolute bottom-[5%] left-[5%] text-[1.15em]"><Attente phase="lg-jour" verbe="ont vu leur carte" /></div>
        </>
      )}
      {["tombee", "appel", "repos", "aube"].includes(l.phase) && <Dit>{dit}</Dit>}
      {l.phase === "annonce" && (
        <>
          <Grand>{annonceDe(l, p.joueurs)}</Grand>
          {l.annonces.some((j) => l.cartes[j]) && <div key={l.n} className="absolute bottom-[5%] right-[5%] flex gap-[1em]">{l.annonces.map((j) => l.cartes[j] && <CarteTv key={j} qui={l.cartes[j]!} />)}</div>}
          <Dit etroit>{dit}</Dit>
        </>
      )}
      {l.phase === "tir" && <><Grand>{heure < l.action ? "C'était le Chasseur." : "Le Chasseur vise…"}</Grand>{heure >= l.action ? <div className="absolute bottom-[9%] left-[5%]"><span className={`chiffres ${s <= 5 ? "bat" : ""}`} style={{ fontSize: "6em" }} role="timer">{s}</span></div> : <Dit>{dit}</Dit>}</>}
      {l.phase === "relire" && <><Grand>Relisez votre carte.</Grand><Dit>{dit}</Dit></>}
      {l.phase === "debat" && <div className="absolute inset-0"><DebatTv joueurs={jeu.map((j) => p.joueurs[j])} vivants={vivants} s={s} dit={dit} /></div>}
      {l.phase === "vote" && <><Grand>À trois, désignez votre coupable.</Grand><Dit>{dit}</Dit></>}
      {l.phase === "designation" && <Grand>Le village délibère.</Grand>}
      {l.phase === "verdict" && <Grand>{verdictDe(l, p.joueurs)}</Grand>}
      {l.phase === "fin" && (
        <div className="absolute inset-0 flex flex-col bg-noirceur px-[5%] py-[3.5%]">
          <h1 className="titre text-[2.6em]">{CAMPS[l.gagnant ?? "personne"]}</h1>
          <p className="mt-[0.2em] text-[1.1em] text-brouillard">{dit}</p>
          <ul className="mt-[0.6em] grid flex-1 grid-cols-8 content-start gap-x-[0.5em] gap-y-[0.5em]">
            {jeu.map((j) => l.cartes[j] && (
              <li key={j} className={`monte w-[4.3em] ${l.vivants[j] ? "" : "opacity-60"}`}>
                <Carte qui={l.cartes[j]!} visible />
                <p className={`mt-[0.2em] truncate font-semibold ${estLoup(l.cartes[j]!) ? "text-sang" : ""}`} aria-label={`${p.joueurs[j]} : ${PERSONNAGES[l.cartes[j]!].nom}`}>{p.joueurs[j]}</p>
              </li>
            ))}
          </ul>
          {l.ecartees.length > 0 && <p className="text-[1.1em]">Cartes écartées : {enumerer(l.ecartees)}.</p>}
        </div>
      )}
      {v.vue.pause !== null && <div className="clac absolute inset-0 flex flex-col justify-center gap-[0.6em] bg-noirceur px-[5%]"><h1 className="titre text-[4.8em]">Pause.</h1><p className="text-[1.2em] text-brouillard">Gardez vos cartes pour vous.</p></div>}
    </div>
  );
}
