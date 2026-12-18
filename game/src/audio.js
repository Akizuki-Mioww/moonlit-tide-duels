// Tiny synthesized sound effects: no audio files, just WebAudio oscillators.
// The context is created lazily on the first user gesture, as browsers require.
let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === "suspended") context.resume();
  return context;
}

function tone(freq, start, length, type = "sine", volume = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  gain.gain.setValueAtTime(0, ctx.currentTime + start);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + length + 0.05);
}

export const sounds = {
  play() { tone(523, 0, 0.16, "triangle"); tone(784, 0.07, 0.2, "triangle"); },
  spell() { tone(880, 0, 0.3, "sine", 0.1); tone(1175, 0.09, 0.34, "sine", 0.08); },
  hit() { tone(160, 0, 0.14, "square", 0.07); tone(90, 0.02, 0.18, "triangle", 0.12); },
  hurt() { tone(220, 0, 0.22, "sawtooth", 0.06); tone(147, 0.08, 0.26, "sawtooth", 0.05); },
  heal() { tone(659, 0, 0.24, "sine", 0.09); tone(988, 0.1, 0.3, "sine", 0.08); },
  draw() { tone(440, 0, 0.1, "triangle", 0.06); },
  freeze() { tone(1568, 0, 0.28, "sine", 0.07); tone(2093, 0.06, 0.24, "sine", 0.05); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.42, "triangle", 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.44, "triangle", 0.1)); },
  turn() { tone(587, 0, 0.14, "triangle", 0.07); },
};

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
