// 音は Web Audio API でその場でつくる（音声ファイルなし）
let ctx = null;
let enabled = true;

export function setSoundEnabled(on) { enabled = on; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 最初のタッチで音の準備をしておく（ブラウザの決まりのため）
export function unlockAudio() { audio(); }

function tone(c, { freq, start, dur, type = 'sine', vol = 0.25, slideTo = null }) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

// 「パクッ」
export function playPaku() {
  if (!enabled) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  tone(c, { freq: 520, slideTo: 260, start: t, dur: 0.09, type: 'square', vol: 0.12 });
  tone(c, { freq: 700, slideTo: 350, start: t + 0.11, dur: 0.08, type: 'square', vol: 0.1 });
}

// 「キラキラ〜♪」
export function playKirakira() {
  if (!enabled) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const notes = [1047, 1319, 1568, 2093, 1568, 2093, 2637];
  notes.forEach((f, i) => {
    tone(c, { freq: f, start: t + i * 0.09, dur: 0.35, type: 'triangle', vol: 0.18 });
  });
  tone(c, { freq: 3136, start: t + notes.length * 0.09, dur: 0.8, type: 'sine', vol: 0.12 });
}
