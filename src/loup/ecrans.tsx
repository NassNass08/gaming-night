"use client";

import { useEffect, useState, type ReactNode } from "react";
import { GrandChrono, initiales, Liste, minutes, Sceller } from "@/components/ui";
import { blocage, PERSONNAGES, proposer, total, type Fourchette, type Mode, type Personnage, type Reserve } from "@/lib/loup";
import { Carte, Portrait, useAppui } from "./Carte";
import { Village } from "./Village";

/** Gabarit des téléphones : la question en haut, l'action en bas. */
export const Page = ({ children, action, className = "" }: { children: ReactNode; action?: ReactNode; className?: string }) => (
  <section className={`relative flex h-full min-h-0 flex-col px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-[16px] ${className}`}>
    <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    {action && <footer className="shrink-0 pt-[14px]">{action}</footer>}
  </section>
);

const BOUTON = "touche min-h-[56px] w-full rounded-lettre px-[0.6em] py-[0.4em] font-semibold leading-[1.15] text-lune";
/** Le bouton du jeu : sang profond, texte lune. */
export const Agir = ({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className={`${BOUTON} bg-sang-profond disabled:bg-foret disabled:text-brouillard`}>{children}</button>
);
export const Contour = ({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className={`${BOUTON} border-2 border-trait-nuit disabled:border-foret disabled:text-brouillard`}>{children}</button>
);

const Signe = ({ plus }: { plus?: boolean }) => (
  <svg viewBox="0 0 24 24" className="mx-auto h-[1.1em] w-[1.1em]" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden><path d={plus ? "M12 5V19M5 12H19" : "M5 12H19"} /></svg>
);

/** « moins / valeur / plus » : deux cibles de 56 px. */
export function Compteur({ nom, valeur, onChange, min = 0, max = 20, pas = 1, ecrire = String }: { nom: string; valeur: number; onChange: (n: number) => void; min?: number; max?: number; pas?: number; ecrire?: (n: number) => string }) {
  const touche = "touche grid h-[56px] w-[56px] shrink-0 place-items-center disabled:text-foret";
  return (
    <div role="group" aria-label={nom} className="flex items-center justify-between bg-noirceur">
      <button type="button" className={touche} aria-label={`Moins : ${nom}`} disabled={valeur <= min} onClick={() => onChange(valeur - pas)}><Signe /></button>
      <span className="chiffres text-[2em]" role="status">{ecrire(valeur)}</span>
      <button type="button" className={touche} aria-label={`Plus : ${nom}`} disabled={valeur >= max} onClick={() => onChange(valeur + pas)}><Signe plus /></button>
    </div>
  );
}

const UNIQUES: Personnage[] = ["voyante", "sorciere", "chasseur", "cupidon", "salvateur", "petite-fille"];

/** Premier écran de l'hôte : la réserve de cartes, déjà remplie. */
export function Composition({ joueurs, mode, reserve, loups, offerts = UNIQUES, onChange, onSuite, onRetour }: { onRetour?: () => void; joueurs: number; mode: Mode; reserve: Reserve; loups: Fourchette; offerts?: Personnage[]; onChange: (c: { mode: Mode; reserve: Reserve; loups: Fourchette }) => void; onSuite: () => void }) {
  const raison = blocage(joueurs, mode, reserve, loups);
  const n = total(reserve);
  const mettre = (qui: Personnage, nb: number) => onChange({ mode, loups, reserve: { ...reserve, [qui]: nb } });
  return (
    <Page
      action={
        <>
          <p className={`pb-[8px] font-semibold leading-[1.2] ${raison ? "text-sang" : ""}`} role="status">{raison ?? `${n} cartes pour ${joueurs} joueurs`}</p>
          <div className="flex gap-[8px]">
            {onRetour && <button type="button" onClick={onRetour} aria-label="Revenir en arrière" className="touche grid min-h-[56px] w-[64px] shrink-0 place-items-center rounded-lettre border-2 border-trait-nuit"><svg viewBox="0 0 24 24" className="h-[24px] w-[24px]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>}
            <Agir disabled={raison !== null} onClick={onSuite}>Régler les temps</Agir>
          </div>
        </>
      }
    >
      <h1 className="consigne pr-[100px]">Qui vit au village ?</h1>
      <div role="group" aria-label="Mode" className="mt-[12px] flex shrink-0 bg-foret">
        {(["exact", "mystere"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => m !== mode && onChange({ mode: m, ...proposer(joueurs, m) })} className={`touche h-[56px] flex-1 rounded-lettre font-semibold ${mode === m ? "bg-lune text-noirceur" : ""}`}>{m === "exact" ? "Exact" : "Mystère"}</button>
        ))}
      </div>
      <div className="mt-[8px] flex shrink-0 gap-[8px]">
        {(["loup", "villageois"] as const).map((qui) => (
          <div key={qui} className="min-w-0 flex-1 bg-foret p-[4px]">
            <p className="flex items-center gap-[8px] pb-[4px]"><Portrait qui={qui} className="h-[40px] w-[36px] shrink-0" /><span className="titre text-[1.15em]">{qui === "loup" ? "Loups" : PERSONNAGES[qui].nom}</span></p>
            <Compteur nom={qui === "loup" ? "Loups" : "Villageois"} valeur={reserve[qui]} onChange={(v) => mettre(qui, v)} />
          </div>
        ))}
      </div>
      {mode === "mystere" && (
        <div className="mt-[8px] flex shrink-0 gap-[8px]">
          {(["min", "max"] as const).map((b) => (
            <div key={b} className="min-w-0 flex-1 bg-foret p-[4px]">
              <p className="px-[4px] pb-[2px] leading-[1.2]">{b === "min" ? "Loups : min" : "Loups : max"}</p>
              <Compteur nom={b === "min" ? "Minimum de loups" : "Maximum de loups"} valeur={loups[b]} onChange={(v) => onChange({ mode, reserve, loups: { ...loups, [b]: v } })} />
            </div>
          ))}
        </div>
      )}
      <ul className="mt-[8px] grid min-h-0 flex-1 grid-cols-3 gap-[8px]" style={{ gridAutoRows: "minmax(0,1fr)" }}>
        {offerts.map((qui) => {
          const mis = reserve[qui] > 0;
          return (
            <li key={qui} className="min-h-0">
              <button type="button" aria-pressed={mis} onClick={() => mettre(qui, mis ? 0 : 1)} className={`touche flex h-full min-h-[56px] w-full flex-col overflow-hidden rounded-lettre text-left ${mis ? "bg-lune text-noirceur" : "bg-foret text-brouillard"}`}>
                <span className={`relative min-h-0 w-full flex-1 overflow-hidden ${mis ? "" : "opacity-35"}`}><Portrait qui={qui} entier={mode === "mystere"} className="absolute inset-0 h-full w-full bg-foret" /></span>
                <span className="titre flex h-[30px] shrink-0 items-center whitespace-nowrap px-[6px] text-[1em]">{PERSONNAGES[qui].nom}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}

/** La carte reçue : même dos pour tous, la face tant que le doigt reste posé. */
export function MaCarte({ qui, onVue }: { qui: Personnage; onVue: () => void }) {
  const { tenu, gestes } = useAppui();
  const [lue, setLue] = useState(false);
  return (
    <Page action={<Agir disabled={!lue} onClick={onVue}>J&apos;ai vu ma carte</Agir>}>
      <h1 className="consigne pr-[100px]">Découvre ta carte en secret.</h1>
      <div className="flex min-h-0 flex-1 items-center justify-center py-[14px] [container-type:size]">
        <button {...gestes} aria-label="Retourner ma carte" onPointerDown={(e) => { gestes.onPointerDown(e); setLue(true); }} onKeyDown={(e) => { gestes.onKeyDown(e); setLue(true); }} onClick={(e) => { gestes.onClick(e); setLue(true); }} className="w-[min(100cqw,71cqh)]">
          <Carte qui={qui} visible={tenu} />
        </button>
      </div>
      <p className="shrink-0 text-center text-brouillard">{tenu ? "Relâche pour la refermer" : "Garde le doigt appuyé"}</p>
    </Page>
  );
}

/** Le jour : une petite carte face cachée, à relire quand on veut. Elle s'ouvre en grand par-dessus. */
export function PetiteCarte({ qui, montree = false }: { qui: Personnage; montree?: boolean }) {
  const { tenu, gestes } = useAppui();
  return (
    <>
      <button {...gestes} aria-label="Relire ma carte" className="w-[60px] shrink-0"><Carte qui={montree ? qui : "villageois"} visible={montree} /></button>
      <div className={`pointer-events-none absolute inset-0 z-30 grid place-items-center bg-noirceur ${tenu ? "" : "invisible"}`}>
        {tenu && <div className="clac w-[min(300px,78%)]"><Carte qui={qui} visible /></div>}
      </div>
    </>
  );
}

/** Tout le monde relit sa carte en même temps : même geste, même papier, que la carte ait changé ou non. */
export function Relire({ qui }: { qui: Personnage }) {
  const { tenu, gestes } = useAppui();
  return (
    <>
      <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]"><button {...gestes} aria-label="Relire ma carte" className="w-[min(100cqw,71cqh)]"><Carte qui={qui} visible={tenu} /></button></div>
      <p className="shrink-0 pt-[8px] text-center text-brouillard">{tenu ? "Relâche pour la refermer" : "Garde le doigt appuyé"}</p>
    </>
  );
}

/** Tous les autres, la nuit. Le même écran pour un villageois, un mort ou l'hôte. */
export const Endormi = () => (
  <section className="grid h-full place-items-center bg-noirceur" role="img" aria-label="C'est la nuit. Ferme les yeux.">
    <svg viewBox="-20 -20 40 40" className="w-[52px] opacity-25" aria-hidden><path d="M6-15A16 16 0 1 0 14 8 13 13 0 0 1 6-15Z" fill="var(--color-brouillard)" /></svg>
  </section>
);

export const FermeLesYeux = () => <Page><div className="flex flex-1 items-center"><h1 className="consigne text-brouillard">C&apos;est fait. Ferme les yeux.</h1></div></Page>;

export type Nom = { id: number; nom: string };
/** Des prénoms à toucher, deux par ligne. Une ligne n'est jamais coupée. `voix` : les initiales à poser sur un nom. */
export function Noms({ noms, choisi, voix, onChoix }: { noms: Nom[]; choisi: number | null; voix?: (id: number) => string[]; onChoix: (id: number) => void }) {
  return (
    <Liste pas="64px" label="Les noms">
      {Array.from({ length: Math.ceil(noms.length / 2) }, (_, i) => (
        <li key={i} className="flex h-[64px] gap-[8px]">
          {noms.slice(i * 2, i * 2 + 2).map((c) => {
            const pour = voix?.(c.id) ?? [];
            return (
              <button key={c.id} type="button" aria-pressed={choisi === c.id} aria-label={`${c.nom}${pour.length ? `, choisi par ${pour.join(", ")}` : ""}`} onClick={() => onChoix(c.id)} className={`touche flex h-[56px] min-w-0 flex-1 flex-col justify-center gap-[3px] rounded-lettre border-2 bg-foret px-[8px] text-left leading-[1.05] ${choisi === c.id ? "border-sang text-lune" : "border-foret text-brouillard"}`}>
                <span className={`font-semibold [overflow-wrap:anywhere] ${c.nom.length > 20 ? "text-[0.7em]" : ""}`}>{c.nom}</span>
                {pour.length > 0 && <span className="flex gap-[3px]">{pour.map((n) => <span key={n} className="clac titre bg-sang-profond px-[4px] py-[1px] text-[0.75em] text-lune">{initiales(n)}</span>)}</span>}
              </button>
            );
          })}
          {noms.length % 2 === 1 && i === (noms.length - 1) / 2 && <span className="flex-1" />}
        </li>
      ))}
    </Liste>
  );
}

const Titre = ({ children, s, large }: { children: ReactNode; s?: number; large?: boolean }) => (
  <div className={`flex items-start justify-between gap-[12px] ${large ? "pr-[100px]" : ""}`}>
    <h1 className="consigne text-brouillard">{children}</h1>
    {s !== undefined && <span className="chiffres shrink-0 text-[2em] text-brouillard" role="timer">{minutes(s)}</span>}
  </div>
);

/** Toucher un nom, puis sceller. La place du sceau est gardée : rien ne bouge quand il arrive. */
export function Viser({ titre, noms, s, sceau, aide = "Touche un nom.", autre, large, onScelle }: { titre: ReactNode; noms: Nom[]; s?: number; sceau: (n: Nom) => string; aide?: string; autre?: ReactNode; large?: boolean; onScelle: (id: number) => void }) {
  const [id, setId] = useState<number | null>(null);
  const choisi = noms.find((n) => n.id === id);
  return (
    <Page action={<div className="flex h-[158px] flex-col justify-end">{choisi ? <Sceller key={choisi.id} muet onScelle={() => onScelle(choisi.id)}>{sceau(choisi)}</Sceller> : <><p className="pb-[8px] text-brouillard">{aide}</p>{autre}</>}</div>}>
      <Titre s={s} large={large}>{titre}</Titre>
      <div className="mt-[14px] min-h-0 flex-1"><Noms noms={noms} choisi={id} onChoix={(x) => setId(x === id ? null : x)} /></div>
    </Page>
  );
}

/** L'appel des loups : chacun touche un nom et voit la meute choisir. Tous d'accord : le sceau apparaît. */
export function Meute({ cibles, loups, moi, choix, s, onChoix, onDevorer }: { cibles: Nom[]; loups: Nom[]; moi: number; choix: Record<number, number | undefined>; s: number; onChoix: (id: number) => void; onDevorer: () => void }) {
  const mien = choix[moi];
  const accord = mien !== undefined && loups.every((l) => choix[l.id] === mien);
  const nom = cibles.find((c) => c.id === mien)?.nom;
  return (
    <Page action={<div className="flex h-[158px] flex-col justify-end">{accord ? <Sceller key={mien} muet onScelle={onDevorer}>Dévorer {nom}</Sceller> : <p className="pb-[8px] text-brouillard">{mien === undefined ? "Touche un nom." : "Il faut que toute la meute soit d'accord."}</p>}</div>}>
      <Titre s={s}>Qui dévorer cette nuit ?</Titre>
      <div className="mt-[14px] min-h-0 flex-1"><Noms noms={cibles} choisi={mien ?? null} voix={(id) => loups.filter((l) => choix[l.id] === id).map((l) => l.nom)} onChoix={onChoix} /></div>
    </Page>
  );
}

/** Le Loup Noir, une fois la victime choisie : la dévorer, ou la garder. */
export const Mordre = ({ nom, s, onMordre }: { nom: string; s: number; onMordre: (oui: boolean) => void }) => (
  <Page action={<div className="space-y-[16px]"><Sceller muet onScelle={() => onMordre(true)}>Changer en loup</Sceller><Contour onClick={() => onMordre(false)}>Laisser dévorer</Contour></div>}>
    <Titre s={s}>Changer {nom} en loup ?</Titre>
    <p className="mt-[20px] text-brouillard">Une seule fois dans la partie.</p>
  </Page>
);

const Fiole = ({ pleine, nom }: { pleine: boolean; nom: string }) => (
  <span className="flex items-center gap-[6px] text-brouillard">
    <svg viewBox="0 0 24 30" className="h-[30px] w-[24px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M7 2h10M8 2v8L3 24a3 3 0 0 0 3 4h12a3 3 0 0 0 3-4L16 10V2" />{pleine && <path d="M6 18h12l2 8H4Z" fill="currentColor" stroke="none" />}</svg>
    {nom}{pleine ? "" : ", vide"}
  </span>
);
/** La Sorcière, potion par potion. Une potion utilisée reste visible, vide. */
export function Sorciere({ potions, vieDite, visee, noms, s, onSauver, onEmpoisonner }: { potions: { vie: boolean; mort: boolean }; vieDite: boolean; visee: string | null; noms: Nom[]; s: number; onSauver: (oui: boolean) => void; onEmpoisonner: (id: number | null) => void }) {
  if (potions.vie && !vieDite) {
    return (
      <Page action={visee ? <div className="space-y-[16px]"><Sceller muet onScelle={() => onSauver(true)}>Sauver {visee}</Sceller><Contour onClick={() => onSauver(false)}>Ne rien faire</Contour></div> : <Contour onClick={() => onSauver(false)}>Passer à l&apos;autre potion</Contour>}>
        <Titre s={s}>{visee ? `Les loups ont choisi ${visee}.` : "Les loups n'ont choisi personne."}</Titre>
        <p className="mt-[20px] flex flex-wrap gap-x-[20px] gap-y-[8px]"><Fiole pleine={potions.vie} nom="Vie" /><Fiole pleine={potions.mort} nom="Mort" /></p>
      </Page>
    );
  }
  return <Viser titre="Empoisonner quelqu'un ?" noms={noms} s={s} aide={potions.vie ? "Touche un nom." : "Ta potion de vie est vide."} sceau={(n) => `Empoisonner ${n.nom}`} autre={<Contour onClick={() => onEmpoisonner(null)}>Ne rien faire</Contour>} onScelle={onEmpoisonner} />;
}
export const PotionsVides = () => <Page><div className="flex flex-1 flex-col justify-center gap-[20px]"><h1 className="consigne text-brouillard">Tes potions sont vides. Ferme les yeux.</h1><p className="flex gap-[20px]"><Fiole pleine={false} nom="Vie" /><Fiole pleine={false} nom="Mort" /></p></div></Page>;

/** Ce que la Voyante a vu, sans éclairer son visage. */
export const Vision = ({ nom, qui, onVu }: { nom: string; qui: Personnage; onVu: () => void }) => (
  <Page action={<Contour onClick={onVu}>Refermer la carte</Contour>}>
    <h1 className="consigne text-brouillard">La carte de {nom}</h1>
    <div className="flex min-h-0 flex-1 items-center justify-center py-[14px] opacity-60 [container-type:size]"><div className="w-[min(80cqw,71cqh)]"><Carte qui={qui} visible /></div></div>
  </Page>
);

/** Le jour sur un téléphone : le chrono dans le ciel, les vivants et les gestes sur la colline. */
export function Debat({ joueurs, vivants, qui, mort, s, hote, prolonge, onProlonger, onVoter }: { joueurs: string[]; vivants: boolean[]; qui: Personnage | null; /** Ma mort, en une phrase. */ mort?: string; s: number; hote: boolean; prolonge: boolean; onProlonger: () => void; onVoter: () => void }) {
  const debout = joueurs.filter((_, j) => vivants[j]);
  return (
    <div className="relative h-full">
      <Decor vivants={vivants} />
      <section className="relative flex h-full flex-col px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="shrink-0 pt-[16px] text-noirceur" style={{ height: "42%" }}>
          <h1 className="consigne pr-[100px]">Qui ment ?</h1>
          <GrandChrono s={s} taille={5} />
        </div>
        <div className="min-h-0 flex-1 pt-[26px]">
          <Liste pas="32px" label="Les vivants">
            {Array.from({ length: Math.ceil(debout.length / 2) }, (_, i) => (
              <li key={i} className="flex h-[32px] items-center gap-[12px] font-semibold leading-[32px]">{debout.slice(i * 2, i * 2 + 2).map((n) => <span key={n} className="min-w-0 flex-1 truncate">{n}</span>)}</li>
            ))}
          </Liste>
        </div>
        <footer className="flex shrink-0 items-end gap-[12px] pt-[8px]">
          {qui && <PetiteCarte qui={qui} montree={mort !== undefined} />}
          {hote ? <><Contour disabled={prolonge} onClick={onProlonger}>+ 1 min</Contour><Agir onClick={onVoter}>Voter</Agir></> : <p className="pb-[4px] leading-[1.2] text-brouillard">{mort ?? (qui ? "Garde le doigt sur ta carte pour la relire." : "Tu joueras la prochaine partie.")}</p>}
        </footer>
      </section>
    </div>
  );
}

/** Un moment du jour : la phrase dans le ciel, le reste sur la colline. `leve` : l'aube monte sous nos yeux. */
export function Jour({ vivants, titre, aide, chrono, children, action, leve = false }: { vivants: boolean[]; titre?: string; aide?: ReactNode; chrono?: number; children?: ReactNode; action?: ReactNode; leve?: boolean }) {
  const [jour, setJour] = useState(!leve);
  useEffect(() => {
    const h = setTimeout(() => setJour(true), 60);
    return () => clearTimeout(h);
  }, []);
  return (
    <div className="relative h-full">
      <Decor vivants={vivants} jour={jour} />
      <section className="relative flex h-full flex-col px-[24px] pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="shrink-0 pt-[16px] text-noirceur" style={{ height: "42%" }}>
          {titre && <h1 className={`consigne pr-[100px] ${titre.length > 44 ? "!text-[1.35em]" : ""}`}>{titre}</h1>}
          {aide && <p className="mt-[8px] pr-[60px] font-semibold leading-[1.2]">{aide}</p>}
          {chrono !== undefined && <GrandChrono s={chrono} taille={3} />}
        </div>
        <div className="flex min-h-0 flex-1 flex-col pt-[26px]">{children}</div>
        {action && <footer className="shrink-0 pt-[8px]">{action}</footer>}
      </section>
    </div>
  );
}

/** Le même village sur un téléphone, à toute taille : on dessine à la taille réelle de l'écran. */
function Decor({ vivants, jour = true }: { vivants: boolean[]; jour?: boolean }) {
  const [t, setT] = useState<[number, number] | null>(null);
  return (
    <div className="absolute inset-0" ref={(e) => {
      if (!e) return;
      const o = new ResizeObserver(() => setT([e.clientWidth, e.clientHeight]));
      o.observe(e);
      return () => o.disconnect();
    }}>
      {t && <Village largeur={t[0]} hauteur={t[1]} u={(t[0] * 0.86) / 16} sommet={t[1] * 0.4} vivants={vivants} jour={jour} />}
    </div>
  );
}

/** La TV pose son décor puis ses mots. Tout est en em : 1em = 40 px sur un écran de 1920. */
export const Ecriteau = ({ children, jour = false }: { children: ReactNode; jour?: boolean }) => (
  <div className={`absolute inset-x-[5%] top-[7%] ${jour ? "text-noirceur" : "text-lune"}`}>{children}</div>
);
/** Ce que la voix vient de dire, écrit sur la colline. */
export const Dit = ({ children, etroit = false }: { children: ReactNode; etroit?: boolean }) => <p className={`consigne absolute bottom-[7%] left-[5%] text-lune ${etroit ? "right-[48%]" : "right-[5%]"}`}>{children}</p>;

/** Le lever du jour : la bascule (4 s, avec la voix), le silence (3 s), puis l'annonce. */
export function LeverTv({ joueurs, vivants, victime, qui, parler }: { joueurs: string[]; vivants: boolean[]; victime: number; qui: Personnage; parler: () => void }) {
  const [acte, setActe] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    const t = [
      setTimeout(() => { setActe(1); parler(); }, 1200),
      setTimeout(() => setActe(2), 1200 + 4000 + 3000),
    ];
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- l'acte se joue une fois par montage
  }, []);
  const jour = acte > 0;
  return (
    <div className="relative h-full overflow-hidden bg-noirceur text-[40px]">
      <Village largeur={1920} hauteur={1080} u={64} sommet={660} vivants={vivants.map((v, j) => v && !(acte === 2 && j === victime))} lune={0.92} jour={jour} />
      {acte === 2 && (
        <Ecriteau jour>
          <div className="flex items-start justify-between">
            <div className="clac pt-[0.6em]">
              <h1 className="titre text-[4.4em]">{joueurs[victime]} manque à l&apos;appel.</h1>
              <p className="mt-[0.5em] text-[1.3em] font-semibold">Sa carte : {PERSONNAGES[qui].nom}.</p>
            </div>
            <CarteTv qui={qui} />
          </div>
        </Ecriteau>
      )}
      {acte === 1 && <Dit>Le soleil se lève. Ouvrez les yeux.</Dit>}
    </div>
  );
}

/** La carte arrive de dos, puis se retourne. */
export function CarteTv({ qui }: { qui: Personnage }) {
  const [vue, setVue] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVue(true), 900);
    return () => clearTimeout(t);
  }, []);
  return <div className="monte w-[9em] shrink-0"><Carte qui={qui} visible={vue} /></div>;
}

export function DebatTv({ joueurs, vivants, s, dit = "Trouvez le loup." }: { joueurs: string[]; vivants: boolean[]; s: number; dit?: string }) {
  const noms = (v: boolean) => joueurs.filter((_, j) => vivants[j] === v);
  return (
    <div className="relative h-full overflow-hidden text-[40px]">
      <Village largeur={1920} hauteur={1080} u={64} sommet={620} vivants={vivants} jour />
      <Ecriteau jour>
        <div className="flex items-start justify-between">
          <h1 key={dit} className="titre clac max-w-[8em] text-[2.4em]">{dit}</h1>
          <span className={`chiffres ${s <= 5 ? "bat" : ""}`} style={{ fontSize: "8em" }} role="timer">{s <= 5 ? s : minutes(s)}</span>
        </div>
      </Ecriteau>
      <div className="absolute inset-x-[5%] bottom-[5%] flex gap-[2em]">
        <ul className="grid flex-1 grid-cols-5 gap-x-[1em] gap-y-[0.15em]">{noms(true).map((n) => <li key={n} className="truncate font-semibold">{n}</li>)}</ul>
        {noms(false).length > 0 && <ul className="w-[9em] text-brouillard" aria-label="Les morts">{noms(false).slice(0, 4).map((n) => <li key={n} className="truncate line-through">{n}</li>)}</ul>}
      </div>
    </div>
  );
}

