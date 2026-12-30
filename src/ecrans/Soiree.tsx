"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CachetPose, Empreinte } from "@/components/cire";
import { Lettre } from "@/components/Lettre";
import { Obliteration, Timbre } from "@/components/Timbre";
import { Attente, Bouton, Centre, Champ, Consigne, Ecran, Liste, minutes, PAS_RANG, Rang, Sceller, Tuiles } from "@/components/ui";
import { AMBIANCE, decrire, enveloppeDuSoir, MISSION, nommer } from "@/lib/contenu";
import { classement, DESTINATAIRE, lire, useMoi, usePartie } from "@/lib/partie";
import { sonEnveloppe } from "@/lib/son";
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

export function TempsLibre() {
  const p = usePartie();
  const moi = useMoi();
  const rangs = classement(p);
  // Une mission et un pouvoir pour un joueur sur trois ; chez les autres, la même poche est vide.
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
        {pleine ? (
          <div className="space-y-[0.7em]">
            <div>
              <p className="flex items-baseline justify-between"><b className="font-semibold">Ta mission</b><span className="tabular-nums">{minutes(Math.max(0, 14 * 60 + 20 - p.t))}</span></p>
              <p className="mt-[0.2em]">{nommer(MISSION.texte, p.joueurs[(moi + 1) % p.joueurs.length], "")} <b>+3</b></p>
            </div>
            <div className="border-t-2 border-papier-ombre pt-[0.6em]">
              <b className="font-semibold">Ton pouvoir</b>
              <p className="mt-[0.2em]">Assurance&nbsp;: si on te vole, tu touches la moitié.</p>
            </div>
          </div>
        ) : (
          <p>Ta poche est vide. Pour l&apos;instant.</p>
        )}
      </Lettre>
      <p className="pt-[0.5em] text-brume">Garde le doigt pour ouvrir ta poche.</p>
    </Ecran>
  );
}

export function EnveloppeArrivee() {
  const p = usePartie();
  const moi = useMoi();
  // Sans TV, c'est le téléphone qui sonne. Sur le mur, la TV s'en charge.
  const sonne = p.manuel === moi;
  useEffect(() => {
    if (sonne) sonEnveloppe();
  }, [sonne]);

  if (lire(p, "env-arrivee", moi)) return <EnveloppeOuverte />;
  return (
    <Ecran action={<Sceller onScelle={() => p.repondre("env-arrivee", moi, "ouverte")}>Ouvrir l&apos;enveloppe</Sceller>}>
      <Centre>
        <Consigne aide="Peut-être pour toi. Peut-être pas.">Une enveloppe vient d&apos;arriver.</Consigne>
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

/** Même écran pour tous : seul le texte, lu doigt posé, dit si la lettre compte. */
export function EnveloppeOuverte() {
  const p = usePartie();
  const moi = useMoi();
  const lettre = enveloppeDuSoir(p.pire);
  const [x, y] = [p.joueurs[1], p.joueurs[2]];
  const vraie = moi === DESTINATAIRE;
  if (lire(p, "env-lettre", moi))
    return (
      <Ecran>
        <Centre>
          <CachetPose taille={96} className="clac" />
          <Consigne aide="Garde ton air innocent.">C&apos;est scellé.</Consigne>
          <Attente phase="env-lettre" verbe="ont fini" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran action={<Tuiles hauteur="5.4em" choix={[{ valeur: "A", mot: "A" }, { valeur: "B", mot: "B" }]} onChoix={(v) => p.repondre("env-lettre", moi, v)} />}>
      <Lettre className="flex-1" repos={<Consigne aide="Garde le doigt sur la lettre pour la lire.">Lis, puis scelle A ou B.</Consigne>}>
        {vraie ? (
          <div className="space-y-[0.35em] leading-[1.15]">
            <p className="font-semibold">{nommer(lettre.texte, x, y)}</p>
            {(["A", "B"] as const).map((c) => (
              <p key={c} className="flex gap-[0.6em] border-t-2 border-papier-ombre pt-[0.25em]">
                <b className="titre text-[2em]">{c}</b>
                <span><b className="block font-semibold">{nommer(lettre[c].texte, x, y)}</b>{decrire(lettre[c], x, y)}</span>
              </p>
            ))}
          </div>
        ) : (
          <div className="space-y-[0.8em]">
            <p>{AMBIANCE[moi % AMBIANCE.length]}</p>
            <p className="font-semibold">Scelle A ou B au hasard&nbsp;: rien ne change.</p>
          </div>
        )}
      </Lettre>
    </Ecran>
  );
}

export function annonce(p: ReturnType<typeof usePartie>): { titre: string; detail: string } {
  const choix = lire(p, "env-lettre", DESTINATAIRE) === "A" ? "A" : "B";
  if (enveloppeDuSoir(p.pire).type === "mission")
    return choix === "A" ? { titre: "Quelqu'un a une mission.", detail: "Méfie-toi des conversations bizarres." } : { titre: "Quelqu'un a refusé une mission.", detail: "La nuit est encore longue." };
  return choix === "A" ? { titre: "Quelqu'un a tout gardé.", detail: "Et ne dira rien." } : { titre: "Quelqu'un a partagé.", detail: "+1 point pour tous les autres." };
}

export function EnveloppeAnnonce() {
  const { titre, detail } = annonce(usePartie());
  return (
    <Ecran>
      <Centre>
        <Obliteration taille={110} className="oblitere -rotate-6 text-trait-nuit" />
        <Consigne aide={detail}>{titre}</Consigne>
      </Centre>
    </Ecran>
  );
}
