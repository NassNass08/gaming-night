"use client";

import { useEffect, type ReactNode } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { BarresPause, ChronoCercle } from "@/components/ChronoCercle";
import { DosScelles, Papier } from "@/components/Papier";
import { Pastille } from "@/components/Pastille";
import { PileDeJetons } from "@/components/PileDeJetons";
import { Sceau } from "@/components/Sceau";
import { Jeton } from "@/components/Jeton";
import { LettreRevelee } from "@/components/Lettre";
import { Verre } from "@/components/Verre";
import { Attente, Centre, minutes, Rang } from "@/components/ui";
import { cagnotte, classement, duelEnCours, enPause, paires, pointsFinaux, reste, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { pointsRegle } from "@/lib/regles";
import { sonEnveloppe } from "@/lib/son";
import { LoupTv } from "@/loup/Tele";
import { Decompte, Voeux } from "./Minuit";
import { Affiche, Qr } from "./Affiche";
import { PodiumArrive } from "./Guichet";
import { calendrier, Marches, momentEnCours, Souvenir } from "./Podium";
import { Duo } from "./PartageOuVol";
import { DuelSynchrone } from "./Revelation";
import { annonce, annonceEnCours, arrivee, ObjetAnnonce, presents } from "./Soiree";
import { Aveu, decompte, lettresRecues, Soupcon } from "./LettresAnonymes";
import { Equipe, finDeLEnquete, Sceaux, Temps } from "./TrouveLaRegle";

/** Le titre à gauche, le chrono cerclé à droite. Marges de 5 %. */
function Cadre({ children, titre, sansChrono = false }: { children: ReactNode; titre?: ReactNode; sansChrono?: boolean }) {
  const p = usePartie();
  const r = sansChrono ? null : reste(p);
  return (
    <section className="relative flex h-full flex-col px-[96px] pb-[54px] pt-[60px]">
      {titre && <header className="flex h-[5.4em] shrink-0 items-start pr-[7em]"><h1 className="titre text-[2.5em]">{titre}</h1></header>}
      {r !== null && <div className="absolute right-[96px] top-[54px]"><ChronoCercle reste={r} duree={p.phase.duree ?? r} taille={5.4}><span className={`chiffres text-[1.6em] ${r <= 5 ? "bat" : ""}`} role="timer">{minutes(r)}</span></ChronoCercle></div>}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

/** L'objet de l'écran à gauche, ce qu'il raconte à droite. */
const Scene = ({ objet, children }: { objet: ReactNode; children: ReactNode }) => (
  <div className="flex min-h-0 flex-1 items-center gap-[3em]">
    <div className="shrink-0">{objet}</div>
    <div className="min-w-0 flex-1 space-y-[0.7em]">{children}</div>
  </div>
);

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
        <ul className="grid min-w-0 grid-cols-2 gap-x-[1em] gap-y-[0.5em]">
          {p.joueurs.slice(0, nb).map((n, i) => <li key={n} className="monte flex min-w-0 items-center gap-[0.5em]"><Pastille j={i} taille={2} /><span className="min-w-0 truncate font-semibold">{n}</span></li>)}
        </ul>
      ) : <Enveloppe taille="20em" className="-rotate-6" />}
    </section>
  );
}

/** Tout le monde est dans la liste. À gauche, le meneur s'il est seul en tête ; sinon, de quoi entrer. */
function Libre() {
  const p = usePartie();
  const rangs = classement(p);
  // 8 lignes au plus par colonne.
  const pas = Math.ceil(rangs.length / Math.ceil(rangs.length / 8));
  const colonnes = Array.from({ length: Math.ceil(rangs.length / pas) }, (_, i) => rangs.slice(i * pas, (i + 1) * pas));
  const [tete, second] = rangs;
  const seul = tete.points > 0 && tete.points > (second?.points ?? 0);
  const fini = p.phase.id === "pv-bilan";
  const titre = fini ? "Partie finie. L'hôte choisit la suite" : !tete.points ? "La soirée commence" : seul ? "Le classement" : "Égalité en tête";
  return (
    <Cadre sansChrono titre={titre}>
      {p.vrai && seul && !fini && <p className="absolute right-[96px] top-[70px] text-right text-brume">Pour entrer, code<b className="chiffres block pt-[0.1em] text-[1.9em] tracking-[0.06em] text-papier">{p.vrai.vue.code}</b></p>}
      <div className="flex min-h-0 flex-1 items-start gap-[1em] [--rang:2.28em]">
        {seul ? (
          <Papier className="relative flex h-[15em] w-[13em] shrink-0 flex-col px-[1.2em] py-[1.1em]">
            <span className="absolute -right-[0.9em] -top-[1.6em] w-[6em]"><Sceau /></span>
            <p className="titre text-[1.5em] text-encre-douce">En tête</p>
            <span className="mt-auto"><Pastille j={tete.index} taille={3.6} /></span>
            <p className={`titre pt-[0.4em] ${tete.nom.length > 12 ? "text-[1.35em]" : "text-[2.1em]"}`}>{tete.nom}</p>
            <p className="chiffres pt-[0.35em] text-[1.4em] text-cire-sombre">{tete.points} point{tete.points > 1 && "s"}</p>
          </Papier>
        ) : p.vrai && (
          <div className="flex w-[13em] shrink-0 flex-col items-center gap-[0.4em] text-center">
            <Qr code={p.vrai.vue.code} className="w-full" />
            <p className="text-brume">Pour entrer, code</p>
            <p className="chiffres text-[2.6em] tracking-[0.06em]">{p.vrai.vue.code}</p>
          </div>
        )}
        {colonnes.map((col, i) => (
          <Verre key={i} className="min-w-0 flex-1 px-[0.9em] py-[0.2em]"><ol>{col.map((r) => <Rang key={r.index} j={r.index} place={r.place} nom={r.nom} points={r.points} />)}</ol></Verre>
        ))}
      </div>
    </Cadre>
  );
}

function ToutesLesPaires({ finale }: { finale: boolean }) {
  const p = usePartie();
  const { paires: liste, parieur } = paires(p, finale);
  return (
    <Cadre titre={<>{finale ? "La Grande Finale" : "Trouvez votre adversaire"}{!finale && p.vrai?.vue.manche && <span className="block pt-[0.3em] text-[0.5em] text-brume">Manche {p.vrai.vue.manche.numero} sur {p.vrai.vue.reglages.manches}</span>}</>}>
      <ul className="grid flex-1 grid-cols-3 content-center gap-[0.8em]">
        {liste.map((q, i) => (
          <li key={i}>
            <Verre className="flex h-[5em] items-center gap-[0.8em] px-[0.9em]">
              <Duo paire={q} taille={2.7} />
              <span className="min-w-0 space-y-[0.25em] font-semibold leading-[1.05]">{q.map((j) => <span key={j} className={`block ${p.joueurs[j].length > 14 ? "text-[0.82em]" : "text-[1.1em]"}`}>{p.joueurs[j]}</span>)}</span>
            </Verre>
          </li>
        ))}
      </ul>
      {parieur !== null && <p className="flex shrink-0 items-center gap-[0.6em] pt-[0.6em] text-[1.1em] text-brume"><Pastille j={parieur} taille={2} />{p.joueurs[parieur]} parie</p>}
    </Cadre>
  );
}

function Duels({ finale }: { finale: boolean }) {
  const p = usePartie();
  const duel = duelEnCours(p, finale, null);
  if (!duel) return null;
  return (
    <Cadre sansChrono>
      <p className="absolute left-[96px] top-[60px] text-[1.1em] text-brume">Duel {duel.rang + 1} sur {duel.total}</p>
      <div className="mx-auto h-full w-[41em]"><DuelSynchrone tv duel={duel} moi={null} cagnotte={cagnotte(p, finale)} /></div>
    </Cadre>
  );
}

function PodiumTv() {
  const p = usePartie();
  const rangs = pointsFinaux(p);
  const { suite, retard, podium } = calendrier(rangs);
  return (
    <Cadre titre="Le podium" sansChrono>
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_1.45fr] items-end gap-[1.2em]">
        <div className="text-[0.92em]"><Marches rangs={rangs} debut={podium} /></div>
        {suite.length > 0 && <Verre className="px-[0.9em] py-[0.2em]"><ol className="grid grid-flow-col auto-cols-fr gap-x-[1em] text-[0.92em] [--rang:2.5em]" style={{ gridTemplateRows: `repeat(${Math.min(7, suite.length)}, auto)` }}>{suite.map((r, i) => <Rang key={r.index} j={r.index} place={r.place} nom={r.nom} points={r.points} retard={retard(i)} />)}</ol></Verre>}
      </div>
    </Cadre>
  );
}

const DEHORS = ["", "Un enquêteur", "Deux enquêteurs", "Trois enquêteurs", "Quatre enquêteurs"];
function EnqueteTv() {
  const p = usePartie();
  const v = p.vrai?.vue;
  const q = v?.enquete;
  if (!v || !q) return null;
  if (q.phase === "ecriture")
    return <Cadre sansChrono><Scene objet={<Enveloppe taille="17em" className="-rotate-3" />}><Titre>{DEHORS[q.enqueteurs.length]}<br />derrière la porte</Titre><Aide>Les autres inventent une règle.</Aide><div className="flex pt-[1em]"><Equipe joueurs={q.enqueteurs} taille={4.2} noms /></div></Scene></Cadre>;
  if (q.phase === "enquete")
    return <Cadre sansChrono><Scene objet={<Temps taille={19} />}><Titre>Quelle est la règle&nbsp;?</Titre><Aide>Interrogez qui vous voulez.</Aide><div className="flex pt-[0.8em]"><Sceaux rates={q.rates} taille={4.6} /></div><div className="flex pt-[0.8em]"><Equipe joueurs={q.enqueteurs} taille={2.6} /></div></Scene></Cadre>;
  if (q.phase !== "fin")
    return <Cadre sansChrono><Scene objet={<span className="block h-[13em] w-[13em]"><Sceau /></span>}><Titre>{q.phase === "essai" ? "Ils tentent une réponse" : "Les suspects ont tranché"}</Titre><Aide>{q.phase === "essai" ? `Essai ${q.rates + 1} sur 3. Chrono en pause à ${minutes(Math.ceil(q.reste / 1000))}.` : "Pas un sourire."}</Aide><div className="flex pt-[0.8em]"><Sceaux rates={q.rates} taille={4.6} /></div></Scene></Cadre>;
  const regle = q.regle ?? "";
  const gagnants = q.trouvee ? q.enqueteurs : p.joueurs.flatMap((_, j) => (v.joueurs[j].retire || q.enqueteurs.includes(j) ? [] : [j]));
  const or = `+${pointsRegle(q.trouvee ? "enqueteur" : "suspect", q.trouvee)}`;
  return (
    <Cadre sansChrono titre={finDeLEnquete(q)}>
      <div className="flex min-h-0 flex-1 items-center gap-[2.6em]">
        <Papier className="relative w-[25em] shrink-0 -rotate-2 px-[1.8em] pb-[1.9em] pt-[1.6em]">
          <span className="absolute -right-[1.6em] -top-[2.4em] w-[5.4em]"><Sceau /></span>
          <p className="pb-[0.3em] text-encre-douce">La règle était</p>
          <p className="titre" style={{ fontSize: `${regle.length > 90 ? 1.65 : regle.length > 45 ? 2 : 2.5}em`, lineHeight: 1.12 }}>{regle}</p>
        </Papier>
        {q.trouvee ? (
          <ul className="min-w-0 flex-1 space-y-[0.7em]">{gagnants.map((j) => <li key={j} className="flex items-center gap-[0.6em] text-[1.1em] font-semibold"><Pastille j={j} taille={2.6} /><span className="line-clamp-2 min-w-0 flex-1 leading-[1.05]">{p.joueurs[j]}</span><Jeton taille={2.7}>{or}</Jeton></li>)}</ul>
        ) : (
          <div className="min-w-0 flex-1 space-y-[0.9em]"><div className="flex items-center gap-[0.8em]"><Jeton taille={4}>{or}</Jeton><p className="titre text-[1.5em]">pour chaque suspect</p></div><ul className="flex flex-wrap gap-[0.4em]">{gagnants.map((j) => <li key={j} aria-label={p.joueurs[j]}><Pastille j={j} taille={2.3} /></li>)}</ul></div>
        )}
      </div>
    </Cadre>
  );
}

/** Une lettre à lire à trois mètres. */
function AnonymesTv() {
  const p = usePartie();
  const q = p.vrai?.vue.anonymes;
  if (!q) return null;
  if (q.phase === "ecriture" || q.phase === "manque")
    return <Cadre sansChrono={q.phase === "manque"}><Scene objet={<Enveloppe taille="17em" className="-rotate-3" />}><Titre>{q.phase === "manque" ? <>Le sac est<br />presque vide</> : <>Avoue tout,<br />sans signer</>}</Titre><p className="titre text-[1.7em]" role="status">{lettresRecues(q.recues)}</p>{q.phase === "manque" && <Aide>L&apos;hôte décide de la suite.</Aide>}</Scene></Cadre>;
  if (!q.lettre) return null;
  if (q.phase === "lecture")
    return <Cadre sansChrono><div className="mx-auto flex h-full w-[38em] flex-col"><LettreRevelee pli="6.4em"><div className="px-[1em]"><Aveu lettre={q.lettre} base={2.1} /></div></LettreRevelee></div></Cadre>;
  if (q.phase === "vote")
    return (
      <Cadre titre="Qui a écrit ça&nbsp;?">
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-[1em]">
          <Papier className="flex min-h-0 flex-1 flex-col justify-center px-[2em] py-[1em]"><Aveu lettre={q.lettre} base={1.6} /></Papier>
          <div className="shrink-0 [&_ul]:max-w-none [&_ul]:gap-[0.24em]"><Attente phase="la-vote" verbe="ont voté" /></div>
        </div>
      </Cadre>
    );
  const { revele: r } = q;
  const liste = decompte(q);
  const colonnes = liste.length > 7 ? [liste.slice(0, Math.ceil(liste.length / 2)), liste.slice(Math.ceil(liste.length / 2))] : [liste];
  const trouve = r ? q.voix.filter(([v, pour]) => pour === r.auteur && v !== r.auteur).length : 0;
  return (
    <Cadre sansChrono titre={!r ? "Vos soupçons" : trouve ? `${trouve > 1 ? `${trouve} personnes ont` : "Une personne a"} trouvé\u00a0: +${r.parVotant}` : "Personne n'a trouvé"}>
      <div className="flex min-h-0 flex-1 items-start gap-[1.4em]">
        <Papier className={`relative shrink-0 px-[1.4em] py-[1.1em] ${colonnes.length > 1 ? "w-[18em]" : "w-[23em]"}`}>
          <Aveu lettre={q.lettre} base={colonnes.length > 1 ? 1 : 1.12} />
          {r && <p className="clac mt-[0.7em] flex items-center gap-[0.6em] border-t border-papier-ombre pt-[0.7em]"><Pastille j={r.auteur} taille={3.4} /><span className="min-w-0 flex-1"><span className="block text-encre-douce">Signé</span><span className={`titre block ${p.joueurs[r.auteur].length > 14 ? "text-[1.2em]" : "text-[2em]"}`}>{p.joueurs[r.auteur]}</span></span>{r.gain > 0 && <Jeton taille={3.2}>{`+${r.gain}`}</Jeton>}</p>}
        </Papier>
        {liste.length ? colonnes.map((c, i) => <Verre key={i} className="min-w-0 flex-1 px-[0.8em] py-[0.2em] [--rang:2.3em]"><ul>{c.map((x) => <Soupcon key={x.j} {...x} auteur={x.j === r?.auteur} max={colonnes.length > 1 ? 0 : 5} />)}</ul></Verre>) : <p className="text-[1.2em] text-brume">Personne n&apos;a voté.</p>}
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
      return <Cadre sansChrono><Centre className="items-center text-center"><Enveloppe taille="15em" className="arrive -rotate-3" /><Titre>{arrivee(p)}</Titre><Aide>Tout le monde regarde son téléphone.</Aide></Centre></Cadre>;
    case "env-lettre":
      return <Cadre sansChrono={p.vrai !== undefined}><Scene objet={<Enveloppe taille="14em" className="-rotate-3" />}><Titre>Chacun lit sa lettre.</Titre><div className="text-[1.5em]"><Attente phase={id} verbe="ont fini" /></div></Scene></Cadre>;
    case "env-annonce": {
      const a = annonce(p);
      return <Cadre sansChrono><Scene objet={<ObjetAnnonce titre={a.titre} taille={7.5} />}><Titre>{a.titre}</Titre><Aide>{a.detail}</Aide></Scene></Cadre>;
    }
    case "pv-rencontre": case "fin-rencontre": return <ToutesLesPaires finale={id === "fin-rencontre"} />;
    case "pv-nego": case "fin-nego": {
      const s = reste(p);
      return (
        <Cadre sansChrono>
          <Scene objet={<ChronoCercle reste={s ?? 0} duree={p.phase.duree ?? 1} taille={17} or><PileDeJetons valeur={cagnotte(p, id === "fin-nego")} taille={6.6} /></ChronoCercle>}>
            <Titre>Promettez de partager.</Titre>
            {s !== null && <p className={`chiffres text-[5em] ${s <= 5 ? "bat origin-left" : ""}`} role="timer">{minutes(s)}</p>}
          </Scene>
        </Cadre>
      );
    }
    case "pv-choix": case "fin-choix":
      return <Cadre><Scene objet={<DosScelles taille={9} />}><Titre>Dos à dos.</Titre><div className="text-[1.5em]"><Attente phase={id} /></div></Scene></Cadre>;
    case "pv-revel": case "fin-revel": return <Duels key={id} finale={id === "fin-revel"} />;
    case "tr-ecriture": case "tr-enquete": case "tr-essai": case "tr-revel": return <EnqueteTv />;
    case "la-ecriture": case "la-manque": case "la-lecture": case "la-vote": case "la-votes": case "la-auteur": return <AnonymesTv />;
    case "minuit-vote":
      return <Cadre><Scene objet={<Enveloppe taille="14em" className="-rotate-3" />}><Titre>Que devient le classement&nbsp;?</Titre><div className="text-[1.5em]"><Attente phase={id} verbe="ont voté" /></div></Scene></Cadre>;
    case "minuit-decompte": return <Decompte tv />;
    case "minuit-voeux": return <div className="h-full text-[1.6em]"><Voeux /></div>;
    case "pv-bilan": return <Libre />;
    case "pod-bonus": return <Cadre sansChrono><Scene objet={<PileDeJetons valeur={4} taille={7} />}><Titre>Les derniers bonus tombent.</Titre><Aide>Regarde ton téléphone.</Aide></Scene></Cadre>;
    case "pod-moments": {
      const { i, m, nombre } = momentEnCours(p);
      return <Cadre sansChrono><p className="text-[1.1em] text-brume">Souvenir {i + 1} sur {nombre}</p><Scene key={i} objet={<div className="pr-[1em] text-[1.25em]"><Souvenir m={m} /></div>}><Aide>{m.titre}</Aide><Titre>{m.texte}</Titre></Scene></Cadre>;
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
      <div key={loup ? "loup" : `${p.phase.id}-${p.pire}-${p.vrai?.vue.manche?.numero}-${p.vrai?.vue.anonymes?.rang}-${p.vrai?.vue.ouvert || p.phase.id.endsWith("-revel")}-${p.phase.id === "env-annonce" && annonceEnCours(p)}`} className={`${loup ? "" : "clac"} h-full`} style={{ fontSize: 40 }}>{loup ? <LoupTv /> : enPause(p) ? <Cadre sansChrono><Scene objet={<ChronoCercle reste={3} duree={4} taille={13}><BarresPause /></ChronoCercle>}><Titre grand>Pause.</Titre><Aide>Les chronos sont arrêtés.</Aide></Scene></Cadre> : vue(p)}</div>
      {/* Jamais sur un score : là où l'écran est plein, l'avis passe sur le titre. */}
      {p.vrai?.avis && !p.phase.id.startsWith("minuit") && p.phase.id !== "lg-nuit" && <p role="status" className={`clac papier absolute left-[96px] rounded-carte px-[1em] py-[0.6em] font-semibold ${/libre|bilan|rencontre|podium/.test(p.phase.id) ? "top-[44px] min-w-[1200px] max-w-[1400px]" : "bottom-[54px] max-w-[1400px]"}`} style={{ fontSize: 44 }}>{p.vrai.avis}</p>}
    </div>
  );
}
