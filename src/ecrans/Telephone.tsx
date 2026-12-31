"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { Rond } from "@/components/Bouton";
import { Feuille } from "@/components/Feuille";
import { MoiCtx, PartieCtx, attendus, enPause, reste, usePartie, type Partie } from "@/lib/partie";
import type { PhaseId } from "@/lib/phases";
import { LoupVrai } from "@/loup/Telephone";
import { Decompte, VoteMinuit, Voeux } from "./Minuit";
import { Choix, Negociation, Rencontre, ResultatPaires } from "./PartageOuVol";
import { Guichet, type Page, LibreVrai, MinuitDabord, Pause, PodiumArrive, SalonVrai, Sorti, Spectateur } from "./Guichet";
import { Reglement } from "./Reglement";
import { Bilan, Bonus, Moments, PodiumFinal } from "./Podium";
import { EcritureLettre, LectureLettre, PasAssez, VerdictLettre, VoteLettre } from "./LettresAnonymes";
import { Accueil, EnveloppeAnnonce, EnveloppeArrivee, EnveloppeOuverte, Prenom, Salon, Temoin, TempsLibre } from "./Soiree";
import { Ecriture, Enquete, Essai, RegleRevelee } from "./TrouveLaRegle";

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
    case "pv-bilan": return null;
    case "tr-ecriture": return <Ecriture />;
    case "tr-enquete": return <Enquete />;
    case "tr-essai": return <Essai />;
    case "tr-revel": return null;
    case "la-ecriture": return <EcritureLettre />;
    case "la-manque": return <PasAssez />;
    case "la-lecture": return <LectureLettre />;
    case "la-vote": return <VoteLettre />;
    case "la-votes": case "la-auteur": return <VerdictLettre />;
    case "lg-jour": case "lg-nuit": return null;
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

/** Les écrans qui n'existent que dans la vraie partie ; les autres sont ceux des maquettes. */
function ecranVrai(p: Partie, joueur: number, rejouer: () => void, guichet: (page?: Page) => void, sortir: () => void): ReactNode {
  const { vue } = p.vrai!;
  if (!vue.joueurs[joueur] || vue.joueurs[joueur].retire) return <Sorti sortir={sortir} />;
  if (/^(minuit|env)-/.test(p.phase.id)) return ecran(p.phase.id, rejouer);
  if (vue.loup) return <LoupVrai />;
  if (vue.etape === "salon") return <SalonVrai />;
  if (vue.etape === "libre") return vue.temoin ? <Temoin /> : <LibreVrai guichet={guichet} />;
  if (p.phase.id === "tr-revel") return <RegleRevelee guichet={guichet} />;
  if (p.phase.id === "pv-bilan") return <Bilan guichet={guichet} />;
  if (vue.etape === "podium") return vue.ouvert ? <PodiumFinal rejouer={rejouer} guichet={guichet} /> : <PodiumArrive />;
  if (vue.manche && vue.etape !== "revel" && !attendus(p).includes(joueur)) return <Spectateur finale={vue.manche.finale} />;
  return ecran(p.phase.id, rejouer);
}

/** Une feuille rouverte pendant qu'elle se ferme est une autre feuille : elle repart de sa première page. */
let ouvertures = 0;

/** Un téléphone : 1em = 17 px partout. Un écran plus grand donne de l'air, pas du texte plus gros. */
export function Telephone({ joueur, rejouer, sortir = () => {} }: { joueur: number; rejouer: () => void; sortir?: () => void }) {
  const p = usePartie();
  // Changer de rôle ou de scénario remonte l'écran ; ouvrir sa lettre avant les autres ne le remonte pas deux fois.
  const vue = p.vrai?.vue;
  const cle = `${p.phase.id}-${p.pire}-${vue ? `${vue.manche?.numero}-${vue.etape === "podium" && vue.ouvert}-${p.phase.id === "libre" && vue.temoin?.mission}-${vue.loup?.n}-${vue.anonymes?.rang}` : ""}`;
  // Le règlement et le guichet restent ouverts pendant que la partie avance, mais s'effacent dès qu'il faut répondre.
  const [feuille, setFeuille] = useState<{ nom: "regles" | "guichet" | "minuit"; a: PhaseId; page?: Page; n?: number } | null>(null);
  const ouvert = feuille !== null && (feuille.a === p.phase.id || !p.phase.reponse);
  if (feuille && !ouvert) setFeuille(null);
  // Minuit approche en plein jeu : la question s'ouvre une fois toute seule, jamais par-dessus un choix. Elle reste au guichet.
  const [prevenu, setPrevenu] = useState(false);
  const prevenir = p.vrai?.minuitDabord ?? false;
  if (prevenu && !prevenir) setPrevenu(false);
  if (prevenir && !prevenu && !p.phase.reponse) {
    setPrevenu(true);
    setFeuille({ nom: "minuit", a: p.phase.id });
  }
  const minuit = p.phase.id === "minuit-decompte" || p.phase.id === "minuit-voeux";
  // La nuit, un téléphone ne montre que son écran : ni bouton, ni bandeau clair, ni rien qui éclaire un visage.
  const noir = p.phase.id === "lg-nuit" && !enPause(p);
  const ouvrir = (nom: "regles" | "guichet", page?: Page) => setFeuille({ nom, a: p.phase.id, page, n: ++ouvertures });
  const sorti = vue && (!vue.joueurs[joueur] || vue.joueurs[joueur].retire);
  return (
    <MoiCtx.Provider value={joueur}>
      <div className="h-full w-full overflow-clip [container-type:size]">
        <div className="relative h-full" style={{ fontSize: 17 }}>
          <div className="h-full" inert={ouvert}>
          <AnimatePresence initial={false}>
            <motion.div key={cle} className="absolute inset-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.09 } }} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}>
              {/* Un écran qui s'en va garde la partie telle qu'il la connaissait : l'annulation peut vider la suivante. */}
              <PartieCtx.Provider value={p}>{p.vrai ? ecranVrai(p, joueur, rejouer, (page) => ouvrir("guichet", page), sortir) : ecran(p.phase.id, rejouer)}</PartieCtx.Provider>
            </motion.div>
          </AnimatePresence>
          {enPause(p) && !sorti && <Pause guichet={() => ouvrir("guichet")} />}
          {!(vue && minuit) && !noir && (
            <Rond label={!vue || sorti ? "Lire les règles" : vue.hote === joueur ? "Ouvrir le guichet" : "Ouvrir ton menu"} onClick={() => ouvrir(!vue || sorti ? "regles" : "guichet")} className="!absolute right-[14px] top-[4px] z-20">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
            </Rond>
          )}
          {p.vrai?.reseauPerdu && !minuit && <p role="status" className={`clac absolute inset-x-0 top-0 z-20 flex h-[64px] items-center px-[24px] font-semibold ${noir ? "text-brume" : "papier"}`}>Réseau perdu. On réessaie…</p>}
          </div>
          <AnimatePresence>
            {feuille && ouvert && !(sorti && feuille.nom !== "regles") && (
              <Feuille key={`${feuille.nom}-${feuille.n}`} fermer={() => setFeuille(null)}>
                <PartieCtx.Provider value={p}>{feuille.nom === "regles" ? <Reglement fermer={() => setFeuille(null)} /> : feuille.nom === "minuit" ? <MinuitDabord fermer={() => setFeuille(null)} /> : <Guichet depart={feuille.page} regles={() => ouvrir("regles")} fermer={() => setFeuille(null)} />}</PartieCtx.Provider>
              </Feuille>
            )}
          </AnimatePresence>
          {/* Sur le titre de l'en-tête ; sous lui s'il porte un chrono, qui reste lisible. */}
          {p.vrai?.avis && !minuit && !noir && <p role="status" className={`clac pointer-events-none absolute left-[14px] z-40 papier rounded-moyen px-[1em] py-[0.5em] text-[0.94em] font-semibold leading-tight ${reste(p) === null || feuille ? "right-[70px] top-[10px]" : "right-[14px] top-[62px]"}`}>{p.vrai.avis}</p>}
        </div>
      </div>
    </MoiCtx.Provider>
  );
}
