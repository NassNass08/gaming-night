"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { MoiCtx, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Decompte, VoteMinuit, Voeux } from "./Minuit";
import { Choix, Negociation, Rencontre, ResultatPaires } from "./PartageOuVol";
import { Reglement } from "./Reglement";
import { Bonus, Moments, PodiumFinal } from "./Podium";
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

/** Un téléphone, quelle que soit sa taille : tout est en em, calé sur le cadre et jamais sous 20 px. */
export function Telephone({ joueur, rejouer }: { joueur: number; rejouer: () => void }) {
  const p = usePartie();
  // Changer de rôle ou de scénario remonte l'écran ; ouvrir sa lettre avant les autres ne le remonte pas deux fois.
  const cle = `${p.phase.id}-${p.pire}-${p.phase.id.startsWith("tr-") ? p.roleManuel : ""}`;
  // Le règlement reste ouvert pendant que la partie avance, mais s'efface dès qu'il faut répondre.
  const [ouvertA, setOuvertA] = useState<PhaseId | null>(null);
  const ouvert = ouvertA !== null && (ouvertA === p.phase.id || !p.phase.reponse);
  if (ouvertA !== null && !ouvert) setOuvertA(null);
  return (
    <MoiCtx.Provider value={joueur}>
      <div className="h-full w-full overflow-hidden bg-nuit [container-type:size]">
        <div className="relative h-full" style={{ fontSize: "clamp(20px, min(5.33cqw, 3.3cqh), 26px)" }}>
          <div className="h-full" inert={ouvert}>
          <AnimatePresence initial={false}>
            <motion.div key={cle} className="absolute inset-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.09 } }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
              {ecran(p.phase.id, rejouer)}
            </motion.div>
          </AnimatePresence>
          <button type="button" onClick={() => setOuvertA(p.phase.id)} aria-label="Lire les règles" className="absolute right-[0.4em] top-[4px] z-10 grid h-[56px] w-[56px] place-items-center transition-transform duration-150 active:scale-95">
            <span className="titre grid h-[40px] w-[40px] place-items-center border-2 border-brume bg-nuit text-[1.4em] text-papier">?</span>
          </button>
          </div>
          <AnimatePresence>
            {ouvert && (
              <motion.div key="reglement" className="absolute inset-0 z-30" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: 0.15 } }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
                <Reglement fermer={() => setOuvertA(null)} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MoiCtx.Provider>
  );
}
