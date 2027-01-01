"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Bouton, Clair, Second } from "@/components/Bouton";
import { Cachet } from "@/components/Cachet";
import { Lettre } from "@/components/Lettre";
import { Pastille } from "@/components/Pastille";
import { Compteur, Segments } from "@/components/Reglage";
import { Empreinte } from "@/components/Sceau";
import { Liste, minutes, Sceller } from "@/components/ui";
import { Pilule, Verre } from "@/components/Verre";
import { blocage, PERSONNAGES, proposer, total, type Fourchette, type Mode, type Personnage, type Reserve } from "@/lib/loup";
import { Carte, Encres, Portrait, useAppui } from "./Carte";
import { Village } from "./Village";

/** La nuit en cours, et les fenêtres encore allumées. */
export const VillageCtx = createContext<{ nuit: number; vivants: boolean[]; /** Qui j'aime, depuis la lettre de Cupidon. */ amour?: string }>({ nuit: 1, vivants: Array<boolean>(13).fill(true) });

/** Gabarit des écrans de réglage et de carte : la question en haut, l'action en bas. */
export const Page = ({ children, action, className = "" }: { children: ReactNode; action?: ReactNode; className?: string }) => (
  <section className={`relative flex h-full min-h-0 flex-col px-[20px] pb-[calc(20px+env(safe-area-inset-bottom))] ${className}`}>
    <Encres />
    <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    {action && <footer className="shrink-0 pt-[14px]">{action}</footer>}
  </section>
);
/** Le titre à hauteur du bouton posé par Telephone. */
export const Entete = ({ children }: { children: ReactNode }) => <h1 className="titre flex h-[64px] shrink-0 items-center pr-[54px] text-[25px]">{children}</h1>;

const UNIQUES: Personnage[] = ["voyante", "sorciere", "chasseur", "cupidon", "salvateur", "petite-fille"];
const Coche = () => <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 13l4.500 4.500L19 7" /></svg>;

/** Premier écran de l'hôte : la réserve de cartes, déjà remplie. */
export function Composition({ joueurs, mode, reserve, loups, offerts = UNIQUES, onChange, onSuite, onRetour }: { onRetour?: () => void; joueurs: number; mode: Mode; reserve: Reserve; loups: Fourchette; offerts?: Personnage[]; onChange: (c: { mode: Mode; reserve: Reserve; loups: Fourchette }) => void; onSuite: () => void }) {
  const raison = blocage(joueurs, mode, reserve, loups);
  const n = total(reserve);
  const mettre = (qui: Personnage, nb: number) => onChange({ mode, loups, reserve: { ...reserve, [qui]: nb } });
  return (
    <Page
      action={
        <>
          <p className={`pb-[10px] text-center font-semibold leading-[1.2] ${raison ? "text-sang" : ""}`} role="status">{raison ?? `${n} cartes pour ${joueurs} joueurs`}</p>
          <div className="flex items-center gap-[10px]">
            {onRetour && <button type="button" onClick={onRetour} aria-label="Revenir en arrière" className="touche verre-doux grid h-[60px] w-[60px] shrink-0 place-items-center rounded-full"><svg viewBox="0 0 24 24" className="h-[24px] w-[24px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>}
            <Bouton disabled={raison !== null} onClick={onSuite}>Régler les temps</Bouton>
          </div>
        </>
      }
    >
      <Entete>Le village</Entete>
      <Segments<Mode> nom="Mode" valeur={mode} choisir={(m) => m !== mode && onChange({ mode: m, ...proposer(joueurs, m) })} options={[{ v: "exact", nom: "Exact" }, { v: "mystere", nom: "Mystère" }]} />
      <div className="mt-[10px] flex shrink-0 gap-[10px]">
        {(["loup", "villageois"] as const).map((qui) => (
          <Verre key={qui} className="min-w-0 flex-1 !rounded-moyen px-[4px] pb-[2px] pt-[8px]">
            <p className="flex items-center justify-center gap-[8px] font-semibold"><Portrait qui={qui} className="h-[34px] w-[34px]" />{qui === "loup" ? "Loups" : PERSONNAGES[qui].nom}</p>
            <Compteur nom={qui === "loup" ? "Loups" : "Villageois"} valeur={reserve[qui]} onChange={(v) => mettre(qui, v)} />
          </Verre>
        ))}
      </div>
      <ul className={`mt-[10px] grid min-h-0 flex-1 content-start grid-cols-3 gap-x-[10px] ${mode === "mystere" ? "gap-y-[5px]" : "gap-y-[10px]"}`} style={{ gridAutoRows: "minmax(0,150px)" }}>
        {offerts.map((qui) => {
          const mis = reserve[qui] > 0;
          return (
            <li key={qui} className="min-h-0">
              <button type="button" aria-pressed={mis} onClick={() => mettre(qui, mis ? 0 : 1)} className="touche verre flex h-full max-h-[150px] min-h-[56px] w-full flex-col items-center justify-center gap-[4px] rounded-moyen px-[4px] py-[6px] font-semibold leading-[1.1]">
                <Portrait qui={qui} className={`min-h-0 w-full max-w-[68px] flex-1 ${mis ? "" : "opacity-35"}`} />
                <span className="flex shrink-0 items-center gap-[6px] text-[15px]">
                  <span className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full ${mis ? "bouton-cire" : "border-[1.5px] border-trait-nuit"}`}>{mis && <Coche />}</span>
                  <span className={mis ? "" : "text-brume"}>{PERSONNAGES[qui].nom}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {mode === "mystere" && (
        <div className="mt-[8px] flex shrink-0 gap-[10px]">
          {(["min", "max"] as const).map((b) => (
            <div key={b} className="min-w-0 flex-1">
              <p className="text-center text-[15px] leading-[1.2] text-brume">{b === "min" ? "Loups, au moins" : "Loups, au plus"}</p>
              <Compteur nom={b === "min" ? "Minimum de loups" : "Maximum de loups"} valeur={loups[b]} onChange={(v) => onChange({ mode, reserve, loups: { ...loups, [b]: v } })} />
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}

/** Une carte face cachée, la face tant que le doigt reste posé. */
function CarteTenue({ qui, nom, tenu, gestes, onVue }: { qui: Personnage; nom: string; onVue?: () => void } & ReturnType<typeof useAppui>) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <button {...gestes} aria-label={nom} onPointerDown={(e) => { gestes.onPointerDown(e); onVue?.(); }} onKeyDown={(e) => { gestes.onKeyDown(e); onVue?.(); }} onClick={(e) => { gestes.onClick(e); onVue?.(); }} className="w-[min(290px,100cqw,71cqh)]">
        <Carte qui={qui} visible={tenu} />
      </button>
    </div>
  );
}
const consigneDe = (tenu: boolean) => (tenu ? "Lâche pour la cacher" : "Garde le doigt pour la regarder");

/** La carte reçue : même dos et même fond pour tous. */
export function MaCarte({ qui, onVue }: { qui: Personnage; onVue: () => void }) {
  const appui = useAppui();
  const [lue, setLue] = useState(false);
  return (
    <Page action={<Bouton disabled={!lue} onClick={onVue}>J&apos;ai vu ma carte</Bouton>}>
      <div className="pt-[max(56px,9cqh)] text-center">
        <h1 className="affiche">Ta carte</h1>
        <p className="pt-[6px] text-[18px] text-brume">{consigneDe(appui.tenu)}</p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col py-[18px]"><CarteTenue qui={qui} nom="Retourner ma carte" {...appui} onVue={() => setLue(true)} /></div>
    </Page>
  );
}

/** Le jour : ma carte dépasse du bas de l'écran, face cachée. Elle s'ouvre en grand par-dessus. */
export function PetiteCarte({ qui, montree = false, className = "" }: { qui: Personnage; montree?: boolean; className?: string }) {
  const { tenu, gestes } = useAppui();
  const { amour } = useContext(VillageCtx);
  return (
    <>
      <button {...gestes} aria-label="Relire ma carte" className={`shrink-0 ${className}`}><Carte qui={qui} visible={montree} /></button>
      <div className={`pointer-events-none absolute inset-0 z-30 grid place-items-center bg-noirceur ${tenu ? "" : "invisible"}`}>
        {tenu && <div className="clac w-[min(290px,78%)]"><Carte qui={qui} visible />{amour && <p className="pt-[14px] text-center font-semibold leading-[1.2]">Tu aimes {amour}.</p>}</div>}
      </div>
    </>
  );
}

/** Tout le monde relit sa carte en même temps : même geste, même papier, que la carte ait changé ou non. */
export function Relire({ qui }: { qui: Personnage }) {
  const appui = useAppui();
  const { amour } = useContext(VillageCtx);
  return (
    <>
      <p className="shrink-0 pb-[12px] text-center text-brume">{appui.tenu && amour ? `Tu aimes ${amour}.` : consigneDe(appui.tenu)}</p>
      <CarteTenue qui={qui} nom="Relire ma carte" {...appui} />
    </>
  );
}

const Croissant = () => <svg viewBox="0 0 24 24" className="h-[52px] w-[52px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500Z" /></svg>;
/** Presque noir : une lune et quelques mots, à la même place pour tous. */
const Noir = ({ children }: { children: ReactNode }) => (
  <div className="grid h-full place-content-center justify-items-center gap-[22px] bg-noirceur px-[40px] text-center text-dormeur">
    <Croissant />
    {children}
  </div>
);
/** Tous les autres, la nuit. Le même écran pour un villageois, un mort ou l'hôte. */
export const Endormi = () => <section className="h-full" role="img" aria-label="C'est la nuit. Ferme les yeux."><Noir><span className="titre text-[27px]">Garde les yeux fermés</span></Noir></section>;
export const Murmure = ({ children }: { children: ReactNode }) => <Noir><h1 className="titre text-[27px]">{children}</h1></Noir>;
export const FermeLesYeux = () => <Murmure>C&apos;est fait. Ferme les yeux.</Murmure>;

/** La lettre de Cupidon : même enveloppe et même lettre pour tous. */
export const Billet = ({ amour }: { amour: string | null }) => (
  <Page>
    <div className="pt-[max(56px,9cqh)] text-center">
      <h1 className="affiche">Une lettre</h1>
      <p className="pt-[6px] text-[18px] text-brume">Garde le doigt pour la lire</p>
    </div>
    <Lettre className="flex-1">
      <p className={`titre leading-[1.1] ${(amour?.length ?? 0) > 20 ? "text-[1.5em]" : "text-[1.9em]"}`}>{amour ? `Tu aimes ${amour}.` : "Personne ne t'aime ce soir."}</p>
      <p className="pt-[10px] text-[18px] leading-[1.25]">{amour ? "Si l'un de vous meurt, l'autre meurt aussi." : "Dors bien. Et ne regarde pas les autres."}</p>
    </Lettre>
  </Page>
);

/** L'écran d'un pouvoir : le village au loin, le chrono en haut, le geste en bas. `serre` : le village remonte sur un petit écran. */
function Scene({ s, jour = false, serre = false, compte, titre, children }: { s?: number; jour?: boolean; serre?: boolean; compte?: string; titre?: string; children: ReactNode }) {
  const { nuit, vivants } = useContext(VillageCtx);
  return (
    <div className={`relative h-full ${jour ? "jour" : ""}`}>
      <Encres />
      <Decor vivants={vivants} jour={jour} cadre={serre ? "serre" : undefined} />
      {!jour && <div className="ombre-nuit absolute inset-0" />}
      <section className="relative flex h-full flex-col px-[20px] pb-[calc(20px+env(safe-area-inset-bottom))]">
        <header className={`flex h-[64px] shrink-0 items-center justify-between gap-[10px] ${jour ? "pr-[54px]" : ""}`}>
          <Pilule>{titre ?? `${jour ? "Jour" : "Nuit"} ${Math.max(1, nuit)}`}</Pilule>
          {s !== undefined ? <span className={`chiffres text-[2em] ${s <= 5 ? "bat" : ""}`} role="timer">{minutes(s)}</span> : compte ? <Pilule>{compte}</Pilule> : null}
        </header>
        <div className={`sous-village flex min-h-0 flex-1 flex-col ${serre ? "serre" : ""}`}>{children}</div>
      </section>
    </div>
  );
}

export type Nom = { id: number; nom: string };
/** Des joueurs à toucher, quatre par ligne. `voix` : ceux qui ont déjà choisi ce nom. */
export function Noms({ noms, choisi, voix, onChoix }: { noms: Nom[]; choisi: number | null; voix?: (id: number) => Nom[]; onChoix: (id: number) => void }) {
  return (
    <Liste label="Les noms">
      {Array.from({ length: Math.ceil(noms.length / 4) }, (_, i) => (
        <li key={i} className="grid grid-cols-4 gap-x-[4px] pt-[9px]">
          {noms.slice(i * 4, i * 4 + 4).map((c) => {
            const pour = voix?.(c.id) ?? [];
            return (
              <button key={c.id} type="button" aria-pressed={choisi === c.id} aria-label={`${c.nom}${pour.length ? `, choisi par ${pour.map((v) => v.nom).join(", ")}` : ""}`} onClick={() => onChoix(c.id)} className="touche flex min-w-0 flex-col items-center gap-[6px] pb-[4px] text-[15px] font-semibold leading-[1.1]">
                <span className="relative">
                  <Pastille j={c.id} taille={3.5} className={choisi === c.id ? "vise" : pour.length ? "vise-autre" : ""} />
                  {pour.length > 0 && <span className="absolute -right-[8px] -top-[8px] flex">{pour.map((v) => <Pastille key={v.id} j={v.id} taille={1.55} className="-ml-[8px] vote" />)}</span>}
                </span>
                <span className="line-clamp-2 max-w-full px-[2px] [overflow-wrap:anywhere]">{c.nom}</span>
              </button>
            );
          })}
        </li>
      ))}
    </Liste>
  );
}

/** Le joueur choisi, en grand, puis le sceau. On peut encore changer d'avis. */
function Confirmer({ cible, aide, sceau, retour, onScelle }: { cible: Nom; aide?: string; sceau: string; retour: () => void; onScelle: () => void }) {
  return (
    <div className="mt-auto flex min-h-0 flex-col items-center text-center">
      {cible.id >= 0 && <Pastille j={cible.id} taille={5.6} className="clac" />}
      <p className={`mt-[12px] ${cible.nom.length > 20 ? "titre text-[1.6em]" : "consigne"}`}>{cible.nom}</p>
      {aide && <p className="mt-[4px] text-brume">{aide}</p>}
      <div className="mt-[22px] w-full"><Sceller key={cible.id} muet onScelle={onScelle}>{sceau}</Sceller></div>
      <div className="mt-[14px] w-full"><Second onClick={retour}>Changer de choix</Second></div>
    </div>
  );
}

/** Toucher un nom, puis sceller. `large` : le jour. */
export function Viser({ titre, noms, s, sceau, aide, autre, large, onScelle }: { titre: ReactNode; noms: Nom[]; s?: number; sceau: (n: Nom) => string; aide?: string; autre?: ReactNode; large?: boolean; onScelle: (id: number) => void }) {
  const [id, setId] = useState<number | null>(null);
  const choisi = noms.find((n) => n.id === id);
  // Personne, égalité : pas de visage, un bouton.
  const sans = noms.filter((n) => n.id < 0);
  return (
    <Scene s={s} jour={large} serre>
      {choisi ? <Confirmer cible={choisi} sceau={sceau(choisi)} retour={() => setId(null)} onScelle={() => onScelle(choisi.id)} /> : (
        <div className="mt-auto flex min-h-0 flex-col">
          <h1 className="titre text-[2em]">{titre}</h1>
          {aide && <p className="mt-[4px] text-brume">{aide}</p>}
          <div className="mt-[8px] flex min-h-0 flex-col"><Noms noms={noms.filter((n) => n.id >= 0)} choisi={null} onChoix={setId} /></div>
          {sans.length > 0 && <div className="mt-[10px] flex shrink-0 gap-[10px]">{sans.map((n) => <Second key={n.id} onClick={() => setId(n.id)}>{n.nom}</Second>)}</div>}
          {autre && <div className="mt-[12px] shrink-0">{autre}</div>}
        </div>
      )}
    </Scene>
  );
}

const enumere = (noms: string[]) => (noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0]);

/** L'appel des loups : chacun touche un nom et voit la meute choisir. Tous d'accord : le sceau apparaît. */
export function Meute({ cibles, loups, moi, choix, s, onChoix, onDevorer }: { cibles: Nom[]; loups: Nom[]; moi: number; choix: Record<number, number | undefined>; s: number; onChoix: (id: number) => void; onDevorer: () => void }) {
  const mien = choix[moi];
  const cible = cibles.find((c) => c.id === mien);
  const accord = cible !== undefined && loups.every((l) => choix[l.id] === mien);
  // Revenir aux noms ne retire rien : le choix ne change qu'en touchant un autre nom.
  const [relu, setRelu] = useState<number | null>(null);
  return (
    <Scene s={s} serre>
      {accord && relu !== mien ? <Confirmer cible={cible} aide={loups.length > 1 ? `${enumere(loups.map((l) => l.nom))} sont d'accord` : undefined} sceau={`Dévorer ${cible.nom}`} retour={() => setRelu(mien!)} onScelle={onDevorer} /> : (
        <div className="mt-auto flex min-h-0 flex-col">
          <h1 className="titre text-[2em]">{loups.length > 1 ? "Mettez-vous d'accord" : "Qui dévorer cette nuit\u00a0?"}</h1>
          <div className="mt-[8px] flex min-h-0 flex-col"><Noms noms={cibles} choisi={mien ?? null} voix={(id) => loups.filter((l) => choix[l.id] === id)} onChoix={(id) => { setRelu(null); onChoix(id); }} /></div>
        </div>
      )}
    </Scene>
  );
}

/** Le Loup Noir, une fois la victime choisie : la dévorer, ou la garder. */
export const Mordre = ({ cible, s, onMordre }: { cible: Nom; s: number; onMordre: (oui: boolean) => void }) => (
  <Scene s={s} serre>
    <div className="mt-auto flex flex-col items-center text-center">
      <Pastille j={cible.id} taille={5} />
      <h1 className={`titre mt-[14px] ${cible.nom.length > 20 ? "text-[1.6em]" : "text-[2em]"}`}>Changer {cible.nom} en loup&nbsp;?</h1>
      <p className="mt-[4px] text-brume">Une seule fois dans la partie.</p>
      <div className="mt-[20px] w-full"><Sceller muet onScelle={() => onMordre(true)}>Changer en loup</Sceller></div>
      <div className="mt-[14px] w-full"><Second onClick={() => onMordre(false)}>Laisser dévorer</Second></div>
    </div>
  </Scene>
);

const Fiole = ({ pleine, sorte, className = "" }: { pleine: boolean; sorte: "vie" | "mort"; className?: string }) => {
  const [clair, fond] = sorte === "vie" ? ["#7BEBC4", "#1E9A78"] : ["#FF7A68", "#B01E27"];
  return (
    <svg viewBox="0 0 90 118" className={`${pleine ? "" : "opacity-45"} ${className}`} aria-hidden>
      <path d="M34 20V46C34 52 14 62 14 84A31 28 0 0 0 76 84C76 62 56 52 56 46V20Z" fill="rgb(200 215 255 / .16)" stroke="rgb(230 238 255 / .55)" strokeWidth="1.6" />
      {pleine && <><path d="M18 78Q32 72 45 78T72 78Q75 108 45 109 15 108 18 78Z" fill={fond} /><path d="M18 78Q32 72 45 78T72 78Q72 86 45 86 19 86 18 78Z" fill={clair} opacity=".85" /><circle cx="56" cy="95" r="3" fill={clair} opacity=".7" /><circle cx="35" cy="97" r="4" fill={clair} opacity=".5" /></>}
      <path d="M25 72Q28 63 37 56" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" fill="none" opacity=".75" />
      <rect x="31" y="15" width="28" height="7" rx="3.5" fill="#E3EAFF" opacity=".6" /><rect x="36" y="3" width="18" height="15" rx="4" fill="#A9774A" /><rect x="36" y="3" width="18" height="5" rx="2.5" fill="#D2A072" />
    </svg>
  );
};
/** La Sorcière, potion par potion. Une potion utilisée reste visible, vide. */
export function Sorciere({ potions, vieDite, visee, noms, s, onSauver, onEmpoisonner }: { potions: { vie: boolean; mort: boolean }; vieDite: boolean; visee: string | null; noms: Nom[]; s: number; onSauver: (oui: boolean) => void; onEmpoisonner: (id: number | null) => void }) {
  if (potions.vie && !vieDite) {
    return (
      <Scene s={s} serre>
        <div className="mt-auto">
          <h1 className={`titre ${visee && visee.length > 20 ? "text-[1.6em]" : "text-[2.2em]"}`}>{visee ? `Les loups ont choisi ${visee}.` : "Les loups n'ont choisi personne."}</h1>
          <p className="mt-[8px] text-brume">Chaque potion ne sert qu&apos;une fois.</p>
          {visee && (
            <Cachet muet onScelle={() => onSauver(true)} aria-label={`Sauver ${visee}`} className="mt-[18px] w-full">
              <span className="verre flex items-center gap-[14px] rounded-carte px-[18px] py-[16px] text-left">
                <Fiole pleine sorte="vie" className="h-[104px] shrink-0" />
                <span className="min-w-0 flex-1 font-semibold leading-[1.2]">Sauver {visee}<span className="block pt-[4px] text-[15px] font-medium text-brume">Garde le doigt appuyé</span></span>
                <Empreinte taille={64} />
              </span>
            </Cachet>
          )}
          <p className="flex items-center gap-[10px] px-[18px] py-[12px] text-brume"><Fiole pleine={potions.mort} sorte="mort" className="h-[44px]" />{potions.mort ? "Ta potion de mort vient après." : "Ta potion de mort est vide."}</p>
          <Clair onClick={() => onSauver(false)}>{visee ? "Ne rien faire" : "Passer à l'autre potion"}</Clair>
        </div>
      </Scene>
    );
  }
  return <Viser titre={<span className="flex items-center gap-[12px]"><Fiole pleine sorte="mort" className="h-[62px] shrink-0" />Empoisonner quelqu&apos;un&nbsp;?</span>} noms={noms} s={s} aide={potions.vie ? undefined : "Ta potion de vie est vide."} sceau={(n) => `Empoisonner ${n.nom}`} autre={<Clair onClick={() => onEmpoisonner(null)}>Ne rien faire</Clair>} onScelle={onEmpoisonner} />;
}
export const PotionsVides = () => <Murmure>Tes potions sont vides. Ferme les yeux.</Murmure>;

/** Ce que la Voyante a vu, sans éclairer son visage. */
export const Vision = ({ nom, qui, onVu }: { nom: string; qui: Personnage; onVu: () => void }) => (
  <Scene serre>
    <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]"><div className="w-[min(238px,71cqh)]"><Carte qui={qui} visible /></div></div>
    <h1 className={`titre my-[16px] text-center ${nom.length > 20 ? "text-[1.6em]" : "text-[2em]"}`}>La carte de {nom}</h1>
    <Clair onClick={onVu}>Refermer la carte</Clair>
  </Scene>
);

/** Le jour sur un téléphone : le chrono sous le village, ma carte à portée de doigt. */
export function Debat({ joueurs, vivants, qui, mort, s, hote, prolonge, onProlonger, onVoter }: { joueurs: string[]; vivants: boolean[]; qui: Personnage | null; /** Ma mort, en une phrase. */ mort?: string; s: number; hote: boolean; prolonge: boolean; onProlonger: () => void; onVoter: () => void }) {
  const debout = joueurs.filter((_, j) => vivants[j]).length;
  return (
    <Scene jour compte={`${debout} vivant${debout > 1 ? "s" : ""}`}>
      <div className="text-center">
        <p className={`chiffres text-[112px] ${s <= 5 ? "bat" : ""}`} role="timer">{minutes(s)}</p>
        <h1 className="text-[18px] font-medium leading-[1.3] text-brume">{mort ?? (qui ? "Accuse, défends-toi, mens" : "Tu joueras la prochaine partie.")}</h1>
      </div>
      {hote ? (
        <footer className="mt-auto flex shrink-0 items-end gap-[14px] pt-[12px]">
          {qui && <PetiteCarte qui={qui} montree={mort !== undefined} className="w-[92px]" />}
          <div className="flex-1 space-y-[10px]"><Bouton onClick={onVoter}>Voter</Bouton><Clair disabled={prolonge} onClick={onProlonger}>+ 1 min</Clair></div>
        </footer>
      ) : qui && (
        <div className="relative mt-[22px] min-h-0 flex-1"><PetiteCarte qui={qui} montree={mort !== undefined} className="absolute left-1/2 top-0 w-[236px] -translate-x-1/2 -rotate-3" /></div>
      )}
    </Scene>
  );
}

/** Un moment du jour : le village en haut, la nouvelle dessous. `leve` : l'aube monte sous nos yeux. */
export function Jour({ titre, aide, chrono, children, action, leve = false }: { titre?: string; aide?: ReactNode; chrono?: number; children?: ReactNode; action?: ReactNode; leve?: boolean }) {
  const [jour, setJour] = useState(!leve);
  useEffect(() => {
    const h = setTimeout(() => setJour(true), 60);
    return () => clearTimeout(h);
  }, []);
  const { nuit, vivants } = useContext(VillageCtx);
  return (
    <div className="jour relative h-full">
      <Encres />
      <Decor vivants={vivants} jour={jour} cadre={children === undefined ? "ample" : "serre"} />
      <section className="relative flex h-full flex-col px-[20px] pb-[calc(20px+env(safe-area-inset-bottom))]">
        <header className="flex h-[64px] shrink-0 items-center justify-between pr-[54px]">
          <Pilule>Jour {Math.max(1, nuit)}</Pilule>
          {chrono !== undefined && <span className={`chiffres text-[2em] ${chrono <= 5 ? "bat" : ""}`} role="timer">{minutes(chrono)}</span>}
        </header>
        <div className={`sous-village flex min-h-0 flex-1 flex-col ${children === undefined ? "ample" : "serre"}`}>
          {titre && <h1 className={`titre shrink-0 ${titre.length > 44 ? "text-[1.5em]" : titre.length > 30 ? "text-[1.8em]" : "text-[2.24em]"}`}>{titre}</h1>}
          {aide && <p className="shrink-0 pt-[8px] text-[18px] leading-[1.25] text-brume">{aide}</p>}
          <div className="flex min-h-0 flex-1 flex-col pt-[16px]">{children}</div>
        </div>
        {action && <footer className="shrink-0 pt-[8px]">{action}</footer>}
      </section>
    </div>
  );
}

/** Le même village sur un téléphone, à toute taille : on dessine à la taille réelle de l'écran. Hauteurs jumelles de `.sous-village`. */
function Decor({ vivants, jour = true, cadre }: { vivants: boolean[]; jour?: boolean; /** `ample` : rien à montrer que le village. `serre` : il se pousse sur un petit écran. */ cadre?: "ample" | "serre" }) {
  const [t, setT] = useState<[number, number] | null>(null);
  const petit = (d: [number, number]) => cadre === "serre" && d[1] < 760;
  return (
    <div className="absolute inset-0" ref={(e) => {
      if (!e) return;
      const o = new ResizeObserver(() => setT([e.clientWidth, e.clientHeight]));
      o.observe(e);
      return () => o.disconnect();
    }}>
      {t && <Village largeur={t[0]} hauteur={t[1]} sommet={t[1] * (petit(t) ? 0.2 : cadre === "ample" ? 0.55 : 0.35)} astre={petit(t) ? 26 : 38} lune={petit(t) ? 0.55 : undefined} vivants={vivants} jour={jour} />}
    </div>
  );
}

/** La TV : le village en grand, les mots sur la colline du bas. Tout est en em : 1em = 40 px sur un écran de 1920. */
export function SceneTv({ vivants, lune, jour = false, haut, children }: { vivants: boolean[]; lune?: number; jour?: boolean; /** Dans le ciel. */ haut?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`relative h-full overflow-hidden text-[40px] ${jour ? "jour" : ""}`}>
      <Encres />
      <Village largeur={1920} hauteur={1080} sommet={420} astre={99} vivants={vivants} lune={lune} jour={jour} />
      {!jour && <div className="ombre-tv absolute inset-0" />}
      <div className="absolute inset-0 flex flex-col px-[96px] py-[66px]">
        {haut}
        <div className="mt-auto flex items-center gap-[1.3em]">{children}</div>
      </div>
    </div>
  );
}
/** Une phrase du conteur, à la taille que sa longueur permet. */
export const Dit = ({ children }: { children: string }) => <h1 key={children} className={`titre clac max-w-[17em] ${children.length > 80 ? "text-[1.75em]" : children.length > 44 ? "text-[2.1em]" : "text-[2.9em]"}`}>{children}</h1>;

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
  return (
    <SceneTv vivants={vivants.map((v, j) => v && !(acte === 2 && j === victime))} lune={0.92} jour={acte > 0}>
      {acte === 1 && <Dit>Le soleil se lève. Ouvrez les yeux.</Dit>}
      {acte === 2 && <Deces morts={[victime]} cartes={[qui]} titre={`${joueurs[victime]} manque à l'appel.`} dit={`Sa carte : ${PERSONNAGES[qui].nom}.`} />}
    </SceneTv>
  );
}

/** Ceux qui tombent : leur pastille, la nouvelle, et leur carte si elle se montre. */
export const Deces = ({ morts, cartes, titre, dit }: { morts: number[]; cartes: (Personnage | null)[]; titre: string; dit: string }) => (
  <>
    {morts.length > 0 && <span className="flex shrink-0">{morts.map((j, i) => <Pastille key={j} j={j} taille={4.6} className={i ? "-ml-[0.9em]" : ""} />)}</span>}
    <div className="min-w-0 flex-1">
      <h1 className={`titre clac ${titre.length > 40 ? "text-[1.5em]" : titre.length > 26 ? "text-[1.9em]" : "text-[2.4em]"}`}>{titre}</h1>
      {dit !== titre && <p className="mt-[0.3em] text-[1.1em] leading-[1.2] text-brume">{dit}</p>}
    </div>
    <span className="-mb-[20px] flex shrink-0 gap-[0.6em] self-end">{cartes.map((c, i) => c && <CarteTv key={i} qui={c} />)}</span>
  </>
);

/** La carte arrive de dos, puis se retourne. */
export function CarteTv({ qui }: { qui: Personnage }) {
  const [vue, setVue] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVue(true), 900);
    return () => clearTimeout(t);
  }, []);
  return <div className="monte w-[8.4em] shrink-0"><Carte qui={qui} visible={vue} publique /></div>;
}

/** `sieges` : la position de chacun autour de la table. */
export function DebatTv({ joueurs, sieges = joueurs.map((_, j) => j), vivants, s, dit = "Qui ment ?" }: { joueurs: string[]; sieges?: number[]; vivants: boolean[]; s: number; dit?: string }) {
  return (
    <SceneTv jour vivants={vivants} haut={<div className="flex items-start justify-between gap-[1em]"><div className="min-w-0 [&_h1]:text-[2em]"><Dit>{dit}</Dit></div><span className={`chiffres shrink-0 text-[7.1em] ${s <= 5 ? "bat" : ""}`} role="timer">{s <= 5 ? s : minutes(s)}</span></div>}>
      <ul className="grid w-full grid-cols-8 gap-y-[0.5em]">
        {joueurs.map((n, j) => <li key={n} aria-label={vivants[j] ? n : `${n}, mort`} className={`flex min-w-0 flex-col items-center gap-[0.15em] ${vivants[j] ? "" : "eteint"}`}><Pastille j={sieges[j]} taille={1.9} /><span className="w-full truncate px-[4px] text-center leading-[1.2] font-semibold">{n}</span></li>)}
      </ul>
    </SceneTv>
  );
}
