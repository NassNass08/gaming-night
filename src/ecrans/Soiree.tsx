"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { Papier } from "@/components/Papier";
import { Disque, Pastille } from "@/components/Pastille";
import { Sceau } from "@/components/Sceau";
import { Verre } from "@/components/Verre";
import { Lettre } from "@/components/Lettre";
import { Obliteration } from "@/components/Timbre";
import { Attente, Bouton, Centre, Champ, Consigne, Ecran, Liste, minutes, Pli, Rang, Sceller, Tuiles } from "@/components/ui";
import { AMBIANCE, annonceDe, decrire, enveloppeDuSoir, MISSION, nommer, type Option } from "@/lib/contenu";
import { DUREE_ANNONCE } from "@/lib/enveloppes";
import { classement, DESTINATAIRE, lire, maPlace, tientLeGuichet, useMoi, usePartie, type Partie } from "@/lib/partie";
import { sonEnveloppe } from "@/lib/son";
import type { Vue } from "@/lib/vue";
import { Presents } from "./Guichet";

export function Accueil({ children }: { children?: ReactNode }) {
  const p = usePartie();
  return (
    <section className="relative flex h-full flex-col px-[20px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-[max(40px,7cqh)]">
      <h1 className="titre whitespace-nowrap text-[min(3.1em,8cqh)]">La Poste<br />de Minuit</h1>
      <div className="grid min-h-0 flex-1 place-items-center"><Enveloppe taille="min(17em,42cqh)" className="tombe -rotate-6" /></div>
      <p className="mb-[20px] text-pretty text-[18px] leading-[1.3] text-brume">Un guichet clandestin. Une seule nuit par an. Ce soir, tu as du courrier.</p>
      {children ?? <Bouton onClick={p.suivant}>Pousser la porte</Bouton>}
    </section>
  );
}

/** Avant d'entrer, la pastille n'a pas encore de couleur : elle la reçoit en prenant sa place. */
const Futur = ({ nom, teinte }: { nom: string; teinte?: number }) => {
  const lettre = nom.trim().slice(0, 1).toUpperCase();
  return teinte !== undefined && lettre ? <Disque key={lettre} teinte={teinte} taille={7.8} className="clac">{lettre}</Disque> : <span aria-hidden className="verre-doux chiffres grid h-[2.38em] w-[2.38em] place-items-center rounded-full text-[3.28em]">{lettre || "?"}</span>;
};
/** Une question, un champ : la pastille, la lettre ou l'enveloppe au-dessus. Tout tient au-dessus du clavier. */
export function Registre({ id, objet, question, aide, erreur, children }: { id: string; objet: { nom: string; teinte?: number } | null; question: string; aide: string; erreur: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center pt-[min(20px,2cqh)] text-center">
      {objet ? <Futur {...objet} /> : <Enveloppe taille="10.5em" className="-rotate-3" />}
      <label htmlFor={id} className="consigne pt-[min(30px,3.4cqh)]">{question.replace(" ?", "\u00a0?")}</label>
      <div className="w-full pt-[min(24px,2.6cqh)]">{children}</div>
      <p id={`${id}-aide`} role="status" className={`min-h-[2.6em] pt-[12px] ${erreur ? "font-semibold text-papier" : "text-brume"}`}>{erreur || aide}</p>
    </div>
  );
}

export function Prenom() {
  const p = usePartie();
  const moi = useMoi();
  const actif = p.manuel === moi;
  // Pire cas : un prénom déjà pris. L'app demande une initiale, pour que les deux Léa se retrouvent dans la pièce.
  const [nom, setNom] = useState(actif ? (p.pire ? "Léa" : "") : p.joueurs[moi]);
  const [erreur, setErreur] = useState(p.pire && actif ? "pris" : "");
  const messages: Record<string, string> = { vide: "Écris ton prénom pour entrer.", pris: "Ce prénom est pris. Ajoute une initiale." };

  function signer(e: React.FormEvent) {
    e.preventDefault();
    const propre = nom.trim().replace(/\s+/g, " ");
    if (!propre) return setErreur("vide");
    const pris = p.joueurs.some((j, i) => i !== moi && (j.toLowerCase() === propre.toLowerCase() || j.toLowerCase().replace(/ \w\.$/, "") === propre.toLowerCase()));
    if (pris) return setErreur("pris");
    p.nommer(propre);
    p.suivant();
  }

  return (
    <form onSubmit={signer} noValidate className="h-full">
      <Ecran titre="Le registre" action={<Bouton type="submit">Signer le registre</Bouton>}>
        <Registre id={`prenom-${moi}`} objet={{ nom, teinte: moi }} question="Tu t'appelles comment ?" aide="C'est le nom que tes amis verront." erreur={messages[erreur] ?? ""}>
          <Champ id={`prenom-${moi}`} aide={`prenom-${moi}-aide`} valeur={nom} onChange={(v) => { setNom(v); setErreur(""); }} erreur={Boolean(erreur)} />
        </Registre>
      </Ecran>
    </form>
  );
}

/** Un joueur arrive toutes les secondes ; moi, je suis déjà là. */
export const presents = (n: number, t: number) => Math.min(n, 3 + t);

export function Salon() {
  const p = usePartie();
  const moi = useMoi();
  const nb = presents(p.joueurs.length, p.t);
  const ordre = [moi, ...p.joueurs.map((_, j) => j).filter((j) => j !== moi)].slice(0, nb);
  const complet = nb === p.joueurs.length;
  return (
    <Ecran titre="Le salon" action={moi === 0 ? <Bouton onClick={p.suivant}>Ouvrir la soirée</Bouton> : <p className="flex min-h-[56px] items-center text-brume">{p.joueurs[0]} ouvre bientôt la soirée.</p>}>
      <h1 className="consigne py-[14px]">{nb} au guichet{complet ? "" : ", d'autres en chemin"}</h1>
      <Presents ordre={ordre} />
    </Ecran>
  );
}

/** `reste` en secondes ; null : on attend la réponse de la cible. */
type EnPoche = { mission: null | { texte: string; points: number; reste: number | null; refusee?: boolean }; points: number };

/** Ma poche : ce que personne d'autre ne voit. */
export function Poche({ mission, points }: EnPoche) {
  if (!mission && !points) return <p>Ta poche est vide. Pour l&apos;instant.</p>;
  return (
    <div className="space-y-[0.7em]">
      {mission && (
        <div>
          <p className="flex items-baseline justify-between"><b className="font-semibold">Ta mission</b>{mission.reste !== null && <span className="tabular-nums">{minutes(mission.reste)}</span>}</p>
          <p className="mt-[0.2em] leading-[1.25]">{mission.texte} <b>+{mission.points}</b></p>
          {(mission.reste === null || mission.refusee) && <p className="mt-[0.2em] text-encre-douce">{mission.reste === null ? "On attend la confirmation." : "Refusée une fois. Insiste."}</p>}
        </div>
      )}
      {points > 0 && (
        <p className={mission ? "border-t-2 border-papier-ombre pt-[0.5em]" : ""}><b className="font-semibold">{points} points sous pli.</b> Ils s&apos;ajoutent au podium.</p>
      )}
    </div>
  );
}

/**
 * L'écran le plus vu de la soirée : ma place, le classement, et ma poche qui dépasse du bas.
 * Le même pour tous : de loin, rien ne dit qui a une mission.
 */
export function EnAttendant({ poche, valider, children }: { poche: ReactNode; valider?: () => void; children?: ReactNode }) {
  const p = usePartie();
  const moi = useMoi();
  const rangs = classement(p);
  const place = maPlace(rangs, moi);
  return (
    <Ecran titre="Temps libre" className="!pb-0">
      <Lettre
        className="flex-1"
        pli="240px"
        deborde="100px"
        haut="calc(240px + 13.5em)"
        sceau={96}
        repos={
          <div className="flex min-h-0 flex-1 flex-col gap-[12px] pt-[6px]">
            <Verre className="flex shrink-0 items-center gap-[16px] px-[18px] py-[14px]">
              <Pastille j={moi} taille={3.3} />
              <h1 className="titre" style={{ fontSize: place.length > 30 ? 21 : 27 }}>{place}</h1>
            </Verre>
            <Verre className="flex min-h-[112px] flex-col overflow-hidden px-[18px] py-[2px]">
              <Liste label="Classement" vers={rangs.findIndex((c) => c.index === moi)}>
                {rangs.map((c) => <Rang key={c.index} j={c.index} place={c.place} nom={c.index === moi ? "Toi" : c.nom} points={c.points} moi={c.index === moi} />)}
              </Liste>
            </Verre>
            <button type="button" onClick={valider} className="touche shrink-0 text-left">
              <Papier className="flex items-center gap-[14px] px-[18px] py-[12px]">
                <svg viewBox="0 0 44 44" className="h-[40px] w-[40px] shrink-0" fill="none" stroke="var(--color-cire)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="22" cy="22" r="19" stroke="#C9D1DE" /><path d="M14 22.5l6 6 11-12" /></svg>
                <span className="leading-[1.25]"><b className="block font-bold">Valider ta mission</b><span className="text-[15px] text-encre-douce">Si ta poche en cache une</span></span>
              </Papier>
            </button>
            {children}
            <p className="mt-auto shrink-0 pb-[10px] text-center text-[15px] text-brume">Garde le doigt pour ouvrir ta poche</p>
          </div>
        }
      >
        {poche}
      </Lettre>
    </Ecran>
  );
}

export function TempsLibre() {
  const p = usePartie();
  const moi = useMoi();
  // Une mission pour un joueur sur trois ; chez les autres, la même poche est vide.
  const pleine = moi % 3 === 0;
  return <EnAttendant poche={<Poche mission={pleine ? { texte: nommer(MISSION.texte, p.joueurs[(moi + 1) % p.joueurs.length], ""), points: 3, reste: Math.max(0, 14 * 60 + 20 - p.t) } : null} points={pleine ? 3 : 0} />} />;
}

export function EnveloppeArrivee() {
  const p = usePartie();
  const moi = useMoi();
  // Dans la vraie partie, seuls le téléphone de l'hôte et la TV sonnent.
  const sonne = p.vrai ? tientLeGuichet(p, moi) : p.manuel === moi;
  useEffect(() => {
    if (sonne) sonEnveloppe();
  }, [sonne]);

  if (!p.vrai && lire(p, "env-arrivee", moi)) return <EnveloppeOuverte />;
  return (
    <Ecran action={<Sceller onScelle={() => p.repondre("env-arrivee", moi, "ouverte")}>Ouvrir l&apos;enveloppe</Sceller>}>
      <Centre>
        <Consigne aide="Peut-être pour toi. Peut-être pas.">Une enveloppe vient d&apos;arriver.</Consigne>
        <Enveloppe taille="17em" sceau={false} className="mx-auto -rotate-3" />
      </Centre>
    </Ecran>
  );
}

/** Ma lettre, vraie ou vide. */
function maLettre(p: Partie, moi: number): NonNullable<NonNullable<Vue["vague"]>["lettre"]> {
  if (p.vrai) return p.vrai.vue.vague?.lettre ?? { texte: "" };
  if (moi !== DESTINATAIRE) return { texte: AMBIANCE[moi % AMBIANCE.length] };
  const l = enveloppeDuSoir(p.pire);
  const [x, y] = [p.joueurs[1], p.joueurs[2]];
  const dire = (o: Option) => ({ texte: nommer(o.texte, x, y), effet: decrire(o, x, y) });
  return { texte: nommer(l.texte, x, y), choix: { A: dire(l.A), B: dire(l.B) } };
}

/** Même écran pour tous : seul le texte, lu doigt posé, dit si la lettre compte. */
export function EnveloppeOuverte() {
  const p = usePartie();
  const moi = useMoi();
  const lettre = maLettre(p, moi);
  if (lire(p, "env-lettre", moi))
    return (
      <Ecran>
        <Centre>
          <Sceau taille={96} className="clac" />
          <Consigne aide={p.vrai?.vue.attente ? "La suite commence juste après." : "Garde ton air innocent."}>C&apos;est scellé.</Consigne>
          <Attente phase="env-lettre" verbe="ont fini" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran action={<Tuiles choix={[{ valeur: "A", mot: "A" }, { valeur: "B", mot: "B" }]} onChoix={(v) => p.repondre("env-lettre", moi, v)} />}>
      <Lettre className="flex-1" repos={<Consigne aide="Garde le doigt sur la lettre pour la lire.">Lis, puis scelle A ou B.</Consigne>}>
        {lettre.choix ? (
          <div className="space-y-[0.35em] leading-[1.15]">
            <p className="font-semibold">{lettre.texte}</p>
            {(["A", "B"] as const).map((c) => (
              <p key={c} className="flex gap-[0.6em] border-t-2 border-papier-ombre pt-[0.25em]">
                <b className="titre text-[2em]">{c}</b>
                <span><b className="block font-semibold">{lettre.choix![c].texte}</b>{lettre.choix![c].effet}</span>
              </p>
            ))}
          </div>
        ) : (
          <div className="space-y-[0.8em]">
            <p>{lettre.texte}</p>
            <p className="font-semibold">Scelle A ou B au hasard&nbsp;: rien ne change.</p>
          </div>
        )}
      </Lettre>
    </Ecran>
  );
}

/** Une lettre à la fois, 7 s chacune. */
export const annonceEnCours = (p: Partie) => Math.min((p.vrai?.vue.annonce?.textes.length ?? 1) - 1, Math.floor(p.t / (DUREE_ANNONCE / 1000)));

export function annonce(p: Partie): { titre: string; detail: string } {
  if (p.vrai) return p.vrai.vue.annonce?.textes[annonceEnCours(p)] ?? { titre: "", detail: "" };
  const l = enveloppeDuSoir(p.pire);
  return annonceDe(l.id, lire(p, "env-lettre", DESTINATAIRE) === "A" ? "A" : "B", { D: p.joueurs[DESTINATAIRE], C: "", X: p.joueurs[1], Y: p.joueurs[2] }, false);
}

export function EnveloppeAnnonce() {
  const p = usePartie();
  const { titre, detail } = annonce(p);
  return (
    <Ecran sansChrono>
      <Centre key={annonceEnCours(p)}>
        <Obliteration taille={110} className="oblitere -rotate-6 text-trait-nuit" />
        <Consigne aide={detail}>{titre}</Consigne>
      </Centre>
    </Ecran>
  );
}

/** Quelqu'un dit que j'ai fait ce qu'il attendait de moi. On ne dit pas qui. */
export function Temoin() {
  const v = usePartie().vrai!;
  // L'écran qui s'efface est encore dessiné après la réponse.
  if (!v.vue.temoin) return null;
  const { mission, question } = v.vue.temoin;
  const dire = (oui: boolean) => () => v.agir({ type: "temoin", mission, oui });
  return (
    <Ecran titre="On te demande">
      <Centre><Consigne aide="Quelqu'un avait parié là-dessus. Réponds franchement.">{question}</Consigne></Centre>
      <div className="space-y-[16px]">
        <Pli onScelle={dire(true)}>Oui, c&apos;est vrai</Pli>
        <Pli onScelle={dire(false)}>Non, pas du tout</Pli>
      </div>
    </Ecran>
  );
}
