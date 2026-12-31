"use client";

import { Cachet } from "@/components/Cachet";
import { Empreinte, Sceau } from "@/components/Sceau";
import { TimbreValeur } from "@/components/Timbre";
import { Attente, Centre, Consigne, corps, Ecran, GrandChrono, Liste, Picto, Pli } from "@/components/ui";
import { boutonsInverses, cagnotte, classement, duelEnCours, historique, lire, paireEcoutee, paires, useMoi, usePartie, type Partie } from "@/lib/partie";
import type { Main } from "@/lib/regles";
import { DuelSynchrone, MOTS } from "./Revelation";

type Props = { finale?: boolean };

function maPaire(p: Partie, finale: boolean, moi: number) {
  const { paires: toutes, parieur } = paires(p, finale);
  const mienne = toutes.find((q) => q.includes(moi));
  return { toutes, parieur: parieur === moi, adversaire: mienne ? (mienne[0] === moi ? mienne[1] : mienne[0]) : null };
}

function Historique({ mains }: { mains: Main[] }) {
  return (
    <ul className="flex flex-wrap gap-[0.4em]" aria-label="Ses choix passés">
      {mains.slice(-4).map((m, i) => (
        <li key={i} className="flex items-center gap-[0.4em] rounded-lettre bg-papier px-[0.5em] py-[0.35em] font-semibold text-encre"><Picto main={m} className="h-[1.1em] w-[1.1em]" />{m === "vol" ? "Vol" : "Partage"}</li>
      ))}
    </ul>
  );
}

const absent = (p: Partie, j: number) => p.vrai?.absents.includes(j) ?? false;

/** Sur la vraie partie, on sait à quelle manche on est. */
function nomDuJeu(p: Partie, finale: boolean) {
  const m = p.vrai?.vue.manche;
  return finale ? "Grande Finale" : m ? `Manche ${m.numero} sur ${p.vrai!.vue.reglages.manches}` : "Partage ou Vol";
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
        <Consigne className="py-[0.8em]">Choisis la paire à espionner.</Consigne>
        <div className="min-h-0 flex-1">
        <Liste pas="4.5em" label="Paires">
          {toutes.map(([a, b], i) => (
            <li key={i} className="h-[4.5em]">
              <button type="button" aria-pressed={choisie === String(i)} onClick={() => p.repondre(cle, moi, String(i))} className={`touche h-[4em] w-full rounded-lettre border-2 px-[0.7em] text-left font-semibold leading-[1.1] ${choisie === String(i) ? "border-papier bg-papier text-encre" : "border-trait-nuit"}`}>
                {p.joueurs[a]} et {p.joueurs[b]}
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
        <h1>
          <span className="block pb-[0.3em] text-brume">{finale ? "Dernier duel. Retrouve" : "Retrouve"}</span>
          <span className={`${corps(nom)} block`}>{nom}</span>
        </h1>
        {finale && <p>{place === 1 ? "En tête du classement" : `${place}e du classement`}</p>}
        <div className="w-full space-y-[0.6em]">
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
        <Consigne>
          {adversaire === null ? `Écoute ${espionnes.join(" et ")}.` : absent(p, adversaire) ? `${p.joueurs[adversaire]} a disparu. L'app partagera.` : `Promets à ${p.joueurs[adversaire]} de partager.`}
        </Consigne>
        <GrandChrono />
        <div className="flex items-center gap-[1em]">
          <span className="w-[4em] -rotate-6 [&>svg]:h-auto [&>svg]:w-full"><TimbreValeur valeur={cagnotte(p, finale)} or={finale} /></span>
          <p className="max-w-[8em] font-semibold">La cagnotte à se disputer</p>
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
  const scelle = lire(p, cle, moi) !== null;
  if (adversaire === null && scelle)
    return (
      <Ecran titre={nomDuJeu(p, finale)}>
        <Centre>
          <Sceau taille={132} className="clac" />
          <Consigne aide="Trop tard pour les remords.">C&apos;est scellé.</Consigne>
          <Attente phase={cle} />
        </Centre>
      </Ecran>
    );
  if (adversaire === null)
    return (
      <Ecran titre={nomDuJeu(p, finale)}>
        <Centre><Consigne aide="Garde le doigt appuyé sur ta mise.">Ils vont faire quoi&nbsp;?</Consigne></Centre>
        <div className="space-y-[16px]">
          {([["partage", "Miser sur le partage"], ["un-vol", "Miser sur un vol"], ["deux-vols", "Miser sur deux vols"]] as const).map(([v, mot]) => (
            <Pli key={v} onScelle={() => p.repondre(cle, moi, v)}>{mot}</Pli>
          ))}
        </div>
      </Ecran>
    );
  const mains: Main[] = boutonsInverses(p, finale, moi) ? ["vol", "partage"] : ["partage", "vol"];
  const nom = p.joueurs[adversaire];
  const aide = !scelle ? "Garde le doigt pour sceller ton choix" : lire(p, cle, adversaire) === null ? `${nom} réfléchit encore` : "On attend les autres duels";
  return (
    <Ecran titre={<>Cagnotte <b className="chiffres text-[19px]">{cagnotte(p, finale)}</b></>}>
      <div className="grid min-h-[5.6em] flex-1 content-center text-center">
        <h1 className={nom.length > 12 && !scelle ? "titre text-[1.75em]" : "titre text-[2.45em]"}>{scelle ? <>Trop tard pour<br />changer d&apos;avis</> : <>{nom} te fait<br />confiance</>}</h1>
        <p className="pt-[8px] text-[18px] leading-[1.25] text-brume" role="status">{aide}</p>
      </div>
      {/* Une fois scellées, les deux lettres montrent le même dos : personne ne voit laquelle porte la cire. */}
      <div className="mb-[10px] grid h-[min(384px,58cqh)] shrink-0 grid-cols-2 gap-[14px]">
        {mains.map((m) => (
          <div key={m} className="retourne" data-dos={scelle}>
            <div className="face" inert={scelle}>
              <Cachet className="h-full w-full" onScelle={() => p.repondre(cle, moi, m)}>
                <span className="papier flex h-full flex-col items-center justify-between rounded-panneau pb-[20%] pt-[38px]">
                  <span className="titre text-[2.12em]">{MOTS[m]}</span>
                  <Empreinte taille={112} />
                </span>
              </Cachet>
            </div>
            <div className="face face-dos papier grid place-items-center rounded-panneau" aria-hidden><Sceau taille={134} /></div>
          </div>
        ))}
      </div>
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
      <DuelSynchrone duel={duel} moi={moi} cagnotte={mise} note={note} />
    </Ecran>
  );
}
