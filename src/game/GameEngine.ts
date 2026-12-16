import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from './Audio';
import {
  ARENA_COIN_RANGE,
  DEBUFF_ORDER,
  DEFAULT_KEYBINDINGS,
  EMOTES,
  GAME_CONSTANTS,
  HEALTHY_FOODS,
  HIGH_CAL_JUNK_IDS,
  JUNK_FOODS,
  MAP_EVENTS,
  MAPS,
  POWERUPS,
  SKINS,
  SPECIAL_CHALLENGES,
} from './data';
import type { FirestorePlayerLiveState } from './FirestoreRooms';
import { TRANSLATIONS } from './i18n';
import {
  AmbientCueType,
  animateClassicBombFx,
  buildAlienSlimePuddleMesh,
  buildArena,
  buildBossChestMesh,
  buildBossMesh,
  buildBurgerBombMesh,
  disposeObjectTree,
  buildCaramelPuddleMesh,
  buildCastleGhostMesh,
  buildCyberPulseRingMesh,
  buildDemonBatMesh,
  buildGeyserWarningCircleMesh,
  buildGoldenCoinMesh,
  buildGoldenPillarBoltFx,
  buildHealthyFoodMesh,
  buildJunkFoodMesh,
  buildLaserBeamMesh,
  buildLavaGeyserMesh,
  buildMegaColaMesh,
  buildPanWarningStripMesh,
  buildPetRig,
  buildPlayerRig,
  buildPodiumStage,
  buildPowerUpMesh,
  buildRollingPanMesh,
  buildTidalWaveMesh,
  BuiltArena,
  createContactShadow,
  PetRig,
  PlayerRig,
  PodiumPedestalSlot,
} from './Models';
import { ParticlePool } from './ParticlePool';
import {
  applyMovementWeightLoss,
  canTriggerQuip,
  checkModeOutcome,
  clampWeight,
  computeBellyBumpImpulse,
  computeBossSpawnInterval,
  computeDebuffInterval,
  computeDifficultyFactor,
  computeEffectivePlatformRadius,
  computeJunkReward,
  computeKnockbackImpulse,
  computeMapEventInterval,
  computePlayerStats,
  computeShockwavePush,
  computeVeggieComboDamage,
  getDualPlatformGapOffset,
  getDualPlatformScale,
  getEffectiveFighterPassives,
  getPetGameplayBuffs,
  getSkinAbilityDef,
  rollAlienSlimeMultiplier,
  rollDemonBatsMultiplier,
} from './rules';
import type {
  ActiveBoosters,
  BossType,
  CharacterId,
  ComicPopup,
  DebuffType,
  DefeatAnimId,
  EmoteAnimId,
  EquippedCosmetics,
  GameMode,
  GameState,
  HealthyFoodDef,
  HealthyFoodId,
  HudSnapshot,
  JunkFoodDef,
  JunkFoodId,
  Keybindings,
  Language,
  MapEventId,
  MapId,
  OnlineAnimState,
  OnlineBossChestEntity,
  OnlineBurgerBombEntity,
  OnlineGameMode,
  OnlineMapEventState,
  OnlineMatchResults,
  OnlineMatchTickPayload,
  OnlineMegaColaEntity,
  OnlinePlayerPublic,
  OnlineRoomSnapshot,
  PetId,
  PowerUpType,
  ProjectedBossTag,
  ProjectedMainLobbyTag,
  ProjectedPlayerTag,
  RunSummary,
  SkinAbilityId,
  SpecialChallengeDef,
  TeamFormat,
  TeamMatchRule,
  TrailId,
  TutorialHudState,
  VictoryAnimId,
} from './types';

export interface OnlineMatchEvent {
  type:
    | 'junk'
    | 'hit'
    | 'powerup'
    | 'pvp'
    | 'belly_bump'
    | 'eliminate'
    | 'boss'
    | 'shield_break'
    | 'respawn'
    | 'coin'
    | 'map_event_warn'
    | 'map_event_start'
    | 'map_event_hit'
    | 'ghost_spook'
    | 'caramel_slow'
    | 'cola_cleanse'
    | 'bomb_pickup'
    | 'boss_hit'
    | 'boss_chest_spawn'
    | 'chest_pickup'
    | 'rim_warning';
  playerId?: string;
  otherPlayerId?: string;
  foodId?: string;
  powerUpType?: PowerUpType;
  bossType?: BossType;
  mapEventId?: MapEventId;
  x: number;
  y: number;
  z: number;
  delta?: number;
  isGolden?: boolean;
}

interface JunkItem {
  group: THREE.Group;
  def: JunkFoodDef;
  x: number;
  z: number;
  age: number;
  collected: boolean;
  fallY?: number;
  fallSpeed?: number;
  weightMult?: number;
  coinMult?: number;
  isBobGodDrop?: boolean;
}

interface PowerUpItem {
  group: THREE.Group;
  type: PowerUpType;
  x: number;
  z: number;
  age: number;
}

interface VeggieProjectile {
  group: THREE.Group;
  telegraphRing: THREE.Mesh;
  def: HealthyFoodDef;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseDirX: number;
  baseDirZ: number;
  isBossShot: boolean;
  isDeflected?: boolean;
  ghostPassed?: boolean;
  sunChecked?: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onPopupsUpdate: (popups: ComicPopup[]) => void;
  onStateChange: (state: GameState) => void;
  onOnlineTagsUpdate?: (tags: ProjectedPlayerTag[]) => void;
  onMainLobbyTagUpdate?: (tag: ProjectedMainLobbyTag | null) => void;
  onLobbyPlayerSelect?: (info: { id: string; nickname: string; isSelf: boolean; isBot?: boolean }) => void;
  onBossTagUpdate?: (tag: ProjectedBossTag | null) => void;
  onOnlineInput?: (input: { ix: number; iz: number; jump: boolean; dash: boolean; dashHeld?: boolean }) => void;
  onOnlineStateSync?: (
    selfState: FirestorePlayerLiveState,
    botStates?: Record<string, FirestorePlayerLiveState>,
  ) => void;
  onOnlinePlayerEliminated?: (
    selfState: FirestorePlayerLiveState,
    botStates?: Record<string, FirestorePlayerLiveState>,
  ) => void;
  onRunEnd: (summary: RunSummary, statsForSave: {
    junkEaten: number;
    burgersEaten: number;
    maxNoHitStreak: number;
    maxCombo: number;
    bossesSurvived: number;
    arenaCoins: number;
    waveJumps?: number;
    specialChallengeCompleted?: boolean;
    usedCoinBooster20?: boolean;
    usedStartWeight15?: boolean;
  }) => void;
}

const _vec3 = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  readonly isSoftwareGl: boolean;
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private callbacks: EngineCallbacks;

  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private arena: BuiltArena | null = null;
  private playerRig: PlayerRig | null = null;
  private playerPetRig: PetRig | null = null;
  private petId: PetId | null = null;
  private petX = -1.25;
  private petZ = -0.35;
  private particles: ParticlePool;

  private frameId = 0;
  private syncTimeoutId = 0;
  private lastTime = 0;
  private elapsedClock = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  // Config synced from React
  private state: GameState = 'title';
  private mode: GameMode = 'endless';
  private mapId: MapId = 'kitchen';
  private characterId: CharacterId = 'yura';
  private skinId = 'yura_fat';
  private trailId: TrailId = 'dust';
  private cosmetics: EquippedCosmetics = {};
  private lang: Language = 'ru';
  private previewSpinMode = false;
  private previewWalkMode = false;
  private selectedVictoryAnim: VictoryAnimId = 'victory_dance';
  private selectedDefeatAnim: DefeatAnimId = 'defeat_sigh';
  private previewEndAnimId: VictoryAnimId | DefeatAnimId | null = null;
  private unlockedPassives = new Set<CharacterId>();
  private podiumGroup: THREE.Group | null = null;
  private podiumPedestals: PodiumPedestalSlot[] = [];
  private podiumApplyOutcomeTheme: ((victory: boolean) => void) | null = null;
  private podiumUpdateFx: ((time: number, dt: number, victory: boolean) => number) | null = null;
  private soloPodiumVictory = false;
  private onlinePodiumVictory = true;
  private onlinePodiumWinners = new Set<string>();
  private onlinePodiumPlaces = new Map<string, number>();
  private podiumConfettiAccum = 0;
  private podiumFireworkAccum = 0;
  private podiumAshAccum = 0;
  private podiumFlyInElapsed = 0;
  private chatShakeTimer = 0;

  // Lobby / preview drag rotation & click raycasting
  private lobbyYaw = 0;
  private isDraggingPreview = false;
  private lastPointerX = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private raycaster = new THREE.Raycaster();
  private rayNdc = new THREE.Vector2();
  private mainLobbyMeta: { nickname: string; clanTag?: string | null; trophies: number } = {
    nickname: 'Player',
    clanTag: null,
    trophies: 0,
  };
  private mainLobbyTagAccum = 0;

  // Input state
  private keybindings: Keybindings = { ...DEFAULT_KEYBINDINGS };
  private keysHeld = new Set<string>();
  private jumpBufferedTimer = 0;
  private dashBufferedTimer = 0;
  private joystick = { x: 0, y: 0 };

  // Player simulation state
  private px = 0;
  private py = 0;
  private pz = 0;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private facingYaw = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirZ = 1;
  private invulnTimer = 0;
  private hitFlashTimer = 0;
  private hurtAnimTimer = 0;
  private fellOff = false;
  private walkBurnAccum = 0;
  private sprintBurnAccum = 0;

  // Match stats
  private weight = GAME_CONSTANTS.START_WEIGHT;
  private maxWeight = GAME_CONSTANTS.START_WEIGHT;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private elapsedTime = 0;
  private junkEaten = 0;
  private burgersEaten = 0;
  private hitsTaken = 0;
  private coinsEarned = 0;
  private noHitTimer = 0;
  private maxNoHitStreak = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private slowMoRecordTimer = 0;

  // Active power-ups
  private powerUpTimers: Partial<Record<PowerUpType, number>> = {};

  // Spawners & entities
  private junkItems: JunkItem[] = [];
  private powerUpItems: PowerUpItem[] = [];
  private projectiles: VeggieProjectile[] = [];
  private coinItems: Array<{ group: THREE.Group; x: number; z: number; amount: number; age: number }> = [];
  private junkSpawnTimer = 0.5;
  private veggieSpawnTimer = 1.6;
  private powerUpSpawnTimer = 8;
  private coinSpawnTimer = 6;
  private trailEmitAccum = 0;

  // Boss wave & Counterattack
  private bossTimer = GAME_CONSTANTS.BOSS_FIRST_INTERVAL;
  private activeBoss: {
    type: BossType;
    mesh: THREE.Group;
    timeLeft: number;
    shotCooldown: number;
    angle: number;
    hp: number;
    maxHp: number;
    x: number;
    y: number;
    z: number;
  } | null = null;
  private bossesSurvived = 0;
  private carryingBomb = false;
  private bombSpawnTimer = 2.5;
  private burgerBombs: Array<{ group: THREE.Group; x: number; z: number; age: number }> = [];
  private bossChests: Array<{ group: THREE.Group; x: number; z: number; age: number }> = [];

  // Endless Poison Combo, Mega-Cola & Outer Rim Collapse
  private poisonChain = 0;
  private cleanseStreak = 0;
  private megaColaSpawnTimer = GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC;
  private megaColaItems: Array<{ group: THREE.Group; x: number; z: number; age: number }> = [];
  private rimCollapseTier = 0;
  private rimWarningTimer = 0;
  private rimCooldownTimer = 0;
  private shockwaves: Array<{
    group: THREE.Group;
    ringMesh: THREE.Mesh;
    glowMesh: THREE.Mesh;
    ox: number;
    oz: number;
    radius: number;
    maxRadius: number;
    hitPlayer: boolean;
  }> = [];

  // 9-Map Interactive Arena Events (Solo & Online)
  private mapEventTimer = 38;
  private activeMapEvent: {
    id: MapEventId;
    phase: 'warning' | 'active';
    remainingSec: number;
    durationSec: number;
    elapsedInPhase: number;
  } | null = null;
  private mapEventWindX = 0;
  private mapEventWindZ = 0;
  private mapEventFrozenSide: 1 | -1 = 1;
  private ghostSpookTimer = 0;
  private caramelSlowActive = false;
  private mapEventPan: {
    axis: 'x' | 'z';
    dir: 1 | -1;
    lanePos: number;
    hitPlayer: boolean;
    warningMesh: THREE.Mesh;
    panMesh: THREE.Group | null;
  } | null = null;
  private mapEventGeysers: Array<{
    x: number;
    z: number;
    radius: number;
    hitPlayer: boolean;
    warningMesh: THREE.Mesh;
    pillarMesh: THREE.Group | null;
  }> = [];
  private mapEventWave: {
    axis: 'x' | 'z';
    dir: 1 | -1;
    pos: number;
    prevPos: number;
    hitPlayer: boolean;
    warningMesh: THREE.Mesh;
    waveMesh: THREE.Group | null;
  } | null = null;
  private mapEventLasers: Array<{
    angle: number;
    offset: number;
    dir: 1 | -1;
    hitCd: number;
    mesh: THREE.Group;
  }> = [];
  private mapEventGhosts: Array<{
    id: string;
    x: number;
    z: number;
    vx: number;
    vz: number;
    mesh: THREE.Group;
  }> = [];
  private mapEventPuddles: Array<{
    id: string;
    x: number;
    z: number;
    radius: number;
    mesh: THREE.Group;
  }> = [];
  private mapEventWindStreaks: Array<{ mesh: THREE.Mesh; offset: number; lane: number; y: number }> = [];
  private onlineMapEventSnapshot: OnlineMapEventState | null = null;
  private onlineGhostSpookTimer = 0;
  private onlineCaramelSlowActive = false;

  // Map dynamics
  private platformOffsetX = 0;
  private platformOffsetZ = 0;
  private windX = 0;
  private windZ = 0;
  private windTimer = 6;
  private currentPlatformRadius = 11;

  // Quips & Popups
  private quipText: string | null = null;
  private quipMood: 'happy' | 'hurt' | 'dash' | 'boss' = 'happy';
  private quipTimer = 0;
  private quipSeq = 0;
  private lastQuipElapsed = -999;

  // Passive abilities & Boosters
  private sahurnyaShieldActive = false;
  private sahurnyaShieldCooldown = 0;
  private pendingBoosters: ActiveBoosters = { coinMult20: false, startWeight15: false };
  private runBoosters: ActiveBoosters = { coinMult20: false, startWeight15: false };

  // Active Skin Abilities (10 Legendary Skins on [F])
  private skinAbilityActiveId: SkinAbilityId | null = null;
  private skinAbilityCooldown = 0;
  private skinAbilityMaxCooldown = 0;
  private skinAbilityActiveTimer = 0;
  private skinAbilityMaxDuration = 0;
  private noVeggieSpawnTimer = 0;
  private emperorFeastTickTimer = 0;
  private emperorFeastTicksLeft = 0;
  private demonBats: Array<{
    mesh: THREE.Group;
    x: number;
    y: number;
    z: number;
    flapPhase: number;
    slotIndex: number;
    targetItem: JunkItem | null;
    carryingDef: JunkFoodDef | null;
    carryMesh: THREE.Group | null;
  }> = [];
  private demonBatFlightActive = false;
  private demonFlightBarrierGroup: THREE.Group | null = null;
  private demonFlightBarrierWallMat: THREE.MeshBasicMaterial | null = null;
  private demonFlightBarrierCeilMat: THREE.MeshBasicMaterial | null = null;
  private demonFlightBarrierSpotMesh: THREE.Mesh | null = null;
  private demonFlightBarrierSpotMat: THREE.MeshBasicMaterial | null = null;
  private demonFlightBarrierTex: THREE.CanvasTexture | null = null;
  private demonFlightBarrierFlash = 0;
  private demonFlightBarrierSparkCd = 0;
  private alienSlimeMesh: THREE.Group | null = null;
  private cyberPulseRings: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; maxRadius: number }> = [];
  private godPillarFxList: Array<{ mesh: THREE.Group; age: number; maxAge: number }> = [];

  // Random Debuffs system
  private debuffSpawnTimer = 38;
  private activeDebuff: { type: DebuffType; remainingSec: number; durationSec: number } | null = null;
  private debuffAlertType: DebuffType | null = null;
  private debuffAlertTimer = 0;
  private debuffWindX = 0;
  private debuffWindZ = 0;
  private windStreakMeshes: Array<{ mesh: THREE.Mesh; offset: number; lane: number; y: number }> = [];
  private energyWaveQueue = 0;
  private energyWaveSpawnCd = 0;
  private energyWaves: Array<{
    group: THREE.Group;
    ringMesh: THREE.Mesh;
    glowMesh: THREE.Mesh;
    ox: number;
    oz: number;
    radius: number;
    maxRadius: number;
    hitPlayer: boolean;
  }> = [];

  // Special Challenge tracking
  private activeChallengeId = 'sc_1';
  private dashUsedCount = 0;
  private idleTimer = 0;
  private wasIdleTooLong = false;
  private goldBonusesCollected = 0;
  private heavyHoldTimer = 0;
  private heavyHoldBest = 0;
  private recentEatTimestamps: number[] = [];
  private maxWindowEatCount = 0;
  private shockwavesSurvived = 0;
  private waveJumpsCount = 0;
  private weightLostFromVeggies = 0;
  private heavyEmotesUsed = 0;
  private nonHighCalEaten = false;
  private bossShockwaveHitCount = 0;
  private currentJunkStreak = 0;
  private maxJunkStreak = 0;

  private popupNextId = 1;
  private popups: Array<{
    id: number;
    text: string;
    color: string;
    wx: number;
    wy: number;
    wz: number;
    age: number;
  }> = [];

  private hudEmitAccum = 0;

  // Online multiplayer scene state
  private onlineSelfId: string | null = null;
  private onlineHostId: string | null = null;
  private onlineMode: OnlineGameMode = 'weight_king';
  private onlineTeamFormat: TeamFormat | null = null;
  private onlineRuleMode: TeamMatchRule | null = null;
  private onlineIsDualPlatform = false;
  private onlinePlatformScale = 1;
  private onlinePlatformGapOffset = 0;
  private onlineRoundDurationSec = 180;
  private onlineRimWarningSec = 0;
  private onlineSpectator = false;
  private onlineSelfAlive = true;
  private onlineDeathElapsed: number | null = null;
  private onlineRespawnTimer = 0;
  private onlineSyncAccum = 0;
  private onlineLastSyncDirty = false;
  private tutorialMode = false;
  private tutorialStep: 1 | 2 | 3 | 4 | 5 | 6 = 1;
  private tutorialDistanceMoved = 0;
  private tutorialJumped = false;
  private tutorialDashed = false;
  private tutorialFoodEaten = 0;
  private tutorialWatermelonsHit = 0;
  private tutorialCleansed = false;
  private tutorialShockwaveDodged = false;
  private tutorialChestCollected = false;
  private tutorialStepCooldown = 0;
  private tutorialSpawnTimer = 0;
  private onlineLocalAnimEmote: EmoteAnimId | null = null;
  private onlineLocalAnimEmoteUntil = 0;
  private onlineLocalTextEmote: string | null = null;
  private onlineLocalTextEmoteUntil = 0;
  private onlineLastAnimEmotes = new Map<string, number>();
  private onlineBumpCooldowns = new Map<string, number>();
  private onlineBotSims = new Map<
    string,
    {
      x: number;
      y: number;
      z: number;
      vx: number;
      vz: number;
      yaw: number;
      weight: number;
      maxWeight: number;
      score: number;
      burgersEaten: number;
      junkEaten: number;
      hitsTaken: number;
      arenaCoins: number;
      survivalTime: number;
      alive: boolean;
      respawnTimer: number;
      foodTimer: number;
      hitTimer: number;
      dirAngle: number;
      dirTimer: number;
    }
  >();
  private onlineLobbyYaw = 0;
  private onlineInputAccum = 0;
  private onlineJumpQueued = false;
  private onlineDashQueued = false;
  private onlineTimeRemaining = 180;
  private onlineElapsed = 0;
  private onlineTagsAccum = 0;
  private onlinePlayers = new Map<
    string,
    {
      rig: PlayerRig;
      petRig: PetRig | null;
      petId: PetId | null;
      petX: number;
      petZ: number;
      skinId: string;
      data: OnlinePlayerPublic;
      targetX: number;
      targetY: number;
      targetZ: number;
      targetYaw: number;
      renderX: number;
      renderY: number;
      renderZ: number;
      renderYaw: number;
      hitFlashTimer: number;
    }
  >();
  private onlineJunk = new Map<string, { group: THREE.Group; foodId: JunkFoodId; targetX: number; targetZ: number; age: number }>();
  private onlinePowerUps = new Map<string, { group: THREE.Group; type: PowerUpType; age: number }>();
  private onlineCoins = new Map<string, { group: THREE.Group; amount: number; age: number }>();
  private onlineMegaColas = new Map<string, { group: THREE.Group; age: number }>();
  private onlineBurgerBombs = new Map<string, { group: THREE.Group; age: number }>();
  private onlineBossChests = new Map<string, { group: THREE.Group; age: number }>();
  private onlineProjectiles = new Map<string, { group: THREE.Group; ring: THREE.Mesh; foodId: HealthyFoodId; targetX: number; targetY: number; targetZ: number }>();
  private onlineTrailAccums = new Map<string, number>();
  private onlineBoss: {
    type: BossType;
    mesh: THREE.Group;
    x: number;
    y: number;
    z: number;
    hp: number;
    maxHp: number;
  } | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory studio environment map for crisp PBR highlights
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 260);
    this.camera.position.set(0, 1.95, 4.15);
    this.camera.lookAt(0, 1.08, 0);

    // 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xffe4b5, 0x9a3412, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    this.keyLight.position.set(14, 22, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 60;
    const d = 15;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    this.fillLight.position.set(-14, 10, -10);
    this.scene.add(this.fillLight);

    this.particles = new ParticlePool(420);
    this.scene.add(this.particles.mesh);

    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.bindInputListeners();
    this.rebuildArena(this.mapId);
    this.rebuildPlayer(this.skinId);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateLobby(0);
    this.renderer.render(this.scene, this.camera);

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);
  }

  private bindInputListeners() {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.body.dataset.rebinding === '1') return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

      const activePlaying = this.state === 'playing' || this.state === 'online_playing';
      const kb = this.keybindings;
      const skinAbilityCode = kb.skinAbility || 'KeyF';
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) ||
        e.code === kb.moveForward ||
        e.code === kb.moveBackward ||
        e.code === kb.moveLeft ||
        e.code === kb.moveRight ||
        e.code === kb.jump ||
        e.code === kb.dash ||
        e.code === skinAbilityCode
      ) {
        if (activePlaying) e.preventDefault();
      }
      if (!this.keysHeld.has(e.code)) {
        if (e.code === kb.jump || e.code === 'KeyK') {
          this.jumpBufferedTimer = 0.13;
          if (this.state === 'online_playing') this.onlineJumpQueued = true;
        }
        if (
          e.code === kb.dash ||
          e.code === 'ShiftRight' ||
          e.code === 'KeyE' ||
          e.code === 'KeyL'
        ) {
          this.dashBufferedTimer = 0.13;
          if (this.state === 'online_playing') this.onlineDashQueued = true;
        }
        if (e.code === skinAbilityCode) {
          this.triggerSkinAbility();
        }
      }
      this.keysHeld.add(e.code);
      AudioEngine.unlock();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keysHeld.delete(e.code);
      if (
        (e.code === this.keybindings.jump || e.code === 'KeyK') &&
        this.vy > 0 &&
        !this.demonBatFlightActive &&
        (this.state === 'playing' || this.state === 'online_playing')
      ) {
        this.vy *= 0.48;
      }
    };

    const onBlur = () => {
      this.keysHeld.clear();
      this.isDraggingPreview = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      AudioEngine.unlock();
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      if ((this.state === 'playing' || this.state === 'online_playing') && e.button === 2) {
        e.preventDefault();
        this.dashBufferedTimer = 0.13;
        if (this.state === 'online_playing') this.onlineDashQueued = true;
        return;
      }
      if (this.state === 'title' || this.state === 'online_lobby' || this.previewSpinMode) {
        this.isDraggingPreview = true;
        this.lastPointerX = e.clientX;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.isDraggingPreview) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      if (this.state === 'online_lobby') {
        this.onlineLobbyYaw += dx * 0.012;
      } else {
        this.lobbyYaw += dx * 0.012;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasDragging = this.isDraggingPreview;
      this.isDraggingPreview = false;
      if (!wasDragging || e.button !== 0) return;
      const movedDist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
      if (movedDist > 7) return;
      if (e.target !== this.renderer.domElement) return;
      this.handleLobbyRaycastClick(e.clientX, e.clientY);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (this.state === 'playing' || this.state === 'online_playing') e.preventDefault();
    };

    const onPointerCancel = () => {
      this.isDraggingPreview = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    this.renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    this.renderer.domElement.addEventListener('contextmenu', onContextMenu);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
      this.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      this.renderer.domElement.removeEventListener('contextmenu', onContextMenu);
    };
  }

  private cleanupListeners: () => void = () => {};

  setConfig(cfg: {
    mapId: MapId;
    characterId: CharacterId;
    skinId: string;
    trailId?: TrailId;
    cosmetics?: EquippedCosmetics;
    petId?: PetId | null;
    mode: GameMode;
    lang: Language;
    previewSpinMode?: boolean;
    previewWalkMode?: boolean;
    activeChallengeId?: string;
    activeBoosters?: ActiveBoosters;
    victoryAnim?: VictoryAnimId;
    defeatAnim?: DefeatAnimId;
    previewEndAnimId?: VictoryAnimId | DefeatAnimId | null;
    unlockedPassives?: CharacterId[];
    keybindings?: Keybindings;
  }) {
    this.lang = cfg.lang;
    const nextPreviewSpin = Boolean(cfg.previewSpinMode);
    if (nextPreviewSpin !== this.previewSpinMode) {
      this.lobbyYaw = 0;
    }
    this.previewSpinMode = nextPreviewSpin;
    this.previewWalkMode = Boolean(cfg.previewWalkMode);
    if (cfg.victoryAnim) this.selectedVictoryAnim = cfg.victoryAnim;
    if (cfg.defeatAnim) this.selectedDefeatAnim = cfg.defeatAnim;
    if (cfg.activeChallengeId) this.activeChallengeId = cfg.activeChallengeId;
    if (cfg.activeBoosters) this.pendingBoosters = { ...cfg.activeBoosters };
    if (cfg.unlockedPassives !== undefined) {
      this.unlockedPassives = new Set(cfg.unlockedPassives);
    }
    if (cfg.keybindings) {
      this.keybindings = { ...DEFAULT_KEYBINDINGS, ...cfg.keybindings };
    }
    this.emitMainLobbyTag();

    // Never rebuild arena, player rig, or override match map/character outside the title lobby
    if (this.state !== 'title') {
      return;
    }

    const mapChanged = cfg.mapId !== this.mapId;
    const skinChanged = cfg.skinId !== this.skinId;
    this.mode = cfg.mode;
    this.characterId = cfg.characterId;
    if (cfg.trailId) this.trailId = cfg.trailId;
    if (cfg.cosmetics !== undefined) {
      this.cosmetics = { ...cfg.cosmetics };
    }

    if (mapChanged) {
      this.mapId = cfg.mapId;
      this.rebuildArena(cfg.mapId);
    }
    if (skinChanged) {
      this.skinId = cfg.skinId;
      this.rebuildPlayer(cfg.skinId);
    } else if (cfg.cosmetics !== undefined) {
      this.playerRig?.setCosmetics(this.cosmetics);
    }
    if ('petId' in cfg && cfg.petId !== this.petId) {
      this.petId = cfg.petId ?? null;
      this.rebuildPlayerPet(this.petId);
    }
    if ('previewEndAnimId' in cfg) {
      const nextPreview = cfg.previewEndAnimId ?? null;
      if (nextPreview !== this.previewEndAnimId) {
        this.previewEndAnimId = nextPreview;
        this.playerRig?.setEndAnimShowcase(nextPreview);
      }
    } else if (!this.previewSpinMode && this.previewEndAnimId !== null) {
      this.previewEndAnimId = null;
      this.playerRig?.setEndAnimShowcase(null);
    }
  }

  private isPassiveUnlocked(): boolean {
    return this.unlockedPassives.has(this.characterId);
  }

  triggerEmote(emoteId: EmoteAnimId) {
    const def = EMOTES.find((e) => e.id === emoteId);
    if (this.state === 'online_lobby' || this.state === 'online_playing') {
      const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
      selfEntry?.rig.playEmote(emoteId, def?.durationSec);
      this.onlineLocalAnimEmote = emoteId;
      this.onlineLocalAnimEmoteUntil = Date.now() + Math.round((def?.durationSec ?? 2.8) * 1000);
      this.onlineLastSyncDirty = true;
      if (def?.isDance) {
        AudioEngine.playDanceTrack(emoteId, def.durationSec);
      }
      return;
    }
    if (this.state === 'playing' && this.weight > 100) {
      this.heavyEmotesUsed += 1;
    }
    this.playerRig?.playEmote(emoteId, def?.durationSec);
    if (def?.isDance) {
      AudioEngine.playDanceTrack(emoteId, def.durationSec);
    }
  }

  setOnlineTextEmote(text: string) {
    this.onlineLocalTextEmote = text;
    this.onlineLocalTextEmoteUntil = Date.now() + 3200;
    this.onlineLastSyncDirty = true;
    const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
    if (selfEntry) {
      selfEntry.data = {
        ...selfEntry.data,
        emoteText: text,
        emoteUntil: this.onlineLocalTextEmoteUntil,
      };
    }
  }

  triggerChatReaction(senderId?: string) {
    AudioEngine.playChatPop();
    this.chatShakeTimer = 0.24;
    if (this.playerRig) {
      this.playerRig.triggerChatReaction(0.35);
    }
    for (const entry of this.onlinePlayers.values()) {
      const dur = senderId && entry.data.id === senderId ? 0.42 : 0.35;
      entry.rig.triggerChatReaction(dur);
    }
  }

  applyOnlineAnimEmote(playerId: string, emoteId: EmoteAnimId) {
    const def = EMOTES.find((e) => e.id === emoteId);
    const entry = this.onlinePlayers.get(playerId);
    entry?.rig.playEmote(emoteId, def?.durationSec);
    if (def?.isDance && entry) {
      const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
      const inRange =
        this.state === 'online_lobby' ||
        playerId === this.onlineSelfId ||
        (selfEntry && Math.hypot(entry.renderX - selfEntry.renderX, entry.renderZ - selfEntry.renderZ) <= 16);
      if (inRange) {
        AudioEngine.playDanceTrack(emoteId, def.durationSec);
      }
    }
  }

  setJoystick(x: number, y: number) {
    this.joystick.x = x;
    this.joystick.y = y;
  }

  triggerJump() {
    this.jumpBufferedTimer = 0.14;
    if (this.state === 'online_playing') this.onlineJumpQueued = true;
  }

  triggerDash() {
    this.dashBufferedTimer = 0.14;
    if (this.state === 'online_playing') this.onlineDashQueued = true;
  }

  private getActiveSkinId(): string {
    return this.state === 'online_playing'
      ? (this.onlineSelfId ? (this.onlinePlayers.get(this.onlineSelfId)?.data.skinId ?? this.skinId) : this.skinId)
      : this.skinId;
  }

  private getActiveRig(): PlayerRig | null {
    return this.state === 'online_playing'
      ? (this.onlineSelfId ? (this.onlinePlayers.get(this.onlineSelfId)?.rig ?? null) : null)
      : this.playerRig;
  }

  private disposeObject3D(obj: THREE.Object3D) {
    disposeObjectTree(obj);
  }

  private clearActiveSkinAbilityVisuals() {
    for (const bat of this.demonBats) {
      if (bat.carryMesh) {
        bat.mesh.remove(bat.carryMesh);
        this.disposeObject3D(bat.carryMesh);
      }
      this.scene.remove(bat.mesh);
      this.disposeObject3D(bat.mesh);
    }
    this.demonBats = [];

    if (this.alienSlimeMesh) {
      this.scene.remove(this.alienSlimeMesh);
      this.disposeObject3D(this.alienSlimeMesh);
      this.alienSlimeMesh = null;
    }

    for (const ring of this.cyberPulseRings) {
      this.scene.remove(ring.mesh);
      this.disposeObject3D(ring.mesh);
    }
    this.cyberPulseRings = [];

    for (const fx of this.godPillarFxList) {
      this.scene.remove(fx.mesh);
      this.disposeObject3D(fx.mesh);
    }
    this.godPillarFxList = [];

    this.demonFlightBarrierFlash = 0;
    this.demonFlightBarrierSparkCd = 0;
    if (this.demonFlightBarrierGroup) this.demonFlightBarrierGroup.visible = false;
    if (this.demonFlightBarrierSpotMesh) this.demonFlightBarrierSpotMesh.visible = false;

    this.playerRig?.setSkinAbilityFx(null);
    const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
    selfEntry?.rig.setSkinAbilityFx(null);
  }

  private ensureDemonFlightBarrier() {
    if (this.demonFlightBarrierGroup) return;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
      ctx.lineWidth = 3;
      for (let i = -128; i <= 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i, 128);
        ctx.lineTo(i + 128, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 126, 126);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 4);
    this.demonFlightBarrierTex = tex;

    const wallMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xe879f9,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 15, 56, 1, true), wallMat);
    wallMesh.position.y = 6.0;

    const ceilMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xf43f5e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ceilMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 56), ceilMat);
    ceilMesh.rotation.x = -Math.PI / 2;
    ceilMesh.position.y = 13.45;

    const group = new THREE.Group();
    group.add(wallMesh, ceilMesh);
    group.visible = false;
    this.scene.add(group);

    const spotMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spotMesh = new THREE.Mesh(new THREE.RingGeometry(0.22, 1.35, 28), spotMat);
    spotMesh.visible = false;
    this.scene.add(spotMesh);

    this.demonFlightBarrierGroup = group;
    this.demonFlightBarrierWallMat = wallMat;
    this.demonFlightBarrierCeilMat = ceilMat;
    this.demonFlightBarrierSpotMesh = spotMesh;
    this.demonFlightBarrierSpotMat = spotMat;
  }

  private updateDemonFlightBarrierVisual(dt: number) {
    if (this.demonFlightBarrierSparkCd > 0) {
      this.demonFlightBarrierSparkCd = Math.max(0, this.demonFlightBarrierSparkCd - dt);
    }
    this.demonFlightBarrierFlash = THREE.MathUtils.damp(this.demonFlightBarrierFlash, 0, 7.5, dt);

    const demonBatsActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'kiro_demon_bats';
    const flightOn = this.demonBatFlightActive && demonBatsActive;

    const maxFlightRadius = this.currentPlatformRadius + 5.5;
    const relX = this.px - this.platformOffsetX;
    const relZ = this.pz - this.platformOffsetZ;
    const radialDist = Math.hypot(relX, relZ);

    const wallProx = flightOn ? THREE.MathUtils.clamp((radialDist - (maxFlightRadius - 4.2)) / 4.2, 0, 1) : 0;
    const ceilProx = flightOn ? THREE.MathUtils.clamp((this.py - 10.0) / 3.0, 0, 1) : 0;
    const wallOpacity = Math.max(wallProx * 0.24, this.demonFlightBarrierFlash * 0.46);
    const ceilOpacity = Math.max(
      ceilProx * 0.22,
      flightOn && this.py >= 12.85 ? this.demonFlightBarrierFlash * 0.36 : 0,
    );

    if (wallOpacity < 0.01 && ceilOpacity < 0.01) {
      if (this.demonFlightBarrierGroup) this.demonFlightBarrierGroup.visible = false;
      if (this.demonFlightBarrierSpotMesh) this.demonFlightBarrierSpotMesh.visible = false;
      return;
    }

    this.ensureDemonFlightBarrier();
    if (
      !this.demonFlightBarrierGroup ||
      !this.demonFlightBarrierWallMat ||
      !this.demonFlightBarrierCeilMat
    ) {
      return;
    }

    this.demonFlightBarrierGroup.visible = true;
    this.demonFlightBarrierGroup.position.set(this.platformOffsetX, 0, this.platformOffsetZ);
    this.demonFlightBarrierGroup.scale.set(maxFlightRadius, 1, maxFlightRadius);
    if (this.demonFlightBarrierTex) {
      this.demonFlightBarrierTex.offset.y = (this.demonFlightBarrierTex.offset.y + dt * 0.45) % 1;
      this.demonFlightBarrierTex.offset.x = (this.demonFlightBarrierTex.offset.x + dt * 0.1) % 1;
    }
    this.demonFlightBarrierWallMat.opacity = wallOpacity;
    this.demonFlightBarrierCeilMat.opacity = ceilOpacity;

    if (this.demonFlightBarrierSpotMesh && this.demonFlightBarrierSpotMat) {
      if (this.demonFlightBarrierFlash > 0.04 && radialDist > 0.5 && wallProx > 0.65) {
        const nx = relX / radialDist;
        const nz = relZ / radialDist;
        this.demonFlightBarrierSpotMesh.visible = true;
        this.demonFlightBarrierSpotMesh.position.set(
          this.platformOffsetX + nx * (maxFlightRadius - 0.06),
          THREE.MathUtils.clamp(this.py + 1.0, 0.4, 13.0),
          this.platformOffsetZ + nz * (maxFlightRadius - 0.06),
        );
        this.demonFlightBarrierSpotMesh.lookAt(
          this.platformOffsetX,
          this.demonFlightBarrierSpotMesh.position.y,
          this.platformOffsetZ,
        );
        const pulseScale = 0.9 + (1 - this.demonFlightBarrierFlash) * 0.95;
        this.demonFlightBarrierSpotMesh.scale.setScalar(pulseScale);
        this.demonFlightBarrierSpotMat.opacity = this.demonFlightBarrierFlash * 0.8;
      } else {
        this.demonFlightBarrierSpotMesh.visible = false;
      }
    }
  }

  private isBobGodInvuln(): boolean {
    return this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'bob_god_flash';
  }

  setMainLobbyProfileMeta(meta: { nickname: string; clanTag?: string | null; trophies: number }) {
    this.mainLobbyMeta = {
      nickname: meta.nickname || 'Player',
      clanTag: meta.clanTag ?? null,
      trophies: Math.max(0, Math.round(meta.trophies ?? 0)),
    };
    this.emitMainLobbyTag();
  }

  private handleLobbyRaycastClick(clientX: number, clientY: number) {
    if (!this.callbacks.onLobbyPlayerSelect) return;
    if (this.state === 'title' && !this.previewSpinMode && this.playerRig?.root.visible) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.rayNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.rayNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.rayNdc, this.camera);
      const targets: THREE.Object3D[] = [this.playerRig.root];
      if (this.playerPetRig) targets.push(this.playerPetRig.root);
      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        this.callbacks.onLobbyPlayerSelect({
          id: 'self',
          nickname: this.mainLobbyMeta.nickname,
          isSelf: true,
          isBot: false,
        });
      }
      return;
    }

    if (this.state === 'online_lobby' && this.onlinePlayers.size > 0) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.rayNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.rayNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.rayNdc, this.camera);
      const roots: THREE.Object3D[] = [];
      for (const entry of this.onlinePlayers.values()) {
        if (entry.rig.root.visible) roots.push(entry.rig.root);
      }
      const hits = this.raycaster.intersectObjects(roots, true);
      if (hits.length === 0) return;
      let hitObj: THREE.Object3D | null = hits[0].object;
      while (hitObj) {
        for (const entry of this.onlinePlayers.values()) {
          if (entry.rig.root === hitObj) {
            this.callbacks.onLobbyPlayerSelect({
              id: entry.data.id,
              nickname: entry.data.nickname,
              isSelf: entry.data.id === this.onlineSelfId,
              isBot: Boolean(entry.data.isBot),
            });
            return;
          }
        }
        hitObj = hitObj.parent;
      }
    }
  }

  private emitMainLobbyTag() {
    if (!this.callbacks.onMainLobbyTagUpdate) return;
    if (this.state !== 'title' || this.previewSpinMode || !this.playerRig?.root.visible) {
      this.callbacks.onMainLobbyTagUpdate(null);
      return;
    }
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    _vec3
      .set(this.playerRig.root.position.x, this.playerRig.root.position.y + 2.42, this.playerRig.root.position.z)
      .project(this.camera);
    if (_vec3.z < -1 || _vec3.z > 1) {
      this.callbacks.onMainLobbyTagUpdate(null);
      return;
    }
    const sx = ((_vec3.x + 1) * 0.5) * w;
    const sy = ((-_vec3.y + 1) * 0.5) * h;
    this.callbacks.onMainLobbyTagUpdate({
      nickname: this.mainLobbyMeta.nickname,
      clanTag: this.mainLobbyMeta.clanTag ?? null,
      trophies: this.mainLobbyMeta.trophies,
      x: sx,
      y: sy,
      visible: sx >= -80 && sx <= w + 80 && sy >= -60 && sy <= h + 60,
    });
  }

  private resetSkinAbilities(resetCooldown = true) {
    this.clearActiveSkinAbilityVisuals();
    this.skinAbilityActiveId = null;
    this.skinAbilityActiveTimer = 0;
    this.demonBatFlightActive = false;
    this.noVeggieSpawnTimer = 0;
    this.emperorFeastTickTimer = 0;
    this.emperorFeastTicksLeft = 0;
    if (resetCooldown) {
      this.skinAbilityCooldown = 0;
      this.skinAbilityMaxCooldown = 0;
      this.skinAbilityMaxDuration = 0;
    }
  }

  triggerSkinAbility() {
    const canUse =
      this.state === 'playing' ||
      (this.state === 'online_playing' && !this.onlineSpectator && this.onlineSelfAlive);
    if (!canUse) return;
    if (this.skinAbilityCooldown > 0) return;

    const ability = getSkinAbilityDef(this.getActiveSkinId());
    if (!ability) return;

    this.clearActiveSkinAbilityVisuals();
    this.skinAbilityActiveId = ability.id;
    this.skinAbilityCooldown = ability.cooldownSec;
    this.skinAbilityMaxCooldown = ability.cooldownSec;
    this.skinAbilityActiveTimer = ability.durationSec;
    this.skinAbilityMaxDuration = ability.durationSec;
    this.demonBatFlightActive = false;
    this.noVeggieSpawnTimer = 0;
    this.emperorFeastTicksLeft = 0;
    this.emperorFeastTickTimer = 0;

    AudioEngine.playSkinAbility(ability.id);
    const activeRig = this.getActiveRig();
    activeRig?.setSkinAbilityFx(ability.id);

    switch (ability.id) {
      case 'bob_god_flash': {
        // 1. Golden Sky Pillar + Jagged Lightning Bolt FX
        const fxBuilt = buildGoldenPillarBoltFx();
        fxBuilt.group.userData.pillar = fxBuilt.group.children[0];
        fxBuilt.group.userData.boltGroup = fxBuilt.group.children[1];
        fxBuilt.group.userData.flashDisc = fxBuilt.ring;
        fxBuilt.group.position.set(this.px, 0, this.pz);
        this.scene.add(fxBuilt.group);
        this.godPillarFxList.push({ mesh: fxBuilt.group, age: 0, maxAge: 1.45 });

        // 2. Instant +15 kg & cleanse poison / spook / slow debuffs
        this.weight = clampWeight(this.weight + 15);
        this.maxWeight = Math.max(this.maxWeight, this.weight);
        activeRig?.applyWeight(this.weight);
        this.poisonChain = 0;
        this.cleanseStreak = 0;
        activeRig?.setPoisonAuraVisible(false);
        this.ghostSpookTimer = 0;
        this.caramelSlowActive = false;
        this.onlineGhostSpookTimer = 0;
        this.onlineCaramelSlowActive = false;
        this.vy = Math.max(this.vy, 11.5);
        this.grounded = false;

        // 3. Spawn strictly 4 Golden Burgers falling from above onto/around Bob God
        const goldBurgerDef = JUNK_FOODS.find((f) => f.id === 'golden_burger') ?? JUNK_FOODS[0];
        const godDropCount = 4;
        const maxPlatformRad = Math.max(1.8, this.currentPlatformRadius - 1.1);
        for (let i = 0; i < godDropCount; i++) {
          const angle = (i / godDropCount) * Math.PI * 2 + Math.random() * 0.65;
          const localRad = 0.8 + Math.random() * 2.8;
          let gx = this.px + Math.cos(angle) * localRad;
          let gz = this.pz + Math.sin(angle) * localRad;
          const distFromCenter = Math.hypot(gx - this.platformOffsetX, gz - this.platformOffsetZ);
          if (distFromCenter > maxPlatformRad) {
            const clampScale = maxPlatformRad / distFromCenter;
            gx = this.platformOffsetX + (gx - this.platformOffsetX) * clampScale;
            gz = this.platformOffsetZ + (gz - this.platformOffsetZ) * clampScale;
          }
          const fallY = 6.8 + i * 1.15 + Math.random() * 1.2;
          const group = new THREE.Group();
          const foodMesh = buildJunkFoodMesh(goldBurgerDef.id);
          const auraRing = new THREE.Mesh(
            new THREE.RingGeometry(0.45, 0.65, 20),
            new THREE.MeshBasicMaterial({
              color: 0xfef08a,
              transparent: true,
              opacity: 0.78,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          auraRing.rotation.x = -Math.PI / 2;
          group.add(foodMesh, createContactShadow(0.58), auraRing);
          group.position.set(gx, fallY, gz);
          this.scene.add(group);
          this.junkItems.push({
            group,
            def: goldBurgerDef,
            x: gx,
            z: gz,
            age: 0,
            collected: false,
            fallY,
            fallSpeed: 7.5 + Math.random() * 2.5,
            weightMult: 1.8,
            coinMult: 1.5,
            isBobGodDrop: true,
          });
        }

        this.trauma = Math.min(1, this.trauma + 0.35);
        this.particles.emitBurst(this.px, this.py + 1.2, this.pz, 38, 0xfef08a, 11, 1.45);
        this.spawnPopup('⚡ GOD MODE +15kg!', '#fde047', this.px, 2.5, this.pz);
        break;
      }
      case 'bob_darklord_magnet': {
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 24, 0xef4444, 8, 1.15);
        this.spawnPopup('DARK MAGNET!', '#ef4444', this.px, 2.2, this.pz);
        break;
      }
      case 'miro_titan_armor': {
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 20, 0x94a3b8, 7, 1.1);
        this.spawnPopup('TITAN ARMOR!', '#cbd5e1', this.px, 2.2, this.pz);
        break;
      }
      case 'miro_golem_dome': {
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 22, 0xfbbf24, 8, 1.15);
        this.spawnPopup('GOLEM DOME!', '#fbbf24', this.px, 2.2, this.pz);
        break;
      }
      case 'oliver_samurai_ghost': {
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 22, 0x22d3ee, 7, 1.1);
        this.spawnPopup('GHOST STEP!', '#22d3ee', this.px, 2.2, this.pz);
        break;
      }
      case 'oliver_dragon_gold': {
        const pulseMesh = buildCyberPulseRingMesh();
        pulseMesh.position.set(this.px, 0.25, this.pz);
        this.scene.add(pulseMesh);
        this.cyberPulseRings.push({
          mesh: pulseMesh,
          age: 0,
          maxAge: 1.1,
          maxRadius: Math.max(18, this.currentPlatformRadius * 2),
        });

        const goldDef = JUNK_FOODS.find((j) => j.id === 'golden_burger');
        let morphedCount = 0;
        if (goldDef) {
          for (const item of this.junkItems) {
            if (!item.collected && item.def.id !== 'golden_burger' && Math.random() < 0.35) {
              item.def = goldDef;
              while (item.group.children.length > 0) {
                const c = item.group.children[0];
                item.group.remove(c);
                this.disposeObject3D(c);
              }
              item.group.add(buildJunkFoodMesh('golden_burger'), createContactShadow(0.55));
              this.particles.emitBurst(item.x, 0.8, item.z, 14, 0xfacc15, 7, 1.05);
              morphedCount += 1;
            }
          }
        }
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 24, 0x34d399, 8.5, 1.2);
        this.spawnPopup(
          morphedCount > 0 ? `CYBER GOLD x${morphedCount}!` : 'CYBER PULSE!',
          '#34d399',
          this.px,
          2.2,
          this.pz,
        );
        break;
      }
      case 'kiro_emperor_feast': {
        this.emperorFeastTicksLeft = 5;
        this.emperorFeastTickTimer = 1.0;
        this.particles.emitBurst(this.px, this.py + 1.1, this.pz, 22, 0xfacc15, 8, 1.15);
        this.spawnPopup('ROYAL FEAST!', '#facc15', this.px, 2.3, this.pz);
        break;
      }
      case 'kiro_demon_bats': {
        const backX = -Math.sin(this.facingYaw);
        const backZ = -Math.cos(this.facingYaw);
        const sideX = Math.cos(this.facingYaw);
        const sideZ = -Math.sin(this.facingYaw);
        for (let i = 0; i < 5; i++) {
          const offsetSide = (i - 2) * 0.65;
          const bx = this.px + backX * 1.1 + sideX * offsetSide;
          const by = this.py + 1.45 + (i % 2) * 0.28;
          const bz = this.pz + backZ * 1.1 + sideZ * offsetSide;
          const batMesh = buildDemonBatMesh();
          batMesh.position.set(bx, by, bz);
          this.scene.add(batMesh);
          this.demonBats.push({
            mesh: batMesh,
            x: bx,
            y: by,
            z: bz,
            flapPhase: i * 1.1,
            slotIndex: i,
            targetItem: null,
            carryingDef: null,
            carryMesh: null,
          });
        }
        this.particles.emitBurst(this.px, this.py + 1.1, this.pz, 22, 0xef4444, 7.5, 1.15);
        this.spawnPopup('DEMON BATS!', '#f43f5e', this.px, 2.3, this.pz);
        break;
      }
      case 'kiwi_alien_slime': {
        this.alienSlimeMesh = buildAlienSlimePuddleMesh(4.6);
        this.alienSlimeMesh.position.set(this.px, 0, this.pz);
        this.scene.add(this.alienSlimeMesh);
        this.particles.emitBurst(this.px, this.py + 0.8, this.pz, 22, 0x4ade80, 7.5, 1.15);
        this.spawnPopup('ALIEN SLIME!', '#4ade80', this.px, 2.2, this.pz);
        break;
      }
      case 'kiwi_sun_beams': {
        this.particles.emitBurst(this.px, this.py + 1.2, this.pz, 24, 0xfb923c, 8, 1.2);
        this.spawnPopup('SUN RAYS!', '#fb923c', this.px, 2.3, this.pz);
        break;
      }
    }

    if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
    this.emitHud();
  }

  private updateSkinAbilities(dt: number) {
    if (this.skinAbilityCooldown > 0) {
      this.skinAbilityCooldown = Math.max(0, this.skinAbilityCooldown - dt);
    }
    if (this.noVeggieSpawnTimer > 0) {
      this.noVeggieSpawnTimer = Math.max(0, this.noVeggieSpawnTimer - dt);
    }

    // Animate & expire cyber pulse rings independently so the 1.1s ring finishes cleanly
    for (let i = this.cyberPulseRings.length - 1; i >= 0; i--) {
      const ring = this.cyberPulseRings[i];
      ring.age += dt;
      const t = Math.min(1, ring.age / ring.maxAge);
      const scale = 1 + t * ring.maxRadius;
      ring.mesh.scale.set(scale, 1, scale);
      const mat = ring.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.9 * (1 - t);
      if (ring.age >= ring.maxAge) {
        this.scene.remove(ring.mesh);
        this.disposeObject3D(ring.mesh);
        this.cyberPulseRings.splice(i, 1);
      }
    }

    // Animate & expire Bob God golden sky pillar + jagged lightning bolt FX
    for (let i = this.godPillarFxList.length - 1; i >= 0; i--) {
      const fx = this.godPillarFxList[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.maxAge);
      const pillar = fx.mesh.userData.pillar as THREE.Mesh | undefined;
      const outerPillar = fx.mesh.userData.outerPillar as THREE.Mesh | undefined;
      const flashDisc = fx.mesh.userData.flashDisc as THREE.Mesh | undefined;
      const boltGroup = fx.mesh.userData.boltGroup as THREE.Group | undefined;
      if (pillar) {
        const s = 1 + t * 0.55;
        pillar.scale.set(s, 1, s);
        (pillar.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t);
      }
      if (outerPillar) {
        const s2 = 1 + t * 0.85;
        outerPillar.scale.set(s2, 1, s2);
        (outerPillar.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - t);
      }
      if (flashDisc) {
        const sd = 1 + t * 2.2;
        flashDisc.scale.set(sd, sd, 1);
        (flashDisc.material as THREE.MeshBasicMaterial).opacity = 0.85 * Math.max(0, 1 - t * 1.4);
      }
      if (boltGroup) {
        boltGroup.visible = fx.age < 0.72 && Math.sin(this.elapsedClock * 55) > -0.3;
        boltGroup.rotation.y += dt * 9;
      }
      if (fx.age >= fx.maxAge) {
        this.scene.remove(fx.mesh);
        this.disposeObject3D(fx.mesh);
        this.godPillarFxList.splice(i, 1);
      }
    }

    // Emperor Feast guarantees all 5 ticks of +10kg even around timer boundary
    if (this.emperorFeastTicksLeft > 0) {
      this.emperorFeastTickTimer -= dt;
      if (this.emperorFeastTickTimer <= 0) {
        this.emperorFeastTicksLeft -= 1;
        this.emperorFeastTickTimer += 1.0;
        this.weight = clampWeight(this.weight + 10);
        this.maxWeight = Math.max(this.maxWeight, this.weight);
        this.getActiveRig()?.applyWeight(this.weight);
        AudioEngine.playPickup(true);
        this.particles.emitBurst(this.px, this.py + 1.1, this.pz, 14, 0xfacc15, 6.5, 1.0);
        this.spawnPopup('+10kg 👑', '#facc15', this.px, 2.1, this.pz);
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
      }
    }

    if (this.skinAbilityActiveTimer > 0) {
      this.skinAbilityActiveTimer = Math.max(0, this.skinAbilityActiveTimer - dt);

      if (this.alienSlimeMesh) {
        this.alienSlimeMesh.position.set(this.px, 0, this.pz);
        this.alienSlimeMesh.rotation.y += dt * 1.1;
      }

      if (this.skinAbilityActiveId === 'kiro_demon_bats' && this.demonBats.length > 0) {
        const claimed = new Set<JunkItem>();
        for (const bat of this.demonBats) {
          if (bat.targetItem && !bat.targetItem.collected && this.junkItems.includes(bat.targetItem)) {
            claimed.add(bat.targetItem);
          } else {
            bat.targetItem = null;
          }
        }

        for (const bat of this.demonBats) {
          bat.flapPhase += dt * 16;
          const flapAngle = Math.sin(bat.flapPhase) * 0.72;
          const wingL = bat.mesh.userData.wingL as THREE.Group | undefined;
          const wingR = bat.mesh.userData.wingR as THREE.Group | undefined;
          if (wingL) wingL.rotation.z = flapAngle;
          if (wingR) wingR.rotation.z = -flapAngle;

          if (this.demonBatFlightActive && bat.slotIndex < 2) {
            bat.targetItem = null;
            if (bat.carryingDef) {
              const carried = bat.carryingDef;
              bat.carryingDef = null;
              if (bat.carryMesh) {
                bat.mesh.remove(bat.carryMesh);
                this.disposeObject3D(bat.carryMesh);
                bat.carryMesh = null;
              }
              this.collectJunk({
                group: new THREE.Group(),
                def: carried,
                x: this.px,
                z: this.pz,
                age: 0,
                collected: true,
              });
            }
            const side = bat.slotIndex === 0 ? -1 : 1;
            const cx = this.px + Math.cos(this.facingYaw) * side * 0.56 - Math.sin(this.facingYaw) * 0.16;
            const cy = this.py + 1.98 + Math.sin(this.elapsedClock * 8 + bat.slotIndex * 1.4) * 0.08;
            const cz = this.pz - Math.sin(this.facingYaw) * side * 0.56 - Math.cos(this.facingYaw) * 0.16;
            const dx = cx - bat.x;
            const dy = cy - bat.y;
            const dz = cz - bat.z;
            const dist = Math.hypot(dx, dy, dz);
            if (dist > 0.02) {
              const step = Math.min(dist, 24 * dt);
              bat.x += (dx / dist) * step;
              bat.y += (dy / dist) * step;
              bat.z += (dz / dist) * step;
            }
            bat.mesh.rotation.y = this.facingYaw;
          } else if (bat.carryingDef) {
            const tx = this.px;
            const ty = this.py + 1.25;
            const tz = this.pz;
            const dx = tx - bat.x;
            const dy = ty - bat.y;
            const dz = tz - bat.z;
            const dist = Math.hypot(dx, dy, dz);
            if (dist < 1.0) {
              const carried = bat.carryingDef;
              bat.carryingDef = null;
              if (bat.carryMesh) {
                bat.mesh.remove(bat.carryMesh);
                this.disposeObject3D(bat.carryMesh);
                bat.carryMesh = null;
              }
              this.collectJunk({
                group: new THREE.Group(),
                def: carried,
                x: this.px,
                z: this.pz,
                age: 0,
                collected: true,
              });
            } else {
              const spd = 17.0;
              bat.x += (dx / dist) * spd * dt;
              bat.y += (dy / dist) * spd * dt;
              bat.z += (dz / dist) * spd * dt;
              bat.mesh.rotation.y = Math.atan2(dx, dz);
            }
          } else {
            if (!bat.targetItem) {
              let best: JunkItem | null = null;
              let bestDist = Infinity;
              for (const item of this.junkItems) {
                if (item.collected || claimed.has(item)) continue;
                const d = Math.hypot(item.x - bat.x, item.z - bat.z);
                if (d < bestDist) {
                  bestDist = d;
                  best = item;
                }
              }
              if (best) {
                bat.targetItem = best;
                claimed.add(best);
              }
            }

            if (bat.targetItem && !bat.targetItem.collected && this.junkItems.includes(bat.targetItem)) {
              const target = bat.targetItem;
              const dx = target.x - bat.x;
              const dy = 0.72 - bat.y;
              const dz = target.z - bat.z;
              const dist = Math.hypot(dx, dy, dz);
              if (dist < 0.85) {
                target.collected = true;
                const idx = this.junkItems.indexOf(target);
                if (idx >= 0) this.junkItems.splice(idx, 1);
                this.scene.remove(target.group);
                this.disposeObject3D(target.group);
                bat.carryingDef = target.def;
                bat.targetItem = null;
                const carryMesh = buildJunkFoodMesh(target.def.id);
                carryMesh.scale.setScalar(0.65);
                carryMesh.position.set(0, -0.34, 0.08);
                bat.mesh.add(carryMesh);
                bat.carryMesh = carryMesh;
                this.particles.emitBurst(target.x, 0.7, target.z, 10, 0xf43f5e, 5.5, 0.85);
              } else {
                const spd = 15.5;
                bat.x += (dx / dist) * spd * dt;
                bat.y += (dy / dist) * spd * dt;
                bat.z += (dz / dist) * spd * dt;
                bat.mesh.rotation.y = Math.atan2(dx, dz);
              }
            } else {
              bat.targetItem = null;
              const orbitAngle = this.elapsedClock * 3.1 + (bat.slotIndex / 5) * Math.PI * 2;
              const ox = this.px + Math.cos(orbitAngle) * 1.9;
              const oy = this.py + 1.85 + Math.sin(this.elapsedClock * 4 + bat.slotIndex) * 0.2;
              const oz = this.pz + Math.sin(orbitAngle) * 1.9;
              const dx = ox - bat.x;
              const dy = oy - bat.y;
              const dz = oz - bat.z;
              const dist = Math.hypot(dx, dy, dz);
              if (dist > 0.05) {
                const step = Math.min(dist, 12 * dt);
                bat.x += (dx / dist) * step;
                bat.y += (dy / dist) * step;
                bat.z += (dz / dist) * step;
                bat.mesh.rotation.y = Math.atan2(dx, dz);
              }
            }
          }

          bat.mesh.position.set(bat.x, bat.y, bat.z);
        }
      }

      if (this.skinAbilityActiveTimer <= 0) {
        this.skinAbilityActiveId = null;
        this.demonBatFlightActive = false;
        this.clearActiveSkinAbilityVisuals();
      }
    }
    this.updateDemonFlightBarrierVisual(dt);
  }

  private buildSkinAbilityHudState(): HudSnapshot['skinAbility'] {
    const def = getSkinAbilityDef(this.getActiveSkinId());
    if (!def) return null;
    return {
      id: def.id,
      skinId: def.skinId,
      cooldownRemaining: this.skinAbilityCooldown,
      maxCooldown: this.skinAbilityMaxCooldown || def.cooldownSec,
      activeRemaining: this.skinAbilityActiveTimer,
      maxDuration: this.skinAbilityMaxDuration || def.durationSec,
    };
  }

  private handleAmbientCue(cue: AmbientCueType) {
    if (this.state !== 'playing' && this.state !== 'online_playing') return;
    if (cue === 'lava_pop') AudioEngine.playLavaPop();
    else if (cue === 'helicopter_pass') AudioEngine.playHelicopterPass();
    else if (cue === 'meteor_whoosh') AudioEngine.playMeteorWhoosh();
    else if (cue === 'shark_splash') AudioEngine.playSharkSplash();
    else if (cue === 'cyber_pass') AudioEngine.playCyberPass();
    else if (cue === 'blizzard_wind') AudioEngine.playBlizzardWind();
    else if (cue === 'castle_spook') AudioEngine.playCastleSpook();
    else if (cue === 'confetti_pop') AudioEngine.playConfettiPop();
  }

  private applyArenaAtmosphere(mapId: MapId) {
    const map = MAPS[mapId];
    this.scene.background = new THREE.Color(map.skyColor);
    this.scene.fog = new THREE.FogExp2(map.fogColor, 0.011);
    this.keyLight.color.setHex(map.keyLightColor);
    this.keyLight.intensity = 1.55;
    this.hemiLight.color.setHex(map.hemiSkyColor);
    this.hemiLight.groundColor.setHex(map.hemiGroundColor);
    this.hemiLight.intensity = 0.85;
  }

  private applyPodiumAtmosphere(victory: boolean) {
    if (victory) {
      this.scene.background = new THREE.Color(0x0c2461);
      this.scene.fog = new THREE.FogExp2(0x0a1e52, 0.011);
      this.keyLight.color.setHex(0xfff7ed);
      this.keyLight.intensity = 1.75;
      this.hemiLight.color.setHex(0x93c5fd);
      this.hemiLight.groundColor.setHex(0x1e3a8a);
      this.hemiLight.intensity = 0.95;
    } else {
      this.scene.background = new THREE.Color(0x4a0b0b);
      this.scene.fog = new THREE.FogExp2(0x3b0808, 0.011);
      this.keyLight.color.setHex(0xfecaca);
      this.keyLight.intensity = 1.15;
      this.hemiLight.color.setHex(0xfca5a5);
      this.hemiLight.groundColor.setHex(0x450a0a);
      this.hemiLight.intensity = 0.65;
    }
    this.podiumApplyOutcomeTheme?.(victory);
  }

  private rebuildArena(mapId: MapId) {
    if (this.arena) {
      this.scene.remove(this.arena.platformGroup);
      this.scene.remove(this.arena.surroundGroup);
      disposeObjectTree(this.arena.platformGroup);
      disposeObjectTree(this.arena.surroundGroup);
    }
    const map = MAPS[mapId];
    this.applyArenaAtmosphere(mapId);

    this.arena = buildArena(map, this.renderer.capabilities.getMaxAnisotropy(), (cue) =>
      this.handleAmbientCue(cue),
    );
    this.scene.add(this.arena.platformGroup);
    this.scene.add(this.arena.surroundGroup);
    this.currentPlatformRadius = map.baseRadius;
  }

  private ensurePodiumStage() {
    if (!this.podiumGroup) {
      const built = buildPodiumStage();
      this.podiumGroup = built.group;
      this.podiumPedestals = built.pedestals;
      this.podiumApplyOutcomeTheme = built.applyOutcomeTheme;
      this.podiumUpdateFx = built.updateFx;
      this.podiumGroup.visible = false;
      this.scene.add(this.podiumGroup);
    }
    return { group: this.podiumGroup, pedestals: this.podiumPedestals };
  }

  private setPodiumVisible(visible: boolean) {
    if (visible) {
      const { group } = this.ensurePodiumStage();
      group.visible = true;
    } else if (this.podiumGroup) {
      this.podiumGroup.visible = false;
    }
  }

  private rebuildPlayer(skinId: string) {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      disposeObjectTree(this.playerRig.root);
    }
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    this.playerRig = buildPlayerRig(skin);
    this.playerRig.setCosmetics(this.cosmetics);
    this.playerRig.applyWeight(
      this.state === 'playing' ? this.weight : skin.characterId === 'svyatik' ? 48 : 78,
    );
    this.playerRig.root.visible = !this.state.startsWith('online_');
    if (this.state === 'title' && this.previewSpinMode && this.previewEndAnimId) {
      this.playerRig.setEndAnimShowcase(this.previewEndAnimId);
    }
    this.scene.add(this.playerRig.root);
    this.rebuildPlayerPet(this.petId);
  }

  private rebuildPlayerPet(petId: PetId | null) {
    if (this.playerPetRig) {
      this.scene.remove(this.playerPetRig.root);
      disposeObjectTree(this.playerPetRig.root);
      this.playerPetRig = null;
    }
    if (!petId) return;
    const rig = buildPetRig(petId);
    rig.root.visible = !this.state.startsWith('online_');
    rig.root.position.set(this.px - 1.25, this.py, this.pz - 0.35);
    this.scene.add(rig.root);
    this.playerPetRig = rig;
  }

  private getActiveChallengeDef(): SpecialChallengeDef {
    return (
      SPECIAL_CHALLENGES.find((c) => c.id === this.activeChallengeId) ?? SPECIAL_CHALLENGES[0]
    );
  }

  startGame(overrideBoosters?: ActiveBoosters, overrideChallengeId?: string) {
    this.tutorialMode = false;
    this.clearEntities();
    this.particles.clear();
    this.keysHeld.clear();

    if (overrideBoosters) this.pendingBoosters = { ...overrideBoosters };
    if (overrideChallengeId) this.activeChallengeId = overrideChallengeId;
    this.runBoosters = { ...this.pendingBoosters };

    const challenge = this.getActiveChallengeDef();
    if (this.mode === 'special' && challenge.id === 'sc_9' && this.mapId !== 'lava') {
      this.mapId = 'lava';
      this.rebuildArena('lava');
    }

    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingYaw = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0.8;
    this.hitFlashTimer = 0;
    this.hurtAnimTimer = 0;
    this.fellOff = false;
    this.walkBurnAccum = 0;
    this.sprintBurnAccum = 0;

    const baseStartWeight =
      this.mode === 'special' && challenge.startWeightOverride
        ? challenge.startWeightOverride
        : GAME_CONSTANTS.START_WEIGHT;
    const petBuffs = getPetGameplayBuffs(this.petId);
    const startWeight =
      baseStartWeight + (this.runBoosters.startWeight15 ? 15 : 0) + petBuffs.bonusStartWeightKg;

    this.weight = startWeight;
    this.maxWeight = startWeight;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.elapsedTime = 0;
    this.junkEaten = 0;
    this.burgersEaten = 0;
    this.hitsTaken = 0;
    this.coinsEarned = 0;
    this.noHitTimer = 0;
    this.maxNoHitStreak = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.slowMoRecordTimer = 0;
    this.powerUpTimers = {};

    // Sahurnya passive energy shield
    const passives = getEffectiveFighterPassives(this.characterId, this.isPassiveUnlocked());
    this.sahurnyaShieldActive = passives.autoShieldCooldownSec > 0;
    this.sahurnyaShieldCooldown = 0;

    // Debuffs reset
    this.activeDebuff = null;
    this.debuffAlertType = null;
    this.debuffAlertTimer = 0;
    this.debuffWindX = 0;
    this.debuffWindZ = 0;
    this.debuffSpawnTimer = computeDebuffInterval(this.weight);
    this.energyWaveQueue = 0;
    this.energyWaveSpawnCd = 0;

    // Special Challenge counters reset
    this.dashUsedCount = 0;
    this.idleTimer = 0;
    this.wasIdleTooLong = false;
    this.goldBonusesCollected = 0;
    this.heavyHoldTimer = 0;
    this.heavyHoldBest = 0;
    this.recentEatTimestamps = [];
    this.maxWindowEatCount = 0;
    this.shockwavesSurvived = 0;
    this.waveJumpsCount = 0;
    this.weightLostFromVeggies = 0;
    this.heavyEmotesUsed = 0;
    this.nonHighCalEaten = false;
    this.bossShockwaveHitCount = 0;
    this.currentJunkStreak = 0;
    this.maxJunkStreak = 0;

    this.junkSpawnTimer = 0.4;
    this.veggieSpawnTimer = 1.6;
    this.powerUpSpawnTimer = 7.5;
    this.coinSpawnTimer = 6;
    this.trailEmitAccum = 0;
    this.bossTimer = computeBossSpawnInterval(0, this.weight);
    this.bossesSurvived = 0;
    this.carryingBomb = false;
    this.bombSpawnTimer = 2.5;
    this.poisonChain = 0;
    this.cleanseStreak = 0;
    this.megaColaSpawnTimer = GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC;
    this.rimCollapseTier = 0;
    this.rimWarningTimer = 0;
    this.rimCooldownTimer = 0;
    this.platformOffsetX = 0;
    this.platformOffsetZ = 0;
    this.windX = 0;
    this.windZ = 0;
    this.windTimer = 5;
    this.currentPlatformRadius = MAPS[this.mapId].baseRadius;
    this.mapEventTimer = computeMapEventInterval();
    this.activeMapEvent = null;
    this.mapEventWindX = 0;
    this.mapEventWindZ = 0;
    this.ghostSpookTimer = 0;
    this.caramelSlowActive = false;
    this.petX = -1.25;
    this.petZ = -0.35;
    if (this.arena) {
      this.arena.setDualPlatformMode(false, 1, 0);
      this.arena.setRimCollapseState(false, 0, 0);
      this.arena.platformGroup.scale.set(1, 1, 1);
      this.arena.platformGroup.position.set(0, 0, 0);
      this.arena.iceOverlay.visible = false;
      this.arena.halfIceOverlay.visible = false;
    }

    this.quipText = null;
    this.lastQuipElapsed = -999;
    this.popups = [];
    this.callbacks.onBossTagUpdate?.(null);
    this.setPodiumVisible(false);
    AudioEngine.stopDanceTrack(false);
    this.playerRig?.setEndAnimShowcase(null);
    this.playerRig?.applyWeight(this.weight);
    this.playerRig?.setHitFlash(false);
    this.playerRig?.setGravityAuraVisible(false);
    this.playerRig?.setPoisonAuraVisible(false);
    this.playerRig?.setCarryBombVisible(false);
    this.playerRig?.setShieldVisible(this.sahurnyaShieldActive, this.sahurnyaShieldActive ? 'sahurnya' : 'powerup');
    if (this.playerPetRig) {
      this.playerPetRig.root.visible = true;
      this.playerPetRig.root.position.set(this.petX, 0, this.petZ);
    }

    this.spawnJunkFood();
    this.spawnJunkFood();

    this.setState('playing');
    AudioEngine.unlock();
    AudioEngine.startMusic(this.mapId);
    this.emitHud();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.keysHeld.clear();
    this.setState('paused');
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.keysHeld.clear();
    this.lastTime = performance.now();
    this.setState('playing');
  }

  startTutorial() {
    this.clearEntities();
    this.particles.clear();
    this.keysHeld.clear();

    if (this.mapId !== 'kitchen') {
      this.mapId = 'kitchen';
      this.rebuildArena('kitchen');
    }

    this.tutorialMode = true;
    this.tutorialStep = 1;
    this.tutorialDistanceMoved = 0;
    this.tutorialJumped = false;
    this.tutorialDashed = false;
    this.tutorialFoodEaten = 0;
    this.tutorialWatermelonsHit = 0;
    this.tutorialCleansed = false;
    this.tutorialShockwaveDodged = false;
    this.tutorialChestCollected = false;
    this.tutorialStepCooldown = 0;
    this.tutorialSpawnTimer = 0;
    this.mode = 'endless';

    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingYaw = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0.5;
    this.hitFlashTimer = 0;
    this.hurtAnimTimer = 0;
    this.fellOff = false;

    this.weight = 75;
    this.maxWeight = 75;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.elapsedTime = 0;
    this.junkEaten = 0;
    this.burgersEaten = 0;
    this.hitsTaken = 0;
    this.coinsEarned = 0;
    this.noHitTimer = 0;
    this.maxNoHitStreak = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.slowMoRecordTimer = 0;
    this.powerUpTimers = {};
    this.sahurnyaShieldActive = false;
    this.sahurnyaShieldCooldown = 0;
    this.activeDebuff = null;
    this.debuffAlertType = null;
    this.debuffAlertTimer = 0;
    this.debuffWindX = 0;
    this.debuffWindZ = 0;
    this.bossTimer = 99999;
    this.bossesSurvived = 0;
    this.carryingBomb = false;
    this.poisonChain = 0;
    this.cleanseStreak = 0;
    this.rimCollapseTier = 0;
    this.rimWarningTimer = 0;
    this.rimCooldownTimer = 0;
    this.platformOffsetX = 0;
    this.platformOffsetZ = 0;
    this.windX = 0;
    this.windZ = 0;
    this.currentPlatformRadius = MAPS.kitchen.baseRadius;
    this.mapEventTimer = 99999;
    this.activeMapEvent = null;
    this.mapEventWindX = 0;
    this.mapEventWindZ = 0;
    this.ghostSpookTimer = 0;
    this.caramelSlowActive = false;
    this.petX = -1.25;
    this.petZ = -0.35;
    if (this.arena) {
      this.arena.setDualPlatformMode(false, 1, 0);
      this.arena.setRimCollapseState(false, 0, 0);
      this.arena.platformGroup.scale.set(1, 1, 1);
      this.arena.platformGroup.position.set(0, 0, 0);
      this.arena.iceOverlay.visible = false;
      this.arena.halfIceOverlay.visible = false;
    }

    this.quipText = null;
    this.popups = [];
    this.callbacks.onBossTagUpdate?.(null);
    this.setPodiumVisible(false);
    AudioEngine.stopDanceTrack(false);
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.setEndAnimShowcase(null);
      this.playerRig.applyWeight(this.weight);
      this.playerRig.setHitFlash(false);
      this.playerRig.setGravityAuraVisible(false);
      this.playerRig.setPoisonAuraVisible(false);
      this.playerRig.setCarryBombVisible(false);
      this.playerRig.setShieldVisible(false);
    }
    if (this.playerPetRig) {
      this.playerPetRig.root.visible = true;
      this.playerPetRig.root.position.set(this.petX, 0, this.petZ);
    }

    this.setState('playing');
    AudioEngine.unlock();
    AudioEngine.startMusic('kitchen');
    this.emitHud();
  }

  returnToLobby() {
    this.tutorialMode = false;
    this.clearEntities();
    this.particles.clear();
    this.keysHeld.clear();
    this.setPodiumVisible(false);
    this.applyArenaAtmosphere(this.mapId);
    AudioEngine.stopDanceTrack(false);
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.petX = -1.25;
    this.petZ = -0.35;
    if (this.arena) {
      this.arena.setDualPlatformMode(false, 1, 0);
      this.arena.setRimCollapseState(false, 0, 0);
      this.arena.platformGroup.scale.set(1, 1, 1);
      this.arena.platformGroup.position.set(0, 0, 0);
      this.arena.iceOverlay.visible = false;
      this.arena.halfIceOverlay.visible = false;
    }
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(0, 0, 0);
      this.playerRig.setEndAnimShowcase(null);
      const titleSkin = SKINS.find((s) => s.id === this.skinId);
      this.playerRig.applyWeight(titleSkin?.characterId === 'svyatik' ? 48 : 78);
      this.playerRig.setShieldVisible(false);
      this.playerRig.setGravityAuraVisible(false);
      this.playerRig.setPoisonAuraVisible(false);
      this.playerRig.setCarryBombVisible(false);
      this.playerRig.setHitFlash(false);
    }
    if (this.playerPetRig) {
      this.playerPetRig.root.visible = true;
      this.playerPetRig.root.position.set(this.petX, 0, this.petZ);
    }
    this.callbacks.onBossTagUpdate?.(null);
    this.lobbyYaw = 0;
    this.setState('title');
    AudioEngine.setMusicTheme('lobby');
  }

  private setState(next: GameState) {
    this.state = next;
    document.body.dataset.state = next;
    if (next !== 'title') {
      this.callbacks.onMainLobbyTagUpdate?.(null);
    }
    this.callbacks.onStateChange(next);
  }

  private clearEntities() {
    for (const j of this.junkItems) {
      this.scene.remove(j.group);
      disposeObjectTree(j.group);
    }
    for (const p of this.powerUpItems) {
      this.scene.remove(p.group);
      disposeObjectTree(p.group);
    }
    for (const c of this.coinItems) {
      this.scene.remove(c.group);
      disposeObjectTree(c.group);
    }
    for (const mc of this.megaColaItems) {
      this.scene.remove(mc.group);
      disposeObjectTree(mc.group);
    }
    for (const bb of this.burgerBombs) {
      this.scene.remove(bb.group);
      disposeObjectTree(bb.group);
    }
    for (const bc of this.bossChests) {
      this.scene.remove(bc.group);
      disposeObjectTree(bc.group);
    }
    for (const pr of this.projectiles) {
      this.scene.remove(pr.group);
      this.scene.remove(pr.telegraphRing);
      disposeObjectTree(pr.group);
      disposeObjectTree(pr.telegraphRing);
    }
    if (this.activeBoss) {
      this.scene.remove(this.activeBoss.mesh);
      disposeObjectTree(this.activeBoss.mesh);
      this.activeBoss = null;
    }
    this.clearShockwaves();
    this.clearEnergyWaves();
    this.clearWindStreaks();
    this.clearMapEventHazards();
    if (this.arena) {
      this.arena.setRimCollapseState(false, 0, 0);
      this.arena.iceOverlay.visible = false;
      this.arena.halfIceOverlay.visible = false;
    }
    this.playerRig?.setGravityAuraVisible(false);
    this.playerRig?.setPoisonAuraVisible(false);
    this.playerRig?.setCarryBombVisible(false);
    this.resetSkinAbilities(true);
    this.carryingBomb = false;
    this.poisonChain = 0;
    this.cleanseStreak = 0;
    this.rimCollapseTier = 0;
    this.rimWarningTimer = 0;
    this.junkItems = [];
    this.powerUpItems = [];
    this.coinItems = [];
    this.megaColaItems = [];
    this.burgerBombs = [];
    this.bossChests = [];
    this.projectiles = [];
    this.callbacks.onBossTagUpdate?.(null);
  }

  private clearShockwaves() {
    for (const w of this.shockwaves) {
      this.scene.remove(w.group);
      w.ringMesh.geometry.dispose();
      (w.ringMesh.material as THREE.Material).dispose();
      w.glowMesh.geometry.dispose();
      (w.glowMesh.material as THREE.Material).dispose();
    }
    this.shockwaves = [];
  }

  private clearEnergyWaves() {
    for (const w of this.energyWaves) {
      this.scene.remove(w.group);
      w.ringMesh.geometry.dispose();
      (w.ringMesh.material as THREE.Material).dispose();
      w.glowMesh.geometry.dispose();
      (w.glowMesh.material as THREE.Material).dispose();
    }
    this.energyWaves = [];
  }

  private clearWindStreaks() {
    for (const ws of this.windStreakMeshes) {
      this.scene.remove(ws.mesh);
      ws.mesh.geometry.dispose();
      (ws.mesh.material as THREE.Material).dispose();
    }
    this.windStreakMeshes = [];
  }

  captureScreenshotDataUrl(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        this.frameId = requestAnimationFrame((now) => this.tick(now));
      });
    } else {
      this.frameId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.syncTimeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.syncTimeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.syncTimeoutId = window.setTimeout(cb, 80);
      }
    };
    this.syncTimeoutId = window.setTimeout(poll, 5);
  }

  private tick(now: number) {
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedClock += dt;

    // Animate background arena props
    if (this.arena) {
      for (const fn of this.arena.animatedProps) fn(this.elapsedClock, dt);
    }

    if (this.state === 'title') {
      this.updateLobby(dt);
    } else if (this.state === 'playing') {
      this.updatePlaying(dt);
    } else if (this.state === 'podium') {
      this.updateSoloPodium(dt);
    } else if (this.state === 'gameover') {
      this.particles.update(dt);
      this.playerRig?.animate('idle', dt, this.elapsedClock, 0);
    } else if (this.state === 'online_lobby') {
      this.updateOnlineLobby(dt);
    } else if (this.state === 'online_playing') {
      this.updateOnlinePlaying(dt);
    } else if (this.state === 'online_podium') {
      this.updateOnlinePodium(dt);
    } else if (this.state === 'online_results') {
      this.particles.update(dt);
      this.updateOnlineResults(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private updateLobby(dt: number) {
    const isEmoting = Boolean(this.playerRig?.isPlayingEmote());

    const isWide = this.camera.aspect >= 1.15;
    // When Shop/Fighters modal is open on wide screens, shift camera right so character stands visibly on the left
    const targetCamX = this.previewSpinMode ? (isWide ? 1.95 : 0) : 0;
    const targetCamY = this.previewSpinMode ? 1.95 : 1.92;
    const targetCamZ = this.previewSpinMode ? (isWide ? 4.55 : 4.2) : 4.15;
    const lookX = this.previewSpinMode ? (isWide ? 2.08 : 0) : 0;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 8, dt);
    this.camera.lookAt(lookX, 1.08, 0);

    const effectiveYaw = isEmoting
      ? Math.atan2(this.camera.position.x, this.camera.position.z)
      : this.lobbyYaw;

    if (this.playerRig) {
      this.playerRig.root.position.set(0, 0, 0);
      this.playerRig.root.rotation.y = effectiveYaw;
      if (this.previewWalkMode && !isEmoting) {
        this.playerRig.animate('run', dt, this.elapsedClock, 0.95);
        this.trailEmitAccum += dt;
        if (this.trailEmitAccum >= 0.11) {
          this.trailEmitAccum = 0;
          this.particles.emitTrailStep(this.trailId, 0, 0, 0);
        }
      } else {
        this.playerRig.animate('idle', dt, this.elapsedClock, 0);
      }
    }
    if (this.playerPetRig) {
      const sideX = Math.cos(effectiveYaw) * -1.15 - Math.sin(effectiveYaw) * 0.35;
      const sideZ = -Math.sin(effectiveYaw) * -1.15 + Math.cos(effectiveYaw) * 0.35;
      this.playerPetRig.root.position.set(sideX, 0, sideZ);
      this.playerPetRig.root.rotation.y = effectiveYaw;
      this.playerPetRig.animate(this.elapsedClock, dt);
    }
    this.particles.update(dt);

    this.mainLobbyTagAccum += dt;
    if (this.mainLobbyTagAccum >= 0.05) {
      this.mainLobbyTagAccum = 0;
      this.emitMainLobbyTag();
    }
  }

  private updatePlaying(dt: number) {
    // Hitstop pauses simulation physics briefly on heavy impact while keeping camera shake & flash alive
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      this.updateCamera(dt);
      this.particles.update(dt);
      return;
    }

    const timeScale = this.slowMoRecordTimer > 0 ? 0.55 : 1;
    if (this.slowMoRecordTimer > 0) this.slowMoRecordTimer -= dt;
    const simDt = dt * timeScale;

    this.elapsedTime += simDt;
    this.noHitTimer += simDt;
    this.maxNoHitStreak = Math.max(this.maxNoHitStreak, this.noHitTimer);

    if (this.invulnTimer > 0) this.invulnTimer -= simDt;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) this.playerRig?.setHitFlash(false);
    }
    if (this.hurtAnimTimer > 0) this.hurtAnimTimer -= simDt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - simDt);
    if (this.jumpBufferedTimer > 0) this.jumpBufferedTimer -= simDt;
    if (this.dashBufferedTimer > 0) this.dashBufferedTimer -= simDt;

    if (this.comboTimer > 0) {
      this.comboTimer -= simDt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Powerup timers & Sahurnya auto-shield recharge
    for (const key of POWERUPS) {
      const val = this.powerUpTimers[key];
      if (val && val > 0) {
        this.powerUpTimers[key] = Math.max(0, val - simDt);
        if (this.powerUpTimers[key] === 0) delete this.powerUpTimers[key];
      }
    }
    const passives = getEffectiveFighterPassives(this.characterId, this.isPassiveUnlocked());
    if (passives.autoShieldCooldownSec > 0 && !this.sahurnyaShieldActive) {
      this.sahurnyaShieldCooldown = Math.max(0, this.sahurnyaShieldCooldown - simDt);
      if (this.sahurnyaShieldCooldown <= 0) {
        this.sahurnyaShieldActive = true;
        AudioEngine.playPowerUp();
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 14, 0x2dd4bf, 6, 0.9);
      }
    }

    if (this.powerUpTimers.shield) {
      this.playerRig?.setShieldVisible(true, 'powerup');
    } else if (this.sahurnyaShieldActive) {
      this.playerRig?.setShieldVisible(true, 'sahurnya');
    } else {
      this.playerRig?.setShieldVisible(false);
    }

    if (this.quipTimer > 0) {
      this.quipTimer -= dt;
      if (this.quipTimer <= 0) this.quipText = null;
    }

    this.updateSkinAbilities(simDt);

    // Special challenge live timers
    if (this.weight >= 100) {
      this.heavyHoldTimer += simDt;
      this.heavyHoldBest = Math.max(this.heavyHoldBest, this.heavyHoldTimer);
    } else {
      this.heavyHoldTimer = 0;
    }

    // Random Debuffs, Map Interactive Events & Map mechanics
    if (!this.tutorialMode) {
      this.updateDebuffs(simDt);
      this.updateMapEvents(simDt);
      this.updateMapMechanics(simDt);
    } else {
      this.currentPlatformRadius = MAPS.kitchen.baseRadius;
    }

    // Player movement & physics
    this.updatePlayerPhysics(simDt);

    if (this.tutorialMode) {
      // Safe training arena guardrails: prevent falling off or starving below 45kg
      this.fellOff = false;
      if (this.weight < 45) {
        this.weight = 45;
        this.playerRig?.applyWeight(this.weight);
      }
      const distFromCenter = Math.hypot(this.px, this.pz);
      if (distFromCenter > this.currentPlatformRadius - 0.35 || this.py < -2.2) {
        this.px = 0;
        this.py = 0.6;
        this.pz = 0;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        this.grounded = false;
        this.spawnPopup('SAFE ZONE!', '#38bdf8', 0, 2.0, 0);
      }
      this.updateTutorialStage(simDt);
      this.updateJunkItems(simDt);
      this.updateMegaColaItems(simDt);
      this.updateBurgerBombs(simDt);
      this.updateBossChests(simDt);
      this.updateProjectiles(simDt);
      this.updateTutorialBoss(simDt);
      this.updateShockwaves(simDt, true);
      this.updateEnergyWaves(simDt);
    } else {
      // Spawners & entities
      this.updateSpawners(simDt);
      this.updateJunkItems(simDt);
      this.updateCoinItems(simDt);
      this.updateMegaColaItems(simDt);
      this.updatePowerUps(simDt);
      this.updateBurgerBombs(simDt);
      this.updateBossChests(simDt);
      this.updateProjectiles(simDt);
      this.updateBossWave(simDt);
      this.updateShockwaves(simDt, true);
      this.updateEnergyWaves(simDt);
    }

    this.particles.update(simDt);
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.updateCamera(dt);
    this.updatePopups(dt);
    this.emitSoloBossTag();

    if (!this.tutorialMode) {
      // Check mode victory / defeat
      const specialStatus = this.mode === 'special' ? this.evaluateSpecialChallengeStatus() : null;
      const outcome = checkModeOutcome({
        mode: this.mode,
        weight: this.weight,
        elapsedTime: this.elapsedTime,
        fellOff: this.fellOff,
        specialCompleted: specialStatus?.completed ?? false,
        specialFailed: specialStatus?.failed ?? false,
      });
      if (outcome.ended && outcome.reason) {
        this.finishRun(outcome.victory, outcome.reason);
        return;
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateMapMechanics(dt: number) {
    const map = MAPS[this.mapId];
    const isOnlineDual = this.state === 'online_playing' && this.onlineIsDualPlatform;
    let radius = isOnlineDual
      ? map.baseRadius * this.onlinePlatformScale
      : computeEffectivePlatformRadius(this.mapId, this.elapsedTime);

    // Endless Gradual Outer Rim Collapse (weight >= 300kg or elapsed >= 120s)
    if (this.state === 'playing' && this.mode === 'endless') {
      if (this.rimCooldownTimer > 0) {
        this.rimCooldownTimer = Math.max(0, this.rimCooldownTimer - dt);
      }
      if (this.rimWarningTimer > 0) {
        this.rimWarningTimer = Math.max(0, this.rimWarningTimer - dt);
        if (this.rimWarningTimer <= 0) {
          this.rimCollapseTier += 1;
          this.rimCooldownTimer = 32;
          AudioEngine.playGeyserErupt();
          this.spawnPopup('RIM COLLAPSED!', '#ef4444', this.platformOffsetX, 2.5, this.platformOffsetZ);
        }
      } else if (
        this.rimCollapseTier < 3 &&
        this.rimCooldownTimer <= 0 &&
        (this.weight >= GAME_CONSTANTS.RIM_COLLAPSE_WEIGHT_THRESHOLD ||
          this.elapsedTime >= GAME_CONSTANTS.RIM_COLLAPSE_TIME_THRESHOLD)
      ) {
        this.rimWarningTimer = GAME_CONSTANTS.RIM_COLLAPSE_WARNING_SEC;
        AudioEngine.playAlarm();
      }
      if (this.rimCollapseTier > 0) {
        radius = Math.max(map.baseRadius * 0.56, radius - this.rimCollapseTier * 1.45);
      }
    }

    this.currentPlatformRadius = radius;

    if (this.arena && !isOnlineDual) {
      this.arena.setRimCollapseState(
        this.rimWarningTimer > 0,
        this.rimCollapseTier,
        this.elapsedClock,
      );
      if (map.mechanic === 'shrinking' || this.rimCollapseTier > 0) {
        const ratio = this.currentPlatformRadius / map.baseRadius;
        this.arena.platformGroup.scale.set(ratio, 1, ratio);
      }
      if (map.mechanic === 'moving') {
        const nextX = Math.sin(this.elapsedTime * 0.65) * 2.6;
        const nextZ = Math.cos(this.elapsedTime * 0.45) * 1.8;
        const dx = nextX - this.platformOffsetX;
        const dz = nextZ - this.platformOffsetZ;
        this.platformOffsetX = nextX;
        this.platformOffsetZ = nextZ;
        this.arena.platformGroup.position.set(nextX, 0, nextZ);
        if (this.grounded) {
          this.px += dx;
          this.pz += dz;
        }
      }
    }

    if (map.mechanic === 'wind') {
      this.windTimer -= dt;
      if (this.windTimer <= 0) {
        this.windTimer = 5.5 + Math.random() * 3.5;
        const angle = Math.random() * Math.PI * 2;
        const strength = 2.6 + Math.random() * 1.8;
        this.windX = Math.cos(angle) * strength;
        this.windZ = Math.sin(angle) * strength;
      }
    } else {
      this.windX = 0;
      this.windZ = 0;
    }
  }

  private updateDebuffs(dt: number) {
    if (this.debuffAlertTimer > 0) {
      this.debuffAlertTimer -= dt;
      if (this.debuffAlertTimer <= 0) this.debuffAlertType = null;
    }

    if (!this.activeDebuff) {
      this.debuffSpawnTimer -= dt;
      if (this.debuffSpawnTimer <= 0) {
        const type = DEBUFF_ORDER[Math.floor(Math.random() * DEBUFF_ORDER.length)];
        const duration =
          type === 'wind' || type === 'ice'
            ? 12 + Math.random() * 3
            : 10 + Math.random() * 2;
        this.activeDebuff = { type, remainingSec: duration, durationSec: duration };
        this.debuffAlertType = type;
        this.debuffAlertTimer = 3.2;
        this.debuffSpawnTimer = computeDebuffInterval(this.weight);
        AudioEngine.playAlarm();

        if (type === 'wind') {
          const ang = Math.random() * Math.PI * 2;
          this.debuffWindX = Math.cos(ang) * 6.5;
          this.debuffWindZ = Math.sin(ang) * 6.5;
          this.spawnWindStreaks(ang);
        } else if (type === 'energy_waves') {
          this.energyWaveQueue = 4;
          this.energyWaveSpawnCd = 0.4;
        } else if (type === 'ice') {
          if (this.arena) this.arena.iceOverlay.visible = true;
        } else if (type === 'heavy_gravity') {
          this.playerRig?.setGravityAuraVisible(true);
        }
      }
      return;
    }

    this.activeDebuff.remainingSec -= dt;

    if (this.activeDebuff.type === 'wind') {
      this.updateWindStreaks(dt);
    } else if (this.activeDebuff.type === 'energy_waves' && this.energyWaveQueue > 0) {
      this.energyWaveSpawnCd -= dt;
      if (this.energyWaveSpawnCd <= 0) {
        this.energyWaveQueue -= 1;
        this.energyWaveSpawnCd = 2.0;
        this.spawnDebuffEnergyWave(this.platformOffsetX, this.platformOffsetZ);
      }
    }

    if (this.activeDebuff.remainingSec <= 0) {
      const endedType = this.activeDebuff.type;
      this.activeDebuff = null;
      if (endedType === 'wind') {
        this.debuffWindX = 0;
        this.debuffWindZ = 0;
        this.clearWindStreaks();
      } else if (endedType === 'ice') {
        if (this.arena) this.arena.iceOverlay.visible = false;
      } else if (endedType === 'heavy_gravity') {
        this.playerRig?.setGravityAuraVisible(false);
      }
    }
  }

  private spawnWindStreaks(angle: number) {
    this.clearWindStreaks();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    for (let i = 0; i < 16; i++) {
      const geo = new THREE.BoxGeometry(2.6, 0.04, 0.06);
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.rotation.y = -angle;
      this.scene.add(mesh);
      this.windStreakMeshes.push({
        mesh,
        offset: (i / 16) * 24 - 12,
        lane: (Math.random() - 0.5) * 18,
        y: 0.7 + Math.random() * 2.4,
      });
    }
    mat.dispose();
  }

  private updateWindStreaks(dt: number) {
    const len = Math.hypot(this.debuffWindX, this.debuffWindZ) || 1;
    const dx = this.debuffWindX / len;
    const dz = this.debuffWindZ / len;
    const px = -dz;
    const pz = dx;
    for (const ws of this.windStreakMeshes) {
      ws.offset += dt * 20;
      if (ws.offset > 13) ws.offset = -13;
      ws.mesh.position.set(
        this.platformOffsetX + dx * ws.offset + px * ws.lane,
        ws.y,
        this.platformOffsetZ + dz * ws.offset + pz * ws.lane,
      );
    }
  }

  private spawnDebuffEnergyWave(ox: number, oz: number) {
    const group = new THREE.Group();
    group.position.set(ox, 0.14, oz);

    const outerGeo = new THREE.RingGeometry(0.75, 1.0, 52);
    outerGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    const coreGeo = new THREE.RingGeometry(0.88, 0.96, 52);
    coreGeo.rotateX(-Math.PI / 2);
    const glowMesh = new THREE.Mesh(
      coreGeo,
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glowMesh.position.y = 0.02;

    group.add(ringMesh, glowMesh);
    group.scale.set(0.7, 1, 0.7);
    this.scene.add(group);

    this.energyWaves.push({
      group,
      ringMesh,
      glowMesh,
      ox,
      oz,
      radius: 0.7,
      maxRadius: this.currentPlatformRadius + 2.5,
      hitPlayer: false,
    });
  }

  private updateEnergyWaves(dt: number) {
    const passives = getEffectiveFighterPassives(this.characterId, this.isPassiveUnlocked());
    for (let i = this.energyWaves.length - 1; i >= 0; i--) {
      const w = this.energyWaves[i];
      const prevRadius = w.radius;
      w.radius += dt * 9.5;
      const progress = w.radius / w.maxRadius;

      w.group.scale.set(w.radius, 1, w.radius);
      const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
      (w.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * alpha;
      (w.glowMesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * alpha;

      if (!w.hitPlayer) {
        const dist = Math.hypot(this.px - w.ox, this.pz - w.oz);
        if (w.radius >= dist - 0.5 && prevRadius <= dist + 0.6) {
          w.hitPlayer = true;
          // Player can jump cleanly over the floor ring (py >= 0.85) or dash through
          if (this.py >= 0.85) {
            this.waveJumpsCount += 1;
            if (this.tutorialMode && this.tutorialStep === 4) {
              this.tutorialShockwaveDodged = true;
              AudioEngine.playCombo(3);
              this.spawnPopup('NICE JUMP!', '#22d3ee', this.px, 2.2, this.pz);
            }
          } else if (this.dashTimer > 0) {
            if (this.tutorialMode && this.tutorialStep === 4) {
              this.tutorialShockwaveDodged = true;
              AudioEngine.playCombo(3);
              this.spawnPopup('NICE DASH!', '#22d3ee', this.px, 2.2, this.pz);
            }
          } else if (this.invulnTimer <= 0 && !this.isBobGodInvuln()) {
            if (this.powerUpTimers.shield) {
              delete this.powerUpTimers.shield;
              AudioEngine.playShieldAbsorb();
              this.particles.emitBurst(this.px, this.py + 1, this.pz, 14, 0x38bdf8, 8, 1);
              this.spawnPopup('BLOCK!', '#38bdf8', this.px, 2, this.pz);
            } else if (this.sahurnyaShieldActive) {
              this.consumeSahurnyaShield();
            } else {
              const dmg = this.tutorialMode ? 0 : 12;
              this.weight = clampWeight(this.weight - dmg);
              this.weightLostFromVeggies += dmg;
              this.playerRig?.applyWeight(this.weight);
              if (!this.tutorialMode) {
                this.hitsTaken += 1;
                this.noHitTimer = 0;
                this.currentJunkStreak = 0;
              }
              this.invulnTimer = 0.5;
              this.hitFlashTimer = 0.08;
              this.playerRig?.setHitFlash(true);
              this.playerRig?.setExpression('hurt', 0.8);
              const nx = dist > 0.01 ? (this.px - w.ox) / dist : 0;
              const nz = dist > 0.01 ? (this.pz - w.oz) / dist : 1;
              this.vx += nx * 7.2 * passives.shockwavePushMult;
              this.vz += nz * 7.2 * passives.shockwavePushMult;
              this.vy = Math.max(this.vy, 3.6);
              this.grounded = false;
              this.trauma = Math.min(1, this.trauma + 0.4);
              AudioEngine.playHit();
              this.particles.emitBurst(this.px, this.py + 0.6, this.pz, 16, 0x22d3ee, 8, 1);
              this.spawnPopup(this.tutorialMode ? 'JUMP / DASH!' : '-12kg!', '#22d3ee', this.px, 2.0, this.pz);
            }
          }
        } else if (w.radius > dist + 0.9) {
          w.hitPlayer = true;
        }
      }

      if (w.radius >= w.maxRadius) {
        this.scene.remove(w.group);
        w.ringMesh.geometry.dispose();
        (w.ringMesh.material as THREE.Material).dispose();
        w.glowMesh.geometry.dispose();
        (w.glowMesh.material as THREE.Material).dispose();
        this.energyWaves.splice(i, 1);
      }
    }
  }

  private consumeSahurnyaShield() {
    this.sahurnyaShieldActive = false;
    this.sahurnyaShieldCooldown = GAME_CONSTANTS.SAHURNYA_SHIELD_COOLDOWN_SEC;
    this.invulnTimer = 0.6;
    AudioEngine.playShieldAbsorb();
    this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 18, 0x2dd4bf, 8, 1.1);
    this.spawnPopup('SHIELD!', '#2dd4bf', this.px, 2.1, this.pz);
  }

  private updatePlayerPhysics(
    dt: number,
    options?: { isOnline?: boolean; cameraSideSign?: 1 | -1 },
  ) {
    const isOnline = Boolean(options?.isOnline);
    const cameraSideSign = options?.cameraSideSign ?? 1;
    const selfEntry = isOnline && this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
    const activeRig = isOnline ? selfEntry?.rig ?? null : this.playerRig;
    const activePetRig = isOnline ? selfEntry?.petRig ?? null : this.playerPetRig;
    const activeChar = isOnline ? (selfEntry?.data.characterId ?? this.characterId) : this.characterId;
    const activePassiveOn = isOnline
      ? Boolean(selfEntry?.data.passiveUnlocked)
      : this.isPassiveUnlocked();
    const activeTrailId = isOnline ? (selfEntry?.data.trailId ?? this.trailId) : this.trailId;

    const stats = computePlayerStats(this.weight, activeChar, activePassiveOn);
    const passives = getEffectiveFighterPassives(activeChar, activePassiveOn);
    const map = MAPS[this.mapId];
    const challenge = !isOnline && this.mode === 'special' ? this.getActiveChallengeDef() : null;
    const heavyGrav = this.activeDebuff?.type === 'heavy_gravity';
    const zeroGrav =
      this.activeMapEvent?.id === 'space_zero_g' && this.activeMapEvent.phase === 'active';
    const halfIceActive =
      this.activeMapEvent?.id === 'ice_half_freeze' &&
      this.activeMapEvent.phase === 'active' &&
      (this.px - this.platformOffsetX) * this.mapEventFrozenSide >= 0;
    const isIce = this.activeDebuff?.type === 'ice' || halfIceActive;

    const bobGodInvuln = this.isBobGodInvuln();
    const demonBatsActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'kiro_demon_bats';
    if (!demonBatsActive) {
      this.demonBatFlightActive = false;
    }
    const effectiveMoveSpeed =
      stats.moveSpeed *
      (heavyGrav && !bobGodInvuln ? 0.68 : 1) *
      (this.caramelSlowActive && !bobGodInvuln ? 0.5 : 1) *
      (this.demonBatFlightActive ? 1.2 : 1);
    const effectiveJumpForce =
      stats.jumpForce * (heavyGrav && !bobGodInvuln ? 0.72 : 1) * (zeroGrav ? 1.28 : 1);

    const isEmoting = Boolean(activeRig?.isPlayingEmote());

    // Input direction (supports custom e.code keybindings + arrow fallbacks)
    let ix = this.joystick.x;
    let iz = this.joystick.y;
    const kb = this.keybindings;
    if (this.keysHeld.has(kb.moveLeft) || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has(kb.moveRight) || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has(kb.moveForward) || this.keysHeld.has('ArrowUp')) iz -= 1;
    if (this.keysHeld.has(kb.moveBackward) || this.keysHeld.has('ArrowDown')) iz += 1;

    if (isEmoting) {
      ix = 0;
      iz = 0;
    } else {
      if (isOnline && cameraSideSign === -1) {
        ix = -ix;
        iz = -iz;
      }
      if (challenge?.invertedControls || (!bobGodInvuln && this.ghostSpookTimer > 0)) {
        ix = -ix;
        iz = -iz;
      }
    }

    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }

    const dashHeld =
      !isEmoting &&
      (this.keysHeld.has(kb.dash) ||
        this.keysHeld.has('ShiftRight') ||
        this.keysHeld.has('KeyE'));
    const isMovingInput = len > 0.1;
    const sprinting = dashHeld && isMovingInput && this.dashTimer <= 0;
    const walking = !dashHeld && isMovingInput && this.dashTimer <= 0;
    const sprintMult = sprinting ? 1.28 : 1;
    const movementSafeMin = this.tutorialMode ? 45 : GAME_CONSTANTS.MOVEMENT_SAFE_MIN_WEIGHT;

    if (sprinting) {
      this.walkBurnAccum = 0;
      this.sprintBurnAccum += dt;
      if (this.sprintBurnAccum >= GAME_CONSTANTS.MOVEMENT_SPRINT_INTERVAL_SEC) {
        this.sprintBurnAccum -= GAME_CONSTANTS.MOVEMENT_SPRINT_INTERVAL_SEC;
        const sprintBurn = applyMovementWeightLoss(
          this.weight,
          GAME_CONSTANTS.MOVEMENT_TICK_COST_KG,
          movementSafeMin,
        );
        if (sprintBurn.delta > 0) {
          this.weight = sprintBurn.nextWeight;
          activeRig?.applyWeight(this.weight);
          this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 5, 0xbae6fd, 3.2, 0.65);
          this.emitHud();
          if (isOnline) this.onlineLastSyncDirty = true;
        }
      }
    } else if (walking) {
      this.sprintBurnAccum = 0;
      this.walkBurnAccum += dt;
      if (this.walkBurnAccum >= GAME_CONSTANTS.MOVEMENT_WALK_INTERVAL_SEC) {
        this.walkBurnAccum -= GAME_CONSTANTS.MOVEMENT_WALK_INTERVAL_SEC;
        const walkBurn = applyMovementWeightLoss(
          this.weight,
          GAME_CONSTANTS.MOVEMENT_TICK_COST_KG,
          movementSafeMin,
        );
        if (walkBurn.delta > 0) {
          this.weight = walkBurn.nextWeight;
          activeRig?.applyWeight(this.weight);
          this.emitHud();
          if (isOnline) this.onlineLastSyncDirty = true;
        }
      }
    } else if (!isMovingInput) {
      this.walkBurnAccum = 0;
      this.sprintBurnAccum = 0;
    }

    // Track continuous movement for sc_7
    if (!isOnline && this.elapsedTime > 1.5) {
      if (len < 0.1 && Math.hypot(this.vx, this.vz) < 1.2) {
        this.idleTimer += dt;
        if (this.idleTimer > 1.05) this.wasIdleTooLong = true;
      } else {
        this.idleTimer = 0;
      }
    }

    // Dash trigger
    if (!isEmoting && this.dashBufferedTimer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBufferedTimer = 0;
      this.dashUsedCount += 1;
      if (this.tutorialMode) this.tutorialDashed = true;
      this.dashTimer = GAME_CONSTANTS.DASH_DURATION;
      this.dashCooldown = GAME_CONSTANTS.DASH_COOLDOWN;
      if (len > 0.1) {
        this.dashDirX = ix;
        this.dashDirZ = iz;
      } else {
        this.dashDirX = Math.sin(this.facingYaw);
        this.dashDirZ = Math.cos(this.facingYaw);
      }
      AudioEngine.playDash();
      this.particles.emitBurst(this.px, this.py + 0.7, this.pz, 10, 0x38bdf8, 6, 0.9);
      const dashBurn = applyMovementWeightLoss(
        this.weight,
        GAME_CONSTANTS.MOVEMENT_DASH_COST_KG,
        movementSafeMin,
      );
      if (dashBurn.delta > 0) {
        this.weight = dashBurn.nextWeight;
        activeRig?.applyWeight(this.weight);
        const lostDisplay = Math.max(1, Math.round(dashBurn.delta));
        this.spawnPopup(
          `-${lostDisplay} ${TRANSLATIONS[this.lang].hud.kg}`,
          '#f87171',
          this.px,
          2.2,
          this.pz,
        );
        this.particles.emitBurst(this.px, this.py + 0.85, this.pz, 10, 0xe2e8f0, 4.5, 0.85);
        this.emitHud();
      }
      this.showCharacterQuip('dash');
      if (activeRig) {
        activeRig.bodyPivot.scale.set(0.85, 0.9, 1.25);
      }
      if (isOnline) this.onlineLastSyncDirty = true;
    }

    // Movement acceleration (ice debuff / half-ice makes floor super slippery; Lesik resists wind 35% better)
    if (isEmoting) {
      this.vx = THREE.MathUtils.damp(this.vx, 0, 18, dt);
      this.vz = THREE.MathUtils.damp(this.vz, 0, 18, dt);
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * GAME_CONSTANTS.DASH_SPEED;
      this.vz = this.dashDirZ * GAME_CONSTANTS.DASH_SPEED;
    } else {
      const accel = isIce ? 2.3 : map.mechanic === 'slippery' ? 5.5 : 15;
      const windMult = bobGodInvuln ? 0 : passives.knockbackTakenMult;
      const totalWindX =
        (this.windX * 0.45 + this.debuffWindX + this.mapEventWindX) * windMult;
      const totalWindZ =
        (this.windZ * 0.45 + this.debuffWindZ + this.mapEventWindZ) * windMult;
      const targetVx = ix * effectiveMoveSpeed * sprintMult + totalWindX;
      const targetVz = iz * effectiveMoveSpeed * sprintMult + totalWindZ;
      this.vx = THREE.MathUtils.damp(this.vx, targetVx, accel, dt);
      this.vz = THREE.MathUtils.damp(this.vz, targetVz, accel, dt);
    }

    if (isEmoting) {
      this.facingYaw = Math.atan2(this.camera.position.x - this.px, this.camera.position.z - this.pz);
    } else if (len > 0.1) {
      const targetYaw = Math.atan2(ix, iz);
      // Shortest-angle lerp
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 14);
    }

    // Coyote time, jump & Kiro Demon double-jump bat flight
    if (this.grounded) this.coyoteTimer = 0.1;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (!isEmoting && this.jumpBufferedTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.jumpBufferedTimer = 0;
        this.coyoteTimer = 0;
        this.grounded = false;
        this.vy = effectiveJumpForce;
        if (this.tutorialMode) this.tutorialJumped = true;
        if (!isOnline && this.mode === 'endless') {
          const nextW = clampWeight(this.weight - GAME_CONSTANTS.ENDLESS_JUMP_COST);
          this.weight = Math.max(movementSafeMin, nextW);
          activeRig?.applyWeight(this.weight);
        }
        AudioEngine.playJump(this.weight);
        if (activeRig) {
          activeRig.bodyPivot.scale.set(0.84, 1.22, 0.84);
        }
        if (isOnline) this.onlineLastSyncDirty = true;
      } else if (!this.grounded && demonBatsActive && !this.demonBatFlightActive) {
        this.jumpBufferedTimer = 0;
        this.demonBatFlightActive = true;
        this.vy = Math.max(this.vy, 6.4);
        AudioEngine.playJump(this.weight);
        this.particles.emitBurst(this.px, this.py + 1.1, this.pz, 14, 0xf97316, 6.5, 0.95);
        this.spawnPopup('🦇 FLIGHT!', '#f97316', this.px, 2.3, this.pz);
        if (isOnline) this.onlineLastSyncDirty = true;
      }
    }

    const baseGrav =
      map.mechanic === 'low_gravity'
        ? GAME_CONSTANTS.BASE_GRAVITY * 0.56
        : GAME_CONSTANTS.BASE_GRAVITY;
    let gravity = heavyGrav ? baseGrav * 1.45 : baseGrav;
    if (zeroGrav) gravity *= 0.45;

    if (this.demonBatFlightActive && demonBatsActive) {
      const holdingJump = this.keysHeld.has(kb.jump) || this.keysHeld.has('KeyK');
      const desiredVy = holdingJump ? (this.py < 4.5 ? 3.8 : 0.2) : -1.15;
      this.vy = THREE.MathUtils.damp(this.vy, desiredVy, 8.5, dt);
    } else {
      this.vy -= gravity * dt;
    }
    this.px += this.vx * dt;
    this.py += this.vy * dt;
    this.pz += this.vz * dt;
    if (this.demonBatFlightActive && demonBatsActive) {
      // Soft outer flight force-field barrier (+5.5 beyond platform edge, y <= 13 ceiling);
      // platform rim itself remains open so unwinged falls or knockbacks still drop off honestly.
      const maxFlightRadius = this.currentPlatformRadius + 5.5;
      const relX = this.px - this.platformOffsetX;
      const relZ = this.pz - this.platformOffsetZ;
      const radialDist = Math.hypot(relX, relZ);
      const softZoneStart = maxFlightRadius - 0.9;
      let touchedBarrier = false;

      if (radialDist > 1e-4) {
        const nx = relX / radialDist;
        const nz = relZ / radialDist;
        const vRad = this.vx * nx + this.vz * nz;
        if (radialDist > softZoneStart && vRad > 0) {
          const softT = Math.min(1, (radialDist - softZoneStart) / 0.9);
          const dampAmt = Math.min(1, softT * 10 * dt);
          this.vx -= nx * vRad * dampAmt;
          this.vz -= nz * vRad * dampAmt;
        }
        if (radialDist >= maxFlightRadius) {
          this.px = this.platformOffsetX + nx * maxFlightRadius;
          this.pz = this.platformOffsetZ + nz * maxFlightRadius;
          const postVRad = this.vx * nx + this.vz * nz;
          if (postVRad > 0) {
            this.vx -= nx * postVRad;
            this.vz -= nz * postVRad;
          }
          this.vx -= nx * 1.4;
          this.vz -= nz * 1.4;
          touchedBarrier = true;
        }
      }

      if (this.py > 13) {
        this.py = 13;
        if (this.vy > 0) this.vy = 0;
        touchedBarrier = true;
      }

      if (touchedBarrier) {
        this.demonFlightBarrierFlash = 1;
        if (this.demonFlightBarrierSparkCd <= 0) {
          this.demonFlightBarrierSparkCd = 0.22;
          this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 10, 0xd946ef, 5.5, 0.75);
        }
      }
    }
    if (this.tutorialMode && len > 0.05) {
      this.tutorialDistanceMoved += Math.hypot(this.vx, this.vz) * dt;
    }

    // Platform grounding check
    const distFromCenter = Math.hypot(
      this.px - this.platformOffsetX,
      this.pz - this.platformOffsetZ,
    );
    const onPlatform = distFromCenter <= this.currentPlatformRadius + 0.35;

    if (onPlatform && this.py <= 0 && this.vy <= 0 && this.py >= -1.6) {
      if (!this.grounded && this.vy < -5) {
        if (activeRig) activeRig.bodyPivot.scale.set(1.2, 0.78, 1.2);
      }
      this.py = 0;
      this.vy = 0;
      this.grounded = true;
      this.demonBatFlightActive = false;
    } else if (!onPlatform || this.py > 0.05) {
      this.grounded = false;
    }

    if (this.py < -6.5) {
      this.fellOff = true;
    }

    if (activeRig) {
      activeRig.root.position.set(this.px, this.py, this.pz);
      activeRig.root.rotation.y = this.facingYaw;
      activeRig.shadowDisc.visible = onPlatform && this.py >= 0;
      activeRig.shadowDisc.position.y = -this.py + 0.02;

      const horizSpeed = Math.hypot(this.vx, this.vz);
      if (this.grounded && horizSpeed > 1.2) {
        this.trailEmitAccum += dt;
        if (this.trailEmitAccum >= 0.095) {
          this.trailEmitAccum = 0;
          this.particles.emitTrailStep(activeTrailId, this.px, this.py, this.pz);
        }
      }
      let animState: 'idle' | 'run' | 'jump' | 'hurt' | 'fall' = 'idle';
      if (this.py < -0.5) animState = 'fall';
      else if (this.hurtAnimTimer > 0) animState = 'hurt';
      else if (!this.grounded) animState = 'jump';
      else if (horizSpeed > 0.8) animState = 'run';

      activeRig.setExpression(
        this.dashTimer > 0 || sprinting
          ? 'sprint'
          : animState === 'hurt'
            ? 'hurt'
            : animState === 'jump'
              ? 'jump'
              : 'idle',
      );
      activeRig.animate(
        animState,
        dt,
        this.elapsedClock,
        Math.min(1.4, horizSpeed / Math.max(1, effectiveMoveSpeed)),
      );
    }

    if (!isOnline && activePetRig) {
      const targetPetX = this.px - Math.sin(this.facingYaw) * 1.1 - Math.cos(this.facingYaw) * 0.95;
      const targetPetZ = this.pz - Math.cos(this.facingYaw) * 1.1 + Math.sin(this.facingYaw) * 0.95;
      this.petX = THREE.MathUtils.damp(this.petX, targetPetX, 6.5, dt);
      this.petZ = THREE.MathUtils.damp(this.petZ, targetPetZ, 6.5, dt);
      activePetRig.root.position.set(this.petX, Math.max(-0.4, this.py * 0.65), this.petZ);
      activePetRig.root.rotation.y = this.facingYaw;
      activePetRig.animate(this.elapsedClock, dt);
    } else if (isOnline && selfEntry?.petRig && selfEntry.rig.root.visible) {
      const targetPetX = this.px - Math.sin(this.facingYaw) * 1.05 - Math.cos(this.facingYaw) * 0.9;
      const targetPetZ = this.pz - Math.cos(this.facingYaw) * 1.05 + Math.sin(this.facingYaw) * 0.9;
      selfEntry.petX = THREE.MathUtils.damp(selfEntry.petX, targetPetX, 7, dt);
      selfEntry.petZ = THREE.MathUtils.damp(selfEntry.petZ, targetPetZ, 7, dt);
      selfEntry.petRig.root.position.set(selfEntry.petX, Math.max(-0.4, this.py * 0.65), selfEntry.petZ);
      selfEntry.petRig.root.rotation.y = this.facingYaw;
      selfEntry.petRig.animate(this.elapsedClock, dt);
    }
  }

  private updateSpawners(dt: number) {
    const diff = computeDifficultyFactor(this.elapsedTime, this.mode, this.weight);
    const challenge = this.mode === 'special' ? this.getActiveChallengeDef() : null;
    const veggieRain = this.activeDebuff?.type === 'veggie_rain';

    this.junkSpawnTimer -= dt;
    const maxJunk = 7;
    if (this.junkSpawnTimer <= 0 && this.junkItems.length < maxJunk) {
      const baseJunkCd = Math.max(0.85, 1.85 / Math.sqrt(diff));
      this.junkSpawnTimer = challenge?.fastFoodSpeed ? baseJunkCd * 0.78 : baseJunkCd;
      this.spawnJunkFood();
    }

    // Healthy food projectile spawner (2x faster during Veggie Rain debuff; blocked by Solar Flash!)
    this.veggieSpawnTimer -= dt;
    if (this.veggieSpawnTimer <= 0 && this.noVeggieSpawnTimer <= 0) {
      let nextCd = Math.max(0.28, 1.5 / diff);
      if (veggieRain) nextCd *= 0.5;
      if (challenge?.fastFoodSpeed) nextCd *= 0.78;
      this.veggieSpawnTimer = Math.max(0.22, nextCd);

      const burstCount =
        diff > 2.2 && Math.random() < 0.42
          ? 3
          : diff > 1.35 && Math.random() < 0.32
            ? 2
            : 1;
      for (let i = 0; i < burstCount; i++) {
        this.spawnVeggieProjectile((i - (burstCount - 1) / 2) * 0.25);
      }
    }

    // Power-up spawner
    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0 && this.powerUpItems.length < 2) {
      this.powerUpSpawnTimer = 11 + Math.random() * 6;
      this.spawnPowerUp();
    }

    // Rare spinning Golden Coin spawner
    this.coinSpawnTimer -= dt;
    if (this.coinSpawnTimer <= 0 && this.coinItems.length < 2) {
      this.coinSpawnTimer = 9 + Math.random() * 5;
      this.spawnCoinItem();
    }

    // Rare glowing Mega-Cola spawner (cleanses poison combo in all modes)
    if (
      this.state === 'online_playing' ||
      this.mode === 'endless' ||
      this.mode === 'special'
    ) {
      this.megaColaSpawnTimer -= dt;
      if (this.megaColaSpawnTimer <= 0 && this.megaColaItems.length < 1) {
        this.megaColaSpawnTimer = GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC;
        this.spawnMegaColaItem();
      }
    }
  }

  private pickWeighted<T extends { spawnWeight: number }>(list: T[]): T {
    const total = list.reduce((s, item) => s + item.spawnWeight, 0);
    let r = Math.random() * total;
    for (const item of list) {
      r -= item.spawnWeight;
      if (r <= 0) return item;
    }
    return list[0];
  }

  private spawnJunkFood() {
    const def = this.pickWeighted(JUNK_FOODS);
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, this.currentPlatformRadius - 1.8);
    const x = this.platformOffsetX + Math.cos(angle) * rad;
    const z = this.platformOffsetZ + Math.sin(angle) * rad;

    const group = new THREE.Group();
    const mesh = buildJunkFoodMesh(def.id);
    const shadow = createContactShadow(0.55);
    group.add(mesh, shadow);
    group.position.set(x, 0.15, z);
    this.scene.add(group);
    this.junkItems.push({ group, def, x, z, age: 0, collected: false });
  }

  private spawnPowerUp() {
    const type = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, this.currentPlatformRadius - 2.2);
    const x = this.platformOffsetX + Math.cos(angle) * rad;
    const z = this.platformOffsetZ + Math.sin(angle) * rad;
    const group = buildPowerUpMesh(type);
    group.add(createContactShadow(0.55));
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.powerUpItems.push({ group, type, x, z, age: 0 });
  }

  private spawnCoinItem() {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, this.currentPlatformRadius - 2.2);
    const x = this.platformOffsetX + Math.cos(angle) * rad;
    const z = this.platformOffsetZ + Math.sin(angle) * rad;
    const amount =
      ARENA_COIN_RANGE.min +
      Math.floor(Math.random() * (ARENA_COIN_RANGE.max - ARENA_COIN_RANGE.min + 1));

    const group = new THREE.Group();
    group.add(buildGoldenCoinMesh(), createContactShadow(0.45));
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.coinItems.push({ group, x, z, amount, age: 0 });
  }

  private spawnVeggieProjectile(angleOffset = 0, customOrigin?: { x: number; y: number; z: number; isBoss?: boolean }) {
    const def = this.pickWeighted(HEALTHY_FOODS);
    const diff = computeDifficultyFactor(this.elapsedTime, this.mode, this.weight);
    const challenge = this.mode === 'special' ? this.getActiveChallengeDef() : null;
    const speed = def.speed * (0.85 + diff * 0.16) * (challenge?.fastFoodSpeed ? 1.35 : 1);

    let sx = 0;
    let sy = 1.1;
    let sz = 0;
    if (customOrigin) {
      sx = customOrigin.x;
      sy = customOrigin.y;
      sz = customOrigin.z;
    } else {
      const spawnAngle = Math.random() * Math.PI * 2;
      const dist = this.currentPlatformRadius + 9;
      sx = this.platformOffsetX + Math.cos(spawnAngle) * dist;
      sz = this.platformOffsetZ + Math.sin(spawnAngle) * dist;
    }

    const dx = this.px - sx;
    const dz = this.pz - sz;
    const baseAngle = Math.atan2(dz, dx) + angleOffset;
    const dirX = Math.cos(baseAngle);
    const dirZ = Math.sin(baseAngle);

    let vx = dirX * speed;
    let vz = dirZ * speed;
    let vy = 0;
    if (def.policy === 'lob') {
      const flightTime = Math.hypot(dx, dz) / speed;
      vy = 0.5 * 14 * Math.min(1.6, flightTime);
    }

    const group = buildHealthyFoodMesh(def.id);
    group.position.set(sx, sy, sz);
    this.scene.add(group);

    // Telegraph danger ring on platform floor along target path
    const ringGeo = new THREE.RingGeometry(def.radius * 0.7, def.radius * 1.1, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
    telegraphRing.position.set(this.px, 0.04, this.pz);
    this.scene.add(telegraphRing);

    this.projectiles.push({
      group,
      telegraphRing,
      def,
      x: sx,
      y: sy,
      z: sz,
      vx,
      vy,
      vz,
      age: 0,
      maxAge: 4.5,
      baseDirX: dirX,
      baseDirZ: dirZ,
      isBossShot: Boolean(customOrigin?.isBoss),
    });
  }

  private updateJunkItems(dt: number) {
    const passiveOn = this.isPassiveUnlocked();
    const passives = getEffectiveFighterPassives(this.characterId, passiveOn);
    const activeSkinId = this.getActiveSkinId();
    const darkMagnetActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'bob_darklord_magnet';
    const alienSlimeActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'kiwi_alien_slime';
    const alienPassiveActive = activeSkinId === 'svyatik_alien';
    const magnetRadius = Math.max(
      darkMagnetActive ? 38 : 0,
      alienSlimeActive ? 14.5 : 0,
      this.powerUpTimers.magnet ? 8.5 : 0,
      passives.passiveMagnetRadius,
      alienPassiveActive ? 5.2 : 0,
    );
    const magnetPullSpeed = Math.max(
      darkMagnetActive ? 16.5 : 0,
      alienSlimeActive ? 13.5 : 0,
      this.powerUpTimers.magnet ? 9.5 : 0,
      passives.passiveMagnetRadius > 0 ? 5.2 : 0,
      alienPassiveActive ? 6.2 : 0,
    );
    const stats = computePlayerStats(this.weight, this.characterId, passiveOn);
    const pickupDist = 0.95 + (stats.bellyScale - 0.8) * 0.35;

    for (let i = this.junkItems.length - 1; i >= 0; i--) {
      const item = this.junkItems[i];
      if (item.collected) continue;
      item.age += dt;
      item.group.children[0].rotation.y += dt * 2.2;

      if (item.fallY !== undefined && item.fallY > 0.15) {
        item.fallY = Math.max(0.15, item.fallY - (item.fallSpeed ?? 8.5) * dt);
        item.group.position.set(item.x, item.fallY, item.z);
        if (item.fallY <= 0.15) {
          item.fallY = undefined;
          this.particles.emitBurst(item.x, 0.35, item.z, 8, 0xfacc15, 4.5, 0.65);
        }
      } else {
        item.group.children[0].position.y = Math.sin(item.age * 4) * 0.12;
      }

      if (magnetRadius > 0) {
        const mdx = this.px - item.x;
        const mdz = this.pz - item.z;
        const mdist = Math.hypot(mdx, mdz);
        if (mdist < magnetRadius && mdist > 0.1) {
          item.x += (mdx / mdist) * dt * magnetPullSpeed;
          item.z += (mdz / mdist) * dt * magnetPullSpeed;
          item.group.position.set(item.x, item.fallY ?? 0.15, item.z);
        }
      }

      if (Math.hypot(this.mapEventWindX, this.mapEventWindZ) > 0.5) {
        item.x += this.mapEventWindX * 0.42 * dt;
        item.z += this.mapEventWindZ * 0.42 * dt;
        item.group.position.set(item.x, item.fallY ?? 0.15, item.z);
        if (
          Math.hypot(item.x - this.platformOffsetX, item.z - this.platformOffsetZ) >
          this.currentPlatformRadius + 0.6
        ) {
          item.collected = true;
          this.scene.remove(item.group);
          disposeObjectTree(item.group);
          this.junkItems.splice(i, 1);
          continue;
        }
      }

      const d = Math.hypot(item.x - this.px, item.z - this.pz);
      const yReady = item.fallY === undefined || item.fallY <= 2.3;
      if (yReady && d <= pickupDist + item.def.radius * 0.45 && Math.abs(this.py) < 1.8) {
        item.collected = true;
        this.collectJunk(item);
        this.scene.remove(item.group);
        disposeObjectTree(item.group);
        this.junkItems.splice(i, 1);
        continue;
      }

      if (item.age > 14) {
        item.collected = true;
        this.scene.remove(item.group);
        disposeObjectTree(item.group);
        this.junkItems.splice(i, 1);
      }
    }
  }

  private collectJunk(item: JunkItem) {
    const isGolden = item.def.id === 'golden_burger' || Boolean(item.isBobGodDrop);
    const isRareOrGold = isGolden || item.def.id === 'pizza' || item.def.id === 'cake';
    const passives = getEffectiveFighterPassives(this.characterId, this.isPassiveUnlocked());
    const rareMult = isRareOrGold ? passives.rareFoodBonusMult : 1;

    const slimeActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'kiwi_alien_slime';
    const slimeMult = slimeActive ? rollAlienSlimeMultiplier() : 1;
    const demonBatsActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'kiro_demon_bats';
    const demonMult = demonBatsActive ? rollDemonBatsMultiplier() : 1;
    const godWeightMult = item.weightMult ?? 1;
    const godCoinMult = item.coinMult ?? 1;
    const petBuffs = getPetGameplayBuffs(this.petId);
    const petWeightMult =
      petBuffs.fastFoodWeightMult * (isGolden ? petBuffs.rareGoldenFoodWeightMult : 1);
    const gainedWeight =
      Math.round(
        item.def.weightGain * rareMult * slimeMult * demonMult * petWeightMult * godWeightMult * 10,
      ) / 10;
    const gainedCoins = Math.round(item.def.coins * rareMult * petBuffs.coinMult * godCoinMult);

    this.weight = clampWeight(this.weight + gainedWeight);
    this.maxWeight = Math.max(this.maxWeight, this.weight);
    const activeRig =
      this.state === 'online_playing'
        ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
        : this.playerRig;
    activeRig?.applyWeight(this.weight);

    const dict = TRANSLATIONS[this.lang];
    const popupWord = isGolden
      ? dict.comicPopups.golden
      : dict.comicPopups.yum[Math.floor(Math.random() * dict.comicPopups.yum.length)];
    const slimeTag = slimeActive ? ` (x${slimeMult}!)` : '';
    const slimeColor = slimeMult >= 10 ? '#00ff88' : slimeMult >= 5 ? '#22d3ee' : '#4ade80';
    const demonTag = demonBatsActive ? ` (🦇 x${demonMult}!)` : '';
    if (slimeActive && slimeMult >= 5) {
      this.particles.emitBurst(
        item.x,
        1.0,
        item.z,
        slimeMult === 10 ? 34 : 20,
        slimeMult === 10 ? 0x00ff88 : 0x4ade80,
        slimeMult === 10 ? 10.5 : 7.5,
        1.35,
      );
      if (slimeMult === 10) {
        AudioEngine.playCombo(10);
      }
    }
    if (!isGolden && slimeActive) {
      const prefix = slimeMult === 10 ? '⚡ ULTRA x10! ' : '';
      this.spawnPopup(`${prefix}${popupWord} +${gainedWeight}kg${slimeTag}`, slimeColor, item.x, 1.75, item.z);
    } else if (!isGolden && demonBatsActive) {
      this.spawnPopup(
        `${popupWord} +${gainedWeight}kg${demonTag}`,
        demonMult >= 5 ? '#fbbf24' : '#f97316',
        item.x,
        1.7,
        item.z,
      );
    }

    this.combo += 1;
    this.comboTimer = GAME_CONSTANTS.COMBO_WINDOW;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    const pts = computeJunkReward(
      item.def.basePoints,
      this.weight,
      this.combo,
      Boolean(this.powerUpTimers.double),
      petBuffs.scoreMult,
    );
    this.score += pts;
    this.coinsEarned += gainedCoins;
    this.junkEaten += 1;
    if (item.def.id === 'burger' || isGolden) this.burgersEaten += 1;
    if (this.state === 'online_playing') this.onlineLastSyncDirty = true;

    // Progressive poison cleanse in all modes (Solo, 1v1–4v4, Ranked, Tutorial): 2 fast-foods reset chain multiplier, 3rd clears poison debuff
    if (this.poisonChain > 0) {
      this.cleanseStreak += 1;
      if (this.cleanseStreak === 2 && this.poisonChain > 1) {
        this.poisonChain = 1;
        this.spawnPopup('CHAIN RESET!', '#38bdf8', item.x, 2.1, item.z);
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
      } else if (this.cleanseStreak >= GAME_CONSTANTS.CLEANSE_STREAK_TARGET) {
        this.poisonChain = 0;
        this.cleanseStreak = 0;
        activeRig?.setPoisonAuraVisible(false);
        AudioEngine.playColaCleanse();
        this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 22, 0x22d3ee, 8, 1.15);
        this.spawnPopup('CLEANSED!', '#22d3ee', item.x, 2.2, item.z);
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
        if (this.tutorialMode && this.tutorialStep === 3 && this.tutorialWatermelonsHit >= 2) {
          this.tutorialCleansed = true;
        }
      }
    }
    if (this.tutorialMode && this.tutorialStep === 2) {
      this.tutorialFoodEaten += 1;
    }

    // Special challenge tracking
    this.currentJunkStreak += 1;
    this.maxJunkStreak = Math.max(this.maxJunkStreak, this.currentJunkStreak);
    if (isGolden) this.goldBonusesCollected += 1;
    if (!HIGH_CAL_JUNK_IDS.has(item.def.id)) this.nonHighCalEaten = true;

    this.recentEatTimestamps.push(this.elapsedTime);
    while (this.recentEatTimestamps.length > 0 && this.elapsedTime - this.recentEatTimestamps[0] > 30) {
      this.recentEatTimestamps.shift();
    }
    this.maxWindowEatCount = Math.max(this.maxWindowEatCount, this.recentEatTimestamps.length);

    AudioEngine.playPickup(isGolden);
    if (this.combo >= 3) AudioEngine.playCombo(this.combo);

    this.particles.emitBurst(
      item.x,
      0.8,
      item.z,
      isGolden ? 24 : 12,
      isGolden ? 0xfacc15 : 0xf97316,
      isGolden ? 9 : 6,
      1,
    );

    if (activeRig) {
      activeRig.bodyPivot.scale.set(1.16, 0.88, 1.16);
      activeRig.setExpression('eat', 0.5);
    }

    if (isGolden) {
      this.slowMoRecordTimer = 0.7;
      const multSuffix = slimeActive ? slimeTag : demonBatsActive ? demonTag : '';
      const goldColor = slimeActive ? slimeColor : demonBatsActive ? '#f97316' : '#facc15';
      this.spawnPopup(
        multSuffix ? `${dict.comicPopups.golden} +${gainedWeight}kg${multSuffix}` : dict.comicPopups.golden,
        goldColor,
        item.x,
        1.8,
        item.z,
      );
    } else if (!slimeActive && !demonBatsActive) {
      const yums = dict.comicPopups.yum;
      const word = yums[Math.floor(Math.random() * yums.length)];
      this.spawnPopup(`${word} +${gainedWeight}kg`, '#fde047', item.x, 1.5, item.z);
    }

    if (Math.random() < 0.42 || isGolden) {
      this.showCharacterQuip('pickup');
    }
  }

  private spawnMegaColaItem() {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, this.currentPlatformRadius - 2.4);
    const x = this.platformOffsetX + Math.cos(angle) * rad;
    const z = this.platformOffsetZ + Math.sin(angle) * rad;
    const group = new THREE.Group();
    group.add(buildMegaColaMesh(), createContactShadow(0.6));
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.megaColaItems.push({ group, x, z, age: 0 });
  }

  private updateMegaColaItems(dt: number) {
    const activeRig =
      this.state === 'online_playing'
        ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
        : this.playerRig;
    for (let i = this.megaColaItems.length - 1; i >= 0; i--) {
      const item = this.megaColaItems[i];
      item.age += dt;
      item.group.children[0].rotation.y += dt * 2.8;
      item.group.children[0].position.y = Math.sin(item.age * 4) * 0.14;
      const d = Math.hypot(item.x - this.px, item.z - this.pz);
      if (d < 1.35 && Math.abs(this.py) < 1.8) {
        this.poisonChain = 0;
        this.cleanseStreak = 0;
        activeRig?.setPoisonAuraVisible(false);
        AudioEngine.playColaCleanse();
        this.particles.emitBurst(item.x, 0.9, item.z, 24, 0x22d3ee, 8, 1.2);
        this.spawnPopup('MEGA COLA! CLEANSED', '#22d3ee', item.x, 2.0, item.z);
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
        if (this.tutorialMode && this.tutorialStep === 3 && this.tutorialWatermelonsHit >= 2) {
          this.tutorialCleansed = true;
        }
        this.scene.remove(item.group);
        disposeObjectTree(item.group);
        this.megaColaItems.splice(i, 1);
        continue;
      }
      if (item.age > 18) {
        this.scene.remove(item.group);
        disposeObjectTree(item.group);
        this.megaColaItems.splice(i, 1);
      }
    }
  }

  private spawnBurgerBombItem() {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, this.currentPlatformRadius - 2.4);
    const x = this.platformOffsetX + Math.cos(angle) * rad;
    const z = this.platformOffsetZ + Math.sin(angle) * rad;
    const group = new THREE.Group();
    group.add(buildBurgerBombMesh(), createContactShadow(0.6));
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.burgerBombs.push({ group, x, z, age: 0 });
  }

  private updateBurgerBombs(dt: number) {
    const activeRig =
      this.state === 'online_playing'
        ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
        : this.playerRig;
    for (let i = this.burgerBombs.length - 1; i >= 0; i--) {
      const b = this.burgerBombs[i];
      b.age += dt;
      b.group.children[0].rotation.y += dt * 3.1;
      b.group.children[0].position.y = Math.sin(b.age * 5) * 0.12;
      animateClassicBombFx(b.group.children[0], this.elapsedClock);
      const d = Math.hypot(b.x - this.px, b.z - this.pz);
      if (!this.carryingBomb && d < 1.4 && Math.abs(this.py) < 1.8) {
        this.carryingBomb = true;
        activeRig?.setCarryBombVisible(true);
        AudioEngine.playBombPickup();
        this.particles.emitBurst(b.x, 0.8, b.z, 18, 0xf97316, 7, 1.0);
        this.spawnPopup('💣 BOMB!', '#fb923c', b.x, 1.9, b.z);
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
        this.scene.remove(b.group);
        disposeObjectTree(b.group);
        this.burgerBombs.splice(i, 1);
        continue;
      }
      if (b.age > 18 || !this.activeBoss) {
        this.scene.remove(b.group);
        disposeObjectTree(b.group);
        this.burgerBombs.splice(i, 1);
      }
    }
  }

  private spawnBossChest(x: number, z: number) {
    const group = new THREE.Group();
    group.add(buildBossChestMesh(), createContactShadow(0.8));
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.bossChests.push({ group, x, z, age: 0 });
  }

  private updateBossChests(dt: number) {
    const activeRig =
      this.state === 'online_playing'
        ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
        : this.playerRig;
    for (let i = this.bossChests.length - 1; i >= 0; i--) {
      const c = this.bossChests[i];
      c.age += dt;
      c.group.children[0].rotation.y += dt * 1.8;
      c.group.children[0].position.y = Math.sin(c.age * 3.5) * 0.1;
      const d = Math.hypot(c.x - this.px, c.z - this.pz);
      if (d < 1.5 && Math.abs(this.py) < 1.9) {
        this.coinsEarned += GAME_CONSTANTS.BOSS_CHEST_COINS;
        this.weight = clampWeight(this.weight + GAME_CONSTANTS.BOSS_CHEST_WEIGHT);
        this.maxWeight = Math.max(this.maxWeight, this.weight);
        activeRig?.applyWeight(this.weight);
        AudioEngine.playChestPickup();
        this.particles.emitBurst(c.x, 0.9, c.z, 28, 0xfacc15, 9, 1.25);
        this.spawnPopup(
          `+${GAME_CONSTANTS.BOSS_CHEST_COINS}🪙 +${GAME_CONSTANTS.BOSS_CHEST_WEIGHT}kg!`,
          '#fde047',
          c.x,
          2.2,
          c.z,
        );
        if (this.tutorialMode && this.tutorialStep === 5) {
          this.tutorialChestCollected = true;
        }
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
        this.scene.remove(c.group);
        disposeObjectTree(c.group);
        this.bossChests.splice(i, 1);
        continue;
      }
      if (c.age > 24) {
        this.scene.remove(c.group);
        disposeObjectTree(c.group);
        this.bossChests.splice(i, 1);
      }
    }
  }

  private updatePowerUps(dt: number) {
    for (let i = this.powerUpItems.length - 1; i >= 0; i--) {
      const p = this.powerUpItems[i];
      p.age += dt;
      p.group.children[0].rotation.y += dt * 2.5;
      p.group.children[1].rotation.x += dt * 1.8;

      const d = Math.hypot(p.x - this.px, p.z - this.pz);
      if (d < 1.35 && Math.abs(this.py) < 1.8) {
        this.powerUpTimers[p.type] = p.type === 'shield' ? 8 : 7;
        AudioEngine.playPowerUp();
        this.particles.emitBurst(p.x, 0.9, p.z, 16, 0x38bdf8, 7, 1.1);
        const label = TRANSLATIONS[this.lang].hud.powerups[p.type];
        this.spawnPopup(label, '#38bdf8', p.x, 1.8, p.z);
        this.scene.remove(p.group);
        disposeObjectTree(p.group);
        this.powerUpItems.splice(i, 1);
        continue;
      }
      if (p.age > 15) {
        this.scene.remove(p.group);
        disposeObjectTree(p.group);
        this.powerUpItems.splice(i, 1);
      }
    }
  }

  private updateCoinItems(dt: number) {
    const passives = getEffectiveFighterPassives(this.characterId, this.isPassiveUnlocked());
    const magnetRadius = this.powerUpTimers.magnet
      ? 8.5
      : passives.passiveMagnetRadius;
    const magnetPullSpeed = this.powerUpTimers.magnet
      ? 9.5
      : 5.2;

    for (let i = this.coinItems.length - 1; i >= 0; i--) {
      const coin = this.coinItems[i];
      coin.age += dt;
      coin.group.children[0].rotation.y += dt * 3.4;
      coin.group.children[0].position.y = Math.sin(coin.age * 4.5) * 0.12;

      if (magnetRadius > 0) {
        const mdx = this.px - coin.x;
        const mdz = this.pz - coin.z;
        const mdist = Math.hypot(mdx, mdz);
        if (mdist < magnetRadius && mdist > 0.1) {
          coin.x += (mdx / mdist) * dt * magnetPullSpeed;
          coin.z += (mdz / mdist) * dt * magnetPullSpeed;
          coin.group.position.set(coin.x, 0, coin.z);
        }
      }

      const d = Math.hypot(coin.x - this.px, coin.z - this.pz);
      if (d < 1.25 && Math.abs(this.py) < 1.8) {
        const petBuffs = getPetGameplayBuffs(this.petId);
        const gained = Math.round(coin.amount * passives.rareFoodBonusMult * petBuffs.coinMult);
        this.coinsEarned += gained;
        this.goldBonusesCollected += 1;
        AudioEngine.playPickup(true);
        this.particles.emitBurst(coin.x, 0.8, coin.z, 16, 0xfacc15, 7, 1);
        this.spawnPopup(`+${gained} 🪙`, '#facc15', coin.x, 1.75, coin.z);
        this.scene.remove(coin.group);
        disposeObjectTree(coin.group);
        this.coinItems.splice(i, 1);
        continue;
      }

      if (coin.age > 14) {
        this.scene.remove(coin.group);
        disposeObjectTree(coin.group);
        this.coinItems.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number) {
    const slowMult = this.powerUpTimers.slowmo ? 0.45 : 1;
    const pdt = dt * slowMult;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += pdt;

      if (pr.def.policy === 'lob') {
        pr.vy -= 14 * pdt;
      } else if (pr.def.policy === 'curve') {
        const perpX = -pr.baseDirZ;
        const perpZ = pr.baseDirX;
        const sway = Math.cos(pr.age * 5.5) * 4.5;
        pr.x += perpX * sway * pdt;
        pr.z += perpZ * sway * pdt;
      }

      pr.x += pr.vx * pdt;
      pr.y += pr.vy * pdt;
      pr.z += pr.vz * pdt;

      if (pr.def.policy === 'lob' && pr.y < 0.35 && pr.vy < 0) {
        pr.y = 0.35;
        pr.vy = Math.abs(pr.vy) * 0.45;
      }

      pr.group.position.set(pr.x, pr.y, pr.z);
      pr.group.rotation.x += pdt * 6;
      pr.group.rotation.y += pdt * 4;
      pr.telegraphRing.position.set(pr.x, 0.04, pr.z);

      // Collision / Active Skin Ability defense checks
      const dist = Math.hypot(pr.x - this.px, pr.z - this.pz);
      const yDiff = Math.abs(pr.y - (this.py + 0.9));
      const hitRadius = pr.def.radius + 0.55;

      // Kiwi Sun Guardian: 50% chance to invert veggie/fruit into +kg bonus on entering solar rings; 50% passes normally
      if (
        this.skinAbilityActiveTimer > 0 &&
        this.skinAbilityActiveId === 'kiwi_sun_beams' &&
        dist <= 4.6 &&
        !pr.sunChecked
      ) {
        pr.sunChecked = true;
        if (Math.random() < 0.5) {
          const sunBonus = pr.def.weightLoss;
          this.weight = clampWeight(this.weight + sunBonus);
          this.maxWeight = Math.max(this.maxWeight, this.weight);
          this.getActiveRig()?.applyWeight(this.weight);
          AudioEngine.playPickup(true);
          this.particles.emitBurst(pr.x, pr.y, pr.z, 16, 0xfacc15, 7.5, 1.05);
          this.spawnPopup(`+${sunBonus}kg ☀️`, '#fde047', pr.x, 1.7, pr.z);
          if (this.state === 'online_playing') this.onlineLastSyncDirty = true;
          this.scene.remove(pr.group);
          this.scene.remove(pr.telegraphRing);
          disposeObjectTree(pr.group);
          disposeObjectTree(pr.telegraphRing);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      // Bob God divine golden aura: transmute approaching veggies & fruits mid-air into regular burgers!
      if (this.isBobGodInvuln() && dist <= 4.2 && yDiff <= 2.2) {
        const burgerDef = JUNK_FOODS.find((j) => j.id === 'burger') ?? JUNK_FOODS[0];
        const maxRad = Math.max(1.5, this.currentPlatformRadius - 0.6);
        const dc = Math.hypot(pr.x - this.platformOffsetX, pr.z - this.platformOffsetZ);
        let bx = pr.x;
        let bz = pr.z;
        if (dc > maxRad) {
          const s = maxRad / dc;
          bx = this.platformOffsetX + (bx - this.platformOffsetX) * s;
          bz = this.platformOffsetZ + (bz - this.platformOffsetZ) * s;
        }
        const dropY = Math.max(0.15, pr.y);
        const bGroup = new THREE.Group();
        bGroup.add(buildJunkFoodMesh(burgerDef.id), createContactShadow(0.48));
        bGroup.position.set(bx, dropY, bz);
        this.scene.add(bGroup);
        this.junkItems.push({
          group: bGroup,
          def: burgerDef,
          x: bx,
          z: bz,
          age: 0,
          collected: false,
          fallY: dropY > 0.25 ? dropY : undefined,
          fallSpeed: 6.5,
        });
        AudioEngine.playPickup(false);
        this.particles.emitBurst(pr.x, pr.y, pr.z, 14, 0xfef08a, 7, 0.95);
        this.spawnPopup('🍔✨', '#fde047', pr.x, Math.max(1.4, pr.y + 0.5), pr.z);
        this.scene.remove(pr.group);
        this.scene.remove(pr.telegraphRing);
        disposeObjectTree(pr.group);
        disposeObjectTree(pr.telegraphRing);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Miro Golem Dome & Kiro Emperor Barrier: deflect all veggies & fruits outward within 2.6m
      const barrierActive =
        this.skinAbilityActiveTimer > 0 &&
        (this.skinAbilityActiveId === 'miro_golem_dome' ||
          this.skinAbilityActiveId === 'kiro_emperor_feast');
      if (barrierActive && !pr.isDeflected && dist <= 2.6 && yDiff <= 1.8) {
        const isEmperor = this.skinAbilityActiveId === 'kiro_emperor_feast';
        const nx = dist > 0.01 ? (pr.x - this.px) / dist : 0;
        const nz = dist > 0.01 ? (pr.z - this.pz) / dist : 1;
        const spd = Math.max(8, Math.hypot(pr.vx, pr.vz));
        pr.vx = nx * spd * 1.35;
        pr.vz = nz * spd * 1.35;
        pr.vy = Math.max(pr.vy, 3.5);
        pr.isDeflected = true;
        if (isEmperor) {
          AudioEngine.playShieldAbsorb();
        }
        this.particles.emitBurst(pr.x, pr.y, pr.z, 10, isEmperor ? 0xfacc15 : 0xfbbf24, 6, 0.85);
        this.spawnPopup(isEmperor ? 'BARRIER! 👑' : 'BOUNCE!', isEmperor ? '#facc15' : '#fbbf24', pr.x, 1.5, pr.z);
        continue;
      }

      if (dist <= hitRadius && yDiff <= 1.25) {
        if (this.isBobGodInvuln()) {
          this.particles.emitBurst(pr.x, pr.y, pr.z, 12, 0xfef08a, 7, 0.9);
          this.scene.remove(pr.group);
          this.scene.remove(pr.telegraphRing);
          disposeObjectTree(pr.group);
          disposeObjectTree(pr.telegraphRing);
          this.projectiles.splice(i, 1);
          continue;
        }
        if (this.dashTimer <= 0 && this.invulnTimer <= 0) {
          // Oliver Samurai Ghost: 92% phase-through, only 8% chance to hit (rolled once per projectile)
          if (this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'oliver_samurai_ghost') {
            if (pr.ghostPassed) continue;
            if (Math.random() >= 0.08) {
              pr.ghostPassed = true;
              this.particles.emitBurst(pr.x, pr.y, pr.z, 8, 0x22d3ee, 5, 0.7);
              continue;
            }
          }
          this.handlePlayerHit(pr);
          this.scene.remove(pr.group);
          this.scene.remove(pr.telegraphRing);
          disposeObjectTree(pr.group);
          disposeObjectTree(pr.telegraphRing);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.age >= pr.maxAge || Math.hypot(pr.x, pr.z) > 32) {
        this.scene.remove(pr.group);
        this.scene.remove(pr.telegraphRing);
        disposeObjectTree(pr.group);
        disposeObjectTree(pr.telegraphRing);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private handlePlayerHit(pr: VeggieProjectile) {
    if (this.powerUpTimers.shield) {
      delete this.powerUpTimers.shield;
      this.invulnTimer = 0.5;
      AudioEngine.playShieldAbsorb();
      this.particles.emitBurst(this.px, this.py + 1, this.pz, 14, 0x38bdf8, 8, 1);
      this.spawnPopup('BLOCK!', '#38bdf8', this.px, 2, this.pz);
      return;
    }

    if (this.sahurnyaShieldActive) {
      this.consumeSahurnyaShield();
      return;
    }

    const activeRig =
      this.state === 'online_playing'
        ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
        : this.playerRig;
    const isOnline = this.state === 'online_playing';
    const titanActive =
      this.skinAbilityActiveTimer > 0 && this.skinAbilityActiveId === 'miro_titan_armor';

    let hitLoss = pr.def.weightLoss;
    if (!titanActive) {
      this.poisonChain += 1;
      this.cleanseStreak = 0;
      hitLoss = computeVeggieComboDamage(this.poisonChain, pr.def.weightLoss);
      if (this.poisonChain >= 2) {
        activeRig?.setPoisonAuraVisible(true);
      }
      if (this.tutorialMode && this.tutorialStep === 3) {
        this.tutorialWatermelonsHit += 1;
      }
    }
    if (titanActive) {
      hitLoss = Math.max(1, Math.round(hitLoss * 0.3));
    }
    const petBuffs = getPetGameplayBuffs(this.petId);
    if (petBuffs.weightLossMult !== 1) {
      hitLoss = Math.max(1, Math.round(hitLoss * petBuffs.weightLossMult));
    }

    const nextW = clampWeight(this.weight - hitLoss);
    this.weight = this.tutorialMode ? Math.max(45, nextW) : nextW;
    this.weightLostFromVeggies += hitLoss;
    activeRig?.applyWeight(this.weight);

    this.combo = 0;
    this.comboTimer = 0;
    if (!titanActive) {
      this.currentJunkStreak = 0;
    }
    this.hitsTaken += 1;
    this.noHitTimer = 0;
    this.invulnTimer = this.tutorialMode ? 0.3 : GAME_CONSTANTS.INVULN_AFTER_HIT;
    this.hitFlashTimer = 0.08;
    this.hurtAnimTimer = 0.35;
    this.hitstopTimer = 0.05;
    this.trauma = Math.min(1, this.trauma + 0.58);
    if (isOnline) this.onlineLastSyncDirty = true;

    const activeChar = isOnline
      ? (this.onlineSelfId ? (this.onlinePlayers.get(this.onlineSelfId)?.data.characterId ?? this.characterId) : this.characterId)
      : this.characterId;
    const activePass = isOnline
      ? Boolean(this.onlineSelfId && this.onlinePlayers.get(this.onlineSelfId)?.data.passiveUnlocked)
      : this.isPassiveUnlocked();

    const impulse = this.tutorialMode
      ? 2.6
      : computeKnockbackImpulse(pr.def.knockback, this.weight, activeChar, activePass);
    const kLen = Math.hypot(pr.vx, pr.vz) || 1;
    this.vx += (pr.vx / kLen) * impulse;
    this.vz += (pr.vz / kLen) * impulse;
    this.vy = Math.max(this.vy, this.tutorialMode ? 2.4 : 4.2);
    this.grounded = false;

    activeRig?.setHitFlash(true);
    activeRig?.setExpression('hurt', 0.8);
    AudioEngine.playHit();
    this.particles.emitBurst(pr.x, pr.y, pr.z, 18, 0x22c55e, 8, 1.1);

    const hits = TRANSLATIONS[this.lang].comicPopups.hit;
    const word = hits[Math.floor(Math.random() * hits.length)];
    const comboPrefix = !titanActive && this.poisonChain >= 2 ? `x${this.poisonChain} ` : '';
    this.spawnPopup(
      titanActive ? `🛡️ -${hitLoss}kg` : `${comboPrefix}${word} -${hitLoss}kg`,
      titanActive ? '#cbd5e1' : '#ef4444',
      this.px,
      2.0,
      this.pz,
    );
    this.showCharacterQuip('hit');
  }

  private spawnTutorialJunk(foodId: JunkFoodId, x: number, z: number) {
    const def = JUNK_FOODS.find((f) => f.id === foodId) ?? JUNK_FOODS[0];
    const group = new THREE.Group();
    group.add(buildJunkFoodMesh(def.id), createContactShadow(0.55));
    group.position.set(x, 0.15, z);
    this.scene.add(group);
    this.junkItems.push({ group, def, x, z, age: 0, collected: false });
  }

  private spawnTutorialWatermelon() {
    const def = HEALTHY_FOODS.find((f) => f.id === 'watermelon') ?? HEALTHY_FOODS[0];
    const angle = Math.atan2(this.pz, this.px) + (Math.random() - 0.5) * 0.4;
    const dist = 7.5;
    const sx = Math.max(-7.5, Math.min(7.5, this.px + Math.cos(angle) * dist));
    const sz = Math.max(-7.5, Math.min(7.5, this.pz + Math.sin(angle) * dist));
    const dx = this.px - sx;
    const dz = this.pz - sz;
    const len = Math.hypot(dx, dz) || 1;
    const dirX = dx / len;
    const dirZ = dz / len;
    const speed = 5.4;

    const group = buildHealthyFoodMesh(def.id);
    group.position.set(sx, 1.0, sz);
    this.scene.add(group);

    const ringGeo = new THREE.RingGeometry(def.radius * 0.7, def.radius * 1.1, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const telegraphRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    telegraphRing.position.set(this.px, 0.04, this.pz);
    this.scene.add(telegraphRing);

    this.projectiles.push({
      group,
      telegraphRing,
      def: { ...def, policy: 'direct' },
      x: sx,
      y: 1.0,
      z: sz,
      vx: dirX * speed,
      vy: 0,
      vz: dirZ * speed,
      age: 0,
      maxAge: 3.5,
      baseDirX: dirX,
      baseDirZ: dirZ,
      isBossShot: false,
    });
  }

  private updateTutorialStage(dt: number) {
    if (this.tutorialStepCooldown > 0) {
      this.tutorialStepCooldown = Math.max(0, this.tutorialStepCooldown - dt);
      return;
    }

    if (this.tutorialStep === 1) {
      if (this.tutorialDistanceMoved >= 2.2 && this.tutorialJumped && this.tutorialDashed) {
        this.tutorialStep = 2;
        this.tutorialFoodEaten = 0;
        AudioEngine.playCombo(3);
        this.spawnPopup('STEP 2!', '#fde047', this.px, 2.3, this.pz);
        const ringIds: JunkFoodId[] = ['burger', 'pizza', 'donut', 'fries'];
        ringIds.forEach((id, idx) => {
          const ang = (idx / ringIds.length) * Math.PI * 2;
          this.spawnTutorialJunk(id, Math.cos(ang) * 4.0, Math.sin(ang) * 4.0);
        });
      }
      return;
    }

    if (this.tutorialStep === 2) {
      if (this.junkItems.length === 0 && this.tutorialFoodEaten < 4) {
        const ang = Math.random() * Math.PI * 2;
        this.spawnTutorialJunk('burger', Math.cos(ang) * 3.8, Math.sin(ang) * 3.8);
      }
      if (this.tutorialFoodEaten >= 4) {
        this.tutorialStep = 3;
        this.tutorialWatermelonsHit = 0;
        this.tutorialCleansed = false;
        this.poisonChain = 0;
        this.cleanseStreak = 0;
        this.tutorialSpawnTimer = 0.6;
        AudioEngine.playCombo(3);
        this.spawnPopup('STEP 3!', '#4ade80', this.px, 2.3, this.pz);
      }
      return;
    }

    if (this.tutorialStep === 3) {
      if (this.tutorialWatermelonsHit < 2) {
        this.tutorialSpawnTimer -= dt;
        if (this.tutorialSpawnTimer <= 0 && this.projectiles.length === 0) {
          this.tutorialSpawnTimer = 0.9;
          this.spawnTutorialWatermelon();
        }
        return;
      }
      // Once hit twice by watermelons (10 -> 15kg poison active), spawn Mega-Cola & 3 burgers to cleanse
      if (!this.tutorialCleansed) {
        if (this.megaColaItems.length === 0) {
          const group = new THREE.Group();
          group.add(buildMegaColaMesh(), createContactShadow(0.6));
          group.position.set(3.6, 0, 0);
          this.scene.add(group);
          this.megaColaItems.push({ group, x: 3.6, z: 0, age: 0 });
        }
        if (this.junkItems.length < 3) {
          const idx = this.junkItems.length;
          const ang = -Math.PI * 0.65 + idx * 0.65;
          this.spawnTutorialJunk('burger', Math.cos(ang) * 4.2, Math.sin(ang) * 4.2);
        }
      }
      if (this.tutorialCleansed || this.poisonChain === 0) {
        this.tutorialCleansed = true;
        this.tutorialStep = 4;
        this.tutorialShockwaveDodged = false;
        this.tutorialSpawnTimer = 0.7;
        AudioEngine.playCombo(4);
        this.spawnPopup('STEP 4!', '#22d3ee', this.px, 2.3, this.pz);
      }
      return;
    }

    if (this.tutorialStep === 4) {
      if (!this.tutorialShockwaveDodged) {
        this.tutorialSpawnTimer -= dt;
        if (this.tutorialSpawnTimer <= 0 && this.energyWaves.length === 0) {
          this.tutorialSpawnTimer = 1.1;
          this.spawnDebuffEnergyWave(0, 0);
          AudioEngine.playAlarm();
        }
      } else {
        this.tutorialStep = 5;
        this.tutorialChestCollected = false;
        this.carryingBomb = false;
        this.playerRig?.setCarryBombVisible(false);
        AudioEngine.playCombo(4);
        this.spawnPopup('STEP 5: BOSS!', '#f97316', this.px, 2.3, this.pz);
        const type: BossType = 'giant_broccoli';
        const mesh = buildBossMesh(type);
        const bx = 0;
        const bz = -(this.currentPlatformRadius + 3.5);
        mesh.position.set(bx, 3.0, bz);
        this.scene.add(mesh);
        this.activeBoss = {
          type,
          mesh,
          timeLeft: 9999,
          shotCooldown: 9999,
          angle: -Math.PI / 2,
          hp: GAME_CONSTANTS.BOSS_MAX_HP,
          maxHp: GAME_CONSTANTS.BOSS_MAX_HP,
          x: bx,
          y: 3.0,
          z: bz,
        };
        AudioEngine.playBossLaugh();
        this.bombSpawnTimer = 0.2;
      }
      return;
    }

    if (this.tutorialStep === 5) {
      if (this.tutorialChestCollected) {
        this.tutorialStep = 6;
        this.clearEntities();
        AudioEngine.playVictory();
        this.emitHud();
      }
    }
  }

  private updateTutorialBoss(dt: number) {
    if (this.tutorialStep !== 5 || !this.activeBoss) return;
    this.activeBoss.angle += dt * 0.42;
    const orbitR = this.currentPlatformRadius + 3.6;
    const bx = Math.cos(this.activeBoss.angle) * orbitR;
    const bz = Math.sin(this.activeBoss.angle) * orbitR;
    const by = 2.8 + Math.sin(this.elapsedClock * 3) * 0.35;
    this.activeBoss.x = bx;
    this.activeBoss.y = by;
    this.activeBoss.z = bz;
    this.activeBoss.mesh.position.set(bx, by, bz);
    this.activeBoss.mesh.lookAt(this.px, 1, this.pz);

    this.bombSpawnTimer -= dt;
    if (this.bombSpawnTimer <= 0 && this.burgerBombs.length < 2 && !this.carryingBomb) {
      this.bombSpawnTimer = 1.4;
      this.spawnBurgerBombItem();
    }

    if (this.carryingBomb) {
      const distToBoss = Math.hypot(this.px - bx, this.pz - bz);
      const triggerDist = this.dashTimer > 0 ? 11.2 : 8.5;
      if (distToBoss <= triggerDist) {
        this.carryingBomb = false;
        this.playerRig?.setCarryBombVisible(false);
        this.activeBoss.hp -= 1;
        AudioEngine.playBossHit();
        this.trauma = Math.min(1, this.trauma + 0.5);
        this.particles.emitBurst(bx, by + 0.5, bz, 28, 0xf97316, 10, 1.35);
        this.spawnPopup('💥 -1 HP!', '#f97316', bx, by + 1.4, bz);
        if (this.activeBoss.hp <= 0) {
          this.scene.remove(this.activeBoss.mesh);
          this.activeBoss = null;
          this.spawnBossChest(0, 0);
          this.spawnPopup('🏆 BOSS DEFEATED!', '#facc15', bx, 3.6, bz);
        }
      }
    }
  }

  private updateBossWave(dt: number) {
    if (!this.activeBoss) {
      this.bossTimer -= dt;
      if (this.bossTimer <= 0) {
        this.bossTimer = computeBossSpawnInterval(this.elapsedTime, this.weight);
        const type: BossType = Math.random() < 0.5 ? 'giant_broccoli' : 'giant_watermelon';
        const mesh = buildBossMesh(type);
        const bx = this.platformOffsetX;
        const bz = this.platformOffsetZ - (this.currentPlatformRadius + 5);
        mesh.position.set(bx, 3.2, bz);
        this.scene.add(mesh);
        this.activeBoss = {
          type,
          mesh,
          timeLeft: 24,
          shotCooldown: 1.2,
          angle: -Math.PI / 2,
          hp: GAME_CONSTANTS.BOSS_MAX_HP,
          maxHp: GAME_CONSTANTS.BOSS_MAX_HP,
          x: bx,
          y: 3.2,
          z: bz,
        };
        this.bombSpawnTimer = 1.2;
        AudioEngine.playBossLaugh();
        this.spawnBossShockwave(bx, bz);
        this.showCharacterQuip('boss');
        this.spawnPopup(TRANSLATIONS[this.lang].comicPopups.boss, '#4ade80', bx, 3.4, bz);
      }
      return;
    }

    this.activeBoss.timeLeft -= dt;
    this.activeBoss.angle += dt * 0.55;
    const orbitR = this.currentPlatformRadius + 5.5;
    const bx = this.platformOffsetX + Math.cos(this.activeBoss.angle) * orbitR;
    const bz = this.platformOffsetZ + Math.sin(this.activeBoss.angle) * orbitR;
    const by = 3.0 + Math.sin(this.elapsedClock * 3) * 0.4;
    this.activeBoss.x = bx;
    this.activeBoss.y = by;
    this.activeBoss.z = bz;
    this.activeBoss.mesh.position.set(bx, by, bz);
    this.activeBoss.mesh.lookAt(this.px, 1, this.pz);

    // Spawn Fiery Burger-Bombs for counterattack
    this.bombSpawnTimer -= dt;
    if (this.bombSpawnTimer <= 0 && this.burgerBombs.length < 2 && !this.carryingBomb) {
      this.bombSpawnTimer = 4.2;
      this.spawnBurgerBombItem();
    }

    const activeRig =
      this.state === 'online_playing'
        ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
        : this.playerRig;

    // Detonate carried bomb on Boss when player runs close to Boss or dashes nearby
    if (this.carryingBomb) {
      const distToBoss = Math.hypot(this.px - bx, this.pz - bz);
      const triggerDist = this.dashTimer > 0 ? 10.8 : 8.2;
      if (distToBoss <= triggerDist) {
        this.carryingBomb = false;
        activeRig?.setCarryBombVisible(false);
        this.activeBoss.hp -= 1;
        AudioEngine.playBossHit();
        this.trauma = Math.min(1, this.trauma + 0.52);
        this.particles.emitBurst(bx, by + 0.5, bz, 28, 0xf97316, 10, 1.35);
        this.spawnPopup('💥 -1 HP!', '#f97316', bx, by + 1.4, bz);
        if (this.state === 'online_playing') this.onlineLastSyncDirty = true;

        if (this.activeBoss.hp <= 0) {
          this.scene.remove(this.activeBoss.mesh);
          this.activeBoss = null;
          this.bossesSurvived += 1;
          this.coinsEarned += 20;
          this.score += 450;
          this.spawnBossChest(
            this.platformOffsetX + (Math.random() - 0.5) * 3,
            this.platformOffsetZ + (Math.random() - 0.5) * 3,
          );
          this.spawnPopup('🏆 BOSS DEFEATED!', '#facc15', bx, 3.6, bz);
          return;
        }
      }
    }

    this.activeBoss.shotCooldown -= dt;
    if (this.activeBoss.shotCooldown <= 0) {
      this.activeBoss.shotCooldown = 1.45;
      for (const offset of [-0.3, 0, 0.3]) {
        this.spawnVeggieProjectile(offset, { x: bx, y: 2.2, z: bz, isBoss: true });
      }
    }

    if (this.activeBoss.timeLeft <= 0) {
      this.scene.remove(this.activeBoss.mesh);
      this.activeBoss = null;
      this.carryingBomb = false;
      activeRig?.setCarryBombVisible(false);
      this.bossesSurvived += 1;
      this.coinsEarned += 20;
      this.score += 250;
    }
  }

  private updateCamera(dt: number) {
    const targetX = this.px * 0.45 + this.platformOffsetX * 0.4;
    const targetZ = this.pz * 0.45 + 16.5 + this.platformOffsetZ * 0.4;
    const targetY = 11.2 + Math.max(0, this.py) * 0.3;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 6, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 6, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 6, dt);

    const shake = this.trauma * this.trauma * 0.65;
    const sx = (Math.random() * 2 - 1) * shake;
    const sy = (Math.random() * 2 - 1) * shake;

    this.camera.lookAt(
      this.px * 0.35 + this.platformOffsetX * 0.5 + sx,
      1.1 + sy,
      this.pz * 0.35 + this.platformOffsetZ * 0.5,
    );
  }

  private showCharacterQuip(kind: 'pickup' | 'hit' | 'dash' | 'boss') {
    if (!canTriggerQuip(this.elapsedTime, this.lastQuipElapsed)) {
      return;
    }
    this.lastQuipElapsed = this.elapsedTime;
    const quips = TRANSLATIONS[this.lang].charactersData[this.characterId].quips;
    if (kind === 'boss') {
      this.quipText = TRANSLATIONS[this.lang].hud.bossIncoming;
      this.quipMood = 'boss';
    } else {
      const list = quips[kind];
      this.quipText = list[Math.floor(Math.random() * list.length)];
      this.quipMood = kind === 'hit' ? 'hurt' : kind === 'dash' ? 'dash' : 'happy';
    }
    this.quipSeq += 1;
    this.quipTimer = 2.8;
  }

  private evaluateSpecialChallengeStatus(): {
    id: string;
    completed: boolean;
    failed: boolean;
    progressText: string;
  } {
    const c = this.getActiveChallengeDef();
    const w = Math.round(this.weight);
    const t = Math.floor(this.elapsedTime);

    switch (c.id) {
      case 'sc_1':
        return {
          id: c.id,
          completed: this.weight >= 120 && this.hitsTaken <= 3,
          failed: this.hitsTaken > 3,
          progressText: `${w}/120 kg · ${this.hitsTaken}/3 hits`,
        };
      case 'sc_2':
        return {
          id: c.id,
          completed: this.weight >= 150 && this.elapsedTime <= 90,
          failed: this.elapsedTime > 90 && this.weight < 150,
          progressText: `${w}/150 kg · ${Math.max(0, 90 - t)}s`,
        };
      case 'sc_3':
        return {
          id: c.id,
          completed: this.elapsedTime >= 120 && this.hitsTaken === 0,
          failed: this.hitsTaken > 0,
          progressText: `${t}/120s · 0 hits`,
        };
      case 'sc_4':
        return {
          id: c.id,
          completed: this.maxJunkStreak >= 40,
          failed: false,
          progressText: `${this.currentJunkStreak}/40`,
        };
      case 'sc_5':
        return {
          id: c.id,
          completed: this.weight >= 130 && this.dashUsedCount === 0,
          failed: this.dashUsedCount > 0,
          progressText: `${w}/130 kg · Dash: ${this.dashUsedCount}`,
        };
      case 'sc_6':
        return {
          id: c.id,
          completed: this.bossesSurvived >= 2 && this.weight >= 100,
          failed: false,
          progressText: `${this.bossesSurvived}/2 · ${w}/100 kg`,
        };
      case 'sc_7':
        return {
          id: c.id,
          completed: this.weight >= 110 && !this.wasIdleTooLong,
          failed: this.wasIdleTooLong,
          progressText: `${w}/110 kg`,
        };
      case 'sc_8':
        return {
          id: c.id,
          completed: this.goldBonusesCollected >= 5,
          failed: false,
          progressText: `${this.goldBonusesCollected}/5`,
        };
      case 'sc_9':
        return {
          id: c.id,
          completed: this.mapId === 'lava' && this.weight >= 140,
          failed: false,
          progressText: `${w}/140 kg`,
        };
      case 'sc_10':
        return {
          id: c.id,
          completed: this.heavyHoldBest >= 45,
          failed: false,
          progressText: `${Math.floor(this.heavyHoldTimer)}/45s`,
        };
      case 'sc_11':
        return {
          id: c.id,
          completed: this.weight >= 100 && this.elapsedTime <= 60,
          failed: this.elapsedTime > 60 && this.weight < 100,
          progressText: `${w}/100 kg · ${Math.max(0, 60 - t)}s`,
        };
      case 'sc_12':
        return {
          id: c.id,
          completed: this.maxWindowEatCount >= 25,
          failed: false,
          progressText: `${this.recentEatTimestamps.length}/25`,
        };
      case 'sc_13':
        return {
          id: c.id,
          completed: this.shockwavesSurvived >= 3,
          failed: false,
          progressText: `${this.shockwavesSurvived}/3`,
        };
      case 'sc_14':
        return {
          id: c.id,
          completed: this.weight >= 125 && this.weightLostFromVeggies <= 15,
          failed: this.weightLostFromVeggies > 15,
          progressText: `${w}/125 kg · -${this.weightLostFromVeggies}/15 kg`,
        };
      case 'sc_15':
        return {
          id: c.id,
          completed: this.heavyEmotesUsed >= 3,
          failed: false,
          progressText: `${this.heavyEmotesUsed}/3 (>100kg)`,
        };
      case 'sc_16':
        return {
          id: c.id,
          completed: this.weight >= 160,
          failed: false,
          progressText: `${w}/160 kg`,
        };
      case 'sc_17':
        return {
          id: c.id,
          completed: this.elapsedTime >= 90 && !this.nonHighCalEaten,
          failed: this.nonHighCalEaten,
          progressText: `${t}/90s`,
        };
      case 'sc_18':
        return {
          id: c.id,
          completed: this.weight >= 115,
          failed: false,
          progressText: `${w}/115 kg`,
        };
      case 'sc_19':
        return {
          id: c.id,
          completed: this.weight >= 130,
          failed: false,
          progressText: `${w}/130 kg`,
        };
      case 'sc_20':
        return {
          id: c.id,
          completed: this.elapsedTime >= 100 && this.weight >= 110,
          failed: false,
          progressText: `${t}/100s · ${w}/110 kg`,
        };
      case 'sc_21':
        return {
          id: c.id,
          completed: this.weight >= 135 && this.bossShockwaveHitCount === 0,
          failed: this.bossShockwaveHitCount > 0,
          progressText: `${w}/135 kg`,
        };
      default:
        return {
          id: c.id,
          completed: this.weight >= 140,
          failed: false,
          progressText: `${w}/140 kg`,
        };
    }
  }

  private spawnPopup(text: string, color: string, wx: number, wy: number, wz: number) {
    this.popups.push({
      id: this.popupNextId++,
      text,
      color,
      wx,
      wy,
      wz,
      age: 0,
    });
    if (this.popups.length > 10) this.popups.shift();
  }

  private updatePopups(dt: number) {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const projected: ComicPopup[] = [];

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      p.wy += dt * 1.4;
      if (p.age > 0.95) {
        this.popups.splice(i, 1);
        continue;
      }
      _vec3.set(p.wx, p.wy, p.wz).project(this.camera);
      if (_vec3.z >= -1 && _vec3.z <= 1) {
        projected.push({
          id: p.id,
          text: p.text,
          color: p.color,
          x: ((_vec3.x + 1) * 0.5) * w,
          y: ((-_vec3.y + 1) * 0.5) * h,
          scale: Math.min(1.15, 0.75 + p.age * 2.5),
          opacity: Math.max(0, 1 - Math.max(0, p.age - 0.45) / 0.5),
        });
      }
    }
    this.callbacks.onPopupsUpdate(projected);
  }

  private emitSoloBossTag() {
    if (!this.callbacks.onBossTagUpdate) return;
    if (!this.activeBoss) {
      this.callbacks.onBossTagUpdate(null);
      return;
    }
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    _vec3.set(this.activeBoss.x, this.activeBoss.y + 3.5, this.activeBoss.z).project(this.camera);
    if (_vec3.z < -1 || _vec3.z > 1) {
      this.callbacks.onBossTagUpdate(null);
      return;
    }
    this.callbacks.onBossTagUpdate({
      x: ((_vec3.x + 1) * 0.5) * w,
      y: ((-_vec3.y + 1) * 0.5) * h,
      hp: this.activeBoss.hp,
      maxHp: this.activeBoss.maxHp,
      type: this.activeBoss.type,
    });
  }

  private emitHud() {
    const isOnline = this.state === 'online_playing';
    const selfEntry = isOnline && this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
    const activeChar = isOnline ? (selfEntry?.data.characterId ?? this.characterId) : this.characterId;
    const activePass = isOnline
      ? Boolean(selfEntry?.data.passiveUnlocked)
      : this.isPassiveUnlocked();
    const passives = getEffectiveFighterPassives(activeChar, activePass);
    const challenge = !isOnline && this.mode === 'special' ? this.getActiveChallengeDef() : null;
    this.callbacks.onHudUpdate({
      weight: Math.round(this.weight),
      maxWeight: Math.round(this.maxWeight),
      targetWeight: challenge?.targetWeight ?? GAME_CONSTANTS.TARGET_WEIGHT,
      score: Math.round(this.score),
      combo: this.combo,
      comboTimer: this.comboTimer,
      timeRemaining: isOnline
        ? Math.max(0, Math.ceil(this.onlineTimeRemaining))
        : this.mode === 'special' && challenge?.maxTime
          ? Math.max(0, Math.ceil(challenge.maxTime - this.elapsedTime))
          : Math.floor(this.elapsedTime),
      elapsedTime: isOnline ? Math.floor(this.onlineElapsed) : Math.floor(this.elapsedTime),
      dashCooldownRatio: Math.max(0, Math.min(1, 1 - this.dashCooldown / GAME_CONSTANTS.DASH_COOLDOWN)),
      activePowerUps: { ...this.powerUpTimers },
      bossWarning: this.activeBoss ? this.activeBoss.type : null,
      bossTimer: Math.max(0, Math.ceil(this.bossTimer)),
      bossActive: Boolean(this.activeBoss),
      bossHp: this.activeBoss?.hp ?? 0,
      bossMaxHp: this.activeBoss?.maxHp ?? GAME_CONSTANTS.BOSS_MAX_HP,
      carryingBomb: this.carryingBomb,
      poisonChain: this.poisonChain,
      nextPoisonDamage: computeVeggieComboDamage(this.poisonChain + 1),
      cleanseStreak: this.cleanseStreak,
      cleanseTarget: GAME_CONSTANTS.CLEANSE_STREAK_TARGET,
      rimCollapseWarningSec: Math.ceil(this.rimWarningTimer),
      rimCollapsedTier: this.rimCollapseTier,
      platformScale: this.currentPlatformRadius / MAPS[this.mapId].baseRadius,
      windVector: {
        x: this.windX + this.debuffWindX + this.mapEventWindX,
        z: this.windZ + this.debuffWindZ + this.mapEventWindZ,
      },
      quipText: this.quipText,
      quipMood: this.quipMood,
      quipCharacterId: activeChar,
      quipSeq: this.quipSeq,
      activeDebuff: this.activeDebuff
        ? {
            type: this.activeDebuff.type,
            remainingSec: Math.max(0, Math.ceil(this.activeDebuff.remainingSec)),
            durationSec: this.activeDebuff.durationSec,
          }
        : null,
      debuffAlert: this.debuffAlertType,
      sahurnyaShield:
        passives.autoShieldCooldownSec > 0
          ? {
              active: this.sahurnyaShieldActive,
              cooldownRemaining: Math.ceil(this.sahurnyaShieldCooldown),
              maxCooldown: passives.autoShieldCooldownSec,
            }
          : null,
      specialChallengeStatus:
        !isOnline && this.mode === 'special' ? this.evaluateSpecialChallengeStatus() : null,
      runBoosters: { ...this.runBoosters },
      activeMapEvent: this.activeMapEvent
        ? {
            id: this.activeMapEvent.id,
            phase: this.activeMapEvent.phase,
            remainingSec: Math.max(0, Math.ceil(this.activeMapEvent.remainingSec)),
            durationSec: this.activeMapEvent.durationSec,
          }
        : null,
      ghostSpookSec: Math.max(0, Math.ceil(this.ghostSpookTimer)),
      caramelSlowActive: this.caramelSlowActive,
      tutorialState: this.tutorialMode
        ? {
            active: true,
            step: this.tutorialStep,
            moved: this.tutorialDistanceMoved >= 2.2,
            jumped: this.tutorialJumped,
            dashed: this.tutorialDashed,
            foodEaten: this.tutorialFoodEaten,
            watermelonsHit: this.tutorialWatermelonsHit,
            cleansed: this.tutorialCleansed,
            shockwaveDodged: this.tutorialShockwaveDodged,
            bossHp: this.activeBoss?.hp ?? 0,
            chestCollected: this.tutorialChestCollected,
          }
        : null,
      skinAbility: this.buildSkinAbilityHudState(),
    });
  }

  setSoloVictoryOutcome(won: boolean) {
    this.soloPodiumVictory = won;
    if (this.state === 'podium') {
      this.applyPodiumAtmosphere(won);
      if (this.playerRig) {
        this.playerRig.setEndAnimShowcase(won ? this.selectedVictoryAnim : this.selectedDefeatAnim);
      }
    }
  }

  proceedFromPodium() {
    if (this.state === 'podium') {
      this.setState('gameover');
    } else if (this.state === 'online_podium') {
      this.setState('online_results');
    }
  }

  private updatePodiumCameraAndFx(
    dt: number,
    victory: boolean,
    baseY: number,
    baseZ: number,
    lookY: number,
  ) {
    this.podiumFlyInElapsed += dt;
    const flash = this.podiumUpdateFx
      ? this.podiumUpdateFx(this.elapsedClock, dt, victory)
      : 0;

    if (victory) {
      this.podiumConfettiAccum += dt;
      if (this.podiumConfettiAccum >= 0.14) {
        this.podiumConfettiAccum = 0;
        this.particles.emitConfetti(0, 4.9, 0.15, 7);
      }
      this.podiumFireworkAccum += dt;
      if (this.podiumFireworkAccum >= 0.68) {
        this.podiumFireworkAccum = 0;
        const fwColors = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x4ade80, 0xa855f7];
        const col = fwColors[Math.floor(Math.random() * fwColors.length)];
        const side = Math.random() > 0.5 ? 1 : -1;
        this.particles.emitFirework(
          side * (3.1 + Math.random() * 1.4),
          3.4 + Math.random() * 1.6,
          -0.8 + Math.random() * 1.2,
          col,
          24,
        );
      }
    } else {
      this.keyLight.intensity = 1.15 + flash * 2.4;
      this.hemiLight.intensity = 0.65 + flash * 1.2;
      this.podiumAshAccum += dt;
      if (this.podiumAshAccum >= 0.12) {
        this.podiumAshAccum = 0;
        this.particles.emitAshAndEmbers(0, 5.2, 0.2, 6);
      }
    }
    this.particles.update(dt);

    const swayBlend = Math.min(1, this.podiumFlyInElapsed / 1.1);
    const swayX = Math.sin(this.elapsedClock * 0.68) * 0.55 * swayBlend;
    const swayY = Math.cos(this.elapsedClock * 0.85) * 0.14 * swayBlend;
    const flyDamp = this.podiumFlyInElapsed < 1.1 ? 3.4 : 4.8;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, swayX, flyDamp, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, baseY + swayY, flyDamp, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, baseZ, flyDamp, dt);
    this.camera.lookAt(swayX * 0.15, lookY, 0.1);
  }

  private updateSoloPodium(dt: number) {
    if (this.playerRig) {
      this.playerRig.animate('idle', dt, this.elapsedClock, 0);
    }
    if (this.playerPetRig) {
      this.playerPetRig.animate(this.elapsedClock, dt);
    }
    const portraitBoost =
      this.camera.aspect < 1
        ? (1 / Math.max(0.44, this.camera.aspect) - 1) * 3.8
        : 0;
    this.updatePodiumCameraAndFx(
      dt,
      this.soloPodiumVictory,
      3.3 + portraitBoost * 0.2,
      6.2 + portraitBoost,
      2.35,
    );
  }

  private finishRun(
    victory: boolean,
    reason:
      | 'target_reached'
      | 'too_thin'
      | 'fell_off'
      | 'time_up'
      | 'special_complete'
      | 'special_failed',
  ) {
    this.keysHeld.clear();
    AudioEngine.stopDanceTrack(false);

    // Capture arena climax snapshot before switching onto the 3D podium
    const screenshotDataUrl = this.captureScreenshotDataUrl();

    if (victory) {
      AudioEngine.playVictory();
    } else {
      AudioEngine.playDefeat();
    }

    this.clearEntities();
    this.popups = [];
    this.quipText = null;
    if (this.arena) {
      this.arena.platformGroup.scale.set(1, 1, 1);
      this.arena.platformGroup.position.set(0, 0, 0);
      this.arena.iceOverlay.visible = false;
      this.arena.halfIceOverlay.visible = false;
    }

    const { pedestals } = this.ensurePodiumStage();
    this.setPodiumVisible(true);
    this.soloPodiumVictory = victory;
    this.applyPodiumAtmosphere(victory);
    this.podiumConfettiAccum = 0;
    this.podiumFireworkAccum = 0;
    this.podiumAshAccum = 0;
    this.podiumFlyInElapsed = 0;

    // Dramatic low side-angle camera start for smooth fly-in
    this.camera.position.set(victory ? -4.2 : 4.2, 1.55, 10.6);
    this.camera.lookAt(0, 1.8, 0);

    const p0 = pedestals[0];
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(p0.x, p0.topY, p0.z);
      this.playerRig.root.rotation.y = 0;
      this.playerRig.applyWeight(Math.max(60, this.weight));
      this.playerRig.setHitFlash(false);
      this.playerRig.setShieldVisible(false);
      this.playerRig.setGravityAuraVisible(false);
      this.playerRig.setEndAnimShowcase(
        victory ? this.selectedVictoryAnim : this.selectedDefeatAnim,
      );
    }
    if (this.playerPetRig) {
      this.playerPetRig.root.visible = true;
      this.playerPetRig.root.position.set(p0.x + 1.05, p0.topY + 0.05, p0.z - 0.25);
      this.playerPetRig.root.rotation.y = 0;
    }

    if (victory) {
      this.particles.emitFirework(p0.x - 3.2, 4.1, -0.4, 0xfacc15, 24);
      this.particles.emitFirework(p0.x + 3.2, 4.1, -0.4, 0x38bdf8, 24);
      this.particles.emitConfetti(0, 5.0, 0.15, 24);
    } else {
      this.particles.emitAshAndEmbers(0, 4.8, 0.2, 24);
    }

    this.setState('podium');

    const arenaCoins = this.coinsEarned;
    const summary: RunSummary = {
      victory,
      reason,
      mode: this.mode,
      mapId: this.mapId,
      characterId: this.characterId,
      skinId: this.skinId,
      score: Math.round(this.score),
      finalWeight: Math.round(this.weight),
      maxWeight: Math.round(this.maxWeight),
      survivalTime: Math.round(this.elapsedTime),
      junkEaten: this.junkEaten,
      hitsTaken: this.hitsTaken,
      maxCombo: this.maxCombo,
      coinsEarned: arenaCoins,
      isNewRecord: false,
      screenshotDataUrl,
    };

    this.callbacks.onRunEnd(summary, {
      junkEaten: this.junkEaten,
      burgersEaten: this.burgersEaten,
      maxNoHitStreak: this.maxNoHitStreak,
      maxCombo: this.maxCombo,
      bossesSurvived: this.bossesSurvived,
      arenaCoins,
      waveJumps: this.waveJumpsCount,
      specialChallengeCompleted: this.mode === 'special' && victory,
      usedCoinBooster20: this.runBoosters.coinMult20,
      usedStartWeight15: this.runBoosters.startWeight15,
    });
  }

  // ===== ONLINE MULTIPLAYER SCENE MANAGEMENT =====

  enterOnlineLobby(selfId: string, snapshot: OnlineRoomSnapshot) {
    this.clearEntities();
    this.clearOnlineScene(true);
    this.applyArenaAtmosphere(this.mapId);
    this.particles.clear();
    this.keysHeld.clear();
    this.onlineSelfId = selfId;
    this.onlineHostId = snapshot.hostId;
    this.onlineLobbyYaw = 0;
    this.onlineLastAnimEmotes.clear();
    if (this.playerRig) this.playerRig.root.visible = false;
    if (this.playerPetRig) this.playerPetRig.root.visible = false;

    this.syncOnlineRoomSnapshot(snapshot);
    if (snapshot.phase !== 'playing' && snapshot.phase !== 'results') {
      this.setState('online_lobby');
      AudioEngine.unlock();
      AudioEngine.startMusic('lobby');
    }
  }

  private enterOnlinePlaying(snapshot: OnlineRoomSnapshot) {
    this.clearEntities();
    this.clearOnlineScene(false);
    this.setPodiumVisible(false);
    this.applyArenaAtmosphere(snapshot.mapId);
    AudioEngine.stopDanceTrack(false);
    this.popups = [];
    this.quipText = null;
    this.keysHeld.clear();

    this.onlineHostId = snapshot.hostId;
    this.onlineRoundDurationSec = snapshot.roundDurationSec ?? 180;
    this.onlinePlatformScale = snapshot.isDualPlatform
      ? getDualPlatformScale(snapshot.teamFormat ?? '1v1')
      : snapshot.platformScale || 1;
    this.onlinePlatformGapOffset = snapshot.isDualPlatform
      ? getDualPlatformGapOffset(MAPS[snapshot.mapId].baseRadius, snapshot.teamFormat ?? '1v1')
      : 0;
    this.currentPlatformRadius = MAPS[snapshot.mapId].baseRadius * this.onlinePlatformScale;

    if (this.arena) {
      if (snapshot.isDualPlatform) {
        this.arena.setDualPlatformMode(true, this.onlinePlatformScale, this.onlinePlatformGapOffset);
      } else {
        this.arena.setDualPlatformMode(false, 1, 0);
        this.arena.platformGroup.scale.set(1, 1, 1);
        this.arena.platformGroup.position.set(0, 0, 0);
      }
      this.arena.setRimCollapseState(false, 0, 0);
      this.arena.iceOverlay.visible = false;
      this.arena.halfIceOverlay.visible = false;
    }

    const selfData = snapshot.players.find((p) => p.id === this.onlineSelfId);
    const ownDeckX = snapshot.isDualPlatform
      ? selfData?.team === 'red'
        ? this.onlinePlatformGapOffset
        : -this.onlinePlatformGapOffset
      : 0;
    this.platformOffsetX = ownDeckX;
    this.platformOffsetZ = 0;

    this.px = selfData?.x ?? ownDeckX;
    this.py = 0;
    this.pz = selfData?.z ?? 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingYaw = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.jumpBufferedTimer = 0;
    this.dashBufferedTimer = 0;
    this.invulnTimer = 0.8;
    this.hitFlashTimer = 0;
    this.hurtAnimTimer = 0;
    this.fellOff = false;
    this.walkBurnAccum = 0;
    this.sprintBurnAccum = 0;

    this.weight = selfData?.weight ?? GAME_CONSTANTS.START_WEIGHT;
    this.maxWeight = Math.max(this.weight, selfData?.maxWeight ?? this.weight);
    this.score = selfData?.score ?? 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.elapsedTime = snapshot.elapsedTime ?? 0;
    this.onlineElapsed = snapshot.elapsedTime ?? 0;
    this.onlineTimeRemaining = snapshot.timeRemaining ?? this.onlineRoundDurationSec;
    this.junkEaten = selfData?.junkEaten ?? 0;
    this.burgersEaten = selfData?.burgersEaten ?? 0;
    this.hitsTaken = selfData?.hitsTaken ?? 0;
    this.coinsEarned = 0;
    this.noHitTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.powerUpTimers = {};
    this.carryingBomb = false;
    this.poisonChain = 0;
    this.cleanseStreak = 0;
    this.onlineSelfAlive = !this.onlineSpectator && (selfData?.alive ?? true);
    this.onlineDeathElapsed = null;
    this.onlineRespawnTimer = 0;
    this.onlineSyncAccum = 0;
    this.onlineLastSyncDirty = true;
    this.onlineBumpCooldowns.clear();

    const selfPassives = getEffectiveFighterPassives(
      selfData?.characterId ?? this.characterId,
      Boolean(selfData?.passiveUnlocked),
    );
    this.sahurnyaShieldActive = selfPassives.autoShieldCooldownSec > 0;
    this.sahurnyaShieldCooldown = 0;

    this.junkSpawnTimer = 0.4;
    this.veggieSpawnTimer = 1.6;
    this.powerUpSpawnTimer = 8.0;
    this.coinSpawnTimer = 6.5;
    this.trailEmitAccum = 0;
    this.bossTimer = 65;
    this.bombSpawnTimer = 2.5;
    this.megaColaSpawnTimer = GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC;
    this.rimCollapseTier = 0;
    this.rimWarningTimer = 0;
    this.rimCooldownTimer = 0;
    this.mapEventTimer = 28;
    this.activeMapEvent = null;
    this.activeDebuff = null;
    this.windX = 0;
    this.windZ = 0;
    this.windTimer = 5;

    const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
    if (selfEntry) {
      selfEntry.renderX = this.px;
      selfEntry.renderY = this.py;
      selfEntry.renderZ = this.pz;
      selfEntry.targetX = this.px;
      selfEntry.targetY = this.py;
      selfEntry.targetZ = this.pz;
      selfEntry.rig.root.position.set(this.px, this.py, this.pz);
      selfEntry.rig.applyWeight(this.weight);
      selfEntry.rig.setCarryBombVisible(false);
      selfEntry.rig.setPoisonAuraVisible(false);
      selfEntry.rig.setShieldVisible(
        this.sahurnyaShieldActive,
        this.sahurnyaShieldActive ? 'sahurnya' : 'powerup',
      );
      selfEntry.rig.root.visible = this.onlineSelfAlive;
      if (selfEntry.petRig) {
        selfEntry.petX = this.px - 1.05;
        selfEntry.petZ = this.pz - 0.35;
        selfEntry.petRig.root.visible = this.onlineSelfAlive;
      }
    }

    this.onlineBotSims.clear();
    if (snapshot.hostId === this.onlineSelfId) {
      this.initOnlineBotSimsFromSnapshot(snapshot);
    }

    if (!this.onlineSpectator) {
      this.spawnJunkFood();
      this.spawnJunkFood();
      this.spawnJunkFood();
    }

    this.setState('online_playing');
    AudioEngine.startMusic(snapshot.mapId);
    this.emitHud();
  }

  private initOnlineBotSimsFromSnapshot(snapshot: OnlineRoomSnapshot) {
    for (const p of snapshot.players) {
      if (!p.isBot || p.spectator) continue;
      if (this.onlineBotSims.has(p.id)) continue;
      const deckX = snapshot.isDualPlatform
        ? p.team === 'red'
          ? this.onlinePlatformGapOffset
          : -this.onlinePlatformGapOffset
        : 0;
      const startX = Math.abs(p.x) > 0.01 || Math.abs(deckX) < 0.01 ? p.x : deckX;
      this.onlineBotSims.set(p.id, {
        x: startX,
        y: p.y ?? 0,
        z: p.z ?? 0,
        vx: 0,
        vz: 0,
        yaw: p.yaw ?? 0,
        weight: p.weight ?? GAME_CONSTANTS.START_WEIGHT,
        maxWeight: Math.max(GAME_CONSTANTS.START_WEIGHT, p.maxWeight ?? p.weight ?? GAME_CONSTANTS.START_WEIGHT),
        score: p.score ?? 0,
        burgersEaten: p.burgersEaten ?? 0,
        junkEaten: p.junkEaten ?? 0,
        hitsTaken: p.hitsTaken ?? 0,
        arenaCoins: 0,
        survivalTime: 0,
        alive: p.alive ?? true,
        respawnTimer: 0,
        foodTimer: 1.2 + Math.random() * 1.6,
        hitTimer: 3.5 + Math.random() * 3.5,
        dirAngle: Math.random() * Math.PI * 2,
        dirTimer: 0.8 + Math.random() * 1.4,
      });
    }
  }

  getLocalOnlineLiveState(): FirestorePlayerLiveState {
    const now = Date.now();
    const horizSpeed = Math.hypot(this.vx, this.vz);
    let anim: OnlineAnimState = 'idle';
    if (this.py < -0.5) anim = 'fall';
    else if (this.hurtAnimTimer > 0) anim = 'hurt';
    else if (!this.grounded) anim = 'jump';
    else if (horizSpeed > 0.8) anim = 'run';

    return {
      weight: Math.round(this.weight * 10) / 10,
      maxWeight: Math.round(this.maxWeight * 10) / 10,
      x: Math.round(this.px * 100) / 100,
      y: Math.round(this.py * 100) / 100,
      z: Math.round(this.pz * 100) / 100,
      vx: Math.round(this.vx * 100) / 100,
      vz: Math.round(this.vz * 100) / 100,
      yaw: Math.round(this.facingYaw * 1000) / 1000,
      anim,
      dashing: this.dashTimer > 0,
      alive: this.onlineSelfAlive,
      status: this.onlineSelfAlive ? 'alive' : 'eliminated',
      score: Math.round(this.score),
      burgersEaten: this.burgersEaten,
      junkEaten: this.junkEaten,
      hitsTaken: this.hitsTaken,
      arenaCoins: Math.round(this.coinsEarned),
      survivalTime: Math.round(
        this.onlineSelfAlive ? this.onlineElapsed : (this.onlineDeathElapsed ?? this.onlineElapsed),
      ),
      activePowerUps: { ...this.powerUpTimers },
      passiveShieldActive: this.sahurnyaShieldActive,
      carryingBomb: this.carryingBomb,
      poisonChain: this.poisonChain,
      cleanseStreak: this.cleanseStreak,
      emoteText:
        this.onlineLocalTextEmote && this.onlineLocalTextEmoteUntil > now
          ? this.onlineLocalTextEmote
          : null,
      emoteUntil:
        this.onlineLocalTextEmote && this.onlineLocalTextEmoteUntil > now
          ? this.onlineLocalTextEmoteUntil
          : 0,
      animEmote:
        this.onlineLocalAnimEmote && this.onlineLocalAnimEmoteUntil > now
          ? this.onlineLocalAnimEmote
          : null,
      animEmoteUntil:
        this.onlineLocalAnimEmote && this.onlineLocalAnimEmoteUntil > now
          ? this.onlineLocalAnimEmoteUntil
          : 0,
      updatedAt: now,
    };
  }

  getHostOnlineBotStates(): Record<string, FirestorePlayerLiveState> | undefined {
    if (this.onlineHostId !== this.onlineSelfId || this.onlineBotSims.size === 0) {
      return undefined;
    }
    const now = Date.now();
    const out: Record<string, FirestorePlayerLiveState> = {};
    for (const [botId, sim] of this.onlineBotSims.entries()) {
      const speed = Math.hypot(sim.vx, sim.vz);
      out[botId] = {
        weight: Math.round(sim.weight * 10) / 10,
        maxWeight: Math.round(sim.maxWeight * 10) / 10,
        x: Math.round(sim.x * 100) / 100,
        y: Math.round(sim.y * 100) / 100,
        z: Math.round(sim.z * 100) / 100,
        vx: Math.round(sim.vx * 100) / 100,
        vz: Math.round(sim.vz * 100) / 100,
        yaw: Math.round(sim.yaw * 1000) / 1000,
        anim: sim.alive ? (speed > 0.6 ? 'run' : 'idle') : 'fall',
        dashing: false,
        alive: sim.alive,
        status: sim.alive ? 'alive' : 'eliminated',
        score: Math.round(sim.score),
        burgersEaten: sim.burgersEaten,
        junkEaten: sim.junkEaten,
        hitsTaken: sim.hitsTaken,
        arenaCoins: Math.round(sim.arenaCoins),
        survivalTime: Math.round(sim.survivalTime),
        activePowerUps: {},
        passiveShieldActive: false,
        carryingBomb: false,
        poisonChain: 0,
        cleanseStreak: 0,
        emoteText: null,
        emoteUntil: 0,
        animEmote: null,
        animEmoteUntil: 0,
        updatedAt: now,
      };
    }
    return out;
  }

  syncOnlineRoomSnapshot(snapshot: OnlineRoomSnapshot) {
    if (snapshot.mapId !== this.mapId) {
      this.mapId = snapshot.mapId;
      this.rebuildArena(snapshot.mapId);
    }
    this.onlineHostId = snapshot.hostId;
    this.onlineMode = snapshot.mode;
    this.onlineTeamFormat = snapshot.teamFormat ?? null;
    this.onlineRuleMode = snapshot.ruleMode ?? null;
    this.onlineRoundDurationSec = snapshot.roundDurationSec ?? 180;
    this.onlineIsDualPlatform = Boolean(snapshot.isDualPlatform);
    this.onlinePlatformScale = snapshot.isDualPlatform
      ? getDualPlatformScale(snapshot.teamFormat ?? '1v1')
      : snapshot.platformScale || 1;
    this.onlinePlatformGapOffset = snapshot.isDualPlatform
      ? getDualPlatformGapOffset(MAPS[snapshot.mapId].baseRadius, snapshot.teamFormat ?? '1v1')
      : 0;
    this.onlineTimeRemaining = snapshot.timeRemaining;
    this.onlineElapsed = snapshot.elapsedTime;

    const selfData = snapshot.players.find((p) => p.id === this.onlineSelfId);
    this.onlineSpectator = Boolean(selfData?.spectator);

    const visiblePlayers = snapshot.players.filter((p) => !p.spectator);
    const keepIds = new Set(visiblePlayers.map((p) => p.id));

    for (const [id, entry] of this.onlinePlayers.entries()) {
      if (!keepIds.has(id)) {
        this.scene.remove(entry.rig.root);
        disposeObjectTree(entry.rig.root);
        if (entry.petRig) {
          this.scene.remove(entry.petRig.root);
          disposeObjectTree(entry.petRig.root);
        }
        this.onlinePlayers.delete(id);
      }
    }

    const count = visiblePlayers.length;
    const nowMs = Date.now();
    visiblePlayers.forEach((p, idx) => {
      const skin = SKINS.find((s) => s.id === p.skinId) || SKINS[0];
      const nextPetId = p.petId ?? null;
      let entry = this.onlinePlayers.get(p.id);
      if (!entry || entry.skinId !== skin.id) {
        if (entry) {
          this.scene.remove(entry.rig.root);
          disposeObjectTree(entry.rig.root);
          if (entry.petRig) {
            this.scene.remove(entry.petRig.root);
            disposeObjectTree(entry.petRig.root);
          }
        }
        const rig = buildPlayerRig(skin);
        this.scene.add(rig.root);
        let petRig: PetRig | null = null;
        if (nextPetId) {
          petRig = buildPetRig(nextPetId);
          this.scene.add(petRig.root);
        }
        entry = {
          rig,
          petRig,
          petId: nextPetId,
          petX: p.x - 1.1,
          petZ: p.z - 0.35,
          skinId: skin.id,
          data: p,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetYaw: p.yaw,
          renderX: p.x,
          renderY: p.y,
          renderZ: p.z,
          renderYaw: p.yaw,
          hitFlashTimer: 0,
        };
        this.onlinePlayers.set(p.id, entry);
      } else if (entry.petId !== nextPetId) {
        if (entry.petRig) {
          this.scene.remove(entry.petRig.root);
          disposeObjectTree(entry.petRig.root);
          entry.petRig = null;
        }
        entry.petId = nextPetId;
        if (nextPetId) {
          entry.petRig = buildPetRig(nextPetId);
          this.scene.add(entry.petRig.root);
        }
      }

      const isSelf = p.id === this.onlineSelfId;
      const isHostSimulatedBot =
        snapshot.phase === 'playing' &&
        p.isBot &&
        snapshot.hostId === this.onlineSelfId &&
        this.onlineBotSims.has(p.id);

      if (snapshot.phase === 'playing' && isSelf && this.state === 'online_playing') {
        // Keep local 60fps simulation authoritative for self; preserve latest text emote if synced
        entry.data = {
          ...p,
          x: this.px,
          y: this.py,
          z: this.pz,
          vx: this.vx,
          vz: this.vz,
          yaw: this.facingYaw,
          weight: this.weight,
          maxWeight: this.maxWeight,
          score: this.score,
          alive: this.onlineSelfAlive,
          activePowerUps: { ...this.powerUpTimers },
          passiveShieldActive: this.sahurnyaShieldActive,
          carryingBomb: this.carryingBomb,
          emoteText:
            this.onlineLocalTextEmote && this.onlineLocalTextEmoteUntil > nowMs
              ? this.onlineLocalTextEmote
              : p.emoteText,
          emoteUntil:
            this.onlineLocalTextEmote && this.onlineLocalTextEmoteUntil > nowMs
              ? this.onlineLocalTextEmoteUntil
              : p.emoteUntil,
        };
      } else if (!isHostSimulatedBot) {
        entry.data = p;
      }

      entry.rig.setCosmetics(p.cosmetics);

      // Play remote player's animation emote when newly triggered via Firestore snapshot
      if (
        !isSelf &&
        p.animEmote &&
        p.animEmoteUntil &&
        p.animEmoteUntil > nowMs &&
        this.onlineLastAnimEmotes.get(p.id) !== p.animEmoteUntil
      ) {
        this.onlineLastAnimEmotes.set(p.id, p.animEmoteUntil);
        this.applyOnlineAnimEmote(p.id, p.animEmote);
      }

      if (snapshot.phase === 'lobby' || snapshot.phase === 'countdown' || snapshot.phase === 'voting') {
        const spread = Math.min(10.5, Math.max(3.6, (count - 1) * 2.2));
        const tx = count <= 1 ? 0 : -spread / 2 + (idx / (count - 1)) * spread;
        const tz = count <= 2 ? 0 : Math.abs(idx - (count - 1) / 2) * -0.5;
        entry.targetX = tx;
        entry.targetY = 0;
        entry.targetZ = tz;
        entry.targetYaw = 0;
        entry.renderX = tx;
        entry.renderY = 0;
        entry.renderZ = tz;
        entry.renderYaw = 0;
        entry.rig.root.position.set(tx, 0, tz);
        entry.rig.root.rotation.y = this.onlineLobbyYaw;
        entry.rig.applyWeight(p.skinId.startsWith('svyatik_') ? 48 : 78);
        entry.rig.setEndAnimShowcase(null);
        entry.rig.setShieldVisible(false);
        entry.rig.setPoisonAuraVisible(false);
        entry.rig.setCarryBombVisible(false);
        entry.rig.setHitFlash(false);
        entry.rig.root.visible = true;
        if (entry.petRig) {
          entry.petRig.root.visible = true;
        }
      } else if (snapshot.phase === 'playing' && !isSelf && !isHostSimulatedBot) {
        entry.targetX = p.x;
        entry.targetY = p.y;
        entry.targetZ = p.z;
        entry.targetYaw = p.yaw;
        entry.rig.applyWeight(p.weight);
        if (p.activePowerUps?.shield) {
          entry.rig.setShieldVisible(true, 'powerup');
        } else if (p.passiveShieldActive) {
          entry.rig.setShieldVisible(true, 'sahurnya');
        } else {
          entry.rig.setShieldVisible(false);
        }
        entry.rig.setPoisonAuraVisible((p.poisonChain ?? 0) >= 2);
        entry.rig.setCarryBombVisible(Boolean(p.carryingBomb));
        const vis = p.alive || p.y > -9;
        entry.rig.root.visible = vis;
        if (entry.petRig) entry.petRig.root.visible = vis;
      }
    });

    if (snapshot.phase === 'lobby' || snapshot.phase === 'countdown' || snapshot.phase === 'voting') {
      this.setPodiumVisible(false);
      this.arena?.setDualPlatformMode(false, 1, 0);
      this.emitProjectedOnlineTags();
    }

    if (snapshot.phase === 'playing') {
      if (this.state !== 'online_playing') {
        this.enterOnlinePlaying(snapshot);
      } else if (snapshot.hostId === this.onlineSelfId && this.onlineBotSims.size === 0) {
        // Host migrated mid-match: adopt bot simulations seamlessly
        this.initOnlineBotSimsFromSnapshot(snapshot);
      }
    } else if (
      (snapshot.phase === 'lobby' || snapshot.phase === 'countdown' || snapshot.phase === 'voting') &&
      this.state !== 'online_lobby'
    ) {
      this.clearEntities();
      this.clearOnlineScene(false);
      this.onlineBotSims.clear();
      this.setPodiumVisible(false);
      this.applyArenaAtmosphere(snapshot.mapId);
      AudioEngine.stopDanceTrack(false);
      this.popups = [];
      this.quipText = null;
      if (this.arena) {
        this.arena.setDualPlatformMode(false, 1, 0);
        this.arena.platformGroup.scale.set(1, 1, 1);
        this.arena.platformGroup.position.set(0, 0, 0);
        this.arena.halfIceOverlay.visible = false;
      }
      this.setState('online_lobby');
      AudioEngine.setMusicTheme('lobby');
    } else if (
      snapshot.phase === 'results' &&
      this.state !== 'online_podium' &&
      this.state !== 'online_results'
    ) {
      this.keysHeld.clear();
      // Fallback if snapshot arrives without full results
      const ranked = [...visiblePlayers]
        .sort((a, b) => b.weight - a.weight)
        .map((p, idx) => ({
          id: p.id,
          nickname: p.nickname,
          clanTag: p.clanTag ?? null,
          characterId: p.characterId,
          skinId: p.skinId,
          petId: p.petId ?? null,
          team: p.team,
          place: idx + 1,
          weight: Math.round(p.weight),
          maxWeight: Math.round(p.maxWeight),
          score: Math.round(p.score),
          burgersEaten: p.burgersEaten,
          junkEaten: p.junkEaten,
          hitsTaken: p.hitsTaken,
          coinsEarned: 0,
          alive: p.alive,
          titleKey: 'survivor' as const,
          isWinner: idx === 0,
          victoryAnim: p.victoryAnim,
          defeatAnim: p.defeatAnim,
        }));
      this.enterOnlinePodium({
        mode: snapshot.mode,
        winnerId: ranked[0]?.id ?? null,
        winnerTeam: null,
        teamWeights: { red: 0, blue: 0 },
        standings: ranked,
      });
    }
  }

  enterOnlinePodium(results: OnlineMatchResults) {
    this.keysHeld.clear();
    AudioEngine.stopDanceTrack(false);
    this.clearOnlineScene(false);
    this.popups = [];
    this.quipText = null;
    if (this.arena) {
      this.arena.setDualPlatformMode(false, 1, 0);
      this.arena.platformGroup.scale.set(1, 1, 1);
      this.arena.platformGroup.position.set(0, 0, 0);
      this.arena.halfIceOverlay.visible = false;
    }

    const { pedestals } = this.ensurePodiumStage();
    this.setPodiumVisible(true);
    this.onlinePodiumWinners.clear();
    this.onlinePodiumPlaces.clear();
    this.podiumConfettiAccum = 0;
    this.podiumFireworkAccum = 0;
    this.podiumAshAccum = 0;
    this.podiumFlyInElapsed = 0;

    const sorted = [...results.standings].sort((a, b) => a.place - b.place);
    const wingPositions = [
      { x: 3.55, y: 0, z: -1.65 },
      { x: -3.55, y: 0, z: -1.65 },
      { x: 4.5, y: 0, z: -1.9 },
    ];

    sorted.forEach((rp, idx) => {
      const entry = this.onlinePlayers.get(rp.id);
      if (!entry) return;
      const place = idx + 1;
      this.onlinePodiumPlaces.set(rp.id, place);
      const isWinner =
        rp.isWinner !== undefined
          ? rp.isWinner
          : results.winnerTeam
            ? rp.team === results.winnerTeam
            : rp.id === results.winnerId || rp.place === 1;
      if (isWinner) this.onlinePodiumWinners.add(rp.id);

      let px = 0;
      let py = 0;
      let pz = 0;
      let rotY = 0;
      let showcase: VictoryAnimId | DefeatAnimId | 'crying_floor';
      if (idx < 3) {
        px = pedestals[idx].x;
        py = pedestals[idx].topY;
        pz = pedestals[idx].z;
        rotY = 0;
        showcase = isWinner
          ? (rp.victoryAnim ?? 'victory_dance')
          : (rp.defeatAnim ?? 'defeat_sigh');
      } else {
        const wing = wingPositions[(idx - 3) % wingPositions.length];
        px = wing.x;
        py = wing.y;
        pz = wing.z;
        rotY = -0.25;
        showcase = idx === 3 ? 'crying_floor' : (rp.defeatAnim ?? 'defeat_sigh');
      }

      entry.renderX = px;
      entry.renderY = py;
      entry.renderZ = pz;
      entry.targetX = px;
      entry.targetY = py;
      entry.targetZ = pz;
      entry.rig.root.visible = true;
      entry.rig.root.position.set(px, py, pz);
      entry.rig.root.rotation.y = rotY;
      entry.rig.applyWeight(Math.max(60, rp.maxWeight));
      entry.rig.setHitFlash(false);
      entry.rig.setShieldVisible(false);
      entry.rig.setGravityAuraVisible(false);
      entry.rig.setPoisonAuraVisible(false);
      entry.rig.setCarryBombVisible(false);
      entry.rig.setEndAnimShowcase(showcase);
      if (entry.petRig) {
        entry.petRig.root.visible = true;
        entry.petRig.root.position.set(px + (idx === 3 ? 0.9 : 0.88), py + 0.05, pz - 0.28);
        entry.petRig.root.rotation.y = rotY;
      }
    });

    const selfWon = this.onlineSelfId ? this.onlinePodiumWinners.has(this.onlineSelfId) : true;
    this.onlinePodiumVictory = selfWon;
    this.applyPodiumAtmosphere(selfWon);
    this.camera.position.set(selfWon ? -4.8 : 4.8, 1.75, 13.0);
    this.camera.lookAt(0, 1.9, 0.1);
    if (selfWon) {
      AudioEngine.playVictory();
      this.particles.emitFirework(pedestals[0].x - 3.4, 4.3, -0.4, 0xfacc15, 24);
      this.particles.emitFirework(pedestals[0].x + 3.4, 4.3, -0.4, 0x38bdf8, 24);
      this.particles.emitConfetti(0, 5.1, 0.15, 24);
    } else {
      AudioEngine.playDefeat();
      this.particles.emitAshAndEmbers(0, 4.9, 0.2, 24);
    }

    this.setState('online_podium');
    this.emitProjectedOnlineTags();
  }

  applyOnlineMatchTick(tick: OnlineMatchTickPayload) {
    if (this.state !== 'online_playing') return;
    this.onlineTimeRemaining = tick.timeRemaining;
    this.onlineElapsed = tick.elapsedTime;
    this.platformOffsetX = tick.platformOffsetX;
    this.platformOffsetZ = tick.platformOffsetZ;
    this.windX = tick.windX;
    this.windZ = tick.windZ;
    this.onlineIsDualPlatform = Boolean(tick.isDualPlatform);
    this.onlinePlatformGapOffset = tick.platformGapOffset ?? this.onlinePlatformGapOffset;
    this.onlineRimWarningSec = tick.rimCollapseWarningSec ?? 0;
    this.currentPlatformRadius = MAPS[this.mapId].baseRadius * tick.platformScale;

    if (this.arena) {
      if (this.onlineIsDualPlatform) {
        this.arena.setDualPlatformMode(true, tick.platformScale, this.onlinePlatformGapOffset);
      } else {
        this.arena.setDualPlatformMode(false, tick.platformScale, 0);
        this.arena.platformGroup.scale.set(tick.platformScale, 1, tick.platformScale);
        this.arena.platformGroup.position.set(tick.platformOffsetX, 0, tick.platformOffsetZ);
      }
    }

    for (const p of tick.players) {
      const entry = this.onlinePlayers.get(p.id);
      if (!entry) continue;
      entry.data = {
        ...entry.data,
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.vx,
        vz: p.vz,
        yaw: p.yaw,
        anim: p.anim,
        dashing: p.dashing,
        weight: p.weight,
        maxWeight: p.maxWeight,
        score: p.score,
        alive: p.alive,
        connected: p.connected,
        activePowerUps: p.activePowerUps,
        emoteText: p.emoteText,
        emoteUntil: p.emoteUntil,
        poisonChain: p.poisonChain,
        cleanseStreak: p.cleanseStreak,
        carryingBomb: p.carryingBomb,
      };
      entry.targetX = p.x;
      entry.targetY = p.y;
      entry.targetZ = p.z;
      entry.targetYaw = p.yaw;
      entry.rig.applyWeight(p.weight);
      if (p.activePowerUps.shield) {
        entry.rig.setShieldVisible(true, 'powerup');
      } else if (p.passiveShieldActive) {
        entry.rig.setShieldVisible(true, 'sahurnya');
      } else {
        entry.rig.setShieldVisible(false);
      }
      entry.rig.setPoisonAuraVisible((p.poisonChain ?? 0) >= 2);
      entry.rig.setCarryBombVisible(Boolean(p.carryingBomb));
      entry.rig.root.visible = p.alive || p.y > -9;
    }

    // Sync Junk
    const junkIds = new Set(tick.junk.map((j) => j.id));
    for (const [id, item] of this.onlineJunk.entries()) {
      if (!junkIds.has(id)) {
        this.scene.remove(item.group);
        disposeObjectTree(item.group);
        this.onlineJunk.delete(id);
      }
    }
    for (const j of tick.junk) {
      let item = this.onlineJunk.get(j.id);
      if (!item) {
        const group = new THREE.Group();
        group.add(buildJunkFoodMesh(j.foodId), createContactShadow(0.55));
        group.position.set(j.x, 0.15, j.z);
        this.scene.add(group);
        item = { group, foodId: j.foodId, targetX: j.x, targetZ: j.z, age: 0 };
        this.onlineJunk.set(j.id, item);
      } else {
        item.targetX = j.x;
        item.targetZ = j.z;
      }
    }

    // Sync PowerUps
    const puIds = new Set(tick.powerUps.map((p) => p.id));
    for (const [id, pu] of this.onlinePowerUps.entries()) {
      if (!puIds.has(id)) {
        this.scene.remove(pu.group);
        disposeObjectTree(pu.group);
        this.onlinePowerUps.delete(id);
      }
    }
    for (const p of tick.powerUps) {
      if (!this.onlinePowerUps.has(p.id)) {
        const group = buildPowerUpMesh(p.type);
        group.add(createContactShadow(0.55));
        group.position.set(p.x, 0, p.z);
        this.scene.add(group);
        this.onlinePowerUps.set(p.id, { group, type: p.type, age: 0 });
      }
    }

    // Sync Arena Coins
    const coinList = tick.coins ?? [];
    const coinIds = new Set(coinList.map((c) => c.id));
    for (const [id, c] of this.onlineCoins.entries()) {
      if (!coinIds.has(id)) {
        this.scene.remove(c.group);
        disposeObjectTree(c.group);
        this.onlineCoins.delete(id);
      }
    }
    for (const c of coinList) {
      if (!this.onlineCoins.has(c.id)) {
        const group = new THREE.Group();
        group.add(buildGoldenCoinMesh(), createContactShadow(0.45));
        group.position.set(c.x, 0, c.z);
        this.scene.add(group);
        this.onlineCoins.set(c.id, { group, amount: c.amount, age: 0 });
      }
    }

    // Sync Mega-Colas
    const colaList: OnlineMegaColaEntity[] = tick.megaColas ?? [];
    const colaIds = new Set(colaList.map((mc) => mc.id));
    for (const [id, mc] of this.onlineMegaColas.entries()) {
      if (!colaIds.has(id)) {
        this.scene.remove(mc.group);
        disposeObjectTree(mc.group);
        this.onlineMegaColas.delete(id);
      }
    }
    for (const mc of colaList) {
      if (!this.onlineMegaColas.has(mc.id)) {
        const group = new THREE.Group();
        group.add(buildMegaColaMesh(), createContactShadow(0.58));
        group.position.set(mc.x, 0, mc.z);
        this.scene.add(group);
        this.onlineMegaColas.set(mc.id, { group, age: 0 });
      }
    }

    // Sync Boss Bombs
    const bombList: OnlineBurgerBombEntity[] = tick.burgerBombs ?? [];
    const bombIds = new Set(bombList.map((b) => b.id));
    for (const [id, b] of this.onlineBurgerBombs.entries()) {
      if (!bombIds.has(id)) {
        this.scene.remove(b.group);
        disposeObjectTree(b.group);
        this.onlineBurgerBombs.delete(id);
      }
    }
    for (const b of bombList) {
      if (!this.onlineBurgerBombs.has(b.id)) {
        const group = new THREE.Group();
        group.add(buildBurgerBombMesh(), createContactShadow(0.58));
        group.position.set(b.x, 0, b.z);
        this.scene.add(group);
        this.onlineBurgerBombs.set(b.id, { group, age: 0 });
      }
    }

    // Sync Boss Chests
    const chestList: OnlineBossChestEntity[] = tick.bossChests ?? [];
    const chestIds = new Set(chestList.map((c) => c.id));
    for (const [id, c] of this.onlineBossChests.entries()) {
      if (!chestIds.has(id)) {
        this.scene.remove(c.group);
        disposeObjectTree(c.group);
        this.onlineBossChests.delete(id);
      }
    }
    for (const c of chestList) {
      if (!this.onlineBossChests.has(c.id)) {
        const group = new THREE.Group();
        group.add(buildBossChestMesh(), createContactShadow(0.8));
        group.position.set(c.x, 0, c.z);
        this.scene.add(group);
        this.onlineBossChests.set(c.id, { group, age: 0 });
      }
    }

    // Sync Projectiles
    const projIds = new Set(tick.projectiles.map((pr) => pr.id));
    for (const [id, pr] of this.onlineProjectiles.entries()) {
      if (!projIds.has(id)) {
        this.scene.remove(pr.group);
        this.scene.remove(pr.ring);
        disposeObjectTree(pr.group);
        disposeObjectTree(pr.ring);
        this.onlineProjectiles.delete(id);
      }
    }
    for (const pr of tick.projectiles) {
      let item = this.onlineProjectiles.get(pr.id);
      if (!item) {
        const def = HEALTHY_FOODS.find((h) => h.id === pr.foodId) ?? HEALTHY_FOODS[0];
        const group = buildHealthyFoodMesh(pr.foodId);
        group.position.set(pr.x, pr.y, pr.z);
        this.scene.add(group);

        const ringGeo = new THREE.RingGeometry(def.radius * 0.7, def.radius * 1.1, 20);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(pr.x, 0.04, pr.z);
        this.scene.add(ring);

        item = { group, ring, foodId: pr.foodId, targetX: pr.x, targetY: pr.y, targetZ: pr.z };
        this.onlineProjectiles.set(pr.id, item);
      } else {
        item.targetX = pr.x;
        item.targetY = pr.y;
        item.targetZ = pr.z;
      }
    }

    // Sync Boss
    if (tick.boss) {
      if (!this.onlineBoss || this.onlineBoss.type !== tick.boss.type) {
        if (this.onlineBoss) {
          this.scene.remove(this.onlineBoss.mesh);
          disposeObjectTree(this.onlineBoss.mesh);
        }
        const mesh = buildBossMesh(tick.boss.type);
        this.scene.add(mesh);
        this.onlineBoss = {
          type: tick.boss.type,
          mesh,
          x: tick.boss.x,
          y: tick.boss.y,
          z: tick.boss.z,
          hp: tick.boss.hp ?? GAME_CONSTANTS.BOSS_MAX_HP,
          maxHp: tick.boss.maxHp ?? GAME_CONSTANTS.BOSS_MAX_HP,
        };
      }
      this.onlineBoss.x = tick.boss.x;
      this.onlineBoss.y = tick.boss.y;
      this.onlineBoss.z = tick.boss.z;
      this.onlineBoss.hp = tick.boss.hp ?? this.onlineBoss.hp;
      this.onlineBoss.maxHp = tick.boss.maxHp ?? this.onlineBoss.maxHp;
      this.onlineBoss.mesh.position.set(tick.boss.x, tick.boss.y, tick.boss.z);
      this.onlineBoss.mesh.lookAt(this.platformOffsetX, 1, this.platformOffsetZ);
    } else if (this.onlineBoss) {
      this.scene.remove(this.onlineBoss.mesh);
      disposeObjectTree(this.onlineBoss.mesh);
      this.onlineBoss = null;
      this.callbacks.onBossTagUpdate?.(null);
    }

    // Sync Interactive 9-Map Event visuals
    this.syncOnlineMapEventVisuals(tick.mapEvent ?? null);

    // Emit HUD snapshot for local player
    const self = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.data : undefined;
    const selfChar = self?.characterId ?? this.characterId;
    const selfPassives = getEffectiveFighterPassives(
      selfChar,
      self?.passiveUnlocked ?? this.unlockedPassives.has(selfChar),
    );
    const selfPoison = self?.poisonChain ?? 0;
    this.callbacks.onHudUpdate({
      weight: self ? Math.round(self.weight) : 60,
      maxWeight: self ? Math.round(self.maxWeight) : 60,
      targetWeight: GAME_CONSTANTS.TARGET_WEIGHT,
      score: self ? Math.round(self.score) : 0,
      combo: 0,
      comboTimer: 0,
      timeRemaining: tick.timeRemaining,
      elapsedTime: tick.elapsedTime,
      dashCooldownRatio: 1,
      activePowerUps: self ? { ...self.activePowerUps } : {},
      bossWarning: tick.boss ? tick.boss.type : null,
      bossTimer: 0,
      bossActive: Boolean(tick.boss),
      bossHp: tick.boss?.hp ?? 0,
      bossMaxHp: tick.boss?.maxHp ?? GAME_CONSTANTS.BOSS_MAX_HP,
      carryingBomb: Boolean(self?.carryingBomb),
      poisonChain: selfPoison,
      nextPoisonDamage: computeVeggieComboDamage(selfPoison + 1),
      cleanseStreak: self?.cleanseStreak ?? 0,
      cleanseTarget: GAME_CONSTANTS.CLEANSE_STREAK_TARGET,
      rimCollapseWarningSec: tick.rimCollapseWarningSec ?? 0,
      rimCollapsedTier: tick.rimCollapsedTier ?? 0,
      platformScale: tick.platformScale,
      windVector: { x: tick.windX, z: tick.windZ },
      quipText: this.quipText,
      quipMood: this.quipMood,
      quipCharacterId: selfChar,
      quipSeq: this.quipSeq,
      activeDebuff: null,
      debuffAlert: null,
      sahurnyaShield:
        selfPassives.autoShieldCooldownSec > 0
          ? {
              active: Boolean(self?.passiveShieldActive),
              cooldownRemaining: self?.passiveShieldActive ? 0 : 1,
              maxCooldown: selfPassives.autoShieldCooldownSec,
            }
          : null,
      specialChallengeStatus: null,
      runBoosters: { coinMult20: false, startWeight15: false },
      activeMapEvent: tick.mapEvent
        ? {
            id: tick.mapEvent.id,
            phase: tick.mapEvent.phase,
            remainingSec: Math.max(0, Math.ceil(tick.mapEvent.remainingSec)),
            durationSec: tick.mapEvent.durationSec,
          }
        : null,
      ghostSpookSec: Math.max(0, Math.ceil(this.onlineGhostSpookTimer)),
      caramelSlowActive: this.onlineCaramelSlowActive,
      skinAbility: this.buildSkinAbilityHudState(),
    });
  }

  applyOnlineMatchEvents(events: OnlineMatchEvent[]) {
    const dict = TRANSLATIONS[this.lang];
    for (const ev of events) {
      const isSelf = Boolean(ev.playerId && ev.playerId === this.onlineSelfId);
      if (ev.type === 'junk') {
        this.particles.emitBurst(
          ev.x,
          ev.y,
          ev.z,
          ev.isGolden ? 20 : 10,
          ev.isGolden ? 0xfacc15 : 0xf97316,
          ev.isGolden ? 8 : 5.5,
          0.95,
        );
        const jEntry = ev.playerId ? this.onlinePlayers.get(ev.playerId) : undefined;
        jEntry?.rig.setExpression('eat', 0.5);
        if (isSelf) {
          AudioEngine.playPickup(Boolean(ev.isGolden));
          this.spawnPopup(
            ev.isGolden ? dict.comicPopups.golden : `+${ev.delta ?? 5}kg`,
            ev.isGolden ? '#facc15' : '#fde047',
            ev.x,
            1.6,
            ev.z,
          );
        }
      } else if (ev.type === 'hit') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 14, 0x22c55e, 7, 1);
        const entry = ev.playerId ? this.onlinePlayers.get(ev.playerId) : undefined;
        if (entry) {
          entry.hitFlashTimer = 0.12;
          entry.rig.setHitFlash(true);
          entry.rig.setExpression('hurt', 0.8);
        }
        if (isSelf) {
          AudioEngine.playHit();
          this.trauma = Math.min(1, this.trauma + 0.52);
          this.spawnPopup(`-${ev.delta ?? 5}kg`, '#ef4444', ev.x, 2.0, ev.z);
        }
      } else if (ev.type === 'powerup') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 14, 0x38bdf8, 7, 1);
        if (isSelf) {
          AudioEngine.playPowerUp();
          const label = ev.powerUpType ? dict.hud.powerups[ev.powerUpType] : dict.comicPopups.powerup;
          this.spawnPopup(label, '#38bdf8', ev.x, 1.8, ev.z);
        }
      } else if (ev.type === 'shield_break') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 14, 0x2dd4bf, 8, 1);
        if (isSelf) {
          AudioEngine.playShieldAbsorb();
          this.spawnPopup('BLOCK!', '#2dd4bf', ev.x, 2, ev.z);
        }
      } else if (ev.type === 'belly_bump') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 12, 0xfbbf24, 6.5, 0.9);
        const involvesSelf =
          isSelf || Boolean(ev.otherPlayerId && ev.otherPlayerId === this.onlineSelfId);
        if (involvesSelf) {
          AudioEngine.playBellyBump((ev.delta ?? 8) / 8);
          this.trauma = Math.min(1, this.trauma + 0.25);
          this.spawnPopup('BOING!', '#fbbf24', ev.x, 1.9, ev.z);
        }
      } else if (ev.type === 'eliminate') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 22, 0xef4444, 8, 1.1);
        if (isSelf || this.onlineMode === 'last_standing') {
          AudioEngine.playEliminate();
        }
      } else if (ev.type === 'boss') {
        AudioEngine.playBossLaugh();
        this.spawnBossShockwave(ev.x, ev.z);
        this.spawnPopup(dict.comicPopups.boss, '#4ade80', ev.x, 3.2, ev.z);
      } else if (ev.type === 'respawn') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 12, 0xfacc15, 6, 0.9);
      } else if (ev.type === 'coin') {
        this.particles.emitBurst(ev.x, ev.y, ev.z, 16, 0xfacc15, 7, 1);
        if (isSelf) {
          AudioEngine.playPickup(true);
          this.spawnPopup(`+${ev.delta ?? 5} 🪙`, '#facc15', ev.x, 1.75, ev.z);
        }
      } else if (ev.type === 'map_event_warn') {
        AudioEngine.playMapEventWarning();
      } else if (ev.type === 'map_event_start') {
        this.playMapEventStartSfx(ev.mapEventId);
      } else if (ev.type === 'map_event_hit') {
        this.particles.emitBurst(ev.x, ev.y + 0.8, ev.z, 14, 0xf97316, 7.5, 1);
        const entry = ev.playerId ? this.onlinePlayers.get(ev.playerId) : undefined;
        if (entry) {
          entry.hitFlashTimer = 0.12;
          entry.rig.setHitFlash(true);
          entry.rig.setExpression('hurt', 0.8);
        }
        if (isSelf) {
          AudioEngine.playHit();
          this.trauma = Math.min(1, this.trauma + 0.45);
          if (ev.delta) {
            this.spawnPopup(`-${ev.delta}kg`, '#ef4444', ev.x, 2.0, ev.z);
          }
        }
      } else if (ev.type === 'ghost_spook') {
        this.particles.emitBurst(ev.x, ev.y + 1.0, ev.z, 14, 0x67e8f9, 6.5, 1);
        if (isSelf) {
          this.onlineGhostSpookTimer = 4.0;
          AudioEngine.playGhostSpook();
          this.spawnPopup('BOO!', '#a5f3fc', ev.x, 2.1, ev.z);
        }
      } else if (ev.type === 'caramel_slow') {
        this.particles.emitBurst(ev.x, ev.y + 0.4, ev.z, 10, 0xd97706, 5, 0.85);
        if (isSelf) {
          AudioEngine.playCaramelSplash();
        }
      } else if (ev.type === 'cola_cleanse') {
        this.particles.emitBurst(ev.x, ev.y + 0.9, ev.z, 22, 0x22d3ee, 8, 1.15);
        if (isSelf) {
          AudioEngine.playColaCleanse();
          this.spawnPopup('CLEANSED!', '#22d3ee', ev.x, 2.1, ev.z);
        }
      } else if (ev.type === 'bomb_pickup') {
        this.particles.emitBurst(ev.x, ev.y + 0.8, ev.z, 16, 0xf97316, 7, 1.0);
        if (isSelf) {
          AudioEngine.playBombPickup();
          this.spawnPopup('💣 BOMB!', '#fb923c', ev.x, 1.9, ev.z);
        }
      } else if (ev.type === 'boss_hit') {
        this.particles.emitBurst(ev.x, ev.y + 0.5, ev.z, 28, 0xf97316, 10, 1.3);
        AudioEngine.playBossHit();
        this.trauma = Math.min(1, this.trauma + 0.45);
        this.spawnPopup('💥 -1 HP!', '#f97316', ev.x, ev.y + 1.4, ev.z);
      } else if (ev.type === 'boss_chest_spawn') {
        this.particles.emitBurst(ev.x, 1.2, ev.z, 26, 0xfacc15, 8.5, 1.2);
        this.spawnPopup('🏆 BOSS DEFEATED!', '#facc15', ev.x, 2.6, ev.z);
      } else if (ev.type === 'chest_pickup') {
        this.particles.emitBurst(ev.x, ev.y + 0.9, ev.z, 28, 0xfacc15, 9, 1.25);
        if (isSelf) {
          AudioEngine.playChestPickup();
          this.spawnPopup(
            `+${GAME_CONSTANTS.BOSS_CHEST_COINS}🪙 +${GAME_CONSTANTS.BOSS_CHEST_WEIGHT}kg!`,
            '#fde047',
            ev.x,
            2.2,
            ev.z,
          );
        }
      }
    }
  }

  private spawnBossShockwave(ox: number, oz: number) {
    const group = new THREE.Group();
    group.position.set(ox, 0.09, oz);

    const outerGeo = new THREE.RingGeometry(0.75, 1.0, 56);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff2222,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ringMesh = new THREE.Mesh(outerGeo, outerMat);

    const coreGeo = new THREE.RingGeometry(0.89, 0.98, 56);
    coreGeo.rotateX(-Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffb4a2,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowMesh = new THREE.Mesh(coreGeo, coreMat);
    glowMesh.position.y = 0.01;

    group.add(ringMesh, glowMesh);
    group.scale.set(0.8, 1, 0.8);
    this.scene.add(group);

    this.trauma = Math.min(1, this.trauma + 0.42);
    this.particles.emitBurst(ox, 0.6, oz, 22, 0xef4444, 9, 1.15);

    this.shockwaves.push({
      group,
      ringMesh,
      glowMesh,
      ox,
      oz,
      radius: 0.8,
      maxRadius: this.currentPlatformRadius * 2.5 + 10,
      hitPlayer: false,
    });
  }

  private updateShockwaves(dt: number, applyPush: boolean) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      const prevRadius = w.radius;
      w.radius += dt * 26;
      const progress = w.radius / w.maxRadius;

      w.group.scale.set(w.radius, 1, w.radius);
      const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
      (w.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.8 * alpha;
      (w.glowMesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * alpha;

      if (applyPush && !w.hitPlayer) {
        const dist = Math.hypot(this.px - w.ox, this.pz - w.oz);
        if (w.radius >= dist - 0.55 && prevRadius <= dist + 0.9) {
          w.hitPlayer = true;
          if (this.isBobGodInvuln()) {
            this.particles.emitBurst(this.px, this.py + 0.8, this.pz, 10, 0xfef08a, 6, 0.8);
          } else if (this.py >= 1.15) {
            this.waveJumpsCount += 1;
          } else if (this.dashTimer <= 0) {
            if (this.sahurnyaShieldActive) {
              this.consumeSahurnyaShield();
            } else {
              this.bossShockwaveHitCount += 1;
              const push = computeShockwavePush(
                this.px,
                this.pz,
                w.ox,
                w.oz,
                this.weight,
                this.characterId,
                this.isPassiveUnlocked(),
              );
              this.vx += push.vx;
              this.vz += push.vz;
              this.vy = Math.max(this.vy, push.vy);
              this.grounded = false;
              this.trauma = Math.min(1, this.trauma + 0.22);
              this.particles.emitBurst(this.px, this.py + 0.6, this.pz, 14, 0xef4444, 7, 0.9);
            }
          }
          this.shockwavesSurvived += 1;
        } else if (w.radius > dist + 1.2) {
          w.hitPlayer = true;
          this.shockwavesSurvived += 1;
        }
      }

      if (w.radius >= w.maxRadius) {
        this.scene.remove(w.group);
        w.ringMesh.geometry.dispose();
        (w.ringMesh.material as THREE.Material).dispose();
        w.glowMesh.geometry.dispose();
        (w.glowMesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  leaveOnline() {
    this.clearEntities();
    this.clearOnlineScene(true);
    this.onlineBotSims.clear();
    this.setPodiumVisible(false);
    AudioEngine.stopDanceTrack(false);
    this.onlineSelfId = null;
    this.onlineHostId = null;
    this.onlineSpectator = false;
    this.callbacks.onOnlineTagsUpdate?.([]);
    if (this.playerRig) this.playerRig.root.visible = true;
    this.returnToLobby();
  }

  private clearOnlineScene(clearPlayers: boolean) {
    for (const j of this.onlineJunk.values()) {
      this.scene.remove(j.group);
      disposeObjectTree(j.group);
    }
    for (const pu of this.onlinePowerUps.values()) {
      this.scene.remove(pu.group);
      disposeObjectTree(pu.group);
    }
    for (const c of this.onlineCoins.values()) {
      this.scene.remove(c.group);
      disposeObjectTree(c.group);
    }
    for (const mc of this.onlineMegaColas.values()) {
      this.scene.remove(mc.group);
      disposeObjectTree(mc.group);
    }
    for (const bb of this.onlineBurgerBombs.values()) {
      this.scene.remove(bb.group);
      disposeObjectTree(bb.group);
    }
    for (const bc of this.onlineBossChests.values()) {
      this.scene.remove(bc.group);
      disposeObjectTree(bc.group);
    }
    for (const pr of this.onlineProjectiles.values()) {
      this.scene.remove(pr.group);
      this.scene.remove(pr.ring);
      disposeObjectTree(pr.group);
      disposeObjectTree(pr.ring);
    }
    this.onlineJunk.clear();
    this.onlinePowerUps.clear();
    this.onlineCoins.clear();
    this.onlineMegaColas.clear();
    this.onlineBurgerBombs.clear();
    this.onlineBossChests.clear();
    this.onlineProjectiles.clear();
    this.onlineTrailAccums.clear();
    this.clearShockwaves();
    this.clearMapEventHazards();
    this.onlineMapEventSnapshot = null;
    this.onlineGhostSpookTimer = 0;
    this.onlineCaramelSlowActive = false;
    if (this.arena) {
      this.arena.halfIceOverlay.visible = false;
      this.arena.setDualPlatformMode(false, 1, 0);
    }
    if (this.onlineBoss) {
      this.scene.remove(this.onlineBoss.mesh);
      disposeObjectTree(this.onlineBoss.mesh);
      this.onlineBoss = null;
    }
    this.callbacks.onBossTagUpdate?.(null);
    if (clearPlayers) {
      for (const entry of this.onlinePlayers.values()) {
        this.scene.remove(entry.rig.root);
        disposeObjectTree(entry.rig.root);
        if (entry.petRig) {
          this.scene.remove(entry.petRig.root);
          disposeObjectTree(entry.petRig.root);
        }
      }
      this.onlinePlayers.clear();
    }
  }

  private updateOnlineLobby(dt: number) {

    const playerCount = Math.max(1, this.onlinePlayers.size);
    const portraitBoost =
      this.camera.aspect < 1
        ? (1 / Math.max(0.44, this.camera.aspect) - 1) * 5.2
        : 0;
    const camDist = 6.2 + Math.min(5.5, (playerCount - 1) * 0.85) + portraitBoost;
    this.chatShakeTimer = Math.max(0, this.chatShakeTimer - dt);
    const chatShakeLobby =
      this.chatShakeTimer > 0
        ? Math.sin(this.elapsedClock * 58) * (this.chatShakeTimer / 0.24) * 0.08
        : 0;
    const chatShakeLobbyY =
      this.chatShakeTimer > 0
        ? Math.cos(this.elapsedClock * 47) * (this.chatShakeTimer / 0.24) * 0.06
        : 0;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, 0, 5, dt);
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      2.9 + (playerCount > 4 ? 0.8 : 0) + portraitBoost * 0.25,
      5,
      dt,
    );
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camDist, 5, dt);
    this.camera.lookAt(chatShakeLobby, 1.35 + chatShakeLobbyY, 0);

    for (const entry of this.onlinePlayers.values()) {
      const emoting = entry.rig.isPlayingEmote();
      const rotYaw = emoting
        ? Math.atan2(this.camera.position.x - entry.targetX, this.camera.position.z - entry.targetZ)
        : this.onlineLobbyYaw;
      entry.rig.root.position.set(entry.targetX, 0, entry.targetZ);
      entry.rig.root.rotation.y = rotYaw;
      entry.rig.animate('idle', dt, this.elapsedClock, 0);
      if (entry.petRig) {
        const sideX = entry.targetX + Math.cos(rotYaw) * -0.95;
        const sideZ = entry.targetZ - Math.sin(rotYaw) * -0.95 - 0.3;
        entry.petRig.root.position.set(sideX, 0, sideZ);
        entry.petRig.root.rotation.y = rotYaw;
        entry.petRig.animate(this.elapsedClock, dt);
      }
    }

    this.onlineTagsAccum += dt;
    if (this.onlineTagsAccum >= 0.05) {
      this.onlineTagsAccum = 0;
      this.emitProjectedOnlineTags();
    }
  }

  private updateOnlineBotSims(dt: number) {
    const r = Math.max(2.2, (MAPS[this.mapId]?.baseRadius ?? 11) * this.onlinePlatformScale - 1.8);
    const allowRespawn = this.onlineIsDualPlatform
      ? this.onlineRuleMode === 'target_race'
      : this.onlineMode !== 'last_standing';

    for (const [botId, sim] of this.onlineBotSims.entries()) {
      const entry = this.onlinePlayers.get(botId);
      if (!entry) continue;
      const deckX = this.onlineIsDualPlatform
        ? entry.data.team === 'red'
          ? this.onlinePlatformGapOffset
          : -this.onlinePlatformGapOffset
        : 0;

      if (!sim.alive) {
        if (allowRespawn && sim.respawnTimer > 0) {
          sim.respawnTimer -= dt;
          if (sim.respawnTimer <= 0) {
            sim.alive = true;
            sim.x = deckX + (Math.random() - 0.5) * 2;
            sim.z = (Math.random() - 0.5) * 2;
            sim.y = 0;
            sim.vx = 0;
            sim.vz = 0;
            sim.weight = GAME_CONSTANTS.START_WEIGHT;
          }
        }
        entry.targetX = sim.x;
        entry.targetY = sim.y;
        entry.targetZ = sim.z;
        entry.renderX = sim.x;
        entry.renderY = sim.y;
        entry.renderZ = sim.z;
        entry.data = { ...entry.data, alive: sim.alive, weight: sim.weight, maxWeight: sim.maxWeight, score: sim.score };
        entry.rig.root.visible = sim.alive;
        if (entry.petRig) entry.petRig.root.visible = sim.alive;
        continue;
      }

      sim.survivalTime += dt;
      sim.dirTimer -= dt;
      if (sim.dirTimer <= 0) {
        sim.dirTimer = 1.0 + Math.random() * 1.4;
        const distFromDeck = Math.hypot(sim.x - deckX, sim.z);
        if (distFromDeck > r * 0.68) {
          sim.dirAngle = Math.atan2(-sim.z, deckX - sim.x) + (Math.random() - 0.5) * 0.6;
        } else {
          sim.dirAngle = Math.random() * Math.PI * 2;
        }
      }

      const botStats = computePlayerStats(sim.weight, entry.data.characterId, false);
      const speed = Math.min(7.5, botStats.moveSpeed * 0.85);
      sim.vx = THREE.MathUtils.damp(sim.vx, Math.cos(sim.dirAngle) * speed, 8, dt);
      sim.vz = THREE.MathUtils.damp(sim.vz, Math.sin(sim.dirAngle) * speed, 8, dt);
      sim.x += sim.vx * dt;
      sim.z += sim.vz * dt;
      const distAfter = Math.hypot(sim.x - deckX, sim.z);
      if (distAfter > r) {
        sim.x = deckX + ((sim.x - deckX) / distAfter) * r;
        sim.z = (sim.z / distAfter) * r;
        sim.dirAngle += Math.PI * 0.75;
      }
      if (Math.hypot(sim.vx, sim.vz) > 0.3) {
        sim.yaw = Math.atan2(sim.vx, sim.vz);
      }

      // Simulated junk eating & veggie dodging on bot's platform
      sim.foodTimer -= dt;
      if (sim.foodTimer <= 0) {
        sim.foodTimer = 1.8 + Math.random() * 1.5;
        const gain = 4 + Math.floor(Math.random() * 5);
        sim.weight += gain;
        sim.maxWeight = Math.max(sim.maxWeight, sim.weight);
        sim.junkEaten += 1;
        if (Math.random() < 0.35) sim.burgersEaten += 1;
        sim.score += Math.round(gain * 18);
      }
      sim.hitTimer -= dt;
      if (sim.hitTimer <= 0) {
        sim.hitTimer = 4.2 + Math.random() * 3.8;
        if (Math.random() < 0.45) {
          const loss = 6 + Math.floor(Math.random() * 6);
          sim.weight = clampWeight(sim.weight - loss);
          sim.hitsTaken += 1;
          if (sim.weight <= GAME_CONSTANTS.MIN_WEIGHT) {
            sim.alive = false;
            sim.respawnTimer = allowRespawn ? 2.0 : 0;
            this.onlineLastSyncDirty = true;
          }
        }
      }

      entry.targetX = sim.x;
      entry.targetY = sim.y;
      entry.targetZ = sim.z;
      entry.targetYaw = sim.yaw;
      entry.renderX = sim.x;
      entry.renderY = sim.y;
      entry.renderZ = sim.z;
      entry.renderYaw = sim.yaw;
      entry.data = {
        ...entry.data,
        x: sim.x,
        y: sim.y,
        z: sim.z,
        vx: sim.vx,
        vz: sim.vz,
        yaw: sim.yaw,
        anim: Math.hypot(sim.vx, sim.vz) > 0.6 ? 'run' : 'idle',
        weight: sim.weight,
        maxWeight: sim.maxWeight,
        score: sim.score,
        burgersEaten: sim.burgersEaten,
        junkEaten: sim.junkEaten,
        hitsTaken: sim.hitsTaken,
        alive: sim.alive,
      };
      entry.rig.root.visible = sim.alive;
      entry.rig.applyWeight(sim.weight);
      entry.rig.root.position.set(sim.x, sim.y, sim.z);
      entry.rig.root.rotation.y = sim.yaw;
      entry.rig.shadowDisc.visible = sim.alive;
      entry.rig.shadowDisc.position.y = 0.02;
      entry.rig.animate(entry.data.anim, dt, this.elapsedClock, Math.min(1.2, Math.hypot(sim.vx, sim.vz) / 7.5));
      if (entry.petRig) entry.petRig.root.visible = sim.alive;
    }
  }

  private updateOnlinePlaying(dt: number) {
    const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
    const selfTeam = selfEntry?.data.team;
    const cameraSideSign: 1 | -1 =
      this.onlineIsDualPlatform && selfTeam === 'red' ? -1 : 1;

    const ownDeckX = this.onlineIsDualPlatform
      ? selfTeam === 'red'
        ? this.onlinePlatformGapOffset
        : -this.onlinePlatformGapOffset
      : 0;
    if (this.onlineIsDualPlatform) {
      this.platformOffsetX = ownDeckX;
      this.platformOffsetZ = 0;
    }

    if (this.onlineGhostSpookTimer > 0) {
      this.onlineGhostSpookTimer = Math.max(0, this.onlineGhostSpookTimer - dt);
    }

    // Hitstop pauses simulation briefly on heavy hit while preserving camera trauma & particles
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.elapsedTime += dt;
      this.onlineElapsed += dt;
      this.onlineTimeRemaining = Math.max(0, this.onlineTimeRemaining - dt);
      this.noHitTimer += dt;
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer -= dt;
        if (this.hitFlashTimer <= 0) selfEntry?.rig.setHitFlash(false);
      }
      if (this.hurtAnimTimer > 0) this.hurtAnimTimer -= dt;
      if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      if (this.jumpBufferedTimer > 0) this.jumpBufferedTimer -= dt;
      if (this.dashBufferedTimer > 0) this.dashBufferedTimer -= dt;
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }
      if (this.quipTimer > 0) {
        this.quipTimer -= dt;
        if (this.quipTimer <= 0) this.quipText = null;
      }

      this.updateSkinAbilities(dt);

      for (const [otherId, cd] of this.onlineBumpCooldowns.entries()) {
        if (cd <= dt) this.onlineBumpCooldowns.delete(otherId);
        else this.onlineBumpCooldowns.set(otherId, cd - dt);
      }

      for (const key of POWERUPS) {
        const val = this.powerUpTimers[key];
        if (val && val > 0) {
          this.powerUpTimers[key] = Math.max(0, val - dt);
          if (this.powerUpTimers[key] === 0) delete this.powerUpTimers[key];
        }
      }

      const selfPassives = getEffectiveFighterPassives(
        selfEntry?.data.characterId ?? this.characterId,
        Boolean(selfEntry?.data.passiveUnlocked),
      );
      if (selfPassives.autoShieldCooldownSec > 0 && !this.sahurnyaShieldActive) {
        this.sahurnyaShieldCooldown = Math.max(0, this.sahurnyaShieldCooldown - dt);
        if (this.sahurnyaShieldCooldown <= 0) {
          this.sahurnyaShieldActive = true;
          AudioEngine.playPowerUp();
          this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 14, 0x2dd4bf, 6, 0.9);
          this.onlineLastSyncDirty = true;
        }
      }

      if (selfEntry) {
        if (this.powerUpTimers.shield) {
          selfEntry.rig.setShieldVisible(true, 'powerup');
        } else if (this.sahurnyaShieldActive) {
          selfEntry.rig.setShieldVisible(true, 'sahurnya');
        } else {
          selfEntry.rig.setShieldVisible(false);
        }
      }

      if (!this.onlineSpectator && this.onlineSelfAlive) {
        this.updateMapMechanics(dt);
        this.updateMapEvents(dt);
        this.updatePlayerPhysics(dt, { isOnline: true, cameraSideSign });
        this.updateSpawners(dt);
        this.updateJunkItems(dt);
        this.updateCoinItems(dt);
        this.updateMegaColaItems(dt);
        this.updatePowerUps(dt);
        this.updateBurgerBombs(dt);
        this.updateBossChests(dt);
        this.updateProjectiles(dt);
        this.updateBossWave(dt);
        this.updateShockwaves(dt, true);

        // Same-platform Belly Bump collisions with other alive players
        for (const other of this.onlinePlayers.values()) {
          if (other.data.id === this.onlineSelfId || !other.data.alive || other.data.spectator) continue;
          if (this.onlineIsDualPlatform && other.data.team !== selfTeam) continue;
          if (this.onlineBumpCooldowns.has(other.data.id)) continue;
          const dist = Math.hypot(this.px - other.renderX, this.pz - other.renderZ);
          if (dist < 1.35 && Math.abs(this.py - other.renderY) < 1.25) {
            this.onlineBumpCooldowns.set(other.data.id, 0.45);
            if (this.isBobGodInvuln()) {
              this.particles.emitBurst(this.px, this.py + 0.8, this.pz, 10, 0xfef08a, 6, 0.8);
              continue;
            }
            const bump = computeBellyBumpImpulse({
              weightA: this.weight,
              weightB: other.data.weight,
              xA: this.px,
              zA: this.pz,
              xB: other.renderX,
              zB: other.renderZ,
              charA: selfEntry?.data.characterId ?? this.characterId,
              charB: other.data.characterId,
              passAUnlocked: Boolean(selfEntry?.data.passiveUnlocked),
              passBUnlocked: Boolean(other.data.passiveUnlocked),
              dashingA: this.dashTimer > 0,
              dashingB: other.data.dashing,
            });
            this.vx -= bump.nx * bump.impulseOnA;
            this.vz -= bump.nz * bump.impulseOnA;
            this.vy = Math.max(this.vy, 2.4);
            this.grounded = false;
            this.trauma = Math.min(1, this.trauma + 0.25);
            AudioEngine.playBellyBump(bump.impulseOnA / 8);
            this.particles.emitBurst(this.px, this.py + 0.7, this.pz, 12, 0xfbbf24, 6.5, 0.9);
            this.spawnPopup('BOING!', '#fbbf24', this.px, 1.9, this.pz);
            this.onlineLastSyncDirty = true;
          }
        }

        // Elimination / Respawn check
        const allowRespawn = this.onlineIsDualPlatform
          ? this.onlineRuleMode === 'target_race'
          : this.onlineMode !== 'last_standing';
        if (this.fellOff || this.weight <= GAME_CONSTANTS.MIN_WEIGHT) {
          this.onlineSelfAlive = false;
          this.onlineDeathElapsed = this.onlineElapsed;
          this.vx = 0;
          this.vz = 0;
          this.vy = 0;
          this.carryingBomb = false;
          this.poisonChain = 0;
          this.cleanseStreak = 0;
          selfEntry?.rig.setPoisonAuraVisible(false);
          selfEntry?.rig.setCarryBombVisible(false);
          this.particles.emitBurst(this.px, Math.max(0.5, this.py + 0.5), this.pz, 20, 0xef4444, 8, 1.1);
          if (allowRespawn) {
            this.onlineRespawnTimer = 2.0;
            AudioEngine.playHit();
          } else {
            this.onlineRespawnTimer = 0;
            AudioEngine.playEliminate();
          }
          // Sync death immediately to Firestore so host/opponents see elimination without delay
          if (selfEntry) {
            selfEntry.data = { ...selfEntry.data, alive: false, poisonChain: 0, cleanseStreak: 0 };
          }
          this.onlineSyncAccum = 0;
          this.onlineLastSyncDirty = false;
          const liveSnapshot = this.getLocalOnlineLiveState();
          const botSnapshot = this.getHostOnlineBotStates();
          if (this.callbacks.onOnlinePlayerEliminated) {
            this.callbacks.onOnlinePlayerEliminated(liveSnapshot, botSnapshot);
          } else {
            this.callbacks.onOnlineStateSync?.(liveSnapshot, botSnapshot);
          }
        }
      } else if (!this.onlineSpectator && this.onlineRespawnTimer > 0) {
        this.onlineRespawnTimer -= dt;
        if (this.onlineRespawnTimer <= 0) {
          this.onlineSelfAlive = true;
          this.onlineDeathElapsed = null;
          this.fellOff = false;
          this.walkBurnAccum = 0;
          this.sprintBurnAccum = 0;
          this.px = ownDeckX;
          this.py = 0;
          this.pz = 0;
          this.vx = 0;
          this.vy = 0;
          this.vz = 0;
          this.weight = GAME_CONSTANTS.START_WEIGHT;
          this.poisonChain = 0;
          this.cleanseStreak = 0;
          this.invulnTimer = 1.6;
          selfEntry?.rig.setPoisonAuraVisible(false);
          selfEntry?.rig.applyWeight(this.weight);
          this.particles.emitBurst(this.px, 1.0, this.pz, 14, 0xfacc15, 6, 0.9);
          this.onlineLastSyncDirty = true;
        }
      }
    }

    // Animate any remote/synced arena bombs
    for (const b of this.onlineBurgerBombs.values()) {
      b.age += dt;
      if (b.group.children[0]) {
        b.group.children[0].rotation.y += dt * 3.1;
        b.group.children[0].position.y = Math.sin(b.age * 5) * 0.12;
        animateClassicBombFx(b.group.children[0], this.elapsedClock);
      }
    }

    // Keep selfEntry synced to local simulation
    if (selfEntry) {
      selfEntry.renderX = this.px;
      selfEntry.renderY = this.py;
      selfEntry.renderZ = this.pz;
      selfEntry.targetX = this.px;
      selfEntry.targetY = this.py;
      selfEntry.targetZ = this.pz;
      selfEntry.renderYaw = this.facingYaw;
      selfEntry.targetYaw = this.facingYaw;
      selfEntry.rig.root.visible = this.onlineSelfAlive || this.py > -9;
      if (selfEntry.petRig) selfEntry.petRig.root.visible = selfEntry.rig.root.visible;
      selfEntry.data = {
        ...selfEntry.data,
        x: this.px,
        y: this.py,
        z: this.pz,
        vx: this.vx,
        vz: this.vz,
        yaw: this.facingYaw,
        weight: this.weight,
        maxWeight: this.maxWeight,
        score: this.score,
        alive: this.onlineSelfAlive,
        carryingBomb: this.carryingBomb,
        poisonChain: this.poisonChain,
        cleanseStreak: this.cleanseStreak,
        passiveShieldActive: this.sahurnyaShieldActive,
        activePowerUps: { ...this.powerUpTimers },
      };
    }

    // Host simulates AI bots locally
    if (this.onlineHostId === this.onlineSelfId) {
      this.updateOnlineBotSims(dt);
    }

    // Interpolate remote player rigs smoothly
    for (const entry of this.onlinePlayers.values()) {
      const isSelf = entry.data.id === this.onlineSelfId;
      const isSimulatedBot =
        this.onlineHostId === this.onlineSelfId &&
        entry.data.isBot &&
        this.onlineBotSims.has(entry.data.id);
      if (isSelf || isSimulatedBot) continue;

      if (entry.hitFlashTimer > 0) {
        entry.hitFlashTimer -= dt;
        if (entry.hitFlashTimer <= 0) entry.rig.setHitFlash(false);
      }

      entry.renderX = THREE.MathUtils.damp(entry.renderX, entry.targetX, 13, dt);
      entry.renderY = THREE.MathUtils.damp(entry.renderY, entry.targetY, 13, dt);
      entry.renderZ = THREE.MathUtils.damp(entry.renderZ, entry.targetZ, 13, dt);

      const emoting = entry.rig.isPlayingEmote();
      if (emoting) {
        entry.renderYaw = Math.atan2(
          this.camera.position.x - entry.renderX,
          this.camera.position.z - entry.renderZ,
        );
      } else {
        let diff = entry.targetYaw - entry.renderYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.renderYaw += diff * Math.min(1, dt * 13);
      }

      entry.rig.root.position.set(entry.renderX, entry.renderY, entry.renderZ);
      entry.rig.root.rotation.y = entry.renderYaw;

      let distFromCenter: number;
      if (this.onlineIsDualPlatform) {
        const deckCenterX = entry.data.team === 'red' ? this.onlinePlatformGapOffset : -this.onlinePlatformGapOffset;
        distFromCenter = Math.hypot(entry.renderX - deckCenterX, entry.renderZ);
      } else {
        distFromCenter = Math.hypot(
          entry.renderX - this.platformOffsetX,
          entry.renderZ - this.platformOffsetZ,
        );
      }
      entry.rig.shadowDisc.visible = distFromCenter <= this.currentPlatformRadius + 0.35 && entry.renderY >= 0;
      entry.rig.shadowDisc.position.y = -entry.renderY + 0.02;

      const horizSpeed = Math.hypot(entry.data.vx, entry.data.vz);
      const anim: OnlineAnimState = entry.data.anim || 'idle';
      entry.rig.setExpression(
        entry.data.dashing
          ? 'sprint'
          : anim === 'hurt'
            ? 'hurt'
            : anim === 'jump'
              ? 'jump'
              : 'idle',
      );
      entry.rig.animate(anim, dt, this.elapsedClock, Math.min(1.4, horizSpeed / 7.5));

      if (entry.petRig && entry.rig.root.visible) {
        const px = entry.renderX - Math.sin(entry.renderYaw) * 1.05 - Math.cos(entry.renderYaw) * 0.9;
        const pz = entry.renderZ - Math.cos(entry.renderYaw) * 1.05 + Math.sin(entry.renderYaw) * 0.9;
        entry.petX = THREE.MathUtils.damp(entry.petX, px, 7, dt);
        entry.petZ = THREE.MathUtils.damp(entry.petZ, pz, 7, dt);
        entry.petRig.root.position.set(entry.petX, Math.max(-0.4, entry.renderY * 0.65), entry.petZ);
        entry.petRig.root.rotation.y = entry.renderYaw;
        entry.petRig.animate(this.elapsedClock, dt);
      }

      if (entry.data.alive && anim === 'run' && entry.renderY <= 0.15) {
        const nextAcc = (this.onlineTrailAccums.get(entry.data.id) ?? 0) + dt;
        if (nextAcc >= 0.11) {
          this.onlineTrailAccums.set(entry.data.id, 0);
          this.particles.emitTrailStep(
            entry.data.trailId ?? 'dust',
            entry.renderX,
            entry.renderY,
            entry.renderZ,
          );
        } else {
          this.onlineTrailAccums.set(entry.data.id, nextAcc);
        }
      }
    }

    this.particles.update(dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.chatShakeTimer = Math.max(0, this.chatShakeTimer - dt);

    // Camera follows self (with mirrored Left/Right twin-deck framing in Dual-Platform mode)
    const focusX = !this.onlineSpectator && this.onlineSelfAlive ? this.px : ownDeckX;
    const focusY = !this.onlineSpectator && this.onlineSelfAlive ? Math.max(0, this.py) : 0;
    const focusZ = !this.onlineSpectator && this.onlineSelfAlive ? this.pz : this.platformOffsetZ;

    const targetCamX = this.onlineIsDualPlatform
      ? ownDeckX * 0.45 + focusX * 0.25
      : focusX * 0.45 + this.platformOffsetX * 0.4;
    const targetCamZ = this.onlineIsDualPlatform
      ? focusZ * 0.35 + cameraSideSign * 26.5
      : focusZ * 0.45 + 17.5 + this.platformOffsetZ * 0.4;
    const targetCamY = (this.onlineIsDualPlatform ? 15.8 : 12.0) + focusY * 0.3;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 6, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 6, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 6, dt);

    const shake = this.trauma * this.trauma * 0.65;
    const chatMicroShake =
      this.chatShakeTimer > 0
        ? Math.sin(this.elapsedClock * 56) * (this.chatShakeTimer / 0.24) * 0.14
        : 0;
    this.camera.lookAt(
      (this.onlineIsDualPlatform ? ownDeckX * 0.22 + focusX * 0.2 : focusX * 0.35 + this.platformOffsetX * 0.5) +
        (Math.random() * 2 - 1) * shake +
        chatMicroShake,
      1.1 + (Math.random() * 2 - 1) * shake + chatMicroShake * 0.7,
      focusZ * 0.35 + this.platformOffsetZ * 0.5,
    );

    this.updatePopups(dt);
    this.emitSoloBossTag();

    this.onlineTagsAccum += dt;
    if (this.onlineTagsAccum >= 0.045) {
      this.onlineTagsAccum = 0;
      this.emitProjectedOnlineTags();
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    // Sync local player (and host-simulated bots) to Firestore every ~450ms or at 150ms on major change
    this.onlineSyncAccum += dt;
    if (this.onlineSyncAccum >= 0.45 || (this.onlineLastSyncDirty && this.onlineSyncAccum >= 0.15)) {
      this.onlineSyncAccum = 0;
      this.onlineLastSyncDirty = false;
      this.callbacks.onOnlineStateSync?.(
        this.getLocalOnlineLiveState(),
        this.getHostOnlineBotStates(),
      );
    }
  }

  private updateOnlinePodium(dt: number) {
    for (const entry of this.onlinePlayers.values()) {
      entry.rig.animate('idle', dt, this.elapsedClock, 0);
      if (entry.petRig) entry.petRig.animate(this.elapsedClock, dt);
    }

    const portraitBoost =
      this.camera.aspect < 1
        ? (1 / Math.max(0.44, this.camera.aspect) - 1) * 5.8
        : 0;
    this.updatePodiumCameraAndFx(
      dt,
      this.onlinePodiumVictory,
      3.65 + portraitBoost * 0.25,
      8.8 + portraitBoost,
      2.0,
    );

    this.onlineTagsAccum += dt;
    if (this.onlineTagsAccum >= 0.08) {
      this.onlineTagsAccum = 0;
      this.emitProjectedOnlineTags();
    }
  }

  private updateOnlineResults(dt: number) {
    for (const entry of this.onlinePlayers.values()) {
      entry.rig.animate(entry.data.anim === 'victory' ? 'victory' : 'idle', dt, this.elapsedClock, 0);
      if (entry.petRig) entry.petRig.animate(this.elapsedClock, dt);
    }
    this.onlineTagsAccum += dt;
    if (this.onlineTagsAccum >= 0.1) {
      this.onlineTagsAccum = 0;
      this.emitProjectedOnlineTags();
    }
  }

  private emitProjectedOnlineTags() {
    if (!this.callbacks.onOnlineTagsUpdate) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const tags: ProjectedPlayerTag[] = [];
    const now = Date.now();

    for (const entry of this.onlinePlayers.values()) {
      if (!entry.rig.root.visible) continue;
      const headOffset = 2.45 + Math.max(0, (entry.data.weight - 60) / 140) * 0.45;
      _vec3
        .set(entry.rig.root.position.x, entry.rig.root.position.y + headOffset, entry.rig.root.position.z)
        .project(this.camera);
      if (_vec3.z < -1 || _vec3.z > 1) continue;

      const sx = ((_vec3.x + 1) * 0.5) * w;
      const sy = ((-_vec3.y + 1) * 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) continue;

      const emoteActive =
        entry.data.emoteText && entry.data.emoteUntil && now < entry.data.emoteUntil
          ? entry.data.emoteText
          : undefined;

      tags.push({
        id: entry.data.id,
        nickname: entry.data.nickname,
        clanTag: entry.data.clanTag ?? null,
        trophies: entry.data.trophies ?? 0,
        weight: Math.round(entry.data.weight),
        isHost: entry.data.isHost,
        ready: entry.data.ready,
        alive: entry.data.alive,
        spectator: entry.data.spectator,
        team: entry.data.team,
        isSelf: entry.data.id === this.onlineSelfId,
        x: sx,
        y: sy,
        emoteText: emoteActive,
        carryingBomb: Boolean(entry.data.carryingBomb),
        podiumPlace:
          this.state === 'online_podium' ? this.onlinePodiumPlaces.get(entry.data.id) : undefined,
      });
    }
    this.callbacks.onOnlineTagsUpdate(tags);

    if (this.callbacks.onBossTagUpdate) {
      if (this.onlineBoss && this.state === 'online_playing') {
        _vec3.set(this.onlineBoss.x, this.onlineBoss.y + 3.5, this.onlineBoss.z).project(this.camera);
        if (_vec3.z >= -1 && _vec3.z <= 1) {
          this.callbacks.onBossTagUpdate({
            x: ((_vec3.x + 1) * 0.5) * w,
            y: ((-_vec3.y + 1) * 0.5) * h,
            hp: this.onlineBoss.hp,
            maxHp: this.onlineBoss.maxHp,
            type: this.onlineBoss.type,
          });
        } else {
          this.callbacks.onBossTagUpdate(null);
        }
      } else if (this.state !== 'playing') {
        this.callbacks.onBossTagUpdate(null);
      }
    }
  }

  // ===== 9-MAP INTERACTIVE ARENA EVENTS (SOLO + ONLINE VISUALS) =====

  private clearMapEventHazards() {
    if (this.mapEventPan) {
      this.scene.remove(this.mapEventPan.warningMesh);
      disposeObjectTree(this.mapEventPan.warningMesh);
      if (this.mapEventPan.panMesh) {
        this.scene.remove(this.mapEventPan.panMesh);
        disposeObjectTree(this.mapEventPan.panMesh);
      }
      this.mapEventPan = null;
    }
    for (const g of this.mapEventGeysers) {
      this.scene.remove(g.warningMesh);
      disposeObjectTree(g.warningMesh);
      if (g.pillarMesh) {
        this.scene.remove(g.pillarMesh);
        disposeObjectTree(g.pillarMesh);
      }
    }
    this.mapEventGeysers = [];
    if (this.mapEventWave) {
      this.scene.remove(this.mapEventWave.warningMesh);
      disposeObjectTree(this.mapEventWave.warningMesh);
      if (this.mapEventWave.waveMesh) {
        this.scene.remove(this.mapEventWave.waveMesh);
        disposeObjectTree(this.mapEventWave.waveMesh);
      }
      this.mapEventWave = null;
    }
    for (const l of this.mapEventLasers) {
      this.scene.remove(l.mesh);
      disposeObjectTree(l.mesh);
    }
    this.mapEventLasers = [];
    for (const gh of this.mapEventGhosts) {
      this.scene.remove(gh.mesh);
      disposeObjectTree(gh.mesh);
    }
    this.mapEventGhosts = [];
    for (const pd of this.mapEventPuddles) {
      this.scene.remove(pd.mesh);
      disposeObjectTree(pd.mesh);
    }
    this.mapEventPuddles = [];
    for (const ws of this.mapEventWindStreaks) {
      this.scene.remove(ws.mesh);
      ws.mesh.geometry.dispose();
      (ws.mesh.material as THREE.Material).dispose();
    }
    this.mapEventWindStreaks = [];
    this.mapEventWindX = 0;
    this.mapEventWindZ = 0;
    this.caramelSlowActive = false;
    if (this.arena) this.arena.halfIceOverlay.visible = false;
    if (this.activeDebuff?.type !== 'heavy_gravity') {
      this.playerRig?.setGravityAuraVisible(false);
    }
  }

  private playMapEventStartSfx(id?: MapEventId) {
    if (!id) return;
    if (id === 'kitchen_pan') AudioEngine.playPanRoll();
    else if (id === 'lava_geysers') AudioEngine.playGeyserErupt();
    else if (id === 'space_zero_g') AudioEngine.playZeroGravity();
    else if (id === 'beach_tidal_wave') AudioEngine.playTidalWave();
    else if (id === 'cyber_lasers') AudioEngine.playLaserZap();
    else if (id === 'ice_half_freeze') AudioEngine.playIceFreeze();
    else if (id === 'castle_ghosts') AudioEngine.playGhostSpook();
    else if (id === 'candy_caramel') AudioEngine.playCaramelSplash();
    else if (id === 'rooftop_wind') AudioEngine.playBlizzardWind();
  }

  private spawnMapEventWindStreaks(angle: number) {
    for (const ws of this.mapEventWindStreaks) {
      this.scene.remove(ws.mesh);
      ws.mesh.geometry.dispose();
      (ws.mesh.material as THREE.Material).dispose();
    }
    this.mapEventWindStreaks = [];
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 0.08), mat.clone());
      mesh.rotation.y = -angle;
      this.scene.add(mesh);
      this.mapEventWindStreaks.push({
        mesh,
        offset: (i / 18) * 24 - 12,
        lane: (Math.random() - 0.5) * 18,
        y: 0.6 + Math.random() * 2.5,
      });
    }
    mat.dispose();
  }

  private updateMapEventWindStreaks(dt: number, wx: number, wz: number) {
    const len = Math.hypot(wx, wz) || 1;
    const dx = wx / len;
    const dz = wz / len;
    const px = -dz;
    const pz = dx;
    for (const ws of this.mapEventWindStreaks) {
      ws.offset += dt * 22;
      if (ws.offset > 13) ws.offset = -13;
      ws.mesh.position.set(
        this.platformOffsetX + dx * ws.offset + px * ws.lane,
        ws.y,
        this.platformOffsetZ + dz * ws.offset + pz * ws.lane,
      );
    }
  }

  private updateMapEvents(dt: number) {
    if (this.ghostSpookTimer > 0) {
      this.ghostSpookTimer = Math.max(0, this.ghostSpookTimer - dt);
    }

    if (!this.activeMapEvent) {
      this.mapEventTimer -= dt;
      if (this.mapEventTimer <= 0) {
        const def = MAP_EVENTS[this.mapId];
        this.activeMapEvent = {
          id: def.id,
          phase: 'warning',
          remainingSec: def.warningSec,
          durationSec: def.warningSec,
          elapsedInPhase: 0,
        };
        this.beginSoloMapEventWarning(def.id);
        AudioEngine.playMapEventWarning();
      }
      return;
    }

    this.activeMapEvent.remainingSec -= dt;
    this.activeMapEvent.elapsedInPhase += dt;

    if (this.activeMapEvent.phase === 'warning') {
      const pulse = 0.4 + Math.abs(Math.sin(this.elapsedClock * 10)) * 0.45;
      if (this.mapEventPan) {
        (this.mapEventPan.warningMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
      }
      for (const g of this.mapEventGeysers) {
        (g.warningMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
      }
      if (this.mapEventWave) {
        (this.mapEventWave.warningMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
      }

      if (this.activeMapEvent.remainingSec <= 0) {
        const def = MAP_EVENTS[this.mapId];
        this.activeMapEvent.phase = 'active';
        this.activeMapEvent.remainingSec = def.durationSec;
        this.activeMapEvent.durationSec = def.durationSec;
        this.activeMapEvent.elapsedInPhase = 0;
        this.beginSoloMapEventActive(def.id);
        this.playMapEventStartSfx(def.id);
      }
      return;
    }

    // Active phase updates
    this.tickSoloMapEventActive(dt);

    if (this.activeMapEvent.remainingSec <= 0) {
      this.clearMapEventHazards();
      this.activeMapEvent = null;
      this.mapEventTimer = computeMapEventInterval();
    }
  }

  private beginSoloMapEventWarning(id: MapEventId) {
    this.clearMapEventHazards();
    const r = this.currentPlatformRadius;
    if (id === 'kitchen_pan') {
      const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const lanePos = (Math.random() - 0.5) * Math.max(4, r * 0.85);
      const warningMesh = buildPanWarningStripMesh(r);
      if (axis === 'x') {
        warningMesh.position.set(this.platformOffsetX, 0.045, this.platformOffsetZ + lanePos);
      } else {
        warningMesh.rotation.y = Math.PI / 2;
        warningMesh.position.set(this.platformOffsetX + lanePos, 0.045, this.platformOffsetZ);
      }
      this.scene.add(warningMesh);
      this.mapEventPan = { axis, dir, lanePos, hitPlayer: false, warningMesh, panMesh: null };
    } else if (id === 'lava_geysers') {
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2 + Math.random() * 0.8;
        const rad = 2.0 + Math.random() * Math.max(2, r - 3.8);
        const gx = this.platformOffsetX + Math.cos(ang) * rad;
        const gz = this.platformOffsetZ + Math.sin(ang) * rad;
        const gRadius = 1.95;
        const warningMesh = buildGeyserWarningCircleMesh(gRadius);
        warningMesh.position.set(gx, 0.05, gz);
        this.scene.add(warningMesh);
        this.mapEventGeysers.push({ x: gx, z: gz, radius: gRadius, hitPlayer: false, warningMesh, pillarMesh: null });
      }
    } else if (id === 'beach_tidal_wave') {
      const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const warningMesh = buildPanWarningStripMesh(r);
      warningMesh.scale.set(1, 1, 1.8);
      (warningMesh.material as THREE.MeshBasicMaterial).color.setHex(0x0ea5e9);
      if (axis === 'x') {
        warningMesh.rotation.y = Math.PI / 2;
        warningMesh.position.set(this.platformOffsetX - dir * (r * 0.72), 0.05, this.platformOffsetZ);
      } else {
        warningMesh.position.set(this.platformOffsetX, 0.05, this.platformOffsetZ - dir * (r * 0.72));
      }
      this.scene.add(warningMesh);
      this.mapEventWave = {
        axis,
        dir,
        pos: -dir * (r + 1.5),
        prevPos: -dir * (r + 1.5),
        hitPlayer: false,
        warningMesh,
        waveMesh: null,
      };
    }
  }

  private beginSoloMapEventActive(id: MapEventId) {
    const r = this.currentPlatformRadius;
    if (id === 'kitchen_pan' && this.mapEventPan) {
      const panMesh = buildRollingPanMesh();
      this.scene.add(panMesh);
      this.mapEventPan.panMesh = panMesh;
    } else if (id === 'lava_geysers') {
      for (const g of this.mapEventGeysers) {
        const pillarMesh = buildLavaGeyserMesh(g.radius);
        pillarMesh.position.set(g.x, 0, g.z);
        this.scene.add(pillarMesh);
        g.pillarMesh = pillarMesh;
        this.particles.emitBurst(g.x, 0.8, g.z, 18, 0xf97316, 9, 1.1);
      }
    } else if (id === 'rooftop_wind') {
      const ang = Math.random() * Math.PI * 2;
      this.mapEventWindX = Math.cos(ang) * 7.8;
      this.mapEventWindZ = Math.sin(ang) * 7.8;
      this.spawnMapEventWindStreaks(ang);
    } else if (id === 'space_zero_g') {
      const activeRig =
        this.state === 'online_playing'
          ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
          : this.playerRig;
      activeRig?.setGravityAuraVisible(true);
      this.spawnPopup('ZERO-G!', '#38bdf8', this.px, 2.3, this.pz);
    } else if (id === 'beach_tidal_wave' && this.mapEventWave) {
      this.scene.remove(this.mapEventWave.warningMesh);
      const waveMesh = buildTidalWaveMesh(r * 2.15);
      if (this.mapEventWave.axis === 'z') {
        waveMesh.rotation.y = this.mapEventWave.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      } else if (this.mapEventWave.dir === -1) {
        waveMesh.rotation.y = Math.PI;
      }
      this.scene.add(waveMesh);
      this.mapEventWave.waveMesh = waveMesh;
    } else if (id === 'cyber_lasers') {
      const length = r * 2.1;
      for (let i = 0; i < 2; i++) {
        const mesh = buildLaserBeamMesh(length);
        this.scene.add(mesh);
        this.mapEventLasers.push({
          angle: i === 0 ? 0 : Math.PI / 2,
          offset: (i === 0 ? -1 : 1) * (r * 0.55),
          dir: i === 0 ? 1 : -1,
          hitCd: 0,
          mesh,
        });
      }
    } else if (id === 'ice_half_freeze') {
      this.mapEventFrozenSide = Math.random() < 0.5 ? 1 : -1;
      if (this.arena) {
        this.arena.halfIceOverlay.visible = true;
        this.arena.halfIceOverlay.rotation.y = this.mapEventFrozenSide > 0 ? 0 : Math.PI;
      }
    } else if (id === 'castle_ghosts') {
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const gx = this.platformOffsetX + Math.cos(ang) * (r * 0.65);
        const gz = this.platformOffsetZ + Math.sin(ang) * (r * 0.65);
        const mesh = buildCastleGhostMesh();
        mesh.position.set(gx, 0, gz);
        this.scene.add(mesh);
        this.mapEventGhosts.push({
          id: `g_${i}`,
          x: gx,
          z: gz,
          vx: Math.cos(ang + 1.4) * 5.2,
          vz: Math.sin(ang + 1.4) * 5.2,
          mesh,
        });
      }
    } else if (id === 'candy_caramel') {
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2 + Math.random() * 0.6;
        const rad = 2.4 + Math.random() * Math.max(2, r - 4.2);
        const px = this.platformOffsetX + Math.cos(ang) * rad;
        const pz = this.platformOffsetZ + Math.sin(ang) * rad;
        const pRadius = 2.25;
        const mesh = buildCaramelPuddleMesh(pRadius);
        mesh.position.set(px, 0, pz);
        this.scene.add(mesh);
        this.mapEventPuddles.push({ id: `p_${i}`, x: px, z: pz, radius: pRadius, mesh });

        // Bonus sweet treats near puddles
        const sweetDef = JUNK_FOODS.find((f) => f.id === (i % 2 === 0 ? 'donut' : 'cake')) ?? JUNK_FOODS[0];
        const jGroup = new THREE.Group();
        jGroup.add(buildJunkFoodMesh(sweetDef.id), createContactShadow(0.55));
        const jx = px + (Math.random() - 0.5) * 1.4;
        const jz = pz + (Math.random() - 0.5) * 1.4;
        jGroup.position.set(jx, 0.15, jz);
        this.scene.add(jGroup);
        this.junkItems.push({ group: jGroup, def: sweetDef, x: jx, z: jz, age: 0, collected: false });
      }
    }
  }

  private applyMapEventDamage(lossKg: number, pushX: number, pushZ: number, colorHex: number) {
    if (this.dashTimer > 0 || this.invulnTimer > 0 || this.isBobGodInvuln()) return;
    if (this.powerUpTimers.shield) {
      delete this.powerUpTimers.shield;
      this.invulnTimer = 0.55;
      AudioEngine.playShieldAbsorb();
      this.particles.emitBurst(this.px, this.py + 1, this.pz, 14, 0x38bdf8, 8, 1);
      this.spawnPopup('BLOCK!', '#38bdf8', this.px, 2, this.pz);
      return;
    }
    if (this.sahurnyaShieldActive) {
      this.consumeSahurnyaShield();
      return;
    }
    const isOnline = this.state === 'online_playing';
    const activeRig = isOnline
      ? (this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId)?.rig : undefined)
      : this.playerRig;
    const activeChar = isOnline
      ? (this.onlineSelfId ? (this.onlinePlayers.get(this.onlineSelfId)?.data.characterId ?? this.characterId) : this.characterId)
      : this.characterId;
    const activePass = isOnline
      ? Boolean(this.onlineSelfId && this.onlinePlayers.get(this.onlineSelfId)?.data.passiveUnlocked)
      : this.isPassiveUnlocked();
    const passives = getEffectiveFighterPassives(activeChar, activePass);
    this.weight = clampWeight(this.weight - lossKg);
    activeRig?.applyWeight(this.weight);
    this.hitsTaken += 1;
    this.noHitTimer = 0;
    this.currentJunkStreak = 0;
    this.invulnTimer = 0.7;
    this.hitFlashTimer = 0.1;
    this.hurtAnimTimer = 0.35;
    activeRig?.setHitFlash(true);
    activeRig?.setExpression('hurt', 0.8);
    this.vx += pushX * passives.knockbackTakenMult;
    this.vz += pushZ * passives.knockbackTakenMult;
    this.vy = Math.max(this.vy, 6.2);
    this.grounded = false;
    this.trauma = Math.min(1, this.trauma + 0.52);
    if (isOnline) this.onlineLastSyncDirty = true;
    AudioEngine.playHit();
    this.particles.emitBurst(this.px, this.py + 0.8, this.pz, 16, colorHex, 8, 1);
    this.spawnPopup(`-${lossKg}kg!`, '#ef4444', this.px, 2.0, this.pz);
  }

  private tickSoloMapEventActive(dt: number) {
    if (!this.activeMapEvent) return;
    const id = this.activeMapEvent.id;
    const r = this.currentPlatformRadius;
    const dur = Math.max(0.1, this.activeMapEvent.durationSec);
    const prog = Math.min(1, this.activeMapEvent.elapsedInPhase / dur);

    if (id === 'kitchen_pan' && this.mapEventPan?.panMesh) {
      const posAlong = this.mapEventPan.dir * ((prog * 2 - 1) * (r + 1.8));
      const panX =
        this.platformOffsetX + (this.mapEventPan.axis === 'x' ? posAlong : this.mapEventPan.lanePos);
      const panZ =
        this.platformOffsetZ + (this.mapEventPan.axis === 'z' ? posAlong : this.mapEventPan.lanePos);
      this.mapEventPan.panMesh.position.set(panX, 0, panZ);
      this.mapEventPan.panMesh.rotation.y += dt * 7.5;
      if (!this.mapEventPan.hitPlayer && Math.hypot(this.px - panX, this.pz - panZ) < 1.85 && this.py < 0.9) {
        this.mapEventPan.hitPlayer = true;
        const pDirX = this.mapEventPan.axis === 'x' ? this.mapEventPan.dir * 9 : 4;
        const pDirZ = this.mapEventPan.axis === 'z' ? this.mapEventPan.dir * 9 : 4;
        this.applyMapEventDamage(10, pDirX, pDirZ, 0xf97316);
      }
    } else if (id === 'lava_geysers') {
      for (const g of this.mapEventGeysers) {
        if (g.pillarMesh) {
          g.pillarMesh.rotation.y += dt * 5;
          const s = 0.88 + Math.sin(this.elapsedClock * 16) * 0.14;
          g.pillarMesh.scale.set(s, 1, s);
        }
        const d = Math.hypot(this.px - g.x, this.pz - g.z);
        if (!g.hitPlayer && d <= g.radius && this.py < 5.5) {
          g.hitPlayer = true;
          const nx = d > 0.05 ? (this.px - g.x) / d : 1;
          const nz = d > 0.05 ? (this.pz - g.z) / d : 0;
          this.vy = 11;
          this.applyMapEventDamage(10, nx * 8.5, nz * 8.5, 0xef4444);
        }
      }
    } else if (id === 'rooftop_wind') {
      this.updateMapEventWindStreaks(dt, this.mapEventWindX, this.mapEventWindZ);
    } else if (id === 'beach_tidal_wave' && this.mapEventWave?.waveMesh) {
      const sweep = this.mapEventWave.dir * ((prog * 2 - 1) * (r + 2.0));
      const wx = this.mapEventWave.axis === 'x' ? this.platformOffsetX + sweep : this.platformOffsetX;
      const wz = this.mapEventWave.axis === 'z' ? this.platformOffsetZ + sweep : this.platformOffsetZ;
      this.mapEventWave.waveMesh.position.set(wx, 0, wz);

      // Wash away junk in the tidal wave's path
      for (let i = this.junkItems.length - 1; i >= 0; i--) {
        const j = this.junkItems[i];
        const distWave = this.mapEventWave.axis === 'x' ? Math.abs(j.x - wx) : Math.abs(j.z - wz);
        if (distWave < 1.35) {
          j.collected = true;
          this.particles.emitBurst(j.x, 0.5, j.z, 8, 0x38bdf8, 4.5, 0.8);
          this.scene.remove(j.group);
          this.junkItems.splice(i, 1);
        }
      }

      const playerDistWave =
        this.mapEventWave.axis === 'x' ? Math.abs(this.px - wx) : Math.abs(this.pz - wz);
      if (!this.mapEventWave.hitPlayer && playerDistWave < 1.45 && this.py < 1.7) {
        this.mapEventWave.hitPlayer = true;
        if (!this.isBobGodInvuln()) {
          const passives = getEffectiveFighterPassives(this.characterId, this.isPassiveUnlocked());
          const push = 11.5 * passives.knockbackTakenMult;
          if (this.mapEventWave.axis === 'x') this.vx += this.mapEventWave.dir * push;
          else this.vz += this.mapEventWave.dir * push;
          this.vy = Math.max(this.vy, 3.2);
          this.grounded = false;
          this.particles.emitBurst(this.px, this.py + 0.7, this.pz, 14, 0x0ea5e9, 7, 1);
          this.spawnPopup('SPLASH!', '#38bdf8', this.px, 2.0, this.pz);
        }
      }
    } else if (id === 'cyber_lasers') {
      const limit = r * 0.82;
      for (const l of this.mapEventLasers) {
        if (l.hitCd > 0) l.hitCd -= dt;
        l.offset += l.dir * dt * 4.8;
        if (l.offset > limit) {
          l.offset = limit;
          l.dir = -1;
        } else if (l.offset < -limit) {
          l.offset = -limit;
          l.dir = 1;
        }
        l.mesh.position.set(
          this.platformOffsetX + Math.cos(l.angle) * l.offset,
          0.05,
          this.platformOffsetZ - Math.sin(l.angle) * l.offset,
        );
        l.mesh.rotation.y = l.angle;

        const perpDist = Math.abs(
          (this.px - this.platformOffsetX) * Math.cos(l.angle) -
            (this.pz - this.platformOffsetZ) * Math.sin(l.angle) -
            l.offset,
        );
        const along =
          (this.px - this.platformOffsetX) * Math.sin(l.angle) +
          (this.pz - this.platformOffsetZ) * Math.cos(l.angle);
        if (l.hitCd <= 0 && perpDist < 0.65 && Math.abs(along) <= r && this.py < 0.9) {
          l.hitCd = 0.95;
          this.applyMapEventDamage(8, Math.cos(l.angle) * l.dir * 6, -Math.sin(l.angle) * l.dir * 6, 0xf43f5e);
        }
      }
    } else if (id === 'castle_ghosts') {
      for (const gh of this.mapEventGhosts) {
        gh.x += gh.vx * dt;
        gh.z += gh.vz * dt;
        const dCenter = Math.hypot(gh.x - this.platformOffsetX, gh.z - this.platformOffsetZ);
        if (dCenter > r - 1.0 && dCenter > 0.01) {
          const nx = (gh.x - this.platformOffsetX) / dCenter;
          const nz = (gh.z - this.platformOffsetZ) / dCenter;
          gh.vx -= 2 * (gh.vx * nx + gh.vz * nz) * nx;
          gh.vz -= 2 * (gh.vx * nx + gh.vz * nz) * nz;
          gh.x = this.platformOffsetX + nx * (r - 1.0);
          gh.z = this.platformOffsetZ + nz * (r - 1.0);
        }
        gh.mesh.position.set(gh.x, Math.sin(this.elapsedClock * 4 + gh.x) * 0.22, gh.z);
        gh.mesh.rotation.y = Math.atan2(gh.vx, gh.vz);

        if (!this.isBobGodInvuln() && this.ghostSpookTimer <= 0 && Math.hypot(this.px - gh.x, this.pz - gh.z) < 1.25 && this.py < 2.2) {
          this.ghostSpookTimer = 4.0;
          AudioEngine.playGhostSpook();
          this.particles.emitBurst(this.px, this.py + 1.0, this.pz, 14, 0x67e8f9, 6.5, 1);
          this.spawnPopup('BOO!', '#a5f3fc', this.px, 2.2, this.pz);
        }
      }
    } else if (id === 'candy_caramel') {
      let stuck = false;
      if (!this.isBobGodInvuln()) {
        for (const pd of this.mapEventPuddles) {
          if (this.py < 0.65 && Math.hypot(this.px - pd.x, this.pz - pd.z) <= pd.radius) {
            stuck = true;
            break;
          }
        }
      }
      if (stuck && !this.caramelSlowActive) {
        AudioEngine.playCaramelSplash();
      }
      this.caramelSlowActive = stuck;
    }
  }

  private syncOnlineMapEventVisuals(ev: OnlineMapEventState | null) {
    const prev = this.onlineMapEventSnapshot;
    const switchedEvent =
      (!ev && prev) ||
      (ev && !prev) ||
      (ev && prev && (ev.id !== prev.id || ev.phase !== prev.phase));

    if (switchedEvent) {
      this.clearMapEventHazards();
    }
    this.onlineMapEventSnapshot = ev;

    if (!ev) {
      this.onlineCaramelSlowActive = false;
      return;
    }

    const r = this.currentPlatformRadius;
    if (ev.id === 'kitchen_pan' && ev.pan) {
      if (!this.mapEventPan) {
        const warningMesh = buildPanWarningStripMesh(r);
        if (ev.pan.axis === 'x') {
          warningMesh.position.set(this.platformOffsetX, 0.045, this.platformOffsetZ + ev.pan.lanePos);
        } else {
          warningMesh.rotation.y = Math.PI / 2;
          warningMesh.position.set(this.platformOffsetX + ev.pan.lanePos, 0.045, this.platformOffsetZ);
        }
        this.scene.add(warningMesh);
        const panMesh = ev.phase === 'active' ? buildRollingPanMesh() : null;
        if (panMesh) this.scene.add(panMesh);
        this.mapEventPan = {
          axis: ev.pan.axis,
          dir: ev.pan.dir,
          lanePos: ev.pan.lanePos,
          hitPlayer: false,
          warningMesh,
          panMesh,
        };
      }
      if (this.mapEventPan.panMesh) {
        const along = ev.pan.dir * ((ev.pan.progress * 2 - 1) * (r + 1.8));
        const px = this.platformOffsetX + (ev.pan.axis === 'x' ? along : ev.pan.lanePos);
        const pz = this.platformOffsetZ + (ev.pan.axis === 'z' ? along : ev.pan.lanePos);
        this.mapEventPan.panMesh.position.set(px, 0, pz);
      }
    } else if (ev.id === 'lava_geysers' && ev.geysers) {
      if (this.mapEventGeysers.length === 0) {
        for (const g of ev.geysers) {
          const warningMesh = buildGeyserWarningCircleMesh(g.radius);
          warningMesh.position.set(g.x, 0.05, g.z);
          this.scene.add(warningMesh);
          let pillarMesh: THREE.Group | null = null;
          if (ev.phase === 'active') {
            pillarMesh = buildLavaGeyserMesh(g.radius);
            pillarMesh.position.set(g.x, 0, g.z);
            this.scene.add(pillarMesh);
          }
          this.mapEventGeysers.push({ x: g.x, z: g.z, radius: g.radius, hitPlayer: false, warningMesh, pillarMesh });
        }
      }
    } else if (ev.id === 'rooftop_wind' && ev.wind) {
      this.mapEventWindX = ev.wind.x;
      this.mapEventWindZ = ev.wind.z;
      if (ev.phase === 'active' && this.mapEventWindStreaks.length === 0) {
        this.spawnMapEventWindStreaks(Math.atan2(ev.wind.z, ev.wind.x));
      }
    } else if (ev.id === 'space_zero_g') {
      const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
      selfEntry?.rig.setGravityAuraVisible(ev.phase === 'active');
    } else if (ev.id === 'beach_tidal_wave' && ev.wave) {
      if (!this.mapEventWave) {
        const warningMesh = buildPanWarningStripMesh(r);
        warningMesh.scale.set(1, 1, 1.8);
        (warningMesh.material as THREE.MeshBasicMaterial).color.setHex(0x0ea5e9);
        if (ev.wave.axis === 'x') {
          warningMesh.rotation.y = Math.PI / 2;
          warningMesh.position.set(this.platformOffsetX - ev.wave.dir * (r * 0.72), 0.05, this.platformOffsetZ);
        } else {
          warningMesh.position.set(this.platformOffsetX, 0.05, this.platformOffsetZ - ev.wave.dir * (r * 0.72));
        }
        let waveMesh: THREE.Group | null = null;
        if (ev.phase === 'active') {
          waveMesh = buildTidalWaveMesh(r * 2.15);
          if (ev.wave.axis === 'z') waveMesh.rotation.y = ev.wave.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
          else if (ev.wave.dir === -1) waveMesh.rotation.y = Math.PI;
          this.scene.add(waveMesh);
        } else {
          this.scene.add(warningMesh);
        }
        this.mapEventWave = {
          axis: ev.wave.axis,
          dir: ev.wave.dir,
          pos: 0,
          prevPos: 0,
          hitPlayer: false,
          warningMesh,
          waveMesh,
        };
      }
      if (this.mapEventWave.waveMesh) {
        const sweep = ev.wave.dir * ((ev.wave.progress * 2 - 1) * (r + 2.0));
        this.mapEventWave.waveMesh.position.set(
          this.platformOffsetX + (ev.wave.axis === 'x' ? sweep : 0),
          0,
          this.platformOffsetZ + (ev.wave.axis === 'z' ? sweep : 0),
        );
      }
    } else if (ev.id === 'cyber_lasers' && ev.lasers && ev.phase === 'active') {
      if (this.mapEventLasers.length !== ev.lasers.length) {
        for (const l of this.mapEventLasers) this.scene.remove(l.mesh);
        this.mapEventLasers = ev.lasers.map((ls) => {
          const mesh = buildLaserBeamMesh(r * 2.1);
          this.scene.add(mesh);
          return { angle: ls.angle, offset: ls.offset, dir: ls.dir, hitCd: 0, mesh };
        });
      }
      ev.lasers.forEach((ls, idx) => {
        const item = this.mapEventLasers[idx];
        if (!item) return;
        item.mesh.position.set(
          this.platformOffsetX + Math.cos(ls.angle) * ls.offset,
          0.05,
          this.platformOffsetZ - Math.sin(ls.angle) * ls.offset,
        );
        item.mesh.rotation.y = ls.angle;
      });
    } else if (ev.id === 'ice_half_freeze' && ev.frozenSide !== undefined && this.arena) {
      this.arena.halfIceOverlay.visible = ev.phase === 'active';
      this.arena.halfIceOverlay.rotation.y = ev.frozenSide > 0 ? 0 : Math.PI;
    } else if (ev.id === 'castle_ghosts' && ev.ghosts && ev.phase === 'active') {
      if (this.mapEventGhosts.length !== ev.ghosts.length) {
        for (const gh of this.mapEventGhosts) this.scene.remove(gh.mesh);
        this.mapEventGhosts = ev.ghosts.map((g) => {
          const mesh = buildCastleGhostMesh();
          this.scene.add(mesh);
          return { id: g.id, x: g.x, z: g.z, vx: 0, vz: 0, mesh };
        });
      }
      ev.ghosts.forEach((g, idx) => {
        const item = this.mapEventGhosts[idx];
        if (!item) return;
        item.x = g.x;
        item.z = g.z;
        item.mesh.position.set(g.x, Math.sin(this.elapsedClock * 4 + idx) * 0.22, g.z);
      });
    } else if (ev.id === 'candy_caramel' && ev.puddles && ev.phase === 'active') {
      if (this.mapEventPuddles.length !== ev.puddles.length) {
        for (const pd of this.mapEventPuddles) this.scene.remove(pd.mesh);
        this.mapEventPuddles = ev.puddles.map((pd) => {
          const mesh = buildCaramelPuddleMesh(pd.radius);
          mesh.position.set(pd.x, 0, pd.z);
          this.scene.add(mesh);
          return { id: pd.id, x: pd.x, z: pd.z, radius: pd.radius, mesh };
        });
      }
      const selfEntry = this.onlineSelfId ? this.onlinePlayers.get(this.onlineSelfId) : undefined;
      if (selfEntry && selfEntry.renderY < 0.65) {
        this.onlineCaramelSlowActive = ev.puddles.some(
          (pd) => Math.hypot(selfEntry.renderX - pd.x, selfEntry.renderZ - pd.z) <= pd.radius,
        );
      } else {
        this.onlineCaramelSlowActive = false;
      }
    }
  }

  private animateOnlineMapEventVisuals(dt: number) {
    if (this.mapEventPan?.panMesh) {
      this.mapEventPan.panMesh.rotation.y += dt * 7.5;
    }
    for (const g of this.mapEventGeysers) {
      if (g.pillarMesh) {
        g.pillarMesh.rotation.y += dt * 5;
        const s = 0.88 + Math.sin(this.elapsedClock * 16) * 0.14;
        g.pillarMesh.scale.set(s, 1, s);
      }
    }
    if (this.mapEventWindStreaks.length > 0) {
      this.updateMapEventWindStreaks(dt, this.mapEventWindX, this.mapEventWindZ);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.syncTimeoutId);
    this.resizeObserver.disconnect();
    this.cleanupListeners();
    this.clearEntities();
    this.clearOnlineScene(true);
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      disposeObjectTree(this.playerRig.root);
      this.playerRig = null;
    }
    if (this.playerPetRig) {
      this.scene.remove(this.playerPetRig.root);
      disposeObjectTree(this.playerPetRig.root);
      this.playerPetRig = null;
    }
    if (this.arena) {
      this.scene.remove(this.arena.platformGroup);
      this.scene.remove(this.arena.surroundGroup);
      disposeObjectTree(this.arena.platformGroup);
      disposeObjectTree(this.arena.surroundGroup);
      this.arena = null;
    }
    if (this.podiumGroup) {
      this.scene.remove(this.podiumGroup);
      disposeObjectTree(this.podiumGroup);
      this.podiumGroup = null;
    }
    if (this.demonFlightBarrierGroup) {
      this.scene.remove(this.demonFlightBarrierGroup);
      disposeObjectTree(this.demonFlightBarrierGroup);
      this.demonFlightBarrierGroup = null;
    }
    if (this.demonFlightBarrierSpotMesh) {
      this.scene.remove(this.demonFlightBarrierSpotMesh);
      disposeObjectTree(this.demonFlightBarrierSpotMesh);
      this.demonFlightBarrierSpotMesh = null;
    }
    if (this.demonFlightBarrierTex) {
      this.demonFlightBarrierTex.dispose();
      this.demonFlightBarrierTex = null;
    }
    this.scene.environment?.dispose();
    this.scene.environment = null;
    this.particles.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
