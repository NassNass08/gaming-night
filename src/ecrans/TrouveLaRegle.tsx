"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cachet } from "@/components/Cachet";
import { ChronoCercle } from "@/components/ChronoCercle";
import { Enveloppe } from "@/components/Enveloppe";
import { Jeton } from "@/components/Jeton";
import { Lettre, LettreRevelee } from "@/components/Lettre";
import { Papier } from "@/components/Papier";
import { Pastille } from "@/components/Pastille";
import { Compteur } from "@/components/Reglage";
import { Empreinte, Sceau } from "@/components/Sceau";
import { Verre } from "@/components/Verre";
import { Bouton, Ecran, minutes, Second } from "@/components/ui";
import { ENQUETEURS_MAX, LONGUEUR, MINUTES, nettoyerRegle, SUSPECTS_MIN, type GesteEnquete, type VueEnquete } from "@/lib/enquete";
import { reste, useMoi, usePartie } from "@/lib/partie";
import { nbEnqueteurs, pointsRegle } from "@/lib/regles";
import { sonEnveloppe } from "@/lib/son";
import { PiedDeSalle, useVrai, type Page } from "./Guichet";

const RANG = ["premier", "deuxième", "troisième"];

/** L'enquête en cours, et de quoi agir dessus. Un écran qui s'efface est encore dessiné : il peut ne plus y en avoir. */
function useEnquete() {
  const { vue, agir } = useVrai();
  const q = vue.enquete;
  return { q, faire: (geste: GesteEnquete, texte?: string) => agir({ type: "regle", partie: vue.partie.id, n: q!.n, geste, texte }) };
}

/** Une règle, du mot unique aux 140 signes. */
const Regle = ({ children }: { children: string }) => (
  <p className="titre" style={{ fontSize: `${children.length > 90 ? 1.2 : children.length > 45 ? 1.5 : 1.95}em`, lineHeight: 1.12 }}>{children}</p>
);

/** Trois sceaux, un par essai. Un essai raté en éteint un. `taille` en em. */
export const Sceaux = ({ rates, taille = 4.4 }: { rates: number; taille?: number }) => (
  <p className="flex justify-center gap-[0.5em]" role="img" aria-label={rates === 2 ? "1 essai restant" : `${3 - rates} essais restants`}>
    {[2, 1, 0].map((i) => <span key={i} className={`sceau-essai ${i < rates ? "sceau-eteint" : ""}`} style={{ width: `${taille}em`, height: `${taille}em` }}><Sceau /></span>)}
  </p>
);

/** Le chrono en grand, dans son anneau. */
export function Temps({ taille = 13 }: { taille?: number }) {
  const p = usePartie();
  const s = reste(p) ?? 0;
  return <ChronoCercle reste={s} duree={p.phase.duree ?? 1} taille={taille}><span className={`chiffres ${s <= 5 ? "bat" : ""}`} style={{ fontSize: `${taille * 0.27}em` }} role="timer">{minutes(s)}</span></ChronoCercle>;
}

export function Equipe({ joueurs, taille, noms = false }: { joueurs: number[]; taille: number; noms?: boolean }) {
  const p = usePartie();
  const moi = useMoi();
  return (
    <ul className={`flex justify-center ${noms && joueurs.length < 4 ? "gap-[0.2em]" : "gap-[0.8em]"}`}>
      {joueurs.map((j) => (
        <li key={j} className="flex min-w-0 flex-col items-center gap-[0.6em] text-center font-semibold leading-[1.15]" style={{ width: noms ? `${joueurs.length > 3 ? taille : taille * 1.3}em` : undefined }}>
          <Pastille j={j} taille={taille} />{noms ? <span className="line-clamp-2 max-w-full [overflow-wrap:anywhere]">{p.vrai?.vue.moi === j && j === moi ? "Toi" : p.joueurs[j]}</span> : <span className="sr-only">{p.joueurs[j]}</span>}
        </li>
      ))}
    </ul>
  );
}

/** L'essai en cours, à dire partout de la même façon. */
export const essaiEnCours = (q: VueEnquete) => `Ils tentent leur ${RANG[q.rates]} essai`;
export const finDeLEnquete = (q: VueEnquete) => (q.trouvee ? `Trouvé au ${RANG[q.trouvee - 1]} essai` : q.rates === 3 ? "Trois essais, trois ratés" : "Personne n'a trouvé");

export function Ecriture() {
  const { q } = useEnquete();
  if (!q) return null;
  if (q.role === "suspect") return <Plume q={q} />;
  return (
    <Ecran titre="Enquêteur" sansChrono>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-evenly text-center">
        <Equipe joueurs={q.enqueteurs} taille={q.enqueteurs.length > 3 ? 4.2 : 4.9} noms />
        <div>
          <h1 className="affiche">Sortez, on<br />vous rappelle</h1>
          <p className="pt-[8px] text-[18px] text-brume">Garde ton téléphone à la main.</p>
        </div>
        <Enveloppe taille="min(14em,30cqh)" className="-rotate-3" />
      </div>
    </Ecran>
  );
}

/** Sur iPhone, le clavier recouvre la page au lieu de la réduire : on ne garde que la hauteur encore visible. */
export function useHauteurVisible() {
  const boite = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const mesurer = () => setH(boite.current && window.innerHeight - v.height > 120 ? Math.round(v.offsetTop + v.height - boite.current.getBoundingClientRect().top) : null);
    mesurer();
    v.addEventListener("resize", mesurer);
    v.addEventListener("scroll", mesurer);
    return () => { v.removeEventListener("resize", mesurer); v.removeEventListener("scroll", mesurer); };
  }, []);
  return { boite, h };
}

/** Une lettre blanche où n'importe quel suspect écrit. Un seul bouton rouge : enregistrer, puis faire entrer. */
function Plume({ q }: { q: VueEnquete }) {
  const p = usePartie();
  const moi = useMoi();
  const { faire } = useEnquete();
  const { boite, h } = useHauteurVisible();
  const ecrite = q.regle ?? "";
  /** Ce que j'ai tapé, et la règle enregistrée quand j'ai commencé. */
  const [brouillon, setBrouillon] = useState<{ texte: string; depuis: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [relit, setRelit] = useState(false);
  const texte = brouillon?.texte ?? ecrite;
  const propre = nettoyerRegle(texte);
  const aEnregistrer = propre !== ecrite;
  const doublee = brouillon && brouillon.depuis !== ecrite && aEnregistrer;
  const auteur = q.auteur === null ? "" : q.auteur === moi ? "toi" : p.joueurs[q.auteur];

  const enregistrer = async () => {
    if (!propre || envoi) return;
    setEnvoi(true);
    const ok = await faire("ecrire", propre);
    setEnvoi(false);
    // Ce qui a été tapé pendant l'envoi reste à enregistrer.
    if (ok) setBrouillon((b) => (b?.texte === texte ? null : b && { ...b, depuis: propre }));
  };

  if (relit && ecrite && !aEnregistrer) {
    return (
      <Ecran titre="Suspect" sansChrono action={<div className="space-y-[12px]"><Second onClick={() => setRelit(false)}>Corriger la règle</Second><Bouton onClick={() => void faire("entrer")}>Faire entrer les enquêteurs</Bouton></div>}>
        <h1 className="consigne pt-[14px]">On verrouille<br />cette règle&nbsp;?</h1>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[20px]">
          <Papier className="px-[24px] py-[26px]"><Regle>{ecrite}</Regle></Papier>
          <p className="text-brume">Le chrono démarre tout de suite&nbsp;: {minutes(q.duree / 1000)}.</p>
        </div>
      </Ecran>
    );
  }
  return (
    <div ref={boite} style={{ height: h ?? "100%" }}>
      <Ecran
        titre="Suspect"
        sansChrono
        action={aEnregistrer || !ecrite
          ? <Bouton disabled={!propre || envoi} onClick={() => void enregistrer()}>Enregistrer la règle</Bouton>
          : <Bouton onClick={() => setRelit(true)}>Faire entrer les enquêteurs</Bouton>}
      >
        {h === null && <><h1 className="consigne pt-[14px]">Inventez une règle<br />entre vous</h1><p className="pt-[8px] text-brume">À voix basse, puis l&apos;un de vous l&apos;écrit.</p></>}
        <div className={`champ papier flex min-h-[88px] flex-1 flex-col rounded-carte px-[24px] py-[20px] ${h === null ? "mt-[20px] max-h-[330px]" : ""}`}>
          <label htmlFor="regle" className="shrink-0 pb-[4px] text-encre-douce">Notre règle secrète</label>
          <textarea
            id="regle"
            value={texte}
            maxLength={LONGUEUR}
            placeholder="Écris-la ici"
            autoComplete="off"
            enterKeyHint="done"
            aria-describedby="regle-aide"
            onChange={(e) => setBrouillon({ texte: e.target.value, depuis: brouillon?.depuis ?? ecrite })}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              e.currentTarget.blur();
              if (aEnregistrer) void enregistrer();
            }}
            className="titre min-h-0 w-full flex-1 resize-none bg-transparent text-encre caret-cire outline-none placeholder:text-encre-douce placeholder:opacity-60"
            style={{ fontSize: texte.length > 70 ? "1.3em" : "1.7em", lineHeight: 1.15 }}
          />
        </div>
        <p id="regle-aide" role="status" className="flex shrink-0 justify-between gap-[12px] pt-[10px] text-brume">
          <span className="min-w-0 truncate">{doublee ? `${auteur || "Un suspect"} vient d'en écrire une autre.` : aEnregistrer && propre ? "Pas encore enregistrée." : auteur ? `Dernière version : ${auteur}.` : "Les autres suspects la verront."}</span>
          <span className="shrink-0 tabular-nums">{texte.length}/{LONGUEUR}</span>
        </p>
      </Ecran>
    </div>
  );
}

/** Le secret du suspect : cacheté, sauf sous son doigt. */
const RegleSecrete = ({ q, repos, pli, haut = `calc(${pli} + 14em)` }: { q: VueEnquete; repos: ReactNode; pli: string; haut?: string }) => (
  <Lettre className="flex-1" pli={pli} haut={haut} repos={repos}>{q.regle && <Regle>{q.regle}</Regle>}</Lettre>
);

export function Enquete() {
  const p = usePartie();
  const { q, faire } = useEnquete();
  // On les rappelle : leur téléphone sonne quand la porte s'ouvre, pas après un rechargement.
  const appelle = q?.role === "enqueteur" && q.rates === 0 && p.t < 4;
  const [sonne] = useState(appelle);
  useEffect(() => { if (sonne) sonEnveloppe(); }, [sonne]);
  if (!q) return null;
  const milieu = (question: ReactNode) => (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-evenly text-center">
      <h1 className="consigne">{question}</h1>
      <div className="[font-size:min(17px,1.95cqh)]"><Temps /></div>
      <Sceaux rates={q.rates} />
    </div>
  );
  if (q.role === "suspect")
    return (
      <Ecran titre="Suspect" sansChrono>
        <RegleSecrete q={q} pli="min(146px,18cqh)" repos={<>{milieu(<>Suis la règle,<br />l&apos;air de rien</>)}<p className="shrink-0 pb-[10px] pt-[4px] text-center text-brume">Garde le doigt dessus pour relire la règle</p></>} />
      </Ecran>
    );
  return <Ecran titre="Enquêteur" sansChrono action={<Bouton onClick={() => void faire("tenter")}>On tente</Bouton>}>{milieu(<>Interrogez<br />qui vous voulez</>)}</Ecran>;
}

const Suspense = ({ titre, aide, children }: { titre: ReactNode; aide: ReactNode; children?: ReactNode }) => (
  <div className="flex min-h-0 flex-1 flex-col items-center justify-evenly text-center">
    <span className="relative grid place-items-center"><span className="halo absolute inset-[-70px]" aria-hidden /><span className="relative h-[min(190px,24cqh)] w-[min(190px,24cqh)]"><Sceau /></span></span>
    <div role="status"><h1 className="consigne">{titre}</h1><p className="pt-[8px] text-[18px] leading-[1.3] text-brume">{aide}</p></div>
    {children}
  </div>
);

export function Essai() {
  const p = usePartie();
  const { q, faire } = useEnquete();
  /** Un refus ou une panne rend des papiers neufs. */
  const [essai, setEssai] = useState(0);
  if (!q) return null;
  const chrono = `Chrono en pause à ${minutes(Math.ceil(q.reste / 1000))}`;
  if (q.role !== "suspect")
    return (
      <Ecran titre="Enquêteur" sansChrono action={q.phase === "essai" ? <Second onClick={() => void faire("renoncer")}>Annuler la tentative</Second> : undefined}>
        {q.phase === "essai"
          ? <Suspense titre={<>Dites votre réponse<br />à voix haute</>} aide={chrono}><Sceaux rates={q.rates} /></Suspense>
          : <Suspense titre={<>Les suspects<br />ont tranché</>} aide="Regardez bien leurs têtes."><Sceaux rates={q.rates} /></Suspense>}
      </Ecran>
    );
  if (q.phase === "verdict")
    return (
      <Ecran titre="Suspect" sansChrono action={<Second onClick={() => void faire("annuler")}>Annuler la réponse ({reste(p) ?? 0}&nbsp;s)</Second>}>
        <Suspense titre={q.verdict === "trouve" ? "Trouvé" : "Raté"} aide={<>C&apos;est scellé dans quelques secondes.<br />Une erreur&nbsp;? Annule vite.</>} />
      </Ecran>
    );
  const juger = (v: "trouve" | "rate") => async () => { if (!(await faire(v))) setEssai((k) => k + 1); };
  return (
    <Ecran titre="Suspect" sansChrono>
      <div className="relative shrink-0 pt-[min(20px,2cqh)] text-center"><h1 className="consigne">Ils ont trouvé&nbsp;?</h1><p className="pt-[6px] text-brume">{essaiEnCours(q)}</p></div>
      <RegleSecrete q={q} pli="min(150px,17cqh)" haut="calc(min(150px,17cqh) + 12em)" repos={<p className="mt-auto pb-[10px] text-center text-brume">Garde le doigt dessus pour relire la règle</p>} />
      <div className="mt-[min(24px,2.4cqh)] grid h-[min(220px,26cqh)] shrink-0 grid-cols-2 gap-[12px]">
        {([["rate", "Raté"], ["trouve", "Trouvé"]] as const).map(([v, mot]) => (
          <Cachet key={`${v}-${essai}`} className="h-full w-full" onScelle={juger(v)}>
            <span className="papier flex h-full flex-col items-center justify-evenly rounded-carte"><span className="titre text-[1.9em]">{mot}</span><Empreinte taille={84} /></span>
          </Cachet>
        ))}
      </div>
      <p className="pt-[14px] text-center text-brume">Garde le doigt pour sceller</p>
    </Ecran>
  );
}

/** La lettre s'ouvre pour tout le monde. L'hôte choisit la suite. */
export function RegleRevelee({ guichet }: { guichet: (page?: Page) => void }) {
  const v = useVrai();
  const { q } = useEnquete();
  const { partie, instant, mesGains } = v.vue;
  if (!q) return null;
  const gain = mesGains.reduce((t, g) => t + g.points, 0);
  return (
    <Ecran titre="Trouve la règle" sansChrono action={<PiedDeSalle attente="L'hôte choisit la suite." hote={
      <div className="space-y-[10px]">
        <Second onClick={() => v.agir({ type: "passer", partie: partie.id, instant })}>Retour à la soirée</Second>
        <Bouton onClick={() => guichet({ nom: "reglages", jeu: "regle" })}>Rejouer avec d&apos;autres enquêteurs</Bouton>
      </div>
    } />}>
      <h1 className="consigne pt-[min(20px,2cqh)] text-center">{finDeLEnquete(q)}</h1>
      <div className="relative flex min-h-0 flex-1 flex-col pt-[min(26px,2cqh)]">
        <span className="halo absolute inset-[0_-60px]" aria-hidden />
        <LettreRevelee pli="clamp(73px,30cqh - 127px,150px)" coin={gain > 0 && <Jeton taille={4.6}>{`+${gain}`}</Jeton>}>
          <p className="pb-[6px] text-encre-douce">La règle était</p>
          <Regle>{q.regle ?? ""}</Regle>
        </LettreRevelee>
      </div>
      <Verre className="mt-[min(20px,2cqh)] flex min-h-[56px] shrink-0 items-center justify-between gap-[12px] px-[20px]">
        <span className="font-semibold">{q.trouvee ? "Chaque enquêteur" : "Chaque suspect"}</span><b className="chiffres text-[1.3em]">+{pointsRegle(q.trouvee ? "enqueteur" : "suspect", q.trouvee)}</b>
      </Verre>
    </Ecran>
  );
}

/** La durée, puis qui sort. L'app propose ; un appui sur un prénom le change. */
export function PreparerEnquete({ fermer }: { fermer: () => void }) {
  const v = useVrai();
  const { vue } = v;
  const presents = vue.joueurs.flatMap((j) => (j.retire ? [] : [j.siege]));
  // L'ordre ne bouge plus sous le doigt ; un retardataire s'ajoute au bout.
  const [propose] = useState(vue.equipe?.ordre ?? presents);
  const [duree, setDuree] = useState(vue.equipe?.minutes ?? MINUTES.defaut);
  const [choisis, setChoisis] = useState(() => propose.slice(0, Math.max(1, Math.min(nbEnqueteurs(propose.length), propose.length - SUSPECTS_MIN))));
  const ordre = [...propose.filter((j) => presents.includes(j)), ...presents.filter((j) => !propose.includes(j))];
  const equipe = choisis.filter((j) => presents.includes(j));
  const max = Math.min(ENQUETEURS_MAX, presents.length - SUSPECTS_MIN);
  // Équipe pleine : le nouveau prend la place du plus ancien.
  const toucher = (j: number) => setChoisis(equipe.includes(j) ? equipe.filter((x) => x !== j) : [...equipe, j].slice(-max));
  const nb = equipe.length;
  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-[16px] pb-[12px]"><p className="font-semibold leading-[1.2]" aria-hidden>Durée de l&apos;enquête</p><div className="w-[200px]"><Compteur nom="Durée de l'enquête" valeur={duree} min={MINUTES.min} max={MINUTES.max} ecrire={(n) => `${n}\u00a0min`} onChange={setDuree} /></div></div>
      <div className="flex shrink-0 items-baseline justify-between gap-[12px] border-t border-trait-nuit pb-[10px] pt-[14px]"><p className="font-semibold">Qui sort de la pièce&nbsp;?</p><p className="text-brume" role="status">{nb} enquêteur{nb > 1 && "s"}</p></div>
      <ul className="-mx-[20px] grid min-h-0 flex-1 grid-cols-4 content-start gap-x-[4px] gap-y-[8px] overflow-y-auto overscroll-contain px-[20px] pb-[8px] [scrollbar-width:none]" aria-label="Enquêteurs">
        {ordre.map((siege) => {
          const j = vue.joueurs.findIndex((x) => x.siege === siege);
          const oui = equipe.includes(siege);
          return (
            <li key={siege}>
              <button type="button" aria-pressed={oui} onClick={() => toucher(siege)} className={`touche flex min-h-[92px] w-full flex-col items-center gap-[6px] rounded-moyen px-[2px] py-[8px] text-[15px] font-semibold leading-[1.1] ${oui ? "papier" : "text-brume"}`}>
                <Pastille j={j} taille={2.9} className={oui ? "" : "opacity-60"} /><span className="line-clamp-2 max-w-full [overflow-wrap:anywhere]">{vue.joueurs[j].nom}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="shrink-0 pt-[12px]"><Bouton disabled={!nb || max < 1} onClick={() => { void v.agir({ type: "lancer", partie: vue.partie.id, jeu: "regle", regle: { minutes: duree, enqueteurs: equipe } }); fermer(); }}>Lancer Trouve la règle</Bouton></div>
    </>
  );
}
