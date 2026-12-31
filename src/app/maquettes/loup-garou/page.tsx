"use client";

import { MotionConfig } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Reduit } from "@/components/ui";
import { PERSONNAGES, proposer, TOUS, type Personnage } from "@/lib/loup";
import { NOMS, NOMS_PIRES } from "@/lib/partie";
import { Bouton, Second } from "@/components/Bouton";
import { PartieCtx, type Partie } from "@/lib/partie";
import { Composition, Debat, DebatTv, Endormi, FermeLesYeux, LeverTv, MaCarte, Meute } from "@/loup/ecrans";

const ECRANS = ["Choisir les personnages", "Ma carte", "La nuit, côté Loup", "La nuit, côté Villageois", "Lever du jour, sur la TV", "Débat, sur un téléphone", "Débat, sur la TV"];
const VOIX = [["conteuse", "Conteuse"], ["grave", "Voix grave"], ["appareil", "Voix de cet appareil"]] as const;
type Voix = (typeof VOIX)[number][0];

function dire(voix: Voix) {
  if (voix !== "appareil") return void new Audio(`/voix/aube-${voix}.mp3`).play().catch(() => {});
  const u = new SpeechSynthesisUtterance("Le soleil se lève. Ouvrez les yeux.");
  u.lang = "fr-FR";
  u.rate = 0.85;
  u.voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("fr")) ?? null;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function useDecompte(depart: number) {
  const [s, setS] = useState(depart);
  useEffect(() => {
    const t = setInterval(() => setS((v) => (v > 0 ? v - 1 : depart)), 1000);
    return () => clearInterval(t);
  }, [depart]);
  return [s, setS] as const;
}

/** Côté Loup : les deux autres suivent ton choix, l'un après l'autre. */
function NuitLoup({ joueurs }: { joueurs: string[] }) {
  const [choix, setChoix] = useState<Record<number, number | undefined>>({ 3: 6 });
  const [fait, setFait] = useState(false);
  const [s] = useDecompte(35);
  const suite = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => suite.current.forEach(clearTimeout), []);
  if (fait) return <FermeLesYeux />;
  const loups = [1, 3, 9];
  return (
    <Meute
      cibles={joueurs.map((nom, id) => ({ id, nom })).filter((c) => !loups.includes(c.id))}
      loups={loups.map((id) => ({ id, nom: joueurs[id] }))}
      moi={1}
      choix={choix}
      s={s}
      onDevorer={() => setFait(true)}
      onChoix={(id) => {
        suite.current.forEach(clearTimeout);
        setChoix((c) => ({ ...c, 1: id }));
        suite.current = [3, 9].map((l, i) => setTimeout(() => setChoix((c) => ({ ...c, [l]: id })), 900 * (i + 1)));
      }}
    />
  );
}

export default function MaquettesLoup() {
  const [i, setI] = useState(0);
  const [pire, setPire] = useState(false);
  const [qui, setQui] = useState<Personnage>("voyante");
  const [hote, setHote] = useState(true);
  const [voix, setVoix] = useState<Voix>("conteuse");
  const [prise, setPrise] = useState(0);
  const joueurs = pire ? [...NOMS_PIRES, "Anne-Sophie"] : [...NOMS];
  const n = joueurs.length;
  const [compo, setCompo] = useState({ mode: "exact" as const, ...proposer(13, "exact") } as Parameters<Parameters<typeof Composition>[0]["onChange"]>[0]);
  const [s, setS] = useDecompte(222);
  const [prolonge, setProlonge] = useState(false);
  const vivants = joueurs.map((_, j) => ![4, 11].includes(j));
  const outil = "min-h-[44px] shrink-0 bg-noirceur px-[10px] text-[16px] font-semibold text-papier touche";
  const actif = "min-h-[44px] shrink-0 bg-papier px-[10px] text-[16px] font-semibold text-encre touche";
  const tv = i === 4 || i === 6;
  return (
    <MotionConfig reducedMotion="user">
      <PartieCtx.Provider value={{ joueurs } as unknown as Partie}><main className="relative grid h-dvh grid-rows-[minmax(0,1fr)] justify-items-center bg-noirceur sm:bg-nuit-haute">
        <div className={`flex h-full w-full min-w-0 flex-col pt-[env(safe-area-inset-top)] ${tv ? "max-w-[1400px]" : "sm:w-[430px] sm:max-h-[932px]"}`}>
          <nav aria-label="Outils de la maquette" className="shrink-0 bg-nuit-haute p-[4px]">
            <div className="flex gap-[4px]">
              <button type="button" className={outil} aria-label="Écran précédent" onClick={() => setI((i + ECRANS.length - 1) % ECRANS.length)}>&lt;</button>
              <select aria-label="Aller à l'écran" value={i} onChange={(e) => setI(Number(e.target.value))} className="h-[44px] min-w-0 flex-1 bg-noirceur px-[8px] text-[16px] text-papier">{ECRANS.map((e, k) => <option key={e} value={k}>{e}</option>)}</select>
              <button type="button" className={outil} aria-label="Écran suivant" onClick={() => setI((i + 1) % ECRANS.length)}>&gt;</button>
              <button type="button" aria-pressed={pire} className={pire ? actif : outil} onClick={() => { setPire(!pire); setCompo({ mode: "exact", ...proposer(pire ? 13 : 16, "exact") }); }}>Pire cas</button>
            </div>
            {(i === 1 || i === 5) && (
              <div className="mt-[4px] flex gap-[4px]">
                <select aria-label="Carte" value={qui} onChange={(e) => setQui(e.target.value as Personnage)} className="h-[44px] min-w-0 flex-1 bg-noirceur px-[8px] text-[16px] text-papier">{TOUS.map((p) => <option key={p} value={p}>{PERSONNAGES[p].nom}</option>)}</select>
                {i === 5 && <button type="button" aria-pressed={hote} className={hote ? actif : outil} onClick={() => setHote(!hote)}>Hôte</button>}
              </div>
            )}
          </nav>
          <div key={`${i}-${pire}`} className="relative min-h-0 flex-1 overflow-hidden fond-nuit [container-type:size]" data-cadre>
            {i === 0 && <Composition joueurs={n} {...compo} onChange={setCompo} onSuite={() => setI(1)} />}
            {i === 1 && <MaCarte key={qui} qui={qui} onVue={() => setI(2)} />}
            {i === 2 && <NuitLoup joueurs={joueurs} />}
            {i === 3 && <Endormi />}
            {i === 4 && (
              <div className="flex h-full flex-col justify-center gap-[16px]">
                <Reduit largeur={1920} hauteur={1080} className="mx-auto w-full max-w-[calc((100dvh-250px)*1.777)] shrink-0"><LeverTv key={prise} joueurs={joueurs} vivants={vivants} victime={6} qui="voyante" parler={() => prise > 0 && dire(voix)} /></Reduit>
                <div className="mx-auto flex w-full max-w-[430px] flex-col gap-[8px] px-[24px]">
                  <div role="group" aria-label="Voix du conteur" className="flex flex-wrap gap-[4px]">{VOIX.map(([v, nom]) => <button key={v} type="button" aria-pressed={voix === v} className={voix === v ? actif : outil} onClick={() => { setVoix(v); dire(v); }}>{nom}</button>)}</div>
                  <Bouton onClick={() => setPrise(prise + 1)}>Lever le jour, avec la voix</Bouton>
                </div>
              </div>
            )}
            {i === 5 && <Debat joueurs={joueurs} vivants={vivants} qui={qui} s={s} hote={hote} prolonge={prolonge} onProlonger={() => { setProlonge(true); setS(s + 60); }} onVoter={() => setS(8)} />}
            {i === 6 && (
              <div className="flex h-full flex-col justify-center gap-[16px]">
                <Reduit largeur={1920} hauteur={1080} className="mx-auto w-full max-w-[calc((100dvh-250px)*1.777)] shrink-0"><DebatTv joueurs={joueurs} vivants={vivants} s={s} /></Reduit>
                <div className="mx-auto w-full max-w-[430px] px-[24px]"><Second onClick={() => setS(8)}>Aller aux dernières secondes</Second></div>
              </div>
            )}
          </div>
        </div>
      </main></PartieCtx.Provider>
    </MotionConfig>
  );
}
