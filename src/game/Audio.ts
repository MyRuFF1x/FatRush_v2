import type { AudioSettings, CharacterId, EmoteAnimId, MapId, SkinAbilityId } from './types';

export const AUDIO_CONFIG = {
  MASTER_GAIN: 0.35,
  LOOKAHEAD_MS: 25,
  SCHEDULE_AHEAD_SEC: 0.12,
  LIMITER_THRESHOLD: -14,
  LIMITER_KNEE: 12,
  LIMITER_RATIO: 12,
  LIMITER_ATTACK: 0.003,
  LIMITER_RELEASE: 0.12,
} as const;

export const MAP_MUSIC_BPM: Record<'lobby' | MapId, number> = {
  lobby: 115,
  kitchen: 135,
  lava: 90,
  rooftop: 115,
  space: 105,
  beach: 110,
  cyber_arena: 128,
  ice_peak: 104,
  abandoned_castle: 96,
  candy_land: 138,
};

export const DANCE_TRACK_BPM: Record<'breakbeat' | 'moonwalk' | 'robot' | 'victory_flex', number> = {
  breakbeat: 128,
  moonwalk: 112,
  robot: 122,
  victory_flex: 132,
};

export type TimerHandle = number | ReturnType<typeof setTimeout>;

export interface AudioEngineDeps {
  createContext?: () => AudioContext | null;
  setTimeoutFn?: (cb: () => void, ms: number) => TimerHandle;
  clearTimeoutFn?: (id: TimerHandle) => void;
}

/**
 * 100% procedural Web Audio API sound effects and lookahead music engine.
 * Features a master DynamicsCompressorNode limiter, safe headroom gain,
 * exact ctx.currentTime lookahead scheduling, smooth attack/release envelopes,
 * per-map distinct instrumentation, dance music ducking, and strict onended cleanup.
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: AudioSettings = { musicVolume: 0.45, sfxVolume: 0.75, muted: false };

  private musicTimer: TimerHandle | null = null;
  private loopGeneration = 0;
  private nextNoteTime = 0;
  private step = 0;
  private currentTheme: 'lobby' | MapId = 'lobby';
  private musicWanted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private activeSubgraphTimers = new Set<TimerHandle>();
  private lastHoverTime = 0;

  private danceTimer: TimerHandle | null = null;
  private danceGeneration = 0;
  private danceActive = false;
  private danceId: 'breakbeat' | 'moonwalk' | 'robot' | 'victory_flex' = 'breakbeat';
  private danceStep = 0;
  private nextDanceNoteTime = 0;
  private danceEndTime = 0;

  private podiumTimer: TimerHandle | null = null;
  private podiumGeneration = 0;
  private podiumActive = false;
  private podiumVictory = true;
  private podiumStep = 0;
  private nextPodiumNoteTime = 0;

  private inSplash = false;
  private splashAborted = false;
  private splashTimers = new Set<TimerHandle>();
  private splashSources = new Set<AudioScheduledSourceNode>();
  private splashNodes = new Set<AudioNode>();
  private splashGainParams = new Set<AudioParam>();
  private pendingGestureCleanup: (() => void) | null = null;

  private readonly createContextFn: () => AudioContext | null;
  private readonly setTimeoutFn: (cb: () => void, ms: number) => TimerHandle;
  private readonly clearTimeoutFn: (id: TimerHandle) => void;

  constructor(deps: AudioEngineDeps = {}) {
    this.createContextFn =
      deps.createContext ??
      (() => {
        if (typeof window === 'undefined') return null;
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        return Ctx ? new Ctx() : null;
      });
    this.setTimeoutFn =
      deps.setTimeoutFn ??
      ((cb, ms) => (typeof window !== 'undefined' ? window.setTimeout(cb, ms) : globalThis.setTimeout(cb, ms)));
    this.clearTimeoutFn =
      deps.clearTimeoutFn ??
      ((id) => {
        if (typeof window !== 'undefined') window.clearTimeout(id as unknown as number);
        else globalThis.clearTimeout(id as ReturnType<typeof setTimeout>);
      });
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const created = this.createContextFn();
      if (!created) return null;
      this.ctx = created;

      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.masterGain = this.ctx.createGain();
      this.limiter = this.ctx.createDynamicsCompressor();

      const now = this.ctx.currentTime;
      this.masterGain.gain.setValueAtTime(AUDIO_CONFIG.MASTER_GAIN, now);
      this.limiter.threshold.setValueAtTime(AUDIO_CONFIG.LIMITER_THRESHOLD, now);
      this.limiter.knee.setValueAtTime(AUDIO_CONFIG.LIMITER_KNEE, now);
      this.limiter.ratio.setValueAtTime(AUDIO_CONFIG.LIMITER_RATIO, now);
      this.limiter.attack.setValueAtTime(AUDIO_CONFIG.LIMITER_ATTACK, now);
      this.limiter.release.setValueAtTime(AUDIO_CONFIG.LIMITER_RELEASE, now);

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);

      this.applyGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private registerCleanup(
    source: OscillatorNode | AudioBufferSourceNode,
    nodesToDisconnect: AudioNode[],
  ) {
    source.onended = () => {
      source.onended = null;
      try {
        source.disconnect();
      } catch {
        // Already disconnected
      }
      for (const node of nodesToDisconnect) {
        try {
          node.disconnect();
        } catch {
          // Already disconnected
        }
      }
    };
  }

  private registerSplashCleanup(
    source: AudioScheduledSourceNode,
    nodesToDisconnect: AudioNode[],
    gainParams: AudioParam[] = [],
  ) {
    this.splashSources.add(source);
    for (const node of nodesToDisconnect) {
      this.splashNodes.add(node);
    }
    for (const gp of gainParams) {
      this.splashGainParams.add(gp);
    }
    source.onended = () => {
      source.onended = null;
      this.splashSources.delete(source);
      try {
        source.disconnect();
      } catch {
        // Already disconnected
      }
      for (const node of nodesToDisconnect) {
        this.splashNodes.delete(node);
        try {
          node.disconnect();
        } catch {
          // Already disconnected
        }
      }
      for (const gp of gainParams) {
        this.splashGainParams.delete(gp);
      }
    };
  }

  beginSplash() {
    this.stopSplashAudio();
    this.splashAborted = false;
    this.inSplash = true;
    this.stopMusic();
  }

  stopSplashAudio() {
    this.inSplash = false;
    this.splashAborted = true;

    for (const tid of this.splashTimers) {
      this.clearTimeoutFn(tid);
    }
    this.splashTimers.clear();

    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const gp of this.splashGainParams) {
      try {
        (gp as unknown as { cancelScheduledValues?: (t: number) => void }).cancelScheduledValues?.(now);
        gp.setValueAtTime(0, now);
      } catch {
        // Ignore disconnected param errors
      }
    }
    this.splashGainParams.clear();

    for (const src of this.splashSources) {
      src.onended = null;
      try {
        src.stop(now);
      } catch {
        // Already stopped
      }
      try {
        src.disconnect();
      } catch {
        // Already disconnected
      }
    }
    this.splashSources.clear();

    for (const node of this.splashNodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
    this.splashNodes.clear();
  }

  /**
   * Applies click-free attack + exponential decay + zero-crossing release envelope.
   * Returns the safe stop timestamp after amplitude reaches 0.
   */
  private applyEnvelope(
    gainParam: AudioParam,
    startTime: number,
    peak: number,
    attackSec: number,
    durationSec: number,
  ): number {
    const safePeak = Math.max(0.001, peak);
    const dur = Math.max(0.02, durationSec);
    const atk = Math.max(0.004, Math.min(attackSec, dur * 0.35));
    const decayEnd = startTime + dur;
    const zeroEnd = decayEnd + 0.015;

    gainParam.setValueAtTime(0.0001, startTime);
    gainParam.linearRampToValueAtTime(safePeak, startTime + atk);
    gainParam.exponentialRampToValueAtTime(0.0001, decayEnd);
    gainParam.linearRampToValueAtTime(0, zeroEnd);
    return zeroEnd + 0.01;
  }

  getStepDurationSec(theme: 'lobby' | MapId = this.currentTheme): number {
    const bpm = MAP_MUSIC_BPM[theme] ?? 115;
    // 16th-note grid: 4 steps per beat
    return 60 / (bpm * 4);
  }

  isDancePlaying(): boolean {
    return this.danceActive;
  }

  isPodiumMusicPlaying(): boolean {
    return this.podiumActive;
  }

  private stopMusicLoop() {
    this.loopGeneration += 1;
    if (this.musicTimer !== null) {
      this.clearTimeoutFn(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private stopDanceLoopOnly() {
    this.danceGeneration += 1;
    if (this.danceTimer !== null) {
      this.clearTimeoutFn(this.danceTimer);
      this.danceTimer = null;
    }
    this.danceActive = false;
  }

  private stopPodiumLoopOnly() {
    this.podiumGeneration += 1;
    if (this.podiumTimer !== null) {
      this.clearTimeoutFn(this.podiumTimer);
      this.podiumTimer = null;
    }
    this.podiumActive = false;
  }

  private startLookaheadLoop() {
    this.stopMusicLoop();
    const ctx = this.ctx;
    if (
      !ctx ||
      this.inSplash ||
      !this.musicWanted ||
      this.danceActive ||
      this.settings.muted ||
      this.settings.musicVolume <= 0.01
    ) {
      return;
    }

    const gen = this.loopGeneration;
    this.nextNoteTime = ctx.currentTime + 0.03;

    const tick = () => {
      if (gen !== this.loopGeneration || !this.musicWanted || this.danceActive) return;
      const activeCtx = this.ctx;
      if (
        !activeCtx ||
        this.settings.muted ||
        this.settings.musicVolume <= 0.01
      ) {
        this.stopMusicLoop();
        return;
      }

      if (activeCtx.state !== 'running') {
        this.nextNoteTime = activeCtx.currentTime + 0.04;
      } else {
        if (this.nextNoteTime < activeCtx.currentTime - 0.05) {
          this.nextNoteTime = activeCtx.currentTime + 0.03;
        }
        const horizon = activeCtx.currentTime + AUDIO_CONFIG.SCHEDULE_AHEAD_SEC;
        const stepSec = this.getStepDurationSec();
        while (this.nextNoteTime < horizon) {
          this.playMusicStep(this.nextNoteTime);
          this.nextNoteTime += stepSec;
        }
      }

      this.musicTimer = this.setTimeoutFn(tick, AUDIO_CONFIG.LOOKAHEAD_MS);
    };

    tick();
  }

  updateSettings(settings: AudioSettings) {
    const prevMuted = this.settings.muted;
    const prevVol = this.settings.musicVolume;
    this.settings = { ...settings };
    this.applyGains();

    const shouldSilence = this.settings.muted || this.settings.musicVolume <= 0.01;
    if (shouldSilence) {
      this.stopMusicLoop();
      if (this.podiumTimer !== null) {
        this.clearTimeoutFn(this.podiumTimer);
        this.podiumTimer = null;
        this.podiumGeneration += 1;
      }
      if (this.settings.muted) {
        this.stopDanceLoopOnly();
      }
      return;
    }

    const becameAudible = prevMuted || prevVol <= 0.01;
    if (this.podiumActive && (becameAudible || this.podiumTimer === null)) {
      this.ensureContext();
      this.startPodiumLookaheadLoop();
      return;
    }
    if (this.musicWanted && !this.danceActive && (becameAudible || this.musicTimer === null)) {
      this.ensureContext();
      this.startLookaheadLoop();
    }
  }

  private applyGains() {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const musicTarget =
      this.settings.muted || this.danceActive ? 0.0001 : this.settings.musicVolume * 0.6;
    this.musicGain.gain.setTargetAtTime(
      this.settings.muted ? 0 : musicTarget,
      now,
      this.danceActive ? 0.05 : 0.09,
    );
    this.sfxGain.gain.setTargetAtTime(
      this.settings.muted ? 0 : this.settings.sfxVolume * 0.85,
      now,
      0.02,
    );
  }

  private armGestureResume(autoStartLobbyIfUnset = false) {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    if (this.pendingGestureCleanup) {
      return;
    }
    const events: Array<'pointerdown' | 'keydown' | 'touchstart' | 'click'> = [
      'pointerdown',
      'keydown',
      'touchstart',
      'click',
    ];
    let handled = false;

    const cleanup = () => {
      for (const evt of events) {
        window.removeEventListener(evt, onGesture, true);
      }
      if (this.pendingGestureCleanup === cleanup) {
        this.pendingGestureCleanup = null;
      }
    };

    const resumePlaybackAfterGesture = () => {
      this.applyGains();
      if (this.inSplash) return;
      if (this.settings.muted || this.settings.musicVolume <= 0.01) return;
      if (this.podiumActive && this.podiumTimer === null) {
        this.startPodiumLookaheadLoop();
        return;
      }
      if (!this.musicWanted && autoStartLobbyIfUnset && !this.podiumActive) {
        this.startMusic(this.currentTheme || 'lobby');
        return;
      }
      if (this.musicWanted && !this.danceActive && this.musicTimer === null) {
        this.startLookaheadLoop();
      }
    };

    const onGesture = () => {
      if (handled) return;
      handled = true;
      cleanup();
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(resumePlaybackAfterGesture)
          .catch(() => {});
      } else {
        resumePlaybackAfterGesture();
      }
    };

    this.pendingGestureCleanup = cleanup;
    for (const evt of events) {
      window.addEventListener(evt, onGesture, { once: true, capture: true });
    }
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      this.armGestureResume(false);
      ctx
        .resume()
        .then(() => {
          this.applyGains();
          if (this.inSplash || this.settings.muted || this.settings.musicVolume <= 0.01) return;
          if (this.podiumActive && this.podiumTimer === null) {
            this.startPodiumLookaheadLoop();
            return;
          }
          if (this.musicWanted && !this.danceActive && this.musicTimer === null) {
            this.startLookaheadLoop();
          }
        })
        .catch(() => {});
    }
    if (this.inSplash || this.settings.muted || this.settings.musicVolume <= 0.01) return;
    if (this.podiumActive && this.podiumTimer === null) {
      this.startPodiumLookaheadLoop();
      return;
    }
    if (this.musicWanted && !this.danceActive && this.musicTimer === null) {
      this.startLookaheadLoop();
    }
  }

  bindGlobalUnlock(): () => void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return () => {};
    }
    this.armGestureResume(true);
    return () => {
      this.pendingGestureCleanup?.();
    };
  }

  startMusic(theme: 'lobby' | MapId) {
    this.stopPodiumLoopOnly();
    if (
      this.musicWanted &&
      this.currentTheme === theme &&
      (this.musicTimer !== null || this.danceActive)
    ) {
      if (this.ctx?.state === 'suspended') {
        this.armGestureResume(false);
      }
      return;
    }

    if (this.currentTheme !== theme && this.danceActive) {
      this.stopDanceTrack(false);
    }

    this.stopMusicLoop();
    if (this.currentTheme !== theme) {
      this.step = 0;
    }
    this.currentTheme = theme;
    this.musicWanted = true;

    if (this.inSplash || this.settings.muted || this.settings.musicVolume <= 0.01 || this.danceActive) {
      return;
    }
    const ctx = this.ensureContext();
    this.applyGains();
    if (ctx && ctx.state === 'suspended') {
      this.armGestureResume(false);
    }
    this.startLookaheadLoop();
  }

  setMusicTheme(theme: 'lobby' | MapId) {
    if (this.currentTheme === theme && (!this.musicWanted || this.musicTimer !== null || this.danceActive)) {
      return;
    }
    if (this.musicWanted) {
      this.startMusic(theme);
    } else {
      this.currentTheme = theme;
      this.step = 0;
    }
  }

  startPodiumMusic(victory: boolean) {
    this.musicWanted = false;
    this.stopMusicLoop();
    this.stopDanceLoopOnly();
    this.stopPodiumLoopOnly();

    this.podiumActive = true;
    this.podiumVictory = victory;
    this.podiumStep = 0;

    if (this.settings.muted || this.settings.musicVolume <= 0.01) {
      return;
    }
    this.ensureContext();
    this.applyGains();
    this.startPodiumLookaheadLoop();
  }

  stopPodiumMusic() {
    this.stopPodiumLoopOnly();
  }

  private startPodiumLookaheadLoop() {
    if (this.podiumTimer !== null) {
      this.clearTimeoutFn(this.podiumTimer);
      this.podiumTimer = null;
    }
    this.podiumGeneration += 1;

    const ctx = this.ctx;
    if (
      !ctx ||
      !this.podiumActive ||
      this.settings.muted ||
      this.settings.musicVolume <= 0.01
    ) {
      return;
    }

    const gen = this.podiumGeneration;
    const stepSec = this.podiumVictory ? 60 / (120 * 4) : 60 / (76 * 4);
    this.nextPodiumNoteTime = ctx.currentTime + 0.04;

    const tick = () => {
      if (gen !== this.podiumGeneration || !this.podiumActive) return;
      const activeCtx = this.ctx;
      if (
        !activeCtx ||
        this.settings.muted ||
        this.settings.musicVolume <= 0.01
      ) {
        if (this.podiumTimer !== null) {
          this.clearTimeoutFn(this.podiumTimer);
          this.podiumTimer = null;
        }
        return;
      }

      if (activeCtx.state !== 'running') {
        this.nextPodiumNoteTime = activeCtx.currentTime + 0.04;
      } else {
        if (this.nextPodiumNoteTime < activeCtx.currentTime - 0.05) {
          this.nextPodiumNoteTime = activeCtx.currentTime + 0.03;
        }
        const horizon = activeCtx.currentTime + AUDIO_CONFIG.SCHEDULE_AHEAD_SEC;
        while (this.nextPodiumNoteTime < horizon) {
          this.playPodiumMusicStep(this.nextPodiumNoteTime);
          this.nextPodiumNoteTime += stepSec;
        }
      }

      this.podiumTimer = this.setTimeoutFn(tick, AUDIO_CONFIG.LOOKAHEAD_MS);
    };

    tick();
  }

  stopMusic() {
    this.musicWanted = false;
    this.stopMusicLoop();
    this.stopDanceLoopOnly();
    this.stopPodiumLoopOnly();
  }

  dispose() {
    this.stopSplashAudio();
    this.pendingGestureCleanup?.();
    this.pendingGestureCleanup = null;
    this.stopMusic();
    for (const tid of this.activeSubgraphTimers) {
      this.clearTimeoutFn(tid);
    }
    this.activeSubgraphTimers.clear();
  }

  /**
   * Plays a custom rhythmic dance track while smoothly ducking & pausing map music,
   * then smoothly restores map music once the dance finishes.
   */
  playDanceTrack(emoteId: EmoteAnimId, durationSec = 4.0) {
    if (
      emoteId !== 'breakbeat' &&
      emoteId !== 'moonwalk' &&
      emoteId !== 'robot' &&
      emoteId !== 'victory_flex'
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted) return;

    this.stopDanceLoopOnly();
    this.danceActive = true;
    this.danceId = emoteId;
    this.danceStep = 0;

    // Smoothly duck & pause main map music loop
    this.stopMusicLoop();
    this.applyGains();

    const gen = this.danceGeneration;
    const bpm = DANCE_TRACK_BPM[emoteId];
    const stepSec = 60 / (bpm * 4);
    this.nextDanceNoteTime = ctx.currentTime + 0.03;
    this.danceEndTime = ctx.currentTime + Math.max(1.2, durationSec);

    const tick = () => {
      if (gen !== this.danceGeneration || !this.danceActive) return;
      const activeCtx = this.ctx;
      if (!activeCtx || this.settings.muted) {
        this.stopDanceTrack(true);
        return;
      }

      if (activeCtx.currentTime >= this.danceEndTime) {
        this.stopDanceTrack(true);
        return;
      }

      if (activeCtx.state === 'running') {
        if (this.nextDanceNoteTime < activeCtx.currentTime - 0.04) {
          this.nextDanceNoteTime = activeCtx.currentTime + 0.02;
        }
        const horizon = Math.min(
          this.danceEndTime,
          activeCtx.currentTime + AUDIO_CONFIG.SCHEDULE_AHEAD_SEC,
        );
        while (this.nextDanceNoteTime < horizon) {
          this.playDanceStep(this.nextDanceNoteTime);
          this.nextDanceNoteTime += stepSec;
        }
      }

      this.danceTimer = this.setTimeoutFn(tick, AUDIO_CONFIG.LOOKAHEAD_MS);
    };

    tick();
  }

  stopDanceTrack(resumeMapMusic = true) {
    const wasActive = this.danceActive;
    this.stopDanceLoopOnly();
    if (!wasActive) return;
    this.applyGains();
    if (
      resumeMapMusic &&
      this.musicWanted &&
      !this.settings.muted &&
      this.settings.musicVolume > 0.01
    ) {
      this.ensureContext();
      this.startLookaheadLoop();
    }
  }

  // ---------- Procedural Instrument Voices ----------

  private playWarmKick(ctx: AudioContext, dest: AudioNode, t: number, punch = 0.42) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, t);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.095);

    const stopAt = this.applyEnvelope(g.gain, t, punch, 0.006, 0.14);

    osc.connect(lp).connect(g).connect(dest);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  private playTimpaniHit(ctx: AudioContext, dest: AudioNode, t: number, freq = 82) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.45, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.12);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, t);
    lp.frequency.exponentialRampToValueAtTime(130, t + 0.46);

    const stopAt = this.applyEnvelope(g.gain, t, 0.46, 0.012, 0.46);
    osc.connect(lp).connect(g).connect(dest);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  private playSoftHat(ctx: AudioContext, dest: AudioNode, t: number, open = false, peakScale = 1) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(open ? 6400 : 7600, t);
    bp.Q.setValueAtTime(1.6, t);

    const g = ctx.createGain();
    const dur = open ? 0.085 : 0.036;
    const peak = (open ? 0.085 : 0.048) * peakScale;
    const stopAt = this.applyEnvelope(g.gain, t, peak, 0.004, dur);

    src.connect(bp).connect(g).connect(dest);
    this.registerCleanup(src, [bp, g]);
    src.start(t);
    src.stop(stopAt);
  }

  private playSoftClap(ctx: AudioContext, dest: AudioNode, t: number, peak = 0.11) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, t);
    bp.Q.setValueAtTime(1.2, t);

    const g = ctx.createGain();
    const stopAt = this.applyEnvelope(g.gain, t, peak, 0.005, 0.09);

    src.connect(bp).connect(g).connect(dest);
    this.registerCleanup(src, [bp, g]);
    src.start(t);
    src.stop(stopAt);
  }

  private playWindGust(ctx: AudioContext, dest: AudioNode, t: number) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, t);
    bp.frequency.linearRampToValueAtTime(680, t + 0.18);
    bp.frequency.linearRampToValueAtTime(290, t + 0.34);
    bp.Q.setValueAtTime(3.2, t);

    const g = ctx.createGain();
    const stopAt = this.applyEnvelope(g.gain, t, 0.065, 0.09, 0.32);

    src.connect(bp).connect(g).connect(dest);
    this.registerCleanup(src, [bp, g]);
    src.start(t);
    src.stop(stopAt);
  }

  private playFunkBass(ctx: AudioContext, dest: AudioNode, t: number, freq: number, dur = 0.17) {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 0.5, t);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(760, t);
    lp.frequency.exponentialRampToValueAtTime(280, t + dur);
    lp.Q.setValueAtTime(2.2, t);

    const stopAt = this.applyEnvelope(g.gain, t, 0.25, 0.008, dur);

    osc.connect(lp);
    sub.connect(lp);
    lp.connect(g).connect(dest);
    this.registerCleanup(osc, []);
    this.registerCleanup(sub, [lp, g]);
    osc.start(t);
    sub.start(t);
    osc.stop(stopAt);
    sub.stop(stopAt);
  }

  private playDarkSubBass(ctx: AudioContext, dest: AudioNode, t: number, freq: number, dur = 0.34) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.5, t);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, t);
    lp.frequency.exponentialRampToValueAtTime(95, t + dur);
    lp.Q.setValueAtTime(2.5, t);

    const stopAt = this.applyEnvelope(g.gain, t, 0.32, 0.015, dur);
    osc.connect(lp).connect(g).connect(dest);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  private playSynthwavePulse(ctx: AudioContext, dest: AudioNode, t: number, freq: number, dur = 0.11) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1150, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    lp.Q.setValueAtTime(3.2, t);

    const stopAt = this.applyEnvelope(g.gain, t, 0.19, 0.005, dur);
    osc.connect(lp).connect(g).connect(dest);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  private playMarimbaNote(ctx: AudioContext, dest: AudioNode, t: number, freq: number, dur = 0.24, peak = 0.18) {
    const body = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();

    body.type = 'sine';
    body.frequency.setValueAtTime(freq, t);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 4, t);

    const overGain = ctx.createGain();
    const overStop = this.applyEnvelope(overGain.gain, t, peak * 0.28, 0.004, 0.048);
    const stopAt = this.applyEnvelope(g.gain, t, peak, 0.005, dur);

    overtone.connect(overGain).connect(dest);
    body.connect(g).connect(dest);
    this.registerCleanup(overtone, [overGain]);
    this.registerCleanup(body, [g]);
    overtone.start(t);
    body.start(t);
    overtone.stop(overStop);
    body.stop(stopAt);
  }

  private playCosmicBellEcho(ctx: AudioContext, dest: AudioNode, t: number, freq: number) {
    const taps = [
      { delay: 0, peak: 0.12, dur: 0.28 },
      { delay: 0.21, peak: 0.052, dur: 0.24 },
      { delay: 0.42, peak: 0.022, dur: 0.2 },
    ];
    for (const tap of taps) {
      const tt = t + tap.delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, tt);
      const stopAt = this.applyEnvelope(g.gain, tt, tap.peak, 0.012, tap.dur);
      osc.connect(g).connect(dest);
      this.registerCleanup(osc, [g]);
      osc.start(tt);
      osc.stop(stopAt);
    }
  }

  private playWarmChord(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    freqs: number[],
    dur = 0.32,
    wave: OscillatorType = 'triangle',
    cutoff = 1250,
    peak = 0.1,
    splashTrack = false,
  ) {
    if (freqs.length === 0) return;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.5), t + dur);

    const g = ctx.createGain();
    const stopAt = this.applyEnvelope(g.gain, t, peak, 0.018, dur);

    lp.connect(g).connect(dest);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(f, t);
      osc.connect(lp);
      const sharedNodes = idx === freqs.length - 1 ? [lp, g] : [];
      if (splashTrack) {
        this.registerSplashCleanup(osc, sharedNodes, idx === freqs.length - 1 ? [g.gain] : []);
      } else {
        this.registerCleanup(osc, sharedNodes);
      }
      osc.start(t);
      osc.stop(stopAt);
    });
  }

  private playSmoothLead(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    freq: number,
    dur = 0.21,
    wave1: OscillatorType = 'triangle',
    peak = 0.12,
  ) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc1.type = wave1;
    osc1.frequency.setValueAtTime(freq, t);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.003, t);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1750, t);
    lp.frequency.exponentialRampToValueAtTime(880, t + dur);
    lp.Q.setValueAtTime(1.4, t);

    const stopAt = this.applyEnvelope(g.gain, t, peak, 0.012, dur);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g).connect(dest);
    this.registerCleanup(osc1, []);
    this.registerCleanup(osc2, [lp, g]);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  // ---------- Per-Map Music Generator ----------

  private playMusicStep(t: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const s = this.step % 32;
    const barStep = s % 16;
    const chordIdx = Math.floor(s / 8) % 4;
    const dest = this.musicGain;

    if (this.currentTheme === 'kitchen') {
      // 135 BPM: Bright cheerful pop-funk (D -> Bm7 -> G -> A7)
      const roots = [146.83, 123.47, 98.0, 110.0];
      const chords = [
        [293.66, 369.99, 440.0],
        [246.94, 293.66, 369.99],
        [196.0, 246.94, 293.66],
        [220.0, 277.18, 329.63],
      ];
      const melody: (number | null)[] = [
        587.33, null, 739.99, 880.0, null, 739.99, 659.25, null,
        493.88, null, 587.33, null, 739.99, null, 659.25, 587.33,
        783.99, null, 739.99, null, 659.25, 587.33, null, 493.88,
        554.37, null, 659.25, null, 880.0, null, 739.99, null,
      ];
      if (barStep % 4 === 0 || barStep === 14) {
        this.playWarmKick(ctx, dest, t, barStep % 4 === 0 ? 0.44 : 0.28);
      }
      if (barStep % 2 === 1 || barStep % 4 === 2) {
        this.playSoftHat(ctx, dest, t, barStep === 6 || barStep === 14, 1.05);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t, 0.13);
      }
      if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14) {
        const oct = barStep === 6 || barStep === 14 ? 2.0 : 1.0;
        this.playFunkBass(ctx, dest, t, roots[chordIdx] * oct, 0.14);
      }
      if (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14) {
        this.playWarmChord(ctx, dest, t, chords[chordIdx], 0.13, 'triangle', 1650, 0.1);
      }
      const mel = melody[s];
      if (mel) {
        this.playSmoothLead(ctx, dest, t, mel, 0.16, 'triangle', 0.13);
      }
    } else if (this.currentTheme === 'lava') {
      // 90 BPM: Slow, heavy, dark, ominous track with minor chords, deep bass & sparse timpani
      const roots = [82.41, 65.41, 110.0, 77.78]; // E1, C1, A1, Eb1
      const chords = [
        [164.81, 196.0, 246.94], // Em
        [130.81, 164.81, 196.0], // C
        [220.0, 261.63, 329.63], // Am
        [196.0, 246.94, 293.66], // G/B tension
      ];
      const darkLead: (number | null)[] = [
        329.63, null, null, null, 311.13, null, null, null,
        261.63, null, null, null, 246.94, null, null, null,
        329.63, null, null, null, 349.23, null, null, null,
        311.13, null, null, null, 246.94, null, null, null,
      ];
      // Booming sparse timpani hits
      if (s === 0 || s === 10 || s === 16 || s === 26 || s === 30) {
        this.playTimpaniHit(ctx, dest, t, s === 30 ? 92 : 76);
      }
      if (barStep === 0 || barStep === 8) {
        this.playWarmKick(ctx, dest, t, 0.48);
      }
      if (barStep % 4 === 0) {
        this.playDarkSubBass(ctx, dest, t, roots[chordIdx], 0.42);
      }
      if (s % 8 === 0) {
        this.playWarmChord(ctx, dest, t, chords[chordIdx], 0.65, 'sawtooth', 520, 0.085);
      }
      const mel = darkLead[s];
      if (mel) {
        this.playSmoothLead(ctx, dest, t, mel, 0.45, 'sawtooth', 0.075);
      }
    } else if (this.currentTheme === 'rooftop') {
      // 115 BPM: Tense electronic synthwave/thriller pulsing bass + wind ambience
      const roots = [110.0, 87.31, 98.0, 123.47]; // Am -> F -> G -> Bdim/E7
      const arps = [
        [440.0, 523.25, 659.25, 523.25],
        [349.23, 440.0, 523.25, 440.0],
        [392.0, 493.88, 587.33, 493.88],
        [415.3, 493.88, 659.25, 493.88],
      ];
      if (barStep % 4 === 0) {
        this.playWarmKick(ctx, dest, t, 0.43);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t, 0.14);
      }
      if (barStep % 2 === 1) {
        this.playSoftHat(ctx, dest, t, barStep === 15, 0.85);
      }
      // Driving 16th-note pulsing synthwave bass
      if (barStep % 2 === 0 || barStep === 15) {
        this.playSynthwavePulse(ctx, dest, t, roots[chordIdx], 0.11);
      }
      // Thriller minor arp
      const arpFreq = arps[chordIdx][barStep % 4];
      if (barStep % 2 === 0) {
        this.playSmoothLead(ctx, dest, t, arpFreq, 0.13, 'sawtooth', 0.08);
      }
      // Ambient rooftop wind gusts
      if (s === 2 || s === 18) {
        this.playWindGust(ctx, dest, t);
      }
    } else if (this.currentTheme === 'space') {
      // 105 BPM: Cosmic ambient synth with shimmering echo arpeggios & ethereal pads
      const roots = [146.83, 116.54, 98.0, 110.0];
      const pads = [
        [293.66, 349.23, 440.0],
        [233.08, 293.66, 349.23],
        [196.0, 233.08, 293.66],
        [220.0, 293.66, 329.63],
      ];
      const shimmerArp: (number | null)[] = [
        587.33, null, 698.46, null, 880.0, null, 1046.5, null,
        466.16, null, 587.33, null, 698.46, null, 880.0, null,
        392.0, null, 466.16, null, 587.33, null, 783.99, null,
        440.0, null, 587.33, null, 659.25, null, 880.0, null,
      ];
      if (barStep === 0 || barStep === 10) {
        this.playWarmKick(ctx, dest, t, 0.24);
      }
      if (barStep === 0 || barStep === 8) {
        this.playFunkBass(ctx, dest, t, roots[chordIdx], 0.34);
      }
      if (s % 8 === 0) {
        this.playWarmChord(ctx, dest, t, pads[chordIdx], 0.62, 'sine', 950, 0.08);
      }
      const bell = shimmerArp[s];
      if (bell) {
        this.playCosmicBellEcho(ctx, dest, t, bell);
      }
    } else if (this.currentTheme === 'beach') {
      // 110 BPM: Sunny tropical house / reggae rhythm with calypso marimba melody
      const roots = [174.61, 146.83, 116.54, 130.81];
      const chords = [
        [349.23, 440.0, 523.25],
        [293.66, 349.23, 440.0],
        [233.08, 293.66, 349.23],
        [261.63, 329.63, 392.0],
      ];
      const marimba: (number | null)[] = [
        523.25, null, 659.25, 698.46, null, 659.25, 587.33, null,
        523.25, null, 440.0, null, 587.33, null, 523.25, null,
        466.16, null, 587.33, 698.46, null, 659.25, 587.33, null,
        523.25, null, 587.33, null, 659.25, null, 783.99, null,
      ];
      if (barStep % 4 === 0) {
        this.playWarmKick(ctx, dest, t, 0.38);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t, 0.085);
      }
      if (barStep % 4 === 2) {
        this.playSoftHat(ctx, dest, t, true, 0.75);
      }
      if (barStep === 0 || barStep === 6 || barStep === 10) {
        this.playFunkBass(ctx, dest, t, roots[chordIdx], 0.22);
      }
      // Reggae off-beat skank chords on the '&' of each beat
      if (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14) {
        this.playWarmChord(ctx, dest, t, chords[chordIdx], 0.14, 'triangle', 1500, 0.085);
      }
      const marFreq = marimba[s];
      if (marFreq) {
        this.playMarimbaNote(ctx, dest, t, marFreq, 0.22, 0.16);
      }
    } else if (this.currentTheme === 'cyber_arena') {
      // 128 BPM: Neon cyberpunk electronic synthwave groove (F#m -> D -> E -> C#m)
      const roots = [92.5, 73.42, 82.41, 69.3];
      const cyberArps = [
        [369.99, 440.0, 554.37, 440.0],
        [293.66, 369.99, 440.0, 369.99],
        [329.63, 415.3, 493.88, 415.3],
        [277.18, 329.63, 415.3, 329.63],
      ];
      if (barStep % 4 === 0) {
        this.playWarmKick(ctx, dest, t, 0.45);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t, 0.13);
      }
      if (barStep % 2 === 1) {
        this.playSoftHat(ctx, dest, t, barStep === 7 || barStep === 15, 0.85);
      }
      if (barStep % 2 === 0 || barStep === 11) {
        this.playSynthwavePulse(ctx, dest, t, roots[chordIdx] * (barStep % 4 === 2 ? 2 : 1), 0.1);
      }
      const arpNote = cyberArps[chordIdx][barStep % 4];
      this.playSmoothLead(ctx, dest, t, arpNote, 0.11, 'triangle', 0.085);
      if (s % 8 === 0) {
        this.playWarmChord(ctx, dest, t, cyberArps[chordIdx].slice(0, 3), 0.28, 'sawtooth', 980, 0.065);
      }
    } else if (this.currentTheme === 'ice_peak') {
      // 104 BPM: Crystal winter alpine bells & icy pad (Cm -> Ab -> Eb -> Bb)
      const roots = [130.81, 103.83, 155.56, 116.54];
      const pads = [
        [261.63, 311.13, 392.0],
        [207.65, 261.63, 311.13],
        [311.13, 392.0, 466.16],
        [233.08, 293.66, 349.23],
      ];
      const crystalMel: (number | null)[] = [
        523.25, null, 622.25, null, 783.99, null, 622.25, null,
        415.3, null, 523.25, null, 622.25, null, 783.99, null,
        622.25, null, 783.99, null, 932.33, null, 783.99, null,
        587.33, null, 698.46, null, 783.99, null, 587.33, null,
      ];
      if (barStep === 0 || barStep === 8) {
        this.playWarmKick(ctx, dest, t, 0.28);
      }
      if (barStep === 0 || barStep === 6 || barStep === 12) {
        this.playFunkBass(ctx, dest, t, roots[chordIdx], 0.28);
      }
      if (s % 8 === 0) {
        this.playWarmChord(ctx, dest, t, pads[chordIdx], 0.58, 'sine', 900, 0.085);
      }
      const bellNote = crystalMel[s];
      if (bellNote) {
        this.playCosmicBellEcho(ctx, dest, t, bellNote);
      }
      if (s === 4 || s === 20) {
        this.playWindGust(ctx, dest, t);
      }
    } else if (this.currentTheme === 'abandoned_castle') {
      // 96 BPM: Mysterious gothic castle organ & harmonic minor motif (Dm -> Bb -> Gm -> A7)
      const roots = [73.42, 116.54, 98.0, 110.0];
      const organChords = [
        [146.83, 174.61, 220.0],
        [233.08, 293.66, 349.23],
        [196.0, 233.08, 293.66],
        [220.0, 277.18, 329.63],
      ];
      const gothicLead: (number | null)[] = [
        293.66, null, 349.23, null, 440.0, null, 415.3, null,
        349.23, null, 293.66, null, 277.18, null, 293.66, null,
        392.0, null, 466.16, null, 587.33, null, 523.25, null,
        440.0, null, 554.37, null, 659.25, null, 554.37, null,
      ];
      if (barStep === 0 || barStep === 10) {
        this.playTimpaniHit(ctx, dest, t, barStep === 0 ? 74 : 86);
      }
      if (barStep % 4 === 0) {
        this.playDarkSubBass(ctx, dest, t, roots[chordIdx], 0.36);
      }
      if (s % 8 === 0) {
        this.playWarmChord(ctx, dest, t, organChords[chordIdx], 0.62, 'triangle', 760, 0.095);
      }
      const leadNote = gothicLead[s];
      if (leadNote) {
        this.playSmoothLead(ctx, dest, t, leadNote, 0.28, 'triangle', 0.095);
      }
    } else if (this.currentTheme === 'candy_land') {
      // 138 BPM: Upbeat bouncy sweet pop melody (C -> G -> Am -> F)
      const roots = [130.81, 98.0, 110.0, 87.31];
      const sweetChords = [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
      ];
      const sweetLead: (number | null)[] = [
        523.25, 659.25, 783.99, null, 659.25, null, 783.99, 880.0,
        783.99, null, 587.33, null, 659.25, 587.33, 523.25, null,
        440.0, 523.25, 659.25, null, 587.33, null, 523.25, null,
        698.46, null, 659.25, 587.33, 523.25, null, 783.99, null,
      ];
      if (barStep % 4 === 0 || barStep === 14) {
        this.playWarmKick(ctx, dest, t, 0.4);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t, 0.11);
      }
      if (barStep % 2 === 1) {
        this.playSoftHat(ctx, dest, t, barStep === 7, 0.85);
      }
      if (barStep % 2 === 0) {
        this.playFunkBass(ctx, dest, t, roots[chordIdx] * (barStep % 4 === 2 ? 2 : 1), 0.13);
      }
      if (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14) {
        this.playWarmChord(ctx, dest, t, sweetChords[chordIdx], 0.12, 'triangle', 1200, 0.08);
      }
      const melNote = sweetLead[s];
      if (melNote) {
        this.playMarimbaNote(ctx, dest, t, melNote, 0.16, 0.17);
      }
    } else {
      // Lobby: 115 BPM upbeat warm lounge groove (kept lean for crisp UI background)
      const roots = [130.81, 110.0, 87.31, 98.0];
      const chords = [
        [261.63, 329.63, 392.0],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ];
      const melody: (number | null)[] = [
        523.25, null, 587.33, null, 659.25, null, 523.25, 587.33,
        440.0, null, 523.25, null, 659.25, null, 587.33, null,
        698.46, null, 659.25, null, 587.33, null, 523.25, 440.0,
        392.0, null, 493.88, null, 587.33, null, 523.25, null,
      ];
      if (barStep % 4 === 0 || barStep === 14) {
        this.playWarmKick(ctx, dest, t, barStep % 4 === 0 ? 0.4 : 0.22);
      }
      if (barStep % 4 === 2) {
        this.playSoftHat(ctx, dest, t, true);
      } else if (barStep % 2 === 1) {
        this.playSoftHat(ctx, dest, t, false);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t);
      }
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
        this.playFunkBass(ctx, dest, t, roots[chordIdx] * (barStep === 6 || barStep === 14 ? 2 : 1), 0.17);
      }
      if (s % 8 === 0 || barStep === 6 || barStep === 14) {
        this.playWarmChord(ctx, dest, t, chords[chordIdx], s % 8 === 0 ? 0.34 : 0.16);
      }
      const melFreq = melody[s];
      if (melFreq) {
        this.playSmoothLead(ctx, dest, t, melFreq, 0.21);
      }
    }

    this.step = (this.step + 1) % 32;
  }

  // ---------- Dedicated Dance Emote Grooves ----------

  private playDanceStep(t: number) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const dest = this.sfxGain;
    const s = this.danceStep % 16;

    if (this.danceId === 'breakbeat') {
      // Syncopated 128 BPM funk breakbeat
      if (s === 0 || s === 3 || s === 6 || s === 10) {
        this.playWarmKick(ctx, dest, t, 0.48);
      }
      if (s === 4 || s === 12 || s === 15) {
        this.playSoftClap(ctx, dest, t, s === 15 ? 0.08 : 0.17);
      }
      if (s % 2 === 1) {
        this.playSoftHat(ctx, dest, t, s === 7, 1.15);
      }
      const bassNotes: Record<number, number> = { 0: 110, 3: 130.81, 6: 146.83, 8: 110, 10: 164.81, 14: 196 };
      if (bassNotes[s]) {
        this.playFunkBass(ctx, dest, t, bassNotes[s], 0.15);
      }
      if (s === 0 || s === 6 || s === 12) {
        this.playWarmChord(ctx, dest, t, [329.63, 440, 523.25], 0.11, 'sawtooth', 1800, 0.09);
      }
    } else if (this.danceId === 'moonwalk') {
      // Silky 112 BPM retro synth-pop disco groove
      if (s % 4 === 0) {
        this.playWarmKick(ctx, dest, t, 0.42);
      }
      if (s % 4 === 2) {
        this.playSoftHat(ctx, dest, t, true, 1.1);
      }
      if (s === 4 || s === 12) {
        this.playSoftClap(ctx, dest, t, 0.14);
      }
      const discoBass = [130.81, 261.63, 146.83, 293.66, 164.81, 329.63, 196.0, 392.0];
      if (s % 2 === 0) {
        this.playFunkBass(ctx, dest, t, discoBass[(s / 2) % discoBass.length], 0.14);
      }
      const synthLead: Record<number, number> = { 0: 523.25, 3: 659.25, 6: 783.99, 8: 659.25, 11: 587.33, 14: 523.25 };
      if (synthLead[s]) {
        this.playMarimbaNote(ctx, dest, t, synthLead[s], 0.2, 0.18);
      }
    } else if (this.danceId === 'robot') {
      // Crisp 122 BPM mechanical electro-funk
      if (s === 0 || s === 5 || s === 8 || s === 13) {
        this.playWarmKick(ctx, dest, t, 0.45);
      }
      if (s === 4 || s === 12) {
        this.playSoftClap(ctx, dest, t, 0.16);
      }
      if (s % 2 === 0) {
        this.playSoftHat(ctx, dest, t, false, 1.2);
      }
      const roboSeq = [220, 440, 330, 440, 261.63, 523.25, 392, 523.25];
      if (s % 2 === 0) {
        this.playSynthwavePulse(ctx, dest, t, roboSeq[(s / 2) % roboSeq.length], 0.085);
      }
      if (s === 2 || s === 6 || s === 10 || s === 14) {
        this.playSmoothLead(ctx, dest, t, s === 14 ? 880 : 659.25, 0.08, 'square', 0.08);
      }
    } else {
      // victory_flex: 132 BPM epic brassy hip-hop fanfare
      if (s === 0 || s === 6 || s === 8 || s === 11) {
        this.playTimpaniHit(ctx, dest, t, 88);
      }
      if (s === 4 || s === 12) {
        this.playSoftClap(ctx, dest, t, 0.18);
      }
      this.playSoftHat(ctx, dest, t, s === 7 || s === 15, s % 2 === 0 ? 0.9 : 0.65);
      if (s === 0 || s === 6 || s === 10) {
        this.playWarmChord(ctx, dest, t, [261.63, 329.63, 392.0, 523.25], 0.22, 'sawtooth', 1950, 0.11);
      }
      const fanfare: Record<number, number> = { 0: 523.25, 4: 659.25, 8: 783.99, 12: 1046.5 };
      if (fanfare[s]) {
        this.playSmoothLead(ctx, dest, t, fanfare[s], 0.2, 'sawtooth', 0.12);
      }
    }

    this.danceStep = (this.danceStep + 1) % 16;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.3,
    delaySec = 0,
    splashTrack = false,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + Math.max(0, delaySec);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

    const stopAt = this.applyEnvelope(g.gain, t, volume, 0.005, duration);

    osc.connect(g).connect(this.sfxGain);
    if (splashTrack) {
      this.registerSplashCleanup(osc, [g], [g.gain]);
    } else {
      this.registerCleanup(osc, [g]);
    }
    osc.start(t);
    osc.stop(stopAt);
  }

  playHover() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastHoverTime < 45) return;
    this.lastHoverTime = now;
    this.playTone(360, 260, 0.028, 'sine', 0.065);
  }

  playClick() {
    this.playTone(500, 250, 0.065, 'triangle', 0.24);
  }

  playStartConfirm() {
    this.playTone(392, 523.25, 0.12, 'triangle', 0.22, 0);
    this.playTone(523.25, 659.25, 0.14, 'triangle', 0.22, 0.045);
    this.playTone(659.25, 783.99, 0.18, 'triangle', 0.24, 0.09);
  }

  playBuy() {
    this.playTone(523, 659, 0.09, 'triangle', 0.28, 0);
    this.playTone(659, 988, 0.14, 'triangle', 0.28, 0.07);
  }

  /**
   * Soft double low refusal thump when player tries to spend coins they don't have (<= 220 Hz).
   */
  playRefusalCoins() {
    this.playTone(220, 150, 0.11, 'triangle', 0.24, 0);
    this.playTone(175, 110, 0.14, 'sine', 0.24, 0.11);
  }

  playJump(weight = 60) {
    const pitchScale = 1.05 - Math.min(0.35, (weight - 60) / 300);
    this.playTone(230 * pitchScale, 520 * pitchScale, 0.14, 'sine', 0.26);
  }

  playDash() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.005;

    // Soft muffled air/cloth whoosh (lowpass <= 460 Hz, zero harshness)
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(460, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + 0.16);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t, 0.24, 0.012, 0.15);
    src.connect(lp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [lp, ng]);
    src.start(t);
    src.stop(nStop);

    // Subtle soft low sweep
    this.playTone(175, 72, 0.13, 'triangle', 0.18, 0);
  }

  playPickup(isGolden = false) {
    const jitter = 0.94 + Math.random() * 0.12;
    if (isGolden) {
      this.playTone(523.25, 783.99, 0.12, 'triangle', 0.3, 0);
      this.playTone(783.99, 1046.5, 0.22, 'triangle', 0.3, 0.08);
    } else {
      this.playTone(420 * jitter, 760 * jitter, 0.11, 'triangle', 0.26);
    }
  }

  playCombo(combo: number) {
    const base = 440 + Math.min(combo, 10) * 45;
    this.playTone(base, base * 1.25, 0.12, 'sine', 0.22);
  }

  playHit() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.005;

    // Dull soft low-frequency body thump (sine + lowpassed triangle <= 380 Hz)
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.18);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, t);
    const stopAt = this.applyEnvelope(g.gain, t, 0.34, 0.006, 0.18);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);

    this.playTone(110, 42, 0.16, 'sine', 0.32, 0);
  }

  playPowerUp() {
    this.playTone(392, 587, 0.1, 'sine', 0.26, 0);
    this.playTone(587, 880, 0.15, 'sine', 0.26, 0.075);
  }

  playBossHorn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(102, t + 0.44);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(460, t);
    const stopAt = this.applyEnvelope(g.gain, t, 0.28, 0.025, 0.44);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  /**
   * Synthesizes a sinister, low-pitched "Ha-ha-ha!" boss laugh with vibrato
   * and cavern feedback echo purely via Web Audio API, disconnecting all nodes cleanly.
   */
  playBossLaugh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;

    const now = ctx.currentTime + 0.02;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.75, now);
    master.connect(this.sfxGain);

    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.19, now);
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.setValueAtTime(950, now);
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.35, now);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.42, now);

    master.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay);
    echoFilter.connect(wetGain);
    wetGain.connect(this.sfxGain);

    // Subtle shockwave sub-thump on spawn with click-free envelope
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(98, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    const subStopAt = this.applyEnvelope(subGain.gain, now, 0.48, 0.008, 0.36);
    subOsc.connect(subGain).connect(this.sfxGain);
    this.registerCleanup(subOsc, [subGain]);
    subOsc.start(now);
    subOsc.stop(subStopAt);

    // 5 sinister descending laugh syllables
    const syllables = [
      { offset: 0.0, pitch: 138, dur: 0.16, vol: 0.42 },
      { offset: 0.21, pitch: 124, dur: 0.16, vol: 0.44 },
      { offset: 0.42, pitch: 110, dur: 0.17, vol: 0.42 },
      { offset: 0.64, pitch: 96, dur: 0.18, vol: 0.36 },
      { offset: 0.86, pitch: 84, dur: 0.24, vol: 0.32 },
    ];

    for (const syl of syllables) {
      const t0 = now + syl.offset;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(syl.pitch, t0);
      osc1.frequency.exponentialRampToValueAtTime(syl.pitch * 0.78, t0 + syl.dur);
      osc2.frequency.setValueAtTime(syl.pitch * 0.5, t0);
      osc2.frequency.exponentialRampToValueAtTime(syl.pitch * 0.39, t0 + syl.dur);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(8.5, t0);
      lfoGain.gain.setValueAtTime(11, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(920, t0);
      formant.frequency.exponentialRampToValueAtTime(340, t0 + syl.dur);
      formant.Q.setValueAtTime(2.6, t0);

      const env = ctx.createGain();
      const sylStopAt = this.applyEnvelope(env.gain, t0, syl.vol, 0.022, syl.dur);

      osc1.connect(formant);
      osc2.connect(formant);
      formant.connect(env).connect(master);

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getNoiseBuffer(ctx);
      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.setValueAtTime(1150, t0);
      breathFilter.Q.setValueAtTime(1.8, t0);
      const breathGain = ctx.createGain();
      const breathStopAt = this.applyEnvelope(breathGain.gain, t0, 0.16, 0.015, 0.075);
      noiseSrc.connect(breathFilter).connect(breathGain).connect(master);

      this.registerCleanup(osc1, []);
      this.registerCleanup(osc2, [formant, env]);
      this.registerCleanup(lfo, [lfoGain]);
      this.registerCleanup(noiseSrc, [breathFilter, breathGain]);

      osc1.start(t0);
      osc2.start(t0);
      lfo.start(t0);
      noiseSrc.start(t0);

      osc1.stop(sylStopAt);
      osc2.stop(sylStopAt);
      lfo.stop(sylStopAt);
      noiseSrc.stop(breathStopAt);
    }

    // Disconnect feedback echo loop completely once tail has decayed
    const cleanupTimer = this.setTimeoutFn(() => {
      this.activeSubgraphTimers.delete(cleanupTimer);
      for (const n of [master, delay, echoFilter, feedback, wetGain]) {
        try {
          n.disconnect();
        } catch {
          // Already disconnected
        }
      }
    }, 2400);
    this.activeSubgraphTimers.add(cleanupTimer);
  }

  playVictory() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    // Warm celebratory brassy victory fanfare (filtered <= 1050 Hz)
    const arpeggio = [
      { freq: 392.0, delay: 0, dur: 0.14 },
      { freq: 493.88, delay: 0.09, dur: 0.14 },
      { freq: 587.33, delay: 0.18, dur: 0.16 },
      { freq: 783.99, delay: 0.28, dur: 0.42 },
    ];
    for (const step of arpeggio) {
      const tt = t + step.delay;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(step.freq, tt);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, tt);
      lp.frequency.exponentialRampToValueAtTime(520, tt + step.dur);
      const stopAt = this.applyEnvelope(g.gain, tt, 0.2, 0.014, step.dur);
      osc.connect(lp).connect(g).connect(this.sfxGain);
      this.registerCleanup(osc, [lp, g]);
      osc.start(tt);
      osc.stop(stopAt);
    }
    this.playWarmChord(ctx, this.sfxGain, t + 0.28, [261.63, 329.63, 392.0], 0.48, 'triangle', 920, 0.18);
  }

  playDefeat() {
    const ctx = this.ensureContext();
    const dest = this.sfxGain;
    if (!ctx || !dest || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    // Low, soft descending minor motif & warm bass (cutoff <= 540 Hz, zero harsh buzz)
    const notes = [293.66, 261.63, 220.0, 164.81];
    notes.forEach((n, idx) => {
      const tt = t + idx * 0.14;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, tt);
      osc.frequency.exponentialRampToValueAtTime(n * 0.94, tt + 0.24);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, tt);
      const stopAt = this.applyEnvelope(g.gain, tt, 0.24, 0.016, 0.24);
      osc.connect(lp).connect(g).connect(dest);
      this.registerCleanup(osc, [lp, g]);
      osc.start(tt);
      osc.stop(stopAt);
    });
    this.playWarmChord(ctx, dest, t + 0.42, [110.0, 130.81, 164.81], 0.48, 'sine', 420, 0.16);
  }

  playCountdown(isGo = false) {
    if (isGo) {
      this.playTone(587, 880, 0.14, 'triangle', 0.3, 0);
      this.playTone(880, 1046.5, 0.24, 'triangle', 0.3, 0.075);
    } else {
      this.playTone(440, 440, 0.12, 'triangle', 0.25);
    }
  }

  playJoin() {
    this.playTone(494, 659, 0.12, 'sine', 0.22);
  }

  playReady() {
    this.playTone(523, 784, 0.1, 'triangle', 0.22);
  }

  playEliminate() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(250, t);
    osc.frequency.exponentialRampToValueAtTime(82, t + 0.3);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(560, t);
    const stopAt = this.applyEnvelope(g.gain, t, 0.28, 0.01, 0.3);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  /**
   * Emergency two-tone debuff alarm siren (filtered <= 1050 Hz).
   */
  playAlarm() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const now = ctx.currentTime + 0.01;
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.26;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, t0);
      osc.frequency.linearRampToValueAtTime(760, t0 + 0.11);
      osc.frequency.linearRampToValueAtTime(460, t0 + 0.22);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1050, t0);
      const stopAt = this.applyEnvelope(g.gain, t0, 0.24, 0.014, 0.22);
      osc.connect(lp).connect(g).connect(this.sfxGain);
      this.registerCleanup(osc, [lp, g]);
      osc.start(t0);
      osc.stop(stopAt);
    }
  }

  /**
   * Short Undertale-style typewriter voice blip unique to each fighter (filtered <= 1050 Hz).
   */
  playVoiceBlip(characterId: CharacterId) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const profiles: Record<CharacterId, { freq: number; type: OscillatorType; cutoff: number }> = {
      yura: { freq: 215, type: 'square', cutoff: 880 },
      sanya: { freq: 145, type: 'sawtooth', cutoff: 720 },
      dima: { freq: 340, type: 'triangle', cutoff: 1050 },
      ilya: { freq: 270, type: 'sawtooth', cutoff: 940 },
      svyatik: { freq: 440, type: 'sine', cutoff: 1050 },
    };
    const p = profiles[characterId] || profiles.yura;
    const jitter = 0.94 + Math.random() * 0.12;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(p.freq * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(p.freq * jitter * 0.9, t + 0.042);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(p.cutoff, t);
    const stopAt = this.applyEnvelope(g.gain, t, 0.16, 0.004, 0.042);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  /**
   * Lava Island ambient bubble "bloop-pop" SFX.
   */
  playLavaPop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.09);
    const stopAt = this.applyEnvelope(g.gain, t, 0.18, 0.008, 0.11);
    osc.connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [g]);
    osc.start(t);
    osc.stop(stopAt);

    // Soft pop burst
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, t + 0.08);
    bp.Q.setValueAtTime(3.2, t + 0.08);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t + 0.08, 0.1, 0.004, 0.045);
    src.connect(bp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [bp, ng]);
    src.start(t + 0.08);
    src.stop(nStop);
  }

  /**
   * Rooftop ambient helicopter rotor pass-by SFX.
   */
  playHelicopterPass() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    const dur = 0.75;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(86, t);
    osc.frequency.linearRampToValueAtTime(68, t + dur);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, t);
    lp.frequency.linearRampToValueAtTime(480, t + dur * 0.45);
    lp.frequency.linearRampToValueAtTime(180, t + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(17, t);
    lfoGain.gain.setValueAtTime(0.06, t);

    const stopAt = this.applyEnvelope(g.gain, t, 0.14, 0.12, dur);
    lfo.connect(lfoGain).connect(g.gain);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    this.registerCleanup(lfo, [lfoGain]);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    lfo.start(t);
    osc.stop(stopAt);
    lfo.stop(stopAt);
  }

  /**
   * Space ambient shooting star / meteor whistle whoosh SFX.
   */
  playMeteorWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.36);
    const stopAt = this.applyEnvelope(g.gain, t, 0.14, 0.03, 0.36);
    osc.connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  /**
   * Beach ambient shark splash & deep sea cue SFX.
   */
  playSharkSplash() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    // Water splash
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(850, t);
    bp.Q.setValueAtTime(0.9, t);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t, 0.14, 0.015, 0.18);
    src.connect(bp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [bp, ng]);
    src.start(t);
    src.stop(nStop);

    // Subtle deep two-note shark motif
    this.playTone(98, 92, 0.14, 'triangle', 0.16, 0.05);
    this.playTone(104, 98, 0.16, 'triangle', 0.18, 0.22);
  }

  /**
   * Cyber Arena ambient flying car / holographic drone pass-by SFX.
   */
  playCyberPass() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.16);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.42);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, t);
    const stopAt = this.applyEnvelope(g.gain, t, 0.14, 0.04, 0.42);
    osc.connect(lp).connect(g).connect(this.sfxGain);
    this.registerCleanup(osc, [lp, g]);
    osc.start(t);
    osc.stop(stopAt);
  }

  /**
   * Ice Peak ambient blizzard gust & distant snow avalanche rumble SFX.
   */
  playBlizzardWind() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, t);
    lp.frequency.linearRampToValueAtTime(680, t + 0.18);
    lp.frequency.linearRampToValueAtTime(240, t + 0.34);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t, 0.14, 0.08, 0.32);
    src.connect(lp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [lp, ng]);
    src.start(t);
    src.stop(nStop);

    this.playTone(95, 58, 0.32, 'sine', 0.14, 0.04);
  }

  /**
   * Abandoned Castle ambient owl hoot & bat wing rustle SFX.
   */
  playCastleSpook() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    // Owl hoot
    this.playTone(390, 340, 0.16, 'sine', 0.14, 0);
    this.playTone(355, 295, 0.24, 'sine', 0.15, 0.2);

    // Soft bat wing flutter
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(720, t + 0.06);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t + 0.06, 0.08, 0.015, 0.12);
    src.connect(lp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [lp, ng]);
    src.start(t + 0.06);
    src.stop(nStop);
  }

  /**
   * Candy Land ambient confetti cannon pop SFX.
   */
  playConfettiPop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    this.playTone(190, 440, 0.09, 'sine', 0.18, 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860, t + 0.03);
    bp.Q.setValueAtTime(2.0, t + 0.03);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t + 0.03, 0.1, 0.005, 0.08);
    src.connect(bp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [bp, ng]);
    src.start(t + 0.03);
    src.stop(nStop);
  }

  /**
   * Bouncy belly bump collision SFX for online multiplayer.
   */
  playBellyBump(intensity = 1) {
    const vol = Math.min(0.42, 0.24 + intensity * 0.1);
    this.playTone(135, 290, 0.11, 'sine', vol, 0);
    this.playTone(240, 110, 0.16, 'triangle', vol * 0.85, 0.04);
  }

  /**
   * Crisp mechanical pin click while Wheel of Fortune is spinning.
   */
  playWheelTick() {
    this.playTone(860, 460, 0.028, 'triangle', 0.18);
  }

  /**
   * Wheel of Fortune reward fanfare (filtered <= 1046.5 Hz).
   */
  playWheelWin(isBig = false) {
    const notes = isBig ? [523.25, 659.25, 783.99, 987.77, 1046.5] : [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.015, 0.18, 'triangle', 0.28, idx * 0.075);
    });
  }

  /**
   * Electric energy-shield absorb SFX (Sahurnya passive & Shield powerup).
   */
  playShieldAbsorb() {
    this.playTone(480, 960, 0.1, 'sine', 0.24, 0);
    this.playTone(740, 360, 0.16, 'triangle', 0.2, 0.05);
  }

  /**
   * Arena interactive event 2-second warning beep.
   */
  playMapEventWarning() {
    this.playTone(520, 680, 0.11, 'triangle', 0.24, 0);
    this.playTone(620, 820, 0.13, 'triangle', 0.26, 0.14);
  }

  /**
   * Crazy Kitchen hot frying pan sizzle & metallic roll SFX.
   */
  playPanRoll() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    this.playTone(130, 210, 0.34, 'triangle', 0.25, 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, t);
    bp.Q.setValueAtTime(1.6, t);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t, 0.18, 0.02, 0.36);
    src.connect(bp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [bp, ng]);
    src.start(t);
    src.stop(nStop);
  }

  /**
   * Lava Island geyser eruption SFX.
   */
  playGeyserErupt() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    this.playTone(155, 58, 0.42, 'sawtooth', 0.26, 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, t);
    lp.frequency.linearRampToValueAtTime(220, t + 0.42);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t, 0.22, 0.02, 0.42);
    src.connect(lp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [lp, ng]);
    src.start(t);
    src.stop(nStop);
  }

  /**
   * Fast-Food Orbit zero-gravity activation SFX.
   */
  playZeroGravity() {
    this.playTone(280, 760, 0.28, 'sine', 0.24, 0);
    this.playTone(420, 980, 0.28, 'triangle', 0.16, 0.08);
  }

  /**
   * Sunny Beach tidal wave surf roar SFX.
   */
  playTidalWave() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(360, t);
    bp.frequency.linearRampToValueAtTime(860, t + 0.25);
    bp.frequency.linearRampToValueAtTime(260, t + 0.58);
    bp.Q.setValueAtTime(0.85, t);
    const ng = ctx.createGain();
    const nStop = this.applyEnvelope(ng.gain, t, 0.22, 0.08, 0.58);
    src.connect(bp).connect(ng).connect(this.sfxGain);
    this.registerCleanup(src, [bp, ng]);
    src.start(t);
    src.stop(nStop);
  }

  /**
   * Cyber Arena laser zap / grid activation SFX.
   */
  playLaserZap() {
    this.playTone(720, 260, 0.14, 'sawtooth', 0.22, 0);
    this.playTone(540, 210, 0.14, 'triangle', 0.18, 0.05);
  }

  /**
   * Ice Peak flash freeze crystalline chime SFX.
   */
  playIceFreeze() {
    this.playTone(780, 1080, 0.18, 'sine', 0.22, 0);
    this.playTone(520, 880, 0.2, 'triangle', 0.18, 0.07);
  }

  /**
   * Abandoned Castle ghost spook / control invert SFX.
   */
  playGhostSpook() {
    this.playTone(590, 320, 0.34, 'sine', 0.24, 0);
    this.playTone(460, 240, 0.36, 'triangle', 0.18, 0.09);
  }

  /**
   * Candy Land sticky caramel splash SFX.
   */
  playCaramelSplash() {
    this.playTone(250, 460, 0.12, 'sine', 0.22, 0);
    this.playTone(390, 190, 0.16, 'triangle', 0.18, 0.09);
  }

  /**
   * Login Calendar reward claim chime.
   */
  playCalendarClaim() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.16, 'triangle', 0.25, idx * 0.07);
    });
  }

  /**
   * Clan create / join fanfare.
   */
  playClanSuccess() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.18, 'triangle', 0.24, idx * 0.065);
    });
  }

  /**
   * Stage 1 Splash: Deep futuristic harmonic studio chime (Supercell / Epic style, <= 1046.5 Hz).
   */
  playSplashStudioChime() {
    if (this.splashAborted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const t = ctx.currentTime + 0.02;
    const notes = [
      { freq: 261.63, delay: 0, dur: 0.9, vol: 0.2 },
      { freq: 392.0, delay: 0.05, dur: 0.85, vol: 0.22 },
      { freq: 523.25, delay: 0.11, dur: 0.9, vol: 0.24 },
      { freq: 783.99, delay: 0.18, dur: 0.85, vol: 0.2 },
      { freq: 1046.5, delay: 0.25, dur: 0.8, vol: 0.16 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, t + n.delay);
      const stopAt = this.applyEnvelope(g.gain, t + n.delay, n.vol, 0.03, n.dur);
      osc.connect(g).connect(this.sfxGain);
      this.registerSplashCleanup(osc, [g], [g.gain]);
      osc.start(t + n.delay);
      osc.stop(stopAt);
    }
    this.playWarmChord(ctx, this.sfxGain, t + 0.06, [130.81, 196.0, 261.63], 0.95, 'triangle', 740, 0.14, true);
  }

  /**
   * Stage 2 Splash: 3 fizzy soda gulps followed by a comedic cartoon burp (<= 1000 Hz).
   */
  playSplashSodaBurp() {
    if (this.splashAborted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const now = ctx.currentTime + 0.02;

    // 1) Fizzy soda carbonation hiss (bandpassed noise)
    const fizz = ctx.createBufferSource();
    fizz.buffer = this.getNoiseBuffer(ctx);
    const fizzBp = ctx.createBiquadFilter();
    fizzBp.type = 'bandpass';
    fizzBp.frequency.setValueAtTime(760, now);
    fizzBp.Q.setValueAtTime(1.5, now);
    const fizzG = ctx.createGain();
    const fizzStop = this.applyEnvelope(fizzG.gain, now, 0.13, 0.04, 0.65);
    fizz.connect(fizzBp).connect(fizzG).connect(this.sfxGain);
    this.registerSplashCleanup(fizz, [fizzBp, fizzG], [fizzG.gain]);
    fizz.start(now);
    fizz.stop(fizzStop);

    // 2) 3 comical "gulp-gulp-gulp" ascending bubbles
    const gulps = [0.04, 0.24, 0.44];
    gulps.forEach((offset) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, t0);
      osc.frequency.exponentialRampToValueAtTime(420, t0 + 0.085);
      osc.frequency.exponentialRampToValueAtTime(240, t0 + 0.14);
      const stopAt = this.applyEnvelope(g.gain, t0, 0.28, 0.012, 0.14);
      osc.connect(g).connect(this.sfxGain!);
      this.registerSplashCleanup(osc, [g], [g.gain]);
      osc.start(t0);
      osc.stop(stopAt);
    });

    // 3) Comedic cartoon burp (wobbly low-passed sawtooth + triangle sub)
    const b0 = now + 0.72;
    const burpDur = 0.56;
    const burpOsc = ctx.createOscillator();
    const burpSub = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const formant = ctx.createBiquadFilter();
    const burpGain = ctx.createGain();

    burpOsc.type = 'sawtooth';
    burpOsc.frequency.setValueAtTime(118, b0);
    burpOsc.frequency.linearRampToValueAtTime(84, b0 + 0.24);
    burpOsc.frequency.linearRampToValueAtTime(92, b0 + 0.36);
    burpOsc.frequency.exponentialRampToValueAtTime(60, b0 + burpDur);

    burpSub.type = 'triangle';
    burpSub.frequency.setValueAtTime(59, b0);
    burpSub.frequency.exponentialRampToValueAtTime(34, b0 + burpDur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, b0);
    lfoG.gain.setValueAtTime(14, b0);
    lfo.connect(lfoG).connect(burpOsc.frequency);

    formant.type = 'lowpass';
    formant.frequency.setValueAtTime(440, b0);
    formant.frequency.linearRampToValueAtTime(620, b0 + 0.14);
    formant.frequency.exponentialRampToValueAtTime(220, b0 + burpDur);
    formant.Q.setValueAtTime(3.2, b0);

    const burpStop = this.applyEnvelope(burpGain.gain, b0, 0.42, 0.025, burpDur);
    burpOsc.connect(formant);
    burpSub.connect(formant);
    formant.connect(burpGain).connect(this.sfxGain);

    this.registerSplashCleanup(lfo, [lfoG], [lfoG.gain]);
    this.registerSplashCleanup(burpSub, []);
    this.registerSplashCleanup(burpOsc, [formant, burpGain], [burpGain.gain]);

    lfo.start(b0);
    burpSub.start(b0);
    burpOsc.start(b0);
    lfo.stop(burpStop);
    burpSub.stop(burpStop);
    burpOsc.stop(burpStop);
  }

  /**
   * Soft chime when transitioning from splash screen into the main lobby.
   */
  playSplashToMenu() {
    if (this.splashAborted) return;
    this.playTone(392.0, 587.33, 0.16, 'sine', 0.18, 0, true);
    this.playTone(587.33, 783.99, 0.22, 'triangle', 0.18, 0.06, true);
  }

  /**
   * Refreshing fizzy Mega-Cola poison cleanse SFX.
   */
  playColaCleanse() {
    this.playTone(392.0, 783.99, 0.18, 'sine', 0.24, 0);
    this.playTone(523.25, 1046.5, 0.24, 'triangle', 0.22, 0.07);
  }

  /**
   * Burger Bomb pickup sizzle.
   */
  playBombPickup() {
    this.playTone(310, 560, 0.14, 'triangle', 0.24, 0);
  }

  /**
   * Boss hit by Burger Bomb explosion.
   */
  playBossHit() {
    this.playTone(150, 44, 0.28, 'sawtooth', 0.34, 0);
    this.playTone(260, 110, 0.22, 'triangle', 0.26, 0.03);
  }

  /**
   * Boss Chest reward fanfare.
   */
  playChestPickup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.015, 0.22, 'triangle', 0.28, idx * 0.07);
    });
  }

  /**
   * Active Skin Ability [F] cast SFX tailored per ability family.
   */
  playSkinAbility(abilityId?: SkinAbilityId) {
    if (abilityId === 'bob_god_flash') {
      this.playTone(92, 48, 0.38, 'sawtooth', 0.28, 0);
      this.playTone(523.25, 1046.5, 0.34, 'sine', 0.3, 0.03);
      this.playTone(659.25, 1318.5, 0.32, 'triangle', 0.24, 0.08);
      this.playTone(783.99, 1567.98, 0.34, 'sine', 0.22, 0.14);
    } else if (abilityId === 'kiwi_sun_beams') {
      this.playTone(523.25, 1046.5, 0.26, 'sine', 0.28, 0);
      this.playTone(659.25, 987.77, 0.28, 'triangle', 0.22, 0.05);
    } else if (abilityId === 'bob_darklord_magnet' || abilityId === 'kiro_demon_bats') {
      this.playTone(165, 310, 0.22, 'sawtooth', 0.22, 0);
      this.playTone(110, 220, 0.28, 'triangle', 0.24, 0.06);
    } else if (abilityId === 'miro_titan_armor' || abilityId === 'miro_golem_dome') {
      this.playTone(220, 440, 0.16, 'triangle', 0.28, 0);
      this.playTone(330, 587.33, 0.24, 'sine', 0.24, 0.05);
    } else if (abilityId === 'oliver_samurai_ghost' || abilityId === 'oliver_dragon_gold') {
      this.playTone(440, 880, 0.14, 'sine', 0.24, 0);
      this.playTone(698.46, 1046.5, 0.22, 'triangle', 0.22, 0.06);
    } else if (abilityId === 'kiro_emperor_feast') {
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, idx) => this.playTone(n, n * 1.02, 0.18, 'triangle', 0.24, idx * 0.055));
    } else {
      this.playTone(320, 740, 0.2, 'sine', 0.24, 0);
      this.playTone(480, 960, 0.22, 'triangle', 0.2, 0.05);
    }
  }

  /**
   * Victory / Defeat 3D Podium music step generator routed cleanly to musicGain.
   */
  private playPodiumMusicStep(t: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const dest = this.musicGain;
    const s = this.podiumStep % 32;
    const barStep = s % 16;
    const chordIdx = Math.floor(s / 8) % 4;

    if (this.podiumVictory) {
      // Triumphant major fanfare (C -> G -> F -> G), warm brassy synth + timpani
      const roots = [130.81, 98.0, 87.31, 98.0];
      const chords = [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ];
      const melody: (number | null)[] = [
        523.25, null, 659.25, null, 783.99, null, 1046.5, null,
        783.99, null, 659.25, null, 587.33, null, 783.99, null,
        698.46, null, 880.0, null, 783.99, null, 659.25, null,
        587.33, null, 659.25, null, 783.99, null, null, null,
      ];
      if (s === 0 || s === 10 || s === 16 || s === 26) {
        this.playTimpaniHit(ctx, dest, t, s === 0 || s === 16 ? 88 : 98);
      }
      if (barStep % 4 === 0) {
        this.playWarmKick(ctx, dest, t, 0.36);
      }
      if (barStep === 4 || barStep === 12) {
        this.playSoftClap(ctx, dest, t, 0.11);
      }
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
        this.playFunkBass(ctx, dest, t, roots[chordIdx], 0.22);
      }
      if (s % 8 === 0) {
        this.playWarmChord(ctx, dest, t, chords[chordIdx], 0.56, 'triangle', 1120, 0.13);
      }
      const mel = melody[s];
      if (mel) {
        this.playSmoothLead(ctx, dest, t, mel, 0.28, 'triangle', 0.14);
      }
    } else {
      // Gentle melancholic descending minor melody & warm soft bass fade (Am -> F -> Dm -> E)
      const roots = [110.0, 87.31, 73.42, 82.41];
      const pads = [
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [146.83, 174.61, 220.0],
        [164.81, 196.0, 246.94],
      ];
      const sadMelody: (number | null)[] = [
        440.0, null, null, null, 392.0, null, null, null,
        349.23, null, null, null, 329.63, null, null, null,
        293.66, null, null, null, 261.63, null, null, null,
        246.94, null, null, null, 220.0, null, null, null,
      ];
      if (s % 8 === 0) {
        const subOsc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(roots[chordIdx], t);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(240, t);
        const stopAt = this.applyEnvelope(g.gain, t, 0.22, 0.04, 0.85);
        subOsc.connect(lp).connect(g).connect(dest);
        this.registerCleanup(subOsc, [lp, g]);
        subOsc.start(t);
        subOsc.stop(stopAt);

        this.playWarmChord(ctx, dest, t, pads[chordIdx], 0.92, 'sine', 540, 0.085);
      }
      const note = sadMelody[s];
      if (note) {
        this.playSmoothLead(ctx, dest, t, note, 0.45, 'sine', 0.1);
      }
    }

    this.podiumStep = (this.podiumStep + 1) % 32;
  }

  /**
   * Snappy comic pop SFX when a chat message or loud quick-phrase arrives.
   */
  playChatPop() {
    this.playTone(340, 790, 0.09, 'sine', 0.2, 0);
    this.playTone(620, 980, 0.075, 'triangle', 0.14, 0.035);
  }

  /**
   * Crisp trophy/coin tally chime for online ranked victory.
   */
  playTrophyGain() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.015, 0.14, 'triangle', 0.24, idx * 0.055);
    });
  }

  /**
   * Soft descending cue when losing ranked trophies.
   */
  playTrophyLoss() {
    this.playTone(310, 210, 0.18, 'triangle', 0.2, 0);
    this.playTone(230, 150, 0.24, 'sine', 0.18, 0.1);
  }

  /**
   * Grand fanfare when promoted to a new Ranked League.
   */
  playLeaguePromotion() {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.28, idx * 0.075);
    });
  }

  /**
   * Loot case unlock & prize reveal SFX.
   */
  playCaseOpen() {
    this.playTone(260, 520, 0.14, 'triangle', 0.22, 0);
    this.playTone(523.25, 1046.5, 0.22, 'sine', 0.26, 0.12);
    this.playTone(783.99, 1046.5, 0.26, 'triangle', 0.24, 0.22);
  }

  /**
   * Deep dramatic low-frequency sub-bass impact + descending rumble for full account reset.
   */
  playAccountResetBoom() {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime + 0.01;

    // 1. Deep sub-bass drop (135 Hz -> 28 Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(135, now);
    subOsc.frequency.exponentialRampToValueAtTime(28, now + 0.95);
    const subStop = this.applyEnvelope(subGain.gain, now, 0.55, 0.012, 1.15);
    subOsc.connect(subGain).connect(this.sfxGain);
    this.registerCleanup(subOsc, [subGain]);
    subOsc.start(now);
    subOsc.stop(subStop);

    // 2. Growling sawtooth bass descent (110 Hz -> 36 Hz) through lowpass filter
    const bassOsc = ctx.createOscillator();
    const bassLp = ctx.createBiquadFilter();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(110, now);
    bassOsc.frequency.exponentialRampToValueAtTime(36, now + 1.05);
    bassLp.type = 'lowpass';
    bassLp.frequency.setValueAtTime(380, now);
    bassLp.frequency.exponentialRampToValueAtTime(75, now + 1.05);
    const bassStop = this.applyEnvelope(bassGain.gain, now, 0.28, 0.018, 1.1);
    bassOsc.connect(bassLp).connect(bassGain).connect(this.sfxGain);
    this.registerCleanup(bassOsc, [bassLp, bassGain]);
    bassOsc.start(now);
    bassOsc.stop(bassStop);

    // 3. Low filtered noise explosion thud
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getNoiseBuffer(ctx);
    const noiseLp = ctx.createBiquadFilter();
    noiseLp.type = 'lowpass';
    noiseLp.frequency.setValueAtTime(320, now);
    noiseLp.frequency.exponentialRampToValueAtTime(65, now + 0.85);
    const noiseGain = ctx.createGain();
    const noiseStop = this.applyEnvelope(noiseGain.gain, now, 0.34, 0.01, 0.9);
    noiseSrc.connect(noiseLp).connect(noiseGain).connect(this.sfxGain);
    this.registerCleanup(noiseSrc, [noiseLp, noiseGain]);
    noiseSrc.start(now);
    noiseSrc.stop(noiseStop);
  }
}

export const AudioEngine = new ProceduralAudioEngine();

