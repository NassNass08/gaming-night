"use client";

import { MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { Television } from "@/ecrans/Television";
import { Telephone } from "@/ecrans/Telephone";
import { Sceau } from "@/components/Sceau";
import { Ciel, tonDe } from "@/components/Ciel";
import { Reduit } from "@/components/ui";
import { PartieCtx } from "@/lib/partie";
import { reveillerSon } from "@/lib/son";
import { Entree } from "./Entree";
import { useConteur } from "@/loup/conteur";
import { useEcranAllume, useJeu } from "./useJeu";

/** Le téléphone d'un joueur, de la porte au podium. `code` : la soirée du QR code. */
export function Application({ code }: { code?: string }) {
  const { partie, statut, refus, entrer, maintenant } = useJeu();
  const vue = partie?.vrai?.vue;
  // En temps libre, seul le téléphone de l'hôte reste allumé : c'est lui qui sonne.
  const veille = vue && (vue.etape === "salon" || (vue.etape === "libre" && vue.hote !== vue.moi && partie.phase.id === "libre"));
  const sEteint = useEcranAllume(Boolean(vue && !veille));
  useConteur(vue, maintenant, vue?.moi ?? -2);
  const village = partie?.phase.id.startsWith("lg-") ?? false;
  useEffect(() => {
    const reveiller = () => void reveillerSon();
    window.addEventListener("pointerup", reveiller);
    return () => window.removeEventListener("pointerup", reveiller);
  }, []);
  // Sorti de la soirée, il peut en rejoindre une autre.
  const [ailleurs, setAilleurs] = useState(false);
  // Un cookie d'une autre soirée ne doit pas détourner le QR code scanné.
  const dedans = partie && !ailleurs && (!code || vue!.code === code);
  return (
    <MotionConfig reducedMotion="user">
      <main className={`${village ? "village" : ""} relative grid h-dvh grid-cols-1 place-items-center overflow-hidden bg-nuit pt-[env(safe-area-inset-top)]`}>
        <Ciel ton={tonDe(dedans ? partie.phase.id : undefined)} />
        <div className="relative h-full w-full min-w-0 sm:h-[min(100dvh,932px)] sm:w-[430px]">
          {statut === "charge" ? null : dedans ? (
            <PartieCtx.Provider value={{ ...partie, vrai: { ...partie.vrai!, sEteint } }}>
              <Telephone joueur={vue!.moi ?? -1} key={vue!.resync} rejouer={() => {}} sortir={() => setAilleurs(true)} />
            </PartieCtx.Provider>
          ) : (
            <div className="h-full w-full overflow-hidden [container-type:size]"><div className="h-full" style={{ fontSize: 17 }}><Entree code={ailleurs ? undefined : code} entrer={(r) => { setAilleurs(false); entrer(r); }} /></div></div>
          )}
          {refus && (
            // Refusé par le serveur : le sceau se fend, une phrase dit quoi faire.
            <p role="alert" className={`clac pointer-events-none absolute inset-x-6 top-[72px] z-40 flex items-center gap-3 rounded-lettre px-4 py-3 font-semibold leading-tight ${partie?.phase.id === "lg-nuit" ? "bg-nuit-haute text-brume" : "papier"}`}>
              <span className="relative h-14 w-14 shrink-0"><Sceau moitie="gauche" taille={52} className="absolute -left-1 top-0 -rotate-12" /><Sceau moitie="droite" taille={52} className="absolute left-1 top-1 rotate-12" /></span>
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
  const { partie, statut, maintenant } = useJeu(code);
  useConteur(partie?.vrai?.vue, maintenant, -1);
  const village = partie?.phase.id.startsWith("lg-") ?? false;
  useEcranAllume(true);
  // Un navigateur garde une page muette tant que personne ne l'a touchée.
  const [muette, setMuette] = useState(false);
  useEffect(() => {
    void Promise.race([reveillerSon(), new Promise<boolean>((r) => setTimeout(() => r(false), 800))]).then((pret) => setMuette(!pret));
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <main className={`${village ? "village" : ""} relative grid h-dvh place-items-center overflow-hidden bg-nuit`}>
        <Ciel ton={tonDe(partie?.phase.id)} />
        {partie ? (
          <PartieCtx.Provider value={partie}>
            <Reduit largeur={1920} hauteur={1080} className="z-[1] w-[min(100vw,177.78dvh)]"><Television key={partie.vrai!.vue.resync} /></Reduit>
          </PartieCtx.Provider>
        ) : statut === "dehors" ? (
          <p className="titre px-8 relative text-center text-5xl">Aucune soirée ne porte le code {code}.</p>
        ) : null}
        {muette && <button type="button" onClick={() => void reveillerSon().then((pret) => setMuette(!pret))} className="touche fixed bottom-[24px] right-[24px] min-h-[56px] verre-doux rounded-full px-[24px] font-semibold">Activer le son</button>}
      </main>
    </MotionConfig>
  );
}
