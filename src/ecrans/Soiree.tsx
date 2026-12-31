"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { DosScelles, Papier } from "@/components/Papier";
import { Disque, Pastille } from "@/components/Pastille";
import { Cachet } from "@/components/Cachet";
import { Jeton } from "@/components/Jeton";
import { Empreinte } from "@/components/Sceau";
import { Verre } from "@/components/Verre";
import { Lettre } from "@/components/Lettre";
import { Attente, Bouton, Centre, Champ, Consigne, Ecran, Liste, minutes, Pli, Rang, Tuiles } from "@/components/ui";
import { AMBIANCE, annonceDe, decrire, enveloppeDuSoir, MISSION, nommer, type Option } from "@/lib/contenu";
import { DUREE_ANNONCE } from "@/lib/enveloppes";
import { classement, DESTINATAIRE, lire, maPlace, tientLeGuichet, useMoi, usePartie, type Partie } from "@/lib/partie";
import { sonEnveloppe } from "@/lib/son";
import type { LettreLue, Vue } from "@/lib/vue";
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
  const lettre = ([...nom.trim()][0] ?? "").toUpperCase();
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

type Mission = NonNullable<Vue["poche"]["mission"]>;
/** `reste` en secondes ; null : le chrono est arrêté. */
type EnPoche = {
  pacte?: null | { titre?: string; reste: number | null };
  mission: null | (Pick<Mission, "titre" | "texte" | "note" | "points" | "attend" | "temoin"> & { reste: number | null });
  billets?: Vue["poche"]["billets"];
  points: number;
};
const Ligne = ({ titre, reste }: { titre: string; reste: number | null }) => <p className="flex items-baseline justify-between gap-[0.5em]"><b className="font-semibold">{titre}</b>{reste !== null && <span className="tabular-nums">{minutes(reste)}</span>}</p>;

/** Ma poche : ce que personne d'autre ne voit. */
export function Poche({ pacte, mission, billets = [], points }: EnPoche) {
  if (!pacte && !mission && !billets.length && !points) return <p>Ta poche est vide. Pour l&apos;instant.</p>;
  // Trois choses au plus : ce qui presse d'abord.
  const billet = pacte && mission ? undefined : billets[0];
  return (
    <div className="space-y-[0.5em] leading-[1.2] [&>*+*]:border-t-2 [&>*+*]:border-papier-ombre [&>*+*]:pt-[0.4em]">
      {pacte && <div><Ligne titre={pacte.titre ?? "Un pacte"} reste={pacte.reste} /><p>Décide dans «&nbsp;Ton courrier&nbsp;».</p></div>}
      {mission && (
        <div>
          <Ligne titre={mission.titre} reste={mission.reste} />
          <p className="mt-[0.2em]">{mission.texte} {mission.points > 0 && <b>+{mission.points}</b>}</p>
          {mission.attend ? <p className="mt-[0.2em] text-encre-douce">{mission.temoin ? `${mission.temoin} doit confirmer sur son téléphone.` : "On attend la réponse."}</p> : mission.note && <p className="mt-[0.2em] text-encre-douce">{mission.note}</p>}
        </div>
      )}
      {billet && <p><b className="font-semibold">{billet.titre}</b> {!mission && billet.detail}</p>}
      {points > 0 && <p><b className="font-semibold">{points} point{points > 1 && "s"} sous pli.</b></p>}
    </div>
  );
}

/** Une vraie lettre et une lettre vide ont le même papier : seuls les mots changent. */
export function TexteDeLettre({ lettre }: { lettre: LettreLue }) {
  return (
    <div className="space-y-[0.35em] leading-[1.15]">
      {lettre.titre && <p className="titre text-[1.4em]">{lettre.titre}</p>}
      <p className={lettre.choix || lettre.titre ? "font-semibold" : ""}>{lettre.texte}</p>
      {lettre.choix && (["A", "B"] as const).map((c) => (
        <p key={c} className="flex gap-[0.6em] border-t border-papier-ombre pt-[0.25em]">
          <b className="titre text-[2em] text-cire-sombre">{c}</b>
          <span><b className="block font-semibold">{lettre.choix![c].texte}</b>{lettre.choix![c].effet}</span>
        </p>
      ))}
      {lettre.note && <p className="text-encre-douce">{lettre.note}</p>}
      {!lettre.choix && <p className="pt-[0.4em] font-semibold">Scelle A ou B au hasard&nbsp;: rien ne change.</p>}
    </div>
  );
}

/**
 * L'écran le plus vu de la soirée : ma place, le classement, et ma poche qui dépasse du bas.
 * Le même pour tous : de loin, rien ne dit qui a une mission.
 */
export function EnAttendant({ poche, courrier, demasquer, children }: { poche: ReactNode; courrier?: () => void; demasquer?: () => void; children?: ReactNode }) {
  const p = usePartie();
  const moi = useMoi();
  const rangs = classement(p);
  const place = maPlace(rangs, moi);
  return (
    <Ecran titre="Temps libre">
      <Lettre
        className="flex-1"
        pli="146px"
        haut="calc(146px + 13.5em)"
        sceau={78}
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
            <div className="flex shrink-0 gap-[12px]">
              {([["Ton courrier", courrier], ["Démasquer", demasquer]] as const).map(([nom, ouvrir]) => (
                <button key={nom} type="button" onClick={ouvrir} className="touche min-w-0 flex-1"><Papier className="px-[10px] py-[18px] text-center font-bold leading-[1.25]">{nom}</Papier></button>
              ))}
            </div>
            {children}
            <p className="mt-auto shrink-0 pb-[8px] text-center text-[15px] text-brume"><b className="text-papier">Ta poche secrète.</b> Garde le doigt dessus.</p>
          </div>
        }
      >
        {poche}
      </Lettre>
    </Ecran>
  );
}

const NOMBRES = ["", "Une lettre vient", "Deux lettres viennent", "Trois lettres viennent", "Quatre lettres viennent", "Cinq lettres viennent"];
/** Combien, jamais pour qui. */
export const arrivee = (p: Partie) => `${NOMBRES[p.vrai?.vue.vague?.nombre ?? 1]} d'arriver.`;

export function TempsLibre() {
  const p = usePartie();
  const moi = useMoi();
  // Une mission pour un joueur sur trois ; chez les autres, la même poche est vide.
  const pleine = moi % 3 === 0;
  return <EnAttendant poche={<Poche mission={pleine ? { titre: "Ta mission", texte: nommer(MISSION.texte, p.joueurs[(moi + 1) % p.joueurs.length], ""), note: "", attend: false, temoin: null, points: 3, reste: Math.max(0, 14 * 60 + 20 - p.t) } : null} points={pleine ? 3 : 0} />} />;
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
    <Ecran>
      <Centre className="gap-[min(3em,6cqh)] text-center">
        <Consigne aide="Peut-être pour toi. Peut-être pas.">{arrivee(p)}</Consigne>
        {/* On ouvre là où est la cire. */}
        <Cachet className="sceau-seul w-full" onScelle={() => p.repondre("env-arrivee", moi, "ouverte")}>
          <span className="flex flex-col items-center gap-[4px]">
            <span className="arrive relative mb-[min(2.4em,5cqh)] block">
              <Enveloppe taille="min(19em,44cqh)" sceau={false} className="-rotate-3" />
              <span className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2"><Empreinte taille={112} pose /></span>
            </span>
            <span className="libelle text-[19px] font-bold leading-[1.2]">Ouvrir l&apos;enveloppe</span>
            <span aria-hidden className="leading-[1.2] text-brume">Garde le doigt appuyé</span>
          </span>
        </Cachet>
      </Centre>
    </Ecran>
  );
}

/** Ma lettre, vraie ou vide. */
function maLettre(p: Partie, moi: number): LettreLue {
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
          <DosScelles taille={7} className="clac pb-[0.8em]" />
          <Consigne aide={p.vrai?.vue.vague?.suspens ? "Il te reste à décider, dans « Ton courrier »." : p.vrai?.vue.vague?.sort ? "Trop tard\u00a0: le sort a choisi pour toi." : p.vrai?.vue.attente ? "La suite commence juste après." : "Garde ton air innocent."}>C&apos;est scellé.</Consigne>
          <Attente phase="env-lettre" verbe="ont fini" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran action={<Tuiles choix={[{ valeur: "A", mot: "A" }, { valeur: "B", mot: "B" }]} onChoix={(v) => p.repondre("env-lettre", moi, v)} />}>
      <Lettre className="flex-1" repos={<Consigne aide="Garde le doigt sur la lettre pour la lire.">Lis, puis scelle A ou B.</Consigne>}>
        <TexteDeLettre lettre={lettre} />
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

/** Ce que la phrase dit déjà à tous : qui est nommé, et combien de points. Sinon, la lettre reste cachetée. */
export function ObjetAnnonce({ titre, taille }: { titre: string; taille: number }) {
  const p = usePartie();
  const qui = p.joueurs.findIndex((nom) => titre.startsWith(`${nom} `));
  const points = titre.match(/(\+?\d+) points?\b/)?.[1];
  if (qui < 0 && !points) return <Enveloppe taille={`${taille * 1.7}em`} className="arrive -rotate-3" />;
  return (
    <span className="clac flex items-center">
      {qui >= 0 && <Pastille j={qui} taille={taille} />}
      {points && <Jeton taille={qui < 0 ? taille : taille * 0.55} className={qui < 0 ? "" : "-ml-[0.8em]"}>{points}</Jeton>}
    </span>
  );
}

export function EnveloppeAnnonce() {
  const p = usePartie();
  const { titre, detail } = annonce(p);
  return (
    <Ecran sansChrono>
      <Centre key={annonceEnCours(p)}>
        <ObjetAnnonce titre={titre} taille={7} />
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
  const { mission, question, aide } = v.vue.temoin;
  const dire = (oui: boolean) => () => v.agir({ type: "temoin", mission, oui });
  return (
    <Ecran titre="On te demande">
      <Centre><Enveloppe taille="min(12em,26cqh)" className="-rotate-3" /><Consigne aide={aide}>{question}</Consigne></Centre>
      <div className="space-y-[16px]">
        <Pli onScelle={dire(true)}>Oui, c&apos;est vrai</Pli>
        <Pli onScelle={dire(false)}>Non, pas du tout</Pli>
      </div>
    </Ecran>
  );
}
