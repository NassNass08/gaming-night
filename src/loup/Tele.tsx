"use client";

import { Pastille } from "@/components/Pastille";
import { Attente } from "@/components/ui";
import { estLoup, PERSONNAGES } from "@/lib/loup";
import { reste, usePartie } from "@/lib/partie";
import { NOCTURNES, PHRASES } from "@/lib/village";
import { Carte, Encres, Portrait } from "./Carte";
import { DebatTv, Deces, Dit, SceneTv } from "./ecrans";
import { annonceDe, annoncerReserve, CAMPS, enumerer, verdictDe } from "./Telephone";

/** La TV, maître du jeu. Un seul décor du début à la fin : la lune avance, les fenêtres s'éteignent, l'aube monte. */
export function LoupTv() {
  const p = usePartie();
  const v = p.vrai!;
  const l = v.vue.loup!;
  const s = reste(p) ?? 0;
  const jeu = p.joueurs.map((_, j) => j).filter((j) => l.dansLeJeu[j]);
  const vivants = jeu.map((j) => l.vivants[j]);
  const jour = l.phase === "aube" || !(l.phase === "distribution" || l.phase === "fin" || NOCTURNES.includes(l.phase));
  const heure = (v.vue.pause ?? v.maintenant()) - v.vue.debut;
  const dit = PHRASES[(l.dits.filter((d) => d.a <= heure + 150).at(-1) ?? l.dits[0])?.id]?.texte ?? "";
  const { liste, fourchette } = annoncerReserve(l.reglages);
  if (v.vue.pause !== null) {
    return <SceneTv vivants={vivants} lune={l.lune}><div className="clac"><h1 className="titre text-[4.8em]">Pause.</h1><p className="mt-[0.2em] text-[1.2em] text-brume">Gardez vos cartes pour vous.</p></div></SceneTv>;
  }
  if (l.phase === "debat") return <DebatTv joueurs={jeu.map((j) => p.joueurs[j])} sieges={jeu} vivants={vivants} s={s} dit={dit} />;
  if (l.phase === "fin") {
    return (
      <div className="flex h-full flex-col px-[96px] py-[66px] text-[40px]">
        <Encres />
          <h1 className="titre text-[2.6em]">{CAMPS[l.gagnant ?? "personne"]}</h1>
          <p className="mt-[0.2em] text-[1.1em] text-brume">{dit}</p>
          <ul className="mt-[0.7em] grid flex-1 grid-cols-8 content-center gap-x-[0.7em] gap-y-[0.5em]">
            {jeu.map((j) => l.cartes[j] && (
              <li key={j} className={`monte w-[4.5em] ${l.vivants[j] ? "" : "opacity-60"}`} aria-label={`${p.joueurs[j]} : ${PERSONNAGES[l.cartes[j]!].nom}`}>
                <Carte qui={l.cartes[j]!} visible publique />
                <p className={`mt-[0.25em] flex items-center gap-[0.3em] font-semibold ${estLoup(l.cartes[j]!) ? "text-sang" : ""}`}><Pastille j={j} taille={0.95} /><span className="min-w-0 truncate text-[0.9em]">{p.joueurs[j]}</span></p>
              </li>
            ))}
          </ul>
          {l.couple.length > 0 && <p className="text-[0.9em] text-brume">Les amoureux : {l.couple.map((j) => p.joueurs[j]).join(" et ")}.</p>}
          {l.ecartees.length > 0 && <p className="text-[0.9em] text-brume">Cartes écartées : {enumerer(l.ecartees)}.</p>}
      </div>
    );
  }
  const chrono = <span className={`chiffres ml-auto text-[7.1em] ${s <= 5 ? "bat" : ""}`} role="timer">{s}</span>;
  return (
    <SceneTv vivants={vivants} lune={l.lune} jour={jour} haut={l.phase === "tir" && heure >= l.action ? chrono : l.phase === "distribution" ? <Dit>{dit}</Dit> : undefined}>
      {l.phase === "distribution" && (
        <div className="w-full space-y-[0.7em] [&_ul]:max-w-none">
          <p className="max-w-[40em] leading-[1.3] text-brume">{liste}. {fourchette}</p>
          <Attente phase="lg-jour" verbe="ont vu leur carte" />
        </div>
      )}
      {l.phase === "appel" && l.appel && <Portrait qui={l.appel} className="clac h-[6em] w-[6em] shrink-0" />}
      {["tombee", "appel", "repos", "amoureux", "aube"].includes(l.phase) && <Dit>{dit}</Dit>}
      {l.phase === "annonce" && <Deces key={l.n} morts={l.annonces} cartes={l.annonces.map((j) => l.cartes[j])} titre={annonceDe(l, p.joueurs)} dit={dit} />}
      {l.phase === "tir" && (heure < l.action ? <Deces morts={[]} cartes={[]} titre="C'était le Chasseur." dit={dit} /> : <Dit>Le Chasseur vise…</Dit>)}
      {l.phase === "relire" && <Deces morts={[]} cartes={[]} titre="Relisez votre carte." dit={dit} />}
      {l.phase === "vote" && <Deces morts={[]} cartes={[]} titre="À trois, désignez votre coupable." dit={dit} />}
      {l.phase === "designation" && <Dit>Le village délibère.</Dit>}
      {l.phase === "verdict" && <Deces morts={l.elu === null ? [] : [l.elu]} cartes={[]} titre={verdictDe(l, p.joueurs)} dit={dit} />}
    </SceneTv>
  );
}
