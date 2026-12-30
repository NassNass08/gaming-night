"use client";

import { useEffect } from "react";

/** Un écran qui casse se rouvre tout seul : la partie, elle, est à l'abri sur le serveur. */
export default function Erreur() {
  useEffect(() => {
    const h = setTimeout(() => window.location.reload(), 1500);
    return () => clearTimeout(h);
  }, []);
  return <main className="grid h-dvh place-items-center bg-nuit px-6"><p role="alert" className="consigne">Le guichet a trébuché. Il rouvre…</p></main>;
}
