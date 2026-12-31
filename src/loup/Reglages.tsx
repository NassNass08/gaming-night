"use client";

import { useState, type ComponentProps } from "react";
import { Bouton, Second } from "@/components/Bouton";
import { Compteur, Segments } from "@/components/Reglage";
import { useAdresse } from "@/ecrans/Affiche";
import { useVrai } from "@/ecrans/Guichet";
import { minutes } from "@/components/ui";
import { blocage, LOUPS_EN_PLUS, NOIR_EN_PLUS, parDefaut, PRETS, type ReglagesLoup } from "@/lib/loup";
import { Portrait } from "./Carte";
import { Composition, Entete, Page } from "./ecrans";

const Choix = <T,>({ titre, ...reste }: { titre: string } & Omit<ComponentProps<typeof Segments<T>>, "nom">) => (
  <div><p className="pb-[8px] font-semibold">{titre}</p><Segments nom={titre} {...reste} /></div>
);

/** Trois écrans courts, déjà remplis : les personnages, les temps, la voix. */
export function PreparerLoup({ retour, fini }: { retour: () => void; fini: () => void }) {
  const v = useVrai();
  const { vue } = v;
  const n = vue.joueurs.filter((j) => !j.retire).length;
  const [page, setPage] = useState(0);
  const [r, setR] = useState<ReglagesLoup>(() => {
    const avant = vue.village?.reglages;
    if (!avant) return { ...parDefaut(n), voix: v.tv ? "tv" : "hote" };
    // On garde les temps ; la composition aussi, si le nombre de joueurs n'a pas changé.
    return blocage(n, avant.mode, avant.reserve, avant.loups) ? { ...avant, ...parDefaut(n), debat: avant.debat, nuit: avant.nuit, reveler: avant.reveler, voix: avant.voix } : avant;
  });
  const [essaye, setEssaye] = useState(false);
  const [entendu, setEntendu] = useState(false);
  const adresse = useAdresse();
  const revenir = <Second onClick={page ? () => setPage(page - 1) : retour}>Revenir en arrière</Second>;
  if (page === 0) return <Composition joueurs={n} mode={r.mode} reserve={r.reserve} loups={r.loups} offerts={PRETS.filter((p) => p !== "loup" && p !== "villageois")} onChange={(c) => setR({ ...r, ...c })} onSuite={() => setPage(1)} onRetour={retour} />;
  if (page === 1) {
    return (
      <Page action={<div className="space-y-[12px]">{revenir}<Bouton onClick={() => setPage(2)}>Vérifier la voix</Bouton></div>}>
        <Entete>Combien de temps ?</Entete>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[24px]">
          <div><p className="pb-[6px] text-center text-[18px] text-brume">Le débat du jour</p><Compteur grand nom="Durée du débat" valeur={r.debat} pas={30} min={60} max={600} ecrire={minutes} onChange={(debat) => setR({ ...r, debat })} /></div>
          <div>
            <Choix titre="Chaque personnage, la nuit" valeur={r.nuit} choisir={(nuit) => setR({ ...r, nuit })} options={[{ v: 15 as const, nom: <>Court<span className="block text-[15px] font-medium">15 s</span></> }, { v: 20 as const, nom: <>Normal<span className="block text-[15px] font-medium">20 s</span></> }, { v: 30 as const, nom: <>Long<span className="block text-[15px] font-medium">30 s</span></> }]} />
            <p className="pt-[6px] text-brume">Les loups ont {LOUPS_EN_PLUS + (r.reserve["loup-noir"] ? NOIR_EN_PLUS : 0)} s de plus.</p>
          </div>
          <Choix titre="Montrer la carte des morts" valeur={r.reveler} choisir={(reveler) => setR({ ...r, reveler })} options={[{ v: true, nom: "Oui" }, { v: false, nom: "Non" }]} />
        </div>
      </Page>
    );
  }
  const changer = (voix: ReglagesLoup["voix"]) => { setR({ ...r, voix }); setEssaye(false); setEntendu(false); };
  const lancer = async () => { if (await v.agir({ type: "lancer", partie: vue.partie.id, jeu: "loup", loup: r })) fini(); };
  return (
    <Page action={<div className="space-y-[12px]">{revenir}{entendu ? <Bouton onClick={lancer}>Lancer le Loup-Garou</Bouton> : <Bouton disabled={!essaye} onClick={() => setEntendu(true)}>On l&apos;entend bien</Bouton>}</div>}>
      <Entete>Vous m&apos;entendez ?</Entete>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-[16px]">
        <Portrait qui="chasseur" className="mx-auto min-h-0 w-[120px] shrink" />
        <Choix titre="Qui parle" valeur={r.voix} choisir={changer} options={[{ v: "tv" as const, nom: "La TV", ferme: !v.tv }, { v: "hote" as const, nom: "Ton téléphone" }]} />
        {!v.tv && <p className="leading-[1.25] text-brume">Pour la TV, ouvre {adresse}/tv/{vue.code} dessus.</p>}
        <Second disabled={r.voix === "tv" && !v.tv} onClick={() => { setEssaye(true); void v.agir({ type: "essai", ou: r.voix }); }}>Faire parler la voix</Second>
        <p className="font-semibold leading-[1.25]">Baissez la luminosité au minimum et gardez l&apos;écran allumé.</p>
        <p className="leading-[1.25] text-brume">La nuit, garde le doigt sur ton écran noir : la partie se met en pause.</p>
      </div>
    </Page>
  );
}
