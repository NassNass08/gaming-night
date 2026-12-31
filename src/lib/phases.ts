import type { Motif } from "@/components/Timbre";

export type PhaseId =
  | "accueil" | "prenom" | "salon" | "libre"
  | "env-arrivee" | "env-lettre" | "env-annonce"
  | "pv-rencontre" | "pv-nego" | "pv-choix" | "pv-revel" | "pv-bilan"
  | "tr-depart" | "tr-secret" | "tr-tour" | "tr-libre" | "tr-essai" | "tr-revel"
  | "lg-jour" | "lg-nuit"
  | "minuit-vote" | "minuit-decompte" | "minuit-voeux"
  | "fin-rencontre" | "fin-nego" | "fin-choix" | "fin-revel"
  | "pod-bonus" | "pod-moments" | "pod-podium";

export type Phase = {
  id: PhaseId;
  chapitre: string;
  nom: string;
  motif: Motif;
  /** Secondes. null : on attend une action. */
  duree: number | null;
  /** Tout le monde doit répondre ; la phase se ferme quand c'est fait. */
  reponse?: true;
};

export const SECONDES_PAR_PAIRE = 8;
export const SECONDES_PAR_SUSPECT = 12;

const p = (id: PhaseId, chapitre: string, nom: string, motif: Motif, duree: number | null, reponse?: true): Phase => ({ id, chapitre, nom, motif, duree, reponse });

/** Durées de docs/JEUX.md. `paires` et `suspects` font varier deux phases. */
export function listerPhases(paires: number, suspects: number): Phase[] {
  return [
    p("accueil", "Arrivée", "Accueil", "poste", null),
    p("prenom", "Arrivée", "Prénom", "poste", null),
    p("salon", "Arrivée", "Salon", "poste", null),
    p("libre", "La soirée", "Temps libre", "poste", null),
    p("env-arrivee", "Les Enveloppes", "Arrivée", "enveloppes", 180, true),
    p("env-lettre", "Les Enveloppes", "Ouverture", "enveloppes", 45, true),
    p("env-annonce", "Les Enveloppes", "Annonce", "enveloppes", 10),
    p("pv-rencontre", "Partage ou Vol", "Rencontre", "partage", 15),
    p("pv-nego", "Partage ou Vol", "Négociation", "partage", 60),
    p("pv-choix", "Partage ou Vol", "Choix", "partage", 15, true),
    p("pv-revel", "Partage ou Vol", "Révélation", "partage", paires * SECONDES_PAR_PAIRE),
    p("tr-depart", "Trouve la règle", "Départ", "regle", 15),
    p("tr-secret", "Trouve la règle", "Secret", "regle", 45),
    p("tr-tour", "Trouve la règle", "Tour d'horizon", "regle", suspects * SECONDES_PAR_SUSPECT),
    p("tr-libre", "Trouve la règle", "Interrogatoire", "regle", 120),
    p("tr-essai", "Trouve la règle", "Essai", "regle", null),
    p("tr-revel", "Trouve la règle", "Révélation", "regle", 20),
    p("minuit-vote", "Minuit", "Vote", "minuit", 60, true),
    p("minuit-decompte", "Minuit", "Compte à rebours", "minuit", 15),
    p("minuit-voeux", "Minuit", "Bonne année", "minuit", 10),
    p("fin-rencontre", "Grande Finale", "Rencontre", "partage", 15),
    p("fin-nego", "Grande Finale", "Négociation", "partage", 60),
    p("fin-choix", "Grande Finale", "Choix", "partage", 15, true),
    p("fin-revel", "Grande Finale", "Révélation", "partage", paires * SECONDES_PAR_PAIRE),
    p("pod-bonus", "Podium", "Derniers bonus", "poste", 10),
    p("pod-moments", "Podium", "Trois moments", "poste", 15),
    p("pod-podium", "Podium", "Podium", "poste", null),
  ];
}
