"use client";

import { CachetPose } from "@/components/cire";
import { TimbreValeur } from "@/components/Timbre";
import { Attente, Centre, Chrono, Consigne, corps, Ecran, Liste, Sceller, Tuiles } from "@/components/ui";
import { boutonsInverses, cagnotte, classement, duelEnCours, historique, lire, paireEcoutee, paires, useMoi, usePartie, type Partie } from "@/lib/partie";
import type { Main } from "@/lib/regles";
import { DuelSynchrone } from "./Revelation";

type Props = { finale?: boolean };

function maPaire(p: Partie, finale: boolean, moi: number) {
  const { paires: toutes, parieur } = paires(p, finale);
  const mienne = toutes.find((q) => q.includes(moi));
  return { toutes, parieur: parieur === moi, adversaire: mienne ? (mienne[0] === moi ? mienne[1] : mienne[0]) : null };
}

function Historique({ mains }: { mains: Main[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-[0.4em]" aria-label="Ses choix passés">
      {mains.map((m, i) => (
        <li key={i} className={`titre px-[0.5em] py-[0.35em] text-[1.2em] ${m === "vol" ? "bg-vermillon-fonce text-papier" : "bg-papier text-nuit"}`}>{m === "vol" ? "Vol" : "Partage"}</li>
      ))}
    </ul>
  );
}

const absent = (p: Partie, j: number) => p.vrai?.absents.includes(j) ?? false;

/** Sur la vraie partie, on sait à quelle manche on est. */
function nomDuJeu(p: Partie, finale: boolean) {
  const m = p.vrai?.vue.manche;
  return finale ? "Grande Finale" : m ? `Manche ${m.numero} sur 4` : "Partage ou Vol";
}

export function Rencontre({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { toutes, adversaire } = maPaire(p, finale, moi);
  if (adversaire === null) {
    const cle = finale ? "fin-rencontre" : "pv-rencontre";
    const choisie = p.reponses[`${cle}:${moi}`];
    return (
      <Ecran titre={nomDuJeu(p, finale)}>
        <Consigne taille="2.2em" className="py-[0.4em]">Choisis la paire à espionner.</Consigne>
        <div className="min-h-0 flex-1">
        <Liste pas="3.9em" label="Paires">
          {toutes.map(([a, b], i) => (
            <li key={i} className="h-[3.9em]">
              <button type="button" aria-pressed={choisie === String(i)} onClick={() => p.repondre(cle, moi, String(i))} className={`h-[3.5em] w-full px-[0.7em] text-left font-medium transition-transform duration-150 active:scale-[0.98] ${choisie === String(i) ? "bg-papier text-nuit" : "bg-nuit-claire"}`}>
                <span className="block truncate">{p.joueurs[a]}</span>
                <span className="block truncate">{p.joueurs[b]}</span>
              </button>
            </li>
          ))}
        </Liste>
        </div>
      </Ecran>
    );
  }
  const nom = p.joueurs[adversaire];
  const passe = historique(p, finale, adversaire);
  const place = classement(p).find((c) => c.index === adversaire)!.place;
  return (
    <Ecran titre={nomDuJeu(p, finale)}>
      <Centre>
        <h1 className="text-center">
          <span className="titre block text-[1.8em] text-brume">{finale ? "Dernier duel. Retrouve" : "Retrouve"}</span>
          <span className="titre block font-black" style={{ fontSize: corps(nom, 5.4) }}>{nom}</span>
        </h1>
        {finale && <p className="titre text-[1.4em]">{place === 1 ? "En tête du classement" : `${place}e du classement`}</p>}
        <div className="mt-[0.6em] w-full space-y-[0.6em] text-center">
          {passe.length > 0 && <p className="text-brume">Ses choix de la soirée</p>}
          {passe.length > 0 ? <Historique mains={passe} /> : <p>Aucun passé connu. Méfiance.</p>}
          {absent(p, adversaire) && <p className="font-semibold">Pas là&nbsp;? L&apos;app partagera à sa place.</p>}
        </div>
      </Centre>
    </Ecran>
  );
}

export function Negociation({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { adversaire } = maPaire(p, finale, moi);
  const espionnes = paireEcoutee(p, finale, moi).map((j) => p.joueurs[j]);
  return (
    <Ecran titre={nomDuJeu(p, finale)} sansChrono>
      <Centre className="!justify-evenly">
        <Consigne taille={adversaire === null ? corps(espionnes.join(" et "), 2.6) : corps(p.joueurs[adversaire], 2.8)}>
          {adversaire === null ? `Écoute ${espionnes.join(" et ")}.` : absent(p, adversaire) ? `${p.joueurs[adversaire]} a disparu. L'app partagera.` : `Promets à ${p.joueurs[adversaire]} de partager.`}
        </Consigne>
        <Chrono className="text-[7.4em]" />
        <div className="flex items-center gap-[1em]">
          <span className="w-[5.4em] -rotate-6 [&>svg]:h-auto [&>svg]:w-full"><TimbreValeur valeur={cagnotte(p, finale)} or={finale} /></span>
          <p className="titre max-w-[6em] text-[1.6em]">La cagnotte à se disputer</p>
        </div>
      </Centre>
    </Ecran>
  );
}

export function Choix({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { adversaire } = maPaire(p, finale, moi);
  const cle = finale ? "fin-choix" : "pv-choix";
  if (lire(p, cle, moi))
    return (
      <Ecran titre={nomDuJeu(p, finale)}>
        <Centre>
          <CachetPose taille={150} className="clac" />
          <Consigne aide="Ne te retourne pas.">C&apos;est cacheté.</Consigne>
          <Attente phase={cle} />
        </Centre>
      </Ecran>
    );
  if (adversaire === null)
    return (
      <Ecran titre={nomDuJeu(p, finale)}>
        <Centre><Consigne>Ils vont faire quoi&nbsp;?</Consigne></Centre>
        <div className="space-y-[0.5em]">
          {([["partage", "Miser sur le partage"], ["un-vol", "Miser sur un vol"], ["deux-vols", "Miser sur deux vols"]] as const).map(([v, mot]) => (
            <Sceller key={v} onScelle={() => p.repondre(cle, moi, v)}>{mot}</Sceller>
          ))}
        </div>
      </Ecran>
    );
  const tuiles = [{ valeur: "partage", mot: "Partage" }, { valeur: "vol", mot: "Vol" }];
  if (boutonsInverses(p, finale, moi)) tuiles.reverse();
  return (
    <Ecran titre={nomDuJeu(p, finale)} action={<Tuiles hauteur="11.5em" choix={tuiles} onChoix={(v) => p.repondre(cle, moi, v)} />}>
      <Centre><Consigne taille="3.4em" aide="Garde le doigt appuyé.">Dos à dos.<br />Tu fais quoi&nbsp;?</Consigne></Centre>
    </Ecran>
  );
}

export function ResultatPaires({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const duel = duelEnCours(p, finale, moi);
  if (!duel) return null;
  const mise = cagnotte(p, finale);
  const note = duel.pari === null ? undefined : duel.pari ? `Pari gagné : +${mise / 2} pour toi.` : "Pari perdu.";
  return (
    <Ecran titre={`Duel ${duel.rang + 1} sur ${duel.total}`} sansChrono>
      <DuelSynchrone duel={duel} moi={moi} cagnotte={mise} or={finale} note={note} />
    </Ecran>
  );
}
