"use client";

import { CachetPose } from "@/components/cire";
import { TimbreValeur } from "@/components/Timbre";
import { Attente, Centre, Chrono, Consigne, corps, Ecran, Liste, Sceller, Tuiles } from "@/components/ui";
import { cagnotte, classement, historique, lire, main, paireEnCours, paires, useMoi, usePartie, type Partie } from "@/lib/partie";
import { ordreRevelation, resultatPari, type Main } from "@/lib/regles";
import { Revelation } from "./Revelation";

type Props = { finale?: boolean };

function maPaire(p: Partie, finale: boolean, moi: number) {
  const { paires: toutes, parieur } = paires(p, finale);
  const mienne = toutes.find((q) => q.includes(moi));
  return { toutes, parieur: parieur === moi, adversaire: mienne ? (mienne[0] === moi ? mienne[1] : mienne[0]) : null };
}

/** La paire que le parieur a choisi d'écouter (la première s'il n'a rien dit). */
const paireEcoutee = (p: Partie, finale: boolean, moi: number, toutes: [number, number][]) => toutes[Number(p.reponses[`${finale ? "fin" : "pv"}-rencontre:${moi}`] ?? 0)] ?? toutes[0];

function Historique({ mains }: { mains: Main[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-[0.4em]" aria-label="Ses choix passés">
      {mains.map((m, i) => (
        <li key={i} className={`titre px-[0.5em] py-[0.35em] text-[1.2em] ${m === "vol" ? "bg-vermillon-fonce text-papier" : "bg-papier text-nuit"}`}>{m === "vol" ? "Vol" : "Partage"}</li>
      ))}
    </ul>
  );
}

const nomDuJeu = (finale: boolean) => (finale ? "Grande Finale" : "Partage ou Vol");

export function Rencontre({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { toutes, adversaire } = maPaire(p, finale, moi);
  if (adversaire === null) {
    const cle = finale ? "fin-rencontre" : "pv-rencontre";
    const choisie = p.reponses[`${cle}:${moi}`];
    return (
      <Ecran titre={nomDuJeu(finale)}>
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
  const place = classement(p).find((c) => c.index === adversaire)!.place;
  return (
    <Ecran titre={nomDuJeu(finale)}>
      <Centre>
        <h1 className="text-center">
          <span className="titre block text-[1.8em] text-brume">{finale ? "Dernier duel. Retrouve" : "Retrouve"}</span>
          <span className="titre block font-black" style={{ fontSize: corps(nom, 5.4) }}>{nom}</span>
        </h1>
        {finale && <p className="titre text-[1.4em]">{place === 1 ? "En tête du classement" : `${place}e du classement`}</p>}
        <div className="mt-[0.6em] w-full space-y-[0.6em] text-center">
          <p className="text-brume">Ses choix de la soirée</p>
          <Historique mains={historique(p, finale, adversaire)} />
        </div>
      </Centre>
    </Ecran>
  );
}

export function Negociation({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { toutes, adversaire } = maPaire(p, finale, moi);
  const espionnes = paireEcoutee(p, finale, moi, toutes).map((j) => p.joueurs[j]);
  return (
    <Ecran titre={nomDuJeu(finale)} sansChrono>
      <Centre className="!justify-evenly">
        <Consigne taille={adversaire === null ? corps(espionnes.join(" et "), 2.6) : corps(p.joueurs[adversaire], 2.8)}>
          {adversaire === null ? `Écoute ${espionnes.join(" et ")}.` : `Promets à ${p.joueurs[adversaire]} de partager.`}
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
      <Ecran titre={nomDuJeu(finale)}>
        <Centre>
          <CachetPose taille={150} className="clac" />
          <Consigne aide="Ne te retourne pas.">C&apos;est cacheté.</Consigne>
          <Attente phase={cle} />
        </Centre>
      </Ecran>
    );
  if (adversaire === null)
    return (
      <Ecran titre={nomDuJeu(finale)}>
        <Centre><Consigne>Ils vont faire quoi&nbsp;?</Consigne></Centre>
        <div className="space-y-[0.5em]">
          {([["partage", "Miser sur le partage"], ["un-vol", "Miser sur un vol"], ["deux-vols", "Miser sur deux vols"]] as const).map(([v, mot]) => (
            <Sceller key={v} onScelle={() => p.repondre(cle, moi, v)}>{mot}</Sceller>
          ))}
        </div>
      </Ecran>
    );
  // La place des deux boutons change d'un téléphone et d'une manche à l'autre : le geste ne dit rien au voisin.
  const tuiles = [{ valeur: "partage", mot: "Partage" }, { valeur: "vol", mot: "Vol" }];
  if ((moi * 7 + (finale ? 1 : 0)) % 3 === 0) tuiles.reverse();
  return (
    <Ecran titre={nomDuJeu(finale)} action={<Tuiles hauteur="11.5em" choix={tuiles} onChoix={(v) => p.repondre(cle, moi, v)} />}>
      <Centre><Consigne taille="3.4em" aide="Garde le doigt appuyé.">Dos à dos.<br />Tu fais quoi&nbsp;?</Consigne></Centre>
    </Ecran>
  );
}

export function ResultatPaires({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { toutes, parieur } = maPaire(p, finale, moi);
  const ordre = ordreRevelation(toutes, (j) => main(p, finale, j));
  const i = paireEnCours(p, ordre.length);
  const [a, b] = ordre[i];
  const aMoi = a === moi || b === moi;
  const [haut, bas] = b === moi || !aMoi ? [a, b] : [b, a];
  const mise = cagnotte(p, finale);
  let note: string | undefined;
  if (parieur && paireEcoutee(p, finale, moi, toutes) === ordre[i]) {
    const gagne = lire(p, finale ? "fin-choix" : "pv-choix", moi) === resultatPari(main(p, finale, a), main(p, finale, b));
    note = gagne ? `Pari gagné : +${mise / 2} pour toi.` : "Pari perdu.";
  }
  return (
    <Ecran titre={`Duel ${i + 1} sur ${ordre.length}`} sansChrono>
      <Revelation key={i} haut={{ nom: p.joueurs[haut], main: main(p, finale, haut) }} bas={{ nom: aMoi ? "Toi" : p.joueurs[bas], main: main(p, finale, bas) }} cagnotte={mise} aMoi={aMoi} or={finale} note={note} />
    </Ecran>
  );
}
