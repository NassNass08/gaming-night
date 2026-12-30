"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Lettre } from "@/components/Lettre";
import { Bouton, Centre, Consigne, corps, Ecran, Liste, PAS_RANG, Rang, Sceller, Second, garderFocus } from "@/components/ui";
import { classement, tientLeGuichet, useMoi, usePartie, type Vrai } from "@/lib/partie";
import { Qr } from "./Affiche";
import { Poche } from "./Soiree";

function useVrai(): Vrai {
  const { vrai } = usePartie();
  if (!vrai) throw new Error("Réservé à la vraie partie");
  return vrai;
}

const Info = ({ children }: { children: ReactNode }) => <p className="flex min-h-[56px] items-center text-brume">{children}</p>;

/** En bas du salon et du temps libre : ce que fait l'hôte, ou qui il est. */
function PiedDeSalle({ hote }: { hote: ReactNode }) {
  const p = usePartie();
  const v = useVrai();
  if (tientLeGuichet(p, useMoi())) return hote;
  const nom = p.joueurs[v.vue.hote];
  if (v.absents.includes(v.vue.hote)) return <Bouton onClick={() => v.agir({ type: "guichet" })}>Tenir le guichet</Bouton>;
  return <Info>{nom} tient le guichet.</Info>;
}

export function SalonVrai() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const ordre = [moi, ...p.joueurs.map((_, j) => j).filter((j) => j !== moi)];
  const seul = ordre.length < 2;
  return (
    <Ecran titre="Le salon" action={<PiedDeSalle hote={<Bouton disabled={seul} onClick={() => v.agir({ type: "ouvrir" })}>{seul ? "Attendre un ami" : "Ouvrir la soirée"}</Bouton>} />}>
      <div className="flex items-center gap-[0.8em] pt-[0.3em]">
        <Qr code={v.vue.code} className="w-[8em] shrink-0" />
        <div className="min-w-0">
          <p className="text-brume">Fais entrer tes amis.</p>
          <p className="affiche pt-[0.1em] tracking-[0.06em]" aria-label={`Code ${v.vue.code.split("").join(" ")}`}>{v.vue.code}</p>
        </div>
      </div>
      <h1 className="pb-[0.3em] pt-[0.8em] font-semibold">{seul ? "Tu ouvres le registre." : `${ordre.length} au guichet`}</h1>
      <Presents ordre={ordre} />
    </Ecran>
  );
}

/** Le registre : deux colonnes de noms, le mien en gras. */
export function Presents({ ordre }: { ordre: number[] }) {
  const { joueurs } = usePartie();
  const moi = useMoi();
  return (
    <ul className="grid min-h-0 flex-1 grid-cols-2 content-start gap-x-[1em] overflow-y-auto overscroll-contain">
      {ordre.map((j) => <li key={j} className={`monte truncate py-[0.15em] ${j === moi ? "font-bold" : ""}`}>{joueurs[j]}</li>)}
    </ul>
  );
}

export function LibreVrai({ guichet }: { guichet: () => void }) {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const rangs = classement(p);
  const { mission, points } = v.vue.poche;
  return (
    <Ecran
      titre="Temps libre"
      action={
        <div className="space-y-[12px]">
          {/* Le même bouton chez tout le monde : de loin, rien ne dit qui a une mission. */}
          <Second onClick={() => v.agir({ type: "mission" })}>Valider ta mission</Second>
          <PiedDeSalle hote={<Bouton onClick={guichet}>Lancer la suite</Bouton>} />
        </div>
      }
    >
      <Lettre
        className="flex-1"
        repos={
          <Liste pas={PAS_RANG} label="Classement" vers={rangs.findIndex((c) => c.index === moi)}>
            {rangs.map((c) => <Rang key={c.index} place={c.place} nom={c.nom} points={c.points} moi={c.index === moi} />)}
          </Liste>
        }
      >
        <Poche points={points} mission={mission && { ...mission, reste: mission.fin === null ? null : Math.max(0, Math.ceil((mission.fin - v.maintenant()) / 1000)) }} />
      </Lettre>
      <p className="pt-[0.4em] text-brume">Garde le doigt pour ouvrir ta poche.</p>
    </Ecran>
  );
}

/** Arrivé en cours de manche. */
export function Spectateur({ finale }: { finale: boolean }) {
  return <Ecran><Centre><Consigne aide={finale ? "Regarde-les se trahir." : "Observe bien qui ment."}>{finale ? "La finale se joue sans toi." : "Tu entres à la prochaine manche."}</Consigne></Centre></Ecran>;
}

export function PodiumArrive() {
  return <section className="grid h-full place-items-center px-[24px]"><h1 className="affiche clac text-center">Et maintenant, le podium…</h1></section>;
}

export function Pause() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const hote = tientLeGuichet(p, moi);
  return (
    <div className="absolute inset-0 z-20 bg-nuit">
      <Ecran sansChrono action={<PiedDeSalle hote={<Bouton onClick={() => v.agir({ type: "reprendre" })}>Reprendre la partie</Bouton>} />}>
        <Centre><Consigne corps="affiche" aide={hote ? "Les chronos t'attendent." : "Les chronos sont arrêtés."}>Pause.</Consigne></Centre>
      </Ecran>
    </div>
  );
}

export function Sorti() {
  return <Ecran><Centre><Consigne aide="Le guichet t'a retiré de la soirée. Ton score est gardé.">Ton guichet est fermé.</Consigne></Centre></Ecran>;
}

type Page = { nom: "menu" | "joueurs" | "place" | "fin" | "courrier" | "repetition" } | { nom: "joueur"; siege: number };

/** Le guichet de l'hôte ; pour les autres, leur place et son code de reprise. Il ne montre jamais un secret de jeu. */
export function Guichet({ fermer }: { fermer: () => void }) {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const hote = tientLeGuichet(p, moi);
  const [page, setPage] = useState<Page>({ nom: "menu" });
  const vue = hote ? page : ({ nom: "place" } as Page);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    return garderFocus(boite.current);
  }, []);
  // Le bouton touché disparaît avec sa page : on garde le clavier dans la feuille.
  useEffect(() => boite.current?.focus({ preventScroll: true }), [page]);

  // Réglage caché, pour la répétition : cinq appuis sur le titre.
  const appuis = useRef(0);
  const { etape, menu, fin, ouvert, instant, courrier } = v.vue;
  const faire = (a: Parameters<Vrai["agir"]>[0]) => () => { v.agir(a); fermer(); };
  const joueur = vue.nom === "joueur" ? v.vue.joueurs.find((j) => j.siege === vue.siege) : undefined;
  const titre = joueur ? "Son dossier" : vue.nom === "joueurs" ? "Les joueurs" : vue.nom === "place" ? "Ta place" : vue.nom === "fin" ? "La fermeture" : vue.nom === "courrier" ? "Le courrier" : vue.nom === "repetition" ? "La répétition" : "Le guichet";
  const retour = !hote || vue.nom === "menu" ? null : () => setPage({ nom: vue.nom === "joueur" ? "joueurs" : "menu" });

  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label={titre} onKeyDown={(e) => e.key === "Escape" && fermer()} className="flex h-full flex-col bg-nuit px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))] outline-none">
      <header className="flex h-[64px] shrink-0 items-center justify-between"><h1 className="consigne" onClick={vue.nom === "menu" ? () => { if (++appuis.current >= 5) { appuis.current = 0; setPage({ nom: "repetition" }); } } : undefined}>{titre}</h1></header>
      <div className="flex min-h-0 flex-1 flex-col">
        {vue.nom === "menu" && (
          <div className="flex flex-1 flex-col justify-center gap-[16px]">
            {v.minuitDabord && <Bouton onClick={faire({ type: "minuit" })}>Minuit d&apos;abord</Bouton>}
            {etape === "libre" && menu.pov && <Bouton onClick={faire({ type: "lancer", jeu: "pov" })}>Lancer Partage ou Vol</Bouton>}
            {etape === "libre" && menu.finale && <Bouton onClick={faire({ type: "lancer", jeu: "finale" })}>Lancer la Grande Finale</Bouton>}
            {fin !== null && <Second disabled={!ouvert} onClick={faire({ type: "passer", instant })}>Passer à la suite</Second>}
            {fin !== null && <Second onClick={faire({ type: "pause" })}>Mettre en pause</Second>}
            {etape === "libre" && <Second onClick={() => setPage({ nom: "courrier" })}>Régler les enveloppes</Second>}
            <Second onClick={() => setPage({ nom: "joueurs" })}>Gérer les joueurs</Second>
            <Second onClick={() => setPage({ nom: "place" })}>Voir ta place et le QR code</Second>
            {etape === "libre" && <Second onClick={() => setPage({ nom: "fin" })}>Finir la soirée</Second>}
          </div>
        )}
        {vue.nom === "courrier" && courrier && (
          <div className="flex flex-1 flex-col justify-center gap-[16px]">
            <p className="pb-[8px] text-brume">
              {courrier.mode === "pause" ? "Le facteur est en pause." : `Une vague toutes les ${courrier.mode === "rare" ? "10 à 16" : "5 à 8"} minutes.`} {courrier.reste ? `Il reste ${courrier.reste} lettres.` : "Il ne reste plus de lettre."}
            </p>
            <Bouton onClick={faire({ type: "enveloppe" })}>Envoyer une enveloppe</Bouton>
            <Second onClick={() => v.agir({ type: "courrier", mode: courrier.mode === "pause" ? "normal" : "pause" })}>{courrier.mode === "pause" ? "Reprendre le courrier" : "Mettre le courrier en pause"}</Second>
            {courrier.mode !== "pause" && <Second onClick={() => v.agir({ type: "courrier", mode: courrier.mode === "rare" ? "normal" : "rare" })}>{courrier.mode === "rare" ? "Revenir au rythme normal" : "Envoyer moins souvent"}</Second>}
          </div>
        )}
        {vue.nom === "repetition" && (
          <>
            <Centre><Consigne aide="Tout est vrai : le vote, le compte à rebours et les points. Fais-le avant la soirée.">Faire sonner minuit dans 2 minutes&nbsp;?</Consigne></Centre>
            <Sceller onScelle={faire({ type: "simuler" })}>Simuler minuit</Sceller>
          </>
        )}
        {vue.nom === "fin" && (
          <>
            <Centre><Consigne aide="Les scores se figent, plus aucun jeu ne se lance.">On ferme et on passe au podium&nbsp;?</Consigne></Centre>
            <Sceller onScelle={faire({ type: "clore" })}>Finir la soirée</Sceller>
          </>
        )}
        {vue.nom === "joueurs" && (
          <Liste pas="3em" label="Joueurs">
            {v.vue.joueurs.map((j, i) => (
              <li key={j.siege} className="h-[3em]">
                <button type="button" onClick={() => setPage({ nom: "joueur", siege: j.siege })} className="flex h-[2.8em] touche w-full items-center gap-[0.6em] rounded-lettre border-2 border-trait-nuit px-[0.7em] text-left">
                  <span className="min-w-0 flex-1 truncate font-medium">{j.nom}</span>
                  {(j.retire || v.absents.includes(i)) && <span className="shrink-0 text-brume">{j.retire ? "parti" : "absent"}</span>}
                  <span className="shrink-0 font-semibold tabular-nums">{j.points}</span>
                </button>
              </li>
            ))}
          </Liste>
        )}
        {joueur && (
          <>
            <Centre>
              <h2 className={corps(joueur.nom)}>{joueur.nom}</h2>
              <div className="flex items-center gap-[0.8em]">
                {([-1, 1] as const).map((d) => (
                  <button key={d} type="button" aria-label={d < 0 ? "Retirer un point" : "Ajouter un point"} disabled={d < 0 && joueur.points === 0} onClick={() => v.agir({ type: "corriger", siege: joueur.siege, points: d })} className={`chiffres touche grid h-[72px] w-[72px] place-items-center rounded-lettre border-2 border-trait-nuit text-[2em] disabled:text-brume ${d > 0 ? "order-3" : ""}`}>{d < 0 ? "−" : "+"}</button>
                ))}
                <p className="order-2 min-w-[3em] text-center"><span className="chiffres block text-[3.2em]" role="status">{joueur.points}</span><span className="text-brume">points</span></p>
              </div>
            </Centre>
            {!joueur.retire && joueur.siege !== v.vue.joueurs[moi].siege && <Sceller onScelle={() => { v.agir({ type: "retirer", siege: joueur.siege }); setPage({ nom: "joueurs" }); }}>Retirer de la soirée</Sceller>}
          </>
        )}
        {vue.nom === "place" && (
          <div className="flex min-h-0 flex-1 flex-col gap-[0.6em]">
            <div className="flex items-center gap-[0.8em]">
              <Qr code={v.vue.code} className="w-[7em] shrink-0" />
              <div className="min-w-0"><p className="text-brume">Le code de la soirée</p><p className="affiche pt-[0.1em] tracking-[0.06em]">{v.vue.code}</p></div>
            </div>
            <Lettre className="flex-1" repos={<p>Changer de téléphone&nbsp;? Garde le doigt ici, et note ton code.</p>}>
              <p>Ton code de reprise</p>
              <p className="consigne py-[0.25em] tracking-[0.04em]">{v.reprise.slice(0, 4)} {v.reprise.slice(4)}</p>
              <p>À garder pour toi.</p>
            </Lettre>
          </div>
        )}
      </div>
      <footer className="shrink-0 pt-[16px]"><Second onClick={retour ?? fermer}>{retour ? "Revenir en arrière" : etape === "salon" ? "Revenir au salon" : etape === "libre" ? "Revenir à la soirée" : "Revenir au jeu"}</Second></footer>
    </div>
  );
}

/** 23 h 50 en plein jeu : seul le guichet le voit, et il choisit. */
export function MinuitDabord({ fermer }: { fermer: () => void }) {
  const v = useVrai();
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => garderFocus(boite.current), []);
  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label="Minuit approche" className="flex h-full flex-col bg-nuit px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-[64px] outline-none">
      <Centre><Consigne aide="La table vote pendant une minute. Le jeu se met en pause, puis reprend où il en était.">Minuit approche. On vote maintenant&nbsp;?</Consigne></Centre>
      <div className="space-y-[16px]">
        <Bouton onClick={() => { v.agir({ type: "minuit" }); fermer(); }}>Minuit d&apos;abord</Bouton>
        <Second onClick={fermer}>Finir le jeu d&apos;abord</Second>
      </div>
    </div>
  );
}
