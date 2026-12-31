"use client";

import { useEffect, useRef } from "react";
import { contexte } from "@/lib/son";
import { NOCTURNES, PHRASES, type Phrase } from "@/lib/village";
import type { Vue } from "@/lib/vue";

const chargees = new Map<Phrase, Promise<AudioBuffer | null>>();
function charger(c: AudioContext, id: Phrase) {
  const deja = chargees.get(id);
  if (deja) return deja;
  const p = fetch(`/voix/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => c.decodeAudioData(b)).catch(() => {
    // Réseau coupé : on réessaiera à la prochaine demande.
    chargees.delete(id);
    return null;
  });
  chargees.set(id, p);
  return p;
}

/** Joue une phrase, à partir de `depuis` ms. Rend de quoi la couper. */
export function dire(id: Phrase, depuis = 0): () => void {
  const c = contexte();
  if (!c) return () => {};
  // iPhone : sans ceci, l'interrupteur silencieux du téléphone couperait la voix.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  let source: AudioBufferSourceNode | null = null;
  let coupee = false;
  const demande = performance.now();
  void charger(c, id).then((tampon) => {
    const avance = (depuis + performance.now() - demande) / 1000;
    if (!tampon || coupee || avance >= tampon.duration) return;
    source = new AudioBufferSourceNode(c, { buffer: tampon });
    source.connect(c.destination);
    // Sous 150 ms de retard, on ne mange pas la première syllabe.
    source.start(0, avance < 0.15 ? 0 : avance);
  });
  return () => {
    coupee = true;
    try { source?.stop(); } catch {}
  };
}

/** Vent, chouette, bois qui craque : couvre les doigts sur l'écran. Rend de quoi l'éteindre. */
function ambiance(): () => void {
  const c = contexte();
  if (!c) return () => {};
  const sortie = new GainNode(c, { gain: 0.0001 });
  sortie.gain.exponentialRampToValueAtTime(1, c.currentTime + 3);
  sortie.connect(c.destination);
  const bruit = c.createBuffer(1, c.sampleRate * 6, c.sampleRate);
  const d = bruit.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const arrets: (() => void)[] = [];
  // Le vent : deux souffles qui enflent chacun à son rythme.
  for (const [hz, q, force, rythme] of [[260, 0.6, 0.1, 0.07], [620, 1.4, 0.035, 0.11]]) {
    const s = new AudioBufferSourceNode(c, { buffer: bruit, loop: true });
    const g = new GainNode(c, { gain: force });
    const houle = new OscillatorNode(c, { frequency: rythme });
    houle.connect(new GainNode(c, { gain: force * 0.6 })).connect(g.gain);
    s.connect(new BiquadFilterNode(c, { type: "bandpass", frequency: hz, Q: q })).connect(g).connect(sortie);
    s.start();
    houle.start();
    arrets.push(() => { s.stop(); houle.stop(); });
  }
  const chouette = () => {
    [0, 0.55, 0.8].forEach((r, i) => {
      const t = c.currentTime + r;
      const o = new OscillatorNode(c, { frequency: 390 - i * 8 });
      const g = new GainNode(c, { gain: 0 });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.08);
      g.gain.linearRampToValueAtTime(0, t + (i === 2 ? 0.7 : 0.22));
      o.connect(g).connect(sortie);
      o.start(t);
      o.stop(t + 0.8);
    });
  };
  const bois = () => {
    const t = c.currentTime;
    const s = new AudioBufferSourceNode(c, { buffer: bruit });
    const g = new GainNode(c, { gain: 0.22 });
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
    s.connect(new BiquadFilterNode(c, { type: "bandpass", frequency: 900 + Math.random() * 700, Q: 3 })).connect(g).connect(sortie);
    s.start(t, Math.random() * 5);
    s.stop(t + 0.1);
  };
  let h: ReturnType<typeof setTimeout>;
  const suite = () => { h = setTimeout(() => { if (Math.random() < 0.35) chouette(); else bois(); suite(); }, 3000 + Math.random() * 9000); };
  suite();
  return () => {
    clearTimeout(h);
    sortie.gain.cancelScheduledValues(c.currentTime);
    sortie.gain.setTargetAtTime(0, c.currentTime, 0.5);
    setTimeout(() => arrets.forEach((f) => f()), 2500);
  };
}

/** Le conteur : un seul appareil parle, à l'heure du serveur. `moi` : ma position, -1 pour la TV. */
export function useConteur(vue: Vue | undefined, maintenant: () => number, moi: number) {
  const l = vue?.loup ?? null;
  const parle = l !== null && l.voix === moi;
  const pause = vue ? vue.pause !== null || vue.minuit.gele !== null : false;
  const nuit = l !== null && NOCTURNES.includes(l.phase) && l.phase !== "aube";
  const essai = useRef<number | null>(null);
  const redites = useRef<number | null>(null);
  const derniere = useRef<Phrase | null>(null);

  // Tout est chargé dès la distribution : un réseau lent ne coupe pas la parole.
  useEffect(() => {
    const c = parle ? contexte() : null;
    if (c) for (const id of Object.keys(PHRASES) as Phrase[]) void charger(c, id);
  }, [parle]);

  const cle = l && parle && !pause ? `${vue!.partie.id}:${l.n}:${vue!.debut}:${l.dits.map((d) => `${d.id}@${d.a}`).join()}` : null;
  useEffect(() => {
    if (!cle || !l) return;
    const depart = vue!.debut;
    const coupes: (() => void)[] = [];
    for (const d of l.dits) {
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

  useEffect(() => (parle && nuit && !pause ? ambiance() : undefined), [parle, nuit, pause]);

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
