"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Action, Etape } from "@/lib/moteur";
import type { Partie } from "@/lib/partie";
import type { Phase, PhaseId } from "@/lib/phases";
import type { Vue } from "@/lib/vue";

export type Reponse = { t: number; absents: number[]; vue?: Vue; reprise?: string };
export type Statut = "charge" | "dehors" | "dedans";

const EN_JEU = 1000;
const TEMPS_LIBRE = 4000;
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Envoie une demande jusqu'à ce que le serveur réponde. Même identifiant à chaque essai : elle ne compte qu'une fois. */
export async function envoyer(adresse: string, corps: object, limite = 30_000): Promise<{ ok: true; reponse: Reponse } | { ok: false; statut: number; message: string }> {
  const fin = Date.now() + limite;
  for (;;) {
    try {
      const r = await fetch(adresse, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(5000) });
      if (r.ok) return { ok: true, reponse: await r.json() };
      if (r.status < 500) return { ok: false, statut: r.status, message: (await r.json().catch(() => null))?.message ?? "Demande refusée." };
    } catch {}
    if (Date.now() > fin) return { ok: false, statut: 0, message: "Pas de réseau. Réessaie." };
    await attendre(600);
  }
}

const PHASES: Record<Etape, (finale: boolean) => { id: PhaseId; chapitre: string }> = {
  salon: () => ({ id: "salon", chapitre: "Le salon" }),
  libre: () => ({ id: "libre", chapitre: "Temps libre" }),
  rencontre: (f) => ({ id: f ? "fin-rencontre" : "pv-rencontre", chapitre: "Rencontre" }),
  nego: (f) => ({ id: f ? "fin-nego" : "pv-nego", chapitre: "Négociation" }),
  choix: (f) => ({ id: f ? "fin-choix" : "pv-choix", chapitre: "Choix" }),
  revel: (f) => ({ id: f ? "fin-revel" : "pv-revel", chapitre: "Révélation" }),
  bilan: () => ({ id: "pv-bilan", chapitre: "Fin du jeu" }),
  bonus: () => ({ id: "pod-bonus", chapitre: "Podium" }),
  moments: () => ({ id: "pod-moments", chapitre: "Podium" }),
  podium: () => ({ id: "pod-podium", chapitre: "Podium" }),
};

function phaseDe(vue: Vue): Phase {
  const { id, chapitre } = PHASES[vue.etape](vue.manche?.finale ?? false);
  const jeu = /^(pv|fin)-/.test(id);
  return {
    id,
    nom: chapitre,
    chapitre: jeu && vue.etape !== "bilan" ? (vue.manche?.finale ? "Grande Finale" : "Partage ou Vol") : chapitre,
    motif: jeu ? "partage" : "poste",
    duree: vue.fin === null ? null : Math.round((vue.fin - vue.debut) / 1000),
    ...(vue.etape === "choix" ? { reponse: true as const } : {}),
  };
}

/** Relit la partie sur le serveur et la présente aux écrans. `tv` : code de la soirée à suivre sans y jouer. */
export function useJeu(tv?: string) {
  const [recu, setRecu] = useState<{ vue: Vue; reprise: string } | null>(null);
  const [absents, setAbsents] = useState<number[]>([]);
  const [statut, setStatut] = useState<Statut>("charge");
  const [reseauPerdu, setReseauPerdu] = useState(false);
  const [refus, setRefus] = useState("");
  const [scelle, setScelle] = useState<{ cle: string; valeur: string } | null>(null);
  const [, battre] = useState(0);

  const vueRef = useRef<Vue | null>(null);
  const mesures = useRef<{ ecart: number; trajet: number }[]>([]);
  const ecart = useRef(0);
  /** Change quand on entre ailleurs : une lecture partie avant ne compte plus. */
  const place = useRef(0);
  const relancer = useRef<() => void>(() => {});
  const maintenant = useCallback(() => Date.now() + ecart.current, []);

  const recevoir = useCallback((r: Reponse, envoyeeA?: number) => {
    if (envoyeeA !== undefined) {
      // L'heure du serveur, prise au milieu de l'aller-retour. La mesure la plus rapide est la plus juste.
      const trajet = Date.now() - envoyeeA;
      mesures.current = [...mesures.current.slice(-7), { ecart: r.t - envoyeeA - trajet / 2, trajet }];
      ecart.current = mesures.current.reduce((a, b) => (b.trajet < a.trajet ? b : a)).ecart;
    }
    setAbsents((a) => (a.join() === r.absents.join() ? a : r.absents));
    setReseauPerdu(false);
    // Une réponse lente ne fait jamais reculer la partie. Une autre soirée remplace tout.
    if (r.vue && (!vueRef.current || vueRef.current.code !== r.vue.code || r.vue.v >= vueRef.current.v)) {
      vueRef.current = r.vue;
      setRecu((avant) => ({ vue: r.vue!, reprise: r.reprise ?? avant?.reprise ?? "" }));
    }
    setStatut("dedans");
  }, []);

  useEffect(() => {
    let minuteur: ReturnType<typeof setTimeout>;
    let vivant = true;
    let enCours = false;
    let echecs = 0;

    async function lire() {
      clearTimeout(minuteur);
      if (enCours || !vivant || document.hidden) return;
      enCours = true;
      const depart = Date.now();
      const ici = place.current;
      try {
        const v = vueRef.current?.v ?? 0;
        const r = await fetch(tv ? `/api/tv/${tv}?v=${v}` : `/api/etat?v=${v}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
        const perimee = ici !== place.current;
        if (!vivant) return;
        if (!perimee && (r.status === 401 || r.status === 404)) {
          vueRef.current = null;
          setRecu(null);
          setStatut("dehors");
          enCours = false;
          return;
        }
        if (!perimee && !r.ok) throw new Error(String(r.status));
        const lu = perimee ? null : await r.json();
        if (lu && ici === place.current) recevoir(lu, depart);
        echecs = 0;
      } catch {
        if (++echecs >= 2) setReseauPerdu(true);
      }
      enCours = false;
      prochaine(echecs > 0);
    }

    function prochaine(echec: boolean) {
      clearTimeout(minuteur);
      if (!vivant || document.hidden) return;
      const vue = vueRef.current;
      let delai = vue?.etape === "libre" && !echec ? TEMPS_LIBRE : EN_JEU;
      // L'heure de la suite est connue : on est là pile au moment où elle tombe.
      if (vue?.relire && !echec) delai = Math.min(delai, Math.max(60, vue.relire - maintenant() + 25));
      minuteur = setTimeout(lire, delai);
    }

    const revenir = () => (document.hidden ? clearTimeout(minuteur) : void lire());
    relancer.current = () => { if (!enCours) prochaine(false); };
    void lire();
    document.addEventListener("visibilitychange", revenir);
    window.addEventListener("pageshow", revenir);
    window.addEventListener("online", revenir);
    return () => {
      vivant = false;
      clearTimeout(minuteur);
      document.removeEventListener("visibilitychange", revenir);
      window.removeEventListener("pageshow", revenir);
      window.removeEventListener("online", revenir);
    };
  }, [tv, recevoir, maintenant]);

  const entrer = useCallback((r: Reponse) => {
    place.current++;
    vueRef.current = null;
    recevoir(r);
    relancer.current();
  }, [recevoir]);

  const agir = useCallback(async (action: Action) => {
    const r = await envoyer("/api/action", { id: crypto.randomUUID(), action });
    if (r.ok) {
      recevoir(r.reponse);
      relancer.current();
    } else {
      setScelle(null);
      setRefus(r.message);
    }
  }, [recevoir]);

  useEffect(() => {
    if (!refus) return;
    const h = setTimeout(() => setRefus(""), 3500);
    return () => clearTimeout(h);
  }, [refus]);

  // Les chronos : l'écran se redessine quand la seconde change, pas plus.
  const vue = recu?.vue;
  useEffect(() => {
    if (!vue || vue.fin === null || vue.pause !== null) return;
    let derniere = NaN;
    const h = setInterval(() => {
      const s = Math.ceil((vue.fin! - maintenant()) / 1000);
      if (s !== derniere) { derniere = s; battre((n) => n + 1); }
    }, 100);
    return () => clearInterval(h);
  }, [vue, maintenant]);

  const phase = useMemo(() => (vue ? phaseDe(vue) : null), [vue]);
  let partie: Partie | null = null;
  if (vue && phase) {
    const moi = vue.moi ?? -1;
    const m = vue.manche;
    const cle = `${vue.code}:${vue.instant.split(":")[0]}:${m?.numero}`;
    const choix = m?.monChoix ?? (scelle?.cle === cle ? scelle.valeur : null);
    const prefixe = m?.finale ? "fin" : "pv";
    const duree = phase.duree ?? 0;
    // eslint-disable-next-line react-hooks/refs -- `battre` redessine à chaque seconde du serveur
    const heure = vue.pause ?? maintenant();
    const reste = vue.fin === null ? 0 : Math.min(duree, Math.max(0, Math.ceil((vue.fin - heure) / 1000)));
    partie = {
      vrai: { vue, absents: vue.joueurs.flatMap((j, i) => (absents.includes(j.siege) ? [i] : [])), reprise: recu.reprise, reseauPerdu, maintenant, agir },
      pire: false,
      // « Léa B. » ne se coupe jamais avant son initiale.
      joueurs: vue.joueurs.map((j) => j.nom.replace(/ (?=\p{L}\.?$)/u, "\u00a0")),
      phase,
      phases: [phase],
      t: duree - reste,
      manuel: moi,
      roleManuel: "suspect",
      reponses: { ...(choix ? { [`${prefixe}-choix:${moi}`]: choix } : {}), ...(m ? { [`${prefixe}-rencontre:${moi}`]: String(m.monEcoute) } : {}) },
      rates: 0,
      trouvee: null,
      fautes: {},
      repondre: (id, _, valeur) => {
        if (!m) return;
        if (id.endsWith("-rencontre")) return void agir({ type: "ecouter", manche: m.numero, paire: Number(valeur) });
        setScelle({ cle, valeur });
        void agir({ type: "choisir", manche: m.numero, valeur });
      },
      suivant: () => {},
      signaler: () => {},
      tenter: () => {},
      juger: () => {},
      nommer: () => {},
    };
  }
  return { partie, statut, refus, entrer };
}

/** L'écran reste allumé pendant un jeu : un téléphone qui s'endort raterait son choix. */
export function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !("wakeLock" in navigator)) return;
    let verrou: WakeLockSentinel | undefined;
    let vivant = true;
    const demander = async () => {
      if (document.hidden) return;
      try {
        verrou = await navigator.wakeLock.request("screen");
        if (!vivant) void verrou.release();
      } catch {}
    };
    void demander();
    document.addEventListener("visibilitychange", demander);
    return () => {
      vivant = false;
      document.removeEventListener("visibilitychange", demander);
      void verrou?.release().catch(() => {});
    };
  }, [actif]);
}
