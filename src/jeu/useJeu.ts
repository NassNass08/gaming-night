"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DECOMPTE } from "@/lib/enveloppes";
import { VOEUX, type Action, type Etape } from "@/lib/moteur";
import type { Partie } from "@/lib/partie";
import type { Motif } from "@/components/Timbre";
import type { Phase, PhaseId } from "@/lib/phases";
import type { Vue } from "@/lib/vue";
import { NOCTURNES } from "@/lib/village";

export type Reponse = { t: number; absents: number[]; tv: boolean; vue?: Vue; reprise?: string; code?: string };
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
  loup: () => ({ id: "lg-jour", chapitre: "Loup-Garou" }),
  enquete: () => ({ id: "tr-ecriture", chapitre: "Trouve la règle" }),
  anonymes: () => ({ id: "la-ecriture", chapitre: "Lettres anonymes" }),
  bilan: () => ({ id: "pv-bilan", chapitre: "Fin de la partie" }),
  bonus: () => ({ id: "pod-bonus", chapitre: "Podium" }),
  moments: () => ({ id: "pod-moments", chapitre: "Podium" }),
  podium: () => ({ id: "pod-podium", chapitre: "Podium" }),
};

type Scene = { id: PhaseId; chapitre: string; motif: Motif; debut: number; fin: number | null; reponse?: true };

/** Ce que cet écran montre à l'heure `t`. Minuit se calcule ici, sans le serveur : le réseau peut saturer. */
function sceneDe(vue: Vue, t: number): Scene {
  const { heure, vote } = vue.minuit;
  const minuit = { chapitre: "Minuit", motif: "minuit", reponse: true } as const;
  if (heure !== null && t >= heure - DECOMPTE && t < heure) return { id: "minuit-decompte", debut: heure - DECOMPTE, fin: heure, ...minuit };
  if (heure !== null && t >= heure && t < heure + VOEUX) return { id: "minuit-voeux", debut: heure, fin: heure + VOEUX, ...minuit };
  if (vote) return { id: "minuit-vote", debut: vote.debut, fin: vote.fin, ...minuit };
  if (vue.etape === "libre") {
    const lettres = { chapitre: "Courrier", motif: "enveloppes" } as const;
    const v = vue.vague;
    if (vue.annonce) return { id: "env-annonce", debut: vue.annonce.debut, fin: vue.annonce.fin, ...lettres };
    if (v && t >= v.debut) {
      if (vue.moi === null) return { id: t < v.debut + 12_000 ? "env-arrivee" : "env-lettre", debut: v.debut, fin: v.fin, ...lettres };
      if (v.lecture !== null) return { id: "env-lettre", debut: v.lecture - 45_000, fin: v.monChoix ? null : v.lecture, reponse: true, ...lettres };
      if (v.table.includes(vue.moi) && !vue.attente && t < v.fin) return { id: "env-arrivee", debut: v.debut, fin: v.fin, reponse: true, ...lettres };
    }
  }
  if (vue.loup) {
    // La nuit, toute feuille ouverte se ferme : rien ne doit éclairer un visage.
    const { phase, action } = vue.loup;
    const nuit = NOCTURNES.includes(phase);
    return { id: nuit ? "lg-nuit" : "lg-jour", chapitre: "Loup-Garou", motif: "loup", debut: vue.debut + action, fin: vue.fin, ...(nuit || phase === "tir" ? { reponse: true as const } : {}) };
  }
  if (vue.enquete) {
    const { phase } = vue.enquete;
    const id = ({ ecriture: "tr-ecriture", enquete: "tr-enquete", essai: "tr-essai", verdict: "tr-essai", fin: "tr-revel" } as const)[phase];
    return { id, chapitre: "Trouve la règle", motif: "regle", debut: vue.debut, fin: vue.fin };
  }
  if (vue.anonymes) {
    const { phase } = vue.anonymes;
    return { id: `la-${phase}`, chapitre: "Lettres anonymes", motif: "anonymes", debut: vue.debut, fin: vue.fin, ...(phase === "ecriture" || phase === "vote" ? { reponse: true as const } : {}) };
  }
  const { id, chapitre } = PHASES[vue.etape](vue.manche?.finale ?? false);
  const jeu = /^(pv|fin)-/.test(id);
  return {
    id,
    chapitre: jeu && vue.etape !== "bilan" ? (vue.manche?.finale ? "Grande Finale" : "Partage ou Vol") : chapitre,
    motif: vue.etape === "bilan" && (vue.partie.derniere === "loup" || vue.partie.derniere === "anonymes") ? vue.partie.derniere : jeu ? "partage" : "poste",
    debut: vue.debut,
    fin: vue.fin,
    ...(vue.etape === "choix" ? { reponse: true as const } : {}),
  };
}

const enJeu = (vue: Vue) => !["salon", "libre", "bonus", "moments", "podium"].includes(vue.etape);
/** Le guichet doit choisir : minuit approche et un jeu est en cours. */
const minuitDabord = (vue: Vue, t: number) => vue.minuit.avertir !== null && t >= vue.minuit.avertir && enJeu(vue) && !vue.minuit.vote;

/** Tout ce qui change à l'écran sans que le serveur parle. */
function battement(vue: Vue, t: number) {
  const s = sceneDe(vue, t);
  const secondes = [vue.poche.mission, vue.poche.pacte].map((x) => (x?.fin ? Math.ceil((x.fin - t) / 1000) : ""));
  return [s.id, vue.loup?.action ? t >= s.debut : "", s.fin === null || (vue.pause !== null && !s.id.startsWith("minuit")) ? "" : Math.ceil((s.fin - t) / 1000), minuitDabord(vue, t), s.id === "libre" ? secondes.join() : "", vue.retour ? Math.max(0, Math.ceil((vue.retour.fin - t) / 1000)) : ""].join();
}

/** Relit la partie sur le serveur et la présente aux écrans. `tv` : code de la soirée à suivre sans y jouer. */
export function useJeu(tv?: string) {
  const [recu, setRecu] = useState<{ vue: Vue; reprise: string } | null>(null);
  const [absents, setAbsents] = useState<number[]>([]);
  const [tvLa, setTvLa] = useState(false);
  const [statut, setStatut] = useState<Statut>("charge");
  const [reseauPerdu, setReseauPerdu] = useState(false);
  const [refus, setRefus] = useState("");
  const [avis, setAvis] = useState<Vue["avis"] | null>(null);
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
    setTvLa(r.tv);
    setReseauPerdu(false);
    // Une réponse lente ne fait jamais reculer la partie. Une autre soirée remplace tout.
    if (r.vue && (!vueRef.current || vueRef.current.code !== r.vue.code || r.vue.v >= vueRef.current.v)) {
      const avant = vueRef.current;
      if (avant?.code === r.vue.code) {
        // Un téléphone resté sans réseau apprend en revenant ce que l'hôte a fait.
        if (avant.avis.n !== r.vue.avis.n) setAvis(r.vue.avis);
        if (avant.resync !== r.vue.resync) {
          mesures.current = mesures.current.slice(-1);
          setScelle(null);
          setRefus("");
        }
      }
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
      // La TV est seule à relire souvent : elle doit parler dès qu'on le lui demande.
      const calme = !tv && vue?.etape === "libre" && !vue.vague && !vue.annonce && !vue.temoin && !vue.minuit.vote && !vue.poche.mission?.attend && !vue.poche.pacte;
      let delai = calme && !echec ? TEMPS_LIBRE : EN_JEU;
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
      return { code: r.reponse.code };
    }
    setScelle(null);
    setRefus(r.message);
    return null;
  }, [recevoir]);

  useEffect(() => {
    if (!avis) return;
    // Une phrase plus récente a pu arriver à l'instant : la minuterie de l'ancienne ne l'efface pas.
    const h = setTimeout(() => setAvis((a) => (a === avis ? null : a)), 5000);
    return () => clearTimeout(h);
  }, [avis]);

  useEffect(() => {
    if (!refus) return;
    const h = setTimeout(() => setRefus((r) => (r === refus ? "" : r)), 3500);
    return () => clearTimeout(h);
  }, [refus]);

  // L'écran se redessine quand la seconde ou la scène change, pas plus.
  const vue = recu?.vue;
  useEffect(() => {
    if (!vue) return;
    let dernier = battement(vue, maintenant());
    const h = setInterval(() => {
      const b = battement(vue, maintenant());
      if (b !== dernier) { dernier = b; battre((n) => n + 1); }
    }, 100);
    return () => clearInterval(h);
  }, [vue, maintenant]);

  let partie: Partie | null = null;
  if (vue) {
    // eslint-disable-next-line react-hooks/refs -- `battre` redessine à chaque seconde du serveur
    const t = maintenant();
    const scene = sceneDe(vue, t);
    const minuit = scene.id.startsWith("minuit");
    const duree = scene.fin === null ? null : Math.round((scene.fin - scene.debut) / 1000);
    const heure = minuit ? t : (vue.pause ?? t);
    const reste = scene.fin === null ? 0 : Math.min(duree!, Math.max(0, Math.ceil((scene.fin - heure) / 1000)));
    const phase: Phase = { id: scene.id, nom: scene.chapitre, chapitre: scene.chapitre, motif: scene.motif, duree, ...(scene.reponse ? { reponse: true as const } : {}) };
    const moi = vue.moi ?? -1;
    const m = vue.manche;
    const v = vue.vague;
    const prefixe = m?.finale ? "fin" : "pv";
    // Une décision à la fois : ce que le serveur a noté, sinon ce que je viens de sceller.
    const [question, cle, note] = minuit
      ? (["minuit-vote", `vote:${vue.minuit.heure}`, vue.minuit.vote?.monVote] as const)
      : v
        ? (["env-lettre", `vague:${vue.code}:${v.n}`, v.monChoix] as const)
        : ([`${prefixe}-choix`, `${vue.code}:${vue.partie.id}:${m?.numero}`, m?.monChoix] as const);
    const choix = note ?? (scelle?.cle === cle ? scelle.valeur : null);
    partie = {
      vrai: { vue, absents: vue.joueurs.flatMap((j, i) => (absents.includes(j.siege) ? [i] : [])), reprise: recu.reprise, reseauPerdu, minuitDabord: minuitDabord(vue, t), maintenant, avis: avis?.texte ?? "", tv: tvLa, agir },
      pire: false,
      // « Léa B. » ne se coupe jamais avant son initiale.
      joueurs: vue.joueurs.map((j) => j.nom.replace(/ (?=\p{L}\.?$)/u, "\u00a0")),
      phase,
      phases: [phase],
      t: scene.fin === null ? Math.max(0, Math.floor((heure - scene.debut) / 1000)) : duree! - reste,
      manuel: moi,
      reponses: { ...(choix ? { [`${question}:${moi}`]: choix } : {}), ...(m ? { [`${prefixe}-rencontre:${moi}`]: String(m.monEcoute) } : {}) },
      repondre: (id, _, valeur) => {
        if (id === "env-arrivee") return v ? void agir({ type: "decacheter", vague: v.n }) : undefined;
        if (id.endsWith("-rencontre")) return m ? void agir({ type: "ecouter", partie: vue.partie.id, manche: m.numero, paire: Number(valeur) }) : undefined;
        setScelle({ cle, valeur });
        if (id === "minuit-vote") void agir({ type: "voter", valeur: valeur as "A" | "B" });
        else if (id === "env-lettre") void (v && agir({ type: "sceller", vague: v.n, valeur: valeur as "A" | "B" }));
        else if (m) void agir({ type: "choisir", partie: vue.partie.id, manche: m.numero, valeur });
      },
      suivant: () => {},
      nommer: () => {},
    };
  }
  return { partie, statut, refus, entrer, maintenant };
}

/** L'écran reste allumé pendant un jeu : un téléphone qui s'endort raterait son choix. Rend vrai si le téléphone refuse. */
export function useEcranAllume(actif: boolean) {
  const [refuse, setRefuse] = useState(false);
  useEffect(() => {
    if (!actif) return;
    if (!("wakeLock" in navigator)) {
      const h = setTimeout(() => setRefuse(true));
      return () => clearTimeout(h);
    }
    let verrou: WakeLockSentinel | undefined;
    let vivant = true;
    const demander = async () => {
      if (document.hidden) return;
      try {
        verrou = await navigator.wakeLock.request("screen");
        setRefuse(false);
        if (!vivant) void verrou.release();
      } catch {
        setRefuse(true);
      }
    };
    void demander();
    document.addEventListener("visibilitychange", demander);
    return () => {
      vivant = false;
      document.removeEventListener("visibilitychange", demander);
      void verrou?.release().catch(() => {});
    };
  }, [actif]);
  return refuse;
}
