"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { MoiCtx, attendus, usePartie, type Partie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Decompte, VoteMinuit, Voeux } from "./Minuit";
import { Choix, Negociation, Rencontre, ResultatPaires } from "./PartageOuVol";
import { Guichet, LibreVrai, Pause, PodiumArrive, SalonVrai, Sorti, Spectateur } from "./Guichet";
import { Reglement } from "./Reglement";
import { Bilan, Bonus, Moments, PodiumFinal } from "./Podium";
import { Accueil, EnveloppeAnnonce, EnveloppeArrivee, EnveloppeOuverte, Prenom, Salon, TempsLibre } from "./Soiree";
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
    case "pv-bilan": return <Bilan />;
    case "tr-depart": return <Depart />;
    case "tr-secret": return <Secret />;
    case "tr-tour": return <Tour />;
    case "tr-libre": return <Interrogatoire />;
    case "tr-essai": return <Essai />;
    case "tr-revel": return <ReglePublique />;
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
function ecranVrai(p: Partie, joueur: number, rejouer: () => void, guichet: () => void): ReactNode {
  const { vue } = p.vrai!;
  if (!vue.joueurs[joueur] || vue.joueurs[joueur].retire) return <Sorti />;
  if (vue.etape === "salon") return <SalonVrai />;
  if (vue.etape === "libre") return <LibreVrai guichet={guichet} />;
  if (vue.etape === "podium" && !vue.ouvert) return <PodiumArrive />;
  if (vue.manche && vue.etape !== "revel" && !attendus(p).includes(joueur)) return <Spectateur finale={vue.manche.finale} />;
  return ecran(p.phase.id, rejouer);
}

const Rond = ({ label, onClick, className, children }: { label: string; onClick: () => void; className: string; children: ReactNode }) => (
  <button type="button" onClick={onClick} aria-label={label} className={`absolute top-[4px] z-10 grid h-[56px] w-[48px] place-items-center transition-transform duration-150 active:scale-95 ${className}`}>
    <span className="titre grid h-[40px] w-[40px] place-items-center border-2 border-brume bg-nuit text-[1.4em] text-papier">{children}</span>
  </button>
);

/** Un téléphone, quelle que soit sa taille : tout est en em, calé sur le cadre et jamais sous 20 px. */
export function Telephone({ joueur, rejouer }: { joueur: number; rejouer: () => void }) {
  const p = usePartie();
  // Changer de rôle ou de scénario remonte l'écran ; ouvrir sa lettre avant les autres ne le remonte pas deux fois.
  const vue = p.vrai?.vue;
  const cle = `${p.phase.id}-${p.pire}-${p.phase.id.startsWith("tr-") ? p.roleManuel : ""}-${vue ? `${vue.manche?.numero}-${vue.etape === "podium" && vue.ouvert}` : ""}`;
  // Le règlement et le guichet restent ouverts pendant que la partie avance, mais s'effacent dès qu'il faut répondre.
  const [feuille, setFeuille] = useState<{ nom: "regles" | "guichet"; a: PhaseId } | null>(null);
  const ouvert = feuille !== null && (feuille.a === p.phase.id || !p.phase.reponse);
  if (feuille && !ouvert) setFeuille(null);
  const ouvrir = (nom: "regles" | "guichet") => setFeuille({ nom, a: p.phase.id });
  const sorti = vue && (!vue.joueurs[joueur] || vue.joueurs[joueur].retire);
  return (
    <MoiCtx.Provider value={joueur}>
      <div className="h-full w-full overflow-hidden bg-nuit [container-type:size]">
        <div className="relative h-full" style={{ fontSize: "clamp(20px, min(5.33cqw, 3.3cqh), 26px)" }}>
          <div className="h-full" inert={ouvert}>
          <AnimatePresence initial={false}>
            <motion.div key={cle} className="absolute inset-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.09 } }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
              {p.vrai ? ecranVrai(p, joueur, rejouer, () => ouvrir("guichet")) : ecran(p.phase.id, rejouer)}
            </motion.div>
          </AnimatePresence>
          {vue && vue.pause !== null && !sorti && <Pause />}
          <Rond label="Lire les règles" onClick={() => ouvrir("regles")} className="right-[0.6em] z-20">?</Rond>
          {vue && !sorti && (
            <Rond label={vue.hote === joueur ? "Ouvrir le guichet" : "Voir ta place"} onClick={() => ouvrir("guichet")} className="right-[calc(0.6em+48px)] z-20">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" aria-hidden><path d="M4 19V11a8 8 0 0 1 16 0v8M2 19h20M9 19v-5h6v5" /></svg>
            </Rond>
          )}
          {p.vrai?.reseauPerdu && <p role="status" className="clac absolute inset-x-0 top-0 z-20 grid h-[64px] place-items-center bg-papier px-[0.8em] text-center font-semibold text-nuit">Réseau perdu. On réessaie…</p>}
          </div>
          <AnimatePresence>
            {feuille && ouvert && (
              <motion.div key={feuille.nom} className="absolute inset-0 z-30" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: 0.15 } }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
                {feuille.nom === "regles" ? <Reglement fermer={() => setFeuille(null)} /> : <Guichet fermer={() => setFeuille(null)} />}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MoiCtx.Provider>
  );
}
