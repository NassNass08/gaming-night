"use client";

import { useEffect, type ReactNode } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { Obliteration, Timbre, TimbreValeur } from "@/components/Timbre";
import { Attente, Centre, Chrono, GrandChrono, Rang } from "@/components/ui";
import { avecRole, cagnotte, classement, duelEnCours, enPause, paires, pointsFinaux, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { sonEnveloppe } from "@/lib/son";
import { LoupTv } from "@/loup/Tele";
import { Decompte, Voeux } from "./Minuit";
import { Affiche } from "./Affiche";
import { PodiumArrive } from "./Guichet";
import { calendrier, Marches, momentEnCours, Souvenir } from "./Podium";
import { DuelSynchrone } from "./Revelation";
import { annonce, annonceEnCours, presents } from "./Soiree";
import { familleIndice, regleEnCours, suspectEnCours } from "./TrouveLaRegle";

function Cadre({ children, titre, sansChrono = false }: { children: ReactNode; titre?: string; sansChrono?: boolean }) {
  const { phase } = usePartie();
  return (
    <section className="flex h-full flex-col px-[96px] pb-[54px] pt-[54px]">
      <header className="flex h-[2.9em] shrink-0 items-center gap-[0.7em]">
        <span className="w-[2.1em] [&>svg]:h-auto [&>svg]:w-full"><Timbre motif={phase.motif} /></span>
        <span className="titre flex-1 text-[1.4em] text-brume">{titre ?? phase.chapitre}</span>
        {!sansChrono && <span className="relative h-full w-[8em]"><Chrono taille={2.6} className="absolute right-0 top-0 origin-top-right" /></span>}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

/** 96 px, aligné à gauche. `grand` : le seul mot de l'écran. */
const Titre = ({ children, grand = false }: { children: ReactNode; grand?: boolean }) => <h1 className="titre" style={{ fontSize: grand ? "4.8em" : "2.4em" }}>{children}</h1>;
const Aide = ({ children }: { children: ReactNode }) => <p className="text-[1.2em] text-brume">{children}</p>;

function Porte() {
  const p = usePartie();
  if (p.vrai) return <Affiche />;
  const nb = p.phase.id === "salon" ? presents(p.joueurs.length, p.t) : p.phase.id === "prenom" ? 3 : 0;
  return (
    <section className="grid h-full grid-cols-[1fr_1.3fr] items-center gap-[2em] px-[96px]">
      <div>
        <h1 className="titre whitespace-nowrap text-[4.8em]">La Poste<br />de Minuit</h1>
        <p className="mt-[0.8em] text-brume">{nb ? `${nb} au guichet` : "Le guichet ouvre. Prends ton téléphone."}</p>
      </div>
      {nb ? (
        <ul className="min-w-0 columns-2 gap-[1.2em]">
          {p.joueurs.slice(0, nb).map((n) => <li key={n} className="monte truncate py-[0.12em] text-[1.2em] font-semibold">{n}</li>)}
        </ul>
      ) : (
        <div className="relative h-[16em]" aria-hidden>
          <span className="absolute left-[8%] top-1/2 w-[11em] -translate-y-1/2 -rotate-6 [&>svg]:h-auto [&>svg]:w-full"><Timbre motif="minuit" /></span>
          <span className="absolute left-[52%] top-[30%] rotate-[-8deg] text-trait-nuit"><Obliteration taille={250} /></span>
        </div>
      )}
    </section>
  );
}

function Libre() {
  const p = usePartie();
  const rangs = classement(p);
  // 7 lignes au plus par colonne.
  const pas = Math.ceil(rangs.length / Math.ceil(rangs.length / 7));
  return (
    <Cadre sansChrono titre={p.phase.id === "pv-bilan" ? "Partie finie. L'hôte choisit la suite" : p.vrai ? `Temps libre. Pour entrer, code ${p.vrai.vue.code}` : "Temps libre"}>
      <div className="grid flex-1 grid-flow-col auto-cols-fr content-center gap-x-[1.6em] [--rang:2.58em]">
        {Array.from({ length: Math.ceil(rangs.length / pas) }, (_, i) => rangs.slice(i * pas, (i + 1) * pas)).map((col, i) => (
          <ol key={i}>{col.map((r) => <Rang key={r.index} j={r.index} place={r.place} nom={r.nom} points={r.points} />)}</ol>
        ))}
      </div>
    </Cadre>
  );
}

function ToutesLesPaires({ finale }: { finale: boolean }) {
  const p = usePartie();
  const { paires: liste, parieur } = paires(p, finale);
  return (
    <Cadre titre={finale ? "Grande Finale" : `Partage ou Vol, manche ${p.vrai?.vue.manche?.numero ?? 3}`}>
      <ul className="grid flex-1 grid-cols-2 content-center gap-x-[1.6em] gap-y-[0.7em]">
        {liste.map(([a, b], i) => (
          <li key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-[0.6em] border-b-2 border-trait-nuit py-[0.5em]">
            {[a, b].map((j, k) => (
              <span key={j} className={`leading-[1.15] ${k ? "order-3" : ""} ${p.joueurs[j].length > 14 ? "font-semibold" : "titre text-[1.6em]"}`}>{p.joueurs[j]}</span>
            ))}
            <span className="order-2 text-brume">contre</span>
          </li>
        ))}
        {parieur !== null && <li className="flex items-center text-brume">{p.joueurs[parieur]} parie</li>}
      </ul>
    </Cadre>
  );
}

function Duels({ finale }: { finale: boolean }) {
  const p = usePartie();
  const duel = duelEnCours(p, finale, null);
  if (!duel) return null;
  return (
    <Cadre titre={`Duel ${duel.rang + 1} sur ${duel.total}`} sansChrono>
      <div className="mx-auto h-full w-[30em] text-[1.1em]">
        <DuelSynchrone duel={duel} moi={null} cagnotte={cagnotte(p, finale)} />
      </div>
    </Cadre>
  );
}

function PodiumTv() {
  const p = usePartie();
  const rangs = pointsFinaux(p);
  const { suite, retard, podium } = calendrier(rangs);
  return (
    <Cadre titre="Le podium">
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_1.05fr] items-end gap-[2em]">
        <div className="text-[1.25em]"><Marches rangs={rangs} debut={podium} /></div>
        <ol className="grid grid-flow-col auto-cols-fr gap-x-[1em] [--rang:2.3em]" style={{ gridTemplateRows: `repeat(${Math.min(7, suite.length)}, auto)` }}>{suite.map((r, i) => <Rang key={r.index} j={r.index} place={r.place} nom={r.nom} points={r.points} retard={retard(i)} />)}</ol>
      </div>
    </Cadre>
  );
}

function vue(p: ReturnType<typeof usePartie>): ReactNode {
  const id: PhaseId = p.phase.id;
  switch (id) {
    case "accueil": case "prenom": case "salon": return <Porte />;
    case "libre": return <Libre />;
    case "env-arrivee":
      return <Cadre sansChrono><Centre><Enveloppe taille="13em" className="-rotate-3" /><Titre>Une enveloppe vient d&apos;arriver.</Titre><Aide>Tout le monde regarde son téléphone.</Aide></Centre></Cadre>;
    case "env-lettre":
      return <Cadre sansChrono={p.vrai !== undefined}><Centre><Titre>Chacun lit sa lettre.</Titre><div className="text-[1.7em]"><Attente phase={id} verbe="ont fini" /></div></Centre></Cadre>;
    case "env-annonce": {
      const a = annonce(p);
      return <Cadre sansChrono><Centre><Obliteration taille={220} className="oblitere -rotate-6 text-trait-nuit" /><Titre>{a.titre}</Titre><Aide>{a.detail}</Aide></Centre></Cadre>;
    }
    case "pv-rencontre": case "fin-rencontre": return <ToutesLesPaires finale={id === "fin-rencontre"} />;
    case "pv-nego": case "fin-nego":
      return (
        <Cadre sansChrono>
          <div className="flex flex-1 items-center justify-center gap-[3em]">
            <GrandChrono taille={7} />
            <span className="w-[10em] rotate-6 [&>svg]:h-auto [&>svg]:w-full"><TimbreValeur valeur={cagnotte(p, id === "fin-nego")} or={id === "fin-nego"} /></span>
          </div>
          <Titre>Promettez-vous de partager.</Titre>
        </Cadre>
      );
    case "pv-choix": case "fin-choix":
      return <Cadre><Centre><Titre grand>Dos à dos.</Titre><div className="text-[1.7em]"><Attente phase={id} /></div></Centre></Cadre>;
    case "pv-revel": case "fin-revel": return <Duels key={id} finale={id === "fin-revel"} />;
    case "tr-depart":
      return <Cadre><Centre><Aide>Ils sortent de la pièce</Aide>{avecRole(p, "enqueteur").map((j) => <Titre key={j}>{p.joueurs[j]}</Titre>)}</Centre></Cadre>;
    case "tr-secret": return <Cadre><Centre><Titre grand>Chut.</Titre><Aide>Une règle secrète circule.</Aide></Centre></Cadre>;
    case "tr-tour": {
      const s = suspectEnCours(p);
      return <Cadre sansChrono><Centre><Aide>Suspect {s.tour + 1} sur {avecRole(p, "suspect").length}</Aide><Titre grand={p.joueurs[s.joueur].length <= 12}>{p.joueurs[s.joueur]}</Titre><GrandChrono s={s.reste} taille={4} /></Centre></Cadre>;
    }
    case "tr-libre":
      return <Cadre sansChrono><Centre><GrandChrono taille={6} /><p className="flex gap-[0.6em]">{[0, 1, 2].map((i) => <Timbre key={i} motif="regle" taille={90} className={i < p.rates ? "opacity-25" : ""} />)}</p><Aide>{familleIndice(p) ? `Indice : ${familleIndice(p)}` : "Interrogatoire libre"}</Aide></Centre></Cadre>;
    case "tr-essai": return <Cadre><Centre><Titre grand>Ils tentent…</Titre><Aide>Que personne ne bouge.</Aide></Centre></Cadre>;
    case "tr-revel":
      return <Cadre sansChrono><Centre><Aide>{p.trouvee ? "Règle trouvée." : "Personne n'a trouvé."}</Aide><div className="clac rounded-lettre bg-papier p-[1.4em] text-encre"><Titre>{regleEnCours(p).consigne}</Titre></div></Centre></Cadre>;
    case "minuit-vote":
      return <Cadre><Centre><Titre>Que devient le classement&nbsp;?</Titre><div className="text-[1.7em]"><Attente phase={id} verbe="ont voté" /></div></Centre></Cadre>;
    case "minuit-decompte": return <Decompte />;
    case "minuit-voeux": return <div className="h-full text-[1.6em]"><Voeux /></div>;
    case "pv-bilan": return <Libre />;
    case "pod-bonus": return <Cadre sansChrono><Centre><Titre>Les derniers bonus tombent.</Titre><Aide>Regarde ton téléphone.</Aide></Centre></Cadre>;
    case "pod-moments": {
      const { i, m, nombre } = momentEnCours(p);
      return <Cadre titre={`Souvenir ${i + 1} sur ${nombre}`} sansChrono><Centre key={i}><Souvenir m={m} /><Aide>{m.titre}</Aide><Titre>{m.texte}</Titre></Centre></Cadre>;
    }
    case "pod-podium": return p.vrai && !p.vrai.vue.ouvert ? <PodiumArrive /> : <PodiumTv />;
  }
}

/** L'écran commun, dessiné pour 1920 x 1080 ; le parent le met à l'échelle. */
export function Television() {
  const p = usePartie();
  // Sur le mur des maquettes, la TV reste muette.
  const arrive = p.vrai !== undefined && p.phase.id === "env-arrivee";
  useEffect(() => {
    if (arrive) sonEnveloppe();
  }, [arrive]);
  const loup = p.phase.id.startsWith("lg-");
  return (
    <div className="relative h-[1080px] w-[1920px] overflow-hidden [container-type:size]">
      <div key={loup ? "loup" : `${p.phase.id}-${p.pire}-${p.vrai?.vue.manche?.numero}-${p.vrai?.vue.ouvert || p.phase.id.endsWith("-revel")}-${p.phase.id === "env-annonce" && annonceEnCours(p)}`} className={`${loup ? "" : "clac"} h-full`} style={{ fontSize: 40 }}>{loup ? <LoupTv /> : enPause(p) ? <Cadre sansChrono><Centre><Titre grand>Pause.</Titre><Aide>Les chronos sont arrêtés.</Aide></Centre></Cadre> : vue(p)}</div>
      {p.vrai?.avis && !p.phase.id.startsWith("minuit") && p.phase.id !== "lg-nuit" && <p role="status" className="clac absolute bottom-[54px] left-[96px] max-w-[1400px] papier rounded-carte px-[1em] py-[0.6em] font-semibold" style={{ fontSize: 44 }}>{p.vrai.avis}</p>}
    </div>
  );
}
