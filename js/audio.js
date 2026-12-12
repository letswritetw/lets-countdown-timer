/* ==========================================================================
   Audio engine — every sound is synthesised with the Web Audio API.
   No audio files, no network, instant playback.

   The alarm is *scheduled on the audio clock* the moment the timer starts,
   so it fires on time even when the tab is in the background and the
   browser throttles JavaScript timers.
   ========================================================================== */

export const SOUNDS = [
  { id: 'bowl',    name: '頌缽', en: 'Singing Bowl', desc: '溫潤綿長的共鳴，適合冥想與休息' },
  { id: 'bell',    name: '晨鐘', en: 'Morning Bell', desc: '清亮的兩響鐘聲，從容提醒' },
  { id: 'crystal', name: '晶瑩', en: 'Crystal',      desc: '上行琶音，輕快而明亮' },
  { id: 'marimba', name: '木琴', en: 'Marimba',      desc: '圓潤的木質音色，溫和不刺耳' },
  { id: 'digital', name: '電子', en: 'Digital',      desc: '經典嗶嗶聲，絕對不會錯過' },
  { id: 'none',    name: '靜音', en: 'Silent',       desc: '不出聲，只用畫面提醒' },
];

const RING_SECONDS = 60;          // how long the alarm keeps ringing
let ctx = null;
let master = null;
let reverbIn = null;
let volume = 0.8;
let armed = null;                 // { bus, t0 }
let previewBus = null;

function getCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });

  master = ctx.createGain();
  master.gain.value = volume;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 14;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.3;
  master.connect(comp);
  comp.connect(ctx.destination);

  // A small synthetic hall: decaying stereo noise as impulse response.
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse(ctx, 3.2, 2.8);
  const wet = ctx.createGain();
  wet.gain.value = 0.34;
  reverbIn = ctx.createGain();
  reverbIn.connect(conv);
  conv.connect(wet);
  wet.connect(master);
  return ctx;
}

function makeImpulse(c, seconds, decay) {
  const rate = c.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = c.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

function makeBus(send = 1) {
  const bus = ctx.createGain();
  bus.gain.value = 1;
  bus.connect(master);
  if (send > 0) {
    const s = ctx.createGain();
    s.gain.value = send;
    bus.connect(s);
    s.connect(reverbIn);
  }
  return bus;
}

function fadeOutBus(bus, fade = 0.25) {
  if (!bus || !ctx) return;
  const n = ctx.currentTime;
  try {
    bus.gain.cancelScheduledValues(n);
    bus.gain.setValueAtTime(bus.gain.value, n);
    bus.gain.linearRampToValueAtTime(0, n + fade);
  } catch (_) { /* noop */ }
  setTimeout(() => { try { bus.disconnect(); } catch (_) {} }, fade * 1000 + 120);
}

/* A single enveloped oscillator ------------------------------------------ */
function tone(dest, t, { f, type = 'sine', a = 0.004, d = 1, g = 0.3, detune = 0 }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  const v = ctx.createGain();
  v.gain.value = 0;
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(g, t + a);
  v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(v);
  v.connect(dest);
  o.start(t);
  o.stop(t + a + d + 0.05);
}

/* Voices: schedule one phrase at time t, return its length in seconds ---- */
const VOICES = {
  bowl(bus, t) {
    const f = 196; // G3
    const partials = [[1, 0.30, 7.5], [2.71, 0.16, 5.2], [5.33, 0.08, 3.4], [8.7, 0.035, 2.2]];
    for (const [r, g, d] of partials) {
      tone(bus, t, { f: f * r, g, d, a: 0.012 });
      tone(bus, t, { f: f * r + 1.3 * r, g: g * 0.55, d: d * 0.9, a: 0.02 }); // beating twin
    }
    tone(bus, t, { f: f * 12.1, g: 0.02, d: 0.25, a: 0.002 }); // mallet contact
    return 5.6;
  },

  bell(bus, t) {
    const strike = (tt, f, gain) => {
      const p = [[0.5, 0.20, 3.4], [1, 0.36, 2.8], [2, 0.12, 1.9], [2.76, 0.16, 1.5], [5.4, 0.07, 0.9], [8.93, 0.035, 0.55]];
      for (const [r, g, d] of p) tone(bus, tt, { f: f * r, g: g * gain, d, a: 0.003 });
    };
    strike(t, 659.25, 1);
    strike(t + 0.46, 523.25, 0.9);
    return 3.1;
  },

  crystal(bus, t) {
    const up = [1046.5, 1318.51, 1567.98, 2093.0];
    up.forEach((f, i) => {
      tone(bus, t + i * 0.085, { f, g: 0.22, d: 1.5, a: 0.003 });
      tone(bus, t + i * 0.085, { f: f * 2.01, g: 0.035, d: 0.5, a: 0.002 });
    });
    const up2 = [1567.98, 2093.0, 2637.02];
    up2.forEach((f, i) => {
      tone(bus, t + 0.95 + i * 0.085, { f, g: 0.18, d: 1.6, a: 0.003 });
      tone(bus, t + 0.95 + i * 0.085, { f: f * 2.01, g: 0.03, d: 0.45, a: 0.002 });
    });
    return 2.7;
  },

  marimba(bus, t) {
    const seq = [[0, 523.25], [0.13, 659.25], [0.26, 783.99], [0.39, 1046.5], [0.72, 783.99], [0.85, 1046.5]];
    for (const [dt, f] of seq) {
      tone(bus, t + dt, { f, g: 0.32, d: 0.75, a: 0.002 });
      tone(bus, t + dt, { f: f * 3.93, g: 0.07, d: 0.09, a: 0.001 });
      tone(bus, t + dt, { f: f * 0.5, g: 0.05, d: 0.3, a: 0.003 });
    }
    return 2.2;
  },

  digital(bus, t) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;
    lp.connect(bus);
    for (let k = 0; k < 4; k++) {
      const tt = t + k * 0.125;
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 2093;
      const v = ctx.createGain();
      v.gain.value = 0;
      v.gain.setValueAtTime(0, tt);
      v.gain.linearRampToValueAtTime(0.22, tt + 0.004);
      v.gain.setValueAtTime(0.22, tt + 0.068);
      v.gain.linearRampToValueAtTime(0, tt + 0.075);
      o.connect(v);
      v.connect(lp);
      o.start(tt);
      o.stop(tt + 0.09);
    }
    return 1.0;
  },

  none() { return 2; },
};

function tick(bus, t, strong) {
  const f = strong ? 1760 : 1318.5;
  tone(bus, t, { f, g: strong ? 0.14 : 0.09, d: 0.06, a: 0.001 });
  tone(bus, t, { f: f * 2.5, g: 0.025, d: 0.03, a: 0.001 });
}

/* Public API -------------------------------------------------------------- */

/** Must be called from a user gesture (click / key) at least once. */
export function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
  const c = getCtx();
  if (!c) return;
  if (c.state !== 'running') c.resume();
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}

export function setVolume(v) {
  volume = Math.max(0, Math.min(1, v));
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
}

/**
 * Schedule the alarm `delay` seconds from now (plus optional ticks
 * during the final ten seconds). Replaces whatever was armed before.
 */
export function arm(id, delay, { ticks = false } = {}) {
  disarm(0.05);
  const c = getCtx();
  if (!c) return;
  if (c.state !== 'running') c.resume();
  const now = c.currentTime;
  const t0 = now + Math.max(0, delay) + 0.02;
  const bus = makeBus(id === 'digital' ? 0.06 : 1);

  if (ticks) {
    for (let k = 10; k >= 1; k--) {
      const tt = t0 - k;
      if (tt > now + 0.05) tick(bus, tt, k <= 3);
    }
  }
  const voice = VOICES[id] || VOICES.none;
  if (id !== 'none') {
    let t = t0;
    while (t < t0 + RING_SECONDS) t += voice(bus, t);
  }
  armed = { bus, t0 };
}

export function disarm(fade = 0.3) {
  if (!armed) return;
  fadeOutBus(armed.bus, fade);
  armed = null;
}

/** Seconds until the armed alarm according to the audio clock (or null). */
export function armedIn() {
  return armed && ctx ? armed.t0 - ctx.currentTime : null;
}

/** Play one phrase of a sound for auditioning. Returns its length (s). */
export function preview(id) {
  const c = getCtx();
  if (!c) return 0;
  if (c.state !== 'running') c.resume();
  if (previewBus) fadeOutBus(previewBus, 0.12);
  previewBus = null;
  if (id === 'none') return 0;
  const bus = makeBus(id === 'digital' ? 0.06 : 1);
  const t = c.currentTime + 0.03;
  let len = VOICES[id](bus, t);
  if (id === 'digital') len += VOICES.digital(bus, t + len);
  previewBus = bus;
  return Math.min(len, 3.2);
}

export function stopPreview() {
  if (previewBus) fadeOutBus(previewBus, 0.15);
  previewBus = null;
}
