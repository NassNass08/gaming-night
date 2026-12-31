"use client";

import { useState } from "react";
import { Jeton } from "@/components/Jeton";
import { Lettre } from "@/components/Lettre";
import { Pastille } from "@/components/Pastille";
import { Interrupteur } from "@/components/Reglage";
import { Verre } from "@/components/Verre";
import { Centre, Consigne, Liste, minutes, Sceller, Second, Tuiles } from "@/components/ui";
import { LIEUX, type Lieu } from "@/lib/contenu";
import { useMoi, usePartie } from "@/lib/partie";
import type { LettreLue } from "@/lib/vue";
import { useVrai } from "./Guichet";
import { TexteDeLettre } from "./Soiree";

/** Le même écran pour tous, que l'on ait un pacte, une mission ou rien : de loin, rien ne dit qui a quoi. */
export function PageLettres({ fermer }: { fermer: () => void }) {
  const v = useVrai();
  const { pacte, mission } = v.vue.poche;
  const declarable = !pacte && mission && mission.genre !== "duel" && !mission.attend;
  const lettre: LettreLue = pacte ? { ...pacte } : (declarable
    ? { titre: mission.titre, texte: mission.texte, note: mission.note, choix: { A: { texte: "C'est réussi", effet: mission.genre === "equipe" ? "Un témoin doit confirmer." : "Quelqu'un doit confirmer." }, B: { texte: "Pas encore", effet: "Rien ne change." } } }
    : mission ? { titre: mission.titre, texte: mission.texte, note: mission.attend ? (mission.temoin ? `${mission.temoin} doit confirmer sur son téléphone.` : "On attend la réponse.") : mission.note }
    : { texte: "Rien à décider pour l'instant. Garde l'air occupé." });
  const fin = pacte ? pacte.fin : mission?.fin;
  // Le temps qui reste prend la place de la durée de départ : une ligne de moins sur un petit écran.
  if (fin) {
    const encore = `Encore ${minutes(Math.max(0, Math.ceil((fin - v.maintenant()) / 1000)))}.`;
    const note = lettre.note ?? "";
    const place = /(Tu as )?\d+ minutes\./;
    lettre.note = place.test(note) ? note.replace(place, encore) : `${note} ${encore}`.trim();
  }
  const choisir = (valeur: string) => {
    if (pacte) void v.agir({ type: "trancher", pacte: pacte.id, valeur: valeur as "A" | "B" });
    else if (declarable && valeur === "A") void v.agir({ type: "mission" });
    fermer();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[12px]">
      <Lettre className="flex-1" repos={<Consigne aide="Garde le doigt sur la lettre pour la lire.">Lis, puis scelle A ou B.</Consigne>}>
        <TexteDeLettre lettre={lettre} />
      </Lettre>
      <Tuiles choix={[{ valeur: "A", mot: "A" }, { valeur: "B", mot: "B" }]} onChoix={choisir} />
    </div>
  );
}

const ISSUES = { juste: "démasqué", faux: "raté", rendu: "pour rien" };

export function PageDemasquer() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const [cible, setCible] = useState<number | null>(null);
  const { essais, faites } = v.vue.demasquer;
  const reste = `${essais} essai${essais > 1 ? "s" : ""} pour la soirée`;
  const vise = v.vue.joueurs.findIndex((j) => j.siege === cible);
  const issue = faites.find((f) => f.siege === cible)?.issue;
  if (cible !== null && issue)
    return (
      <>
        <Centre className="items-center text-center">
          <span className="relative">
            <Pastille j={vise} taille={7.4} />
            {issue !== "rendu" && <Jeton taille={3.4} className="clac absolute -bottom-[0.4em] -right-[1.4em]">{issue === "juste" ? "+2" : "+1"}</Jeton>}
          </span>
          <Consigne corps="affiche" aide={issue === "juste" ? "+2 pour toi, sous pli. Sa mission est perdue, ton essai est gardé." : issue === "faux" ? `${p.joueurs[vise]} gagne 1 point. Il te reste ${reste}.` : "Sa mission se fait au grand jour. Ton essai est rendu."}>
            {issue === "juste" ? "Bien vu." : issue === "faux" ? "Perdu." : "Coup pour rien."}
          </Consigne>
        </Centre>
        <Second onClick={() => setCible(null)}>Voir les autres suspects</Second>
      </>
    );
  if (cible !== null)
    return (
      <>
        <Centre className="items-center gap-[min(1.2em,2cqh)] text-center"><Pastille j={vise} taille={7.4} className="[font-size:min(17px,1.55cqh)]" /><Consigne aide={`Dis-le d'abord à voix haute, puis scelle. Il te reste ${reste}.`}>{p.joueurs[vise]} a une mission&nbsp;?</Consigne></Centre>
        <Sceller onScelle={() => void v.agir({ type: "accuser", siege: cible }).then((r) => r === null && setCible(null))}>Accuser {p.joueurs[vise]}</Sceller>
        <div className="pt-[16px]"><Second onClick={() => setCible(null)}>Choisir quelqu&apos;un d&apos;autre</Second></div>
      </>
    );
  return (
    <>
      <p className="pb-[0.6em] text-brume">{essais ? `Qui a une mission secrète ? Il te reste ${reste}.`.replace(" ?", "\u00a0?") : "Plus d'essai. Tu peux toujours accuser pour le plaisir."}</p>
      <Verre className="flex min-h-0 flex-col overflow-hidden px-[18px] py-[2px]"><Liste label="Suspects">
        {v.vue.joueurs.flatMap((j, i) => {
          const f = faites.find((x) => x.siege === j.siege);
          return i === moi || j.retire ? [] : [
            <li key={j.siege} className="filet">
              <button type="button" disabled={!essais || f !== undefined} onClick={() => setCible(j.siege)} className="touche flex h-[56px] w-full items-center gap-[0.7em] text-left disabled:text-brume">
                <Pastille j={i} taille={2.1} className={f ? "opacity-50" : ""} />
                <span className="min-w-0 flex-1 truncate font-medium">{p.joueurs[i]}</span>
                {f && <span className="shrink-0 text-[15px]">{ISSUES[f.issue]}</span>}
              </button>
            </li>,
          ];
        })}
      </Liste></Verre>
    </>
  );
}

/** Réservé à l'hôte : là où les lettres peuvent envoyer du monde. */
export function PageLieux() {
  const v = useVrai();
  const fermes = v.vue.courrier?.lieuxFermes ?? [];
  return (
    <div className="flex flex-1 flex-col gap-[16px]">
      <p className="text-brume">Aucune lettre n&apos;enverra quelqu&apos;un dans un lieu fermé.</p>
      <Verre className="px-[18px] py-[2px]">
        {(Object.keys(LIEUX) as Lieu[]).map((l) => <Interrupteur key={l} nom={LIEUX[l]} etat={fermes.includes(l) ? "fermé" : "ouvert"} oui={!fermes.includes(l)} changer={() => void v.agir({ type: "lieu", lieu: l, ouvert: fermes.includes(l) })} />)}
      </Verre>
    </div>
  );
}
