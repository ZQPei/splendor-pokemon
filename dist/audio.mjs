// 璀璨宝石 · 宝可梦 — 移动端全兼容（iOS/微信/Android/桌面）关都风背景音乐与音效引擎
// BGM 使用纯 JS 离线合成高保真无缝循环 WAV + 原生 <audio loop> 播放：
//   1. 穿透 iPhone 侧边静音键（走系统媒体播放通道）
//   2. 100% 兼容 iOS Safari / 微信内置浏览器 / Android 浏览器
//   3. 零外部音频依赖、零后台节拍漂移、极低电量占用

const STORAGE_KEY = 'splendor-pokemon.audio.v1';

const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

// Three original Kanto-inspired tabletop tracks (64 eighth-note steps = 8 bars of 4/4 each)
export const BGM_TRACKS = [
  {
    id: 'pallet',
    name: '真新镇晨风',
    shortName: '晨风',
    bpm: 102,
    leadType: 'bell',
    padType: 'warm',
    bassType: 'soft',
    // G major: Gmaj7 -> D/F# -> Em7 -> Bm7 -> Cmaj7 -> G/B -> Am7 -> D7
    chords: [
      [55, 59, 62, 66],
      [54, 57, 62, 66],
      [52, 55, 59, 62],
      [59, 62, 66, 69],
      [48, 52, 55, 59],
      [47, 50, 55, 59],
      [45, 48, 52, 55],
      [50, 54, 57, 60],
    ],
    melody: [
      [0, 74, 2, 0.9], [2, 71, 1, 0.78], [3, 74, 1, 0.82], [4, 79, 3, 0.96], [7, 78, 1, 0.8],
      [8, 76, 2, 0.86], [10, 74, 2, 0.86], [12, 69, 3, 0.82], [15, 71, 1, 0.74],
      [16, 71, 2, 0.88], [18, 67, 1, 0.78], [19, 71, 1, 0.82], [20, 76, 3, 0.94], [23, 74, 1, 0.8],
      [24, 71, 2, 0.86], [26, 74, 2, 0.84], [28, 66, 3, 0.8], [31, 69, 1, 0.74],
      [32, 72, 2, 0.9], [34, 71, 1, 0.8], [35, 72, 1, 0.84], [36, 76, 2, 0.94], [38, 79, 2, 0.96],
      [40, 78, 1, 0.86], [41, 79, 1, 0.88], [42, 74, 2, 0.86], [44, 71, 3, 0.84], [47, 72, 1, 0.78],
      [48, 74, 2, 0.88], [50, 72, 1, 0.82], [51, 71, 1, 0.82], [52, 69, 2, 0.86], [54, 71, 2, 0.86],
      [56, 72, 2, 0.88], [58, 69, 2, 0.84], [60, 74, 3, 0.92],
    ],
    bass: [
      [0, 43, 4], [4, 50, 2], [6, 47, 2],
      [8, 42, 4], [12, 45, 2], [14, 50, 2],
      [16, 40, 4], [20, 47, 2], [22, 43, 2],
      [24, 47, 4], [28, 42, 2], [30, 45, 2],
      [32, 48, 4], [36, 52, 2], [38, 48, 2],
      [40, 47, 4], [44, 43, 2], [46, 47, 2],
      [48, 45, 4], [52, 48, 2], [54, 45, 2],
      [56, 50, 4], [60, 45, 2], [62, 50, 2],
    ],
  },
  {
    id: 'viridian',
    name: '常磐林道',
    shortName: '林道',
    bpm: 122,
    leadType: 'chip',
    padType: 'arp',
    bassType: 'bouncy',
    chords: [
      [48, 52, 55, 60],
      [47, 50, 55, 59],
      [45, 48, 52, 57],
      [47, 52, 55, 59],
      [45, 48, 53, 57],
      [48, 52, 55, 60],
      [50, 53, 57, 60],
      [47, 50, 53, 55],
    ],
    melody: [
      [0, 72, 1, 0.85], [1, 74, 1, 0.8], [2, 76, 2, 0.92], [4, 79, 2, 0.95], [6, 76, 1, 0.82], [7, 79, 1, 0.85],
      [8, 81, 1, 0.9], [9, 79, 1, 0.85], [10, 76, 2, 0.88], [12, 74, 3, 0.86], [15, 76, 1, 0.78],
      [16, 72, 2, 0.86], [18, 69, 1, 0.78], [19, 72, 1, 0.82], [20, 76, 2, 0.9], [22, 74, 2, 0.84],
      [24, 71, 2, 0.84], [26, 74, 2, 0.85], [28, 76, 3, 0.88], [31, 72, 1, 0.78],
      [32, 77, 2, 0.92], [34, 76, 1, 0.84], [35, 77, 1, 0.86], [36, 81, 2, 0.95], [38, 79, 2, 0.9],
      [40, 76, 2, 0.88], [42, 72, 2, 0.85], [44, 79, 3, 0.9], [47, 76, 1, 0.8],
      [48, 74, 1, 0.84], [49, 76, 1, 0.84], [50, 77, 2, 0.9], [52, 74, 2, 0.85], [54, 72, 2, 0.82],
      [56, 74, 2, 0.86], [58, 79, 2, 0.92], [60, 74, 2, 0.84], [62, 71, 2, 0.8],
    ],
    bass: [
      [0, 48, 2], [2, 55, 1], [4, 48, 2], [6, 52, 2],
      [8, 43, 2], [10, 50, 1], [12, 47, 2], [14, 50, 2],
      [16, 45, 2], [18, 52, 1], [20, 45, 2], [22, 48, 2],
      [24, 40, 2], [26, 47, 1], [28, 43, 2], [30, 47, 2],
      [32, 41, 2], [34, 48, 1], [36, 45, 2], [38, 48, 2],
      [40, 48, 2], [42, 52, 1], [44, 55, 2], [46, 52, 2],
      [48, 50, 2], [50, 45, 1], [52, 50, 2], [54, 45, 2],
      [56, 43, 2], [58, 47, 2], [60, 50, 2], [62, 43, 2],
    ],
  },
  {
    id: 'champion',
    name: '冠军之路',
    shortName: '冠军',
    bpm: 114,
    leadType: 'piano',
    padType: 'warm',
    bassType: 'pulse',
    chords: [
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [48, 52, 55, 60],
      [45, 48, 52, 57],
      [43, 46, 50, 55],
      [45, 50, 53, 57],
      [44, 50, 52, 56],
      [45, 49, 52, 55],
    ],
    melody: [
      [0, 74, 2, 0.92], [2, 77, 1, 0.84], [3, 76, 1, 0.84], [4, 74, 2, 0.88], [6, 69, 2, 0.82],
      [8, 70, 2, 0.88], [10, 74, 2, 0.9], [12, 77, 3, 0.95], [15, 76, 1, 0.82],
      [16, 76, 2, 0.9], [18, 72, 1, 0.8], [19, 76, 1, 0.84], [20, 79, 3, 0.95], [23, 77, 1, 0.84],
      [24, 76, 2, 0.88], [26, 74, 2, 0.86], [28, 72, 3, 0.86], [31, 69, 1, 0.78],
      [32, 70, 2, 0.88], [34, 69, 1, 0.82], [35, 70, 1, 0.84], [36, 74, 2, 0.9], [38, 79, 2, 0.94],
      [40, 77, 2, 0.92], [42, 74, 2, 0.88], [44, 69, 3, 0.84], [47, 74, 1, 0.8],
      [48, 76, 2, 0.9], [50, 74, 1, 0.84], [51, 71, 1, 0.82], [52, 76, 2, 0.9], [54, 80, 2, 0.92],
      [56, 81, 3, 0.96], [59, 79, 1, 0.86], [60, 77, 2, 0.88], [62, 76, 2, 0.86],
    ],
    bass: [
      [0, 38, 2], [2, 45, 2], [4, 38, 2], [6, 45, 2],
      [8, 46, 2], [10, 41, 2], [12, 46, 2], [14, 41, 2],
      [16, 48, 2], [18, 43, 2], [20, 48, 2], [22, 43, 2],
      [24, 45, 2], [26, 40, 2], [28, 45, 2], [30, 40, 2],
      [32, 43, 2], [34, 38, 2], [36, 43, 2], [38, 46, 2],
      [40, 41, 2], [42, 45, 2], [44, 50, 2], [46, 45, 2],
      [48, 40, 2], [50, 44, 2], [52, 47, 2], [54, 44, 2],
      [56, 45, 2], [58, 49, 2], [60, 52, 2], [62, 45, 2],
    ],
  },
];

// -------------------- Pure JS Seamless WAV Synthesizer --------------------

function oscSample(wave, phase) {
  const p = phase - Math.floor(phase);
  if (wave === 'sine') return Math.sin(p * Math.PI * 2);
  if (wave === 'triangle') return 1 - 4 * Math.abs(p - 0.5);
  // Warm softened 25% pulse (authentic nostalgic handheld tone)
  return p < 0.25 ? 0.72 : -0.28;
}

function addToneWrap(buf, sr, startSec, durSec, freq, wave, peak, attackSec, releaseSec) {
  const total = buf.length;
  const startIdx = Math.floor(startSec * sr);
  const len = Math.max(1, Math.floor(durSec * sr));
  const att = Math.max(1, Math.floor(attackSec * sr));
  const rel = Math.max(1, Math.floor(releaseSec * sr));
  const phaseStep = freq / sr;
  let phase = 0;
  for (let i = 0; i < len; i++) {
    let env = 1;
    if (i < att) env = i / att;
    else if (i > len - rel) env = (len - i) / rel;
    else {
      // Gentle natural decay like acoustic/electric piano
      const t = (i - att) / Math.max(1, len - att);
      env = 1 - 0.35 * t;
    }
    const idx = (startIdx + i) % total;
    buf[idx] += oscSample(wave, phase) * peak * env;
    phase += phaseStep;
  }
}

function addShakerWrap(buf, sr, startSec, peak) {
  const total = buf.length;
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(sr * 0.028);
  let prev = 0;
  let seed = (startIdx * 1103515245 + 12345) >>> 0;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0x80000000) - 1;
    const hp = white - prev * 0.85;
    prev = white;
    const env = Math.exp(-i / (len * 0.32));
    buf[(startIdx + i) % total] += hp * peak * env;
  }
}

export function renderTrackToWavBytes(track, sr = 22050) {
  const stepDur = 60 / track.bpm / 2;
  const totalDur = stepDur * 64;
  const totalSamples = Math.round(totalDur * sr);
  const dry = new Float32Array(totalSamples);

  // 1. Chords / arpeggio
  for (let bar = 0; bar < 8; bar++) {
    const chord = track.chords[bar];
    if (!chord) continue;
    if (track.padType === 'warm') {
      const start = bar * 8 * stepDur;
      const dur = stepDur * 7.85;
      for (const m of chord) {
        addToneWrap(dry, sr, start, dur, midiHz(m), 'sine', 0.085, 0.14, 0.32);
      }
    } else if (track.padType === 'arp') {
      for (let sub = 0; sub < 8; sub++) {
        const note = chord[sub % chord.length] + (sub >= 4 ? 12 : 0);
        addToneWrap(dry, sr, (bar * 8 + sub) * stepDur, stepDur * 0.85, midiHz(note), 'triangle', 0.08, 0.014, 0.08);
      }
    }
  }

  // 2. Bassline
  for (const [bStep, midi, durSteps] of track.bass) {
    addToneWrap(dry, sr, bStep * stepDur, durSteps * stepDur * 0.92, midiHz(midi), 'triangle', 0.19, 0.015, 0.1);
  }

  // 3. Lead melody
  for (const [mStep, midi, durSteps, vel = 0.85] of track.melody) {
    const start = mStep * stepDur;
    const dur = durSteps * stepDur * 0.94;
    const hz = midiHz(midi);
    if (track.leadType === 'bell') {
      addToneWrap(dry, sr, start, dur, hz, 'triangle', 0.25 * vel, 0.01, 0.16);
      addToneWrap(dry, sr, start, Math.min(dur, 0.3), hz * 2, 'sine', 0.075 * vel, 0.008, 0.12);
    } else if (track.leadType === 'chip') {
      addToneWrap(dry, sr, start, dur, hz, 'pulse', 0.12 * vel, 0.008, 0.06);
      addToneWrap(dry, sr, start, dur, hz, 'triangle', 0.16 * vel, 0.01, 0.08);
    } else {
      addToneWrap(dry, sr, start, dur, hz, 'triangle', 0.25 * vel, 0.008, 0.14);
      addToneWrap(dry, sr, start, dur * 0.55, hz * 2, 'sine', 0.08 * vel, 0.006, 0.09);
    }
  }

  // 4. Soft shaker on upbeat tracks
  if (track.id !== 'pallet') {
    for (let step = 1; step < 64; step += 2) {
      addShakerWrap(dry, sr, step * stepDur, track.id === 'champion' ? 0.025 : 0.02);
    }
  }

  // 5. Seamless circular warm delay + gentle lowpass smoothing
  const delaySamples = Math.floor(0.24 * sr);
  const wet = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    const d1 = dry[(i - delaySamples + totalSamples) % totalSamples];
    const d2 = dry[(i - delaySamples * 2 + totalSamples * 2) % totalSamples];
    wet[i] = dry[i] + d1 * 0.22 + d2 * 0.08;
  }

  // One-pole lowpass (cutoff ~3.6kHz) wrapped twice for seamless loop edge
  const alpha = 0.52;
  let lp = wet[totalSamples - 1];
  for (let i = 0; i < totalSamples; i++) {
    lp += alpha * (wet[i] - lp);
    wet[i] = lp;
  }
  for (let i = 0; i < Math.min(256, totalSamples); i++) {
    lp += alpha * (wet[i] - lp);
    wet[i] = lp;
  }

  // Normalize gently to warm BGM headroom (comfortable even on iOS where HTMLAudioElement.volume is read-only)
  let peakAbs = 0.001;
  for (let i = 0; i < totalSamples; i++) {
    const a = Math.abs(wet[i]);
    if (a > peakAbs) peakAbs = a;
  }
  const norm = 0.56 / peakAbs;

  // Encode 16-bit mono PCM WAV
  const dataBytes = totalSamples * 2;
  const wav = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(wav);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let off = 44;
  for (let i = 0; i < totalSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, wet[i] * norm));
    view.setInt16(off, Math.round(clamped * 32767), true);
    off += 2;
  }
  return new Uint8Array(wav);
}

function loadPrefs() {
  const base = { bgm: true, sfx: true, track: 'pallet', volume: 0.55 };
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    return {
      bgm: raw.bgm !== false,
      sfx: raw.sfx !== false,
      track: BGM_TRACKS.some(t => t.id === raw.track) ? raw.track : 'pallet',
      volume: Number.isFinite(raw.volume) ? Math.min(1, Math.max(0.05, Number(raw.volume))) : 0.55,
    };
  } catch {
    return base;
  }
}

class PokemonAudioEngine {
  constructor() {
    this.prefs = loadPrefs();
    this.ctx = null;
    this.sfxGain = null;
    this.bgmEl = null;
    this.trackUrls = new Map();
    this.loadedTrackId = null;
    this.playing = false;
    this.listeners = new Set();
    if (typeof window !== 'undefined') this._setupLifecycle();
  }

  _save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs)); } catch {}
  }

  _notify() {
    const snap = this.getState();
    for (const fn of this.listeners) fn(snap);
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getTrack() {
    return BGM_TRACKS.find(t => t.id === this.prefs.track) ?? BGM_TRACKS[0];
  }

  getState() {
    const isPlaying = this.playing && this.bgmEl && !this.bgmEl.paused;
    return {
      bgm: this.prefs.bgm,
      sfx: this.prefs.sfx,
      volume: this.prefs.volume,
      playing: Boolean(isPlaying),
      waitingUnlock: this.prefs.bgm && !isPlaying,
      track: this.getTrack(),
    };
  }

  _enablePlaybackSession() {
    try {
      // iOS 17+ Safari: route Web Audio & media to playback channel (ignores mute switch)
      if (navigator?.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch {}
  }

  _getTrackUrl(track) {
    let url = this.trackUrls.get(track.id);
    if (!url) {
      const bytes = renderTrackToWavBytes(track, 22050);
      const blob = new Blob([bytes], { type: 'audio/wav' });
      url = URL.createObjectURL(blob);
      this.trackUrls.set(track.id, url);
    }
    return url;
  }

  _ensureBgmEl() {
    if (!this.bgmEl) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.playsInline = true;
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.volume = this.prefs.volume;
      el.addEventListener('play', () => { this.playing = true; this._notify(); });
      el.addEventListener('pause', () => { this.playing = false; this._notify(); });
      this.bgmEl = el;
    }
    const track = this.getTrack();
    if (this.loadedTrackId !== track.id) {
      this.bgmEl.src = this._getTrackUrl(track);
      this.bgmEl.load();
      this.loadedTrackId = track.id;
    }
    this.bgmEl.volume = this.prefs.volume;
    return this.bgmEl;
  }

  _ensureCtx() {
    this._enablePlaybackSession();
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const sfxGain = ctx.createGain();
      sfxGain.gain.value = this.prefs.volume * 0.85;
      sfxGain.connect(ctx.destination);
      this.ctx = ctx;
      this.sfxGain = sfxGain;
    }
    return this.ctx;
  }

  _setupLifecycle() {
    const unlockFromGesture = (event) => {
      // Let direct clicks on the audio controls be handled cleanly by toggleBgm() / setTrack()
      if (event?.target?.closest?.('.audio-pill, .audio-modal')) return;
      if (this.prefs.bgm && !this.playing) {
        this.startBgm();
      }
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('click', unlockFromGesture, { passive: true, capture: true });
    window.addEventListener('touchend', unlockFromGesture, { passive: true, capture: true });
    window.addEventListener('keydown', unlockFromGesture, { passive: true, capture: true });

    // WeChat built-in browser auto-unlock hook
    document.addEventListener('WeixinJSBridgeReady', () => {
      if (this.prefs.bgm) this.startBgm();
    }, false);

    // Pause cleanly when tab/app goes to background, resume when returning
    document.addEventListener('visibilitychange', () => {
      if (!this.bgmEl) return;
      if (document.hidden) {
        if (!this.bgmEl.paused) this.bgmEl.pause();
      } else if (this.prefs.bgm) {
        this.startBgm();
      }
    });
  }

  startBgm() {
    this._enablePlaybackSession();
    const el = this._ensureBgmEl();
    if (!el) return;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        this.playing = true;
        this._notify();
      }).catch(() => {
        // Autoplay blocked until next user gesture
        this.playing = false;
        this._notify();
      });
    } else {
      this.playing = !el.paused;
      this._notify();
    }
  }

  stopBgm() {
    this.playing = false;
    if (this.bgmEl && !this.bgmEl.paused) {
      this.bgmEl.pause();
    }
    this._notify();
  }

  toggleBgm() {
    // If enabled in prefs but still waiting for first mobile gesture, tapping the music icon STARTS it instead of muting!
    const isActuallyPlaying = this.playing && this.bgmEl && !this.bgmEl.paused;
    if (this.prefs.bgm && !isActuallyPlaying) {
      this.startBgm();
      return true;
    }
    this.prefs.bgm = !this.prefs.bgm;
    this._save();
    if (this.prefs.bgm) this.startBgm();
    else this.stopBgm();
    return this.prefs.bgm;
  }

  toggleSfx() {
    this.prefs.sfx = !this.prefs.sfx;
    this._save();
    if (this.prefs.sfx) this.playBall(0);
    this._notify();
    return this.prefs.sfx;
  }

  setVolume(v) {
    this.prefs.volume = Math.min(1, Math.max(0.05, Number(v) || 0.55));
    this._save();
    if (this.bgmEl) this.bgmEl.volume = this.prefs.volume;
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.prefs.volume * 0.85, this.ctx.currentTime, 0.04);
    }
    this._notify();
  }

  setTrack(trackId) {
    if (!BGM_TRACKS.some(t => t.id === trackId)) return;
    const changed = this.prefs.track !== trackId;
    this.prefs.track = trackId;
    this.prefs.bgm = true;
    this._save();
    if (changed && this.bgmEl) {
      this.bgmEl.pause();
      this.loadedTrackId = null;
    }
    this.startBgm();
    this._notify();
  }

  // -------------------- Interactive Tabletop SFX --------------------

  _sfxReady() {
    if (!this.prefs.sfx) return null;
    const ctx = this._ensureCtx();
    if (!ctx) return null;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  _playSfxTone(freq, start, dur, type, peak, attack, release) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    const end = start + Math.max(0.04, dur);
    const attEnd = Math.min(start + attack, end - 0.01);
    const relStart = Math.max(attEnd, end - release);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, attEnd);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.65), relStart);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.02);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(end + 0.03);
  }

  playBall(stepIndex = 0) {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const notes = [67, 71, 74, 79];
    const hz = midiHz(notes[Math.min(notes.length - 1, Math.max(0, stepIndex))]);
    const now = ctx.currentTime;
    this._playSfxTone(hz, now, 0.1, 'triangle', 0.22, 0.005, 0.06);
    this._playSfxTone(hz * 1.5, now, 0.06, 'sine', 0.07, 0.004, 0.04);
  }

  playTake() {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [64, 69, 76].forEach((m, i) => {
      this._playSfxTone(midiHz(m), now + i * 0.045, 0.12, 'triangle', 0.2, 0.006, 0.07);
    });
  }

  playReserve() {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playSfxTone(midiHz(62), now, 0.1, 'triangle', 0.18, 0.005, 0.06);
    this._playSfxTone(midiHz(74), now + 0.06, 0.18, 'sine', 0.2, 0.008, 0.12);
  }

  playCapture(isSpecial = false) {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = isSpecial ? [67, 71, 74, 79, 83, 86] : [67, 71, 74, 79];
    seq.forEach((m, i) => {
      this._playSfxTone(midiHz(m), now + i * 0.06, i === seq.length - 1 ? 0.34 : 0.12, 'triangle', 0.24, 0.006, 0.12);
      if (isSpecial) {
        this._playSfxTone(midiHz(m + 12), now + i * 0.06, 0.14, 'sine', 0.08, 0.005, 0.08);
      }
    });
  }

  playEvolve() {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => {
      this._playSfxTone(midiHz(m), now + i * 0.055, i === 6 ? 0.42 : 0.12, 'triangle', 0.25, 0.006, 0.15);
    });
  }

  playVictory(won = true) {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = won ? [67, 71, 74, 79, 76, 79, 86] : [69, 67, 64, 62];
    seq.forEach((m, i) => {
      const dur = i === seq.length - 1 ? 0.55 : 0.14;
      this._playSfxTone(midiHz(m), now + i * 0.085, dur, 'triangle', 0.24, 0.008, 0.2);
    });
  }
}

export const audio = new PokemonAudioEngine();
