import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_GOD_PROMO_CODE,
  ADMIN_GOD_PROMO_COINS,
  applyAdminGodPromoToSave,
  applyMovementWeightLoss,
  buyEmoteInSave,
  buyFighterPassiveInSave,
  buyMapInSave,
  buyPetInSave,
  buySkinInSave,
  canTriggerQuip,
  checkModeOutcome,
  claimCharacterIndexRewardInSave,
  claimMasterIndexPetInSave,
  clampWeight,
  computeBellyBumpImpulse,
  computeBossSpawnInterval,
  computeCaseDuplicateRefund,
  computeComboMultiplier,
  computeDebuffInterval,
  computeDifficultyFactor,
  computeEffectivePlatformRadius,
  computeJunkReward,
  computeKnockbackImpulse,
  computeMatchCoinBreakdown,
  computeOnlineTrophyDelta,
  computePlayerStats,
  computeShockwavePush,
  computeVeggieComboDamage,
  evaluateCosmeticUnlocks,
  evaluateOnlineMatchEnd,
  EXOTIC_RADIAL_CARD_CLASS,
  formatKeyCodeLabel,
  getAllowedOnlineFormats,
  getCharacterIndexProgress,
  getCosmeticQuestProgress,
  getEffectiveFighterPassives,
  getEmoteDisplayKey,
  getFighterPassives,
  getFullIndexProgress,
  getLootCaseOdds,
  getNextDay7CalendarPet,
  getNormalizedCalendarState,
  getPetGameplayBuffs,
  getSkinAbilityDef,
  getTeamTargetWeight,
  getWeightTierKey,
  isOnlineFormatAllowed,
  isPassiveUnlockedInSave,
  openLootCaseInSave,
  resolveVoteOutcome,
  rollAlienSlimeMultiplier,
  rollDemonBatsMultiplier,
  spinWheelInSave,
  toggleEquipCosmeticInSave,
} from './rules';
import {
  claimDailyQuestInSave,
  claimSpecialChallengeInSave,
  completeTutorialInSave,
  createDefaultSave,
  mergeSaveData,
  refreshSpecialChallengeIfReady,
  SaveSystem,
} from './SaveSystem';
import { TRANSLATIONS } from './i18n';
import {
  isFirestoreQuotaCooldownActive,
  isFirestoreQuotaError,
  markFirestoreQuotaExhausted,
  registerQuotaManagedUnsub,
  resetFirestoreQuotaCooldownForTests,
} from './FirebaseService';
import {
  addBotInFirestoreRoom,
  findOrCreateOnlineFirestoreRoom,
  leaveFirestoreRoom,
  startMatchInFirestoreRoom,
  subscribeFirestoreRoom,
} from './FirestoreRooms';
import {
  ACHIEVEMENTS,
  ARENA_COIN_RANGE,
  CHARACTER_ORDER,
  COSMETICS,
  DAILY_ALL_COMPLETE_BONUS,
  DAILY_QUEST_POOL,
  DEFAULT_KEYBINDINGS,
  DEBUFF_ORDER,
  DEFEAT_ANIMS,
  EMOTES,
  GAME_CONSTANTS,
  JUNK_FOODS,
  LOOT_CASES,
  MAPS,
  MAP_ORDER,
  MATCH_DURATIONS,
  PETS,
  PET_ORDER,
  SKIN_ABILITIES,
  SKINS,
  SPECIAL_CHALLENGES,
  TRAILS,
  VICTORY_ANIMS,
  WHEEL_SECTORS,
} from './data';

test('weight grows infinitely while visual belly/limb/cheek scale caps at 400 kg', () => {
  assert.equal(clampWeight(-10), 0);
  assert.equal(clampWeight(500), 500);
  assert.equal(clampWeight(1250), 1250);

  const thin = computePlayerStats(45);
  const heavy = computePlayerStats(150);
  const maxVisual = computePlayerStats(400);
  const ultraHeavy = computePlayerStats(950);

  assert.ok(thin.moveSpeed > heavy.moveSpeed);
  assert.ok(thin.jumpForce > heavy.jumpForce);
  assert.ok(heavy.knockbackResist > thin.knockbackResist);
  assert.ok(heavy.bellyScale > thin.bellyScale);
  assert.ok(heavy.pointsPerKg > thin.pointsPerKg);
  assert.ok(computeKnockbackImpulse(12, 45) > computeKnockbackImpulse(12, 150));

  assert.equal(ultraHeavy.bellyScale, maxVisual.bellyScale);
  assert.equal(ultraHeavy.limbScale, maxVisual.limbScale);
  assert.equal(ultraHeavy.cheekScale, maxVisual.cheekScale);
  assert.ok(ultraHeavy.pointsPerKg > maxVisual.pointsPerKg);
});

test('all 5 fighter passives modify stats and impulses accurately', () => {
  const yura = getFighterPassives('yura');
  const sanya = getFighterPassives('sanya');
  const dima = getFighterPassives('dima');
  const ilya = getFighterPassives('ilya');
  const svyatik = getFighterPassives('svyatik');

  assert.equal(yura.passiveMagnetRadius, 4.2);
  assert.equal(sanya.knockbackTakenMult, 0.65);
  assert.equal(sanya.shockwavePushMult, 0.65);
  assert.equal(dima.moveSpeedMult, 1.1);
  assert.equal(dima.jumpForceMult, 1.15);
  assert.equal(ilya.rareFoodBonusMult, 1.15);
  assert.equal(svyatik.autoShieldCooldownSec, 35);

  const dimaStats = computePlayerStats(80, 'dima');
  const baseStats = computePlayerStats(80, 'yura');
  assert.ok(dimaStats.moveSpeed > baseStats.moveSpeed);
  assert.ok(dimaStats.jumpForce > baseStats.jumpForce);

  assert.ok(
    computeShockwavePush(3, 0, 0, 0, 80, 'sanya').vx <
      computeShockwavePush(3, 0, 0, 0, 80, 'yura').vx,
  );
});

test('combo multiplier and double points scale junk food score properly', () => {
  assert.equal(computeComboMultiplier(1), 1);
  assert.equal(computeComboMultiplier(3), 1.5);
  assert.equal(computeComboMultiplier(5), 2);
  assert.equal(computeComboMultiplier(20), 5);

  const single = computeJunkReward(60, 60, 1, false);
  const doubled = computeJunkReward(60, 60, 1, true);
  assert.equal(doubled, single * 2);
});

test('mode win and loss conditions trigger accurately for endless and special challenge', () => {
  assert.equal(
    checkModeOutcome({ mode: 'endless', weight: 39, elapsedTime: 20, fellOff: false }).reason,
    'too_thin',
  );
  assert.equal(
    checkModeOutcome({ mode: 'endless', weight: 100, elapsedTime: 20, fellOff: true }).reason,
    'fell_off',
  );
  assert.deepEqual(
    checkModeOutcome({
      mode: 'special',
      weight: 120,
      elapsedTime: 50,
      fellOff: false,
      specialCompleted: true,
    }),
    { ended: true, victory: true, reason: 'special_complete' },
  );
  assert.deepEqual(
    checkModeOutcome({
      mode: 'special',
      weight: 90,
      elapsedTime: 40,
      fellOff: false,
      specialFailed: true,
    }),
    { ended: true, victory: false, reason: 'special_failed' },
  );
  assert.equal(
    checkModeOutcome({ mode: 'endless', weight: 60, elapsedTime: 10, fellOff: false }).ended,
    false,
  );
});

test('difficulty and debuff interval scale with player weight and map shrink works', () => {
  assert.ok(computeDifficultyFactor(40, 'endless') > computeDifficultyFactor(5, 'endless'));
  assert.ok(computeDifficultyFactor(10, 'special') > computeDifficultyFactor(10, 'endless'));
  assert.ok(
    computeDifficultyFactor(40, 'endless', 420) > computeDifficultyFactor(40, 'endless', 60),
  );

  assert.ok(computeDebuffInterval(60, 0) >= 35 && computeDebuffInterval(60, 1) <= 50);
  assert.ok(computeDebuffInterval(450, 0.5) < computeDebuffInterval(60, 0.5));

  const earlyLava = computeEffectivePlatformRadius('lava', 5);
  const lateLava = computeEffectivePlatformRadius('lava', 60);
  assert.ok(lateLava < earlyLava);
  assert.equal(
    computeEffectivePlatformRadius('kitchen', 60),
    computeEffectivePlatformRadius('kitchen', 0),
  );
});

test('shop purchases deduct coins and unlock skins/maps safely preserving legacy IDs', () => {
  const save = createDefaultSave('en');
  save.coins = 7000;

  const failBuy = buySkinInSave(save, 'yura_god'); // costs 200000
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.save.coins, 7000);

  const okBuy = buySkinInSave(save, 'yura_sport'); // costs 6500
  assert.equal(okBuy.ok, true);
  assert.equal(okBuy.save.coins, 500);
  assert.ok(okBuy.save.unlockedSkins.includes('yura_sport'));

  save.coins = 1200;
  const mapBuy = buyMapInSave(save, 'space'); // costs 1000
  assert.equal(mapBuy.ok, true);
  assert.equal(mapBuy.save.coins, 200);
  assert.equal(mapBuy.save.selectedMap, 'space');
});

test('boss spawn interval scales from 100s down to 45s and accelerates at high weight', () => {
  assert.equal(GAME_CONSTANTS.EMOTE_COOLDOWN_SEC, 4);
  assert.equal(GAME_CONSTANTS.BOSS_FIRST_INTERVAL, 100);
  assert.equal(GAME_CONSTANTS.BOSS_MIN_INTERVAL, 45);

  assert.equal(computeBossSpawnInterval(0), 100);
  assert.equal(computeBossSpawnInterval(60), 85);
  assert.equal(computeBossSpawnInterval(120), 70);
  assert.equal(computeBossSpawnInterval(240), 45);
  assert.equal(computeBossSpawnInterval(600), 45);

  assert.ok(computeBossSpawnInterval(120, 400) < computeBossSpawnInterval(120, 60));

  const pushLight = computeShockwavePush(3, 0, 0, 0, 55);
  const pushHeavy = computeShockwavePush(3, 0, 0, 0, 150);
  assert.ok(pushLight.vx > 0);
  assert.equal(pushLight.vz, 0);
  assert.ok(pushLight.vy > 0);
  assert.ok(pushLight.vx > pushHeavy.vx);
});

test('belly bump impulse scales by weight ratio, dash, and Miro resistance', () => {
  const bump = computeBellyBumpImpulse({
    weightA: 240,
    weightB: 80,
    xA: 0,
    zA: 0,
    xB: 1,
    zB: 0,
    charA: 'yura',
    charB: 'dima',
    dashingA: true,
    dashingB: false,
  });
  assert.ok(bump.impulseOnB > bump.impulseOnA);

  const bumpVsMiro = computeBellyBumpImpulse({
    weightA: 240,
    weightB: 80,
    xA: 0,
    zA: 0,
    xB: 1,
    zB: 0,
    charA: 'yura',
    charB: 'sanya',
    dashingA: true,
    dashingB: false,
  });
  assert.ok(bumpVsMiro.impulseOnB < bump.impulseOnB);
});

test('wheel of fortune handles free 24h spin, 300-coin spin, boosters, and trail fallback', () => {
  assert.equal(WHEEL_SECTORS.length, 8);
  const save = createDefaultSave('ru');
  save.coins = 500;
  const now = 1_000_000;

  // Free spin picks sector 0 (+100 coins)
  const freeSpin = spinWheelInSave(save, () => 0.01, now);
  assert.equal(freeSpin.ok, true);
  assert.equal(freeSpin.outcome?.usedFreeSpin, true);
  assert.equal(freeSpin.outcome?.coinsAwarded, 100);
  assert.equal(freeSpin.outcome?.save.coins, 600);
  assert.equal(freeSpin.outcome?.save.wheel.nextFreeSpinAt, now + GAME_CONSTANTS.WHEEL_FREE_COOLDOWN_MS);

  // Next spin within 24h deducts 300 coins and grants +20% coin booster (sector 4)
  const paidSpin = spinWheelInSave(freeSpin.outcome!.save, () => 4 / 8 + 0.01, now + 5000);
  assert.equal(paidSpin.ok, true);
  assert.equal(paidSpin.outcome?.usedFreeSpin, false);
  assert.equal(paidSpin.outcome?.boosterGranted, 'coinMult20');
  assert.equal(paidSpin.outcome?.save.coins, 300);
  assert.equal(paidSpin.outcome?.save.activeBoosters.coinMult20, true);

  // Spin with all epic trails owned grants 1000 coins compensation (sector 7)
  const richSave = { ...paidSpin.outcome!.save, unlockedTrails: TRAILS.map((t) => t.id) };
  const compSpin = spinWheelInSave(richSave, () => 7 / 8 + 0.01, now + 10_000);
  assert.equal(compSpin.ok, true);
  assert.equal(compSpin.outcome?.compensatedCoins, 1000);
  assert.equal(compSpin.outcome?.save.coins, 1000);

  // Spin fails cleanly when free spin is on cooldown and coins < 300
  const brokeSave = { ...compSpin.outcome!.save, coins: 150 };
  const failSpin = spinWheelInSave(brokeSave, () => 0.5, now + 20_000);
  assert.equal(failSpin.ok, false);
  assert.equal(failSpin.reason, 'no_coins');
});

test('daily special challenge claim sets 24h timer and refreshes after expiry', () => {
  assert.equal(SPECIAL_CHALLENGES.length, 21);
  const save = createDefaultSave('ru');
  save.specialChallenge.completed = true;

  const now = 5_000_000;
  const claimed = claimSpecialChallengeInSave(save, now);
  assert.equal(claimed.gainedCoins, 400);
  assert.equal(claimed.save.coins, save.coins + 400);
  assert.equal(claimed.save.specialChallenge.claimed, true);

  const beforeExpiry = refreshSpecialChallengeIfReady(claimed.save, now + 1000);
  assert.equal(beforeExpiry.specialChallenge.claimed, true);

  const afterExpiry = refreshSpecialChallengeIfReady(
    claimed.save,
    now + GAME_CONSTANTS.SPECIAL_CHALLENGE_COOLDOWN_MS + 10,
  );
  assert.equal(afterExpiry.specialChallenge.claimed, false);
  assert.equal(afterExpiry.specialChallenge.completed, false);
  assert.notEqual(afterExpiry.specialChallenge.challengeId, claimed.save.specialChallenge.challengeId);
});

test('balanced coin rewards, boosters, streaks, arena coins, quests, and achievements match spec', () => {
  const solo = computeMatchCoinBreakdown({
    score: 300,
    survivalTime: 50,
    arenaCoins: 15,
    isOnline: false,
    victory: false,
    winStreak: 1,
    coinBooster20: true,
  });
  assert.equal(solo.baseCoins, 35);
  assert.equal(solo.scoreCoins, 20);
  assert.equal(solo.survivalCoins, 10);
  assert.equal(solo.arenaCoins, 15);
  assert.equal(solo.streakMultiplier, 1);
  assert.equal(solo.boosterBonusCoins, 16);
  assert.equal(solo.totalCoins, 96);

  const streak2 = computeMatchCoinBreakdown({
    score: 150,
    survivalTime: 20,
    isOnline: true,
    place: 1,
    winStreak: 2,
  });
  assert.equal(streak2.placementCoins, 150);
  assert.equal(streak2.streakMultiplier, 1.2);
  assert.equal(streak2.totalCoins, Math.round((35 + 10 + 4 + 150) * 1.2));

  assert.deepEqual(ARENA_COIN_RANGE, { min: 5, max: 10 });
  const goldenBurger = JUNK_FOODS.find((j) => j.id === 'golden_burger');
  assert.equal(goldenBurger?.coins, 10);
  assert.equal(DAILY_ALL_COMPLETE_BONUS, 150);

  const save = createDefaultSave('ru');
  save.dailyQuests = save.dailyQuests.map((q) => {
    const def = DAILY_QUEST_POOL.find((d) => d.id === q.id)!;
    return { ...q, progress: def.target, claimed: false };
  });
  const c1 = claimDailyQuestInSave(save, save.dailyQuests[0].id);
  const c2 = claimDailyQuestInSave(c1.save, save.dailyQuests[1].id);
  const c3 = claimDailyQuestInSave(c2.save, save.dailyQuests[2].id);
  assert.equal(c3.bonusGranted, true);
});

test('characters and skins are renamed across all languages and i18n coverage is complete', () => {
  assert.equal(getWeightTierKey(50), 'tiny');
  assert.equal(getWeightTierKey(80), 'light');
  assert.equal(getWeightTierKey(110), 'chubby');
  assert.equal(getWeightTierKey(150), 'heavy');
  assert.equal(getWeightTierKey(200), 'legend');

  const legacyForbidden =
    /(Юра|Дима|Саня|Илья|Святик|Yura|Dima|Sanya|Ilya|Svyatik|BlackFriday|Lupychinho|Lesik|MyRuFF1x|Sahurnya)/i;

  for (const lang of ['ru', 'en', 'es'] as const) {
    const dict = TRANSLATIONS[lang];
    assert.equal(dict.charactersData.yura.name, 'Bob');
    assert.equal(dict.charactersData.sanya.name, 'Miro');
    assert.equal(dict.charactersData.dima.name, 'Oliver');
    assert.equal(dict.charactersData.ilya.name, 'Kiro');
    assert.equal(dict.charactersData.svyatik.name, 'Kiwi');

    for (const cid of CHARACTER_ORDER) {
      assert.equal(legacyForbidden.test(dict.charactersData[cid].name), false);
      assert.equal(legacyForbidden.test(dict.charactersData[cid].bio), false);
      assert.ok(dict.passives[cid]?.name && dict.passives[cid]?.desc);
    }

    for (const ability of Object.values(SKIN_ABILITIES)) {
      assert.ok(dict.skinAbilities[ability.id]?.name && dict.skinAbilities[ability.id]?.desc);
    }

    for (const d of DEBUFF_ORDER) {
      assert.ok(dict.hud.debuffs[d]?.name && dict.hud.debuffs[d]?.desc);
    }

    for (const sc of SPECIAL_CHALLENGES) {
      assert.ok(dict.questsLabels.specialChallenges[sc.id], `Missing ${sc.id} in ${lang}`);
    }

    for (const sec of WHEEL_SECTORS) {
      assert.ok(dict.wheel.sectors[sec.id]?.short && dict.wheel.sectors[sec.id]?.full);
    }

    for (const skin of SKINS) {
      const skinName = dict.skinsNames[skin.id];
      assert.ok(skinName, `Missing skin translation ${skin.id} in ${lang}`);
      assert.equal(legacyForbidden.test(skinName), false);
    }
    for (const cos of COSMETICS) {
      assert.ok(dict.cosmeticsData[cos.id]?.name && dict.cosmeticsData[cos.id]?.desc);
    }
    for (const mapId of MAP_ORDER) {
      assert.ok(dict.mapsData[mapId]?.name);
    }
    for (const q of DAILY_QUEST_POOL) {
      assert.ok(dict.questsLabels.questDesc[q.id]);
    }
    for (const a of ACHIEVEMENTS) {
      assert.ok(dict.questsLabels.achTitle[a.id]);
    }
    for (const em of EMOTES) {
      assert.ok(dict.emotesData[em.id]?.name && dict.emotesData[em.id]?.desc);
    }
    for (const va of VICTORY_ANIMS) {
      assert.ok(dict.victoryAnimsData[va.id]?.name && dict.victoryAnimsData[va.id]?.desc);
    }
    for (const da of DEFEAT_ANIMS) {
      assert.ok(dict.defeatAnimsData[da.id]?.name && dict.defeatAnimsData[da.id]?.desc);
    }
    assert.ok(dict.podium.titleVictory && dict.podium.titleDefeat && dict.podium.continueToResults);
  }
});

test('character quip 5s cooldown, purchasable dance emotes, and default podium anims behave accurately', () => {
  assert.equal(GAME_CONSTANTS.QUIP_COOLDOWN_SEC, 5);
  assert.equal(canTriggerQuip(0.5, -999), true);
  assert.equal(canTriggerQuip(4.9, 0.5), false);
  assert.equal(canTriggerQuip(5.5, 0.5), true);

  const save = createDefaultSave('ru');
  assert.deepEqual(save.unlockedEmotes, ['wave', 'flip', 'breakdance']);
  assert.equal(save.selectedVictoryAnim, 'victory_dance');
  assert.equal(save.selectedDefeatAnim, 'defeat_sigh');

  save.coins = 600;
  const failDance = buyEmoteInSave(save, 'breakbeat'); // costs 700
  assert.equal(failDance.ok, false);
  assert.equal(failDance.save.coins, 600);

  save.coins = 2000;
  const buyDance = buyEmoteInSave(save, 'breakbeat'); // costs 700
  assert.equal(buyDance.ok, true);
  assert.equal(buyDance.save.coins, 1300);
  assert.ok(buyDance.save.unlockedEmotes.includes('breakbeat'));

  // Buying already-owned dance succeeds without double-deducting coins
  const rebuy = buyEmoteInSave(buyDance.save, 'breakbeat');
  assert.equal(rebuy.ok, true);
  assert.equal(rebuy.save.coins, 1300);
});

test('15 new skins exist across all 5 fighters and 6 wearable cosmetics unlock & equip in 3 slots', () => {
  assert.equal(SKINS.length, 32);
  for (const cid of CHARACTER_ORDER) {
    assert.ok(SKINS.filter((s) => s.characterId === cid).length >= 6);
  }
  assert.equal(COSMETICS.length, 6);

  // Locked cosmetic cannot be equipped
  const base = createDefaultSave('ru');
  const blocked = toggleEquipCosmeticInSave(base, 'cos_burger_crown');
  assert.equal(blocked.ok, false);

  // Progress & automatic unlocks
  base.stats.maxWeightEver = 210;
  base.stats.waveJumps = 50;
  base.stats.onlineWins = 5;
  base.stats.bestSurvivalTime = 185;
  base.stats.specialChallengesCompleted = 5;
  base.stats.beachMaxWeight = 160;

  for (const cos of COSMETICS) {
    const prog = getCosmeticQuestProgress(base, cos);
    assert.ok(prog >= cos.questTarget, `${cos.id} should be completed`);
  }

  const evalRes = evaluateCosmeticUnlocks(base);
  assert.equal(evalRes.newlyUnlocked.length, 6);
  assert.equal(evalRes.unlockedCosmetics.length, 6);

  // Equip hat + back + shoes simultaneously, and replace hat with another hat
  let s = { ...base, unlockedCosmetics: evalRes.unlockedCosmetics };
  s = toggleEquipCosmeticInSave(s, 'cos_burger_crown').save;
  s = toggleEquipCosmeticInSave(s, 'cos_jetpack').save;
  s = toggleEquipCosmeticInSave(s, 'cos_shark_slippers').save;
  assert.deepEqual(s.equippedCosmetics, {
    hat: 'cos_burger_crown',
    back: 'cos_jetpack',
    shoes: 'cos_shark_slippers',
  });

  // Equipping propeller cap replaces hat while keeping back & shoes
  s = toggleEquipCosmeticInSave(s, 'cos_propeller_cap').save;
  assert.deepEqual(s.equippedCosmetics, {
    hat: 'cos_propeller_cap',
    back: 'cos_jetpack',
    shoes: 'cos_shark_slippers',
  });

  // Toggling equipped item off clears its slot
  s = toggleEquipCosmeticInSave(s, 'cos_propeller_cap').save;
  assert.equal(s.equippedCosmetics.hat, null);

  // recordOnlineMatch increments onlineWins & unlocks cape at 5 wins
  let onlineSave = createDefaultSave('en');
  for (let i = 0; i < 5; i++) {
    onlineSave = SaveSystem.recordOnlineMatch(onlineSave, {
      won: true,
      maxWeight: 170,
      coinsEarned: 100,
      mapId: 'beach',
      survivalTime: 120,
    }).save;
  }
  assert.equal(onlineSave.stats.onlineWins, 5);
  assert.ok(onlineSave.unlockedCosmetics.includes('cos_superhero_cape'));
  assert.ok(onlineSave.unlockedCosmetics.includes('cos_shark_slippers'));
});

test('per-fighter passives lock by default, unlock after 5 wins + 4999 coins, and endless never wins', () => {
  let save = createDefaultSave('ru');
  assert.deepEqual(save.unlockedPassives, []);
  assert.equal(isPassiveUnlockedInSave(save, 'yura'), false);

  // Neutral stats when passive is locked
  const lockedPassive = getEffectiveFighterPassives('dima', false);
  assert.equal(lockedPassive.moveSpeedMult, 1);
  assert.equal(lockedPassive.jumpForceMult, 1);
  assert.equal(getEffectiveFighterPassives('svyatik', false).autoShieldCooldownSec, 0);

  // Cannot buy passive before 5 wins
  save.coins = 10_000;
  save.stats.winsByCharacter.yura = 4;
  assert.equal(buyFighterPassiveInSave(save, 'yura').ok, false);

  // 5th win via recordRun or recordOnlineMatch unlocks ability to buy
  save = SaveSystem.recordRun(save, {
    characterId: 'yura',
    skinId: 'yura_fat',
    mapId: 'kitchen',
    mode: 'special',
    victory: true,
    score: 500,
    maxWeight: 160,
    survivalTime: 60,
    junkEaten: 15,
    burgersEaten: 6,
    maxNoHitStreak: 12,
    maxCombo: 4,
    bossesSurvived: 1,
    arenaCoins: 20,
  }).save;
  assert.equal(save.stats.winsByCharacter.yura, 5);

  const bought = buyFighterPassiveInSave(save, 'yura');
  assert.equal(bought.ok, true);
  assert.equal(bought.save.coins, save.coins - GAME_CONSTANTS.PASSIVE_UNLOCK_PRICE);
  assert.equal(isPassiveUnlockedInSave(bought.save, 'yura'), true);

  // Endless mode never triggers victory even at very high weight
  const endlessHigh = checkModeOutcome({
    mode: 'endless',
    weight: 999,
    elapsedTime: 400,
    fellOff: true,
  });
  assert.equal(endlessHigh.ended, true);
  assert.equal(endlessHigh.victory, false);
});

test('all 9 maps including 4 new arenas exist with correct prices, mechanics, and shrink behavior', () => {
  assert.equal(MAP_ORDER.length, 9);
  assert.equal(MAPS.cyber_arena.price, 2500);
  assert.equal(MAPS.cyber_arena.mechanic, 'moving');
  assert.equal(MAPS.ice_peak.price, 1500);
  assert.equal(MAPS.ice_peak.mechanic, 'slippery');
  assert.equal(MAPS.abandoned_castle.price, 2800);
  assert.equal(MAPS.abandoned_castle.mechanic, 'shrinking');
  assert.equal(MAPS.candy_land.price, 4200);
  assert.equal(MAPS.candy_land.mechanic, 'low_gravity');

  assert.ok(
    computeEffectivePlatformRadius('abandoned_castle', 65) <
      computeEffectivePlatformRadius('abandoned_castle', 0),
  );
});

test('fortune wheel uses 8 ordered sectors and keybindings format/persist across saves', () => {
  assert.deepEqual(
    WHEEL_SECTORS.map((s) => s.id),
    [
      'coins_100',
      'coins_200',
      'coins_400',
      'coins_800',
      'booster_coins_20',
      'booster_weight_15',
      'trail_rare',
      'trail_epic',
    ],
  );

  const save = createDefaultSave('ru');
  assert.deepEqual(save.keybindings, DEFAULT_KEYBINDINGS);
  assert.equal(formatKeyCodeLabel('KeyW', 'ru'), 'W');
  assert.equal(formatKeyCodeLabel('Space', 'ru'), 'ПРОБЕЛ');
  assert.equal(formatKeyCodeLabel('Space', 'en'), 'SPACE');
  assert.equal(formatKeyCodeLabel('ShiftLeft', 'ru'), 'SHIFT');
  assert.equal(formatKeyCodeLabel('Digit4', 'en'), '4');

  const customKb = { ...DEFAULT_KEYBINDINGS, emote2: 'KeyQ', jump: 'KeyF' };
  assert.equal(getEmoteDisplayKey('flip', '2', customKb, 'ru'), 'Q');
  assert.equal(getEmoteDisplayKey('moonwalk', '5', customKb, 'ru'), '5');

  // Ensure Russian UI uses Кланы instead of Банды
  assert.equal(TRANSLATIONS.ru.clans.button, 'Кланы');
  assert.equal(TRANSLATIONS.ru.leaderboardLabels.clansTab, 'Топ Кланов');
});

test('rebalanced veggie poison chain caps multiplier at x2.5 and watermelon at 18 kg', () => {
  assert.equal(computeVeggieComboDamage(1), 4);
  assert.equal(computeVeggieComboDamage(2), 6);
  assert.equal(computeVeggieComboDamage(3), 7);
  assert.equal(computeVeggieComboDamage(4), 9);
  assert.equal(computeVeggieComboDamage(5), 10);
  assert.equal(computeVeggieComboDamage(9), 10);
  assert.equal(computeVeggieComboDamage(1, 8), 8);
  assert.equal(computeVeggieComboDamage(2, 8), 11);
  assert.equal(computeVeggieComboDamage(5, 8), 18);
  assert.equal(computeVeggieComboDamage(9, 8), 18);
  assert.equal(GAME_CONSTANTS.CLEANSE_STREAK_TARGET, 3);
  assert.equal(GAME_CONSTANTS.TUTORIAL_REWARD_COINS, 300);
  assert.equal(GAME_CONSTANTS.MIN_WEIGHT, 40);
  assert.equal(GAME_CONSTANTS.BOSS_MAX_HP, 3);
  assert.equal(GAME_CONSTANTS.BOSS_CHEST_COINS, 150);
  assert.equal(GAME_CONSTANTS.BOSS_CHEST_WEIGHT, 25);

  const fresh = createDefaultSave('ru');
  assert.equal(fresh.tutorialCompleted, false);
  const firstRun = completeTutorialInSave(fresh);
  assert.equal(firstRun.gainedCoins, 300);
  assert.equal(firstRun.save.coins, fresh.coins + 300);
  assert.equal(firstRun.save.tutorialCompleted, true);

  const replayRun = completeTutorialInSave(firstRun.save);
  assert.equal(replayRun.gainedCoins, 0);
  assert.equal(replayRun.save.coins, firstRun.save.coins);
});

test('party size locks online formats accurately, durations cap at 300s, and voting/migration work', () => {
  assert.deepEqual(getAllowedOnlineFormats(1), ['1v1', '2v2', '3v3', '4v4']);
  assert.deepEqual(getAllowedOnlineFormats(2), ['2v2', '3v3', '4v4']);
  assert.deepEqual(getAllowedOnlineFormats(3), ['3v3', '4v4']);
  assert.deepEqual(getAllowedOnlineFormats(4), ['4v4']);

  assert.equal(isOnlineFormatAllowed('1v1', 2), false);
  assert.equal(isOnlineFormatAllowed('2v2', 2), true);
  assert.equal(isOnlineFormatAllowed('2v2', 3), false);
  assert.equal(isOnlineFormatAllowed('4v4', 4), true);

  assert.equal(getTeamTargetWeight('1v1'), 200);
  assert.equal(getTeamTargetWeight('2v2'), 400);
  assert.equal(getTeamTargetWeight('3v3'), 600);
  assert.equal(getTeamTargetWeight('4v4'), 800);

  assert.deepEqual([...MATCH_DURATIONS], [60, 90, 120, 150, 180, 210, 240, 270, 300]);
  assert.equal(Math.max(...MATCH_DURATIONS), 300);

  const voteOptions = [
    { id: 'opt_time', ruleMode: 'time' as const, durationSec: 120 as const },
    { id: 'opt_race', ruleMode: 'target_race' as const, durationSec: 180 as const },
    { id: 'opt_surv', ruleMode: 'survival' as const, durationSec: 240 as const },
  ];
  // Majority winner
  assert.equal(
    resolveVoteOutcome({ p1: 'opt_race', p2: 'opt_race', p3: 'opt_time' }, voteOptions).id,
    'opt_race',
  );
  // Tie break picks deterministically using rng
  assert.equal(
    resolveVoteOutcome({ p1: 'opt_time', p2: 'opt_surv' }, voteOptions, () => 0.99).id,
    'opt_surv',
  );

  // Legacy 'hardcore' in saved state safely migrates to 'endless'
  const migrated = mergeSaveData({ selectedMode: 'hardcore' } as unknown as Parameters<typeof mergeSaveData>[0]);
  assert.equal(migrated.selectedMode, 'endless');
});

test('10 legendary skins map to KeyF abilities, alien slime rolls exact odds, and skinResetV2 wipes paid skins once', () => {
  assert.equal(DEFAULT_KEYBINDINGS.skinAbility, 'KeyF');
  assert.equal(Object.keys(SKIN_ABILITIES).length, 10);

  const legendarySkins = SKINS.filter((s) => s.rarity === 'legendary');
  assert.equal(legendarySkins.length, 10);
  for (const ls of legendarySkins) {
    const ab = getSkinAbilityDef(ls.id);
    assert.ok(ab, `Expected active ability on ${ls.id}`);
    assert.equal(ab.skinId, ls.id);
  }
  assert.equal(getSkinAbilityDef('yura_fat'), null);

  assert.equal(rollAlienSlimeMultiplier(() => 0.2), 1.5);
  assert.equal(rollAlienSlimeMultiplier(() => 0.699), 1.5);
  assert.equal(rollAlienSlimeMultiplier(() => 0.7), 2);
  assert.equal(rollAlienSlimeMultiplier(() => 0.949), 2);
  assert.equal(rollAlienSlimeMultiplier(() => 0.95), 5);
  assert.equal(rollAlienSlimeMultiplier(() => 0.9989), 5);
  assert.equal(rollAlienSlimeMultiplier(() => 0.999), 10);

  assert.equal(rollDemonBatsMultiplier(() => 0.5), 2);
  assert.equal(rollDemonBatsMultiplier(() => 0.949), 2);
  assert.equal(rollDemonBatsMultiplier(() => 0.95), 5);

  assert.equal(SKIN_ABILITIES.bob_god_flash.durationSec, 5);
  assert.equal(SKIN_ABILITIES.bob_god_flash.cooldownSec, 90);
  assert.equal(SKIN_ABILITIES.bob_darklord_magnet.durationSec, 15);
  assert.equal(SKIN_ABILITIES.bob_darklord_magnet.cooldownSec, 30);
  assert.equal(SKIN_ABILITIES.miro_titan_armor.durationSec, 10);
  assert.equal(SKIN_ABILITIES.miro_titan_armor.cooldownSec, 30);
  assert.equal(SKIN_ABILITIES.miro_golem_dome.durationSec, 7);
  assert.equal(SKIN_ABILITIES.miro_golem_dome.cooldownSec, 45);
  assert.equal(SKIN_ABILITIES.oliver_samurai_ghost.durationSec, 15);
  assert.equal(SKIN_ABILITIES.oliver_samurai_ghost.cooldownSec, 40);
  assert.equal(SKIN_ABILITIES.oliver_dragon_gold.durationSec, 1.5);
  assert.equal(SKIN_ABILITIES.oliver_dragon_gold.cooldownSec, 35);
  assert.equal(SKIN_ABILITIES.kiro_emperor_feast.durationSec, 5);
  assert.equal(SKIN_ABILITIES.kiro_emperor_feast.cooldownSec, 35);
  assert.equal(SKIN_ABILITIES.kiro_demon_bats.durationSec, 10);
  assert.equal(SKIN_ABILITIES.kiro_demon_bats.cooldownSec, 45);
  assert.equal(SKIN_ABILITIES.kiwi_alien_slime.durationSec, 6);
  assert.equal(SKIN_ABILITIES.kiwi_alien_slime.cooldownSec, 40);
  assert.equal(SKIN_ABILITIES.kiwi_sun_beams.durationSec, 10);
  assert.equal(SKIN_ABILITIES.kiwi_sun_beams.cooldownSec, 60);

  const burgerBoxOdds = getLootCaseOdds('burger_box');
  assert.equal(burgerBoxOdds.entries.some((e) => e.itemId === 'yura_god'), false);
  const neonOdds = getLootCaseOdds('neon_case');
  assert.equal(neonOdds.entries.find((e) => e.itemId === 'yura_god')?.chance, 0.0022);
  const goldSafeOdds = getLootCaseOdds('gold_safe');
  assert.equal(goldSafeOdds.entries.find((e) => e.itemId === 'yura_god')?.chance, 0.015);

  const oldSave = mergeSaveData({
    coins: 55000,
    unlockedSkins: ['yura_fat', 'yura_god', 'dima_samurai'],
    selectedSkins: {
      yura: 'yura_god',
      sanya: 'sanya_titan',
      dima: 'dima_samurai',
      ilya: 'ilya_emperor',
      svyatik: 'svyatik_alien',
    },
    unlockedPets: ['pet_cyber_dog'],
    unlockedEmotes: ['wave', 'breakbeat'],
    clanId: 'clan_1',
    clanTag: 'FAT',
    skinResetV2: false,
  });

  assert.equal(oldSave.skinResetV2, true);
  assert.deepEqual(oldSave.unlockedSkins.sort(), ['dima_ninja', 'ilya_king', 'sanya_jock', 'svyatik_astro', 'yura_fat']);
  assert.equal(oldSave.selectedSkins.yura, 'yura_fat');
  assert.equal(oldSave.selectedSkins.dima, 'dima_ninja');
  assert.equal(oldSave.coins, 55000);
  assert.deepEqual(oldSave.unlockedPets, ['pet_cyber_dog']);
  assert.ok(oldSave.unlockedEmotes.includes('breakbeat'));
  assert.equal(oldSave.clanId, 'clan_1');

  // Subsequent merge with skinResetV2: true preserves newly purchased skins
  const postWipePurchase = mergeSaveData({
    ...oldSave,
    unlockedSkins: [...oldSave.unlockedSkins, 'yura_god'],
    selectedSkins: { ...oldSave.selectedSkins, yura: 'yura_god' },
    skinResetV2: true,
  });
  assert.ok(postWipePurchase.unlockedSkins.includes('yura_god'));
  assert.equal(postWipePurchase.selectedSkins.yura, 'yura_god');
});

test('evaluateOnlineMatchEnd triggers instant completion on 1v1 elimination, double KO, 4v4 wipeout, and target race', () => {
  const mkPlayer = (id: string, team: 'blue' | 'red') => ({
    id,
    team,
    spectator: false,
    weight: 60,
    maxWeight: 95,
    alive: true,
    isBot: false,
  });

  // 1v1: blue player eliminated via extraStates -> finishes immediately
  const oneVOneRes = evaluateOnlineMatchEnd(
    {
      mode: 'team_battle',
      format: '1v1',
      ruleMode: 'survival',
      duration: 180,
      isDualPlatform: true,
      matchStartedAt: 1000,
      players: [mkPlayer('p1', 'blue'), mkPlayer('p2', 'red')],
      playerStates: {
        p1: { alive: true, weight: 65, maxWeight: 80 },
        p2: { alive: true, weight: 88, maxWeight: 95 },
      },
    },
    10_000,
    { p1: { alive: false, weight: 38, maxWeight: 80 } },
  );
  assert.equal(oneVOneRes.shouldFinish, true);
  assert.equal(oneVOneRes.reason, 'elimination');
  assert.equal(oneVOneRes.mergedPlayers.filter((p) => p.team === 'blue' && p.alive !== false).length, 0);

  // 1v1 double KO: both players dead simultaneously -> still finishes immediately
  const doubleKo = evaluateOnlineMatchEnd(
    {
      mode: 'team_battle',
      format: '1v1',
      ruleMode: 'survival',
      duration: 180,
      isDualPlatform: true,
      matchStartedAt: 1000,
      players: [mkPlayer('p1', 'blue'), mkPlayer('p2', 'red')],
      playerStates: {
        p1: { alive: false, weight: 55, maxWeight: 80 },
        p2: { alive: false, weight: 60, maxWeight: 90 },
      },
    },
    12_000,
  );
  assert.equal(doubleKo.shouldFinish, true);
  assert.equal(doubleKo.reason, 'elimination');
  assert.equal(doubleKo.mergedPlayers.filter((p) => p.alive !== false).length, 0);

  // 4v4: 1 blue still alive vs 4 red -> does NOT finish yet
  const fourVFourActive = evaluateOnlineMatchEnd(
    {
      mode: 'team_battle',
      format: '4v4',
      ruleMode: 'survival',
      duration: 180,
      isDualPlatform: true,
      matchStartedAt: 1000,
      players: [
        mkPlayer('b1', 'blue'),
        mkPlayer('b2', 'blue'),
        mkPlayer('b3', 'blue'),
        mkPlayer('b4', 'blue'),
        mkPlayer('r1', 'red'),
        mkPlayer('r2', 'red'),
        mkPlayer('r3', 'red'),
        mkPlayer('r4', 'red'),
      ],
      playerStates: {
        b1: { alive: false, weight: 40, maxWeight: 70 },
        b2: { alive: false, weight: 40, maxWeight: 75 },
        b3: { alive: false, weight: 40, maxWeight: 72 },
        b4: { alive: true, weight: 90, maxWeight: 95 },
      },
    },
    20_000,
  );
  assert.equal(fourVFourActive.shouldFinish, false);
  assert.equal(fourVFourActive.mergedPlayers.filter((p) => p.team === 'blue' && p.alive !== false).length, 1);

  // Target race: blue team reaches 120 kg (1v1 target) -> finishes immediately
  const targetReached = evaluateOnlineMatchEnd(
    {
      mode: 'team_battle',
      format: '1v1',
      ruleMode: 'target_race',
      duration: 180,
      isDualPlatform: true,
      matchStartedAt: 1000,
      players: [mkPlayer('p1', 'blue'), mkPlayer('p2', 'red')],
      playerStates: {
        p1: { alive: true, weight: getTeamTargetWeight('1v1'), maxWeight: getTeamTargetWeight('1v1') },
        p2: { alive: true, weight: 75, maxWeight: 80 },
      },
    },
    15_000,
  );
  assert.equal(targetReached.shouldFinish, true);
  assert.equal(targetReached.reason, 'target');

  for (const lang of ['ru', 'en', 'es'] as const) {
    assert.ok(TRANSLATIONS[lang].online.quickEmotes.length >= 6);
    assert.ok(TRANSLATIONS[lang].online.inviteFriendsBtn);
    assert.ok(TRANSLATIONS[lang].online.inviteModalTitle);
  }
});

test('all 5 starter skins use single-word names across ru/en/es and calendar handles undefined legacy fields', () => {
  const expectedStarterNames: Record<string, string> = {
    yura_fat: 'Bob',
    sanya_jock: 'Miro',
    dima_ninja: 'Oliver',
    ilya_king: 'Kiro',
    svyatik_astro: 'Kiwi',
  };

  for (const lang of ['ru', 'en', 'es'] as const) {
    for (const [skinId, expectedName] of Object.entries(expectedStarterNames)) {
      assert.equal(TRANSLATIONS[lang].skinsNames[skinId], expectedName);
    }
    assert.ok(TRANSLATIONS[lang].shopLabels.rarities.exotic);
    assert.ok(TRANSLATIONS[lang].promo.adminGodSuccess);
    assert.ok(TRANSLATIONS[lang].indexAlbum.claimMasterPetBtn);
    assert.ok(TRANSLATIONS[lang].petsData.pet_disco_ball.name);
  }

  // Legacy empty/incomplete Firestore user document should never crash calendar helpers
  const calUndefined = getNormalizedCalendarState(undefined, '2026-12-15');
  assert.equal(calUndefined.canClaimToday, true);
  assert.equal(calUndefined.nextClaimDay, 1);
  assert.deepEqual(calUndefined.claimedDays, []);

  const calLegacy = getNormalizedCalendarState(
    {
      loginStreak: 3,
      lastLoginClaimDate: '2026-12-14',
      weeklyPetRotationIndex: undefined,
      claimedWeeklyPets: undefined,
    },
    '2026-12-15',
  );
  assert.equal(calLegacy.canClaimToday, true);
  assert.equal(calLegacy.nextClaimDay, 4);
  assert.equal(getNextDay7CalendarPet(undefined), 'pet_golden_burger_king');
});

test('Exotic Disco Ball pet grants x2.0 coins/score and x1.5 weight, and Index + ADMIN_PANEL_GOD1122 unlock everything', () => {
  const discoDef = PETS.find((p) => p.id === 'pet_disco_ball');
  assert.ok(discoDef);
  assert.equal(discoDef.rarity, 'exotic');
  assert.equal(discoDef.indexExclusive, true);
  assert.ok(EXOTIC_RADIAL_CARD_CLASS.includes('#00ff88'));

  const discoBuffs = getPetGameplayBuffs('pet_disco_ball');
  assert.equal(discoBuffs.coinMult, 2.0);
  assert.equal(discoBuffs.scoreMult, 2.0);
  assert.equal(discoBuffs.fastFoodWeightMult, 1.5);

  const ptsNormal = computeJunkReward(100, 80, 3, false, 1);
  const ptsDisco = computeJunkReward(100, 80, 3, false, discoBuffs.scoreMult);
  assert.equal(ptsDisco, ptsNormal * 2);

  const coinsNormal = computeMatchCoinBreakdown({
    score: 1000,
    survivalTime: 100,
    arenaCoins: 50,
    isOnline: false,
    petId: null,
  });
  const coinsDisco = computeMatchCoinBreakdown({
    score: 1000,
    survivalTime: 100,
    arenaCoins: 50,
    isOnline: false,
    petId: 'pet_disco_ball',
  });
  assert.equal(coinsDisco.petCoinMultiplier, 2.0);
  assert.ok(coinsDisco.totalCoins > coinsNormal.totalCoins);

  // Disco Ball cannot be bought with coins in shop
  let save = createDefaultSave('ru');
  save.coins = 999_999;
  assert.equal(buyPetInSave(save, 'pet_disco_ball').ok, false);

  // Cannot claim character or master index rewards before completion
  assert.equal(claimCharacterIndexRewardInSave(save, 'yura').ok, false);
  assert.equal(claimMasterIndexPetInSave(save).ok, false);

  // Unlocking all skins of Bob lets player claim +25,000 coins
  const bobSkins = SKINS.filter((s) => s.characterId === 'yura').map((s) => s.id);
  save = { ...save, unlockedSkins: Array.from(new Set([...save.unlockedSkins, ...bobSkins])) };
  const bobProg = getCharacterIndexProgress(save, 'yura');
  assert.equal(bobProg.isComplete, true);
  const bobClaim = claimCharacterIndexRewardInSave(save, 'yura');
  assert.equal(bobClaim.ok, true);
  assert.equal(bobClaim.coinsAwarded, 25000);
  assert.equal(claimCharacterIndexRewardInSave(bobClaim.save, 'yura').ok, false);

  // Unlocking all skins in the game unlocks Disco Ball via Index claim
  const allSkinsSave: typeof save = { ...bobClaim.save, unlockedSkins: SKINS.map((s) => s.id) };
  assert.equal(getFullIndexProgress(allSkinsSave).isComplete, true);
  const masterClaim = claimMasterIndexPetInSave(allSkinsSave);
  assert.equal(masterClaim.ok, true);
  assert.equal(masterClaim.petId, 'pet_disco_ball');
  assert.ok(masterClaim.save.unlockedPets.includes('pet_disco_ball'));
  assert.equal(masterClaim.save.selectedPet, 'pet_disco_ball');

  // ADMIN_PANEL_GOD1122 promo grants +999,999,999 coins and unlocks everything without single-use lock
  assert.equal(ADMIN_GOD_PROMO_CODE, 'ADMIN_PANEL_GOD1122');
  const god1 = applyAdminGodPromoToSave(createDefaultSave('ru'));
  assert.equal(god1.coins, createDefaultSave('ru').coins + ADMIN_GOD_PROMO_COINS);
  assert.equal(god1.unlockedSkins.length, SKINS.length);
  assert.equal(god1.unlockedPets.length, PET_ORDER.length);
  assert.ok(god1.unlockedPets.includes('pet_disco_ball'));
  assert.equal(god1.unlockedMaps.length, MAP_ORDER.length);
  assert.equal(god1.unlockedTrails.length, TRAILS.length);
  assert.equal(god1.unlockedEmotes.length, EMOTES.length);
  assert.equal(god1.unlockedCosmetics.length, COSMETICS.length);
  assert.equal(god1.unlockedPassives.length, CHARACTER_ORDER.length);
  const god2 = applyAdminGodPromoToSave(god1);
  assert.equal(god2.coins, god1.coins + ADMIN_GOD_PROMO_COINS);
});

test('Firestore quota error detection and cooldown circuit breaker detach listeners', () => {
  resetFirestoreQuotaCooldownForTests();
  assert.equal(isFirestoreQuotaCooldownActive(), false);

  assert.equal(isFirestoreQuotaError({ code: 'resource-exhausted' }), true);
  assert.equal(isFirestoreQuotaError(new Error('FirebaseError: [code=resource-exhausted]: Quota exceeded.')), true);
  assert.equal(isFirestoreQuotaError({ code: 'permission-denied', message: 'Missing permissions' }), false);

  let unsubscribed = false;
  const unsub = registerQuotaManagedUnsub(() => {
    unsubscribed = true;
  });

  // Non-quota error does not trip the circuit breaker
  assert.equal(markFirestoreQuotaExhausted(new Error('network glitch')), false);
  assert.equal(isFirestoreQuotaCooldownActive(), false);
  assert.equal(unsubscribed, false);

  // Resource-exhausted error trips cooldown and detaches managed listeners
  assert.equal(markFirestoreQuotaExhausted({ code: 'resource-exhausted' }), true);
  assert.equal(isFirestoreQuotaCooldownActive(), true);
  assert.equal(unsubscribed, true);

  unsub();
  resetFirestoreQuotaCooldownForTests();
  assert.equal(isFirestoreQuotaCooldownActive(), false);
});

test('Ranked mode persistence, translations, trophy rules, and casual-vs-ranked room isolation work cleanly', async () => {
  const def = createDefaultSave('ru');
  assert.equal(def.rankedFormat, '1v1');

  const mergedRanked = mergeSaveData({
    selectedMode: 'ranked',
    rankedFormat: '2v2',
  });
  assert.equal(mergedRanked.selectedMode, 'ranked');
  assert.equal(mergedRanked.rankedFormat, '2v2');

  for (const lang of ['ru', 'en', 'es'] as const) {
    assert.ok(TRANSLATIONS[lang].modes.ranked);
    assert.ok(TRANSLATIONS[lang].online.playRanked);
    assert.ok(TRANSLATIONS[lang].online.rankedTitle);
    assert.ok(TRANSLATIONS[lang].online.rankedRulesLine);
    assert.ok(TRANSLATIONS[lang].online.rankedOnlyHumansHint);
    assert.ok(TRANSLATIONS[lang].online.party.modalTitle);
    assert.ok(TRANSLATIONS[lang].online.party.acceptBtn);
    assert.ok(TRANSLATIONS[lang].online.party.declineBtn);
    assert.ok(TRANSLATIONS[lang].online.party.mute5MinBtn);
  }

  assert.equal(
    computeOnlineTrophyDelta({ rankedEligible: true, won: true, isMvp: false, isDraw: false, currentTrophies: 300 }).delta,
    25,
  );
  assert.equal(
    computeOnlineTrophyDelta({ rankedEligible: true, won: true, isMvp: true, isDraw: false, currentTrophies: 300 }).delta,
    30,
  );
  assert.equal(
    computeOnlineTrophyDelta({ rankedEligible: true, won: false, isMvp: false, isDraw: false, currentTrophies: 300 }).delta,
    -15,
  );

  // Casual and Ranked matchmaking pools must stay strictly isolated in room fallback
  const casualRes = await findOrCreateOnlineFirestoreRoom({
    player: {
      nickname: 'CasualPlayer',
      characterId: 'yura',
      skinId: 'yura_fat',
      trailId: 'dust',
      petId: null,
      cosmetics: {},
      trophies: 120,
      clanTag: null,
    },
    format: '1v1',
    mapId: 'kitchen',
    ranked: false,
  });
  assert.equal(casualRes.ok, true);
  assert.equal(casualRes.snapshot?.matchType, 'online');

  const rankedRes = await findOrCreateOnlineFirestoreRoom({
    player: {
      nickname: 'RankedPlayer',
      characterId: 'svyatik',
      skinId: 'svyatik_astro',
      trailId: 'dust',
      petId: null,
      cosmetics: {},
      trophies: 450,
      clanTag: null,
    },
    format: '1v1',
    mapId: 'kitchen',
    ranked: true,
  });
  assert.equal(rankedRes.ok, true);
  assert.equal(rankedRes.snapshot?.matchType, 'ranked');
  assert.notEqual(rankedRes.code, casualRes.code);

  // Ranked lobbies do not allow adding bots and cannot start with fewer than 2 human players
  await addBotInFirestoreRoom(rankedRes.code!, rankedRes.playerId!);
  let latestRankedPlayerCount = 0;
  const unsubRanked = subscribeFirestoreRoom(
    rankedRes.code!,
    (payload) => {
      if (payload) latestRankedPlayerCount = payload.snapshot.players.length;
    },
    () => {},
    undefined,
    true,
  );
  assert.equal(latestRankedPlayerCount, 1);
  unsubRanked();

  const soloStartAttempt = await startMatchInFirestoreRoom(rankedRes.code!, rankedRes.playerId!);
  assert.equal(soloStartAttempt.ok, false);

  await leaveFirestoreRoom(casualRes.code!, casualRes.playerId!);
  await leaveFirestoreRoom(rankedRes.code!, rankedRes.playerId!);
});

test('Rebalanced Loot Cases (10k/45k/100k), price-weighted drop odds, map drops, and duplicate compensation', () => {
  assert.equal(LOOT_CASES.burger_box.price, 10000);
  assert.equal(LOOT_CASES.neon_case.price, 45000);
  assert.equal(LOOT_CASES.gold_safe.price, 100000);

  assert.deepEqual(LOOT_CASES.burger_box.coinDropRange, [3000, 15000]);
  assert.deepEqual(LOOT_CASES.neon_case.coinDropRange, [15000, 55000]);
  assert.deepEqual(LOOT_CASES.gold_safe.coinDropRange, [40000, 140000]);

  for (const cid of ['burger_box', 'neon_case', 'gold_safe'] as const) {
    const breakdown = getLootCaseOdds(cid);
    const totalProb = breakdown.entries.reduce((sum, e) => sum + e.chance, 0);
    assert.ok(Math.abs(totalProb - 1) < 1e-6, `${cid} total prob = ${totalProb}`);

    // Exclusive/free items must never appear in cases
    assert.equal(
      breakdown.entries.some((e) => e.itemId === 'pet_disco_ball'),
      false,
      `${cid} must exclude pet_disco_ball`,
    );
    assert.equal(
      breakdown.entries.some((e) => e.rewardType !== 'coins' && e.price <= 0),
      false,
      `${cid} must exclude free starter items`,
    );

    // Strictly monotonic inverse-price weighting within each category
    for (const cat of ['skin', 'pet', 'trail', 'map'] as const) {
      const items = breakdown.entries.filter((e) => e.rewardType === cat);
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (items[i].price < items[j].price) {
            assert.ok(
              items[i].chance > items[j].chance,
              `${cid}/${cat}: cheaper ${items[i].itemId}(${items[i].price}) should have higher odds than ${items[j].itemId}(${items[j].price})`,
            );
          } else if (items[i].price > items[j].price) {
            assert.ok(
              items[i].chance < items[j].chance,
              `${cid}/${cat}: pricier ${items[i].itemId}(${items[i].price}) should have lower odds than ${items[j].itemId}(${items[j].price})`,
            );
          }
        }
      }
    }
  }

  // Burger Box caps items <= 60,000 and excludes legendary skins / yura_god
  const burgerOdds = getLootCaseOdds('burger_box');
  assert.equal(
    burgerOdds.entries.some((e) => e.rewardType !== 'coins' && e.price > 60000),
    false,
  );
  assert.equal(
    burgerOdds.entries.some((e) => e.itemId === 'yura_god'),
    false,
  );

  // Epic Neon Case (~0.15%–0.3%) & Gold Safe (~1.2%–1.8%) yura_god odds
  const neonGod = getLootCaseOdds('neon_case').entries.find((e) => e.itemId === 'yura_god');
  assert.ok(neonGod);
  assert.ok(neonGod.chance >= 0.0015 && neonGod.chance <= 0.003);

  const safeGod = getLootCaseOdds('gold_safe').entries.find((e) => e.itemId === 'yura_god');
  assert.ok(safeGod);
  assert.ok(safeGod.chance >= 0.012 && safeGod.chance <= 0.018);

  // Duplicate compensation: 45% of item shop price capped at case price
  assert.equal(computeCaseDuplicateRefund(1000, 10000), 450);
  assert.equal(computeCaseDuplicateRefund(60000, 10000), 10000);
  assert.equal(computeCaseDuplicateRefund(370000, 45000), 45000);
  assert.equal(computeCaseDuplicateRefund(370000, 100000), 100000);

  // Opening fails without coins or tickets, succeeds with ticket without spending coins
  const brokeSave = { ...createDefaultSave('ru'), coins: 5000 };
  assert.equal(openLootCaseInSave(brokeSave, 'burger_box').ok, false);

  const ticketSave = {
    ...brokeSave,
    casesInventory: { burger_box: 1, neon_case: 0, gold_safe: 0 },
  };
  const freeOpen = openLootCaseInSave(ticketSave, 'burger_box');
  assert.equal(freeOpen.ok, true);
  assert.ok(freeOpen.outcome);
  assert.equal(freeOpen.outcome.usedFreeBox, true);
  assert.equal(freeOpen.outcome.save.casesInventory.burger_box, 0);
  assert.ok(freeOpen.outcome.save.coins >= 5000);

  // Deterministic coin + duplicate + map unlock checks via injected rng
  const richSave = { ...createDefaultSave('ru'), coins: 200_000 };
  const coinRoll = openLootCaseInSave(richSave, 'burger_box', () => 0.0);
  assert.equal(coinRoll.ok, true);
  assert.equal(coinRoll.outcome?.rewardType, 'coins');
  assert.equal(coinRoll.outcome?.coinsAwarded, 3000);
  assert.equal(coinRoll.outcome?.save.coins, 200_000 - 10_000 + 3000);

  // Map entry should unlock cleanly and give 45% duplicate refund on 2nd hit
  const mapEntry = burgerOdds.entries.find((e) => e.rewardType === 'map');
  assert.ok(mapEntry && mapEntry.itemId);
  let cdfStart = 0;
  for (const e of burgerOdds.entries) {
    if (e.rewardType === 'map' && e.itemId === mapEntry.itemId) break;
    cdfStart += e.chance;
  }
  const mapMidRng = cdfStart + mapEntry.chance * 0.5;
  const mapWin1 = openLootCaseInSave(richSave, 'burger_box', () => mapMidRng);
  assert.equal(mapWin1.ok, true);
  assert.equal(mapWin1.outcome?.rewardType, 'map');
  assert.equal(mapWin1.outcome?.mapId, mapEntry.itemId);
  assert.equal(mapWin1.outcome?.isDuplicate, false);
  assert.ok(mapWin1.outcome?.save.unlockedMaps.includes(mapEntry.itemId as typeof MAP_ORDER[number]));

  const mapDup = openLootCaseInSave(mapWin1.outcome!.save, 'burger_box', () => mapMidRng);
  assert.equal(mapDup.ok, true);
  assert.equal(mapDup.outcome?.rewardType, 'map');
  assert.equal(mapDup.outcome?.isDuplicate, true);
  assert.equal(
    mapDup.outcome?.duplicateCoins,
    computeCaseDuplicateRefund(mapEntry.price, LOOT_CASES.burger_box.price),
  );

  for (const lang of ['ru', 'en', 'es'] as const) {
    assert.ok(TRANSLATIONS[lang].casesModal.oddsBtn);
    assert.ok(TRANSLATIONS[lang].casesModal.mapRewardLabel);
    assert.ok(TRANSLATIONS[lang].casesModal.categoryMaps);
  }
});

test('Poison veggie combo caps at x2.5 multiplier and cleanses on 3 fast foods', () => {
  assert.equal(GAME_CONSTANTS.CLEANSE_STREAK_TARGET, 3);
  assert.equal(computeVeggieComboDamage(1, 4), 4);
  assert.equal(computeVeggieComboDamage(2, 4), 6);
  assert.equal(computeVeggieComboDamage(5, 4), 10);
  assert.equal(computeVeggieComboDamage(9, 4), 10);
  assert.equal(computeVeggieComboDamage(9, 10), 18);
});

test('all 10 supported languages provide complete translations matching ru structure', async () => {
  const { SUPPORTED_LANGUAGES, readStoredLanguage, writeStoredLanguage, LANGUAGE_STORAGE_KEY } =
    await import('./SaveSystem');
  assert.deepEqual([...SUPPORTED_LANGUAGES], [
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
  ]);
  assert.equal(LANGUAGE_STORAGE_KEY, 'fatrush_lang');

  const collectLeafPaths = (obj: unknown, prefix = ''): string[] => {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
      return [prefix];
    }
    const paths: string[] = [];
    for (const key of Object.keys(obj as Record<string, unknown>).sort()) {
      paths.push(...collectLeafPaths((obj as Record<string, unknown>)[key], `${prefix}.${key}`));
    }
    return paths;
  };

  const basePaths = collectLeafPaths(TRANSLATIONS.ru);
  for (const lang of SUPPORTED_LANGUAGES) {
    const dict = TRANSLATIONS[lang];
    assert.ok(dict, `Missing TRANSLATIONS entry for ${lang}`);
    assert.deepEqual(
      collectLeafPaths(dict),
      basePaths,
      `Translation keys mismatch for language ${lang}`,
    );
    assert.ok(dict.settingsLabels.changePasswordButton.length > 0);
    assert.ok(dict.settingsLabels.deleteAccountBtn.length > 0);
    assert.ok(dict.deleteAccount.finalDeleteBtn.length > 0);
    assert.ok(dict.languageModal.title.length > 0);
    assert.ok(dict.lobby.mainPlayBtn.includes('>>>'), `Missing >>> in ${lang} mainPlayBtn`);
    assert.ok(formatKeyCodeLabel('Space', lang).length > 0);
  }

  // Mock window.localStorage to test fatrush_lang persistence across account deletion
  const store = new Map<string, string>();
  const mockWindow = {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
    sessionStorage: {
      clear: () => {},
    },
  };
  const prevWindow = (globalThis as unknown as { window?: unknown }).window;
  (globalThis as unknown as { window?: unknown }).window = mockWindow;
  try {
    writeStoredLanguage('ja');
    assert.equal(readStoredLanguage(), 'ja');
    const defSave = createDefaultSave();
    assert.equal(defSave.language, 'ja');

    const fb = await import('./FirebaseService');
    fb.clearAllAccountStorage();
    assert.equal(readStoredLanguage(), 'ja');
    assert.equal(store.get('fatrush_lang'), 'ja');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window?: unknown }).window = prevWindow;
    }
  }
});

test('RTDB live presence aggregator counts totalOnline and every mode/subMode accurately', async () => {
  const { aggregateRtdbPresenceCounts, createEmptyLivePresenceCounts } = await import(
    './FirebaseService'
  );

  assert.deepEqual(aggregateRtdbPresenceCounts(null), createEmptyLivePresenceCounts());
  assert.deepEqual(aggregateRtdbPresenceCounts('invalid'), createEmptyLivePresenceCounts());

  const sample = {
    s1: { mode: 'lobby', subMode: null, updatedAt: 1000 },
    s2: { mode: 'lobby', subMode: null, updatedAt: 1001 },
    s3: { mode: 'classic', subMode: null, updatedAt: 1002 },
    s4: { mode: 'special', subMode: null, updatedAt: 1003 },
    s5: { mode: 'ranked', subMode: '1v1', updatedAt: 1004 },
    s6: { mode: 'ranked', subMode: '1v1', updatedAt: 1005 },
    s7: { mode: 'ranked', subMode: '2v2', updatedAt: 1006 },
    s8: { mode: 'online', subMode: '1v1', updatedAt: 1007 },
    s9: { mode: 'online', subMode: '2v2', updatedAt: 1008 },
    s10: { mode: 'online', subMode: '2v2', updatedAt: 1009 },
    s11: { mode: 'online', subMode: '3v3', updatedAt: 1010 },
    s12: { mode: 'online', subMode: '4v4', updatedAt: 1011 },
    bad: { mode: 'unknown', subMode: null },
  };

  assert.deepEqual(aggregateRtdbPresenceCounts(sample), {
    totalOnline: 12,
    classicCount: 1,
    specialCount: 1,
    rankedTotal: 3,
    ranked1v1: 2,
    ranked2v2: 1,
    onlineTotal: 5,
    online1v1: 1,
    online2v2: 2,
    online3v3: 1,
    online4v4: 1,
  });
});

test('movement calorie burn deducts discrete -1/-2 kg and stops safely at 41 kg above lethal 40 kg', () => {
  assert.equal(GAME_CONSTANTS.MOVEMENT_WALK_INTERVAL_SEC, 2.0);
  assert.equal(GAME_CONSTANTS.MOVEMENT_SPRINT_INTERVAL_SEC, 0.9);
  assert.equal(GAME_CONSTANTS.MOVEMENT_TICK_COST_KG, 1);
  assert.equal(GAME_CONSTANTS.MOVEMENT_DASH_COST_KG, 2);
  assert.equal(GAME_CONSTANTS.MOVEMENT_SAFE_MIN_WEIGHT, 41);

  assert.deepEqual(applyMovementWeightLoss(60, 1), { nextWeight: 59, delta: 1 });
  assert.deepEqual(applyMovementWeightLoss(60, 2), { nextWeight: 58, delta: 2 });
  assert.deepEqual(applyMovementWeightLoss(43, 2), { nextWeight: 41, delta: 2 });
  assert.deepEqual(applyMovementWeightLoss(42, 2), { nextWeight: 41, delta: 1 });
  assert.deepEqual(applyMovementWeightLoss(41, 1), { nextWeight: 41, delta: 0 });
  assert.deepEqual(applyMovementWeightLoss(41, 2), { nextWeight: 41, delta: 0 });
  assert.deepEqual(applyMovementWeightLoss(40, 2), { nextWeight: 40, delta: 0 });
});



