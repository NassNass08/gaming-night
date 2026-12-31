"use client";

import type { CSSProperties, ReactNode } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { Jeton } from "@/components/Jeton";
import { Pastille } from "@/components/Pastille";
import { Sceau } from "@/components/Sceau";
import { Verre } from "@/components/Verre";
import { Bouton, Centre, Consigne, Ecran, Gain, Liste, Rang, Second } from "@/components/ui";
import { cagnotte, classement, coeursPurs, main, paires, pointsFinaux, tientLeGuichet, useMoi, usePartie, type Partie } from "@/lib/partie";
import { PiedDeSalle, reglagesDe, useVrai, type Page } from "./Guichet";
import type { Classe } from "@/lib/regles";

/** Bonus de fin : cœur pur, puis points gardés sous pli. */
export function bonusDe(p: Partie, j: number) {
  if (p.vrai) {
    // Après la Grande Finale, le Cœur pur est déjà tombé : il n'est plus annoncé ici.
    const { coeurNeuf, poche } = p.vrai.vue;
    return [
      ...(coeurNeuf && coeursPurs(p).includes(j) ? [{ nom: "Cœur pur : jamais volé", points: 4 }] : []),
      ...(poche.points ? [{ nom: "Tes lettres sous pli", points: poche.points }] : []),
    ];
  }
  return [
    ...(coeursPurs(p).includes(j) ? [{ nom: "Cœur pur : jamais volé", points: 4 }] : []),
    ...(j % 3 === 0 ? [{ nom: "Tes lettres sous pli", points: 3 }] : []),
  ];
}

/** Ce que j'emporte : ma pastille, l'or gagné, et d'où il vient. */
function Butin({ gains, titre, aide }: { gains: { nom: string; points: number }[]; titre: string; aide?: ReactNode }) {
  const total = gains.reduce((t, g) => t + g.points, 0);
  return (
    <Centre>
      <span className="relative self-start [font-size:min(17px,2.2cqh)]">
        <Pastille j={useMoi()} taille={6.4} />
        {total > 0 && <span className="clac absolute -bottom-[0.6em] -right-[2.2em]" style={{ animationDelay: "400ms" }}><Jeton taille={3.9}>{`+${total}`}</Jeton></span>}
      </span>
      <Consigne aide={aide}>{titre}</Consigne>
      {gains.length > 0 && <Verre className="px-[18px] py-[2px]"><ul>{gains.map((b, i) => <Gain key={b.nom} nom={b.nom} points={b.points} retard={600 + i * 400} />)}</ul></Verre>}
    </Centre>
  );
}

export function Bonus() {
  const p = usePartie();
  const liste = bonusDe(p, useMoi());
  return <Ecran><Butin gains={liste} titre="Les derniers bonus tombent." aide={liste.length ? undefined : "Rien au fond de ta poche. Regarde celle des autres."} /></Ecran>;
}

/** La partie est finie : l'hôte choisit, les autres regardent leur butin. Sans réponse, la soirée reprend seule. */
export function Bilan({ guichet }: { guichet: (page?: Page) => void }) {
  const p = usePartie();
  const v = useVrai();
  const { mesGains: gains, partie, instant } = v.vue;
  const jeu = partie.derniere ?? "pov";
  const place = classement(p).find((c) => c.index === p.vrai?.vue.moi)?.place;
  return (
    <Ecran sansChrono action={<PiedDeSalle attente="L'hôte choisit la suite." hote={
      <div className="space-y-[8px]">
        <Bouton onClick={() => v.agir({ type: "lancer", partie: partie.id, jeu })}>Rejouer</Bouton>
        {jeu !== "anonymes" && <Second onClick={() => guichet(reglagesDe(jeu))}>Rejouer avec d&apos;autres réglages</Second>}
        <Second onClick={() => guichet({ nom: "suite" })}>Choisir un autre jeu</Second>
        <Second onClick={() => v.agir({ type: "passer", partie: partie.id, instant })}>Revenir à la soirée</Second>
      </div>
    } />}>
      <Butin gains={gains} titre={gains.length ? "Voilà ton butin." : jeu === "loup" || jeu === "anonymes" ? "Pas de points cette fois." : "Zéro point. Joli geste."} aide={place && (place === 1 ? "Tu es en tête de la soirée." : `Tu es ${place}e de la soirée.`)} />
    </Ecran>
  );
}

/** `qui` : les pastilles à montrer. `or` : le jeton. `lettre` : une enveloppe, puisque son destinataire reste secret. */
type Souvenir = { titre: string; texte: string; qui: number[]; or?: number; lettre?: boolean };
function momentsVrais(p: Partie): Souvenir[] {
  const { vol, coeurs, record } = p.vrai!.vue;
  const purs = coeurs.slice(0, 3).map((j) => p.joueurs[j]);
  return [
    { titre: "Le plus gros vol", qui: vol ? [vol.vole, vol.voleur] : [], or: vol?.points, texte: vol ? `${p.joueurs[vol.voleur]} a pris ${vol.points} points à ${p.joueurs[vol.vole]}.` : "Personne. Quelle belle table." },
    { titre: "L'enveloppe la plus chère", qui: [], or: record || undefined, lettre: true, texte: record ? `${record} points, pour quelqu'un qui préfère se taire.` : "Aucune. Le facteur dormait." },
    { titre: "Le cœur le plus pur", qui: coeurs.slice(0, 5), texte: !coeurs.length ? "Introuvable cette année." : coeurs.length === 1 ? `${purs[0]} n'a jamais volé.` : coeurs.length > 3 ? `${coeurs.length} personnes n'ont jamais volé.` : `${purs.slice(0, -1).join(", ")} et ${purs.at(-1)} n'ont jamais volé.` },
  ];
}

export function momentEnCours(p: Partie) {
  const tous = moments(p);
  const i = Math.min(tous.length - 1, Math.floor(p.t / 5));
  return { i, m: tous[i], nombre: tous.length };
}

export function moments(p: Partie): Souvenir[] {
  if (p.vrai) return momentsVrais(p);
  const vol = paires(p, true).paires.find(([a, b]) => main(p, true, a) !== main(p, true, b));
  const [voleur, vole] = vol ? (main(p, true, vol[0]) === "vol" ? vol : [vol[1], vol[0]]) : [];
  const pur = coeursPurs(p)[0];
  return [
    { titre: "Le plus gros vol", qui: voleur === undefined || vole === undefined ? [] : [vole, voleur], or: voleur === undefined ? undefined : cagnotte(p, true), texte: voleur === undefined || vole === undefined ? "Personne. Quelle belle table." : `${p.joueurs[voleur]} a pris ${cagnotte(p, true)} points à ${p.joueurs[vole]}.` },
    // Le destinataire reste secret tant qu'il n'a pas accepté d'être cité.
    { titre: "L'enveloppe la plus chère", qui: [], or: 4, lettre: true, texte: "4 points, pour quelqu'un qui préfère se taire." },
    { titre: "Le cœur le plus pur", qui: pur === undefined ? [] : [pur], texte: pur === undefined ? "Introuvable cette année." : `${p.joueurs[pur]} n'a jamais volé.` },
  ];
}

/** L'objet du souvenir : ceux qu'il raconte, ou l'enveloppe. Le même à la TV. */
export const Souvenir = ({ m }: { m: Souvenir }) => (
  <span className="clac relative flex self-start">
    {m.lettre ? <Enveloppe taille="13em" className="-rotate-3" /> : m.qui.length ? m.qui.map((j, i) => <Pastille key={j} j={j} taille={m.qui.length > 2 ? 4.4 : 6.2} className={i ? "-ml-[0.9em]" : ""} />) : <Sceau taille={132} />}
    {m.or !== undefined && <span className="absolute -bottom-[0.8em] -right-[1.6em]"><Jeton taille={3.7}>{m.or}</Jeton></span>}
  </span>
);

export function Moments() {
  const p = usePartie();
  const { i, m, nombre } = momentEnCours(p);
  return (
    <Ecran titre={`Souvenir ${i + 1} sur ${nombre}`} sansChrono>
      <Centre key={i}>
        <Souvenir m={m} />
        <div>
          <h1 className="clac pt-[10px] text-[18px] text-brume">{m.titre}</h1>
          <p className="consigne monte pt-[6px]" style={{ "--retard": "600ms" } as CSSProperties}>{m.texte}</p>
        </div>
      </Centre>
    </Ecran>
  );
}

/** Trois marches de papier ; une place partagée réunit plusieurs pastilles sur la même. Sans classement, elles attendent, vides. */
export function Marches({ rangs, debut }: { rangs: Classe[]; debut: number }) {
  const hauteur: Record<number, string> = { 1: "h-[12.4em]", 2: "h-[8.9em]", 3: "h-[6.7em]" };
  const ordre: Record<number, number> = { 3: 0, 2: 1, 1: 2 };
  const marches = [2, 1, 3].map((place) => ({ place, joueurs: rangs.filter((r) => r.place === place) })).filter((m) => !rangs.length || m.joueurs.length);
  return (
    <div>
      <ol className="flex items-end gap-[0.6em]">
        {marches.map(({ place, joueurs }) => (
          <li key={place} className={`monte min-w-0 text-center ${place === 1 ? "flex-[1.14]" : "flex-1"}`} style={{ "--retard": `${debut + ordre[place] * 450}ms` } as CSSProperties}>
            {joueurs.length > 0 && <div className="flex justify-center pb-[0.8em]">{joueurs.slice(0, 3).map((j, i) => <Pastille key={j.index} j={j.index} taille={joueurs.length > 1 ? 3 : place === 1 ? 5.2 : 4.1} className={i ? "-ml-[1.1em]" : ""} />)}</div>}
            <div className={`papier ${hauteur[place]} rounded-t-moyen px-[0.4em] pt-[0.9em]`}>
              {joueurs.length > 0 && <>
                <p className={`titre line-clamp-2 [overflow-wrap:anywhere] ${joueurs.length > 1 || joueurs[0].nom.length > 9 ? "text-[1.05em]" : "text-[1.4em]"}`}>{joueurs[0].nom}</p>
                {joueurs.length > 1 && <p className="text-[0.9em] font-semibold leading-[1.15] text-encre-douce">{joueurs.length === 2 ? `et ${joueurs[1].nom}` : `et ${joueurs.length - 1} autres`}</p>}
                <p className="chiffres pt-[0.12em] text-[2.1em] text-cire-sombre" aria-label={`${joueurs[0].points} points`}>{joueurs[0].points}</p>
              </>}
            </div>
          </li>
        ))}
      </ol>
      <div className="papier h-[0.7em] rounded-b-moyen" />
    </div>
  );
}

/** Du dernier au premier, puis le podium : 3,5 s en tout quel que soit le nombre de joueurs. */
export function calendrier(rangs: Classe[]) {
  const suite = rangs.filter((r) => r.place > 3);
  const pas = Math.min(200, 1800 / Math.max(1, suite.length));
  return { suite, retard: (i: number) => (suite.length - 1 - i) * pas, podium: suite.length * pas + 200 };
}

export function PodiumFinal({ rejouer, guichet }: { rejouer: () => void; guichet?: () => void }) {
  const p = usePartie();
  const moi = useMoi();
  const rangs = pointsFinaux(p);
  const { suite, retard, podium } = calendrier(rangs);
  const mien = rangs.find((r) => r.index === moi)!;
  const relancer = !tientLeGuichet(p, moi) ? undefined : guichet ? <Bouton onClick={() => guichet()}>Choisir la suite</Bouton> : <Bouton onClick={rejouer}>Rejouer la soirée</Bouton>;
  return (
    <Ecran titre="Le podium" action={relancer}>
      <h1 className="titre pb-[min(20px,2cqh)] text-[1.65em]">{mien.place === 1 ? "Tu gagnes la nuit !" : `Tu finis ${mien.place}e.`}</h1>
      <div className="[font-size:min(1em,2cqh)]"><Marches rangs={rangs} debut={podium} /></div>
      {suite.length > 0 && (
        <Verre className="mt-[16px] flex min-h-0 flex-col px-[18px] py-[2px]">
          <Liste label="Suite du classement" vers={Math.max(0, suite.findIndex((r) => r.index === moi))}>
            {suite.map((r, i) => (
              <Rang key={r.index} j={r.index} place={r.place} nom={r.nom} points={r.points} moi={r.index === moi} retard={retard(i)} />
            ))}
          </Liste>
        </Verre>
      )}
    </Ecran>
  );
}
