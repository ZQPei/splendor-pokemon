// 璀璨宝石 · 宝可梦 — 纯 Web Audio 原创关都风背景音乐与交互音效引擎（零外部依赖）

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
      [55, 59, 62, 66], // Gmaj7
      [54, 57, 62, 66], // D/F#
      [52, 55, 59, 62], // Em7
      [59, 62, 66, 69], // Bm7
      [48, 52, 55, 59], // Cmaj7
      [47, 50, 55, 59], // G/B
      [45, 48, 52, 55], // Am7
      [50, 54, 57, 60], // D7
    ],
    // [step(0..63), midi, durSteps, vel]
    melody: [
      // Bar 1 (Gmaj7)
      [0, 74, 2, 0.9], [2, 71, 1, 0.75], [3, 74, 1, 0.8], [4, 79, 3, 0.95], [7, 78, 1, 0.8],
      // Bar 2 (D/F#)
      [8, 76, 2, 0.85], [10, 74, 2, 0.85], [12, 69, 3, 0.8], [15, 71, 1, 0.7],
      // Bar 3 (Em7)
      [16, 71, 2, 0.88], [18, 67, 1, 0.75], [19, 71, 1, 0.8], [20, 76, 3, 0.92], [23, 74, 1, 0.78],
      // Bar 4 (Bm7)
      [24, 71, 2, 0.85], [26, 74, 2, 0.82], [28, 66, 3, 0.78], [31, 69, 1, 0.72],
      // Bar 5 (Cmaj7)
      [32, 72, 2, 0.9], [34, 71, 1, 0.78], [35, 72, 1, 0.82], [36, 76, 2, 0.92], [38, 79, 2, 0.95],
      // Bar 6 (G/B)
      [40, 78, 1, 0.85], [41, 79, 1, 0.88], [42, 74, 2, 0.85], [44, 71, 3, 0.82], [47, 72, 1, 0.75],
      // Bar 7 (Am7)
      [48, 74, 2, 0.88], [50, 72, 1, 0.8], [51, 71, 1, 0.8], [52, 69, 2, 0.85], [54, 71, 2, 0.85],
      // Bar 8 (D7)
      [56, 72, 2, 0.86], [58, 69, 2, 0.82], [60, 74, 3, 0.9],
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
    // C major upbeat adventure: C -> G -> Am -> Em -> F -> C -> Dm7 -> G7
    chords: [
      [48, 52, 55, 60], // C
      [47, 50, 55, 59], // G/B
      [45, 48, 52, 57], // Am
      [47, 52, 55, 59], // Em
      [45, 48, 53, 57], // F
      [48, 52, 55, 60], // C
      [50, 53, 57, 60], // Dm7
      [47, 50, 53, 55], // G7
    ],
    melody: [
      // Bar 1 (C)
      [0, 72, 1, 0.85], [1, 74, 1, 0.8], [2, 76, 2, 0.92], [4, 79, 2, 0.95], [6, 76, 1, 0.82], [7, 79, 1, 0.85],
      // Bar 2 (G)
      [8, 81, 1, 0.9], [9, 79, 1, 0.85], [10, 76, 2, 0.88], [12, 74, 3, 0.86], [15, 76, 1, 0.78],
      // Bar 3 (Am)
      [16, 72, 2, 0.86], [18, 69, 1, 0.78], [19, 72, 1, 0.82], [20, 76, 2, 0.9], [22, 74, 2, 0.84],
      // Bar 4 (Em)
      [24, 71, 2, 0.84], [26, 74, 2, 0.85], [28, 76, 3, 0.88], [31, 72, 1, 0.78],
      // Bar 5 (F)
      [32, 77, 2, 0.92], [34, 76, 1, 0.84], [35, 77, 1, 0.86], [36, 81, 2, 0.95], [38, 79, 2, 0.9],
      // Bar 6 (C)
      [40, 76, 2, 0.88], [42, 72, 2, 0.85], [44, 79, 3, 0.9], [47, 76, 1, 0.8],
      // Bar 7 (Dm7)
      [48, 74, 1, 0.84], [49, 76, 1, 0.84], [50, 77, 2, 0.9], [52, 74, 2, 0.85], [54, 72, 2, 0.82],
      // Bar 8 (G7)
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
    // D minor noble strategy showdown: Dm -> Bb -> C -> Am -> Gm -> Dm/F -> E7 -> A7
    chords: [
      [50, 53, 57, 62], // Dm
      [46, 50, 53, 58], // Bb
      [48, 52, 55, 60], // C
      [45, 48, 52, 57], // Am
      [43, 46, 50, 55], // Gm
      [45, 50, 53, 57], // Dm/A
      [44, 50, 52, 56], // E7
      [45, 49, 52, 55], // A7
    ],
    melody: [
      // Bar 1 (Dm)
      [0, 74, 2, 0.92], [2, 77, 1, 0.84], [3, 76, 1, 0.84], [4, 74, 2, 0.88], [6, 69, 2, 0.82],
      // Bar 2 (Bb)
      [8, 70, 2, 0.88], [10, 74, 2, 0.9], [12, 77, 3, 0.95], [15, 76, 1, 0.82],
      // Bar 3 (C)
      [16, 76, 2, 0.9], [18, 72, 1, 0.8], [19, 76, 1, 0.84], [20, 79, 3, 0.95], [23, 77, 1, 0.84],
      // Bar 4 (Am)
      [24, 76, 2, 0.88], [26, 74, 2, 0.86], [28, 72, 3, 0.86], [31, 69, 1, 0.78],
      // Bar 5 (Gm)
      [32, 70, 2, 0.88], [34, 69, 1, 0.82], [35, 70, 1, 0.84], [36, 74, 2, 0.9], [38, 79, 2, 0.94],
      // Bar 6 (Dm/A)
      [40, 77, 2, 0.92], [42, 74, 2, 0.88], [44, 69, 3, 0.84], [47, 74, 1, 0.8],
      // Bar 7 (E7)
      [48, 76, 2, 0.9], [50, 74, 1, 0.84], [51, 71, 1, 0.82], [52, 76, 2, 0.9], [54, 80, 2, 0.92],
      // Bar 8 (A7)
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

function loadPrefs() {
  const base = { bgm: true, sfx: true, track: 'pallet', volume: 0.45 };
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    return {
      bgm: raw.bgm !== false,
      sfx: raw.sfx !== false,
      track: BGM_TRACKS.some(t => t.id === raw.track) ? raw.track : 'pallet',
      volume: Number.isFinite(raw.volume) ? Math.min(1, Math.max(0.05, Number(raw.volume))) : 0.45,
    };
  } catch {
    return base;
  }
}

class PokemonAudioEngine {
  constructor() {
    this.prefs = loadPrefs();
    this.ctx = null;
    this.masterGain = null;
    this.bgmBus = null;
    this.sfxBus = null;
    this.playing = false;
    this.step = 0;
    this.nextStepTime = 0;
    this.timer = null;
    this.listeners = new Set();
    this._setupLifecycle();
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
    return {
      bgm: this.prefs.bgm,
      sfx: this.prefs.sfx,
      volume: this.prefs.volume,
      playing: this.playing && this.ctx?.state === 'running',
      track: this.getTrack(),
    };
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = this.prefs.volume;
      master.connect(ctx.destination);

      // Warm BGM bus with gentle lowpass + subtle stereo-like echo
      const bgmBus = ctx.createGain();
      bgmBus.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3400;
      filter.Q.value = 0.7;

      const delay = ctx.createDelay(0.6);
      delay.delayTime.value = 0.24;
      const fb = ctx.createGain();
      fb.gain.value = 0.16;
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1800;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;

      bgmBus.connect(filter);
      filter.connect(master);
      filter.connect(delay);
      delay.connect(echoFilter);
      echoFilter.connect(fb);
      fb.connect(delay);
      echoFilter.connect(wet);
      wet.connect(master);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.85;
      sfxBus.connect(master);

      this.ctx = ctx;
      this.masterGain = master;
      this.bgmBus = bgmBus;
      this.sfxBus = sfxBus;
    }
    return this.ctx;
  }

  _setupLifecycle() {
    const unlock = () => {
      if (this.prefs.bgm && !this.playing) {
        this.startBgm();
      } else if (this.ctx?.state === 'suspended' && this.prefs.bgm) {
        this.ctx.resume().then(() => this._notify()).catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        this._pauseScheduler();
        if (this.ctx.state === 'running') {
          this.bgmBus.gain.cancelScheduledValues(this.ctx.currentTime);
          this.bgmBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
        }
      } else if (this.prefs.bgm && this.playing) {
        this.ctx.resume().then(() => {
          this.nextStepTime = this.ctx.currentTime + 0.08;
          this.bgmBus.gain.cancelScheduledValues(this.ctx.currentTime);
          this.bgmBus.gain.setTargetAtTime(0.58, this.ctx.currentTime, 0.25);
          this._startScheduler();
          this._notify();
        }).catch(() => {});
      }
    });
  }

  startBgm() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => this._beginPlayback()).catch(() => {});
    } else {
      this._beginPlayback();
    }
  }

  _beginPlayback() {
    if (!this.ctx || !this.prefs.bgm) return;
    const now = this.ctx.currentTime;
    this.playing = true;
    this.nextStepTime = now + 0.06;
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setValueAtTime(Math.max(0.0001, this.bgmBus.gain.value), now);
    this.bgmBus.gain.linearRampToValueAtTime(0.58, now + 0.55);
    this._startScheduler();
    this._notify();
  }

  stopBgm() {
    this.playing = false;
    this._pauseScheduler();
    if (this.ctx && this.bgmBus) {
      const now = this.ctx.currentTime;
      this.bgmBus.gain.cancelScheduledValues(now);
      this.bgmBus.gain.setTargetAtTime(0.0001, now, 0.08);
    }
    this._notify();
  }

  toggleBgm() {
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
    this.prefs.volume = Math.min(1, Math.max(0.05, Number(v) || 0.45));
    this._save();
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.prefs.volume, this.ctx.currentTime, 0.04);
    }
    this._notify();
  }

  setTrack(trackId) {
    if (!BGM_TRACKS.some(t => t.id === trackId)) return;
    this.prefs.track = trackId;
    this.step = 0;
    this._save();
    if (this.prefs.bgm) {
      this.startBgm();
    } else {
      this.prefs.bgm = true;
      this._save();
      this.startBgm();
    }
    this._notify();
  }

  nextTrack() {
    const idx = BGM_TRACKS.findIndex(t => t.id === this.prefs.track);
    const next = BGM_TRACKS[(idx + 1) % BGM_TRACKS.length];
    this.setTrack(next.id);
    return next;
  }

  _startScheduler() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this._scheduleAhead(), 75);
    this._scheduleAhead();
  }

  _pauseScheduler() {
    clearInterval(this.timer);
    this.timer = null;
  }

  _scheduleAhead() {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const track = this.getTrack();
    const stepDur = 60 / track.bpm / 2; // eighth note
    const horizon = this.ctx.currentTime + 0.24;

    while (this.nextStepTime < horizon) {
      this._scheduleStep(track, this.step, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  _scheduleStep(track, step, time, stepDur) {
    // 1. Chord pad on start of each bar (or gentle arpeggio on viridian)
    const bar = Math.floor(step / 8);
    const chord = track.chords[bar];
    if (chord) {
      if (track.padType === 'warm' && step % 8 === 0) {
        const dur = stepDur * 7.8;
        for (const m of chord) {
          this._playTone(midiHz(m), time, dur, 'sine', 0.055, 0.14, 0.35, this.bgmBus);
        }
      } else if (track.padType === 'arp') {
        const note = chord[step % chord.length] + (step % 8 >= 4 ? 12 : 0);
        this._playTone(midiHz(note), time, stepDur * 0.85, 'triangle', 0.055, 0.015, 0.08, this.bgmBus);
      }
    }

    // 2. Bassline
    for (const [bStep, midi, durSteps] of track.bass) {
      if (bStep === step) {
        const type = track.bassType === 'pulse' ? 'triangle' : 'triangle';
        const gain = track.bassType === 'soft' ? 0.13 : 0.14;
        this._playTone(midiHz(midi), time, stepDur * durSteps * 0.9, type, gain, 0.018, 0.12, this.bgmBus);
      }
    }

    // 3. Lead melody
    for (const [mStep, midi, durSteps, vel = 0.85] of track.melody) {
      if (mStep === step) {
        const dur = stepDur * durSteps * 0.94;
        const hz = midiHz(midi);
        if (track.leadType === 'bell') {
          // Warm music-box / Rhodes bell (fundamental triangle + delicate 2nd harmonic sine)
          this._playTone(hz, time, dur, 'triangle', 0.17 * vel, 0.012, 0.16, this.bgmBus);
          this._playTone(hz * 2, time, Math.min(dur, 0.28), 'sine', 0.045 * vel, 0.008, 0.12, this.bgmBus);
        } else if (track.leadType === 'chip') {
          // Softened retro GBA/GBC adventure lead
          this._playTone(hz, time, dur, 'square', 0.062 * vel, 0.008, 0.06, this.bgmBus);
          this._playTone(hz, time, dur, 'triangle', 0.11 * vel, 0.01, 0.08, this.bgmBus);
        } else {
          // Crisp noble piano-like tone
          this._playTone(hz, time, dur, 'triangle', 0.17 * vel, 0.008, 0.14, this.bgmBus);
          this._playTone(hz * 2, time, dur * 0.55, 'sine', 0.05 * vel, 0.005, 0.09, this.bgmBus);
        }
      }
    }

    // 4. Subtle tabletop brushed shaker on off-beats for viridian & champion
    if (track.id !== 'pallet' && step % 2 === 1) {
      this._playShaker(time, track.id === 'champion' ? 0.018 : 0.014);
    }
  }

  _playTone(freq, start, dur, type, peak, attack, release, dest) {
    const ctx = this.ctx;
    if (!ctx) return;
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
    g.connect(dest);
    osc.start(start);
    osc.stop(end + 0.03);
  }

  _playShaker(start, peak) {
    const ctx = this.ctx;
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.028);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const g = ctx.createGain();
    g.gain.value = peak;
    src.connect(hp).connect(g).connect(this.bgmBus);
    src.start(start);
  }

  // -------------------- Interactive Tabletop SFX --------------------

  _sfxReady() {
    if (!this.prefs.sfx) return null;
    const ctx = this._ensureCtx();
    if (!ctx) return null;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  playBall(stepIndex = 0) {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const notes = [67, 71, 74, 79]; // G4 B4 D5 G5
    const hz = midiHz(notes[Math.min(notes.length - 1, Math.max(0, stepIndex))]);
    const now = ctx.currentTime;
    this._playTone(hz, now, 0.1, 'triangle', 0.18, 0.005, 0.06, this.sfxBus);
    this._playTone(hz * 1.5, now, 0.06, 'sine', 0.06, 0.004, 0.04, this.sfxBus);
  }

  playTake() {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [64, 69, 76].forEach((m, i) => {
      this._playTone(midiHz(m), now + i * 0.045, 0.12, 'triangle', 0.16, 0.006, 0.07, this.sfxBus);
    });
  }

  playReserve() {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playTone(midiHz(62), now, 0.1, 'triangle', 0.15, 0.005, 0.06, this.sfxBus);
    this._playTone(midiHz(74), now + 0.06, 0.18, 'sine', 0.16, 0.008, 0.12, this.sfxBus);
  }

  playCapture(isSpecial = false) {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = isSpecial ? [67, 71, 74, 79, 83, 86] : [67, 71, 74, 79];
    seq.forEach((m, i) => {
      this._playTone(midiHz(m), now + i * 0.06, i === seq.length - 1 ? 0.34 : 0.12, 'triangle', 0.2, 0.006, 0.12, this.sfxBus);
      if (isSpecial) {
        this._playTone(midiHz(m + 12), now + i * 0.06, 0.14, 'sine', 0.06, 0.005, 0.08, this.sfxBus);
      }
    });
  }

  playEvolve() {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => {
      this._playTone(midiHz(m), now + i * 0.055, i === 6 ? 0.42 : 0.12, 'triangle', 0.21, 0.006, 0.15, this.sfxBus);
    });
  }

  playVictory(won = true) {
    const ctx = this._sfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = won ? [67, 71, 74, 79, 76, 79, 86] : [69, 67, 64, 62];
    seq.forEach((m, i) => {
      const dur = i === seq.length - 1 ? 0.55 : 0.14;
      this._playTone(midiHz(m), now + i * 0.085, dur, 'triangle', 0.2, 0.008, 0.2, this.sfxBus);
    });
  }
}

export const audio = new PokemonAudioEngine();
