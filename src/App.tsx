import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Crown, Trophy } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { AuthModal } from './components/AuthModal';
import { CasesModal } from './components/CasesModal';
import { CharacterIndexModal } from './components/CharacterIndexModal';
import { CharacterShopModal } from './components/CharacterShopModal';
import { ClansModal } from './components/ClansModal';
import { FriendsModal } from './components/FriendsModal';
import { GameHUD } from './components/GameHUD';
import { LoginCalendarModal } from './components/LoginCalendarModal';
import {
  LeaderboardModal,
  PauseModal,
  QuestsAchievementsModal,
  ResultModal,
  SettingsModal,
} from './components/MetaModals';
import { MobileControls } from './components/MobileControls';
import {
  OnlineFormatModal,
  OnlineFriendLobby,
  OnlineMatchOverlay,
  OnlineResultsModal,
} from './components/OnlineModals';
import { PartyInviteModal } from './components/PartyInviteModal';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { PromoCodeModal } from './components/PromoCodeModal';
import { SplashScreen } from './components/SplashScreen';
import { TitleLobby } from './components/TitleLobby';
import {
  TutorialCompleteModal,
  TutorialHudGuide,
  TutorialPromptModal,
  TutorialSpotlightOverlay,
} from './components/TutorialOverlay';
import { WheelModal } from './components/WheelModal';
import { AudioEngine } from './game/Audio';
import { ACHIEVEMENTS, DEFAULT_KEYBINDINGS, GAME_CONSTANTS, SKINS } from './game/data';
import {
  clearRtdbPresence,
  createEmptyLivePresenceCounts,
  deleteUserAccount,
  dismissLobbyInvite,
  heartbeatPresence,
  logoutCloudSession,
  readLocalDeviceLock,
  resetCloudAccountProgress,
  sendFriendRequest,
  sendLobbyInvite,
  subscribeClanInvites,
  subscribeIncomingFriendRequests,
  subscribeLobbyInvites,
  subscribeRtdbPresenceCounts,
  subscribeUnreadDirectMessages,
  syncProfileToCloud,
  syncRtdbPresence,
  tryAutoLoginCloudAccount,
  updatePlayerStatusMotto,
} from './game/FirebaseService';
import { GameEngine } from './game/GameEngine';
import {
  FirestorePlayerLiveState,
  FirestoreRoomDoc,
  RoomPlayerProfileInput,
  addBotInFirestoreRoom,
  advanceRoomPhaseInFirestore,
  assignTeamInFirestoreRoom,
  buildOnlineRoomSnapshot,
  createFirestoreRoom,
  findEarlierOnlineRoomAndMigrate,
  findOrCreateOnlineFirestoreRoom,
  finishMatchInFirestoreRoom,
  generatePlayerId,
  joinFirestoreRoom,
  kickPlayerFromFirestoreRoom,
  leaveFirestoreRoom,
  rematchInFirestoreRoom,
  removeBotInFirestoreRoom,
  sendChatInFirestoreRoom,
  setReadyInFirestoreRoom,
  startMatchInFirestoreRoom,
  submitVoteInFirestoreRoom,
  subscribeFirestoreRoom,
  syncHostPlayersArrayInFirestoreRoom,
  syncPlayerStateInFirestoreRoom,
  triggerAnimEmoteInFirestoreRoom,
  triggerTextEmoteInFirestoreRoom,
  updatePlayerInFirestoreRoom,
  updateSettingsInFirestoreRoom,
} from './game/FirestoreRooms';
import { TRANSLATIONS } from './game/i18n';
import {
  buyEmoteInSave,
  buyMapInSave,
  buyPetInSave,
  buySkinInSave,
  buyTrailInSave,
  claimCharacterIndexRewardInSave,
  claimLoginCalendarInSave,
  claimMasterIndexPetInSave,
  evaluateOnlineMatchEnd,
  formatNicknameWithTag,
  getNormalizedCalendarState,
  getTeamTargetWeight,
  isOnlineFormatAllowed,
  spinWheelInSave,
  toggleEquipCosmeticInSave,
} from './game/rules';
import {
  claimDailyQuestInSave,
  claimSpecialChallengeInSave,
  completeTutorialInSave,
  createDefaultSave,
  readStoredLanguage,
  refreshSpecialChallengeIfReady,
  SaveSystem,
  writeStoredLanguage,
} from './game/SaveSystem';
import {
  CharacterId,
  ClanInviteItem,
  CloudUserProfile,
  ComicPopup,
  CosmeticId,
  DefeatAnimId,
  EmoteAnimId,
  FriendRequestItem,
  GameMode,
  GameState,
  HudSnapshot,
  KeyAction,
  Language,
  LeaguePromotionInfo,
  LivePresenceCounts,
  LobbyInviteItem,
  MapId,
  MatchDurationSec,
  OnlineGameMode,
  OnlineMatchResults,
  OnlineRoomSnapshot,
  PartyInviteItem,
  PartyState,
  PetId,
  ProjectedBossTag,
  ProjectedMainLobbyTag,
  ProjectedPlayerTag,
  RtdbPresenceMode,
  RtdbPresenceSubMode,
  RunSummary,
  SaveData,
  TeamFormat,
  TeamId,
  TeamMatchRule,
  TrailId,
  VictoryAnimId,
} from './game/types';

type ActiveModal =
  | null
  | 'online'
  | 'characters'
  | 'shop'
  | 'cases'
  | 'index'
  | 'maps'
  | 'quests'
  | 'leaderboard'
  | 'friends'
  | 'clans'
  | 'calendar'
  | 'settings'
  | 'wheel'
  | 'promo';

const INITIAL_HUD: HudSnapshot = {
  weight: GAME_CONSTANTS.START_WEIGHT,
  maxWeight: GAME_CONSTANTS.START_WEIGHT,
  targetWeight: GAME_CONSTANTS.TARGET_WEIGHT,
  score: 0,
  combo: 0,
  comboTimer: 0,
  timeRemaining: 0,
  elapsedTime: 0,
  dashCooldownRatio: 1,
  activePowerUps: {},
  bossWarning: null,
  bossTimer: GAME_CONSTANTS.BOSS_FIRST_INTERVAL,
  platformScale: 1,
  windVector: { x: 0, z: 0 },
  quipText: null,
  quipMood: 'happy',
  quipCharacterId: 'yura',
  quipSeq: 0,
  activeDebuff: null,
  debuffAlert: null,
  sahurnyaShield: null,
  specialChallengeStatus: null,
  runBoosters: { coinMult20: false, startWeight15: false },
  activeMapEvent: null,
  ghostSpookSec: 0,
  caramelSlowActive: false,
  poisonChain: 0,
  nextPoisonDamage: GAME_CONSTANTS.VEGGIE_POISON_BASE_DAMAGE,
  cleanseStreak: 0,
  cleanseTarget: GAME_CONSTANTS.CLEANSE_STREAK_TARGET,
  rimCollapseWarningSec: 0,
  rimCollapsedTier: 0,
  bossActive: false,
  bossHp: 0,
  bossMaxHp: GAME_CONSTANTS.BOSS_MAX_HP,
  carryingBomb: false,
  skinAbility: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => SaveSystem.load());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [gameState, setGameState] = useState<GameState>('title');
  const gameStateRef = useRef<GameState>('title');
  gameStateRef.current = gameState;

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const activeModalRef = useRef<ActiveModal>(null);
  activeModalRef.current = activeModal;

  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [previewTrailId, setPreviewTrailId] = useState<TrailId | null>(null);
  const [previewPetId, setPreviewPetId] = useState<PetId | null>(null);
  const [previewWalkMode, setPreviewWalkMode] = useState<boolean>(false);
  const [previewEndAnimId, setPreviewEndAnimId] = useState<VictoryAnimId | DefeatAnimId | null>(
    null,
  );
  const [shopCharFilter, setShopCharFilter] = useState<CharacterId | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [popups, setPopups] = useState<ComicPopup[]>([]);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const emoteCooldownUntilRef = useRef<number>(0);
  const [emoteCooldownLeft, setEmoteCooldownLeft] = useState<number>(0);

  // Online multiplayer state (Firebase Firestore `rooms` + optional party socket)
  const socketRef = useRef<Socket | null>(null);
  const firestorePlayerIdRef = useRef<string>(generatePlayerId());
  const onlineSessionRef = useRef<{ code: string; playerId: string; playerToken: string } | null>(null);
  const roomUnsubRef = useRef<(() => void) | null>(null);
  const firestoreRoomDocRef = useRef<FirestoreRoomDoc | null>(null);
  const prevRoomPhaseRef = useRef<FirestoreRoomDoc['phase'] | null>(null);
  const finishingMatchRef = useRef<boolean>(false);
  const finishEligibleSinceRef = useRef<number | null>(null);
  const lastHostPlayersSyncRef = useRef<number>(0);
  const prevCountdownRef = useRef<number>(0);
  const prevPlayerCountRef = useRef<number>(0);
  const rewardedMatchKeyRef = useRef<string | null>(null);
  const seenChatIdsRef = useRef<Set<string>>(new Set());

  const [inviteRoomCode, setInviteRoomCode] = useState<string>('');
  const [firestoreConnected, setFirestoreConnected] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineStartError, setOnlineStartError] = useState<string | null>(null);
  const [onlineLoading, setOnlineLoading] = useState(false);

  // Safety guard so onlineLoading can never stay permanently stuck
  useEffect(() => {
    if (!onlineLoading) return;
    const t = window.setTimeout(() => {
      setOnlineLoading(false);
    }, 15_000);
    return () => window.clearTimeout(t);
  }, [onlineLoading]);
  const [onlineSelfId, setOnlineSelfId] = useState<string>('');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const onlineRoomRef = useRef<OnlineRoomSnapshot | null>(null);
  onlineRoomRef.current = onlineRoom;
  const [onlineTags, setOnlineTags] = useState<ProjectedPlayerTag[]>([]);
  const [mainLobbyTag, setMainLobbyTag] = useState<ProjectedMainLobbyTag | null>(null);
  const [bossTag, setBossTag] = useState<ProjectedBossTag | null>(null);
  const [onlineResults, setOnlineResults] = useState<OnlineMatchResults | null>(null);
  const [onlineTrophySummary, setOnlineTrophySummary] = useState<{
    trophyDelta: number;
    mvpBonus: number;
    bronzeProtected: boolean;
    promotions: LeaguePromotionInfo[];
    rankedEligible: boolean;
  } | null>(null);
  const [profileTarget, setProfileTarget] = useState<{
    nickname: string;
    isBot?: boolean;
    botFallback?: {
      characterId: CharacterId;
      skinId: string;
      trophies?: number;
      bestWeight?: number;
    } | null;
  } | null>(null);
  const [chatPeerNickname, setChatPeerNickname] = useState<string | null>(null);
  const [livePresence, setLivePresence] = useState<LivePresenceCounts>(() => ({
    ...createEmptyLivePresenceCounts(),
    totalOnline: 1,
  }));
  const [pendingSearchTarget, setPendingSearchTarget] = useState<{
    mode: 'ranked' | 'online';
    subMode: TeamFormat;
  } | null>(null);
  const [unreadDmState, setUnreadDmState] = useState<{
    total: number;
    bySender: Record<string, number>;
  }>({ total: 0, bySender: {} });
  const [party, setParty] = useState<PartyState | null>(null);
  const partyRef = useRef<PartyState | null>(null);
  partyRef.current = party;
  const [incomingPartyInvite, setIncomingPartyInvite] = useState<PartyInviteItem | null>(null);
  const mutedPartyInvitersRef = useRef<Map<string, number>>(new Map());
  const [partyMuteToast, setPartyMuteToast] = useState<string | null>(null);
  const partyMuteToastTimerRef = useRef<number | null>(null);

  // Cloud auth, presence, friends & invites + Startup Splash
  const isAutostartRef = useRef<boolean>(
    new URLSearchParams(window.location.search).get('autostart') === '1',
  );
  const [showSplash, setShowSplash] = useState<boolean>(() => !isAutostartRef.current);
  const [authBooting, setAuthBooting] = useState<boolean>(() => !isAutostartRef.current);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfile | null>(null);
  const cloudProfileRef = useRef<CloudUserProfile | null>(null);
  cloudProfileRef.current = cloudProfile;
  const [lockedNickname, setLockedNickname] = useState<string | null>(null);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<FriendRequestItem[]>([]);
  const [lobbyInvites, setLobbyInvites] = useState<LobbyInviteItem[]>([]);
  const [clanInvites, setClanInvites] = useState<ClanInviteItem[]>([]);
  const skipNextCloudSyncRef = useRef<boolean>(false);
  const [tutorialPromptOpen, setTutorialPromptOpen] = useState<boolean>(false);
  const [tutorialStage1Step, setTutorialStage1Step] = useState<number | null>(null);
  const [tutorialCoinsAwarded, setTutorialCoinsAwarded] = useState<number | null>(null);
  const tutorialRewardProcessedRef = useRef<boolean>(false);
  const [resetAnimState, setResetAnimState] = useState<{
    active: boolean;
    displayCoins: number;
  } | null>(null);
  const resetAnimCleanupRef = useRef<(() => void) | null>(null);
  const [deleteFarewellActive, setDeleteFarewellActive] = useState(false);
  const [lobbyOnlineSelected, setLobbyOnlineSelected] = useState(false);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      SaveSystem.save(next);
      return next;
    });
  }, []);

  const buildLocalPlayerProfile = useCallback(
    (nickOverride?: string): RoomPlayerProfileInput => {
      const cur = saveRef.current;
      const resolvedNick = (
        nickOverride ??
        (cur.nickname || cloudProfileRef.current?.nickname || 'Player')
      )
        .trim()
        .slice(0, 16);
      return {
        playerId: firestorePlayerIdRef.current,
        nickname: resolvedNick.length >= 2 ? resolvedNick : 'Player',
        clanTag: cur.clanTag ?? null,
        trophies: cur.trophies ?? 0,
        characterId: cur.selectedCharacter,
        skinId: cur.selectedSkins[cur.selectedCharacter],
        trailId: cur.selectedTrail,
        cosmetics: cur.equippedCosmetics,
        petId: cur.selectedPet ?? null,
        victoryAnim: cur.selectedVictoryAnim,
        defeatAnim: cur.selectedDefeatAnim,
        passiveUnlocked: (cur.unlockedPassives ?? []).includes(cur.selectedCharacter),
      };
    },
    [],
  );

  const detachFirestoreRoom = useCallback(() => {
    if (roomUnsubRef.current) {
      roomUnsubRef.current();
      roomUnsubRef.current = null;
    }
    firestoreRoomDocRef.current = null;
    prevRoomPhaseRef.current = null;
    finishingMatchRef.current = false;
  }, []);

  const attachToFirestoreRoom = useCallback(
    (code: string, playerId: string, initialSnapshot: OnlineRoomSnapshot) => {
      detachFirestoreRoom();
      const upperCode = code.toUpperCase();
      onlineSessionRef.current = { code: upperCode, playerId, playerToken: playerId };
      firestoreRoomDocRef.current = null;
      prevRoomPhaseRef.current = initialSnapshot.phase;
      prevPlayerCountRef.current = initialSnapshot.players.length;
      rewardedMatchKeyRef.current = null;
      finishingMatchRef.current = false;
      finishEligibleSinceRef.current = null;
      seenChatIdsRef.current = new Set(initialSnapshot.chat.map((m) => m.id));

      setOnlineSelfId(playerId);
      setOnlineRoom(initialSnapshot);
      setOnlineResults(null);
      setOnlineStartError(null);
      setOnlineError(null);
      setActiveModal(null);

      engineRef.current?.enterOnlineLobby(playerId, initialSnapshot);
      if (initialSnapshot.phase !== 'lobby') {
        engineRef.current?.syncOnlineRoomSnapshot(initialSnapshot);
      }

      roomUnsubRef.current = subscribeFirestoreRoom(
        upperCode,
        ({ doc: nextDoc, snapshot }) => {
          firestoreRoomDocRef.current = nextDoc;

          const stillInRoom = (nextDoc.players ?? []).some((p) => p.id === playerId);
          if (!stillInRoom) {
            detachFirestoreRoom();
            onlineSessionRef.current = null;
            setOnlineRoom(null);
            setOnlineResults(null);
            engineRef.current?.leaveOnline();
            setOnlineError('KICKED');
            setActiveModal('online');
            return;
          }

          const prevPhase = prevRoomPhaseRef.current;
          prevRoomPhaseRef.current = nextDoc.phase;

          if (
            snapshot.phase === 'countdown' &&
            snapshot.countdown > 0 &&
            snapshot.countdown !== prevCountdownRef.current
          ) {
            AudioEngine.playCountdown(false);
          }
          prevCountdownRef.current = snapshot.countdown;

          if (snapshot.phase === 'playing' && prevPhase !== 'playing') {
            rewardedMatchKeyRef.current = null;
            finishingMatchRef.current = false;
            setOnlineResults(null);
            setOnlineTrophySummary(null);
            AudioEngine.playCountdown(true);
          }

          if (snapshot.phase === 'lobby') {
            if (prevPhase !== 'lobby') {
              rewardedMatchKeyRef.current = null;
              finishingMatchRef.current = false;
              setOnlineResults(null);
              setOnlineTrophySummary(null);
            }
            if (snapshot.players.length > prevPlayerCountRef.current) {
              AudioEngine.playJoin();
            }
          }
          prevPlayerCountRef.current = snapshot.players.length;

          setOnlineStartError(null);
          setOnlineRoom(snapshot);

          let newExternalChatSenderId: string | null = null;
          for (const m of snapshot.chat) {
            if (!seenChatIdsRef.current.has(m.id)) {
              seenChatIdsRef.current.add(m.id);
              if (m.senderId !== playerId) {
                newExternalChatSenderId = m.senderId;
              }
            }
          }
          if (newExternalChatSenderId) {
            engineRef.current?.triggerChatReaction(newExternalChatSenderId);
          }

          if (nextDoc.phase === 'results' && nextDoc.results) {
            const results = nextDoc.results;
            setOnlineResults(results);
            const myRow = results.standings.find((s) => s.id === playerId);
            const won = results.winnerTeam
              ? myRow?.team === results.winnerTeam
              : results.winnerId === playerId;
            const isDraw = results.winnerId === null && results.winnerTeam === null;
            const isMvp =
              (Boolean(results.mvpId) && results.mvpId === playerId) || Boolean(myRow?.isMvp);
            const humanCount = (nextDoc.players ?? []).filter(
              (p) => !p.spectator && !p.isBot,
            ).length;
            const rankedEligible = Boolean(results.rankedEligible) && humanCount >= 2;

            const matchKey = `${nextDoc.code}:${nextDoc.matchStartedAt ?? nextDoc.updatedAt ?? '0'}`;
            if (rewardedMatchKeyRef.current !== matchKey && myRow) {
              rewardedMatchKeyRef.current = matchKey;
              const matchRes = SaveSystem.recordOnlineMatch(saveRef.current, {
                won,
                rankedEligible,
                isMvp,
                isDraw,
                characterId: myRow.characterId,
                maxWeight: myRow.maxWeight,
                coinsEarned: myRow.coinsEarned,
                mapId: nextDoc.mapId,
                survivalTime: snapshot.elapsedTime,
              });
              setSave(matchRes.save);
              SaveSystem.save(matchRes.save);
              setOnlineTrophySummary({
                trophyDelta: matchRes.trophyDelta,
                mvpBonus: matchRes.mvpBonus,
                bronzeProtected: matchRes.bronzeProtected,
                promotions: matchRes.promotions,
                rankedEligible,
              });

              if (matchRes.promotions.length > 0) {
                AudioEngine.playLeaguePromotion();
              } else if (rankedEligible && matchRes.trophyDelta > 0) {
                AudioEngine.playTrophyGain();
              } else if (rankedEligible && matchRes.trophyDelta < 0) {
                AudioEngine.playTrophyLoss();
              }

              const activeCloudNick = cloudProfileRef.current?.nickname;
              if (activeCloudNick) {
                void syncProfileToCloud(
                  activeCloudNick,
                  matchRes.save,
                  'in_lobby',
                  nextDoc.code,
                );
              }
            }

            const st = gameStateRef.current;
            if (st !== 'online_podium' && st !== 'online_results') {
              if (engineRef.current) {
                engineRef.current.enterOnlinePodium(results);
              } else {
                if (won) AudioEngine.playVictory();
                else AudioEngine.playDefeat();
              }
            }
          }

          engineRef.current?.syncOnlineRoomSnapshot(snapshot);

          if (nextDoc.phase === 'playing') {
            const selfLive = engineRef.current?.getLocalOnlineLiveState();
            const botStates = engineRef.current?.getHostOnlineBotStates();
            const extraStates: Record<string, FirestorePlayerLiveState> = {};
            if (selfLive) extraStates[playerId] = selfLive;
            if (botStates) Object.assign(extraStates, botStates);
            const { shouldFinish } = evaluateOnlineMatchEnd(nextDoc, Date.now(), extraStates);
            if (shouldFinish) {
              if (!finishEligibleSinceRef.current) finishEligibleSinceRef.current = Date.now();
              if (nextDoc.hostId === playerId && !finishingMatchRef.current) {
                finishingMatchRef.current = true;
                void finishMatchInFirestoreRoom(nextDoc.code, nextDoc, extraStates).finally(() => {
                  if (firestoreRoomDocRef.current?.phase === 'playing') {
                    finishingMatchRef.current = false;
                  }
                });
              }
            } else {
              finishEligibleSinceRef.current = null;
            }
          } else {
            finishEligibleSinceRef.current = null;
          }
        },
        () => {
          detachFirestoreRoom();
          onlineSessionRef.current = null;
          setOnlineRoom(null);
          setOnlineResults(null);
          engineRef.current?.leaveOnline();
          setOnlineError('ROOM_NOT_FOUND');
          setActiveModal('online');
        },
        () => {
          setOnlineError('CONNECTION_FAILED');
        },
        initialSnapshot.matchType === 'ranked',
      );
    },
    [detachFirestoreRoom],
  );

  const handleLeaveFirestoreRoom = useCallback(() => {
    const sess = onlineSessionRef.current;
    detachFirestoreRoom();
    onlineSessionRef.current = null;
    setOnlineRoom(null);
    setOnlineResults(null);
    engineRef.current?.leaveOnline();
    if (sess) {
      void leaveFirestoreRoom(sess.code, sess.playerId);
    }
  }, [detachFirestoreRoom]);

  // Lazy socket connection used only for optional Friend Party invites
  const ensureSocket = useCallback((): Socket => {
    if (socketRef.current) {
      if (!socketRef.current.connected) socketRef.current.connect();
      return socketRef.current;
    }

    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 800,
    });

    socket.on('connect', () => {
      const curSave = saveRef.current;
      const nick = curSave.nickname || cloudProfileRef.current?.nickname || '';
      if (nick.trim().length >= 2) {
        const modeLabel = onlineRoomRef.current?.teamFormat
          ? `${onlineRoomRef.current.teamFormat.toUpperCase()} · ${TRANSLATIONS[curSave.language].online.onlineHubTitle}`
          : TRANSLATIONS[curSave.language].online.party.defaultModeLabel;
        socket.emit(
          'identity:register',
          {
            nickname: nick,
            characterId: curSave.selectedCharacter,
            skinId: curSave.selectedSkins[curSave.selectedCharacter],
            clanTag: curSave.clanTag ?? null,
            trophies: curSave.trophies ?? 0,
            modeLabel,
          },
          (regRes: { ok?: boolean; party?: PartyState | null }) => {
            if (regRes?.party !== undefined) setParty(regRes.party ?? null);
          },
        );
      }
    });

    socket.on('party:state', (nextParty: PartyState | null) => {
      setParty(nextParty ?? null);
    });

    socket.on('party:invite', (invite: PartyInviteItem) => {
      const key = (invite.fromNicknameLower || invite.fromNickname || '').trim().toLowerCase();
      const mutedUntil = key ? (mutedPartyInvitersRef.current.get(key) ?? 0) : 0;
      if (mutedUntil > Date.now()) {
        return;
      }
      if (key && mutedUntil > 0) {
        mutedPartyInvitersRef.current.delete(key);
      }
      setIncomingPartyInvite(invite);
    });

    socketRef.current = socket;
    return socket;
  }, []);

  // Track browser online status for Firestore room connectivity badge
  useEffect(() => {
    const onOnline = () => setFirestoreConnected(true);
    const onOffline = () => setFirestoreConnected(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Host-driven Firestore phase transitions (voting -> countdown -> playing -> results) & 1s roster mirror
  useEffect(() => {
    const phase = onlineRoom?.phase;
    if (!onlineRoom || !phase || (phase !== 'voting' && phase !== 'countdown' && phase !== 'playing')) {
      return;
    }

    const id = window.setInterval(() => {
      const docSnap = firestoreRoomDocRef.current;
      if (!docSnap) return;

      const nowMs = Date.now();
      const freshSnap = buildOnlineRoomSnapshot(docSnap, nowMs);

      if (docSnap.phase === 'voting' || docSnap.phase === 'countdown') {
        setOnlineRoom(freshSnap);
        if (
          freshSnap.phase === 'countdown' &&
          freshSnap.countdown > 0 &&
          freshSnap.countdown !== prevCountdownRef.current
        ) {
          prevCountdownRef.current = freshSnap.countdown;
          AudioEngine.playCountdown(false);
        }
        if (docSnap.hostId === onlineSelfId) {
          const votingDone =
            docSnap.phase === 'voting' &&
            Boolean(freshSnap.voting && freshSnap.voting.remainingSec <= 0);
          const countdownDone = docSnap.phase === 'countdown' && freshSnap.countdown <= 0;
          if (votingDone || countdownDone) {
            void advanceRoomPhaseInFirestore(docSnap.code, onlineSelfId);
          }
        }
        return;
      }

      if (docSnap.phase === 'playing') {
        setOnlineRoom((prev) =>
          prev
            ? {
                ...prev,
                timeRemaining: freshSnap.timeRemaining,
                elapsedTime: freshSnap.elapsedTime,
              }
            : prev,
        );

        const selfLive = engineRef.current?.getLocalOnlineLiveState();
        const botStates = engineRef.current?.getHostOnlineBotStates();
        const extraStates: Record<string, FirestorePlayerLiveState> = {};
        if (selfLive) extraStates[onlineSelfId] = selfLive;
        if (botStates) Object.assign(extraStates, botStates);

        const { shouldFinish, mergedPlayers } = evaluateOnlineMatchEnd(
          docSnap,
          nowMs,
          extraStates,
        );

        if (docSnap.hostId === onlineSelfId && nowMs - lastHostPlayersSyncRef.current >= 2500) {
          lastHostPlayersSyncRef.current = nowMs;
          void syncHostPlayersArrayInFirestoreRoom(docSnap.code, mergedPlayers);
        }

        if (shouldFinish) {
          if (!finishEligibleSinceRef.current) finishEligibleSinceRef.current = nowMs;
          const isHost = docSnap.hostId === onlineSelfId;
          const nonHostFallbackReady = !isHost && nowMs - finishEligibleSinceRef.current >= 400;
          if ((isHost || nonHostFallbackReady) && !finishingMatchRef.current) {
            finishingMatchRef.current = true;
            void finishMatchInFirestoreRoom(docSnap.code, docSnap, extraStates).finally(() => {
              if (firestoreRoomDocRef.current?.phase === 'playing') {
                finishingMatchRef.current = false;
              }
            });
          }
        } else {
          finishEligibleSinceRef.current = null;
        }
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [onlineRoom?.code, onlineRoom?.phase, onlineSelfId]);

  // Every 1.5s while alone in an open online/ranked queue room, merge into an earlier open room if one appeared
  const onlineHumanCount = (onlineRoom?.players ?? []).filter(
    (p) => !p.isBot && !p.spectator,
  ).length;
  useEffect(() => {
    if (
      gameState !== 'online_lobby' ||
      !onlineRoom ||
      onlineRoom.phase !== 'lobby' ||
      (onlineRoom.matchType !== 'online' && onlineRoom.matchType !== 'ranked') ||
      !onlineSelfId ||
      onlineHumanCount > 1
    ) {
      return;
    }

    let cancelled = false;
    let inFlight = false;
    const pollId = window.setInterval(() => {
      if (cancelled || inFlight) return;
      const docSnap = firestoreRoomDocRef.current;
      if (
        !docSnap ||
        docSnap.phase !== 'lobby' ||
        (docSnap.matchType !== 'online' && docSnap.matchType !== 'ranked') ||
        (docSnap.players ?? []).filter((p) => !p.isBot && !p.spectator).length > 1
      ) {
        return;
      }

      inFlight = true;
      void findEarlierOnlineRoomAndMigrate({
        currentCode: docSnap.code,
        currentCreatedAt: docSnap.createdAt ?? Date.now(),
        format: docSnap.format,
        ranked: docSnap.matchType === 'ranked',
        player: {
          ...buildLocalPlayerProfile(),
          playerId: onlineSelfId,
        },
      })
        .then((res) => {
          if (!cancelled && res.migrated && res.code && res.playerId && res.snapshot) {
            attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
          }
        })
        .finally(() => {
          inFlight = false;
        });
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [
    attachToFirestoreRoom,
    buildLocalPlayerProfile,
    gameState,
    onlineHumanCount,
    onlineRoom,
    onlineSelfId,
  ]);

  // Global first-gesture audio unlock & lobby music kickoff
  useEffect(() => {
    return AudioEngine.bindGlobalUnlock();
  }, []);

  // Ensure lobby music starts cleanly once splash is dismissed and player is in lobby
  useEffect(() => {
    if (showSplash) return;
    if (gameState === 'title' && document.body.dataset.state !== 'title') return;
    if (gameState === 'title' || gameState === 'online_lobby') {
      AudioEngine.unlock();
      AudioEngine.startMusic('lobby');
    }
  }, [showSplash, gameState]);

  // Leave Firestore room cleanly if tab/window closes
  useEffect(() => {
    const onUnload = () => {
      const sess = onlineSessionRef.current;
      if (sess) {
        void leaveFirestoreRoom(sess.code, sess.playerId);
      }
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      detachFirestoreRoom();
    };
  }, [detachFirestoreRoom]);

  // Initialize Three.js GameEngine once
  useEffect(() => {
    document.body.dataset.state = 'title';
    const mount = canvasMountRef.current;
    if (!mount) return;

    AudioEngine.updateSettings(saveRef.current.audio);

    const engine = new GameEngine(mount, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPopupsUpdate: (nextPopups) => setPopups(nextPopups),
      onStateChange: (nextState) => setGameState(nextState),
      onOnlineTagsUpdate: (tags) => setOnlineTags(tags),
      onMainLobbyTagUpdate: (tag) => setMainLobbyTag(tag),
      onLobbyPlayerSelect: (info) => {
        AudioEngine.playClick();
        if (info.isSelf) {
          const nick = cloudProfileRef.current?.nickname || saveRef.current.nickname;
          if (nick && nick.trim().length >= 2) {
            setProfileTarget({ nickname: nick });
          }
          return;
        }
        const roomP = onlineRoomRef.current?.players.find((p) => p.id === info.id);
        setProfileTarget({
          nickname: info.nickname,
          isBot: info.isBot,
          botFallback: roomP
            ? {
                characterId: roomP.characterId,
                skinId: roomP.skinId,
                trophies: roomP.trophies,
                bestWeight: roomP.maxWeight,
              }
            : null,
        });
      },
      onBossTagUpdate: (tag) => setBossTag(tag),
      onOnlineStateSync: (selfState, botStates) => {
        const sess = onlineSessionRef.current;
        if (!sess) return;
        const botsForHost =
          firestoreRoomDocRef.current?.hostId === sess.playerId ? botStates : undefined;
        void syncPlayerStateInFirestoreRoom(sess.code, sess.playerId, selfState, botsForHost);
      },
      onOnlinePlayerEliminated: (selfState, botStates) => {
        const sess = onlineSessionRef.current;
        if (!sess) return;
        const currentDoc = firestoreRoomDocRef.current;
        const botsForHost = currentDoc?.hostId === sess.playerId ? botStates : undefined;
        const extraStates: Record<string, FirestorePlayerLiveState> = {
          [sess.playerId]: selfState,
          ...(botsForHost ?? {}),
        };
        void (async () => {
          await syncPlayerStateInFirestoreRoom(sess.code, sess.playerId, selfState, botsForHost);
          const latestDoc = firestoreRoomDocRef.current;
          if (!latestDoc || latestDoc.phase !== 'playing') return;
          const { shouldFinish } = evaluateOnlineMatchEnd(latestDoc, Date.now(), extraStates);
          if (shouldFinish && !finishingMatchRef.current) {
            finishingMatchRef.current = true;
            try {
              await finishMatchInFirestoreRoom(latestDoc.code, latestDoc, extraStates);
            } finally {
              if (firestoreRoomDocRef.current?.phase === 'playing') {
                finishingMatchRef.current = false;
              }
            }
          }
        })();
      },
      onRunEnd: (summary, runStats) => {
        const current = saveRef.current;
        const {
          save: updatedSave,
          isNewRecord,
          coinBreakdown,
          winStreak,
        } = SaveSystem.recordRun(current, {
          characterId: summary.characterId,
          skinId: summary.skinId,
          mapId: summary.mapId,
          mode: summary.mode,
          victory: summary.victory,
          score: summary.score,
          maxWeight: summary.maxWeight,
          survivalTime: summary.survivalTime,
          ...runStats,
        });
        setSave(updatedSave);
        engineRef.current?.setSoloVictoryOutcome(summary.victory);
        setRunSummary({
          ...summary,
          isNewRecord,
          coinsEarned: coinBreakdown.totalCoins,
          coinBreakdown,
          winStreak,
        });
      },
    });

    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (params.get('autostart') === '1') {
      engine.startGame();
    } else if (roomParam && roomParam.trim().length >= 4) {
      const code = roomParam.trim().toUpperCase();
      setInviteRoomCode(code);
      if (saveRef.current.nickname.trim().length >= 2) {
        void (async () => {
          const res = await joinFirestoreRoom({
            code,
            player: buildLocalPlayerProfile(saveRef.current.nickname),
          });
          if (res.ok && res.code && res.playerId && res.snapshot) {
            attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
          } else {
            setOnlineError(res.error || 'ROOM_NOT_FOUND');
            setActiveModal('online');
          }
        })();
      } else {
        setActiveModal('online');
      }
    }

    return () => {
      AudioEngine.stopMusic();
      detachFirestoreRoom();
      socketRef.current?.disconnect();
      socketRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, [attachToFirestoreRoom, buildLocalPlayerProfile, detachFirestoreRoom]);

  // Auto-login cloud account on boot
  useEffect(() => {
    if (isAutostartRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await tryAutoLoginCloudAccount();
        if (cancelled) return;
        if (res.ok && res.profile && res.saveData) {
          const syncedSave: SaveData = {
            ...res.saveData,
            clanId: res.profile.clanId ?? null,
            clanTag: res.profile.clanTag ?? null,
          };
          skipNextCloudSyncRef.current = true;
          setSave(syncedSave);
          SaveSystem.save(syncedSave);
          setCloudProfile(res.profile);
        } else {
          setLockedNickname(res.lockedNickname);
        }
      } finally {
        if (!cancelled) setAuthBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const cloudNick = cloudProfile?.nickname ?? null;
  const cloudNickLower = cloudProfile?.nicknameLower ?? null;
  const isOnlineRoomActive = gameState.startsWith('online_');

  // Subscribe to friend requests, lobby invites, clan invites, unread DMs & 120s presence heartbeat when logged in
  useEffect(() => {
    if (!cloudNickLower || !cloudNick) {
      setIncomingFriendRequests([]);
      setLobbyInvites([]);
      setClanInvites([]);
      setUnreadDmState({ total: 0, bySender: {} });
      return;
    }
    const unsubReqs = subscribeIncomingFriendRequests(cloudNickLower, setIncomingFriendRequests);
    const unsubInvites = subscribeLobbyInvites(cloudNickLower, setLobbyInvites);
    const unsubClanInvites = subscribeClanInvites(cloudNickLower, setClanInvites);
    const unsubUnreadDm = subscribeUnreadDirectMessages(cloudNick, setUnreadDmState);

    const sendPulse = () => {
      if (document.hidden) return;
      const st = gameStateRef.current;
      if (st === 'online_playing') return;
      const inLobbyOrMatch = st.startsWith('online_');
      const code = inLobbyOrMatch ? (onlineRoomRef.current?.code ?? null) : null;
      heartbeatPresence(cloudNick, inLobbyOrMatch ? 'in_lobby' : 'online', code);
    };
    const pulseId = window.setInterval(sendPulse, 120_000);

    return () => {
      unsubReqs();
      unsubInvites();
      unsubClanInvites();
      unsubUnreadDm();
      window.clearInterval(pulseId);
    };
  }, [cloudNickLower, cloudNick]);

  // Subscribe to real-time RTDB presence/{sessionId} counts across all modes & subModes (zero Firestore cost)
  useEffect(() => {
    const unsub = subscribeRtdbPresenceCounts((counts) => {
      setLivePresence(counts);
    });
    const onUnload = () => {
      clearRtdbPresence();
    };
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
      unsub();
      clearRtdbPresence();
    };
  }, []);

  // Sync current player's lightweight { mode, subMode, updatedAt } to RTDB presence/{sessionId}
  useEffect(() => {
    let mode: RtdbPresenceMode = 'lobby';
    let subMode: RtdbPresenceSubMode = null;

    if (
      gameState === 'online_lobby' ||
      gameState === 'online_playing' ||
      gameState === 'online_podium' ||
      gameState === 'online_results'
    ) {
      if (onlineRoom?.matchType === 'ranked') {
        mode = 'ranked';
        subMode = onlineRoom.teamFormat === '2v2' ? '2v2' : '1v1';
      } else if (onlineRoom) {
        mode = 'online';
        subMode = onlineRoom.teamFormat;
      } else if (pendingSearchTarget) {
        mode = pendingSearchTarget.mode;
        subMode = pendingSearchTarget.subMode;
      } else {
        mode = 'online';
        subMode = null;
      }
    } else if (pendingSearchTarget) {
      mode = pendingSearchTarget.mode;
      subMode = pendingSearchTarget.subMode;
    } else if (
      gameState === 'playing' ||
      gameState === 'paused' ||
      gameState === 'podium' ||
      gameState === 'gameover'
    ) {
      mode = save.selectedMode === 'special' ? 'special' : 'classic';
      subMode = null;
    }

    syncRtdbPresence(mode, subMode);
  }, [
    gameState,
    save.selectedMode,
    onlineRoom?.matchType,
    onlineRoom?.teamFormat,
    pendingSearchTarget,
  ]);

  // Update online/in_lobby presence only on login or when entering/leaving an online room
  useEffect(() => {
    if (!cloudNick) return;
    const code = isOnlineRoomActive ? (onlineRoom?.code ?? null) : null;
    heartbeatPresence(cloudNick, isOnlineRoomActive ? 'in_lobby' : 'online', code);
  }, [cloudNick, isOnlineRoomActive, onlineRoom?.code]);

  // Debounced auto-sync of save changes to Firestore
  useEffect(() => {
    if (!cloudNick) return;
    if (skipNextCloudSyncRef.current) {
      skipNextCloudSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const st = gameStateRef.current;
      if (st === 'online_playing') return;
      const inLobbyOrMatch = st.startsWith('online_');
      const code = inLobbyOrMatch ? (onlineRoomRef.current?.code ?? null) : null;
      syncProfileToCloud(
        cloudNick,
        save,
        inLobbyOrMatch ? 'in_lobby' : 'online',
        code,
      );
    }, 2_500);
    return () => window.clearTimeout(timer);
  }, [cloudNick, save]);

  // Keep socket identity synced only if party socket is already connected
  useEffect(() => {
    const nick = (cloudProfile?.nickname || save.nickname || '').trim();
    if (nick.length < 2) return;
    if (socketRef.current?.connected) {
      const modeLabel = onlineRoomRef.current?.teamFormat
        ? `${onlineRoomRef.current.teamFormat.toUpperCase()} · ${TRANSLATIONS[save.language].online.onlineHubTitle}`
        : TRANSLATIONS[save.language].online.party.defaultModeLabel;
      socketRef.current.emit('identity:register', {
        nickname: nick,
        characterId: save.selectedCharacter,
        skinId: save.selectedSkins[save.selectedCharacter],
        clanTag: save.clanTag ?? null,
        trophies: save.trophies ?? 0,
        modeLabel,
      });
    }
  }, [
    cloudProfile,
    save.nickname,
    save.selectedCharacter,
    save.selectedSkins,
    save.clanTag,
    save.trophies,
    save.language,
  ]);

  // Sync audio volume/mute settings independently so toggling audio never touches 3D engine state
  useEffect(() => {
    AudioEngine.updateSettings(save.audio);
  }, [save.audio]);

  // Grant one-time +300 coins when reaching Stage 2 completion in Tutorial
  useEffect(() => {
    const tutStep = hud.tutorialState?.active ? hud.tutorialState.step : null;
    if (tutStep === 6 && !tutorialRewardProcessedRef.current) {
      tutorialRewardProcessedRef.current = true;
      const { save: updated, gainedCoins } = completeTutorialInSave(saveRef.current);
      setTutorialCoinsAwarded(gainedCoins);
      if (gainedCoins > 0) {
        setSave(updated);
        SaveSystem.save(updated);
      }
    } else if (tutStep !== 6) {
      tutorialRewardProcessedRef.current = false;
    }
  }, [hud.tutorialState?.active, hud.tutorialState?.step]);

  // Sync config changes to running engine without remounting WebGL
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const isShopOpen =
      activeModal === 'characters' || activeModal === 'shop' || activeModal === 'maps';
    const activeSkin =
      isShopOpen && previewSkinId
        ? previewSkinId
        : save.selectedSkins[save.selectedCharacter];
    const activeTrail =
      isShopOpen && previewTrailId ? previewTrailId : save.selectedTrail;
    const activePet =
      isShopOpen && previewPetId ? previewPetId : (save.selectedPet ?? null);
    engine.setConfig({
      mapId: save.selectedMap,
      characterId: save.selectedCharacter,
      skinId: activeSkin,
      trailId: activeTrail,
      cosmetics: save.equippedCosmetics,
      petId: activePet,
      mode: save.selectedMode === 'ranked' ? 'endless' : save.selectedMode,
      lang: save.language,
      previewSpinMode: isShopOpen,
      previewWalkMode: isShopOpen && previewWalkMode,
      activeChallengeId: save.specialChallenge?.challengeId,
      activeBoosters: save.activeBoosters,
      victoryAnim: save.selectedVictoryAnim,
      defeatAnim: save.selectedDefeatAnim,
      previewEndAnimId: isShopOpen ? previewEndAnimId : null,
      unlockedPassives: save.unlockedPassives ?? [],
      keybindings: save.keybindings,
    });
  }, [
    gameState,
    save.selectedMap,
    save.selectedCharacter,
    save.selectedSkins,
    save.selectedTrail,
    save.equippedCosmetics,
    save.selectedPet,
    save.selectedMode,
    save.language,
    save.specialChallenge?.challengeId,
    save.activeBoosters,
    save.selectedVictoryAnim,
    save.selectedDefeatAnim,
    save.unlockedPassives,
    save.keybindings,
    activeModal,
    previewSkinId,
    previewTrailId,
    previewPetId,
    previewWalkMode,
    previewEndAnimId,
  ]);

  // Keep 3D main lobby floating nameplate metadata synchronized
  useEffect(() => {
    const nick = (cloudProfile?.nickname || save.nickname || 'Player').trim() || 'Player';
    engineRef.current?.setMainLobbyProfileMeta({
      nickname: nick,
      clanTag: save.clanTag ?? null,
      trophies: save.trophies ?? 0,
    });
  }, [cloudProfile?.nickname, save.nickname, save.clanTag, save.trophies, gameState]);

  // Periodically refresh Daily Special Challenge if its 24h cooldown elapsed
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = saveRef.current;
      if (current.specialChallenge?.claimed && Date.now() >= current.specialChallenge.nextAvailableAt) {
        const refreshed = refreshSpecialChallengeIfReady(current);
        if (refreshed !== current) {
          setSave(refreshed);
          SaveSystem.save(refreshed);
        }
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-advance from 3D Podium to Results modal after 5.5s
  useEffect(() => {
    if (gameState !== 'podium' && gameState !== 'online_podium') return;
    const id = window.setTimeout(() => {
      engineRef.current?.proceedFromPodium();
    }, 5500);
    return () => window.clearTimeout(id);
  }, [gameState]);

  const handleStartRankedMatch = useCallback(
    (formatOverride?: '1v1' | '2v2', nicknameOverride?: string) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      AudioEngine.unlock();
      AudioEngine.playStartConfirm();
      AudioEngine.startMusic('lobby');
      const cur = saveRef.current;
      const fmt: '1v1' | '2v2' = formatOverride ?? (cur.rankedFormat === '2v2' ? '2v2' : '1v1');
      if (formatOverride && cur.rankedFormat !== formatOverride) {
        updateSave((prev) => ({ ...prev, rankedFormat: formatOverride }));
      }
      const partySize = partyRef.current?.members.length ?? 1;
      if (!isOnlineFormatAllowed(fmt, partySize)) {
        setOnlineError('PARTY_LOCKED');
        setActiveModal('online');
        return;
      }
      const rawNick = (nicknameOverride || cur.nickname || cloudProfileRef.current?.nickname || '').trim();
      if (rawNick.length < 2) {
        setOnlineError('INVALID_NICKNAME');
        setActiveModal('online');
        return;
      }
      setOnlineLoading(true);
      setOnlineError(null);
      setPendingSearchTarget({ mode: 'ranked', subMode: fmt });
      const hostMap = cur.unlockedMaps.includes(cur.selectedMap) ? cur.selectedMap : 'kitchen';
      void (async () => {
        try {
          const res = await findOrCreateOnlineFirestoreRoom({
            player: buildLocalPlayerProfile(rawNick),
            format: fmt,
            mapId: hostMap,
            hostUnlockedMaps: cur.unlockedMaps,
            ranked: true,
          });
          if (res.ok && res.code && res.playerId && res.snapshot) {
            attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
          } else {
            setOnlineError(res.error || 'CONNECTION_FAILED');
            setActiveModal('online');
          }
        } catch {
          setOnlineError('CONNECTION_FAILED');
          setActiveModal('online');
        } finally {
          setPendingSearchTarget(null);
          setOnlineLoading(false);
        }
      })();
    },
    [attachToFirestoreRoom, buildLocalPlayerProfile, updateSave],
  );

  const handleStartGame = useCallback(() => {
    if (saveRef.current.selectedMode === 'ranked') {
      handleStartRankedMatch();
      return;
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setPreviewSkinId(null);
    setPreviewTrailId(null);
    setPreviewPetId(null);
    setPreviewWalkMode(false);
    setPreviewEndAnimId(null);
    setActiveModal(null);
    setRunSummary(null);
    AudioEngine.playStartConfirm();
    engineRef.current?.startGame();
  }, [handleStartRankedMatch]);

  const handlePause = useCallback(() => {
    AudioEngine.playClick();
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    AudioEngine.playClick();
    engineRef.current?.resumeGame();
  }, []);

  const handleToLobby = useCallback(() => {
    AudioEngine.playClick();
    setRunSummary(null);
    setActiveModal(null);
    engineRef.current?.returnToLobby();
  }, []);

  const handleToggleMute = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      audio: { ...prev.audio, muted: !prev.audio.muted },
    }));
  }, [updateSave]);

  useEffect(() => {
    if (emoteCooldownLeft <= 0) return;
    const id = window.setInterval(() => {
      const remMs = emoteCooldownUntilRef.current - Date.now();
      if (remMs <= 0) {
        emoteCooldownUntilRef.current = 0;
        setEmoteCooldownLeft(0);
      } else {
        setEmoteCooldownLeft(remMs / 1000);
      }
    }, 65);
    return () => window.clearInterval(id);
  }, [emoteCooldownLeft > 0]);

  const handleTriggerEmote = useCallback((emoteId: EmoteAnimId) => {
    const now = Date.now();
    if (now < emoteCooldownUntilRef.current) return;
    emoteCooldownUntilRef.current = now + GAME_CONSTANTS.EMOTE_COOLDOWN_SEC * 1000;
    setEmoteCooldownLeft(GAME_CONSTANTS.EMOTE_COOLDOWN_SEC);
    AudioEngine.playClick();
    engineRef.current?.triggerEmote(emoteId);
    const st = gameStateRef.current;
    const sess = onlineSessionRef.current;
    if ((st === 'online_lobby' || st === 'online_playing') && sess) {
      void triggerAnimEmoteInFirestoreRoom(sess.code, sess.playerId, emoteId);
    }
  }, []);

  const handlePreviewEmoteInLocker = useCallback((emoteId: EmoteAnimId) => {
    AudioEngine.playClick();
    engineRef.current?.triggerEmote(emoteId);
  }, []);

  // Global keyboard shortcuts (Title Enter/Space, Pause, Mute M, Restart R, customizable Emotes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const st = gameStateRef.current;
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (typing || document.body.dataset.rebinding === '1') return;

      const kb = saveRef.current.keybindings ?? DEFAULT_KEYBINDINGS;

      // Close open modal ONLY on Escape (never on KeyP)
      if (e.code === 'Escape' && activeModalRef.current !== null) {
        e.preventDefault();
        setActiveModal(null);
        return;
      }

      // Pause / resume match with configured pause key (default Escape)
      if (activeModalRef.current === null && e.code === (kb.pause || 'Escape')) {
        if (st === 'playing') {
          e.preventDefault();
          handlePause();
          return;
        }
        if (st === 'paused') {
          e.preventDefault();
          handleResume();
          return;
        }
      }

      // Emotes via custom keybindings (1..4) and legacy secondary dance slots (5..7)
      if (activeModalRef.current === null) {
        const emoteBindings: Array<[string, EmoteAnimId]> = [
          [kb.emote1, 'wave'],
          [kb.emote2, 'flip'],
          [kb.emote3, 'breakdance'],
          [kb.emote4, 'breakbeat'],
          ['Digit5', 'moonwalk'],
          ['Digit6', 'robot'],
          ['Digit7', 'victory_flex'],
        ];
        const matched = emoteBindings.find(
          ([code, emoteId]) =>
            code === e.code && saveRef.current.unlockedEmotes.includes(emoteId),
        );
        if (matched) {
          handleTriggerEmote(matched[1]);
          return;
        }
      }

      if (
        st === 'title' &&
        activeModalRef.current === null &&
        (cloudProfileRef.current !== null || isAutostartRef.current)
      ) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
          return;
        }
      }

      const isBoundKey = Object.values(kb).includes(e.code);
      if (e.code === 'KeyM' && !isBoundKey) {
        handleToggleMute();
      }
      if (e.code === 'KeyR' && !isBoundKey && (st === 'playing' || st === 'paused')) {
        handleStartGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePause, handleResume, handleStartGame, handleToggleMute, handleTriggerEmote]);

  const handleSelectMode = (mode: GameMode) => {
    AudioEngine.playClick();
    setLobbyOnlineSelected(false);
    updateSave((prev) => ({ ...prev, selectedMode: mode }));
  };

  const handleChangeLang = (lang: Language) => {
    AudioEngine.playClick();
    writeStoredLanguage(lang);
    updateSave((prev) => ({ ...prev, language: lang }));
  };

  const handleSelectCharacter = useCallback((cid: CharacterId) => {
    AudioEngine.playClick();
    setPreviewSkinId(null);
    updateSave((prev) => ({ ...prev, selectedCharacter: cid }));
  }, [updateSave]);

  const handleBuyOrSelectSkin = useCallback((skinId: string) => {
    const res = buySkinInSave(saveRef.current, skinId);
    if (!res.ok) return;
    const wasOwned = saveRef.current.unlockedSkins.includes(skinId);
    if (wasOwned) AudioEngine.playClick();
    else AudioEngine.playBuy();
    setPreviewSkinId(null);
    setSave(res.save);
    SaveSystem.save(res.save);
  }, []);

  const handleBuyOrSelectMap = useCallback((mapId: MapId) => {
    const res = buyMapInSave(saveRef.current, mapId);
    if (!res.ok) return;
    const wasOwned = saveRef.current.unlockedMaps.includes(mapId);
    if (wasOwned) AudioEngine.playClick();
    else AudioEngine.playBuy();
    setSave(res.save);
    SaveSystem.save(res.save);
  }, []);

  const handleBuyOrSelectTrail = useCallback((trailId: TrailId) => {
    const res = buyTrailInSave(saveRef.current, trailId);
    if (!res.ok) return;
    const wasOwned = saveRef.current.unlockedTrails.includes(trailId);
    if (wasOwned) AudioEngine.playClick();
    else AudioEngine.playBuy();
    setPreviewTrailId(null);
    setSave(res.save);
    SaveSystem.save(res.save);
  }, []);

  const handleBuyEmote = useCallback((emoteId: EmoteAnimId) => {
    const res = buyEmoteInSave(saveRef.current, emoteId);
    if (!res.ok) return;
    AudioEngine.playBuy();
    setSave(res.save);
    SaveSystem.save(res.save);
  }, []);

  const handleBuyOrTogglePet = useCallback((petId: PetId) => {
    const wasOwned = (saveRef.current.unlockedPets ?? []).includes(petId);
    const res = buyPetInSave(saveRef.current, petId);
    if (!res.ok) return;
    if (wasOwned) AudioEngine.playClick();
    else AudioEngine.playBuy();
    setPreviewPetId(null);
    setSave(res.save);
    SaveSystem.save(res.save);
    const sess = onlineSessionRef.current;
    if (gameStateRef.current === 'online_lobby' && sess) {
      void updatePlayerInFirestoreRoom(sess.code, sess.playerId, {
        petId: res.save.selectedPet ?? null,
      });
    }
  }, []);

  const handleClaimLoginCalendar = useCallback(() => {
    const res = claimLoginCalendarInSave(saveRef.current);
    if (res.ok) {
      AudioEngine.playBuy();
      setSave(res.save);
      SaveSystem.save(res.save);
      const sess = onlineSessionRef.current;
      if (res.petUnlocked && gameStateRef.current === 'online_lobby' && sess) {
        void updatePlayerInFirestoreRoom(sess.code, sess.playerId, {
          petId: res.save.selectedPet ?? null,
        });
      }
    }
    return res;
  }, []);

  const handleClaimCharacterIndexReward = useCallback((characterId: CharacterId) => {
    const res = claimCharacterIndexRewardInSave(saveRef.current, characterId);
    if (res.ok) {
      setSave(res.save);
      SaveSystem.save(res.save);
    }
    return { ok: res.ok, coinsAwarded: res.coinsAwarded };
  }, []);

  const handleClaimMasterIndexPet = useCallback(() => {
    const res = claimMasterIndexPetInSave(saveRef.current);
    if (res.ok) {
      setSave(res.save);
      SaveSystem.save(res.save);
      const sess = onlineSessionRef.current;
      if (gameStateRef.current === 'online_lobby' && sess) {
        void updatePlayerInFirestoreRoom(sess.code, sess.playerId, {
          petId: res.save.selectedPet ?? null,
        });
      }
    }
    return { ok: res.ok, petId: res.petId };
  }, []);

  const handleJumpToShopSkin = useCallback((skinId: string, characterId: CharacterId) => {
    setShopCharFilter(characterId);
    setPreviewSkinId(skinId);
    setActiveModal('shop');
  }, []);

  const handleClanUpdated = useCallback(
    (clanId: string | null, clanTag: string | null, newCoins?: number) => {
      updateSave((prev) => ({
        ...prev,
        clanId,
        clanTag,
        coins: typeof newCoins === 'number' ? newCoins : prev.coins,
      }));
      setCloudProfile((prev) => (prev ? { ...prev, clanId, clanTag } : prev));
      const sess = onlineSessionRef.current;
      if (gameStateRef.current === 'online_lobby' && sess) {
        void updatePlayerInFirestoreRoom(sess.code, sess.playerId, {
          clanTag: clanTag ?? null,
        });
      }
    },
    [updateSave],
  );

  const handlePreviewSkin = useCallback((skinId: string) => {
    AudioEngine.playClick();
    setPreviewSkinId(skinId);
  }, []);

  const handleCloseShopModal = useCallback(() => {
    AudioEngine.playClick();
    setPreviewSkinId(null);
    setPreviewTrailId(null);
    setPreviewPetId(null);
    setPreviewWalkMode(false);
    setPreviewEndAnimId(null);
    setActiveModal(null);
  }, []);

  const handleSelectVictoryAnim = useCallback((animId: VictoryAnimId) => {
    AudioEngine.playClick();
    updateSave((prev) => ({ ...prev, selectedVictoryAnim: animId }));
  }, [updateSave]);

  const handleSelectDefeatAnim = useCallback((animId: DefeatAnimId) => {
    AudioEngine.playClick();
    updateSave((prev) => ({ ...prev, selectedDefeatAnim: animId }));
  }, [updateSave]);

  const handleClaimQuest = (questId: string) => {
    const result = claimDailyQuestInSave(saveRef.current, questId);
    if (result.gainedCoins <= 0) return;
    AudioEngine.playBuy();
    setSave(result.save);
    SaveSystem.save(result.save);
  };

  const handleClaimSpecialChallenge = () => {
    const result = claimSpecialChallengeInSave(saveRef.current);
    if (result.gainedCoins <= 0) return;
    AudioEngine.playBuy();
    setSave(result.save);
    SaveSystem.save(result.save);
  };

  const handleSpinWheel = () => {
    const res = spinWheelInSave(saveRef.current);
    if (res.ok && res.outcome) {
      setSave(res.outcome.save);
      SaveSystem.save(res.outcome.save);
    }
    return res;
  };

  const handleToggleCosmetic = (cosmeticId: CosmeticId) => {
    const res = toggleEquipCosmeticInSave(saveRef.current, cosmeticId);
    if (!res.ok) return;
    AudioEngine.playClick();
    setSave(res.save);
    SaveSystem.save(res.save);
    const sess = onlineSessionRef.current;
    if (gameStateRef.current === 'online_lobby' && sess) {
      void updatePlayerInFirestoreRoom(sess.code, sess.playerId, {
        cosmetics: res.save.equippedCosmetics,
      });
    }
  };

  const handleInviteFriendToLobby = useCallback(
    async (friendLower: string) => {
      const profile = cloudProfileRef.current;
      if (!profile) return;

      const existingRoom = onlineRoomRef.current;
      if (existingRoom?.code) {
        await sendLobbyInvite(profile.nickname, friendLower, existingRoom.code);
        return;
      }

      const cur = saveRef.current;
      const hostMap = cur.unlockedMaps.includes(cur.selectedMap) ? cur.selectedMap : 'kitchen';
      const res = await createFirestoreRoom({
        host: buildLocalPlayerProfile(cur.nickname || profile.nickname),
        format: '1v1',
        matchType: 'custom',
        mode: 'team_battle',
        mapId: hostMap,
        hostUnlockedMaps: cur.unlockedMaps,
        ruleMode: 'time',
        duration: 180,
        isDualPlatform: true,
      });
      if (res.ok && res.code && res.playerId && res.snapshot) {
        attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
        await sendLobbyInvite(profile.nickname, friendLower, res.code);
      }
    },
    [attachToFirestoreRoom, buildLocalPlayerProfile],
  );

  const handleAcceptLobbyInvite = useCallback(
    (invite: LobbyInviteItem) => {
      AudioEngine.playClick();
      dismissLobbyInvite(invite.id);
      setLobbyInvites((prev) => prev.filter((item) => item.id !== invite.id));
      const cur = saveRef.current;
      const nick = cur.nickname || cloudProfileRef.current?.nickname || 'Player';
      setOnlineLoading(true);
      setOnlineError(null);
      void (async () => {
        try {
          const res = await joinFirestoreRoom({
            code: invite.roomCode,
            player: buildLocalPlayerProfile(nick),
          });
          if (res.ok && res.code && res.playerId && res.snapshot) {
            attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
          } else {
            setOnlineError(res.error || 'ROOM_NOT_FOUND');
            setInviteRoomCode(invite.roomCode);
            setActiveModal('online');
          }
        } catch {
          setOnlineError('CONNECTION_FAILED');
          setInviteRoomCode(invite.roomCode);
          setActiveModal('online');
        } finally {
          setOnlineLoading(false);
        }
      })();
    },
    [attachToFirestoreRoom, buildLocalPlayerProfile],
  );

  const handleDismissLobbyInvite = useCallback((invite: LobbyInviteItem) => {
    AudioEngine.playClick();
    dismissLobbyInvite(invite.id);
    setLobbyInvites((prev) => prev.filter((item) => item.id !== invite.id));
  }, []);

  const handleJoinRoomCodeFromDm = useCallback(
    (code: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const cur = saveRef.current;
      const nick = cur.nickname || cloudProfileRef.current?.nickname || 'Player';
      setChatPeerNickname(null);
      setActiveModal(null);
      setOnlineLoading(true);
      setOnlineError(null);
      void (async () => {
        try {
          const res = await joinFirestoreRoom({
            code: cleanCode,
            player: buildLocalPlayerProfile(nick),
          });
          if (res.ok && res.code && res.playerId && res.snapshot) {
            attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
          } else {
            setOnlineError(res.error || 'ROOM_NOT_FOUND');
            setInviteRoomCode(cleanCode);
            setActiveModal('online');
          }
        } catch {
          setOnlineError('CONNECTION_FAILED');
          setInviteRoomCode(cleanCode);
          setActiveModal('online');
        } finally {
          setOnlineLoading(false);
        }
      })();
    },
    [attachToFirestoreRoom, buildLocalPlayerProfile],
  );

  const handleInviteToParty = useCallback(
    async (friendNickname: string): Promise<{ ok: boolean; reason?: string }> => {
      const sock = ensureSocket();
      const nick = saveRef.current.nickname || cloudProfileRef.current?.nickname || 'Player';
      if (!sock.connected) {
        return { ok: false, reason: 'NOT_ONLINE' };
      }
      await new Promise<void>((resolve) => {
        const curSave = saveRef.current;
        const modeLabel = onlineRoomRef.current?.teamFormat
          ? `${onlineRoomRef.current.teamFormat.toUpperCase()} · ${TRANSLATIONS[curSave.language].online.onlineHubTitle}`
          : TRANSLATIONS[curSave.language].online.party.defaultModeLabel;
        sock.emit(
          'identity:register',
          {
            nickname: nick,
            characterId: curSave.selectedCharacter,
            skinId: curSave.selectedSkins[curSave.selectedCharacter],
            clanTag: curSave.clanTag ?? null,
            trophies: curSave.trophies ?? 0,
            modeLabel,
          },
          () => resolve(),
        );
      });
      return new Promise<{ ok: boolean; reason?: string }>((resolve) => {
        sock.emit('party:invite', { targetNickname: friendNickname }, (res: { ok: boolean; reason?: string }) => {
          resolve(res ?? { ok: false, reason: 'NOT_ONLINE' });
        });
      });
    },
    [ensureSocket],
  );

  const handleAcceptPartyInvite = useCallback(
    (invite: PartyInviteItem) => {
      AudioEngine.playClick();
      setIncomingPartyInvite(null);
      const sock = ensureSocket();
      sock.emit('party:accept', { partyId: invite.partyId });
    },
    [ensureSocket],
  );

  const handleDismissPartyInvite = useCallback((_invite: PartyInviteItem) => {
    AudioEngine.playClick();
    setIncomingPartyInvite(null);
  }, []);

  const handleMutePartyInvite = useCallback((invite: PartyInviteItem) => {
    AudioEngine.playClick();
    const key = (invite.fromNicknameLower || invite.fromNickname || '').trim().toLowerCase();
    if (key) {
      mutedPartyInvitersRef.current.set(key, Date.now() + 5 * 60 * 1000);
    }
    setIncomingPartyInvite(null);
    const lng = saveRef.current.language;
    const prefix = TRANSLATIONS[lng].online.party.mutedToastPrefix;
    setPartyMuteToast(`${prefix} ${invite.fromNickname} (5m)`);
    if (partyMuteToastTimerRef.current !== null) {
      window.clearTimeout(partyMuteToastTimerRef.current);
    }
    partyMuteToastTimerRef.current = window.setTimeout(() => {
      setPartyMuteToast(null);
      partyMuteToastTimerRef.current = null;
    }, 3200);
  }, []);

  const handleLeaveParty = useCallback(() => {
    AudioEngine.playClick();
    socketRef.current?.emit('party:leave', () => setParty(null));
  }, []);

  const handleLogout = useCallback(() => {
    const profile = cloudProfileRef.current;
    if (profile) {
      heartbeatPresence(profile.nickname, 'offline', null);
    }
    setLockedNickname(readLocalDeviceLock()?.nickname ?? null);
    logoutCloudSession();
    setCloudProfile(null);
    setActiveModal(null);
  }, []);

  const handleDeleteAccount = useCallback(async (): Promise<{
    ok: boolean;
    errorMessage?: string;
  }> => {
    const profile = cloudProfileRef.current;
    const targetNick = (profile?.nickname || saveRef.current.nickname || '').trim();
    if (!targetNick) {
      return { ok: false, errorMessage: TRANSLATIONS[saveRef.current.language].deleteAccount.errNetwork };
    }

    if (profile) {
      heartbeatPresence(profile.nickname, 'offline', null);
    }
    const sess = onlineSessionRef.current;
    if (sess) {
      await leaveFirestoreRoom(sess.code, sess.playerId).catch(() => {});
      detachFirestoreRoom();
    }
    if (socketRef.current) {
      try {
        socketRef.current.emit('party:leave');
        socketRef.current.disconnect();
      } catch {
        // ignore socket cleanup errors
      }
      socketRef.current = null;
    }

    const res = await deleteUserAccount(targetNick);
    if (!res.ok) {
      return {
        ok: false,
        errorMessage: res.errorMessage || TRANSLATIONS[saveRef.current.language].deleteAccount.errNetwork,
      };
    }

    const preservedLang = readStoredLanguage();
    skipNextCloudSyncRef.current = true;
    setActiveModal(null);
    setProfileTarget(null);
    setParty(null);
    setOnlineRoom(null);
    setOnlineResults(null);
    setIncomingFriendRequests([]);
    setLobbyInvites([]);
    setClanInvites([]);
    if (gameStateRef.current !== 'title') {
      engineRef.current?.returnToLobby();
      setGameState('title');
    }
    setDeleteFarewellActive(true);
    setLockedNickname(null);
    setCloudProfile(null);
    const freshSave = createDefaultSave(preservedLang);
    setSave(freshSave);

    window.setTimeout(() => {
      setDeleteFarewellActive(false);
    }, 2200);

    return { ok: true };
  }, [detachFirestoreRoom]);

  const handleConfirmResetSave = useCallback(() => {
    resetAnimCleanupRef.current?.();

    const prevSave = saveRef.current;
    const prevCoins = Math.max(0, prevSave.coins);
    const activeNick = cloudProfileRef.current?.nickname ?? prevSave.nickname ?? '';
    const fresh = SaveSystem.resetAccountProgress(
      activeNick,
      prevSave.language,
      Boolean(prevSave.tutorialCompleted),
    );

    skipNextCloudSyncRef.current = true;
    setSave(fresh);
    if (cloudProfileRef.current) {
      setCloudProfile((prev) =>
        prev
          ? {
              ...prev,
              bestWeight: fresh.stats.maxWeightEver,
              bestSurvivalTime: 0,
              onlineWins: 0,
              trophies: 0,
              maxTrophies: 0,
              selectedCharacter: fresh.selectedCharacter,
              selectedSkinId: fresh.selectedSkins[fresh.selectedCharacter],
              clanId: null,
              clanTag: null,
              saveData: fresh,
            }
          : prev,
      );
    }
    if (activeNick.trim().length >= 2) {
      void resetCloudAccountProgress(activeNick, fresh);
    }

    setActiveModal(null);
    AudioEngine.playAccountResetBoom();

    setResetAnimState({ active: true, displayCoins: prevCoins });
    const startAt = performance.now();
    const countDurationMs = 1200;
    const totalDurationMs = 1650;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startAt;
      const t = Math.min(1, elapsed / countDurationMs);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const curCoins = Math.max(0, Math.round(prevCoins * (1 - eased)));
      setResetAnimState({ active: true, displayCoins: curCoins });
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const endTimer = window.setTimeout(() => {
      window.cancelAnimationFrame(rafId);
      setResetAnimState(null);
      resetAnimCleanupRef.current = null;
    }, totalDurationMs);

    resetAnimCleanupRef.current = () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(endTimer);
    };
  }, []);

  // Unlock "5 skins owned" achievement dynamically when buying 5 paid skins in shop
  useEffect(() => {
    const starterIds = new Set(SKINS.filter((s) => s.price === 0).map((s) => s.id));
    const purchasedCount = save.unlockedSkins.filter((id) => !starterIds.has(id)).length;
    if (
      purchasedCount >= 5 &&
      !save.unlockedAchievements.includes('a_skins_5')
    ) {
      const reward = ACHIEVEMENTS.find((a) => a.id === 'a_skins_5')?.rewardCoins ?? 750;
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins + reward,
        unlockedAchievements: [...prev.unlockedAchievements, 'a_skins_5'],
      }));
    }
  }, [save.unlockedSkins, save.unlockedAchievements, updateSave]);

  // Keep skin list synced if any invalid skinId is stored
  useEffect(() => {
    const curSkin = save.selectedSkins[save.selectedCharacter];
    if (!SKINS.some((s) => s.id === curSkin)) {
      const fallback = SKINS.find((s) => s.characterId === save.selectedCharacter);
      if (fallback) {
        updateSave((prev) => ({
          ...prev,
          selectedSkins: { ...prev.selectedSkins, [save.selectedCharacter]: fallback.id },
        }));
      }
    }
  }, [save.selectedCharacter, save.selectedSkins, updateSave]);

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden bg-slate-950 ${
        resetAnimState?.active ? 'animate-reset-screen-shake' : ''
      }`}
    >
      {/* Isolated WebGL mount container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 z-0"
      />

      {/* Title / 3D Lobby Screen */}
      {gameState === 'title' && activeModal === null && (
        <TitleLobby
          save={save}
          cloudNickname={cloudProfile?.nickname ?? null}
          mainLobbyTag={mainLobbyTag}
          onlinePlayersCount={Math.max(1, livePresence.totalOnline)}
          livePresence={livePresence}
          unreadDmCount={unreadDmState.total}
          coinCounterOverride={
            resetAnimState
              ? { value: resetAnimState.displayCoins, resetting: true }
              : null
          }
          pendingFriendRequestsCount={incomingFriendRequests.length}
          clanInvitesCount={clanInvites.length}
          canClaimCalendar={getNormalizedCalendarState(save).canClaimToday}
          incomingLobbyInvite={lobbyInvites[0] ?? null}
          party={party}
          onOpenOwnProfile={() => {
            const nick = cloudProfile?.nickname || save.nickname;
            if (nick && nick.trim().length >= 2) {
              AudioEngine.playClick();
              setProfileTarget({ nickname: nick });
            }
          }}
          onAcceptLobbyInvite={handleAcceptLobbyInvite}
          onDismissLobbyInvite={handleDismissLobbyInvite}
          onLeaveParty={handleLeaveParty}
          onStart={handleStartGame}
          onStartRanked={() => handleStartRankedMatch()}
          onSelectRankedFormat={(fmt) =>
            updateSave((prev) => ({ ...prev, rankedFormat: fmt }))
          }
          onOpenOnline={() => {
            AudioEngine.unlock();
            AudioEngine.playStartConfirm();
            AudioEngine.startMusic('lobby');
            setOnlineError(null);
            setActiveModal('online');
          }}
          onOpenWheel={() => {
            AudioEngine.unlock();
            AudioEngine.playClick();
            AudioEngine.startMusic('lobby');
            setActiveModal('wheel');
          }}
          onStartTutorial={() => {
            AudioEngine.unlock();
            AudioEngine.playClick();
            AudioEngine.startMusic('lobby');
            setActiveModal(null);
            setTutorialStage1Step(0);
          }}
          onlineModeSelected={lobbyOnlineSelected}
          onSelectOnlineMode={() => {
            AudioEngine.playClick();
            setLobbyOnlineSelected(true);
          }}
          onSelectMode={handleSelectMode}
          onChangeLang={handleChangeLang}
          onToggleMute={handleToggleMute}
          onTriggerEmote={handleTriggerEmote}
          emoteCooldownLeft={emoteCooldownLeft}
          onOpenModal={(m) => {
            AudioEngine.unlock();
            AudioEngine.playClick();
            AudioEngine.startMusic('lobby');
            setActiveModal(m);
          }}
        />
      )}

      {/* Format & Match Type Picker Modal (1v1-4v4 Online vs Custom + Join Code) */}
      {gameState === 'title' && activeModal === 'online' && (
        <OnlineFormatModal
          save={save}
          party={party}
          livePresence={livePresence}
          initialRoomCode={inviteRoomCode}
          connected={firestoreConnected}
          pingMs={null}
          errorCode={onlineError}
          loading={onlineLoading}
          onSaveNickname={(nick) => updateSave((prev) => ({ ...prev, nickname: nick }))}
          onStartRankedMatch={(fmt, nick) => handleStartRankedMatch(fmt, nick)}
          onStartOnlineMatch={(teamFormat: TeamFormat, nick: string) => {
            AudioEngine.playClick();
            setOnlineLoading(true);
            setOnlineError(null);
            setPendingSearchTarget({ mode: 'online', subMode: teamFormat });
            const hostMap = save.unlockedMaps.includes(save.selectedMap)
              ? save.selectedMap
              : 'kitchen';
            void (async () => {
              try {
                const res = await findOrCreateOnlineFirestoreRoom({
                  player: buildLocalPlayerProfile(nick),
                  format: teamFormat,
                  mapId: hostMap,
                  hostUnlockedMaps: save.unlockedMaps,
                });
                if (res.ok && res.code && res.playerId && res.snapshot) {
                  attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
                } else {
                  setOnlineError(res.error || 'CONNECTION_FAILED');
                }
              } catch {
                setOnlineError('CONNECTION_FAILED');
              } finally {
                setPendingSearchTarget(null);
                setOnlineLoading(false);
              }
            })();
          }}
          onCreateCustomLobby={(teamFormat: TeamFormat, nick: string) => {
            AudioEngine.playClick();
            setOnlineLoading(true);
            setOnlineError(null);
            setPendingSearchTarget({ mode: 'online', subMode: teamFormat });
            const hostMap = save.unlockedMaps.includes(save.selectedMap)
              ? save.selectedMap
              : 'kitchen';
            void (async () => {
              try {
                const res = await createFirestoreRoom({
                  host: buildLocalPlayerProfile(nick),
                  format: teamFormat,
                  matchType: 'custom',
                  mode: 'team_battle',
                  mapId: hostMap,
                  hostUnlockedMaps: save.unlockedMaps,
                  ruleMode: 'time',
                  duration: 180,
                  isDualPlatform: true,
                });
                if (res.ok && res.code && res.playerId && res.snapshot) {
                  attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
                } else {
                  setOnlineError(res.error || 'CONNECTION_FAILED');
                }
              } catch {
                setOnlineError('CONNECTION_FAILED');
              } finally {
                setPendingSearchTarget(null);
                setOnlineLoading(false);
              }
            })();
          }}
          onJoinLobby={(nick, code, asSpectator) => {
            AudioEngine.playClick();
            setOnlineLoading(true);
            setOnlineError(null);
            void (async () => {
              try {
                const res = await joinFirestoreRoom({
                  code,
                  player: buildLocalPlayerProfile(nick),
                  asSpectator,
                });
                if (res.ok && res.code && res.playerId && res.snapshot) {
                  attachToFirestoreRoom(res.code, res.playerId, res.snapshot);
                } else {
                  setOnlineError(res.error || 'ROOM_NOT_FOUND');
                }
              } catch {
                setOnlineError('CONNECTION_FAILED');
              } finally {
                setOnlineLoading(false);
              }
            })();
          }}
          onLeaveParty={handleLeaveParty}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {/* Online Friend Lobby */}
      {gameState === 'online_lobby' && onlineRoom && (
        <OnlineFriendLobby
          room={onlineRoom}
          selfId={onlineSelfId}
          save={save}
          tags={onlineTags}
          connected={firestoreConnected}
          pingMs={null}
          startError={onlineStartError}
          onSetReady={(ready) => {
            AudioEngine.playReady();
            const sess = onlineSessionRef.current;
            if (sess) void setReadyInFirestoreRoom(sess.code, sess.playerId, ready);
          }}
          onStartMatch={(fillBots) => {
            AudioEngine.playStartConfirm();
            const sess = onlineSessionRef.current;
            if (!sess) return;
            void (async () => {
              const res = await startMatchInFirestoreRoom(
                sess.code,
                sess.playerId,
                Boolean(fillBots),
              );
              if (!res.ok && res.reason) {
                setOnlineStartError(res.reason);
              }
            })();
          }}
          onLeaveLobby={() => {
            AudioEngine.playClick();
            handleLeaveFirestoreRoom();
          }}
          onKickPlayer={(targetPlayerId) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void kickPlayerFromFirestoreRoom(sess.code, sess.playerId, targetPlayerId);
          }}
          onChangeMap={(mapId) => {
            if (!save.unlockedMaps.includes(mapId)) return;
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) {
              void updateSettingsInFirestoreRoom(sess.code, sess.playerId, {
                mapId,
                hostUnlockedMaps: save.unlockedMaps,
              });
            }
          }}
          onChangeMode={(mode: OnlineGameMode) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void updateSettingsInFirestoreRoom(sess.code, sess.playerId, { mode });
          }}
          onChangeRuleMode={(ruleMode: TeamMatchRule) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void updateSettingsInFirestoreRoom(sess.code, sess.playerId, { ruleMode });
          }}
          onChangeDuration={(roundDurationSec: MatchDurationSec) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) {
              void updateSettingsInFirestoreRoom(sess.code, sess.playerId, {
                duration: roundDurationSec,
              });
            }
          }}
          onAssignTeam={(targetPlayerId: string, team: TeamId) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void assignTeamInFirestoreRoom(sess.code, sess.playerId, targetPlayerId, team);
          }}
          onAddBot={(team?: TeamId) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void addBotInFirestoreRoom(sess.code, sess.playerId, team);
          }}
          onRemoveBot={(botId: string) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void removeBotInFirestoreRoom(sess.code, sess.playerId, botId);
          }}
          onSubmitVote={(optionId: string) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void submitVoteInFirestoreRoom(sess.code, sess.playerId, optionId);
          }}
          onSwitchTeam={(team) => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void updatePlayerInFirestoreRoom(sess.code, sess.playerId, { team });
          }}
          onSelectFighter={(characterId, skinId) => {
            AudioEngine.playClick();
            updateSave((prev) => ({
              ...prev,
              selectedCharacter: characterId,
              selectedSkins: { ...prev.selectedSkins, [characterId]: skinId },
            }));
            const sess = onlineSessionRef.current;
            if (sess) {
              void updatePlayerInFirestoreRoom(sess.code, sess.playerId, {
                characterId,
                skinId,
                trailId: save.selectedTrail,
                cosmetics: save.equippedCosmetics,
                petId: save.selectedPet ?? null,
                clanTag: save.clanTag ?? null,
                victoryAnim: save.selectedVictoryAnim,
                defeatAnim: save.selectedDefeatAnim,
                passiveUnlocked: (saveRef.current.unlockedPassives ?? []).includes(characterId),
              });
            }
          }}
          onSendChat={(text) => {
            const clean = text.trim();
            if (!clean) return;
            const sess = onlineSessionRef.current;
            engineRef.current?.setOnlineTextEmote(clean.slice(0, 48));
            engineRef.current?.triggerChatReaction(sess?.playerId);
            if (sess) {
              const senderName =
                saveRef.current.nickname || cloudProfileRef.current?.nickname || 'Player';
              void sendChatInFirestoreRoom(
                sess.code,
                sess.playerId,
                senderName,
                saveRef.current.clanTag ?? null,
                clean,
              );
            }
          }}
          onSendEmote={(text) => {
            const sess = onlineSessionRef.current;
            engineRef.current?.setOnlineTextEmote(text);
            engineRef.current?.triggerChatReaction(sess?.playerId);
            if (sess) {
              const senderName =
                saveRef.current.nickname || cloudProfileRef.current?.nickname || 'Player';
              void triggerTextEmoteInFirestoreRoom(
                sess.code,
                sess.playerId,
                senderName,
                saveRef.current.clanTag ?? null,
                text,
              );
            }
          }}
          onTriggerAnimEmote={handleTriggerEmote}
          emoteCooldownLeft={emoteCooldownLeft}
          myNicknameLower={cloudProfile?.nicknameLower ?? null}
          onInviteFriend={handleInviteFriendToLobby}
          onSelectPlayer={(p) => {
            AudioEngine.playClick();
            setProfileTarget({
              nickname: p.nickname,
              isBot: p.isBot,
              botFallback:
                p.characterId && p.skinId
                  ? {
                      characterId: p.characterId,
                      skinId: p.skinId,
                      trophies: p.trophies,
                    }
                  : null,
            });
          }}
        />
      )}

      {/* Active Gameplay HUD & Mobile Touch Controls (Solo or Online) */}
      {(gameState === 'playing' || gameState === 'online_playing') && (
        <>
          <GameHUD
            hud={hud}
            popups={popups}
            mode={save.selectedMode}
            lang={save.language}
            muted={save.audio.muted}
            selectedSkinId={save.selectedSkins[save.selectedCharacter]}
            isOnline={gameState === 'online_playing'}
            unlockedEmotes={save.unlockedEmotes}
            keybindings={save.keybindings}
            emoteCooldownLeft={emoteCooldownLeft}
            onPause={handlePause}
            onRestart={handleStartGame}
            onToggleMute={handleToggleMute}
            onTriggerEmote={handleTriggerEmote}
            onTriggerSkinAbility={() => engineRef.current?.triggerSkinAbility()}
          />
          {gameState === 'online_playing' && onlineRoom && (
            <OnlineMatchOverlay
              room={onlineRoom}
              selfId={onlineSelfId}
              lang={save.language}
              unlockedEmotes={save.unlockedEmotes}
              keybindings={save.keybindings}
              tags={onlineTags}
              connected={firestoreConnected}
              pingMs={null}
              chatMessages={onlineRoom.chat}
              emoteCooldownLeft={emoteCooldownLeft}
              onSendChat={(text) => {
                const clean = text.trim();
                if (!clean) return;
                const sess = onlineSessionRef.current;
                engineRef.current?.setOnlineTextEmote(clean.slice(0, 48));
                engineRef.current?.triggerChatReaction(sess?.playerId);
                if (sess) {
                  const senderName =
                    saveRef.current.nickname || cloudProfileRef.current?.nickname || 'Player';
                  void sendChatInFirestoreRoom(
                    sess.code,
                    sess.playerId,
                    senderName,
                    saveRef.current.clanTag ?? null,
                    clean,
                  );
                }
              }}
              onSendEmote={(text) => {
                const sess = onlineSessionRef.current;
                engineRef.current?.setOnlineTextEmote(text);
                engineRef.current?.triggerChatReaction(sess?.playerId);
                if (sess) {
                  const senderName =
                    saveRef.current.nickname || cloudProfileRef.current?.nickname || 'Player';
                  void triggerTextEmoteInFirestoreRoom(
                    sess.code,
                    sess.playerId,
                    senderName,
                    saveRef.current.clanTag ?? null,
                    text,
                  );
                }
              }}
              onTriggerAnimEmote={handleTriggerEmote}
              onLeave={() => {
                AudioEngine.playClick();
                handleLeaveFirestoreRoom();
              }}
            />
          )}
          {/* Floating 3D Boss HP Bar */}
          {bossTag && (
            <div
              data-testid="floating-boss-hp"
              className="fixed -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center gap-1"
              style={{ left: bossTag.x, top: bossTag.y }}
            >
              <div className="px-3 py-1.5 rounded-2xl bg-slate-950/92 border-2 border-rose-500 shadow-2xl flex flex-col items-center gap-1 min-w-[140px]">
                <div className="flex items-center justify-between w-full gap-2 text-[11px] font-black text-rose-200 uppercase">
                  <span>{TRANSLATIONS[save.language].hud.bossHpLabel}</span>
                  <span className="tabular-nums text-amber-300">
                    {bossTag.hp}/{bossTag.maxHp}
                  </span>
                </div>
                <div className="w-full grid grid-cols-3 gap-1">
                  {[0, 1, 2].map((seg) => (
                    <div
                      key={seg}
                      className={`h-2 rounded-full ${
                        seg < bossTag.hp ? 'bg-gradient-to-r from-rose-500 to-amber-400' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          {gameState === 'playing' && hud.tutorialState?.active && hud.tutorialState.step < 6 && (
            <TutorialHudGuide
              lang={save.language}
              state={hud.tutorialState}
              onExit={() => {
                AudioEngine.playClick();
                setTutorialCoinsAwarded(null);
                engineRef.current?.returnToLobby();
              }}
            />
          )}
          <MobileControls
            lang={save.language}
            onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
            onJump={() => engineRef.current?.triggerJump()}
            onDash={() => engineRef.current?.triggerDash()}
          />
        </>
      )}

      {/* 3D Podium Showcase Overlay (Solo or Online) */}
      {(gameState === 'podium' || gameState === 'online_podium') && (
        <div
          data-testid="podium-overlay"
          className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-4 sm:p-6 overflow-hidden"
        >
          {/* Projected Online Player Nickname Tags on Pedestals */}
          {gameState === 'online_podium' &&
            onlineTags.map((t) =>
              t.podiumPlace === 4 ? (
                <div
                  key={t.id}
                  data-testid="podium-fourth-place-tag"
                  className="fixed -translate-x-1/2 -translate-y-full pointer-events-none"
                  style={{ left: t.x, top: t.y }}
                >
                  <div className="px-2 py-0.5 rounded-lg bg-slate-950/45 border border-slate-400/25 flex items-center gap-1.5 whitespace-nowrap opacity-70">
                    <span className="text-[10px] font-bold text-slate-300/80">
                      {TRANSLATIONS[save.language].podium.fourthPlaceLabel}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-300/75">
                      · {formatNicknameWithTag(t.nickname, t.clanTag)}
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  key={t.id}
                  className="fixed -translate-x-1/2 -translate-y-full pointer-events-none"
                  style={{ left: t.x, top: t.y }}
                >
                  <div
                    className={`px-2.5 py-0.5 rounded-xl bg-slate-950/90 border-2 shadow-lg flex items-center gap-1.5 whitespace-nowrap ${
                      t.isSelf ? 'border-amber-400 text-amber-200' : 'border-slate-500 text-white'
                    }`}
                  >
                    {t.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span className="text-xs font-black">
                      {formatNicknameWithTag(t.nickname, t.clanTag)}
                    </span>
                    <span className="text-[11px] font-black text-amber-300 tabular-nums">
                      {t.weight}kg
                    </span>
                  </div>
                </div>
              ),
            )}

          {/* Top Banner */}
          {(() => {
            const myOnlineRow = onlineResults?.standings.find((s) => s.id === onlineSelfId);
            const onlineWon = onlineResults?.winnerTeam
              ? myOnlineRow?.team === onlineResults.winnerTeam
              : onlineResults?.winnerId === onlineSelfId;
            const isVictoryOutcome =
              gameState === 'online_podium'
                ? Boolean(onlineWon)
                : Boolean(runSummary && runSummary.victory);

            return (
              <div className="flex flex-col items-center pt-2 gap-1.5">
                <div
                  className={`bg-slate-950/90 border-2 rounded-2xl px-6 py-3 shadow-2xl flex items-center gap-3 ${
                    isVictoryOutcome
                      ? 'border-amber-400 animate-podium-victory'
                      : 'border-rose-500 animate-podium-defeat'
                  }`}
                >
                  <Trophy
                    className={`w-7 h-7 shrink-0 ${
                      isVictoryOutcome ? 'text-amber-300' : 'text-rose-400'
                    }`}
                  />
                  <div className="flex flex-col items-center leading-tight">
                    <span
                      className={`text-xl sm:text-3xl font-black tracking-wider uppercase ${
                        isVictoryOutcome ? 'text-amber-200' : 'text-rose-200'
                      }`}
                    >
                      {isVictoryOutcome
                        ? TRANSLATIONS[save.language].podium.titleVictory
                        : TRANSLATIONS[save.language].podium.titleDefeat}
                    </span>
                    {gameState === 'online_podium' && (
                      <span className="text-[10px] sm:text-xs font-extrabold tracking-widest uppercase text-slate-300">
                        {TRANSLATIONS[save.language].podium.titleMultiplayer}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Bottom Summary + Continue CTA */}
          <div className="pointer-events-auto flex flex-col items-center gap-2.5 pb-2">
            {gameState === 'online_podium' && onlineResults && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {onlineResults.standings.slice(0, 3).map((rp) => (
                  <div
                    key={rp.id}
                    className={`px-3 py-1.5 rounded-xl bg-slate-950/90 border text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg ${
                      rp.place === 1
                        ? 'border-amber-400 text-amber-200'
                        : 'border-slate-600 text-white'
                    }`}
                  >
                    <span className="text-amber-400">#{rp.place}</span>
                    <span>{formatNicknameWithTag(rp.nickname, rp.clanTag)}</span>
                    <span className="text-sky-300 tabular-nums">{rp.weight}kg</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              data-testid="podium-continue-btn"
              onClick={() => {
                AudioEngine.playClick();
                engineRef.current?.proceedFromPodium();
              }}
              className="px-7 py-3 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 font-black text-base sm:text-lg border-2 border-amber-100 shadow-[0_5px_0_#9a3412] active:translate-y-0.5 flex items-center gap-2 cursor-pointer hover:brightness-105"
            >
              <span>{TRANSLATIONS[save.language].podium.continueToResults}</span>
              <ArrowRight className="w-5 h-5 stroke-[3]" />
            </button>
          </div>
        </div>
      )}

      {/* Online Match Results Modal (with fallback snapshot if results delayed) */}
      {gameState === 'online_results' && (
        <OnlineResultsModal
          results={
            onlineResults ?? {
              mode: onlineRoom?.mode ?? 'team_battle',
              teamFormat: onlineRoom?.teamFormat,
              ruleMode: onlineRoom?.ruleMode,
              winnerId: null,
              winnerTeam: null,
              teamWeights: { red: 0, blue: 0 },
              standings: (onlineRoom?.players ?? []).map((p, idx) => ({
                id: p.id,
                nickname: p.nickname,
                clanTag: p.clanTag,
                characterId: p.characterId,
                skinId: p.skinId,
                petId: p.petId,
                team: p.team,
                place: idx + 1,
                weight: p.weight,
                maxWeight: p.maxWeight,
                score: p.score,
                burgersEaten: p.burgersEaten,
                junkEaten: p.junkEaten,
                hitsTaken: p.hitsTaken,
                alive: p.alive,
                coinsEarned: 0,
                titleKey: 'survivor' as const,
                isBot: p.isBot,
              })),
            }
          }
          selfId={onlineSelfId}
          lang={save.language}
          trophySummary={onlineTrophySummary}
          onOpenCases={() => {
            AudioEngine.playClick();
            handleLeaveFirestoreRoom();
            setActiveModal('cases');
          }}
          onRematch={() => {
            AudioEngine.playClick();
            const sess = onlineSessionRef.current;
            if (sess) void rematchInFirestoreRoom(sess.code, sess.playerId);
          }}
          onExit={() => {
            AudioEngine.playClick();
            handleLeaveFirestoreRoom();
          }}
        />
      )}

      {/* Lobby Modals */}
      {(activeModal === 'characters' || activeModal === 'shop' || activeModal === 'maps') && (
        <CharacterShopModal
          initialTab={activeModal}
          initialCharacterFilter={activeModal === 'shop' ? shopCharFilter : null}
          save={save}
          previewSkinId={previewSkinId}
          previewTrailId={previewTrailId}
          previewPetId={previewPetId}
          onPreviewSkin={handlePreviewSkin}
          onPreviewTrail={setPreviewTrailId}
          onPreviewPet={setPreviewPetId}
          onPreviewWalkModeChange={setPreviewWalkMode}
          onClose={() => {
            setShopCharFilter(null);
            handleCloseShopModal();
          }}
          onSelectCharacter={handleSelectCharacter}
          onBuyOrSelectSkin={handleBuyOrSelectSkin}
          onBuyOrSelectMap={handleBuyOrSelectMap}
          onBuyOrSelectTrail={handleBuyOrSelectTrail}
          onBuyOrTogglePet={handleBuyOrTogglePet}
          onOpenCalendar={() => {
            AudioEngine.playClick();
            setPreviewPetId(null);
            setActiveModal('calendar');
          }}
          onOpenIndex={() => {
            AudioEngine.playClick();
            setPreviewPetId(null);
            setActiveModal('index');
          }}
          onBuyEmote={handleBuyEmote}
          onSelectVictoryAnim={handleSelectVictoryAnim}
          onSelectDefeatAnim={handleSelectDefeatAnim}
          onPreviewEndAnim={setPreviewEndAnimId}
          onTriggerEmote={handlePreviewEmoteInLocker}
          onToggleCosmetic={handleToggleCosmetic}
          onOpenPromoCodes={() => {
            AudioEngine.playClick();
            setActiveModal('promo');
          }}
        />
      )}

      {activeModal === 'index' && (
        <CharacterIndexModal
          save={save}
          onClaimCharacterReward={handleClaimCharacterIndexReward}
          onClaimMasterPet={handleClaimMasterIndexPet}
          onJumpToShopSkin={handleJumpToShopSkin}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'quests' && (
        <QuestsAchievementsModal
          save={save}
          onClaimQuest={handleClaimQuest}
          onClaimSpecialChallenge={handleClaimSpecialChallenge}
          onPlaySpecialMode={() => {
            AudioEngine.playClick();
            setLobbyOnlineSelected(false);
            updateSave((prev) => ({ ...prev, selectedMode: 'special' }));
            setActiveModal(null);
          }}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'wheel' && (
        <WheelModal
          save={save}
          onSpin={handleSpinWheel}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'promo' && (
        <PromoCodeModal
          save={save}
          cloudNickname={cloudProfile?.nickname ?? null}
          onRedeemed={(updatedSave) => {
            setSave(updatedSave);
            SaveSystem.save(updatedSave);
          }}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'cases' && (
        <CasesModal
          save={save}
          onSaveUpdated={(nextSave) => {
            setSave(nextSave);
            SaveSystem.save(nextSave);
          }}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          save={save}
          onInspectPlayer={(nick) => setProfileTarget({ nickname: nick })}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'friends' && cloudProfile && (
        <FriendsModal
          save={save}
          myNickname={cloudProfile.nickname}
          incomingRequests={incomingFriendRequests}
          unreadBySender={unreadDmState.bySender}
          currentRoomCode={onlineRoom?.code ?? null}
          initialChatPeerNickname={chatPeerNickname}
          onOpenProfile={(nick) => setProfileTarget({ nickname: nick })}
          onJoinRoomCode={handleJoinRoomCodeFromDm}
          onInviteToLobby={handleInviteFriendToLobby}
          onInviteToParty={handleInviteToParty}
          onClose={() => {
            AudioEngine.playClick();
            setChatPeerNickname(null);
            setActiveModal(null);
          }}
        />
      )}

      {profileTarget && (
        <PlayerProfileModal
          nickname={profileTarget.nickname}
          currentUserNickname={cloudProfile?.nickname ?? null}
          currentUserCoins={save.coins}
          currentRoomCode={onlineRoom?.code ?? null}
          isFriend={Boolean(
            cloudProfile?.friends?.some(
              (f) => f.trim().toLowerCase() === profileTarget.nickname.trim().toLowerCase(),
            ),
          )}
          isBot={profileTarget.isBot}
          botFallback={profileTarget.botFallback}
          lang={save.language}
          onClose={() => {
            AudioEngine.playClick();
            setProfileTarget(null);
          }}
          onOpenChat={
            cloudProfile
              ? (nick) => {
                  setProfileTarget(null);
                  setChatPeerNickname(nick);
                  setActiveModal('friends');
                }
              : undefined
          }
          onAddFriend={
            cloudProfile
              ? async (nick) => {
                  await sendFriendRequest(cloudProfile.nickname, nick);
                }
              : undefined
          }
          onInviteToLobby={
            cloudProfile
              ? async (nick) => {
                  await handleInviteFriendToLobby(nick.toLowerCase());
                }
              : undefined
          }
          onCoinsSpent={(newCoins) => {
            updateSave((prev) => ({ ...prev, coins: newCoins }));
          }}
          onSaveStatusMotto={
            cloudProfile
              ? async (motto) => {
                  const res = await updatePlayerStatusMotto(cloudProfile.nickname, motto);
                  updateSave((prev) => ({ ...prev, statusMotto: res.statusMotto }));
                  setCloudProfile((prev) =>
                    prev
                      ? {
                          ...prev,
                          statusMotto: res.statusMotto,
                          saveData: { ...prev.saveData, statusMotto: res.statusMotto },
                        }
                      : prev,
                  );
                  return res.statusMotto;
                }
              : undefined
          }
        />
      )}

      {activeModal === 'clans' && (
        <ClansModal
          save={save}
          myNickname={cloudProfile?.nickname ?? null}
          incomingInvites={clanInvites}
          onClanUpdated={handleClanUpdated}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'calendar' && (
        <LoginCalendarModal
          save={save}
          onClaim={handleClaimLoginCalendar}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          save={save}
          cloudNickname={cloudProfile?.nickname ?? null}
          onUpdateAudio={(audio) => updateSave((prev) => ({ ...prev, audio }))}
          onChangeLang={handleChangeLang}
          onUpdateKeybinding={(action: KeyAction, code: string) => {
            AudioEngine.playClick();
            updateSave((prev) => {
              const current = { ...DEFAULT_KEYBINDINGS, ...prev.keybindings };
              const previousCode = current[action];
              if (previousCode === code) return prev;
              const next = { ...current, [action]: code };
              // Swap if another action already uses this key code
              for (const k of Object.keys(current) as KeyAction[]) {
                if (k !== action && current[k] === code) {
                  next[k] = previousCode;
                }
              }
              return { ...prev, keybindings: next };
            });
          }}
          onResetKeybindings={() => {
            AudioEngine.playClick();
            updateSave((prev) => ({
              ...prev,
              keybindings: { ...DEFAULT_KEYBINDINGS },
            }));
          }}
          onResetSave={handleConfirmResetSave}
          onDeleteAccount={handleDeleteAccount}
          onLogout={cloudProfile ? handleLogout : undefined}
          onClose={() => {
            AudioEngine.playClick();
            setActiveModal(null);
          }}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <PauseModal
          lang={save.language}
          onResume={handleResume}
          onRestart={handleStartGame}
          onToLobby={handleToLobby}
        />
      )}

      {/* Game Over / Victory Results Modal */}
      {gameState === 'gameover' && runSummary && (
        <ResultModal
          summary={runSummary}
          lang={save.language}
          onPlayAgain={handleStartGame}
          onToLobby={handleToLobby}
        />
      )}

      {/* Cloud Auto-Login Boot Splash */}
      {!showSplash && authBooting && !isAutostartRef.current && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90">
          <div className="px-6 py-4 rounded-2xl bg-slate-900 border-2 border-amber-400/80 text-amber-300 font-black text-sm tracking-wide shadow-2xl">
            {TRANSLATIONS[save.language].auth.loading}
          </div>
        </div>
      )}

      {/* Cloud Account Register / Login Modal */}
      {!showSplash && !authBooting && !cloudProfile && !isAutostartRef.current && (
        <AuthModal
          save={save}
          lockedNickname={lockedNickname}
          onChangeLang={handleChangeLang}
          onAuthenticated={(saveData, profile, isNewAccount) => {
            const syncedSave: SaveData = {
              ...saveData,
              clanId: profile.clanId ?? null,
              clanTag: profile.clanTag ?? null,
            };
            skipNextCloudSyncRef.current = true;
            setSave(syncedSave);
            SaveSystem.save(syncedSave);
            setCloudProfile(profile);
            if (isNewAccount && !syncedSave.tutorialCompleted) {
              setTutorialPromptOpen(true);
            }
          }}
        />
      )}

      {/* Tutorial New-Account Prompt */}
      {gameState === 'title' &&
        !showSplash &&
        !authBooting &&
        Boolean(cloudProfile) &&
        tutorialPromptOpen &&
        tutorialStage1Step === null && (
          <TutorialPromptModal
            lang={save.language}
            onStartTutorial={() => {
              AudioEngine.playClick();
              setTutorialPromptOpen(false);
              setActiveModal(null);
              setTutorialStage1Step(0);
            }}
            onSkip={() => {
              AudioEngine.playClick();
              setTutorialPromptOpen(false);
            }}
          />
        )}

      {/* Tutorial Stage 1: Main Menu Spotlight Guide */}
      {gameState === 'title' && tutorialStage1Step !== null && (
        <TutorialSpotlightOverlay
          lang={save.language}
          stepIndex={tutorialStage1Step}
          onNext={() => {
            AudioEngine.playClick();
            setTutorialStage1Step((prev) => (prev === null ? null : prev + 1));
          }}
          onStartPractice={() => {
            AudioEngine.playStartConfirm();
            setTutorialStage1Step(null);
            setActiveModal(null);
            setTutorialCoinsAwarded(null);
            tutorialRewardProcessedRef.current = false;
            engineRef.current?.startTutorial();
          }}
          onSkip={() => {
            AudioEngine.playClick();
            setTutorialStage1Step(null);
          }}
        />
      )}

      {/* Tutorial Stage 2 Completion Reward Modal */}
      {gameState === 'playing' && hud.tutorialState?.active && hud.tutorialState.step === 6 && (
        <TutorialCompleteModal
          lang={save.language}
          coinsAwarded={tutorialCoinsAwarded ?? 0}
          onReturnToMenu={() => {
            AudioEngine.playClick();
            setTutorialCoinsAwarded(null);
            engineRef.current?.returnToLobby();
          }}
        />
      )}

      {/* Fullscreen Two-Stage Startup Splash Screen */}
      {showSplash && (
        <SplashScreen
          lang={save.language}
          onComplete={() => {
            AudioEngine.stopSplashAudio();
            setShowSplash(false);
            AudioEngine.unlock();
            AudioEngine.startMusic('lobby');
          }}
        />
      )}

      {/* Fullscreen Brawl Stars-style Party Invitation Overlay */}
      {incomingPartyInvite && (
        <PartyInviteModal
          invite={incomingPartyInvite}
          lang={save.language}
          onAccept={handleAcceptPartyInvite}
          onDecline={(invite, muteFor5Min) => {
            if (muteFor5Min) {
              handleMutePartyInvite(invite);
            } else {
              handleDismissPartyInvite(invite);
            }
          }}
        />
      )}

      {/* In-app Party Mute Notice Toast */}
      {partyMuteToast && (
        <div
          data-testid="party-mute-toast"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[99999] px-4 py-2.5 rounded-2xl bg-slate-950/95 border-2 border-[#fbbf24] text-slate-100 font-black text-xs sm:text-sm shadow-2xl pointer-events-none"
        >
          🔕 {partyMuteToast}
        </div>
      )}

      {/* Dramatic 1.5s Full Progress Reset Overlay */}
      {resetAnimState?.active && (
        <div
          data-testid="reset-dramatic-overlay"
          className="fixed inset-0 z-[120] pointer-events-none flex items-center justify-center p-4"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.35)_0%,rgba(190,18,60,0.65)_65%,rgba(127,29,29,0.92)_100%)] animate-reset-red-flash" />
          <div className="relative z-10 max-w-xl w-full rounded-3xl bg-slate-950/95 border-[3px] border-rose-500 px-6 py-5 text-center shadow-[0_0_60px_rgba(244,63,94,0.85)] animate-reset-banner-slam">
            <div className="text-xl sm:text-3xl font-black uppercase tracking-wider text-rose-100 drop-shadow-[0_2px_10px_rgba(244,63,94,0.9)]">
              {TRANSLATIONS[save.language].settingsLabels.resetBannerText}
            </div>
          </div>
        </div>
      )}

      {/* Farewell Overlay After Account Deletion */}
      {deleteFarewellActive && (
        <div
          data-testid="delete-account-farewell-overlay"
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/95 backdrop-blur-md p-6"
        >
          <div className="max-w-md w-full rounded-3xl bg-gradient-to-b from-slate-900 to-rose-950/70 border-2 border-rose-400/70 px-6 py-8 text-center shadow-[0_24px_80px_rgba(244,63,94,0.35)] space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/20 border border-rose-400/60 flex items-center justify-center text-3xl">
              👋
            </div>
            <h2 className="text-2xl font-black text-white tracking-wide">
              {TRANSLATIONS[save.language].deleteAccount.farewellTitle}
            </h2>
            <p className="text-sm font-bold text-rose-200/90">
              {TRANSLATIONS[save.language].deleteAccount.farewellSubtitle}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
