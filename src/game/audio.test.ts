import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUDIO_CONFIG,
  DANCE_TRACK_BPM,
  MAP_MUSIC_BPM,
  ProceduralAudioEngine,
  TimerHandle,
} from './Audio';

class FakeAudioParam {
  value: number;
  calls: Array<{ fn: string; value: number; time: number }> = [];

  constructor(initial = 0) {
    this.value = initial;
  }

  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ fn: 'setValueAtTime', value, time });
  }

  linearRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ fn: 'linearRampToValueAtTime', value, time });
  }

  exponentialRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ fn: 'exponentialRampToValueAtTime', value, time });
  }

  setTargetAtTime(value: number, time: number, _tau: number) {
    this.value = value;
    this.calls.push({ fn: 'setTargetAtTime', value, time });
  }
}

class FakeNode {
  kind: string;
  connectedTo: FakeNode[] = [];
  disconnected = false;

  constructor(kind: string) {
    this.kind = kind;
  }

  connect(dest: FakeNode) {
    this.connectedTo.push(dest);
    return dest;
  }

  disconnect() {
    this.disconnected = true;
    this.connectedTo = [];
  }
}

class FakeSourceNode extends FakeNode {
  frequency = new FakeAudioParam(440);
  type = 'sine';
  buffer: unknown = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;

  start(when = 0) {
    this.startedAt = when;
  }

  stop(when = 0) {
    this.stoppedAt = when;
  }

  triggerEnded() {
    this.onended?.();
  }
}

class FakeGainNode extends FakeNode {
  gain = new FakeAudioParam(1);
}

class FakeBiquadNode extends FakeNode {
  frequency = new FakeAudioParam(1000);
  Q = new FakeAudioParam(1);
  type = 'lowpass';
}

class FakeCompressorNode extends FakeNode {
  threshold = new FakeAudioParam(-24);
  knee = new FakeAudioParam(30);
  ratio = new FakeAudioParam(12);
  attack = new FakeAudioParam(0.003);
  release = new FakeAudioParam(0.25);
}

class FakeDelayNode extends FakeNode {
  delayTime = new FakeAudioParam(0);
}

class FakeAudioContext {
  currentTime = 1.0;
  sampleRate = 44100;
  state: 'running' | 'suspended' = 'running';
  destination = new FakeNode('destination');
  gains: FakeGainNode[] = [];
  compressors: FakeCompressorNode[] = [];
  sources: FakeSourceNode[] = [];
  filters: FakeBiquadNode[] = [];
  delays: FakeDelayNode[] = [];

  resume() {
    this.state = 'running';
    return Promise.resolve();
  }

  createGain() {
    const g = new FakeGainNode('gain');
    this.gains.push(g);
    return g;
  }

  createDynamicsCompressor() {
    const c = new FakeCompressorNode('compressor');
    this.compressors.push(c);
    return c;
  }

  createOscillator() {
    const osc = new FakeSourceNode('osc');
    this.sources.push(osc);
    return osc;
  }

  createBufferSource() {
    const src = new FakeSourceNode('buffer');
    this.sources.push(src);
    return src;
  }

  createBiquadFilter() {
    const f = new FakeBiquadNode('filter');
    this.filters.push(f);
    return f;
  }

  createDelay() {
    const d = new FakeDelayNode('delay');
    this.delays.push(d);
    return d;
  }

  createBuffer(_channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    return {
      sampleRate,
      getChannelData: () => data,
    };
  }
}

function createMockTimers() {
  let nextId = 1;
  const pending = new Map<number, { cb: () => void; ms: number }>();
  return {
    pending,
    setTimeoutFn: (cb: () => void, ms: number): TimerHandle => {
      const id = nextId++;
      pending.set(id, { cb, ms });
      return id;
    },
    clearTimeoutFn: (id: TimerHandle) => {
      pending.delete(id as unknown as number);
    },
  };
}

test('routes music and sfx through masterGain (0.35) and DynamicsCompressorNode limiter', () => {
  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.unlock();

  assert.equal(fakeCtx.compressors.length, 1);
  const limiter = fakeCtx.compressors[0];
  assert.ok(limiter.connectedTo.includes(fakeCtx.destination));

  // musicGain, sfxGain, masterGain
  assert.equal(fakeCtx.gains.length, 3);
  const [musicGain, sfxGain, masterGain] = fakeCtx.gains;
  assert.equal(masterGain.gain.value, AUDIO_CONFIG.MASTER_GAIN);
  assert.equal(AUDIO_CONFIG.MASTER_GAIN, 0.35);
  assert.ok(musicGain.connectedTo.includes(masterGain));
  assert.ok(sfxGain.connectedTo.includes(masterGain));
  assert.ok(masterGain.connectedTo.includes(limiter));

  // Neither musicGain nor sfxGain bypasses the limiter
  assert.equal(musicGain.connectedTo.includes(fakeCtx.destination), false);
  assert.equal(sfxGain.connectedTo.includes(fakeCtx.destination), false);
});

test('stops and disconnects every SFX and music node via onended with click-free envelopes', () => {
  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.playHover();
  engine.playClick();
  engine.playStartConfirm();
  engine.playBuy();
  engine.playBossLaugh();
  engine.playAlarm();
  engine.playVoiceBlip('yura');
  engine.playLavaPop();
  engine.playHelicopterPass();
  engine.playMeteorWhoosh();
  engine.playSharkSplash();
  engine.playBellyBump(1.1);
  engine.playWheelTick();
  engine.playWheelWin(true);
  engine.playShieldAbsorb();

  assert.ok(fakeCtx.sources.length >= 25);
  for (const src of fakeCtx.sources) {
    assert.notEqual(src.startedAt, null, 'Source must be started');
    assert.notEqual(src.stoppedAt, null, 'Source must schedule stop()');
    assert.ok((src.stoppedAt as number) > (src.startedAt as number));
    assert.ok(typeof src.onended === 'function', 'Source must attach onended cleanup');
  }

  // Trigger onended on all sources and fire boss laugh echo cleanup timer
  for (const src of fakeCtx.sources) {
    src.triggerEnded();
    assert.equal(src.disconnected, true);
  }
  for (const [id, entry] of [...timers.pending.entries()]) {
    if (entry.ms >= 2000) {
      timers.pending.delete(id);
      entry.cb();
    }
  }
  // Every temporary gain (beyond the 3 persistent bus gains) & filter & delay should be disconnected
  for (const g of fakeCtx.gains.slice(3)) {
    assert.equal(g.disconnected, true, 'Temporary gain node leaked');
  }
  for (const f of fakeCtx.filters) {
    assert.equal(f.disconnected, true, 'Filter node leaked');
  }
  for (const d of fakeCtx.delays) {
    assert.equal(d.disconnected, true, 'Delay node leaked');
  }
});

test('music lookahead schedules on ctx.currentTime and prevents overlapping loops on switch or mute', () => {
  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.startMusic('lobby');
  assert.equal(timers.pending.size, 1, 'Exactly one lookahead timer should be active');
  const firstStepCount = fakeCtx.sources.length;
  assert.ok(firstStepCount > 0, 'Lookahead should schedule initial window immediately');

  // Switch between lobby and match multiple times -> previous timer must always be cleared
  engine.startMusic('kitchen');
  assert.equal(timers.pending.size, 1, 'Theme switch must replace timer, never stack loops');
  engine.setMusicTheme('lobby');
  assert.equal(timers.pending.size, 1, 'Returning to lobby must keep single timer');

  // Mute -> clears music timer completely
  engine.updateSettings({ musicVolume: 0.45, sfxVolume: 0.75, muted: true });
  assert.equal(timers.pending.size, 0, 'Muting must stop lookahead timer');

  // Jump clock forward significantly while muted, then unmute -> single timer, no backlog burst
  fakeCtx.currentTime += 12.0;
  const countBeforeUnmute = fakeCtx.sources.length;
  engine.updateSettings({ musicVolume: 0.45, sfxVolume: 0.75, muted: false });
  assert.equal(timers.pending.size, 1, 'Unmuting must start exactly one lookahead timer');
  const scheduledOnUnmute = fakeCtx.sources.length - countBeforeUnmute;
  assert.ok(scheduledOnUnmute > 0 && scheduledOnUnmute <= 12, 'Should schedule single lookahead window, not 12s backlog');

  engine.stopMusic();
  assert.equal(timers.pending.size, 0);
});

test('all 9 maps use radically distinct tempos and release every music node cleanly', () => {
  assert.equal(MAP_MUSIC_BPM.kitchen, 135);
  assert.equal(MAP_MUSIC_BPM.lava, 90);
  assert.equal(MAP_MUSIC_BPM.rooftop, 115);
  assert.equal(MAP_MUSIC_BPM.space, 105);
  assert.equal(MAP_MUSIC_BPM.beach, 110);
  assert.equal(MAP_MUSIC_BPM.cyber_arena, 128);
  assert.equal(MAP_MUSIC_BPM.ice_peak, 104);
  assert.equal(MAP_MUSIC_BPM.abandoned_castle, 96);
  assert.equal(MAP_MUSIC_BPM.candy_land, 138);

  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  const themes = [
    'kitchen',
    'lava',
    'rooftop',
    'space',
    'beach',
    'cyber_arena',
    'ice_peak',
    'abandoned_castle',
    'candy_land',
  ] as const;
  for (const theme of themes) {
    const before = fakeCtx.sources.length;
    engine.startMusic(theme);
    assert.ok(fakeCtx.sources.length > before, `Theme ${theme} should schedule notes`);
  }
  engine.stopMusic();

  for (const src of fakeCtx.sources) {
    src.triggerEnded();
    assert.equal(src.disconnected, true);
  }
  for (const g of fakeCtx.gains.slice(3)) {
    assert.equal(g.disconnected, true, 'Map music temporary gain leaked');
  }
  for (const f of fakeCtx.filters) {
    assert.equal(f.disconnected, true, 'Map music filter leaked');
  }
});

test('all SFX keep oscillator frequencies <= 1200 Hz (no harsh piercing squeaks) including new maps and podium audio', () => {
  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.playHover();
  engine.playClick();
  engine.playStartConfirm();
  engine.playBuy();
  engine.playJump(65);
  engine.playDash();
  engine.playPickup(false);
  engine.playPickup(true);
  engine.playCombo(5);
  engine.playHit();
  engine.playPowerUp();
  engine.playBossHorn();
  engine.playBossLaugh();
  engine.playVictory();
  engine.playDefeat();
  engine.playCountdown(false);
  engine.playCountdown(true);
  engine.playJoin();
  engine.playReady();
  engine.playEliminate();
  engine.playAlarm();
  engine.playVoiceBlip('yura');
  engine.playLavaPop();
  engine.playHelicopterPass();
  engine.playMeteorWhoosh();
  engine.playSharkSplash();
  engine.playCyberPass();
  engine.playBlizzardWind();
  engine.playCastleSpook();
  engine.playConfettiPop();
  engine.playBellyBump(1.2);
  engine.playWheelTick();
  engine.playWheelWin(true);
  engine.playShieldAbsorb();
  engine.playSplashStudioChime();
  engine.playSplashSodaBurp();
  engine.playSplashToMenu();
  engine.playColaCleanse();
  engine.playBombPickup();
  engine.playBossHit();
  engine.playChestPickup();
  engine.playRefusalCoins();

  for (const src of fakeCtx.sources) {
    for (const call of src.frequency.calls) {
      assert.ok(
        call.value <= 1200,
        `Harsh frequency ${call.value} Hz detected in SFX (${call.fn})`,
      );
    }
    src.triggerEnded();
    assert.equal(src.disconnected, true);
  }
});

test('dance emote music ducks map music, plays dedicated groove, and resumes map music after duration', () => {
  assert.equal(DANCE_TRACK_BPM.breakbeat, 128);
  assert.equal(DANCE_TRACK_BPM.moonwalk, 112);
  assert.equal(DANCE_TRACK_BPM.robot, 122);
  assert.equal(DANCE_TRACK_BPM.victory_flex, 132);

  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.startMusic('kitchen');
  assert.equal(engine.isDancePlaying(), false);

  const sourcesBeforeDance = fakeCtx.sources.length;
  engine.playDanceTrack('moonwalk', 4.2);
  assert.equal(engine.isDancePlaying(), true);
  assert.ok(fakeCtx.sources.length > sourcesBeforeDance, 'Dance track should schedule beat nodes');

  // Advance AudioContext clock past the dance duration (4.2s) and tick lookahead
  fakeCtx.currentTime += 4.3;
  for (const [id, entry] of [...timers.pending.entries()]) {
    timers.pending.delete(id);
    entry.cb();
  }
  assert.equal(engine.isDancePlaying(), false);
  assert.equal(timers.pending.size, 1, 'Map lookahead timer must resume after dance ends');

  engine.stopMusic();
  for (const src of fakeCtx.sources) src.triggerEnded();
  for (const g of fakeCtx.gains.slice(3)) {
    assert.equal(g.disconnected, true);
  }
});

test('podium music stops map music, plays distinct victory/defeat tracks, and cleans up all nodes', () => {
  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.startMusic('kitchen');
  assert.equal(timers.pending.size, 1);

  const beforeVictory = fakeCtx.sources.length;
  engine.startPodiumMusic(true);
  assert.equal(engine.isPodiumMusicPlaying(), true);
  assert.equal(timers.pending.size, 1, 'Podium music must replace map loop without overlap');
  assert.ok(fakeCtx.sources.length > beforeVictory, 'Victory podium music should schedule fanfare notes');

  const beforeDefeat = fakeCtx.sources.length;
  engine.startPodiumMusic(false);
  assert.equal(engine.isPodiumMusicPlaying(), true);
  assert.equal(timers.pending.size, 1, 'Switching to defeat podium music must keep exactly 1 timer');
  assert.ok(fakeCtx.sources.length > beforeDefeat, 'Defeat podium music should schedule minor motif notes');

  engine.stopPodiumMusic();
  assert.equal(engine.isPodiumMusicPlaying(), false);
  assert.equal(timers.pending.size, 0);

  for (const src of fakeCtx.sources) {
    src.triggerEnded();
    assert.equal(src.disconnected, true);
  }
  for (const g of fakeCtx.gains.slice(3)) {
    assert.equal(g.disconnected, true, 'Podium temporary gain node leaked');
  }
  for (const f of fakeCtx.filters) {
    assert.equal(f.disconnected, true, 'Podium filter node leaked');
  }
});

test('stopSplashAudio immediately stops, zeroes gain, and disconnects all splash sources and blocks bleed', () => {
  const fakeCtx = new FakeAudioContext();
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.beginSplash();
  engine.playSplashStudioChime();
  engine.playSplashSodaBurp();

  const splashSourceCount = fakeCtx.sources.length;
  assert.ok(splashSourceCount >= 10, 'Expected splash chime + soda burp sources to be created');

  // While splash is active, startMusic should not start lobby lookahead
  engine.startMusic('lobby');
  assert.equal(timers.pending.size, 0, 'Lobby music must not start while splash is active');

  // Skip / exit splash -> hard stop every splash node immediately
  engine.stopSplashAudio();

  for (const src of fakeCtx.sources) {
    assert.notEqual(src.stoppedAt, null, 'Splash source must be stopped immediately');
    assert.equal(src.disconnected, true, 'Splash source must be disconnected immediately');
  }
  for (const g of fakeCtx.gains.slice(3)) {
    assert.equal(g.disconnected, true, 'Splash gain node must be disconnected immediately');
    assert.equal(g.gain.value, 0, 'Splash gain node must be zeroed immediately');
  }
  for (const f of fakeCtx.filters) {
    assert.equal(f.disconnected, true, 'Splash filter node must be disconnected immediately');
  }

  // Subsequent splash SFX after abort must not emit anything until beginSplash()
  const countAfterStop = fakeCtx.sources.length;
  engine.playSplashStudioChime();
  engine.playSplashSodaBurp();
  engine.playSplashToMenu();
  assert.equal(fakeCtx.sources.length, countAfterStop, 'Aborted splash must not bleed extra sounds');
});

test('startMusic on suspended AudioContext unlocks cleanly without stacking duplicate lookahead loops', async () => {
  const fakeCtx = new FakeAudioContext();
  fakeCtx.state = 'suspended';
  const origResume = fakeCtx.resume.bind(fakeCtx);
  fakeCtx.resume = () => Promise.resolve(); // Autoplay blocked outside user gesture
  const timers = createMockTimers();
  const engine = new ProceduralAudioEngine({
    createContext: () => fakeCtx as unknown as AudioContext,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  engine.startMusic('lobby');
  assert.equal(timers.pending.size, 1, 'Expected single lookahead timer while waiting to resume');
  assert.equal(fakeCtx.sources.length, 0, 'Must not schedule audio nodes while AudioContext is suspended');

  // Repeated startMusic/unlock while still blocked must never stack timers
  engine.unlock();
  engine.startMusic('lobby');
  assert.equal(timers.pending.size, 1, 'Repeated unlock/startMusic calls must keep exactly 1 timer');
  assert.equal(fakeCtx.sources.length, 0, 'Must still not schedule while suspended');

  // Simulate user gesture allowing resume
  fakeCtx.resume = origResume;
  engine.unlock();
  await Promise.resolve();
  assert.equal(fakeCtx.state, 'running');
  assert.equal(timers.pending.size, 1, 'Unlocking must keep exactly 1 lookahead timer');

  // Ticking lookahead schedules lobby notes cleanly
  for (const [id, entry] of [...timers.pending.entries()]) {
    timers.pending.delete(id);
    entry.cb();
  }
  assert.ok(fakeCtx.sources.length > 0, 'Lobby music should schedule notes immediately after unlock');
  assert.equal(timers.pending.size, 1);

  engine.stopMusic();
  assert.equal(timers.pending.size, 0);
});



