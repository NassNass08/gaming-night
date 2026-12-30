"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Lettre } from "@/components/Lettre";
import { Bouton, Centre, Consigne, corps, Ecran, Liste, PAS_RANG, Rang, Sceller } from "@/components/ui";
import { classement, tientLeGuichet, useMoi, usePartie, type Vrai } from "@/lib/partie";
import { Qr } from "./Affiche";

function useVrai(): Vrai {
  const { vrai } = usePartie();
  if (!vrai) throw new Error("Réservé à la vraie partie");
  return vrai;
}

/** Bouton secondaire : même taille, moins de cire. */
export const Second = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="titre min-h-[56px] w-full bg-nuit-claire px-[0.8em] py-[0.4em] text-[1.25em] text-papier transition-transform duration-150 active:scale-[0.97] disabled:text-brume">{children}</button>
);

const Info = ({ children }: { children: ReactNode }) => <p className="grid min-h-[64px] place-items-center text-balance text-center text-brume">{children}</p>;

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
          <p className="chiffres pt-[0.1em] text-[3.1em] font-black tracking-[0.06em]" aria-label={`Code ${v.vue.code.split("").join(" ")}`}>{v.vue.code}</p>
        </div>
      </div>
      <h1 className="titre flex items-baseline justify-between pb-[0.3em] pt-[0.5em] text-[1.7em]">{seul ? "Tu ouvres le registre." : `${ordre.length} au guichet`}</h1>
      <ul className="flex min-h-0 flex-1 flex-wrap content-start gap-[0.4em] overflow-y-auto overscroll-contain pb-[0.4em]">
        {ordre.map((j) => <li key={p.vrai!.vue.joueurs[j].siege} className={`monte max-w-full truncate px-[0.6em] py-[0.35em] font-medium ${j === moi ? "bg-papier text-nuit" : "bg-nuit-claire"}`}>{p.joueurs[j]}</li>)}
      </ul>
    </Ecran>
  );
}

export function LibreVrai({ guichet }: { guichet: () => void }) {
  const p = usePartie();
  const moi = useMoi();
  const rangs = classement(p);
  return (
    <Ecran titre="Temps libre" action={<PiedDeSalle hote={<Bouton onClick={guichet}>Lancer la suite</Bouton>} />}>
      <h1 className="titre pb-[0.4em] text-[2.2em]">Profite de la soirée.</h1>
      <div className="min-h-0 flex-1">
        <Liste pas={PAS_RANG} label="Classement" vers={rangs.findIndex((c) => c.index === moi)}>
          {rangs.map((c) => <Rang key={c.index} place={c.place} nom={c.nom} points={c.points} moi={c.index === moi} />)}
        </Liste>
      </div>
    </Ecran>
  );
}

/** Arrivé en cours de manche. */
export function Spectateur({ finale }: { finale: boolean }) {
  return <Ecran><Centre><Consigne aide={finale ? "Regarde-les se trahir." : "Observe bien qui ment."}>{finale ? "La finale se joue sans toi." : "Tu entres à la prochaine manche."}</Consigne></Centre></Ecran>;
}

export function PodiumArrive() {
  return <section className="grid h-full place-items-center px-[0.8em]"><h1 className="titre clac text-center text-[3.4em]">Et maintenant, le podium…</h1></section>;
}

export function Pause() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const hote = tientLeGuichet(p, moi);
  return (
    <div className="absolute inset-0 z-20 bg-nuit">
      <Ecran sansChrono action={<PiedDeSalle hote={<Bouton onClick={() => v.agir({ type: "reprendre" })}>Reprendre la partie</Bouton>} />}>
        <Centre><Consigne taille="4em" aide={hote ? "Les chronos t'attendent." : "Les chronos sont arrêtés."}>Pause.</Consigne></Centre>
      </Ecran>
    </div>
  );
}

export function Sorti() {
  return <Ecran><Centre><Consigne aide="Le guichet t'a retiré de la soirée. Ton score est gardé.">Ton guichet est fermé.</Consigne></Centre></Ecran>;
}

type Page = { nom: "menu" | "joueurs" | "place" } | { nom: "joueur"; siege: number };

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
    const avant = document.activeElement as HTMLElement | null;
    boite.current?.focus({ preventScroll: true });
    return () => avant?.focus?.({ preventScroll: true });
  }, []);
  // Le bouton touché disparaît avec sa page : on garde le clavier dans la feuille.
  useEffect(() => boite.current?.focus({ preventScroll: true }), [page]);

  const { etape, menu, fin, ouvert, instant } = v.vue;
  const faire = (a: Parameters<Vrai["agir"]>[0]) => () => { v.agir(a); fermer(); };
  const joueur = vue.nom === "joueur" ? v.vue.joueurs.find((j) => j.siege === vue.siege) : undefined;
  const titre = joueur ? "Son dossier" : vue.nom === "joueurs" ? "Les joueurs" : vue.nom === "place" ? "Ta place" : "Le guichet";
  const retour = !hote || vue.nom === "menu" ? null : () => setPage({ nom: vue.nom === "joueur" ? "joueurs" : "menu" });

  return (
    <div ref={boite} tabIndex={-1} role="dialog" aria-label={titre} onKeyDown={(e) => e.key === "Escape" && fermer()} className="flex h-full flex-col bg-nuit px-[0.8em] pb-[max(0.8em,env(safe-area-inset-bottom))] outline-none">
      <header className="flex h-[64px] shrink-0 items-center justify-between"><h1 className="titre text-[1.6em]">{titre}</h1></header>
      <div className="flex min-h-0 flex-1 flex-col">
        {vue.nom === "menu" && (
          <div className="flex flex-1 flex-col justify-center gap-[0.6em]">
            {etape === "libre" && menu.pov && <Bouton onClick={faire({ type: "lancer", jeu: "pov" })}>Lancer Partage ou Vol</Bouton>}
            {etape === "libre" && menu.finale && <Bouton onClick={faire({ type: "lancer", jeu: "finale" })}>Lancer la Grande Finale</Bouton>}
            {fin !== null && <Second disabled={!ouvert} onClick={faire({ type: "passer", instant })}>Passer à la suite</Second>}
            {fin !== null && <Second onClick={faire({ type: "pause" })}>Mettre en pause</Second>}
            <Second onClick={() => setPage({ nom: "joueurs" })}>Gérer les joueurs</Second>
            <Second onClick={() => setPage({ nom: "place" })}>Voir ta place et le QR code</Second>
            {etape === "libre" && <div className="pt-[0.4em]"><Sceller onScelle={faire({ type: "clore" })}>Finir la soirée, voir le podium</Sceller></div>}
          </div>
        )}
        {vue.nom === "joueurs" && (
          <Liste pas="3em" label="Joueurs">
            {v.vue.joueurs.map((j, i) => (
              <li key={j.siege} className="h-[3em]">
                <button type="button" onClick={() => setPage({ nom: "joueur", siege: j.siege })} className="flex h-[2.8em] w-full items-center gap-[0.6em] bg-nuit-claire px-[0.7em] text-left transition-transform duration-150 active:scale-[0.98]">
                  <span className="min-w-0 flex-1 truncate font-medium">{j.nom}</span>
                  {(j.retire || v.absents.includes(i)) && <span className="shrink-0 text-brume">{j.retire ? "parti" : "absent"}</span>}
                  <span className="chiffres shrink-0 text-[1.3em]">{j.points}</span>
                </button>
              </li>
            ))}
          </Liste>
        )}
        {joueur && (
          <>
            <Centre>
              <h2 className="titre text-center" style={{ fontSize: corps(joueur.nom, 3.2) }}>{joueur.nom}</h2>
              <div className="flex items-center gap-[0.8em]">
                {([-1, 1] as const).map((d) => (
                  <button key={d} type="button" aria-label={d < 0 ? "Retirer un point" : "Ajouter un point"} disabled={d < 0 && joueur.points === 0} onClick={() => v.agir({ type: "corriger", siege: joueur.siege, points: d })} className={`chiffres grid h-[72px] w-[72px] place-items-center bg-nuit-claire text-[2.6em] transition-transform duration-150 active:scale-95 disabled:text-brume ${d > 0 ? "order-3" : ""}`}>{d < 0 ? "−" : "+"}</button>
                ))}
                <p className="order-2 min-w-[3em] text-center"><span className="chiffres block text-[4.4em]" role="status">{joueur.points}</span><span className="text-brume">points</span></p>
              </div>
            </Centre>
            {!joueur.retire && joueur.siege !== v.vue.joueurs[moi].siege && <Sceller onScelle={() => { v.agir({ type: "retirer", siege: joueur.siege }); setPage({ nom: "joueurs" }); }}>Retirer de la soirée</Sceller>}
          </>
        )}
        {vue.nom === "place" && (
          <div className="flex min-h-0 flex-1 flex-col gap-[0.6em]">
            <div className="flex items-center gap-[0.8em]">
              <Qr code={v.vue.code} className="w-[7em] shrink-0" />
              <div className="min-w-0"><p className="text-brume">Le code de la soirée</p><p className="chiffres pt-[0.1em] text-[2.8em] font-black tracking-[0.06em]">{v.vue.code}</p></div>
            </div>
            <Lettre className="flex-1" repos={<p className="text-balance">Changer de téléphone&nbsp;? Garde le doigt ici, et note ton code.</p>}>
              <p className="text-center">Ton code de reprise</p>
              <p className="chiffres py-[0.15em] text-center text-[2.7em] font-black tracking-[0.04em]">{v.reprise.slice(0, 4)} {v.reprise.slice(4)}</p>
              <p className="text-center">À garder pour toi.</p>
            </Lettre>
          </div>
        )}
      </div>
      <footer className="shrink-0 pt-[0.7em]">{retour ? <Second onClick={retour}>Revenir en arrière</Second> : <Bouton onClick={fermer}>Revenir {etape === "salon" ? "au salon" : etape === "libre" ? "à la soirée" : "au jeu"}</Bouton>}</footer>
    </div>
  );
}
