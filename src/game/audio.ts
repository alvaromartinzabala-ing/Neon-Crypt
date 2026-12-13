const MUTE_STORAGE_KEY = 'neon_crypt_muted_v1';

interface ToneOptions {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  gain: number;
  duration: number;
  delay?: number;
}

interface NoiseOptions {
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  q?: number;
  gain: number;
  duration: number;
  delay?: number;
}

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // Ignore storage failures
    }
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime);
      } catch {
        // Ignore audio parameter errors
      }
    }
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public unlock(): void {
    const ua =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
        : undefined;
    if (ua && !ua.hasBeenActive) return;

    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    if (!this.muted) {
      this.ensureContext();
    }
  }

  public dispose(): void {
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.masterGain = null;
    }
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.noiseBuffer = null;
      try {
        void ctx.close().catch(() => {});
      } catch {
        // Ignore close errors
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;

    const ua =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
        : undefined;
    if (!this.ctx && ua && !ua.hasBeenActive) return null;

    if (!this.ctx) {
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.masterGain = null;
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      try {
        void this.ctx.resume().catch(() => {});
      } catch {
        // Ignore resume errors under autoplay restrictions
      }
    }

    if (!this.noiseBuffer && this.ctx) {
      try {
        const length = Math.floor(this.ctx.sampleRate * 0.45);
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      } catch {
        this.noiseBuffer = null;
      }
    }

    return this.ctx;
  }

  private scheduleDisconnect(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    source.onended = () => {
      source.onended = null;
      try {
        source.disconnect();
      } catch {
        // Ignore
      }
      for (let i = 0; i < nodes.length; i++) {
        try {
          nodes[i].disconnect();
        } catch {
          // Ignore
        }
      }
    };
  }

  private playTone(opts: ToneOptions): void {
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out) return;

    try {
      const start = ctx.currentTime + (opts.delay ?? 0);
      const stop = start + opts.duration;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = opts.type;
      osc.frequency.setValueAtTime(Math.max(20, opts.startFreq), start);
      if (opts.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), stop - 0.005);
      }

      gain.gain.setValueAtTime(opts.gain, start);
      gain.gain.exponentialRampToValueAtTime(0.001, stop - 0.005);

      osc.connect(gain);
      gain.connect(out);
      this.scheduleDisconnect(osc, [gain]);
      osc.start(start);
      osc.stop(stop);
    } catch {
      // Never throw from procedural audio synthesis
    }
  }

  private playNoise(opts: NoiseOptions): void {
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || !this.noiseBuffer) return;

    try {
      const start = ctx.currentTime + (opts.delay ?? 0);
      const stop = start + opts.duration;
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType;
      if (opts.q !== undefined) {
        filter.Q.setValueAtTime(opts.q, start);
      }
      filter.frequency.setValueAtTime(Math.max(40, opts.startFreq), start);
      if (opts.endFreq !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), stop - 0.01);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(opts.gain, start);
      gain.gain.exponentialRampToValueAtTime(0.001, stop - 0.005);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      this.scheduleDisconnect(noise, [filter, gain]);
      noise.start(start);
      noise.stop(stop);
    } catch {
      // Never throw from procedural audio synthesis
    }
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  public playShoot(heavy = false): void {
    this.playTone({
      type: heavy ? 'sawtooth' : 'square',
      startFreq: this.jitter(heavy ? 320 : 540, 0.07),
      endFreq: heavy ? 85 : 140,
      gain: heavy ? 0.12 : 0.08,
      duration: heavy ? 0.125 : 0.085,
    });
  }

  public playDash(): void {
    this.playNoise({
      filterType: 'bandpass',
      q: 2.2,
      startFreq: 1600,
      endFreq: 320,
      gain: 0.18,
      duration: 0.18,
    });
    this.playTone({
      type: 'triangle',
      startFreq: 240,
      endFreq: 620,
      gain: 0.09,
      duration: 0.14,
    });
  }

  public playEnemyHit(isKill = false): void {
    this.playTone({
      type: isKill ? 'sawtooth' : 'triangle',
      startFreq: this.jitter(isKill ? 240 : 420, 0.1),
      endFreq: isKill ? 55 : 160,
      gain: isKill ? 0.14 : 0.09,
      duration: isKill ? 0.18 : 0.07,
    });
    if (isKill) {
      this.playNoise({
        filterType: 'lowpass',
        startFreq: 900,
        gain: 0.11,
        duration: 0.15,
      });
    }
  }

  public playRicochet(): void {
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(1180, 0.08),
      endFreq: 660,
      gain: 0.065,
      duration: 0.065,
    });
  }

  public playPlayerDamage(): void {
    this.playTone({
      type: 'sawtooth',
      startFreq: 190,
      endFreq: 48,
      gain: 0.2,
      duration: 0.27,
    });
    this.playNoise({
      filterType: 'lowpass',
      startFreq: 650,
      gain: 0.16,
      duration: 0.21,
    });
  }

  public playDoorOpen(): void {
    const freqs = [330, 440, 660];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: freqs[i],
        gain: 0.1,
        duration: 0.15,
        delay: i * 0.055,
      });
    }
  }

  public playDoorLock(): void {
    this.playTone({
      type: 'square',
      startFreq: 220,
      endFreq: 110,
      gain: 0.1,
      duration: 0.18,
    });
  }

  public playUpgradePickup(): void {
    const notes = [440, 554.37, 659.25, 880];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: notes[i],
        gain: 0.12,
        duration: 0.23,
        delay: i * 0.065,
      });
    }
  }

  public playSniperCharge(): void {
    this.playTone({
      type: 'sine',
      startFreq: 340,
      endFreq: 1120,
      gain: 0.05,
      duration: 0.39,
    });
  }

  public playBossDeath(): void {
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.12;
      this.playTone({
        type: 'sawtooth',
        startFreq: 180 - i * 25,
        endFreq: 34,
        gain: 0.18,
        duration: 0.35,
        delay,
      });
      this.playNoise({
        filterType: 'lowpass',
        startFreq: 1100 - i * 180,
        gain: 0.16,
        duration: 0.3,
        delay,
      });
    }

    const chord = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < chord.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: chord[i],
        gain: 0.12,
        duration: 0.46,
        delay: 0.42 + i * 0.08,
      });
    }
  }

  public playShardPickup(): void {
    const base = this.jitter(920, 0.12);
    this.playTone({
      type: 'triangle',
      startFreq: base,
      endFreq: base * 1.45,
      gain: 0.075,
      duration: 0.08,
    });
  }

  public playExplosion(): void {
    this.playTone({
      type: 'sawtooth',
      startFreq: 140,
      endFreq: 32,
      gain: 0.22,
      duration: 0.37,
    });
    this.playNoise({
      filterType: 'lowpass',
      startFreq: 1100,
      endFreq: 160,
      gain: 0.22,
      duration: 0.34,
    });
  }

  public playRailgun(): void {
    this.playTone({
      type: 'sawtooth',
      startFreq: 1480,
      endFreq: 95,
      gain: 0.18,
      duration: 0.26,
    });
  }

  public playPlasmaShot(): void {
    this.playTone({
      type: 'triangle',
      startFreq: 360,
      endFreq: 110,
      gain: 0.16,
      duration: 0.21,
    });
  }

  public playScatterShot(): void {
    this.playTone({
      type: 'square',
      startFreq: 250,
      endFreq: 62,
      gain: 0.15,
      duration: 0.16,
    });
    this.playNoise({
      filterType: 'bandpass',
      startFreq: 950,
      gain: 0.16,
      duration: 0.13,
    });
  }

  public playShieldBreak(): void {
    const freqs = [980, 720, 420];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: freqs[i],
        gain: 0.13,
        duration: 0.13,
        delay: i * 0.035,
      });
    }
  }

  public playShopBuy(): void {
    const freqs = [587.33, 880];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: freqs[i],
        gain: 0.12,
        duration: 0.17,
        delay: i * 0.07,
      });
    }
  }

  public playWeaponSwitch(): void {
    this.playTone({
      type: 'square',
      startFreq: 520,
      endFreq: 760,
      gain: 0.06,
      duration: 0.055,
    });
  }

  public playTeleport(): void {
    this.playTone({
      type: 'sine',
      startFreq: 260,
      endFreq: 1040,
      gain: 0.13,
      duration: 0.21,
    });
  }
}
