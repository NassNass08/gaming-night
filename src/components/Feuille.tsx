"use client";

import { motion, useDragControls } from "motion/react";
import type { ReactNode } from "react";

/** Règles, réglages, gestion : une feuille monte du bas. On la ferme en glissant, en touchant le voile, ou avec son bouton. */
export function Feuille({ children, fermer }: { children: ReactNode; fermer: () => void }) {
  const doigt = useDragControls();
  return (
    <div className="absolute inset-0 z-30">
      <motion.div className="voile absolute inset-0" onClick={fermer} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div
        className="feuille-basse absolute inset-x-0 bottom-0 top-[20px] flex flex-col"
        drag="y" dragControls={doigt} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 500) fermer(); }}
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }} transition={{ type: "spring", bounce: 0.1, duration: 0.4 }}
      >
        {/* Seule la poignée attrape le doigt : une liste doit pouvoir défiler. */}
        <div className="grid h-[30px] shrink-0 cursor-grab place-items-center" style={{ touchAction: "none" }} onPointerDown={(e) => doigt.start(e)}><span className="poignee" /></div>
        <div className="min-h-0 flex-1">{children}</div>
      </motion.div>
    </div>
  );
}
