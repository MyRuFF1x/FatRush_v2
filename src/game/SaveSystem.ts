import {
  ACHIEVEMENTS,
  CHARACTER_ORDER,
  CHARACTERS,
  COSMETICS,
  DAILY_ALL_COMPLETE_BONUS,
  DAILY_QUEST_POOL,
  DEFEAT_ANIMS,
  DEFAULT_KEYBINDINGS,
  EMOTES,
  GAME_CONSTANTS,
  KEY_ACTION_ORDER,
  LEAGUES,
  PETS,
  SKINS,
  SPECIAL_CHALLENGES,
  TRAILS,
  VICTORY_ANIMS,
} from './data';
import {
  applyOnlineTrophiesAndLeagues,
  computeMatchCoinBreakdown,
  evaluateCosmeticUnlocks,
  getLocalDateKey,
} from './rules';
import {
  CaseId,
  CharacterId,
  CoinBreakdown,
  CosmeticId,
  DefeatAnimId,
  EmoteAnimId,
  EquippedCosmetics,
  GameMode,
  Keybindings,
  Language,
  LeaderboardEntry,
  LeagueId,
  LeaguePromotionInfo,
  MapId,
  PetId,
  SaveData,
  VictoryAnimId,
} from './types';

const STORAGE_KEY = 'fat_rush_save_v1';
export const LANGUAGE_STORAGE_KEY = 'fatrush_lang';
export const SUPPORTED_LANGUAGES: readonly Language[] = [
  'uk',
  'en',
  'ru',
  'es',
  'de',
  'pl',
  'ja',
  'fr',
  'pt',
  'ko',
];

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && SUPPORTED_LANGUAGES.includes(value as Language);
}

export function readStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'ru';
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'ru';
}

export function writeStoredLanguage(lang: Language): void {
  if (typeof window === 'undefined' || !isSupportedLanguage(lang)) return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function pickDailyQuests(dateStr: string) {
  let seed = 0;
  for (let i = 0; i < dateStr.length; i++) seed += dateStr.charCodeAt(i) * (i + 1);
  const chosen: typeof DAILY_QUEST_POOL = [];
  const pool = [...DAILY_QUEST_POOL];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = (seed + i * 7) % pool.length;
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen.map((q) => ({ id: q.id, progress: 0, claimed: false }));
}

export function pickRandomSpecialChallengeId(excludeId?: string): string {
  const candidates = excludeId
    ? SPECIAL_CHALLENGES.filter((c) => c.id !== excludeId)
    : SPECIAL_CHALLENGES;
  const list = candidates.length > 0 ? candidates : SPECIAL_CHALLENGES;
  return list[Math.floor(Math.random() * list.length)].id;
}

function normalizeMode(rawMode: unknown): GameMode {
  if (rawMode === 'special' || rawMode === 'target') return 'special';
  if (rawMode === 'ranked') return 'ranked';
  return 'endless';
}

const LEGACY_PET_MAP: Record<string, PetId> = {
  pet_mini_burger: 'pet_ninja_sushi',
  pet_donut_drone: 'pet_mini_ufo',
  pet_fire_imp: 'pet_fire_phoenix',
  pet_astro_cat: 'pet_cyber_dog',
  pet_crown_slime: 'pet_golden_burger_king',
};

export function normalizePetId(raw: unknown): PetId | null {
  if (typeof raw !== 'string') return null;
  if (PETS.some((p) => p.id === raw)) return raw as PetId;
  return LEGACY_PET_MAP[raw] ?? null;
}

export function createDefaultSave(lang?: Language): SaveData {
  const date = todayKey();
  const resolvedLang = isSupportedLanguage(lang) ? lang : readStoredLanguage();
  return {
    nickname: '',
    coins: 120,
    trophies: 0,
    maxTrophies: 0,
    claimedLeagues: [],
    casesInventory: {
      burger_box: 0,
      neon_case: 0,
      gold_safe: 0,
    },
    unlockedSkins: SKINS.filter((s) => s.price === 0).map((s) => s.id),
    unlockedMaps: ['kitchen', 'beach'],
    unlockedTrails: TRAILS.filter((t) => t.price === 0).map((t) => t.id),
    unlockedEmotes: EMOTES.filter((e) => e.price === 0).map((e) => e.id),
    unlockedCosmetics: [],
    equippedCosmetics: {},
    unlockedPassives: [],
    unlockedPets: [],
    selectedPet: null,
    loginCalendar: {
      currentDay: 0,
      claimedDays: [],
      lastClaimDate: '',
    },
    clanId: null,
    clanTag: null,
    selectedCharacter: 'yura',
    selectedSkins: {
      yura: CHARACTERS.yura.defaultSkinId,
      sanya: CHARACTERS.sanya.defaultSkinId,
      dima: CHARACTERS.dima.defaultSkinId,
      ilya: CHARACTERS.ilya.defaultSkinId,
      svyatik: CHARACTERS.svyatik.defaultSkinId,
    },
    selectedMap: 'kitchen',
    selectedTrail: 'dust',
    selectedVictoryAnim: 'victory_dance',
    selectedDefeatAnim: 'defeat_sigh',
    selectedMode: 'endless',
    rankedFormat: '1v1',
    winStreak: 0,
    language: resolvedLang,
    audio: {
      musicVolume: 0.45,
      sfxVolume: 0.75,
      muted: false,
    },
    keybindings: { ...DEFAULT_KEYBINDINGS },
    leaderboard: [],
    dailyDate: date,
    dailyQuests: pickDailyQuests(date),
    dailyBonusClaimedDate: '',
    specialChallenge: {
      challengeId: pickRandomSpecialChallengeId(),
      completed: false,
      claimed: false,
      nextAvailableAt: 0,
    },
    wheel: {
      nextFreeSpinAt: 0,
      totalSpins: 0,
    },
    activeBoosters: {
      coinMult20: false,
      startWeight15: false,
    },
    redeemedPromoCodes: [],
    unlockedAchievements: [],
    stats: {
      totalJunkEaten: 0,
      totalBurgersEaten: 0,
      maxWeightEver: 60,
      maxComboEver: 0,
      bossesSurvived: 0,
      gamesPlayed: 0,
      bestSurvivalTime: 0,
      onlineWins: 0,
      waveJumps: 0,
      specialChallengesCompleted: 0,
      beachMaxWeight: 0,
      winsByCharacter: {
        yura: 0,
        sanya: 0,
        dima: 0,
        ilya: 0,
        svyatik: 0,
      },
    },
    specialChallengeCompletedDate: null,
    tutorialCompleted: false,
    skinResetV2: true,
    claimedIndexCharacters: [],
    claimedIndexMasterPet: false,
    statusMotto: '',
  };
}

export function claimDailyQuestInSave(
  save: SaveData,
  questId: string,
): { save: SaveData; gainedCoins: number; bonusGranted: boolean } {
  const def = DAILY_QUEST_POOL.find((q) => q.id === questId);
  if (!def) return { save, gainedCoins: 0, bonusGranted: false };
  const targetQuest = save.dailyQuests.find((q) => q.id === questId);
  if (!targetQuest || targetQuest.claimed || targetQuest.progress < def.target) {
    return { save, gainedCoins: 0, bonusGranted: false };
  }

  const nextQuests = save.dailyQuests.map((q) =>
    q.id === questId ? { ...q, claimed: true } : q,
  );
  const allClaimed = nextQuests.length >= 3 && nextQuests.every((q) => q.claimed);
  const bonusEligible = allClaimed && save.dailyBonusClaimedDate !== save.dailyDate;
  const bonusCoins = bonusEligible ? DAILY_ALL_COMPLETE_BONUS : 0;
  const gainedCoins = def.rewardCoins + bonusCoins;

  return {
    gainedCoins,
    bonusGranted: bonusEligible,
    save: {
      ...save,
      coins: save.coins + gainedCoins,
      dailyQuests: nextQuests,
      dailyBonusClaimedDate: bonusEligible ? save.dailyDate : save.dailyBonusClaimedDate,
    },
  };
}

export function claimSpecialChallengeInSave(
  save: SaveData,
  now: number = Date.now(),
): { save: SaveData; gainedCoins: number } {
  const sc = save.specialChallenge;
  if (!sc || !sc.completed || sc.claimed) {
    return { save, gainedCoins: 0 };
  }
  const gainedCoins = GAME_CONSTANTS.SPECIAL_CHALLENGE_REWARD;
  return {
    gainedCoins,
    save: {
      ...save,
      coins: save.coins + gainedCoins,
      specialChallenge: {
        ...sc,
        claimed: true,
        nextAvailableAt: now + GAME_CONSTANTS.SPECIAL_CHALLENGE_COOLDOWN_MS,
      },
    },
  };
}

export function refreshSpecialChallengeIfReady(
  save: SaveData,
  now: number = Date.now(),
): SaveData {
  const sc = save.specialChallenge;
  if (!sc) {
    return {
      ...save,
      specialChallenge: {
        challengeId: pickRandomSpecialChallengeId(),
        completed: false,
        claimed: false,
        nextAvailableAt: 0,
      },
    };
  }
  if (sc.claimed && now >= sc.nextAvailableAt) {
    return {
      ...save,
      specialChallenge: {
        challengeId: pickRandomSpecialChallengeId(sc.challengeId),
        completed: false,
        claimed: false,
        nextAvailableAt: 0,
      },
    };
  }
  return save;
}

export function completeTutorialInSave(
  save: SaveData,
): { save: SaveData; gainedCoins: number } {
  if (save.tutorialCompleted) {
    return { save, gainedCoins: 0 };
  }
  const gainedCoins = GAME_CONSTANTS.TUTORIAL_REWARD_COINS;
  return {
    gainedCoins,
    save: {
      ...save,
      coins: save.coins + gainedCoins,
      tutorialCompleted: true,
    },
  };
}

export function mergeSaveData(
  parsed: Partial<SaveData> & {
    selectedMode?: string;
    leaderboard?: Array<LeaderboardEntry & { mode?: string }>;
    loginStreak?: number;
    lastLoginClaimDate?: string;
    weeklyPetRotationIndex?: number;
    claimedWeeklyPets?: unknown[];
  },
): SaveData {
  const resolvedLang = isSupportedLanguage(parsed.language)
    ? parsed.language
    : readStoredLanguage();
  const base = createDefaultSave(resolvedLang);
  const rawLeaderboard = Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 15) : [];
  const migratedLeaderboard: LeaderboardEntry[] = rawLeaderboard.map((entry) => ({
    ...entry,
    mode: normalizeMode(entry.mode),
  }));

  const rawSC = parsed.specialChallenge;
  const validChallenge =
    rawSC && SPECIAL_CHALLENGES.some((c) => c.id === rawSC.challengeId)
      ? rawSC
      : base.specialChallenge;

  const validCosmeticIds = new Set(COSMETICS.map((c) => c.id));
  const rawEquipped = parsed.equippedCosmetics ?? {};
  const equippedCosmetics: EquippedCosmetics = {
    hat:
      rawEquipped.hat && validCosmeticIds.has(rawEquipped.hat) ? rawEquipped.hat : null,
    back:
      rawEquipped.back && validCosmeticIds.has(rawEquipped.back) ? rawEquipped.back : null,
    shoes:
      rawEquipped.shoes && validCosmeticIds.has(rawEquipped.shoes) ? rawEquipped.shoes : null,
  };

  const rawKeybindings = (parsed.keybindings ?? {}) as Partial<Keybindings>;
  const mergedKeybindings: Keybindings = { ...base.keybindings };
  for (const action of KEY_ACTION_ORDER) {
    const val = rawKeybindings[action];
    if (typeof val === 'string' && val.trim().length > 0) {
      mergedKeybindings[action] = val.trim();
    }
  }

  const needsSkinResetV2 = parsed.skinResetV2 !== true;

  let merged: SaveData = {
    ...base,
    ...parsed,
    language: resolvedLang,
    selectedMode: normalizeMode(parsed.selectedMode),
    rankedFormat: parsed.rankedFormat === '2v2' ? '2v2' : '1v1',
    selectedSkins: needsSkinResetV2
      ? { ...base.selectedSkins }
      : { ...base.selectedSkins, ...(parsed.selectedSkins || {}) },
    audio: { ...base.audio, ...(parsed.audio || {}) },
    keybindings: mergedKeybindings,
    stats: {
      ...base.stats,
      ...(parsed.stats || {}),
      winsByCharacter: {
        ...base.stats.winsByCharacter,
        ...(parsed.stats?.winsByCharacter || {}),
      },
    },
    specialChallenge: validChallenge,
    wheel: {
      nextFreeSpinAt:
        typeof parsed.wheel?.nextFreeSpinAt === 'number' ? parsed.wheel.nextFreeSpinAt : 0,
      totalSpins: typeof parsed.wheel?.totalSpins === 'number' ? parsed.wheel.totalSpins : 0,
    },
    activeBoosters: {
      coinMult20: Boolean(parsed.activeBoosters?.coinMult20),
      startWeight15: Boolean(parsed.activeBoosters?.startWeight15),
    },
    unlockedSkins: needsSkinResetV2
      ? [...base.unlockedSkins]
      : Array.from(new Set([...base.unlockedSkins, ...(parsed.unlockedSkins || [])])),
    skinResetV2: true,
    unlockedMaps: Array.from(
      new Set([...base.unlockedMaps, ...(parsed.unlockedMaps || [])]),
    ),
    unlockedTrails: Array.from(
      new Set([...base.unlockedTrails, ...(parsed.unlockedTrails || [])]),
    ),
    unlockedEmotes: Array.from(
      new Set([
        ...base.unlockedEmotes,
        ...((Array.isArray(parsed.unlockedEmotes) ? parsed.unlockedEmotes : []).filter((id) =>
          EMOTES.some((e) => e.id === id),
        ) as EmoteAnimId[]),
      ]),
    ),
    unlockedCosmetics: Array.from(
      new Set(
        (Array.isArray(parsed.unlockedCosmetics) ? parsed.unlockedCosmetics : []).filter((id) =>
          validCosmeticIds.has(id as CosmeticId),
        ) as CosmeticId[],
      ),
    ),
    unlockedPassives: Array.from(
      new Set(
        (Array.isArray(parsed.unlockedPassives) ? parsed.unlockedPassives : []).filter((id) =>
          CHARACTER_ORDER.includes(id as CharacterId),
        ) as CharacterId[],
      ),
    ),
    unlockedPets: Array.from(
      new Set(
        (Array.isArray(parsed.unlockedPets) ? parsed.unlockedPets : [])
          .map((id) => normalizePetId(id))
          .filter((id): id is PetId => id !== null),
      ),
    ),
    selectedPet: normalizePetId(parsed.selectedPet),
    loginCalendar: (() => {
      const rawCal = parsed.loginCalendar;
      let claimedDays = Array.isArray(rawCal?.claimedDays)
        ? rawCal.claimedDays.filter((d) => typeof d === 'number' && d >= 1 && d <= 7)
        : [];
      if (claimedDays.length === 0 && typeof parsed.loginStreak === 'number' && parsed.loginStreak > 0) {
        const streakLen = Math.min(7, Math.floor(parsed.loginStreak));
        claimedDays = Array.from({ length: streakLen }, (_, idx) => idx + 1);
      }
      const lastClaimDate =
        typeof rawCal?.lastClaimDate === 'string' && rawCal.lastClaimDate.length > 0
          ? rawCal.lastClaimDate
          : typeof parsed.lastLoginClaimDate === 'string'
            ? parsed.lastLoginClaimDate
            : '';
      const currentDay =
        typeof rawCal?.currentDay === 'number'
          ? Math.max(0, Math.min(7, rawCal.currentDay))
          : claimedDays.length;
      return {
        currentDay,
        claimedDays,
        lastClaimDate,
      };
    })(),
    clanId: typeof parsed.clanId === 'string' ? parsed.clanId : null,
    clanTag: typeof parsed.clanTag === 'string' ? parsed.clanTag : null,
    equippedCosmetics,
    selectedTrail: parsed.selectedTrail || base.selectedTrail,
    selectedVictoryAnim: VICTORY_ANIMS.some((v) => v.id === parsed.selectedVictoryAnim)
      ? (parsed.selectedVictoryAnim as VictoryAnimId)
      : base.selectedVictoryAnim,
    selectedDefeatAnim: DEFEAT_ANIMS.some((d) => d.id === parsed.selectedDefeatAnim)
      ? (parsed.selectedDefeatAnim as DefeatAnimId)
      : base.selectedDefeatAnim,
    winStreak: typeof parsed.winStreak === 'number' ? Math.max(0, parsed.winStreak) : 0,
    dailyBonusClaimedDate:
      typeof parsed.dailyBonusClaimedDate === 'string' ? parsed.dailyBonusClaimedDate : '',
    leaderboard: migratedLeaderboard,
    redeemedPromoCodes: Array.isArray(parsed.redeemedPromoCodes)
      ? parsed.redeemedPromoCodes.filter((c): c is string => typeof c === 'string')
      : [],
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements
      : [],
    specialChallengeCompletedDate:
      typeof parsed.specialChallengeCompletedDate === 'string'
        ? parsed.specialChallengeCompletedDate
        : null,
    tutorialCompleted: Boolean(parsed.tutorialCompleted),
    claimedIndexCharacters: Array.isArray(parsed.claimedIndexCharacters)
      ? Array.from(
          new Set(
            parsed.claimedIndexCharacters.filter((id): id is CharacterId =>
              CHARACTER_ORDER.includes(id as CharacterId),
            ),
          ),
        )
      : [],
    claimedIndexMasterPet: Boolean(parsed.claimedIndexMasterPet),
    statusMotto:
      typeof parsed.statusMotto === 'string' ? parsed.statusMotto.trim().slice(0, 60) : '',
    trophies:
      typeof parsed.trophies === 'number' && Number.isFinite(parsed.trophies)
        ? Math.max(0, Math.floor(parsed.trophies))
        : 0,
    maxTrophies: Math.max(
      typeof parsed.trophies === 'number' && Number.isFinite(parsed.trophies)
        ? Math.max(0, Math.floor(parsed.trophies))
        : 0,
      typeof parsed.maxTrophies === 'number' && Number.isFinite(parsed.maxTrophies)
        ? Math.max(0, Math.floor(parsed.maxTrophies))
        : 0,
    ),
    claimedLeagues: Array.isArray(parsed.claimedLeagues)
      ? Array.from(
          new Set(
            parsed.claimedLeagues.filter((lid): lid is LeagueId =>
              LEAGUES.some((l) => l.id === lid),
            ),
          ),
        )
      : [],
    casesInventory: {
      burger_box: Math.max(0, Math.floor(Number(parsed.casesInventory?.burger_box ?? 0) || 0)),
      neon_case: Math.max(0, Math.floor(Number(parsed.casesInventory?.neon_case ?? 0) || 0)),
      gold_safe: Math.max(0, Math.floor(Number(parsed.casesInventory?.gold_safe ?? 0) || 0)),
    } as Record<CaseId, number>,
  };

  // Retroactively unlock any cosmetics whose stat requirements are already met
  const evalRes = evaluateCosmeticUnlocks(merged);
  merged.unlockedCosmetics = evalRes.unlockedCosmetics;

  const today = todayKey();
  if (merged.dailyDate !== today || !Array.isArray(merged.dailyQuests) || merged.dailyQuests.length === 0) {
    merged.dailyDate = today;
    merged.dailyQuests = pickDailyQuests(today);
    merged.dailyBonusClaimedDate = '';
  }
  merged = refreshSpecialChallengeIfReady(merged);
  return merged;
}

export class SaveSystem {
  static load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createDefaultSave();
        this.save(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw) as Partial<SaveData> & {
        selectedMode?: string;
        leaderboard?: Array<LeaderboardEntry & { mode?: string }>;
      };
      return mergeSaveData(parsed);
    } catch {
      return createDefaultSave();
    }
  }

  static save(data: SaveData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      writeStoredLanguage(data.language);
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  static reset(): SaveData {
    const fresh = createDefaultSave();
    this.save(fresh);
    return fresh;
  }

  static resetAccountProgress(
    nickname: string,
    language: Language,
    tutorialCompleted: boolean,
  ): SaveData {
    const base = createDefaultSave(language);
    const wiped: SaveData = {
      ...base,
      nickname,
      coins: 0,
      trophies: 0,
      maxTrophies: 0,
      claimedLeagues: [],
      casesInventory: {
        burger_box: 0,
        neon_case: 0,
        gold_safe: 0,
      },
      unlockedSkins: SKINS.filter((s) => s.price === 0).map((s) => s.id),
      unlockedMaps: ['kitchen', 'beach'],
      unlockedTrails: TRAILS.filter((t) => t.price === 0).map((t) => t.id),
      unlockedEmotes: EMOTES.filter((e) => e.price === 0).map((e) => e.id),
      unlockedCosmetics: [],
      equippedCosmetics: {},
      unlockedPassives: [],
      unlockedPets: [],
      selectedPet: null,
      winStreak: 0,
      leaderboard: [],
      unlockedAchievements: [],
      redeemedPromoCodes: [],
      tutorialCompleted,
      skinResetV2: true,
    };
    this.save(wiped);
    return wiped;
  }

  static recordRun(
    save: SaveData,
    run: {
      characterId: SaveData['selectedCharacter'];
      skinId: string;
      mapId: SaveData['selectedMap'];
      mode: SaveData['selectedMode'];
      victory: boolean;
      score: number;
      maxWeight: number;
      survivalTime: number;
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
    },
  ): {
    save: SaveData;
    isNewRecord: boolean;
    newlyUnlockedAchievements: string[];
    newlyUnlockedCosmetics: CosmeticId[];
    coinBreakdown: CoinBreakdown;
    winStreak: number;
  } {
    const prevBest = save.leaderboard.reduce((m, e) => Math.max(m, e.score), 0);
    const isNewRecord = run.score > prevBest && run.score > 0;

    const wonRun = run.mode === 'special' ? run.victory : run.maxWeight >= 140;
    const nextWinStreak = wonRun ? (save.winStreak || 0) + 1 : 0;

    const coinMultApplied = run.usedCoinBooster20 ?? Boolean(save.activeBoosters?.coinMult20);
    const coinBreakdown = computeMatchCoinBreakdown({
      score: run.score,
      survivalTime: run.survivalTime,
      arenaCoins: run.arenaCoins,
      isOnline: false,
      victory: run.victory,
      winStreak: nextWinStreak,
      coinBooster20: coinMultApplied,
      mapId: run.mapId,
      petId: save.selectedPet,
    });

    const entry: LeaderboardEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      characterId: run.characterId,
      skinId: run.skinId,
      mapId: run.mapId,
      mode: run.mode,
      score: run.score,
      maxWeight: Math.round(run.maxWeight),
      survivalTime: Math.round(run.survivalTime),
      date: todayKey(),
    };

    const nextLeaderboard = [...save.leaderboard, entry]
      .sort((a, b) => b.maxWeight - a.maxWeight || b.score - a.score)
      .slice(0, 10);

    const roundedWeight = Math.round(run.maxWeight);
    const roundedTime = Math.round(run.survivalTime);
    const nextStats = {
      totalJunkEaten: save.stats.totalJunkEaten + run.junkEaten,
      totalBurgersEaten: save.stats.totalBurgersEaten + run.burgersEaten,
      maxWeightEver: Math.max(save.stats.maxWeightEver, roundedWeight),
      maxComboEver: Math.max(save.stats.maxComboEver, run.maxCombo),
      bossesSurvived: save.stats.bossesSurvived + run.bossesSurvived,
      gamesPlayed: save.stats.gamesPlayed + 1,
      bestSurvivalTime: Math.max(save.stats.bestSurvivalTime ?? 0, roundedTime),
      onlineWins: save.stats.onlineWins ?? 0,
      waveJumps: (save.stats.waveJumps ?? 0) + Math.max(0, run.waveJumps ?? 0),
      specialChallengesCompleted:
        (save.stats.specialChallengesCompleted ?? 0) +
        (run.specialChallengeCompleted ? 1 : 0),
      beachMaxWeight:
        run.mapId === 'beach'
          ? Math.max(save.stats.beachMaxWeight ?? 0, roundedWeight)
          : save.stats.beachMaxWeight ?? 0,
      winsByCharacter: {
        ...(save.stats.winsByCharacter ?? {
          yura: 0,
          sanya: 0,
          dima: 0,
          ilya: 0,
          svyatik: 0,
        }),
        ...(run.victory
          ? {
              [run.characterId]:
                (save.stats.winsByCharacter?.[run.characterId] ?? 0) + 1,
            }
          : {}),
      },
    };

    const nextQuests = save.dailyQuests.map((qp) => {
      const def = DAILY_QUEST_POOL.find((d) => d.id === qp.id);
      if (!def || qp.claimed) return qp;
      let delta = 0;
      let absolute = qp.progress;
      switch (def.type) {
        case 'eat_junk':
          delta = run.junkEaten;
          absolute = qp.progress + delta;
          break;
        case 'eat_burgers':
          delta = run.burgersEaten;
          absolute = qp.progress + delta;
          break;
        case 'survive_no_hit':
          absolute = Math.max(qp.progress, Math.floor(run.maxNoHitStreak));
          break;
        case 'reach_weight':
          absolute = Math.max(qp.progress, Math.floor(run.maxWeight));
          break;
        case 'play_games':
          absolute = qp.progress + 1;
          break;
      }
      return { ...qp, progress: Math.min(def.target, absolute) };
    });

    const newlyUnlockedAchievements: string[] = [];
    let bonusCoins = 0;
    const nextUnlockedAchs = [...save.unlockedAchievements];
    for (const ach of ACHIEVEMENTS) {
      if (nextUnlockedAchs.includes(ach.id)) continue;
      let val = 0;
      if (ach.type === 'total_junk') val = nextStats.totalJunkEaten;
      if (ach.type === 'max_weight') val = nextStats.maxWeightEver;
      if (ach.type === 'max_combo') val = nextStats.maxComboEver;
      if (ach.type === 'boss_survived') val = nextStats.bossesSurvived;
      if (ach.type === 'skins_owned') {
        const starterIds = new Set(SKINS.filter((s) => s.price === 0).map((s) => s.id));
        val = save.unlockedSkins.filter((id) => !starterIds.has(id)).length;
      }
      if (val >= ach.target) {
        nextUnlockedAchs.push(ach.id);
        newlyUnlockedAchievements.push(ach.id);
        bonusCoins += ach.rewardCoins;
      }
    }

    const nextSpecialChallenge =
      run.specialChallengeCompleted && save.specialChallenge && !save.specialChallenge.claimed
        ? { ...save.specialChallenge, completed: true }
        : save.specialChallenge;
    const completedTodayDate =
      run.mode === 'special' && run.specialChallengeCompleted
        ? getLocalDateKey()
        : (save.specialChallengeCompletedDate ?? null);

    const candidateSave: SaveData = {
      ...save,
      coins: save.coins + coinBreakdown.totalCoins + bonusCoins,
      winStreak: nextWinStreak,
      leaderboard: nextLeaderboard,
      stats: nextStats,
      dailyQuests: nextQuests,
      specialChallenge: nextSpecialChallenge,
      specialChallengeCompletedDate: completedTodayDate,
      activeBoosters: {
        coinMult20: coinMultApplied ? false : Boolean(save.activeBoosters?.coinMult20),
        startWeight15: run.usedStartWeight15 ? false : Boolean(save.activeBoosters?.startWeight15),
      },
      unlockedAchievements: nextUnlockedAchs,
    };

    const cosEval = evaluateCosmeticUnlocks(candidateSave);
    const updated: SaveData = {
      ...candidateSave,
      unlockedCosmetics: cosEval.unlockedCosmetics,
    };

    this.save(updated);
    return {
      save: updated,
      isNewRecord,
      newlyUnlockedAchievements,
      newlyUnlockedCosmetics: cosEval.newlyUnlocked,
      coinBreakdown,
      winStreak: nextWinStreak,
    };
  }

  static recordOnlineMatch(
    save: SaveData,
    params: {
      won: boolean;
      maxWeight: number;
      coinsEarned: number;
      mapId?: MapId;
      survivalTime?: number;
      characterId?: CharacterId;
      rankedEligible?: boolean;
      isMvp?: boolean;
      isDraw?: boolean;
    },
  ): {
    save: SaveData;
    newlyUnlockedCosmetics: CosmeticId[];
    trophyDelta: number;
    mvpBonus: number;
    bronzeProtected: boolean;
    promotions: LeaguePromotionInfo[];
  } {
    const roundedWeight = Math.round(params.maxWeight);
    const prevWinsByChar = save.stats.winsByCharacter ?? {
      yura: 0,
      sanya: 0,
      dima: 0,
      ilya: 0,
      svyatik: 0,
    };
    const nextStats = {
      ...save.stats,
      maxWeightEver: Math.max(save.stats.maxWeightEver, roundedWeight),
      bestSurvivalTime: Math.max(
        save.stats.bestSurvivalTime ?? 0,
        Math.round(params.survivalTime ?? 0),
      ),
      onlineWins: (save.stats.onlineWins ?? 0) + (params.won ? 1 : 0),
      gamesPlayed: save.stats.gamesPlayed + 1,
      beachMaxWeight:
        params.mapId === 'beach'
          ? Math.max(save.stats.beachMaxWeight ?? 0, roundedWeight)
          : save.stats.beachMaxWeight ?? 0,
      winsByCharacter:
        params.won && params.characterId
          ? {
              ...prevWinsByChar,
              [params.characterId]: (prevWinsByChar[params.characterId] ?? 0) + 1,
            }
          : prevWinsByChar,
    };

    const candidate: SaveData = {
      ...save,
      coins: save.coins + Math.max(0, params.coinsEarned),
      winStreak: params.won ? (save.winStreak || 0) + 1 : 0,
      stats: nextStats,
    };

    const trophyOutcome = applyOnlineTrophiesAndLeagues(candidate, {
      rankedEligible: Boolean(params.rankedEligible),
      won: params.won,
      isMvp: Boolean(params.isMvp),
      isDraw: Boolean(params.isDraw),
    });

    const cosEval = evaluateCosmeticUnlocks(trophyOutcome.save);
    const updated: SaveData = {
      ...trophyOutcome.save,
      unlockedCosmetics: cosEval.unlockedCosmetics,
    };
    this.save(updated);
    return {
      save: updated,
      newlyUnlockedCosmetics: cosEval.newlyUnlocked,
      trophyDelta: trophyOutcome.delta,
      mvpBonus: trophyOutcome.mvpBonus,
      bronzeProtected: trophyOutcome.bronzeProtected,
      promotions: trophyOutcome.promotions,
    };
  }
}
