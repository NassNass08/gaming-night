"use client";

import type { ReactNode } from "react";
import { CachetPose } from "@/components/cire";
import { Obliteration, Timbre, TimbreValeur } from "@/components/Timbre";
import { Attente, Centre, Chrono, corps, Rang } from "@/components/ui";
import { avecRole, cagnotte, classement, duelEnCours, paires, pointsFinaux, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Decompte, Voeux } from "./Minuit";
import { Affiche } from "./Affiche";
import { PodiumArrive } from "./Guichet";
import { calendrier, Marches, momentEnCours } from "./Podium";
import { DuelSynchrone } from "./Revelation";
import { annonce, GrandeEnveloppe, presents } from "./Soiree";
import { familleIndice, regleEnCours, suspectEnCours } from "./TrouveLaRegle";

function Cadre({ children, titre, sansChrono = false }: { children: ReactNode; titre?: string; sansChrono?: boolean }) {
  const { phase } = usePartie();
  return (
    <section className="flex h-full flex-col px-[2em] pb-[1.4em] pt-[1em]">
      <header className="flex h-[3em] shrink-0 items-center gap-[0.7em]">
        <span className="w-[2.2em] [&>svg]:h-auto [&>svg]:w-full"><Timbre motif={phase.motif} /></span>
        <span className="titre flex-1 text-[1.5em] text-brume">{titre ?? phase.chapitre}</span>
        {!sansChrono && <Chrono className="text-[3em]" />}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

const Titre = ({ children, taille = "6em" }: { children: ReactNode; taille?: string }) => <h1 className="titre text-center font-black" style={{ fontSize: taille }}>{children}</h1>;
const Aide = ({ children }: { children: ReactNode }) => <p className="titre text-center text-[1.7em] text-brume">{children}</p>;

function Porte() {
  const p = usePartie();
  if (p.vrai) return <Affiche />;
  const nb = p.phase.id === "salon" ? presents(p.joueurs.length, p.t) : p.phase.id === "prenom" ? 3 : 0;
  return (
    <section className="grid h-full grid-cols-[1.1fr_1fr] items-center gap-[2em] px-[2.4em]">
      <div>
        <h1 className="titre whitespace-nowrap text-[5.7em] font-black leading-[0.86]">La Poste<br />de Minuit</h1>
        <p className="titre mt-[0.8em] text-[1.8em] text-brume">{nb ? `${nb} au guichet` : "Le guichet ouvre. Prends ton téléphone."}</p>
      </div>
      {nb ? (
        <ul className="flex flex-wrap content-center gap-[0.4em]">
          {p.joueurs.slice(0, nb).map((n) => <li key={n} className="monte max-w-full truncate bg-papier px-[0.6em] py-[0.35em] text-[1.1em] font-medium text-nuit">{n}</li>)}
        </ul>
      ) : (
        <div className="relative h-[16em]" aria-hidden>
          <span className="absolute left-[8%] top-1/2 w-[11em] -translate-y-1/2 -rotate-6 [&>svg]:h-auto [&>svg]:w-full"><Timbre motif="minuit" /></span>
          <span className="absolute left-[52%] top-[30%] rotate-[-8deg] text-brume"><Obliteration taille={250} /></span>
        </div>
      )}
    </section>
  );
}

function Libre() {
  const p = usePartie();
  const rangs = classement(p);
  const moitie = Math.ceil(rangs.length / 2);
  return (
    <Cadre sansChrono titre={p.phase.id === "pv-bilan" ? "Fin du jeu, le classement" : p.vrai ? `Temps libre. Pour entrer, code ${p.vrai.vue.code}` : "Temps libre"}>
      <div className="grid flex-1 grid-cols-2 content-center gap-x-[2em]">
        {[rangs.slice(0, moitie), rangs.slice(moitie)].map((col, i) => (
          <ol key={i}>{col.map((r) => <Rang key={r.index} place={r.place} nom={r.nom} points={r.points} />)}</ol>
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
          <li key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-[0.6em] bg-nuit-claire px-[0.7em] py-[0.5em]">
            {[a, b].map((j, k) => (
              <span key={j} className={`titre ${k ? "order-3" : "text-right"}`} style={{ fontSize: p.joueurs[j].length > 14 ? "1.05em" : "1.7em" }}>{p.joueurs[j]}</span>
            ))}
            <span className="order-2 text-brume">contre</span>
          </li>
        ))}
        {parieur !== null && <li className="titre grid place-items-center text-[1.4em] text-brume">{p.joueurs[parieur]} parie</li>}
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
      <div className="mx-auto h-full w-[28em] text-[0.9em]">
        <DuelSynchrone duel={duel} moi={null} cagnotte={cagnotte(p, finale)} or={finale} />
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
      <div className="grid min-h-0 flex-1 grid-cols-[1.25fr_1fr] items-end gap-[2em]">
        <div className="text-[1.3em]"><Marches rangs={rangs} debut={podium} /></div>
        <ol className={suite.length > 8 ? "text-[0.72em]" : ""}>{suite.map((r, i) => <Rang key={r.index} place={r.place} nom={r.nom} points={r.points} retard={retard(i)} />)}</ol>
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
      return <Cadre sansChrono><Centre><GrandeEnveloppe taille="13em" /><Titre taille="5em">Une enveloppe vient d&apos;arriver.</Titre><Aide>Tout le monde regarde son téléphone.</Aide></Centre></Cadre>;
    case "env-lettre":
      return <Cadre><Centre><Titre>Chacun lit sa lettre.</Titre><div className="w-[24em] text-[1.3em]"><Attente phase={id} verbe="ont fini" /></div></Centre></Cadre>;
    case "env-annonce": {
      const a = annonce(p);
      return <Cadre sansChrono><Centre><Obliteration taille={220} className="oblitere -rotate-6 text-brume" /><Titre>{a.titre}</Titre><Aide>{a.detail}</Aide></Centre></Cadre>;
    }
    case "pv-rencontre": case "fin-rencontre": return <ToutesLesPaires finale={id === "fin-rencontre"} />;
    case "pv-nego": case "fin-nego":
      return (
        <Cadre sansChrono>
          <div className="flex flex-1 items-center justify-center gap-[3em]">
            <Chrono className="text-[14em]" />
            <span className="w-[11em] rotate-6 [&>svg]:h-auto [&>svg]:w-full"><TimbreValeur valeur={cagnotte(p, id === "fin-nego")} or={id === "fin-nego"} /></span>
          </div>
          <Aide>Promettez-vous de partager.</Aide>
        </Cadre>
      );
    case "pv-choix": case "fin-choix":
      return <Cadre><Centre><Titre taille="8em">Dos à dos.</Titre><div className="w-[24em] text-[1.3em]"><Attente phase={id} /></div></Centre></Cadre>;
    case "pv-revel": case "fin-revel": return <Duels key={id} finale={id === "fin-revel"} />;
    case "tr-depart":
      return <Cadre><Centre><Aide>Ils sortent de la pièce</Aide>{avecRole(p, "enqueteur").map((j) => <Titre key={j} taille={corps(p.joueurs[j], 3.6)}>{p.joueurs[j]}</Titre>)}</Centre></Cadre>;
    case "tr-secret": return <Cadre><Centre><Titre taille="13em">Chut.</Titre><Aide>Une règle secrète circule.</Aide></Centre></Cadre>;
    case "tr-tour": {
      const s = suspectEnCours(p);
      return <Cadre sansChrono><Centre><Aide>Suspect {s.tour + 1} sur {avecRole(p, "suspect").length}</Aide><Titre taille={corps(p.joueurs[s.joueur], 8)}>{p.joueurs[s.joueur]}</Titre><span className="chiffres text-[6em] text-brume">{s.reste}</span></Centre></Cadre>;
    }
    case "tr-libre":
      return <Cadre sansChrono><Centre><Chrono className="text-[14em]" /><p className="flex gap-[0.6em]">{[0, 1, 2].map((i) => <CachetPose key={i} taille={120} className={i < p.rates ? "opacity-25" : ""} />)}</p><Aide>{familleIndice(p) ? `Indice : ${familleIndice(p)}` : "Interrogatoire libre"}</Aide></Centre></Cadre>;
    case "tr-essai": return <Cadre><Centre><Titre taille="8em">Ils tentent…</Titre><Aide>Que personne ne bouge.</Aide></Centre></Cadre>;
    case "tr-revel":
      return <Cadre sansChrono><Centre><Aide>{p.trouvee ? "Règle trouvée." : "Personne n'a trouvé."}</Aide><div className="dentele clac w-[34em] px-[1em] py-[1.4em] text-nuit"><Titre taille={regleEnCours(p).consigne.length > 60 ? "3em" : "4.4em"}>{regleEnCours(p).consigne}</Titre></div></Centre></Cadre>;
    case "minuit-vote":
      return <Cadre><Centre><Titre>Que devient le classement&nbsp;?</Titre><div className="w-[24em] text-[1.3em]"><Attente phase={id} verbe="ont voté" /></div></Centre></Cadre>;
    case "minuit-decompte": return <Decompte />;
    case "minuit-voeux": return <div className="h-full text-[1.6em]"><Voeux /></div>;
    case "pv-bilan": return <Libre />;
    case "pod-bonus": return <Cadre sansChrono><Centre><Titre>Les derniers bonus tombent.</Titre><Aide>Regarde ton téléphone.</Aide></Centre></Cadre>;
    case "pod-moments": {
      const { i, m, nombre } = momentEnCours(p);
      return <Cadre titre={`Souvenir ${i + 1} sur ${nombre}`} sansChrono><Centre key={i}><Aide>{m.titre}</Aide><Titre taille={m.texte.length > 60 ? "4em" : "5.4em"}>{m.texte}</Titre></Centre></Cadre>;
    }
    case "pod-podium": return p.vrai && !p.vrai.vue.ouvert ? <PodiumArrive /> : <PodiumTv />;
  }
}

/** L'écran commun, dessiné pour 1920 x 1080 ; le parent le met à l'échelle. */
export function Television() {
  const p = usePartie();
  return (
    <div className="h-[1080px] w-[1920px] overflow-hidden bg-nuit [container-type:size]">
      <div key={`${p.phase.id}-${p.pire}-${p.vrai?.vue.manche?.numero}-${p.vrai?.vue.ouvert || p.phase.id.endsWith("-revel")}`} className="clac h-full" style={{ fontSize: 40 }}>{p.vrai && p.vrai.vue.pause !== null ? <Cadre sansChrono><Centre><Titre taille="13em">Pause.</Titre><Aide>Les chronos sont arrêtés.</Aide></Centre></Cadre> : vue(p)}</div>
    </div>
  );
}
