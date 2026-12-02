// Tiny synthesized sounds: no audio files, no network. A shared
// AudioContext is created on the first user gesture; every call before
// that, or in a browser without WebAudio, is a silent no-op.
let context = null;
let muted = false;

function ac() {
  if (context) return context;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
  } catch {
    return null;
  }
  return context;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ctx = ac();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export const sfx = {
  plant() { tone(420, 0.12, 'triangle', 0.14, 640); },
  water() { tone(900, 0.25, 'sine', 0.1, 300); },
  harvest() { tone(660, 0.1, 'triangle', 0.14); setTimeout(() => tone(880, 0.16, 'triangle', 0.14), 90); },
  squash() { tone(180, 0.1, 'square', 0.12, 60); },
  weed() { tone(300, 0.12, 'sawtooth', 0.08, 140); },
  refill() { tone(500, 0.2, 'sine', 0.12, 900); },
  deny() { tone(140, 0.15, 'square', 0.1); },
  season() { tone(523, 0.12, 'triangle', 0.14); setTimeout(() => tone(659, 0.12, 'triangle', 0.14), 110); setTimeout(() => tone(784, 0.2, 'triangle', 0.14), 220); },
  over() { tone(330, 0.3, 'triangle', 0.14, 165); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.15), i * 130)); },
  toggleMute() { muted = !muted; return muted; },
};
