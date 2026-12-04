// 音效與音樂：全部用 WebAudio 即時合成（自己做的，沒有外部音檔，不用授權）
// 手機規定：要等玩家第一次點擊／按鍵後才能開始放聲音
let ctx = null, master = null, sfxBus = null, musicBus = null;
let muted = false, musicMode = null, musicTimer = null, step = 0, nextT = 0;
export const audioState = { unlocked: false, played: 0, errors: 0, get muted() { return muted; }, get mode() { return musicMode; } };

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
    audioState.unlocked = true;
    if (musicMode) startLoop();
  } catch (e) { audioState.errors++; }
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05); }

function tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0, bus = sfxBus) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol = 0.3, filt = 1200, delay = 0, q = 1) {
  if (!ctx || muted) return;
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filt; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur + 0.02);
}

const SFX = {
  hit: () => { noise(0.08, 0.35, 1800); tone(180, 0.08, 'square', 0.12, -80); },
  crit: () => { noise(0.12, 0.45, 2600); tone(520, 0.12, 'sawtooth', 0.15, -300); },
  hurt: () => { tone(160, 0.18, 'sawtooth', 0.2, -90); },
  shoot: () => { tone(900, 0.1, 'triangle', 0.15, -500); },
  magic: () => { tone(600, 0.25, 'sine', 0.2, 600); tone(900, 0.2, 'sine', 0.1, 400, 0.05); },
  skill: () => { noise(0.35, 0.4, 700, 0, 0.6); tone(220, 0.35, 'sawtooth', 0.15, 300); },
  throw: () => { tone(400, 0.2, 'triangle', 0.18, 500); },
  capture: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.14, 0, i * 0.08)); },
  captureFail: () => { tone(300, 0.15, 'square', 0.15, -120); tone(220, 0.2, 'square', 0.15, -100, 0.12); },
  pickup: () => { tone(880, 0.07, 'square', 0.12); tone(1320, 0.09, 'square', 0.12, 0, 0.06); },
  rare: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.16, 0, i * 0.06)); },
  levelup: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'square', 0.13, 0, i * 0.09)); },
  stairs: () => { [784, 659, 523, 392, 262].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, 0, i * 0.08)); noise(0.6, 0.2, 400, 0.3); },
  portal: () => { tone(300, 0.8, 'sine', 0.15, 900); tone(450, 0.8, 'sine', 0.1, 900, 0.1); },
  warn: () => { tone(220, 0.25, 'sawtooth', 0.12, 0); },
  boom: () => { noise(0.5, 0.6, 300, 0, 0.5); tone(90, 0.5, 'sine', 0.3, -60); },
  bossroar: () => { noise(0.9, 0.5, 250, 0, 0.4); tone(70, 0.9, 'sawtooth', 0.25, 40); },
  death: () => { tone(300, 0.15, 'square', 0.12, -200); },
  equip: () => { noise(0.06, 0.25, 3000); tone(660, 0.08, 'square', 0.1, 0, 0.04); },
  heal: () => { tone(660, 0.2, 'sine', 0.12, 200); tone(990, 0.2, 'sine', 0.08, 200, 0.08); },
  click: () => tone(700, 0.04, 'square', 0.08),
};
export function sfx(name) {
  if (!ctx || muted || !SFX[name]) return;
  try { SFX[name](); audioState.played++; } catch (e) { audioState.errors++; }
}

// ---------- 背景音樂：兩首（一般、魔王）用小音序器循環 ----------
const SONGS = {
  normal: { bpm: 104, bass: [45, 45, 52, 52, 48, 48, 50, 47], lead: [69, 0, 72, 71, 69, 0, 64, 0, 67, 0, 69, 67, 64, 0, 62, 64], wave: 'triangle' },
  boss: { bpm: 148, bass: [40, 40, 43, 40, 46, 45, 43, 39], lead: [64, 67, 70, 67, 64, 0, 63, 64, 70, 0, 69, 67, 63, 64, 0, 58], wave: 'sawtooth' },
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export function playMusic(mode) {
  if (musicMode === mode) return;
  musicMode = mode;
  if (ctx) startLoop();
}
function startLoop() {
  clearInterval(musicTimer);
  if (!musicMode || !ctx) return;
  step = 0; nextT = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (!ctx) return;
    const S = SONGS[musicMode]; const spb = 60 / S.bpm / 2;
    while (nextT < ctx.currentTime + 0.25) {
      const d = nextT - ctx.currentTime;
      if (!muted) {
        if (step % 2 === 0) tone(mtof(S.bass[(step / 2 | 0) % S.bass.length] - 12), spb * 1.8, 'triangle', 0.5, 0, d, musicBus);
        const n = S.lead[step % S.lead.length];
        if (n) tone(mtof(n), spb * 0.9, S.wave, 0.16, 0, d, musicBus);
        if (step % 4 === 0) noiseMusic(d, musicMode === 'boss' ? 0.25 : 0.12);
      }
      nextT += spb; step++;
    }
  }, 80);
}
function noiseMusic(delay, vol) {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + delay; const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  s.connect(f); f.connect(g); g.connect(musicBus); s.start(t); s.stop(t + 0.08);
}
