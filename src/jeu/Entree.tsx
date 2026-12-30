"use client";

import { useRef, useState, type FormEvent } from "react";
import { Bouton, Centre, Champ, Ecran } from "@/components/ui";
import { Second } from "@/ecrans/Guichet";
import { Accueil } from "@/ecrans/Soiree";
import { PartieCtx, type Partie } from "@/lib/partie";
import { nettoyer } from "@/lib/noms";
import { envoyer, type Reponse } from "./useJeu";

const rien = () => {};
/** Avant d'entrer, il n'y a pas encore de partie : juste le décor de la poste. */
export const DEHORS: Partie = {
  pire: false, joueurs: [], phase: { id: "accueil", chapitre: "Arrivée", nom: "Accueil", motif: "poste", duree: null }, phases: [], t: 0, manuel: null, roleManuel: "suspect",
  reponses: {}, rates: 0, trouvee: null, fautes: {}, repondre: rien, suivant: rien, signaler: rien, tenter: rien, juger: rien, nommer: rien,
};

type Etape = "porte" | "code" | "creer" | "rejoindre" | "reprendre-code" | "reprendre";
const QUESTIONS: Record<Exclude<Etape, "porte">, { titre: string; question: string; aide: string; bouton: string }> = {
  code: { titre: "L'adresse", question: "Quel est le code ?", aide: "4 lettres, chez l'hôte ou sur la TV.", bouton: "Entrer le code" },
  creer: { titre: "Le registre", question: "Tu t'appelles comment ?", aide: "C'est le nom que tes amis verront.", bouton: "Signer le registre" },
  rejoindre: { titre: "Le registre", question: "Tu t'appelles comment ?", aide: "C'est le nom que tes amis verront.", bouton: "Signer le registre" },
  "reprendre-code": { titre: "Ta place", question: "Quel est le code de la soirée ?", aide: "4 lettres, chez l'hôte ou sur la TV.", bouton: "Entrer le code" },
  reprendre: { titre: "Ta place", question: "Ton code de reprise ?", aide: "8 signes, sur ton ancien téléphone, bouton du guichet.", bouton: "Reprendre ta place" },
};

export function Entree({ code: codeLien, entrer }: { code?: string; entrer: (r: Reponse) => void }) {
  const [etape, setEtape] = useState<Etape>("porte");
  const [code, setCode] = useState(codeLien ?? "");
  const [champ, setChamp] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  // Le même identifiant tant que la demande n'a pas abouti : un renvoi n'inscrit pas deux fois.
  const demande = useRef("");

  const aller = (e: Etape) => { setEtape(e); setChamp(""); setErreur(""); demande.current = ""; };

  async function valider(e: FormEvent) {
    e.preventDefault();
    if (envoi) return;
    if (etape === "code" || etape === "reprendre-code") {
      if (!/^[A-Z]{4}$/.test(champ)) return setErreur("Le code fait 4 lettres.");
      setCode(champ);
      return aller(etape === "code" ? "rejoindre" : "reprendre");
    }
    const propre = nettoyer(champ);
    if (!propre) return setErreur(etape === "reprendre" ? "Écris ton code de reprise." : "Écris ton prénom pour entrer.");
    setEnvoi(true);
    demande.current ||= crypto.randomUUID();
    const r = etape === "reprendre"
      ? await envoyer("/api/soirees/reprendre", { code, reprise: propre })
      : etape === "creer"
        ? await envoyer("/api/soirees", { id: demande.current, nom: propre })
        : await envoyer("/api/soirees/rejoindre", { id: demande.current, nom: propre, code });
    setEnvoi(false);
    if (r.ok) return entrer(r.reponse);
    // Refusé : la prochaine demande en sera une nouvelle.
    if (r.statut) demande.current = "";
    setErreur(r.message);
  }

  if (etape === "porte")
    return (
      <PartieCtx.Provider value={DEHORS}>
        <Accueil>
          <div className="space-y-[0.5em]">
            <Bouton onClick={() => aller(codeLien ? "rejoindre" : "code")}>{codeLien ? "Pousser la porte" : "Rejoindre une soirée"}</Bouton>
            {!codeLien && <Second onClick={() => aller("creer")}>Ouvrir ta soirée</Second>}
            <button type="button" onClick={() => aller(codeLien ? "reprendre" : "reprendre-code")} className="min-h-[56px] w-full text-brume underline underline-offset-4">Reprendre ta place</button>
          </div>
        </Accueil>
      </PartieCtx.Provider>
    );

  const q = QUESTIONS[etape];
  const enCode = etape === "code" || etape === "reprendre-code" ? 4 : etape === "reprendre" ? 8 : 0;
  return (
    <PartieCtx.Provider value={DEHORS}>
      <form onSubmit={valider} noValidate className="h-full">
        <Ecran titre={q.titre} action={
          <div className="space-y-[0.5em]">
            <Bouton type="submit" disabled={envoi}>{envoi ? "Prévenir le guichet…" : q.bouton}</Bouton>
            <Second onClick={() => aller("porte")}>Revenir en arrière</Second>
          </div>
        }>
          <Centre className="!items-stretch">
            <label htmlFor="champ" className="titre text-center text-[2.7em]">{q.question.replace(" ?", "\u00a0?")}</label>
            <Champ key={etape} id="champ" aide="aide" valeur={champ} onChange={(v) => { setChamp(v); setErreur(""); }} erreur={Boolean(erreur)} code={enCode} />
            <p id="aide" role="status" className={`min-h-[2.6em] text-balance text-center ${erreur ? "font-semibold text-papier" : "text-brume"}`}>{erreur || q.aide}</p>
          </Centre>
        </Ecran>
      </form>
    </PartieCtx.Provider>
  );
}
