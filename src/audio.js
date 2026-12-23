// Bande-son entièrement synthétisée : nappe, basse de club étouffée, froissement de la soie, flash.
let A, out, pad, club, silk, silkF, lp, on = false, t0 = 0, step = 0, level = 0, timer;
const now = () => A.currentTime, ramp = (p, v, t = .6) => { p.cancelScheduledValues(now()); p.setTargetAtTime(v, now(), t / 3); };
function noise(sec = 2) { const b = A.createBuffer(1, A.sampleRate * sec, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function start() {
  A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.gain.value = 0; const c = A.createDynamicsCompressor(); out.connect(c).connect(A.destination);
  pad = A.createGain(); pad.gain.value = .0; lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 3; pad.connect(lp).connect(out);
  for (const [f, d] of [[55, -5], [55, 6], [82.41, 3], [130.81, -4], [164.81, 5]]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; const g = A.createGain(); g.gain.value = f < 100 ? .28 : .10; o.connect(g).connect(pad); o.start(); }
  const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = .06; lg.gain.value = 90; l.connect(lg).connect(lp.frequency); l.start();
  club = A.createBiquadFilter(); club.type = 'lowpass'; club.frequency.value = 120; club.connect(out);
  silk = A.createGain(); silk.gain.value = 0; silkF = A.createBiquadFilter(); silkF.type = 'bandpass'; silkF.frequency.value = 2400; silkF.Q.value = .5; const n = A.createBufferSource(); n.buffer = noise(3); n.loop = true; n.connect(silkF).connect(silk).connect(out); n.start();
  ramp(pad.gain, .34, 4); t0 = now() + .1; timer = setInterval(tick, 60);
}
function hit(t, f0, f1, dec, g, type = 'sine') { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .07); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + dec); o.connect(v).connect(club); o.start(t); o.stop(t + dec + .02); }
let nb; function hat(t, g, dec, f = 7000, dest = club) { nb ??= noise(1); const s = A.createBufferSource(), v = A.createGain(), h = A.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = f; s.buffer = nb; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0006, t + dec); s.connect(h).connect(v).connect(dest); s.start(t, Math.random() * .5); s.stop(t + dec + .02); }
function tick() { const s = 60 / 116 / 4; if (t0 < now() - 1) t0 = now() + .05; while (t0 < now() + .16) { if (level > 0) { const k = step % 16; if (k % 4 === 0) hit(t0, 130, 44, .30, .85 * level); if (k % 4 === 2) hat(t0, .16 * level, .05); if (k % 16 === 4 || k % 16 === 12) hat(t0, .20 * level, .13, 1800); if ([3, 6, 10, 11, 14].includes(k)) hit(t0, 55 * (k === 11 ? 1.189 : 1), 55 * (k === 11 ? 1.189 : 1) - .1, .16, .30 * level, 'sawtooth'); } step++; t0 += s; } }
export const audio = {
  get on() { return on; },
  get graph() { return { A, out }; },
  toggle(v = !on) { on = v; if (v && !A) start(); if (!A) return on; A.resume(); ramp(out.gain, v ? .8 : 0, .5); return on; },
  // la soirée avance : la porte du club s'ouvre, puis se referme
  scene(i) { if (!A) return; const L = [0, 0, .55, .9, .8, .3, 0][i] ?? 0, F = [90, 90, 130, 2600, 700, 150, 90][i] ?? 90; level = L; ramp(club.frequency, F, 2.5); ramp(lp.frequency, 200 + i * 25, 2); },
  tick() { if (on) hat(now(), .05, .02, 5200, out); },
  click() { if (on) { hat(now(), .22, .03, 3200, out); } },
  silk(e) { if (A) { silk.gain.setTargetAtTime(Math.min(.12, Math.max(0, e - .10) * .055), now(), .08); silkF.frequency.setTargetAtTime(1500 + Math.min(e, 4) * 900, now(), .1); } },
  hush() { if (A) { level = 0; ramp(pad.gain, .0, .5); } },
  flash() { if (!on) return; const t = now(); hat(t, .9, .09, 900, out); hat(t + .02, .35, .6, 4500, out); const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(5200, t + .1); o.frequency.exponentialRampToValueAtTime(11000, t + 1.7); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.010, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 1.8); o.connect(g).connect(out); o.start(t); o.stop(t + 1.9); setTimeout(() => A && ramp(pad.gain, .26, 5), 1200); },
  dawn() { if (A) ramp(lp.frequency, 520, 6); },
  dusk() { if (A) { ramp(pad.gain, .34, 3); ramp(lp.frequency, 210, 2); } },
};
