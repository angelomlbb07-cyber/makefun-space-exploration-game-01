// Sound: tiny synthesised beeps, no audio files.
// One small job: WebAudio bleeps for scan, mining, docking, alarms and the win.
// Everything starts on the first key or click, so browsers allow it.
let ctx = null;
let muted = false;

export function initAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function beepScan() {
  tone(880, 0.12, 'sine', 0.08, 1320);
  setTimeout(() => tone(1320, 0.16, 'sine', 0.07, 1760), 90);
}

export function beepMine() {
  tone(220 + Math.random() * 60, 0.05, 'square', 0.03);
}

export function beepDock() {
  tone(392, 0.1, 'triangle', 0.09);
  setTimeout(() => tone(523, 0.14, 'triangle', 0.09), 100);
}

export function beepSell() {
  tone(659, 0.09, 'sine', 0.08);
  setTimeout(() => tone(784, 0.09, 'sine', 0.08), 80);
  setTimeout(() => tone(1046, 0.16, 'sine', 0.08), 160);
}

export function beepAlarm() {
  tone(180, 0.25, 'sawtooth', 0.06, 120);
}

export function beepWin() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => tone(f, 0.22, 'triangle', 0.09), i * 130);
  });
}

export function beepClick() {
  tone(660, 0.05, 'sine', 0.05);
}
