"use client";

import { useEffect, useRef } from "react";
import { contexte } from "@/lib/son";
import { DECORS, decorDe, NOCTURNES, PHRASES, type Phrase } from "@/lib/village";
import type { Vue } from "@/lib/vue";

const chargees = new Map<string, Promise<AudioBuffer | null>>();
/** `id` : « voix/… » ou « sons/… ». */
function charger(c: AudioContext, id: string) {
  const deja = chargees.get(id);
  if (deja) return deja;
  const p = fetch(`/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => c.decodeAudioData(b)).catch(() => {
    // Réseau coupé : on réessaiera à la prochaine demande.
    chargees.delete(id);
    return null;
  });
  chargees.set(id, p);
  return p;
}

/** Joue une phrase ou un bruitage, à partir de `depuis` ms. Rend de quoi l'éteindre, en `fondu` secondes. */
function jouer(id: string, depuis = 0, fondu = 0.05): () => void {
  const c = contexte();
  if (!c) return () => {};
  // iPhone : sans ceci, l'interrupteur silencieux du téléphone couperait la voix.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  const sortie = new GainNode(c);
  sortie.connect(c.destination);
  let source: AudioBufferSourceNode | null = null;
  let coupee = false;
  const demande = performance.now();
  void charger(c, id).then((tampon) => {
    const avance = (depuis + performance.now() - demande) / 1000;
    if (!tampon || coupee || avance >= tampon.duration) return;
    source = new AudioBufferSourceNode(c, { buffer: tampon });
    source.connect(sortie);
    // Sous 150 ms de retard, on ne mange pas la première syllabe.
    source.start(0, avance < 0.15 ? 0 : avance);
  });
  return () => {
    coupee = true;
    sortie.gain.setTargetAtTime(0, c.currentTime, fondu / 3);
    try { source?.stop(c.currentTime + fondu * 2); } catch {}
  };
}

export const dire = (id: Phrase, depuis = 0) => jouer(`voix/${id}`, depuis);

/** Le fond sonore, en boucle : vent et grillons la nuit, vent et oiseaux le jour. Il couvre les doigts sur l'écran. Rend de quoi l'éteindre. */
function ambiance(nappe: "nuit" | "jour"): () => void {
  const c = contexte();
  if (!c) return () => {};
  const sortie = new GainNode(c, { gain: 0 });
  sortie.connect(c.destination);
  let source: AudioBufferSourceNode | null = null;
  let coupee = false;
  void charger(c, `sons/nappe-${nappe}`).then((buffer) => {
    if (!buffer || coupee) return;
    // Une demi-seconde de marge de chaque côté : le mp3 ajoute du silence aux bords.
    source = new AudioBufferSourceNode(c, { buffer, loop: true, loopStart: 0.5, loopEnd: 24.5 });
    source.connect(sortie);
    source.start(0, 0.5);
    sortie.gain.setTargetAtTime(1, c.currentTime, 1);
  });
  return () => {
    coupee = true;
    sortie.gain.cancelScheduledValues(c.currentTime);
    sortie.gain.setTargetAtTime(0, c.currentTime, 0.6);
    try { source?.stop(c.currentTime + 4); } catch {}
  };
}

/** Le conteur : un seul appareil parle, à l'heure du serveur. `moi` : ma position, -1 pour la TV. */
export function useConteur(vue: Vue | undefined, maintenant: () => number, moi: number) {
  const l = vue?.loup ?? null;
  const parle = l !== null && l.voix === moi;
  const pause = vue ? vue.pause !== null || vue.minuit.gele !== null : false;
  const nappe = l === null || l.phase === "aube" ? (l ? "jour" : null) : NOCTURNES.includes(l.phase) ? "nuit" : ["annonce", "relire", "debat"].includes(l.phase) ? "jour" : null;
  const essai = useRef<number | null>(null);
  const redites = useRef<number | null>(null);
  const derniere = useRef<Phrase | null>(null);

  // Tout est chargé dès la distribution : un réseau lent ne coupe pas la parole.
  useEffect(() => {
    const c = parle ? contexte() : null;
    if (c) for (const id of [...Object.values(DECORS).map((d) => `sons/${d.son}`), "sons/nappe-nuit", "sons/nappe-jour", ...Object.keys(PHRASES).map((p) => `voix/${p}`)]) void charger(c, id);
  }, [parle]);

  const cle = l && parle && !pause ? `${vue!.partie.id}:${l.n}:${vue!.debut}:${l.dits.map((d) => `${d.id}@${d.a}`).join()}` : null;
  useEffect(() => {
    if (!cle || !l) return;
    const depart = vue!.debut;
    const coupes: (() => void)[] = [];
    for (const d of l.dits) {
      const decor = decorDe(d.id);
      if (decor) {
        const avant = depart + d.a - decor.avant - maintenant();
        const h = setTimeout(() => coupes.push(jouer(`sons/${decor.son}`, Math.max(0, maintenant() - depart - d.a + decor.avant), 2)), Math.max(0, avant));
        coupes.push(() => clearTimeout(h));
      }
      const attente = depart + d.a - maintenant();
      // Déjà dite en entier : un rechargement ne la répète pas.
      if (-attente >= PHRASES[d.id].ms) { derniere.current = d.id; continue; }
      const h = setTimeout(() => {
        derniere.current = d.id;
        coupes.push(dire(d.id, Math.max(0, maintenant() - depart - d.a)));
      }, Math.max(0, attente));
      coupes.push(() => clearTimeout(h));
    }
    return () => coupes.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clé résume tout ce qui compte
  }, [cle]);

  useEffect(() => (parle && nappe && !pause ? ambiance(nappe) : undefined), [parle, nappe, pause]);

  const repetitions = l?.repetitions ?? null;
  useEffect(() => {
    const avant = redites.current;
    redites.current = repetitions;
    if (parle && avant !== null && repetitions !== null && repetitions > avant && derniere.current) return dire(derniere.current);
  }, [repetitions, parle]);

  const n = vue?.essai.n ?? null;
  const ici = vue?.essai.ici ?? false;
  useEffect(() => {
    const avant = essai.current;
    essai.current = n;
    if (avant !== null && n !== null && n > avant && ici) return dire("essai");
  }, [n, ici]);
}
