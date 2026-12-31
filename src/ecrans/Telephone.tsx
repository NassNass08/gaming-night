"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { MoiCtx, PartieCtx, attendus, enPause, usePartie, type Partie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { LoupVrai } from "@/loup/Telephone";
import { Decompte, VoteMinuit, Voeux } from "./Minuit";
import { Choix, Negociation, Rencontre, ResultatPaires } from "./PartageOuVol";
import { Guichet, type Page, LibreVrai, MinuitDabord, Pause, PodiumArrive, SalonVrai, Sorti, Spectateur } from "./Guichet";
import { Reglement } from "./Reglement";
import { Bilan, Bonus, Moments, PodiumFinal } from "./Podium";
import { Accueil, EnveloppeAnnonce, EnveloppeArrivee, EnveloppeOuverte, Prenom, Salon, Temoin, TempsLibre } from "./Soiree";
import { Depart, Essai, Interrogatoire, ReglePublique, Secret, Tour } from "./TrouveLaRegle";

function ecran(id: PhaseId, rejouer: () => void): ReactNode {
  switch (id) {
    case "accueil": return <Accueil />;
    case "prenom": return <Prenom />;
    case "salon": return <Salon />;
    case "libre": return <TempsLibre />;
    case "env-arrivee": return <EnveloppeArrivee />;
    case "env-lettre": return <EnveloppeOuverte />;
    case "env-annonce": return <EnveloppeAnnonce />;
    case "pv-rencontre": return <Rencontre />;
    case "pv-nego": return <Negociation />;
    case "pv-choix": return <Choix />;
    case "pv-revel": return <ResultatPaires />;
    case "pv-bilan": return null;
    case "tr-depart": return <Depart />;
    case "tr-secret": return <Secret />;
    case "tr-tour": return <Tour />;
    case "tr-libre": return <Interrogatoire />;
    case "tr-essai": return <Essai />;
    case "tr-revel": return <ReglePublique />;
    case "lg-jour": case "lg-nuit": return null;
    case "minuit-vote": return <VoteMinuit />;
    case "minuit-decompte": return <Decompte />;
    case "minuit-voeux": return <Voeux />;
    case "fin-rencontre": return <Rencontre finale />;
    case "fin-nego": return <Negociation finale />;
    case "fin-choix": return <Choix finale />;
    case "fin-revel": return <ResultatPaires finale />;
    case "pod-bonus": return <Bonus />;
    case "pod-moments": return <Moments />;
    case "pod-podium": return <PodiumFinal rejouer={rejouer} />;
  }
}

/** Les écrans qui n'existent que dans la vraie partie ; les autres sont ceux des maquettes. */
function ecranVrai(p: Partie, joueur: number, rejouer: () => void, guichet: (page?: Page) => void, sortir: () => void): ReactNode {
  const { vue } = p.vrai!;
  if (!vue.joueurs[joueur] || vue.joueurs[joueur].retire) return <Sorti sortir={sortir} />;
  if (/^(minuit|env)-/.test(p.phase.id)) return ecran(p.phase.id, rejouer);
  if (vue.loup) return <LoupVrai />;
  if (vue.etape === "salon") return <SalonVrai />;
  if (vue.etape === "libre") return vue.temoin ? <Temoin /> : <LibreVrai guichet={guichet} />;
  if (p.phase.id === "pv-bilan") return <Bilan guichet={guichet} />;
  if (vue.etape === "podium") return vue.ouvert ? <PodiumFinal rejouer={rejouer} guichet={guichet} /> : <PodiumArrive />;
  if (vue.manche && vue.etape !== "revel" && !attendus(p).includes(joueur)) return <Spectateur finale={vue.manche.finale} />;
  return ecran(p.phase.id, rejouer);
}

const Rond = ({ label, onClick, className, children }: { label: string; onClick: () => void; className: string; children: ReactNode }) => (
  <button type="button" onClick={onClick} aria-label={label} className={`group absolute top-[4px] focus-visible:outline-none z-10 grid h-[56px] w-[48px] place-items-center touche ${className}`}>
    <span className="outline-or group-focus-visible:outline-3 titre grid h-[40px] w-[40px] place-items-center rounded-lettre border-2 border-trait-nuit bg-nuit text-[1.3em] text-papier">{children}</span>
  </button>
);

/** Une feuille rouverte pendant qu'elle se ferme est une autre feuille : elle repart de sa première page. */
let ouvertures = 0;

/** Un téléphone : 1em = 20 px partout. Un écran plus grand donne de l'air, pas du texte plus gros. */
export function Telephone({ joueur, rejouer, sortir = () => {} }: { joueur: number; rejouer: () => void; sortir?: () => void }) {
  const p = usePartie();
  // Changer de rôle ou de scénario remonte l'écran ; ouvrir sa lettre avant les autres ne le remonte pas deux fois.
  const vue = p.vrai?.vue;
  const cle = `${p.phase.id}-${p.pire}-${p.phase.id.startsWith("tr-") ? p.roleManuel : ""}-${vue ? `${vue.manche?.numero}-${vue.etape === "podium" && vue.ouvert}-${p.phase.id === "libre" && vue.temoin?.mission}-${vue.loup?.n}` : ""}`;
  // Le règlement et le guichet restent ouverts pendant que la partie avance, mais s'effacent dès qu'il faut répondre.
  const [feuille, setFeuille] = useState<{ nom: "regles" | "guichet" | "minuit"; a: PhaseId; page?: Page; n?: number } | null>(null);
  const ouvert = feuille !== null && (feuille.a === p.phase.id || !p.phase.reponse);
  if (feuille && !ouvert) setFeuille(null);
  // Minuit approche en plein jeu : la question s'ouvre une fois toute seule, jamais par-dessus un choix. Elle reste au guichet.
  const [prevenu, setPrevenu] = useState(false);
  const prevenir = p.vrai?.minuitDabord ?? false;
  if (prevenu && !prevenir) setPrevenu(false);
  if (prevenir && !prevenu && !p.phase.reponse) {
    setPrevenu(true);
    setFeuille({ nom: "minuit", a: p.phase.id });
  }
  const minuit = p.phase.id === "minuit-decompte" || p.phase.id === "minuit-voeux";
  // La nuit, un téléphone ne montre que son écran : ni bouton, ni bandeau clair, ni rien qui éclaire un visage.
  const noir = p.phase.id === "lg-nuit" && !enPause(p);
  const ouvrir = (nom: "regles" | "guichet", page?: Page) => setFeuille({ nom, a: p.phase.id, page, n: ++ouvertures });
  const sorti = vue && (!vue.joueurs[joueur] || vue.joueurs[joueur].retire);
  return (
    <MoiCtx.Provider value={joueur}>
      <div className="h-full w-full overflow-hidden bg-nuit [container-type:size]">
        <div className="relative h-full" style={{ fontSize: 20 }}>
          <div className="h-full" inert={ouvert}>
          <AnimatePresence initial={false}>
            <motion.div key={cle} className="absolute inset-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.09 } }} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}>
              {/* Un écran qui s'en va garde la partie telle qu'il la connaissait : l'annulation peut vider la suivante. */}
              <PartieCtx.Provider value={p}>{p.vrai ? ecranVrai(p, joueur, rejouer, (page) => ouvrir("guichet", page), sortir) : ecran(p.phase.id, rejouer)}</PartieCtx.Provider>
            </motion.div>
          </AnimatePresence>
          {enPause(p) && !sorti && <Pause guichet={() => ouvrir("guichet")} />}
          {!(vue && minuit) && !noir && <Rond label="Lire les règles" onClick={() => ouvrir("regles")} className="right-[20px] z-20">?</Rond>}
          {vue && !sorti && !minuit && !noir && (
            <Rond label={vue.hote === joueur ? "Ouvrir le guichet" : "Ouvrir ton menu"} onClick={() => ouvrir("guichet")} className="right-[68px] z-20">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" aria-hidden><path d="M4 19V11a8 8 0 0 1 16 0v8M2 19h20M9 19v-5h6v5" /></svg>
            </Rond>
          )}
          {p.vrai?.reseauPerdu && !minuit && <p role="status" className={`clac absolute inset-x-0 top-0 z-20 flex h-[64px] items-center px-[24px] font-semibold ${noir ? "text-brume" : "bg-papier text-encre"}`}>Réseau perdu. On réessaie…</p>}
          </div>
          <AnimatePresence>
            {feuille && ouvert && !(sorti && feuille.nom !== "regles") && (
              <motion.div key={`${feuille.nom}-${feuille.n}`} className="absolute inset-0 z-30" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: 0.15 } }} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}>
                <PartieCtx.Provider value={p}>{feuille.nom === "regles" ? <Reglement fermer={() => setFeuille(null)} /> : feuille.nom === "minuit" ? <MinuitDabord fermer={() => setFeuille(null)} /> : <Guichet depart={feuille.page} regles={() => ouvrir("regles")} fermer={() => setFeuille(null)} />}</PartieCtx.Provider>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Sous l'en-tête : le chrono et les boutons restent libres. */}
          {p.vrai?.avis && !minuit && !noir && <p role="status" className={`clac pointer-events-none absolute inset-x-[24px] ${feuille ? "top-[4px]" : "top-[64px]"} z-40 rounded-lettre bg-papier px-[0.8em] py-[0.6em] font-semibold leading-tight text-encre`}>{p.vrai.avis}</p>}
        </div>
      </div>
    </MoiCtx.Provider>
  );
}
