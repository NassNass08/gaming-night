"use client";

import { MotionConfig } from "motion/react";
import { Ciel, tonDe } from "@/components/Ciel";
import { Telephone } from "@/ecrans/Telephone";
import { PartieCtx } from "@/lib/partie";
import { Barre, Roles } from "@/maquette/Barre";
import { useMaquette } from "@/maquette/useMaquette";

export default function Parcours() {
  const m = useMaquette(false);
  return (
    <MotionConfig reducedMotion="user">
      <PartieCtx.Provider value={m.partie}>
        <main className="relative grid h-dvh grid-cols-1 place-items-center overflow-hidden bg-nuit">
          <Ciel ton={tonDe(m.partie.phase.id)} />
          <div className="relative flex h-full w-full min-w-0 flex-col pt-[env(safe-area-inset-top)] sm:h-[min(100dvh,932px)] sm:w-[430px]">
            <Barre m={m} />
            {m.etat.id.startsWith("tr-") && <Roles m={m} />}
            <div className="min-h-0 flex-1"><Telephone joueur={0} rejouer={() => m.agir({ type: "aller", id: "accueil" })} /></div>
          </div>
        </main>
      </PartieCtx.Provider>
    </MotionConfig>
  );
}
