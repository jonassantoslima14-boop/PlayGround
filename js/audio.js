// Efeitos sonoros sintetizados com WebAudio: nenhum arquivo de áudio é carregado.
export class AudioSys {
  constructor(muted = false) {
    this.muted = muted;
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.last = new Map();
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.knee.value = 22; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
        this.master.connect(comp); comp.connect(this.ctx.destination);
        const len = Math.floor(this.ctx.sampleRate * 0.7);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      } catch { this.ctx = null; }
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m) { this.muted = m; if (!m) this.unlock(); }

  throttle(key, ms) {
    const now = performance.now();
    const prev = this.last.get(key) || 0;
    if (now - prev < ms) return false;
    this.last.set(key, now);
    return true;
  }

  tone(freq, dur, { type = 'sine', vol = 0.15, to = null, delay = 0, attack = 0.008, release = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (release) g.gain.setTargetAtTime(0.0001, t0 + dur - release, release);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.08);
  }

  noise(dur, { vol = 0.2, freq = 1200, to = null, type = 'lowpass', q = 0.8, delay = 0 } = {}) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.8 + Math.random() * 0.3;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t0);
    if (to) filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0, Math.random() * 0.25, dur + 0.05);
  }

  play(name, opts = {}) {
    if (!this.ctx) return;
    if (this.muted) return;
    const v = opts.volume ?? 1;
    switch (name) {
      case 'click': this.tone(480, 0.05, { type: 'triangle', vol: 0.09, to: 620 }); break;
      case 'hover': this.tone(620, 0.025, { type: 'sine', vol: 0.025 }); break;
      case 'open': this.tone(392, 0.08, { type: 'triangle', vol: 0.08, to: 523 }); break;
      case 'close': this.tone(392, 0.09, { type: 'triangle', vol: 0.07, to: 294 }); break;
      case 'start':
        [330, 440, 554, 660, 880].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.12, delay: i * 0.065 }));
        this.noise(0.45, { vol: 0.09, freq: 300, to: 2400, type: 'bandpass', delay: 0.05 });
        break;
      case 'jump': this.noise(0.5, { vol: 0.16, freq: 500, to: 1800, type: 'bandpass', q: 0.7 }); this.tone(240, 0.35, { type: 'sine', vol: 0.07, to: 90 }); break;
      case 'land': this.tone(100, 0.22, { type: 'sine', vol: 0.25, to: 42 }); this.noise(0.22, { vol: 0.16, freq: 420, to: 120 }); break;
      case 'pickup': this.tone(660, 0.07, { type: 'triangle', vol: 0.11 }); this.tone(990, 0.09, { type: 'triangle', vol: 0.1, delay: 0.06 }); break;
      case 'reload': this.tone(180, 0.05, { type: 'square', vol: 0.05 }); this.tone(250, 0.06, { type: 'square', vol: 0.06, delay: 0.13, to: 160 }); break;
      case 'reloadDone': this.tone(420, 0.06, { type: 'square', vol: 0.07, to: 620 }); break;
      case 'empty': this.tone(140, 0.045, { type: 'square', vol: 0.06 }); break;
      case 'switch': this.tone(300, 0.05, { type: 'square', vol: 0.06, to: 460 }); break;
      case 'heal':
        this.tone(392, 0.18, { type: 'sine', vol: 0.12 }); this.tone(523, 0.2, { type: 'sine', vol: 0.11, delay: 0.09 }); this.tone(659, 0.3, { type: 'sine', vol: 0.1, delay: 0.18 });
        break;
      case 'hit': if (this.throttle('hit', 35)) this.tone(980, 0.045, { type: 'square', vol: 0.055 * v, to: 620 }); break;
      case 'hitmarker': if (this.throttle('hm', 40)) this.tone(1400, 0.03, { type: 'triangle', vol: 0.055 * v, to: 1000 }); break;
      case 'hurt': if (this.throttle('hurt', 80)) { this.tone(150, 0.13, { type: 'sawtooth', vol: 0.12 * v, to: 60 }); this.noise(0.12, { vol: 0.1 * v, freq: 700, to: 200 }); } break;
      case 'kill':
        this.tone(660, 0.1, { type: 'triangle', vol: 0.14 }); this.tone(880, 0.14, { type: 'triangle', vol: 0.13, delay: 0.08 }); this.tone(1320, 0.22, { type: 'sine', vol: 0.1, delay: 0.15 });
        break;
      case 'steal':
        [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 0.26, { type: 'triangle', vol: 0.13, delay: i * 0.065 }); this.tone(f * 2, 0.18, { type: 'sine', vol: 0.04, delay: i * 0.065 }); });
        this.noise(0.55, { vol: 0.07, freq: 2400, to: 6000, type: 'bandpass', delay: 0.08 });
        break;
      case 'stealSpawn': this.tone(300, 0.25, { type: 'sawtooth', vol: 0.05, to: 1400 }); this.noise(0.35, { vol: 0.08, freq: 500, to: 2600, type: 'bandpass' }); break;
      case 'hurtZone': if (this.throttle('zonehurt', 500)) this.tone(96, 0.2, { type: 'sine', vol: 0.13, to: 52 }); break;
      case 'abilityCooldown': if (this.throttle('abc', 220)) this.tone(190, 0.08, { type: 'square', vol: 0.045 }); break;
      case 'win':
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 0.34, { type: 'triangle', vol: 0.14, delay: i * 0.11 }); this.tone(f / 2, 0.36, { type: 'sine', vol: 0.09, delay: i * 0.11 }); });
        this.tone(1568, 0.8, { type: 'sine', vol: 0.09, delay: 0.68 });
        break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.32, { type: 'triangle', vol: 0.12, delay: i * 0.14 })); break;
      case 'shoot': {
        const w = opts.weapon || 'pistol';
        const cfg = {
          pistol: { n: 0.11, f: 1500, to: 320, p: 240, pto: 90 },
          smg: { n: 0.075, f: 2000, to: 500, p: 320, pto: 120 },
          rifle: { n: 0.13, f: 1300, to: 240, p: 190, pto: 64 },
          shotgun: { n: 0.22, f: 900, to: 180, p: 130, pto: 42 },
          sniper: { n: 0.3, f: 1100, to: 150, p: 120, pto: 36 },
        }[w] || { n: 0.1, f: 1400, to: 320, p: 220, pto: 90 };
        if (!this.throttle('shoot' + (opts.enemy ? 'e' : 'p'), opts.enemy ? 55 : 22)) break;
        this.noise(cfg.n, { vol: 0.2 * v, freq: cfg.f, to: cfg.to, type: 'lowpass' });
        this.tone(cfg.p, cfg.n * 1.15, { type: 'triangle', vol: 0.16 * v, to: cfg.pto });
        if (w === 'sniper' || w === 'shotgun') this.noise(cfg.n * 0.9, { vol: 0.08 * v, freq: 3200, to: 800, type: 'bandpass', delay: 0.02 });
        break;
      }
      case 'abilityDash': this.noise(0.24, { vol: 0.15 * v, freq: 600, to: 2800, type: 'bandpass', q: 1.2 }); this.tone(320, 0.18, { type: 'sawtooth', vol: 0.06 * v, to: 880 }); break;
      case 'abilityShield': this.tone(220, 0.35, { type: 'sine', vol: 0.1 * v, to: 330 }); this.tone(440, 0.3, { type: 'triangle', vol: 0.065 * v, to: 660, delay: 0.05 }); break;
      case 'abilityRapid': for (let i = 0; i < 4; i++) this.tone(700 + i * 90, 0.035, { type: 'square', vol: 0.055 * v, delay: i * 0.045 }); break;
      case 'abilityRage': this.tone(90, 0.4, { type: 'sawtooth', vol: 0.11 * v, to: 170 }); this.noise(0.35, { vol: 0.08 * v, freq: 300, to: 1000, type: 'bandpass' }); break;
      case 'grenadeThrow': this.noise(0.28, { vol: 0.09 * v, freq: 700, to: 1900, type: 'bandpass' }); break;
      case 'explosion':
        if (!this.throttle('explosion', 60)) break;
        this.noise(0.65, { vol: 0.3 * v, freq: 900, to: 80, type: 'lowpass' }); this.tone(110, 0.55, { type: 'sine', vol: 0.26 * v, to: 30 });
        this.noise(0.18, { vol: 0.12 * v, freq: 2600, to: 500, type: 'bandpass' });
        break;
      case 'abilityGhost': this.noise(0.4, { vol: 0.09 * v, freq: 1600, to: 320, type: 'bandpass' }); this.tone(523, 0.33, { type: 'sine', vol: 0.07 * v, to: 330 }); break;
      case 'abilityBlink': this.tone(1200, 0.1, { type: 'triangle', vol: 0.09 * v, to: 300 }); this.tone(500, 0.16, { type: 'sine', vol: 0.08 * v, to: 1500, delay: 0.05 }); break;
      case 'zoneAlert': this.tone(196, 0.22, { type: 'triangle', vol: 0.07 }); this.tone(147, 0.28, { type: 'triangle', vol: 0.06, delay: 0.16 }); break;
      default: break;
    }
  }
}
