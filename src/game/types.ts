export type Language = 'uk' | 'en' | 'ru' | 'es' | 'de' | 'pl' | 'ja' | 'fr' | 'pt' | 'ko';

export type GameState =
  | 'title'
  | 'playing'
  | 'paused'
  | 'podium'
  | 'gameover'
  | 'online_lobby'
  | 'online_playing'
  | 'online_podium'
  | 'online_results';

export type GameMode = 'endless' | 'special' | 'ranked';

export type TeamFormat = '1v1' | '2v2' | '3v3' | '4v4';

export type MatchType = 'online' | 'custom' | 'ranked';

export type TeamMatchRule = 'time' | 'target_race' | 'survival';

export type MatchDurationSec = 60 | 90 | 120 | 150 | 180 | 210 | 240 | 270 | 300;

export type OnlineGameMode = 'weight_king' | 'last_standing' | 'team_battle';

export type TeamId = 'red' | 'blue';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'exotic';

export type CharacterId = 'yura' | 'sanya' | 'dima' | 'ilya' | 'svyatik';

export type MapId =
  | 'kitchen'
  | 'space'
  | 'beach'
  | 'rooftop'
  | 'lava'
  | 'cyber_arena'
  | 'ice_peak'
  | 'abandoned_castle'
  | 'candy_land';

export type PowerUpType = 'shield' | 'magnet' | 'slowmo' | 'double';

export type DebuffType =
  | 'wind'
  | 'energy_waves'
  | 'ice'
  | 'veggie_rain'
  | 'heavy_gravity';

export type JunkFoodId =
  | 'burger'
  | 'fries'
  | 'pizza'
  | 'donut'
  | 'soda'
  | 'hotdog'
  | 'cake'
  | 'golden_burger';

export type HealthyFoodId =
  | 'apple'
  | 'banana'
  | 'carrot'
  | 'broccoli'
  | 'watermelon'
  | 'tomato'
  | 'cucumber'
  | 'grape';

export type BossType = 'giant_broccoli' | 'giant_watermelon';

export type EmoteAnimId =
  | 'wave'
  | 'flip'
  | 'breakdance'
  | 'breakbeat'
  | 'moonwalk'
  | 'robot'
  | 'victory_flex';

export type VictoryAnimId = 'victory_dance' | 'victory_flip' | 'victory_champ';

export type DefeatAnimId = 'defeat_sigh' | 'defeat_knees' | 'defeat_shrug';

export type TrailId = 'dust' | 'crumbs' | 'neon' | 'fire' | 'gold' | 'diamond_dust';

export type PetId =
  | 'pet_ninja_sushi'
  | 'pet_pirate_parrot'
  | 'pet_cyber_dog'
  | 'pet_crystal_golem'
  | 'pet_mini_ufo'
  | 'pet_fire_phoenix'
  | 'pet_golden_burger_king'
  | 'pet_cyber_phoenix'
  | 'pet_space_axolotl'
  | 'pet_crystal_dragon'
  | 'pet_disco_ball';

export interface PetBuffModifiers {
  fastFoodWeightMult: number;
  bonusStartWeightKg: number;
  weightLossMult: number;
  rareGoldenFoodWeightMult: number;
  coinMult: number;
  scoreMult: number;
}

export interface PetDef {
  id: PetId;
  rarity: Rarity;
  price: number;
  calendarOnly?: boolean;
  indexExclusive?: boolean;
  primaryColor: number;
  accentColor: number;
  buff?: Partial<PetBuffModifiers>;
}

export type MapEventId =
  | 'kitchen_pan'
  | 'lava_geysers'
  | 'rooftop_wind'
  | 'space_zero_g'
  | 'beach_tidal_wave'
  | 'cyber_lasers'
  | 'ice_half_freeze'
  | 'castle_ghosts'
  | 'candy_caramel';

export interface MapEventDef {
  id: MapEventId;
  mapId: MapId;
  warningSec: number;
  durationSec: number;
}

export interface OnlineMapEventState {
  id: MapEventId;
  phase: 'warning' | 'active';
  remainingSec: number;
  durationSec: number;
  pan?: { axis: 'x' | 'z'; dir: 1 | -1; lanePos: number; progress: number };
  geysers?: Array<{ x: number; z: number; radius: number }>;
  wind?: { x: number; z: number };
  wave?: { axis: 'x' | 'z'; dir: 1 | -1; progress: number };
  lasers?: Array<{ angle: number; offset: number; dir: 1 | -1 }>;
  frozenSide?: 1 | -1;
  ghosts?: Array<{ id: string; x: number; z: number }>;
  puddles?: Array<{ id: string; x: number; z: number; radius: number }>;
}

export interface LoginCalendarRewardDef {
  day: number;
  coins: number;
  petId?: PetId;
}

export interface LoginCalendarState {
  currentDay: number;
  claimedDays: number[];
  lastClaimDate: string;
}

export type ClanIconId = 'flame' | 'crown' | 'burger' | 'zap' | 'shield' | 'skull';

export interface ClanInfo {
  id: string;
  name: string;
  tag: string;
  icon: ClanIconId;
  color: string;
  leaderNickname: string;
  leaderNicknameLower: string;
  memberNicknames: string[];
  createdAt: number;
  totalBestWeight: number;
}

export interface ClanMemberInfo {
  nickname: string;
  nicknameLower: string;
  bestWeight: number;
  trophies?: number;
  maxTrophies?: number;
  onlineWins: number;
  characterId: CharacterId;
  skinId: string;
  isLeader: boolean;
  presenceStatus: PresenceStatus;
}

export interface ClanInviteItem {
  id: string;
  clanId: string;
  clanName: string;
  clanTag: string;
  fromNickname: string;
  fromNicknameLower: string;
  toNicknameLower: string;
  createdAt: number;
}

export interface ClanLeaderboardRow {
  id: string;
  name: string;
  tag: string;
  icon: ClanIconId;
  color: string;
  memberCount: number;
  totalBestWeight: number;
  leaderNickname: string;
}

export interface EmoteDef {
  id: EmoteAnimId;
  keyHint: '1' | '2' | '3' | '4' | '5' | '6' | '7';
  durationSec: number;
  rarity: Rarity;
  price: number;
  isDance: boolean;
}

export interface VictoryAnimDef {
  id: VictoryAnimId;
  durationSec: number;
}

export interface DefeatAnimDef {
  id: DefeatAnimId;
  durationSec: number;
}

export interface TrailDef {
  id: TrailId;
  rarity: Rarity;
  price: number;
  leagueExclusive?: boolean;
}

export interface CoinBreakdown {
  baseCoins: number;
  scoreCoins: number;
  survivalCoins: number;
  placementCoins: number;
  arenaCoins: number;
  streakMultiplier: number;
  streakBonusCoins: number;
  boosterBonusCoins?: number;
  mapDifficultyMultiplier?: number;
  mapDifficultyBonusCoins?: number;
  petCoinMultiplier?: number;
  petBonusCoins?: number;
  totalCoins: number;
}

export type CosmeticSlot = 'hat' | 'back' | 'shoes';

export type CosmeticId =
  | 'cos_burger_crown'
  | 'cos_propeller_cap'
  | 'cos_superhero_cape'
  | 'cos_jetpack'
  | 'cos_fire_sneakers'
  | 'cos_shark_slippers';

export interface CosmeticDef {
  id: CosmeticId;
  slot: CosmeticSlot;
  rarity: Rarity;
  questTarget: number;
  questMetric:
    | 'max_weight'
    | 'wave_jumps'
    | 'online_wins'
    | 'survival_time'
    | 'special_challenges'
    | 'beach_weight';
}

export type EquippedCosmetics = Partial<Record<CosmeticSlot, CosmeticId | null>>;

export type SkinAbilityId =
  | 'bob_god_flash'
  | 'bob_darklord_magnet'
  | 'miro_titan_armor'
  | 'miro_golem_dome'
  | 'oliver_samurai_ghost'
  | 'oliver_dragon_gold'
  | 'kiro_emperor_feast'
  | 'kiro_demon_bats'
  | 'kiwi_alien_slime'
  | 'kiwi_sun_beams';

export interface SkinAbilityDef {
  id: SkinAbilityId;
  skinId: string;
  characterId: CharacterId;
  cooldownSec: number;
  durationSec: number;
  icon: string;
  accentColor: string;
}

export interface SkinDef {
  id: string;
  characterId: CharacterId;
  rarity: Rarity;
  price: number;
  primaryColor: number;
  secondaryColor: number;
  skinTone: number;
  accentColor: number;
  hairColor: number;
  accessory:
    | 'none'
    | 'crown'
    | 'halo'
    | 'headband'
    | 'ninja_mask'
    | 'helmet'
    | 'sunglasses'
    | 'chef_hat'
    | 'cap'
    | 'cape'
    | 'horns'
    | 'headphones'
    | 'samurai'
    | 'titan'
    | 'cyberpunk_visor'
    | 'phantom_hood'
    | 'dark_lord'
    | 'skater_beanie'
    | 'master_ninja'
    | 'cyber_dragon'
    | 'viking_helm'
    | 'robo_armor'
    | 'golden_golem'
    | 'agent_suit'
    | 'space_knight'
    | 'emperor_crown'
    | 'pirate_hat'
    | 'shaman_mask'
    | 'sun_guardian'
    | 'neon_boss';
  emissiveAccent?: number;
  abilityId?: SkinAbilityId;
}

export type SkinSortMode = 'fighter' | 'rarity' | 'alphabetical';

export interface CharacterDef {
  id: CharacterId;
  baseColor: number;
  defaultSkinId: string;
}

export interface PassiveModifiers {
  moveSpeedMult: number;
  jumpForceMult: number;
  knockbackTakenMult: number;
  shockwavePushMult: number;
  passiveMagnetRadius: number;
  rareFoodBonusMult: number;
  autoShieldCooldownSec: number;
}

export type MapMechanic = 'slippery' | 'low_gravity' | 'wind' | 'moving' | 'shrinking';

export type MapDifficulty = 'easy' | 'medium' | 'hard';

export interface MapDef {
  id: MapId;
  rarity: Rarity;
  difficulty: MapDifficulty;
  price: number;
  mechanic: MapMechanic;
  baseRadius: number;
  skyColor: number;
  fogColor: number;
  platformColor: number;
  rimColor: number;
  keyLightColor: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
}

export interface JunkFoodDef {
  id: JunkFoodId;
  weightGain: number;
  basePoints: number;
  coins: number;
  radius: number;
  spawnWeight: number;
}

export interface HealthyFoodDef {
  id: HealthyFoodId;
  weightLoss: number;
  knockback: number;
  speed: number;
  radius: number;
  spawnWeight: number;
  policy: 'direct' | 'lob' | 'curve' | 'burst';
}

export interface DailyQuestDef {
  id: string;
  type: 'eat_junk' | 'eat_burgers' | 'survive_no_hit' | 'reach_weight' | 'play_games';
  target: number;
  rewardCoins: number;
}

export interface SpecialChallengeDef {
  id: string;
  index: number;
  rewardCoins: number;
  targetWeight?: number;
  targetTime?: number;
  maxTime?: number;
  maxHitsAllowed?: number;
  targetJunkStreak?: number;
  noDash?: boolean;
  targetBosses?: number;
  noIdle?: boolean;
  targetGoldBonuses?: number;
  holdMinWeight?: number;
  holdDuration?: number;
  targetWindowEat?: number;
  windowSec?: number;
  targetShockwaves?: number;
  maxWeightLost?: number;
  targetEmotesHeavy?: number;
  highCalOnly?: boolean;
  invertedControls?: boolean;
  fastFoodSpeed?: boolean;
  startWeightOverride?: number;
  noBossShockwaveHit?: boolean;
}

export interface SpecialChallengeState {
  challengeId: string;
  completed: boolean;
  claimed: boolean;
  nextAvailableAt: number;
}

export type WheelRewardType =
  | 'coins'
  | 'booster_coins_20'
  | 'booster_weight_15'
  | 'trail_rare'
  | 'trail_epic';

export interface WheelSectorDef {
  id: string;
  type: WheelRewardType;
  amount: number;
  color: string;
  accentColor: string;
}

export interface WheelSpinOutcome {
  sectorIndex: number;
  sector: WheelSectorDef;
  coinsAwarded: number;
  trailUnlocked: TrailId | null;
  compensatedCoins: number;
  boosterGranted: 'coinMult20' | 'startWeight15' | null;
  usedFreeSpin: boolean;
  save: SaveData;
}

export interface ActiveBoosters {
  coinMult20: boolean;
  startWeight15: boolean;
}

export interface AchievementDef {
  id: string;
  type: 'total_junk' | 'max_weight' | 'max_combo' | 'boss_survived' | 'skins_owned';
  target: number;
  rewardCoins: number;
}

export interface LeaderboardEntry {
  id: string;
  characterId: CharacterId;
  skinId: string;
  mapId: MapId;
  mode: GameMode;
  score: number;
  maxWeight: number;
  survivalTime: number;
  date: string;
}

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export type KeyAction =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'dash'
  | 'skinAbility'
  | 'emote1'
  | 'emote2'
  | 'emote3'
  | 'emote4'
  | 'pause';

export type Keybindings = Record<KeyAction, string>;

export interface QuestProgress {
  id: string;
  progress: number;
  claimed: boolean;
}

export type LeagueId = 'bronze' | 'silver' | 'gold' | 'diamond' | 'master' | 'mass_king';

export type CaseId = 'burger_box' | 'neon_case' | 'gold_safe';

export interface LeagueDef {
  id: LeagueId;
  minTrophies: number;
  maxTrophies: number | null;
  rewardCoins: number;
  rewardCaseId?: CaseId;
  rewardTrailId?: TrailId;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  badgeIcon: string;
}

export interface CaseDef {
  id: CaseId;
  price: number;
  rarity: Rarity;
  coinDropRange: [number, number];
  coinsChance: number;
  skinChance: number;
  trailChance: number;
  petChance: number;
  mapChance: number;
  minSkinPrice?: number;
  maxItemPrice?: number;
  minPetPrice?: number;
  minTrailPrice?: number;
  minMapPrice?: number;
  excludeLegendary?: boolean;
  priceWeightExponent: number;
  pinnedSkinChances?: Partial<Record<string, number>>;
}

export interface CaseOddsEntry {
  key: string;
  rewardType: 'coins' | 'skin' | 'trail' | 'pet' | 'map';
  itemId?: string;
  rarity: Rarity;
  price: number;
  chance: number;
  coinRange?: [number, number];
}

export interface CaseOddsBreakdown {
  caseId: CaseId;
  price: number;
  categoryTotals: {
    coins: number;
    skin: number;
    pet: number;
    trail: number;
    map: number;
  };
  entries: CaseOddsEntry[];
}

export interface CaseOpenOutcome {
  caseId: CaseId;
  usedFreeBox: boolean;
  rewardType: 'coins' | 'skin' | 'trail' | 'pet' | 'map';
  coinsAwarded: number;
  skinId?: string;
  trailId?: TrailId;
  petId?: PetId;
  mapId?: MapId;
  isDuplicate: boolean;
  duplicateCoins: number;
  save: SaveData;
}

export interface LeaguePromotionInfo {
  leagueId: LeagueId;
  rewardCoins: number;
  rewardCaseId?: CaseId;
  rewardTrailId?: TrailId;
}

export interface SaveData {
  nickname: string;
  coins: number;
  trophies: number;
  maxTrophies: number;
  claimedLeagues: LeagueId[];
  casesInventory: Record<CaseId, number>;
  unlockedSkins: string[];
  unlockedMaps: MapId[];
  unlockedTrails: TrailId[];
  unlockedEmotes: EmoteAnimId[];
  unlockedCosmetics: CosmeticId[];
  equippedCosmetics: EquippedCosmetics;
  unlockedPassives: CharacterId[];
  unlockedPets: PetId[];
  selectedPet: PetId | null;
  loginCalendar: LoginCalendarState;
  clanId?: string | null;
  clanTag?: string | null;
  selectedCharacter: CharacterId;
  selectedSkins: Record<CharacterId, string>;
  selectedMap: MapId;
  selectedTrail: TrailId;
  selectedVictoryAnim: VictoryAnimId;
  selectedDefeatAnim: DefeatAnimId;
  selectedMode: GameMode;
  rankedFormat?: '1v1' | '2v2';
  winStreak: number;
  language: Language;
  audio: AudioSettings;
  keybindings: Keybindings;
  leaderboard: LeaderboardEntry[];
  dailyDate: string;
  dailyQuests: QuestProgress[];
  dailyBonusClaimedDate: string;
  specialChallenge: SpecialChallengeState;
  wheel: {
    nextFreeSpinAt: number;
    totalSpins: number;
  };
  activeBoosters: ActiveBoosters;
  redeemedPromoCodes: string[];
  unlockedAchievements: string[];
  stats: {
    totalJunkEaten: number;
    totalBurgersEaten: number;
    maxWeightEver: number;
    maxComboEver: number;
    bossesSurvived: number;
    gamesPlayed: number;
    bestSurvivalTime: number;
    onlineWins: number;
    waveJumps: number;
    specialChallengesCompleted: number;
    beachMaxWeight: number;
    winsByCharacter: Record<CharacterId, number>;
  };
  specialChallengeCompletedDate?: string | null;
  tutorialCompleted?: boolean;
  skinResetV2?: boolean;
  claimedIndexCharacters?: CharacterId[];
  claimedIndexMasterPet?: boolean;
  statusMotto?: string;
}

export interface PlayerDerivedStats {
  moveSpeed: number;
  jumpForce: number;
  knockbackResist: number;
  pointsPerKg: number;
  bellyScale: number;
  limbScale: number;
  cheekScale: number;
}

export interface RunSummary {
  victory: boolean;
  reason:
    | 'target_reached'
    | 'too_thin'
    | 'fell_off'
    | 'time_up'
    | 'special_complete'
    | 'special_failed';
  mode: GameMode;
  mapId: MapId;
  characterId: CharacterId;
  skinId: string;
  score: number;
  finalWeight: number;
  maxWeight: number;
  survivalTime: number;
  junkEaten: number;
  hitsTaken: number;
  maxCombo: number;
  coinsEarned: number;
  coinBreakdown?: CoinBreakdown;
  winStreak?: number;
  isNewRecord: boolean;
  screenshotDataUrl?: string;
}

export interface HudSnapshot {
  weight: number;
  maxWeight: number;
  targetWeight: number;
  score: number;
  combo: number;
  comboTimer: number;
  timeRemaining: number;
  elapsedTime: number;
  dashCooldownRatio: number;
  activePowerUps: Partial<Record<PowerUpType, number>>;
  bossWarning: BossType | null;
  bossTimer: number;
  platformScale: number;
  windVector: { x: number; z: number };
  quipText: string | null;
  quipMood: 'happy' | 'hurt' | 'dash' | 'boss';
  quipCharacterId: CharacterId;
  quipSeq: number;
  activeDebuff: {
    type: DebuffType;
    remainingSec: number;
    durationSec: number;
  } | null;
  debuffAlert: DebuffType | null;
  sahurnyaShield: {
    active: boolean;
    cooldownRemaining: number;
    maxCooldown: number;
  } | null;
  specialChallengeStatus: {
    id: string;
    completed: boolean;
    failed: boolean;
    progressText: string;
  } | null;
  runBoosters: ActiveBoosters;
  activeMapEvent: {
    id: MapEventId;
    phase: 'warning' | 'active';
    remainingSec: number;
    durationSec: number;
  } | null;
  ghostSpookSec: number;
  caramelSlowActive: boolean;
  poisonChain: number;
  nextPoisonDamage: number;
  cleanseStreak: number;
  cleanseTarget: number;
  rimCollapseWarningSec: number;
  rimCollapsedTier: number;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  carryingBomb: boolean;
  tutorialState?: TutorialHudState | null;
  skinAbility?: {
    id: SkinAbilityId;
    skinId: string;
    cooldownRemaining: number;
    maxCooldown: number;
    activeRemaining: number;
    maxDuration: number;
  } | null;
}

export interface TutorialHudState {
  active: boolean;
  step: 1 | 2 | 3 | 4 | 5 | 6;
  moved: boolean;
  jumped: boolean;
  dashed: boolean;
  foodEaten: number;
  watermelonsHit: number;
  cleansed: boolean;
  shockwaveDodged: boolean;
  bossHp: number;
  chestCollected: boolean;
}

export interface ComicPopup {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

// ===== ONLINE MULTIPLAYER TYPES =====

export type OnlineAnimState = 'idle' | 'run' | 'jump' | 'hurt' | 'victory' | 'fall';

export interface OnlinePlayerPublic {
  id: string;
  nickname: string;
  clanTag?: string | null;
  trophies?: number;
  characterId: CharacterId;
  skinId: string;
  trailId?: TrailId;
  cosmetics?: EquippedCosmetics;
  petId?: PetId | null;
  passiveUnlocked?: boolean;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  spectator: boolean;
  team: TeamId;
  // Match live state
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  anim: OnlineAnimState;
  dashing: boolean;
  weight: number;
  maxWeight: number;
  score: number;
  alive: boolean;
  burgersEaten: number;
  junkEaten: number;
  hitsTaken: number;
  activePowerUps: Partial<Record<PowerUpType, number>>;
  passiveShieldActive?: boolean;
  emoteText?: string;
  emoteUntil?: number;
  animEmote?: EmoteAnimId;
  animEmoteUntil?: number;
  victoryAnim?: VictoryAnimId;
  defeatAnim?: DefeatAnimId;
  isBot?: boolean;
  poisonChain?: number;
  nextPoisonDamage?: number;
  cleanseStreak?: number;
  carryingBomb?: boolean;
}

export interface OnlineJunkEntity {
  id: string;
  foodId: JunkFoodId;
  x: number;
  z: number;
}

export interface OnlineCoinEntity {
  id: string;
  x: number;
  z: number;
  amount: number;
}

export interface OnlinePowerUpEntity {
  id: string;
  type: PowerUpType;
  x: number;
  z: number;
}

export interface OnlineProjectileEntity {
  id: string;
  foodId: HealthyFoodId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  policy: 'direct' | 'lob' | 'curve' | 'burst';
  baseDirX: number;
  baseDirZ: number;
  age: number;
}

export interface OnlineBurgerBombEntity {
  id: string;
  x: number;
  z: number;
}

export interface OnlineBossChestEntity {
  id: string;
  x: number;
  z: number;
  coins: number;
  weight: number;
}

export interface OnlineMegaColaEntity {
  id: string;
  x: number;
  z: number;
}

export interface PartyMemberPublic {
  socketId: string;
  nickname: string;
  nicknameLower: string;
  characterId: CharacterId;
  skinId: string;
  clanTag?: string | null;
  isLeader: boolean;
}

export interface PartyState {
  id: string;
  leaderNickname: string;
  members: PartyMemberPublic[];
  maxSize: number;
}

export interface PartyInviteItem {
  id: string;
  fromNickname: string;
  fromNicknameLower: string;
  fromCharacterId?: CharacterId;
  fromSkinId?: string;
  fromClanTag?: string | null;
  fromTrophies?: number;
  modeLabel?: string | null;
  partyId: string;
  memberCount: number;
  ts: number;
}

export interface OnlineVoteOption {
  id: string;
  ruleMode: TeamMatchRule;
  durationSec: MatchDurationSec;
}

export interface OnlineVotingState {
  remainingSec: number;
  options: OnlineVoteOption[];
  votes: Record<string, string>;
  winningOptionId?: string | null;
}

export interface OnlineChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderClanTag?: string | null;
  text: string;
  isEmote?: boolean;
  ts: number;
}

export interface OnlineRoomSnapshot {
  code: string;
  hostId: string;
  mapId: MapId;
  mode: OnlineGameMode;
  teamFormat: TeamFormat;
  matchType: MatchType;
  ruleMode: TeamMatchRule;
  roundDurationSec: MatchDurationSec;
  targetTeamWeight: number;
  isDualPlatform: boolean;
  platformGapOffset: number;
  phase: 'lobby' | 'voting' | 'countdown' | 'playing' | 'results';
  countdown: number;
  timeRemaining: number;
  elapsedTime: number;
  maxPlayers: number;
  platformScale: number;
  platformOffsetX: number;
  platformOffsetZ: number;
  windX: number;
  windZ: number;
  voting?: OnlineVotingState | null;
  players: OnlinePlayerPublic[];
  chat: OnlineChatMessage[];
}

export interface OnlineMatchTickPayload {
  phase: 'playing' | 'results';
  timeRemaining: number;
  elapsedTime: number;
  teamFormat?: TeamFormat;
  ruleMode?: TeamMatchRule;
  targetTeamWeight?: number;
  isDualPlatform?: boolean;
  platformGapOffset?: number;
  rimCollapseWarningSec?: number;
  rimCollapsedTier?: number;
  platformScale: number;
  platformOffsetX: number;
  platformOffsetZ: number;
  windX: number;
  windZ: number;
  players: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    yaw: number;
    anim: OnlineAnimState;
    dashing: boolean;
    weight: number;
    maxWeight: number;
    score: number;
    alive: boolean;
    connected: boolean;
    activePowerUps: Partial<Record<PowerUpType, number>>;
    passiveShieldActive?: boolean;
    emoteText?: string;
    emoteUntil?: number;
    animEmote?: EmoteAnimId;
    animEmoteUntil?: number;
    isBot?: boolean;
    poisonChain?: number;
    nextPoisonDamage?: number;
    cleanseStreak?: number;
    carryingBomb?: boolean;
  }>;
  junk: OnlineJunkEntity[];
  coins?: OnlineCoinEntity[];
  powerUps: OnlinePowerUpEntity[];
  projectiles: OnlineProjectileEntity[];
  burgerBombs?: OnlineBurgerBombEntity[];
  bossChests?: OnlineBossChestEntity[];
  megaColas?: OnlineMegaColaEntity[];
  boss: {
    type: BossType;
    x: number;
    y: number;
    z: number;
    hp: number;
    maxHp: number;
  } | null;
  mapEvent?: OnlineMapEventState | null;
}

export interface OnlineResultPlayer {
  id: string;
  nickname: string;
  clanTag?: string | null;
  characterId: CharacterId;
  skinId: string;
  petId?: PetId | null;
  team: TeamId;
  place: number;
  weight: number;
  maxWeight: number;
  score: number;
  burgersEaten: number;
  junkEaten: number;
  hitsTaken: number;
  alive: boolean;
  coinsEarned: number;
  coinBreakdown?: CoinBreakdown;
  titleKey: 'glutton' | 'broccoli_king' | 'dodger' | 'heavyweight' | 'survivor';
  isWinner?: boolean;
  isMvp?: boolean;
  isBot?: boolean;
  victoryAnim?: VictoryAnimId;
  defeatAnim?: DefeatAnimId;
}

export interface OnlineMatchResults {
  mode: OnlineGameMode;
  teamFormat?: TeamFormat;
  ruleMode?: TeamMatchRule;
  winnerId: string | null;
  winnerTeam: TeamId | null;
  mvpId?: string | null;
  rankedEligible?: boolean;
  teamWeights: { red: number; blue: number };
  standings: OnlineResultPlayer[];
}

export interface PromoCodeReward {
  coins?: number;
  trailId?: TrailId;
  petId?: PetId;
  skinId?: string;
}

export interface PromoRedeemResult {
  ok: boolean;
  reason?:
    | 'not_logged_in'
    | 'invalid_code'
    | 'inactive'
    | 'exhausted'
    | 'already_redeemed'
    | 'network';
  coinsAwarded?: number;
  trailId?: TrailId | null;
  petId?: PetId | null;
  skinId?: string | null;
  isAdminAllUnlock?: boolean;
  save?: SaveData;
}

export interface ProjectedPlayerTag {
  id: string;
  nickname: string;
  clanTag?: string | null;
  trophies?: number;
  weight: number;
  isHost: boolean;
  ready: boolean;
  alive: boolean;
  spectator: boolean;
  team: TeamId;
  isSelf: boolean;
  x: number;
  y: number;
  emoteText?: string;
  podiumPlace?: number;
  isBot?: boolean;
  carryingBomb?: boolean;
}

export interface ProjectedMainLobbyTag {
  nickname: string;
  clanTag?: string | null;
  trophies: number;
  x: number;
  y: number;
  visible: boolean;
}

export interface ProjectedBossTag {
  type: BossType;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
}

// ===== CLOUD ACCOUNT, LEADERBOARD & FRIENDS TYPES =====

export type PresenceStatus = 'online' | 'in_lobby' | 'offline';

export interface CloudUserProfile {
  nickname: string;
  nicknameLower: string;
  passwordHash: string;
  passwordSalt: string;
  deviceId: string;
  createdIp: string;
  createdAt: number;
  lastSeen: number;
  presenceStatus: PresenceStatus;
  lobbyCode: string | null;
  bestWeight: number;
  bestSurvivalTime: number;
  onlineWins: number;
  trophies?: number;
  maxTrophies?: number;
  respectCount?: number;
  respectSenders?: string[];
  selectedCharacter: CharacterId;
  selectedSkinId: string;
  clanId?: string | null;
  clanTag?: string | null;
  statusMotto?: string;
  friends: string[]; // array of nicknameLower
  saveData: SaveData;
}

export interface GlobalLeaderboardRow {
  nickname: string;
  nicknameLower: string;
  clanTag?: string | null;
  characterId: CharacterId;
  skinId: string;
  bestWeight: number;
  bestSurvivalTime: number;
  onlineWins: number;
  trophies?: number;
  maxTrophies?: number;
}

export interface PublicPlayerProfile {
  nickname: string;
  nicknameLower: string;
  clanTag?: string | null;
  clanName?: string | null;
  characterId: CharacterId;
  skinId: string;
  petId?: PetId | null;
  trophies: number;
  maxTrophies: number;
  bestWeight: number;
  bestSurvivalTime: number;
  onlineWins: number;
  gamesPlayed: number;
  respectCount: number;
  respectGivenByMe?: boolean;
  isFriendByMe?: boolean;
  statusMotto?: string;
  globalRank?: number | null;
  unlockedSkinsCount?: number;
  totalSkinsCount?: number;
  presenceStatus?: PresenceStatus;
  lastSeen?: number;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  fromNickname: string;
  fromNicknameLower: string;
  toNickname: string;
  toNicknameLower: string;
  text: string;
  type?: 'text' | 'sticker' | 'room_invite' | 'coin_gift';
  roomCode?: string | null;
  giftCoins?: number;
  createdAt: number;
  read: boolean;
}

export interface FriendRequestItem {
  id: string;
  fromNickname: string;
  fromNicknameLower: string;
  toNickname: string;
  toNicknameLower: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
}

export interface FriendProfileInfo {
  nickname: string;
  nicknameLower: string;
  clanTag?: string | null;
  bestWeight: number;
  trophies?: number;
  maxTrophies?: number;
  lastSeen: number;
  presenceStatus: PresenceStatus;
  lobbyCode: string | null;
  characterId: CharacterId;
  skinId: string;
}

export interface LobbyInviteItem {
  id: string;
  fromNickname: string;
  fromNicknameLower: string;
  toNicknameLower: string;
  roomCode: string;
  createdAt: number;
}

export type RtdbPresenceMode = 'lobby' | 'classic' | 'special' | 'ranked' | 'online';

export type RtdbPresenceSubMode = null | '1v1' | '2v2' | '3v3' | '4v4';

export interface RtdbPresenceEntry {
  mode: RtdbPresenceMode;
  subMode: RtdbPresenceSubMode;
  updatedAt?: number | object;
}

export interface LivePresenceCounts {
  totalOnline: number;
  classicCount: number;
  specialCount: number;
  rankedTotal: number;
  ranked1v1: number;
  ranked2v2: number;
  onlineTotal: number;
  online1v1: number;
  online2v2: number;
  online3v3: number;
  online4v4: number;
}
