import {
  CALENDAR_EXCLUSIVE_PET_ORDER,
  CHARACTER_ORDER,
  CLAN_CONSTANTS,
  COSMETICS,
  DUAL_PLATFORM_CHASM_HALF_GAP,
  DUAL_PLATFORM_SCALES,
  EMOTES,
  FIGHTER_PASSIVES,
  GAME_CONSTANTS,
  LEAGUES,
  LOGIN_CALENDAR_REWARDS,
  LOOT_CASES,
  MAP_ORDER,
  MAPS,
  PET_ORDER,
  PETS,
  SKIN_ABILITIES,
  SKINS,
  TEAM_FORMAT_TEAM_SIZE,
  TEAM_TARGET_WEIGHT_PER_PLAYER,
  TRAILS,
  WHEEL_SECTORS,
} from './data.ts';
import type {
  CaseId,
  CaseOddsBreakdown,
  CaseOddsEntry,
  CaseOpenOutcome,
  CharacterId,
  CoinBreakdown,
  CosmeticDef,
  CosmeticId,
  EmoteAnimId,
  GameMode,
  Keybindings,
  Language,
  LeagueDef,
  LeagueId,
  LeaguePromotionInfo,
  MapDifficulty,
  MapId,
  OnlineVoteOption,
  PassiveModifiers,
  PetBuffModifiers,
  PetId,
  PlayerDerivedStats,
  Rarity,
  SaveData,
  SkinAbilityDef,
  SkinDef,
  SkinSortMode,
  TeamFormat,
  TrailId,
  WheelSpinOutcome,
} from './types.ts';

/**
 * Player weight can now grow infinitely above 0 (no 350kg ceiling!).
 */
export function clampWeight(weight: number): number {
  return Math.max(0, weight);
}

/**
 * Applies discrete calorie/weight burn during walk/dash/sprint while keeping
 * weight strictly above lethal MIN_WEIGHT (40 kg -> floor 41 kg).
 */
export function applyMovementWeightLoss(
  currentWeight: number,
  lossKg: number,
  safeMinWeight = GAME_CONSTANTS.MOVEMENT_SAFE_MIN_WEIGHT,
): { nextWeight: number; delta: number } {
  if (lossKg <= 0 || currentWeight <= safeMinWeight) {
    return { nextWeight: currentWeight, delta: 0 };
  }
  const nextWeight = Math.max(safeMinWeight, currentWeight - lossKg);
  return { nextWeight, delta: currentWeight - nextWeight };
}

/**
 * Enforces strict cooldown between any character quips during a match.
 */
export function canTriggerQuip(
  elapsedSec: number,
  lastQuipElapsedSec: number,
  cooldownSec = GAME_CONSTANTS.QUIP_COOLDOWN_SEC,
): boolean {
  if (lastQuipElapsedSec < 0) return true;
  return elapsedSec - lastQuipElapsedSec >= cooldownSec;
}

const NEUTRAL_PASSIVES: PassiveModifiers = {
  moveSpeedMult: 1,
  jumpForceMult: 1,
  knockbackTakenMult: 1,
  shockwavePushMult: 1,
  passiveMagnetRadius: 0,
  rareFoodBonusMult: 1,
  autoShieldCooldownSec: 0,
};

export function getFighterPassives(characterId?: CharacterId): PassiveModifiers {
  if (!characterId || !FIGHTER_PASSIVES[characterId]) {
    return NEUTRAL_PASSIVES;
  }
  return FIGHTER_PASSIVES[characterId];
}

export function getEffectiveFighterPassives(
  characterId?: CharacterId,
  passiveUnlocked = true,
): PassiveModifiers {
  if (!passiveUnlocked) return NEUTRAL_PASSIVES;
  return getFighterPassives(characterId);
}

export function getSkinAbilityDef(skinId?: string | null): SkinAbilityDef | null {
  if (!skinId) return null;
  const skin = SKINS.find((s) => s.id === skinId);
  if (!skin?.abilityId) return null;
  return SKIN_ABILITIES[skin.abilityId] ?? null;
}

export function rollAlienSlimeMultiplier(rng: () => number = Math.random): 1.5 | 2 | 5 | 10 {
  const r = rng();
  if (r < 0.70) return 1.5;
  if (r < 0.95) return 2;
  if (r < 0.999) return 5;
  return 10;
}

export function rollDemonBatsMultiplier(rng: () => number = Math.random): 2 | 5 {
  const r = rng();
  if (r < 0.95) return 2;
  return 5;
}

export interface MapDifficultyModifiers {
  difficulty: MapDifficulty;
  coinMultiplier: number;
  veggieSpeedMult: number;
  eventMinSec: number;
  eventMaxSec: number;
  extraVeggieChance: number;
}

export const MAP_DIFFICULTY_MODIFIERS: Record<MapDifficulty, MapDifficultyModifiers> = {
  easy: {
    difficulty: 'easy',
    coinMultiplier: 1.0,
    veggieSpeedMult: 1.0,
    eventMinSec: 42,
    eventMaxSec: 48,
    extraVeggieChance: 0,
  },
  medium: {
    difficulty: 'medium',
    coinMultiplier: 1.25,
    veggieSpeedMult: 1.25,
    eventMinSec: 27,
    eventMaxSec: 33,
    extraVeggieChance: 0.12,
  },
  hard: {
    difficulty: 'hard',
    coinMultiplier: 1.5,
    veggieSpeedMult: 1.55,
    eventMinSec: 18,
    eventMaxSec: 20,
    extraVeggieChance: 0.35,
  },
};

export function getMapDifficultyModifiers(mapId?: MapId): MapDifficultyModifiers {
  const difficulty: MapDifficulty = mapId && MAPS[mapId] ? MAPS[mapId].difficulty : 'easy';
  return MAP_DIFFICULTY_MODIFIERS[difficulty];
}

const NEUTRAL_PET_BUFFS: PetBuffModifiers = {
  fastFoodWeightMult: 1,
  bonusStartWeightKg: 0,
  weightLossMult: 1,
  rareGoldenFoodWeightMult: 1,
  coinMult: 1,
  scoreMult: 1,
};

export function getPetGameplayBuffs(petId?: PetId | null): PetBuffModifiers {
  if (!petId) return NEUTRAL_PET_BUFFS;
  const def = PETS.find((p) => p.id === petId);
  if (!def?.buff) return NEUTRAL_PET_BUFFS;
  return {
    fastFoodWeightMult: def.buff.fastFoodWeightMult ?? 1,
    bonusStartWeightKg: def.buff.bonusStartWeightKg ?? 0,
    weightLossMult: def.buff.weightLossMult ?? 1,
    rareGoldenFoodWeightMult: def.buff.rareGoldenFoodWeightMult ?? 1,
    coinMult: def.buff.coinMult ?? 1,
    scoreMult: def.buff.scoreMult ?? 1,
  };
}

const RARITY_SORT_ORDER: Record<Rarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
  exotic: 4,
};

export function sortSkinsByMode(
  skins: readonly SkinDef[],
  mode: SkinSortMode,
  getSkinName: (skin: SkinDef) => string,
  locale = 'ru',
): SkinDef[] {
  const copy = [...skins];
  if (mode === 'fighter') {
    copy.sort((a, b) => {
      const charDiff =
        CHARACTER_ORDER.indexOf(a.characterId) - CHARACTER_ORDER.indexOf(b.characterId);
      if (charDiff !== 0) return charDiff;
      const rarDiff = RARITY_SORT_ORDER[a.rarity] - RARITY_SORT_ORDER[b.rarity];
      if (rarDiff !== 0) return rarDiff;
      return a.price - b.price;
    });
  } else if (mode === 'rarity') {
    copy.sort((a, b) => {
      const rarDiff = RARITY_SORT_ORDER[a.rarity] - RARITY_SORT_ORDER[b.rarity];
      if (rarDiff !== 0) return rarDiff;
      const charDiff =
        CHARACTER_ORDER.indexOf(a.characterId) - CHARACTER_ORDER.indexOf(b.characterId);
      if (charDiff !== 0) return charDiff;
      return a.price - b.price;
    });
  } else {
    copy.sort((a, b) => getSkinName(a).localeCompare(getSkinName(b), locale));
  }
  return copy;
}

/**
 * Computes player movement, jump, knockback resistance, score multiplier,
 * and visual body morph scales from current weight (kg).
 * Visual belly/limb/cheek sizes stop growing at 400 kg (VISUAL_MAX_WEIGHT),
 * while numeric weight, points per kg, and resistance keep scaling smoothly.
 */
export function computePlayerStats(
  weight: number,
  characterId?: CharacterId,
  passiveUnlocked = true,
): PlayerDerivedStats {
  const passives = getEffectiveFighterPassives(characterId, passiveUnlocked);
  const effectiveWeight = Math.max(0, weight);
  const visualWeight = Math.min(GAME_CONSTANTS.VISUAL_MAX_WEIGHT, effectiveWeight);

  // Physics normalized (capped smoothly so player stays playable at 500–2000+ kg)
  const physNorm = Math.max(0, Math.min(2.2, (effectiveWeight - 40) / 100));
  const moveSpeed = Math.max(4.1, 9.8 - physNorm * 2.55) * passives.moveSpeedMult;
  const jumpForce = Math.max(7.9, 12.6 - physNorm * 2.1) * passives.jumpForceMult;
  const knockbackResist = 0.72 + Math.min(4.0, (effectiveWeight - 40) / 145) * 0.68;
  const pointsPerKg = Math.round(10 + Math.max(0, (effectiveWeight - 40) / 100) * 22);

  // Visual morphs cap at 400 kg (visualNormalized <= 3.6)
  const visualNorm = Math.max(0, (visualWeight - 40) / 100);
  const bellyScale = 0.78 + visualNorm * 0.62; // ~0.90 at 60kg, ~1.40 at 140kg, capped ~3.01 at 400kg
  const limbScale = 0.85 + Math.min(1.8, visualNorm * 0.36);
  const cheekScale = 0.82 + Math.min(1.6, visualNorm * 0.38);

  return {
    moveSpeed,
    jumpForce,
    knockbackResist,
    pointsPerKg,
    bellyScale,
    limbScale,
    cheekScale,
  };
}

export function computeKnockbackImpulse(
  baseKnockback: number,
  weight: number,
  characterId?: CharacterId,
  passiveUnlocked = true,
): number {
  const stats = computePlayerStats(weight, characterId, passiveUnlocked);
  const passives = getEffectiveFighterPassives(characterId, passiveUnlocked);
  return (baseKnockback / stats.knockbackResist) * passives.knockbackTakenMult;
}

export function computeComboMultiplier(comboCount: number): number {
  if (comboCount <= 1) return 1;
  return Math.min(5, 1 + Math.floor((comboCount - 1) / 2) * 0.5);
}

export function computeJunkReward(
  basePoints: number,
  weight: number,
  comboCount: number,
  doublePointsActive: boolean,
  petScoreMult = 1,
): number {
  const stats = computePlayerStats(weight);
  const mult =
    computeComboMultiplier(comboCount) *
    (doublePointsActive ? 2 : 1) *
    Math.max(0.1, petScoreMult);
  return Math.round((basePoints + stats.pointsPerKg * 2) * mult);
}

export function getWinStreakMultiplier(winStreak: number): number {
  if (winStreak >= 3) return 1.4;
  if (winStreak >= 2) return 1.2;
  return 1.0;
}

export function computeMatchCoinBreakdown(params: {
  score: number;
  survivalTime: number;
  arenaCoins?: number;
  isOnline?: boolean;
  place?: number;
  victory?: boolean;
  winStreak?: number;
  coinBooster20?: boolean;
  mapId?: MapId;
  petId?: PetId | null;
}): CoinBreakdown {
  const baseCoins = 35;
  const scoreCoins = Math.floor(Math.max(0, params.score) / 15);
  const survivalCoins = Math.floor(Math.max(0, params.survivalTime) / 10) * 2;
  const placementCoins = params.isOnline
    ? params.place === 1
      ? 150
      : params.place === 2
        ? 80
        : params.place === 3
          ? 40
          : 0
    : params.victory
      ? 50
      : 0;
  const arenaCoins = Math.max(0, Math.round(params.arenaCoins ?? 0));
  const streakMultiplier = getWinStreakMultiplier(params.winStreak ?? 0);
  const subtotal = baseCoins + scoreCoins + survivalCoins + placementCoins;
  const streakBonusCoins = Math.round(subtotal * (streakMultiplier - 1));
  const preBoosterTotal = subtotal + streakBonusCoins + arenaCoins;
  const boosterBonusCoins = params.coinBooster20 ? Math.round(preBoosterTotal * 0.2) : 0;
  const preMapTotal = preBoosterTotal + boosterBonusCoins;
  const mapDifficultyMultiplier = params.mapId
    ? getMapDifficultyModifiers(params.mapId).coinMultiplier
    : 1.0;
  const prePetTotal = Math.round(preMapTotal * mapDifficultyMultiplier);
  const mapDifficultyBonusCoins = Math.max(0, prePetTotal - preMapTotal);
  const petCoinMultiplier = getPetGameplayBuffs(params.petId).coinMult;
  const totalCoins = Math.round(prePetTotal * petCoinMultiplier);
  const petBonusCoins = Math.max(0, totalCoins - prePetTotal);

  return {
    baseCoins,
    scoreCoins,
    survivalCoins,
    placementCoins,
    arenaCoins,
    streakMultiplier,
    streakBonusCoins,
    boosterBonusCoins,
    mapDifficultyMultiplier,
    mapDifficultyBonusCoins,
    petCoinMultiplier,
    petBonusCoins,
    totalCoins,
  };
}

/**
 * Dynamic difficulty increases with both elapsed survival time AND player weight.
 * At default 60kg, preserves classic smooth ramp; at 200-500+ kg, obstacles get noticeably denser and faster.
 */
export function computeDifficultyFactor(
  elapsedSeconds: number,
  mode: GameMode,
  weight = GAME_CONSTANTS.START_WEIGHT,
): number {
  const modeMult = mode === 'special' ? 1.12 : 1.0;
  const ramp =
    elapsedSeconds < 12
      ? 0.65 + (elapsedSeconds / 12) * 0.35
      : 1 + (elapsedSeconds - 12) / 38;
  const extraWeight = Math.max(0, weight - 80);
  const weightBoost = 1 + Math.min(1.6, extraWeight / 260);
  return Math.min(4.8, ramp * modeMult * weightBoost);
}

export function computeEffectivePlatformRadius(
  mapId: MapId,
  elapsedSeconds: number,
): number {
  const map = MAPS[mapId];
  if (map.mechanic !== 'shrinking') return map.baseRadius;
  const shrink = Math.min(map.baseRadius * 0.45, Math.max(0, elapsedSeconds - 10) * 0.065);
  return Math.max(5.8, map.baseRadius - shrink);
}

/**
 * Dynamic boss spawn interval:
 * First boss arrives at 100s; with each minute of survival, the interval
 * gradually shortens down to 45s. High weight (>100kg) further accelerates boss spawns down to 28s.
 */
export function computeBossSpawnInterval(
  elapsedSeconds: number,
  weight = GAME_CONSTANTS.START_WEIGHT,
): number {
  const minutesSurvived = Math.max(0, elapsedSeconds) / 60;
  const baseInterval = Math.round(GAME_CONSTANTS.BOSS_FIRST_INTERVAL - minutesSurvived * 15);
  const clampedBase = Math.max(
    GAME_CONSTANTS.BOSS_MIN_INTERVAL,
    Math.min(GAME_CONSTANTS.BOSS_FIRST_INTERVAL, baseInterval),
  );
  if (weight <= 100) {
    return clampedBase;
  }
  const weightPenalty = Math.min(17, Math.floor((weight - 100) / 28));
  return Math.max(28, clampedBase - weightPenalty);
}

/**
 * Debuffs trigger every 35–50s normally, and down to ~22–34s at high weight.
 */
export function computeDebuffInterval(
  weight: number,
  randomValue = Math.random(),
): number {
  const extraWeight = Math.max(0, weight - 80);
  const reduction = Math.min(14, extraWeight / 25);
  const minSec = Math.max(20, GAME_CONSTANTS.DEBUFF_MIN_INTERVAL_SEC - reduction);
  const maxSec = Math.max(28, GAME_CONSTANTS.DEBUFF_MAX_INTERVAL_SEC - reduction);
  return minSec + Math.max(0, Math.min(1, randomValue)) * (maxSec - minSec);
}

export function computeMapEventInterval(randomValue = Math.random(), mapId?: MapId): number {
  const clamped = Math.max(0, Math.min(1, randomValue));
  if (mapId) {
    const mods = getMapDifficultyModifiers(mapId);
    return mods.eventMinSec + clamped * (mods.eventMaxSec - mods.eventMinSec);
  }
  return (
    GAME_CONSTANTS.MAP_EVENT_MIN_INTERVAL_SEC +
    clamped * (GAME_CONSTANTS.MAP_EVENT_MAX_INTERVAL_SEC - GAME_CONSTANTS.MAP_EVENT_MIN_INTERVAL_SEC)
  );
}

/**
 * Computes non-lethal radial knockback velocity when a boss spawn shockwave passes through a player.
 */
export function computeShockwavePush(
  playerX: number,
  playerZ: number,
  originX: number,
  originZ: number,
  weight: number,
  characterId?: CharacterId,
  passiveUnlocked = true,
): { vx: number; vz: number; vy: number } {
  const dx = playerX - originX;
  const dz = playerZ - originZ;
  const dist = Math.hypot(dx, dz);
  const nx = dist > 0.01 ? dx / dist : 0;
  const nz = dist > 0.01 ? dz / dist : 1;
  const stats = computePlayerStats(weight, characterId, passiveUnlocked);
  const passives = getEffectiveFighterPassives(characterId, passiveUnlocked);
  const speed = (6.8 / Math.sqrt(stats.knockbackResist)) * passives.shockwavePushMult;
  return {
    vx: nx * speed,
    vz: nz * speed,
    vy: 2.8 * passives.shockwavePushMult,
  };
}

/**
 * Computes multiplayer Belly Bump impulse between two fighters A and B.
 * Heavier fighters push lighter fighters farther; Lesik takes 35% less knockback.
 */
export function computeBellyBumpImpulse(params: {
  weightA: number;
  weightB: number;
  xA: number;
  zA: number;
  xB: number;
  zB: number;
  charA?: CharacterId;
  charB?: CharacterId;
  passAUnlocked?: boolean;
  passBUnlocked?: boolean;
  dashingA?: boolean;
  dashingB?: boolean;
}): {
  nx: number;
  nz: number;
  impulseOnA: number;
  impulseOnB: number;
} {
  const dx = params.xB - params.xA;
  const dz = params.zB - params.zA;
  const dist = Math.hypot(dx, dz);
  const nx = dist > 0.001 ? dx / dist : 1;
  const nz = dist > 0.001 ? dz / dist : 0;

  const effWeightA = Math.max(40, params.weightA) * (params.dashingA ? 1.45 : 1);
  const effWeightB = Math.max(40, params.weightB) * (params.dashingB ? 1.45 : 1);

  const ratioOnA = Math.max(0.55, Math.min(2.2, effWeightB / effWeightA));
  const ratioOnB = Math.max(0.55, Math.min(2.2, effWeightA / effWeightB));

  const passA = getEffectiveFighterPassives(params.charA, params.passAUnlocked ?? true);
  const passB = getEffectiveFighterPassives(params.charB, params.passBUnlocked ?? true);

  const baseImpulse = 8.6 + (params.dashingA || params.dashingB ? 3.2 : 0);

  return {
    nx,
    nz,
    impulseOnA: baseImpulse * ratioOnA * passA.knockbackTakenMult,
    impulseOnB: baseImpulse * ratioOnB * passB.knockbackTakenMult,
  };
}

export function checkModeOutcome(params: {
  mode: GameMode;
  weight: number;
  elapsedTime: number;
  fellOff: boolean;
  specialCompleted?: boolean;
  specialFailed?: boolean;
}): {
  ended: boolean;
  victory: boolean;
  reason: 'target_reached' | 'too_thin' | 'fell_off' | 'time_up' | 'special_complete' | 'special_failed' | null;
} {
  const { mode, weight, fellOff, specialCompleted, specialFailed } = params;
  if (fellOff) {
    return { ended: true, victory: false, reason: 'fell_off' };
  }
  if (weight <= GAME_CONSTANTS.MIN_WEIGHT) {
    return { ended: true, victory: false, reason: 'too_thin' };
  }
  if (mode === 'special') {
    if (specialCompleted) {
      return { ended: true, victory: true, reason: 'special_complete' };
    }
    if (specialFailed) {
      return { ended: true, victory: false, reason: 'special_failed' };
    }
  }
  return { ended: false, victory: false, reason: null };
}

/**
 * Balanced veggie/fruit poison chain multiplier capped at x2.5:
 * Hit 1 -> x1.0; Hit 2 -> x1.375; Hit 3 -> x1.75; Hit 4 -> x2.125; Hit 5+ -> x2.5 (max).
 */
export function computeVeggieChainMultiplier(hitCount: number): number {
  const count = Math.max(1, Math.floor(hitCount));
  return Math.min(2.5, 1 + (count - 1) * 0.375);
}

/**
 * Rebalanced veggie/fruit poison chain damage:
 * Moderate base weight loss (2..5 kg, watermelon 8 kg) scaled up to x2.5 max.
 * Watermelon damage is capped at 18 kg even at maximum chain.
 */
export function computeVeggieComboDamage(
  hitCount: number,
  baseDamage: number = GAME_CONSTANTS.VEGGIE_POISON_BASE_DAMAGE,
): number {
  const mult = computeVeggieChainMultiplier(hitCount);
  const raw = Math.round(Math.max(1, baseDamage) * mult);
  if (baseDamage >= 8) {
    return Math.min(18, raw);
  }
  return Math.min(Math.round(Math.max(1, baseDamage) * 2.5), raw);
}

/**
 * Allowed Online team formats based on current lobby party size (1..4).
 */
export function getAllowedOnlineFormats(partySize: number): TeamFormat[] {
  if (partySize <= 1) return ['1v1', '2v2', '3v3', '4v4'];
  if (partySize === 2) return ['2v2', '3v3', '4v4'];
  if (partySize === 3) return ['3v3', '4v4'];
  return ['4v4'];
}

export function isOnlineFormatAllowed(format: TeamFormat, partySize: number): boolean {
  return getAllowedOnlineFormats(partySize).includes(format);
}

export function getTeamTargetWeight(format: TeamFormat): number {
  const teamSize = TEAM_FORMAT_TEAM_SIZE[format] ?? 1;
  return TEAM_TARGET_WEIGHT_PER_PLAYER * teamSize;
}

export function getDualPlatformScale(format: TeamFormat): number {
  return DUAL_PLATFORM_SCALES[format] ?? 1.0;
}

export function getDualPlatformGapOffset(baseRadius: number, format: TeamFormat): number {
  return baseRadius * getDualPlatformScale(format) + DUAL_PLATFORM_CHASM_HALF_GAP;
}

export function resolveVoteOutcome(
  votes: Record<string, string>,
  options: OnlineVoteOption[],
  rng: () => number = Math.random,
): OnlineVoteOption {
  const counts = new Map<string, number>();
  for (const opt of options) counts.set(opt.id, 0);
  for (const chosenId of Object.values(votes)) {
    if (counts.has(chosenId)) {
      counts.set(chosenId, (counts.get(chosenId) ?? 0) + 1);
    }
  }
  let maxVotes = -1;
  let tied: OnlineVoteOption[] = [];
  for (const opt of options) {
    const c = counts.get(opt.id) ?? 0;
    if (c > maxVotes) {
      maxVotes = c;
      tied = [opt];
    } else if (c === maxVotes) {
      tied.push(opt);
    }
  }
  const pool = tied.length > 0 ? tied : options;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx];
}

export function getWeightTierKey(
  maxWeight: number,
): 'tiny' | 'light' | 'chubby' | 'heavy' | 'legend' {
  if (maxWeight < 65) return 'tiny';
  if (maxWeight < 95) return 'light';
  if (maxWeight < 130) return 'chubby';
  if (maxWeight < 175) return 'heavy';
  return 'legend';
}

export function buySkinInSave(save: SaveData, skinId: string): { ok: boolean; save: SaveData } {
  const skin = SKINS.find((s) => s.id === skinId);
  if (!skin) return { ok: false, save };
  if (save.unlockedSkins.includes(skinId)) {
    return {
      ok: true,
      save: {
        ...save,
        selectedCharacter: skin.characterId,
        selectedSkins: { ...save.selectedSkins, [skin.characterId]: skinId },
      },
    };
  }
  if (save.coins < skin.price) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - skin.price,
      unlockedSkins: [...save.unlockedSkins, skinId],
      selectedCharacter: skin.characterId,
      selectedSkins: { ...save.selectedSkins, [skin.characterId]: skinId },
    },
  };
}

export function buyMapInSave(save: SaveData, mapId: MapId): { ok: boolean; save: SaveData } {
  const map = MAPS[mapId];
  if (!map) return { ok: false, save };
  if (save.unlockedMaps.includes(mapId)) {
    return { ok: true, save: { ...save, selectedMap: mapId } };
  }
  if (save.coins < map.price) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - map.price,
      unlockedMaps: [...save.unlockedMaps, mapId],
      selectedMap: mapId,
    },
  };
}

export function buyTrailInSave(save: SaveData, trailId: TrailId): { ok: boolean; save: SaveData } {
  const trail = TRAILS.find((t) => t.id === trailId);
  if (!trail) return { ok: false, save };
  if (save.unlockedTrails.includes(trailId)) {
    return { ok: true, save: { ...save, selectedTrail: trailId } };
  }
  if (trail.leagueExclusive) return { ok: false, save };
  if (save.coins < trail.price) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - trail.price,
      unlockedTrails: [...save.unlockedTrails, trailId],
      selectedTrail: trailId,
    },
  };
}

export function buyEmoteInSave(save: SaveData, emoteId: EmoteAnimId): { ok: boolean; save: SaveData } {
  const emote = EMOTES.find((e) => e.id === emoteId);
  if (!emote) return { ok: false, save };
  const ownedList = save.unlockedEmotes ?? ['wave', 'flip', 'breakdance'];
  if (ownedList.includes(emoteId)) {
    return { ok: true, save };
  }
  if (save.coins < emote.price) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - emote.price,
      unlockedEmotes: [...ownedList, emoteId],
    },
  };
}

export function getCharacterWins(save: SaveData, characterId: CharacterId): number {
  return Math.max(0, save.stats?.winsByCharacter?.[characterId] ?? 0);
}

export function isPassiveUnlockedInSave(save: SaveData, characterId: CharacterId): boolean {
  return Array.isArray(save.unlockedPassives) && save.unlockedPassives.includes(characterId);
}

export function canBuyPassiveInSave(save: SaveData, characterId: CharacterId): boolean {
  if (isPassiveUnlockedInSave(save, characterId)) return false;
  return (
    getCharacterWins(save, characterId) >= GAME_CONSTANTS.PASSIVE_UNLOCK_WINS &&
    save.coins >= GAME_CONSTANTS.PASSIVE_UNLOCK_PRICE
  );
}

export function buyFighterPassiveInSave(
  save: SaveData,
  characterId: CharacterId,
): { ok: boolean; save: SaveData } {
  if (isPassiveUnlockedInSave(save, characterId)) {
    return { ok: true, save };
  }
  if (getCharacterWins(save, characterId) < GAME_CONSTANTS.PASSIVE_UNLOCK_WINS) {
    return { ok: false, save };
  }
  if (save.coins < GAME_CONSTANTS.PASSIVE_UNLOCK_PRICE) {
    return { ok: false, save };
  }
  const existing = Array.isArray(save.unlockedPassives) ? save.unlockedPassives : [];
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - GAME_CONSTANTS.PASSIVE_UNLOCK_PRICE,
      unlockedPassives: [...existing, characterId],
    },
  };
}

export function getCosmeticQuestProgress(save: SaveData, def: CosmeticDef): number {
  const stats = save.stats;
  switch (def.questMetric) {
    case 'max_weight':
      return stats.maxWeightEver ?? 60;
    case 'wave_jumps':
      return stats.waveJumps ?? 0;
    case 'online_wins':
      return stats.onlineWins ?? 0;
    case 'survival_time':
      return stats.bestSurvivalTime ?? 0;
    case 'special_challenges':
      return stats.specialChallengesCompleted ?? 0;
    case 'beach_weight':
      return stats.beachMaxWeight ?? 0;
  }
}

export function evaluateCosmeticUnlocks(save: SaveData): {
  unlockedCosmetics: CosmeticId[];
  newlyUnlocked: CosmeticId[];
} {
  const current = new Set<CosmeticId>(save.unlockedCosmetics ?? []);
  const newlyUnlocked: CosmeticId[] = [];
  for (const cos of COSMETICS) {
    if (current.has(cos.id)) continue;
    if (getCosmeticQuestProgress(save, cos) >= cos.questTarget) {
      current.add(cos.id);
      newlyUnlocked.push(cos.id);
    }
  }
  return {
    unlockedCosmetics: Array.from(current),
    newlyUnlocked,
  };
}

export function toggleEquipCosmeticInSave(
  save: SaveData,
  cosmeticId: CosmeticId,
): { ok: boolean; save: SaveData } {
  const def = COSMETICS.find((c) => c.id === cosmeticId);
  if (!def) return { ok: false, save };
  if (!(save.unlockedCosmetics ?? []).includes(cosmeticId)) {
    return { ok: false, save };
  }
  const prevEquipped = save.equippedCosmetics ?? {};
  const isAlreadyEquipped = prevEquipped[def.slot] === cosmeticId;
  return {
    ok: true,
    save: {
      ...save,
      equippedCosmetics: {
        ...prevEquipped,
        [def.slot]: isAlreadyEquipped ? null : cosmeticId,
      },
    },
  };
}

export function buyPetInSave(save: SaveData, petId: PetId): { ok: boolean; save: SaveData } {
  const pet = PETS.find((p) => p.id === petId);
  if (!pet) return { ok: false, save };
  const owned = save.unlockedPets ?? [];
  if (owned.includes(petId)) {
    return {
      ok: true,
      save: {
        ...save,
        selectedPet: save.selectedPet === petId ? null : petId,
      },
    };
  }
  if (pet.calendarOnly || pet.indexExclusive) {
    return { ok: false, save };
  }
  if (save.coins < pet.price) {
    return { ok: false, save };
  }
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - pet.price,
      unlockedPets: [...owned, petId],
      selectedPet: petId,
    },
  };
}

export function toggleEquipPetInSave(save: SaveData, petId: PetId | null): { ok: boolean; save: SaveData } {
  if (petId === null) {
    return { ok: true, save: { ...save, selectedPet: null } };
  }
  const owned = save.unlockedPets ?? [];
  if (!owned.includes(petId)) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      selectedPet: save.selectedPet === petId ? null : petId,
    },
  };
}

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isSpecialChallengeLockedForToday(
  save: Pick<SaveData, 'specialChallengeCompletedDate'>,
  todayStr = getLocalDateKey(),
): boolean {
  return save.specialChallengeCompletedDate === todayStr;
}

export function getMsUntilLocalMidnight(nowMs = Date.now()): number {
  const now = new Date(nowMs);
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, nextMidnight.getTime() - nowMs);
}

export function formatHoursMinutesUntilReset(nowMs = Date.now()): {
  hours: number;
  minutes: number;
} {
  const totalMin = Math.max(1, Math.ceil(getMsUntilLocalMidnight(nowMs) / 60_000));
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  return { hours, minutes };
}

type LegacyCalendarSaveFields = {
  loginStreak?: number;
  lastLoginClaimDate?: string;
  weeklyPetRotationIndex?: number;
  claimedWeeklyPets?: unknown[];
};

export function getNextDay7CalendarPet(
  save?: (Pick<SaveData, 'unlockedPets'> & LegacyCalendarSaveFields) | null,
): PetId | null {
  const owned = Array.isArray(save?.unlockedPets) ? save.unlockedPets : [];
  const legacyClaimed = Array.isArray(save?.claimedWeeklyPets)
    ? save.claimedWeeklyPets.filter((id): id is PetId => typeof id === 'string')
    : [];
  const ownedOrLegacy = new Set<string>([...owned, ...legacyClaimed]);
  const rotationRaw =
    typeof save?.weeklyPetRotationIndex === 'number' && Number.isFinite(save.weeklyPetRotationIndex)
      ? Math.max(0, Math.floor(save.weeklyPetRotationIndex))
      : 0;
  for (let offset = 0; offset < CALENDAR_EXCLUSIVE_PET_ORDER.length; offset++) {
    const id = CALENDAR_EXCLUSIVE_PET_ORDER[(rotationRaw + offset) % CALENDAR_EXCLUSIVE_PET_ORDER.length];
    if (!ownedOrLegacy.has(id)) return id;
  }
  return null;
}

export function getNormalizedCalendarState(
  save?: (Partial<SaveData> & LegacyCalendarSaveFields) | null,
  todayStr = getLocalDateKey(),
): {
  currentDay: number;
  claimedDays: number[];
  lastClaimDate: string;
  canClaimToday: boolean;
  nextClaimDay: number;
} {
  const raw = save?.loginCalendar ?? { currentDay: 0, claimedDays: [], lastClaimDate: '' };
  let claimed = Array.isArray(raw?.claimedDays)
    ? raw.claimedDays.filter((d): d is number => typeof d === 'number' && Number.isFinite(d) && d >= 1 && d <= 7)
    : [];
  if (claimed.length === 0 && typeof save?.loginStreak === 'number' && save.loginStreak > 0) {
    const streakCount = Math.min(7, Math.max(0, Math.floor(save.loginStreak)));
    claimed = Array.from({ length: streakCount }, (_, i) => i + 1);
  }
  const lastClaimDate =
    typeof raw?.lastClaimDate === 'string' && raw.lastClaimDate.length > 0
      ? raw.lastClaimDate
      : typeof save?.lastLoginClaimDate === 'string'
        ? save.lastLoginClaimDate
        : '';
  const alreadyClaimedToday = lastClaimDate === todayStr;

  if (claimed.length >= 7 && !alreadyClaimedToday) {
    return {
      currentDay: 0,
      claimedDays: [],
      lastClaimDate,
      canClaimToday: true,
      nextClaimDay: 1,
    };
  }

  const nextClaimDay = Math.min(7, claimed.length + 1);
  return {
    currentDay: claimed.length,
    claimedDays: claimed,
    lastClaimDate,
    canClaimToday: !alreadyClaimedToday && claimed.length < 7,
    nextClaimDay,
  };
}

export function claimLoginCalendarInSave(
  save: SaveData,
  todayStr = getLocalDateKey(),
): {
  ok: boolean;
  dayClaimed: number;
  coinsAwarded: number;
  petUnlocked: PetId | null;
  save: SaveData;
} {
  const state = getNormalizedCalendarState(save, todayStr);
  if (!state.canClaimToday) {
    return {
      ok: false,
      dayClaimed: 0,
      coinsAwarded: 0,
      petUnlocked: null,
      save,
    };
  }

  const reward = LOGIN_CALENDAR_REWARDS.find((r) => r.day === state.nextClaimDay) ?? LOGIN_CALENDAR_REWARDS[0];
  const ownedPets = Array.isArray(save?.unlockedPets) ? save.unlockedPets : [];
  let petUnlocked: PetId | null = null;
  let coinsAwarded = reward.coins;
  const nextPets = [...ownedPets];
  let nextSelectedPet = save?.selectedPet ?? null;

  if (state.nextClaimDay === 7) {
    const rotatingPet = getNextDay7CalendarPet(save);
    if (rotatingPet) {
      petUnlocked = rotatingPet;
      if (!nextPets.includes(rotatingPet)) {
        nextPets.push(rotatingPet);
      }
      nextSelectedPet = rotatingPet;
      coinsAwarded = 0; // Exclusive Day-7 pet unlocked; bonus coins awarded once all 4 are owned
    } else {
      coinsAwarded = reward.coins;
    }
  }

  const nextClaimedDays = [...state.claimedDays, state.nextClaimDay];

  return {
    ok: true,
    dayClaimed: state.nextClaimDay,
    coinsAwarded,
    petUnlocked,
    save: {
      ...save,
      coins: (Number.isFinite(save.coins) ? save.coins : 0) + coinsAwarded,
      unlockedPets: nextPets,
      selectedPet: nextSelectedPet,
      loginCalendar: {
        currentDay: nextClaimedDays.length,
        claimedDays: nextClaimedDays,
        lastClaimDate: todayStr,
      },
    },
  };
}

export function getCharacterIndexProgress(
  save: Pick<SaveData, 'unlockedSkins' | 'claimedIndexCharacters'>,
  characterId: CharacterId,
): {
  skins: SkinDef[];
  ownedCount: number;
  totalCount: number;
  isComplete: boolean;
  rewardClaimed: boolean;
} {
  const ownedSet = new Set(Array.isArray(save?.unlockedSkins) ? save.unlockedSkins : []);
  const skins = SKINS.filter((s) => s.characterId === characterId);
  const ownedCount = skins.filter((s) => ownedSet.has(s.id)).length;
  const totalCount = skins.length;
  const claimedList = Array.isArray(save?.claimedIndexCharacters)
    ? save.claimedIndexCharacters
    : [];
  return {
    skins,
    ownedCount,
    totalCount,
    isComplete: totalCount > 0 && ownedCount >= totalCount,
    rewardClaimed: claimedList.includes(characterId),
  };
}

export function getFullIndexProgress(
  save: Pick<SaveData, 'unlockedSkins' | 'unlockedPets' | 'claimedIndexMasterPet'>,
): {
  ownedCount: number;
  totalCount: number;
  isComplete: boolean;
  masterPetClaimed: boolean;
  masterPetOwned: boolean;
} {
  const ownedSet = new Set(Array.isArray(save?.unlockedSkins) ? save.unlockedSkins : []);
  const totalCount = SKINS.length;
  const ownedCount = SKINS.filter((s) => ownedSet.has(s.id)).length;
  const ownedPets = Array.isArray(save?.unlockedPets) ? save.unlockedPets : [];
  const masterPetOwned = ownedPets.includes('pet_disco_ball');
  return {
    ownedCount,
    totalCount,
    isComplete: totalCount > 0 && ownedCount >= totalCount,
    masterPetClaimed: Boolean(save?.claimedIndexMasterPet) || masterPetOwned,
    masterPetOwned,
  };
}

export function claimCharacterIndexRewardInSave(
  save: SaveData,
  characterId: CharacterId,
): { ok: boolean; coinsAwarded: number; save: SaveData } {
  const progress = getCharacterIndexProgress(save, characterId);
  if (!progress.isComplete || progress.rewardClaimed) {
    return { ok: false, coinsAwarded: 0, save };
  }
  const coinsAwarded = GAME_CONSTANTS.INDEX_CHARACTER_REWARD_COINS;
  const prevClaimed = Array.isArray(save.claimedIndexCharacters) ? save.claimedIndexCharacters : [];
  return {
    ok: true,
    coinsAwarded,
    save: {
      ...save,
      coins: (Number.isFinite(save.coins) ? save.coins : 0) + coinsAwarded,
      claimedIndexCharacters: Array.from(new Set([...prevClaimed, characterId])),
    },
  };
}

export function claimMasterIndexPetInSave(
  save: SaveData,
): { ok: boolean; petId: PetId | null; save: SaveData } {
  const full = getFullIndexProgress(save);
  if (!full.isComplete || full.masterPetClaimed) {
    return { ok: false, petId: null, save };
  }
  const prevPets = Array.isArray(save.unlockedPets) ? save.unlockedPets : [];
  const nextPets: PetId[] = prevPets.includes('pet_disco_ball')
    ? prevPets
    : [...prevPets, 'pet_disco_ball'];
  return {
    ok: true,
    petId: 'pet_disco_ball',
    save: {
      ...save,
      unlockedPets: nextPets,
      selectedPet: 'pet_disco_ball',
      claimedIndexMasterPet: true,
    },
  };
}

export const ADMIN_GOD_PROMO_CODE = 'ADMIN_PANEL_GOD1122';
export const ADMIN_GOD_PROMO_COINS = 999_999_999;

export function applyAdminGodPromoToSave(save: SaveData): SaveData {
  const currentCoins = Number.isFinite(save.coins) ? save.coins : 0;
  return {
    ...save,
    coins: currentCoins + ADMIN_GOD_PROMO_COINS,
    unlockedSkins: Array.from(new Set([...(save.unlockedSkins ?? []), ...SKINS.map((s) => s.id)])),
    unlockedMaps: Array.from(new Set([...(save.unlockedMaps ?? []), ...MAP_ORDER])),
    unlockedTrails: Array.from(new Set([...(save.unlockedTrails ?? []), ...TRAILS.map((t) => t.id)])),
    unlockedEmotes: Array.from(new Set([...(save.unlockedEmotes ?? []), ...EMOTES.map((e) => e.id)])),
    unlockedCosmetics: Array.from(new Set([...(save.unlockedCosmetics ?? []), ...COSMETICS.map((c) => c.id)])),
    unlockedPassives: Array.from(new Set([...(save.unlockedPassives ?? []), ...CHARACTER_ORDER])),
    unlockedPets: Array.from(new Set([...(save.unlockedPets ?? []), ...PET_ORDER])),
    skinResetV2: true,
  };
}

export function sanitizeClanTag(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9А-ЯЁ]/g, '')
    .slice(0, CLAN_CONSTANTS.TAG_MAX_LEN);
}

export function sanitizeClanName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, CLAN_CONSTANTS.NAME_MAX_LEN);
}

export function formatNicknameWithTag(nickname: string, clanTag?: string | null): string {
  const cleanTag = clanTag ? clanTag.trim() : '';
  return cleanTag ? `[${cleanTag}] ${nickname}` : nickname;
}

/**
 * Spins the 8-sector Wheel of Fortune:
 * - Free once every 24h; otherwise costs 300 coins.
 * - Grants coins, next-match boosters (+20% coins or +15kg start), or a rare/epic trail (or coin compensation if owned).
 */
export function spinWheelInSave(
  save: SaveData,
  randomFn: () => number = Math.random,
  now: number = Date.now(),
): { ok: boolean; reason?: 'no_coins'; outcome?: WheelSpinOutcome } {
  const isFree = now >= (save.wheel?.nextFreeSpinAt ?? 0);
  if (!isFree && save.coins < GAME_CONSTANTS.WHEEL_SPIN_COST) {
    return { ok: false, reason: 'no_coins' };
  }

  const sectorIndex = Math.min(
    WHEEL_SECTORS.length - 1,
    Math.max(0, Math.floor(randomFn() * WHEEL_SECTORS.length)),
  );
  const sector = WHEEL_SECTORS[sectorIndex];

  let nextCoins = save.coins - (isFree ? 0 : GAME_CONSTANTS.WHEEL_SPIN_COST);
  let coinsAwarded = 0;
  let compensatedCoins = 0;
  let trailUnlocked: TrailId | null = null;
  let boosterGranted: 'coinMult20' | 'startWeight15' | null = null;
  let nextTrails = [...save.unlockedTrails];
  let nextSelectedTrail = save.selectedTrail;
  const nextBoosters = { ...(save.activeBoosters || { coinMult20: false, startWeight15: false }) };

  if (sector.type === 'coins') {
    coinsAwarded = sector.amount;
    nextCoins += coinsAwarded;
  } else if (sector.type === 'booster_coins_20') {
    nextBoosters.coinMult20 = true;
    boosterGranted = 'coinMult20';
  } else if (sector.type === 'booster_weight_15') {
    nextBoosters.startWeight15 = true;
    boosterGranted = 'startWeight15';
  } else if (sector.type === 'trail_rare') {
    const rareCandidates = TRAILS.filter((t) => t.rarity === 'rare' && !nextTrails.includes(t.id));
    if (rareCandidates.length > 0) {
      const picked = rareCandidates[Math.floor(randomFn() * rareCandidates.length)];
      trailUnlocked = picked.id;
      nextTrails.push(picked.id);
      nextSelectedTrail = picked.id;
    } else {
      compensatedCoins = sector.amount;
      nextCoins += compensatedCoins;
    }
  } else if (sector.type === 'trail_epic') {
    const epicCandidates = TRAILS.filter((t) => t.rarity === 'epic' && !nextTrails.includes(t.id));
    if (epicCandidates.length > 0) {
      const picked = epicCandidates[Math.floor(randomFn() * epicCandidates.length)];
      trailUnlocked = picked.id;
      nextTrails.push(picked.id);
      nextSelectedTrail = picked.id;
    } else {
      compensatedCoins = sector.amount;
      nextCoins += compensatedCoins;
    }
  }

  const updatedSave: SaveData = {
    ...save,
    coins: nextCoins,
    unlockedTrails: nextTrails,
    selectedTrail: nextSelectedTrail,
    activeBoosters: nextBoosters,
    wheel: {
      nextFreeSpinAt: isFree ? now + GAME_CONSTANTS.WHEEL_FREE_COOLDOWN_MS : save.wheel.nextFreeSpinAt,
      totalSpins: (save.wheel?.totalSpins ?? 0) + 1,
    },
  };

  return {
    ok: true,
    outcome: {
      sectorIndex,
      sector,
      coinsAwarded,
      trailUnlocked,
      compensatedCoins,
      boosterGranted,
      usedFreeSpin: isFree,
      save: updatedSave,
    },
  };
}

export const RARITY_COLORS: Record<
  Rarity,
  { border: string; badge: string; text: string; cardBg: string; cardGlow: string }
> = {
  common: {
    border: 'border-slate-300/80',
    badge: 'bg-slate-600/95 text-slate-100 border border-slate-300/40',
    text: 'text-slate-200',
    cardBg: 'from-slate-500/95 via-slate-600/95 to-slate-800/95',
    cardGlow: 'shadow-[0_10px_28px_rgba(148,163,184,0.22)]',
  },
  rare: {
    border: 'border-sky-300',
    badge: 'bg-sky-500 text-white border border-sky-200/60',
    text: 'text-sky-300',
    cardBg: 'from-sky-400 via-blue-600 to-blue-800',
    cardGlow: 'shadow-[0_10px_28px_rgba(56,189,248,0.35)]',
  },
  epic: {
    border: 'border-purple-300',
    badge: 'bg-fuchsia-600 text-white border border-purple-200/60',
    text: 'text-purple-300',
    cardBg: 'from-fuchsia-500 via-purple-700 to-indigo-950',
    cardGlow: 'shadow-[0_10px_30px_rgba(192,132,252,0.42)]',
  },
  legendary: {
    border: 'border-amber-200',
    badge: 'bg-amber-500 text-slate-950 border border-yellow-100/70',
    text: 'text-amber-300',
    cardBg: 'from-yellow-300 via-amber-500 to-orange-700',
    cardGlow: 'shadow-[0_12px_34px_rgba(251,191,36,0.5)]',
  },
  exotic: {
    border: 'border-emerald-300',
    badge: 'bg-gradient-to-r from-[#00ff88] via-[#00d2ff] to-[#0099ff] text-slate-950 border border-white/80 shadow-[0_0_14px_rgba(0,255,136,0.75)]',
    text: 'text-[#00ff88]',
    cardBg: 'from-[#00ff88] via-[#00d2ff] to-[#0099ff]',
    cardGlow: 'shadow-[0_12px_36px_rgba(0,210,255,0.6)]',
  },
};

export const EXOTIC_RADIAL_CARD_CLASS = 'bg-[radial-gradient(circle,#00ff88_0%,#00d2ff_55%,#0099ff_100%)]';

export function formatKeyCodeLabel(code: string, lang: Language = 'ru'): string {
  if (!code) return '?';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM${code.slice(6)}`;
  switch (code) {
    case 'Space': {
      const spaceLabels: Record<Language, string> = {
        ru: 'ПРОБЕЛ',
        uk: 'ПРОБІЛ',
        en: 'SPACE',
        es: 'ESPACIO',
        de: 'LEER',
        pl: 'SPACJA',
        ja: 'スペース',
        fr: 'ESPACE',
        pt: 'ESPAÇO',
        ko: '스페이스',
      };
      return spaceLabels[lang] ?? 'SPACE';
    }
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight':
      return 'CTRL';
    case 'AltLeft':
    case 'AltRight':
      return 'ALT';
    case 'Escape':
      return 'ESC';
    case 'Enter':
      return 'ENTER';
    case 'Tab':
      return 'TAB';
    case 'Backspace':
      return 'BACK';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    case 'Minus':
      return '-';
    case 'Equal':
      return '=';
    default:
      return code.toUpperCase().slice(0, 8);
  }
}

export function getEmoteDisplayKey(
  emoteId: EmoteAnimId,
  defaultHint: string,
  keybindings: Keybindings | undefined,
  lang: Language = 'ru',
): string {
  if (!keybindings) return defaultHint;
  if (emoteId === 'wave') return formatKeyCodeLabel(keybindings.emote1, lang);
  if (emoteId === 'flip') return formatKeyCodeLabel(keybindings.emote2, lang);
  if (emoteId === 'breakdance') return formatKeyCodeLabel(keybindings.emote3, lang);
  if (emoteId === 'breakbeat') return formatKeyCodeLabel(keybindings.emote4, lang);
  return defaultHint;
}

export interface EvaluatableOnlinePlayer {
  id: string;
  team?: 'red' | 'blue';
  spectator?: boolean;
  alive?: boolean;
  weight?: number;
  maxWeight?: number;
  score?: number;
  survivalTime?: number;
  status?: 'alive' | 'eliminated';
}

export interface EvaluatableOnlineRoom<P extends EvaluatableOnlinePlayer = EvaluatableOnlinePlayer> {
  format: TeamFormat;
  mode: 'team_battle' | 'ffa_weight' | 'weight_king' | 'last_standing';
  ruleMode: 'time' | 'target_race' | 'survival';
  duration: number;
  isDualPlatform: boolean;
  matchStartedAt: number | null;
  players: P[];
  playerStates?: Record<string, Partial<EvaluatableOnlinePlayer>>;
}

export function evaluateOnlineMatchEnd<P extends EvaluatableOnlinePlayer>(
  docSnap: EvaluatableOnlineRoom<P>,
  nowMs: number,
  extraStates: Record<string, Partial<EvaluatableOnlinePlayer>> = {},
): { shouldFinish: boolean; reason: 'time' | 'target' | 'elimination' | null; mergedPlayers: P[] } {
  const mergedPlayers: P[] = (docSnap.players ?? []).map((p) => {
    const live = extraStates[p.id] ?? docSnap.playerStates?.[p.id];
    return live ? { ...p, ...live } : p;
  });

  const activeParticipants = mergedPlayers.filter((p) => !p.spectator);
  const elapsedSec = docSnap.matchStartedAt ? (nowMs - docSnap.matchStartedAt) / 1000 : 0;
  if (elapsedSec >= docSnap.duration) {
    return { shouldFinish: true, reason: 'time', mergedPlayers };
  }

  if (activeParticipants.length < 2) {
    if (activeParticipants.length === 1 && activeParticipants[0].alive === false) {
      return { shouldFinish: true, reason: 'elimination', mergedPlayers };
    }
    return { shouldFinish: false, reason: null, mergedPlayers };
  }

  if (docSnap.isDualPlatform || docSnap.mode === 'team_battle') {
    const blueMembers = activeParticipants.filter((p) => p.team === 'blue');
    const redMembers = activeParticipants.filter((p) => p.team === 'red');

    if (docSnap.isDualPlatform && docSnap.ruleMode === 'target_race') {
      const targetKg = getTeamTargetWeight(docSnap.format);
      const blueKg = blueMembers.reduce((s, p) => s + (p.weight ?? 0), 0);
      const redKg = redMembers.reduce((s, p) => s + (p.weight ?? 0), 0);
      if (blueKg >= targetKg || redKg >= targetKg) {
        return { shouldFinish: true, reason: 'target', mergedPlayers };
      }
      return { shouldFinish: false, reason: null, mergedPlayers };
    }

    const blueAlive = blueMembers.filter((p) => p.alive !== false).length;
    const redAlive = redMembers.filter((p) => p.alive !== false).length;
    const totalAlive = activeParticipants.filter((p) => p.alive !== false).length;

    if (
      totalAlive === 0 ||
      (blueMembers.length > 0 && blueAlive === 0) ||
      (redMembers.length > 0 && redAlive === 0)
    ) {
      return { shouldFinish: true, reason: 'elimination', mergedPlayers };
    }
    return { shouldFinish: false, reason: null, mergedPlayers };
  }

  if (docSnap.mode === 'last_standing') {
    const aliveCount = activeParticipants.filter((p) => p.alive !== false).length;
    if (aliveCount <= 1) {
      return { shouldFinish: true, reason: 'elimination', mergedPlayers };
    }
  }

  return { shouldFinish: false, reason: null, mergedPlayers };
}

// ===== RANKED TROPHIES, 6 LEAGUES & LOOT CASES =====

export const TROPHY_WIN_GAIN = 25;
export const TROPHY_MVP_BONUS = 5;
export const TROPHY_LOSS_PENALTY = 15;
export const BRONZE_SHIELD_MAX_TROPHIES = 200;

export function getLeagueForTrophies(rawTrophies: number | undefined): LeagueDef {
  const trophies = Math.max(0, Math.floor(Number.isFinite(rawTrophies) ? Number(rawTrophies) : 0));
  for (let i = LEAGUES.length - 1; i >= 0; i--) {
    if (trophies >= LEAGUES[i].minTrophies) {
      return LEAGUES[i];
    }
  }
  return LEAGUES[0];
}

export function getNextLeagueForTrophies(rawTrophies: number | undefined): LeagueDef | null {
  const current = getLeagueForTrophies(rawTrophies);
  const idx = LEAGUES.findIndex((l) => l.id === current.id);
  if (idx < 0 || idx >= LEAGUES.length - 1) return null;
  return LEAGUES[idx + 1];
}

export function getLeagueProgress(rawTrophies: number | undefined): {
  current: LeagueDef;
  next: LeagueDef | null;
  trophies: number;
  progressPct: number;
  remainingToNext: number;
} {
  const trophies = Math.max(0, Math.floor(Number.isFinite(rawTrophies) ? Number(rawTrophies) : 0));
  const current = getLeagueForTrophies(trophies);
  const next = getNextLeagueForTrophies(trophies);
  if (!next) {
    return {
      current,
      next: null,
      trophies,
      progressPct: 100,
      remainingToNext: 0,
    };
  }
  const span = Math.max(1, next.minTrophies - current.minTrophies);
  const ratio = Math.max(0, Math.min(1, (trophies - current.minTrophies) / span));
  return {
    current,
    next,
    trophies,
    progressPct: Math.round(ratio * 100),
    remainingToNext: Math.max(0, next.minTrophies - trophies),
  };
}

export function computeOnlineTrophyDelta(params: {
  rankedEligible: boolean;
  won: boolean;
  isMvp: boolean;
  isDraw: boolean;
  currentTrophies: number;
}): {
  delta: number;
  mvpBonus: number;
  bronzeProtected: boolean;
  nextTrophies: number;
} {
  const current = Math.max(0, Math.floor(Number.isFinite(params.currentTrophies) ? params.currentTrophies : 0));
  if (!params.rankedEligible || params.isDraw) {
    return {
      delta: 0,
      mvpBonus: 0,
      bronzeProtected: false,
      nextTrophies: current,
    };
  }
  if (params.won) {
    const mvpBonus = params.isMvp ? TROPHY_MVP_BONUS : 0;
    const delta = TROPHY_WIN_GAIN + mvpBonus;
    return {
      delta,
      mvpBonus,
      bronzeProtected: false,
      nextTrophies: current + delta,
    };
  }
  if (current < BRONZE_SHIELD_MAX_TROPHIES) {
    return {
      delta: 0,
      mvpBonus: 0,
      bronzeProtected: true,
      nextTrophies: current,
    };
  }
  const nextTrophies = Math.max(0, current - TROPHY_LOSS_PENALTY);
  return {
    delta: nextTrophies - current,
    mvpBonus: 0,
    bronzeProtected: false,
    nextTrophies,
  };
}

export function applyOnlineTrophiesAndLeagues(
  save: SaveData,
  params: {
    rankedEligible: boolean;
    won: boolean;
    isMvp: boolean;
    isDraw: boolean;
  },
): {
  save: SaveData;
  delta: number;
  mvpBonus: number;
  bronzeProtected: boolean;
  promotions: LeaguePromotionInfo[];
} {
  const currentTrophies = Math.max(0, Math.floor(Number.isFinite(save.trophies) ? save.trophies : 0));
  const currentMaxTrophies = Math.max(
    currentTrophies,
    Math.floor(Number.isFinite(save.maxTrophies) ? save.maxTrophies : 0),
  );

  const calc = computeOnlineTrophyDelta({
    rankedEligible: params.rankedEligible,
    won: params.won,
    isMvp: params.isMvp,
    isDraw: params.isDraw,
    currentTrophies,
  });

  const nextTrophies = calc.nextTrophies;
  const nextMaxTrophies = Math.max(currentMaxTrophies, nextTrophies);

  const claimedSet = new Set<LeagueId>(Array.isArray(save.claimedLeagues) ? save.claimedLeagues : []);
  const nextCases: Record<CaseId, number> = {
    burger_box: Math.max(0, Math.floor(save.casesInventory?.burger_box ?? 0)),
    neon_case: Math.max(0, Math.floor(save.casesInventory?.neon_case ?? 0)),
    gold_safe: Math.max(0, Math.floor(save.casesInventory?.gold_safe ?? 0)),
  };

  let bonusCoins = 0;
  const promotions: LeaguePromotionInfo[] = [];
  const nextTrails = new Set<TrailId>(Array.isArray(save.unlockedTrails) ? save.unlockedTrails : ['dust']);

  for (const league of LEAGUES) {
    if (league.minTrophies <= 0) continue;
    if (nextTrophies >= league.minTrophies && !claimedSet.has(league.id)) {
      claimedSet.add(league.id);
      bonusCoins += league.rewardCoins;
      if (league.rewardCaseId) {
        nextCases[league.rewardCaseId] = (nextCases[league.rewardCaseId] ?? 0) + 1;
      }
      if (league.rewardTrailId) {
        nextTrails.add(league.rewardTrailId);
      }
      promotions.push({
        leagueId: league.id,
        rewardCoins: league.rewardCoins,
        rewardCaseId: league.rewardCaseId,
        rewardTrailId: league.rewardTrailId,
      });
    }
  }

  return {
    delta: calc.delta,
    mvpBonus: calc.mvpBonus,
    bronzeProtected: calc.bronzeProtected,
    promotions,
    save: {
      ...save,
      coins: (Number.isFinite(save.coins) ? save.coins : 0) + bonusCoins,
      trophies: nextTrophies,
      maxTrophies: nextMaxTrophies,
      claimedLeagues: Array.from(claimedSet),
      casesInventory: nextCases,
      unlockedTrails: Array.from(nextTrails),
    },
  };
}

export function computeCaseDuplicateRefund(itemPrice: number, casePrice: number): number {
  return Math.min(Math.max(0, Math.round(casePrice)), Math.max(0, Math.round(itemPrice * 0.45)));
}

function distributeByInversePrice<
  T extends { id: string; price: number; rarity: Rarity },
>(
  items: T[],
  totalShare: number,
  exponent: number,
  pinned: Partial<Record<string, number>> = {},
): Array<{ item: T; chance: number }> {
  if (items.length === 0 || totalShare <= 0) return [];
  let remainingShare = totalShare;
  const pinnedMap = new Map<string, number>();
  for (const item of items) {
    const p = pinned[item.id];
    if (typeof p === 'number' && p > 0) {
      const clamped = Math.min(remainingShare, p);
      pinnedMap.set(item.id, clamped);
      remainingShare -= clamped;
    }
  }
  const unpinned = items.filter((item) => !pinnedMap.has(item.id));
  const weights = unpinned.map((item) => 1 / Math.pow(Math.max(100, item.price), exponent));
  const weightSum = weights.reduce((acc, w) => acc + w, 0);

  return items.map((item) => {
    const pinnedChance = pinnedMap.get(item.id);
    if (pinnedChance !== undefined) {
      return { item, chance: pinnedChance };
    }
    const idx = unpinned.indexOf(item);
    const chance =
      weightSum > 0 && idx >= 0 ? (weights[idx] / weightSum) * Math.max(0, remainingShare) : 0;
    return { item, chance };
  });
}

export function getLootCaseOdds(caseId: CaseId): CaseOddsBreakdown {
  const def = LOOT_CASES[caseId];
  const maxP = def.maxItemPrice ?? Infinity;
  const exclLeg = Boolean(def.excludeLegendary);

  const eligibleSkins = SKINS.filter(
    (s) =>
      s.price > 0 &&
      s.price <= maxP &&
      s.price >= (def.minSkinPrice ?? 0) &&
      (!exclLeg || s.rarity !== 'legendary'),
  );
  const eligiblePets = PETS.filter(
    (p) =>
      !p.indexExclusive &&
      !p.calendarOnly &&
      p.price > 0 &&
      p.price <= maxP &&
      p.price >= (def.minPetPrice ?? 0) &&
      (!exclLeg || p.rarity !== 'legendary'),
  );
  const eligibleTrails = TRAILS.filter(
    (t) =>
      !t.leagueExclusive &&
      t.price > 0 &&
      t.price <= maxP &&
      t.price >= (def.minTrailPrice ?? 0) &&
      (!exclLeg || t.rarity !== 'legendary'),
  );
  const eligibleMaps = MAP_ORDER.map((id) => MAPS[id]).filter(
    (m) =>
      m.price > 0 &&
      m.price <= maxP &&
      m.price >= (def.minMapPrice ?? 0) &&
      (!exclLeg || m.rarity !== 'legendary'),
  );

  const entries: CaseOddsEntry[] = [
    {
      key: `coins:${caseId}`,
      rewardType: 'coins',
      rarity: def.rarity,
      price: 0,
      chance: def.coinsChance,
      coinRange: def.coinDropRange,
    },
  ];

  for (const { item, chance } of distributeByInversePrice(
    eligibleSkins,
    def.skinChance,
    def.priceWeightExponent,
    def.pinnedSkinChances,
  )) {
    entries.push({
      key: `skin:${item.id}`,
      rewardType: 'skin',
      itemId: item.id,
      rarity: item.rarity,
      price: item.price,
      chance,
    });
  }

  for (const { item, chance } of distributeByInversePrice(
    eligiblePets,
    def.petChance,
    def.priceWeightExponent,
  )) {
    entries.push({
      key: `pet:${item.id}`,
      rewardType: 'pet',
      itemId: item.id,
      rarity: item.rarity,
      price: item.price,
      chance,
    });
  }

  for (const { item, chance } of distributeByInversePrice(
    eligibleTrails,
    def.trailChance,
    def.priceWeightExponent,
  )) {
    entries.push({
      key: `trail:${item.id}`,
      rewardType: 'trail',
      itemId: item.id,
      rarity: item.rarity,
      price: item.price,
      chance,
    });
  }

  for (const { item, chance } of distributeByInversePrice(
    eligibleMaps,
    def.mapChance,
    def.priceWeightExponent,
  )) {
    entries.push({
      key: `map:${item.id}`,
      rewardType: 'map',
      itemId: item.id,
      rarity: item.rarity,
      price: item.price,
      chance,
    });
  }

  return {
    caseId,
    price: def.price,
    categoryTotals: {
      coins: def.coinsChance,
      skin: def.skinChance,
      pet: def.petChance,
      trail: def.trailChance,
      map: def.mapChance,
    },
    entries,
  };
}

export function openLootCaseInSave(
  save: SaveData,
  caseId: CaseId,
  randomFn: () => number = Math.random,
): { ok: boolean; reason?: 'no_coins'; outcome?: CaseOpenOutcome } {
  const def = LOOT_CASES[caseId];
  const inv: Record<CaseId, number> = {
    burger_box: Math.max(0, Math.floor(save.casesInventory?.burger_box ?? 0)),
    neon_case: Math.max(0, Math.floor(save.casesInventory?.neon_case ?? 0)),
    gold_safe: Math.max(0, Math.floor(save.casesInventory?.gold_safe ?? 0)),
  };

  const usedFreeBox = inv[caseId] > 0;
  if (!usedFreeBox && save.coins < def.price) {
    return { ok: false, reason: 'no_coins' };
  }

  let nextCoins = save.coins - (usedFreeBox ? 0 : def.price);
  if (usedFreeBox) {
    inv[caseId] -= 1;
  }

  const odds = getLootCaseOdds(caseId);
  const totalProb = odds.entries.reduce((acc, e) => acc + e.chance, 0);
  const roll = Math.min(0.999999999, Math.max(0, randomFn())) * totalProb;
  let pickedEntry = odds.entries[odds.entries.length - 1];
  let accum = 0;
  for (const entry of odds.entries) {
    accum += entry.chance;
    if (roll <= accum) {
      pickedEntry = entry;
      break;
    }
  }

  let rewardType: CaseOpenOutcome['rewardType'] = pickedEntry.rewardType;
  let coinsAwarded = 0;
  let skinId: string | undefined;
  let trailId: TrailId | undefined;
  let petId: PetId | undefined;
  let mapId: MapId | undefined;
  let isDuplicate = false;
  let duplicateCoins = 0;

  let nextSkins = [...save.unlockedSkins];
  let nextTrails = [...save.unlockedTrails];
  let nextPets = [...(save.unlockedPets ?? [])];
  let nextMaps = [...save.unlockedMaps];
  let nextSelectedSkins = { ...save.selectedSkins };
  let nextSelectedChar = save.selectedCharacter;
  let nextSelectedTrail = save.selectedTrail;
  let nextSelectedPet = save.selectedPet ?? null;
  let nextSelectedMap = save.selectedMap;

  if (pickedEntry.rewardType === 'pet' && pickedEntry.itemId) {
    const picked = PETS.find((p) => p.id === pickedEntry.itemId);
    if (picked) {
      rewardType = 'pet';
      petId = picked.id;
      if (!nextPets.includes(picked.id)) {
        nextPets.push(picked.id);
        nextSelectedPet = picked.id;
      } else {
        isDuplicate = true;
        duplicateCoins = computeCaseDuplicateRefund(picked.price, def.price);
        nextCoins += duplicateCoins;
      }
    }
  } else if (pickedEntry.rewardType === 'trail' && pickedEntry.itemId) {
    const picked = TRAILS.find((t) => t.id === pickedEntry.itemId);
    if (picked) {
      rewardType = 'trail';
      trailId = picked.id;
      if (!nextTrails.includes(picked.id)) {
        nextTrails.push(picked.id);
        nextSelectedTrail = picked.id;
      } else {
        isDuplicate = true;
        duplicateCoins = computeCaseDuplicateRefund(picked.price, def.price);
        nextCoins += duplicateCoins;
      }
    }
  } else if (pickedEntry.rewardType === 'skin' && pickedEntry.itemId) {
    const picked = SKINS.find((s) => s.id === pickedEntry.itemId);
    if (picked) {
      rewardType = 'skin';
      skinId = picked.id;
      if (!nextSkins.includes(picked.id)) {
        nextSkins.push(picked.id);
        nextSelectedChar = picked.characterId;
        nextSelectedSkins = { ...nextSelectedSkins, [picked.characterId]: picked.id };
      } else {
        isDuplicate = true;
        duplicateCoins = computeCaseDuplicateRefund(picked.price, def.price);
        nextCoins += duplicateCoins;
      }
    }
  } else if (pickedEntry.rewardType === 'map' && pickedEntry.itemId) {
    const picked = MAPS[pickedEntry.itemId as MapId];
    if (picked) {
      rewardType = 'map';
      mapId = picked.id;
      if (!nextMaps.includes(picked.id)) {
        nextMaps.push(picked.id);
        nextSelectedMap = picked.id;
      } else {
        isDuplicate = true;
        duplicateCoins = computeCaseDuplicateRefund(picked.price, def.price);
        nextCoins += duplicateCoins;
      }
    }
  } else {
    rewardType = 'coins';
    const [minC, maxC] = def.coinDropRange;
    coinsAwarded = Math.round((minC + randomFn() * (maxC - minC)) / 100) * 100;
    nextCoins += coinsAwarded;
  }

  const nextSave: SaveData = {
    ...save,
    coins: nextCoins,
    casesInventory: inv,
    unlockedSkins: nextSkins,
    unlockedTrails: nextTrails,
    unlockedPets: nextPets,
    unlockedMaps: nextMaps,
    selectedCharacter: nextSelectedChar,
    selectedSkins: nextSelectedSkins,
    selectedTrail: nextSelectedTrail,
    selectedPet: nextSelectedPet,
    selectedMap: nextSelectedMap,
  };

  return {
    ok: true,
    outcome: {
      caseId,
      usedFreeBox,
      rewardType,
      coinsAwarded,
      skinId,
      trailId,
      petId,
      mapId,
      isDuplicate,
      duplicateCoins,
      save: nextSave,
    },
  };
}



