"use client";

import { useEffect, useMemo, useReducer } from "react";
import { avecRole, NOMS, NOMS_PIRES, ontRepondu, phasesPour, type Partie } from "@/lib/partie";
import { SECONDES_PAR_PAIRE, SECONDES_PAR_SUSPECT, type PhaseId } from "@/lib/phases";
import type { Role } from "@/lib/regles";

type Etat = {
  pire: boolean;
  id: PhaseId;
  t: number;
  pause: boolean;
  role: Role;
  nom: string;
  reponses: Record<string, string>;
  rates: number;
  trouvee: number | null;
  fautes: Record<number, number>;
  /** Où reprendre après un essai raté : le chrono était en pause. */
  retour: { id: PhaseId; t: number };
};

type Action =
  | { type: "seconde" | "suivant" | "precedent" | "pause" | "tenter" }
  | { type: "aller"; id: PhaseId }
  | { type: "repondre"; id: PhaseId; joueur: number; valeur: string }
  | { type: "signaler"; joueur: number }
  | { type: "juger"; bon: boolean }
  | { type: "role"; role: Role }
  | { type: "nommer"; nom: string }
  | { type: "pire" };

const depart = { t: 0, reponses: {}, rates: 0, trouvee: null, fautes: {}, retour: { id: "tr-libre" as const, t: 0 } };

function aller(e: Etat, id: PhaseId): Etat {
  const phases = phasesPour(e.pire);
  const cible = phases.findIndex((f) => f.id === id);
  // Revenir en arrière rejoue : on oublie ce qui a été répondu à partir de là.
  const reponses = Object.fromEntries(Object.entries(e.reponses).filter(([c]) => phases.findIndex((f) => c.startsWith(`${f.id}:`)) < cible || (id === "env-lettre" && c.startsWith("env-lettre:"))));
  const avantRegle = cible <= phases.findIndex((f) => f.id === "tr-tour");
  return { ...e, id, t: 0, reponses, ...(avantRegle ? { rates: 0, trouvee: null, fautes: {} } : {}) };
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
    case "suivant": {
      if (e.id === "tr-essai") return reduire(e, { type: "juger", bon: true });
      if (e.id === "tr-tour") return aller(e, "tr-libre");
      if (e.id === "tr-libre") return aller(e, "tr-revel");
      return i < phases.length - 1 ? aller(e, phases[i + 1].id) : e;
    }
    case "precedent":
      return i > 0 ? aller(e, phases[i - 1].id) : e;
    case "aller":
      return aller(e, a.id);
    case "pause":
      return { ...e, pause: !e.pause };
    case "tenter":
      return { ...e, id: "tr-essai", t: 0, retour: { id: e.id, t: e.t } };
    case "juger":
      if (a.bon) return { ...e, id: "tr-revel", t: 0, trouvee: e.rates + 1 };
      if (e.rates >= 2) return { ...e, id: "tr-revel", t: 0, rates: 3, trouvee: null };
      return { ...e, id: e.retour.id, t: e.retour.t, rates: e.rates + 1 };
    case "repondre":
      return { ...e, reponses: { ...e.reponses, [`${a.id}:${a.joueur}`]: a.valeur } };
    case "signaler":
      return { ...e, fautes: { ...e.fautes, [a.joueur]: (e.fautes[a.joueur] ?? 0) + 1 } };
    case "role":
      return { ...e, role: a.role };
    case "nommer":
      return { ...e, nom: a.nom };
    case "pire":
      return { ...e, ...depart, id: e.id, pire: !e.pire, nom: "" };
  }
}

export function useMaquette(mur: boolean) {
  const [e, agir] = useReducer(reduire, { pire: false, id: "accueil", pause: false, role: "enqueteur", nom: "", ...depart });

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
      roleManuel: e.role,
      reponses: e.reponses,
      rates: e.rates,
      trouvee: e.trouvee,
      fautes: e.fautes,
      repondre: (id, joueur, valeur) => agir({ type: "repondre", id, joueur, valeur }),
      suivant: () => agir({ type: "suivant" }),
      signaler: (joueur) => agir({ type: "signaler", joueur }),
      tenter: () => agir({ type: "tenter" }),
      juger: (bon) => agir({ type: "juger", bon }),
      nommer: (nom) => agir({ type: "nommer", nom }),
    };
  }, [e, mur]);

  const complet = Boolean(partie.phase.reponse) && ontRepondu(partie, e.id).every(Boolean);
  useEffect(() => {
    if (!complet || e.pause) return;
    const h = setTimeout(() => agir({ type: "suivant" }), 1400);
    return () => clearTimeout(h);
  }, [complet, e.pause, e.id]);

  // Un arbitre simulé refuse le premier essai et accepte le suivant.
  const arbitreSimule = partie.manuel === null || !avecRole(partie, "arbitre").includes(partie.manuel);
  useEffect(() => {
    if (e.id !== "tr-essai" || !arbitreSimule || e.pause) return;
    const h = setTimeout(() => agir({ type: "juger", bon: e.rates > 0 }), 6000);
    return () => clearTimeout(h);
  }, [e.id, arbitreSimule, e.rates, e.pause]);

  /** Bouton de la barre : saute à la paire ou au suspect suivant avant de changer de phase. */
  function avancer() {
    const pas = e.id.endsWith("-revel") && e.id !== "tr-revel" ? SECONDES_PAR_PAIRE : e.id === "tr-tour" ? SECONDES_PAR_SUSPECT : 0;
    const cible = pas ? (Math.floor(e.t / pas) + 1) * pas : 0;
    if (pas && cible < partie.phase.duree!) for (let s = e.t; s < cible; s++) agir({ type: "seconde" });
    else agir({ type: "suivant" });
  }

  return { partie, etat: e, agir, avancer };
}
