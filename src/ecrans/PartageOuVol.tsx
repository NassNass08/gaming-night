"use client";

import { Cachet } from "@/components/Cachet";
import { Empreinte, Sceau } from "@/components/Sceau";
import { ChronoCercle } from "@/components/ChronoCercle";
import { Pastille } from "@/components/Pastille";
import { PileDeJetons } from "@/components/PileDeJetons";
import { Attente, Consigne, Ecran, Liste, Picto, Pli } from "@/components/ui";
import { boutonsInverses, cagnotte, classement, duelEnCours, historique, lire, paireEcoutee, paires, reste, useMoi, usePartie, type Partie } from "@/lib/partie";
import type { Main } from "@/lib/regles";
import { DuelSynchrone, MOTS } from "./Revelation";

type Props = { finale?: boolean };

function maPaire(p: Partie, finale: boolean, moi: number) {
  const { paires: toutes, parieur } = paires(p, finale);
  const mienne = toutes.find((q) => q.includes(moi));
  return { toutes, parieur: parieur === moi, adversaire: mienne ? (mienne[0] === moi ? mienne[1] : mienne[0]) : null };
}

const QUAND = ["Dernier choix", "Juste avant", "Encore avant"];
/** Ce qu'il a déjà fait aux autres, du plus récent au plus ancien. */
function Historique({ mains }: { mains: Main[] }) {
  return (
    <ul className="verre w-full rounded-panneau px-[18px] py-[2px]" aria-label="Ses choix passés">
      {mains.slice(-3).reverse().map((m, i) => (
        <li key={i} className="filet flex h-[48px] items-center gap-[10px]"><Picto main={m} className="h-[20px] w-[20px] text-brume" /><span className="flex-1 text-left text-brume">{QUAND[i]}</span><b>{MOTS[m]}</b></li>
      ))}
    </ul>
  );
}

/** Deux joueurs côte à côte, l'un un peu sous l'autre. */
export const Duo = ({ paire, taille }: { paire: readonly number[]; taille: number }) => <span className="flex shrink-0">{paire.map((j, i) => <Pastille key={j} j={j} taille={taille} className={i ? "-ml-[0.45em]" : ""} />)}</span>;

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
        <Consigne className="py-[14px]">Choisis la paire à espionner</Consigne>
        <Liste label="Paires">
          {toutes.map((q, i) => (
            <li key={i} className="pb-[10px]">
              <button type="button" aria-pressed={choisie === String(i)} onClick={() => p.repondre(cle, moi, String(i))} className={`touche flex min-h-[72px] w-full items-center gap-[14px] rounded-carte px-[16px] text-left font-semibold leading-[1.15] ${choisie === String(i) ? "papier" : "verre"}`}>
                <Duo paire={q} taille={2.5} />{q.map((j) => p.joueurs[j]).join(" et ")}
              </button>
            </li>
          ))}
        </Liste>
      </Ecran>
    );
  }
  const nom = p.joueurs[adversaire];
  const passe = historique(p, finale, adversaire);
  const place = classement(p).find((c) => c.index === adversaire)!.place;
  return (
    <Ecran titre={nomDuJeu(p, finale)}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[min(26px,3cqh)] text-center">
        <Pastille j={adversaire} taille={9} className="clac [font-size:min(17px,2cqh)]" />
        <h1 className={nom.length > 14 ? "consigne" : "affiche"}>Retrouve {nom}</h1>
        {passe.length > 0 ? <Historique mains={passe} /> : <p className="text-[18px] text-brume">Aucun passé connu. Méfiance.</p>}
        {finale && <p className="font-semibold">{place === 1 ? "En tête du classement" : `${place}e du classement`}</p>}
      </div>
      <p className="shrink-0 pb-[6px] text-center text-brume">{absent(p, adversaire) ? "Pas là\u00a0? L'app partagera à sa place." : "Installez-vous face à face"}</p>
    </Ecran>
  );
}

export function Negociation({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { adversaire } = maPaire(p, finale, moi);
  const duo = adversaire === null ? paireEcoutee(p, finale, moi) : [moi, adversaire];
  const s = reste(p);
  return (
    <Ecran titre={nomDuJeu(p, finale)} sansChrono>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-evenly text-center">
        <div className="flex w-full justify-between px-[12px]">
          {duo.map((j) => (
            <span key={j} className="flex w-[42%] flex-col items-center gap-[8px] font-semibold leading-[1.15]"><Pastille j={j} taille={4.6} /><span className="line-clamp-2">{j === moi ? "Toi" : p.joueurs[j]}</span></span>
          ))}
        </div>
        {/* Le chrono entoure ce qu'on se dispute. */}
        <div className="[font-size:min(17px,1.95cqh)]">
          <ChronoCercle reste={s ?? 0} duree={p.phase.duree ?? 1} taille={17} or><PileDeJetons valeur={cagnotte(p, finale)} taille={6.4} /></ChronoCercle>
        </div>
        <div>
          <h1 className="consigne">{adversaire === null ? "Écoute-les bien" : absent(p, adversaire) ? <>Pas là&nbsp;?<br />L&apos;app partagera</> : <>Promets-lui<br />quelque chose</>}</h1>
          {s !== null && <p className="pt-[6px] text-[18px] text-brume" role="timer">Il reste <span className="chiffres">{s}</span> seconde{s > 1 ? "s" : ""}</p>}
        </div>
      </div>
    </Ecran>
  );
}

export function Choix({ finale = false }: Props) {
  const p = usePartie();
  const moi = useMoi();
  const { adversaire } = maPaire(p, finale, moi);
  const cle = finale ? "fin-choix" : "pv-choix";
  const scelle = lire(p, cle, moi) !== null;
  if (adversaire === null) {
    const duo = paireEcoutee(p, finale, moi);
    const noms = duo.map((j) => p.joueurs[j]).join(" et ");
    return (
      <Ecran titre="Parieur">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[18px] text-center">
          <Duo paire={duo} taille={5.2} />
          <h1 className={noms.length > 22 ? "titre text-[1.6em]" : "consigne"}>{scelle ? "C'est scellé" : <>Tu les crois,<br />{noms}&nbsp;?</>}</h1>
          {scelle && <Sceau taille={132} className="clac" />}
          {scelle && <Attente phase={cle} />}
        </div>
        {!scelle && (
          <div className="shrink-0 space-y-[12px]">
            {([["partage", "Miser sur le partage"], ["un-vol", "Miser sur un vol"], ["deux-vols", "Miser sur deux vols"]] as const).map(([v, mot]) => (
              <Pli key={v} onScelle={() => p.repondre(cle, moi, v)}>{mot}</Pli>
            ))}
            <p className="pt-[4px] text-center text-brume">{cagnotte(p, finale) / 2} point{cagnotte(p, finale) > 2 ? "s" : ""} si tu vois juste</p>
          </div>
        )}
      </Ecran>
    );
  }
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
