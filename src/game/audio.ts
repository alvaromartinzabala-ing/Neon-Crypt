import { clampUnit, loadSettings, saveSettings } from './settings';
import { MusicTrackId, ProceduralMusicPlayer } from './music';
import type { WeaponId } from './types';

export type ShotAudioKind =
  | 'standard'
  | 'heavy'
  | 'empowered'
  | 'prism'
  | 'plasma'
  | 'storm'
  | 'cryo'
  | 'cluster';

export type HitmarkerKind = 'normal' | 'crit' | 'shield' | 'kill' | 'invuln';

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
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicPlayer = new ProceduralMusicPlayer();
  private lastPlayTimes = new Map<string, number>();
  private shootTakeIdx = 0;
  private activeVoices = 0;
  private readonly maxActiveVoices = 36;
  private muted: boolean = false;
  private masterVolume: number = 0.8;
  private sfxVolume: number = 0.9;
  private uiVolume: number = 0.85;
  private musicVolume: number = 0.55;

  constructor() {
    try {
      const settings = loadSettings();
      this.muted = settings.muted;
      this.masterVolume = clampUnit(settings.masterVolume);
      this.sfxVolume = clampUnit(settings.sfxVolume);
      this.uiVolume = clampUnit(settings.uiVolume);
      this.musicVolume = clampUnit(settings.musicVolume);
    } catch {
      this.muted = false;
      this.masterVolume = 0.8;
      this.sfxVolume = 0.9;
      this.uiVolume = 0.85;
      this.musicVolume = 0.55;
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

  public setVolumes(
    masterVolume: number,
    sfxVolume: number,
    uiVolume?: number,
    musicVolume?: number
  ): void {
    if (Number.isFinite(masterVolume)) {
      this.masterVolume = clampUnit(masterVolume);
    }
    if (Number.isFinite(sfxVolume)) {
      this.sfxVolume = clampUnit(sfxVolume);
    }
    if (uiVolume !== undefined && Number.isFinite(uiVolume)) {
      this.uiVolume = clampUnit(uiVolume);
    }
    if (musicVolume !== undefined && Number.isFinite(musicVolume)) {
      this.musicVolume = clampUnit(musicVolume);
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

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getEffectiveGain(): number {
    return this.muted ? 0 : this.masterVolume * this.sfxVolume;
  }

  public getEffectiveUiGain(): number {
    return this.muted ? 0 : this.masterVolume * this.uiVolume;
  }

  public getEffectiveMusicGain(): number {
    return this.muted ? 0 : this.masterVolume * this.musicVolume;
  }

  public setMusicTrack(track: MusicTrackId | null): void {
    this.musicPlayer.playTrack(track);
  }

  public setMusicDucked(ducked: boolean): void {
    this.musicPlayer.setDucked(ducked);
  }

  public setCombatIntensity(active: boolean): void {
    this.musicPlayer.setCombatIntensity(active);
  }

  public getCurrentMusicTrack(): MusicTrackId | null {
    return this.musicPlayer.getCurrentTrack();
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayTimes.get(key) ?? -Infinity;
    if (now - prev < minGapMs) return false;
    this.lastPlayTimes.set(key, now);
    return true;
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
      if (this.musicGain) {
        this.musicGain.gain.setValueAtTime(this.musicVolume * 0.52, t);
      }
    } catch {
      // Ignore audio parameter errors
    }
  }

  public playUiHover(): void {
    // Tactile Balatro-style soft card/chip brush tick
    this.playNoise({ filterType: 'bandpass', q: 2.2, startFreq: 2600, endFreq: 1400, gain: 0.042, duration: 0.026, channel: 'ui' });
    this.playTone({
      type: 'sine',
      startFreq: this.jitter(760, 0.04),
      endFreq: 980,
      gain: 0.024,
      duration: 0.032,
      channel: 'ui',
    });
  }

  public playUiClick(): void {
    // Crisp wooden/acrylic chip click with warm harmonic body
    this.playNoise({ filterType: 'bandpass', q: 3.1, startFreq: 1900, endFreq: 680, gain: 0.068, duration: 0.028, channel: 'ui' });
    this.playTone({
      type: 'triangle',
      startFreq: 420,
      endFreq: 740,
      gain: 0.065,
      duration: 0.052,
      channel: 'ui',
    });
  }

  public playSettingsSample(): void {
    this.playTone({ type: 'sine', startFreq: 523.25, gain: 0.075, duration: 0.085, channel: 'ui' });
    this.playTone({ type: 'triangle', startFreq: 659.25, gain: 0.055, duration: 0.09, delay: 0.035, channel: 'ui' });
  }

  private resetClosedContext(): void {
    this.musicPlayer.detach();
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.uiGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.activeVoices = 0;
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
    this.musicPlayer.detach();
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.musicGain = null;
    }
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

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.setValueAtTime(this.musicVolume * 0.52, this.ctx.currentTime);
        this.musicGain.connect(this.masterGain);
      } catch {
        this.ctx = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.uiGain = null;
        this.musicGain = null;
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

    if (this.ctx && this.musicGain) {
      this.musicPlayer.attach(this.ctx, this.musicGain, this.noiseBuffer);
    }

    return this.ctx;
  }

  private scheduleDisconnect(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    this.activeVoices++;
    source.onended = () => {
      source.onended = null;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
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
    if (opts.channel !== 'ui' && this.activeVoices >= this.maxActiveVoices) return;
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
    if (opts.channel !== 'ui' && this.activeVoices >= this.maxActiveVoices) return;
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

  public playShoot(heavy = false, kind: ShotAudioKind = heavy ? 'heavy' : 'standard'): void {
    if (!this.canPlay('shoot', 42)) return;
    // 4-take analog-filtered variation cycling so shots stay warm, punchy, and never fatiguing
    const takeMults = [0.94, 1.0, 1.055, 0.975];
    const mult = takeMults[this.shootTakeIdx % takeMults.length];
    this.shootTakeIdx = (this.shootTakeIdx + 1) % 4;

    // 1) Soft compressed kinetic thump (gives real punch without harsh buzzy square fatigue)
    this.playTone({
      type: 'sine',
      startFreq: this.jitter((heavy || kind === 'plasma' ? 148 : 210) * mult, 0.05),
      endFreq: 46,
      gain: heavy || kind === 'plasma' ? 0.16 : 0.115,
      duration: heavy || kind === 'plasma' ? 0.12 : 0.075,
    });

    // 2) Crisp filtered air-snap transient (bolt action / plasma valve release)
    this.playNoise({
      filterType: 'bandpass',
      q: kind === 'heavy' || kind === 'plasma' ? 1.1 : 2.1,
      startFreq: this.jitter((kind === 'heavy' ? 1250 : 2150) * mult, 0.08),
      endFreq: 380,
      gain: kind === 'heavy' || kind === 'plasma' ? 0.11 : 0.072,
      duration: 0.042,
    });

    // 3) Warm melodic harmonic pulse character per weapon / synergy
    if (kind === 'prism') {
      this.playTone({ type: 'sine', startFreq: this.jitter(740 * mult, 0.04), endFreq: 370, gain: 0.068, duration: 0.11 });
      this.playTone({ type: 'triangle', startFreq: this.jitter(1110 * mult, 0.04), endFreq: 740, gain: 0.045, duration: 0.095 });
    } else if (kind === 'plasma') {
      this.playTone({ type: 'triangle', startFreq: this.jitter(260 * mult, 0.05), endFreq: 54, gain: 0.12, duration: 0.16 });
      this.playNoise({ filterType: 'lowpass', startFreq: 980, endFreq: 180, gain: 0.09, duration: 0.13 });
    } else if (kind === 'storm') {
      this.playTone({ type: 'triangle', startFreq: this.jitter(640 * mult, 0.06), endFreq: 185, gain: 0.072, duration: 0.085 });
      this.playNoise({ filterType: 'bandpass', q: 3.2, startFreq: 3400, endFreq: 1100, gain: 0.055, duration: 0.06 });
    } else if (kind === 'cryo') {
      this.playTone({ type: 'sine', startFreq: this.jitter(1280 * mult, 0.04), endFreq: 690, gain: 0.058, duration: 0.09 });
      this.playNoise({ filterType: 'highpass', startFreq: 4800, endFreq: 2400, gain: 0.036, duration: 0.05 });
    } else if (kind === 'cluster') {
      this.playTone({ type: 'triangle', startFreq: this.jitter(320 * mult, 0.06), endFreq: 74, gain: 0.105, duration: 0.12 });
    } else if (kind === 'empowered') {
      this.playTone({ type: 'triangle', startFreq: this.jitter(520 * mult, 0.04), endFreq: 195, gain: 0.09, duration: 0.105 });
      this.playTone({ type: 'sine', startFreq: this.jitter(1046.5 * mult, 0.03), endFreq: 784, gain: 0.06, duration: 0.12 });
    } else if (heavy) {
      this.playTone({ type: 'triangle', startFreq: this.jitter(235 * mult, 0.05), endFreq: 58, gain: 0.115, duration: 0.125 });
    } else {
      // Warm tactile sci-fi pulse carbine chirp (no shrill square wave)
      this.playTone({ type: 'triangle', startFreq: this.jitter(440 * mult, 0.06), endFreq: 145, gain: 0.078, duration: 0.078 });
      this.playTone({ type: 'sine', startFreq: this.jitter(820 * mult, 0.05), endFreq: 290, gain: 0.028, duration: 0.05 });
    }
  }

  public playShellCasing(): void {
    if (!this.canPlay('casing', 110)) return;
    const base = this.jitter(3400, 0.12);
    this.playTone({ type: 'sine', startFreq: base, endFreq: base * 0.92, gain: 0.018, duration: 0.028, delay: 0.16 });
    this.playTone({ type: 'sine', startFreq: base * 1.07, endFreq: base * 0.98, gain: 0.012, duration: 0.022, delay: 0.24 });
  }

  public playDryFire(): void {
    if (!this.canPlay('dryfire', 140)) return;
    this.playNoise({ filterType: 'highpass', startFreq: 2600, gain: 0.09, duration: 0.026 });
    this.playTone({ type: 'square', startFreq: this.jitter(820, 0.05), endFreq: 460, gain: 0.045, duration: 0.028 });
  }

  public playHitmarker(kind: HitmarkerKind = 'normal'): void {
    if (!this.canPlay(`hit_${kind}`, kind === 'kill' ? 30 : 42)) return;
    if (kind === 'crit') {
      // Crisp bright Balatro-like glass/bell ding!
      this.playTone({ type: 'sine', startFreq: this.jitter(1174.66, 0.04), gain: 0.085, duration: 0.09 });
      this.playTone({ type: 'triangle', startFreq: this.jitter(1760, 0.04), gain: 0.055, duration: 0.075, delay: 0.015 });
    } else if (kind === 'shield' || kind === 'invuln') {
      this.playTone({ type: 'sine', startFreq: this.jitter(kind === 'invuln' ? 1480 : 1046.5, 0.05), endFreq: 740, gain: 0.058, duration: 0.07 });
    } else if (kind === 'kill') {
      // Juicy velvet sub-pop + satisfying harmonic chip snap
      this.playTone({ type: 'sine', startFreq: this.jitter(195, 0.07), endFreq: 48, gain: 0.145, duration: 0.15 });
      this.playTone({ type: 'triangle', startFreq: this.jitter(587.33, 0.06), endFreq: 880, gain: 0.052, duration: 0.09 });
      this.playNoise({ filterType: 'bandpass', q: 1.4, startFreq: 980, endFreq: 280, gain: 0.095, duration: 0.11 });
    } else {
      // Soft percussive velvet tick on normal hit
      this.playTone({ type: 'sine', startFreq: this.jitter(310, 0.07), endFreq: 120, gain: 0.075, duration: 0.048 });
      this.playNoise({ filterType: 'bandpass', q: 2.0, startFreq: 1850, gain: 0.036, duration: 0.025 });
    }
  }

  public playChainLightning(): void {
    if (!this.canPlay('lightning', 70)) return;
    this.playNoise({ filterType: 'bandpass', q: 3.0, startFreq: this.jitter(3200, 0.15), endFreq: 900, gain: 0.09, duration: 0.075 });
    this.playTone({ type: 'sawtooth', startFreq: this.jitter(1120, 0.12), endFreq: 240, gain: 0.055, duration: 0.065 });
  }

  public playCryoHit(): void {
    if (!this.canPlay('cryo', 85)) return;
    this.playTone({ type: 'sine', startFreq: this.jitter(1960, 0.09), endFreq: 1480, gain: 0.042, duration: 0.065 });
  }

  public playFootstep(): void {
    if (!this.canPlay('step', 180)) return;
    this.playNoise({ filterType: 'lowpass', startFreq: this.jitter(420, 0.15), gain: 0.026, duration: 0.035 });
  }

  public playSiphonShield(): void {
    this.playTone({ type: 'triangle', startFreq: 660, endFreq: 1180, gain: 0.095, duration: 0.18 });
    this.playTone({ type: 'sine', startFreq: 990, endFreq: 1560, gain: 0.055, duration: 0.2, delay: 0.05 });
  }

  public playHeartPickup(): void {
    this.playTone({ type: 'sine', startFreq: 523.25, gain: 0.11, duration: 0.13 });
    this.playTone({ type: 'triangle', startFreq: 698.46, gain: 0.12, duration: 0.2, delay: 0.07 });
  }

  public playRoomCleared(): void {
    const chord = [392, 493.88, 587.33, 783.99];
    for (let i = 0; i < chord.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: chord[i],
        gain: 0.095,
        duration: 0.24,
        delay: i * 0.055,
      });
    }
  }

  public playBossIntro(): void {
    this.playTone({ type: 'sawtooth', startFreq: 110, endFreq: 55, gain: 0.18, duration: 0.65 });
    this.playTone({ type: 'sawtooth', startFreq: 116.54, endFreq: 58.27, gain: 0.13, duration: 0.65, delay: 0.04 });
    this.playNoise({ filterType: 'lowpass', startFreq: 480, endFreq: 120, gain: 0.16, duration: 0.55 });
  }

  public playFloorAdvance(): void {
    const notes = [261.63, 329.63, 392, 523.25, 659.25];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: 'sine', startFreq: notes[i], endFreq: notes[i] * 1.15, gain: 0.1, duration: 0.26, delay: i * 0.06 });
    }
  }

  public playAchievementUnlock(): void {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: 'triangle', startFreq: notes[i], gain: 0.11, duration: 0.28, delay: i * 0.065, channel: 'ui' });
    }
  }

  public playItemReveal(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: 'sine', startFreq: notes[i], gain: 0.085, duration: 0.25, delay: i * 0.045, channel: 'ui' });
    }
  }

  public playGameStart(): void {
    this.playTone({ type: 'sawtooth', startFreq: 220, endFreq: 440, gain: 0.09, duration: 0.22, channel: 'ui' });
    this.playTone({ type: 'triangle', startFreq: 329.63, endFreq: 659.25, gain: 0.1, duration: 0.28, delay: 0.06, channel: 'ui' });
    this.playTone({ type: 'triangle', startFreq: 523.25, gain: 0.09, duration: 0.3, delay: 0.14, channel: 'ui' });
  }

  public playPauseToggle(paused: boolean): void {
    this.playTone({
      type: 'triangle',
      startFreq: paused ? 520 : 380,
      endFreq: paused ? 320 : 620,
      gain: 0.085,
      duration: 0.09,
      channel: 'ui',
    });
  }

  public playGameOver(): void {
    const notes = [293.66, 261.63, 233.08, 196, 146.83];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: 'sawtooth', startFreq: notes[i], endFreq: notes[i] * 0.92, gain: 0.1, duration: 0.36, delay: i * 0.14, channel: 'ui' });
    }
  }

  public playVictoryFanfare(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: 'triangle', startFreq: notes[i], gain: 0.12, duration: i === notes.length - 1 ? 0.72 : 0.24, delay: i * 0.09, channel: 'ui' });
    }
  }

  public playEnemyTelegraph(kind: 'sniper' | 'mystic' | 'mortar' | 'blink' = 'sniper'): void {
    if (!this.canPlay(`tel_${kind}`, 140)) return;
    if (kind === 'mystic') {
      this.playTone({ type: 'triangle', startFreq: 580, endFreq: 860, gain: 0.04, duration: 0.22 });
    } else if (kind === 'mortar') {
      this.playTone({ type: 'sine', startFreq: 680, endFreq: 260, gain: 0.045, duration: 0.26 });
    } else if (kind === 'blink') {
      this.playTone({ type: 'sine', startFreq: 220, endFreq: 920, gain: 0.05, duration: 0.12 });
    } else {
      this.playSniperCharge();
    }
  }

  public playDash(): void {
    // Punchy kinetic sub-snap + silky filtered slipstream whoosh + ascending harmonic warp zip
    this.playTone({ type: 'sine', startFreq: 195, endFreq: 48, gain: 0.14, duration: 0.11 });
    this.playNoise({
      filterType: 'bandpass',
      q: 1.7,
      startFreq: 2400,
      endFreq: 260,
      gain: 0.2,
      duration: 0.22,
    });
    this.playTone({
      type: 'triangle',
      startFreq: 260,
      endFreq: 860,
      gain: 0.085,
      duration: 0.14,
    });
    this.playTone({
      type: 'sine',
      startFreq: 520,
      endFreq: 1240,
      gain: 0.042,
      duration: 0.12,
      delay: 0.02,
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
    // Lush jazzy major-9th chord chime matching the Balatro lounge soundtrack
    const notes = [440, 554.37, 659.25, 830.61, 987.77];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({
        type: i >= 3 ? 'sine' : 'triangle',
        startFreq: notes[i],
        gain: i >= 3 ? 0.08 : 0.105,
        duration: 0.28,
        delay: i * 0.055,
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
    // Crisp glassy Balatro-chip chime rising warmly
    const base = this.jitter(987.77, 0.09);
    this.playTone({ type: 'sine', startFreq: base, gain: 0.068, duration: 0.095 });
    this.playTone({ type: 'triangle', startFreq: base * 1.25, gain: 0.042, duration: 0.11, delay: 0.025 });
  }

  public playWeaponShoot(
    weaponId: WeaponId,
    heavy = false,
    kind: ShotAudioKind = heavy ? 'heavy' : 'standard'
  ): void {
    if (weaponId === 'pulse') {
      this.playShoot(heavy, kind);
      return;
    }
    const minGap = weaponId === 'smg' ? 28 : 42;
    if (!this.canPlay(`shoot_${weaponId}`, minGap)) return;
    const takeMults = [0.93, 1.0, 1.06, 0.97];
    const mult = takeMults[this.shootTakeIdx % takeMults.length];
    this.shootTakeIdx = (this.shootTakeIdx + 1) % 4;

    if (weaponId === 'smg') {
      // Crisp, tight tactical SMG zip — dry so rapid fire stays crisp and readable
      this.playTone({ type: 'triangle', startFreq: this.jitter(560 * mult, 0.07), endFreq: 165, gain: 0.068, duration: 0.048 });
      this.playNoise({ filterType: 'bandpass', q: 2.8, startFreq: this.jitter(2900 * mult, 0.08), endFreq: 680, gain: 0.062, duration: 0.032 });
      return;
    }

    if (weaponId === 'shotgun') {
      // Huge punchy scatter blast + delayed brass pump rack click
      this.playTone({ type: 'sine', startFreq: this.jitter(135 * mult, 0.05), endFreq: 34, gain: 0.24, duration: 0.19 });
      this.playNoise({ filterType: 'lowpass', startFreq: this.jitter(1950 * mult, 0.07), endFreq: 210, gain: 0.22, duration: 0.2 });
      this.playNoise({ filterType: 'bandpass', q: 1.8, startFreq: 1450, endFreq: 420, gain: 0.08, duration: 0.06, delay: 0.14 });
      return;
    }

    if (weaponId === 'rail') {
      // High-energy electromagnetic crack + resonant violet capacitor ring
      this.playTone({ type: 'sawtooth', startFreq: this.jitter(1120 * mult, 0.04), endFreq: 120, gain: 0.11, duration: 0.2 });
      this.playTone({ type: 'sine', startFreq: this.jitter(1760 * mult, 0.03), endFreq: 660, gain: 0.085, duration: 0.22 });
      this.playNoise({ filterType: 'highpass', startFreq: 2600, endFreq: 900, gain: 0.12, duration: 0.12 });
      return;
    }

    // plasma_blaster (Inferno Cannon): deep molten mortar thump + pressurized ignition hiss
    this.playTone({ type: 'sine', startFreq: this.jitter(120 * mult, 0.05), endFreq: 38, gain: 0.22, duration: 0.24 });
    this.playTone({ type: 'triangle', startFreq: this.jitter(290 * mult, 0.06), endFreq: 68, gain: 0.13, duration: 0.2 });
    this.playNoise({ filterType: 'bandpass', q: 0.9, startFreq: 980, endFreq: 180, gain: 0.17, duration: 0.22 });
  }

  public playWeaponPickup(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: i >= 3 ? 'sine' : 'triangle', startFreq: notes[i], gain: 0.1, duration: 0.24, delay: i * 0.045 });
    }
  }

  public playWeaponUpgrade(): void {
    this.playNoise({ filterType: 'bandpass', q: 2.5, startFreq: 2200, endFreq: 900, gain: 0.08, duration: 0.06 });
    const notes = [523.25, 659.25, 987.77, 1318.51];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({ type: 'triangle', startFreq: notes[i], gain: 0.11, duration: 0.24, delay: i * 0.05 });
    }
  }

  public playExplosion(heavy = false): void {
    // Multi-layered comic/arcade boom matching explosion.gif impact!
    const gainScale = heavy ? 1.25 : 1.0;
    this.playTone({
      type: 'sine',
      startFreq: this.jitter(heavy ? 102 : 120, 0.06),
      endFreq: 24,
      gain: Math.min(0.32, 0.26 * gainScale),
      duration: heavy ? 0.56 : 0.44,
    });
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(heavy ? 240 : 210, 0.08),
      endFreq: 38,
      gain: Math.min(0.22, 0.16 * gainScale),
      duration: heavy ? 0.38 : 0.3,
    });
    // Initial crisp ignition crack
    this.playNoise({
      filterType: 'bandpass',
      q: 1.4,
      startFreq: 2800,
      endFreq: 340,
      gain: Math.min(0.26, 0.2 * gainScale),
      duration: 0.12,
    });
    // Rolling low debris roar
    this.playNoise({
      filterType: 'lowpass',
      startFreq: heavy ? 1320 : 1020,
      endFreq: 110,
      gain: Math.min(0.28, 0.22 * gainScale),
      duration: heavy ? 0.55 : 0.42,
      delay: 0.04,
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
    // Satisfying warm casino-chip purchase triad
    const freqs = [587.33, 880, 1174.66];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: i === 2 ? 'sine' : 'triangle',
        startFreq: freqs[i],
        gain: i === 2 ? 0.08 : 0.11,
        duration: 0.18,
        delay: i * 0.055,
      });
    }
  }

  public playRelicPickup(): void {
    const freqs = [523.25, 659.25, 987.77];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: freqs[i],
        gain: 0.11,
        duration: 0.16,
        delay: i * 0.055,
      });
    }
  }

  public playRelicDenied(): void {
    this.playTone({
      type: 'triangle',
      startFreq: 240,
      endFreq: 185,
      gain: 0.09,
      duration: 0.11,
    });
  }

  public playPotionUse(): void {
    const freqs = [440, 587.33, 783.99];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'sine',
        startFreq: freqs[i],
        gain: 0.12,
        duration: 0.18,
        delay: i * 0.06,
      });
    }
  }

  public playAegisUse(): void {
    const freqs = [329.63, 493.88, 659.25, 987.77];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: freqs[i],
        gain: 0.11,
        duration: 0.22,
        delay: i * 0.04,
      });
    }
  }

  public playTotemRevive(): void {
    const freqs = [392, 523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < freqs.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: freqs[i],
        gain: 0.15,
        duration: 0.42,
        delay: i * 0.06,
      });
    }
    this.playTone({
      type: 'sine',
      startFreq: 130.81,
      endFreq: 261.63,
      gain: 0.16,
      duration: 0.55,
    });
  }

  public playEmpPulse(): void {
    this.playTone({
      type: 'sine',
      startFreq: 880,
      endFreq: 52,
      gain: 0.2,
      duration: 0.44,
    });
    this.playTone({
      type: 'triangle',
      startFreq: 440,
      endFreq: 68,
      gain: 0.11,
      duration: 0.38,
    });
    this.playNoise({
      filterType: 'bandpass',
      q: 2.0,
      startFreq: 2100,
      endFreq: 220,
      gain: 0.16,
      duration: 0.36,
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

  public playReloadStart(): void {
    // Tactile magazine eject latch + soft pneumatic hiss
    this.playNoise({
      filterType: 'bandpass',
      q: 2.8,
      startFreq: 1650,
      endFreq: 520,
      gain: 0.09,
      duration: 0.09,
    });
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(360, 0.05),
      endFreq: 185,
      gain: 0.08,
      duration: 0.07,
    });
  }

  public playReload(activeSuccess = false): void {
    // Tactile slide-lock snap; adds bright golden 9th bell shimmer on active reload!
    this.playNoise({
      filterType: 'bandpass',
      q: 3.4,
      startFreq: 2400,
      endFreq: 980,
      gain: 0.075,
      duration: 0.045,
    });
    const base = activeSuccess ? 783.99 : 523.25;
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(base, 0.04),
      endFreq: activeSuccess ? 1046.5 : 659.25,
      gain: 0.1,
      duration: 0.13,
    });
    if (activeSuccess) {
      this.playTone({ type: 'sine', startFreq: 1174.66, gain: 0.075, duration: 0.18, delay: 0.045 });
      this.playTone({ type: 'sine', startFreq: 1567.98, gain: 0.065, duration: 0.22, delay: 0.09 });
    }
  }

  public playReloadJam(): void {
    this.playTone({
      type: 'triangle',
      startFreq: this.jitter(175, 0.06),
      endFreq: 95,
      gain: 0.12,
      duration: 0.18,
    });
    this.playNoise({
      filterType: 'bandpass',
      q: 2.0,
      startFreq: 540,
      endFreq: 240,
      gain: 0.09,
      duration: 0.14,
    });
  }

  public playChestOpen(): void {
    // Sparkling gilded loot chest fanfare
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    this.playNoise({ filterType: 'bandpass', q: 1.8, startFreq: 1400, endFreq: 420, gain: 0.12, duration: 0.12 });
    for (let i = 0; i < notes.length; i++) {
      this.playTone({
        type: i >= 3 ? 'sine' : 'triangle',
        startFreq: notes[i],
        gain: 0.105,
        duration: 0.26,
        delay: 0.03 + i * 0.052,
      });
    }
  }

  public playPropBreak(
    kind: 'crate' | 'urn' | 'low_cover' | 'bookshelf' | 'table' | 'bench' | 'brazier' | 'chest' = 'crate'
  ): void {
    if (kind === 'chest') {
      this.playChestOpen();
      return;
    }
    if (kind === 'brazier') {
      this.playTone({ type: 'sine', startFreq: this.jitter(540, 0.08), endFreq: 180, gain: 0.11, duration: 0.16 });
      this.playNoise({ filterType: 'bandpass', q: 1.2, startFreq: 2200, endFreq: 320, gain: 0.16, duration: 0.24 });
      return;
    }
    if (kind === 'bookshelf') {
      this.playNoise({ filterType: 'lowpass', startFreq: 950, endFreq: 220, gain: 0.16, duration: 0.24 });
      this.playNoise({ filterType: 'highpass', startFreq: 3200, endFreq: 1400, gain: 0.08, duration: 0.16, delay: 0.05 });
      this.playTone({ type: 'triangle', startFreq: this.jitter(220, 0.06), endFreq: 78, gain: 0.11, duration: 0.14 });
      return;
    }
    if (kind === 'table' || kind === 'bench') {
      this.playNoise({ filterType: 'lowpass', startFreq: 860, endFreq: 200, gain: 0.16, duration: 0.2 });
      this.playTone({ type: 'triangle', startFreq: this.jitter(240, 0.08), endFreq: 88, gain: 0.11, duration: 0.12 });
      return;
    }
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
        type: 'triangle',
        startFreq: this.jitter(420, 0.08),
        endFreq: 180,
        gain: 0.09,
        duration: 0.11,
      });
      return;
    }
    if (kind === 'low_cover') {
      this.playTone({
        type: 'triangle',
        startFreq: this.jitter(210, 0.08),
        endFreq: 82,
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
      type: 'triangle',
      startFreq: this.jitter(300, 0.08),
      endFreq: 120,
      gain: 0.09,
      duration: 0.1,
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

  public playSynergyUnlocked(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({
        type: 'triangle',
        startFreq: notes[i],
        endFreq: notes[i] * 1.03,
        gain: 0.1,
        duration: 0.22,
        delay: i * 0.065,
      });
    }
  }

  public playSpecialRoomEnter(): void {
    this.playTone({
      type: 'sawtooth',
      startFreq: 165,
      endFreq: 110,
      gain: 0.08,
      duration: 0.36,
    });
    this.playTone({
      type: 'triangle',
      startFreq: 330,
      endFreq: 247,
      gain: 0.09,
      duration: 0.28,
      delay: 0.04,
    });
  }
}
