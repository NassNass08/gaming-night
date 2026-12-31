"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CachetPose, Empreinte } from "@/components/cire";
import { Lettre } from "@/components/Lettre";
import { Obliteration, Timbre } from "@/components/Timbre";
import { Attente, Bouton, Centre, Champ, Consigne, Ecran, Liste, minutes, PAS_RANG, Pli, Rang, Sceller, Tuiles } from "@/components/ui";
import { AMBIANCE, annonceDe, decrire, enveloppeDuSoir, MISSION, nommer, type Option } from "@/lib/contenu";
import { DUREE_ANNONCE } from "@/lib/enveloppes";
import { classement, DESTINATAIRE, lire, tientLeGuichet, useMoi, usePartie, type Partie } from "@/lib/partie";
import { sonEnveloppe } from "@/lib/son";
import type { LettreLue, Vue } from "@/lib/vue";
import { Presents } from "./Guichet";

export function Accueil({ children }: { children?: ReactNode }) {
  const p = usePartie();
  return (
    <section className="relative flex h-full flex-col justify-between overflow-hidden px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-[72px]">
      <h1 className="affiche whitespace-nowrap">La Poste<br />de Minuit</h1>
      <div className="relative flex-1" aria-hidden>
        <span className={`tombe absolute left-[6%] top-1/2 ${children ? "w-[4.6em]" : "w-[6.8em]"} -translate-y-1/2 -rotate-6 [&>svg]:h-auto [&>svg]:w-full`}><Timbre motif="minuit" taille={160} /></span>
        <span className="oblitere absolute left-[46%] top-1/2 -translate-y-1/2 rotate-[-8deg] text-trait-nuit" style={{ animationDelay: "420ms" }}><Obliteration taille={children ? 96 : 118} /></span>
      </div>
      <div>
        <p className="mb-[24px] text-pretty">Un guichet clandestin. Une seule nuit par an. Ce soir, tu as du courrier.</p>
        {children ?? <Bouton onClick={p.suivant}>Pousser la porte</Bouton>}
      </div>
    </section>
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
        <Centre >
          <label htmlFor={`prenom-${moi}`} className="consigne">Tu t&apos;appelles comment&nbsp;?</label>
          <Champ id={`prenom-${moi}`} aide={`aide-${moi}`} valeur={nom} onChange={(v) => { setNom(v); setErreur(""); }} erreur={Boolean(erreur)} />
          <p id={`aide-${moi}`} role="status" className={`min-h-[1.3em] ${erreur ? "font-semibold text-papier" : "text-brume"}`}>{messages[erreur] ?? "C'est le nom que tes amis verront."}</p>
        </Centre>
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
      <div className="flex items-end justify-between gap-[0.6em] py-[0.4em]">
        <h1 className="consigne">{complet ? "Tout le monde est là." : "Ça arrive…"}</h1>
        <span className="chiffres text-[2em]" aria-label={`${nb} joueurs`}>{nb}</span>
      </div>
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
        <p key={c} className="flex gap-[0.6em] border-t-2 border-papier-ombre pt-[0.25em]">
          <b className="titre text-[2em]">{c}</b>
          <span><b className="block font-semibold">{lettre.choix![c].texte}</b>{lettre.choix![c].effet}</span>
        </p>
      ))}
      {lettre.note && <p className="text-encre-douce">{lettre.note}</p>}
      {!lettre.choix && <p className="pt-[0.4em] font-semibold">Scelle A ou B au hasard&nbsp;: rien ne change.</p>}
    </div>
  );
}

export function TempsLibre() {
  const p = usePartie();
  const moi = useMoi();
  const rangs = classement(p);
  // Une mission pour un joueur sur trois ; chez les autres, la même poche est vide.
  const pleine = moi % 3 === 0;
  return (
    <Ecran titre="Temps libre">
      <h1 className="consigne">Profite.<br />Le courrier arrive.</h1>
      <Lettre
        className="mt-[0.6em] flex-1"
        repos={
          <Liste pas={PAS_RANG} label="Classement" vers={rangs.findIndex((c) => c.index === moi)}>
            {rangs.map((c) => <Rang key={c.index} place={c.place} nom={c.nom} points={c.points} moi={c.index === moi} />)}
          </Liste>
        }
      >
        <Poche mission={pleine ? { titre: "Ta mission", texte: nommer(MISSION.texte, p.joueurs[(moi + 1) % p.joueurs.length], ""), note: "", attend: false, temoin: null, points: 3, reste: Math.max(0, 14 * 60 + 20 - p.t) } : null} points={pleine ? 3 : 0} />
      </Lettre>
      <p className="pt-[0.5em] text-brume">Garde le doigt pour ouvrir ta poche.</p>
    </Ecran>
  );
}

const NOMBRES = ["", "Une lettre vient", "Deux lettres viennent", "Trois lettres viennent", "Quatre lettres viennent", "Cinq lettres viennent"];
/** Combien, jamais pour qui. */
export const arrivee = (p: Partie) => `${NOMBRES[p.vrai?.vue.vague?.nombre ?? 1]} d'arriver.`;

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
        <Consigne aide="Peut-être pour toi. Peut-être pas.">{arrivee(p)}</Consigne>
        <GrandeEnveloppe />
      </Centre>
    </Ecran>
  );
}

/** Sans cire sur le téléphone : la cire est déjà sur le sceau à presser. */
export function GrandeEnveloppe({ taille = "14em", cachet }: { taille?: string; cachet?: ReactNode }) {
  return (
    <div className="tombe relative aspect-[8/5] -rotate-3 rounded-lettre bg-papier" style={{ width: taille }} aria-hidden>
      <span className="avion absolute inset-x-0 top-0 h-[0.5em]" />
      <svg viewBox="0 0 80 50" className="absolute inset-0 h-full w-full"><path d="M0 3 40 30 80 3" fill="none" stroke="var(--color-brume)" strokeWidth="0.8" /></svg>
      <span className="absolute left-1/2 top-[58%] w-[32%] -translate-x-1/2 -translate-y-1/2 [&>svg]:h-auto [&>svg]:w-full">{cachet ?? <Empreinte />}</span>
    </div>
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
          <CachetPose taille={96} className="clac" />
          <Consigne aide={p.vrai?.vue.vague?.suspens ? "Il te reste à décider, dans « Ton courrier »." : p.vrai?.vue.attente ? "La suite commence juste après." : "Garde ton air innocent."}>C&apos;est scellé.</Consigne>
          <Attente phase="env-lettre" verbe="ont fini" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran action={<Tuiles hauteur="4.2em" choix={[{ valeur: "A", mot: "A" }, { valeur: "B", mot: "B" }]} onChoix={(v) => p.repondre("env-lettre", moi, v)} />}>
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
  const { mission, question, aide } = v.vue.temoin;
  const dire = (oui: boolean) => () => v.agir({ type: "temoin", mission, oui });
  return (
    <Ecran titre="On te demande">
      <Centre><Consigne aide={aide}>{question}</Consigne></Centre>
      <div className="space-y-[16px]">
        <Pli onScelle={dire(true)}>Oui, c&apos;est vrai</Pli>
        <Pli onScelle={dire(false)}>Non, pas du tout</Pli>
      </div>
    </Ecran>
  );
}
