import {
  getRtdb,
  isFirebaseConfigured,
  rtdbGet,
  rtdbOnDisconnect,
  rtdbOnValue,
  rtdbRef,
  rtdbRemove,
  rtdbSet,
  rtdbUpdate,
} from './FirebaseService';
import {
  CHARACTER_ORDER,
  GAME_CONSTANTS,
  MAPS,
  MATCH_DURATIONS,
  SKINS,
  TEAM_FORMAT_TEAM_SIZE,
} from './data';
import {
  computeMatchCoinBreakdown,
  getDualPlatformGapOffset,
  getDualPlatformScale,
  getEffectiveFighterPassives,
  getTeamTargetWeight,
} from './rules';
import type {
  CharacterId,
  DefeatAnimId,
  EmoteAnimId,
  EquippedCosmetics,
  MapId,
  MatchDurationSec,
  MatchType,
  OnlineAnimState,
  OnlineChatMessage,
  OnlineGameMode,
  OnlineMatchResults,
  OnlinePlayerPublic,
  OnlineResultPlayer,
  OnlineRoomSnapshot,
  OnlineVoteOption,
  PetId,
  PowerUpType,
  TeamFormat,
  TeamId,
  TeamMatchRule,
  TrailId,
  VictoryAnimId,
} from './types';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ONLINE_OPEN_WINDOW_MS = 2 * 60 * 1000;
const COUNTDOWN_DURATION_SEC = 3;
const VOTING_DURATION_SEC = 7;

const BOT_NAMES = [
  'BorschBot',
  'PelmenAI',
  'BurgerBot',
  'DonutKing',
  'ChubbyBot',
  'KebabAI',
  'PizzaBot',
  'FriesMaster',
];

export type FirestoreRoomStatus = 'waiting' | 'playing' | 'finished';

export interface FirestorePlayerLiveState {
  weight: number;
  maxWeight: number;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  vx: number;
  vz: number;
  yaw: number;
  anim: OnlineAnimState;
  dashing: boolean;
  alive: boolean;
  status: 'alive' | 'eliminated';
  score: number;
  burgersEaten: number;
  junkEaten: number;
  hitsTaken: number;
  arenaCoins: number;
  survivalTime: number;
  activePowerUps: Partial<Record<PowerUpType, number>>;
  passiveShieldActive: boolean;
  carryingBomb: boolean;
  poisonChain: number;
  cleanseStreak: number;
  emoteText: string | null;
  emoteUntil: number;
  animEmote: EmoteAnimId | null;
  animEmoteUntil: number;
  updatedAt: number;
}

export interface FirestoreRoomPlayer {
  id: string;
  nickname: string;
  clanTag: string | null;
  trophies?: number;
  characterId: CharacterId;
  skinId: string;
  trailId: TrailId;
  cosmetics: EquippedCosmetics;
  petId: PetId | null;
  passiveUnlocked: boolean;
  team: TeamId;
  ready: boolean;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  spectator: boolean;
  victoryAnim: VictoryAnimId;
  defeatAnim: DefeatAnimId;
  // Current weight/position/status mirrored on players array as well
  weight: number;
  maxWeight: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  anim: OnlineAnimState;
  dashing: boolean;
  alive: boolean;
  status: 'alive' | 'eliminated';
  score: number;
  burgersEaten: number;
  junkEaten: number;
  hitsTaken: number;
  arenaCoins: number;
  survivalTime: number;
  activePowerUps: Partial<Record<PowerUpType, number>>;
  passiveShieldActive: boolean;
  carryingBomb: boolean;
  poisonChain: number;
  cleanseStreak: number;
  emoteText: string | null;
  emoteUntil: number;
  animEmote: EmoteAnimId | null;
  animEmoteUntil: number;
}

export interface FirestoreRoomDoc {
  code: string;
  status: FirestoreRoomStatus;
  hostId: string;
  format: TeamFormat;
  matchType: MatchType;
  mode: OnlineGameMode;
  mapId: MapId;
  ruleMode: TeamMatchRule;
  duration: MatchDurationSec;
  isDualPlatform: boolean;
  maxPlayers: number;
  phase: 'lobby' | 'voting' | 'countdown' | 'playing' | 'results';
  voting: {
    startedAt: number;
    durationSec: number;
    options: OnlineVoteOption[];
    votes: Record<string, string>;
    winningOptionId: string | null;
  } | null;
  countdownStartedAt: number | null;
  matchStartedAt: number | null;
  hostUnlockedMaps: MapId[];
  players: FirestoreRoomPlayer[];
  playerStates: Record<string, FirestorePlayerLiveState>;
  chat: OnlineChatMessage[];
  results: OnlineMatchResults | null;
  createdAt: number;
  updatedAt: number;
}

export interface RoomPlayerProfileInput {
  playerId?: string;
  nickname: string;
  clanTag?: string | null;
  trophies?: number;
  characterId: CharacterId;
  skinId: string;
  trailId: TrailId;
  cosmetics?: EquippedCosmetics;
  petId?: PetId | null;
  victoryAnim?: VictoryAnimId;
  defeatAnim?: DefeatAnimId;
  passiveUnlocked?: boolean;
}

export function sanitizeForFirestore<T>(val: T): T {
  if (val === undefined) return null as unknown as T;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map((item) => (item === undefined ? null : sanitizeForFirestore(item))) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = sanitizeForFirestore(v);
    }
  }
  return out as T;
}

export function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `p_${Math.random().toString(36).slice(2, 14)}`;
}

function generateRoomCodeString(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function makeInitialLiveState(
  x = 0,
  z = 0,
  passiveShieldActive = false,
): FirestorePlayerLiveState {
  return {
    weight: GAME_CONSTANTS.START_WEIGHT,
    maxWeight: GAME_CONSTANTS.START_WEIGHT,
    x,
    y: 0,
    z,
    rotY: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    anim: 'idle',
    dashing: false,
    alive: true,
    status: 'alive',
    score: 0,
    burgersEaten: 0,
    junkEaten: 0,
    hitsTaken: 0,
    arenaCoins: 0,
    survivalTime: 0,
    activePowerUps: {},
    passiveShieldActive,
    carryingBomb: false,
    poisonChain: 0,
    cleanseStreak: 0,
    emoteText: null,
    emoteUntil: 0,
    animEmote: null,
    animEmoteUntil: 0,
    updatedAt: Date.now(),
  };
}

function createRoomPlayerRecord(
  input: RoomPlayerProfileInput & {
    id: string;
    team: TeamId;
    isHost: boolean;
    isBot?: boolean;
    ready?: boolean;
    spectator?: boolean;
    x?: number;
    z?: number;
  },
): FirestoreRoomPlayer {
  const passiveUnlocked = Boolean(input.passiveUnlocked);
  const passiveShieldActive =
    getEffectiveFighterPassives(input.characterId, passiveUnlocked).autoShieldCooldownSec > 0;
  const x = input.x ?? 0;
  const z = input.z ?? 0;
  const live = makeInitialLiveState(x, z, passiveShieldActive);
  return {
    id: input.id,
    nickname: input.nickname.trim().slice(0, 16) || 'Player',
    clanTag: input.clanTag ?? null,
    trophies: Math.max(0, Math.round(input.trophies ?? 0)),
    characterId: input.characterId,
    skinId: input.skinId,
    trailId: input.trailId,
    cosmetics: input.cosmetics ?? {},
    petId: input.petId ?? null,
    passiveUnlocked,
    team: input.team,
    ready: input.ready ?? (input.isHost || Boolean(input.isBot)),
    isHost: input.isHost,
    isBot: Boolean(input.isBot),
    connected: true,
    spectator: Boolean(input.spectator),
    victoryAnim: input.victoryAnim ?? 'victory_dance',
    defeatAnim: input.defeatAnim ?? 'defeat_sigh',
    ...live,
  };
}

function createBotRoomPlayer(existingPlayers: FirestoreRoomPlayer[], team: TeamId): FirestoreRoomPlayer {
  const botCount = existingPlayers.filter((p) => p.isBot).length;
  const baseName = BOT_NAMES[botCount % BOT_NAMES.length];
  const used = new Set(existingPlayers.map((p) => p.nickname));
  const nickname = used.has(baseName) ? `${baseName}${botCount + 1}` : baseName;
  const characterId = CHARACTER_ORDER[Math.floor(Math.random() * CHARACTER_ORDER.length)];
  const skins = SKINS.filter((s) => s.characterId === characterId);
  const skinId = skins[Math.floor(Math.random() * skins.length)]?.id ?? 'yura_fat';
  const id = `bot_${generatePlayerId().slice(2)}`;
  return createRoomPlayerRecord({
    id,
    nickname,
    clanTag: 'BOT',
    trophies: 120 + Math.floor(Math.random() * 680),
    characterId,
    skinId,
    trailId: 'dust',
    cosmetics: {},
    petId: null,
    passiveUnlocked: false,
    team,
    isHost: false,
    isBot: true,
    ready: true,
    spectator: false,
  });
}

function pickBalancedTeam(players: FirestoreRoomPlayer[]): TeamId {
  const active = players.filter((p) => !p.spectator);
  const blueCount = active.filter((p) => p.team === 'blue').length;
  const redCount = active.filter((p) => p.team === 'red').length;
  return blueCount <= redCount ? 'blue' : 'red';
}

function getSpawnPosition(
  player: FirestoreRoomPlayer,
  teamIndex: number,
  teamTotal: number,
  mapId: MapId,
  format: TeamFormat,
  isDualPlatform: boolean,
): { x: number; z: number } {
  const map = MAPS[mapId] ?? MAPS.kitchen;
  if (!isDualPlatform) {
    const angle = (teamIndex / Math.max(1, teamTotal)) * Math.PI * 2;
    const rad = Math.min(4.2, map.baseRadius * 0.45);
    return {
      x: Math.cos(angle) * rad,
      z: Math.sin(angle) * rad,
    };
  }
  const gapOffset = getDualPlatformGapOffset(map.baseRadius, format);
  const centerX = player.team === 'red' ? gapOffset : -gapOffset;
  const spreadZ = teamTotal <= 1 ? 0 : (teamIndex - (teamTotal - 1) / 2) * 2.2;
  return { x: centerX, z: spreadZ };
}

function assignMatchSpawnPositions(
  players: FirestoreRoomPlayer[],
  mapId: MapId,
  format: TeamFormat,
  isDualPlatform: boolean,
): { players: FirestoreRoomPlayer[]; playerStates: Record<string, FirestorePlayerLiveState> } {
  const blue = players.filter((p) => !p.spectator && p.team === 'blue');
  const red = players.filter((p) => !p.spectator && p.team === 'red');
  const nextStates: Record<string, FirestorePlayerLiveState> = {};

  const nextPlayers = players.map((p) => {
    if (p.spectator) {
      const live = makeInitialLiveState(0, 0, false);
      live.alive = false;
      live.status = 'eliminated';
      nextStates[p.id] = live;
      return { ...p, ...live };
    }
    const teamList = p.team === 'red' ? red : blue;
    const idxInTeam = isDualPlatform
      ? Math.max(0, teamList.findIndex((m) => m.id === p.id))
      : Math.max(0, players.filter((m) => !m.spectator).findIndex((m) => m.id === p.id));
    const total = isDualPlatform ? teamList.length : blue.length + red.length;
    const { x, z } = getSpawnPosition(p, idxInTeam, total, mapId, format, isDualPlatform);
    const passiveShield =
      getEffectiveFighterPassives(p.characterId, p.passiveUnlocked).autoShieldCooldownSec > 0;
    const live = makeInitialLiveState(x, z, passiveShield);
    nextStates[p.id] = live;
    return {
      ...p,
      ...live,
    };
  });

  return { players: nextPlayers, playerStates: nextStates };
}

function mergePlayerWithLiveState(
  p: FirestoreRoomPlayer,
  live: FirestorePlayerLiveState | undefined,
  nowMs: number,
): OnlinePlayerPublic {
  const weight = live?.weight ?? p.weight ?? GAME_CONSTANTS.START_WEIGHT;
  const maxWeight = live?.maxWeight ?? p.maxWeight ?? weight;
  const x = live?.x ?? p.x ?? 0;
  const y = live?.y ?? p.y ?? 0;
  const z = live?.z ?? p.z ?? 0;
  const vx = live?.vx ?? p.vx ?? 0;
  const vz = live?.vz ?? p.vz ?? 0;
  const yaw = live?.rotY ?? live?.yaw ?? p.yaw ?? 0;
  const anim = live?.anim ?? p.anim ?? 'idle';
  const dashing = live?.dashing ?? p.dashing ?? false;
  const alive = live?.alive ?? p.alive ?? true;
  const score = live?.score ?? p.score ?? 0;
  const burgersEaten = live?.burgersEaten ?? p.burgersEaten ?? 0;
  const junkEaten = live?.junkEaten ?? p.junkEaten ?? 0;
  const hitsTaken = live?.hitsTaken ?? p.hitsTaken ?? 0;
  const activePowerUps = live?.activePowerUps ?? p.activePowerUps ?? {};
  const passiveShieldActive = live?.passiveShieldActive ?? p.passiveShieldActive ?? false;
  const carryingBomb = live?.carryingBomb ?? p.carryingBomb ?? false;
  const poisonChain = live?.poisonChain ?? p.poisonChain ?? 0;
  const cleanseStreak = live?.cleanseStreak ?? p.cleanseStreak ?? 0;
  const emoteUntil = live?.emoteUntil ?? p.emoteUntil ?? 0;
  const emoteTextRaw = live?.emoteText ?? p.emoteText ?? null;
  const animEmoteUntil = live?.animEmoteUntil ?? p.animEmoteUntil ?? 0;
  const animEmoteRaw = live?.animEmote ?? p.animEmote ?? null;

  return {
    id: p.id,
    nickname: p.nickname,
    clanTag: p.clanTag ?? null,
    trophies: p.trophies ?? 0,
    characterId: p.characterId,
    skinId: p.skinId,
    trailId: p.trailId,
    cosmetics: p.cosmetics ?? {},
    petId: p.petId ?? null,
    passiveUnlocked: Boolean(p.passiveUnlocked),
    ready: Boolean(p.ready),
    isHost: Boolean(p.isHost),
    connected: p.connected !== false,
    spectator: Boolean(p.spectator),
    team: p.team ?? 'blue',
    x,
    y,
    z,
    vx,
    vz,
    yaw,
    anim,
    dashing,
    weight,
    maxWeight,
    score,
    alive,
    burgersEaten,
    junkEaten,
    hitsTaken,
    activePowerUps,
    passiveShieldActive,
    emoteText: emoteTextRaw && emoteUntil > nowMs ? emoteTextRaw : undefined,
    emoteUntil: emoteTextRaw && emoteUntil > nowMs ? emoteUntil : undefined,
    animEmote: animEmoteRaw && animEmoteUntil > nowMs ? animEmoteRaw : undefined,
    animEmoteUntil: animEmoteRaw && animEmoteUntil > nowMs ? animEmoteUntil : undefined,
    victoryAnim: p.victoryAnim,
    defeatAnim: p.defeatAnim,
    isBot: Boolean(p.isBot),
    poisonChain,
    cleanseStreak,
    carryingBomb,
  };
}

export function buildOnlineRoomSnapshot(
  docData: FirestoreRoomDoc,
  nowMs = Date.now(),
): OnlineRoomSnapshot {
  const map = MAPS[docData.mapId] ?? MAPS.kitchen;
  const scale = docData.isDualPlatform ? getDualPlatformScale(docData.format) : 1;
  const gapOffset = docData.isDualPlatform
    ? getDualPlatformGapOffset(map.baseRadius, docData.format)
    : 0;

  let countdown = 0;
  if (docData.phase === 'countdown' && docData.countdownStartedAt) {
    const elapsedSec = (nowMs - docData.countdownStartedAt) / 1000;
    countdown = Math.max(0, Math.ceil(COUNTDOWN_DURATION_SEC - elapsedSec));
  }

  let voting: OnlineRoomSnapshot['voting'] = null;
  if (docData.voting) {
    const remSec =
      docData.phase === 'voting'
        ? Math.max(
            0,
            Math.ceil(docData.voting.durationSec - (nowMs - docData.voting.startedAt) / 1000),
          )
        : 0;
    voting = {
      remainingSec: remSec,
      options: docData.voting.options,
      votes: docData.voting.votes ?? {},
      winningOptionId: docData.voting.winningOptionId ?? null,
    };
  }

  let elapsedTime = 0;
  let timeRemaining: number = docData.duration;
  if (docData.phase === 'playing' && docData.matchStartedAt) {
    elapsedTime = Math.max(0, Math.floor((nowMs - docData.matchStartedAt) / 1000));
    timeRemaining = Math.max(0, docData.duration - elapsedTime);
  } else if (docData.phase === 'results' && docData.matchStartedAt) {
    elapsedTime = Math.min(
      docData.duration,
      Math.max(0, Math.floor((nowMs - docData.matchStartedAt) / 1000)),
    );
    timeRemaining = 0;
  }

  const players = (docData.players ?? []).map((p) =>
    mergePlayerWithLiveState(p, docData.playerStates?.[p.id], nowMs),
  );

  return {
    code: docData.code,
    hostId: docData.hostId,
    mapId: docData.mapId,
    mode: docData.mode,
    teamFormat: docData.format,
    matchType: docData.matchType,
    ruleMode: docData.ruleMode,
    roundDurationSec: docData.duration,
    targetTeamWeight: getTeamTargetWeight(docData.format),
    isDualPlatform: docData.isDualPlatform,
    platformGapOffset: gapOffset,
    phase: docData.phase,
    countdown,
    timeRemaining,
    elapsedTime,
    maxPlayers: docData.maxPlayers,
    platformScale: scale,
    platformOffsetX: 0,
    platformOffsetZ: 0,
    windX: 0,
    windZ: 0,
    voting,
    players,
    chat: docData.chat ?? [],
  };
}

export function buildVotingOptions(): OnlineVoteOption[] {
  const rules: TeamMatchRule[] = ['time', 'target_race', 'survival'];
  const durations: MatchDurationSec[] = [120, 180, 240];
  return rules.map((ruleMode, idx) => ({
    id: `vote_${ruleMode}`,
    ruleMode,
    durationSec:
      ruleMode === 'survival'
        ? 240
        : durations[Math.floor(Math.random() * durations.length)] ??
          MATCH_DURATIONS[idx % MATCH_DURATIONS.length],
  }));
}

export function computeOnlineMatchResults(
  docData: FirestoreRoomDoc,
  nowMs = Date.now(),
): OnlineMatchResults {
  const merged = (docData.players ?? []).map((p) => ({
    base: p,
    live: docData.playerStates?.[p.id],
    pub: mergePlayerWithLiveState(p, docData.playerStates?.[p.id], nowMs),
  }));
  const participants = merged.filter((m) => !m.pub.spectator);

  const bluePlayers = participants.filter((m) => m.pub.team === 'blue');
  const redPlayers = participants.filter((m) => m.pub.team === 'red');
  const blueAlive = bluePlayers.filter((m) => m.pub.alive).length;
  const redAlive = redPlayers.filter((m) => m.pub.alive).length;

  const teamWeights = {
    red: Math.round(
      redPlayers.reduce(
        (s, m) => s + (docData.isDualPlatform && !m.pub.alive ? 0 : m.pub.weight),
        0,
      ),
    ),
    blue: Math.round(
      bluePlayers.reduce(
        (s, m) => s + (docData.isDualPlatform && !m.pub.alive ? 0 : m.pub.weight),
        0,
      ),
    ),
  };

  const sorted = [...participants].sort((a, b) => {
    const bothDead = docData.isDualPlatform && blueAlive === 0 && redAlive === 0;
    if (
      docData.mode === 'last_standing' ||
      (docData.isDualPlatform && (docData.ruleMode === 'survival' || bothDead))
    ) {
      if (a.pub.alive !== b.pub.alive) return a.pub.alive ? -1 : 1;
      const survA = a.live?.survivalTime ?? a.base.survivalTime ?? 0;
      const survB = b.live?.survivalTime ?? b.base.survivalTime ?? 0;
      if (Math.abs(survA - survB) > 0.2) return survB - survA;
    }
    if (Math.round(a.pub.weight) !== Math.round(b.pub.weight)) {
      return b.pub.weight - a.pub.weight;
    }
    if (Math.round(a.pub.maxWeight) !== Math.round(b.pub.maxWeight)) {
      return b.pub.maxWeight - a.pub.maxWeight;
    }
    return b.pub.score - a.pub.score;
  });

  let winnerTeam: TeamId | null = null;
  if (docData.isDualPlatform) {
    if (blueAlive === 0 && redAlive > 0) winnerTeam = 'red';
    else if (redAlive === 0 && blueAlive > 0) winnerTeam = 'blue';
    else if (blueAlive === 0 && redAlive === 0) {
      const redBestSurv = Math.max(0, ...redPlayers.map((m) => m.live?.survivalTime ?? m.base.survivalTime ?? 0));
      const blueBestSurv = Math.max(0, ...bluePlayers.map((m) => m.live?.survivalTime ?? m.base.survivalTime ?? 0));
      if (Math.abs(redBestSurv - blueBestSurv) > 0.2) {
        winnerTeam = redBestSurv > blueBestSurv ? 'red' : 'blue';
      } else {
        const redMaxW = redPlayers.reduce((s, m) => s + m.pub.maxWeight, 0);
        const blueMaxW = bluePlayers.reduce((s, m) => s + m.pub.maxWeight, 0);
        if (Math.round(redMaxW) !== Math.round(blueMaxW)) {
          winnerTeam = redMaxW > blueMaxW ? 'red' : 'blue';
        } else {
          const redScore = redPlayers.reduce((s, m) => s + m.pub.score, 0);
          const blueScore = bluePlayers.reduce((s, m) => s + m.pub.score, 0);
          if (redScore !== blueScore) {
            winnerTeam = redScore > blueScore ? 'red' : 'blue';
          }
        }
      }
    } else if (teamWeights.red > teamWeights.blue) winnerTeam = 'red';
    else if (teamWeights.blue > teamWeights.red) winnerTeam = 'blue';
    else if (redAlive > blueAlive) winnerTeam = 'red';
    else if (blueAlive > redAlive) winnerTeam = 'blue';
  } else if (docData.mode === 'team_battle') {
    if (teamWeights.red > teamWeights.blue) winnerTeam = 'red';
    else if (teamWeights.blue > teamWeights.red) winnerTeam = 'blue';
  }

  const isTeamResult = docData.mode === 'team_battle' || docData.isDualPlatform;
  const winnerId = isTeamResult ? null : (sorted[0]?.pub.id ?? null);
  const realHumanCount = participants.filter((m) => !m.pub.isBot).length;
  const rankedEligible = realHumanCount >= 2;
  const mvpId =
    [...participants].sort(
      (a, b) =>
        Math.round(b.pub.weight) - Math.round(a.pub.weight) ||
        Math.round(b.pub.maxWeight) - Math.round(a.pub.maxWeight) ||
        b.pub.score - a.pub.score,
    )[0]?.pub.id ?? null;

  const maxBurgersId = [...sorted].sort(
    (a, b) => b.pub.burgersEaten - a.pub.burgersEaten || b.pub.junkEaten - a.pub.junkEaten,
  )[0]?.pub.id;
  const maxHitsItem = [...sorted].sort((a, b) => b.pub.hitsTaken - a.pub.hitsTaken)[0];
  const minHitsId = [...sorted].sort((a, b) => a.pub.hitsTaken - b.pub.hitsTaken)[0]?.pub.id;
  const maxWeightId = [...sorted].sort((a, b) => b.pub.maxWeight - a.pub.maxWeight)[0]?.pub.id;

  const standings: OnlineResultPlayer[] = sorted.map((m, index) => {
    const p = m.pub;
    const place = index + 1;
    const isWinner = isTeamResult
      ? winnerTeam !== null && p.team === winnerTeam
      : p.id === winnerId;

    let titleKey: OnlineResultPlayer['titleKey'] = 'survivor';
    if (p.id === maxBurgersId && (p.burgersEaten > 0 || p.junkEaten > 0)) {
      titleKey = 'glutton';
    } else if (maxHitsItem && p.id === maxHitsItem.pub.id && maxHitsItem.pub.hitsTaken > 0) {
      titleKey = 'broccoli_king';
    } else if (p.id === maxWeightId) {
      titleKey = 'heavyweight';
    } else if (p.id === minHitsId) {
      titleKey = 'dodger';
    }

    const coinBreakdown = computeMatchCoinBreakdown({
      score: p.score,
      survivalTime: m.live?.survivalTime ?? m.base.survivalTime ?? docData.duration,
      arenaCoins: m.live?.arenaCoins ?? m.base.arenaCoins ?? 0,
      isOnline: true,
      place,
      victory: isWinner,
      petId: p.petId ?? null,
    });

    return {
      id: p.id,
      nickname: p.nickname,
      clanTag: p.clanTag ?? null,
      characterId: p.characterId,
      skinId: p.skinId,
      petId: p.petId ?? null,
      team: p.team,
      place,
      weight: Math.round(p.weight),
      maxWeight: Math.round(p.maxWeight),
      score: Math.round(p.score),
      burgersEaten: p.burgersEaten,
      junkEaten: p.junkEaten,
      hitsTaken: p.hitsTaken,
      alive: p.alive,
      coinsEarned: coinBreakdown.totalCoins,
      coinBreakdown,
      titleKey,
      isWinner,
      isMvp: mvpId !== null && p.id === mvpId,
      isBot: Boolean(p.isBot),
      victoryAnim: p.victoryAnim,
      defeatAnim: p.defeatAnim,
    };
  });

  return {
    mode: docData.isDualPlatform ? 'team_battle' : docData.mode,
    teamFormat: docData.isDualPlatform ? docData.format : undefined,
    ruleMode: docData.isDualPlatform ? docData.ruleMode : undefined,
    winnerId,
    winnerTeam,
    mvpId,
    rankedEligible,
    teamWeights,
    standings,
  };
}

const localRooms = new Map<string, FirestoreRoomDoc>();
const roomRankedMap = new Map<string, boolean>();
const localRoomSubs = new Map<
  string,
  Set<{
    onUpdate: (data: { doc: FirestoreRoomDoc; snapshot: OnlineRoomSnapshot }) => void;
    onMissing: () => void;
  }>
>();

function getRoomBranchPath(code: string, isRanked: boolean): string {
  const upper = code.trim().toUpperCase();
  return isRanked ? `rooms/ranked/${upper}` : `rooms/${upper}`;
}

function getMatchBranchPath(code: string, isRanked: boolean): string {
  const upper = code.trim().toUpperCase();
  return isRanked ? `matches/ranked/${upper}` : `matches/${upper}`;
}

async function resolveRoomLocation(
  rtdb: ReturnType<typeof getRtdb>,
  code: string,
  rankedHint?: boolean,
): Promise<{
  isRanked: boolean;
  roomPath: string;
  matchPath: string;
  data: FirestoreRoomDoc | null;
}> {
  const upper = code.trim().toUpperCase();
  if (typeof rankedHint === 'boolean') {
    roomRankedMap.set(upper, rankedHint);
    const roomPath = getRoomBranchPath(upper, rankedHint);
    const snap = await rtdbGet(rtdbRef(rtdb, roomPath));
    return {
      isRanked: rankedHint,
      roomPath,
      matchPath: getMatchBranchPath(upper, rankedHint),
      data: normalizeRtdbRoomDoc(snap.val()),
    };
  }
  const cached = roomRankedMap.get(upper);
  if (cached !== undefined) {
    const roomPath = getRoomBranchPath(upper, cached);
    const snap = await rtdbGet(rtdbRef(rtdb, roomPath));
    const data = normalizeRtdbRoomDoc(snap.val());
    if (data) {
      return {
        isRanked: cached,
        roomPath,
        matchPath: getMatchBranchPath(upper, cached),
        data,
      };
    }
  }
  const casualPath = getRoomBranchPath(upper, false);
  const casualSnap = await rtdbGet(rtdbRef(rtdb, casualPath));
  const casualData = normalizeRtdbRoomDoc(casualSnap.val());
  if (casualData) {
    const rankedFlag = casualData.matchType === 'ranked';
    roomRankedMap.set(upper, rankedFlag);
    return {
      isRanked: rankedFlag,
      roomPath: casualPath,
      matchPath: getMatchBranchPath(upper, false),
      data: casualData,
    };
  }
  const rankedPath = getRoomBranchPath(upper, true);
  const rankedSnap = await rtdbGet(rtdbRef(rtdb, rankedPath));
  const rankedData = normalizeRtdbRoomDoc(rankedSnap.val());
  if (rankedData) {
    roomRankedMap.set(upper, true);
    return {
      isRanked: true,
      roomPath: rankedPath,
      matchPath: getMatchBranchPath(upper, true),
      data: rankedData,
    };
  }
  return {
    isRanked: Boolean(cached),
    roomPath: getRoomBranchPath(upper, Boolean(cached)),
    matchPath: getMatchBranchPath(upper, Boolean(cached)),
    data: null,
  };
}

function notifyLocalRoom(code: string): void {
  const upper = code.toUpperCase();
  const subs = localRoomSubs.get(upper);
  if (!subs) return;
  const docData = localRooms.get(upper);
  for (const s of subs) {
    if (!docData) s.onMissing();
    else s.onUpdate({ doc: docData, snapshot: buildOnlineRoomSnapshot(docData) });
  }
}

function toArraySafe<T>(raw: unknown): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((v): v is T => v !== undefined && v !== null);
  if (typeof raw === 'object') {
    return Object.values(raw as Record<string, T>).filter(
      (v): v is T => v !== undefined && v !== null,
    );
  }
  return [];
}

function normalizeRtdbRoomDoc(raw: unknown): FirestoreRoomDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<FirestoreRoomDoc>;
  if (!r.code) return null;
  const players = toArraySafe<FirestoreRoomPlayer>(r.players).map((p) => ({
    ...p,
    cosmetics: p.cosmetics ?? {},
    activePowerUps: p.activePowerUps ?? {},
  }));
  const rawStates =
    r.playerStates && typeof r.playerStates === 'object' ? r.playerStates : {};
  const playerStates: Record<string, FirestorePlayerLiveState> = {};
  for (const [k, st] of Object.entries(rawStates)) {
    if (st && typeof st === 'object') {
      playerStates[k] = {
        ...st,
        activePowerUps: st.activePowerUps ?? {},
      };
    }
  }
  const chat = toArraySafe<OnlineChatMessage>(r.chat);
  const hostUnlockedMaps = toArraySafe<MapId>(r.hostUnlockedMaps);
  const voting = r.voting
    ? {
        startedAt: r.voting.startedAt ?? Date.now(),
        durationSec: r.voting.durationSec ?? VOTING_DURATION_SEC,
        options: toArraySafe<OnlineVoteOption>(r.voting.options),
        votes: r.voting.votes ?? {},
        winningOptionId: r.voting.winningOptionId ?? null,
      }
    : null;
  return {
    code: String(r.code).toUpperCase(),
    status: r.status ?? 'waiting',
    hostId: r.hostId ?? '',
    format: r.format ?? '1v1',
    matchType: r.matchType ?? 'online',
    mode: r.mode ?? 'team_battle',
    mapId: r.mapId ?? 'kitchen',
    ruleMode: r.ruleMode ?? 'time',
    duration: r.duration ?? 180,
    isDualPlatform: r.isDualPlatform ?? true,
    maxPlayers: r.maxPlayers ?? 2,
    phase: r.phase ?? 'lobby',
    voting,
    countdownStartedAt: r.countdownStartedAt ?? null,
    matchStartedAt: r.matchStartedAt ?? null,
    hostUnlockedMaps: hostUnlockedMaps.length > 0 ? hostUnlockedMaps : ['kitchen'],
    players,
    playerStates,
    chat,
    results: r.results ?? null,
    createdAt: r.createdAt ?? Date.now(),
    updatedAt: r.updatedAt ?? Date.now(),
  };
}

function normalizeMatchPlayersMap(
  raw: unknown,
): Record<string, FirestorePlayerLiveState> | null {
  if (!raw || typeof raw !== 'object') return null;
  const out: Record<string, FirestorePlayerLiveState> = {};
  for (const [k, val] of Object.entries(raw as Record<string, FirestorePlayerLiveState>)) {
    if (val && typeof val === 'object') {
      out[k] = {
        ...val,
        activePowerUps: val.activePowerUps ?? {},
      };
    }
  }
  return out;
}

async function syncRoomDisconnectHook(
  code: string,
  players: FirestoreRoomPlayer[],
  isRanked = roomRankedMap.get(code.toUpperCase()) ?? false,
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  try {
    const rtdb = getRtdb();
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(code, isRanked));
    const matchRef = rtdbRef(rtdb, getMatchBranchPath(code, isRanked));
    const humanCount = players.filter((p) => !p.isBot && !p.spectator).length;
    if (humanCount <= 1) {
      await rtdbOnDisconnect(roomRef).remove();
      await rtdbOnDisconnect(matchRef).remove();
    } else {
      await rtdbOnDisconnect(roomRef).cancel();
      await rtdbOnDisconnect(matchRef).cancel();
    }
  } catch {
    // ignore disconnect registration errors in restricted runtimes
  }
}

async function cancelRoomDisconnectHook(
  code: string,
  isRanked = roomRankedMap.get(code.toUpperCase()) ?? false,
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  try {
    const rtdb = getRtdb();
    await rtdbOnDisconnect(rtdbRef(rtdb, getRoomBranchPath(code, isRanked))).cancel();
    await rtdbOnDisconnect(rtdbRef(rtdb, getMatchBranchPath(code, isRanked))).cancel();
  } catch {
    // ignore
  }
}

export async function createFirestoreRoom(params: {
  host: RoomPlayerProfileInput;
  format: TeamFormat;
  matchType: MatchType;
  mode?: OnlineGameMode;
  mapId?: MapId;
  hostUnlockedMaps?: MapId[];
  ruleMode?: TeamMatchRule;
  duration?: MatchDurationSec;
  isDualPlatform?: boolean;
}): Promise<{
  ok: boolean;
  code?: string;
  playerId?: string;
  snapshot?: OnlineRoomSnapshot;
  createdAt?: number;
  error?: string;
}> {
  try {
    const isDualPlatform = params.isDualPlatform ?? true;
    const format: TeamFormat = params.format ?? '1v1';
    const maxPlayers = isDualPlatform ? TEAM_FORMAT_TEAM_SIZE[format] * 2 : 4;
    const playerId = params.host.playerId || generatePlayerId();
    const hostPlayer = createRoomPlayerRecord({
      ...params.host,
      id: playerId,
      team: 'blue',
      isHost: true,
      isBot: false,
      ready: true,
      spectator: false,
    });

    if (!isFirebaseConfigured()) {
      let code = '';
      for (let i = 0; i < 8; i++) {
        const c = generateRoomCodeString();
        if (!localRooms.has(c)) {
          code = c;
          break;
        }
      }
      if (!code) return { ok: false, error: 'CONNECTION_FAILED' };
      const now = Date.now();
      const roomDoc: FirestoreRoomDoc = sanitizeForFirestore({
        code,
        status: 'waiting',
        hostId: playerId,
        format,
        matchType: params.matchType,
        mode: isDualPlatform ? 'team_battle' : (params.mode ?? 'team_battle'),
        mapId: params.mapId ?? 'kitchen',
        ruleMode: params.ruleMode ?? 'time',
        duration: params.duration ?? 180,
        isDualPlatform,
        maxPlayers,
        phase: 'lobby',
        voting: null,
        countdownStartedAt: null,
        matchStartedAt: null,
        hostUnlockedMaps: params.hostUnlockedMaps ?? ['kitchen'],
        players: [hostPlayer],
        playerStates: { [playerId]: makeInitialLiveState(0, 0, hostPlayer.passiveShieldActive) },
        chat: [],
        results: null,
        createdAt: now,
        updatedAt: now,
      });
      localRooms.set(code, roomDoc);
      return {
        ok: true,
        code,
        playerId,
        createdAt: now,
        snapshot: buildOnlineRoomSnapshot(roomDoc, now),
      };
    }

    const isRanked = params.matchType === 'ranked';
    const rtdb = getRtdb();
    let code = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateRoomCodeString();
      const [existingCasual, existingRanked] = await Promise.all([
        rtdbGet(rtdbRef(rtdb, getRoomBranchPath(candidate, false))),
        rtdbGet(rtdbRef(rtdb, getRoomBranchPath(candidate, true))),
      ]);
      if (!existingCasual.exists() && !existingRanked.exists()) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      return { ok: false, error: 'CONNECTION_FAILED' };
    }

    roomRankedMap.set(code, isRanked);
    const now = Date.now();
    const roomDoc: FirestoreRoomDoc = sanitizeForFirestore({
      code,
      status: 'waiting',
      hostId: playerId,
      format,
      matchType: params.matchType,
      mode: isDualPlatform ? 'team_battle' : (params.mode ?? 'team_battle'),
      mapId: params.mapId ?? 'kitchen',
      ruleMode: params.ruleMode ?? 'time',
      duration: params.duration ?? 180,
      isDualPlatform,
      maxPlayers,
      phase: 'lobby',
      voting: null,
      countdownStartedAt: null,
      matchStartedAt: null,
      hostUnlockedMaps: params.hostUnlockedMaps ?? ['kitchen'],
      players: [hostPlayer],
      playerStates: {
        [playerId]: makeInitialLiveState(0, 0, hostPlayer.passiveShieldActive),
      },
      chat: [],
      results: null,
      createdAt: now,
      updatedAt: now,
    });

    const roomRef = rtdbRef(rtdb, getRoomBranchPath(code, isRanked));
    await rtdbSet(roomRef, roomDoc);
    await rtdbOnDisconnect(roomRef).remove();
    await rtdbOnDisconnect(rtdbRef(rtdb, getMatchBranchPath(code, isRanked))).remove();

    return {
      ok: true,
      code,
      playerId,
      createdAt: now,
      snapshot: buildOnlineRoomSnapshot(roomDoc, now),
    };
  } catch (err) {
    console.error('createFirestoreRoom RTDB error:', err);
    return { ok: false, error: 'CONNECTION_FAILED' };
  }
}

export async function joinFirestoreRoom(params: {
  code: string;
  player: RoomPlayerProfileInput;
  asSpectator?: boolean;
  ranked?: boolean;
}): Promise<{
  ok: boolean;
  code?: string;
  playerId?: string;
  snapshot?: OnlineRoomSnapshot;
  error?: string;
}> {
  const cleanCode = params.code.trim().toUpperCase();
  if (cleanCode.length < 4) {
    return { ok: false, error: 'ROOM_NOT_FOUND' };
  }

  try {
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(cleanCode);
      if (!data) return { ok: false, error: 'ROOM_NOT_FOUND' };
      const playerId = params.player.playerId || generatePlayerId();
      const now = Date.now();
      const players = [...data.players];
      const existingIdx = players.findIndex((p) => p.id === playerId);
      if (existingIdx >= 0) {
        players[existingIdx] = { ...players[existingIdx], connected: true };
        const updated = sanitizeForFirestore({ ...data, players, updatedAt: now });
        localRooms.set(cleanCode, updated);
        notifyLocalRoom(cleanCode);
        return {
          ok: true,
          code: cleanCode,
          playerId,
          snapshot: buildOnlineRoomSnapshot(updated, now),
        };
      }
      if (data.phase !== 'lobby' && !params.asSpectator) {
        return { ok: false, error: 'MATCH_IN_PROGRESS' };
      }
      if (
        !params.asSpectator &&
        players.filter((p) => !p.spectator).length >= data.maxPlayers
      ) {
        return { ok: false, error: 'ROOM_FULL' };
      }
      const newPlayer = createRoomPlayerRecord({
        ...params.player,
        id: playerId,
        team: pickBalancedTeam(players),
        isHost: false,
        isBot: false,
        ready: false,
        spectator: Boolean(params.asSpectator),
      });
      const updated = sanitizeForFirestore({
        ...data,
        players: [...players, newPlayer],
        playerStates: {
          ...(data.playerStates ?? {}),
          [playerId]: makeInitialLiveState(0, 0, newPlayer.passiveShieldActive),
        },
        updatedAt: now,
      });
      localRooms.set(cleanCode, updated);
      notifyLocalRoom(cleanCode);
      return {
        ok: true,
        code: cleanCode,
        playerId,
        snapshot: buildOnlineRoomSnapshot(updated, now),
      };
    }

    const rtdb = getRtdb();
    const resolved = await resolveRoomLocation(rtdb, cleanCode, params.ranked);
    const roomRef = rtdbRef(rtdb, resolved.roomPath);
    const data = resolved.data;
    if (!data) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }
    const isRanked = resolved.isRanked;

    const playerId = params.player.playerId || generatePlayerId();
    const now = Date.now();
    const players: FirestoreRoomPlayer[] = [...data.players];
    const activePlayers = players.filter((p) => !p.spectator);

    const existingIdx = players.findIndex((p) => p.id === playerId);
    if (existingIdx >= 0) {
      players[existingIdx] = {
        ...players[existingIdx],
        connected: true,
      };
      const updated: FirestoreRoomDoc = sanitizeForFirestore({
        ...data,
        players,
        updatedAt: now,
      });
      await rtdbUpdate(roomRef, { players: updated.players, updatedAt: now });
      await syncRoomDisconnectHook(cleanCode, updated.players, isRanked);
      return {
        ok: true,
        code: cleanCode,
        playerId,
        snapshot: buildOnlineRoomSnapshot(updated, now),
      };
    }

    if (data.phase !== 'lobby' && !params.asSpectator) {
      return { ok: false, error: 'MATCH_IN_PROGRESS' };
    }

    if (!params.asSpectator && activePlayers.length >= data.maxPlayers) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    const team = pickBalancedTeam(players);
    const newPlayer = createRoomPlayerRecord({
      ...params.player,
      id: playerId,
      team,
      isHost: false,
      isBot: false,
      ready: false,
      spectator: Boolean(params.asSpectator),
    });

    const nextPlayers = [...players, newPlayer];
    const nextLive = makeInitialLiveState(0, 0, newPlayer.passiveShieldActive);
    const nextStates: Record<string, FirestorePlayerLiveState> = {
      ...(data.playerStates ?? {}),
      [playerId]: nextLive,
    };

    const updated: FirestoreRoomDoc = sanitizeForFirestore({
      ...data,
      players: nextPlayers,
      playerStates: nextStates,
      updatedAt: now,
    });

    await rtdbUpdate(roomRef, {
      players: updated.players,
      [`playerStates/${playerId}`]: updated.playerStates[playerId],
      updatedAt: now,
    });
    await syncRoomDisconnectHook(cleanCode, nextPlayers, isRanked);

    return {
      ok: true,
      code: cleanCode,
      playerId,
      snapshot: buildOnlineRoomSnapshot(updated, now),
    };
  } catch (err) {
    console.error('joinFirestoreRoom RTDB error:', err);
    return { ok: false, error: 'CONNECTION_FAILED' };
  }
}

export async function findOrCreateOnlineFirestoreRoom(params: {
  player: RoomPlayerProfileInput;
  format: TeamFormat;
  mapId?: MapId;
  hostUnlockedMaps?: MapId[];
  ranked?: boolean;
}): Promise<{
  ok: boolean;
  code?: string;
  playerId?: string;
  snapshot?: OnlineRoomSnapshot;
  error?: string;
}> {
  const isRanked = Boolean(params.ranked);
  const targetMatchType: MatchType = isRanked ? 'ranked' : 'online';
  try {
    if (!isFirebaseConfigured()) {
      const now = Date.now();
      const candidates: FirestoreRoomDoc[] = [];
      for (const d of localRooms.values()) {
        if (d.status !== 'waiting' || d.phase !== 'lobby') continue;
        if (d.matchType !== targetMatchType || d.format !== params.format) continue;
        if (now - (d.createdAt ?? 0) > ONLINE_OPEN_WINDOW_MS) continue;
        const activeCount = (d.players ?? []).filter((p) => !p.spectator).length;
        if (activeCount <= 0 || activeCount >= d.maxPlayers) continue;
        candidates.push(d);
      }
      candidates.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
      for (const c of candidates) {
        const joined = await joinFirestoreRoom({
          code: c.code,
          player: params.player,
          ranked: isRanked,
        });
        if (joined.ok) return joined;
      }
      return await createFirestoreRoom({
        host: params.player,
        format: params.format,
        matchType: targetMatchType,
        mode: 'team_battle',
        mapId: params.mapId ?? 'kitchen',
        hostUnlockedMaps: params.hostUnlockedMaps ?? ['kitchen'],
        ruleMode: 'time',
        duration: 180,
        isDualPlatform: true,
      });
    }

    const rtdb = getRtdb();
    const roomsSnap = await rtdbGet(rtdbRef(rtdb, isRanked ? 'rooms/ranked' : 'rooms'));
    const now = Date.now();
    const candidates: FirestoreRoomDoc[] = [];

    if (roomsSnap.exists()) {
      const allRooms = roomsSnap.val() as Record<string, unknown>;
      for (const [key, raw] of Object.entries(allRooms)) {
        if (!isRanked && key === 'ranked') continue;
        const d = normalizeRtdbRoomDoc(raw);
        if (!d || d.status !== 'waiting' || d.phase !== 'lobby') continue;
        if (d.matchType !== targetMatchType || d.format !== params.format) continue;
        if (now - (d.createdAt ?? 0) > ONLINE_OPEN_WINDOW_MS) continue;
        const activeCount = d.players.filter((p) => !p.spectator).length;
        if (activeCount <= 0 || activeCount >= d.maxPlayers) continue;
        candidates.push(d);
      }
    }

    // Oldest open room first so simultaneous matchmakers converge deterministically
    candidates.sort(
      (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.code.localeCompare(b.code),
    );

    for (const candidate of candidates) {
      const joined = await joinFirestoreRoom({
        code: candidate.code,
        player: params.player,
        ranked: isRanked,
      });
      if (joined.ok) {
        return joined;
      }
    }

    return await createFirestoreRoom({
      host: params.player,
      format: params.format,
      matchType: targetMatchType,
      mode: 'team_battle',
      mapId: params.mapId ?? 'kitchen',
      hostUnlockedMaps: params.hostUnlockedMaps ?? ['kitchen'],
      ruleMode: 'time',
      duration: 180,
      isDualPlatform: true,
    });
  } catch (err) {
    console.error('findOrCreateOnlineFirestoreRoom RTDB error:', err);
    return { ok: false, error: 'CONNECTION_FAILED' };
  }
}

export async function findEarlierOnlineRoomAndMigrate(params: {
  currentCode: string;
  currentCreatedAt: number;
  format: TeamFormat;
  player: RoomPlayerProfileInput;
  ranked?: boolean;
}): Promise<{
  migrated: boolean;
  code?: string;
  playerId?: string;
  snapshot?: OnlineRoomSnapshot;
}> {
  const upperCurrent = params.currentCode.trim().toUpperCase();
  if (!upperCurrent) return { migrated: false };
  const isRanked = Boolean(params.ranked ?? roomRankedMap.get(upperCurrent));
  const targetMatchType: MatchType = isRanked ? 'ranked' : 'online';
  try {
    const now = Date.now();
    if (!isFirebaseConfigured()) {
      const myDoc = localRooms.get(upperCurrent);
      if (!myDoc || myDoc.phase !== 'lobby' || myDoc.matchType !== targetMatchType) {
        return { migrated: false };
      }
      const myHumans = (myDoc.players ?? []).filter((p) => !p.isBot && !p.spectator).length;
      if (myHumans > 1) return { migrated: false };

      const candidates: FirestoreRoomDoc[] = [];
      for (const d of localRooms.values()) {
        if (d.code === upperCurrent) continue;
        if (d.status !== 'waiting' || d.phase !== 'lobby') continue;
        if (d.matchType !== targetMatchType || d.format !== params.format) continue;
        if (now - (d.createdAt ?? 0) > ONLINE_OPEN_WINDOW_MS) continue;
        const isEarlier =
          (d.createdAt ?? 0) < params.currentCreatedAt ||
          ((d.createdAt ?? 0) === params.currentCreatedAt && d.code < upperCurrent);
        if (!isEarlier) continue;
        const activeCount = (d.players ?? []).filter((p) => !p.spectator).length;
        if (activeCount <= 0 || activeCount >= d.maxPlayers) continue;
        candidates.push(d);
      }
      candidates.sort(
        (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.code.localeCompare(b.code),
      );
      for (const candidate of candidates) {
        const joined = await joinFirestoreRoom({
          code: candidate.code,
          player: params.player,
          ranked: isRanked,
        });
        if (joined.ok && joined.code && joined.playerId && joined.snapshot) {
          localRooms.delete(upperCurrent);
          notifyLocalRoom(upperCurrent);
          return {
            migrated: true,
            code: joined.code,
            playerId: joined.playerId,
            snapshot: joined.snapshot,
          };
        }
      }
      return { migrated: false };
    }

    const rtdb = getRtdb();
    const myRoomPath = getRoomBranchPath(upperCurrent, isRanked);
    const mySnap = await rtdbGet(rtdbRef(rtdb, myRoomPath));
    const myDoc = normalizeRtdbRoomDoc(mySnap.val());
    if (!myDoc || myDoc.phase !== 'lobby' || myDoc.matchType !== targetMatchType) {
      return { migrated: false };
    }
    const myHumans = myDoc.players.filter((p) => !p.isBot && !p.spectator).length;
    if (myHumans > 1) return { migrated: false };

    const roomsSnap = await rtdbGet(rtdbRef(rtdb, isRanked ? 'rooms/ranked' : 'rooms'));
    if (!roomsSnap.exists()) return { migrated: false };

    const candidates: FirestoreRoomDoc[] = [];
    const allRooms = roomsSnap.val() as Record<string, unknown>;
    for (const [key, raw] of Object.entries(allRooms)) {
      if (!isRanked && key === 'ranked') continue;
      const d = normalizeRtdbRoomDoc(raw);
      if (!d || d.code === upperCurrent) continue;
      if (d.status !== 'waiting' || d.phase !== 'lobby') continue;
      if (d.matchType !== targetMatchType || d.format !== params.format) continue;
      if (now - (d.createdAt ?? 0) > ONLINE_OPEN_WINDOW_MS) continue;
      const isEarlier =
        (d.createdAt ?? 0) < params.currentCreatedAt ||
        ((d.createdAt ?? 0) === params.currentCreatedAt && d.code < upperCurrent);
      if (!isEarlier) continue;
      const activeCount = d.players.filter((p) => !p.spectator).length;
      if (activeCount <= 0 || activeCount >= d.maxPlayers) continue;
      candidates.push(d);
    }

    candidates.sort(
      (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || a.code.localeCompare(b.code),
    );

    for (const candidate of candidates) {
      const joined = await joinFirestoreRoom({
        code: candidate.code,
        player: params.player,
        ranked: isRanked,
      });
      if (joined.ok && joined.code && joined.playerId && joined.snapshot) {
        await cancelRoomDisconnectHook(upperCurrent, isRanked);
        await rtdbRemove(rtdbRef(rtdb, myRoomPath)).catch(() => {});
        await rtdbRemove(rtdbRef(rtdb, getMatchBranchPath(upperCurrent, isRanked))).catch(() => {});
        return {
          migrated: true,
          code: joined.code,
          playerId: joined.playerId,
          snapshot: joined.snapshot,
        };
      }
    }

    return { migrated: false };
  } catch (err) {
    console.error('findEarlierOnlineRoomAndMigrate error:', err);
    return { migrated: false };
  }
}

export function subscribeFirestoreRoom(
  code: string,
  onUpdate: (data: { doc: FirestoreRoomDoc; snapshot: OnlineRoomSnapshot }) => void,
  onMissing: () => void,
  onError?: (err: unknown) => void,
  isRankedHint?: boolean,
): () => void {
  const upper = code.trim().toUpperCase();
  if (!isFirebaseConfigured()) {
    const sub = { onUpdate, onMissing };
    const set = localRoomSubs.get(upper) ?? new Set();
    set.add(sub);
    localRoomSubs.set(upper, set);
    const cur = localRooms.get(upper);
    if (!cur) onMissing();
    else onUpdate({ doc: cur, snapshot: buildOnlineRoomSnapshot(cur) });
    return () => {
      const s = localRoomSubs.get(upper);
      if (s) {
        s.delete(sub);
        if (s.size === 0) localRoomSubs.delete(upper);
      }
    };
  }

  const isRanked = isRankedHint ?? roomRankedMap.get(upper) ?? false;
  roomRankedMap.set(upper, isRanked);
  const rtdb = getRtdb();
  const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
  const matchPlayersRef = rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked)}/players`);

  let latestRoomDoc: FirestoreRoomDoc | null = null;
  let latestMatchPlayers: Record<string, FirestorePlayerLiveState> | null = null;
  let unsubscribed = false;

  const emitMerged = () => {
    if (unsubscribed || !latestRoomDoc) return;
    const mergedDoc: FirestoreRoomDoc = latestMatchPlayers
      ? {
          ...latestRoomDoc,
          playerStates: {
            ...latestRoomDoc.playerStates,
            ...latestMatchPlayers,
          },
        }
      : latestRoomDoc;
    onUpdate({
      doc: mergedDoc,
      snapshot: buildOnlineRoomSnapshot(mergedDoc),
    });
  };

  const unsubRoom = rtdbOnValue(
    roomRef,
    (snap) => {
      if (unsubscribed) return;
      if (!snap.exists()) {
        onMissing();
        return;
      }
      const docData = normalizeRtdbRoomDoc(snap.val());
      if (!docData) {
        onMissing();
        return;
      }
      latestRoomDoc = docData;
      emitMerged();
    },
    (err) => {
      if (!unsubscribed) onError?.(err);
    },
  );

  const unsubMatch = rtdbOnValue(
    matchPlayersRef,
    (snap) => {
      if (unsubscribed) return;
      latestMatchPlayers = snap.exists() ? normalizeMatchPlayersMap(snap.val()) : null;
      emitMerged();
    },
    () => {
      // ignore transient match branch listener error
    },
  );

  return () => {
    unsubscribed = true;
    unsubRoom();
    unsubMatch();
  };
}

export async function setReadyInFirestoreRoom(
  code: string,
  playerId: string,
  ready: boolean,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.phase !== 'lobby') return;
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          players: data.players.map((p) => (p.id === playerId ? { ...p, ready } : p)),
          updatedAt: Date.now(),
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.phase !== 'lobby') return;
    const players = data.players.map((p) => (p.id === playerId ? { ...p, ready } : p));
    await rtdbUpdate(roomRef, sanitizeForFirestore({ players, updatedAt: Date.now() }));
  } catch (err) {
    console.error('setReadyInFirestoreRoom RTDB error:', err);
  }
}

export async function updatePlayerInFirestoreRoom(
  code: string,
  playerId: string,
  patch: Partial<{
    clanTag: string | null;
    trophies: number;
    characterId: CharacterId;
    skinId: string;
    trailId: TrailId;
    cosmetics: EquippedCosmetics;
    petId: PetId | null;
    victoryAnim: VictoryAnimId;
    defeatAnim: DefeatAnimId;
    passiveUnlocked: boolean;
    team: TeamId;
  }>,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.phase !== 'lobby') return;
      const players = data.players.map((p) => {
        if (p.id !== playerId) return p;
        const nextChar = patch.characterId ?? p.characterId;
        const nextPassive = patch.passiveUnlocked ?? p.passiveUnlocked;
        const passiveShieldActive =
          getEffectiveFighterPassives(nextChar, nextPassive).autoShieldCooldownSec > 0;
        return { ...p, ...patch, passiveShieldActive };
      });
      localRooms.set(upper, sanitizeForFirestore({ ...data, players, updatedAt: Date.now() }));
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.phase !== 'lobby') return;
    const players = data.players.map((p) => {
      if (p.id !== playerId) return p;
      const nextChar = patch.characterId ?? p.characterId;
      const nextPassive = patch.passiveUnlocked ?? p.passiveUnlocked;
      const passiveShieldActive =
        getEffectiveFighterPassives(nextChar, nextPassive).autoShieldCooldownSec > 0;
      return {
        ...p,
        ...patch,
        passiveShieldActive,
      };
    });
    await rtdbUpdate(roomRef, sanitizeForFirestore({ players, updatedAt: Date.now() }));
  } catch (err) {
    console.error('updatePlayerInFirestoreRoom RTDB error:', err);
  }
}

export async function updateSettingsInFirestoreRoom(
  code: string,
  hostId: string,
  patch: Partial<{
    mapId: MapId;
    mode: OnlineGameMode;
    ruleMode: TeamMatchRule;
    duration: MatchDurationSec;
    format: TeamFormat;
    hostUnlockedMaps: MapId[];
  }>,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.hostId !== hostId || data.phase !== 'lobby') return;
      const updates: Partial<FirestoreRoomDoc> = { updatedAt: Date.now() };
      if (patch.hostUnlockedMaps) updates.hostUnlockedMaps = patch.hostUnlockedMaps;
      if (patch.mapId) updates.mapId = patch.mapId;
      if (patch.mode && !data.isDualPlatform) {
        updates.mode = patch.mode;
        if (patch.mode === 'team_battle') {
          updates.players = data.players.map((p, idx) => ({
            ...p,
            team: idx % 2 === 0 ? 'blue' : 'red',
          }));
        }
      }
      if (patch.ruleMode && data.isDualPlatform) updates.ruleMode = patch.ruleMode;
      if (patch.duration && data.isDualPlatform) updates.duration = patch.duration;
      if (patch.format && data.isDualPlatform) {
        updates.format = patch.format;
        updates.maxPlayers = TEAM_FORMAT_TEAM_SIZE[patch.format] * 2;
      }
      localRooms.set(upper, sanitizeForFirestore({ ...data, ...updates }));
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.hostId !== hostId || data.phase !== 'lobby') return;
    const updates: Partial<FirestoreRoomDoc> = { updatedAt: Date.now() };
    if (patch.hostUnlockedMaps) updates.hostUnlockedMaps = patch.hostUnlockedMaps;
    if (patch.mapId) updates.mapId = patch.mapId;
    if (patch.mode && !data.isDualPlatform) {
      updates.mode = patch.mode;
      if (patch.mode === 'team_battle') {
        updates.players = data.players.map((p, idx) => ({
          ...p,
          team: idx % 2 === 0 ? 'blue' : 'red',
        }));
      }
    }
    if (patch.ruleMode && data.isDualPlatform) updates.ruleMode = patch.ruleMode;
    if (patch.duration && data.isDualPlatform) updates.duration = patch.duration;
    if (patch.format && data.isDualPlatform) {
      updates.format = patch.format;
      updates.maxPlayers = TEAM_FORMAT_TEAM_SIZE[patch.format] * 2;
    }
    await rtdbUpdate(roomRef, sanitizeForFirestore(updates));
  } catch (err) {
    console.error('updateSettingsInFirestoreRoom RTDB error:', err);
  }
}

export async function assignTeamInFirestoreRoom(
  code: string,
  hostId: string,
  targetPlayerId: string,
  team: TeamId,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.hostId !== hostId || data.phase !== 'lobby') return;
      const players = data.players.map((p) => ({ ...p }));
      const target = players.find((p) => p.id === targetPlayerId);
      if (!target || target.team === team) return;
      if (data.isDualPlatform) {
        const cap = TEAM_FORMAT_TEAM_SIZE[data.format];
        if (
          players.filter((p) => !p.spectator && p.team === team && p.id !== targetPlayerId)
            .length >= cap
        ) {
          const swap = [...players]
            .reverse()
            .find((p) => !p.spectator && p.team === team && p.id !== targetPlayerId);
          if (!swap) return;
          swap.team = target.team;
        }
      }
      target.team = team;
      localRooms.set(upper, sanitizeForFirestore({ ...data, players, updatedAt: Date.now() }));
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.hostId !== hostId || data.phase !== 'lobby') return;
    const players = data.players.map((p) => ({ ...p }));
    const target = players.find((p) => p.id === targetPlayerId);
    if (!target || target.team === team) return;

    if (data.isDualPlatform) {
      const cap = TEAM_FORMAT_TEAM_SIZE[data.format];
      const targetCount = players.filter(
        (p) => !p.spectator && p.team === team && p.id !== targetPlayerId,
      ).length;
      if (targetCount >= cap) {
        const swap = [...players]
          .reverse()
          .find((p) => !p.spectator && p.team === team && p.id !== targetPlayerId);
        if (!swap) return;
        swap.team = target.team;
      }
    }
    target.team = team;
    await rtdbUpdate(roomRef, sanitizeForFirestore({ players, updatedAt: Date.now() }));
  } catch (err) {
    console.error('assignTeamInFirestoreRoom RTDB error:', err);
  }
}

export async function addBotInFirestoreRoom(
  code: string,
  hostId: string,
  preferredTeam?: TeamId,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.hostId !== hostId || data.phase !== 'lobby' || data.matchType === 'ranked') return;
      if (data.players.filter((p) => !p.spectator).length >= data.maxPlayers) return;
      const cap = data.isDualPlatform
        ? TEAM_FORMAT_TEAM_SIZE[data.format]
        : Math.ceil(data.maxPlayers / 2);
      const blueCount = data.players.filter((p) => !p.spectator && p.team === 'blue').length;
      const redCount = data.players.filter((p) => !p.spectator && p.team === 'red').length;
      let team: TeamId = redCount <= blueCount ? 'red' : 'blue';
      if (preferredTeam === 'blue' && blueCount < cap) team = 'blue';
      else if (preferredTeam === 'red' && redCount < cap) team = 'red';
      const bot = createBotRoomPlayer(data.players, team);
      const live = makeInitialLiveState(0, 0, bot.passiveShieldActive);
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          players: [...data.players, bot],
          playerStates: { ...(data.playerStates ?? {}), [bot.id]: live },
          updatedAt: Date.now(),
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.hostId !== hostId || data.phase !== 'lobby' || data.matchType === 'ranked') return;
    const activeCount = data.players.filter((p) => !p.spectator).length;
    if (activeCount >= data.maxPlayers) return;

    const cap = data.isDualPlatform
      ? TEAM_FORMAT_TEAM_SIZE[data.format]
      : Math.ceil(data.maxPlayers / 2);
    const blueCount = data.players.filter((p) => !p.spectator && p.team === 'blue').length;
    const redCount = data.players.filter((p) => !p.spectator && p.team === 'red').length;
    let team: TeamId = redCount <= blueCount ? 'red' : 'blue';
    if (preferredTeam === 'blue' && blueCount < cap) team = 'blue';
    else if (preferredTeam === 'red' && redCount < cap) team = 'red';

    const bot = createBotRoomPlayer(data.players, team);
    const nextPlayers = [...data.players, bot];
    const live = makeInitialLiveState(0, 0, bot.passiveShieldActive);
    await rtdbUpdate(
      roomRef,
      sanitizeForFirestore({
        players: nextPlayers,
        [`playerStates/${bot.id}`]: live,
        updatedAt: Date.now(),
      }),
    );
  } catch (err) {
    console.error('addBotInFirestoreRoom RTDB error:', err);
  }
}

export async function removeBotInFirestoreRoom(
  code: string,
  hostId: string,
  botId: string,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.hostId !== hostId || data.phase !== 'lobby') return;
      const playerStates = { ...(data.playerStates ?? {}) };
      delete playerStates[botId];
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          players: data.players.filter((p) => !(p.id === botId && p.isBot)),
          playerStates,
          updatedAt: Date.now(),
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomPath = getRoomBranchPath(upper, isRanked);
    const roomRef = rtdbRef(rtdb, roomPath);
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.hostId !== hostId || data.phase !== 'lobby') return;
    const players = data.players.filter((p) => !(p.id === botId && p.isBot));
    await rtdbUpdate(roomRef, sanitizeForFirestore({ players, updatedAt: Date.now() }));
    await rtdbRemove(rtdbRef(rtdb, `${roomPath}/playerStates/${botId}`)).catch(() => {});
  } catch (err) {
    console.error('removeBotInFirestoreRoom RTDB error:', err);
  }
}

export async function kickPlayerFromFirestoreRoom(
  code: string,
  hostId: string,
  targetPlayerId: string,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.hostId !== hostId || targetPlayerId === hostId) return;
      const playerStates = { ...(data.playerStates ?? {}) };
      delete playerStates[targetPlayerId];
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          players: data.players.filter((p) => p.id !== targetPlayerId),
          playerStates,
          updatedAt: Date.now(),
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomPath = getRoomBranchPath(upper, isRanked);
    const matchPath = getMatchBranchPath(upper, isRanked);
    const roomRef = rtdbRef(rtdb, roomPath);
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.hostId !== hostId || targetPlayerId === hostId) return;
    const players = data.players.filter((p) => p.id !== targetPlayerId);
    await rtdbUpdate(roomRef, sanitizeForFirestore({ players, updatedAt: Date.now() }));
    await rtdbRemove(rtdbRef(rtdb, `${roomPath}/playerStates/${targetPlayerId}`)).catch(() => {});
    await rtdbRemove(rtdbRef(rtdb, `${matchPath}/players/${targetPlayerId}`)).catch(() => {});
    await syncRoomDisconnectHook(upper, players, isRanked);
  } catch (err) {
    console.error('kickPlayerFromFirestoreRoom RTDB error:', err);
  }
}

export async function leaveFirestoreRoom(code: string, playerId: string): Promise<void> {
  if (!code || !playerId) return;
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      const remaining = (data.players ?? []).filter((p) => p.id !== playerId);
      const remainingHumans = remaining.filter((p) => !p.isBot && !p.spectator);
      if (remainingHumans.length === 0) {
        localRooms.delete(upper);
        notifyLocalRoom(upper);
        return;
      }
      const nextHostId = remainingHumans.some((p) => p.id === data.hostId)
        ? data.hostId
        : remainingHumans[0].id;
      const playerStates = { ...(data.playerStates ?? {}) };
      delete playerStates[playerId];
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          hostId: nextHostId,
          players: remaining.map((p) => ({ ...p, isHost: p.id === nextHostId })),
          playerStates,
          updatedAt: Date.now(),
        }),
      );
      notifyLocalRoom(upper);
      return;
    }

    const rtdb = getRtdb();
    const resolved = await resolveRoomLocation(rtdb, upper);
    const roomPath = resolved.roomPath;
    const matchPath = resolved.matchPath;
    const isRanked = resolved.isRanked;
    const roomRef = rtdbRef(rtdb, roomPath);
    const data = resolved.data;
    if (!data) return;

    const remaining = data.players.filter((p) => p.id !== playerId);
    const remainingHumans = remaining.filter((p) => !p.isBot && !p.spectator);
    if (remainingHumans.length === 0) {
      await cancelRoomDisconnectHook(upper, isRanked);
      await rtdbRemove(roomRef).catch(() => {});
      await rtdbRemove(rtdbRef(rtdb, matchPath)).catch(() => {});
      roomRankedMap.delete(upper);
      return;
    }

    let nextHostId = data.hostId;
    if (!remainingHumans.some((p) => p.id === nextHostId)) {
      nextHostId = remainingHumans[0].id;
    }
    const nextPlayers = remaining.map((p) => ({
      ...p,
      isHost: p.id === nextHostId,
    }));
    await rtdbUpdate(
      roomRef,
      sanitizeForFirestore({
        hostId: nextHostId,
        players: nextPlayers,
        updatedAt: Date.now(),
      }),
    );
    await rtdbRemove(rtdbRef(rtdb, `${roomPath}/playerStates/${playerId}`)).catch(() => {});
    await rtdbRemove(rtdbRef(rtdb, `${matchPath}/players/${playerId}`)).catch(() => {});
    await syncRoomDisconnectHook(upper, nextPlayers, isRanked);
  } catch (err) {
    console.error('leaveFirestoreRoom RTDB error:', err);
  }
}

export async function sendChatInFirestoreRoom(
  code: string,
  senderId: string,
  senderName: string,
  senderClanTag: string | null | undefined,
  text: string,
  isEmote = false,
): Promise<void> {
  const clean = text.trim().slice(0, 160);
  if (!clean) return;
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      const now = Date.now();
      const msg: OnlineChatMessage = {
        id: `m_${now}_${Math.random().toString(36).slice(2, 7)}`,
        senderId,
        senderName,
        senderClanTag: senderClanTag ?? null,
        text: clean,
        isEmote,
        ts: now,
      };
      const prevState = data.playerStates?.[senderId] ?? makeInitialLiveState();
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          chat: [...(data.chat ?? []).slice(-29), msg],
          playerStates: {
            ...(data.playerStates ?? {}),
            [senderId]: {
              ...prevState,
              emoteText: clean.slice(0, 48),
              emoteUntil: now + 3200,
              updatedAt: now,
            },
          },
          updatedAt: now,
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data) return;
    const now = Date.now();
    const msg: OnlineChatMessage = {
      id: `m_${now}_${Math.random().toString(36).slice(2, 7)}`,
      senderId,
      senderName,
      senderClanTag: senderClanTag ?? null,
      text: clean,
      isEmote,
      ts: now,
    };
    const chat = [...data.chat.slice(-29), msg];
    await rtdbUpdate(roomRef, sanitizeForFirestore({ chat, updatedAt: now }));
    await rtdbUpdate(
      rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked)}/players/${senderId}`),
      sanitizeForFirestore({
        emoteText: clean.slice(0, 48),
        emoteUntil: now + 3200,
        updatedAt: now,
      }),
    );
  } catch (err) {
    console.error('sendChatInFirestoreRoom RTDB error:', err);
  }
}

export async function triggerTextEmoteInFirestoreRoom(
  code: string,
  playerId: string,
  senderName: string,
  senderClanTag: string | null | undefined,
  emoteText: string,
): Promise<void> {
  const clean = emoteText.trim().slice(0, 48);
  if (!clean) return;
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      const now = Date.now();
      const prevState = data.playerStates?.[playerId] ?? makeInitialLiveState();
      const msg: OnlineChatMessage = {
        id: `e_${now}_${Math.random().toString(36).slice(2, 7)}`,
        senderId: playerId,
        senderName,
        senderClanTag: senderClanTag ?? null,
        text: clean,
        isEmote: true,
        ts: now,
      };
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          chat: [...(data.chat ?? []).slice(-29), msg],
          playerStates: {
            ...(data.playerStates ?? {}),
            [playerId]: { ...prevState, emoteText: clean, emoteUntil: now + 3200, updatedAt: now },
          },
          updatedAt: now,
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data) return;
    const now = Date.now();
    const until = now + 3200;
    const msg: OnlineChatMessage = {
      id: `e_${now}_${Math.random().toString(36).slice(2, 7)}`,
      senderId: playerId,
      senderName,
      senderClanTag: senderClanTag ?? null,
      text: clean,
      isEmote: true,
      ts: now,
    };
    const chat = [...data.chat.slice(-29), msg];
    await rtdbUpdate(roomRef, sanitizeForFirestore({ chat, updatedAt: now }));
    await rtdbUpdate(
      rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked)}/players/${playerId}`),
      sanitizeForFirestore({
        emoteText: clean,
        emoteUntil: until,
        updatedAt: now,
      }),
    );
  } catch (err) {
    console.error('triggerTextEmoteInFirestoreRoom RTDB error:', err);
  }
}

export async function triggerAnimEmoteInFirestoreRoom(
  code: string,
  playerId: string,
  emoteId: EmoteAnimId,
  durationSec = 2.8,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      const now = Date.now();
      const prevState = data.playerStates?.[playerId] ?? makeInitialLiveState();
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          playerStates: {
            ...(data.playerStates ?? {}),
            [playerId]: {
              ...prevState,
              animEmote: emoteId,
              animEmoteUntil: now + Math.round(durationSec * 1000),
              updatedAt: now,
            },
          },
          updatedAt: now,
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const now = Date.now();
    const until = now + Math.round(durationSec * 1000);
    await rtdbUpdate(
      rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked)}/players/${playerId}`),
      sanitizeForFirestore({
        animEmote: emoteId,
        animEmoteUntil: until,
        updatedAt: now,
      }),
    );
  } catch (err) {
    console.error('triggerAnimEmoteInFirestoreRoom RTDB error:', err);
  }
}

export async function startMatchInFirestoreRoom(
  code: string,
  hostId: string,
  fillBots = false,
): Promise<{ ok: boolean; reason?: string }> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return { ok: false, reason: 'ROOM_NOT_FOUND' };
      if (data.hostId !== hostId) return { ok: false, reason: 'NOT_HOST' };
      if (data.phase !== 'lobby') return { ok: false, reason: 'MATCH_IN_PROGRESS' };
      const players = [...(data.players ?? [])];
      if (fillBots && data.isDualPlatform && data.matchType !== 'ranked') {
        const cap = TEAM_FORMAT_TEAM_SIZE[data.format];
        while (players.filter((p) => !p.spectator && p.team === 'blue').length < cap) {
          players.push(createBotRoomPlayer(players, 'blue'));
        }
        while (players.filter((p) => !p.spectator && p.team === 'red').length < cap) {
          players.push(createBotRoomPlayer(players, 'red'));
        }
      }
      const active = players.filter((p) => !p.spectator);
      if (active.length < 2) return { ok: false, reason: 'NEED_MORE_PLAYERS' };
      if (data.matchType === 'ranked' && active.filter((p) => !p.isBot).length < 2) {
        return { ok: false, reason: 'NEED_MORE_PLAYERS' };
      }
      if (!active.every((p) => p.id === hostId || p.ready || p.isBot)) {
        return { ok: false, reason: 'NOT_ALL_READY' };
      }
      const now = Date.now();
      const { players: spawnedPlayers, playerStates } = assignMatchSpawnPositions(
        players,
        data.mapId,
        data.format,
        data.isDualPlatform,
      );
      const nextDoc: FirestoreRoomDoc =
        (data.matchType === 'online' || data.matchType === 'ranked') && data.isDualPlatform
          ? sanitizeForFirestore({
              ...data,
              status: 'playing',
              phase: 'voting',
              voting: {
                startedAt: now,
                durationSec: VOTING_DURATION_SEC,
                options: buildVotingOptions(),
                votes: {},
                winningOptionId: null,
              },
              countdownStartedAt: null,
              matchStartedAt: null,
              players: spawnedPlayers,
              playerStates,
              results: null,
              updatedAt: now,
            })
          : sanitizeForFirestore({
              ...data,
              status: 'playing',
              phase: 'countdown',
              voting: null,
              countdownStartedAt: now,
              matchStartedAt: null,
              players: spawnedPlayers,
              playerStates,
              results: null,
              updatedAt: now,
            });
      localRooms.set(upper, nextDoc);
      notifyLocalRoom(upper);
      return { ok: true };
    }

    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data) return { ok: false, reason: 'ROOM_NOT_FOUND' };
    if (data.hostId !== hostId) return { ok: false, reason: 'NOT_HOST' };
    if (data.phase !== 'lobby') return { ok: false, reason: 'MATCH_IN_PROGRESS' };

    const players = [...data.players];
    if (fillBots && data.isDualPlatform && data.matchType !== 'ranked') {
      const cap = TEAM_FORMAT_TEAM_SIZE[data.format];
      while (players.filter((p) => !p.spectator && p.team === 'blue').length < cap) {
        players.push(createBotRoomPlayer(players, 'blue'));
      }
      while (players.filter((p) => !p.spectator && p.team === 'red').length < cap) {
        players.push(createBotRoomPlayer(players, 'red'));
      }
    }

    const active = players.filter((p) => !p.spectator);
    if (active.length < 2) {
      return { ok: false, reason: 'NEED_MORE_PLAYERS' };
    }
    if (data.matchType === 'ranked' && active.filter((p) => !p.isBot).length < 2) {
      return { ok: false, reason: 'NEED_MORE_PLAYERS' };
    }
    const allOthersReady = active.every((p) => p.id === hostId || p.ready || p.isBot);
    if (!allOthersReady) {
      return { ok: false, reason: 'NOT_ALL_READY' };
    }

    const now = Date.now();
    const { players: spawnedPlayers, playerStates } = assignMatchSpawnPositions(
      players,
      data.mapId,
      data.format,
      data.isDualPlatform,
    );

    const roomPatch =
      (data.matchType === 'online' || data.matchType === 'ranked') && data.isDualPlatform
        ? sanitizeForFirestore({
            status: 'playing',
            phase: 'voting',
            voting: {
              startedAt: now,
              durationSec: VOTING_DURATION_SEC,
              options: buildVotingOptions(),
              votes: {},
              winningOptionId: null,
            },
            countdownStartedAt: null,
            matchStartedAt: null,
            players: spawnedPlayers,
            playerStates,
            results: null,
            updatedAt: now,
          })
        : sanitizeForFirestore({
            status: 'playing',
            phase: 'countdown',
            voting: null,
            countdownStartedAt: now,
            matchStartedAt: null,
            players: spawnedPlayers,
            playerStates,
            results: null,
            updatedAt: now,
          });

    await rtdbSet(
      rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked || data.matchType === 'ranked')}/players`),
      sanitizeForFirestore(playerStates),
    );
    await rtdbUpdate(roomRef, roomPatch);
    return { ok: true };
  } catch (err) {
    console.error('startMatchInFirestoreRoom RTDB error:', err);
    return { ok: false, reason: 'CONNECTION_FAILED' };
  }
}

export async function submitVoteInFirestoreRoom(
  code: string,
  playerId: string,
  optionId: string,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || !data.voting) return;
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          voting: { ...data.voting, votes: { ...data.voting.votes, [playerId]: optionId } },
          updatedAt: Date.now(),
        }),
      );
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    await rtdbUpdate(
      rtdbRef(rtdb, getRoomBranchPath(upper, isRanked)),
      sanitizeForFirestore({
        [`voting/votes/${playerId}`]: optionId,
        updatedAt: Date.now(),
      }),
    );
  } catch (err) {
    console.error('submitVoteInFirestoreRoom RTDB error:', err);
  }
}

export async function advanceRoomPhaseInFirestore(
  code: string,
  hostId: string,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data || data.hostId !== hostId) return;
      const now = Date.now();
      if (data.phase === 'voting' && data.voting) {
        if ((now - data.voting.startedAt) / 1000 < data.voting.durationSec) return;
        const counts = new Map<string, number>();
        for (const opt of data.voting.options) counts.set(opt.id, 0);
        for (const voteOptId of Object.values(data.voting.votes ?? {})) {
          counts.set(voteOptId, (counts.get(voteOptId) ?? 0) + 1);
        }
        let bestCount = -1;
        let topOptions: OnlineVoteOption[] = [];
        for (const opt of data.voting.options) {
          const c = counts.get(opt.id) ?? 0;
          if (c > bestCount) {
            bestCount = c;
            topOptions = [opt];
          } else if (c === bestCount) {
            topOptions.push(opt);
          }
        }
        const chosen =
          topOptions[Math.floor(Math.random() * topOptions.length)] ?? data.voting.options[0];
        localRooms.set(
          upper,
          sanitizeForFirestore({
            ...data,
            phase: 'countdown',
            ruleMode: chosen.ruleMode,
            duration: chosen.durationSec,
            voting: { ...data.voting, winningOptionId: chosen.id },
            countdownStartedAt: now,
            updatedAt: now,
          }),
        );
        notifyLocalRoom(upper);
        return;
      }
      if (data.phase === 'countdown' && data.countdownStartedAt) {
        if ((now - data.countdownStartedAt) / 1000 < COUNTDOWN_DURATION_SEC) return;
        const { players, playerStates } = assignMatchSpawnPositions(
          data.players,
          data.mapId,
          data.format,
          data.isDualPlatform,
        );
        localRooms.set(
          upper,
          sanitizeForFirestore({
            ...data,
            status: 'playing',
            phase: 'playing',
            matchStartedAt: now,
            players,
            playerStates,
            updatedAt: now,
          }),
        );
        notifyLocalRoom(upper);
      }
      return;
    }

    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data || data.hostId !== hostId) return;
    const now = Date.now();

    if (data.phase === 'voting' && data.voting) {
      const elapsed = (now - data.voting.startedAt) / 1000;
      if (elapsed < data.voting.durationSec) return;

      const counts = new Map<string, number>();
      for (const opt of data.voting.options) counts.set(opt.id, 0);
      for (const voteOptId of Object.values(data.voting.votes ?? {})) {
        counts.set(voteOptId, (counts.get(voteOptId) ?? 0) + 1);
      }
      let bestCount = -1;
      let topOptions: OnlineVoteOption[] = [];
      for (const opt of data.voting.options) {
        const c = counts.get(opt.id) ?? 0;
        if (c > bestCount) {
          bestCount = c;
          topOptions = [opt];
        } else if (c === bestCount) {
          topOptions.push(opt);
        }
      }
      const chosen =
        topOptions[Math.floor(Math.random() * topOptions.length)] ?? data.voting.options[0];

      await rtdbUpdate(
        roomRef,
        sanitizeForFirestore({
          phase: 'countdown',
          ruleMode: chosen.ruleMode,
          duration: chosen.durationSec,
          'voting/winningOptionId': chosen.id,
          countdownStartedAt: now,
          updatedAt: now,
        }),
      );
      return;
    }

    if (data.phase === 'countdown' && data.countdownStartedAt) {
      const elapsed = (now - data.countdownStartedAt) / 1000;
      if (elapsed < COUNTDOWN_DURATION_SEC) return;
      const { players, playerStates } = assignMatchSpawnPositions(
        data.players,
        data.mapId,
        data.format,
        data.isDualPlatform,
      );
      await rtdbSet(
        rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked || data.matchType === 'ranked')}/players`),
        sanitizeForFirestore(playerStates),
      );
      await rtdbUpdate(
        roomRef,
        sanitizeForFirestore({
          status: 'playing',
          phase: 'playing',
          matchStartedAt: now,
          players,
          playerStates,
          updatedAt: now,
        }),
      );
    }
  } catch (err) {
    console.error('advanceRoomPhaseInFirestore RTDB error:', err);
  }
}

export async function syncPlayerStateInFirestoreRoom(
  code: string,
  playerId: string,
  liveState: FirestorePlayerLiveState,
  botStates?: Record<string, FirestorePlayerLiveState>,
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    const now = Date.now();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      const playerStates = {
        ...(data.playerStates ?? {}),
        [playerId]: sanitizeForFirestore({
          ...liveState,
          rotY: liveState.yaw,
          updatedAt: now,
        }),
      };
      if (botStates) {
        for (const [botId, bState] of Object.entries(botStates)) {
          playerStates[botId] = sanitizeForFirestore({
            ...bState,
            rotY: bState.yaw,
            updatedAt: now,
          });
        }
      }
      localRooms.set(upper, { ...data, playerStates, updatedAt: now });
      notifyLocalRoom(upper);
      return;
    }

    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const updates: Record<string, unknown> = {
      [playerId]: sanitizeForFirestore({
        ...liveState,
        rotY: liveState.yaw,
        updatedAt: now,
      }),
    };
    if (botStates) {
      for (const [botId, bState] of Object.entries(botStates)) {
        updates[botId] = sanitizeForFirestore({
          ...bState,
          rotY: bState.yaw,
          updatedAt: now,
        });
      }
    }
    await rtdbUpdate(rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked)}/players`), updates);
  } catch (err) {
    console.error('syncPlayerStateInFirestoreRoom RTDB error:', err);
  }
}

export async function syncHostPlayersArrayInFirestoreRoom(
  code: string,
  players: FirestoreRoomPlayer[],
): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      localRooms.set(upper, sanitizeForFirestore({ ...data, players, updatedAt: Date.now() }));
      notifyLocalRoom(upper);
      return;
    }
    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    await rtdbUpdate(
      rtdbRef(rtdb, getRoomBranchPath(upper, isRanked)),
      sanitizeForFirestore({
        players,
        updatedAt: Date.now(),
      }),
    );
  } catch (err) {
    console.error('syncHostPlayersArrayInFirestoreRoom RTDB error:', err);
  }
}

export async function finishMatchInFirestoreRoom(
  code: string,
  docSnapshot: FirestoreRoomDoc,
  extraPlayerStates?: Record<string, FirestorePlayerLiveState>,
): Promise<OnlineMatchResults | null> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const latest = localRooms.get(upper);
      if (!latest) return null;
      if (latest.status === 'finished' || latest.phase === 'results') {
        return latest.results ?? null;
      }
      const now = Date.now();
      const combinedStates = {
        ...(docSnapshot.playerStates ?? {}),
        ...(latest.playerStates ?? {}),
        ...(extraPlayerStates ?? {}),
      };
      const combinedPlayers = (latest.players ?? docSnapshot.players ?? []).map((p) =>
        combinedStates[p.id] ? { ...p, ...combinedStates[p.id] } : p,
      );
      const finalDoc: FirestoreRoomDoc = {
        ...latest,
        players: combinedPlayers,
        playerStates: combinedStates,
      };
      const latestResults = computeOnlineMatchResults(finalDoc, now);
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...finalDoc,
          status: 'finished',
          phase: 'results',
          results: latestResults,
          updatedAt: now,
        }),
      );
      notifyLocalRoom(upper);
      return latestResults;
    }

    const rtdb = getRtdb();
    const isRanked =
      docSnapshot.matchType === 'ranked' || (roomRankedMap.get(upper) ?? false);
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const now = Date.now();

    const [roomSnap, matchSnap] = await Promise.all([
      rtdbGet(roomRef),
      rtdbGet(rtdbRef(rtdb, `${getMatchBranchPath(upper, isRanked)}/players`)),
    ]);
    const latest = normalizeRtdbRoomDoc(roomSnap.val());
    if (!latest) return null;
    if (latest.status === 'finished' || latest.phase === 'results') {
      return latest.results ?? null;
    }

    const rtdbMatchStates = matchSnap.exists()
      ? normalizeMatchPlayersMap(matchSnap.val()) ?? {}
      : {};
    const combinedStates: Record<string, FirestorePlayerLiveState> = {
      ...(docSnapshot.playerStates ?? {}),
      ...(latest.playerStates ?? {}),
      ...rtdbMatchStates,
      ...(extraPlayerStates ?? {}),
    };
    const combinedPlayers: FirestoreRoomPlayer[] = (
      latest.players ??
      docSnapshot.players ??
      []
    ).map((p) => {
      const live = combinedStates[p.id];
      return live ? { ...p, ...live } : p;
    });
    const finalDoc: FirestoreRoomDoc = {
      ...latest,
      players: combinedPlayers,
      playerStates: combinedStates,
    };
    const latestResults = computeOnlineMatchResults(finalDoc, now);

    await rtdbUpdate(
      roomRef,
      sanitizeForFirestore({
        status: 'finished',
        phase: 'results',
        players: combinedPlayers,
        playerStates: combinedStates,
        results: latestResults,
        updatedAt: now,
      }),
    );

    return latestResults;
  } catch (err) {
    console.error('finishMatchInFirestoreRoom RTDB error:', err);
    return null;
  }
}

export async function rematchInFirestoreRoom(code: string, playerId: string): Promise<void> {
  try {
    const upper = code.toUpperCase();
    if (!isFirebaseConfigured()) {
      const data = localRooms.get(upper);
      if (!data) return;
      const isParticipant = (data.players ?? []).some((p) => p.id === playerId);
      if (data.hostId !== playerId && !(data.phase === 'results' && isParticipant)) return;
      const now = Date.now();
      const nextStates: Record<string, FirestorePlayerLiveState> = {};
      const nextPlayers = (data.players ?? []).map((p) => {
        const passiveShield =
          getEffectiveFighterPassives(p.characterId, p.passiveUnlocked).autoShieldCooldownSec > 0;
        const live = makeInitialLiveState(0, 0, passiveShield);
        nextStates[p.id] = live;
        return { ...p, ...live, ready: p.id === data.hostId || p.isBot };
      });
      localRooms.set(
        upper,
        sanitizeForFirestore({
          ...data,
          status: 'waiting',
          phase: 'lobby',
          voting: null,
          countdownStartedAt: null,
          matchStartedAt: null,
          results: null,
          players: nextPlayers,
          playerStates: nextStates,
          updatedAt: now,
        }),
      );
      notifyLocalRoom(upper);
      return;
    }

    const rtdb = getRtdb();
    const isRanked = roomRankedMap.get(upper) ?? false;
    const roomRef = rtdbRef(rtdb, getRoomBranchPath(upper, isRanked));
    const snap = await rtdbGet(roomRef);
    const data = normalizeRtdbRoomDoc(snap.val());
    if (!data) return;
    const isParticipant = data.players.some((p) => p.id === playerId);
    if (data.hostId !== playerId && !(data.phase === 'results' && isParticipant)) return;

    const now = Date.now();
    const nextStates: Record<string, FirestorePlayerLiveState> = {};
    const nextPlayers = data.players.map((p) => {
      const passiveShield =
        getEffectiveFighterPassives(p.characterId, p.passiveUnlocked).autoShieldCooldownSec > 0;
      const live = makeInitialLiveState(0, 0, passiveShield);
      nextStates[p.id] = live;
      return {
        ...p,
        ...live,
        ready: p.id === data.hostId || p.isBot,
      };
    });

    await rtdbRemove(rtdbRef(rtdb, getMatchBranchPath(upper, isRanked || data.matchType === 'ranked'))).catch(() => {});
    await rtdbUpdate(
      roomRef,
      sanitizeForFirestore({
        status: 'waiting',
        phase: 'lobby',
        voting: null,
        countdownStartedAt: null,
        matchStartedAt: null,
        results: null,
        players: nextPlayers,
        playerStates: nextStates,
        updatedAt: now,
      }),
    );
  } catch (err) {
    console.error('rematchInFirestoreRoom RTDB error:', err);
  }
}
