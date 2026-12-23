import { clampUnit, loadSettings, saveSettings } from './settings';

interface ToneOptions {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  gain: number;
  duration: number;
  delay?: number;
  channel?: 'sfx' | 'ui';
}

interface NoiseOptions {
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  q?: number;
  gain: number;
  duration: number;
  delay?: number;
  channel?: 'sfx' | 'ui';
}

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;
  private masterVolume: number = 0.8;
  private sfxVolume: number = 0.9;
  private uiVolume: number = 0.85;

  constructor() {
    try {
      const settings = loadSettings();
      this.muted = settings.muted;
      this.masterVolume = clampUnit(settings.masterVolume);
      this.sfxVolume = clampUnit(settings.sfxVolume);
      this.uiVolume = clampUnit(settings.uiVolume);
    } catch {
      this.muted = false;
      this.masterVolume = 0.8;
      this.sfxVolume = 0.9;
      this.uiVolume = 0.85;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateGains();
    if (!this.muted) {
      this.unlock();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      const settings = loadSettings();
      saveSettings({ ...settings, muted: this.muted });
    } catch {
      // Ignore storage failures
    }
    this.updateGains();
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public setVolumes(masterVolume: number, sfxVolume: number, uiVolume?: number): void {
    if (Number.isFinite(masterVolume)) {
      this.masterVolume = clampUnit(masterVolume);
    }
    if (Number.isFinite(sfxVolume)) {
      this.sfxVolume = clampUnit(sfxVolume);
    }
    if (uiVolume !== undefined && Number.isFinite(uiVolume)) {
      this.uiVolume = clampUnit(uiVolume);
    }
    this.updateGains();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getUiVolume(): number {
    return this.uiVolume;
  }

  public getEffectiveGain(): number {
    return this.muted ? 0 : this.masterVolume * this.sfxVolume;
  }

  public getEffectiveUiGain(): number {
    return this.muted ? 0 : this.masterVolume * this.uiVolume;
  }

  private updateGains(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      if (this.masterGain) {
        const targetMaster = this.muted ? 0 : 0.55 * this.masterVolume;
        this.masterGain.gain.setValueAtTime(targetMaster, t);
      }
      if (this.sfxGain) {
        this.sfxGain.gain.setValueAtTime(this.sfxVolume, t);
      }
      if (this.uiGain) {
        this.uiGain.gain.setValueAtTime(this.uiVolume, t);
      }
    } catch {
      // Ignore audio parameter errors
    }
  }

  public playUiHover(): void {
    this.playTone({
      type: 'triangle',
      startFreq: 880,
      endFreq: 960,
      gain: 0.03,
      duration: 0.03,
      channel: 'ui',
    });
  }

  public playUiClick(): void {
    this.playTone({
      type: 'sine',
      startFreq: 520,
      endFreq: 780,
      gain: 0.07,
      duration: 0.055,
      channel: 'ui',
    });
  }

  public playSettingsSample(): void {
    this.playTone({
      type: 'triangle',
      startFreq: 440,
      endFreq: 660,
      gain: 0.08,
      duration: 0.07,
      channel: 'ui',
    });
  }

  private resetClosedContext(): void {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.uiGain = null;
    this.noiseBuffer = null;
  }

  public unlock(): void {
    if (this.ctx) {
      if ((this.ctx.state as string) === 'closed') {
        this.resetClosedContext();
      } else {
        if ((this.ctx.state as string) !== 'running') {
          try {
            const res = this.ctx.resume();
            if (res && typeof res.catch === 'function') {
              void res.catch(() => {});
            }
          } catch {
            // Ignore synchronous resume errors in restricted WebKit environments
          }
        }
        return;
      }
    }

    if (!this.muted) {
      this.ensureContext(true);
    }
  }

  public dispose(): void {
    if (this.uiGain) {
      try {
        this.uiGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.uiGain = null;
    }
    if (this.sfxGain) {
      try {
        this.sfxGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.sfxGain = null;
    }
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

  private ensureContext(fromUserGesture = false): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (this.ctx && (this.ctx.state as string) === 'closed') {
      this.resetClosedContext();
    }

    const ua =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
        : undefined;
    if (!fromUserGesture && !this.ctx && ua && !ua.hasBeenActive) return null;

    if (!this.ctx) {
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();

        this.masterGain = this.ctx.createGain();
        const targetMaster = this.muted ? 0 : 0.55 * this.masterVolume;
        this.masterGain.gain.setValueAtTime(targetMaster, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
        this.sfxGain.connect(this.masterGain);

        this.uiGain = this.ctx.createGain();
        this.uiGain.gain.setValueAtTime(this.uiVolume, this.ctx.currentTime);
        this.uiGain.connect(this.masterGain);
      } catch {
        this.ctx = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.uiGain = null;
        return null;
      }
    }

    if ((this.ctx.state as string) !== 'running') {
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
    const out = (opts.channel === 'ui' ? this.uiGain : this.sfxGain) ?? this.masterGain;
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
    const out = (opts.channel === 'ui' ? this.uiGain : this.sfxGain) ?? this.masterGain;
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
      startFreq: this.jitter(heavy ? 320 : 540, 0.08),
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
      startFreq: this.jitter(isKill ? 240 : 420, 0.08),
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
      startFreq: this.jitter(190, 0.08),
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
      startFreq: this.jitter(140, 0.08),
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
      startFreq: this.jitter(1480, 0.08),
      endFreq: 95,
      gain: 0.18,
      duration: 0.26,
    });
  }

  public playPlasmaShot(): void {
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(360, 0.08),
      endFreq: 110,
      gain: 0.16,
      duration: 0.21,
    });
  }

  public playScatterShot(): void {
    this.playTone({
      type: 'square',
      startFreq: this.jitter(250, 0.08),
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

  public playSmgShot(): void {
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(720, 0.08),
      endFreq: 540,
      gain: 0.09,
      duration: 0.05,
    });
    this.playTone({
      type: 'square',
      startFreq: this.jitter(410, 0.08),
      gain: 0.045,
      duration: 0.03,
    });
  }

  public playDiscShot(): void {
    this.playTone({
      type: 'square',
      startFreq: this.jitter(780, 0.08),
      endFreq: 650,
      gain: 0.1,
      duration: 0.06,
    });
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(1620, 0.08),
      gain: 0.05,
      duration: 0.04,
    });
  }

  public playArcShot(): void {
    this.playNoise({
      filterType: 'highpass',
      startFreq: 2400,
      endFreq: 700,
      gain: 0.15,
      duration: 0.1,
    });
    this.playTone({
      type: 'sawtooth',
      startFreq: this.jitter(300, 0.08),
      gain: 0.07,
      duration: 0.09,
    });
  }

  public playSonicShot(): void {
    this.playTone({
      type: 'sine',
      startFreq: this.jitter(120, 0.08),
      endFreq: 360,
      gain: 0.16,
      duration: 0.24,
    });
    this.playNoise({
      filterType: 'bandpass',
      q: 1.6,
      startFreq: 950,
      gain: 0.12,
      duration: 0.17,
    });
  }

  public playReloadStart(): void {
    this.playTone({
      type: 'square',
      startFreq: this.jitter(380, 0.08),
      gain: 0.1,
      duration: 0.06,
    });
    this.playNoise({
      filterType: 'bandpass',
      q: 2.5,
      startFreq: 1200,
      endFreq: 500,
      gain: 0.1,
      duration: 0.12,
    });
  }

  public playReload(activeSuccess = false): void {
    const base = activeSuccess ? 980 : 640;
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(base, 0.08),
      endFreq: activeSuccess ? 1320 : 760,
      gain: 0.11,
      duration: 0.14,
    });
    if (activeSuccess) {
      this.playTone({
        type: 'sine',
        startFreq: this.jitter(1560, 0.08),
        gain: 0.08,
        duration: 0.12,
        delay: 0.09,
      });
    }
  }

  public playReloadJam(): void {
    this.playTone({
      type: 'sawtooth',
      startFreq: this.jitter(160, 0.08),
      endFreq: 110,
      gain: 0.15,
      duration: 0.3,
    });
    this.playNoise({
      filterType: 'lowpass',
      startFreq: 500,
      gain: 0.14,
      duration: 0.25,
    });
  }

  public playPropBreak(kind: 'crate' | 'urn' | 'low_cover' = 'crate'): void {
    if (kind === 'urn') {
      this.playNoise({
        filterType: 'bandpass',
        q: 1.4,
        startFreq: 1600,
        endFreq: 420,
        gain: 0.18,
        duration: 0.22,
      });
      this.playTone({
        type: 'square',
        startFreq: this.jitter(400, 0.08),
        gain: 0.08,
        duration: 0.09,
      });
      return;
    }
    if (kind === 'low_cover') {
      this.playTone({
        type: 'square',
        startFreq: this.jitter(220, 0.08),
        endFreq: 95,
        gain: 0.14,
        duration: 0.18,
      });
      this.playNoise({
        filterType: 'lowpass',
        startFreq: 1200,
        gain: 0.14,
        duration: 0.16,
      });
      return;
    }
    this.playNoise({
      filterType: 'lowpass',
      startFreq: 800,
      endFreq: 260,
      gain: 0.15,
      duration: 0.2,
    });
    this.playTone({
      type: 'square',
      startFreq: this.jitter(320, 0.08),
      gain: 0.09,
      duration: 0.08,
    });
  }

  public playBossPhaseChange(): void {
    const chord = [329.63, 415.3, 523.25, 659.25];
    for (let i = 0; i < chord.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: this.jitter(chord[i], 0.08),
        gain: 0.13,
        duration: 0.4,
        delay: i * 0.09,
      });
    }
    this.playNoise({
      filterType: 'bandpass',
      q: 3,
      startFreq: 2200,
      endFreq: 400,
      gain: 0.15,
      duration: 0.3,
      delay: 0.12,
    });
  }

  public playTrapActivate(
    kind: 'spikes' | 'laser_emitter' | 'electric_floor' = 'spikes'
  ): void {
    if (kind === 'electric_floor') {
      this.playNoise({
        filterType: 'bandpass',
        q: 3.2,
        startFreq: this.jitter(5400, 0.06),
        endFreq: 1600,
        gain: 0.17,
        duration: 0.15,
      });
      this.playNoise({
        filterType: 'highpass',
        startFreq: 3200,
        endFreq: 900,
        gain: 0.1,
        duration: 0.09,
        delay: 0.06,
      });
      this.playTone({
        type: 'sawtooth',
        startFreq: this.jitter(120, 0.06),
        endFreq: 54,
        gain: 0.13,
        duration: 0.24,
      });
      this.playTone({
        type: 'square',
        startFreq: this.jitter(1680, 0.08),
        endFreq: 720,
        gain: 0.06,
        duration: 0.07,
        delay: 0.02,
      });
      return;
    }
    if (kind === 'laser_emitter') {
      this.playTone({
        type: 'sine',
        startFreq: this.jitter(600, 0.08),
        endFreq: 2600,
        gain: 0.14,
        duration: 0.3,
      });
      this.playNoise({
        filterType: 'highpass',
        startFreq: 4000,
        endFreq: 1200,
        gain: 0.12,
        duration: 0.18,
      });
      return;
    }
    this.playNoise({
      filterType: 'lowpass',
      startFreq: 900,
      endFreq: 180,
      gain: 0.18,
      duration: 0.3,
    });
    this.playTone({
      type: 'square',
      startFreq: this.jitter(260, 0.08),
      endFreq: 120,
      gain: 0.12,
      duration: 0.2,
    });
  }
}
