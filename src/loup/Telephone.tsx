"use client";

import { useEffect, useRef, useState } from "react";
import { Bouton, Second } from "@/components/Bouton";
import { Jeton } from "@/components/Jeton";
import { Pastille } from "@/components/Pastille";
import { Attente, Liste } from "@/components/ui";
import { estLoup, PERSONNAGES, TOUS, type Personnage } from "@/lib/loup";
import { reste, tientLeGuichet, useMoi, usePartie } from "@/lib/partie";
import type { Geste, VueLoup } from "@/lib/village";
import { useVrai } from "@/ecrans/Guichet";
import { Carte } from "./Carte";
import { Billet, Debat, Endormi, FermeLesYeux, Jour, MaCarte, Meute, Mordre, Murmure, Page, PotionsVides, Relire, Sorciere, VillageCtx, Viser, Vision } from "./ecrans";

const pluriel = (qui: Personnage, n: number) => (n > 1 ? `${n} ${{ loup: "Loups-Garous", villageois: "Villageois", "loup-noir": "Loups Noirs" }[qui as string] ?? `${PERSONNAGES[qui].nom}s`}` : PERSONNAGES[qui].nom);
export const enumerer = (cartes: Personnage[]) => TOUS.filter((p) => cartes.includes(p)).map((p) => pluriel(p, cartes.filter((c) => c === p).length)).join(", ");
/** La réserve, que tout le monde connaît. */
export function annoncerReserve({ reserve, mode, loups }: VueLoup["reglages"]) {
  const liste = enumerer(TOUS.flatMap((p) => Array<Personnage>(reserve[p] ?? 0).fill(p)));
  return { liste, fourchette: mode === "exact" ? null : loups.min === loups.max ? `Il y a ${loups.min} loup${loups.min > 1 ? "s" : ""}, et des cartes écartées.` : `Entre ${loups.min} et ${loups.max} loups, et des cartes écartées.` };
}
const et = (noms: string[]) => noms.join(" et ");
/** « Léa M. » finit déjà par un point. */
const point = (phrase: string) => phrase.replace(/\.*$/, ".");
export const annonceDe = (l: VueLoup, joueurs: string[]) => {
  const noms = l.annonces.map((j) => joueurs[j]);
  if (l.cause === "vote") return point(`Le village a éliminé ${noms[0]}`);
  if (l.cause === "chagrin") return `${noms[0]} meurt de chagrin.`;
  if (l.cause === "idiot") return `${noms[0]}, Idiot du village, reste parmi vous.`;
  if (l.cause === "tir") return noms.length ? point(`Le Chasseur emporte ${noms[0]}`) : "Le Chasseur a baissé son arme.";
  return noms.length ? `${et(noms)} ${noms.length > 1 ? "manquent" : "manque"} à l'appel.` : "Personne n'est mort cette nuit.";
};
export const verdictDe = (l: VueLoup, joueurs: string[]) => (l.egalite ? "Égalité. Personne n'est éliminé." : l.elu === null ? "Le village n'a choisi personne." : point(`Le village a choisi ${joueurs[l.elu]}`));
export const CAMPS = { village: "Le Village a gagné.", loups: "Les Loups ont gagné.", amoureux: "Les Amoureux ont gagné.", personne: "Personne n'a gagné." };

/** L'hôte joue les yeux fermés : un appui d'une seconde, n'importe où sur l'écran noir, met en pause. Rien ne le montre aux autres. */
function AppuiPause({ children }: { children: React.ReactNode }) {
  const p = usePartie();
  const v = useVrai();
  const h = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lacher = () => clearTimeout(h.current);
  const appuyer = () => {
    lacher();
    h.current = setTimeout(() => void v.agir({ type: "pause", partie: v.vue.partie.id }), 1000);
  };
  useEffect(() => lacher, []);
  if (!tientLeGuichet(p, useMoi())) return children;
  return (
    <button type="button" aria-label="Garder appuyé pour mettre en pause" className="block h-full w-full text-left [touch-action:none]" onContextMenu={(e) => e.preventDefault()} onPointerDown={appuyer} onPointerUp={lacher} onPointerCancel={lacher} onKeyDown={(e) => { if (!e.repeat && (e.key === " " || e.key === "Enter")) appuyer(); }} onKeyUp={lacher} onBlur={lacher}>
      {children}
    </button>
  );
}

/** Tout ce qu'un joueur voit pendant une partie. */
export function LoupVrai() {
  const p = usePartie();
  const l = useVrai().vue.loup!;
  const vivants = p.joueurs.flatMap((_, j) => (l.dansLeJeu[j] ? [l.vivants[j]] : []));
  return <VillageCtx.Provider value={{ nuit: l.nuit, vivants, amour: l.amour === null ? undefined : p.joueurs[l.amour] }}><Moment /></VillageCtx.Provider>;
}

function Moment() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const l = v.vue.loup!;
  const hote = tientLeGuichet(p, moi);
  const s = reste(p) ?? 0;
  const faire = (geste: Geste, cible: number | null = null) => void v.agir({ type: "loup", partie: v.vue.partie.id, geste, n: l.n, cible });
  const siege = (j: number) => v.vue.joueurs[j].siege;
  const jeu = p.joueurs.map((_, j) => j).filter((j) => l.dansLeJeu[j]);
  const vivants = jeu.map((j) => l.vivants[j]);
  const mort = l.dansLeJeu[moi] && !l.vivants[moi];
  const gracie = l.vivants[moi] && l.cartes[moi] === "idiot";
  const noms = (sauf: (j: number) => boolean = () => false) => jeu.filter((j) => l.vivants[j] && !sauf(j)).map((id) => ({ id, nom: p.joueurs[id] }));
  // La voix parle encore : personne n'agit, tous les écrans restent noirs.
  const parle = v.maintenant() < v.vue.debut + l.action;
  const garder = hote ? null : <Garde />;

  switch (l.phase) {
    case "distribution": return <Distribution faire={faire} />;
    case "tombee": return <AppuiPause><Murmure>Pose ton téléphone. Ferme les yeux.</Murmure></AppuiPause>;
    case "repos": return <AppuiPause><Endormi /></AppuiPause>;
    case "appel": return parle || !l.pouvoir.aMoi ? <AppuiPause><Endormi /></AppuiPause> : <Pouvoir faire={(g, j) => faire(g, j === null ? null : siege(j))} noms={noms} s={s} />;
    // Tout le monde ouvre la même lettre ; elle disparaît quand la voix demande de refermer les yeux.
    case "amoureux": return l.maCarte && v.maintenant() < v.vue.debut + l.dits[1].a ? <Billet amour={l.amour === null ? null : p.joueurs[l.amour]} /> : <AppuiPause><Endormi /></AppuiPause>;
    case "aube": return <Jour leve titre="Ouvre les yeux." />;
    case "annonce":
      return (
        <Jour titre={annonceDe(l, p.joueurs)}>
          {l.annonces.includes(moi) && <p className="shrink-0 pb-[12px] font-semibold leading-[1.2]">{l.cause === "idiot" ? "C'est toi. Tu restes, mais tu ne votes plus." : "C'est toi. Ne dis plus un mot."}</p>}
          <div className="flex min-h-0 flex-1 items-start justify-center gap-[16px] [container-type:size]">
            {l.annonces.map((j) => l.cartes[j] ? <div key={j} className={`clac ${l.annonces.length > 1 ? "w-[min(46cqw,68cqh)]" : "w-[min(230px,68cqh)]"}`}><Carte qui={l.cartes[j]!} visible publique /></div> : <Pastille key={j} j={j} taille={6} className="clac" />)}
          </div>
        </Jour>
      );
    case "tir":
      if (!parle && l.pouvoir.aMoi && !l.pouvoir.fait) return <Viser large titre="Qui emportes-tu avec toi ?" noms={noms()} s={s} sceau={(n) => `Tirer sur ${n.nom}`} onScelle={(j) => faire("tirer", siege(j))} />;
      return <Jour titre={parle ? "C'était le Chasseur." : l.pouvoir.fait ? "C'est scellé." : "Le Chasseur vise…"} aide={parle ? "Il lui reste une balle." : undefined} chrono={parle ? undefined : s} />;
    case "relire": return <Jour titre={l.maCarte ? "Relis ta carte en secret." : "Chacun relit sa carte."}>{l.maCarte && <Relire qui={l.maCarte} />}</Jour>;
    case "debat":
      return <Debat joueurs={jeu.map((j) => p.joueurs[j])} vivants={vivants} qui={l.maCarte} mort={mort ? (l.reglages.reveler ? "Tu es mort. Écoute, et tais-toi." : "Tu es mort. Garde ta carte pour toi.") : undefined} s={s} hote={hote} prolonge={l.prolonge} onProlonger={() => faire("prolonger")} onVoter={() => faire("voter")} />;
    case "vote": return <Jour titre={mort ? "Les vivants votent." : gracie ? "Tu ne votes plus." : "À trois, pointe ton coupable."} aide={mort || gracie ? undefined : "Du doigt, tous ensemble."} />;
    case "designation":
      if (!hote) return <Jour titre="Attends le verdict." action={garder} />;
      return <Viser large titre="Qui le village a‑t‑il choisi ?" noms={[...noms(), { id: -1, nom: "Personne" }, { id: -2, nom: "Égalité" }]} sceau={(n) => (n.id === -1 ? "N'éliminer personne" : n.id === -2 ? "Déclarer l'égalité" : `Éliminer ${n.nom}`)} onScelle={(j) => (j === -2 ? faire("egalite") : faire("designer", j < 0 ? null : siege(j)))} />;
    case "verdict": return <Jour titre={verdictDe(l, p.joueurs)} action={hote ? <Second onClick={() => faire("corriger")}>Corriger</Second> : undefined}>{l.elu !== null && <Pastille j={l.elu} taille={6.8} className="clac m-auto" />}</Jour>;
    case "fin": return <Fin />;
  }
}

/** Personne ne tient plus le guichet : quelqu'un d'autre peut le prendre, sinon la table reste coincée. */
function Garde() {
  const v = useVrai();
  return v.absents.includes(v.vue.hote) ? <Bouton onClick={() => v.agir({ type: "guichet" })}>Tenir le guichet</Bouton> : null;
}

function Distribution({ faire }: { faire: (g: Geste) => void }) {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const l = v.vue.loup!;
  const [vue, setVue] = useState(false);
  const { liste, fourchette } = annoncerReserve(l.reglages);
  if (l.maCarte && !vue && !l.prets.includes(moi)) return <MaCarte qui={l.maCarte} onVue={() => { setVue(true); faire("pret"); }} />;
  return (
    <Page action={tientLeGuichet(p, moi) ? <Bouton onClick={() => faire("commencer")}>Faire tomber la nuit</Bouton> : <Garde />}>
      <div className="flex min-h-0 flex-1 flex-col justify-center pt-[64px]">
        {l.maCarte && <div className="mb-[24px] w-[min(150px,20cqh)] -rotate-3"><Carte qui={l.maCarte} visible={false} /></div>}
        <h1 className="consigne">{l.maCarte ? "Garde ton secret." : "Tu joueras la prochaine partie."}</h1>
        <p className="pb-[20px] pt-[8px] leading-[1.3] text-brume">Au village : {liste}. {fourchette}</p>
        <Attente phase="lg-jour" verbe="ont vu leur carte" />
        {v.sEteint && <p className="pt-[12px] font-semibold leading-[1.25]" role="status">Ton écran peut s&apos;éteindre tout seul. Mets le verrouillage automatique sur Jamais.</p>}
      </div>
    </Page>
  );
}

function Pouvoir({ faire, noms, s }: { faire: (g: Geste, j: number | null) => void; noms: (sauf?: (j: number) => boolean) => { id: number; nom: string }[]; s: number }) {
  const p = usePartie();
  const moi = useMoi();
  const l = useVrai().vue.loup!;
  const { vu, meute, fait, potions, vieDite, visee } = l.pouvoir;
  const [ferme, setFerme] = useState(false);
  // Mon doigt d'abord : l'écran n'attend pas le serveur pour marquer le nom touché.
  const [touche, setTouche] = useState<{ j: number; avant: number | null } | null>(null);
  const fini = <AppuiPause><FermeLesYeux /></AppuiPause>;
  if (l.appel === "cupidon") {
    if (fait) return fini;
    const un = visee === null ? null : p.joueurs[visee];
    return <Viser key={visee} titre={un ? `Qui aimera ${un}\u00a0?` : "Qui va tomber amoureux\u00a0?"} aide={un ? undefined : "Choisis deux personnes, toi compris si tu veux."} noms={noms((j) => j === visee)} s={s} sceau={(n) => (un ? `Lier à ${n.nom}` : `Choisir ${n.nom}`)} onScelle={(j) => faire("lier", j)} />;
  }
  if (l.appel === "voyante") {
    if (ferme) return fini;
    return vu ? <Vision nom={p.joueurs[vu.j]} qui={vu.qui} onVu={() => setFerme(true)} /> : <Viser titre="Quelle carte veux-tu voir ?" noms={noms((j) => j === moi)} s={s} sceau={(n) => `Regarder ${n.nom}`} onScelle={(j) => faire("regarder", j)} />;
  }
  if (l.appel === "loup") {
    if (l.pouvoir.noir) return <Mordre cible={{ id: visee!, nom: p.joueurs[visee!] }} s={s} onMordre={(oui) => faire("infecter", oui ? visee : null)} />;
    if (fait) return fini;
    const loups = meute.map((m) => ({ id: m.j, nom: p.joueurs[m.j] }));
    const recu = meute.find((m) => m.j === moi)?.cible ?? null;
    const mien = touche && touche.avant === recu ? touche.j : recu;
    return <Meute cibles={noms((j) => meute.some((m) => m.j === j))} loups={loups} moi={moi} choix={{ ...Object.fromEntries(meute.map((m) => [m.j, m.cible ?? undefined])), [moi]: mien ?? undefined }} s={s} onChoix={(j) => { setTouche({ j, avant: recu }); faire("viser", j); }} onDevorer={() => faire("devorer", mien)} />;
  }
  if (!potions) return null;
  if (!potions.mort && !potions.vie && visee === null) return <AppuiPause><PotionsVides /></AppuiPause>;
  if (fait || (!potions.mort && (vieDite || !potions.vie))) return fini;
  return <Sorciere potions={potions} vieDite={vieDite} visee={visee === null ? null : p.joueurs[visee]} noms={noms((j) => j === moi)} s={s} onSauver={(oui) => faire("sauver", oui ? visee : null)} onEmpoisonner={(j) => faire("empoisonner", j)} />;
}

function Fin() {
  const p = usePartie();
  const v = useVrai();
  const moi = useMoi();
  const l = v.vue.loup!;
  return (
    <Jour titre={CAMPS[l.gagnant ?? "personne"]} action={tientLeGuichet(p, moi) ? <Bouton onClick={() => v.agir({ type: "passer", partie: v.vue.partie.id, instant: v.vue.instant })}>Passer à la suite</Bouton> : undefined}>
      {l.maCarte && (
        <div className="flex shrink-0 items-center gap-[16px] pb-[14px]">
          <div className="relative w-[84px] shrink-0 -rotate-6"><Carte qui={l.maCarte} visible publique />{l.victoire && <span className="absolute -bottom-[8px] -right-[22px] rotate-6"><Jeton taille={2.9}>+5</Jeton></span>}</div>
          <p className="pl-[10px] text-[18px] font-semibold leading-[1.25]">{l.victoire ? "Tu gagnes 5 points." : "Pas de points pour toi."}</p>
        </div>
      )}
      <Liste label="Toutes les cartes" vers={0}>
        {p.joueurs.map((nom, j) => l.cartes[j] && (
          <li key={j} className="flex h-[42px] items-center gap-[10px]">
            <Pastille j={j} taille={1.7} className={l.vivants[j] ? "" : "eteint"} />
            <span className={`min-w-0 flex-1 truncate ${j === moi ? "font-bold" : ""} ${l.vivants[j] ? "" : "text-brume line-through"}`}>{nom}</span>
            <span className={`shrink-0 font-semibold ${estLoup(l.cartes[j]!) ? "text-cire-sombre" : ""}`}>{PERSONNAGES[l.cartes[j]!].nom}</span>
          </li>
        ))}
      </Liste>
      {l.couple.length > 0 && <p className="shrink-0 pt-[6px] text-[15px] leading-[1.25] text-brume">Les amoureux : {et(l.couple.map((j) => p.joueurs[j]))}.</p>}
      {l.ecartees.length > 0 && <p className="shrink-0 pt-[6px] text-[15px] leading-[1.25] text-brume">Cartes écartées : {enumerer(l.ecartees)}.</p>}
    </Jour>
  );
}

/** Le bouton de pause de l'hôte quand la voix a disparu. */
export function useVoix() {
  const v = useVrai();
  const moi = useMoi();
  const l = v.vue.loup;
  const prendre = () => v.agir({ type: "loup", partie: v.vue.partie.id, geste: "voix", n: l!.n, cible: v.vue.joueurs[moi].siege });
  return {
    /** Un autre appareil parle, ou devrait parler. */
    ailleurs: l !== null && l.voix !== moi,
    perdue: l !== null && l.voix !== moi && (l.voix === -1 ? !v.tv : v.absents.includes(l.voix)),
    prendre,
    rendre: () => v.agir({ type: "loup", partie: v.vue.partie.id, geste: "voix", n: l!.n, cible: null }),
    repeter: () => v.agir({ type: "loup", partie: v.vue.partie.id, geste: "repeter", n: l!.n, cible: null }),
  };
}
