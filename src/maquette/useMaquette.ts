"use client";

import { useEffect, useMemo, useReducer } from "react";
import { NOMS, NOMS_PIRES, ontRepondu, phasesPour, type Partie } from "@/lib/partie";
import { SECONDES_PAR_PAIRE, type PhaseId } from "@/lib/phases";

type Etat = {
  pire: boolean;
  id: PhaseId;
  t: number;
  pause: boolean;
  nom: string;
  reponses: Record<string, string>;
};

type Action =
  | { type: "seconde" | "suivant" | "precedent" | "pause" }
  | { type: "aller"; id: PhaseId }
  | { type: "repondre"; id: PhaseId; joueur: number; valeur: string }
  | { type: "nommer"; nom: string }
  | { type: "pire" };

const depart = { t: 0, reponses: {} };

function aller(e: Etat, id: PhaseId): Etat {
  const phases = phasesPour(e.pire);
  const cible = phases.findIndex((f) => f.id === id);
  // Revenir en arrière rejoue : on oublie ce qui a été répondu à partir de là.
  const reponses = Object.fromEntries(Object.entries(e.reponses).filter(([c]) => phases.findIndex((f) => c.startsWith(`${f.id}:`)) < cible || (id === "env-lettre" && c.startsWith("env-lettre:"))));
  return { ...e, id, t: 0, reponses };
}

function reduire(e: Etat, a: Action): Etat {
  const phases = phasesPour(e.pire);
  const i = phases.findIndex((f) => f.id === e.id);
  const phase = phases[i];
  switch (a.type) {
    case "seconde": {
      const t = e.t + 1;
      return phase.duree !== null && t >= phase.duree && i < phases.length - 1 ? reduire(e, { type: "suivant" }) : { ...e, t };
    }
    case "suivant":
      return i < phases.length - 1 ? aller(e, phases[i + 1].id) : e;
    case "precedent":
      return i > 0 ? aller(e, phases[i - 1].id) : e;
    case "aller":
      return aller(e, a.id);
    case "pause":
      return { ...e, pause: !e.pause };
    case "repondre":
      return { ...e, reponses: { ...e.reponses, [`${a.id}:${a.joueur}`]: a.valeur } };
    case "nommer":
      return { ...e, nom: a.nom };
    case "pire":
      return { ...e, ...depart, id: e.id, pire: !e.pire, nom: "" };
  }
}

export function useMaquette(mur: boolean) {
  const [e, agir] = useReducer(reduire, { pire: false, id: "accueil", pause: false, nom: "", ...depart });

  // Le moteur de la vraie partie tiendra l'heure côté serveur ; ici, une seconde locale suffit.
  useEffect(() => {
    if (e.pause) return;
    const h = setInterval(() => agir({ type: "seconde" }), 1000);
    return () => clearInterval(h);
  }, [e.pause, e.id]);

  const partie = useMemo<Partie>(() => {
    const phases = phasesPour(e.pire);
    const joueurs = [...(e.pire ? NOMS_PIRES : NOMS)];
    if (e.nom) joueurs[0] = e.nom;
    return {
      pire: e.pire,
      joueurs,
      phases,
      phase: phases.find((f) => f.id === e.id)!,
      t: e.t,
      manuel: mur ? null : 0,
      reponses: e.reponses,
      repondre: (id, joueur, valeur) => agir({ type: "repondre", id, joueur, valeur }),
      suivant: () => agir({ type: "suivant" }),
      nommer: (nom) => agir({ type: "nommer", nom }),
    };
  }, [e, mur]);

  const complet = Boolean(partie.phase.reponse) && ontRepondu(partie, e.id).every(Boolean);
  useEffect(() => {
    if (!complet || e.pause) return;
    const h = setTimeout(() => agir({ type: "suivant" }), 1400);
    return () => clearTimeout(h);
  }, [complet, e.pause, e.id]);

  /** Bouton de la barre : saute à la paire suivante avant de changer de phase. */
  function avancer() {
    const pas = e.id.endsWith("-revel") ? SECONDES_PAR_PAIRE : 0;
    const cible = pas ? (Math.floor(e.t / pas) + 1) * pas : 0;
    if (pas && cible < partie.phase.duree!) for (let s = e.t; s < cible; s++) agir({ type: "seconde" });
    else agir({ type: "suivant" });
  }

  return { partie, etat: e, agir, avancer };
}
