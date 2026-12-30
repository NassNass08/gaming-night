"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { MoiCtx, usePartie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { Decompte, VoteMinuit, Voeux } from "./Minuit";
import { Choix, Negociation, Rencontre, ResultatPaires } from "./PartageOuVol";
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
  return (
    <MoiCtx.Provider value={joueur}>
      <div className="h-full w-full overflow-hidden bg-nuit [container-type:size]">
        <div className="relative h-full" style={{ fontSize: "clamp(20px, min(5.33cqw, 3.3cqh), 26px)" }}>
          <AnimatePresence initial={false}>
            <motion.div key={cle} className="absolute inset-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.09 } }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
              {ecran(p.phase.id, rejouer)}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MoiCtx.Provider>
  );
}
