"use client";

import type { CSSProperties } from "react";
import { Obliteration } from "@/components/Timbre";
import { Bouton, Centre, Consigne, corps, Ecran, Liste, PAS_RANG, Rang, Sceller } from "@/components/ui";
import { cagnotte, classement, coeursPurs, main, paires, pointsFinaux, tientLeGuichet, useMoi, usePartie, type Partie } from "@/lib/partie";
import type { Classe } from "@/lib/regles";

/** Bonus de fin : cœur pur, puis pouvoir gardé en poche. */
export function bonusDe(p: Partie, j: number) {
  if (p.vrai) return coeursPurs(p).includes(j) ? [{ nom: "Cœur pur : jamais volé", points: 4 }] : [];
  return [
    ...(coeursPurs(p).includes(j) ? [{ nom: "Cœur pur : jamais volé", points: 4 }] : []),
    ...(j % 3 === 0 ? [{ nom: "Pouvoir non joué", points: 1 }] : []),
  ];
}

export function Bonus() {
  const p = usePartie();
  const liste = bonusDe(p, useMoi());
  return (
    <Ecran>
      <Centre>
        <Consigne>Les derniers bonus tombent.</Consigne>
        {liste.length ? (
          <ul className="w-full space-y-[0.6em]">
            {liste.map((b, i) => (
              <li key={b.nom} className="monte dentele flex items-center justify-between px-[0.4em] text-nuit" style={{ "--retard": `${600 + i * 500}ms` } as CSSProperties}>
                <span className="font-semibold">{b.nom}</span>
                <span className="chiffres text-[2.4em]">+{b.points}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-center text-[1.15em]">{p.vrai ? "Pas de Cœur pur pour toi. Tu as volé, et ça se sait." : "Rien au fond de ta poche. Tu as tout joué."}</p>
        )}
      </Centre>
    </Ecran>
  );
}

/** Ce que le jeu m'a rapporté, juste avant de retrouver le temps libre. */
export function Bilan() {
  const p = usePartie();
  const gains = p.vrai?.vue.mesGains ?? [];
  const place = classement(p).find((c) => c.index === p.vrai?.vue.moi)?.place;
  return (
    <Ecran sansChrono>
      <Centre>
        <Consigne aide={place && (place === 1 ? "Tu es en tête de la soirée." : `Tu es ${place}e de la soirée.`)}>{gains.length ? "Voilà ton butin." : "Zéro point. Joli geste."}</Consigne>
        <ul className="w-full space-y-[0.6em]">
          {gains.map((b, i) => (
            <li key={b.nom} className="monte dentele flex items-center justify-between px-[0.4em] text-nuit" style={{ "--retard": `${400 + i * 400}ms` } as CSSProperties}>
              <span className="font-semibold">{b.nom}</span>
              <span className="chiffres text-[2.4em]">+{b.points}</span>
            </li>
          ))}
        </ul>
      </Centre>
    </Ecran>
  );
}

function momentsVrais(p: Partie) {
  const { vol, coeurs } = p.vrai!.vue;
  const purs = coeurs.slice(0, 3).map((j) => p.joueurs[j]);
  return [
    { titre: "Le plus gros vol", texte: vol ? `${p.joueurs[vol.voleur]} a pris ${vol.points} points à ${p.joueurs[vol.vole]}.` : "Personne. Quelle belle table." },
    { titre: "Le cœur le plus pur", texte: !coeurs.length ? "Introuvable cette année." : coeurs.length === 1 ? `${purs[0]} n'a jamais volé.` : coeurs.length > 3 ? `${coeurs.length} personnes n'ont jamais volé.` : `${purs.slice(0, -1).join(", ")} et ${purs.at(-1)} n'ont jamais volé.` },
  ];
}

export function momentEnCours(p: Partie) {
  const tous = moments(p);
  const i = Math.min(tous.length - 1, Math.floor(p.t / 5));
  return { i, m: tous[i], nombre: tous.length };
}

export function moments(p: Partie) {
  if (p.vrai) return momentsVrais(p);
  const vol = paires(p, true).paires.find(([a, b]) => main(p, true, a) !== main(p, true, b));
  const [voleur, vole] = vol ? (main(p, true, vol[0]) === "vol" ? vol : [vol[1], vol[0]]) : [];
  const pur = coeursPurs(p)[0];
  return [
    { titre: "Le plus gros vol", texte: voleur === undefined || vole === undefined ? "Personne. Quelle belle table." : `${p.joueurs[voleur]} a pris ${cagnotte(p, true)} points à ${p.joueurs[vole]}.` },
    // Le destinataire reste secret tant qu'il n'a pas accepté d'être cité.
    { titre: "L'enveloppe la plus chère", texte: "4 points, pour quelqu'un qui préfère se taire." },
    { titre: "Le cœur le plus pur", texte: pur === undefined ? "Introuvable cette année." : `${p.joueurs[pur]} n'a jamais volé.` },
  ];
}

export function Moments() {
  const p = usePartie();
  const { i, m, nombre } = momentEnCours(p);
  return (
    <Ecran titre={`Souvenir ${i + 1} sur ${nombre}`} sansChrono>
      <Centre key={i}>
        <Obliteration taille={110} className="oblitere -rotate-6 text-brume" />
        <h1 className="titre clac text-center text-[2.4em] text-brume">{m.titre}</h1>
        <p className="titre monte text-center" style={{ fontSize: m.texte.length > 60 ? "2.2em" : "2.8em", "--retard": "600ms" } as CSSProperties}>{m.texte}</p>
      </Centre>
    </Ecran>
  );
}

/** Trois marches ; une place partagée met plusieurs noms sur la même. */
export function Marches({ rangs, debut }: { rangs: Classe[]; debut: number }) {
  const marches = [2, 1, 3].map((place) => ({ place, joueurs: rangs.filter((r) => r.place === place) }));
  const hauteur: Record<number, string> = { 1: "h-[7em]", 2: "h-[5.6em]", 3: "h-[4.7em]" };
  const ordre: Record<number, number> = { 3: 0, 2: 1, 1: 2 };
  const presentes = marches.filter((m) => m.joueurs.length);
  return (
    <ol className="flex items-end gap-[0.3em]">
      {presentes.map(({ place, joueurs }) => (
        <li key={place} className="monte flex min-w-0 flex-1 flex-col text-center" style={{ "--retard": `${debut + ordre[place] * 450}ms` } as CSSProperties}>
          <div className="pb-[0.4em]">
            {joueurs.slice(0, 4).map((j) => (
              <p key={j.index} className="titre font-bold" style={{ fontSize: j.nom.length > 14 ? "1.05em" : joueurs.length > 2 ? "1.3em" : corps(j.nom, 1.7) }}>{j.nom}</p>
            ))}
            {joueurs.length > 4 && <p className="titre text-[1.05em]">et {joueurs.length - 4} autres</p>}
          </div>
          <div className={`${hauteur[place]} flex flex-col items-center justify-center gap-[0.2em] ${place === 1 ? "bg-or text-nuit" : "bg-papier text-nuit"}`}>
            <span className="chiffres text-[3em] font-black">{place}</span>
            <span className="titre text-[1.1em]">{joueurs[0].points} points</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Du dernier au premier, puis le podium : 3,5 s en tout quel que soit le nombre de joueurs. */
export function calendrier(rangs: Classe[]) {
  const suite = rangs.filter((r) => r.place > 3);
  const pas = Math.min(200, 1800 / Math.max(1, suite.length));
  return { suite, retard: (i: number) => (suite.length - 1 - i) * pas, podium: suite.length * pas + 200 };
}

export function PodiumFinal({ rejouer }: { rejouer: () => void }) {
  const p = usePartie();
  const moi = useMoi();
  const rangs = pointsFinaux(p);
  const { suite, retard, podium } = calendrier(rangs);
  const mien = rangs.find((r) => r.index === moi)!;
  const relancer = !tientLeGuichet(p, moi) ? undefined : p.vrai ? <Sceller onScelle={rejouer}>Rejouer la soirée</Sceller> : <Bouton onClick={rejouer}>Rejouer la soirée</Bouton>;
  return (
    <Ecran action={relancer}>
      <h1 className="titre pb-[0.4em] text-center text-[2.2em]">{mien.place === 1 ? "Tu gagnes la nuit !" : `Tu finis ${mien.place}e.`}</h1>
      <Marches rangs={rangs} debut={podium} />
      <div className="mt-[0.5em] min-h-0 flex-1">
      <Liste pas={PAS_RANG} label="Suite du classement" vers={Math.max(0, suite.findIndex((r) => r.index === moi))}>
        {suite.map((r, i) => (
          <Rang key={r.index} place={r.place} nom={r.nom} points={r.points} moi={r.index === moi} retard={retard(i)} />
        ))}
      </Liste>
      </div>
    </Ecran>
  );
}
