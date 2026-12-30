// Sons synthétisés : aucun fichier à charger, rien qui puisse manquer le soir même.
let ctx: AudioContext | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  try {
    ctx ??= new AudioContext();
    // Avant le premier vrai toucher, le navigateur refuse : le geste reste valable, en silence.
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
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
    navigator.vibrate?.([20]);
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
