// Sons synthétisés : aucun fichier à charger, rien qui puisse manquer le soir même.
let ctx: AudioContext | null = null;

const MUET = "muet";
export const estMuet = () => { try { return localStorage.getItem(MUET) === "1"; } catch { return false; } };
/** Coupe ou remet le son et la vibration de ce téléphone. */
export const couperSon = (oui: boolean) => { try { localStorage.setItem(MUET, oui ? "1" : "0"); } catch {} };

const audio = () => (estMuet() ? null : contexte());
/** Même coupé par son propriétaire, un téléphone qui prête sa voix au conteur doit s'entendre. */
export function contexte() {
  if (typeof window === "undefined") return null;
  try {
    ctx ??= new AudioContext();
    // Avant le premier vrai toucher, le navigateur refuse : le geste reste valable, en silence.
    // « interrupted » : un iPhone verrouillé puis rouvert.
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** À appeler dans un vrai toucher : sans lui, le navigateur garde l'écran muet. Rend vrai si le son est prêt. */
export async function reveillerSon() {
  const c = audio();
  await c?.resume().catch(() => {});
  return c?.state === "running";
}

function souffle(c: AudioContext, duree: number) {
  const tampon = c.createBuffer(1, Math.ceil(c.sampleRate * duree), c.sampleRate);
  const d = tampon.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const source = c.createBufferSource();
  source.buffer = tampon;
  return source;
}

/** La cire qui coule. Renvoie de quoi l'arrêter. */
export function sonCire(): () => void {
  const c = audio();
  if (!c) return () => {};
  const t = c.currentTime;
  const s = souffle(c, 0.8);
  const f = new BiquadFilterNode(c, { type: "bandpass", frequency: 300, Q: 1.2 });
  f.frequency.exponentialRampToValueAtTime(1100, t + 0.7);
  const g = new GainNode(c, { gain: 0.0001 });
  g.gain.exponentialRampToValueAtTime(0.07, t + 0.65);
  s.connect(f).connect(g).connect(c.destination);
  s.start();
  return () => {
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setTargetAtTime(0, c.currentTime, 0.02);
    s.stop(c.currentTime + 0.1);
  };
}

/** Le sceau qui claque : un coup sourd et un claquement sec. */
export function sonSceau() {
  try {
    if (!estMuet()) navigator.vibrate?.([20]);
  } catch {}
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = new OscillatorNode(c, { frequency: 170 });
  o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
  const go = new GainNode(c, { gain: 0.7 });
  go.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(go).connect(c.destination);
  o.start();
  o.stop(t + 0.25);
  const s = souffle(c, 0.06);
  const gs = new GainNode(c, { gain: 0.3 });
  gs.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  s.connect(new BiquadFilterNode(c, { type: "highpass", frequency: 1400 })).connect(gs).connect(c.destination);
  s.start();
}

/** « Une enveloppe vient d'arriver » : deux coups de sonnette de guichet. */
export function sonEnveloppe() {
  const c = audio();
  if (!c) return;
  [0, 0.28].forEach((retard, i) => {
    [1318, 2637, 3951].forEach((hz, h) => {
      const t = c.currentTime + retard;
      const o = new OscillatorNode(c, { frequency: hz * (i ? 1.335 : 1) });
      const g = new GainNode(c, { gain: 0 });
      g.gain.setValueAtTime(0.16 / (h + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 1.2);
    });
  });
}

/** Minuit : le sceau géant, puis douze coups qui se chevauchent. */
export function sonMinuit() {
  sonSceau();
  const c = audio();
  if (!c) return;
  for (let i = 0; i < 12; i++) {
    const t = c.currentTime + 0.35 + i * 0.42;
    [262, 523, 659, 1048].forEach((hz, h) => {
      const o = new OscillatorNode(c, { frequency: hz });
      const g = new GainNode(c, { gain: 0 });
      g.gain.setValueAtTime(0.12 / (h + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 1.5);
    });
  }
}
