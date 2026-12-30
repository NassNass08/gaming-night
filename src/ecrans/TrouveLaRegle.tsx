"use client";

import { Cachet } from "@/components/Cachet";
import { CachetPose } from "@/components/cire";
import { Lettre } from "@/components/Lettre";
import { Bouton, Centre, Chrono, Consigne, corps, Ecran, Sceller, Tuiles } from "@/components/ui";
import { idees, regleDuSoir } from "@/lib/contenu";
import { avecRole, roles, useMoi, usePartie, type Partie } from "@/lib/partie";
import { SECONDES_PAR_SUSPECT } from "@/lib/phases";
import { pointsRegle } from "@/lib/regles";

/** « Autre règle » : une fois, à la majorité des suspects. Deux voix simulées. */
export function voixAutreRegle(p: Partie) {
  const voix = 2 + Object.keys(p.reponses).filter((c) => c.startsWith("tr-secret:")).length;
  const seuil = Math.floor(avecRole(p, "suspect").length / 2) + 1;
  return { voix, seuil, changee: voix >= seuil };
}
export const regleEnCours = (p: Partie) => regleDuSoir(p.pire, voixAutreRegle(p).changee);
export function suspectEnCours(p: Partie) {
  const suspects = avecRole(p, "suspect");
  const tour = Math.min(suspects.length - 1, Math.floor(p.t / SECONDES_PAR_SUSPECT));
  return { tour, joueur: suspects[tour], reste: SECONDES_PAR_SUSPECT - (p.t % SECONDES_PAR_SUSPECT) };
}
export const familleIndice = (p: Partie) => (p.rates >= 2 ? regleEnCours(p).famille : null);

const useRole = () => {
  const p = usePartie();
  const moi = useMoi();
  return { p, moi, role: roles(p)[moi] };
};

function RegleSecrete({ repos, reponseAttendue = false }: { repos: React.ReactNode; reponseAttendue?: boolean }) {
  const r = regleEnCours(usePartie());
  return (
    <Lettre className="min-h-0 flex-1" repos={repos}>
      <p className="titre leading-[1]" style={{ fontSize: r.consigne.length > 60 ? "1.35em" : "1.7em" }}>{r.consigne}</p>
      <div className="mt-[0.6em] border-t-2 border-brume pt-[0.5em] leading-[1.2]">
        {reponseAttendue ? (
          <p><b className="font-semibold">Accepte&nbsp;:</b> {r.accepter}.</p>
        ) : (
          <>
            <p className="font-semibold">{r.exempleQuestion}</p>
            <p>{r.exempleReponse}</p>
          </>
        )}
      </div>
    </Lettre>
  );
}

function Noms({ joueurs }: { joueurs: number[] }) {
  const p = usePartie();
  return (
    <ul className="w-full space-y-[0.35em] text-center">
      {joueurs.map((j) => <li key={j} className="titre" style={{ fontSize: corps(p.joueurs[j], 2) }}>{p.joueurs[j]}</li>)}
    </ul>
  );
}

function Essais() {
  const { rates } = usePartie();
  return (
    <p className="flex items-center justify-center gap-[0.4em]" aria-label={`${3 - rates} essais restants`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`grid h-[2.6em] w-[2.6em] place-items-center [&>svg]:h-full [&>svg]:w-full ${i < rates ? "opacity-25" : ""}`}><CachetPose /></span>
      ))}
      <span className="titre ml-[0.3em] text-[1.4em]">{3 - rates} essai{rates < 2 ? "s" : ""}</span>
    </p>
  );
}

export function Depart() {
  const { p, role } = useRole();
  if (role === "arbitre")
    return (
      <Ecran>
        <Centre>
          <Consigne taille="3.6em">Tu arbitres.</Consigne>
          <ul className="w-full space-y-[0.6em] text-[1.15em]">
            {["Tu connais la règle.", "Tu signales les fautes.", "Tu valides les essais."].map((l) => <li key={l} className="border-b border-nuit-claire pb-[0.6em]">{l}</li>)}
          </ul>
        </Centre>
      </Ecran>
    );
  return (
    <Ecran>
      <Centre>
        <Consigne taille="3.6em">{role === "enqueteur" ? "Sortez de la pièce." : "Attends qu'ils soient sortis."}</Consigne>
        <Noms joueurs={avecRole(p, "enqueteur")} />
      </Centre>
    </Ecran>
  );
}

export function Secret() {
  const { p, moi, role } = useRole();
  if (role === "enqueteur")
    return (
      <Ecran sansChrono>
        <Centre>
          <Consigne taille="3.2em" aide="Et n'écoutez pas à la porte.">Ne revenez pas encore.</Consigne>
          <Chrono className="text-[8em]" />
        </Centre>
      </Ecran>
    );
  if (role === "arbitre")
    return (
      <Ecran>
        <RegleSecrete reponseAttendue repos={<Consigne aide="Garde le doigt sur la lettre.">Lis la règle à surveiller.</Consigne>} />
      </Ecran>
    );
  const { voix, seuil, changee } = voixAutreRegle(p);
  const dit = Boolean(p.reponses[`tr-secret:${moi}`]);
  return (
    <Ecran action={<Bouton disabled={dit || changee} onClick={() => p.repondre("tr-secret", moi, "autre")}>{changee ? "Règle changée" : dit ? `${voix} voix sur ${seuil}` : `Demander une autre règle (${voix}/${seuil})`}</Bouton>}>
      <RegleSecrete repos={<Consigne aide="Garde le doigt sur la lettre.">Apprends la règle par cœur.</Consigne>} />
    </Ecran>
  );
}

function Tenter() {
  const p = usePartie();
  return <Sceller onScelle={p.tenter}>Tenter une réponse</Sceller>;
}

const Decompte = ({ s }: { s: number }) => <span className={`chiffres text-[4em] ${s <= 3 ? "bat text-vermillon" : ""}`} role="timer">{s}</span>;

export function Tour() {
  const { p, moi, role } = useRole();
  const { joueur, reste, tour } = suspectEnCours(p);
  const nom = p.joueurs[joueur];
  if (role === "enqueteur")
    return (
      <Ecran sansChrono action={<Tenter />}>
        <Centre className="!gap-[0.6em]">
          <h1 className="text-center">
            <span className="titre block text-[1.6em] text-brume">Interroge</span>
            <span className="titre block font-black" style={{ fontSize: corps(nom, 4.4) }}>{nom}</span>
          </h1>
          <Decompte s={reste} />
          <ul className="w-full space-y-[0.4em]" aria-label="Idées de questions">
            {idees(tour).map((q) => <li key={q} className="border-l-4 border-brume pl-[0.6em]">{q}</li>)}
          </ul>
        </Centre>
      </Ecran>
    );
  const question = (
    <div className="w-full">
      <h1 className="text-center">
        {joueur === moi ? <span className="titre block text-[3.4em] font-black">C&apos;est à toi.</span> : (
          <>
            <span className="titre block text-[1.4em] text-brume">Au tour de</span>
            <span className="titre block" style={{ fontSize: corps(nom, 3) }}>{nom}</span>
          </>
        )}
      </h1>
      <p className="mt-[0.2em] text-center"><Decompte s={reste} /></p>
    </div>
  );
  return (
    <Ecran sansChrono action={role === "arbitre" ? <Sceller onScelle={() => p.signaler(joueur)}>Signaler une faute{p.fautes[joueur] ? ` (${p.fautes[joueur]})` : ""}</Sceller> : undefined}>
      <RegleSecrete key={role} repos={question} />
    </Ecran>
  );
}

export function Interrogatoire() {
  const { p, role } = useRole();
  const indice = familleIndice(p);
  if (role === "enqueteur")
    return (
      <Ecran sansChrono action={<Tenter />}>
        <Centre>
          <Consigne>Interrogez qui vous voulez.</Consigne>
          <Chrono className="text-[7.4em]" />
          <Essais />
          {indice && <p className="titre bg-papier px-[0.6em] py-[0.4em] text-[1.3em] text-nuit">Indice&nbsp;: {indice}</p>}
        </Centre>
      </Ecran>
    );
  if (role === "suspect")
    return (
      <Ecran>
        <RegleSecrete repos={<div className="space-y-[1em]"><Consigne taille="3em">Applique la règle, sans te trahir.</Consigne><Essais /></div>} />
      </Ecran>
    );
  return (
    <Ecran>
      <Consigne taille="2em" className="py-[0.3em]">Qui a oublié la règle&nbsp;?</Consigne>
      <RegleSecrete repos={
      <ul className="h-full w-full space-y-[0.3em] overflow-y-auto overscroll-contain" aria-label="Suspects">
        {avecRole(p, "suspect").map((j) => (
          <li key={j}>
            {/* La clé rend un cachet neuf après chaque faute. */}
            <Cachet key={p.fautes[j] ?? 0} dansListe className="w-full" onScelle={() => p.signaler(j)} aria-label={`Signaler ${p.joueurs[j]}`}>
              <span className="flex h-[56px] items-center gap-[0.6em] bg-papier px-[0.7em] text-left">
                <span className="min-w-0 flex-1 truncate font-medium">{p.joueurs[j]}</span>
                {p.fautes[j] ? <span className="titre shrink-0 text-[1.1em] text-vermillon-fonce">{p.fautes[j]} faute{p.fautes[j] > 1 ? "s" : ""}</span> : null}
              </span>
            </Cachet>
          </li>
        ))}
      </ul>} />
    </Ecran>
  );
}

export function Essai() {
  const { p, role } = useRole();
  if (role === "arbitre")
    return (
      <Ecran action={<Tuiles hauteur="6.6em" choix={[{ valeur: "non", mot: "Non" }, { valeur: "oui", mot: "C'est ça" }]} onChoix={(v) => p.juger(v === "oui")} />}>
        <RegleSecrete key={p.rates} reponseAttendue repos={<Consigne aide="La réponse est dans la lettre.">Ils ont trouvé&nbsp;?</Consigne>} />
      </Ecran>
    );
  return (
    <Ecran>
      <Centre>
        <Consigne taille="3.6em" aide={role === "enqueteur" ? "L'arbitre tranche." : "Même si c'est ça. Surtout si c'est ça."}>{role === "enqueteur" ? "Dites votre réponse à voix haute." : "Reste impassible."}</Consigne>
        <Essais />
      </Centre>
    </Ecran>
  );
}

export function ReglePublique() {
  const { p, moi, role } = useRole();
  const r = regleEnCours(p);
  const total = Object.values(p.fautes).reduce((a, b) => a + b, 0);
  const pts = pointsRegle(role, p.trouvee, total, p.fautes[moi] ?? 0);
  return (
    <Ecran>
      <Centre>
        <h1 className="titre clac text-[2.2em] text-brume">{p.trouvee ? "Règle trouvée." : "Personne n'a trouvé."}</h1>
        <div className="dentele monte w-full px-[0.5em] py-[0.6em]" style={{ "--retard": "500ms" } as React.CSSProperties}>
          <p className="titre text-center text-nuit" style={{ fontSize: r.consigne.length > 60 ? "1.9em" : "2.6em" }}>{r.consigne}</p>
        </div>
        <p className="monte flex items-center gap-[0.5em]" style={{ "--retard": "1400ms" } as React.CSSProperties}>
          <span className="chiffres text-[5.6em]">{pts > 0 ? `+${pts}` : "0"}</span>
          <span className="titre text-[1.6em]">{pts > 0 ? "pour toi" : "cette fois"}</span>
        </p>
      </Centre>
    </Ecran>
  );
}
