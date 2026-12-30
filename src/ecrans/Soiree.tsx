"use client";

import { useEffect, useState } from "react";
import { CachetPose } from "@/components/cire";
import { Lettre } from "@/components/Lettre";
import { Obliteration, Timbre } from "@/components/Timbre";
import { Attente, Bouton, Centre, Consigne, Ecran, minutes, Rang, Sceller, Tuiles } from "@/components/ui";
import { AMBIANCE, decrire, enveloppeDuSoir, MISSION, nommer } from "@/lib/contenu";
import { classement, DESTINATAIRE, lire, useMoi, usePartie } from "@/lib/partie";
import { sonEnveloppe } from "@/lib/son";

export function Accueil() {
  const p = usePartie();
  return (
    <section className="relative flex h-full flex-col justify-between overflow-hidden px-[0.8em] pb-[max(0.8em,env(safe-area-inset-bottom))] pt-[1.6em]">
      <h1 className="titre whitespace-nowrap text-[4.3em] font-black leading-[0.86]">La Poste<br />de Minuit</h1>
      <div className="relative flex-1" aria-hidden>
        <span className="tombe absolute left-[6%] top-1/2 w-[6.8em] -translate-y-1/2 -rotate-6 [&>svg]:h-auto [&>svg]:w-full"><Timbre motif="minuit" taille={160} /></span>
        <span className="oblitere absolute left-[46%] top-1/2 -translate-y-1/2 rotate-[-8deg] text-brume" style={{ animationDelay: "420ms" }}><Obliteration taille={118} /></span>
      </div>
      <div>
        <p className="mb-[0.9em] text-pretty text-[1.1em]">Un guichet clandestin. Une seule nuit par an. Ce soir, tu as du courrier.</p>
        <Bouton onClick={p.suivant}>Pousser la porte</Bouton>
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
        <Centre className="!items-stretch">
          <label htmlFor={`prenom-${moi}`} className="titre text-center text-[3em]">Tu t&apos;appelles comment&nbsp;?</label>
          <div className="dentele px-[0.4em] pb-[0.4em]">
            <input
              id={`prenom-${moi}`}
              value={nom}
              onChange={(e) => { setNom(e.target.value); setErreur(""); }}
              maxLength={36}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="go"
              aria-invalid={Boolean(erreur)}
              aria-describedby={`aide-${moi}`}
              className="titre w-full border-b-2 border-brume bg-transparent py-[0.2em] text-center text-nuit caret-vermillon-fonce outline-none focus:border-nuit"
              style={{ fontSize: nom.length > 20 ? "1.15em" : nom.length > 10 ? "1.8em" : "2.4em" }}
            />
          </div>
          <p id={`aide-${moi}`} role="status" className={`min-h-[1.3em] text-center ${erreur ? "font-semibold text-papier" : "text-brume"}`}>{messages[erreur] ?? "C'est le nom que tes amis verront."}</p>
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
    <Ecran titre="Le salon" action={moi === 0 ? <Bouton onClick={p.suivant}>Ouvrir la soirée</Bouton> : <p className="grid min-h-[64px] place-items-center text-center text-brume">{p.joueurs[0]} ouvre bientôt la soirée.</p>}>
      <div className="flex items-end justify-between gap-[0.6em] py-[0.4em]">
        <h1 className="titre text-[2.2em]">{complet ? "Tout le monde est là." : "Ça arrive…"}</h1>
        <span className="chiffres text-[3.6em]" aria-label={`${nb} joueurs`}>{nb}</span>
      </div>
      <ul className="flex min-h-0 flex-1 flex-wrap content-start gap-[0.4em] overflow-y-auto overscroll-contain pb-[0.4em]">
        {ordre.map((j) => (
          <li key={j} className={`monte max-w-full truncate px-[0.6em] py-[0.35em] font-medium ${j === moi ? "bg-papier text-nuit" : "bg-nuit-claire"}`}>
            {p.joueurs[j]}
          </li>
        ))}
      </ul>
    </Ecran>
  );
}

export function TempsLibre() {
  const p = usePartie();
  const moi = useMoi();
  const rangs = classement(p);
  const mien = rangs.find((c) => c.index === moi)!;
  // Une mission et un pouvoir pour un joueur sur trois ; chez les autres, la même poche est vide.
  const pleine = moi % 3 === 0;
  return (
    <Ecran titre="Temps libre">
      <h1 className="titre text-[2.2em]">Profite. Le courrier arrive.</h1>
      <Lettre
        className="mt-[0.6em] flex-1"
        repos={
          <ol className="h-full w-full overflow-y-auto overscroll-contain text-left" aria-label="Classement">
            <Rang place={mien.place} nom={mien.nom} points={mien.points} moi />
            {rangs.filter((c) => c.index !== moi).map((c) => <Rang key={c.index} place={c.place} nom={c.nom} points={c.points} />)}
          </ol>
        }
      >
        {pleine ? (
          <div className="space-y-[0.7em]">
            <div>
              <p className="flex items-baseline justify-between"><b className="titre text-[1.4em]">Ta mission</b><span className="chiffres text-[1.7em]">{minutes(Math.max(0, 14 * 60 + 20 - p.t))}</span></p>
              <p className="mt-[0.2em]">{nommer(MISSION.texte, p.joueurs[(moi + 1) % p.joueurs.length], "")} <b>+3</b></p>
            </div>
            <div className="border-t-2 border-brume pt-[0.6em]">
              <b className="titre text-[1.4em]">Ton pouvoir</b>
              <p className="mt-[0.2em]">Assurance&nbsp;: si on te vole, tu touches la moitié.</p>
            </div>
          </div>
        ) : (
          <p className="text-center text-[1.1em]">Ta poche est vide. Pour l&apos;instant.</p>
        )}
      </Lettre>
      <p className="pt-[0.5em] text-center text-brume">Garde le doigt pour ouvrir ta poche.</p>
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

export function GrandeEnveloppe({ taille = "14em" }: { taille?: string }) {
  return (
    <div className="tombe relative aspect-[8/5] -rotate-3 bg-papier" style={{ width: taille }} aria-hidden>
      <span className="avion absolute inset-x-0 top-0 h-[0.5em]" />
      <span className="avion absolute inset-x-0 bottom-0 h-[0.5em]" />
      <svg viewBox="0 0 80 50" className="absolute inset-0 h-full w-full"><path d="M0 3 40 30 80 3" fill="none" stroke="#9fb0da" strokeWidth="0.8" /></svg>
      <span className="absolute left-1/2 top-[58%] w-[32%] -translate-x-1/2 -translate-y-1/2 [&>svg]:h-auto [&>svg]:w-full"><CachetPose /></span>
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
          <CachetPose taille={132} className="clac" />
          <Consigne aide="Garde ton air innocent.">C&apos;est cacheté.</Consigne>
          <Attente phase="env-lettre" verbe="ont fini" />
        </Centre>
      </Ecran>
    );
  return (
    <Ecran action={<Tuiles hauteur="6.6em" choix={[{ valeur: "A", mot: "A" }, { valeur: "B", mot: "B" }]} onChoix={(v) => p.repondre("env-lettre", moi, v)} />}>
      <Lettre className="flex-1" repos={<Consigne aide="Garde le doigt sur la lettre.">Lis, puis cachette A ou B.</Consigne>}>
        {vraie ? (
          <div className="space-y-[0.5em] leading-[1.2]">
            <p className="font-semibold">{nommer(lettre.texte, x, y)}</p>
            {(["A", "B"] as const).map((c) => (
              <p key={c} className="flex gap-[0.6em] border-t-2 border-brume pt-[0.4em]">
                <b className="titre text-[1.7em]">{c}</b>
                <span><b className="block font-semibold">{nommer(lettre[c].texte, x, y)}</b>{decrire(lettre[c], x, y)}</span>
              </p>
            ))}
          </div>
        ) : (
          <div className="space-y-[0.8em] text-center">
            <p className="text-[1.1em]">{AMBIANCE[moi % AMBIANCE.length]}</p>
            <p className="font-semibold">Cachette A ou B au hasard&nbsp;: rien ne change.</p>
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
        <Obliteration taille={110} className="oblitere -rotate-6 text-brume" />
        <Consigne taille="3.4em" aide={detail}>{titre}</Consigne>
      </Centre>
    </Ecran>
  );
}
