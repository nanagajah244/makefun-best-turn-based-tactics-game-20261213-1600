// audio.js — tiny WebAudio bleeps generated in code. No audio files, no network.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, seconds, type, gainValue, slideTo) {
  if (muted) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch (err) {
    // Audio is decoration; never let it break a turn.
  }
}

export const sfx = {
  select: () => tone(660, 0.07, 'sine', 0.05),
  move: () => tone(330, 0.09, 'triangle', 0.05, 440),
  hit: () => tone(180, 0.16, 'square', 0.07, 90),
  crit: () => { tone(880, 0.12, 'square', 0.06, 1320); tone(220, 0.2, 'square', 0.07, 110); },
  miss: () => tone(520, 0.14, 'sine', 0.05, 260),
  heal: () => { tone(523, 0.12, 'sine', 0.05); setTimeout(() => tone(784, 0.16, 'sine', 0.05), 90); },
  phase: () => tone(392, 0.18, 'triangle', 0.06, 587),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.26, 'triangle', 0.07), i * 150)),
};
