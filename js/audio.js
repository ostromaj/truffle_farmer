// Tiny synth sound kit — no audio files needed.
let ctx = null, master = null, musicGain = null, sfxGain = null;
let musicOn = true, sfxOn = true, musicTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    if (musicOn) startMusic();
  } catch (e) { ctx = null; }
}
export function setMusic(on) { musicOn = on; if (!ctx) return; if (on) startMusic(); else stopMusic(); }
export function setSfx(on) { sfxOn = on; }
export function isMusic() { return musicOn; }
export function isSfx() { return sfxOn; }

function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, when = 0, dest = null) {
  if (!ctx || (!sfxOn && !dest)) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || sfxGain); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.3, filterFreq = 800, when = 0) {
  if (!ctx || !sfxOn) return;
  const t = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
}

export const sfx = {
  oink(pitch = 1) {
    const p = pitch * (0.9 + Math.random() * 0.2);
    tone(260 * p, 0.16, 'sawtooth', 0.12, 170 * p); tone(240 * p, 0.14, 'square', 0.05, 150 * p, 0.17);
  },
  sniff() { noise(0.08, 0.12, 2400); noise(0.08, 0.1, 2400, 0.12); },
  alert() { tone(660, 0.1, 'triangle', 0.25); tone(990, 0.16, 'triangle', 0.25, null, 0.09); },
  dig() { noise(0.14, 0.35, 500 + Math.random() * 300); tone(90, 0.1, 'sine', 0.15, 60); },
  step() { noise(0.05, 0.05, 600); },
  click() { tone(520, 0.06, 'triangle', 0.15); },
  deny() { tone(220, 0.12, 'square', 0.08, 160); },
  coin(i = 0) { tone(1320 + i * 40, 0.08, 'square', 0.07); tone(1760 + i * 40, 0.12, 'square', 0.06, null, 0.06); },
  levelUp() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.08)); },
  reveal(r = 0) {
    const scales = [[523, 659], [523, 659, 784], [523, 659, 784, 988], [523, 659, 784, 988, 1175], [392, 523, 659, 784, 1046, 1318], [392, 494, 587, 784, 988, 1175, 1568]];
    scales[r].forEach((f, i) => tone(f, 0.3 + r * 0.04, 'triangle', 0.16, null, i * 0.07));
    if (r >= 3) tone(130, 0.8, 'sine', 0.2, 260, 0);
  },
  buy() { tone(784, 0.1, 'triangle', 0.18); tone(1175, 0.18, 'triangle', 0.18, null, 0.08); },
  pop() { tone(400, 0.08, 'sine', 0.2, 900); },
  whoosh() { noise(0.5, 0.15, 1200); },
};

// Cozy generative music: soft plucks on a pentatonic scale over gentle chords.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
let step = 0, mood = 'day';
export function setMood(m) { mood = m; }
function pluck(freq, when, vol, dur = 0.9) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = 1800;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(musicGain); o.start(t); o.stop(t + dur + 0.05);
}
function startMusic() {
  if (!ctx || musicTimer) return;
  const beat = 0.42;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const root = mood === 'night' ? 196 : mood === 'title' ? 233 : 262;
    const chord = CHORDS[Math.floor(step / 8) % 4];
    if (step % 8 === 0) chord.forEach(n => pluck(root / 2 * Math.pow(2, n / 12), 0, 0.12, 3));
    if (Math.random() < 0.62) { const n = SCALE[Math.floor(Math.random() * SCALE.length)]; pluck(root * Math.pow(2, n / 12), 0, 0.09 + Math.random() * 0.05); }
    if (step % 4 === 2 && Math.random() < 0.4) pluck(root * 2 * Math.pow(2, SCALE[Math.floor(Math.random() * 5)] / 12), 0.21, 0.04);
    step++;
  }, beat * 1000);
}
function stopMusic() { clearInterval(musicTimer); musicTimer = null; }
