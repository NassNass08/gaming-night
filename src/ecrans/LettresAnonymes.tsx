"use client";

import { useState, type ReactNode } from "react";
import { Enveloppe } from "@/components/Enveloppe";
import { Jeton } from "@/components/Jeton";
import { Lettre, LettreRevelee } from "@/components/Lettre";
import { Papier } from "@/components/Papier";
import { Pastille } from "@/components/Pastille";
import { Verre } from "@/components/Verre";
import { Attente, Bouton, Ecran, Liste, Second } from "@/components/ui";
import { JOUEURS_MIN, LONGUEUR, type EnvoiAnonymes, type VueAnonymes } from "@/lib/anonymes";
import { nettoyerRegle } from "@/lib/enquete";
import { useMoi, usePartie } from "@/lib/partie";
import { PiedDeSalle, useVrai } from "./Guichet";
import { useHauteurVisible } from "./TrouveLaRegle";

/** Le jeu en cours, et de quoi agir dessus. Un écran qui s'efface est encore dessiné : il peut ne plus y en avoir. */
function useAnonymes() {
  const { vue, agir } = useVrai();
  const q = vue.anonymes;
  return { q, faire: (geste: EnvoiAnonymes["geste"], reste: Pick<EnvoiAnonymes, "cible" | "sujet" | "texte"> = {}) => agir({ type: "anonymes", partie: vue.partie.id, n: q!.n, geste, ...reste }) };
}

export const lettresRecues = (n: number) => (n === 0 ? "Aucune lettre pour l'instant" : `${n} lettre${n > 1 ? "s" : ""} dans le sac`);

/** Ce que quelqu'un a écrit : toujours du texte simple, jamais du HTML. `base` : la taille d'une lettre longue, en em. */
export const Aveu = ({ lettre, base = 1.18 }: { lettre: NonNullable<VueAnonymes["lettre"]>; base?: number }) => (
  <>
    <p className="shrink-0 pb-[0.45em] leading-[1.2] text-encre-douce">{lettre.sujet}</p>
    <p className="titre [text-wrap:pretty]" style={{ fontSize: `${base * (lettre.texte.length > 120 ? 1 : lettre.texte.length > 60 ? 1.2 : 1.5)}em`, lineHeight: 1.16 }}>{lettre.texte}</p>
  </>
);

/** Ce que je suis en train d'écrire. Il reste sur ce téléphone, même si minuit interrompt l'écran, et ne part jamais tout seul. */
let brouillon: { cle: string; sujet: number; titre: string; texte: string } | null = null;

export function EcritureLettre() {
  const { vue } = useVrai();
  const { q } = useAnonymes();
  const cle = `${vue.code}:${vue.partie.id}`;
  const [plume, setPlume] = useState(() => (brouillon?.cle === cle ? brouillon : null));
  const noter = (b: Omit<NonNullable<typeof brouillon>, "cle"> | null) => setPlume((brouillon = b && { cle, ...b }));
  if (!q) return null;
  if (!q.ecrit || q.miennes.length >= q.parAuteur) return <Attendre q={q} reprendre={noter} />;
  return plume ? <Plume q={q} plume={plume} noter={noter} /> : <ChoixDuSujet q={q} choisir={(s) => noter({ sujet: s.id, titre: s.texte, texte: "" })} />;
}

const titreDe = (q: VueAnonymes) => (q.parAuteur === 2 && q.ecrit ? `Lettre ${Math.min(2, q.miennes.length + 1)} sur 2` : "Lettres anonymes");
const Promesse = () => <p className="shrink-0 leading-[1.3] text-brume">Parle de toi, pas des autres. N&apos;écris que ce que tu acceptes de raconter ce soir.</p>;

function ChoixDuSujet({ q, choisir }: { q: VueAnonymes; choisir: (s: VueAnonymes["sujets"][number]) => void }) {
  const { faire } = useAnonymes();
  return (
    <Ecran titre={titreDe(q)} action={<Second onClick={() => void faire("sujets", { cible: q.page })}>Autres sujets</Second>}>
      <h1 className="consigne pb-[10px] pt-[min(14px,1.4cqh)]">Choisis ton sujet</h1>
      <Promesse />
      <ul key={q.page} className="flex min-h-0 flex-1 flex-col justify-center gap-[min(16px,1.8cqh)]">
        {q.sujets.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => choisir(s)} className="papier touche monte flex min-h-[min(104px,14cqh)] w-full items-center rounded-carte px-[22px] py-[12px] text-left"><span className="titre text-[1.4em]">{s.texte}</span></button>
          </li>
        ))}
      </ul>
    </Ecran>
  );
}

/** Une grande lettre blanche. Au-dessus du clavier d'un iPhone, le bouton reste visible. */
function Plume({ q, plume, noter }: { q: VueAnonymes; plume: NonNullable<typeof brouillon>; noter: (b: Omit<NonNullable<typeof brouillon>, "cle"> | null) => void }) {
  const { faire } = useAnonymes();
  const { boite, h } = useHauteurVisible();
  const [envoi, setEnvoi] = useState(false);
  const { texte } = plume;
  const propre = nettoyerRegle(texte);
  const envoyer = async () => {
    if (!propre || envoi) return;
    setEnvoi(true);
    const ok = await faire("envoyer", { cible: q.miennes.length, sujet: plume.sujet, texte: propre });
    setEnvoi(false);
    if (ok) noter(null);
  };
  return (
    <div ref={boite} style={{ height: h ?? "100%" }}>
      <Ecran titre={titreDe(q)} action={<Bouton disabled={!propre || envoi} onClick={() => void envoyer()}>Envoyer ma lettre</Bouton>}>
        <div className={`champ papier flex min-h-[88px] flex-1 flex-col rounded-carte px-[24px] py-[18px] ${h === null ? "max-h-[380px]" : ""}`}>
          <label htmlFor="lettre" className="shrink-0 pb-[6px] font-semibold leading-[1.2] text-encre-douce">{plume.titre}</label>
          <textarea
            id="lettre"
            value={texte}
            maxLength={LONGUEUR}
            placeholder="Écris ta lettre ici"
            autoComplete="off"
            aria-describedby="lettre-aide"
            onChange={(e) => noter({ ...plume, texte: e.target.value })}
            className="titre min-h-0 w-full flex-1 resize-none bg-transparent text-encre caret-cire outline-none [text-wrap:wrap] placeholder:text-encre-douce placeholder:opacity-60"
            style={{ fontSize: texte.length > 90 ? "1.25em" : "1.6em", lineHeight: 1.18 }}
          />
        </div>
        <p id="lettre-aide" role="status" className="flex shrink-0 items-center justify-between gap-[12px] pt-[10px] text-brume">
          <span>Ton nom n&apos;y figure pas.</span><span className="shrink-0 tabular-nums">{texte.length}/{LONGUEUR}</span>
        </p>
        {h === null && <div className="shrink-0 space-y-[14px] pt-[12px]"><Promesse /><Second onClick={() => noter(null)}>Changer de sujet</Second></div>}
      </Ecran>
    </div>
  );
}

/** Mes lettres encore fermées : les relire sous le doigt, ou les reprendre. */
function MesLettres({ q, repos, reprendre }: { q: VueAnonymes; repos: ReactNode; reprendre?: (b: { sujet: number; titre: string; texte: string }) => void }) {
  const { faire } = useAnonymes();
  const deux = q.miennes.length > 1;
  return (
    <>
      <Lettre className="flex-1" pli="min(168px,22cqh)" haut={`calc(min(168px,22cqh) + ${deux ? 21 : 13}em)`} repos={repos}>
        <div className="space-y-[16px]">{q.miennes.map((l) => <div key={l.id}><Aveu lettre={{ sujet: l.titre, texte: l.texte }} base={deux ? 1 : 1.18} /></div>)}</div>
      </Lettre>
      <div className="flex shrink-0 gap-[8px] pt-[16px]">
        {q.miennes.map((l, i) => (
          <Second key={l.id} onClick={async () => { if (await faire("retirer", { cible: l.id })) reprendre?.({ sujet: l.sujet, titre: l.titre, texte: l.texte }); }}>{deux ? `Retirer la ${i ? "2de" : "1re"} lettre` : "Retirer ma lettre"}</Second>
        ))}
      </div>
    </>
  );
}

function Attendre({ q, reprendre }: { q: VueAnonymes; reprendre: (b: { sujet: number; titre: string; texte: string }) => void }) {
  const texte = (
    <div>
      <h1 className="affiche">{q.miennes.length ? "C'est dans le sac" : "Tu voteras bientôt"}</h1>
      <p className="pt-[10px] text-[18px] text-brume" role="status">{lettresRecues(q.recues)}.</p>
      <p className="pt-[4px] text-brume">{q.miennes.length ? "Garde le doigt sur l'enveloppe pour relire." : "Les autres finissent leurs lettres."}</p>
    </div>
  );
  return (
    <Ecran titre="Lettres anonymes">
      {q.miennes.length ? <MesLettres q={q} repos={texte} reprendre={reprendre} /> : <div className="flex min-h-0 flex-1 flex-col justify-evenly"><Enveloppe taille="min(16em,34cqh)" className="-rotate-3 self-center" />{texte}</div>}
    </Ecran>
  );
}

/** Depuis le menu, à tout moment. La même page pour tous, qu'on ait encore une lettre fermée ou pas. */
export function PageMaLettre() {
  const { q } = useAnonymes();
  if (!q) return null;
  if (!q.miennes.length) return <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.4em] text-center"><Enveloppe taille="min(13em,26cqh)" className="-rotate-3" /><p className="text-[18px] text-brume">Rien à retirer. Une lettre ouverte ne se reprend plus.</p></div>;
  return <MesLettres q={q} repos={<p className="text-[18px] leading-[1.35] text-brume">Garde le doigt sur l&apos;enveloppe pour relire. Une lettre retirée disparaît, et personne n&apos;en saura rien.</p>} />;
}

/** Pas assez de courrier : l'hôte décide. */
export function PasAssez() {
  const { vue, agir } = useVrai();
  const { q, faire } = useAnonymes();
  if (!q) return null;
  return (
    <Ecran sansChrono titre="Lettres anonymes" action={<PiedDeSalle attente="L'hôte décide de la suite." hote={
      <div className="space-y-[12px]">
        <Second onClick={() => void agir({ type: "annuler", partie: vue.partie.id })}>Arrêter la partie</Second>
        <Bouton onClick={() => void faire("prolonger")}>Donner 2 minutes de plus</Bouton>
      </div>
    } />}>
      <div className="flex min-h-0 flex-1 flex-col justify-evenly">
        <Enveloppe taille="min(16em,34cqh)" className="-rotate-3 self-center" />
        <div><h1 className="affiche">Le sac est presque vide</h1><p className="pt-[10px] text-[18px] text-brume">{lettresRecues(q.recues)}. Il en faut 4 pour jouer.</p></div>
      </div>
    </Ecran>
  );
}

export function LectureLettre() {
  const { q } = useAnonymes();
  if (!q?.lettre) return null;
  return (
    <Ecran titre={`Lettre ${q.rang}`} sansChrono>
      <h1 className="consigne pb-[min(20px,2cqh)] pt-[min(14px,1.4cqh)]">Une lettre sans nom</h1>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <LettreRevelee pli="clamp(100px,24cqh,190px)"><Aveu lettre={q.lettre} base={1.3} /></LettreRevelee>
      </div>
      <p className="shrink-0 pt-[16px] text-center text-brume">Lis bien. On vote juste après.</p>
    </Ecran>
  );
}

const Feuillet = ({ lettre, children }: { lettre: NonNullable<VueAnonymes["lettre"]>; children?: ReactNode }) => (
  <Papier className="relative shrink-0 px-[20px] py-[14px]"><Aveu lettre={lettre} base={1} />{children}</Papier>
);

/** Toucher un nom, puis confirmer. L'écran de l'auteur est celui de tout le monde. */
export function VoteLettre() {
  const p = usePartie();
  const moi = useMoi();
  const { q, faire } = useAnonymes();
  const [vise, viser] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  if (!q?.lettre) return null;
  const voter = async () => { setEnvoi(true); await faire("voter", { cible: p.vrai!.vue.joueurs[vise!].siege }); setEnvoi(false); };
  const vote = q.monVote !== null;
  return (
    <Ecran titre={`Lettre ${q.rang}`} action={vote ? undefined : <Bouton disabled={vise === null || envoi} onClick={() => void voter()}>{vise === null ? "Choisis un nom" : `Voter pour ${p.joueurs[vise]}`}</Bouton>}>
      <Feuillet lettre={q.lettre} />
      {vote ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[20px]"><h1 className="consigne">C&apos;est voté</h1><Attente phase="la-vote" verbe="ont voté" /></div>
      ) : (
        <>
          <h1 className="titre shrink-0 pb-[6px] pt-[min(18px,2cqh)] text-[1.7em]">Qui a écrit ça&nbsp;?</h1>
          <ul className="-mx-[12px] grid min-h-0 flex-1 grid-cols-4 content-start gap-x-[2px] gap-y-[2px] overflow-y-auto overscroll-contain px-[12px] pb-[4px] [scrollbar-width:none]" aria-label="Suspects">
            {q.candidats.filter((j) => j !== moi).map((j) => (
              <li key={j}>
                <button type="button" aria-pressed={vise === j} onClick={() => viser(j)} className={`touche flex min-h-[62px] w-full flex-col items-center gap-[3px] rounded-moyen px-[2px] py-[4px] text-[15px] font-semibold leading-[1.1] ${vise === j ? "papier" : ""}`}>
                  <Pastille j={j} taille={2.1} /><span className="line-clamp-2 max-w-full [overflow-wrap:anywhere]">{p.joueurs[j]}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Ecran>
  );
}

/** Du plus soupçonné au moins soupçonné. */
export function decompte(q: VueAnonymes) {
  return q.candidats.map((j) => ({ j, voix: q.voix.filter(([, pour]) => pour === j).map(([v]) => v) })).filter((c) => c.voix.length).sort((a, b) => b.voix.length - a.voix.length);
}

export const Soupcon = ({ j, voix, auteur = false, max = 5 }: { j: number; voix: number[]; auteur?: boolean; /** Pastilles montrées, le reste en chiffre. */ max?: number }) => {
  const p = usePartie();
  return (
    <li className="filet flex min-h-[var(--rang,56px)] items-center gap-[0.6em] py-[0.2em]" aria-label={`${p.joueurs[j]} : ${voix.length} voix, de ${voix.map((v) => p.joueurs[v]).join(", ")}`}>
      <Pastille j={j} taille={2} />
      <span className={`line-clamp-2 min-w-0 flex-1 leading-[1.1] [overflow-wrap:anywhere] ${auteur ? "font-bold text-or" : "font-semibold"}`}>{p.joueurs[j]}</span>
      {max > 0 && <span className="flex shrink-0 pl-[0.5em]">{voix.slice(0, max).map((v) => <Pastille key={v} j={v} taille={1.35} className="-ml-[0.45em]" />)}{voix.length > max && <span className="pl-[0.2em] text-brume">+{voix.length - max}</span>}</span>}
      <span className="chiffres w-[1.4em] shrink-0 text-right text-[1.35em]">{voix.length}</span>
    </li>
  );
};

/** Les votes d'abord. Puis la lettre se signe. */
export function VerdictLettre() {
  const p = usePartie();
  const moi = useMoi();
  const { q, faire } = useAnonymes();
  if (!q?.lettre) return null;
  const { revele: r } = q;
  const liste = decompte(q);
  const auteur = r?.auteur;
  const trouve = r ? q.voix.filter(([v, pour]) => pour === r.auteur && v !== r.auteur) : [];
  const gain = !r ? 0 : r.auteur === moi ? r.gain : trouve.some(([v]) => v === moi) ? r.parVotant : 0;
  return (
    <Ecran titre={`Lettre ${q.rang}`} sansChrono action={r ? <PiedDeSalle attente={q.derniere ? "C'était la dernière lettre." : "L'hôte ouvre la lettre suivante."} hote={<Bouton onClick={() => void faire("suivante")}>{q.derniere ? "Finir la partie" : "Lettre suivante"}</Bouton>} /> : undefined}>
      <Feuillet lettre={q.lettre}>
        {auteur !== undefined && (
          <p className="clac mt-[10px] flex items-center gap-[10px] border-t border-papier-ombre pt-[10px]" role="status">
            <Pastille j={auteur} taille={3} />
            <span className="min-w-0 flex-1"><span className="block text-[15px] leading-[1.2] text-encre-douce">Signé</span><span className={`titre block ${p.joueurs[auteur].length > 14 ? "text-[1.25em]" : "text-[1.8em]"}`}>{p.joueurs[auteur]}</span></span>
            {gain > 0 && <Jeton taille={3.4}>{`+${gain}`}</Jeton>}
          </p>
        )}
      </Feuillet>
      <h1 className="titre shrink-0 pb-[8px] pt-[min(18px,2.2cqh)] text-[1.45em]">{!r ? "Vos soupçons" : trouve.length ? `${trouve.length > 1 ? `${trouve.length} l'ont démasqué` : `${p.joueurs[trouve[0][0]]} avait raison`} : +${r.parVotant}` : "Personne n'a trouvé"}</h1>
      {liste.length ? (
        <Verre className="flex min-h-0 flex-col overflow-hidden px-[16px] py-[2px]"><Liste label="Votes" vers={Math.max(0, liste.findIndex((c) => c.j === auteur))}>{liste.map((c) => <Soupcon key={c.j} {...c} auteur={c.j === auteur} />)}</Liste></Verre>
      ) : <p className="text-brume">Personne n&apos;a voté.</p>}
    </Ecran>
  );
}

/** Rien à régler : ce qui attend la table, et on lance. */
export function PreparerAnonymes({ fermer }: { fermer: () => void }) {
  const { vue, agir } = useVrai();
  const nb = vue.joueurs.filter((j) => !j.retire).length;
  const deux = nb < 8;
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col justify-evenly">
        <Enveloppe taille="min(16em,32cqh)" className="-rotate-3 self-center" />
        <div>
          <p className="titre text-[1.65em]">Chacun avoue, sans signer. Puis on cherche qui.</p>
          <p className="pt-[10px] text-[18px] leading-[1.35] text-brume">{nb < JOUEURS_MIN ? `À partir de ${JOUEURS_MIN} joueurs.` : `${deux ? `${nb * 2} lettres, deux par joueur` : `${nb} lettres, une par joueur`}. 4 minutes pour écrire, puis on les ouvre une par une.`}</p>
        </div>
      </div>
      <Bouton disabled={nb < JOUEURS_MIN} onClick={() => { void agir({ type: "lancer", partie: vue.partie.id, jeu: "anonymes" }); fermer(); }}>Lancer Les Lettres anonymes</Bouton>
    </>
  );
}
