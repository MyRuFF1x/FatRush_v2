import {
  CaseId,
  CharacterId,
  CosmeticId,
  CosmeticSlot,
  DebuffType,
  DefeatAnimId,
  EmoteAnimId,
  KeyAction,
  Language,
  LeagueId,
  MapDifficulty,
  MapEventId,
  MapId,
  PetId,
  PowerUpType,
  Rarity,
  SkinAbilityId,
  SkinSortMode,
  TeamFormat,
  TeamMatchRule,
  TrailId,
  VictoryAnimId,
} from './types';
import { ukDict } from './locales/uk';
import { deDict } from './locales/de';
import { plDict } from './locales/pl';
import { frDict } from './locales/fr';
import { ptDict } from './locales/pt';
import { jaDict } from './locales/ja';
import { koDict } from './locales/ko';

export interface TranslationDict {
  appTitle: string;
  subtitle: string;
  play: string;
  characters: string;
  shop: string;
  maps: string;
  quests: string;
  leaderboard: string;
  friendsBtn: string;
  settings: string;
  language: string;
  languageModal: {
    button: string;
    title: string;
    subtitle: string;
    close: string;
  };
  controlHint: string;
  passiveLabel: string;
  passives: Record<CharacterId, { name: string; desc: string }>;
  skinAbilities: Record<SkinAbilityId, { name: string; desc: string }>;
  modes: {
    endless: { name: string; desc: string };
    special: { name: string; desc: string };
    ranked: { name: string; desc: string };
  };
  splash: {
    skip: string;
  };
  promo: {
    button: string;
    lobbyBtn: string;
    title: string;
    subtitle: string;
    placeholder: string;
    activateBtn: string;
    activating: string;
    emptyErr: string;
    notLoggedInErr: string;
    invalidErr: string;
    inactiveErr: string;
    exhaustedErr: string;
    alreadyRedeemedErr: string;
    networkErr: string;
    successTitle: string;
    coinsReward: string;
    trailReward: string;
    petReward: string;
    skinReward: string;
    adminGodSuccess: string;
    close: string;
  };
  hud: {
    weight: string;
    kg: string;
    score: string;
    combo: string;
    target: string;
    time: string;
    dash: string;
    ready: string;
    bossIncoming: string;
    wind: string;
    pause: string;
    mute: string;
    restart: string;
    mobileJump: string;
    mobileDash: string;
    debuffAlarmPrefix: string;
    debuffs: Record<DebuffType, { name: string; desc: string }>;
    sahurnyaShieldReady: string;
    sahurnyaShieldRecharging: string;
    skinAbilityReady: string;
    skinAbilityActive: string;
    specialChallengeLabel: string;
    boosterCoinsActive: string;
    boosterWeightActive: string;
    powerups: Record<PowerUpType, string>;
    mapEventWarnPrefix: string;
    mapEventActivePrefix: string;
    ghostSpookActive: string;
    caramelSlowActive: string;
    poisonComboPrefix: string;
    poisonNextHit: string;
    cleanseProgress: string;
    cleanseUnit: string;
    rimCollapseWarn: string;
    bossHpLabel: string;
    carryingBomb: string;
    megaColaCleansed: string;
    bossChestBonus: string;
    teamYou: string;
    teamOpp: string;
    mapEvents: Record<MapEventId, { name: string; warnDesc: string; activeDesc: string }>;
  };
  pause: {
    title: string;
    resume: string;
    restart: string;
    toLobby: string;
  };
  result: {
    victory: string;
    gameOver: string;
    newRecord: string;
    reasonTarget: string;
    reasonThin: string;
    reasonFell: string;
    reasonTime: string;
    reasonSpecialComplete: string;
    reasonSpecialFailed: string;
    finalWeight: string;
    maxWeight: string;
    score: string;
    time: string;
    junkEaten: string;
    maxCombo: string;
    coinsEarned: string;
    playAgain: string;
    toLobby: string;
    saveScreenshot: string;
    streakLabel: string;
    breakdown: {
      base: string;
      scoreBonus: string;
      survivalBonus: string;
      placementBonus: string;
      arenaBonus: string;
      streakBonus: string;
      boosterBonus: string;
      mapDifficultyBonus: string;
    };
    weightComments: {
      tiny: string;
      light: string;
      chubby: string;
      heavy: string;
      legend: string;
    };
  };
  shopLabels: {
    coins: string;
    buy: string;
    buyCaps: string;
    select: string;
    selected: string;
    owned: string;
    skinsTab: string;
    mapsTab: string;
    shopTitle: string;
    titleLocker: string;
    titleShop: string;
    titleMaps: string;
    skinsSubTab: string;
    cosmeticsSubTab: string;
    emotesSubTab: string;
    dancesSubTab: string;
    endAnimsSubTab: string;
    trailsSubTab: string;
    petsSubTab: string;
    petsHint: string;
    petCalendarOnlyBadge: string;
    petIndexOnlyBadge: string;
    petEquippedLabel: string;
    cosmeticsHint: string;
    cosmeticSlots: Record<CosmeticSlot, string>;
    cosmeticUnequip: string;
    cosmeticQuestHint: string;
    victoryAnimsHeading: string;
    defeatAnimsHeading: string;
    endAnimsHint: string;
    freeLabel: string;
    equippedLabel: string;
    previewEmoteBtn: string;
    useEmoteHint: string;
    trailPreviewHint: string;
    shopSubtitle: string;
    previewBadge: string;
    selectedMapLabel: string;
    notEnoughCoins: string;
    dragToRotate: string;
    passiveWinsProgress: string;
    passiveLockedHint: string;
    passiveBuyBtn: string;
    passiveActiveBadge: string;
    skinAbilityTitle: string;
    skinAbilityAutoBadge: string;
    skinAbilityEmptyHint: string;
    rarities: Record<Rarity, string>;
    sortLabel: string;
    sortModes: Record<SkinSortMode, string>;
    mapDifficultyAll: string;
    mapDifficulties: Record<MapDifficulty, string>;
    mapDifficultyCoinsLabel: string;
    petBuffLabel: string;
    petBuffTexts: Record<PetId, string>;
    insufficientCoinsAlertTitle: string;
    insufficientCoinsMissingLabel: string;
    legendaryMechanicsTab: string;
    legendaryCatalogSubtitle: string;
    legendaryFilterAll: string;
    mechanicsActiveTitle: string;
    mechanicsPassiveTitle: string;
    mechanicsCooldownPrefix: string;
    mechanicsDurationPrefix: string;
    mechanicsSecUnit: string;
    mechanicsDropChancesTitle: string;
    mechanicsNotInCase: string;
    mechanicsBuyNowBtn: string;
    legendaryMechanicsDetails: Record<SkinAbilityId, { active: string; passive: string }>;
  };
  settingsLabels: {
    title: string;
    musicVolume: string;
    sfxVolume: string;
    muted: string;
    unmuted: string;
    language: string;
    resetProgress: string;
    resetConfirm: string;
    close: string;
    logoutBtn: string;
    cloudAccountLabel: string;
    changePasswordButton: string;
    changePasswordTitle: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    changePasswordBtn: string;
    changePasswordSaving: string;
    changePasswordSuccess: string;
    changePasswordSuccessBanner: string;
    changePasswordErrWrong: string;
    changePasswordErrMismatch: string;
    changePasswordErrShort: string;
    changePasswordErrNotLoggedIn: string;
    changePasswordErrOtherDevice: string;
    changePasswordNetworkErr: string;
    controlsTitle: string;
    resetKeybindings: string;
    pressKeyPrompt: string;
    keyActions: Record<KeyAction, string>;
    logoutConfirmTitle: string;
    logoutConfirmBeforeBold: string;
    logoutConfirmBold: string;
    logoutConfirmAfterBold: string;
    logoutConfirmStay: string;
    logoutConfirmYes: string;
    resetModalTitle: string;
    resetModalBody: string;
    resetModalPasswordPlaceholder: string;
    resetModalCancel: string;
    resetModalConfirm: string;
    resetModalChecking: string;
    resetModalWrongPassword: string;
    resetModalNetworkError: string;
    resetBannerText: string;
    deleteAccountBtn: string;
  };
  deleteAccount: {
    title: string;
    stepLabel: string;
    ofLabel: string;
    step1Headline: string;
    step1Warning: string;
    trophiesLabel: string;
    coinsLabel: string;
    skinsLabel: string;
    keepAccountBtn: string;
    continueStep2Btn: string;
    step2Headline: string;
    step2Checkbox: string;
    step2TimerLabel: string;
    backBtn: string;
    continueStep3Btn: string;
    step3Headline: string;
    step3InstructionPrefix: string;
    step3InputPlaceholder: string;
    finalDeleteBtn: string;
    deletingBtn: string;
    errNetwork: string;
    farewellTitle: string;
    farewellSubtitle: string;
  };
  questsLabels: {
    dailyTitle: string;
    achievementsTitle: string;
    cosmeticQuestsTitle: string;
    cosmeticQuestsSubtitle: string;
    fighterUpgradesTitle: string;
    fighterUpgradesSubtitle: string;
    claim: string;
    claimed: string;
    reward: string;
    unlocked: string;
    locked: string;
    dailyBonusTitle: string;
    dailyBonusDesc: string;
    dailyBonusClaimed: string;
    specialDailyTitle: string;
    specialDailyBadge: string;
    specialDailyCompleted: string;
    specialDailyDoneToday: string;
    specialDailyCountdownPrefix: string;
    specialDailyNextIn: string;
    specialDailyPlayHint: string;
    specialChallenges: Record<string, string>;
    questDesc: Record<string, string>;
    achTitle: Record<string, string>;
    achDesc: Record<string, string>;
    cosmeticQuestDesc: Record<CosmeticId, string>;
  };
  cosmeticsData: Record<CosmeticId, { name: string; desc: string }>;
  wheel: {
    button: string;
    title: string;
    subtitle: string;
    freeReady: string;
    freeSpinBtn: string;
    paidSpinBtn: string;
    nextFreeIn: string;
    spinning: string;
    prizeTitle: string;
    close: string;
    notEnoughCoins: string;
    trailUnlocked: string;
    trailOwnedBonus: string;
    boosterGranted: string;
    sectors: Record<string, { short: string; full: string }>;
  };
  leaderboardLabels: {
    title: string;
    myRecordsTab: string;
    globalTab: string;
    clansTab: string;
    empty: string;
    globalEmpty: string;
    clansEmpty: string;
    loading: string;
    refreshBtn: string;
    syncBtn: string;
    bestWeightStat: string;
    bestTimeStat: string;
    onlineWinsStat: string;
    recentRunsTitle: string;
    rankCol: string;
    playerCol: string;
    fighterCol: string;
    dateCol: string;
    youBadge: string;
    clanCol: string;
    membersCol: string;
    totalWeightCol: string;
    mode: string;
    map: string;
    weight: string;
    score: string;
    time: string;
    trophySortTab: string;
    weightSortTab: string;
    trophiesCol: string;
    leagueCol: string;
    clickToInspectHint: string;
  };
  leagues: {
    title: string;
    currentLeagueLabel: string;
    nextLeagueLabel: string;
    maxLeagueReached: string;
    progressLabel: string;
    maxTrophiesLabel: string;
    trophiesUnit: string;
    shieldProtected: string;
    mvpBonus: string;
    promotionTitle: string;
    promotionSubtitle: string;
    promotionCoins: string;
    promotionCase: string;
    promotionTrail: string;
    promotionContinue: string;
    names: Record<LeagueId, string>;
  };
  casesModal: {
    button: string;
    title: string;
    subtitle: string;
    freeCountBadge: string;
    openFreeBtn: string;
    buyAndOpenBtn: string;
    freeLabel: string;
    openingLabel: string;
    rewardTitle: string;
    duplicateNote: string;
    coinsRewardLabel: string;
    skinRewardLabel: string;
    trailRewardLabel: string;
    petRewardLabel: string;
    mapRewardLabel: string;
    oddsBtn: string;
    oddsTitle: string;
    oddsSubtitle: string;
    duplicateRuleNote: string;
    shopPriceLabel: string;
    categoryCoins: string;
    categorySkins: string;
    categoryPets: string;
    categoryTrails: string;
    categoryMaps: string;
    notEnoughCoins: string;
    close: string;
    names: Record<CaseId, { name: string; desc: string }>;
  };
  profileModal: {
    title: string;
    leagueSection: string;
    statsSection: string;
    bestWeight: string;
    bestTime: string;
    onlineWins: string;
    gamesPlayed: string;
    trophiesNow: string;
    trophiesMax: string;
    fighterLabel: string;
    clanLabel: string;
    noClan: string;
    loading: string;
    notFound: string;
    close: string;
    respectLabel: string;
    respectBtn: string;
    respectGivenBtn: string;
    giftCoinsBtn: string;
    giftCoinsTitle: string;
    giftCoinsAmountLabel: string;
    giftCoinsSendBtn: string;
    giftCoinsSending: string;
    giftCoinsSuccess: string;
    giftCoinsInvalid: string;
    giftCoinsNoFunds: string;
    addFriendBtn: string;
    friendRequestSent: string;
    alreadyFriendsBadge: string;
    writeMessageBtn: string;
    inviteLobbyBtn: string;
    inviteLobbySent: string;
    globalRankLabel: string;
    indexProgressLabel: string;
    selfProfileBadge: string;
    loginRequiredHint: string;
    accountManagementTitle: string;
    changePasswordBtn: string;
    mottoLabel: string;
    mottoPlaceholder: string;
    mottoEmpty: string;
    mottoEditBtn: string;
    mottoSaveBtn: string;
    mottoCancelBtn: string;
    giftMaxBtn: string;
  };
  lobby: {
    onlinePlayersPrefix: string;
    onlinePlayersSuffix: string;
    inGameCountSuffix: string;
    profileHint: string;
    casesBtn: string;
    difficultyLabel: string;
    difficultyEasy: string;
    difficultyMedium: string;
    difficultyHard: string;
    fightersBtn: string;
    shopBtn: string;
    indexBtn: string;
    questsBtn: string;
    clansBtn: string;
    friendsBtn: string;
    recordsBtn: string;
    rewardsBtn: string;
    promoBtn: string;
    wheelBtn: string;
    tutorialBtn: string;
    settingsBtn: string;
    playOnlineBtn: string;
    playSoloBtn: string;
    controlsCompact: string;
    clickCharacterHint: string;
    leagueExclusiveBadge: string;
    hintArrows: string;
    hintMove: string;
    hintJump: string;
    hintDash: string;
    hintPause: string;
    mainPlayBtn: string;
    modePickerTitle: string;
    casualModeTitle: string;
    onlineModeTitle: string;
    changeMapBtn: string;
    clickToChangeMap: string;
  };
  auth: {
    titleRegister: string;
    titleLogin: string;
    subtitle: string;
    tabRegister: string;
    tabLogin: string;
    nicknameLabel: string;
    nicknamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submitRegister: string;
    submitLogin: string;
    loading: string;
    deviceLockedPrefix: string;
    errNicknameTaken: string;
    errNicknameInvalid: string;
    errPasswordShort: string;
    errAccountNotFound: string;
    errInvalidCredentials: string;
    errNetwork: string;
    cloudSyncing: string;
    cloudSynced: string;
    loggedInAs: string;
  };
  friends: {
    title: string;
    searchPlaceholder: string;
    searchBtn: string;
    searching: string;
    noResults: string;
    addFriendBtn: string;
    requestSent: string;
    alreadyFriend: string;
    incomingRequestsTitle: string;
    acceptBtn: string;
    declineBtn: string;
    friendsListTitle: string;
    emptyFriends: string;
    statusOnline: string;
    statusInLobby: string;
    statusOffline: string;
    bestWeightLabel: string;
    inviteBtn: string;
    invitedFeedback: string;
    inviteToPartyBtn: string;
    invitedToParty: string;
    removeBtn: string;
    inviteBannerTitle: string;
    inviteJoinBtn: string;
    inviteDismissBtn: string;
    lobbyCreatedNotice: string;
    chatBtn: string;
    chatTitlePrefix: string;
    chatPlaceholder: string;
    chatSendBtn: string;
    chatEmpty: string;
    chatSendRoomBtn: string;
    chatRoomCodeLabel: string;
    chatJoinRoomBtn: string;
    chatNoRoomNotice: string;
    chatStickersLabel: string;
    chatGiftBtn: string;
    unreadLabel: string;
    viewProfileBtn: string;
    syncBtn: string;
    partyFull: string;
    alreadyInParty: string;
    playerOffline: string;
    partySent: string;
  };
  emotesData: Record<EmoteAnimId, { name: string; desc: string }>;
  victoryAnimsData: Record<VictoryAnimId, { name: string; desc: string }>;
  defeatAnimsData: Record<DefeatAnimId, { name: string; desc: string }>;
  podium: {
    titleVictory: string;
    titleDefeat: string;
    titleMultiplayer: string;
    continueToResults: string;
    placePrefix: string;
    fourthPlaceLabel: string;
    trophyDeltaLabel: string;
    mvpBadge: string;
    bronzeProtectedNotice: string;
  };
  trailsData: Record<TrailId, { name: string; desc: string }>;
  petsData: Record<PetId, { name: string; desc: string }>;
  loginCalendar: {
    button: string;
    title: string;
    subtitle: string;
    dayPrefix: string;
    claimBtn: string;
    claimedBadge: string;
    todayClaimedHint: string;
    exclusivePetLabel: string;
    repeatBonusLabel: string;
    rewardClaimedTitle: string;
    close: string;
  };
  indexAlbum: {
    button: string;
    title: string;
    subtitle: string;
    fullCollectionBanner: string;
    fullCollectionProgress: string;
    claimMasterPetBtn: string;
    masterPetClaimedBadge: string;
    secretPetName: string;
    secretPetDesc: string;
    secretPetClaimBtn: string;
    secretPetShopHint: string;
    secretPetRevealTitle: string;
    tabPrefix: string;
    skinsCollected: string;
    claimCharRewardBtn: string;
    charMasterBadgePrefix: string;
    needAllSkinsHint: string;
    ownedBadge: string;
    lockedBadge: string;
    goToShopBtn: string;
    rewardPopupTitle: string;
    petBuffCoinsScore: string;
    petBuffWeight: string;
    close: string;
  };
  clans: {
    button: string;
    title: string;
    createTab: string;
    searchTab: string;
    myClanTab: string;
    createTitle: string;
    createCostLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    tagLabel: string;
    tagPlaceholder: string;
    iconLabel: string;
    colorLabel: string;
    createBtn: string;
    searchPlaceholder: string;
    searchBtn: string;
    joinBtn: string;
    leaveBtn: string;
    disbandBtn: string;
    disbandConfirm: string;
    membersTitle: string;
    leaderBadge: string;
    totalWeightLabel: string;
    inviteFriendTitle: string;
    inviteBtn: string;
    invitedFeedback: string;
    incomingInvitesTitle: string;
    acceptBtn: string;
    declineBtn: string;
    noClansFound: string;
    noFriendsToInvite: string;
    errNameInvalid: string;
    errTagInvalid: string;
    errNotEnoughCoins: string;
    errTagTaken: string;
    errClanFull: string;
    errAlreadyInClan: string;
    createdSuccess: string;
    joinedSuccess: string;
    inviteBannerTitle: string;
  };
  charactersData: Record<
    CharacterId,
    {
      name: string;
      bio: string;
      quips: {
        pickup: string[];
        hit: string[];
        dash: string[];
        victory: string[];
      };
    }
  >;
  skinsNames: Record<string, string>;
  mapsData: Record<
    MapId,
    {
      name: string;
      mechanicName: string;
      desc: string;
    }
  >;
  comicPopups: {
    yum: string[];
    hit: string[];
    golden: string;
    boss: string;
    powerup: string;
  };
  online: {
    playSolo: string;
    playOnline: string;
    playRanked: string;
    rankedTitle: string;
    rankedRulesLine: string;
    rankedOnlyHumansHint: string;
    nicknameTitle: string;
    nicknamePlaceholder: string;
    nicknameHint: string;
    saveNickname: string;
    changeNickname: string;
    onlineHubTitle: string;
    createLobby: string;
    joinByCode: string;
    codePlaceholder: string;
    joinBtn: string;
    orDivider: string;
    roomCode: string;
    copyCode: string;
    copyLink: string;
    copied: string;
    hostBadge: string;
    ready: string;
    notReady: string;
    toggleReady: string;
    startMatch: string;
    waitingHost: string;
    needReadyHint: string;
    needPlayersHint: string;
    leaveLobby: string;
    kick: string;
    spectator: string;
    spectatingNotice: string;
    reconnecting: string;
    disconnectedTag: string;
    ping: string;
    connected: string;
    connecting: string;
    playersCount: string;
    selectMap: string;
    selectMode: string;
    switchTeam: string;
    teamRed: string;
    teamBlue: string;
    customizeFighter: string;
    countdownStarting: string;
    go: string;
    eliminated: string;
    respawning: string;
    chatTitle: string;
    chatPlaceholder: string;
    send: string;
    quickEmotes: string[];
    modes: Record<'weight_king' | 'last_standing' | 'team_battle', { name: string; desc: string }>;
    errors: {
      ROOM_NOT_FOUND: string;
      ROOM_FULL: string;
      MATCH_IN_PROGRESS: string;
      INVALID_NICKNAME: string;
      KICKED: string;
      CONNECTION_FAILED: string;
    };
    results: {
      title: string;
      winnerLabel: string;
      drawLabel: string;
      teamWins: string;
      youPlaced: string;
      burgersEaten: string;
      veggieHits: string;
      maxWeight: string;
      coinsEarned: string;
      rematch: string;
      backToLobby: string;
      exit: string;
      titles: Record<'glutton' | 'broccoli_king' | 'dodger' | 'heavyweight' | 'survivor', string>;
      mvpBadge: string;
      bronzeProtectedNotice: string;
      trophyDeltaLabel: string;
      unrankedNotice: string;
    };
    liveStandings: string;
    chatToggle: string;
    hostOnlyMapNotice: string;
    mapLockedUnowned: string;
    teamMatchesBtn: string;
    formatPickerTitle: string;
    formatPickerSubtitle: string;
    matchTypeTitle: string;
    onlineMatchBtn: string;
    onlineMatchDesc: string;
    customMatchBtn: string;
    customMatchDesc: string;
    formats: Record<TeamFormat, { title: string; subtitle: string }>;
    rules: Record<TeamMatchRule, { name: string; desc: string }>;
    party: {
      title: string;
      membersCount: string;
      leaveParty: string;
      inviteBannerTitle: string;
      locked1v1InParty2: string;
      lockedMinSize: string;
      modalTitle: string;
      acceptBtn: string;
      declineBtn: string;
      mute5MinBtn: string;
      modePrefix: string;
      defaultModeLabel: string;
      mutedToastPrefix: string;
    };
    voting: {
      title: string;
      subtitle: string;
      secLeft: string;
      votesLabel: string;
      winnerChosen: string;
    };
    customLobby: {
      roundTimeLabel: string;
      secondsUnit: string;
      ruleLabel: string;
      addBot: string;
      removeBot: string;
      botTag: string;
      moveToBlue: string;
      moveToRed: string;
      splitTeamsHint: string;
    };
    startWithBots: string;
    waitingRealPlayers: string;
    inviteFriendsBtn: string;
    inviteModalTitle: string;
    inviteEmptySlotBtn: string;
    inviteNoFriends: string;
    inviteSendBtn: string;
    inviteSentBtn: string;
    inviteLoadingFriends: string;
  };
  tutorial: {
    button: string;
    promptTitle: string;
    promptDesc: string;
    promptStart: string;
    promptSkip: string;
    stage1Badge: string;
    nextBtn: string;
    practiceBtn: string;
    skipBtn: string;
    exitTutorialBtn: string;
    stage1Steps: Array<{
      targetId: string;
      title: string;
      desc: string;
    }>;
    stage2Badge: string;
    stage2Steps: {
      1: { title: string; desc: string; checks: { move: string; jump: string; dash: string } };
      2: { title: string; desc: string };
      3: { title: string; desc: string };
      4: { title: string; desc: string };
      5: { title: string; desc: string };
    };
    completeTitle: string;
    completeDesc: string;
    completeReward: string;
    completeAlreadyClaimed: string;
    completeReturnBtn: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  ru: {
    appTitle: 'FAT RUSH',
    subtitle: 'Набери массу, увернись от салата!',
    play: 'ИГРАТЬ',
    characters: 'Бойцы',
    shop: 'Магазин',
    maps: 'Карты',
    quests: 'Задания',
    leaderboard: 'Рекорды',
    friendsBtn: 'Друзья',
    settings: 'Настройки',
    language: 'Язык',
    languageModal: {
      button: 'ЯЗЫКИ',
      title: 'Выбор языка',
      subtitle: 'Мгновенно переводит весь интерфейс игры',
      close: 'Закрыть',
    },
    controlHint: 'WASD / Стрелки — Движение · Пробел — Прыжок · Shift / ПКМ — Рывок · F — Способность · Esc — Пауза',
    passiveLabel: 'ПАССИВКА БОЙЦА',
    passives: {
      yura: {
        name: 'Грави-магнит',
        desc: 'Пассивный мини-магнит (4.2 м) постоянно притягивает вкусняшки и монеты рядом.',
      },
      sanya: {
        name: 'Несокрушимый танк',
        desc: 'Ударные волны боссов, сильный ветер и толчки отбрасывают на 35% слабее.',
      },
      dima: {
        name: 'Акробат',
        desc: '+15% к высоте прыжка и +10% к скорости бега на любой арене.',
      },
      ilya: {
        name: 'Ценитель',
        desc: '+15% к весу и монетам за редкую и золотую еду (пицца, торт, золотой бургер, монеты).',
      },
      svyatik: {
        name: 'Энерго-щит',
        desc: 'Каждые 35 сек автоматически заряжается энерго-пузырь, блокирующий 1 любой удар.',
      },
    },
    skinAbilities: {
      bob_god_flash: {
        name: 'Гнев Бога',
        desc: 'Столб света и молния! Даёт +15 кг, снимает яд и замедления, призывает сверху 4 Золотых Бургера (×1.8 вес, ×1.5 монеты) и золотую ауру на 5с: щит + превращение овощей и фруктов в бургеры! (КД 90с)',
      },
      bob_darklord_magnet: {
        name: 'Тёмный магнит',
        desc: 'На 15 сек окутывает тёмно-красной аурой и притягивает весь фастфуд со всей платформы! (КД 30с)',
      },
      miro_titan_armor: {
        name: 'Титановая броня',
        desc: 'На 10 сек снижает урон от овощей на 70% и защищает цепочку комбо-яда от сброса! (КД 30с)',
      },
      miro_golem_dome: {
        name: 'Золотой купол',
        desc: 'На 7 сек создаёт сияющий золотой купол, который отталкивает все овощи и фрукты! (КД 45с)',
      },
      oliver_samurai_ghost: {
        name: 'Дух самурая',
        desc: 'На 15 сек становится призрачным: овощи и фрукты пролетают сквозь (шанс попадания всего 8%)! (КД 40с)',
      },
      oliver_dragon_gold: {
        name: 'Кибер-золото',
        desc: 'Пускает кибер-импульс по арене: каждый обычный предмет фастфуда с шансом 35% станет Золотым Бургером! (КД 35с)',
      },
      kiro_emperor_feast: {
        name: 'Императорский пир',
        desc: 'Приносит по +10 кг/сек в течение 5 сек (+50 кг) и включает Барьер Императора, отражающий все овощи и фрукты без урона! (КД 35с)',
      },
      kiro_demon_bats: {
        name: 'Стая нетопырей',
        desc: 'На 10 сек призывает 5 летучих мышей (сбор еды + двойной прыжок в воздухе для полёта на мышах) и даёт бонус веса: 95% ×2, 5% ×5! (КД 45с)',
      },
      kiwi_alien_slime: {
        name: 'Инопланетный магнит',
        desc: 'Пассивный/активный инопланетный магнит фастфуда + множители веса: 70% ×1.5, 25% ×2, 4.9% ×5, 0.1% ×10 джекпот! (КД 40с)',
      },
      kiwi_sun_beams: {
        name: 'Солнечные кольца',
        desc: 'На 10 сек зажигает солнечные кольца: овощи и фрукты в радиусе с шансом 50% инвертируют урон в +кг массы! (КД 60с)',
      },
    },
    modes: {
      endless: { name: 'Классический режим', desc: 'Выживай без потолка веса, следи за энергией и бей рекорды' },
      special: { name: 'ОСОБОЕ ИСПЫТАНИЕ', desc: 'Уникальный челлендж дня с особыми правилами (+400 монет)' },
      ranked: { name: '🏆 РЕЙТИНГ', desc: 'Соревновательные матчи 1v1 и 2v2 на кубки и лиги!' },
    },
    splash: {
      skip: 'Пропустить',
    },
    promo: {
      button: '🎟️ ПРОМОКОДЫ',
      lobbyBtn: '🎁 Промокоды',
      title: 'СЕКРЕТНЫЙ ПРОМОКОД',
      subtitle: 'Введи код от разработчиков, чтобы получить награду в профиль!',
      placeholder: 'ВВЕДИТЕ КОД...',
      activateBtn: 'АКТИВИРОВАТЬ',
      activating: 'Проверяем...',
      emptyErr: 'Введи промокод!',
      notLoggedInErr: 'Войди в облачный аккаунт, чтобы активировать промокод.',
      invalidErr: 'Промокод не найден. Проверь правильность ввода!',
      inactiveErr: 'Этот промокод больше не активен.',
      exhaustedErr: 'Лимит активаций этого промокода исчерпан.',
      alreadyRedeemedErr: 'Ты уже активировал этот промокод!',
      networkErr: 'Ошибка соединения с сервером. Попробуй снова.',
      successTitle: 'Промокод активирован!',
      coinsReward: 'монет начислено',
      trailReward: 'Разблокирован след',
      petReward: 'Разблокирован питомец',
      skinReward: 'Разблокирован скин',
      adminGodSuccess: '👑 АДМИН-ДОСТУП АКТИВИРОВАН: Открыты все награды и +999 999 999 🪙!',
      close: 'Закрыть',
    },
    hud: {
      weight: 'ВЕС',
      kg: 'КГ',
      score: 'ОЧКИ',
      combo: 'КОМБО',
      target: 'ЦЕЛЬ',
      time: 'ВРЕМЯ',
      dash: 'РЫВОК',
      ready: 'ГОТОВ',
      bossIncoming: 'БОСС-ВОЛНА!',
      wind: 'ВЕТЕР',
      pause: 'Пауза',
      mute: 'Звук',
      restart: 'Заново',
      mobileJump: 'ПРЫЖОК',
      mobileDash: 'РЫВОК',
      debuffAlarmPrefix: '⚠️ ТРЕВОГА:',
      debuffs: {
        wind: { name: 'СИЛЬНЫЙ ВЕТЕР!', desc: 'Порыв сносит в сторону — держись!' },
        energy_waves: { name: 'УДАРНЫЕ ВОЛНЫ!', desc: 'Перепрыгивай кольца (-12 кг за хит)!' },
        ice: { name: 'СКОЛЬЗКИЙ ЛЁД!', desc: 'Пол обледенел — заносит на поворотах!' },
        veggie_rain: { name: 'ДОЖДЬ ИЗ ОВОЩЕЙ!', desc: 'Двойная скорость спавна овощей!' },
        heavy_gravity: { name: 'ТЯЖЁЛАЯ ГРАВИТАЦИЯ!', desc: 'Ниже скорость и прыжок на 10 сек!' },
      },
      sahurnyaShieldReady: 'ЩИТ ГОТОВ',
      sahurnyaShieldRecharging: 'ЩИТ',
      skinAbilityReady: 'ГОТОВО',
      skinAbilityActive: 'АКТИВНО',
      specialChallengeLabel: 'ИСПЫТАНИЕ',
      boosterCoinsActive: '+20% монет',
      boosterWeightActive: '+15 кг старт',
      powerups: {
        shield: 'ЩИТ',
        magnet: 'МАГНИТ',
        slowmo: 'СЛОУ-МО',
        double: 'x2 ОЧКИ',
      },
      mapEventWarnPrefix: '⚡ ОПАСНОСТЬ АРЕНЫ:',
      mapEventActivePrefix: '🔥 СОБЫТИЕ:',
      ghostSpookActive: '👻 ИСПУГ ПРИЗРАКА! Управление инвертировано!',
      caramelSlowActive: '🍯 ЛИПКАЯ КАРАМЕЛЬ! Скорость снижена!',
      poisonComboPrefix: '⚠️ КОМБО УРОНА:',
      poisonNextHit: 'След. удар:',
      cleanseProgress: 'Очищение:',
      cleanseUnit: 'фастфуда',
      rimCollapseWarn: '⚠️ ВНЕШНИЙ КРАЙ РУШИТСЯ ЧЕРЕЗ',
      bossHpLabel: 'БОСС-ШЕФ',
      carryingBomb: '🔥 БУРГЕР-БОМБА! Брось в босса (подбеги или Рывок)!',
      megaColaCleansed: '🥤 МЕГА-КОЛА! ЯД ОЧИЩЕН!',
      bossChestBonus: '👑 СУНДУК БОССА: +150 МОНЕТ И +25 КГ!',
      teamYou: 'ВАША КОМАНДА',
      teamOpp: 'СОПЕРНИКИ',
      mapEvents: {
        kitchen_pan: {
          name: 'РАСКАЛЁННАЯ СКОВОРОДА!',
          warnDesc: 'Смотри на красную полосу — прыгай через сковороду!',
          activeDesc: 'Сковорода несётся по кухне — перепрыгивай!',
        },
        lava_geysers: {
          name: 'ГЕЙЗЕРЫ ЛАВЫ!',
          warnDesc: 'Отойди от красных кругов — через 2 сек рванёт лава!',
          activeDesc: 'Огненные столбы вырываются из-под пола!',
        },
        rooftop_wind: {
          name: 'ВЫСОТНЫЙ УРАГАН!',
          warnDesc: 'Надвигается шквальный ветер с крыши!',
          activeDesc: 'Ветер сносит игроков и еду к краю!',
        },
        space_zero_g: {
          name: 'НЕВЕСОМОСТЬ!',
          warnDesc: 'Гравитация падает — готовься к космическим прыжкам!',
          activeDesc: 'Прыжки в 2 раза выше и плавнее (10 сек)!',
        },
        beach_tidal_wave: {
          name: 'МОРСКОЙ ПРИЛИВ!',
          warnDesc: 'Надвигается большая волна — держись крепче!',
          activeDesc: 'Волна смывает часть еды и сдвигает бойцов!',
        },
        cyber_lasers: {
          name: 'ЛАЗЕРНАЯ СЕТКА!',
          warnDesc: 'Активация защитных лучей арены!',
          activeDesc: 'Перепрыгивай движущиеся лазерные лучи!',
        },
        ice_half_freeze: {
          name: 'ОБЛЕДЕНЕНИЕ!',
          warnDesc: 'Половина арены покрывается скользким льдом!',
          activeDesc: 'Сильная инерция на ледяной половине (12 сек)!',
        },
        castle_ghosts: {
          name: 'НАШЕСТВИЕ ПРИЗРАКОВ!',
          warnDesc: 'Духи замка пробуждаются!',
          activeDesc: 'Не касайся призраков — туман и инверсия на 4 сек!',
        },
        candy_caramel: {
          name: 'КАРАМЕЛЬНЫЕ ЛУЖИ!',
          warnDesc: 'На пол проливается липкая карамель и сладости!',
          activeDesc: 'Лужи замедляют шаг, но рядом падают пончики и торты!',
        },
      },
    },
    pause: {
      title: 'ПАУЗА',
      resume: 'Продолжить',
      restart: 'Начать заново',
      toLobby: 'В лобби',
    },
    result: {
      victory: 'ПОБЕДА!',
      gameOver: 'ПОРАЖЕНИЕ',
      newRecord: 'НОВЫЙ РЕКОРД!',
      reasonTarget: 'Цель достигнута! Абсолютный тяжёлый вес!',
      reasonThin: 'Вес упал ниже 40 кг! Сдуло ветром от брокколи!',
      reasonFell: 'Улетел за край платформы!',
      reasonTime: 'Время вышло, не хватило килограммов!',
      reasonSpecialComplete: 'Особое испытание пройдено! Забери +400 монет в «Заданиях»!',
      reasonSpecialFailed: 'Условие особого испытания нарушено — попробуй ещё раз!',
      finalWeight: 'Итоговый вес',
      maxWeight: 'Пик веса',
      score: 'Счёт',
      time: 'Время',
      junkEaten: 'Вкусняшек',
      maxCombo: 'Макс. комбо',
      coinsEarned: 'Монет получено',
      playAgain: 'ЕЩЁ РАЗ',
      toLobby: 'В лобби',
      saveScreenshot: 'Скриншот',
      streakLabel: 'Серия побед',
      breakdown: {
        base: 'За матч',
        scoreBonus: 'За очки',
        survivalBonus: 'Выживание',
        placementBonus: 'Победа / место',
        arenaBonus: 'На арене',
        streakBonus: 'Серия',
        boosterBonus: 'Бустер +20%',
        mapDifficultyBonus: 'Сложность карты',
      },
      weightComments: {
        tiny: 'Слишком стройный! Овощи победили.',
        light: 'Лёгкий перекус, но до легенды далеко!',
        chubby: 'Солидный животик! Пицца пошла на пользу.',
        heavy: 'Мощнейший шкаф! Платформа трещит по швам!',
        legend: 'ГРАВИТАЦИОННАЯ АНОМАЛИЯ! Вокруг тебя вращаются бургеры!',
      },
    },
    shopLabels: {
      coins: 'Монеты',
      buy: 'Купить',
      buyCaps: 'КУПИТЬ',
      select: 'Выбрать',
      selected: 'Выбрано',
      owned: 'Куплено',
      skinsTab: 'Скины',
      mapsTab: 'Карты',
      shopTitle: 'МАГАЗИН СКИНОВ',
      titleLocker: 'ШКАФЧИК',
      titleShop: 'МАГАЗИН',
      titleMaps: '🗺️ ВЫБОР КАРТЫ',
      skinsSubTab: 'Скины',
      cosmeticsSubTab: 'Украшения',
      emotesSubTab: 'Эмоции',
      dancesSubTab: 'Танцы и Эмоции',
      endAnimsSubTab: 'Победа / Поражение',
      trailsSubTab: 'Следы',
      petsSubTab: 'Питомцы',
      petsHint: 'Выбери анимированного 3D-питомца — он будет сопровождать тебя в лобби, в бою и на пьедестале!',
      petCalendarOnlyBadge: 'День 7 Календаря',
      petIndexOnlyBadge: 'Индекс 100%',
      petEquippedLabel: 'С тобой',
      cosmeticsHint: 'Выполняй особые задания и надевай до 3 украшений одновременно (шапка, спина, обувь)',
      cosmeticSlots: {
        hat: 'Головной убор',
        back: 'На спину',
        shoes: 'Обувь',
      },
      cosmeticUnequip: 'Снять',
      cosmeticQuestHint: 'Открывается в «Заданиях»',
      victoryAnimsHeading: 'АНИМАЦИЯ ПОБЕДЫ',
      defeatAnimsHeading: 'АНИМАЦИЯ ПОРАЖЕНИЯ',
      endAnimsHint: 'Выбери позы для финального 3D-пьедестала после матча',
      freeLabel: 'Бесплатно',
      equippedLabel: 'Надето',
      previewEmoteBtn: 'Показать',
      useEmoteHint: 'Жми клавиши 1–7 в матче или выбери для 3D-превью',
      trailPreviewHint: 'Боец бежит на месте, показывая след под ногами',
      shopSubtitle: 'Выбери свой стиль! Нажми на карточку для 3D-превью',
      previewBadge: '3D ПРЕВЬЮ',
      selectedMapLabel: 'ВЫБРАННАЯ КАРТА',
      notEnoughCoins: 'Недостаточно монет!',
      dragToRotate: 'Тяни мышкой или пальцем, чтобы крутить 3D-модель',
      passiveWinsProgress: 'Побед',
      passiveLockedHint: 'Одержи 5 побед за этого бойца, чтобы открыть покупку',
      passiveBuyBtn: 'Открыть пассивку',
      passiveActiveBadge: 'АКТИВНА',
      skinAbilityTitle: 'АКТИВНАЯ СПОСОБНОСТЬ',
      skinAbilityAutoBadge: 'ОТКРЫТА СРАЗУ',
      skinAbilityEmptyHint: 'Выбери золотой/легендарный скин этого бойца, чтобы получить активную способность на [F]!',
      rarities: {
        common: 'Обычный',
        rare: 'Редкий',
        epic: 'Эпик',
        legendary: 'Легендарный',
        exotic: 'ЭКЗОТИЧЕСКИЙ',
      },
      sortLabel: 'Сортировка',
      sortModes: {
        fighter: 'По бойцам',
        rarity: 'По редкости',
        alphabetical: 'По алфавиту',
      },
      mapDifficultyAll: 'Все',
      mapDifficulties: {
        easy: 'Лёгкие',
        medium: 'Средние',
        hard: 'Сложные',
      },
      mapDifficultyCoinsLabel: 'монеты',
      petBuffLabel: 'БОНУС В БОЮ',
      petBuffTexts: {
        pet_ninja_sushi: '',
        pet_pirate_parrot: '',
        pet_cyber_dog: '',
        pet_crystal_golem: '',
        pet_mini_ufo: '',
        pet_fire_phoenix: '',
        pet_golden_burger_king: '+8% веса от фастфуда',
        pet_cyber_phoenix: '+10 кг на старте матча',
        pet_space_axolotl: '-15% потерь веса от овощей и рывков',
        pet_crystal_dragon: '+15% веса от золотой и редкой еды',
        pet_disco_ball: '×2.0 Монеты и очки · ×1.5 Набор кг',
      },
      insufficientCoinsAlertTitle: 'НЕДОСТАТОЧНО МОНЕТ!',
      insufficientCoinsMissingLabel: 'Не хватает ещё',
      legendaryMechanicsTab: '👑 Легендарные механики',
      legendaryCatalogSubtitle: 'Полный каталог элитных скинов с уникальными способностями, таймингами и точными шансами из сундуков',
      legendaryFilterAll: 'Все',
      mechanicsActiveTitle: 'АКТИВНАЯ СПОСОБНОСТЬ [F]',
      mechanicsPassiveTitle: 'ПАССИВНАЯ / ДОП. МЕХАНИКА',
      mechanicsCooldownPrefix: 'КД',
      mechanicsDurationPrefix: 'Длительность',
      mechanicsSecUnit: 'сек',
      mechanicsDropChancesTitle: 'ШАНСЫ ИЗ СУНДУКОВ',
      mechanicsNotInCase: 'Не падает',
      mechanicsBuyNowBtn: 'КУПИТЬ',
      legendaryMechanicsDetails: {
        bob_god_flash: {
          active: 'За 5 сек действия призывает 4 Золотых Бургера, падающих сверху прямо на Боба (×1.8 к весу, ×1.5 к монетам), +15 кг мгновенно и снимает все дебаффы.',
          passive: 'Золотая божественная аура (4.2 м) делает Боба неуязвимым и на лету превращает подлетающие овощи и фрукты в обычные Бургеры!',
        },
        bob_darklord_magnet: {
          active: 'Включает мощный тёмно-красный магнит на 15 сек (КД 30 сек), притягивающий весь фастфуд со всей платформы.',
          passive: 'Складывается с пассивным грави-магнитом Боба (4.2 м) для безостановочного фарма массы.',
        },
        miro_titan_armor: {
          active: 'Активирует титановую броню на 10 сек (КД 30 сек): снижает урон от овощей на 70% и защищает серию комбо-яда от сброса.',
          passive: 'В связке с пассивкой «Незламный танк» (-35% отбрасывания) позволяет стоять под любыми волнами босса.',
        },
        miro_golem_dome: {
          active: 'Создаёт непробиваемый Золотой купол на 7 сек (КД 45 сек), который физически отталкивает все овощи и фрукты без урона.',
          passive: 'Усиленная защита центра арены в сочетании с -35% к отбрасыванию от ветра и боссов.',
        },
        oliver_samurai_ghost: {
          active: 'Включает призрачную фазу самурая на 15 сек (КД 40 сек): овощи и фрукты проходят насквозь с шансом попадания всего 8%.',
          passive: 'Пассивный «Акробат» (+15% прыжок, +10% скорость) делает призрачные уклонения максимально смертоносными.',
        },
        oliver_dragon_gold: {
          active: 'Кибер-импульс по всей арене (1.5 сек, КД 35 сек): каждый обычный фастфуд с шансом 35% превращается в Золотой Бургер!',
          passive: 'Высокая скорость и прыжок Оливера позволяют первым забирать золотую еду после импульса.',
        },
        kiro_emperor_feast: {
          active: 'За 5 сек (КД 35 сек) начисляет по +10 кг каждую секунду (+50 кг к массе) и поднимает золотой Барьер Императора.',
          passive: 'Барьер Императора полностью отражает все овощи и фрукты (0 урона), а «Ценитель» усиливает редкие дропы на +15%.',
        },
        kiro_demon_bats: {
          active: 'На 10 сек (КД 45 сек) выпускает 5 3D-летучих мышей, которые кружат по арене и приносят фастфуд прямо в руки Киро.',
          passive: '2-я механика: двойной прыжок (Пробел в воздухе) запускает полёт на паре мышей, пока остальные собирают еду! Множитель веса: 95% → ×2, 5% → ×5.',
        },
        kiwi_alien_slime: {
          active: 'Увеличивает руки на 6 сек (КД 40 сек) и усиливает радиус инопланетного магнита до 14.5 м по всей арене.',
          passive: 'Пассивный инопланетный магнит (5.2 м) притягивает фастфуд, а при сборе работает таблица веса: 70% ×1.5, 25% ×2, 4.9% ×5, 0.1% ×10 (неоновый джекпот!).',
        },
        kiwi_sun_beams: {
          active: 'Окружает Киви сияющими солнечными кольцами на 10 сек (КД 60 сек).',
          passive: 'Овощи и фрукты, попавшие в солнечные кольца, с шансом 50% инвертируют свой урон и дают +кг к массе вместо отнятия (остальные 50% — как обычно).',
        },
      },
    },
    settingsLabels: {
      title: 'НАСТРОЙКИ',
      musicVolume: 'Громкость музыки',
      sfxVolume: 'Громкость эффектов',
      muted: 'Без звука',
      unmuted: 'Звук включён',
      language: 'Язык интерфейса',
      resetProgress: 'Сбросить прогресс',
      resetConfirm: 'Нажми ещё раз для сброса',
      close: 'Закрыть',
      logoutBtn: 'Выйти из аккаунта',
      cloudAccountLabel: 'Облачный аккаунт',
      changePasswordButton: '🔑 Изменить пароль',
      changePasswordTitle: 'ИЗМЕНИТЬ ПАРОЛЬ',
      currentPasswordLabel: 'Текущий пароль',
      newPasswordLabel: 'Новый пароль',
      confirmPasswordLabel: 'Повторите новый пароль',
      changePasswordBtn: 'Сохранить пароль',
      changePasswordSaving: 'Сохранение...',
      changePasswordSuccess: 'Пароль успешно изменён!',
      changePasswordSuccessBanner: '✅ Пароль успешно изменён!',
      changePasswordErrWrong: 'Неверный текущий пароль!',
      changePasswordErrMismatch: 'Новые пароли не совпадают!',
      changePasswordErrShort: 'Новый пароль должен быть не короче 4 символов.',
      changePasswordErrNotLoggedIn: 'Войди в облачный аккаунт, чтобы сменить пароль.',
      changePasswordErrOtherDevice: 'Смена пароля доступна только на устройстве регистрации.',
      changePasswordNetworkErr: 'Ошибка сети при смене пароля.',
      controlsTitle: 'Управление / Назначение клавиш',
      resetKeybindings: 'Сбросить по умолчанию',
      pressKeyPrompt: 'Нажмите клавишу...',
      keyActions: {
        moveForward: 'Движение вперёд',
        moveBackward: 'Движение назад',
        moveLeft: 'Движение влево',
        moveRight: 'Движение вправо',
        jump: 'Прыжок',
        dash: 'Рывок / Спринт',
        skinAbility: 'Способность скина',
        emote1: 'Эмоция 1',
        emote2: 'Эмоция 2',
        emote3: 'Эмоция 3',
        emote4: 'Танцевальная эмоция 4',
        pause: 'Пауза в матче',
      },
      logoutConfirmTitle: '🚪 Выйти из аккаунта?',
      logoutConfirmBeforeBold: 'Не переживайте — ваш аккаунт, монеты, скины и прогресс ',
      logoutConfirmBold: 'НЕ удалятся',
      logoutConfirmAfterBold:
        ' и останутся в облаке! Вы просто выйдете из профиля на этом устройстве и сможете войти снова в любой момент.',
      logoutConfirmStay: 'Остаться в игре',
      logoutConfirmYes: 'Да, выйти',
      resetModalTitle: '⚠️ ВНИМАНИЕ! ПОЛНЫЙ СБРОС ПРОГРЕССА',
      resetModalBody:
        'Вы уверены? Все ваши монеты, скины, питомцы, кубки и рекорды будут обнулены навсегда без возможности восстановления!',
      resetModalPasswordPlaceholder: 'Введите пароль от аккаунта для подтверждения',
      resetModalCancel: 'Отмена',
      resetModalConfirm: 'Подтвердить сброс',
      resetModalChecking: 'Проверка...',
      resetModalWrongPassword: 'Неверный пароль!',
      resetModalNetworkError: 'Ошибка сети при проверке пароля.',
      resetBannerText: '💥 ПРОГРЕСС АККАУНТА ПОЛНОСТЬЮ СБРОШЕН!',
      deleteAccountBtn: '🗑️ Удалить аккаунт',
    },
    deleteAccount: {
      title: 'УДАЛЕНИЕ АККАУНТА',
      stepLabel: 'Шаг',
      ofLabel: 'из',
      step1Headline: 'Вы действительно хотите навсегда удалить свой аккаунт?',
      step1Warning: 'Все кубки, монеты, открытые скины, питомцы, статистика и участие в клане будут уничтожены безвозвратно!',
      trophiesLabel: 'Кубки',
      coinsLabel: 'Монеты',
      skinsLabel: 'Скины',
      keepAccountBtn: '🛡️ Оставить аккаунт',
      continueStep2Btn: 'Продолжить удаление →',
      step2Headline: 'Подтвердите необратимость удаления',
      step2Checkbox: 'Я понимаю, что аккаунт и весь прогресс будут стёрты без возможности восстановления',
      step2TimerLabel: 'Кнопка разблокируется через',
      backBtn: '← Назад',
      continueStep3Btn: 'Далее к финалу →',
      step3Headline: 'Финальное подтверждение',
      step3InstructionPrefix: 'Введите точный никнейм вашего аккаунта для окончательного удаления:',
      step3InputPlaceholder: 'Введите точный никнейм...',
      finalDeleteBtn: '💥 УДАЛИТЬ АККАУНТ НАВСЕГДА',
      deletingBtn: 'Удаление...',
      errNetwork: 'Не удалось удалить аккаунт из-за ошибки сети. Попробуйте ещё раз.',
      farewellTitle: 'Аккаунт удалён',
      farewellSubtitle: 'До новых встреч в FAT RUSH!',
    },
    questsLabels: {
      dailyTitle: 'Ежедневные задания',
      achievementsTitle: 'Достижения',
      cosmeticQuestsTitle: 'Задания на украшения',
      cosmeticQuestsSubtitle: 'Уникальные 3D-аксессуары нельзя купить за монеты — только за подвиги на арене!',
      fighterUpgradesTitle: 'Прокачка бойцов',
      fighterUpgradesSubtitle: 'Одержи 5 побед за бойца, чтобы разблокировать покупку его пассивного навыка (4999 монет)',
      claim: 'Забрать',
      claimed: 'Получено',
      reward: 'Награда',
      unlocked: 'Открыто',
      locked: 'Закрыто',
      dailyBonusTitle: 'Бонус дня (3/3)',
      dailyBonusDesc: 'Выполни и забери все 3 задания за день',
      dailyBonusClaimed: 'Бонус получен!',
      specialDailyTitle: 'ЕЖЕДНЕВНОЕ ОСОБОЕ ЗАДАНИЕ',
      specialDailyBadge: 'ОСОБОЕ +400',
      specialDailyCompleted: 'Выполнено! Забери 400 монет!',
      specialDailyDoneToday: 'ВЫПОЛНЕНО НА СЕГОДНЯ',
      specialDailyCountdownPrefix: 'Новое испытание через:',
      specialDailyNextIn: 'Следующее задание через',
      specialDailyPlayHint: 'Выбери режим «ОСОБОЕ ИСПЫТАНИЕ» и нажми ИГРАТЬ',
      specialChallenges: {
        sc_1: 'Набери 120 кг, получив не более 3 ударов от овощей',
        sc_2: 'Набери 150 кг быстрее чем за 90 секунд',
        sc_3: 'Продержись 120 секунд, ни разу не попавшись под овощ',
        sc_4: 'Съешь 40 бургеров и вредной еды подряд без попаданий овощей',
        sc_5: 'Набери 130 кг без использования Рывка (Shift)',
        sc_6: 'Переживи появление 2 боссов за один матч и набери 100 кг',
        sc_7: 'Набери 110 кг, не останавливаясь на месте дольше 1 секунды',
        sc_8: 'Собери 5 золотых бонусов (золотой бургер или монеты) за один матч',
        sc_9: 'Набери 140 кг на карте «Лавовый Остров»',
        sc_10: 'Удерживай вес выше 100 кг в течение 45 секунд подряд',
        sc_11: 'Достигни веса 100 кг за 60 секунд',
        sc_12: 'Съешь 25 продуктов за 30 секунд',
        sc_13: 'Выживи после 3 ударных волн боссов за один матч',
        sc_14: 'Набери 125 кг, потеряв суммарно не более 15 кг от овощей',
        sc_15: 'Сделай 3 эмоции подряд на весе выше 100 кг',
        sc_16: 'Набери 160 кг в режиме «Особое испытание»',
        sc_17: 'Продержись 90 секунд, собирая только высококалорийную еду (бургеры, пицца, торт)',
        sc_18: 'Набери 115 кг с инверсией управления (влево=вправо, вперёд=назад)',
        sc_19: 'Набери 130 кг с ускоренным появлением и полётом еды и овощей',
        sc_20: 'Выживи 100 секунд, стартовав с 55 кг, и набери минимум 110 кг',
        sc_21: 'Набери 135 кг, ни разу не попав под красную ударную волну босса',
      },
      questDesc: {
        q_junk_20: 'Съешь 20 вредных вкусняшек',
        q_burgers_10: 'Съешь 10 сочных бургеров',
        q_no_hit_30: 'Продержись 30 сек без попаданий овощей',
        q_weight_120: 'Набери 120 кг за один забег',
        q_games_3: 'Сыграй 3 матча в любом режиме',
      },
      achTitle: {
        a_junk_50: 'Гроза фастфуда',
        a_weight_150: 'Супертяж',
        a_combo_10: 'Мастер комбо',
        a_boss_3: 'Победитель брокколи',
        a_skins_5: 'Модник на массе',
      },
      achDesc: {
        a_junk_50: 'Съешь 50 вредных продуктов суммарно',
        a_weight_150: 'Достигни веса 150 кг',
        a_combo_10: 'Собери комбо x10 подряд',
        a_boss_3: 'Переживи 3 босс-волны',
        a_skins_5: 'Открой 5 различных скинов',
      },
      cosmeticQuestDesc: {
        cos_burger_crown: 'Набери 200 кг за один матч',
        cos_propeller_cap: 'Соверши 50 прыжков через ударные и энерго-волны',
        cos_superhero_cape: 'Одержи 5 побед в онлайн-режиме',
        cos_jetpack: 'Выживи 180 секунд в одном матче',
        cos_fire_sneakers: 'Пройди 5 «Особых испытаний»',
        cos_shark_slippers: 'Набери 150 кг на карте «Солнечный Пляж»',
      },
    },
    cosmeticsData: {
      cos_burger_crown: {
        name: 'Корона Бургера',
        desc: 'Королевский двойной бургер в золотой оправе для абсолютных чемпионов массы',
      },
      cos_propeller_cap: {
        name: 'Пропеллер-кепка',
        desc: 'Радужная кепка с крутящимся винтом для мастеров акробатики',
      },
      cos_superhero_cape: {
        name: 'Супергеройский плащ',
        desc: 'Развевающийся алый плащ с золотой эмблемой победителя арены',
      },
      cos_jetpack: {
        name: 'Реактивный ранец',
        desc: 'Парные ракетные турбины за спиной с неоновым пламенем',
      },
      cos_fire_sneakers: {
        name: 'Огненные кроссовки',
        desc: 'Пылающие кроссовки с языками пламени для королей испытаний',
      },
      cos_shark_slippers: {
        name: 'Пушистые тапки-акулы',
        desc: 'Гигантские плюшевые акулы-тапочки с зубастой пастью и плавником',
      },
    },
    wheel: {
      button: 'РУЛЕТКА',
      title: 'КОЛЕСО ФОРТУНЫ',
      subtitle: '1 бесплатное вращение раз в 24 часа!',
      freeReady: 'Бесплатный спин доступен!',
      freeSpinBtn: 'КРУТИТЬ БЕСПЛАТНО',
      paidSpinBtn: 'КРУТИТЬ ЗА 300',
      nextFreeIn: 'Бесплатно через',
      spinning: 'КРУТИМ...',
      prizeTitle: 'ТВОЙ ВЫИГРЫШ!',
      close: 'Закрыть',
      notEnoughCoins: 'Недостаточно монет (нужно 300)!',
      trailUnlocked: 'Открыт новый след',
      trailOwnedBonus: 'Все следы этого ранга уже куплены — компенсация!',
      boosterGranted: 'Активирован на следующий матч',
      sectors: {
        coins_100: { short: '100', full: '100 монет' },
        coins_200: { short: '200', full: '200 монет' },
        coins_400: { short: '400', full: '400 монет' },
        coins_800: { short: '800', full: '800 монет (Джекпот!)' },
        booster_coins_20: { short: 'x1.2 МОНЕТ', full: 'Бустер x1.2 монет на следующий матч' },
        booster_weight_15: { short: '+15 КГ', full: 'Бустер +15 кг к старту на 1 матч' },
        trail_rare: { short: 'РЕД. СЛЕД', full: 'Случайный редкий след (или +500 монет)' },
        trail_epic: { short: 'ЭПИК СЛЕД', full: 'Суперприз: эпик след (или +1000 монет)' },
      },
    },
    leaderboardLabels: {
      title: 'РЕКОРДЫ',
      myRecordsTab: 'Мои рекорды',
      globalTab: 'Всемирный рейтинг',
      clansTab: 'Топ Кланов',
      empty: 'Пока нет забегов. Сыграй первый матч!',
      globalEmpty: 'Пока нет игроков в мировом рейтинге.',
      clansEmpty: 'Пока не создано ни одного клана.',
      loading: 'Загрузка рейтинга...',
      refreshBtn: 'Обновить',
      syncBtn: '🔄 Синхронизировать',
      bestWeightStat: 'Лучший вес',
      bestTimeStat: 'Лучшее время',
      onlineWinsStat: 'Побед в онлайне',
      recentRunsTitle: '10 лучших забегов',
      rankCol: 'Место',
      playerCol: 'Игрок',
      fighterCol: 'Боец / Скин',
      dateCol: 'Дата',
      youBadge: 'ТЫ',
      clanCol: 'Клан',
      membersCol: 'Участники',
      totalWeightCol: 'Общий вес',
      mode: 'Режим',
      map: 'Карта',
      weight: 'Макс. вес',
      score: 'Счёт',
      time: 'Время',
      trophySortTab: '🏆 Топ по Кубкам (Лиги)',
      weightSortTab: '⚖️ Топ по Весу',
      trophiesCol: 'Кубки',
      leagueCol: 'Лига',
      clickToInspectHint: 'Нажми на игрока, чтобы открыть профиль',
    },
    leagues: {
      title: 'ЛИГИ И КУБКИ',
      currentLeagueLabel: 'Текущая лига',
      nextLeagueLabel: 'Следующая лига',
      maxLeagueReached: 'Достигнута высшая лига!',
      progressLabel: 'До повышения',
      maxTrophiesLabel: 'Рекорд кубков',
      trophiesUnit: 'кубков',
      shieldProtected: 'Щит Бронзы: кубки не сняты',
      mvpBonus: '+5 🏆 MVP',
      promotionTitle: 'НОВАЯ ЛИГА ДОСТИГНУТА!',
      promotionSubtitle: 'Поздравляем с повышением рейтинга!',
      promotionCoins: 'Бонус монет',
      promotionCase: 'Бесплатный кейс',
      promotionTrail: 'Эксклюзивный шлейф',
      promotionContinue: 'ОТЛИЧНО!',
      names: {
        bronze: 'Бронза',
        silver: 'Серебро',
        gold: 'Золото',
        diamond: 'Алмаз',
        master: 'Мастер',
        mass_king: 'Король Массы',
      },
    },
    casesModal: {
      button: 'КЕЙСЫ',
      title: 'КЕЙСЫ И НАГРАДЫ',
      subtitle: 'Крутые 3D-кейсы за лиги и монеты: чем выше цена предмета в магазине, тем реже он падает!',
      freeCountBadge: 'Бесплатно',
      openFreeBtn: 'ОТКРЫТЬ БЕСПЛАТНО',
      buyAndOpenBtn: 'КУПИТЬ И ОТКРЫТЬ',
      freeLabel: 'БЕСПЛАТНО',
      openingLabel: 'ОТКРЫВАЕМ КЕЙС...',
      rewardTitle: 'ВЫПАЛА НАГРАДА!',
      duplicateNote: 'Предмет уже в коллекции — компенсация 45% (до цены кейса):',
      coinsRewardLabel: 'Монеты',
      skinRewardLabel: 'Новый скин',
      trailRewardLabel: 'Новый шлейф',
      petRewardLabel: 'Новый питомец',
      mapRewardLabel: 'Новая карта',
      oddsBtn: '🔍 Шансы и содержимое',
      oddsTitle: 'ШАНСЫ И СОДЕРЖИМОЕ',
      oddsSubtitle: 'Точный шанс каждого предмета рассчитывается динамически от его цены в магазине.',
      duplicateRuleNote: 'Дубликат возвращает 45% цены предмета (но не больше стоимости самого кейса).',
      shopPriceLabel: 'Цена в магазине',
      categoryCoins: 'Монеты',
      categorySkins: 'Скины',
      categoryPets: 'Питомцы',
      categoryTrails: 'Шлейфы',
      categoryMaps: 'Карты / Арены',
      notEnoughCoins: 'Недостаточно монет',
      close: 'Закрыть',
      names: {
        burger_box: {
          name: 'Обычный Бургер-Бокс',
          desc: 'Монеты (3 000 – 15 000), скины, питомцы, шлейфы и карты до 60 000 монет.',
        },
        neon_case: {
          name: 'Эпический Неон-Кейс',
          desc: 'Монеты (15 000 – 55 000), редкие и легендарные награды + ультра-редкий шанс на «Bob Бог»!',
        },
        gold_safe: {
          name: 'Легендарный Золотой Сейф',
          desc: '40 000 – 140 000 монет, элитные скины, редкие питомцы, арены и повышенный шанс на «Bob Бог»!',
        },
      },
    },
    profileModal: {
      title: 'ПРОФИЛЬ ИГРОКА',
      leagueSection: 'Рейтинговая лига',
      statsSection: 'Статистика бойца',
      bestWeight: 'Лучший вес',
      bestTime: 'Лучшее время',
      onlineWins: 'Побед в онлайне',
      gamesPlayed: 'Матчей сыграно',
      trophiesNow: 'Текущие кубки',
      trophiesMax: 'Макс. кубки',
      fighterLabel: 'Активный боец',
      clanLabel: 'Клан',
      noClan: 'Без клана',
      loading: 'Загрузка профиля...',
      notFound: 'Профиль не найден',
      close: 'Закрыть',
      respectLabel: 'Респект',
      respectBtn: '👍 Респект',
      respectGivenBtn: '👍 Респект дан',
      giftCoinsBtn: 'Подарить',
      giftCoinsTitle: 'Подарить монеты игроку',
      giftCoinsAmountLabel: 'Сумма (1 – 100 000)',
      giftCoinsSendBtn: 'Отправить подарок',
      giftCoinsSending: 'Перевод...',
      giftCoinsSuccess: 'Подарок успешно отправлен!',
      giftCoinsInvalid: 'Укажите сумму от 1 до 100 000 монет',
      giftCoinsNoFunds: 'Недостаточно монет на балансе',
      addFriendBtn: 'Добавить в друзья',
      friendRequestSent: 'Заявка отправлена',
      alreadyFriendsBadge: '✓ В друзьях',
      writeMessageBtn: 'Написать',
      inviteLobbyBtn: 'Пригласить',
      inviteLobbySent: 'Приглашение отправлено!',
      globalRankLabel: 'Место в мире',
      indexProgressLabel: 'Индекс скинов',
      selfProfileBadge: 'Твой профиль',
      loginRequiredHint: 'Войди в облачный аккаунт, чтобы дарить монеты, ставить респект и писать друзьям.',
      accountManagementTitle: 'Управление аккаунтом',
      changePasswordBtn: '🔑 Изменить пароль',
      mottoLabel: 'Статус',
      mottoPlaceholder: 'Напиши статус или девиз (до 60 симв.)...',
      mottoEmpty: 'Статус не указан',
      mottoEditBtn: 'Изменить',
      mottoSaveBtn: 'Сохранить',
      mottoCancelBtn: 'Отмена',
      giftMaxBtn: 'МАКС',
    },
    lobby: {
      onlinePlayersPrefix: 'В сети сейчас:',
      onlinePlayersSuffix: 'игроков',
      inGameCountSuffix: 'в игре',
      profileHint: 'Профиль',
      casesBtn: 'КЕЙСЫ',
      difficultyLabel: 'Сложность',
      difficultyEasy: 'Лёгкая',
      difficultyMedium: 'Средняя',
      difficultyHard: 'Сложная',
      fightersBtn: 'БОЙЦЫ',
      shopBtn: 'МАГАЗИН',
      indexBtn: 'ИНДЕКС',
      questsBtn: 'ЗАДАНИЯ',
      clansBtn: 'КЛАНЫ',
      friendsBtn: 'ДРУЗЬЯ',
      recordsBtn: 'РЕКОРДЫ',
      rewardsBtn: 'НАГРАДЫ',
      promoBtn: 'ПРОМОКОДЫ',
      wheelBtn: 'РУЛЕТКА',
      tutorialBtn: 'ОБУЧЕНИЕ',
      settingsBtn: 'НАСТРОЙКИ',
      playOnlineBtn: 'ИГРАТЬ ОНЛАЙН',
      playSoloBtn: 'ИГРАТЬ',
      controlsCompact: 'WASD • ПРОБЕЛ • SHIFT • F',
      clickCharacterHint: 'Нажми на бойца',
      leagueExclusiveBadge: 'Лига Мастер (2000+ 🏆)',
      hintArrows: 'Стрелки',
      hintMove: 'Движение',
      hintJump: 'Прыжок',
      hintDash: 'Рывок / ПКМ',
      hintPause: 'Пауза',
      mainPlayBtn: 'ИГРАТЬ >>>',
      modePickerTitle: 'ВЫБОР РЕЖИМА',
      casualModeTitle: 'Обычный режим',
      onlineModeTitle: 'Онлайн 1v1–4v4',
      changeMapBtn: 'Выбрать карту',
      clickToChangeMap: 'Нажми, чтобы сменить карту',
    },
    auth: {
      titleRegister: 'СОЗДАНИЕ АККАУНТА',
      titleLogin: 'ВХОД В АККАУНТ',
      subtitle: 'Облачное сохранение прогресса, друзей и мирового рейтинга FAT RUSH',
      tabRegister: 'Регистрация',
      tabLogin: 'Вход',
      nicknameLabel: 'Никнейм',
      nicknamePlaceholder: 'От 2 до 16 символов',
      passwordLabel: 'Пароль',
      passwordPlaceholder: 'Минимум 4 символа',
      submitRegister: 'Создать аккаунт',
      submitLogin: 'Войти в игру',
      loading: 'Подключение к облаку...',
      deviceLockedPrefix: 'С этого устройства уже создан аккаунт:',
      errNicknameTaken: 'Этот никнейм уже занят! Выбери другой или войди.',
      errNicknameInvalid: 'Никнейм должен содержать от 2 до 16 символов (буквы, цифры, _).',
      errPasswordShort: 'Пароль должен быть не короче 4 символов.',
      errAccountNotFound: 'Аккаунт с таким никнеймом не найден.',
      errInvalidCredentials: 'Неверный пароль.',
      errNetwork: 'Ошибка сети при подключении к базе данных.',
      cloudSyncing: 'Синхронизация...',
      cloudSynced: 'Облако подключено',
      loggedInAs: 'Аккаунт',
    },
    friends: {
      title: 'ДРУЗЬЯ',
      searchPlaceholder: 'Найти игрока по никнейму...',
      searchBtn: 'Поиск',
      searching: 'Поиск...',
      noResults: 'Игроки с таким ником не найдены',
      addFriendBtn: 'Добавить',
      requestSent: 'Запрос отправлен',
      alreadyFriend: 'Уже в друзьях',
      incomingRequestsTitle: 'Входящие заявки',
      acceptBtn: 'Принять',
      declineBtn: 'Отклонить',
      friendsListTitle: 'Список друзей',
      emptyFriends: 'У тебя пока нет друзей. Найди игроков через поиск выше!',
      statusOnline: 'В сети',
      statusInLobby: 'В лобби',
      statusOffline: 'Оффлайн',
      bestWeightLabel: 'Рекорд',
      inviteBtn: 'Пригласить в лобби',
      invitedFeedback: 'Приглашение отправлено!',
      inviteToPartyBtn: 'В группу',
      invitedToParty: 'Позвали в группу!',
      removeBtn: 'Удалить',
      inviteBannerTitle: 'Приглашение в лобби!',
      inviteJoinBtn: 'Войти',
      inviteDismissBtn: 'Позже',
      lobbyCreatedNotice: 'Лобби создано! Приглашение отправлено другу.',
      chatBtn: 'Чат',
      chatTitlePrefix: 'Личный чат:',
      chatPlaceholder: 'Написать сообщение другу...',
      chatSendBtn: 'Отправить',
      chatEmpty: 'Пока нет сообщений. Поздоровайся первым или отправь стикер!',
      chatSendRoomBtn: '📎 Отправить код моей комнаты',
      chatRoomCodeLabel: 'Приглашение в комнату:',
      chatJoinRoomBtn: 'Войти в комнату',
      chatNoRoomNotice: 'Сначала создай или открой онлайн-комнату, чтобы поделиться кодом.',
      chatStickersLabel: 'Стикеры:',
      chatGiftBtn: '🎁 Подарить',
      unreadLabel: 'новых',
      viewProfileBtn: 'Профиль',
      syncBtn: '🔄 Синхронизировать',
      partyFull: 'Группа заполнена',
      alreadyInParty: 'Уже в группе',
      playerOffline: 'Игрок не в сети',
      partySent: 'В группе!',
    },
    emotesData: {
      wave: { name: 'Приветствие', desc: 'Дружелюбный взмах рукой и наклон головы' },
      flip: { name: 'Сальто', desc: 'Акробатический прыжок с кувырком вперёд' },
      breakdance: { name: 'Брейк-данс', desc: 'Головокружительное вращение на голове' },
      breakbeat: { name: 'Брейк-бит', desc: 'Дерзкий кач с резкими движениями рук под фанк-бит' },
      moonwalk: { name: 'Лунная походка', desc: 'Плавное скольжение назад под синти-грув' },
      robot: { name: 'Робот-дэнс', desc: 'Чёткие механические движения под электро-бит' },
      victory_flex: { name: 'Победный Флекс', desc: 'Демонстрация мощи, бицепсов и золотая поза' },
    },
    victoryAnimsData: {
      victory_dance: { name: 'Победный танец', desc: 'Зажигательный танец чемпиона на вершине пьедестала' },
      victory_flip: { name: 'Сальто чемпиона', desc: 'Фирменный кувырок с эффектным приземлением' },
      victory_champ: { name: 'Поза чемпиона', desc: 'Гордо поднятые вверх руки и триумфальный клич' },
    },
    defeatAnimsData: {
      defeat_sigh: { name: 'Грустный вздох', desc: 'Усталый наклон вперёд и опустившиеся плечи' },
      defeat_knees: { name: 'На коленях', desc: 'Драматичное падение на колени от потери калорий' },
      defeat_shrug: { name: 'Пожимает плечами', desc: 'Недоумевающий взгляд и разведённые руки' },
    },
    podium: {
      titleVictory: 'ПОБЕДА!',
      titleDefeat: 'ПОРАЖЕНИЕ',
      titleMultiplayer: 'ИТОГИ АРЕНЫ',
      continueToResults: 'К результатам',
      placePrefix: 'МЕСТО',
      fourthPlaceLabel: '4 место',
      trophyDeltaLabel: 'Рейтинг кубков',
      mvpBadge: 'MVP',
      bronzeProtectedNotice: 'Щит Бронзы: рейтинг защищён',
    },
    trailsData: {
      dust: { name: 'Обычная пыль', desc: 'Лёгкие облачка пыли при каждом шаге' },
      crumbs: { name: 'Крошки бургеров', desc: 'Разлетающиеся крошки булочки, сыра и салата' },
      neon: { name: 'Неоновый шлейф', desc: 'Яркие кибер-искры в стиле неон' },
      fire: { name: 'Огненный след', desc: 'Горячие искры и пламя под ногами' },
      gold: { name: 'Золотой дождь', desc: 'Ослепительные золотые блёстки и сияние' },
      diamond_dust: { name: 'Алмазная пыль', desc: 'Эксклюзивный ледяной шлейф Лиги Мастер с алмазными искрами' },
    },
    petsData: {
      pet_ninja_sushi: {
        name: 'Ниндзя-Суши',
        desc: 'Крутой ролл с красной повязкой и парой мини-катан за спиной.',
      },
      pet_pirate_parrot: {
        name: 'Пиратский Попугай',
        desc: 'Яркий попугай в треуголке с повязкой на глазу и взмахами крыльев.',
      },
      pet_cyber_dog: {
        name: 'Кибер-Пёс',
        desc: 'Верный неоновый робо-пёс со светящимся визором и реактивным ошейником.',
      },
      pet_crystal_golem: {
        name: 'Кристальный Големчик',
        desc: 'Парящий мини-голем из сияющих граней, окружённый кристаллической орбитой.',
      },
      pet_mini_ufo: {
        name: 'Мини-НЛО',
        desc: 'Хромированная тарелка со стеклянным куполом, мини-пришельцем и лучом.',
      },
      pet_fire_phoenix: {
        name: 'Огненный Феникс',
        desc: 'Пламенная птица с огненным хохолком, золотыми крыльями и шлейфом искр.',
      },
      pet_golden_burger_king: {
        name: 'Золотой Бургер-Кинг',
        desc: 'Эксклюзив Дня 7: парящий королевский бургер (+8% веса от фастфуда).',
      },
      pet_cyber_phoenix: {
        name: 'Кибер-Феникс',
        desc: 'Эксклюзив Дня 7: неоновый меха-феникс (+10 кг к стартовому весу).',
      },
      pet_space_axolotl: {
        name: 'Космо-Аксолотль',
        desc: 'Эксклюзив Дня 7: милый звёздный аксолотль (-15% потерь веса в бою).',
      },
      pet_crystal_dragon: {
        name: 'Кристальный Дракон',
        desc: 'Эксклюзив Дня 7: ледяной мини-дракон (+15% веса от золотой и редкой еды).',
      },
      pet_disco_ball: {
        name: 'Диско-шар',
        desc: 'Экзотический питомец за 100% коллекции: ×2.0 монеты и очки, ×1.5 к набору массы!',
      },
    },
    loginCalendar: {
      button: 'Награда за вход',
      title: 'КАЛЕНДАРЬ ВХОДА (7 ДНЕЙ)',
      subtitle: 'Заходи каждый день за монетами — на 7-й день тебя ждёт эксклюзивный питомец с бонусом!',
      dayPrefix: 'День',
      claimBtn: 'ЗАБРАТЬ НАГРАДУ',
      claimedBadge: 'Получено',
      todayClaimedHint: 'Сегодняшняя награда уже получена — возвращайся завтра!',
      exclusivePetLabel: 'Эксклюзивный питомец Дня 7',
      repeatBonusLabel: '+1500 монет (если все уже собраны)',
      rewardClaimedTitle: 'Награда получена!',
      close: 'Закрыть',
    },
    indexAlbum: {
      button: 'ИНДЕКС',
      title: 'ИНДЕКС ПЕРСОНАЖЕЙ',
      subtitle: 'Коллекционный альбом: собирай все скины каждого бойца за награды и открой Экзотического питомца!',
      fullCollectionBanner: 'ПОЛНАЯ КОЛЛЕКЦИЯ ИГРЫ',
      fullCollectionProgress: 'СКИНОВ СОБРАНО',
      claimMasterPetBtn: '🪩 ЗАБРАТЬ ЭКЗОТИЧЕСКОГО ПИТОМЦА «ДИСКО-ШАР»',
      masterPetClaimedBadge: '🪩 ЭКЗОТИЧЕСКИЙ ПИТОМЕЦ «ДИСКО-ШАР» ПОЛУЧЕН!',
      secretPetName: '??? (Секретный питомец)',
      secretPetDesc: 'Засекреченный Экзотический питомец! Собери все 32 скина в игре, чтобы узнать, кто это и какие бонусы он даёт.',
      secretPetClaimBtn: '🔒 ЗАБРАТЬ СЕКРЕТНОГО ЭКЗОТИЧЕСКОГО ПИТОМЦА',
      secretPetShopHint: 'Собери 32/32 скина в Индексе, чтобы рассекретить этого питомца!',
      secretPetRevealTitle: 'РАССЕКРЕЧЕНО! ЭКЗОТИЧЕСКИЙ ПИТОМЕЦ ОТКРЫТ!',
      tabPrefix: 'Индекс',
      skinsCollected: 'Собрано скинов',
      claimCharRewardBtn: '🎁 ЗАБРАТЬ НАГРАДУ (+25 000 🪙)',
      charMasterBadgePrefix: 'Мастер',
      needAllSkinsHint: 'Собери все скины этого бойца, чтобы забрать +25 000 монет и значок!',
      ownedBadge: 'Открыт',
      lockedBadge: 'Не открыт',
      goToShopBtn: 'Открыть в магазине',
      rewardPopupTitle: 'Награда Индекса получена!',
      petBuffCoinsScore: '×2.0 Монеты и очки',
      petBuffWeight: '×1.5 Набор кг',
      close: 'Закрыть',
    },
    clans: {
      button: 'Кланы',
      title: 'КЛАНЫ',
      createTab: 'Создать клан',
      searchTab: 'Поиск кланов',
      myClanTab: 'Мой клан',
      createTitle: 'СОЗДАТЬ СВОЙ КЛАН',
      createCostLabel: 'Стоимость создания',
      nameLabel: 'Название клана',
      namePlaceholder: 'Например: Короли Бургеров',
      tagLabel: 'Тег (3–4 символа)',
      tagPlaceholder: 'FAT',
      iconLabel: 'Иконка герба',
      colorLabel: 'Цвет герба',
      createBtn: 'Создать клан',
      searchPlaceholder: 'Название или тег клана...',
      searchBtn: 'Найти',
      joinBtn: 'Вступить',
      leaveBtn: 'Выйти из клана',
      disbandBtn: 'Распустить клан',
      disbandConfirm: 'Нажми ещё раз, чтобы распустить',
      membersTitle: 'Участники клана',
      leaderBadge: 'ЛИДЕР',
      totalWeightLabel: 'Суммарный вес',
      inviteFriendTitle: 'Пригласить друзей в клан',
      inviteBtn: 'Позвать',
      invitedFeedback: 'Приглашение отправлено!',
      incomingInvitesTitle: 'Приглашения в клан',
      acceptBtn: 'Вступить',
      declineBtn: 'Отклонить',
      noClansFound: 'Кланы не найдены. Создай первый!',
      noFriendsToInvite: 'Нет свободных друзей для приглашения.',
      errNameInvalid: 'Название должно быть от 3 до 20 символов.',
      errTagInvalid: 'Тег должен содержать 3–4 буквы или цифры.',
      errNotEnoughCoins: 'Недостаточно монет (нужно 2000)!',
      errTagTaken: 'Клан с таким тегом уже существует!',
      errClanFull: 'Клан переполнен (максимум 15 участников).',
      errAlreadyInClan: 'Сначала выйди из текущего клана.',
      createdSuccess: 'Клан создан! Тег добавлен к твоему нику.',
      joinedSuccess: 'Добро пожаловать в клан!',
      inviteBannerTitle: 'Приглашение в клан!',
    },
    charactersData: {
      yura: {
        name: 'Bob',
        bio: 'Убеждённый геймер в больших наушниках. Не отрывается от монитора даже ради двойного бекона.',
        quips: {
          pickup: ['Вот это бафф массы!', 'Bob одобряет двойной сыр!', 'Плюс кило к DPS!'],
          hit: ['Уберите от меня эту траву!', 'Ай! Витаминный дебафф!', 'Не кидай морковку в геймера!'],
          dash: ['Турбо-живот вперёд!', 'Bob вжух!'],
          victory: ['GG WP! Я стал центром притяжения!'],
        },
      },
      sanya: {
        name: 'Miro',
        bio: 'Энергичный спортсмен с золотистыми кудрями. Уверен, что бургер — это быстрые углеводы после разминки.',
        quips: {
          pickup: ['Чистая энергия и булка!', 'Расту на глазах!', 'Плюс кило в рывок!'],
          hit: ['Эй, я на диету не подписывался!', 'Овощной фол!', 'Минус темп, ребята!'],
          dash: ['Спортивный рывок!', 'Дорогу Miro!'],
          victory: ['Форма набрана на все 200%!'],
        },
      },
      dima: {
        name: 'Oliver',
        bio: 'Вечно улыбчивый парень в толстовке. Уклоняется от огурцов со скоростью доставки пиццы.',
        quips: {
          pickup: ['Вкусный лут!', 'Улыбаемся и кушаем торт!', 'Кайф и карамель!'],
          hit: ['Ай, прилетело!', 'Коварный помидор!', 'Сюрикен-кабачок!'],
          dash: ['Техника толстовки!', 'Исчез как кусок пиццы!'],
          victory: ['На позитиве и с солидным весом!'],
        },
      },
      ilya: {
        name: 'Kiro',
        bio: 'Собранный босс в строгом галстуке и подтяжках. Требует квартальный отчёт в картошке фри.',
        quips: {
          pickup: ['Премиальная поставка!', 'Kiro одобряет добавку!', 'Деловой бургер!'],
          hit: ['Нарушение регламента!', 'Охрана, уберите этот арбуз!', 'Испорченный пиджак!'],
          dash: ['Деловой подкат!', 'С дороги, стажёры!'],
          victory: ['Безупречная сделка на массу!'],
        },
      },
      svyatik: {
        name: 'Kiwi',
        bio: 'Ловкая героиня со светлыми волосами и счастливой звездой. Охотится за самыми редкими пончиками арены.',
        quips: {
          pickup: ['Звёздный перекус!', 'Идеальный баланс вкуса!', 'Невероятно вкусно!'],
          hit: ['Фу, брокколи!', 'Не порть мне настроение!', 'Хьюстон, у нас салат!'],
          dash: ['Молниеносный рывок!', 'Лечу к победе!'],
          victory: ['Блестящая победа Kiwi!'],
        },
      },
    },
    skinsNames: {
      yura_fat: 'Bob',
      yura_god: 'Bob Бог',
      yura_sport: 'Bob Спортсмен',
      yura_cyberpunk: 'Bob Киберпанк',
      yura_phantom: 'Bob Фантом',
      yura_darklord: 'Bob Повелитель Тьмы',
      sanya_jock: 'Miro',
      sanya_chef: 'Miro Шеф',
      sanya_gold: 'Miro Златой',
      sanya_titan: 'Miro Титан',
      sanya_viking: 'Miro Викинг',
      sanya_robo: 'Miro Робо-Броня',
      sanya_golem: 'Miro Золотой Голем',
      dima_ninja: 'Oliver',
      dima_cyber: 'Oliver Кибер',
      dima_chill: 'Oliver Чилл',
      dima_samurai: 'Oliver Самурай',
      dima_skater: 'Oliver Скейтер',
      dima_master_ninja: 'Oliver Ниндзя',
      dima_cyberdragon: 'Oliver Кибер-Дракон',
      ilya_king: 'Kiro',
      ilya_prince: 'Kiro Неоновый Босс',
      ilya_demon: 'Kiro Демон',
      ilya_agent: 'Kiro Агент',
      ilya_spaceknight: 'Kiro Космо-Рыцарь',
      ilya_emperor: 'Kiro Император',
      svyatik_astro: 'Kiwi',
      svyatik_dj: 'Kiwi Диджей',
      svyatik_alien: 'Kiwi Пришелец',
      svyatik_pirate: 'Kiwi Пират',
      svyatik_shaman: 'Kiwi Шаман',
      svyatik_sunguardian: 'Kiwi Хранитель Солнца',
    },
    mapsData: {
      kitchen: {
        name: 'Безумная Кухня',
        mechanicName: 'Скользкое масло',
        desc: 'Глянцевый кафель с масляными лужами — персонаж слегка скользит!',
      },
      space: {
        name: 'Орбита Фастфуда',
        mechanicName: 'Низкая гравитация',
        desc: 'Высокие прыжки на космической станции среди колец Сатурна!',
      },
      beach: {
        name: 'Солнечный Пляж',
        mechanicName: 'Морской ветер',
        desc: 'Порывы океанского бриза периодически сдувают в сторону!',
      },
      rooftop: {
        name: 'Крыша Небоскрёба',
        mechanicName: 'Движущаяся площадка',
        desc: 'Платформа плавно дрейфует в облаках над мегаполисом!',
      },
      lava: {
        name: 'Лавовый Остров',
        mechanicName: 'Сужающийся край',
        desc: 'Огненная арена медленно сужается со временем — держись центра!',
      },
      cyber_arena: {
        name: 'Кибер-Арена',
        mechanicName: 'Голографический дрейф',
        desc: 'Неоновая киберпанк-платформа парит среди летающих машин и дронов!',
      },
      ice_peak: {
        name: 'Ледяной Пик',
        mechanicName: 'Горный гололёд',
        desc: 'Заснеженная вершина со скользким льдом, метелью и лавинами вдалеке!',
      },
      abandoned_castle: {
        name: 'Заброшенный Замок',
        mechanicName: 'Древние руины',
        desc: 'Мрачный каменный двор с башнями, факелами, летучими мышами и призраками!',
      },
      candy_land: {
        name: 'Конфетная Страна',
        mechanicName: 'Сахарный прыжок',
        desc: 'Сладкая арена с низкой гравитацией, воздушными шарами и конфетти!',
      },
    },
    comicPopups: {
      yum: ['НЯМ!', 'ВКУСНО!', 'ЖИР+', 'СОЧНО!', 'КАЙФ!'],
      hit: ['БАМ!', 'ФУ!', 'ОЙ!', 'ШМЯК!', 'ТРАВА!'],
      golden: 'ЗОЛОТОЙ +25 КГ!',
      boss: 'БОСС-ОВОЩ!',
      powerup: 'БОНУС!',
    },
    online: {
      playSolo: 'ИГРАТЬ ОДНОМУ',
      playOnline: 'ИГРАТЬ ОНЛАЙН',
      playRanked: '🏆 ИГРАТЬ В РЕЙТИНГ',
      rankedTitle: '🏆 РЕЙТИНГ',
      rankedRulesLine: 'Победа: +25 🏆 | MVP: +5 🏆 | Поражение: -15 🏆',
      rankedOnlyHumansHint: 'Рейтинговый подбор: только реальные игроки',
      nicknameTitle: 'ТВОЙ НИКНЕЙМ',
      nicknamePlaceholder: 'Введи ник (2-16 симв.)',
      nicknameHint: 'Ник увидят друзья в лобби и над персонажем',
      saveNickname: 'Продолжить',
      changeNickname: 'Сменить ник',
      onlineHubTitle: 'ОНЛАЙН-АРЕНА',
      createLobby: 'Создать лобби',
      joinByCode: 'Войти по коду',
      codePlaceholder: 'КОД (5 СИМВ.)',
      joinBtn: 'Войти',
      orDivider: 'или введи код комнаты друга',
      roomCode: 'КОД ЛОББИ',
      copyCode: 'Скопировать код',
      copyLink: 'Скопировать ссылку',
      copied: 'Скопировано!',
      hostBadge: 'ХОСТ',
      ready: 'ГОТОВ!',
      notReady: 'НЕ ГОТОВ',
      toggleReady: 'ГОТОВ!',
      startMatch: 'СТАРТ МАТЧА',
      waitingHost: 'Ждём запуска от хоста...',
      needReadyHint: 'Все игроки должны нажать «Готов»',
      needPlayersHint: 'Для старта нужно минимум 2 игрока',
      leaveLobby: 'Выйти из лобби',
      kick: 'Выгнать',
      spectator: 'Зритель',
      spectatingNotice: 'Режим наблюдателя — матч уже идёт',
      reconnecting: 'Переподключение к комнате...',
      disconnectedTag: 'Офлайн',
      ping: 'Пинг',
      connected: 'В сети',
      connecting: 'Подключение...',
      playersCount: 'Игроки',
      selectMap: 'Карта (выбирает хост)',
      selectMode: 'Режим матча',
      switchTeam: 'Сменить команду',
      teamRed: 'Красные',
      teamBlue: 'Синие',
      customizeFighter: 'Боец и скин',
      countdownStarting: 'МАТЧ НАЧНЁТСЯ ЧЕРЕЗ',
      go: 'ВПЕРЁД!',
      eliminated: 'ВЫБЫЛ!',
      respawning: 'Возвращение на арену...',
      chatTitle: 'Чат лобби',
      chatPlaceholder: 'Написать сообщение...',
      send: 'Отпр.',
      quickEmotes: ['🍔 ЖРАТЬ!', '👉 СЮДА!', '⚠️ ОСТОРОЖНО!', '😂 ХА-ХА!', '🔥 ГО!', '👑 Я КОРОЛЬ!', '🥦 ФУ, ОВОЩИ!'],
      modes: {
        weight_king: { name: 'Король веса', desc: '3 минуты: кто наберёт больше всего кг, тот и побеждает!' },
        last_standing: { name: 'Последний выживший', desc: 'Упал с платформы или похудел ниже 40 кг — выбываешь!' },
        team_battle: { name: 'Командный', desc: 'Красные против Синих: побеждает самый тяжёлый суммарный вес!' },
      },
      errors: {
        ROOM_NOT_FOUND: 'Лобби не найдено. Проверь код комнаты!',
        ROOM_FULL: 'Лобби заполнено.',
        MATCH_IN_PROGRESS: 'Матч уже идёт. Нельзя войти как участник.',
        INVALID_NICKNAME: 'Введи корректный ник от 2 до 16 символов.',
        KICKED: 'Хост исключил тебя из лобби.',
        CONNECTION_FAILED: 'Не удалось подключиться к серверу.',
      },
      results: {
        title: 'ИТОГИ МАТЧА',
        winnerLabel: 'ПОБЕДИТЕЛЬ',
        drawLabel: 'НИЧЬЯ!',
        teamWins: 'ПОБЕДА КОМАНДЫ',
        youPlaced: 'Твоё место',
        burgersEaten: 'Бургеров',
        veggieHits: 'Попаданий овощей',
        maxWeight: 'Макс. вес',
        coinsEarned: 'Монет',
        rematch: 'РЕВАНШ',
        backToLobby: 'Вернуться в лобби',
        exit: 'Покинуть комнату',
        titles: {
          glutton: 'Главный обжора',
          broccoli_king: 'Король брокколи',
          dodger: 'Неуловимый пончик',
          heavyweight: 'Гравитационный босс',
          survivor: 'Железный желудок',
        },
        mvpBadge: 'MVP',
        bronzeProtectedNotice: 'Щит Бронзы (<200 🏆): кубки сохранены',
        trophyDeltaLabel: 'Изменение кубков',
        unrankedNotice: 'Тренировочный матч (кубки только против живых игроков)',
      },
      liveStandings: 'Таблица веса',
      chatToggle: 'Чат',
      hostOnlyMapNotice: 'Карту выбирает хост',
      mapLockedUnowned: 'Не куплена',
      teamMatchesBtn: 'КОМАНДНЫЕ БОИ 1v1–4v4',
      formatPickerTitle: 'ВЫБОР ФОРМАТА МАТЧА',
      formatPickerSubtitle: 'Битва на двух параллельных платформах через пропасть',
      matchTypeTitle: 'ВЫБОР ТИПА МАТЧА',
      onlineMatchBtn: 'Онлайн-игра',
      onlineMatchDesc: 'Подбор соперников по сети + 7-секундное голосование за правила и таймер',
      customMatchBtn: 'Своя игра',
      customMatchDesc: 'Закрытое лобби: выбирай карту, правила, время, распределяй друзей и ботов',
      formats: {
        '1v1': { title: '1 на 1', subtitle: 'Дуэль на двух платформах (1x масштаб)' },
        '2v2': { title: '2 на 2', subtitle: 'Командная схватка (1.4x платформа)' },
        '3v3': { title: '3 на 3', subtitle: 'Трио против трио (1.55x платформа)' },
        '4v4': { title: '4 на 4', subtitle: 'Полная мясорубка (1.7x платформа)' },
      },
      rules: {
        time: { name: 'На время', desc: 'Побеждает команда с большим суммарным весом по таймеру (или досрочно, если враги выбыли)' },
        target_race: { name: 'Гонка до цели', desc: 'Кто первым наберёт командную цель веса (200 × игроков), тот и победил!' },
        survival: { name: 'На выживание', desc: 'Последний выживший: до 300с или пока вся команда соперников не упадёт / не опустится до ≤40 кг' },
      },
      party: {
        title: 'Группа',
        membersCount: 'В группе',
        leaveParty: 'Выйти из группы',
        inviteBannerTitle: 'Приглашение в группу!',
        locked1v1InParty2: 'В группе 2 игрока: 1 на 1 доступен только в Своей игре',
        lockedMinSize: 'В группе игроков больше, чем мест в команде для Онлайна',
        modalTitle: '⚔️ ПРИГЛАШЕНИЕ В КОМАНДУ',
        acceptBtn: '✅ ПРИНЯТЬ',
        declineBtn: '❌ ОТКЛОНИТЬ',
        mute5MinBtn: 'Заглушить на 5 минут',
        modePrefix: 'Режим',
        defaultModeLabel: 'Командная битва 1v1–4v4',
        mutedToastPrefix: 'Приглашения заглушены на 5 минут от',
      },
      voting: {
        title: 'ГОЛОСОВАНИЕ ЗА ПРАВИЛА',
        subtitle: 'Выбери режим и длительность раунда (побеждает большинство голосов)',
        secLeft: 'сек до старта',
        votesLabel: 'Голосов',
        winnerChosen: 'Выбраны правила:',
      },
      customLobby: {
        roundTimeLabel: 'Длительность раунда (сек)',
        secondsUnit: 'сек',
        ruleLabel: 'Правила победы',
        addBot: '+ Добавить бота',
        removeBot: 'Убрать бота',
        botTag: 'БОТ',
        moveToBlue: 'В Синие',
        moveToRed: 'В Красные',
        splitTeamsHint: 'Распределяй участников по командам Синие и Красные',
      },
      startWithBots: 'Начать с ботами',
      waitingRealPlayers: 'Ожидание реальных игроков...',
      inviteFriendsBtn: '+ ПРИГЛАСИТЬ В ЛОББИ',
      inviteModalTitle: 'ПРИГЛАСИТЬ ДРУЗЕЙ В ЛОББИ',
      inviteEmptySlotBtn: '+ Пригласить друга',
      inviteNoFriends: 'Пока нет друзей. Добавь друзей через главное меню!',
      inviteSendBtn: 'Позвать',
      inviteSentBtn: 'Приглашение отправлено!',
      inviteLoadingFriends: 'Загрузка друзей...',
    },
    tutorial: {
      button: '🎓 ОБУЧЕНИЕ',
      promptTitle: 'Добро пожаловать в FAT RUSH!',
      promptDesc: 'Пройди короткое двухэтапное обучение по меню и 3D-арене и получи бонус +300 монет на старт!',
      promptStart: '🎓 ПРОЙТИ ОБУЧЕНИЕ',
      promptSkip: 'Пропустить',
      stage1Badge: 'ЭТАП 1 · ГИД ПО МЕНЮ',
      nextBtn: 'Далее',
      practiceBtn: 'К 3D-тренировке!',
      skipBtn: 'Пропустить обучение',
      exitTutorialBtn: 'Выйти из тренировки',
      stage1Steps: [
        {
          targetId: 'modes',
          title: 'Режимы игры и Онлайн',
          desc: 'Выбирай Классический режим, Особое испытание дня или командные 3D-схватки 1v1–4v4 с друзьями.',
        },
        {
          targetId: 'characters',
          title: 'Шкафчик, способности и питомцы',
          desc: 'Выбирай бойцов и скины (элитные скины открывают активную способность на [F]!), экипируй питомцев, украшения и эмоции.',
        },
        {
          targetId: 'shop',
          title: 'Магазин, бустеры и промокоды',
          desc: 'Покупай скины, следы, карты и бустеры на вес/монеты. Промокоды можно активировать прямо в Магазине или Настройках!',
        },
        {
          targetId: 'wheel',
          title: 'Колесо Фортуны и Календарь',
          desc: 'Крути бесплатное Колесо Фортуны раз в 24 часа и собирай награды в 7-дневном календаре (вплоть до редкого питомца!).',
        },
        {
          targetId: 'quests',
          title: 'Задания и Достижения',
          desc: 'Выполняй 3 ежедневных задания и особые испытания за монеты и эксклюзивные косметические награды.',
        },
        {
          targetId: 'friends',
          title: 'Кланы, Друзья и Рекорды',
          desc: 'Добавляй друзей по нику, вступай в клан с тегом и поднимайся в таблице лидеров по весу и победам!',
        },
      ],
      stage2Badge: 'ЭТАП 2 · ТРЕНИРОВОЧНАЯ АРЕНА',
      stage2Steps: {
        1: {
          title: 'Шаг 1/5: Движение, прыжок и рывок',
          desc: 'Управляй бойцом (WASD), прыгни (Пробел) и сделай Рывок (Shift). В Классическом режиме прыжок тратит -1.5 кг, а спринт -2 кг/сек!',
          checks: { move: 'Движение (WASD)', jump: 'Прыжок (Пробел)', dash: 'Рывок (Shift)' },
        },
        2: {
          title: 'Шаг 2/5: Набирай массу!',
          desc: 'Съешь 4 единицы фастфуда на арене. Помни: если твой вес упадёт до 40 кг или ниже — ты проиграешь!',
        },
        3: {
          title: 'Шаг 3/5: Овощной яд (до ×2.5) и Очищение',
          desc: 'Поймай 2 тренировочных арбуза (8 → 11 кг, до ×2.5). 2 фастфуда сбрасывают цепь, а Мега-Кола или 3-й бургер снимают яд!',
        },
        4: {
          title: 'Шаг 4/5: Ударная волна!',
          desc: 'Приближается энергетическая волна — перепрыгни её (Пробел) ИЛИ пробейся сквозь неё Рывком (Shift)!',
        },
        5: {
          title: 'Шаг 5/5: Босс и Бургер-Бомбы',
          desc: 'Подбирай Бургер-Бомбы и подбегай с ними к Боссу (3 HP), чтобы нанести урон. После победы забери золотой Сундук Босса!',
        },
      },
      completeTitle: 'ОБУЧЕНИЕ ЗАВЕРШЕНО!',
      completeDesc: 'Ты освоил все механики арены и готов крушить соперников!',
      completeReward: 'НАГРАДА: +300 МОНЕТ',
      completeAlreadyClaimed: 'Награда +300 монет уже получена ранее — отличная разминка!',
      completeReturnBtn: 'В главное меню',
    },
  },
  en: {
    appTitle: 'FAT RUSH',
    subtitle: 'Pack on the pounds, dodge the salad!',
    play: 'PLAY',
    characters: 'Fighters',
    shop: 'Shop',
    maps: 'Maps',
    quests: 'Quests',
    leaderboard: 'Records',
    friendsBtn: 'Friends',
    settings: 'Settings',
    language: 'Language',
    languageModal: {
      button: 'LANGUAGES',
      title: 'Select Language',
      subtitle: 'Translates the entire game interface instantly',
      close: 'Close',
    },
    controlHint: 'WASD / Arrows — Move · Space — Jump · Shift / RMB — Dash · F — Ability · Esc — Pause',
    passiveLabel: 'FIGHTER PASSIVE',
    passives: {
      yura: {
        name: 'Gravi-Magnet',
        desc: 'A passive 4.2m mini-magnet continuously pulls nearby snacks & coins.',
      },
      sanya: {
        name: 'Unbreakable Tank',
        desc: 'Boss shockwaves, Strong Wind, and bumps push 35% weaker.',
      },
      dima: {
        name: 'Acrobat',
        desc: '+15% jump height and +10% movement speed across all arenas.',
      },
      ilya: {
        name: 'Connoisseur',
        desc: '+15% weight & coins from rare/golden treats (pizza, cake, golden burger, coins).',
      },
      svyatik: {
        name: 'Energy Shield',
        desc: 'Every 35s an automatic energy bubble activates, blocking 1 incoming hit.',
      },
    },
    skinAbilities: {
      bob_god_flash: {
        name: "God's Wrath",
        desc: 'Light pillar & lightning! Grants +15 kg, cleanses poison & slows, drops 4 Golden Burgers from above (×1.8 weight, ×1.5 coins) and emits a 5s golden aura turning veggies & fruits into Burgers! (CD 90s)',
      },
      bob_darklord_magnet: {
        name: 'Dark Magnet',
        desc: 'Emits a dark-red aura for 15s and pulls all junk food across the entire platform! (CD 30s)',
      },
      miro_titan_armor: {
        name: 'Titanium Armor',
        desc: 'Equips titanium plating for 10s: -70% veggie damage and prevents poison combo reset! (CD 30s)',
      },
      miro_golem_dome: {
        name: 'Golden Dome',
        desc: 'Projects a glowing golden dome for 7s that deflects all veggies and fruits away! (CD 45s)',
      },
      oliver_samurai_ghost: {
        name: 'Phantom Samurai',
        desc: 'Phases into a spirit for 15s — veggies and fruits pass harmlessly through (only 8% hit chance)! (CD 40s)',
      },
      oliver_dragon_gold: {
        name: 'Cyber-Gold Pulse',
        desc: 'Sends a cyber pulse across the arena: every regular snack has a 35% chance to become a Golden Burger! (CD 35s)',
      },
      kiro_emperor_feast: {
        name: 'Imperial Feast',
        desc: 'Grants +10 kg/sec for 5s (+50 kg) AND activates a royal Emperor Barrier deflecting all veggies and fruits with zero damage! (CD 35s)',
      },
      kiro_demon_bats: {
        name: 'Demon Swarm',
        desc: 'Summons 5 bats for 10s (fetching food + Space mid-air for bat flight!) with bonus mass odds: 95% ×2, 5% ×5! (CD 45s)',
      },
      kiwi_alien_slime: {
        name: 'Alien Magnet',
        desc: 'Passive & active alien fast-food magnet + bonus mass table: 70% ×1.5, 25% ×2, 4.9% ×5, 0.1% ×10 jackpot! (CD 40s)',
      },
      kiwi_sun_beams: {
        name: 'Solar Rings',
        desc: 'Radiates solar rings for 10s: veggies and fruits entering the radius have a 50% chance to invert damage into +kg mass! (CD 60s)',
      },
    },
    modes: {
      endless: { name: 'Classic Mode', desc: 'Grow endlessly without a weight cap and set records' },
      special: { name: 'SPECIAL CHALLENGE', desc: 'Unique daily challenge with custom rules (+400 coins)' },
      ranked: { name: '🏆 RANKED', desc: 'Competitive 1v1 & 2v2 matches for trophies & leagues!' },
    },
    splash: {
      skip: 'Skip',
    },
    promo: {
      button: '🎟️ PROMO CODES',
      lobbyBtn: '🎁 Promos',
      title: 'SECRET PROMO CODE',
      subtitle: 'Enter a developer code to claim rewards to your account!',
      placeholder: 'ENTER CODE...',
      activateBtn: 'REDEEM',
      activating: 'Checking...',
      emptyErr: 'Enter a promo code!',
      notLoggedInErr: 'Sign in to your cloud account to redeem promo codes.',
      invalidErr: 'Promo code not found. Double-check spelling!',
      inactiveErr: 'This promo code is no longer active.',
      exhaustedErr: 'This promo code has reached its max uses.',
      alreadyRedeemedErr: 'You already redeemed this promo code!',
      networkErr: 'Network error while validating promo code.',
      successTitle: 'Promo code redeemed!',
      coinsReward: 'coins added',
      trailReward: 'Unlocked trail',
      petReward: 'Unlocked pet',
      skinReward: 'Unlocked skin',
      adminGodSuccess: '👑 ADMIN ACCESS ACTIVATED: All rewards unlocked & +999,999,999 🪙!',
      close: 'Close',
    },
    hud: {
      weight: 'WEIGHT',
      kg: 'KG',
      score: 'SCORE',
      combo: 'COMBO',
      target: 'TARGET',
      time: 'TIME',
      dash: 'DASH',
      ready: 'READY',
      bossIncoming: 'BOSS WAVE!',
      wind: 'WIND',
      pause: 'Pause',
      mute: 'Audio',
      restart: 'Restart',
      mobileJump: 'JUMP',
      mobileDash: 'DASH',
      debuffAlarmPrefix: '⚠️ ALARM:',
      debuffs: {
        wind: { name: 'STRONG WIND!', desc: 'Gale pushes you sideways — steer hard!' },
        energy_waves: { name: 'ENERGY WAVES!', desc: 'Jump over glowing rings (-12 kg on hit)!' },
        ice: { name: 'SLIPPERY ICE!', desc: 'Arena floor froze over — watch your drift!' },
        veggie_rain: { name: 'VEGGIE RAIN!', desc: 'Double veggie spawn rate for 10s!' },
        heavy_gravity: { name: 'HEAVY GRAVITY!', desc: 'Lower speed & jump for 10s!' },
      },
      sahurnyaShieldReady: 'SHIELD READY',
      sahurnyaShieldRecharging: 'SHIELD',
      skinAbilityReady: 'READY',
      skinAbilityActive: 'ACTIVE',
      specialChallengeLabel: 'CHALLENGE',
      boosterCoinsActive: '+20% coins',
      boosterWeightActive: '+15 kg start',
      powerups: {
        shield: 'SHIELD',
        magnet: 'MAGNET',
        slowmo: 'SLOW-MO',
        double: 'x2 SCORE',
      },
      mapEventWarnPrefix: '⚡ ARENA HAZARD:',
      mapEventActivePrefix: '🔥 EVENT:',
      ghostSpookActive: '👻 GHOST SPOOK! Controls inverted!',
      caramelSlowActive: '🍯 STICKY CARAMEL! Movement slowed!',
      poisonComboPrefix: '⚠️ POISON COMBO:',
      poisonNextHit: 'Next hit:',
      cleanseProgress: 'Cleanse:',
      cleanseUnit: 'fast food',
      rimCollapseWarn: '⚠️ OUTER RIM COLLAPSING IN',
      bossHpLabel: 'CHEF BOSS',
      carryingBomb: '🔥 BURGER BOMB! Hit the Boss (get close or Dash)!',
      megaColaCleansed: '🥤 MEGA COLA! POISON CLEANSED!',
      bossChestBonus: '👑 BOSS CHEST: +150 COINS & +25 KG!',
      teamYou: 'YOUR TEAM',
      teamOpp: 'OPPONENTS',
      mapEvents: {
        kitchen_pan: {
          name: 'SIZZLING FRYING PAN!',
          warnDesc: 'Watch the red lane — jump over the sweeping pan!',
          activeDesc: 'Giant pan sweeping across — leap right over it!',
        },
        lava_geysers: {
          name: 'LAVA GEYSERS!',
          warnDesc: 'Step away from red warning circles — eruption in 2s!',
          activeDesc: 'Blazing magma pillars erupting across the island!',
        },
        rooftop_wind: {
          name: 'ALTITUDE GALE!',
          warnDesc: 'Massive rooftop wind gusts incoming!',
          activeDesc: 'Strong wind pushes food & fighters toward edges!',
        },
        space_zero_g: {
          name: 'ZERO GRAVITY!',
          warnDesc: 'Orbital gravity failing — prepare for floaty jumps!',
          activeDesc: '2x higher, floaty low-G jumps for 10 seconds!',
        },
        beach_tidal_wave: {
          name: 'TIDAL WAVE!',
          warnDesc: 'Huge ocean surge rolling onto the beach!',
          activeDesc: 'Wave washes snacks away and pushes fighters!',
        },
        cyber_lasers: {
          name: 'LASER GRID!',
          warnDesc: 'Arena security laser beams charging up!',
          activeDesc: 'Jump over sweeping neon laser beams!',
        },
        ice_half_freeze: {
          name: 'FLASH FREEZE!',
          warnDesc: 'Half the summit turns into slick black ice!',
          activeDesc: 'Heavy sliding inertia on the frozen half (12s)!',
        },
        castle_ghosts: {
          name: 'GHOST HAUNTING!',
          warnDesc: 'Ancient castle spirits are awakening!',
          activeDesc: 'Avoid ghosts — spooky fog & inverted controls for 4s!',
        },
        candy_caramel: {
          name: 'CARAMEL PUDDLES!',
          warnDesc: 'Sticky caramel splashes + sweet bonus treats!',
          activeDesc: 'Puddles slow you down — grab extra donuts & cake!',
        },
      },
    },
    pause: {
      title: 'PAUSED',
      resume: 'Resume',
      restart: 'Restart',
      toLobby: 'Back to Lobby',
    },
    result: {
      victory: 'VICTORY!',
      gameOver: 'GAME OVER',
      newRecord: 'NEW RECORD!',
      reasonTarget: 'Target weight reached! Undisputed heavyweight!',
      reasonThin: 'Weight dropped under 40 kg! Blown away by broccoli!',
      reasonFell: 'Fell off the edge of the arena!',
      reasonTime: 'Time ran out before hitting the target weight!',
      reasonSpecialComplete: 'Special Challenge completed! Claim +400 coins in Quests!',
      reasonSpecialFailed: 'Special Challenge condition broken — try again!',
      finalWeight: 'Final Weight',
      maxWeight: 'Peak Weight',
      score: 'Score',
      time: 'Time',
      junkEaten: 'Snacks Eaten',
      maxCombo: 'Best Combo',
      coinsEarned: 'Coins Earned',
      playAgain: 'PLAY AGAIN',
      toLobby: 'Back to Lobby',
      saveScreenshot: 'Screenshot',
      streakLabel: 'Win Streak',
      breakdown: {
        base: 'Match Base',
        scoreBonus: 'Score Bonus',
        survivalBonus: 'Survival',
        placementBonus: 'Rank / Win',
        arenaBonus: 'Arena Pickups',
        streakBonus: 'Streak',
        boosterBonus: 'Booster +20%',
        mapDifficultyBonus: 'Map Difficulty',
      },
      weightComments: {
        tiny: 'Too skinny! The veggies got the best of you.',
        light: 'Light snack, nowhere near heavyweight glory!',
        chubby: 'Solid belly! That pizza worked wonders.',
        heavy: 'Absolute unit! The arena floor is cracking!',
        legend: 'GRAVITY ANOMALY! Burgers are orbiting around you!',
      },
    },
    shopLabels: {
      coins: 'Coins',
      buy: 'Buy',
      buyCaps: 'BUY',
      select: 'Select',
      selected: 'Selected',
      owned: 'Owned',
      skinsTab: 'Skins',
      mapsTab: 'Maps',
      shopTitle: 'SKIN SHOP',
      titleLocker: 'LOCKER',
      titleShop: 'SHOP',
      titleMaps: '🗺️ SELECT MAP',
      skinsSubTab: 'Skins',
      cosmeticsSubTab: 'Cosmetics',
      emotesSubTab: 'Emotes',
      dancesSubTab: 'Dances & Emotes',
      endAnimsSubTab: 'Victory / Defeat',
      trailsSubTab: 'Trails',
      petsSubTab: 'Pets',
      petsHint: 'Pick an animated 3D pet companion to follow you in lobby, matches, and podium!',
      petCalendarOnlyBadge: 'Calendar Day 7',
      petIndexOnlyBadge: 'Index 100%',
      petEquippedLabel: 'Active',
      cosmeticsHint: 'Complete special cosmetic quests and equip up to 3 wearables (Hat, Back, Shoes)',
      cosmeticSlots: {
        hat: 'Hat',
        back: 'Back',
        shoes: 'Shoes',
      },
      cosmeticUnequip: 'Unequip',
      cosmeticQuestHint: 'Unlock via Quests',
      victoryAnimsHeading: 'VICTORY ANIMATION',
      defeatAnimsHeading: 'DEFEAT ANIMATION',
      endAnimsHint: 'Choose your poses for the end-of-match 3D podium',
      freeLabel: 'Free',
      equippedLabel: 'Equipped',
      previewEmoteBtn: 'Preview',
      useEmoteHint: 'Press 1–7 in-game or click any card for 3D preview',
      trailPreviewHint: 'Your fighter runs in place to showcase footstep particles',
      shopSubtitle: 'Pick your style! Click any card for live 3D preview',
      previewBadge: '3D PREVIEW',
      selectedMapLabel: 'ACTIVE ARENA',
      notEnoughCoins: 'Not enough coins!',
      dragToRotate: 'Drag with mouse or finger to rotate the 3D model',
      passiveWinsProgress: 'Wins',
      passiveLockedHint: 'Win 5 matches with this fighter to unlock purchase',
      passiveBuyBtn: 'Unlock Passive',
      passiveActiveBadge: 'ACTIVE',
      skinAbilityTitle: 'ACTIVE ABILITY',
      skinAbilityAutoBadge: 'AUTO UNLOCKED',
      skinAbilityEmptyHint: 'Select a gold/legendary skin of this fighter to unlock its active [F] ability!',
      rarities: {
        common: 'Common',
        rare: 'Rare',
        epic: 'Epic',
        legendary: 'Legendary',
        exotic: 'EXOTIC',
      },
      sortLabel: 'Sort by',
      sortModes: {
        fighter: 'By Fighter',
        rarity: 'By Rarity',
        alphabetical: 'Alphabetical',
      },
      mapDifficultyAll: 'All',
      mapDifficulties: {
        easy: 'Easy',
        medium: 'Medium',
        hard: 'Hard',
      },
      mapDifficultyCoinsLabel: 'coins',
      petBuffLabel: 'MATCH BUFF',
      petBuffTexts: {
        pet_ninja_sushi: '',
        pet_pirate_parrot: '',
        pet_cyber_dog: '',
        pet_crystal_golem: '',
        pet_mini_ufo: '',
        pet_fire_phoenix: '',
        pet_golden_burger_king: '+8% fast-food weight',
        pet_cyber_phoenix: '+10 kg starting weight',
        pet_space_axolotl: '-15% weight loss from hits & sprint',
        pet_crystal_dragon: '+15% gold & rare food weight',
        pet_disco_ball: '×2.0 Coins & Score · ×1.5 Weight gain',
      },
      insufficientCoinsAlertTitle: 'NOT ENOUGH COINS!',
      insufficientCoinsMissingLabel: 'Need',
      legendaryMechanicsTab: '👑 Legendary Mechanics',
      legendaryCatalogSubtitle: 'Full showcase of elite skins with ability breakdowns, timings, and exact chest drop odds',
      legendaryFilterAll: 'All',
      mechanicsActiveTitle: 'ACTIVE ABILITY [F]',
      mechanicsPassiveTitle: 'PASSIVE / EXTRA MECHANIC',
      mechanicsCooldownPrefix: 'CD',
      mechanicsDurationPrefix: 'Duration',
      mechanicsSecUnit: 's',
      mechanicsDropChancesTitle: 'CHEST DROP ODDS',
      mechanicsNotInCase: 'Not in chest',
      mechanicsBuyNowBtn: 'BUY SKIN',
      legendaryMechanicsDetails: {
        bob_god_flash: {
          active: 'Drops 4 Golden Burgers from above onto Bob (×1.8 weight, ×1.5 coins), grants +15 kg, and cleanses all debuffs for 5s.',
          passive: 'Golden divine aura (4.2m) grants full invulnerability and transmutes approaching veggies & fruits mid-air into regular Burgers!',
        },
        bob_darklord_magnet: {
          active: 'Unleashes a dark-red arena-wide magnet for 15s (CD 30s), pulling all fast food straight to Bob.',
          passive: 'Stacks seamlessly with Bob’s 4.2m passive Gravity Magnet for nonstop mass gain.',
        },
        miro_titan_armor: {
          active: 'Activates Titanium Armor for 10s (CD 30s): reduces veggie & fruit damage by 70% and protects poison combos from resetting.',
          passive: 'Combines with Indestructible Tank (-35% knockback) to hold ground through heavy boss shockwaves.',
        },
        miro_golem_dome: {
          active: 'Projects a glowing Golden Dome for 7s (CD 45s) that physically deflects all veggies and fruits with zero damage.',
          passive: 'Reinforces center-arena control alongside Miro’s -35% wind and shockwave knockback resistance.',
        },
        oliver_samurai_ghost: {
          active: 'Enters Phantom Samurai form for 15s (CD 40s): veggies and fruits phase straight through (only 8% hit chance).',
          passive: 'Pairs with Acrobat (+15% jump height, +10% run speed) for effortless high-speed dodging.',
        },
        oliver_dragon_gold: {
          active: 'Fires a Cyber-Gold Pulse across the arena (1.5s, CD 35s): every regular snack has a 35% chance to turn into a Golden Burger!',
          passive: 'Oliver’s high agility lets you snatch newly minted Golden Burgers before rivals react.',
        },
        kiro_emperor_feast: {
          active: 'Grants +10 kg every second for 5s (+50 kg total, CD 35s) while raising a glowing golden Emperor Barrier.',
          passive: 'The Emperor Barrier deflects 100% of incoming veggies & fruits for 0 damage, paired with Connoisseur (+15% rare/gold food).',
        },
        kiro_demon_bats: {
          active: 'Summons 5 animated 3D bats for 10s (CD 45s) that swoop around the arena bringing snacks directly to Kiro.',
          passive: '2nd Mechanic: Press Space mid-air to glide/fly on demon bats while others keep looting! Weight roll: 95% → ×2, 5% → ×5.',
        },
        kiwi_alien_slime: {
          active: 'Engages giant alien arms for 6s (CD 40s), expanding the alien fast-food magnet radius to 14.5m across the arena.',
          passive: 'Passive alien magnet (5.2m) always pulls nearby snacks; bonus weight odds: 70% ×1.5, 25% ×2, 4.9% ×5, 0.1% ×10 neon jackpot!',
        },
        kiwi_sun_beams: {
          active: 'Ignites blazing Solar Rings around Kiwi for 10s (CD 60s).',
          passive: 'Veggies & fruits entering the solar rings have a 50% chance to invert damage into +kg bonus weight (other 50% behave normally).',
        },
      },
    },
    settingsLabels: {
      title: 'SETTINGS',
      musicVolume: 'Music Volume',
      sfxVolume: 'SFX Volume',
      muted: 'Muted',
      unmuted: 'Sound On',
      language: 'Language',
      resetProgress: 'Reset Progress',
      resetConfirm: 'Click again to confirm',
      close: 'Close',
      logoutBtn: 'Sign Out',
      cloudAccountLabel: 'Cloud Account',
      changePasswordButton: '🔑 Change Password',
      changePasswordTitle: 'CHANGE PASSWORD',
      currentPasswordLabel: 'Current Password',
      newPasswordLabel: 'New Password',
      confirmPasswordLabel: 'Confirm New Password',
      changePasswordBtn: 'Save Password',
      changePasswordSaving: 'Saving...',
      changePasswordSuccess: 'Password successfully changed!',
      changePasswordSuccessBanner: '✅ Password successfully changed!',
      changePasswordErrWrong: 'Wrong current password!',
      changePasswordErrMismatch: 'New passwords do not match!',
      changePasswordErrShort: 'New password must be at least 4 characters.',
      changePasswordErrNotLoggedIn: 'Sign in to a cloud account to change password.',
      changePasswordErrOtherDevice: 'Password change is only allowed on the registered device.',
      changePasswordNetworkErr: 'Network error while changing password.',
      controlsTitle: 'Controls / Keybindings',
      resetKeybindings: 'Reset to Defaults',
      pressKeyPrompt: 'Press a key...',
      keyActions: {
        moveForward: 'Move Forward',
        moveBackward: 'Move Backward',
        moveLeft: 'Move Left',
        moveRight: 'Move Right',
        jump: 'Jump',
        dash: 'Dash / Sprint',
        skinAbility: 'Skin Ability',
        emote1: 'Emote 1',
        emote2: 'Emote 2',
        emote3: 'Emote 3',
        emote4: 'Dance Emote 4',
        pause: 'Match Pause',
      },
      logoutConfirmTitle: '🚪 Sign Out?',
      logoutConfirmBeforeBold: 'Don’t worry — your account, coins, skins, and progress will ',
      logoutConfirmBold: 'NOT be deleted',
      logoutConfirmAfterBold:
        ' and will stay safe in the cloud! You will simply sign out on this device and can sign back in anytime.',
      logoutConfirmStay: 'Stay in Game',
      logoutConfirmYes: 'Yes, Sign Out',
      resetModalTitle: '⚠️ WARNING! FULL PROGRESS RESET',
      resetModalBody:
        'Are you sure? All your coins, skins, pets, trophies, and records will be wiped to zero forever with no way to recover them!',
      resetModalPasswordPlaceholder: 'Enter account password to confirm',
      resetModalCancel: 'Cancel',
      resetModalConfirm: 'Confirm Reset',
      resetModalChecking: 'Verifying...',
      resetModalWrongPassword: 'Wrong password!',
      resetModalNetworkError: 'Network error while verifying password.',
      resetBannerText: '💥 ACCOUNT PROGRESS COMPLETELY RESET!',
      deleteAccountBtn: '🗑️ Delete Account',
    },
    deleteAccount: {
      title: 'DELETE ACCOUNT',
      stepLabel: 'Step',
      ofLabel: 'of',
      step1Headline: 'Are you sure you want to permanently delete your account?',
      step1Warning: 'All trophies, coins, unlocked skins, pets, stats, and clan membership will be permanently destroyed!',
      trophiesLabel: 'Trophies',
      coinsLabel: 'Coins',
      skinsLabel: 'Skins',
      keepAccountBtn: '🛡️ Keep Account',
      continueStep2Btn: 'Continue Deletion →',
      step2Headline: 'Confirm Permanent Deletion',
      step2Checkbox: 'I understand that my account and all progress will be erased with no way to recover them',
      step2TimerLabel: 'Button unlocks in',
      backBtn: '← Back',
      continueStep3Btn: 'Proceed to Final Step →',
      step3Headline: 'Final Confirmation',
      step3InstructionPrefix: 'Type your exact account nickname to permanently delete it:',
      step3InputPlaceholder: 'Enter exact nickname...',
      finalDeleteBtn: '💥 DELETE ACCOUNT FOREVER',
      deletingBtn: 'Deleting...',
      errNetwork: 'Could not delete account due to a network error. Please try again.',
      farewellTitle: 'Account Deleted',
      farewellSubtitle: 'See you next time in FAT RUSH!',
    },
    questsLabels: {
      dailyTitle: 'Daily Quests',
      achievementsTitle: 'Achievements',
      cosmeticQuestsTitle: 'Cosmetic Quests',
      cosmeticQuestsSubtitle: 'Unique 3D wearables cannot be bought with coins — earn them by mastering the arena!',
      fighterUpgradesTitle: 'Fighter Upgrades',
      fighterUpgradesSubtitle: 'Win 5 matches on a fighter to unlock their passive skill purchase (4,999 coins)',
      claim: 'Claim',
      claimed: 'Claimed',
      reward: 'Reward',
      unlocked: 'Unlocked',
      locked: 'Locked',
      dailyBonusTitle: 'Daily Completion Bonus (3/3)',
      dailyBonusDesc: 'Claim all 3 daily quests today for an extra reward',
      dailyBonusClaimed: 'Bonus Claimed!',
      specialDailyTitle: 'DAILY SPECIAL CHALLENGE',
      specialDailyBadge: 'SPECIAL +400',
      specialDailyCompleted: 'Completed! Claim 400 coins!',
      specialDailyDoneToday: 'COMPLETED FOR TODAY',
      specialDailyCountdownPrefix: 'New challenge in:',
      specialDailyNextIn: 'Next challenge in',
      specialDailyPlayHint: 'Select SPECIAL CHALLENGE mode and press PLAY',
      specialChallenges: {
        sc_1: 'Reach 120 kg taking at most 3 veggie hits',
        sc_2: 'Reach 150 kg in under 90 seconds',
        sc_3: 'Survive 120 seconds without getting hit by a veggie',
        sc_4: 'Eat 40 junk items in a row without any veggie hits',
        sc_5: 'Reach 130 kg without using Dash (Shift)',
        sc_6: 'Survive 2 boss spawns in one match and reach 100 kg',
        sc_7: 'Reach 110 kg while moving continuously (no idle > 1s)',
        sc_8: 'Collect 5 golden bonuses (golden burgers or arena coins) in one match',
        sc_9: 'Reach 140 kg on Lava Island',
        sc_10: 'Stay above 100 kg for 45 seconds consecutively',
        sc_11: 'Reach 100 kg within 60 seconds',
        sc_12: 'Eat 25 food items within 30 seconds',
        sc_13: 'Survive 3 boss shockwaves in one match',
        sc_14: 'Reach 125 kg losing at most 15 kg total to veggies',
        sc_15: 'Perform 3 emotes in a row while above 100 kg',
        sc_16: 'Reach 160 kg in Special Challenge mode',
        sc_17: 'Survive 90s eating only high-calorie food (burgers, pizza, cake)',
        sc_18: 'Reach 115 kg with inverted controls',
        sc_19: 'Reach 130 kg with accelerated food & veggie speed',
        sc_20: 'Survive 100s starting at 55 kg and reach at least 110 kg',
        sc_21: 'Reach 135 kg without ever getting hit by a boss red shockwave',
      },
      questDesc: {
        q_junk_20: 'Eat 20 junk food snacks',
        q_burgers_10: 'Eat 10 juicy burgers',
        q_no_hit_30: 'Survive 30s without getting hit by veggies',
        q_weight_120: 'Reach 120 kg in a single run',
        q_games_3: 'Play 3 matches in any mode',
      },
      achTitle: {
        a_junk_50: 'Fast Food Legend',
        a_weight_150: 'Super Heavyweight',
        a_combo_10: 'Combo Master',
        a_boss_3: 'Broccoli Buster',
        a_skins_5: 'Fashionably Round',
      },
      achDesc: {
        a_junk_50: 'Eat 50 junk food items in total',
        a_weight_150: 'Reach 150 kg weight',
        a_combo_10: 'Reach a x10 snack combo',
        a_boss_3: 'Survive 3 boss waves',
        a_skins_5: 'Unlock 5 different skins',
      },
      cosmeticQuestDesc: {
        cos_burger_crown: 'Reach 200 kg in a single match',
        cos_propeller_cap: 'Perform 50 jumps over shockwaves & energy waves',
        cos_superhero_cape: 'Win 5 online multiplayer matches',
        cos_jetpack: 'Survive 180 seconds in a single match',
        cos_fire_sneakers: 'Complete 5 Special Challenges',
        cos_shark_slippers: 'Reach 150 kg on Sunny Beach',
      },
    },
    cosmeticsData: {
      cos_burger_crown: {
        name: 'Burger Crown',
        desc: 'A royal double-patty burger encased in a jeweled golden crown',
      },
      cos_propeller_cap: {
        name: 'Propeller Cap',
        desc: 'Colorful arcade cap topped with a spinning propeller blade',
      },
      cos_superhero_cape: {
        name: 'Superhero Cape',
        desc: 'Flowing crimson cape with a golden crest of arena champions',
      },
      cos_jetpack: {
        name: 'Rocket Jetpack',
        desc: 'Twin metallic rocket boosters blazing behind your back',
      },
      cos_fire_sneakers: {
        name: 'Blazing Sneakers',
        desc: 'Chunky flame-winged kicks forged for Special Challenge masters',
      },
      cos_shark_slippers: {
        name: 'Plush Shark Slippers',
        desc: 'Fluffy toothy shark slippers straight from Sunny Beach',
      },
    },
    wheel: {
      button: 'ROULETTE',
      title: 'WHEEL OF FORTUNE',
      subtitle: '1 free spin every 24 hours!',
      freeReady: 'Free spin available!',
      freeSpinBtn: 'SPIN FOR FREE',
      paidSpinBtn: 'SPIN FOR 300',
      nextFreeIn: 'Free spin in',
      spinning: 'SPINNING...',
      prizeTitle: 'YOU WON!',
      close: 'Close',
      notEnoughCoins: 'Not enough coins (need 300)!',
      trailUnlocked: 'New trail unlocked',
      trailOwnedBonus: 'All trails of this tier owned — coin bonus!',
      boosterGranted: 'Active for your next match',
      sectors: {
        coins_100: { short: '100', full: '100 coins' },
        coins_200: { short: '200', full: '200 coins' },
        coins_400: { short: '400', full: '400 coins' },
        coins_800: { short: '800', full: '800 coins (Jackpot!)' },
        booster_coins_20: { short: 'x1.2 COINS', full: 'x1.2 coins booster for next match' },
        booster_weight_15: { short: '+15 KG', full: '+15 kg starting weight booster for 1 match' },
        trail_rare: { short: 'RARE TRAIL', full: 'Random Rare Trail (or +500 coins)' },
        trail_epic: { short: 'EPIC TRAIL', full: 'Super Prize: Epic Trail (or +1000 coins)' },
      },
    },
    leaderboardLabels: {
      title: 'LEADERBOARD',
      myRecordsTab: 'My Records',
      globalTab: 'World Ranking',
      clansTab: 'Top Clans',
      empty: 'No runs recorded yet. Play your first match!',
      globalEmpty: 'No players in the world ranking yet.',
      clansEmpty: 'No clans created yet.',
      loading: 'Loading world ranking...',
      refreshBtn: 'Refresh',
      syncBtn: '🔄 Sync',
      bestWeightStat: 'Best Weight',
      bestTimeStat: 'Best Time',
      onlineWinsStat: 'Online Wins',
      recentRunsTitle: 'Top 10 Best Runs',
      rankCol: 'Rank',
      playerCol: 'Player',
      fighterCol: 'Fighter / Skin',
      dateCol: 'Date',
      youBadge: 'YOU',
      clanCol: 'Clan',
      membersCol: 'Members',
      totalWeightCol: 'Total Weight',
      mode: 'Mode',
      map: 'Map',
      weight: 'Max Weight',
      score: 'Score',
      time: 'Time',
      trophySortTab: '🏆 Trophy Ranking (Leagues)',
      weightSortTab: '⚖️ Top Weight',
      trophiesCol: 'Trophies',
      leagueCol: 'League',
      clickToInspectHint: 'Click a player to inspect their profile',
    },
    leagues: {
      title: 'LEAGUES & TROPHIES',
      currentLeagueLabel: 'Current League',
      nextLeagueLabel: 'Next League',
      maxLeagueReached: 'Highest league reached!',
      progressLabel: 'Next tier',
      maxTrophiesLabel: 'Peak Trophies',
      trophiesUnit: 'trophies',
      shieldProtected: 'Bronze Shield: 0 trophies lost',
      mvpBonus: '+5 🏆 MVP',
      promotionTitle: 'NEW LEAGUE REACHED!',
      promotionSubtitle: 'Your ranked tier just climbed!',
      promotionCoins: 'Coin Bonus',
      promotionCase: 'Free Case',
      promotionTrail: 'Exclusive Trail',
      promotionContinue: 'AWESOME!',
      names: {
        bronze: 'Bronze',
        silver: 'Silver',
        gold: 'Gold',
        diamond: 'Diamond',
        master: 'Master',
        mass_king: 'Mass King',
      },
    },
    casesModal: {
      button: 'CASES',
      title: 'CASES & REWARDS',
      subtitle: '3D reward cases from Leagues & Coins — higher shop price means rarer drop odds!',
      freeCountBadge: 'Free',
      openFreeBtn: 'OPEN FREE',
      buyAndOpenBtn: 'BUY & OPEN',
      freeLabel: 'FREE',
      openingLabel: 'OPENING CASE...',
      rewardTitle: 'REWARD UNLOCKED!',
      duplicateNote: 'Already owned — 45% price refund (capped at case price):',
      coinsRewardLabel: 'Coins',
      skinRewardLabel: 'New Skin',
      trailRewardLabel: 'New Trail',
      petRewardLabel: 'New Pet',
      mapRewardLabel: 'New Arena',
      oddsBtn: '🔍 Odds & Contents',
      oddsTitle: 'DROP ODDS & CONTENTS',
      oddsSubtitle: 'Exact drop percentages scale dynamically from each item’s shop price.',
      duplicateRuleNote: 'Duplicates refund 45% of shop price (up to the case price).',
      shopPriceLabel: 'Shop price',
      categoryCoins: 'Coins',
      categorySkins: 'Skins',
      categoryPets: 'Pets',
      categoryTrails: 'Trails',
      categoryMaps: 'Arenas',
      notEnoughCoins: 'Not enough coins',
      close: 'Close',
      names: {
        burger_box: {
          name: 'Classic Burger Box',
          desc: 'Coins (3,000 – 15,000), affordable skins, basic pets, trails & arenas up to 60,000.',
        },
        neon_case: {
          name: 'Epic Neon Case',
          desc: 'Coins (15,000 – 55,000), rare+ rewards & ultra-rare chance for Bob God!',
        },
        gold_safe: {
          name: 'Legendary Gold Safe',
          desc: '40,000 – 140,000 coins, elite skins, rare pets, arenas & higher Bob God odds!',
        },
      },
    },
    profileModal: {
      title: 'PLAYER PROFILE',
      leagueSection: 'Ranked League',
      statsSection: 'Fighter Stats',
      bestWeight: 'Best Weight',
      bestTime: 'Best Time',
      onlineWins: 'Online Wins',
      gamesPlayed: 'Games Played',
      trophiesNow: 'Current Trophies',
      trophiesMax: 'Peak Trophies',
      fighterLabel: 'Active Fighter',
      clanLabel: 'Clan',
      noClan: 'No Clan',
      loading: 'Loading profile...',
      notFound: 'Profile not found',
      close: 'Close',
      respectLabel: 'Respect',
      respectBtn: '👍 Respect',
      respectGivenBtn: '👍 Respected',
      giftCoinsBtn: 'Gift',
      giftCoinsTitle: 'Send Coin Gift',
      giftCoinsAmountLabel: 'Amount (1 – 100,000)',
      giftCoinsSendBtn: 'Send Gift',
      giftCoinsSending: 'Sending...',
      giftCoinsSuccess: 'Gift delivered!',
      giftCoinsInvalid: 'Enter an amount from 1 to 100,000 coins',
      giftCoinsNoFunds: 'Insufficient coins',
      addFriendBtn: 'Add Friend',
      friendRequestSent: 'Request Sent',
      alreadyFriendsBadge: '✓ Friends',
      writeMessageBtn: 'Message',
      inviteLobbyBtn: 'Invite',
      inviteLobbySent: 'Invite Sent!',
      globalRankLabel: 'Global Rank',
      indexProgressLabel: 'Skin Index',
      selfProfileBadge: 'Your Profile',
      loginRequiredHint: 'Sign in to gift coins, give respect, or message friends.',
      accountManagementTitle: 'Account Management',
      changePasswordBtn: '🔑 Change Password',
      mottoLabel: 'Status',
      mottoPlaceholder: 'Write a status or motto (up to 60 chars)...',
      mottoEmpty: 'No status set',
      mottoEditBtn: 'Edit',
      mottoSaveBtn: 'Save',
      mottoCancelBtn: 'Cancel',
      giftMaxBtn: 'MAX',
    },
    lobby: {
      onlinePlayersPrefix: 'Online now:',
      onlinePlayersSuffix: 'players',
      inGameCountSuffix: 'in game',
      profileHint: 'Profile',
      casesBtn: 'CASES',
      difficultyLabel: 'Difficulty',
      difficultyEasy: 'Easy',
      difficultyMedium: 'Medium',
      difficultyHard: 'Hard',
      fightersBtn: 'FIGHTERS',
      shopBtn: 'SHOP',
      indexBtn: 'INDEX',
      questsBtn: 'QUESTS',
      clansBtn: 'CLANS',
      friendsBtn: 'FRIENDS',
      recordsBtn: 'RECORDS',
      rewardsBtn: 'REWARDS',
      promoBtn: 'PROMOS',
      wheelBtn: 'WHEEL',
      tutorialBtn: 'TUTORIAL',
      settingsBtn: 'SETTINGS',
      playOnlineBtn: 'PLAY ONLINE',
      playSoloBtn: 'PLAY',
      controlsCompact: 'WASD • SPACE • SHIFT • F',
      clickCharacterHint: 'Click fighter',
      leagueExclusiveBadge: 'Master League (2000+ 🏆)',
      hintArrows: 'Arrows',
      hintMove: 'Move',
      hintJump: 'Jump',
      hintDash: 'Dash / RMB',
      hintPause: 'Pause',
      mainPlayBtn: 'PLAY >>>',
      modePickerTitle: 'SELECT MODE',
      casualModeTitle: 'Casual Mode',
      onlineModeTitle: 'Online 1v1–4v4',
      changeMapBtn: 'Choose Map',
      clickToChangeMap: 'Click to change map',
    },
    auth: {
      titleRegister: 'CREATE ACCOUNT',
      titleLogin: 'SIGN IN',
      subtitle: 'Cloud save for your progress, friends & FAT RUSH global ranking',
      tabRegister: 'Register',
      tabLogin: 'Sign In',
      nicknameLabel: 'Nickname',
      nicknamePlaceholder: '2 to 16 characters',
      passwordLabel: 'Password',
      passwordPlaceholder: 'At least 4 characters',
      submitRegister: 'Create Account',
      submitLogin: 'Enter Game',
      loading: 'Connecting to cloud...',
      deviceLockedPrefix: 'An account is already registered on this device:',
      errNicknameTaken: 'This nickname is already taken!',
      errNicknameInvalid: 'Nickname must be 2–16 characters.',
      errPasswordShort: 'Password must be at least 4 characters.',
      errAccountNotFound: 'Account with this nickname was not found.',
      errInvalidCredentials: 'Incorrect password.',
      errNetwork: 'Network error connecting to cloud database.',
      cloudSyncing: 'Syncing...',
      cloudSynced: 'Cloud connected',
      loggedInAs: 'Account',
    },
    friends: {
      title: 'FRIENDS',
      searchPlaceholder: 'Search player by nickname...',
      searchBtn: 'Search',
      searching: 'Searching...',
      noResults: 'No players found with that nickname',
      addFriendBtn: 'Add Friend',
      requestSent: 'Request sent',
      alreadyFriend: 'Already friends',
      incomingRequestsTitle: 'Friend Requests',
      acceptBtn: 'Accept',
      declineBtn: 'Decline',
      friendsListTitle: 'Friends List',
      emptyFriends: 'No friends added yet. Search by nickname above!',
      statusOnline: 'Online',
      statusInLobby: 'In Lobby',
      statusOffline: 'Offline',
      bestWeightLabel: 'Best',
      inviteBtn: 'Invite to Lobby',
      invitedFeedback: 'Invite sent!',
      inviteToPartyBtn: 'To Party',
      invitedToParty: 'Party invite sent!',
      removeBtn: 'Remove',
      inviteBannerTitle: 'Lobby Invite!',
      inviteJoinBtn: 'Join',
      inviteDismissBtn: 'Later',
      lobbyCreatedNotice: 'Lobby created! Invite sent to your friend.',
      chatBtn: 'Chat',
      chatTitlePrefix: 'Direct Chat:',
      chatPlaceholder: 'Write a message to your friend...',
      chatSendBtn: 'Send',
      chatEmpty: 'No messages yet. Say hi or send a sticker!',
      chatSendRoomBtn: '📎 Send my room code',
      chatRoomCodeLabel: 'Room invite:',
      chatJoinRoomBtn: 'Join Room',
      chatNoRoomNotice: 'Create or join an online room first to share its code.',
      chatStickersLabel: 'Stickers:',
      chatGiftBtn: '🎁 Gift',
      unreadLabel: 'unread',
      viewProfileBtn: 'Profile',
      syncBtn: '🔄 Sync',
      partyFull: 'Party full',
      alreadyInParty: 'Already in party',
      playerOffline: 'Player offline',
      partySent: 'In party!',
    },
    emotesData: {
      wave: { name: 'Wave Hello', desc: 'Friendly hand wave and cheerful head tilt' },
      flip: { name: 'Front Flip', desc: 'Acrobatic forward somersault jump' },
      breakdance: { name: 'Breakdance', desc: 'High-speed headspin with limbs flared out' },
      breakbeat: { name: 'Breakbeat', desc: 'Punchy street groove with crisp funk hand hits' },
      moonwalk: { name: 'Moonwalk', desc: 'Silky backward glide to a smooth synth bassline' },
      robot: { name: 'Robot Dance', desc: 'Snappy mechanical isolations on an electro beat' },
      victory_flex: { name: 'Victory Flex', desc: 'Heavyweight flex showcase with triumphant pose' },
    },
    victoryAnimsData: {
      victory_dance: { name: 'Victory Dance', desc: 'Energetic champion groove atop the podium' },
      victory_flip: { name: 'Champion Flip', desc: 'Signature somersault with a crisp landing' },
      victory_champ: { name: 'Champion Pose', desc: 'Arms raised high in glorious heavyweight triumph' },
    },
    defeatAnimsData: {
      defeat_sigh: { name: 'Heavy Sigh', desc: 'Slumped shoulders and a weary sigh' },
      defeat_knees: { name: 'Drop to Knees', desc: 'Dramatic knee drop after losing precious mass' },
      defeat_shrug: { name: 'Shrug It Off', desc: 'Baffled look with palms raised in disbelief' },
    },
    podium: {
      titleVictory: 'VICTORY!',
      titleDefeat: 'DEFEAT',
      titleMultiplayer: 'ARENA PODIUM',
      continueToResults: 'See Results',
      placePrefix: 'PLACE',
      fourthPlaceLabel: '4th place',
      trophyDeltaLabel: 'Trophy Rating',
      mvpBadge: 'MVP',
      bronzeProtectedNotice: 'Bronze Shield: 0 trophies lost',
    },
    trailsData: {
      dust: { name: 'Classic Dust', desc: 'Light dust puffs on every step' },
      crumbs: { name: 'Burger Crumbs', desc: 'Toasted bun, cheddar, and lettuce crumbs' },
      neon: { name: 'Neon Trail', desc: 'Electric cyan and magenta cyber sparks' },
      fire: { name: 'Fire Trail', desc: 'Blazing embers rising beneath your feet' },
      gold: { name: 'Golden Rain', desc: 'Dazzling gold shimmer & lucky sparkles' },
      diamond_dust: { name: 'Diamond Dust', desc: 'Master League exclusive icy diamond sparkle trail' },
    },
    petsData: {
      pet_ninja_sushi: {
        name: 'Ninja Sushi',
        desc: 'Stealthy salmon roll with a red headband and twin mini-katanas.',
      },
      pet_pirate_parrot: {
        name: 'Pirate Parrot',
        desc: 'Feisty scarlet parrot rocking a tricorn hat, eyepatch, and flapping wings.',
      },
      pet_cyber_dog: {
        name: 'Cyber Dog',
        desc: 'Loyal neon robo-pup with a glowing cyan visor and thruster collar.',
      },
      pet_crystal_golem: {
        name: 'Crystal Golem',
        desc: 'Floating geometric crystal golem orbited by shimmering arcane shards.',
      },
      pet_mini_ufo: {
        name: 'Mini UFO',
        desc: 'Chrome saucer with a glass dome, tiny alien pilot, and tractor beam.',
      },
      pet_fire_phoenix: {
        name: 'Fire Phoenix',
        desc: 'Blazing golden-crimson bird trailing glowing ember feathers.',
      },
      pet_golden_burger_king: {
        name: 'Golden Burger King',
        desc: 'Day 7 Exclusive: floating royal burger (+8% fast-food weight gain).',
      },
      pet_cyber_phoenix: {
        name: 'Cyber Phoenix',
        desc: 'Day 7 Exclusive: neon mecha-phoenix (+10 kg starting match weight).',
      },
      pet_space_axolotl: {
        name: 'Space Axolotl',
        desc: 'Day 7 Exclusive: cosmic pink axolotl (-15% weight loss in combat).',
      },
      pet_crystal_dragon: {
        name: 'Crystal Dragon',
        desc: 'Day 7 Exclusive: glacial mini-dragon (+15% gold & rare food weight).',
      },
      pet_disco_ball: {
        name: 'Disco Ball',
        desc: 'Exotic 100% Index companion: ×2.0 coins & score, ×1.5 fast-food weight gain!',
      },
    },
    loginCalendar: {
      button: 'Daily Login',
      title: '7-DAY LOGIN CALENDAR',
      subtitle: 'Log in each day for bonus coins — unlock an exclusive buffed 3D Pet on Day 7!',
      dayPrefix: 'Day',
      claimBtn: 'CLAIM REWARD',
      claimedBadge: 'Claimed',
      todayClaimedHint: 'Today’s reward claimed — come back tomorrow!',
      exclusivePetLabel: 'Exclusive Day-7 Pet',
      repeatBonusLabel: '+1,500 coins (if all owned)',
      rewardClaimedTitle: 'Reward Claimed!',
      close: 'Close',
    },
    indexAlbum: {
      button: 'INDEX',
      title: 'CHARACTER INDEX',
      subtitle: 'Collectible album: unlock every skin for each fighter to earn coins, badges & the Exotic Pet!',
      fullCollectionBanner: 'FULL GAME COLLECTION',
      fullCollectionProgress: 'SKINS COLLECTED',
      claimMasterPetBtn: '🪩 CLAIM EXOTIC PET «DISCO BALL»',
      masterPetClaimedBadge: '🪩 EXOTIC PET «DISCO BALL» UNLOCKED!',
      secretPetName: '??? (Secret Pet)',
      secretPetDesc: 'Classified Exotic Pet! Collect all 32 skins in the game to reveal what it is and what buffs it grants.',
      secretPetClaimBtn: '🔒 CLAIM SECRET EXOTIC PET',
      secretPetShopHint: 'Collect 32/32 skins in the Index to declassify this secret pet!',
      secretPetRevealTitle: 'DECLASSIFIED! EXOTIC PET UNLOCKED!',
      tabPrefix: 'Index',
      skinsCollected: 'Skins collected',
      claimCharRewardBtn: '🎁 CLAIM REWARD (+25,000 🪙)',
      charMasterBadgePrefix: 'Master',
      needAllSkinsHint: 'Collect every skin of this fighter to unlock +25,000 coins & Master badge!',
      ownedBadge: 'Owned',
      lockedBadge: 'Locked',
      goToShopBtn: 'Unlock in Shop',
      rewardPopupTitle: 'Index Reward Claimed!',
      petBuffCoinsScore: '×2.0 Coins & Score',
      petBuffWeight: '×1.5 Weight Gain',
      close: 'Close',
    },
    clans: {
      button: 'Clans',
      title: 'CLANS',
      createTab: 'Create Clan',
      searchTab: 'Find Clans',
      myClanTab: 'My Clan',
      createTitle: 'CREATE A NEW CLAN',
      createCostLabel: 'Creation Cost',
      nameLabel: 'Clan Name',
      namePlaceholder: 'e.g. Burger Kings',
      tagLabel: 'Tag (3–4 chars)',
      tagPlaceholder: 'FAT',
      iconLabel: 'Crest Icon',
      colorLabel: 'Crest Color',
      createBtn: 'Create Clan',
      searchPlaceholder: 'Search by name or tag...',
      searchBtn: 'Search',
      joinBtn: 'Join',
      leaveBtn: 'Leave Clan',
      disbandBtn: 'Disband Clan',
      disbandConfirm: 'Click again to disband',
      membersTitle: 'Clan Roster',
      leaderBadge: 'LEADER',
      totalWeightLabel: 'Combined Weight',
      inviteFriendTitle: 'Invite Friends to Clan',
      inviteBtn: 'Invite',
      invitedFeedback: 'Invite sent!',
      incomingInvitesTitle: 'Clan Invites',
      acceptBtn: 'Join',
      declineBtn: 'Decline',
      noClansFound: 'No clans found yet. Create the first one!',
      noFriendsToInvite: 'No available friends to invite right now.',
      errNameInvalid: 'Clan name must be 3 to 20 characters.',
      errTagInvalid: 'Tag must be 3–4 letters or digits.',
      errNotEnoughCoins: 'Not enough coins (2,000 required)!',
      errTagTaken: 'A clan with that tag already exists!',
      errClanFull: 'This clan is full (max 15 members).',
      errAlreadyInClan: 'Leave your current clan first.',
      createdSuccess: 'Clan created! Your [TAG] is now displayed.',
      joinedSuccess: 'Welcome to the clan!',
      inviteBannerTitle: 'Clan Invite!',
    },
    charactersData: {
      yura: {
        name: 'Bob',
        bio: 'Dedicated gamer with oversized headphones. Never steps away from his screen—even for double bacon.',
        quips: {
          pickup: ['Now we are buffing mass!', 'Bob approves double cheese!', 'Calories equal DPS!'],
          hit: ['Get that green stuff off me!', 'Ouch! Vitamin debuff!', 'Do not throw carrots at a gamer!'],
          dash: ['Turbo belly charge!', 'Bob whoosh!'],
          victory: ['GG WP! I have my own gravitational pull!'],
        },
      },
      sanya: {
        name: 'Miro',
        bio: 'Athletic contender with golden curls. Claims burgers are just quick post-warmup carbs.',
        quips: {
          pickup: ['Pure energy and bun!', 'Growing fast!', 'Plus one kilo to sprint power!'],
          hit: ['Hey, I did not sign up for a diet!', 'Veggie foul!', 'Losing momentum, bros!'],
          dash: ['Athletic dash!', 'Make way for Miro!'],
          victory: ['Peak form reached at 200%!'],
        },
      },
      dima: {
        name: 'Oliver',
        bio: 'Always-smiling hoodie guy. Dodges cucumbers faster than a pizza delivery rider.',
        quips: {
          pickup: ['Tasty loot!', 'Smile and grab the cake!', 'Sweet caramel flavor!'],
          hit: ['Oof, that stung!', 'Sneaky tomato!', 'Zucchini shuriken!'],
          dash: ['Hoodie whoosh!', 'Vanished like a pizza slice!'],
          victory: ['Cheerful, agile, and delightfully heavy!'],
        },
      },
      ilya: {
        name: 'Kiro',
        bio: 'Sharp-dressed boss in a tie and suspenders. Demands quarterly tributes paid in French fries.',
        quips: {
          pickup: ['Executive delivery!', 'Kiro approves seconds!', 'A burger fit for the boss!'],
          hit: ['Policy violation!', 'Security, remove that watermelon!', 'You ruined my shirt!'],
          dash: ['Executive slide!', 'Out of the way, interns!'],
          victory: ['A flawless heavyweight deal!'],
        },
      },
      svyatik: {
        name: 'Kiwi',
        bio: 'Quick-footed fighter with long blonde hair and a lucky star pendant, hunting the rarest arena donuts.',
        quips: {
          pickup: ['Starlight snack!', 'Perfect flavor balance!', 'Galactically tasty!'],
          hit: ['Ew, broccoli!', 'Watch the hair!', 'Houston, we have salad!'],
          dash: ['Hyperjump!', 'Afterburners engaged!'],
          victory: ['Shining victory for Kiwi!'],
        },
      },
    },
    skinsNames: {
      yura_fat: 'Bob',
      yura_god: 'Bob God',
      yura_sport: 'Bob Athlete',
      yura_cyberpunk: 'Bob Cyberpunk',
      yura_phantom: 'Bob Phantom',
      yura_darklord: 'Bob Dark Lord',
      sanya_jock: 'Miro',
      sanya_chef: 'Miro Chef',
      sanya_gold: 'Miro Golden',
      sanya_titan: 'Miro Titan',
      sanya_viking: 'Miro Viking',
      sanya_robo: 'Miro Robo-Armor',
      sanya_golem: 'Miro Golden Golem',
      dima_ninja: 'Oliver',
      dima_cyber: 'Oliver Cyber',
      dima_chill: 'Oliver Chill',
      dima_samurai: 'Oliver Samurai',
      dima_skater: 'Oliver Skater',
      dima_master_ninja: 'Oliver Ninja',
      dima_cyberdragon: 'Oliver Cyber-Dragon',
      ilya_king: 'Kiro',
      ilya_prince: 'Kiro Neon Boss',
      ilya_demon: 'Kiro Demon',
      ilya_agent: 'Kiro Agent',
      ilya_spaceknight: 'Kiro Space Knight',
      ilya_emperor: 'Kiro Emperor',
      svyatik_astro: 'Kiwi',
      svyatik_dj: 'Kiwi DJ',
      svyatik_alien: 'Kiwi Alien',
      svyatik_pirate: 'Kiwi Pirate',
      svyatik_shaman: 'Kiwi Shaman',
      svyatik_sunguardian: 'Kiwi Sun Guardian',
    },
    mapsData: {
      kitchen: {
        name: 'Crazy Kitchen',
        mechanicName: 'Slippery Oil',
        desc: 'Glossy tiles coated in butter — extra slide momentum!',
      },
      space: {
        name: 'Fast-Food Orbit',
        mechanicName: 'Low Gravity',
        desc: 'Floaty high jumps on an orbital platform near Saturn!',
      },
      beach: {
        name: 'Sunny Beach',
        mechanicName: 'Ocean Wind',
        desc: 'Periodic sea breeze gusts push you across the sand!',
      },
      rooftop: {
        name: 'Skyscraper Roof',
        mechanicName: 'Moving Helipad',
        desc: 'The rooftop platform drifts smoothly above the skyline!',
      },
      lava: {
        name: 'Lava Island',
        mechanicName: 'Shrinking Edge',
        desc: 'The volcanic stone rim slowly shrinks over time — stay centered!',
      },
      cyber_arena: {
        name: 'Cyber Arena',
        mechanicName: 'Holographic Drift',
        desc: 'Neon cyber platform floating amid flying cars and holographic drones!',
      },
      ice_peak: {
        name: 'Ice Peak',
        mechanicName: 'Alpine Ice',
        desc: 'Snowy mountain summit with slippery frost, falling snow, and avalanches!',
      },
      abandoned_castle: {
        name: 'Abandoned Castle',
        mechanicName: 'Crumbling Keep',
        desc: 'Ancient stone courtyard guarded by towers, torches, bats, and ghosts!',
      },
      candy_land: {
        name: 'Candy Land',
        mechanicName: 'Sugar Bounce',
        desc: 'Sweet low-gravity arena with hot air balloons and confetti bursts!',
      },
    },
    comicPopups: {
      yum: ['YUM!', 'TASTY!', 'MASS+', 'JUICY!', 'NICE!'],
      hit: ['BOOM!', 'EW!', 'OUCH!', 'BONK!', 'SALAD!'],
      golden: 'GOLDEN +25 KG!',
      boss: 'BOSS VEGGIE!',
      powerup: 'POWER UP!',
    },
    online: {
      playSolo: 'PLAY SOLO',
      playOnline: 'PLAY ONLINE',
      playRanked: '🏆 PLAY RANKED',
      rankedTitle: '🏆 RANKED',
      rankedRulesLine: 'Win: +25 🏆 | MVP: +5 🏆 | Loss: -15 🏆',
      rankedOnlyHumansHint: 'Ranked queue: live players only',
      nicknameTitle: 'YOUR NICKNAME',
      nicknamePlaceholder: 'Enter nickname (2-16 chars)',
      nicknameHint: 'Friends will see this above your fighter',
      saveNickname: 'Continue',
      changeNickname: 'Edit name',
      onlineHubTitle: 'ONLINE ARENA',
      createLobby: 'Create Lobby',
      joinByCode: 'Join by Code',
      codePlaceholder: 'ROOM CODE',
      joinBtn: 'Join',
      orDivider: 'or enter a friend’s room code',
      roomCode: 'ROOM CODE',
      copyCode: 'Copy Code',
      copyLink: 'Copy Invite Link',
      copied: 'Copied!',
      hostBadge: 'HOST',
      ready: 'READY!',
      notReady: 'NOT READY',
      toggleReady: 'READY!',
      startMatch: 'START MATCH',
      waitingHost: 'Waiting for host to start...',
      needReadyHint: 'All players must be Ready',
      needPlayersHint: 'At least 2 players needed to start',
      leaveLobby: 'Leave Lobby',
      kick: 'Kick',
      spectator: 'Spectator',
      spectatingNotice: 'Spectating — match already in progress',
      reconnecting: 'Reconnecting to room...',
      disconnectedTag: 'Offline',
      ping: 'Ping',
      connected: 'Online',
      connecting: 'Connecting...',
      playersCount: 'Players',
      selectMap: 'Arena (host picks)',
      selectMode: 'Online Mode',
      switchTeam: 'Switch Team',
      teamRed: 'Red Team',
      teamBlue: 'Blue Team',
      customizeFighter: 'Fighter & Skin',
      countdownStarting: 'MATCH STARTS IN',
      go: 'GO!',
      eliminated: 'ELIMINATED!',
      respawning: 'Respawning...',
      chatTitle: 'Lobby Chat',
      chatPlaceholder: 'Send a message...',
      send: 'Send',
      quickEmotes: ['🍔 EAT UP!', '👉 OVER HERE!', '⚠️ WATCH OUT!', '😂 HAHA!', '🔥 LET\'S GO!', '👑 MASS KING!', '🥦 EW SALAD!'],
      modes: {
        weight_king: { name: 'Weight King', desc: '3-minute brawl: heaviest player at the bell wins!' },
        last_standing: { name: 'Last Standing', desc: 'Fall off or drop below 40 kg and you are out!' },
        team_battle: { name: 'Team Battle', desc: 'Red vs Blue: highest combined team weight wins!' },
      },
      errors: {
        ROOM_NOT_FOUND: 'Lobby not found. Check the room code!',
        ROOM_FULL: 'Lobby is full.',
        MATCH_IN_PROGRESS: 'Match is already in progress.',
        INVALID_NICKNAME: 'Please enter a nickname between 2 and 16 characters.',
        KICKED: 'You were kicked from the lobby by the host.',
        CONNECTION_FAILED: 'Unable to reach game server.',
      },
      results: {
        title: 'MATCH RESULTS',
        winnerLabel: 'WINNER',
        drawLabel: 'TIE GAME!',
        teamWins: 'TEAM VICTORY',
        youPlaced: 'Your Rank',
        burgersEaten: 'Burgers',
        veggieHits: 'Veggie Hits',
        maxWeight: 'Peak Weight',
        coinsEarned: 'Coins',
        rematch: 'REMATCH',
        backToLobby: 'Back to Lobby',
        exit: 'Leave Room',
        titles: {
          glutton: 'Chief Glutton',
          broccoli_king: 'Broccoli Magnet',
          dodger: 'Slippery Donut',
          heavyweight: 'Gravity Boss',
          survivor: 'Iron Stomach',
        },
        mvpBadge: 'MVP',
        bronzeProtectedNotice: 'Bronze Shield (<200 🏆): trophies protected',
        trophyDeltaLabel: 'Trophy Change',
        unrankedNotice: 'Practice match (trophies apply vs live players only)',
      },
      liveStandings: 'Weight Standings',
      chatToggle: 'Chat',
      hostOnlyMapNotice: 'Host picks the map',
      mapLockedUnowned: 'Locked',
      teamMatchesBtn: 'TEAM BATTLES 1v1–4v4',
      formatPickerTitle: 'CHOOSE MATCH FORMAT',
      formatPickerSubtitle: 'Dual parallel platforms separated by a central chasm',
      matchTypeTitle: 'CHOOSE MATCH TYPE',
      onlineMatchBtn: 'Online Match',
      onlineMatchDesc: 'Network matchmaking + 7s pre-match voting for rules & timer',
      customMatchBtn: 'Custom Game',
      customMatchDesc: 'Private lobby: pick map, rule, timer, assign Blue vs Red & AI bots',
      formats: {
        '1v1': { title: '1 vs 1', subtitle: 'Dual-platform duel (1x scale)' },
        '2v2': { title: '2 vs 2', subtitle: 'Team clash (1.4x platform)' },
        '3v3': { title: '3 vs 3', subtitle: 'Trio vs Trio (1.55x platform)' },
        '4v4': { title: '4 vs 4', subtitle: 'All-out 8-player brawl (1.7x platform)' },
      },
      rules: {
        time: { name: 'Timed', desc: 'Highest combined team weight at timer end wins (or early win if rivals eliminated)' },
        target_race: { name: 'Target Race', desc: 'First team to reach the team weight target (200 × team size) wins!' },
        survival: { name: 'Survival', desc: 'Last team standing: up to 300s or until rivals fall / drop to ≤40 kg' },
      },
      party: {
        title: 'Party',
        membersCount: 'In Party',
        leaveParty: 'Leave Party',
        inviteBannerTitle: 'Party Invite!',
        locked1v1InParty2: 'Party of 2: 1v1 is only available in Custom Game',
        lockedMinSize: 'Your party size exceeds team slots for Online matchmaking',
        modalTitle: '⚔️ PARTY INVITATION',
        acceptBtn: '✅ ACCEPT',
        declineBtn: '❌ DECLINE',
        mute5MinBtn: 'Mute for 5 minutes',
        modePrefix: 'Mode',
        defaultModeLabel: 'Team Battle 1v1–4v4',
        mutedToastPrefix: 'Muted invites for 5 minutes from',
      },
      voting: {
        title: 'VOTE FOR MATCH RULES',
        subtitle: 'Pick your rule & round duration (majority wins)',
        secLeft: 'sec to start',
        votesLabel: 'Votes',
        winnerChosen: 'Winning rule:',
      },
      customLobby: {
        roundTimeLabel: 'Round Duration (sec)',
        secondsUnit: 's',
        ruleLabel: 'Win Rule',
        addBot: '+ Add Bot',
        removeBot: 'Remove Bot',
        botTag: 'BOT',
        moveToBlue: 'To Blue',
        moveToRed: 'To Red',
        splitTeamsHint: 'Assign friends and bots between Blue and Red teams',
      },
      startWithBots: 'Start with Bots',
      waitingRealPlayers: 'Waiting for real players...',
      inviteFriendsBtn: '+ INVITE TO LOBBY',
      inviteModalTitle: 'INVITE FRIENDS TO LOBBY',
      inviteEmptySlotBtn: '+ Invite Friend',
      inviteNoFriends: 'No friends yet. Add friends from the main menu!',
      inviteSendBtn: 'Invite',
      inviteSentBtn: 'Invite sent!',
      inviteLoadingFriends: 'Loading friends...',
    },
    tutorial: {
      button: '🎓 TUTORIAL',
      promptTitle: 'Welcome to FAT RUSH!',
      promptDesc: 'Complete a quick 2-stage tour of the menu & 3D arena to earn a +300 coin starter bonus!',
      promptStart: '🎓 START TUTORIAL',
      promptSkip: 'Skip',
      stage1Badge: 'STAGE 1 · MENU GUIDE',
      nextBtn: 'Next',
      practiceBtn: 'Start 3D Practice!',
      skipBtn: 'Skip Tutorial',
      exitTutorialBtn: 'Exit Practice',
      stage1Steps: [
        {
          targetId: 'modes',
          title: 'Game Modes & Online',
          desc: 'Pick Classic Mode, the daily Special Challenge, or team 1v1–4v4 dual-platform brawls with friends.',
        },
        {
          targetId: 'characters',
          title: 'Locker, Skin Abilities & Pets',
          desc: 'Switch fighters and skins (elite skins unlock active [F] abilities!), and equip pets, hats, wings, trails, and dance emotes.',
        },
        {
          targetId: 'shop',
          title: 'Shop, Boosters & Promo Codes',
          desc: 'Buy skins, maps, trails, and match boosters. Redeem promo codes inside the Shop or Settings!',
        },
        {
          targetId: 'wheel',
          title: 'Fortune Wheel & Calendar',
          desc: 'Spin the free Fortune Wheel every 24h and claim 7-day login rewards (including a special pet!).',
        },
        {
          targetId: 'quests',
          title: 'Quests & Achievements',
          desc: 'Complete 3 daily quests and special challenges for coins and exclusive cosmetic unlocks.',
        },
        {
          targetId: 'friends',
          title: 'Clans, Friends & Leaderboard',
          desc: 'Add friends by nickname, join a clan with a tag, and climb the global weight leaderboards!',
        },
      ],
      stage2Badge: 'STAGE 2 · TRAINING ARENA',
      stage2Steps: {
        1: {
          title: 'Step 1/5: Move, Jump & Dash',
          desc: 'Move around (WASD), Jump (Space), and Dash (Shift). In Classic Mode, jumping costs -1.5 kg and sprinting drains -2 kg/s!',
          checks: { move: 'Move (WASD)', jump: 'Jump (Space)', dash: 'Dash (Shift)' },
        },
        2: {
          title: 'Step 2/5: Pack on Weight!',
          desc: 'Eat 4 fast-food items on the platform. Watch out: dropping to 40 kg or lower means instant defeat!',
        },
        3: {
          title: 'Step 3/5: Veggie Poison (up to ×2.5) & Cleanse',
          desc: 'Take 2 training watermelon hits (8 → 11 kg, up to ×2.5). 2 fast-foods reset the chain; Mega-Cola or a 3rd burger clears poison!',
        },
        4: {
          title: 'Step 4/5: Dodge the Shockwave!',
          desc: 'An energy shockwave is expanding — jump over it (Space) OR dash straight through it (Shift)!',
        },
        5: {
          title: 'Step 5/5: Boss & Burger Bombs',
          desc: 'Pick up Burger Bombs and carry them close to the Boss (3 HP) to blow it up. Grab the golden Boss Chest after!',
        },
      },
      completeTitle: 'TUTORIAL COMPLETE!',
      completeDesc: 'You have mastered every arena mechanic and are ready to dominate!',
      completeReward: 'REWARD: +300 COINS',
      completeAlreadyClaimed: 'You already claimed the +300 coins earlier — great warm-up!',
      completeReturnBtn: 'Return to Lobby',
    },
  },
  es: {
    appTitle: 'FAT RUSH',
    subtitle: '¡Gana peso y esquiva la ensalada!',
    play: 'JUGAR',
    characters: 'Luchadores',
    shop: 'Tienda',
    maps: 'Mapas',
    quests: 'Misiones',
    leaderboard: 'Récords',
    friendsBtn: 'Amigos',
    settings: 'Ajustes',
    language: 'Idioma',
    languageModal: {
      button: 'IDIOMAS',
      title: 'Elegir Idioma',
      subtitle: 'Traduce toda la interfaz del juego al instante',
      close: 'Cerrar',
    },
    controlHint: 'WASD / Flechas — Mover · Espacio — Saltar · Shift / Clic Der. — Impulso · F — Habilidad · Esc — Pausa',
    passiveLabel: 'PASIVA DEL LUCHADOR',
    passives: {
      yura: {
        name: 'Gravi-Imán',
        desc: 'Un mini-imán pasivo de 4.2m atrae comida chatarra y monedas cercanas.',
      },
      sanya: {
        name: 'Tanque Irrompible',
        desc: 'Ondas de jefe, viento fuerte y choques te empujan un 35% menos.',
      },
      dima: {
        name: 'Acróbata',
        desc: '+15% altura de salto y +10% velocidad de movimiento en todas las arenas.',
      },
      ilya: {
        name: 'Gourmet',
        desc: '+15% peso y monedas de comida rara/dorada (pizza, pastel, dorada, monedas).',
      },
      svyatik: {
        name: 'Escudo Energía',
        desc: 'Cada 35s se activa una burbuja automática que bloquea 1 impacto.',
      },
    },
    skinAbilities: {
      bob_god_flash: {
        name: 'Ira Divina',
        desc: '¡Pilar de luz y rayo! Da +15 kg, limpia veneno, lanza 4 Burgers Doradas desde arriba (×1.8 peso, ×1.5 monedas) y aura dorada 5s que transforma verduras en burgers! (CD 90s)',
      },
      bob_darklord_magnet: {
        name: 'Imán Oscuro',
        desc: 'Aura rojo oscuro por 15s que atrae toda la comida rápida de toda la plataforma! (CD 30s)',
      },
      miro_titan_armor: {
        name: 'Armadura Titán',
        desc: 'Blindaje por 10s: -70% daño vegetal y protege la racha de veneno contra reinicios! (CD 30s)',
      },
      miro_golem_dome: {
        name: 'Cúpula Dorada',
        desc: 'Proyecta una cúpula dorada por 7s que repele todas las verduras y frutas! (CD 45s)',
      },
      oliver_samurai_ghost: {
        name: 'Samurái Espectral',
        desc: 'Fase fantasmal por 15s — las verduras atraviesan sin dañar (solo 8% de impacto)! (CD 40s)',
      },
      oliver_dragon_gold: {
        name: 'Pulso Ciber-Oro',
        desc: 'Envía un pulso ciber: cada comida normal tiene 35% de convertirse en Burger Dorada! (CD 35s)',
      },
      kiro_emperor_feast: {
        name: 'Banquete Imperial',
        desc: 'Da +10 kg/s por 5s (+50 kg) y activa la Barrera del Emperador que repele todas las verduras y frutas sin daño! (CD 35s)',
      },
      kiro_demon_bats: {
        name: 'Enjambre Demoníaco',
        desc: 'Invoca 5 murciélagos por 10s (traen comida + doble salto en aire para volar!) y peso extra: 95% ×2, 5% ×5! (CD 45s)',
      },
      kiwi_alien_slime: {
        name: 'Imán Alienígena',
        desc: 'Imán alien pasivo/activo para comida + multiplicadores de peso: 70% ×1.5, 25% ×2, 4.9% ×5, 0.1% ×10 jackpot! (CD 40s)',
      },
      kiwi_sun_beams: {
        name: 'Anillos Solares',
        desc: 'Irradia anillos solares por 10s: verduras y frutas en el radio tienen 50% de invertir daño en +kg de peso! (CD 60s)',
      },
    },
    modes: {
      endless: { name: 'Modo Clásico', desc: 'Crece sin límite de peso y rompe récords' },
      special: { name: 'DESAFÍO ESPECIAL', desc: 'Reto diario único con reglas especiales (+400 monedas)' },
      ranked: { name: '🏆 CLASIFICATORIA', desc: '¡Duelos 1v1 y 2v2 por trofeos y ligas!' },
    },
    splash: {
      skip: 'Saltar',
    },
    promo: {
      button: '🎟️ CÓDIGOS',
      lobbyBtn: '🎁 Códigos',
      title: 'CÓDIGO PROMOCIONAL',
      subtitle: '¡Ingresa un código secreto para recibir recompensas!',
      placeholder: 'INGRESA CÓDIGO...',
      activateBtn: 'CANJEAR',
      activating: 'Verificando...',
      emptyErr: '¡Ingresa un código!',
      notLoggedInErr: 'Inicia sesión en la nube para canjear códigos.',
      invalidErr: 'Código no encontrado. ¡Revisa cómo lo escribiste!',
      inactiveErr: 'Este código ya no está activo.',
      exhaustedErr: 'Se alcanzó el límite de usos de este código.',
      alreadyRedeemedErr: '¡Ya canjeaste este código!',
      networkErr: 'Error de red al validar el código.',
      successTitle: '¡Código canjeado!',
      coinsReward: 'monedas añadidas',
      trailReward: 'Estela desbloqueada',
      petReward: 'Mascota desbloqueada',
      skinReward: 'Aspecto desbloqueado',
      adminGodSuccess: '👑 ACCESO ADMIN ACTIVADO: ¡Todas las recompensas y +999,999,999 🪙!',
      close: 'Cerrar',
    },
    hud: {
      weight: 'PESO',
      kg: 'KG',
      score: 'PUNTOS',
      combo: 'COMBO',
      target: 'META',
      time: 'TIEMPO',
      dash: 'IMPULSO',
      ready: 'LISTO',
      bossIncoming: '¡OLA JEFE!',
      wind: 'VIENTO',
      pause: 'Pausa',
      mute: 'Audio',
      restart: 'Reiniciar',
      mobileJump: 'SALTAR',
      mobileDash: 'IMPULSO',
      debuffAlarmPrefix: '⚠️ ALARMA:',
      debuffs: {
        wind: { name: '¡VIENTO FUERTE!', desc: '¡Ráfagas te empujan de lado!' },
        energy_waves: { name: '¡ONDAS DE ENERGÍA!', desc: '¡Salta sobre los anillos (-12 kg)! ' },
        ice: { name: '¡HIELO RESBALADIZO!', desc: '¡Suelo congelado — cuidado al girar!' },
        veggie_rain: { name: '¡LLUVIA VEGETAL!', desc: '¡Doble ritmo de verduras!' },
        heavy_gravity: { name: '¡GRAVEDAD PESADA!', desc: '¡Menor velocidad y salto por 10s!' },
      },
      sahurnyaShieldReady: 'ESCUDO LISTO',
      sahurnyaShieldRecharging: 'ESCUDO',
      skinAbilityReady: 'LISTO',
      skinAbilityActive: 'ACTIVO',
      specialChallengeLabel: 'DESAFÍO',
      boosterCoinsActive: '+20% monedas',
      boosterWeightActive: '+15 kg inicio',
      powerups: {
        shield: 'ESCUDO',
        magnet: 'IMÁN',
        slowmo: 'CÁMARA LENTA',
        double: 'x2 PUNTOS',
      },
      mapEventWarnPrefix: '⚡ PELIGRO DE ARENA:',
      mapEventActivePrefix: '🔥 EVENTO:',
      ghostSpookActive: '👻 ¡SUSTO ESPECTRAL! ¡Controles invertidos!',
      caramelSlowActive: '🍯 ¡CARAMELO PEGAJOSO! ¡Velocidad reducida!',
      poisonComboPrefix: '⚠️ COMBO DE DAÑO:',
      poisonNextHit: 'Próx. golpe:',
      cleanseProgress: 'Limpieza:',
      cleanseUnit: 'comida rápida',
      rimCollapseWarn: '⚠️ EL BORDE EXTERIOR SE DERRUMBA EN',
      bossHpLabel: 'JEFE CHEF',
      carryingBomb: '🔥 ¡BOMBA BURGER! ¡Golpea al Jefe!',
      megaColaCleansed: '🥤 ¡MEGA-COLA! ¡VENENO LIMPIADO!',
      bossChestBonus: '👑 COFRE DEL JEFE: +150 MONEDAS Y +25 KG!',
      teamYou: 'TU EQUIPO',
      teamOpp: 'RIVALES',
      mapEvents: {
        kitchen_pan: {
          name: '¡SARTÉN ARDIENTE!',
          warnDesc: '¡Mira la franja roja — salta sobre la sartén!',
          activeDesc: '¡Una sartén gigante barre la cocina — sáltala!',
        },
        lava_geysers: {
          name: '¡GÉISERES DE LAVA!',
          warnDesc: '¡Aléjate de los círculos rojos — erupción en 2s!',
          activeDesc: '¡Columnas de fuego brotan del suelo!',
        },
        rooftop_wind: {
          name: '¡VENDAVAL EN LA AZOTEA!',
          warnDesc: '¡Se acercan ráfagas extremas de viento!',
          activeDesc: '¡El viento empuja comida y jugadores al borde!',
        },
        space_zero_g: {
          name: '¡GRAVEDAD CERO!',
          warnDesc: '¡Cae la gravedad — prepárate para saltos flotantes!',
          activeDesc: '¡Saltos 2x más altos y suaves por 10 segundos!',
        },
        beach_tidal_wave: {
          name: '¡MAREA ALTA!',
          warnDesc: '¡Una gran ola oceánica viene hacia la playa!',
          activeDesc: '¡La ola arrastra comida y empuja jugadores!',
        },
        cyber_lasers: {
          name: '¡RED LÁSER!',
          warnDesc: '¡Activando haces láser de seguridad!',
          activeDesc: '¡Salta sobre los rayos láser en movimiento!',
        },
        ice_half_freeze: {
          name: '¡CONGELACIÓN!',
          warnDesc: '¡La mitad de la pista se cubre de hielo resbaladizo!',
          activeDesc: '¡Fuerte inercia en la mitad helada (12s)!',
        },
        castle_ghosts: {
          name: '¡INVASIÓN FANTASMAL!',
          warnDesc: '¡Despiertan los espíritus del castillo!',
          activeDesc: '¡Evita los fantasmas — niebla e inversión por 4s!',
        },
        candy_caramel: {
          name: '¡CHARCOS DE CARAMELO!',
          warnDesc: '¡Caramelo pegajoso y dulces extra en camino!',
          activeDesc: '¡Los charcos frenan — recoge donas y pasteles extra!',
        },
      },
    },
    pause: {
      title: 'PAUSA',
      resume: 'Continuar',
      restart: 'Reiniciar',
      toLobby: 'Al Lobby',
    },
    result: {
      victory: '¡VICTORIA!',
      gameOver: 'FIN DEL JUEGO',
      newRecord: '¡NUEVO RÉCORD!',
      reasonTarget: '¡Meta alcanzada! ¡Peso pesado absoluto!',
      reasonThin: '¡Tu peso bajó de 40 kg! ¡Derrotado por el brócoli!',
      reasonFell: '¡Caíste del borde de la plataforma!',
      reasonTime: '¡Se acabó el tiempo antes de llegar a la meta!',
      reasonSpecialComplete: '¡Desafío especial completado! ¡Reclama +400 monedas en Misiones!',
      reasonSpecialFailed: '¡Condición del desafío especial rota — inténtalo otra vez!',
      finalWeight: 'Peso Final',
      maxWeight: 'Peso Máximo',
      score: 'Puntuación',
      time: 'Tiempo',
      junkEaten: 'Antojos',
      maxCombo: 'Mejor Combo',
      coinsEarned: 'Monedas',
      playAgain: 'OTRA VEZ',
      toLobby: 'Al Lobby',
      saveScreenshot: 'Captura',
      streakLabel: 'Racha',
      breakdown: {
        base: 'Base',
        scoreBonus: 'Por puntos',
        survivalBonus: 'Supervivencia',
        placementBonus: 'Puesto / Victoria',
        arenaBonus: 'En arena',
        streakBonus: 'Racha',
        boosterBonus: 'Potenciador +20%',
        mapDifficultyBonus: 'Dificultad del Mapa',
      },
      weightComments: {
        tiny: '¡Demasiado delgado! Ganaron las verduras.',
        light: '¡Un bocado ligero, falta camino para la gloria!',
        chubby: '¡Buena barriga! Esa pizza hizo magia.',
        heavy: '¡Titán absoluto! ¡El suelo cruje bajo tus pies!',
        legend: '¡ANOMALÍA GRAVITACIONAL! ¡Las hamburguesas orbitan a tu alrededor!',
      },
    },
    shopLabels: {
      coins: 'Monedas',
      buy: 'Comprar',
      buyCaps: 'COMPRAR',
      select: 'Elegir',
      selected: 'Elegido',
      owned: 'Comprado',
      skinsTab: 'Aspectos',
      mapsTab: 'Mapas',
      shopTitle: 'TIENDA DE ASPECTOS',
      titleLocker: 'CASILLERO',
      titleShop: 'TIENDA',
      titleMaps: '🗺️ ELEGIR MAPA',
      skinsSubTab: 'Aspectos',
      cosmeticsSubTab: 'Adornos',
      emotesSubTab: 'Emociones',
      dancesSubTab: 'Bailes y Emociones',
      endAnimsSubTab: 'Victoria / Derrota',
      trailsSubTab: 'Estelas',
      petsSubTab: 'Mascotas',
      petsHint: 'Elige una mascota 3D animada que te acompañará en el lobby, combates y podio.',
      petCalendarOnlyBadge: 'Día 7 Calendario',
      petIndexOnlyBadge: 'Índice 100%',
      petEquippedLabel: 'Activa',
      cosmeticsHint: 'Completa misiones y equipa hasta 3 adornos a la vez (Cabeza, Espalda, Calzado)',
      cosmeticSlots: {
        hat: 'Cabeza',
        back: 'Espalda',
        shoes: 'Calzado',
      },
      cosmeticUnequip: 'Quitar',
      cosmeticQuestHint: 'Se desbloquea en Misiones',
      victoryAnimsHeading: 'ANIMACIÓN DE VICTORIA',
      defeatAnimsHeading: 'ANIMACIÓN DE DERROTA',
      endAnimsHint: 'Elige tus poses para el podio 3D al final de la partida',
      freeLabel: 'Gratis',
      equippedLabel: 'Equipado',
      previewEmoteBtn: 'Probar',
      useEmoteHint: 'Pulsa 1–7 en partida o toca una tarjeta para ver en 3D',
      trailPreviewHint: 'Tu luchador corre en el sitio mostrando las partículas al pisar',
      shopSubtitle: '¡Elige tu estilo! Toca una tarjeta para vista 3D',
      previewBadge: 'VISTA 3D',
      selectedMapLabel: 'ARENA ACTIVA',
      notEnoughCoins: '¡No tienes suficientes monedas!',
      dragToRotate: 'Arrastra con ratón o dedo para girar el modelo 3D',
      passiveWinsProgress: 'Victorias',
      passiveLockedHint: 'Gana 5 partidas con este luchador para desbloquear compra',
      passiveBuyBtn: 'Desbloquear pasiva',
      passiveActiveBadge: 'ACTIVA',
      skinAbilityTitle: 'HABILIDAD ACTIVA',
      skinAbilityAutoBadge: 'DESBLOQUEADA',
      skinAbilityEmptyHint: '¡Elige un aspecto dorado/legendario de este luchador para usar su habilidad [F]!',
      rarities: {
        common: 'Común',
        rare: 'Raro',
        epic: 'Épico',
        legendary: 'Legendario',
        exotic: 'EXÓTICO',
      },
      sortLabel: 'Ordenar por',
      sortModes: {
        fighter: 'Por Luchador',
        rarity: 'Por Rareza',
        alphabetical: 'Alfabético',
      },
      mapDifficultyAll: 'Todos',
      mapDifficulties: {
        easy: 'Fácil',
        medium: 'Medio',
        hard: 'Difícil',
      },
      mapDifficultyCoinsLabel: 'monedas',
      petBuffLabel: 'BONO EN PARTIDA',
      petBuffTexts: {
        pet_ninja_sushi: '',
        pet_pirate_parrot: '',
        pet_cyber_dog: '',
        pet_crystal_golem: '',
        pet_mini_ufo: '',
        pet_fire_phoenix: '',
        pet_golden_burger_king: '+8% peso comida rápida',
        pet_cyber_phoenix: '+10 kg de peso inicial',
        pet_space_axolotl: '-15% pérdida de peso en combate',
        pet_crystal_dragon: '+15% peso comida dorada y rara',
        pet_disco_ball: '×2.0 Monedas y puntos · ×1.5 Peso (kg)',
      },
      insufficientCoinsAlertTitle: '¡NO TIENES SUFICIENTES MONEDAS!',
      insufficientCoinsMissingLabel: 'Faltan',
      legendaryMechanicsTab: '👑 Mecánicas Legendarias',
      legendaryCatalogSubtitle: 'Catálogo completo de aspectos élite con habilidades, tiempos y probabilidades exactas de cofres',
      legendaryFilterAll: 'Todos',
      mechanicsActiveTitle: 'HABILIDAD ACTIVA [F]',
      mechanicsPassiveTitle: 'PASIVA / MECÁNICA EXTRA',
      mechanicsCooldownPrefix: 'CD',
      mechanicsDurationPrefix: 'Duración',
      mechanicsSecUnit: 's',
      mechanicsDropChancesTitle: 'PROBABILIDAD EN COFRES',
      mechanicsNotInCase: 'No sale',
      mechanicsBuyNowBtn: 'COMPRAR',
      legendaryMechanicsDetails: {
        bob_god_flash: {
          active: 'Lanza 4 Burgers Doradas desde arriba sobre Bob (×1.8 peso, ×1.5 monedas), da +15 kg al instante y limpia todos los debuffs durante 5s.',
          passive: 'Aura divina dorada (4.2 m) que da invulnerabilidad y transforma en el aire las verduras y frutas cercanas en Burgers normales.',
        },
        bob_darklord_magnet: {
          active: 'Activa un imán rojo oscuro por toda la arena durante 15s (CD 30s) que atrae toda la comida rápida.',
          passive: 'Se acumula con el Gravi-Imán pasivo de Bob (4.2 m) para farmear masa sin parar.',
        },
        miro_titan_armor: {
          active: 'Equipa armadura de titanio por 10s (CD 30s): reduce -70% el daño vegetal y protege la racha de veneno.',
          passive: 'Junto al Tanque Inquebrantable (-35% empuje) resiste las ondas más duras de los jefes.',
        },
        miro_golem_dome: {
          active: 'Crea una Cúpula Dorada por 7s (CD 45s) que repele todas las verduras y frutas sin recibir daño.',
          passive: 'Refuerza el control del centro junto con -35% de retroceso contra viento y jefes.',
        },
        oliver_samurai_ghost: {
          active: 'Fase fantasmal de samurái por 15s (CD 40s): verduras y frutas atraviesan (solo 8% de golpe).',
          passive: 'Con Acróbata (+15% salto, +10% velocidad) permite esquivar a máxima velocidad.',
        },
        oliver_dragon_gold: {
          active: 'Lanza un pulso Ciber-Oro por la arena (1.5s, CD 35s): cada comida normal tiene 35% de convertirse en Burger Dorada.',
          passive: 'La gran agilidad de Oliver te permite atrapar antes que nadie las Burgers Doradas creadas.',
        },
        kiro_emperor_feast: {
          active: 'Da +10 kg/s durante 5s (+50 kg totales, CD 35s) y levanta la Barrera Real del Emperador.',
          passive: 'La Barrera del Emperador repele 100% de las verduras y frutas (0 daño), combinada con Sibarita (+15% en comida dorada y rara).',
        },
        kiro_demon_bats: {
          active: 'Invoca 5 murciélagos 3D por 10s (CD 45s) que recorren la arena trayendo comida rápida a Kiro.',
          passive: '2.ª Mecánica: ¡pulsa Espacio en el aire para volar sobre murciélagos mientras los demás recogen comida! Multiplicador: 95% ×2, 5% ×5.',
        },
        kiwi_alien_slime: {
          active: 'Activa brazos alienígenas por 6s (CD 40s) ampliando el imán alien a 14.5 m por toda la arena.',
          passive: 'Imán alien pasivo (5.2 m) atrae comida rápida y aplica tabla de peso extra: 70% ×1.5, 25% ×2, 4.9% ×5, 0.1% ×10 jackpot neón!',
        },
        kiwi_sun_beams: {
          active: 'Enciende brillantes Anillos Solares alrededor de Kiwi durante 10s (CD 60s).',
          passive: 'Las verduras y frutas que entran al radio tienen 50% de invertir su daño en +kg de peso extra (el otro 50% actúa normal).',
        },
      },
    },
    settingsLabels: {
      title: 'AJUSTES',
      musicVolume: 'Volumen Música',
      sfxVolume: 'Volumen Efectos',
      muted: 'Silenciado',
      unmuted: 'Sonido Activo',
      language: 'Idioma',
      resetProgress: 'Reiniciar Progreso',
      resetConfirm: 'Pulsa otra vez para confirmar',
      close: 'Cerrar',
      logoutBtn: 'Cerrar sesión',
      cloudAccountLabel: 'Cuenta en la nube',
      changePasswordButton: '🔑 Cambiar contraseña',
      changePasswordTitle: 'CAMBIAR CONTRASEÑA',
      currentPasswordLabel: 'Contraseña actual',
      newPasswordLabel: 'Nueva contraseña',
      confirmPasswordLabel: 'Repetir nueva contraseña',
      changePasswordBtn: 'Guardar contraseña',
      changePasswordSaving: 'Guardando...',
      changePasswordSuccess: '¡Contraseña cambiada con éxito!',
      changePasswordSuccessBanner: '✅ ¡Contraseña cambiada con éxito!',
      changePasswordErrWrong: '¡Contraseña actual incorrecta!',
      changePasswordErrMismatch: 'Las nuevas contraseñas no coinciden.',
      changePasswordErrShort: 'La nueva contraseña debe tener al menos 4 caracteres.',
      changePasswordErrNotLoggedIn: 'Inicia sesión en una cuenta para cambiar la contraseña.',
      changePasswordErrOtherDevice: 'Solo puedes cambiar la contraseña desde el dispositivo de registro.',
      changePasswordNetworkErr: 'Error de red al cambiar la contraseña.',
      controlsTitle: 'Controles / Teclas',
      resetKeybindings: 'Restaurar predeterminados',
      pressKeyPrompt: 'Pulsa una tecla...',
      keyActions: {
        moveForward: 'Mover adelante',
        moveBackward: 'Mover atrás',
        moveLeft: 'Mover izquierda',
        moveRight: 'Mover derecha',
        jump: 'Saltar',
        dash: 'Impulso / Sprint',
        skinAbility: 'Habilidad del aspecto',
        emote1: 'Emoción 1',
        emote2: 'Emoción 2',
        emote3: 'Emoción 3',
        emote4: 'Baile Emoción 4',
        pause: 'Pausa en partida',
      },
      logoutConfirmTitle: '🚪 ¿Cerrar sesión?',
      logoutConfirmBeforeBold: 'No te preocupes: tu cuenta, monedas, aspectos y progreso ',
      logoutConfirmBold: 'NO se eliminarán',
      logoutConfirmAfterBold:
        ' y seguirán guardados en la nube. Solo saldrás de este dispositivo y podrás volver a entrar cuando quieras.',
      logoutConfirmStay: 'Seguir jugando',
      logoutConfirmYes: 'Sí, salir',
      resetModalTitle: '⚠️ ¡ATENCIÓN! REINICIO TOTAL DEL PROGRESO',
      resetModalBody:
        '¿Estás seguro? Todas tus monedas, aspectos, mascotas, trofeos y récords se pondrán a cero para siempre sin posibilidad de recuperación.',
      resetModalPasswordPlaceholder: 'Introduce la contraseña de tu cuenta para confirmar',
      resetModalCancel: 'Cancelar',
      resetModalConfirm: 'Confirmar reinicio',
      resetModalChecking: 'Verificando...',
      resetModalWrongPassword: '¡Contraseña incorrecta!',
      resetModalNetworkError: 'Error de red al verificar la contraseña.',
      resetBannerText: '💥 ¡PROGRESO DE LA CUENTA REINICIADO POR COMPLETO!',
      deleteAccountBtn: '🗑️ Eliminar cuenta',
    },
    deleteAccount: {
      title: 'ELIMINAR CUENTA',
      stepLabel: 'Paso',
      ofLabel: 'de',
      step1Headline: '¿Seguro que quieres eliminar tu cuenta para siempre?',
      step1Warning: '¡Todos los trofeos, monedas, aspectos desbloqueados, mascotas, estadísticas y membresía de clan se destruirán permanentemente!',
      trophiesLabel: 'Trofeos',
      coinsLabel: 'Monedas',
      skinsLabel: 'Aspectos',
      keepAccountBtn: '🛡️ Conservar cuenta',
      continueStep2Btn: 'Continuar eliminación →',
      step2Headline: 'Confirma la eliminación permanente',
      step2Checkbox: 'Entiendo que mi cuenta y todo mi progreso se borrarán sin posibilidad de recuperación',
      step2TimerLabel: 'El botón se desbloqueará en',
      backBtn: '← Atrás',
      continueStep3Btn: 'Ir al paso final →',
      step3Headline: 'Confirmación final',
      step3InstructionPrefix: 'Escribe el apodo exacto de tu cuenta para eliminarla definitivamente:',
      step3InputPlaceholder: 'Escribe el apodo exacto...',
      finalDeleteBtn: '💥 ELIMINAR CUENTA PARA SIEMPRE',
      deletingBtn: 'Eliminando...',
      errNetwork: 'No se pudo eliminar la cuenta por un error de red. Inténtalo de nuevo.',
      farewellTitle: 'Cuenta eliminada',
      farewellSubtitle: '¡Hasta pronto en FAT RUSH!',
    },
    questsLabels: {
      dailyTitle: 'Misiones Diarias',
      achievementsTitle: 'Logros',
      cosmeticQuestsTitle: 'Misiones de Adornos',
      cosmeticQuestsSubtitle: '¡Estos accesorios 3D no se compran con monedas, solo por hazañas!',
      fighterUpgradesTitle: 'Mejora de Luchadores',
      fighterUpgradesSubtitle: 'Gana 5 partidas con un luchador para desbloquear la compra de su pasiva (4,999 monedas)',
      claim: 'Reclamar',
      claimed: 'Reclamado',
      reward: 'Recompensa',
      unlocked: 'Desbloqueado',
      locked: 'Bloqueado',
      dailyBonusTitle: 'Bono Diario (3/3)',
      dailyBonusDesc: 'Completa y reclama las 3 misiones diarias',
      dailyBonusClaimed: '¡Bono Reclamado!',
      specialDailyTitle: 'MISIÓN ESPECIAL DIARIA',
      specialDailyBadge: 'ESPECIAL +400',
      specialDailyCompleted: '¡Completado! ¡Reclama 400 monedas!',
      specialDailyDoneToday: 'COMPLETADO POR HOY',
      specialDailyCountdownPrefix: 'Nuevo desafío en:',
      specialDailyNextIn: 'Siguiente desafío en',
      specialDailyPlayHint: 'Elige el modo DESAFÍO ESPECIAL y pulsa JUGAR',
      specialChallenges: {
        sc_1: 'Llega a 120 kg recibiendo máximo 3 golpes de verduras',
        sc_2: 'Llega a 150 kg en menos de 90 segundos',
        sc_3: 'Sobrevive 120 segundos sin golpes de verduras',
        sc_4: 'Come 40 antojos seguidos sin golpes de verduras',
        sc_5: 'Llega a 130 kg sin usar Impulso (Shift)',
        sc_6: 'Sobrevive a 2 apariciones de jefe y llega a 100 kg',
        sc_7: 'Llega a 110 kg moviéndote sin parar (máx 1s quieto)',
        sc_8: 'Recoge 5 bonos dorados (monedas o burger dorada) en 1 partida',
        sc_9: 'Llega a 140 kg en el mapa Isla de Lava',
        sc_10: 'Mantén más de 100 kg durante 45 segundos seguidos',
        sc_11: 'Alcanza 100 kg en menos de 60 segundos',
        sc_12: 'Come 25 alimentos en 30 segundos',
        sc_13: 'Sobrevive a 3 ondas de jefe en una partida',
        sc_14: 'Llega a 125 kg perdiendo máximo 15 kg por verduras',
        sc_15: 'Haz 3 emociones seguidas con más de 100 kg',
        sc_16: 'Alcanza 160 kg en modo Desafío Especial',
        sc_17: 'Sobrevive 90s comiendo solo comida hipercalórica (burger, pizza, pastel)',
        sc_18: 'Llega a 115 kg con controles invertidos',
        sc_19: 'Llega a 130 kg con comida y verduras más rápidas',
        sc_20: 'Sobrevive 100s empezando en 55 kg y alcanza 110 kg',
        sc_21: 'Llega a 135 kg sin ser golpeado por ninguna onda roja del jefe',
      },
      questDesc: {
        q_junk_20: 'Come 20 comidas rápidas',
        q_burgers_10: 'Come 10 hamburguesas jugosas',
        q_no_hit_30: 'Sobrevive 30s sin recibir golpes de verduras',
        q_weight_120: 'Alcanza 120 kg en una partida',
        q_games_3: 'Juega 3 partidas en cualquier modo',
      },
      achTitle: {
        a_junk_50: 'Rey del Fast Food',
        a_weight_150: 'Peso Superpesado',
        a_combo_10: 'Maestro del Combo',
        a_boss_3: 'Cazador de Brócoli',
        a_skins_5: 'Estilo con Curvas',
      },
      achDesc: {
        a_junk_50: 'Come 50 comidas rápidas en total',
        a_weight_150: 'Alcanza los 150 kg de peso',
        a_combo_10: 'Consigue un combo x10 seguido',
        a_boss_3: 'Sobrevive a 3 olas de jefe',
        a_skins_5: 'Desbloquea 5 aspectos distintos',
      },
      cosmeticQuestDesc: {
        cos_burger_crown: 'Alcanza 200 kg en una partida',
        cos_propeller_cap: 'Salta sobre 50 ondas de energía o de jefe',
        cos_superhero_cape: 'Gana 5 partidas en modo online',
        cos_jetpack: 'Sobrevive 180 segundos en una partida',
        cos_fire_sneakers: 'Completa 5 Desafíos Especiales',
        cos_shark_slippers: 'Alcanza 150 kg en Playa Soleada',
      },
    },
    cosmeticsData: {
      cos_burger_crown: {
        name: 'Corona de Burger',
        desc: 'Doble burger real engastada en una corona dorada',
      },
      cos_propeller_cap: {
        name: 'Gorra Hélice',
        desc: 'Gorra colorida con hélice giratoria para acróbatas',
      },
      cos_superhero_cape: {
        name: 'Capa de Superhéroe',
        desc: 'Capa escarlata ondeante con emblema dorado de campeón',
      },
      cos_jetpack: {
        name: 'Propulsor Jetpack',
        desc: 'Cohetes gemelos brillantes montados en la espalda',
      },
      cos_fire_sneakers: {
        name: 'Tenis de Fuego',
        desc: 'Zapatillas con alas en llamas para reyes del desafío',
      },
      cos_shark_slippers: {
        name: 'Pantuflas de Tiburón',
        desc: 'Pantuflas peludas de tiburón directas de Playa Soleada',
      },
    },
    wheel: {
      button: 'RULETA',
      title: 'RULETA DE LA FORTUNA',
      subtitle: '¡1 giro gratis cada 24 horas!',
      freeReady: '¡Giro gratis disponible!',
      freeSpinBtn: 'GIRAR GRATIS',
      paidSpinBtn: 'GIRAR POR 300',
      nextFreeIn: 'Gratis en',
      spinning: 'GIRANDO...',
      prizeTitle: '¡TU PREMIO!',
      close: 'Cerrar',
      notEnoughCoins: '¡No tienes 300 monedas!',
      trailUnlocked: 'Nueva estela desbloqueada',
      trailOwnedBonus: 'Ya tienes las estelas — ¡bono de monedas!',
      boosterGranted: 'Activo para tu próxima partida',
      sectors: {
        coins_100: { short: '100', full: '100 monedas' },
        coins_200: { short: '200', full: '200 monedas' },
        coins_400: { short: '400', full: '400 monedas' },
        coins_800: { short: '800', full: '800 monedas (¡Premio gordo!)' },
        booster_coins_20: { short: 'x1.2 MONEDAS', full: 'Potenciador x1.2 monedas (1 partida)' },
        booster_weight_15: { short: '+15 KG', full: 'Potenciador +15 kg iniciales (1 partida)' },
        trail_rare: { short: 'ESTELA RARA', full: 'Estela Rara aleatoria (o +500 monedas)' },
        trail_epic: { short: 'ESTELA ÉPICA', full: 'Superpremio: Estela Épica (o +1000 monedas)' },
      },
    },
    leaderboardLabels: {
      title: 'RÉCORDS',
      myRecordsTab: 'Mis récords',
      globalTab: 'Ranking Mundial',
      clansTab: 'Top Clanes',
      empty: 'Aún no hay partidas. ¡Juega la primera!',
      globalEmpty: 'Aún no hay jugadores en el ranking mundial.',
      clansEmpty: 'Aún no se han creado clanes.',
      loading: 'Cargando ranking...',
      refreshBtn: 'Actualizar',
      syncBtn: '🔄 Sincronizar',
      bestWeightStat: 'Mejor Peso',
      bestTimeStat: 'Mejor Tiempo',
      onlineWinsStat: 'Victorias Online',
      recentRunsTitle: '10 mejores partidas',
      rankCol: 'Puesto',
      playerCol: 'Jugador',
      fighterCol: 'Luchador / Aspecto',
      dateCol: 'Fecha',
      youBadge: 'TÚ',
      clanCol: 'Clan',
      membersCol: 'Miembros',
      totalWeightCol: 'Peso Total',
      mode: 'Modo',
      map: 'Mapa',
      weight: 'Peso Máx.',
      score: 'Puntos',
      time: 'Tiempo',
      trophySortTab: '🏆 Top por Trofeos (Ligas)',
      weightSortTab: '⚖️ Top por Peso',
      trophiesCol: 'Trofeos',
      leagueCol: 'Liga',
      clickToInspectHint: 'Pulsa un jugador para ver su perfil',
    },
    leagues: {
      title: 'LIGAS Y TROFEOS',
      currentLeagueLabel: 'Liga actual',
      nextLeagueLabel: 'Siguiente liga',
      maxLeagueReached: '¡Liga máxima alcanzada!',
      progressLabel: 'Siguiente rango',
      maxTrophiesLabel: 'Récord trofeos',
      trophiesUnit: 'trofeos',
      shieldProtected: 'Escudo Bronce: 0 trofeos perdidos',
      mvpBonus: '+5 🏆 MVP',
      promotionTitle: '¡NUEVA LIGA ALCANZADA!',
      promotionSubtitle: '¡Tu rango competitivo ha subido!',
      promotionCoins: 'Bono de monedas',
      promotionCase: 'Caja gratis',
      promotionTrail: 'Estela exclusiva',
      promotionContinue: '¡GENIAL!',
      names: {
        bronze: 'Bronce',
        silver: 'Plata',
        gold: 'Oro',
        diamond: 'Diamante',
        master: 'Maestro',
        mass_king: 'Rey de Masa',
      },
    },
    casesModal: {
      button: 'CAJAS',
      title: 'CAJAS Y PREMIOS',
      subtitle: 'Cajas 3D de Ligas y Monedas: ¡a mayor precio en tienda, menor probabilidad!',
      freeCountBadge: 'Gratis',
      openFreeBtn: 'ABRIR GRATIS',
      buyAndOpenBtn: 'COMPRAR Y ABRIR',
      freeLabel: 'GRATIS',
      openingLabel: 'ABRIENDO CAJA...',
      rewardTitle: '¡PREMIO DESBLOQUEADO!',
      duplicateNote: 'Ya lo tenías — reembolso del 45% (máx. precio de caja):',
      coinsRewardLabel: 'Monedas',
      skinRewardLabel: 'Nuevo Aspecto',
      trailRewardLabel: 'Nueva Estela',
      petRewardLabel: 'Nueva Mascota',
      mapRewardLabel: 'Nueva Arena',
      oddsBtn: '🔍 Probabilidades y contenido',
      oddsTitle: 'PROBABILIDADES Y CONTENIDO',
      oddsSubtitle: 'Los porcentajes exactos dependen del precio de cada objeto en la tienda.',
      duplicateRuleNote: 'Los duplicados devuelven el 45% del precio en tienda (sin superar el costo de la caja).',
      shopPriceLabel: 'Precio tienda',
      categoryCoins: 'Monedas',
      categorySkins: 'Aspectos',
      categoryPets: 'Mascotas',
      categoryTrails: 'Estelas',
      categoryMaps: 'Arenas',
      notEnoughCoins: 'Monedas insuficientes',
      close: 'Cerrar',
      names: {
        burger_box: {
          name: 'Caja Burger Clásica',
          desc: 'Monedas (3.000 – 15.000), aspectos medios, mascotas básicas, estelas y arenas hasta 60.000.',
        },
        neon_case: {
          name: 'Caja Neón Épica',
          desc: 'Monedas (15.000 – 55.000), premios raros+ y probabilidad ultra-rara de Bob Dios!',
        },
        gold_safe: {
          name: 'Caja Fuerte Dorada',
          desc: '40.000 – 140.000 monedas, aspectos élite, mascotas raras y mayor chance de Bob Dios!',
        },
      },
    },
    profileModal: {
      title: 'PERFIL DEL JUGADOR',
      leagueSection: 'Liga Competitiva',
      statsSection: 'Estadísticas',
      bestWeight: 'Mejor Peso',
      bestTime: 'Mejor Tiempo',
      onlineWins: 'Victorias Online',
      gamesPlayed: 'Partidas Jugadas',
      trophiesNow: 'Trofeos Actuales',
      trophiesMax: 'Máx. Trofeos',
      fighterLabel: 'Luchador Activo',
      clanLabel: 'Clan',
      noClan: 'Sin Clan',
      loading: 'Cargando perfil...',
      notFound: 'Perfil no encontrado',
      close: 'Cerrar',
      respectLabel: 'Respeto',
      respectBtn: '👍 Respeto',
      respectGivenBtn: '👍 Respeto dado',
      giftCoinsBtn: 'Regalar',
      giftCoinsTitle: 'Enviar monedas de regalo',
      giftCoinsAmountLabel: 'Cantidad (1 – 100 000)',
      giftCoinsSendBtn: 'Enviar regalo',
      giftCoinsSending: 'Enviando...',
      giftCoinsSuccess: '¡Regalo enviado!',
      giftCoinsInvalid: 'Ingresa un monto entre 1 y 100 000 monedas',
      giftCoinsNoFunds: 'Monedas insuficientes',
      addFriendBtn: 'Añadir amigo',
      friendRequestSent: 'Solicitud enviada',
      alreadyFriendsBadge: '✓ Amigos',
      writeMessageBtn: 'Mensaje',
      inviteLobbyBtn: 'Invitar',
      inviteLobbySent: '¡Invitación enviada!',
      globalRankLabel: 'Rango Mundial',
      indexProgressLabel: 'Álbum de aspectos',
      selfProfileBadge: 'Tu perfil',
      loginRequiredHint: 'Inicia sesión en la nube para regalar monedas, dar respeto y chatear.',
      accountManagementTitle: 'Gestión de cuenta',
      changePasswordBtn: '🔑 Cambiar contraseña',
      mottoLabel: 'Estado',
      mottoPlaceholder: 'Escribe tu estado o lema (hasta 60 car.)...',
      mottoEmpty: 'Sin estado',
      mottoEditBtn: 'Editar',
      mottoSaveBtn: 'Guardar',
      mottoCancelBtn: 'Cancelar',
      giftMaxBtn: 'MÁX',
    },
    lobby: {
      onlinePlayersPrefix: 'En línea ahora:',
      onlinePlayersSuffix: 'jugadores',
      inGameCountSuffix: 'en juego',
      profileHint: 'Perfil',
      casesBtn: 'CAJAS',
      difficultyLabel: 'Dificultad',
      difficultyEasy: 'Fácil',
      difficultyMedium: 'Media',
      difficultyHard: 'Difícil',
      fightersBtn: 'LUCHADORES',
      shopBtn: 'TIENDA',
      indexBtn: 'ÁLBUM',
      questsBtn: 'MISIONES',
      clansBtn: 'CLANES',
      friendsBtn: 'AMIGOS',
      recordsBtn: 'RÉCORDS',
      rewardsBtn: 'PREMIOS',
      promoBtn: 'CÓDIGOS',
      wheelBtn: 'RULETA',
      tutorialBtn: 'TUTORIAL',
      settingsBtn: 'AJUSTES',
      playOnlineBtn: 'JUGAR ONLINE',
      playSoloBtn: 'JUGAR',
      controlsCompact: 'WASD • ESPACIO • SHIFT • F',
      clickCharacterHint: 'Clic en luchador',
      leagueExclusiveBadge: 'Liga Maestro (2000+ 🏆)',
      hintArrows: 'Flechas',
      hintMove: 'Mover',
      hintJump: 'Saltar',
      hintDash: 'Impulso / Clic Der.',
      hintPause: 'Pausa',
      mainPlayBtn: 'JUGAR >>>',
      modePickerTitle: 'ELEGIR MODO',
      casualModeTitle: 'Modo Normal',
      onlineModeTitle: 'Online 1v1–4v4',
      changeMapBtn: 'Elegir mapa',
      clickToChangeMap: 'Pulsa para cambiar mapa',
    },
    auth: {
      titleRegister: 'CREAR CUENTA',
      titleLogin: 'INICIAR SESIÓN',
      subtitle: 'Progreso en la nube, amigos y ranking mundial de FAT RUSH',
      tabRegister: 'Registro',
      tabLogin: 'Entrar',
      nicknameLabel: 'Apodo',
      nicknamePlaceholder: 'De 2 a 16 caracteres',
      passwordLabel: 'Contraseña',
      passwordPlaceholder: 'Mínimo 4 caracteres',
      submitRegister: 'Crear cuenta',
      submitLogin: 'Entrar al juego',
      loading: 'Conectando a la nube...',
      deviceLockedPrefix: 'Ya se creó una cuenta en este dispositivo:',
      errNicknameTaken: '¡Este apodo ya está ocupado!',
      errNicknameInvalid: 'El apodo debe tener entre 2 y 16 caracteres.',
      errPasswordShort: 'La contraseña debe tener al menos 4 caracteres.',
      errAccountNotFound: 'No se encontró una cuenta con este apodo.',
      errInvalidCredentials: 'Contraseña incorrecta.',
      errNetwork: 'Error de red al conectar con la base de datos.',
      cloudSyncing: 'Sincronizando...',
      cloudSynced: 'Nube conectada',
      loggedInAs: 'Cuenta',
    },
    friends: {
      title: 'AMIGOS',
      searchPlaceholder: 'Buscar jugador por apodo...',
      searchBtn: 'Buscar',
      searching: 'Buscando...',
      noResults: 'No se encontraron jugadores',
      addFriendBtn: 'Añadir',
      requestSent: 'Solicitud enviada',
      alreadyFriend: 'Ya es tu amigo',
      incomingRequestsTitle: 'Solicitudes entrantes',
      acceptBtn: 'Aceptar',
      declineBtn: 'Rechazar',
      friendsListTitle: 'Lista de amigos',
      emptyFriends: 'Aún no tienes amigos. ¡Busca jugadores arriba!',
      statusOnline: 'En línea',
      statusInLobby: 'En sala',
      statusOffline: 'Desconectado',
      bestWeightLabel: 'Récord',
      inviteBtn: 'Invitar a sala',
      invitedFeedback: '¡Invitación enviada!',
      inviteToPartyBtn: 'Al grupo',
      invitedToParty: '¡Invitado al grupo!',
      removeBtn: 'Eliminar',
      inviteBannerTitle: '¡Invitación a sala!',
      inviteJoinBtn: 'Unirse',
      inviteDismissBtn: 'Luego',
      lobbyCreatedNotice: '¡Sala creada! Invitación enviada a tu amigo.',
      chatBtn: 'Chat',
      chatTitlePrefix: 'Chat directo:',
      chatPlaceholder: 'Escribe un mensaje a tu amigo...',
      chatSendBtn: 'Enviar',
      chatEmpty: 'Aún no hay mensajes. ¡Saluda o envía un sticker!',
      chatSendRoomBtn: '📎 Enviar código de mi sala',
      chatRoomCodeLabel: 'Invitación a sala:',
      chatJoinRoomBtn: 'Unirse a sala',
      chatNoRoomNotice: 'Crea o únete a una sala online primero para compartir el código.',
      chatStickersLabel: 'Stickers:',
      chatGiftBtn: '🎁 Regalar',
      unreadLabel: 'nuevos',
      viewProfileBtn: 'Perfil',
      syncBtn: '🔄 Sincronizar',
      partyFull: 'Grupo lleno',
      alreadyInParty: 'Ya en el grupo',
      playerOffline: 'Jugador desconectado',
      partySent: '¡En el grupo!',
    },
    emotesData: {
      wave: { name: 'Saludo', desc: 'Saludo amistoso moviendo la mano' },
      flip: { name: 'Mortal', desc: 'Salto acrobático con voltereta frontal' },
      breakdance: { name: 'Breakdance', desc: 'Giro rápido de cabeza con estilo' },
      breakbeat: { name: 'Breakbeat', desc: 'Ritmo callejero con pasos marcados de funk' },
      moonwalk: { name: 'Moonwalk', desc: 'Deslizamiento suave hacia atrás con bajo synth' },
      robot: { name: 'Baile Robot', desc: 'Movimientos mecánicos precisos con ritmo electro' },
      victory_flex: { name: 'Flexión Real', desc: 'Exhibición de fuerza con pose triunfal' },
    },
    victoryAnimsData: {
      victory_dance: { name: 'Baile Triunfal', desc: 'Celebración llena de ritmo en lo alto del podio' },
      victory_flip: { name: 'Mortal Campeón', desc: 'Voltereta espectacular con aterrizaje perfecto' },
      victory_champ: { name: 'Pose de Campeón', desc: 'Brazos en alto celebrando la gloria total' },
    },
    defeatAnimsData: {
      defeat_sigh: { name: 'Suspiro Largo', desc: 'Hombros caídos y suspiro de cansancio' },
      defeat_knees: { name: 'De Rodillas', desc: 'Caída dramática tras perder demasiada masa' },
      defeat_shrug: { name: 'Encogerse', desc: 'Brazos abiertos con gesto de resignación' },
    },
    podium: {
      titleVictory: '¡VICTORIA!',
      titleDefeat: 'DERROTA',
      titleMultiplayer: 'PODIO DE LA ARENA',
      continueToResults: 'Ver Resultados',
      placePrefix: 'PUESTO',
      fourthPlaceLabel: '4° puesto',
      trophyDeltaLabel: 'Clasificación',
      mvpBadge: 'MVP',
      bronzeProtectedNotice: 'Escudo Bronce: trofeos protegidos',
    },
    trailsData: {
      dust: { name: 'Polvo Clásico', desc: 'Nubes suaves de polvo al caminar' },
      crumbs: { name: 'Migajas de Burger', desc: 'Migas de pan, queso y lechuga' },
      neon: { name: 'Estela Neón', desc: 'Chispas cibernéticas cian y magenta' },
      fire: { name: 'Rastro de Fuego', desc: 'Brasas ardientes bajo tus pies' },
      gold: { name: 'Lluvia Dorada', desc: 'Destellos dorados y brillo legendario' },
      diamond_dust: { name: 'Polvo de Diamante', desc: 'Estela exclusiva de Liga Maestro con chispas glaciales' },
    },
    petsData: {
      pet_ninja_sushi: {
        name: 'Sushi Ninja',
        desc: 'Rollo de salmón sigiloso con cinta roja y minikatanas en la espalda.',
      },
      pet_pirate_parrot: {
        name: 'Loro Pirata',
        desc: 'Loro escarlata con sombrero pirata, parche y alas animadas.',
      },
      pet_cyber_dog: {
        name: 'Ciber-Perro',
        desc: 'Fiel perro robot con visor neón cian y collar propulsor.',
      },
      pet_crystal_golem: {
        name: 'Gólem de Cristal',
        desc: 'Minigólem flotante de facetas brillantes orbitado por gemas.',
      },
      pet_mini_ufo: {
        name: 'Mini OVNI',
        desc: 'Platillo cromado con cúpula de cristal, alienígena y rayo tractor.',
      },
      pet_fire_phoenix: {
        name: 'Fénix de Fuego',
        desc: 'Ave flamígera con plumas doradas y rastro de chispas.',
      },
      pet_golden_burger_king: {
        name: 'Rey Burger Dorado',
        desc: 'Exclusivo Día 7: burger real flotante (+8% peso comida rápida).',
      },
      pet_cyber_phoenix: {
        name: 'Ciber-Fénix',
        desc: 'Exclusivo Día 7: mecafénix neón (+10 kg de peso inicial).',
      },
      pet_space_axolotl: {
        name: 'Ajolote Espacial',
        desc: 'Exclusivo Día 7: tierno ajolote cósmico (-15% pérdida de peso).',
      },
      pet_crystal_dragon: {
        name: 'Dragón de Cristal',
        desc: 'Exclusivo Día 7: minidragón glacial (+15% peso comida dorada y rara).',
      },
      pet_disco_ball: {
        name: 'Bola Disco',
        desc: 'Mascota exótica del 100% Índice: ×2.0 monedas y puntos, ×1.5 ganancia de peso!',
      },
    },
    loginCalendar: {
      button: 'Regalo Diario',
      title: 'CALENDARIO DE 7 DÍAS',
      subtitle: '¡Entra cada día por monedas y desbloquea una mascota 3D con bono el Día 7!',
      dayPrefix: 'Día',
      claimBtn: 'RECLAMAR PREMIO',
      claimedBadge: 'Reclamado',
      todayClaimedHint: '¡Premio de hoy reclamado — vuelve mañana!',
      exclusivePetLabel: 'Mascota Exclusiva Día 7',
      repeatBonusLabel: '+1,500 monedas (si ya tienes todas)',
      rewardClaimedTitle: '¡Premio reclamado!',
      close: 'Cerrar',
    },
    indexAlbum: {
      button: 'ÍNDICE',
      title: 'ÍNDICE DE PERSONAJES',
      subtitle: 'Álbum coleccionable: ¡consigue todos los aspectos de cada luchador y desbloquea la mascota exótica!',
      fullCollectionBanner: 'COLECCIÓN COMPLETA',
      fullCollectionProgress: 'ASPECTOS REUNIDOS',
      claimMasterPetBtn: '🪩 RECLAMAR MASCOTA EXÓTICA «BOLA DISCO»',
      masterPetClaimedBadge: '🪩 ¡MASCOTA EXÓTICA «BOLA DISCO» DESBLOQUEADA!',
      secretPetName: '??? (Mascota Secreta)',
      secretPetDesc: '¡Mascota Exótica clasificada! Reúne los 32 aspectos del juego para revelar cuál es y qué bonos otorga.',
      secretPetClaimBtn: '🔒 RECLAMAR MASCOTA EXÓTICA SECRETA',
      secretPetShopHint: '¡Reúne 32/32 aspectos en el Índice para desclasificar esta mascota!',
      secretPetRevealTitle: '¡DESCLASIFICADO! ¡MASCOTA EXÓTICA DESBLOQUEADA!',
      tabPrefix: 'Índice',
      skinsCollected: 'Aspectos reunidos',
      claimCharRewardBtn: '🎁 RECLAMAR PREMIO (+25,000 🪙)',
      charMasterBadgePrefix: 'Maestro',
      needAllSkinsHint: '¡Reúne todos los aspectos de este luchador para ganar +25,000 monedas e insignia!',
      ownedBadge: 'Obtenido',
      lockedBadge: 'Bloqueado',
      goToShopBtn: 'Ver en Tienda',
      rewardPopupTitle: '¡Premio del Índice reclamado!',
      petBuffCoinsScore: '×2.0 Monedas y puntos',
      petBuffWeight: '×1.5 Ganancia kg',
      close: 'Cerrar',
    },
    clans: {
      button: 'Clanes',
      title: 'CLANES',
      createTab: 'Crear Clan',
      searchTab: 'Buscar Clanes',
      myClanTab: 'Mi Clan',
      createTitle: 'CREAR UN CLAN',
      createCostLabel: 'Costo de creación',
      nameLabel: 'Nombre del clan',
      namePlaceholder: 'Ej: Reyes Burger',
      tagLabel: 'Etiqueta (3–4 car.)',
      tagPlaceholder: 'FAT',
      iconLabel: 'Icono',
      colorLabel: 'Color',
      createBtn: 'Crear Clan',
      searchPlaceholder: 'Buscar por nombre o etiqueta...',
      searchBtn: 'Buscar',
      joinBtn: 'Unirse',
      leaveBtn: 'Salir del Clan',
      disbandBtn: 'Disolver Clan',
      disbandConfirm: 'Pulsa otra vez para disolver',
      membersTitle: 'Miembros del Clan',
      leaderBadge: 'LÍDER',
      totalWeightLabel: 'Peso Total',
      inviteFriendTitle: 'Invitar Amigos al Clan',
      inviteBtn: 'Invitar',
      invitedFeedback: '¡Invitación enviada!',
      incomingInvitesTitle: 'Invitaciones de Clan',
      acceptBtn: 'Unirse',
      declineBtn: 'Rechazar',
      noClansFound: 'No se encontraron clanes. ¡Crea el primero!',
      noFriendsToInvite: 'No hay amigos disponibles para invitar.',
      errNameInvalid: 'El nombre debe tener entre 3 y 20 caracteres.',
      errTagInvalid: 'La etiqueta debe tener 3–4 letras o números.',
      errNotEnoughCoins: '¡Faltan monedas (2,000 necesarias)!',
      errTagTaken: '¡Ya existe un clan con esa etiqueta!',
      errClanFull: 'El clan está lleno (máx. 15 miembros).',
      errAlreadyInClan: 'Sal de tu clan actual primero.',
      createdSuccess: '¡Clan creado! Tu [TAG] ahora aparece junto a tu nombre.',
      joinedSuccess: '¡Bienvenido al clan!',
      inviteBannerTitle: '¡Invitación a Clan!',
    },
    charactersData: {
      yura: {
        name: 'Bob',
        bio: 'Gamer apasionado con enormes auriculares. No se despega de la pantalla ni por tocino doble.',
        quips: {
          pickup: ['¡Así se bufa la masa!', '¡Bob aprueba doble queso!', '¡Calorías son DPS!'],
          hit: ['¡Quítenme esa hierba!', '¡Ay! ¡Debuff de vitaminas!', '¡No lancen zanahorias al gamer!'],
          dash: ['¡Carga turbo panza!', '¡Bob zum!'],
          victory: ['¡GG WP! ¡Tengo mi propia gravedad!'],
        },
      },
      sanya: {
        name: 'Miro',
        bio: 'Deportista enérgico de rizos rubios. Dice que las hamburguesas son carbohidratos rápidos.',
        quips: {
          pickup: ['¡Pura energía y pan!', '¡Creciendo rápido!', '¡Un kilo más al impulso!'],
          hit: ['¡Oye, no estoy a dieta!', '¡Falta vegetal!', '¡Pierdo ritmo, chicos!'],
          dash: ['¡Impulso deportivo!', '¡Paso a Miro!'],
          victory: ['¡Forma alcanzada al 200%!'],
        },
      },
      dima: {
        name: 'Oliver',
        bio: 'Chico sonriente en sudadera. Esquiva pepinos más rápido que un repartidor de pizza.',
        quips: {
          pickup: ['¡Botín sabroso!', '¡Sonríe y come pastel!', '¡Sabor a caramelo!'],
          hit: ['¡Ay, dolió!', '¡Tomate traidor!', '¡Shuriken de calabacín!'],
          dash: ['¡Desliz en sudadera!', '¡Desaparecí como una pizza!'],
          victory: ['¡Alegre, ágil y muy pesado!'],
        },
      },
      ilya: {
        name: 'Kiro',
        bio: 'Jefe impecable con camisa blanca, corbata y tirantes. Exige tributo en papas fritas.',
        quips: {
          pickup: ['¡Entrega ejecutiva!', '¡Kiro ordena repetir!', '¡Hamburguesa de jefe!'],
          hit: ['¡Infracción grave!', '¡Seguridad, saquen esa sandía!', '¡Mancharon mi camisa!'],
          dash: ['¡Deslizamiento ejecutivo!', '¡Abran paso, pasantes!'],
          victory: ['¡Trato pesado impecable!'],
        },
      },
      svyatik: {
        name: 'Kiwi',
        bio: 'Heroína ágil de larga cabellera rubia y estrella de la suerte, cazadora de donas doradas.',
        quips: {
          pickup: ['¡Bocado estelar!', '¡Equilibrio perfecto!', '¡Galácticamente rico!'],
          hit: ['¡Puaj, brócoli!', '¡Cuidado con mi pelo!', '¡Houston, tenemos ensalada!'],
          dash: ['¡Hiperimpulso!', '¡Propulsores al máximo!'],
          victory: ['¡Brillante victoria de Kiwi!'],
        },
      },
    },
    skinsNames: {
      yura_fat: 'Bob',
      yura_god: 'Bob Dios',
      yura_sport: 'Bob Atleta',
      yura_cyberpunk: 'Bob Ciberpunk',
      yura_phantom: 'Bob Fantasma',
      yura_darklord: 'Bob Señor Oscuro',
      sanya_jock: 'Miro',
      sanya_chef: 'Miro Chef',
      sanya_gold: 'Miro Dorado',
      sanya_titan: 'Miro Titán',
      sanya_viking: 'Miro Vikingo',
      sanya_robo: 'Miro Robo-Armadura',
      sanya_golem: 'Miro Gólem Dorado',
      dima_ninja: 'Oliver',
      dima_cyber: 'Oliver Ciber',
      dima_chill: 'Oliver Chill',
      dima_samurai: 'Oliver Samurái',
      dima_skater: 'Oliver Skater',
      dima_master_ninja: 'Oliver Ninja',
      dima_cyberdragon: 'Oliver Ciber-Dragón',
      ilya_king: 'Kiro',
      ilya_prince: 'Kiro Jefe Neón',
      ilya_demon: 'Kiro Demonio',
      ilya_agent: 'Kiro Agente',
      ilya_spaceknight: 'Kiro Caballero Espacial',
      ilya_emperor: 'Kiro Emperador',
      svyatik_astro: 'Kiwi',
      svyatik_dj: 'Kiwi DJ',
      svyatik_alien: 'Kiwi Alien',
      svyatik_pirate: 'Kiwi Pirata',
      svyatik_shaman: 'Kiwi Chamán',
      svyatik_sunguardian: 'Kiwi Guardiana Solar',
    },
    mapsData: {
      kitchen: {
        name: 'Cocina Loca',
        mechanicName: 'Aceite Resbaladizo',
        desc: '¡Azulejos brillantes con mantequilla que te hacen deslizar!',
      },
      space: {
        name: 'Órbita Fast Food',
        mechanicName: 'Baja Gravedad',
        desc: '¡Saltos altos flotantes en una estación espacial!',
      },
      beach: {
        name: 'Playa Soleada',
        mechanicName: 'Viento Marino',
        desc: '¡Ráfagas de brisa marina te empujan por la arena!',
      },
      rooftop: {
        name: 'Azotea Rascacielos',
        mechanicName: 'Plataforma Móvil',
        desc: '¡El helipuerto se desliza suavemente sobre la ciudad!',
      },
      lava: {
        name: 'Isla de Lava',
        mechanicName: 'Borde Encogible',
        desc: '¡La roca volcánica se encoge poco a poco — quédate al centro!',
      },
      cyber_arena: {
        name: 'Ciber-Arena',
        mechanicName: 'Deriva Holográfica',
        desc: '¡Plataforma neón flotando entre autos voladores y drones holográficos!',
      },
      ice_peak: {
        name: 'Pico Helado',
        mechanicName: 'Hielo Alpino',
        desc: '¡Cumbre nevada con hielo resbaladizo, nevada y avalanchas lejanas!',
      },
      abandoned_castle: {
        name: 'Castillo Abandonado',
        mechanicName: 'Ruinas Antiguas',
        desc: '¡Patio de piedra con torres, antorchas, murciélagos y fantasmas!',
      },
      candy_land: {
        name: 'Tierra de Dulces',
        mechanicName: 'Salto Dulce',
        desc: '¡Arena dulce de baja gravedad con globos aerostáticos y confeti!',
      },
    },
    comicPopups: {
      yum: ['¡ÑAM!', '¡RICO!', '¡MASA+', '¡JUGOSO!', '¡GENIAL!'],
      hit: ['¡PUM!', '¡PUAJ!', '¡AY!', '¡ZAS!', '¡VERDURA!'],
      golden: '¡DORADA +25 KG!',
      boss: '¡JEFE VERDURA!',
      powerup: '¡PODER!',
    },
    online: {
      playSolo: 'JUGAR SOLO',
      playOnline: 'JUGAR ONLINE',
      playRanked: '🏆 JUGAR CLASIFICATORIA',
      rankedTitle: '🏆 CLASIFICATORIA',
      rankedRulesLine: 'Victoria: +25 🏆 | MVP: +5 🏆 | Derrota: -15 🏆',
      rankedOnlyHumansHint: 'Clasificatoria: solo jugadores reales',
      nicknameTitle: 'TU APODO',
      nicknamePlaceholder: 'Ingresa apodo (2-16 car.)',
      nicknameHint: 'Tus amigos lo verán sobre tu luchador',
      saveNickname: 'Continuar',
      changeNickname: 'Cambiar apodo',
      onlineHubTitle: 'ARENA ONLINE',
      createLobby: 'Crear Sala',
      joinByCode: 'Unirse con Código',
      codePlaceholder: 'CÓDIGO',
      joinBtn: 'Entrar',
      orDivider: 'o ingresa el código de un amigo',
      roomCode: 'CÓDIGO DE SALA',
      copyCode: 'Copiar Código',
      copyLink: 'Copiar Enlace',
      copied: '¡Copiado!',
      hostBadge: 'LÍDER',
      ready: '¡LISTO!',
      notReady: 'NO LISTO',
      toggleReady: '¡LISTO!',
      startMatch: 'INICIAR PARTIDA',
      waitingHost: 'Esperando al líder...',
      needReadyHint: 'Todos deben marcar Listo',
      needPlayersHint: 'Se necesitan al menos 2 jugadores',
      leaveLobby: 'Salir de Sala',
      kick: 'Expulsar',
      spectator: 'Espectador',
      spectatingNotice: 'Modo espectador — partida en curso',
      reconnecting: 'Reconectando a la sala...',
      disconnectedTag: 'Desconectado',
      ping: 'Ping',
      connected: 'Conectado',
      connecting: 'Conectando...',
      playersCount: 'Jugadores',
      selectMap: 'Arena (elige el líder)',
      selectMode: 'Modo Online',
      switchTeam: 'Cambiar Equipo',
      teamRed: 'Equipo Rojo',
      teamBlue: 'Equipo Azul',
      customizeFighter: 'Luchador y Aspecto',
      countdownStarting: 'LA PARTIDA EMPIEZA EN',
      go: '¡YA!',
      eliminated: '¡ELIMINADO!',
      respawning: 'Volviendo a la arena...',
      chatTitle: 'Chat de Sala',
      chatPlaceholder: 'Escribe un mensaje...',
      send: 'Enviar',
      quickEmotes: ['🍔 ¡A COMER!', '👉 ¡POR AQUÍ!', '⚠️ ¡CUIDADO!', '😂 ¡JAJA!', '🔥 ¡VAMOS!', '👑 ¡REY DE MASA!', '🥦 ¡PUAJ VERDURA!'],
      modes: {
        weight_king: { name: 'Rey del Peso', desc: '3 minutos: ¡gana quien tenga más kg al final!' },
        last_standing: { name: 'Último en Pie', desc: '¡Si caes o bajas de 40 kg quedas eliminado!' },
        team_battle: { name: 'Por Equipos', desc: 'Rojo contra Azul: ¡gana el mayor peso total!' },
      },
      errors: {
        ROOM_NOT_FOUND: 'Sala no encontrada. ¡Revisa el código!',
        ROOM_FULL: 'La sala está llena.',
        MATCH_IN_PROGRESS: 'La partida ya está en curso.',
        INVALID_NICKNAME: 'Ingresa un apodo válido de 2 a 16 caracteres.',
        KICKED: 'El líder te expulsó de la sala.',
        CONNECTION_FAILED: 'No se pudo conectar al servidor.',
      },
      results: {
        title: 'RESULTADOS',
        winnerLabel: 'GANADOR',
        drawLabel: '¡EMPATE!',
        teamWins: 'VICTORIA DE EQUIPO',
        youPlaced: 'Tu Puesto',
        burgersEaten: 'Hamburguesas',
        veggieHits: 'Golpes Verdura',
        maxWeight: 'Peso Máx.',
        coinsEarned: 'Monedas',
        rematch: 'REVANCHA',
        backToLobby: 'Volver al lobby',
        exit: 'Salir de sala',
        titles: {
          glutton: 'Glotón Mayor',
          broccoli_king: 'Imán de Brócoli',
          dodger: 'Dona Escurridiza',
          heavyweight: 'Jefe Gravedad',
          survivor: 'Estómago de Hierro',
        },
        mvpBadge: 'MVP',
        bronzeProtectedNotice: 'Escudo Bronce (<200 🏆): sin pérdida',
        trophyDeltaLabel: 'Cambio de trofeos',
        unrankedNotice: 'Partida práctica (trofeos solo vs jugadores reales)',
      },
      liveStandings: 'Tabla de Peso',
      chatToggle: 'Chat',
      hostOnlyMapNotice: 'El líder elige el mapa',
      mapLockedUnowned: 'Bloqueado',
      teamMatchesBtn: 'BATALLAS 1v1–4v4',
      formatPickerTitle: 'ELIGE FORMATO',
      formatPickerSubtitle: 'Dos plataformas paralelas separadas por un abismo',
      matchTypeTitle: 'TIPO DE PARTIDA',
      onlineMatchBtn: 'Partida Online',
      onlineMatchDesc: 'Emparejamiento en línea + 7s de votación por reglas y tiempo',
      customMatchBtn: 'Partida Privada',
      customMatchDesc: 'Sala privada: mapa, reglas, tiempo, equipos Azul vs Rojo y bots IA',
      formats: {
        '1v1': { title: '1 vs 1', subtitle: 'Duelo en dos plataformas (escala 1x)' },
        '2v2': { title: '2 vs 2', subtitle: 'Choque por equipos (plataforma 1.4x)' },
        '3v3': { title: '3 vs 3', subtitle: 'Trío contra trío (plataforma 1.55x)' },
        '4v4': { title: '4 vs 4', subtitle: 'Batalla total 8 jugadores (1.7x)' },
      },
      rules: {
        time: { name: 'Por Tiempo', desc: 'Gana el equipo con mayor peso total al acabarse el tiempo' },
        target_race: { name: 'Carrera a la Meta', desc: '¡El primer equipo en alcanzar la meta de peso (200 × jugador) gana!' },
        survival: { name: 'Supervivencia', desc: 'Último equipo en pie: hasta 300s o hasta eliminar a los rivales' },
      },
      party: {
        title: 'Grupo',
        membersCount: 'En grupo',
        leaveParty: 'Salir del grupo',
        inviteBannerTitle: '¡Invitación a grupo!',
        locked1v1InParty2: 'Grupo de 2: 1v1 solo está disponible en Partida Privada',
        lockedMinSize: 'Tu grupo supera los cupos de equipo para Online',
        modalTitle: '⚔️ INVITACIÓN DE GRUPO',
        acceptBtn: '✅ ACEPTAR',
        declineBtn: '❌ RECHAZAR',
        mute5MinBtn: 'Silenciar por 5 minutos',
        modePrefix: 'Modo',
        defaultModeLabel: 'Batalla por Equipos 1v1–4v4',
        mutedToastPrefix: 'Invitaciones silenciadas 5 minutos de',
      },
      voting: {
        title: 'VOTACIÓN DE REGLAS',
        subtitle: 'Elige modo y duración (gana la mayoría)',
        secLeft: 's para empezar',
        votesLabel: 'Votos',
        winnerChosen: 'Regla elegida:',
      },
      customLobby: {
        roundTimeLabel: 'Duración (seg)',
        secondsUnit: 's',
        ruleLabel: 'Regla de victoria',
        addBot: '+ Añadir Bot',
        removeBot: 'Quitar Bot',
        botTag: 'BOT',
        moveToBlue: 'A Azules',
        moveToRed: 'A Rojos',
        splitTeamsHint: 'Asigna amigos y bots entre Azules y Rojos',
      },
      startWithBots: 'Empezar con bots',
      waitingRealPlayers: 'Esperando jugadores reales...',
      inviteFriendsBtn: '+ INVITAR A SALA',
      inviteModalTitle: 'INVITAR AMIGOS A LA SALA',
      inviteEmptySlotBtn: '+ Invitar amigo',
      inviteNoFriends: 'Aún no tienes amigos. ¡Agrégalos desde el menú principal!',
      inviteSendBtn: 'Invitar',
      inviteSentBtn: '¡Invitación enviada!',
      inviteLoadingFriends: 'Cargando amigos...',
    },
    tutorial: {
      button: '🎓 TUTORIAL',
      promptTitle: '¡Bienvenido a FAT RUSH!',
      promptDesc: '¡Completa el tutorial de 2 etapas por el menú y la arena 3D para ganar +300 monedas iniciales!',
      promptStart: '🎓 HACER TUTORIAL',
      promptSkip: 'Omitir',
      stage1Badge: 'ETAPA 1 · GUÍA DEL MENÚ',
      nextBtn: 'Siguiente',
      practiceBtn: '¡A la arena 3D!',
      skipBtn: 'Omitir tutorial',
      exitTutorialBtn: 'Salir de práctica',
      stage1Steps: [
        {
          targetId: 'modes',
          title: 'Modos de Juego y Online',
          desc: 'Elige Modo Clásico, Desafío Especial diario o batallas por equipos 1v1–4v4 en plataformas paralelas.',
        },
        {
          targetId: 'characters',
          title: 'Casillero, Habilidades y Mascotas',
          desc: 'Cambia de luchador y skin (¡los aspectos élite activan su habilidad [F]!) y equipa mascotas, sombreros, alas, rastros y gestos.',
        },
        {
          targetId: 'shop',
          title: 'Tienda, Potenciadores y Códigos',
          desc: 'Compra skins, mapas, rastros y potenciadores. ¡Canjea códigos promocionales en la Tienda o Ajustes!',
        },
        {
          targetId: 'wheel',
          title: 'Ruleta y Calendario Diario',
          desc: 'Gira la Ruleta gratis cada 24h y reclama recompensas de 7 días (¡incluye una mascota especial!).',
        },
        {
          targetId: 'quests',
          title: 'Misiones y Logros',
          desc: 'Completa 3 misiones diarias y desafíos especiales para ganar monedas y cosméticos exclusivos.',
        },
        {
          targetId: 'friends',
          title: 'Clanes, Amigos y Récords',
          desc: 'Agrega amigos por apodo, únete a un clan con etiqueta y sube en la tabla de récords.',
        },
      ],
      stage2Badge: 'ETAPA 2 · ARENA DE PRÁCTICA',
      stage2Steps: {
        1: {
          title: 'Paso 1/5: Moverse, Saltar y Impulso',
          desc: 'Muévete (WASD), Salta (Espacio) y haz Impulso (Shift). En Modo Clásico, saltar cuesta -1.5 kg y esprintar -2 kg/s.',
          checks: { move: 'Moverse (WASD)', jump: 'Saltar (Espacio)', dash: 'Impulso (Shift)' },
        },
        2: {
          title: 'Paso 2/5: ¡Gana Peso!',
          desc: 'Come 4 comidas rápidas en la arena. Recuerda: ¡bajar a 40 kg o menos significa derrota inmediata!',
        },
        3: {
          title: 'Paso 3/5: Veneno Vegetal (hasta ×2.5) y Limpieza',
          desc: 'Recibe 2 sandías de práctica (8 → 11 kg, hasta ×2.5). 2 comidas rápidas reinician la cadena; Mega-Cola o la 3.ª limpia el veneno.',
        },
        4: {
          title: 'Paso 4/5: ¡Esquiva la Onda de Choque!',
          desc: 'Se expande una onda de energía — ¡sáltala (Espacio) O crúzala con Impulso (Shift)!',
        },
        5: {
          title: 'Paso 5/5: Jefe y Bombas Burger',
          desc: 'Recoge Bombas Burger y acércate al Jefe (3 HP) para dañarlo. ¡Luego recoge el Cofre del Jefe!',
        },
      },
      completeTitle: '¡TUTORIAL COMPLETADO!',
      completeDesc: '¡Dominas todas las mecánicas de la arena y estás listo para competir!',
      completeReward: 'RECOMPENSA: +300 MONEDAS',
      completeAlreadyClaimed: 'Ya reclamaste las +300 monedas antes — ¡buena práctica!',
      completeReturnBtn: 'Volver al menú',
    },
  },
  uk: ukDict,
  de: deDict,
  pl: plDict,
  fr: frDict,
  pt: ptDict,
  ja: jaDict,
  ko: koDict,
};
