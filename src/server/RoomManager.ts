import { randomUUID } from 'node:crypto';
import {
  ARENA_COIN_RANGE,
  CHARACTER_ORDER,
  COSMETICS,
  DEFEAT_ANIMS,
  EMOTES,
  GAME_CONSTANTS,
  HEALTHY_FOODS,
  JUNK_FOODS,
  MAP_EVENTS,
  MAP_ORDER,
  MAPS,
  MATCH_DURATIONS,
  PET_ORDER,
  POWERUPS,
  SKINS,
  TEAM_FORMAT_TEAM_SIZE,
  TRAILS,
  VICTORY_ANIMS,
} from '../game/data.ts';
import {
  clampWeight,
  computeBellyBumpImpulse,
  computeBossSpawnInterval,
  computeDifficultyFactor,
  computeEffectivePlatformRadius,
  computeJunkReward,
  computeKnockbackImpulse,
  computeMapEventInterval,
  computeMatchCoinBreakdown,
  computePlayerStats,
  computeShockwavePush,
  computeVeggieComboDamage,
  getDualPlatformGapOffset,
  getDualPlatformScale,
  getEffectiveFighterPassives,
  getPetGameplayBuffs,
  getTeamTargetWeight,
  isOnlineFormatAllowed,
  resolveVoteOutcome,
  sanitizeClanTag,
} from '../game/rules.ts';
import type {
  BossType,
  CharacterId,
  CosmeticId,
  CosmeticSlot,
  DefeatAnimId,
  EmoteAnimId,
  EquippedCosmetics,
  HealthyFoodDef,
  JunkFoodDef,
  MapEventId,
  MapId,
  MatchDurationSec,
  MatchType,
  OnlineAnimState,
  OnlineBossChestEntity,
  OnlineBurgerBombEntity,
  OnlineChatMessage,
  OnlineCoinEntity,
  OnlineGameMode,
  OnlineJunkEntity,
  OnlineMapEventState,
  OnlineMatchResults,
  OnlineMatchTickPayload,
  OnlineMegaColaEntity,
  OnlinePlayerPublic,
  OnlinePowerUpEntity,
  OnlineProjectileEntity,
  OnlineResultPlayer,
  OnlineRoomSnapshot,
  OnlineVoteOption,
  PartyInviteItem,
  PartyMemberPublic,
  PartyState,
  PetId,
  PowerUpType,
  TeamFormat,
  TeamId,
  TeamMatchRule,
  TrailId,
  VictoryAnimId,
} from '../game/types.ts';

export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'MATCH_IN_PROGRESS'
  | 'INVALID_NICKNAME'
  | 'PARTY_LOCKED';

export interface PlayerInputState {
  ix: number;
  iz: number;
  jump: boolean;
  dash: boolean;
  dashHeld?: boolean;
}

export interface MatchEventBroadcast {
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
    | 'chest_pickup';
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

interface InternalPlayer extends OnlinePlayerPublic {
  socketId: string;
  token: string;
  disconnectDeadline: number | null;
  vy: number;
  grounded: boolean;
  coyoteTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  invulnTimer: number;
  hurtAnimTimer: number;
  respawnTimer: number;
  combo: number;
  comboTimer: number;
  survivalTime: number;
  arenaCoins: number;
  passiveUnlocked: boolean;
  passiveShieldActive: boolean;
  passiveShieldCooldown: number;
  ghostSpookUntil: number;
  wasCaramelSlow: boolean;
  lastAnimEmoteAt?: number;
  isBot?: boolean;
  poisonChain: number;
  cleanseStreak: number;
  carryingBomb: boolean;
  botThinkTimer?: number;
  botTargetX?: number;
  botTargetZ?: number;
  input: PlayerInputState;
}

interface InternalJunk extends OnlineJunkEntity {
  def: JunkFoodDef;
  age: number;
}

interface InternalCoin extends OnlineCoinEntity {
  age: number;
}

interface InternalPowerUp extends OnlinePowerUpEntity {
  age: number;
}

interface InternalProjectile extends OnlineProjectileEntity {
  def: HealthyFoodDef;
  maxAge: number;
  isBossShot: boolean;
}

interface InternalBurgerBomb extends OnlineBurgerBombEntity {
  age: number;
}

interface InternalBossChest extends OnlineBossChestEntity {
  age: number;
}

interface InternalMegaCola extends OnlineMegaColaEntity {
  age: number;
}

interface RegisteredIdentity {
  socketId: string;
  nickname: string;
  nicknameLower: string;
  characterId: CharacterId;
  skinId: string;
  clanTag: string | null;
  trophies: number;
  modeLabel: string | null;
}

interface InternalRoom {
  code: string;
  hostId: string;
  hostUnlockedMaps?: Set<MapId>;
  mapId: MapId;
  mode: OnlineGameMode;
  teamFormat: TeamFormat;
  matchType: MatchType;
  ruleMode: TeamMatchRule;
  roundDurationSec: MatchDurationSec;
  isDualPlatform: boolean;
  phase: 'lobby' | 'voting' | 'countdown' | 'playing' | 'results';
  voting: {
    remainingSec: number;
    options: OnlineVoteOption[];
    votes: Record<string, string>;
    winningOptionId: string | null;
  } | null;
  countdownTimer: number;
  countdown: number;
  timeRemaining: number;
  elapsedTime: number;
  maxPlayers: number;
  platformScale: number;
  platformOffsetX: number;
  platformOffsetZ: number;
  windX: number;
  windZ: number;
  windTimer: number;
  players: InternalPlayer[];
  chat: OnlineChatMessage[];
  junk: InternalJunk[];
  coins: InternalCoin[];
  powerUps: InternalPowerUp[];
  projectiles: InternalProjectile[];
  burgerBombs: InternalBurgerBomb[];
  bossChests: InternalBossChest[];
  megaColas: InternalMegaCola[];
  junkSpawnTimer: number;
  coinSpawnTimer: number;
  veggieSpawnTimer: number;
  powerUpSpawnTimer: number;
  megaColaSpawnTimer: number;
  bombSpawnTimer: number;
  rimCollapseWarningSec: number;
  rimCollapseTier: number;
  bossTimer: number;
  activeBoss: {
    type: BossType;
    x: number;
    y: number;
    z: number;
    hp: number;
    maxHp: number;
    timeLeft: number;
    shotCooldown: number;
    angle: number;
  } | null;
  shockwaves: Array<{
    ox: number;
    oz: number;
    radius: number;
    maxRadius: number;
    hitIds: Set<string>;
  }>;
  mapEventTimer: number;
  activeMapEvent: {
    id: MapEventId;
    phase: 'warning' | 'active';
    remainingSec: number;
    durationSec: number;
    elapsedInPhase: number;
    pan?: { axis: 'x' | 'z'; dir: 1 | -1; lanePos: number; hitIds: Set<string> };
    geysers?: Array<{ x: number; z: number; radius: number; hitIds: Set<string> }>;
    wind?: { x: number; z: number };
    wave?: { axis: 'x' | 'z'; dir: 1 | -1; hitIds: Set<string> };
    lasers?: Array<{
      angle: number;
      offset: number;
      dir: 1 | -1;
      hitCooldowns: Map<string, number>;
    }>;
    frozenSide?: 1 | -1;
    ghosts?: Array<{ id: string; x: number; z: number; vx: number; vz: number }>;
    puddles?: Array<{ id: string; x: number; z: number; radius: number }>;
  } | null;
  entitySeq: number;
  pairBumpCooldowns: Map<string, number>;
  lastResults: OnlineMatchResults | null;
  pendingEvents: MatchEventBroadcast[];
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_GRACE_MS = 30_000;
const MATCH_DURATION_SECONDS = 180;
const MAX_STANDING_SECONDS = 240;

export function sanitizeNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 16);
  if (cleaned.length < 2) return null;
  return cleaned;
}

export function sanitizeChatText(raw: unknown, maxLen = 160): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function validateCharacter(cid: unknown): CharacterId {
  if (typeof cid === 'string' && (CHARACTER_ORDER as string[]).includes(cid)) {
    return cid as CharacterId;
  }
  return 'yura';
}

function validateSkin(skinId: unknown, characterId: CharacterId): string {
  if (typeof skinId === 'string' && SKINS.some((s) => s.id === skinId)) {
    return skinId;
  }
  return SKINS.find((s) => s.characterId === characterId)?.id ?? 'yura_fat';
}

function validateMap(mapId: unknown): MapId {
  if (typeof mapId === 'string' && (MAP_ORDER as string[]).includes(mapId)) {
    return mapId as MapId;
  }
  return 'kitchen';
}

function validateTrail(trailId: unknown): TrailId {
  if (typeof trailId === 'string' && TRAILS.some((t) => t.id === trailId)) {
    return trailId as TrailId;
  }
  return 'dust';
}

function validateVictoryAnim(animId: unknown): VictoryAnimId {
  if (typeof animId === 'string' && VICTORY_ANIMS.some((v) => v.id === animId)) {
    return animId as VictoryAnimId;
  }
  return 'victory_dance';
}

function validateDefeatAnim(animId: unknown): DefeatAnimId {
  if (typeof animId === 'string' && DEFEAT_ANIMS.some((d) => d.id === animId)) {
    return animId as DefeatAnimId;
  }
  return 'defeat_sigh';
}

function validateCosmetics(raw: unknown): EquippedCosmetics {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: EquippedCosmetics = {};
  for (const slot of ['hat', 'back', 'shoes'] as CosmeticSlot[]) {
    const val = src[slot];
    if (typeof val === 'string') {
      const match = COSMETICS.find((c) => c.id === val && c.slot === slot);
      if (match) out[slot] = match.id as CosmeticId;
    }
  }
  return out;
}

function validateUnlockedMaps(raw: unknown): Set<MapId> | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const valid = new Set<MapId>();
  for (const item of raw) {
    if (typeof item === 'string' && (MAP_ORDER as string[]).includes(item)) {
      valid.add(item as MapId);
    }
  }
  return valid.size > 0 ? valid : undefined;
}

function validateOnlineMode(mode: unknown): OnlineGameMode {
  if (mode === 'weight_king' || mode === 'last_standing' || mode === 'team_battle') {
    return mode;
  }
  return 'weight_king';
}

function validatePet(petId: unknown): PetId | null {
  if (typeof petId === 'string' && (PET_ORDER as string[]).includes(petId)) {
    return petId as PetId;
  }
  return null;
}

function validateClanTag(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = sanitizeClanTag(raw);
  return cleaned.length >= 3 ? cleaned : null;
}

function validateTeamFormat(raw: unknown): TeamFormat {
  if (raw === '1v1' || raw === '2v2' || raw === '3v3' || raw === '4v4') {
    return raw;
  }
  return '1v1';
}

function validateTeamRule(raw: unknown): TeamMatchRule {
  if (raw === 'time' || raw === 'target_race' || raw === 'survival') {
    return raw;
  }
  return 'time';
}

function validateMatchDuration(raw: unknown): MatchDurationSec {
  const n = typeof raw === 'number' ? Math.round(raw) : Number(raw);
  if ((MATCH_DURATIONS as readonly number[]).includes(n)) {
    return n as MatchDurationSec;
  }
  return 180;
}

function pickWeighted<T extends { spawnWeight: number }>(list: T[]): T {
  const total = list.reduce((sum, item) => sum + item.spawnWeight, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.spawnWeight;
    if (r <= 0) return item;
  }
  return list[0];
}

const BOT_NAMES = [
  'БургерБот',
  'КотлетаAI',
  'ПончикХантер',
  'ЖирБосс',
  'СнэкМастер',
  'МакФлай',
  'ТолстякХ',
  'ЧизКибер',
];

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, { code: string; playerId: string }>();
  private identities = new Map<string, RegisteredIdentity>();
  private nickToSocket = new Map<string, string>();
  private parties = new Map<string, PartyState>();
  private socketToParty = new Map<string, string>();

  getRoomCount(): number {
    return this.rooms.size;
  }

  getActiveRoomCodes(): string[] {
    return Array.from(this.rooms.keys());
  }

  getSocketBinding(socketId: string): { code: string; playerId: string } | null {
    return this.socketToRoom.get(socketId) ?? null;
  }

  // ===== PARTY & IDENTITY MANAGEMENT =====

  registerIdentity(
    socketId: string,
    payload: {
      nickname?: unknown;
      characterId?: unknown;
      skinId?: unknown;
      clanTag?: unknown;
      trophies?: unknown;
      modeLabel?: unknown;
    },
  ): { ok: boolean; party: PartyState | null } {
    const nickname = sanitizeNickname(payload.nickname);
    if (!nickname) return { ok: false, party: null };
    const nicknameLower = nickname.toLowerCase();
    const characterId = validateCharacter(payload.characterId);
    const skinId = validateSkin(payload.skinId, characterId);
    const clanTag = validateClanTag(payload.clanTag);
    const trophies =
      typeof payload.trophies === 'number' && Number.isFinite(payload.trophies)
        ? Math.max(0, Math.round(payload.trophies))
        : 0;
    const modeLabel =
      typeof payload.modeLabel === 'string' && payload.modeLabel.trim().length > 0
        ? payload.modeLabel.trim().slice(0, 48)
        : null;

    const prevId = this.identities.get(socketId);
    if (prevId && prevId.nicknameLower !== nicknameLower) {
      this.nickToSocket.delete(prevId.nicknameLower);
    }
    this.identities.set(socketId, {
      socketId,
      nickname,
      nicknameLower,
      characterId,
      skinId,
      clanTag,
      trophies,
      modeLabel,
    });
    this.nickToSocket.set(nicknameLower, socketId);

    const partyId = this.socketToParty.get(socketId);
    if (partyId) {
      const party = this.parties.get(partyId);
      if (party) {
        const mem = party.members.find((m) => m.socketId === socketId);
        if (mem) {
          mem.nickname = nickname;
          mem.nicknameLower = nicknameLower;
          mem.characterId = characterId;
          mem.skinId = skinId;
          mem.clanTag = clanTag;
          if (mem.isLeader) party.leaderNickname = nickname;
        }
        return { ok: true, party: this.cloneParty(party) };
      }
    }
    return { ok: true, party: null };
  }

  getPartyBySocket(socketId: string): PartyState | null {
    const pid = this.socketToParty.get(socketId);
    if (!pid) return null;
    const p = this.parties.get(pid);
    return p ? this.cloneParty(p) : null;
  }

  getPartySize(socketId: string): number {
    const pid = this.socketToParty.get(socketId);
    if (!pid) return 1;
    const p = this.parties.get(pid);
    return p ? p.members.length : 1;
  }

  private cloneParty(party: PartyState): PartyState {
    return {
      ...party,
      members: party.members.map((m) => ({ ...m })),
    };
  }

  inviteToParty(
    socketId: string,
    targetNicknameRaw: unknown,
  ):
    | { ok: true; targetSocketId: string; invite: PartyInviteItem; party: PartyState; memberSockets: string[] }
    | { ok: false; reason: 'NOT_ONLINE' | 'PARTY_FULL' | 'ALREADY_IN_PARTY' | 'SELF' } {
    const sender = this.identities.get(socketId);
    const targetNick = sanitizeNickname(targetNicknameRaw);
    if (!sender || !targetNick) return { ok: false, reason: 'NOT_ONLINE' };

    const targetLower = targetNick.toLowerCase();
    if (targetLower === sender.nicknameLower) return { ok: false, reason: 'SELF' };
    const targetSocketId = this.nickToSocket.get(targetLower);
    if (!targetSocketId || !this.identities.has(targetSocketId)) {
      return { ok: false, reason: 'NOT_ONLINE' };
    }

    let partyId = this.socketToParty.get(socketId);
    let party = partyId ? this.parties.get(partyId) : undefined;
    if (!party) {
      partyId = `pt_${randomUUID().slice(0, 8)}`;
      const leaderMember: PartyMemberPublic = {
        socketId,
        nickname: sender.nickname,
        nicknameLower: sender.nicknameLower,
        characterId: sender.characterId,
        skinId: sender.skinId,
        clanTag: sender.clanTag,
        isLeader: true,
      };
      party = {
        id: partyId,
        leaderNickname: sender.nickname,
        members: [leaderMember],
        maxSize: 4,
      };
      this.parties.set(partyId, party);
      this.socketToParty.set(socketId, partyId);
    }

    if (party.members.some((m) => m.socketId === targetSocketId)) {
      return { ok: false, reason: 'ALREADY_IN_PARTY' };
    }
    if (party.members.length >= party.maxSize) {
      return { ok: false, reason: 'PARTY_FULL' };
    }

    const invite: PartyInviteItem = {
      id: randomUUID(),
      fromNickname: sender.nickname,
      fromNicknameLower: sender.nicknameLower,
      fromCharacterId: sender.characterId,
      fromSkinId: sender.skinId,
      fromClanTag: sender.clanTag,
      fromTrophies: sender.trophies,
      modeLabel: sender.modeLabel,
      partyId: party.id,
      memberCount: party.members.length,
      ts: Date.now(),
    };

    return {
      ok: true,
      targetSocketId,
      invite,
      party: this.cloneParty(party),
      memberSockets: party.members.map((m) => m.socketId),
    };
  }

  acceptPartyInvite(
    socketId: string,
    partyId: unknown,
  ):
    | { ok: true; party: PartyState; memberSockets: string[]; oldPartyUpdates: Array<{ memberSockets: string[]; party: PartyState | null }> }
    | { ok: false; reason: 'NOT_FOUND' | 'PARTY_FULL' } {
    if (typeof partyId !== 'string') return { ok: false, reason: 'NOT_FOUND' };
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, reason: 'NOT_FOUND' };
    if (party.members.some((m) => m.socketId === socketId)) {
      return {
        ok: true,
        party: this.cloneParty(party),
        memberSockets: party.members.map((m) => m.socketId),
        oldPartyUpdates: [],
      };
    }
    if (party.members.length >= party.maxSize) {
      return { ok: false, reason: 'PARTY_FULL' };
    }

    const oldPartyUpdates: Array<{ memberSockets: string[]; party: PartyState | null }> = [];
    const prevLeave = this.leaveParty(socketId);
    if (prevLeave) {
      oldPartyUpdates.push({ memberSockets: prevLeave.notifySockets, party: prevLeave.party });
    }

    const id = this.identities.get(socketId);
    const member: PartyMemberPublic = {
      socketId,
      nickname: id?.nickname ?? 'Игрок',
      nicknameLower: id?.nicknameLower ?? socketId.toLowerCase(),
      characterId: id?.characterId ?? 'yura',
      skinId: id?.skinId ?? 'yura_fat',
      clanTag: id?.clanTag ?? null,
      isLeader: false,
    };
    party.members.push(member);
    this.socketToParty.set(socketId, party.id);

    return {
      ok: true,
      party: this.cloneParty(party),
      memberSockets: party.members.map((m) => m.socketId),
      oldPartyUpdates,
    };
  }

  leaveParty(socketId: string): { notifySockets: string[]; party: PartyState | null } | null {
    const pid = this.socketToParty.get(socketId);
    if (!pid) return null;
    this.socketToParty.delete(socketId);
    const party = this.parties.get(pid);
    if (!party) return null;

    const remaining = party.members.filter((m) => m.socketId !== socketId);
    if (remaining.length <= 1) {
      for (const m of remaining) {
        this.socketToParty.delete(m.socketId);
      }
      this.parties.delete(pid);
      return { notifySockets: [socketId, ...remaining.map((m) => m.socketId)], party: null };
    }

    party.members = remaining;
    if (!party.members.some((m) => m.isLeader)) {
      party.members[0].isLeader = true;
      party.leaderNickname = party.members[0].nickname;
    }
    return {
      notifySockets: party.members.map((m) => m.socketId),
      party: this.cloneParty(party),
    };
  }

  unregisterSocketIdentity(socketId: string): { notifySockets: string[]; party: PartyState | null } | null {
    const id = this.identities.get(socketId);
    if (id) {
      if (this.nickToSocket.get(id.nicknameLower) === socketId) {
        this.nickToSocket.delete(id.nicknameLower);
      }
      this.identities.delete(socketId);
    }
    return this.leaveParty(socketId);
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return randomUUID().slice(0, 5).toUpperCase();
  }

  private createInternalPlayer(params: {
    socketId: string;
    nickname: string;
    clanTag: string | null;
    characterId: CharacterId;
    skinId: string;
    trailId: TrailId;
    cosmetics: EquippedCosmetics;
    petId: PetId | null;
    victoryAnim: VictoryAnimId;
    defeatAnim: DefeatAnimId;
    passiveUnlocked: boolean;
    isHost: boolean;
    spectator: boolean;
    team: TeamId;
    isBot?: boolean;
  }): InternalPlayer {
    return {
      id: randomUUID(),
      socketId: params.socketId,
      token: randomUUID(),
      disconnectDeadline: null,
      nickname: params.nickname,
      clanTag: params.clanTag,
      characterId: params.characterId,
      skinId: params.skinId,
      trailId: params.trailId,
      cosmetics: params.cosmetics,
      petId: params.petId,
      victoryAnim: params.victoryAnim,
      defeatAnim: params.defeatAnim,
      passiveUnlocked: params.passiveUnlocked,
      ready: params.isHost || Boolean(params.isBot),
      isHost: params.isHost,
      connected: true,
      spectator: params.spectator,
      team: params.team,
      isBot: Boolean(params.isBot),
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      anim: 'idle',
      dashing: false,
      weight: GAME_CONSTANTS.START_WEIGHT,
      maxWeight: GAME_CONSTANTS.START_WEIGHT,
      score: 0,
      alive: !params.spectator,
      burgersEaten: 0,
      junkEaten: 0,
      hitsTaken: 0,
      activePowerUps: {},
      grounded: true,
      coyoteTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: 1,
      invulnTimer: 0,
      hurtAnimTimer: 0,
      respawnTimer: 0,
      combo: 0,
      comboTimer: 0,
      survivalTime: 0,
      arenaCoins: 0,
      passiveShieldActive:
        getEffectiveFighterPassives(params.characterId, params.passiveUnlocked)
          .autoShieldCooldownSec > 0,
      passiveShieldCooldown: 0,
      ghostSpookUntil: 0,
      wasCaramelSlow: false,
      poisonChain: 0,
      cleanseStreak: 0,
      carryingBomb: false,
      input: { ix: 0, iz: 0, jump: false, dash: false, dashHeld: false },
    };
  }

  private pickBalancedTeam(room: InternalRoom): TeamId {
    const red = room.players.filter((p) => !p.spectator && p.team === 'red').length;
    const blue = room.players.filter((p) => !p.spectator && p.team === 'blue').length;
    if (room.isDualPlatform) {
      return blue <= red ? 'blue' : 'red';
    }
    return red <= blue ? 'red' : 'blue';
  }

  private toPublicPlayer(p: InternalPlayer): OnlinePlayerPublic {
    return {
      id: p.id,
      nickname: p.nickname,
      clanTag: p.clanTag ?? null,
      characterId: p.characterId,
      skinId: p.skinId,
      trailId: p.trailId,
      cosmetics: p.cosmetics,
      petId: p.petId ?? null,
      passiveUnlocked: p.passiveUnlocked,
      ready: p.ready,
      isHost: p.isHost,
      connected: p.connected,
      spectator: p.spectator,
      team: p.team,
      isBot: Boolean(p.isBot),
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx,
      vz: p.vz,
      yaw: p.yaw,
      anim: p.anim,
      dashing: p.dashing,
      weight: Math.round(p.weight),
      maxWeight: Math.round(p.maxWeight),
      score: Math.round(p.score),
      alive: p.alive,
      burgersEaten: p.burgersEaten,
      junkEaten: p.junkEaten,
      hitsTaken: p.hitsTaken,
      activePowerUps: { ...p.activePowerUps },
      passiveShieldActive: p.passiveShieldActive,
      emoteText: p.emoteText,
      emoteUntil: p.emoteUntil,
      animEmote: p.animEmote,
      animEmoteUntil: p.animEmoteUntil,
      victoryAnim: p.victoryAnim,
      defeatAnim: p.defeatAnim,
      poisonChain: p.poisonChain,
      nextPoisonDamage: computeVeggieComboDamage(p.poisonChain + 1),
      cleanseStreak: p.cleanseStreak,
      carryingBomb: p.carryingBomb,
    };
  }

  getRoomSnapshot(code: string): OnlineRoomSnapshot | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    const gapOffset = room.isDualPlatform
      ? getDualPlatformGapOffset(MAPS[room.mapId].baseRadius, room.teamFormat)
      : 0;
    return {
      code: room.code,
      hostId: room.hostId,
      mapId: room.mapId,
      mode: room.mode,
      teamFormat: room.teamFormat,
      matchType: room.matchType,
      ruleMode: room.ruleMode,
      roundDurationSec: room.roundDurationSec,
      targetTeamWeight: getTeamTargetWeight(room.teamFormat),
      isDualPlatform: room.isDualPlatform,
      platformGapOffset: gapOffset,
      phase: room.phase,
      countdown: room.countdown,
      timeRemaining: Math.max(0, Math.ceil(room.timeRemaining)),
      elapsedTime: Math.floor(room.elapsedTime),
      maxPlayers: room.maxPlayers,
      platformScale: room.platformScale,
      platformOffsetX: room.platformOffsetX,
      platformOffsetZ: room.platformOffsetZ,
      windX: room.windX,
      windZ: room.windZ,
      voting: room.voting
        ? {
            remainingSec: Math.max(0, Math.ceil(room.voting.remainingSec)),
            options: room.voting.options,
            votes: { ...room.voting.votes },
            winningOptionId: room.voting.winningOptionId,
          }
        : null,
      players: room.players.map((p) => this.toPublicPlayer(p)),
      chat: room.chat.slice(-40),
    };
  }

  getMatchTickPayload(code: string): OnlineMatchTickPayload | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || room.phase !== 'playing') return null;
    const gapOffset = room.isDualPlatform
      ? getDualPlatformGapOffset(MAPS[room.mapId].baseRadius, room.teamFormat)
      : 0;
    return {
      phase: 'playing',
      timeRemaining: Math.max(0, Math.ceil(room.timeRemaining)),
      elapsedTime: Math.floor(room.elapsedTime),
      teamFormat: room.teamFormat,
      ruleMode: room.ruleMode,
      targetTeamWeight: getTeamTargetWeight(room.teamFormat),
      isDualPlatform: room.isDualPlatform,
      platformGapOffset: gapOffset,
      rimCollapseWarningSec: room.rimCollapseWarningSec,
      rimCollapsedTier: room.rimCollapseTier,
      platformScale: room.platformScale,
      platformOffsetX: room.platformOffsetX,
      platformOffsetZ: room.platformOffsetZ,
      windX: room.windX,
      windZ: room.windZ,
      players: room.players
        .filter((p) => !p.spectator)
        .map((p) => ({
          id: p.id,
          x: Number(p.x.toFixed(3)),
          y: Number(p.y.toFixed(3)),
          z: Number(p.z.toFixed(3)),
          vx: Number(p.vx.toFixed(2)),
          vz: Number(p.vz.toFixed(2)),
          yaw: Number(p.yaw.toFixed(3)),
          anim: p.anim,
          dashing: p.dashing,
          weight: Math.round(p.weight),
          maxWeight: Math.round(p.maxWeight),
          score: Math.round(p.score),
          alive: p.alive,
          connected: p.connected,
          activePowerUps: { ...p.activePowerUps },
          passiveShieldActive: p.passiveShieldActive,
          emoteText: p.emoteText,
          emoteUntil: p.emoteUntil,
          animEmote: p.animEmote,
          animEmoteUntil: p.animEmoteUntil,
          isBot: Boolean(p.isBot),
          poisonChain: p.poisonChain,
          nextPoisonDamage: computeVeggieComboDamage(p.poisonChain + 1),
          cleanseStreak: p.cleanseStreak,
          carryingBomb: p.carryingBomb,
        })),
      junk: room.junk.map((j) => ({
        id: j.id,
        foodId: j.foodId,
        x: Number(j.x.toFixed(2)),
        z: Number(j.z.toFixed(2)),
      })),
      coins: room.coins.map((c) => ({
        id: c.id,
        x: Number(c.x.toFixed(2)),
        z: Number(c.z.toFixed(2)),
        amount: c.amount,
      })),
      powerUps: room.powerUps.map((pu) => ({
        id: pu.id,
        type: pu.type,
        x: Number(pu.x.toFixed(2)),
        z: Number(pu.z.toFixed(2)),
      })),
      projectiles: room.projectiles.map((pr) => ({
        id: pr.id,
        foodId: pr.foodId,
        x: Number(pr.x.toFixed(2)),
        y: Number(pr.y.toFixed(2)),
        z: Number(pr.z.toFixed(2)),
        vx: Number(pr.vx.toFixed(2)),
        vy: Number(pr.vy.toFixed(2)),
        vz: Number(pr.vz.toFixed(2)),
        policy: pr.policy,
        baseDirX: pr.baseDirX,
        baseDirZ: pr.baseDirZ,
        age: Number(pr.age.toFixed(2)),
      })),
      burgerBombs: room.burgerBombs.map((b) => ({
        id: b.id,
        x: Number(b.x.toFixed(2)),
        z: Number(b.z.toFixed(2)),
      })),
      bossChests: room.bossChests.map((c) => ({
        id: c.id,
        x: Number(c.x.toFixed(2)),
        z: Number(c.z.toFixed(2)),
        coins: c.coins,
        weight: c.weight,
      })),
      megaColas: room.megaColas.map((mc) => ({
        id: mc.id,
        x: Number(mc.x.toFixed(2)),
        z: Number(mc.z.toFixed(2)),
      })),
      boss: room.activeBoss
        ? {
            type: room.activeBoss.type,
            x: Number(room.activeBoss.x.toFixed(2)),
            y: Number(room.activeBoss.y.toFixed(2)),
            z: Number(room.activeBoss.z.toFixed(2)),
            hp: room.activeBoss.hp,
            maxHp: room.activeBoss.maxHp,
          }
        : null,
      mapEvent: this.serializeMapEvent(room),
    };
  }

  private serializeMapEvent(room: InternalRoom): OnlineMapEventState | null {
    const ev = room.activeMapEvent;
    if (!ev) return null;
    const prog = Math.min(1, ev.elapsedInPhase / Math.max(0.1, ev.durationSec));
    const state: OnlineMapEventState = {
      id: ev.id,
      phase: ev.phase,
      remainingSec: Math.max(0, Number(ev.remainingSec.toFixed(2))),
      durationSec: ev.durationSec,
    };
    if (ev.pan) {
      state.pan = {
        axis: ev.pan.axis,
        dir: ev.pan.dir,
        lanePos: Number(ev.pan.lanePos.toFixed(2)),
        progress: ev.phase === 'active' ? Number(prog.toFixed(3)) : 0,
      };
    }
    if (ev.geysers) {
      state.geysers = ev.geysers.map((g) => ({
        x: Number(g.x.toFixed(2)),
        z: Number(g.z.toFixed(2)),
        radius: g.radius,
      }));
    }
    if (ev.wind) {
      state.wind = {
        x: Number(ev.wind.x.toFixed(2)),
        z: Number(ev.wind.z.toFixed(2)),
      };
    }
    if (ev.wave) {
      state.wave = {
        axis: ev.wave.axis,
        dir: ev.wave.dir,
        progress: ev.phase === 'active' ? Number(prog.toFixed(3)) : 0,
      };
    }
    if (ev.lasers) {
      state.lasers = ev.lasers.map((l) => ({
        angle: Number(l.angle.toFixed(3)),
        offset: Number(l.offset.toFixed(2)),
        dir: l.dir,
      }));
    }
    if (ev.frozenSide !== undefined) {
      state.frozenSide = ev.frozenSide;
    }
    if (ev.ghosts) {
      state.ghosts = ev.ghosts.map((g) => ({
        id: g.id,
        x: Number(g.x.toFixed(2)),
        z: Number(g.z.toFixed(2)),
      }));
    }
    if (ev.puddles) {
      state.puddles = ev.puddles.map((pd) => ({
        id: pd.id,
        x: Number(pd.x.toFixed(2)),
        z: Number(pd.z.toFixed(2)),
        radius: pd.radius,
      }));
    }
    return state;
  }

  consumePendingEvents(code: string): MatchEventBroadcast[] {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || room.pendingEvents.length === 0) return [];
    const ev = room.pendingEvents;
    room.pendingEvents = [];
    return ev;
  }

  getLastResults(code: string): OnlineMatchResults | null {
    return this.rooms.get(code.toUpperCase())?.lastResults ?? null;
  }

  createRoom(
    socketId: string,
    payload: {
      nickname: unknown;
      clanTag?: unknown;
      characterId?: unknown;
      skinId?: unknown;
      trailId?: unknown;
      cosmetics?: unknown;
      petId?: unknown;
      victoryAnim?: unknown;
      defeatAnim?: unknown;
      passiveUnlocked?: unknown;
      mapId?: unknown;
      mode?: unknown;
      hostUnlockedMaps?: unknown;
      teamFormat?: unknown;
      matchType?: unknown;
      ruleMode?: unknown;
      roundDurationSec?: unknown;
      isDualPlatform?: unknown;
    },
  ): { ok: true; code: string; playerId: string; playerToken: string; snapshot: OnlineRoomSnapshot } | { ok: false; error: RoomErrorCode } {
    const nickname = sanitizeNickname(payload.nickname);
    if (!nickname) return { ok: false, error: 'INVALID_NICKNAME' };

    this.leaveBySocket(socketId);

    const code = this.generateCode();
    const characterId = validateCharacter(payload.characterId);
    const skinId = validateSkin(payload.skinId, characterId);
    const trailId = validateTrail(payload.trailId);
    const cosmetics = validateCosmetics(payload.cosmetics);
    const petId = validatePet(payload.petId);
    const clanTag = validateClanTag(payload.clanTag);
    const victoryAnim = validateVictoryAnim(payload.victoryAnim);
    const defeatAnim = validateDefeatAnim(payload.defeatAnim);
    const passiveUnlocked = Boolean(payload.passiveUnlocked);
    const hostUnlockedMaps = validateUnlockedMaps(payload.hostUnlockedMaps);
    let mapId = validateMap(payload.mapId);
    if (hostUnlockedMaps && !hostUnlockedMaps.has(mapId)) {
      mapId = hostUnlockedMaps.has('kitchen')
        ? 'kitchen'
        : (Array.from(hostUnlockedMaps)[0] ?? 'kitchen');
    }

    const isDualPlatform = Boolean(payload.isDualPlatform || payload.teamFormat);
    const teamFormat = validateTeamFormat(payload.teamFormat ?? '2v2');
    const matchType: MatchType = payload.matchType === 'online' ? 'online' : 'custom';
    const ruleMode = validateTeamRule(payload.ruleMode);
    const roundDurationSec = validateMatchDuration(payload.roundDurationSec);
    const mode = isDualPlatform ? 'team_battle' : validateOnlineMode(payload.mode);
    const maxPlayers = isDualPlatform ? TEAM_FORMAT_TEAM_SIZE[teamFormat] * 2 : 4;

    const host = this.createInternalPlayer({
      socketId,
      nickname,
      clanTag,
      characterId,
      skinId,
      trailId,
      cosmetics,
      petId,
      victoryAnim,
      defeatAnim,
      passiveUnlocked,
      isHost: true,
      spectator: false,
      team: isDualPlatform ? 'blue' : 'red',
    });

    const room: InternalRoom = {
      code,
      hostId: host.id,
      hostUnlockedMaps,
      mapId,
      mode,
      teamFormat,
      matchType,
      ruleMode,
      roundDurationSec,
      isDualPlatform,
      phase: 'lobby',
      voting: null,
      countdownTimer: 0,
      countdown: 0,
      timeRemaining: roundDurationSec,
      elapsedTime: 0,
      maxPlayers,
      platformScale: isDualPlatform ? getDualPlatformScale(teamFormat) : 1,
      platformOffsetX: 0,
      platformOffsetZ: 0,
      windX: 0,
      windZ: 0,
      windTimer: 5,
      players: [host],
      chat: [],
      junk: [],
      coins: [],
      powerUps: [],
      projectiles: [],
      burgerBombs: [],
      bossChests: [],
      megaColas: [],
      junkSpawnTimer: 0.5,
      coinSpawnTimer: 6.5,
      veggieSpawnTimer: 1.6,
      powerUpSpawnTimer: 7,
      megaColaSpawnTimer: GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC,
      bombSpawnTimer: 4,
      rimCollapseWarningSec: 0,
      rimCollapseTier: 0,
      bossTimer: GAME_CONSTANTS.BOSS_FIRST_INTERVAL,
      activeBoss: null,
      shockwaves: [],
      mapEventTimer: computeMapEventInterval(),
      activeMapEvent: null,
      entitySeq: 1,
      pairBumpCooldowns: new Map(),
      lastResults: null,
      pendingEvents: [],
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, { code, playerId: host.id });

    return {
      ok: true,
      code,
      playerId: host.id,
      playerToken: host.token,
      snapshot: this.getRoomSnapshot(code)!,
    };
  }

  queueOnlineTeamMatch(
    socketId: string,
    payload: {
      teamFormat: unknown;
      nickname: unknown;
      clanTag?: unknown;
      characterId?: unknown;
      skinId?: unknown;
      trailId?: unknown;
      cosmetics?: unknown;
      petId?: unknown;
      victoryAnim?: unknown;
      defeatAnim?: unknown;
      passiveUnlocked?: unknown;
      mapId?: unknown;
      hostUnlockedMaps?: unknown;
    },
  ):
    | {
        ok: true;
        code: string;
        playerId: string;
        playerToken: string;
        snapshot: OnlineRoomSnapshot;
        memberBindings: Array<{ socketId: string; playerId: string; playerToken: string }>;
      }
    | { ok: false; error: RoomErrorCode } {
    const teamFormat = validateTeamFormat(payload.teamFormat);
    const party = this.getPartyBySocket(socketId);
    const partySize = party ? party.members.length : 1;
    if (!isOnlineFormatAllowed(teamFormat, partySize)) {
      return { ok: false, error: 'PARTY_LOCKED' };
    }

    const callerNickname = sanitizeNickname(payload.nickname);
    if (!callerNickname) return { ok: false, error: 'INVALID_NICKNAME' };

    const teamCap = TEAM_FORMAT_TEAM_SIZE[teamFormat];
    const callerChar = validateCharacter(payload.characterId);
    const callerSkin = validateSkin(payload.skinId, callerChar);
    const callerTrail = validateTrail(payload.trailId);
    const callerCosmetics = validateCosmetics(payload.cosmetics);
    const callerPet = validatePet(payload.petId);
    const callerClan = validateClanTag(payload.clanTag);
    const callerVic = validateVictoryAnim(payload.victoryAnim);
    const callerDef = validateDefeatAnim(payload.defeatAnim);
    const callerPassive = Boolean(payload.passiveUnlocked);

    // Build ordered member descriptors (caller first or party leader first)
    const memberDescriptors = party
      ? party.members.map((m) => {
          const isCaller = m.socketId === socketId;
          const idInfo = this.identities.get(m.socketId);
          return {
            socketId: m.socketId,
            nickname: isCaller ? callerNickname : idInfo?.nickname ?? m.nickname,
            clanTag: isCaller ? callerClan : idInfo?.clanTag ?? m.clanTag ?? null,
            characterId: isCaller ? callerChar : idInfo?.characterId ?? m.characterId,
            skinId: isCaller ? callerSkin : idInfo?.skinId ?? m.skinId,
            trailId: isCaller ? callerTrail : ('dust' as TrailId),
            cosmetics: isCaller ? callerCosmetics : {},
            petId: isCaller ? callerPet : null,
            victoryAnim: isCaller ? callerVic : ('victory_dance' as VictoryAnimId),
            defeatAnim: isCaller ? callerDef : ('defeat_sigh' as DefeatAnimId),
            passiveUnlocked: isCaller ? callerPassive : false,
          };
        })
      : [
          {
            socketId,
            nickname: callerNickname,
            clanTag: callerClan,
            characterId: callerChar,
            skinId: callerSkin,
            trailId: callerTrail,
            cosmetics: callerCosmetics,
            petId: callerPet,
            victoryAnim: callerVic,
            defeatAnim: callerDef,
            passiveUnlocked: callerPassive,
          },
        ];

    // Look for an open online room matching this format with enough space on one team
    let targetRoom: InternalRoom | null = null;
    let chosenTeam: TeamId = 'blue';
    for (const r of this.rooms.values()) {
      if (!r.isDualPlatform || r.matchType !== 'online' || r.teamFormat !== teamFormat || r.phase !== 'lobby') {
        continue;
      }
      const blueCount = r.players.filter((p) => !p.spectator && p.team === 'blue').length;
      const redCount = r.players.filter((p) => !p.spectator && p.team === 'red').length;
      if (blueCount + memberDescriptors.length <= teamCap) {
        targetRoom = r;
        chosenTeam = 'blue';
        break;
      }
      if (redCount + memberDescriptors.length <= teamCap) {
        targetRoom = r;
        chosenTeam = 'red';
        break;
      }
    }

    if (!targetRoom) {
      const created = this.createRoom(socketId, {
        ...payload,
        teamFormat,
        matchType: 'online',
        ruleMode: 'time',
        roundDurationSec: 180,
        isDualPlatform: true,
        mode: 'team_battle',
      });
      if (!created.ok) return created;

      const room = this.rooms.get(created.code)!;
      const bindings: Array<{ socketId: string; playerId: string; playerToken: string }> = [
        { socketId, playerId: created.playerId, playerToken: created.playerToken },
      ];

      for (const m of memberDescriptors) {
        if (m.socketId === socketId) continue;
        this.leaveBySocket(m.socketId);
        const memberPlayer = this.createInternalPlayer({
          socketId: m.socketId,
          nickname: m.nickname,
          clanTag: m.clanTag,
          characterId: m.characterId,
          skinId: m.skinId,
          trailId: m.trailId,
          cosmetics: m.cosmetics,
          petId: m.petId,
          victoryAnim: m.victoryAnim,
          defeatAnim: m.defeatAnim,
          passiveUnlocked: m.passiveUnlocked,
          isHost: false,
          spectator: false,
          team: 'blue',
        });
        memberPlayer.ready = true;
        room.players.push(memberPlayer);
        this.socketToRoom.set(m.socketId, { code: room.code, playerId: memberPlayer.id });
        bindings.push({
          socketId: m.socketId,
          playerId: memberPlayer.id,
          playerToken: memberPlayer.token,
        });
      }

      return {
        ok: true,
        code: room.code,
        playerId: created.playerId,
        playerToken: created.playerToken,
        snapshot: this.getRoomSnapshot(room.code)!,
        memberBindings: bindings,
      };
    }

    const bindings: Array<{ socketId: string; playerId: string; playerToken: string }> = [];
    let callerBinding: { playerId: string; playerToken: string } | null = null;
    for (const m of memberDescriptors) {
      this.leaveBySocket(m.socketId);
      const pl = this.createInternalPlayer({
        socketId: m.socketId,
        nickname: m.nickname,
        clanTag: m.clanTag,
        characterId: m.characterId,
        skinId: m.skinId,
        trailId: m.trailId,
        cosmetics: m.cosmetics,
        petId: m.petId,
        victoryAnim: m.victoryAnim,
        defeatAnim: m.defeatAnim,
        passiveUnlocked: m.passiveUnlocked,
        isHost: false,
        spectator: false,
        team: chosenTeam,
      });
      pl.ready = true;
      targetRoom.players.push(pl);
      this.socketToRoom.set(m.socketId, { code: targetRoom.code, playerId: pl.id });
      bindings.push({ socketId: m.socketId, playerId: pl.id, playerToken: pl.token });
      if (m.socketId === socketId) {
        callerBinding = { playerId: pl.id, playerToken: pl.token };
      }
    }

    const fallback = callerBinding ?? bindings[0];
    return {
      ok: true,
      code: targetRoom.code,
      playerId: fallback.playerId,
      playerToken: fallback.playerToken,
      snapshot: this.getRoomSnapshot(targetRoom.code)!,
      memberBindings: bindings,
    };
  }

  joinRoom(
    socketId: string,
    payload: {
      code: unknown;
      nickname: unknown;
      clanTag?: unknown;
      characterId?: unknown;
      skinId?: unknown;
      trailId?: unknown;
      cosmetics?: unknown;
      petId?: unknown;
      victoryAnim?: unknown;
      defeatAnim?: unknown;
      passiveUnlocked?: unknown;
      asSpectator?: boolean;
    },
  ): { ok: true; code: string; playerId: string; playerToken: string; snapshot: OnlineRoomSnapshot } | { ok: false; error: RoomErrorCode } {
    const nickname = sanitizeNickname(payload.nickname);
    if (!nickname) return { ok: false, error: 'INVALID_NICKNAME' };
    if (typeof payload.code !== 'string') return { ok: false, error: 'ROOM_NOT_FOUND' };

    const code = payload.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    if (room.players.length >= room.maxPlayers) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    const inProgress = room.phase === 'playing' || room.phase === 'countdown';
    if (inProgress && !payload.asSpectator) {
      return { ok: false, error: 'MATCH_IN_PROGRESS' };
    }

    this.leaveBySocket(socketId);

    const characterId = validateCharacter(payload.characterId);
    const skinId = validateSkin(payload.skinId, characterId);
    const trailId = validateTrail(payload.trailId);
    const cosmetics = validateCosmetics(payload.cosmetics);
    const petId = validatePet(payload.petId);
    const clanTag = validateClanTag(payload.clanTag);
    const victoryAnim = validateVictoryAnim(payload.victoryAnim);
    const defeatAnim = validateDefeatAnim(payload.defeatAnim);
    const passiveUnlocked = Boolean(payload.passiveUnlocked);
    const spectator = inProgress && Boolean(payload.asSpectator);

    const player = this.createInternalPlayer({
      socketId,
      nickname,
      clanTag,
      characterId,
      skinId,
      trailId,
      cosmetics,
      petId,
      victoryAnim,
      defeatAnim,
      passiveUnlocked,
      isHost: false,
      spectator,
      team: this.pickBalancedTeam(room),
    });

    room.players.push(player);
    this.socketToRoom.set(socketId, { code, playerId: player.id });

    return {
      ok: true,
      code,
      playerId: player.id,
      playerToken: player.token,
      snapshot: this.getRoomSnapshot(code)!,
    };
  }

  reconnectPlayer(
    socketId: string,
    payload: { code: unknown; playerToken: unknown },
    now = Date.now(),
  ): { ok: true; code: string; playerId: string; snapshot: OnlineRoomSnapshot } | { ok: false; error: RoomErrorCode } {
    if (typeof payload.code !== 'string' || typeof payload.playerToken !== 'string') {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }
    const code = payload.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };

    const player = room.players.find((p) => p.token === payload.playerToken);
    if (!player) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (player.disconnectDeadline !== null && now > player.disconnectDeadline) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }

    this.socketToRoom.delete(player.socketId);
    player.socketId = socketId;
    player.connected = true;
    player.disconnectDeadline = null;
    this.socketToRoom.set(socketId, { code, playerId: player.id });

    return {
      ok: true,
      code,
      playerId: player.id,
      snapshot: this.getRoomSnapshot(code)!,
    };
  }

  private migrateHostIfNeeded(room: InternalRoom) {
    const currentHost = room.players.find((p) => p.id === room.hostId && p.connected);
    if (currentHost) return;
    const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
    for (const p of room.players) {
      p.isHost = Boolean(nextHost && p.id === nextHost.id);
    }
    if (nextHost) {
      room.hostId = nextHost.id;
      room.hostUnlockedMaps = undefined;
      nextHost.ready = true;
    }
  }

  handleDisconnect(socketId: string, now = Date.now()): { code: string; snapshot: OnlineRoomSnapshot | null } | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return null;

    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return null;

    player.connected = false;
    player.disconnectDeadline = now + RECONNECT_GRACE_MS;

    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && room.phase === 'lobby') {
      // No active match and everyone left -> remove room immediately if nobody reconnects soon?
      // Keeping 30s grace allows single-user refresh reconnect too, unless explicitly left via leaveBySocket.
    }

    this.migrateHostIfNeeded(room);
    return {
      code: room.code,
      snapshot: this.getRoomSnapshot(room.code),
    };
  }

  leaveBySocket(socketId: string): { code: string; snapshot: OnlineRoomSnapshot | null; deleted: boolean } | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return null;

    room.players = room.players.filter((p) => p.id !== binding.playerId);
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return { code: room.code, snapshot: null, deleted: true };
    }

    this.migrateHostIfNeeded(room);
    if (room.phase === 'playing') {
      this.checkMatchCompletion(room);
    }
    return { code: room.code, snapshot: this.getRoomSnapshot(room.code), deleted: false };
  }

  kickPlayer(
    socketId: string,
    targetPlayerId: string,
  ): { ok: boolean; code?: string; kickedSocketId?: string; snapshot?: OnlineRoomSnapshot } {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { ok: false };
    const room = this.rooms.get(binding.code);
    if (!room || room.hostId !== binding.playerId) return { ok: false };
    if (targetPlayerId === binding.playerId) return { ok: false };

    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) return { ok: false };

    this.socketToRoom.delete(target.socketId);
    room.players = room.players.filter((p) => p.id !== targetPlayerId);

    return {
      ok: true,
      code: room.code,
      kickedSocketId: target.socketId,
      snapshot: this.getRoomSnapshot(room.code)!,
    };
  }

  pruneExpiredDisconnects(now = Date.now()): Array<{ code: string; snapshot: OnlineRoomSnapshot | null; deleted: boolean }> {
    const changes: Array<{ code: string; snapshot: OnlineRoomSnapshot | null; deleted: boolean }> = [];
    for (const [code, room] of this.rooms.entries()) {
      const before = room.players.length;
      const expired = room.players.filter(
        (p) => !p.connected && p.disconnectDeadline !== null && now > p.disconnectDeadline,
      );
      if (expired.length === 0) continue;

      for (const exp of expired) {
        this.socketToRoom.delete(exp.socketId);
      }
      room.players = room.players.filter(
        (p) => p.connected || p.disconnectDeadline === null || now <= p.disconnectDeadline,
      );
      if (room.players.length === 0) {
        this.rooms.delete(code);
        changes.push({ code, snapshot: null, deleted: true });
        continue;
      }
      if (room.players.length !== before) {
        this.migrateHostIfNeeded(room);
        if (room.phase === 'playing') this.checkMatchCompletion(room);
        changes.push({ code, snapshot: this.getRoomSnapshot(code), deleted: false });
      }
    }
    return changes;
  }

  updatePlayerProfile(
    socketId: string,
    payload: {
      clanTag?: unknown;
      characterId?: unknown;
      skinId?: unknown;
      trailId?: unknown;
      cosmetics?: unknown;
      petId?: unknown;
      victoryAnim?: unknown;
      defeatAnim?: unknown;
      passiveUnlocked?: unknown;
      team?: unknown;
    },
  ): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.phase !== 'lobby') return null;

    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return null;

    if (payload.clanTag !== undefined) {
      player.clanTag = validateClanTag(payload.clanTag);
    }
    if (payload.characterId !== undefined) {
      player.characterId = validateCharacter(payload.characterId);
    }
    if (payload.skinId !== undefined) {
      player.skinId = validateSkin(payload.skinId, player.characterId);
    }
    if (payload.trailId !== undefined) {
      player.trailId = validateTrail(payload.trailId);
    }
    if (payload.cosmetics !== undefined) {
      player.cosmetics = validateCosmetics(payload.cosmetics);
    }
    if (payload.petId !== undefined) {
      player.petId = validatePet(payload.petId);
    }
    if (payload.victoryAnim !== undefined) {
      player.victoryAnim = validateVictoryAnim(payload.victoryAnim);
    }
    if (payload.defeatAnim !== undefined) {
      player.defeatAnim = validateDefeatAnim(payload.defeatAnim);
    }
    if (payload.passiveUnlocked !== undefined) {
      player.passiveUnlocked = Boolean(payload.passiveUnlocked);
    }
    player.passiveShieldActive =
      getEffectiveFighterPassives(player.characterId, player.passiveUnlocked)
        .autoShieldCooldownSec > 0;
    if (payload.team === 'red' || payload.team === 'blue') {
      player.team = payload.team;
    }
    return this.getRoomSnapshot(room.code);
  }

  setReady(socketId: string, ready: boolean): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.phase !== 'lobby') return null;

    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return null;
    player.ready = Boolean(ready);
    return this.getRoomSnapshot(room.code);
  }

  setRoomSettings(
    socketId: string,
    payload: {
      mapId?: unknown;
      mode?: unknown;
      hostUnlockedMaps?: unknown;
      teamFormat?: unknown;
      ruleMode?: unknown;
      roundDurationSec?: unknown;
    },
  ): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.hostId !== binding.playerId || room.phase !== 'lobby') return null;

    const nextUnlocked = validateUnlockedMaps(payload.hostUnlockedMaps);
    if (nextUnlocked) {
      room.hostUnlockedMaps = nextUnlocked;
    }

    if (payload.mapId !== undefined) {
      const candidate = validateMap(payload.mapId);
      if (!room.hostUnlockedMaps || room.hostUnlockedMaps.has(candidate)) {
        room.mapId = candidate;
      }
    }
    if (payload.mode !== undefined && !room.isDualPlatform) {
      const nextMode = validateOnlineMode(payload.mode);
      if (nextMode !== room.mode && nextMode === 'team_battle') {
        room.players.forEach((p, idx) => {
          p.team = idx % 2 === 0 ? 'red' : 'blue';
        });
      }
      room.mode = nextMode;
    }
    if (payload.teamFormat !== undefined && room.isDualPlatform) {
      const nextFormat = validateTeamFormat(payload.teamFormat);
      room.teamFormat = nextFormat;
      room.maxPlayers = TEAM_FORMAT_TEAM_SIZE[nextFormat] * 2;
      room.platformScale = getDualPlatformScale(nextFormat);
    }
    if (payload.ruleMode !== undefined && room.isDualPlatform) {
      room.ruleMode = validateTeamRule(payload.ruleMode);
    }
    if (payload.roundDurationSec !== undefined && room.isDualPlatform) {
      room.roundDurationSec = validateMatchDuration(payload.roundDurationSec);
      room.timeRemaining = room.roundDurationSec;
    }
    return this.getRoomSnapshot(room.code);
  }

  assignPlayerTeam(socketId: string, targetPlayerId: unknown, team: unknown): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.hostId !== binding.playerId || room.phase !== 'lobby') return null;
    if (team !== 'red' && team !== 'blue') return null;
    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) return null;

    if (room.isDualPlatform) {
      const teamCap = TEAM_FORMAT_TEAM_SIZE[room.teamFormat];
      const countOnTarget = room.players.filter((p) => !p.spectator && p.team === team && p.id !== target.id).length;
      if (countOnTarget >= teamCap) {
        // Swap with the last non-host member on target team if available
        const swapCandidate = [...room.players]
          .reverse()
          .find((p) => !p.spectator && p.team === team && p.id !== target.id);
        if (swapCandidate) {
          swapCandidate.team = target.team;
        } else {
          return this.getRoomSnapshot(room.code);
        }
      }
    }
    target.team = team;
    return this.getRoomSnapshot(room.code);
  }

  addBot(socketId: string, preferredTeam?: unknown): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.hostId !== binding.playerId || room.phase !== 'lobby') return null;
    if (room.players.length >= room.maxPlayers) return null;

    const teamCap = room.isDualPlatform ? TEAM_FORMAT_TEAM_SIZE[room.teamFormat] : Math.ceil(room.maxPlayers / 2);
    const blueCount = room.players.filter((p) => !p.spectator && p.team === 'blue').length;
    const redCount = room.players.filter((p) => !p.spectator && p.team === 'red').length;
    let team: TeamId = redCount <= blueCount ? 'red' : 'blue';
    if (preferredTeam === 'blue' && blueCount < teamCap) team = 'blue';
    else if (preferredTeam === 'red' && redCount < teamCap) team = 'red';

    const bot = this.createBotPlayer(room, team);
    room.players.push(bot);
    return this.getRoomSnapshot(room.code);
  }

  removeBot(socketId: string, botId: unknown): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.hostId !== binding.playerId || room.phase !== 'lobby') return null;
    room.players = room.players.filter((p) => !(p.id === botId && p.isBot));
    return this.getRoomSnapshot(room.code);
  }

  private createBotPlayer(room: InternalRoom, team: TeamId): InternalPlayer {
    const existingBots = room.players.filter((p) => p.isBot).length;
    const baseName = BOT_NAMES[existingBots % BOT_NAMES.length];
    const usedNames = new Set(room.players.map((p) => p.nickname));
    const nickname = usedNames.has(baseName) ? `${baseName}${existingBots + 1}` : baseName;
    const charId = CHARACTER_ORDER[Math.floor(Math.random() * CHARACTER_ORDER.length)];
    const skins = SKINS.filter((s) => s.characterId === charId);
    const skinId = skins[Math.floor(Math.random() * skins.length)]?.id ?? 'yura_fat';
    return this.createInternalPlayer({
      socketId: `bot_${randomUUID()}`,
      nickname,
      clanTag: 'BOT',
      characterId: charId,
      skinId,
      trailId: 'dust',
      cosmetics: {},
      petId: null,
      victoryAnim: 'victory_dance',
      defeatAnim: 'defeat_sigh',
      passiveUnlocked: false,
      isHost: false,
      spectator: false,
      team,
      isBot: true,
    });
  }

  private fillDualPlatformBots(room: InternalRoom) {
    if (!room.isDualPlatform) return;
    const teamCap = TEAM_FORMAT_TEAM_SIZE[room.teamFormat];
    while (room.players.filter((p) => !p.spectator && p.team === 'blue').length < teamCap) {
      room.players.push(this.createBotPlayer(room, 'blue'));
    }
    while (room.players.filter((p) => !p.spectator && p.team === 'red').length < teamCap) {
      room.players.push(this.createBotPlayer(room, 'red'));
    }
  }

  submitVote(socketId: string, optionId: unknown): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room || room.phase !== 'voting' || !room.voting) return null;
    if (typeof optionId !== 'string') return null;
    if (!room.voting.options.some((o) => o.id === optionId)) return null;
    room.voting.votes[binding.playerId] = optionId;
    return this.getRoomSnapshot(room.code);
  }

  triggerAnimEmote(
    socketId: string,
    emoteIdRaw: unknown,
    now = Date.now(),
  ): { code: string; playerId: string; emoteId: EmoteAnimId } | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return null;

    const def = EMOTES.find((e) => e.id === emoteIdRaw);
    if (!def) return null;

    if (
      player.lastAnimEmoteAt !== undefined &&
      now - player.lastAnimEmoteAt < GAME_CONSTANTS.EMOTE_COOLDOWN_SEC * 1000
    ) {
      return null;
    }

    player.lastAnimEmoteAt = now;
    player.animEmote = def.id;
    player.animEmoteUntil = now + def.durationSec * 1000;
    return { code: room.code, playerId: player.id, emoteId: def.id };
  }

  addChatMessage(
    socketId: string,
    textRaw: unknown,
    isEmote = false,
  ): { code: string; message: OnlineChatMessage } | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return null;

    const text = sanitizeChatText(textRaw, isEmote ? 44 : 160);
    if (!text) return null;

    const msg: OnlineChatMessage = {
      id: randomUUID(),
      senderId: player.id,
      senderName: player.nickname,
      senderClanTag: player.clanTag ?? null,
      text,
      isEmote,
      ts: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 50) room.chat.shift();

    if (isEmote) {
      player.emoteText = text;
      player.emoteUntil = Date.now() + 2600;
    }
    return { code: room.code, message: msg };
  }

  private buildVoteOptions(): OnlineVoteOption[] {
    const pickDur = (): MatchDurationSec =>
      MATCH_DURATIONS[Math.floor(Math.random() * MATCH_DURATIONS.length)];
    return [
      { id: 'opt_time', ruleMode: 'time', durationSec: pickDur() },
      { id: 'opt_race', ruleMode: 'target_race', durationSec: pickDur() },
      { id: 'opt_surv', ruleMode: 'survival', durationSec: pickDur() },
    ];
  }

  startCountdown(
    socketId: string,
    opts?: { fillBots?: boolean },
  ): { ok: boolean; code?: string; reason?: 'NOT_HOST' | 'NEED_PLAYERS' | 'NOT_READY'; snapshot?: OnlineRoomSnapshot } {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { ok: false, reason: 'NOT_HOST' };
    const room = this.rooms.get(binding.code);
    if (!room || room.hostId !== binding.playerId || room.phase !== 'lobby') {
      return { ok: false, reason: 'NOT_HOST' };
    }

    if (room.isDualPlatform && (opts?.fillBots || room.matchType === 'online')) {
      this.fillDualPlatformBots(room);
    }

    const activePlayers = room.players.filter((p) => p.connected && !p.spectator);
    if (activePlayers.length < 2) {
      return { ok: false, reason: 'NEED_PLAYERS' };
    }
    const host = activePlayers.find((p) => p.id === room.hostId);
    if (host) host.ready = true;

    const allReady = activePlayers.every((p) => p.ready);
    if (!allReady) {
      return { ok: false, reason: 'NOT_READY' };
    }

    if (room.isDualPlatform && room.matchType === 'online') {
      room.phase = 'voting';
      room.voting = {
        remainingSec: 7.0,
        options: this.buildVoteOptions(),
        votes: {},
        winningOptionId: null,
      };
      return { ok: true, code: room.code, snapshot: this.getRoomSnapshot(room.code)! };
    }

    room.phase = 'countdown';
    room.countdownTimer = 3.0;
    room.countdown = 3;
    return { ok: true, code: room.code, snapshot: this.getRoomSnapshot(room.code)! };
  }

  rematch(socketId: string): OnlineRoomSnapshot | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room) return null;

    if (room.isDualPlatform && room.matchType === 'online') {
      room.players = room.players.filter((p) => !p.isBot);
    }

    room.phase = 'lobby';
    room.voting = null;
    room.countdown = 0;
    room.countdownTimer = 0;
    room.elapsedTime = 0;
    room.timeRemaining = room.isDualPlatform ? room.roundDurationSec : MATCH_DURATION_SECONDS;
    room.junk = [];
    room.coins = [];
    room.powerUps = [];
    room.projectiles = [];
    room.burgerBombs = [];
    room.bossChests = [];
    room.megaColas = [];
    room.activeBoss = null;
    room.shockwaves = [];
    room.rimCollapseWarningSec = 0;
    room.rimCollapseTier = 0;
    room.mapEventTimer = computeMapEventInterval();
    room.activeMapEvent = null;
    room.lastResults = null;
    room.pendingEvents = [];
    room.platformScale = room.isDualPlatform ? getDualPlatformScale(room.teamFormat) : 1;
    room.platformOffsetX = 0;
    room.platformOffsetZ = 0;
    room.windX = 0;
    room.windZ = 0;

    for (const p of room.players) {
      p.spectator = false;
      p.ready = p.isHost || Boolean(p.isBot);
      p.alive = true;
      p.weight = GAME_CONSTANTS.START_WEIGHT;
      p.maxWeight = GAME_CONSTANTS.START_WEIGHT;
      p.score = 0;
      p.burgersEaten = 0;
      p.junkEaten = 0;
      p.hitsTaken = 0;
      p.arenaCoins = 0;
      p.poisonChain = 0;
      p.cleanseStreak = 0;
      p.carryingBomb = false;
      p.activePowerUps = {};
      p.passiveShieldActive =
        getEffectiveFighterPassives(p.characterId, p.passiveUnlocked).autoShieldCooldownSec > 0;
      p.passiveShieldCooldown = 0;
      p.ghostSpookUntil = 0;
      p.wasCaramelSlow = false;
      p.anim = 'idle';
      p.dashing = false;
      p.emoteText = undefined;
      p.emoteUntil = undefined;
      p.animEmote = undefined;
      p.animEmoteUntil = undefined;
    }
    room.pairBumpCooldowns.clear();

    return this.getRoomSnapshot(room.code);
  }

  setPlayerInput(socketId: string, raw: Partial<PlayerInputState>) {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;
    const room = this.rooms.get(binding.code);
    if (!room || room.phase !== 'playing') return;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player || player.spectator) return;

    const ix = typeof raw.ix === 'number' && Number.isFinite(raw.ix) ? Math.max(-1, Math.min(1, raw.ix)) : 0;
    const iz = typeof raw.iz === 'number' && Number.isFinite(raw.iz) ? Math.max(-1, Math.min(1, raw.iz)) : 0;
    player.input.ix = ix;
    player.input.iz = iz;
    if (raw.jump) player.input.jump = true;
    if (raw.dash) player.input.dash = true;
    if (typeof raw.dashHeld === 'boolean') player.input.dashHeld = raw.dashHeld;
  }

  private beginPlaying(room: InternalRoom) {
    room.phase = 'playing';
    room.voting = null;
    room.countdown = 0;
    room.elapsedTime = 0;
    room.timeRemaining = room.isDualPlatform
      ? room.roundDurationSec
      : room.mode === 'last_standing'
        ? MAX_STANDING_SECONDS
        : MATCH_DURATION_SECONDS;
    const dualScale = room.isDualPlatform ? getDualPlatformScale(room.teamFormat) : 1;
    room.platformScale = dualScale;
    room.platformOffsetX = 0;
    room.platformOffsetZ = 0;
    room.windX = 0;
    room.windZ = 0;
    room.windTimer = 5;
    room.junk = [];
    room.coins = [];
    room.powerUps = [];
    room.projectiles = [];
    room.burgerBombs = [];
    room.bossChests = [];
    room.megaColas = [];
    room.activeBoss = null;
    room.shockwaves = [];
    room.rimCollapseWarningSec = 0;
    room.rimCollapseTier = 0;
    room.mapEventTimer = computeMapEventInterval();
    room.activeMapEvent = null;
    room.pairBumpCooldowns.clear();
    room.lastResults = null;
    room.pendingEvents = [];
    room.junkSpawnTimer = 0.4;
    room.coinSpawnTimer = 6.5;
    room.veggieSpawnTimer = 1.8;
    room.powerUpSpawnTimer = 7.5;
    room.megaColaSpawnTimer = GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC;
    room.bombSpawnTimer = 4.0;
    room.bossTimer = GAME_CONSTANTS.BOSS_FIRST_INTERVAL;

    const active = room.players.filter((p) => !p.spectator);
    const mapBaseR = MAPS[room.mapId].baseRadius;
    const gapOffset = room.isDualPlatform ? getDualPlatformGapOffset(mapBaseR, room.teamFormat) : 0;
    const bluePlayers = active.filter((p) => p.team === 'blue');
    const redPlayers = active.filter((p) => p.team === 'red');

    active.forEach((p, idx) => {
      if (room.isDualPlatform) {
        const teamList = p.team === 'red' ? redPlayers : bluePlayers;
        const tIdx = Math.max(0, teamList.indexOf(p));
        const deckX = p.team === 'red' ? gapOffset : -gapOffset;
        const spreadZ = teamList.length <= 1 ? 0 : (tIdx - (teamList.length - 1) / 2) * 3.0;
        p.x = deckX;
        p.y = 0;
        p.z = spreadZ;
        p.yaw = p.team === 'red' ? -Math.PI / 2 : Math.PI / 2;
      } else {
        const spawnR = Math.min(5.2, Math.max(2.6, active.length * 0.75));
        const ang = (idx / Math.max(1, active.length)) * Math.PI * 2;
        p.x = Math.cos(ang) * spawnR;
        p.y = 0;
        p.z = Math.sin(ang) * spawnR;
        p.yaw = Math.atan2(-p.x, -p.z);
      }
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.grounded = true;
      p.coyoteTimer = 0;
      p.dashTimer = 0;
      p.dashCooldown = 0;
      p.dashing = false;
      p.invulnTimer = 1.2;
      p.hurtAnimTimer = 0;
      p.respawnTimer = 0;
      const startWeight =
        GAME_CONSTANTS.START_WEIGHT + getPetGameplayBuffs(p.petId).bonusStartWeightKg;
      p.weight = startWeight;
      p.maxWeight = startWeight;
      p.score = 0;
      p.alive = true;
      p.burgersEaten = 0;
      p.junkEaten = 0;
      p.hitsTaken = 0;
      p.combo = 0;
      p.comboTimer = 0;
      p.survivalTime = 0;
      p.arenaCoins = 0;
      p.poisonChain = 0;
      p.cleanseStreak = 0;
      p.carryingBomb = false;
      p.activePowerUps = {};
      p.passiveShieldActive =
        getEffectiveFighterPassives(p.characterId, p.passiveUnlocked).autoShieldCooldownSec > 0;
      p.passiveShieldCooldown = 0;
      p.ghostSpookUntil = 0;
      p.wasCaramelSlow = false;
      p.anim = 'idle';
      p.input = { ix: 0, iz: 0, jump: false, dash: false, dashHeld: false };
    });

    if (room.isDualPlatform) {
      const scaledR = mapBaseR * dualScale;
      for (let i = 0; i < 3; i++) {
        this.spawnJunk(room, scaledR, -gapOffset);
        this.spawnJunk(room, scaledR, gapOffset);
      }
    } else {
      for (let i = 0; i < 3; i++) this.spawnJunk(room);
    }
  }

  stepAllRooms(dt: number, now = Date.now()): Array<{
    code: string;
    phaseChanged?: 'countdown' | 'playing' | 'results';
    countdownTick?: number;
    snapshot?: OnlineRoomSnapshot;
    results?: OnlineMatchResults;
  }> {
    const updates: Array<{
      code: string;
      phaseChanged?: 'countdown' | 'playing' | 'results';
      countdownTick?: number;
      snapshot?: OnlineRoomSnapshot;
      results?: OnlineMatchResults;
    }> = [];

    for (const room of this.rooms.values()) {
      // Clear expired emotes
      for (const p of room.players) {
        if (p.emoteUntil && now > p.emoteUntil) {
          p.emoteText = undefined;
          p.emoteUntil = undefined;
        }
        if (p.animEmoteUntil && now > p.animEmoteUntil) {
          p.animEmote = undefined;
          p.animEmoteUntil = undefined;
        }
      }

      if (room.phase === 'voting' && room.voting) {
        const prevSec = Math.ceil(room.voting.remainingSec);
        room.voting.remainingSec -= dt;
        const nextSec = Math.max(0, Math.ceil(room.voting.remainingSec));
        if (room.voting.remainingSec <= 0) {
          const winnerOpt = resolveVoteOutcome(room.voting.votes, room.voting.options);
          room.ruleMode = winnerOpt.ruleMode;
          room.roundDurationSec = winnerOpt.durationSec;
          room.timeRemaining = winnerOpt.durationSec;
          room.voting.winningOptionId = winnerOpt.id;
          room.phase = 'countdown';
          room.countdownTimer = 3.0;
          room.countdown = 3;
          updates.push({
            code: room.code,
            phaseChanged: 'countdown',
            countdownTick: 3,
            snapshot: this.getRoomSnapshot(room.code)!,
          });
        } else if (nextSec !== prevSec) {
          updates.push({
            code: room.code,
            snapshot: this.getRoomSnapshot(room.code)!,
          });
        }
      } else if (room.phase === 'countdown') {
        const prevCount = room.countdown;
        room.countdownTimer -= dt;
        const nextCount = Math.max(0, Math.ceil(room.countdownTimer));
        if (nextCount !== prevCount && nextCount > 0) {
          room.countdown = nextCount;
          updates.push({
            code: room.code,
            countdownTick: nextCount,
            snapshot: this.getRoomSnapshot(room.code)!,
          });
        }
        if (room.countdownTimer <= 0) {
          this.beginPlaying(room);
          updates.push({
            code: room.code,
            phaseChanged: 'playing',
            snapshot: this.getRoomSnapshot(room.code)!,
          });
        }
      } else if (room.phase === 'playing') {
        this.stepMatch(room, dt);
        if ((room.phase as string) === 'results' && room.lastResults) {
          updates.push({
            code: room.code,
            phaseChanged: 'results',
            snapshot: this.getRoomSnapshot(room.code)!,
            results: room.lastResults,
          });
        }
      }
    }

    return updates;
  }

  private stepBotInputs(
    room: InternalRoom,
    dt: number,
    effRadius: number,
    gapOffset: number,
    alivePlayers: InternalPlayer[],
  ) {
    for (const p of alivePlayers) {
      if (!p.isBot) continue;
      const ownCenterX = room.isDualPlatform
        ? (p.team === 'red' ? gapOffset : -gapOffset) + room.platformOffsetX
        : room.platformOffsetX;
      const ownCenterZ = room.platformOffsetZ;
      const distHome = Math.hypot(p.x - ownCenterX, p.z - ownCenterZ);

      // Emergency edge recovery back to own platform center
      if (distHome > effRadius * 0.78) {
        const dx = ownCenterX - p.x;
        const dz = ownCenterZ - p.z;
        const d = Math.hypot(dx, dz) || 1;
        p.input.ix = dx / d;
        p.input.iz = dz / d;
        p.input.dashHeld = false;
        continue;
      }

      // Dodge nearby incoming projectile
      let dodgeX = 0;
      let dodgeZ = 0;
      for (const pr of room.projectiles) {
        const d = Math.hypot(pr.x - p.x, pr.z - p.z);
        if (d < 3.6) {
          dodgeX += -pr.vz;
          dodgeZ += pr.vx;
          if (d < 2.2 && p.dashCooldown <= 0) {
            p.input.dash = true;
          }
        }
      }
      if (Math.hypot(dodgeX, dodgeZ) > 0.1) {
        const d = Math.hypot(dodgeX, dodgeZ);
        p.input.ix = dodgeX / d;
        p.input.iz = dodgeZ / d;
        continue;
      }

      // Pick best target on accessible platform
      let tx = ownCenterX;
      let tz = ownCenterZ;
      let bestScore = -Infinity;

      const consider = (x: number, z: number, weightVal: number) => {
        if (room.isDualPlatform) {
          const onOwn = Math.hypot(x - ownCenterX, z - ownCenterZ) <= effRadius + 0.5;
          if (!onOwn) return;
        }
        const d = Math.hypot(x - p.x, z - p.z);
        const s = weightVal - d * 1.4;
        if (s > bestScore) {
          bestScore = s;
          tx = x;
          tz = z;
        }
      };

      if (p.carryingBomb && room.activeBoss) {
        tx = room.activeBoss.x;
        tz = room.activeBoss.z;
        const toCenterX = ownCenterX + Math.max(-effRadius * 0.7, Math.min(effRadius * 0.7, tx - ownCenterX));
        const toCenterZ = ownCenterZ + Math.max(-effRadius * 0.7, Math.min(effRadius * 0.7, tz - ownCenterZ));
        tx = toCenterX;
        tz = toCenterZ;
        if (Math.hypot(p.x - room.activeBoss.x, p.z - room.activeBoss.z) < 6 && p.dashCooldown <= 0) {
          p.input.dash = true;
        }
      } else {
        for (const c of room.bossChests) consider(c.x, c.z, 120);
        if (p.poisonChain > 0) {
          for (const mc of room.megaColas) consider(mc.x, mc.z, 85);
        }
        if (room.activeBoss && !p.carryingBomb) {
          for (const b of room.burgerBombs) consider(b.x, b.z, 65);
        }
        for (const j of room.junk) {
          consider(j.x, j.z, j.foodId === 'golden_burger' ? 60 : 25);
        }
        for (const pu of room.powerUps) {
          consider(pu.x, pu.z, 35);
        }
      }

      p.botThinkTimer = (p.botThinkTimer ?? 0) - dt;
      if (bestScore === -Infinity && (p.botThinkTimer ?? 0) <= 0) {
        p.botThinkTimer = 1.2 + Math.random() * 1.0;
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * effRadius * 0.55;
        p.botTargetX = ownCenterX + Math.cos(ang) * r;
        p.botTargetZ = ownCenterZ + Math.sin(ang) * r;
      }
      if (bestScore === -Infinity && p.botTargetX !== undefined && p.botTargetZ !== undefined) {
        tx = p.botTargetX;
        tz = p.botTargetZ;
      }

      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        p.input.ix = dx / d;
        p.input.iz = dz / d;
      } else {
        p.input.ix = 0;
        p.input.iz = 0;
      }
    }
  }

  private stepMatch(room: InternalRoom, dt: number) {
    room.elapsedTime += dt;
    room.timeRemaining = Math.max(0, room.timeRemaining - dt);

    const map = MAPS[room.mapId];
    const dualScale = room.isDualPlatform ? getDualPlatformScale(room.teamFormat) : 1;
    const gapOffset = room.isDualPlatform
      ? getDualPlatformGapOffset(map.baseRadius, room.teamFormat)
      : 0;
    const baseEffRadius = room.isDualPlatform
      ? map.baseRadius
      : computeEffectivePlatformRadius(room.mapId, room.elapsedTime);
    const effRadius = baseEffRadius * dualScale;
    room.platformScale = effRadius / map.baseRadius;

    let platformDx = 0;
    let platformDz = 0;
    if (map.mechanic === 'moving' && !room.isDualPlatform) {
      const nextX = Math.sin(room.elapsedTime * 0.65) * 2.6;
      const nextZ = Math.cos(room.elapsedTime * 0.45) * 1.8;
      platformDx = nextX - room.platformOffsetX;
      platformDz = nextZ - room.platformOffsetZ;
      room.platformOffsetX = nextX;
      room.platformOffsetZ = nextZ;
    }

    if (map.mechanic === 'wind') {
      room.windTimer -= dt;
      if (room.windTimer <= 0) {
        room.windTimer = 5.5 + Math.random() * 3.5;
        const angle = Math.random() * Math.PI * 2;
        const strength = 2.5 + Math.random() * 1.6;
        room.windX = Math.cos(angle) * strength;
        room.windZ = Math.sin(angle) * strength;
      }
    } else {
      room.windX = 0;
      room.windZ = 0;
    }

    const activePlayers = room.players.filter((p) => !p.spectator);
    const preAlivePlayers = activePlayers.filter((p) => p.alive);
    this.stepBotInputs(room, dt, effRadius, gapOffset, preAlivePlayers);

    // Step 9-Map Interactive Event Lifecycle
    this.stepRoomMapEventLifecycle(room, dt, effRadius);
    const activeMapEv = room.activeMapEvent?.phase === 'active' ? room.activeMapEvent : null;
    const eventWindX = activeMapEv?.id === 'rooftop_wind' && activeMapEv.wind ? activeMapEv.wind.x : 0;
    const eventWindZ = activeMapEv?.id === 'rooftop_wind' && activeMapEv.wind ? activeMapEv.wind.z : 0;
    const zeroGrav = activeMapEv?.id === 'space_zero_g';

    const allowRespawn = room.isDualPlatform
      ? room.ruleMode === 'target_race'
      : room.mode !== 'last_standing';

    // Step individual player physics
    for (const p of activePlayers) {
      if (!p.alive) {
        if (allowRespawn && p.respawnTimer > 0) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            const deckCenterX = room.isDualPlatform
              ? (p.team === 'red' ? gapOffset : -gapOffset) + room.platformOffsetX
              : room.platformOffsetX;
            p.alive = true;
            p.weight = GAME_CONSTANTS.START_WEIGHT;
            p.poisonChain = 0;
            p.cleanseStreak = 0;
            p.carryingBomb = false;
            p.x = deckCenterX + (Math.random() - 0.5) * 3;
            p.y = 1.5;
            p.z = room.platformOffsetZ + (Math.random() - 0.5) * 3;
            p.vx = 0;
            p.vy = 0;
            p.vz = 0;
            p.invulnTimer = 1.5;
            p.activePowerUps = {};
            const respawnPassives = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
            p.passiveShieldActive = respawnPassives.autoShieldCooldownSec > 0;
            p.passiveShieldCooldown = 0;
            p.ghostSpookUntil = 0;
            p.wasCaramelSlow = false;
            room.pendingEvents.push({
              type: 'respawn',
              playerId: p.id,
              x: p.x,
              y: p.y,
              z: p.z,
            });
          }
        }
        continue;
      }

      p.survivalTime += dt;
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.hurtAnimTimer > 0) p.hurtAnimTimer = Math.max(0, p.hurtAnimTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.comboTimer > 0) {
        p.comboTimer -= dt;
        if (p.comboTimer <= 0) p.combo = 0;
      }

      const passives = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
      if (passives.autoShieldCooldownSec > 0 && !p.passiveShieldActive) {
        p.passiveShieldCooldown -= dt;
        if (p.passiveShieldCooldown <= 0) {
          p.passiveShieldActive = true;
          p.passiveShieldCooldown = 0;
        }
      }

      for (const pu of POWERUPS) {
        const rem = p.activePowerUps[pu];
        if (rem && rem > 0) {
          const next = Math.max(0, rem - dt);
          if (next === 0) delete p.activePowerUps[pu];
          else p.activePowerUps[pu] = next;
        }
      }

      const stats = computePlayerStats(p.weight, p.characterId, p.passiveUnlocked);
      const inCaramel = Boolean(
        activeMapEv?.id === 'candy_caramel' &&
          activeMapEv.puddles &&
          p.y < 0.65 &&
          activeMapEv.puddles.some((pd) => Math.hypot(p.x - pd.x, p.z - pd.z) <= pd.radius),
      );
      if (inCaramel && !p.wasCaramelSlow) {
        room.pendingEvents.push({
          type: 'caramel_slow',
          playerId: p.id,
          x: p.x,
          y: p.y,
          z: p.z,
        });
      }
      p.wasCaramelSlow = inCaramel;

      const effectiveMoveSpeed = stats.moveSpeed * (inCaramel ? 0.5 : 1);
      const effectiveJumpForce = stats.jumpForce * (zeroGrav ? 1.28 : 1);

      let ix = p.input.ix;
      let iz = p.input.iz;
      const len = Math.hypot(ix, iz);
      if (len > 1) {
        ix /= len;
        iz /= len;
      }

      if (p.input.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
        p.dashTimer = GAME_CONSTANTS.DASH_DURATION;
        p.dashCooldown = GAME_CONSTANTS.DASH_COOLDOWN;
        if (len > 0.1) {
          p.dashDirX = ix;
          p.dashDirZ = iz;
        } else {
          p.dashDirX = Math.sin(p.yaw);
          p.dashDirZ = Math.cos(p.yaw);
        }
      }
      p.input.dash = false;

      const halfIce = Boolean(
        activeMapEv?.id === 'ice_half_freeze' &&
          activeMapEv.frozenSide !== undefined &&
          (p.x - room.platformOffsetX) * activeMapEv.frozenSide >= 0,
      );

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.dashing = true;
        p.vx = p.dashDirX * GAME_CONSTANTS.DASH_SPEED;
        p.vz = p.dashDirZ * GAME_CONSTANTS.DASH_SPEED;
      } else {
        p.dashing = false;
        const accel = halfIce ? 2.3 : map.mechanic === 'slippery' ? 5.5 : 15;
        const targetVx =
          ix * effectiveMoveSpeed + (room.windX * 0.45 + eventWindX) * passives.knockbackTakenMult;
        const targetVz =
          iz * effectiveMoveSpeed + (room.windZ * 0.45 + eventWindZ) * passives.knockbackTakenMult;
        const alpha = 1 - Math.exp(-accel * dt);
        p.vx += (targetVx - p.vx) * alpha;
        p.vz += (targetVz - p.vz) * alpha;
      }

      if (len > 0.1) {
        const targetYaw = Math.atan2(ix, iz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 14);
      }

      if (p.grounded) p.coyoteTimer = 0.1;
      else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

      if (p.input.jump && p.coyoteTimer > 0) {
        p.coyoteTimer = 0;
        p.grounded = false;
        p.vy = effectiveJumpForce;
      }
      p.input.jump = false;

      if (p.grounded && (platformDx !== 0 || platformDz !== 0)) {
        p.x += platformDx;
        p.z += platformDz;
      }

      let gravity =
        map.mechanic === 'low_gravity'
          ? GAME_CONSTANTS.BASE_GRAVITY * 0.56
          : GAME_CONSTANTS.BASE_GRAVITY;
      if (zeroGrav) gravity *= 0.45;

      p.vy -= gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      let distCenter = Math.hypot(p.x - room.platformOffsetX, p.z - room.platformOffsetZ);
      if (room.isDualPlatform) {
        const distBlue = Math.hypot(
          p.x + gapOffset - room.platformOffsetX,
          p.z - room.platformOffsetZ,
        );
        const distRed = Math.hypot(
          p.x - gapOffset - room.platformOffsetX,
          p.z - room.platformOffsetZ,
        );
        distCenter = Math.min(distBlue, distRed);
      }
      const onPlatform = distCenter <= effRadius + 0.35;

      if (onPlatform && p.y <= 0 && p.vy <= 0 && p.y >= -1.6) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
      } else if (!onPlatform || p.y > 0.05) {
        p.grounded = false;
      }

      const horizSpeed = Math.hypot(p.vx, p.vz);
      let anim: OnlineAnimState = 'idle';
      if (p.y < -0.5) anim = 'fall';
      else if (p.hurtAnimTimer > 0) anim = 'hurt';
      else if (!p.grounded) anim = 'jump';
      else if (horizSpeed > 0.8) anim = 'run';
      p.anim = anim;

      if (p.y < -9.5 || p.weight <= GAME_CONSTANTS.MIN_WEIGHT) {
        p.alive = false;
        p.dashing = false;
        p.carryingBomb = false;
        p.anim = p.y < -9.5 ? 'fall' : 'hurt';
        if (allowRespawn) {
          p.respawnTimer = 1.6;
        }
        room.pendingEvents.push({
          type: 'eliminate',
          playerId: p.id,
          x: p.x,
          y: Math.max(-2, p.y),
          z: p.z,
        });
      }
    }

    // Weight-scaled player-vs-player collision pushing & Belly Bump physics
    const alivePlayers = activePlayers.filter((p) => p.alive);
    for (let i = 0; i < alivePlayers.length; i++) {
      for (let j = i + 1; j < alivePlayers.length; j++) {
        const a = alivePlayers[i];
        const b = alivePlayers[j];
        if (Math.abs(a.y - b.y) > 1.5) continue;

        const statsA = computePlayerStats(a.weight, a.characterId, a.passiveUnlocked);
        const statsB = computePlayerStats(b.weight, b.characterId, b.passiveUnlocked);
        const radA = 0.56 + (statsA.bellyScale - 0.8) * 0.25;
        const radB = 0.56 + (statsB.bellyScale - 0.8) * 0.25;
        const minDist = radA + radB;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= minDist) continue;

        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        const overlap = minDist - dist;

        const totalW = Math.max(1, a.weight + b.weight);
        // Lighter player gets pushed back more
        a.x -= nx * overlap * (b.weight / totalW);
        a.z -= nz * overlap * (b.weight / totalW);
        b.x += nx * overlap * (a.weight / totalW);
        b.z += nz * overlap * (a.weight / totalW);

        if (room.mode !== 'team_battle' || a.team !== b.team) {
          const pairKey = a.id < b.id ? `${a.id}_${b.id}` : `${b.id}_${a.id}`;
          const nextAllowed = room.pairBumpCooldowns.get(pairKey) ?? 0;
          if (room.elapsedTime >= nextAllowed) {
            room.pairBumpCooldowns.set(pairKey, room.elapsedTime + 0.38);
            const bump = computeBellyBumpImpulse({
              weightA: a.weight,
              weightB: b.weight,
              xA: a.x,
              zA: a.z,
              xB: b.x,
              zB: b.z,
              charA: a.characterId,
              charB: b.characterId,
              passAUnlocked: a.passiveUnlocked,
              passBUnlocked: b.passiveUnlocked,
              dashingA: a.dashing,
              dashingB: b.dashing,
            });
            a.vx -= bump.nx * bump.impulseOnA;
            a.vz -= bump.nz * bump.impulseOnA;
            b.vx += bump.nx * bump.impulseOnB;
            b.vz += bump.nz * bump.impulseOnB;
            a.vy = Math.max(a.vy, 2.1);
            b.vy = Math.max(b.vy, 2.1);
            room.pendingEvents.push({
              type: 'belly_bump',
              playerId: a.id,
              otherPlayerId: b.id,
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2 + 0.8,
              z: (a.z + b.z) / 2,
              delta: Math.round(Math.max(bump.impulseOnA, bump.impulseOnB)),
            });
          }
        }
      }
    }

    // Spawners
    const maxAliveWeight = alivePlayers.reduce(
      (maxW, p) => Math.max(maxW, p.weight),
      GAME_CONSTANTS.START_WEIGHT,
    );
    const diff = computeDifficultyFactor(room.elapsedTime, 'endless', maxAliveWeight);
    const pickDeckX = (): number | undefined => {
      if (!room.isDualPlatform) return undefined;
      return Math.random() < 0.5 ? -gapOffset : gapOffset;
    };

    room.junkSpawnTimer -= dt;
    const maxJunk = room.isDualPlatform
      ? Math.min(18, 8 + alivePlayers.length * 2)
      : Math.min(11, 5 + Math.floor(alivePlayers.length * 0.9));
    if (room.junkSpawnTimer <= 0 && room.junk.length < maxJunk) {
      room.junkSpawnTimer = Math.max(0.45, (room.isDualPlatform ? 0.95 : 1.45) / Math.sqrt(diff));
      this.spawnJunk(room, effRadius, pickDeckX());
    }

    room.veggieSpawnTimer -= dt;
    if (room.veggieSpawnTimer <= 0 && alivePlayers.length > 0) {
      room.veggieSpawnTimer = Math.max(0.45, 1.35 / diff);
      const count = diff > 1.7 && Math.random() < 0.35 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const target = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
        this.spawnProjectile(room, effRadius, target, (i - (count - 1) / 2) * 0.25, undefined, maxAliveWeight, gapOffset);
      }
    }

    room.powerUpSpawnTimer -= dt;
    if (room.powerUpSpawnTimer <= 0 && room.powerUps.length < (room.isDualPlatform ? 3 : 2)) {
      room.powerUpSpawnTimer = 10 + Math.random() * 5;
      this.spawnPowerUp(room, effRadius, pickDeckX());
    }

    room.coinSpawnTimer -= dt;
    if (room.coinSpawnTimer <= 0 && room.coins.length < (room.isDualPlatform ? 4 : 2)) {
      room.coinSpawnTimer = 8.5 + Math.random() * 4.5;
      this.spawnCoin(room, effRadius, pickDeckX());
    }

    room.megaColaSpawnTimer -= dt;
    if (room.megaColaSpawnTimer <= 0 && room.megaColas.length < (room.isDualPlatform ? 2 : 1)) {
      room.megaColaSpawnTimer = GAME_CONSTANTS.MEGA_COLA_SPAWN_INTERVAL_SEC;
      if (room.isDualPlatform) {
        this.spawnMegaCola(room, effRadius, -gapOffset);
        this.spawnMegaCola(room, effRadius, gapOffset);
      } else {
        this.spawnMegaCola(room, effRadius);
      }
    }

    // Update junk items & check pickups
    for (let i = room.junk.length - 1; i >= 0; i--) {
      const item = room.junk[i];
      item.age += dt;
      if (item.age > 14) {
        room.junk.splice(i, 1);
        continue;
      }

      // Magnet pull toward nearest active magnet or BlackFriday passive magnet player
      let magnetTarget: InternalPlayer | null = null;
      let magnetBestDist = Number.POSITIVE_INFINITY;
      let magnetPullSpeed = 6.2;
      for (const p of alivePlayers) {
        const passives = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
        const radius = p.activePowerUps.magnet ? 8 : passives.passiveMagnetRadius;
        if (radius <= 0) continue;
        const d = Math.hypot(p.x - item.x, p.z - item.z);
        if (d < radius && d < magnetBestDist) {
          magnetBestDist = d;
          magnetTarget = p;
          magnetPullSpeed = p.activePowerUps.magnet ? 9.5 : 6.2;
        }
      }
      if (magnetTarget && magnetBestDist > 0.1) {
        item.x += ((magnetTarget.x - item.x) / magnetBestDist) * dt * magnetPullSpeed;
        item.z += ((magnetTarget.z - item.z) / magnetBestDist) * dt * magnetPullSpeed;
      }

      if (Math.hypot(eventWindX, eventWindZ) > 0.5) {
        item.x += eventWindX * 0.42 * dt;
        item.z += eventWindZ * 0.42 * dt;
        if (Math.hypot(item.x - room.platformOffsetX, item.z - room.platformOffsetZ) > effRadius + 0.6) {
          room.junk.splice(i, 1);
          continue;
        }
      }

      let picker: InternalPlayer | null = null;
      for (const p of alivePlayers) {
        if (Math.abs(p.y) > 1.8) continue;
        const stats = computePlayerStats(p.weight, p.characterId, p.passiveUnlocked);
        const pickupDist = 0.95 + (stats.bellyScale - 0.8) * 0.35 + item.def.radius * 0.45;
        if (Math.hypot(item.x - p.x, item.z - p.z) <= pickupDist) {
          picker = p;
          break;
        }
      }

      if (picker) {
        const isGolden = item.def.id === 'golden_burger';
        const isRareOrGold = isGolden || item.def.id === 'pizza' || item.def.id === 'cake';
        const pickerPassives = getEffectiveFighterPassives(
          picker.characterId,
          picker.passiveUnlocked,
        );
        const rareMult = isRareOrGold ? pickerPassives.rareFoodBonusMult : 1;
        const pickerPetBuffs = getPetGameplayBuffs(picker.petId);
        const petWeightMult =
          pickerPetBuffs.fastFoodWeightMult *
          (isGolden ? pickerPetBuffs.rareGoldenFoodWeightMult : 1);
        const gainedWeight =
          Math.round(item.def.weightGain * rareMult * petWeightMult * 10) / 10;
        const gainedCoins = Math.round(item.def.coins * rareMult * pickerPetBuffs.coinMult);

        picker.weight = clampWeight(picker.weight + gainedWeight);
        picker.maxWeight = Math.max(picker.maxWeight, picker.weight);
        picker.combo += 1;
        picker.comboTimer = GAME_CONSTANTS.COMBO_WINDOW;
        picker.score += computeJunkReward(
          Math.round(item.def.basePoints * rareMult),
          picker.weight,
          picker.combo,
          Boolean(picker.activePowerUps.double),
          pickerPetBuffs.scoreMult,
        );
        picker.junkEaten += 1;
        picker.arenaCoins += gainedCoins;
        if (item.def.id === 'burger' || isGolden) picker.burgersEaten += 1;
        if (picker.poisonChain > 0) {
          picker.cleanseStreak += 1;
          if (picker.cleanseStreak === 2 && picker.poisonChain > 1) {
            picker.poisonChain = 1;
          } else if (picker.cleanseStreak >= GAME_CONSTANTS.CLEANSE_STREAK_TARGET) {
            picker.poisonChain = 0;
            picker.cleanseStreak = 0;
            room.pendingEvents.push({
              type: 'cola_cleanse',
              playerId: picker.id,
              x: picker.x,
              y: picker.y + 0.8,
              z: picker.z,
            });
          }
        }
        room.pendingEvents.push({
          type: 'junk',
          playerId: picker.id,
          foodId: item.foodId,
          x: item.x,
          y: 0.8,
          z: item.z,
          delta: gainedWeight,
          isGolden,
        });
        room.junk.splice(i, 1);
      }
    }

    // Update spinning Golden Coins
    for (let i = room.coins.length - 1; i >= 0; i--) {
      const coin = room.coins[i];
      coin.age += dt;
      if (coin.age > 14) {
        room.coins.splice(i, 1);
        continue;
      }

      // Magnet pull for coins (powerup or BlackFriday passive magnet)
      let coinMagnetTarget: InternalPlayer | null = null;
      let coinMagnetDist = Number.POSITIVE_INFINITY;
      let coinPullSpeed = 6.0;
      for (const p of alivePlayers) {
        const passives = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
        const radius = p.activePowerUps.magnet ? 8 : passives.passiveMagnetRadius;
        if (radius <= 0) continue;
        const d = Math.hypot(p.x - coin.x, p.z - coin.z);
        if (d < radius && d < coinMagnetDist) {
          coinMagnetDist = d;
          coinMagnetTarget = p;
          coinPullSpeed = p.activePowerUps.magnet ? 9.5 : 6.0;
        }
      }
      if (coinMagnetTarget && coinMagnetDist > 0.1) {
        coin.x += ((coinMagnetTarget.x - coin.x) / coinMagnetDist) * dt * coinPullSpeed;
        coin.z += ((coinMagnetTarget.z - coin.z) / coinMagnetDist) * dt * coinPullSpeed;
      }

      for (const p of alivePlayers) {
        if (Math.abs(p.y) < 1.8 && Math.hypot(coin.x - p.x, coin.z - p.z) <= 1.25) {
          const pPassives = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
          const pPetBuffs = getPetGameplayBuffs(p.petId);
          const gained = Math.round(coin.amount * pPassives.rareFoodBonusMult * pPetBuffs.coinMult);
          p.arenaCoins += gained;
          room.pendingEvents.push({
            type: 'coin',
            playerId: p.id,
            x: coin.x,
            y: 0.7,
            z: coin.z,
            delta: gained,
          });
          room.coins.splice(i, 1);
          break;
        }
      }
    }

    // Update powerups
    for (let i = room.powerUps.length - 1; i >= 0; i--) {
      const pu = room.powerUps[i];
      pu.age += dt;
      if (pu.age > 15) {
        room.powerUps.splice(i, 1);
        continue;
      }
      for (const p of alivePlayers) {
        if (Math.abs(p.y) < 1.8 && Math.hypot(pu.x - p.x, pu.z - p.z) < 1.35) {
          p.activePowerUps[pu.type] = pu.type === 'shield' ? 8 : 7;
          room.pendingEvents.push({
            type: 'powerup',
            playerId: p.id,
            powerUpType: pu.type,
            x: pu.x,
            y: 0.9,
            z: pu.z,
          });
          room.powerUps.splice(i, 1);
          break;
        }
      }
    }

    // Update Mega-Colas (poison cleanse + weight boost)
    for (let i = room.megaColas.length - 1; i >= 0; i--) {
      const mc = room.megaColas[i];
      mc.age += dt;
      if (mc.age > 18) {
        room.megaColas.splice(i, 1);
        continue;
      }
      for (const p of alivePlayers) {
        if (Math.abs(p.y) < 1.8 && Math.hypot(mc.x - p.x, mc.z - p.z) < 1.35) {
          p.poisonChain = 0;
          p.cleanseStreak = 0;
          p.weight = clampWeight(p.weight + 6);
          p.maxWeight = Math.max(p.maxWeight, p.weight);
          room.pendingEvents.push({
            type: 'cola_cleanse',
            playerId: p.id,
            x: mc.x,
            y: 0.9,
            z: mc.z,
          });
          room.megaColas.splice(i, 1);
          break;
        }
      }
    }

    // Update Burger Bombs & Boss Chests
    for (let i = room.burgerBombs.length - 1; i >= 0; i--) {
      const b = room.burgerBombs[i];
      b.age += dt;
      if (b.age > 16) {
        room.burgerBombs.splice(i, 1);
        continue;
      }
      for (const p of alivePlayers) {
        if (!p.carryingBomb && Math.abs(p.y) < 1.8 && Math.hypot(b.x - p.x, b.z - p.z) < 1.4) {
          p.carryingBomb = true;
          room.pendingEvents.push({
            type: 'bomb_pickup',
            playerId: p.id,
            x: b.x,
            y: 0.9,
            z: b.z,
          });
          room.burgerBombs.splice(i, 1);
          break;
        }
      }
    }

    for (let i = room.bossChests.length - 1; i >= 0; i--) {
      const c = room.bossChests[i];
      c.age += dt;
      if (c.age > 24) {
        room.bossChests.splice(i, 1);
        continue;
      }
      for (const p of alivePlayers) {
        if (Math.abs(p.y) < 1.8 && Math.hypot(c.x - p.x, c.z - p.z) < 1.55) {
          p.arenaCoins += c.coins;
          p.weight = clampWeight(p.weight + c.weight);
          p.maxWeight = Math.max(p.maxWeight, p.weight);
          p.score += 500;
          room.pendingEvents.push({
            type: 'chest_pickup',
            playerId: p.id,
            x: c.x,
            y: 1.0,
            z: c.z,
            delta: c.coins,
          });
          room.bossChests.splice(i, 1);
          break;
        }
      }
    }

    // Update veggie projectiles
    const anySlowMo = alivePlayers.some((p) => Boolean(p.activePowerUps.slowmo));
    const pdt = dt * (anySlowMo ? 0.52 : 1);

    for (let i = room.projectiles.length - 1; i >= 0; i--) {
      const pr = room.projectiles[i];
      pr.age += pdt;

      if (pr.policy === 'lob') {
        pr.vy -= 14 * pdt;
      } else if (pr.policy === 'curve') {
        const perpX = -pr.baseDirZ;
        const perpZ = pr.baseDirX;
        const sway = Math.cos(pr.age * 5.5) * 4.5;
        pr.x += perpX * sway * pdt;
        pr.z += perpZ * sway * pdt;
      }

      pr.x += pr.vx * pdt;
      pr.y += pr.vy * pdt;
      pr.z += pr.vz * pdt;

      if (pr.policy === 'lob' && pr.y < 0.35 && pr.vy < 0) {
        pr.y = 0.35;
        pr.vy = Math.abs(pr.vy) * 0.45;
      }

      let hitPlayer: InternalPlayer | null = null;
      for (const p of alivePlayers) {
        if (p.dashing || p.invulnTimer > 0) continue;
        const dist = Math.hypot(pr.x - p.x, pr.z - p.z);
        const yDiff = Math.abs(pr.y - (p.y + 0.9));
        if (dist <= pr.def.radius + 0.55 && yDiff <= 1.25) {
          hitPlayer = p;
          break;
        }
      }

      if (hitPlayer) {
        if (hitPlayer.activePowerUps.shield) {
          delete hitPlayer.activePowerUps.shield;
          hitPlayer.invulnTimer = 0.5;
          room.pendingEvents.push({
            type: 'shield_break',
            playerId: hitPlayer.id,
            x: hitPlayer.x,
            y: hitPlayer.y + 1,
            z: hitPlayer.z,
          });
        } else if (hitPlayer.passiveShieldActive) {
          const hitPassives = getEffectiveFighterPassives(
            hitPlayer.characterId,
            hitPlayer.passiveUnlocked,
          );
          hitPlayer.passiveShieldActive = false;
          hitPlayer.passiveShieldCooldown = hitPassives.autoShieldCooldownSec;
          hitPlayer.invulnTimer = 0.6;
          room.pendingEvents.push({
            type: 'shield_break',
            playerId: hitPlayer.id,
            x: hitPlayer.x,
            y: hitPlayer.y + 1,
            z: hitPlayer.z,
          });
        } else {
          hitPlayer.poisonChain += 1;
          hitPlayer.cleanseStreak = 0;
          const hitPetBuffs = getPetGameplayBuffs(hitPlayer.petId);
          const comboLoss = Math.max(
            1,
            Math.round(
              computeVeggieComboDamage(hitPlayer.poisonChain, pr.def.weightLoss) *
                hitPetBuffs.weightLossMult,
            ),
          );
          hitPlayer.weight = clampWeight(hitPlayer.weight - comboLoss);
          hitPlayer.combo = 0;
          hitPlayer.comboTimer = 0;
          hitPlayer.hitsTaken += 1;
          hitPlayer.invulnTimer = GAME_CONSTANTS.INVULN_AFTER_HIT;
          hitPlayer.hurtAnimTimer = 0.35;
          const impulse = computeKnockbackImpulse(
            pr.def.knockback,
            hitPlayer.weight,
            hitPlayer.characterId,
            hitPlayer.passiveUnlocked,
          );
          const kLen = Math.hypot(pr.vx, pr.vz) || 1;
          hitPlayer.vx += (pr.vx / kLen) * impulse;
          hitPlayer.vz += (pr.vz / kLen) * impulse;
          hitPlayer.vy = Math.max(hitPlayer.vy, 4.2);
          hitPlayer.grounded = false;
          room.pendingEvents.push({
            type: 'hit',
            playerId: hitPlayer.id,
            foodId: pr.foodId,
            x: pr.x,
            y: pr.y,
            z: pr.z,
            delta: comboLoss,
          });
        }
        room.projectiles.splice(i, 1);
        continue;
      }

      if (pr.age >= pr.maxAge || Math.hypot(pr.x, pr.z) > 48) {
        room.projectiles.splice(i, 1);
      }
    }

    // Boss waves & Counterattack (3/3 HP)
    if (!room.activeBoss) {
      room.bossTimer -= dt;
      if (room.bossTimer <= 0 && alivePlayers.length > 0) {
        room.bossTimer = computeBossSpawnInterval(room.elapsedTime, maxAliveWeight);
        const type: BossType = Math.random() < 0.5 ? 'giant_broccoli' : 'giant_watermelon';
        const bx = room.platformOffsetX;
        const bz = room.isDualPlatform ? room.platformOffsetZ - 8 : room.platformOffsetZ - (effRadius + 5);
        room.activeBoss = {
          type,
          x: bx,
          y: 3.1,
          z: bz,
          hp: GAME_CONSTANTS.BOSS_MAX_HP,
          maxHp: GAME_CONSTANTS.BOSS_MAX_HP,
          timeLeft: 18,
          shotCooldown: 1.2,
          angle: -Math.PI / 2,
        };
        room.bombSpawnTimer = 0.8;
        room.shockwaves.push({
          ox: bx,
          oz: bz,
          radius: 0.8,
          maxRadius: effRadius * 2.5 + gapOffset * 2 + 10,
          hitIds: new Set<string>(),
        });
        room.pendingEvents.push({
          type: 'boss',
          bossType: type,
          x: bx,
          y: 3.1,
          z: bz,
        });
      }
    } else {
      room.activeBoss.timeLeft -= dt;
      room.activeBoss.angle += dt * 0.55;
      if (room.isDualPlatform) {
        // Orbit around center chasm so both Blue and Red decks can bomb the boss!
        const orbitX = Math.max(4.5, gapOffset * 0.62);
        room.activeBoss.x = room.platformOffsetX + Math.cos(room.activeBoss.angle) * orbitX;
        room.activeBoss.z = room.platformOffsetZ + Math.sin(room.activeBoss.angle) * (effRadius * 0.72);
      } else {
        const orbitR = effRadius + 5.5;
        room.activeBoss.x = room.platformOffsetX + Math.cos(room.activeBoss.angle) * orbitR;
        room.activeBoss.z = room.platformOffsetZ + Math.sin(room.activeBoss.angle) * orbitR;
      }
      room.activeBoss.y = 3.0 + Math.sin(room.elapsedTime * 3) * 0.4;

      // Spawn burger bombs while boss active
      room.bombSpawnTimer -= dt;
      if (room.bombSpawnTimer <= 0 && room.burgerBombs.length < (room.isDualPlatform ? 4 : 2)) {
        room.bombSpawnTimer = 3.2;
        if (room.isDualPlatform) {
          this.spawnBurgerBomb(room, effRadius, -gapOffset);
          this.spawnBurgerBomb(room, effRadius, gapOffset);
        } else {
          this.spawnBurgerBomb(room, effRadius);
        }
      }

      // Bomb counterattack hit detection
      for (const p of alivePlayers) {
        if (!p.carryingBomb || !room.activeBoss) continue;
        const distBoss = Math.hypot(p.x - room.activeBoss.x, p.z - room.activeBoss.z);
        const triggerDist = p.dashing ? 5.2 : 3.6;
        if (distBoss <= triggerDist) {
          p.carryingBomb = false;
          room.activeBoss.hp -= 1;
          room.pendingEvents.push({
            type: 'boss_hit',
            playerId: p.id,
            x: room.activeBoss.x,
            y: room.activeBoss.y,
            z: room.activeBoss.z,
          });
          if (room.activeBoss.hp <= 0) {
            const chestCenterX = room.isDualPlatform
              ? (p.team === 'red' ? gapOffset : -gapOffset) + room.platformOffsetX
              : room.platformOffsetX;
            const ang = Math.random() * Math.PI * 2;
            const cx = chestCenterX + Math.cos(ang) * Math.min(3.2, effRadius * 0.4);
            const cz = room.platformOffsetZ + Math.sin(ang) * Math.min(3.2, effRadius * 0.4);
            room.bossChests.push({
              id: `bc_${room.entitySeq++}`,
              x: cx,
              z: cz,
              coins: GAME_CONSTANTS.BOSS_CHEST_COINS,
              weight: GAME_CONSTANTS.BOSS_CHEST_WEIGHT,
              age: 0,
            });
            room.pendingEvents.push({
              type: 'boss_chest_spawn',
              playerId: p.id,
              x: cx,
              y: 1.0,
              z: cz,
            });
            room.activeBoss = null;
            room.burgerBombs = [];
            break;
          }
        }
      }

      if (room.activeBoss) {
        room.activeBoss.shotCooldown -= dt;
        if (room.activeBoss.shotCooldown <= 0 && alivePlayers.length > 0) {
          room.activeBoss.shotCooldown = 1.45;
          const target = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
          for (const offset of [-0.3, 0, 0.3]) {
            this.spawnProjectile(
              room,
              effRadius,
              target,
              offset,
              {
                x: room.activeBoss.x,
                y: 2.2,
                z: room.activeBoss.z,
              },
              maxAliveWeight,
              gapOffset,
            );
          }
        }
        if (room.activeBoss.timeLeft <= 0) {
          room.activeBoss = null;
          room.burgerBombs = [];
        }
      }
    }

    // Step active boss shockwaves (push back alive players as wave front passes)
    for (let i = room.shockwaves.length - 1; i >= 0; i--) {
      const w = room.shockwaves[i];
      const prevR = w.radius;
      w.radius += dt * 26;
      for (const p of alivePlayers) {
        if (w.hitIds.has(p.id)) continue;
        const dist = Math.hypot(p.x - w.ox, p.z - w.oz);
        if (w.radius >= dist - 0.55 && prevR <= dist + 0.9) {
          w.hitIds.add(p.id);
          if (p.y < 2.4 && !p.dashing) {
            if (p.activePowerUps.shield) {
              delete p.activePowerUps.shield;
              room.pendingEvents.push({
                type: 'shield_break',
                playerId: p.id,
                x: p.x,
                y: p.y + 1,
                z: p.z,
              });
            } else if (p.passiveShieldActive) {
              const pPass = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
              p.passiveShieldActive = false;
              p.passiveShieldCooldown = pPass.autoShieldCooldownSec;
              room.pendingEvents.push({
                type: 'shield_break',
                playerId: p.id,
                x: p.x,
                y: p.y + 1,
                z: p.z,
              });
            } else {
              const push = computeShockwavePush(
                p.x,
                p.z,
                w.ox,
                w.oz,
                p.weight,
                p.characterId,
                p.passiveUnlocked,
              );
              p.vx += push.vx;
              p.vz += push.vz;
              p.vy = Math.max(p.vy, push.vy);
              p.grounded = false;
            }
          }
        } else if (w.radius > dist + 1.2) {
          w.hitIds.add(p.id);
        }
      }
      if (w.radius >= w.maxRadius) {
        room.shockwaves.splice(i, 1);
      }
    }

    this.tickRoomMapEventHazards(room, dt, effRadius, alivePlayers);
    this.checkMatchCompletion(room);
  }

  private applyMapEventHitToPlayer(
    room: InternalRoom,
    p: InternalPlayer,
    lossKg: number,
    pushX: number,
    pushZ: number,
  ) {
    if (p.dashing || p.invulnTimer > 0) return;
    if (p.activePowerUps.shield) {
      delete p.activePowerUps.shield;
      p.invulnTimer = 0.55;
      room.pendingEvents.push({
        type: 'shield_break',
        playerId: p.id,
        x: p.x,
        y: p.y + 1,
        z: p.z,
      });
      return;
    }
    if (p.passiveShieldActive) {
      const pass = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
      p.passiveShieldActive = false;
      p.passiveShieldCooldown = pass.autoShieldCooldownSec;
      p.invulnTimer = 0.6;
      room.pendingEvents.push({
        type: 'shield_break',
        playerId: p.id,
        x: p.x,
        y: p.y + 1,
        z: p.z,
      });
      return;
    }
    const pass = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
    p.weight = clampWeight(p.weight - lossKg);
    p.combo = 0;
    p.comboTimer = 0;
    p.hitsTaken += 1;
    p.invulnTimer = 0.7;
    p.hurtAnimTimer = 0.35;
    p.vx += pushX * pass.knockbackTakenMult;
    p.vz += pushZ * pass.knockbackTakenMult;
    p.vy = Math.max(p.vy, 6.2);
    p.grounded = false;
    room.pendingEvents.push({
      type: 'map_event_hit',
      playerId: p.id,
      x: p.x,
      y: p.y,
      z: p.z,
      delta: lossKg,
    });
  }

  private stepRoomMapEventLifecycle(room: InternalRoom, dt: number, effRadius: number) {
    if (!room.activeMapEvent) {
      room.mapEventTimer -= dt;
      if (room.mapEventTimer <= 0) {
        const def = MAP_EVENTS[room.mapId];
        room.activeMapEvent = {
          id: def.id,
          phase: 'warning',
          remainingSec: def.warningSec,
          durationSec: def.warningSec,
          elapsedInPhase: 0,
        };
        if (def.id === 'kitchen_pan') {
          room.activeMapEvent.pan = {
            axis: Math.random() < 0.5 ? 'x' : 'z',
            dir: Math.random() < 0.5 ? 1 : -1,
            lanePos: (Math.random() - 0.5) * Math.max(4, effRadius * 0.85),
            hitIds: new Set(),
          };
        } else if (def.id === 'lava_geysers') {
          const geysers = [];
          for (let i = 0; i < 3; i++) {
            const ang = (i / 3) * Math.PI * 2 + Math.random() * 0.8;
            const rad = 2.0 + Math.random() * Math.max(2, effRadius - 3.8);
            geysers.push({
              x: room.platformOffsetX + Math.cos(ang) * rad,
              z: room.platformOffsetZ + Math.sin(ang) * rad,
              radius: 1.95,
              hitIds: new Set<string>(),
            });
          }
          room.activeMapEvent.geysers = geysers;
        } else if (def.id === 'beach_tidal_wave') {
          room.activeMapEvent.wave = {
            axis: Math.random() < 0.5 ? 'x' : 'z',
            dir: Math.random() < 0.5 ? 1 : -1,
            hitIds: new Set(),
          };
        }
        room.pendingEvents.push({
          type: 'map_event_warn',
          mapEventId: def.id,
          x: room.platformOffsetX,
          y: 0,
          z: room.platformOffsetZ,
        });
      }
      return;
    }

    const ev = room.activeMapEvent;
    ev.remainingSec -= dt;
    ev.elapsedInPhase += dt;

    if (ev.phase === 'warning') {
      if (ev.remainingSec <= 0) {
        const def = MAP_EVENTS[room.mapId];
        ev.phase = 'active';
        ev.remainingSec = def.durationSec;
        ev.durationSec = def.durationSec;
        ev.elapsedInPhase = 0;

        if (def.id === 'rooftop_wind') {
          const ang = Math.random() * Math.PI * 2;
          ev.wind = { x: Math.cos(ang) * 7.8, z: Math.sin(ang) * 7.8 };
        } else if (def.id === 'cyber_lasers') {
          ev.lasers = [0, 1].map((i) => ({
            angle: i === 0 ? 0 : Math.PI / 2,
            offset: (i === 0 ? -1 : 1) * (effRadius * 0.55),
            dir: i === 0 ? 1 : -1,
            hitCooldowns: new Map(),
          }));
        } else if (def.id === 'ice_half_freeze') {
          ev.frozenSide = Math.random() < 0.5 ? 1 : -1;
        } else if (def.id === 'castle_ghosts') {
          ev.ghosts = [0, 1, 2].map((i) => {
            const ang = (i / 3) * Math.PI * 2;
            return {
              id: `gh_${i}`,
              x: room.platformOffsetX + Math.cos(ang) * (effRadius * 0.65),
              z: room.platformOffsetZ + Math.sin(ang) * (effRadius * 0.65),
              vx: Math.cos(ang + 1.4) * 5.2,
              vz: Math.sin(ang + 1.4) * 5.2,
            };
          });
        } else if (def.id === 'candy_caramel') {
          const puddles = [];
          for (let i = 0; i < 3; i++) {
            const ang = (i / 3) * Math.PI * 2 + Math.random() * 0.6;
            const rad = 2.4 + Math.random() * Math.max(2, effRadius - 4.2);
            const px = room.platformOffsetX + Math.cos(ang) * rad;
            const pz = room.platformOffsetZ + Math.sin(ang) * rad;
            puddles.push({ id: `pd_${i}`, x: px, z: pz, radius: 2.25 });
            const sweetDef =
              JUNK_FOODS.find((f) => f.id === (i % 2 === 0 ? 'donut' : 'cake')) ?? JUNK_FOODS[0];
            room.junk.push({
              id: `j_${room.entitySeq++}`,
              foodId: sweetDef.id,
              def: sweetDef,
              x: px + (Math.random() - 0.5) * 1.4,
              z: pz + (Math.random() - 0.5) * 1.4,
              age: 0,
            });
          }
          ev.puddles = puddles;
        }

        room.pendingEvents.push({
          type: 'map_event_start',
          mapEventId: def.id,
          x: room.platformOffsetX,
          y: 0,
          z: room.platformOffsetZ,
        });
      }
      return;
    }

    if (ev.remainingSec <= 0) {
      room.activeMapEvent = null;
      room.mapEventTimer = computeMapEventInterval();
      for (const p of room.players) p.wasCaramelSlow = false;
    }
  }

  private tickRoomMapEventHazards(
    room: InternalRoom,
    dt: number,
    effRadius: number,
    alivePlayers: InternalPlayer[],
  ) {
    const ev = room.activeMapEvent;
    if (!ev || ev.phase !== 'active') return;
    const prog = Math.min(1, ev.elapsedInPhase / Math.max(0.1, ev.durationSec));

    if (ev.id === 'kitchen_pan' && ev.pan) {
      const along = ev.pan.dir * ((prog * 2 - 1) * (effRadius + 1.8));
      const panX = room.platformOffsetX + (ev.pan.axis === 'x' ? along : ev.pan.lanePos);
      const panZ = room.platformOffsetZ + (ev.pan.axis === 'z' ? along : ev.pan.lanePos);
      for (const p of alivePlayers) {
        if (ev.pan.hitIds.has(p.id)) continue;
        if (Math.hypot(p.x - panX, p.z - panZ) < 1.85 && p.y < 0.9) {
          ev.pan.hitIds.add(p.id);
          const pushX = ev.pan.axis === 'x' ? ev.pan.dir * 9 : 4;
          const pushZ = ev.pan.axis === 'z' ? ev.pan.dir * 9 : 4;
          this.applyMapEventHitToPlayer(room, p, 10, pushX, pushZ);
        }
      }
    } else if (ev.id === 'lava_geysers' && ev.geysers) {
      for (const g of ev.geysers) {
        for (const p of alivePlayers) {
          if (g.hitIds.has(p.id)) continue;
          const d = Math.hypot(p.x - g.x, p.z - g.z);
          if (d <= g.radius && p.y < 5.5) {
            g.hitIds.add(p.id);
            const nx = d > 0.05 ? (p.x - g.x) / d : 1;
            const nz = d > 0.05 ? (p.z - g.z) / d : 0;
            p.vy = 11;
            this.applyMapEventHitToPlayer(room, p, 10, nx * 8.5, nz * 8.5);
          }
        }
      }
    } else if (ev.id === 'beach_tidal_wave' && ev.wave) {
      const sweep = ev.wave.dir * ((prog * 2 - 1) * (effRadius + 2.0));
      const wx = ev.wave.axis === 'x' ? room.platformOffsetX + sweep : room.platformOffsetX;
      const wz = ev.wave.axis === 'z' ? room.platformOffsetZ + sweep : room.platformOffsetZ;

      for (let i = room.junk.length - 1; i >= 0; i--) {
        const j = room.junk[i];
        const distWave = ev.wave.axis === 'x' ? Math.abs(j.x - wx) : Math.abs(j.z - wz);
        if (distWave < 1.35) {
          room.junk.splice(i, 1);
        }
      }

      for (const p of alivePlayers) {
        if (ev.wave.hitIds.has(p.id)) continue;
        const playerDistWave = ev.wave.axis === 'x' ? Math.abs(p.x - wx) : Math.abs(p.z - wz);
        if (playerDistWave < 1.45 && p.y < 1.7) {
          ev.wave.hitIds.add(p.id);
          const pass = getEffectiveFighterPassives(p.characterId, p.passiveUnlocked);
          const push = 11.5 * pass.knockbackTakenMult;
          if (ev.wave.axis === 'x') p.vx += ev.wave.dir * push;
          else p.vz += ev.wave.dir * push;
          p.vy = Math.max(p.vy, 3.2);
          p.grounded = false;
        }
      }
    } else if (ev.id === 'cyber_lasers' && ev.lasers) {
      const limit = effRadius * 0.82;
      for (const l of ev.lasers) {
        for (const [pid, cd] of l.hitCooldowns.entries()) {
          if (cd - dt <= 0) l.hitCooldowns.delete(pid);
          else l.hitCooldowns.set(pid, cd - dt);
        }
        l.offset += l.dir * dt * 4.8;
        if (l.offset > limit) {
          l.offset = limit;
          l.dir = -1;
        } else if (l.offset < -limit) {
          l.offset = -limit;
          l.dir = 1;
        }

        for (const p of alivePlayers) {
          if (l.hitCooldowns.has(p.id)) continue;
          const perpDist = Math.abs(
            (p.x - room.platformOffsetX) * Math.cos(l.angle) -
              (p.z - room.platformOffsetZ) * Math.sin(l.angle) -
              l.offset,
          );
          const along =
            (p.x - room.platformOffsetX) * Math.sin(l.angle) +
            (p.z - room.platformOffsetZ) * Math.cos(l.angle);
          if (perpDist < 0.65 && Math.abs(along) <= effRadius && p.y < 0.9) {
            l.hitCooldowns.set(p.id, 0.95);
            this.applyMapEventHitToPlayer(
              room,
              p,
              8,
              Math.cos(l.angle) * l.dir * 6,
              -Math.sin(l.angle) * l.dir * 6,
            );
          }
        }
      }
    } else if (ev.id === 'castle_ghosts' && ev.ghosts) {
      for (const gh of ev.ghosts) {
        gh.x += gh.vx * dt;
        gh.z += gh.vz * dt;
        const dCenter = Math.hypot(gh.x - room.platformOffsetX, gh.z - room.platformOffsetZ);
        if (dCenter > effRadius - 1.0 && dCenter > 0.01) {
          const nx = (gh.x - room.platformOffsetX) / dCenter;
          const nz = (gh.z - room.platformOffsetZ) / dCenter;
          gh.vx -= 2 * (gh.vx * nx + gh.vz * nz) * nx;
          gh.vz -= 2 * (gh.vx * nx + gh.vz * nz) * nz;
          gh.x = room.platformOffsetX + nx * (effRadius - 1.0);
          gh.z = room.platformOffsetZ + nz * (effRadius - 1.0);
        }

        for (const p of alivePlayers) {
          if (room.elapsedTime < p.ghostSpookUntil) continue;
          if (Math.hypot(p.x - gh.x, p.z - gh.z) < 1.25 && p.y < 2.2) {
            p.ghostSpookUntil = room.elapsedTime + 4.0;
            room.pendingEvents.push({
              type: 'ghost_spook',
              playerId: p.id,
              x: p.x,
              y: p.y,
              z: p.z,
            });
          }
        }
      }
    }
  }

  private spawnJunk(room: InternalRoom, effRadius = 10, deckX?: number) {
    const def = pickWeighted(JUNK_FOODS);
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, effRadius - 1.8);
    const cx = room.platformOffsetX + (deckX ?? 0);
    room.junk.push({
      id: `j_${room.entitySeq++}`,
      foodId: def.id,
      def,
      x: cx + Math.cos(angle) * rad,
      z: room.platformOffsetZ + Math.sin(angle) * rad,
      age: 0,
    });
  }

  private spawnPowerUp(room: InternalRoom, effRadius = 10, deckX?: number) {
    const type = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, effRadius - 2.2);
    const cx = room.platformOffsetX + (deckX ?? 0);
    room.powerUps.push({
      id: `pu_${room.entitySeq++}`,
      type,
      x: cx + Math.cos(angle) * rad,
      z: room.platformOffsetZ + Math.sin(angle) * rad,
      age: 0,
    });
  }

  private spawnCoin(room: InternalRoom, effRadius = 10, deckX?: number) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, effRadius - 2.2);
    const cx = room.platformOffsetX + (deckX ?? 0);
    const amount =
      ARENA_COIN_RANGE.min +
      Math.floor(Math.random() * (ARENA_COIN_RANGE.max - ARENA_COIN_RANGE.min + 1));
    room.coins.push({
      id: `cn_${room.entitySeq++}`,
      x: cx + Math.cos(angle) * rad,
      z: room.platformOffsetZ + Math.sin(angle) * rad,
      amount,
      age: 0,
    });
  }

  private spawnMegaCola(room: InternalRoom, effRadius = 10, deckX?: number) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, effRadius - 2.4);
    const cx = room.platformOffsetX + (deckX ?? 0);
    room.megaColas.push({
      id: `mc_${room.entitySeq++}`,
      x: cx + Math.cos(angle) * rad,
      z: room.platformOffsetZ + Math.sin(angle) * rad,
      age: 0,
    });
  }

  private spawnBurgerBomb(room: InternalRoom, effRadius = 10, deckX?: number) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(2, effRadius - 2.4);
    const cx = room.platformOffsetX + (deckX ?? 0);
    room.burgerBombs.push({
      id: `bb_${room.entitySeq++}`,
      x: cx + Math.cos(angle) * rad,
      z: room.platformOffsetZ + Math.sin(angle) * rad,
      age: 0,
    });
  }

  private spawnProjectile(
    room: InternalRoom,
    effRadius: number,
    target: InternalPlayer,
    angleOffset: number,
    customOrigin?: { x: number; y: number; z: number },
    maxAliveWeight = GAME_CONSTANTS.START_WEIGHT,
    gapOffset = 0,
  ) {
    const def = pickWeighted(HEALTHY_FOODS);
    const diff = computeDifficultyFactor(room.elapsedTime, 'endless', maxAliveWeight);
    const speed = def.speed * (0.85 + diff * 0.16);

    let sx = 0;
    let sy = 1.1;
    let sz = 0;
    if (customOrigin) {
      sx = customOrigin.x;
      sy = customOrigin.y;
      sz = customOrigin.z;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const dist = effRadius + 9;
      const targetDeckX = room.isDualPlatform ? (target.team === 'red' ? gapOffset : -gapOffset) : 0;
      sx = room.platformOffsetX + targetDeckX + Math.cos(ang) * dist;
      sz = room.platformOffsetZ + Math.sin(ang) * dist;
    }

    const dx = target.x - sx;
    const dz = target.z - sz;
    const baseAngle = Math.atan2(dz, dx) + angleOffset;
    const dirX = Math.cos(baseAngle);
    const dirZ = Math.sin(baseAngle);

    let vy = 0;
    if (def.policy === 'lob') {
      const flightTime = Math.hypot(dx, dz) / speed;
      vy = 0.5 * 14 * Math.min(1.6, flightTime);
    }

    room.projectiles.push({
      id: `pr_${room.entitySeq++}`,
      foodId: def.id,
      def,
      x: sx,
      y: sy,
      z: sz,
      vx: dirX * speed,
      vy,
      vz: dirZ * speed,
      policy: def.policy,
      baseDirX: dirX,
      baseDirZ: dirZ,
      age: 0,
      maxAge: 4.5,
      isBossShot: Boolean(customOrigin),
    });
  }

  private checkMatchCompletion(room: InternalRoom) {
    if (room.phase !== 'playing') return;
    const participants = room.players.filter((p) => !p.spectator);
    const alive = participants.filter((p) => p.alive);

    const bluePlayers = participants.filter((p) => p.team === 'blue');
    const redPlayers = participants.filter((p) => p.team === 'red');
    const blueAlive = bluePlayers.filter((p) => p.alive).length;
    const redAlive = redPlayers.filter((p) => p.alive).length;
    const teamWeights = {
      red: Math.round(
        redPlayers.reduce((s, p) => s + (room.isDualPlatform && !p.alive ? 0 : p.weight), 0),
      ),
      blue: Math.round(
        bluePlayers.reduce((s, p) => s + (room.isDualPlatform && !p.alive ? 0 : p.weight), 0),
      ),
    };

    let ended = false;
    if (room.isDualPlatform) {
      const targetWeight = getTeamTargetWeight(room.teamFormat);
      if (participants.length === 0) {
        ended = true;
      } else if (room.ruleMode === 'target_race') {
        if (teamWeights.blue >= targetWeight || teamWeights.red >= targetWeight || room.timeRemaining <= 0) {
          ended = true;
        }
      } else {
        // 'time' (early wipeout or timer 0) and 'survival' (wipeout or timer 0)
        if ((bluePlayers.length > 0 && blueAlive === 0) || (redPlayers.length > 0 && redAlive === 0)) {
          ended = true;
        } else if (room.timeRemaining <= 0) {
          ended = true;
        }
      }
    } else if (room.mode === 'last_standing') {
      if (participants.length >= 2 && alive.length <= 1) ended = true;
      else if (participants.length < 2 || room.timeRemaining <= 0) ended = true;
    } else {
      if (room.timeRemaining <= 0 || participants.length === 0) ended = true;
    }

    if (!ended) return;

    room.phase = 'results';

    const sorted = [...participants].sort((a, b) => {
      if (room.mode === 'last_standing' || (room.isDualPlatform && room.ruleMode === 'survival')) {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (Math.abs(a.survivalTime - b.survivalTime) > 0.2) return b.survivalTime - a.survivalTime;
      }
      if (Math.round(a.weight) !== Math.round(b.weight)) return b.weight - a.weight;
      return b.score - a.score;
    });

    let winnerTeam: TeamId | null = null;
    if (room.isDualPlatform) {
      if (blueAlive === 0 && redAlive > 0) winnerTeam = 'red';
      else if (redAlive === 0 && blueAlive > 0) winnerTeam = 'blue';
      else if (teamWeights.red > teamWeights.blue) winnerTeam = 'red';
      else if (teamWeights.blue > teamWeights.red) winnerTeam = 'blue';
      else if (redAlive > blueAlive) winnerTeam = 'red';
      else if (blueAlive > redAlive) winnerTeam = 'blue';
    } else if (room.mode === 'team_battle') {
      if (teamWeights.red > teamWeights.blue) winnerTeam = 'red';
      else if (teamWeights.blue > teamWeights.red) winnerTeam = 'blue';
    }

    const winnerId =
      room.mode === 'team_battle' || room.isDualPlatform
        ? null
        : sorted[0]
          ? sorted[0].id
          : null;

    // Assign funny titles
    const maxBurgersId = [...sorted].sort((a, b) => b.burgersEaten - a.burgersEaten || b.junkEaten - a.junkEaten)[0]?.id;
    const maxHitsId = [...sorted].sort((a, b) => b.hitsTaken - a.hitsTaken)[0];
    const minHitsId = [...sorted].sort((a, b) => a.hitsTaken - b.hitsTaken || b.survivalTime - a.survivalTime)[0]?.id;
    const maxWeightId = [...sorted].sort((a, b) => b.maxWeight - a.maxWeight)[0]?.id;

    const standings: OnlineResultPlayer[] = sorted.map((p, index) => {
      const place = index + 1;
      const isWinner =
        room.mode === 'team_battle' || room.isDualPlatform
          ? winnerTeam !== null && p.team === winnerTeam
          : p.id === winnerId;

      let titleKey: OnlineResultPlayer['titleKey'] = 'survivor';
      if (p.id === maxBurgersId && (p.burgersEaten > 0 || p.junkEaten > 0)) titleKey = 'glutton';
      else if (maxHitsId && p.id === maxHitsId.id && maxHitsId.hitsTaken > 0) titleKey = 'broccoli_king';
      else if (p.id === maxWeightId) titleKey = 'heavyweight';
      else if (p.id === minHitsId) titleKey = 'dodger';

      const coinBreakdown = computeMatchCoinBreakdown({
        score: p.score,
        survivalTime: p.survivalTime,
        arenaCoins: p.arenaCoins,
        isOnline: true,
        place,
        victory: isWinner,
        petId: p.petId ?? null,
      });

      p.anim = isWinner ? 'victory' : 'idle';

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
        victoryAnim: p.victoryAnim,
        defeatAnim: p.defeatAnim,
      };
    });

    room.lastResults = {
      mode: room.mode,
      teamFormat: room.isDualPlatform ? room.teamFormat : undefined,
      ruleMode: room.isDualPlatform ? room.ruleMode : undefined,
      winnerId,
      winnerTeam,
      teamWeights,
      standings,
    };
  }
}
