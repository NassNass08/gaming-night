"use client";

import { MotionConfig } from "motion/react";
import { Television } from "@/ecrans/Television";
import { Telephone } from "@/ecrans/Telephone";
import { CachetPose } from "@/components/cire";
import { Reduit } from "@/components/ui";
import { PartieCtx } from "@/lib/partie";
import { Entree } from "./Entree";
import { useEcranAllume, useJeu } from "./useJeu";

/** Le téléphone d'un joueur, de la porte au podium. `code` : la soirée du QR code. */
export function Application({ code }: { code?: string }) {
  const { partie, statut, refus, entrer } = useJeu();
  const vue = partie?.vrai?.vue;
  useEcranAllume(Boolean(vue && vue.etape !== "salon" && vue.etape !== "libre"));
  // Un cookie d'une autre soirée ne doit pas détourner le QR code scanné.
  const dedans = partie && (!code || vue!.code === code);
  return (
    <MotionConfig reducedMotion="user">
      <main className="grid h-dvh grid-cols-1 place-items-center bg-nuit pt-[env(safe-area-inset-top)] sm:bg-nuit-haute">
        <div className="relative h-full w-full min-w-0 sm:h-[min(100dvh,932px)] sm:w-[430px]">
          {statut === "charge" ? null : dedans ? (
            <PartieCtx.Provider value={partie}>
              <Telephone joueur={vue!.moi ?? -1} rejouer={() => partie.vrai!.agir({ type: "rejouer" })} />
            </PartieCtx.Provider>
          ) : (
            <div className="h-full w-full overflow-hidden bg-nuit [container-type:size]"><div className="h-full" style={{ fontSize: 20 }}><Entree code={code} entrer={entrer} /></div></div>
          )}
          {refus && (
            // Refusé par le serveur : le sceau se fend, une phrase dit quoi faire.
            <p role="alert" className="clac pointer-events-none absolute inset-x-6 top-[72px] z-40 flex items-center gap-3 rounded-lettre bg-papier px-4 py-3 font-semibold leading-tight text-encre">
              <span className="relative h-14 w-14 shrink-0"><CachetPose moitie="gauche" taille={52} className="absolute -left-1 top-0 -rotate-12" /><CachetPose moitie="droite" taille={52} className="absolute left-1 top-1 rotate-12" /></span>
              {refus}
            </p>
          )}
        </div>
        <p className="couche fixed inset-0 z-50 place-items-center bg-nuit px-6"><span className="consigne">Remets ton téléphone droit.</span></p>
      </main>
    </MotionConfig>
  );
}

export function EcranTv({ code }: { code: string }) {
  const { partie, statut } = useJeu(code);
  useEcranAllume(true);
  return (
    <MotionConfig reducedMotion="user">
      <main className="grid h-dvh place-items-center overflow-hidden bg-nuit">
        {partie ? (
          <PartieCtx.Provider value={partie}>
            <Reduit largeur={1920} hauteur={1080} className="w-[min(100vw,177.78dvh)]"><Television /></Reduit>
          </PartieCtx.Provider>
        ) : statut === "dehors" ? (
          <p className="titre px-8 text-center text-5xl">Aucune soirée ne porte le code {code}.</p>
        ) : null}
      </main>
    </MotionConfig>
  );
}
