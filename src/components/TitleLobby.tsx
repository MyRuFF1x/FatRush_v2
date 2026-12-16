import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  BookOpen,
  Box,
  CalendarDays,
  Check,
  Coins,
  Cpu,
  Crown,
  Disc3,
  Flame,
  Gift,
  Globe,
  GraduationCap,
  Hand,
  Map as MapIcon,
  Music,
  Play,
  RotateCw,
  Settings,
  Shield,
  ShoppingBag,
  Smile,
  Sparkles,
  Swords,
  Ticket,
  Trophy,
  User,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { DEFAULT_KEYBINDINGS, EMOTES, GAME_CONSTANTS, MAPS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import {
  formatKeyCodeLabel,
  formatNicknameWithTag,
  getEmoteDisplayKey,
  getLeagueProgress,
  RARITY_COLORS,
} from '../game/rules';
import { ensureThumbnailsGenerated, getMapThumbnail } from '../game/SkinThumbnails';
import { LanguageFlagIcon, LanguageModal } from './LanguageSelector';
import {
  EmoteAnimId,
  GameMode,
  Language,
  LivePresenceCounts,
  LobbyInviteItem,
  PartyState,
  ProjectedMainLobbyTag,
  SaveData,
} from '../game/types';
import { createEmptyLivePresenceCounts } from '../game/FirebaseService';

type LobbyModalKey =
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
  | 'promo'
  | 'settings';

interface TitleLobbyProps {
  save: SaveData;
  cloudNickname?: string | null;
  mainLobbyTag?: ProjectedMainLobbyTag | null;
  onlinePlayersCount?: number;
  livePresence?: LivePresenceCounts;
  unreadDmCount?: number;
  coinCounterOverride?: { value: number; resetting: boolean } | null;
  pendingFriendRequestsCount?: number;
  clanInvitesCount?: number;
  canClaimCalendar?: boolean;
  incomingLobbyInvite?: LobbyInviteItem | null;
  party?: PartyState | null;
  onAcceptLobbyInvite?: (invite: LobbyInviteItem) => void;
  onDismissLobbyInvite?: (invite: LobbyInviteItem) => void;
  onLeaveParty?: () => void;
  onOpenOwnProfile?: () => void;
  onStart: () => void;
  onStartRanked?: () => void;
  onSelectRankedFormat?: (format: '1v1' | '2v2') => void;
  onOpenOnline: () => void;
  onOpenWheel: () => void;
  onStartTutorial: () => void;
  onlineModeSelected?: boolean;
  onSelectOnlineMode?: () => void;
  onSelectMode: (mode: GameMode) => void;
  onChangeLang: (lang: Language) => void;
  onToggleMute: () => void;
  emoteCooldownLeft: number;
  onTriggerEmote: (emoteId: EmoteAnimId) => void;
  onOpenModal: (modal: LobbyModalKey) => void;
}

interface NavTileDef {
  key: Exclude<LobbyModalKey, 'settings'> | 'wheel';
  label: string;
  icon: React.ReactNode;
  gradient: string;
  bottomBorder: string;
  textColor?: string;
  badgeCount?: number;
  badgeText?: string;
  badgeTone?: 'rose' | 'emerald';
  isWheel?: boolean;
}

export const TitleLobby: React.FC<TitleLobbyProps> = ({
  save,
  cloudNickname,
  mainLobbyTag,
  onlinePlayersCount = 1,
  livePresence,
  unreadDmCount = 0,
  coinCounterOverride,
  pendingFriendRequestsCount = 0,
  clanInvitesCount = 0,
  canClaimCalendar = false,
  incomingLobbyInvite,
  party,
  onAcceptLobbyInvite,
  onDismissLobbyInvite,
  onLeaveParty,
  onOpenOwnProfile,
  onStart,
  onStartRanked,
  onSelectRankedFormat,
  onOpenOnline,
  onOpenWheel,
  onStartTutorial,
  onlineModeSelected = false,
  onSelectOnlineMode,
  onSelectMode,
  onChangeLang,
  onToggleMute,
  emoteCooldownLeft,
  onTriggerEmote,
  onOpenModal,
}) => {
  const dict = TRANSLATIONS[save.language];
  const presence = livePresence ?? createEmptyLivePresenceCounts();
  const displayTotalOnline = Math.max(1, livePresence ? presence.totalOnline : onlinePlayersCount);
  const modes: GameMode[] = ['endless', 'special'];
  const rankedFmt: '1v1' | '2v2' = save.rankedFormat === '2v2' ? '2v2' : '1v1';
  const [thumbsReady, setThumbsReady] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [modePickerOpen, setModePickerOpen] = useState(false);

  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
  }, []);

  const kb = save.keybindings ?? DEFAULT_KEYBINDINGS;
  const playHoverSound = () => AudioEngine.playHover();

  const currentMapDef = MAPS[save.selectedMap];
  const currentMapInfo = dict.mapsData[save.selectedMap];
  const currentMapRarity = RARITY_COLORS[currentMapDef.rarity];
  const mapThumb = thumbsReady ? getMapThumbnail(save.selectedMap) : null;
  const activeSkinName = dict.skinsNames[save.selectedSkins[save.selectedCharacter]] || '';
  const isFreeWheelReady = Date.now() >= (save.wheel?.nextFreeSpinAt ?? 0);
  const specialChallengeDesc =
    dict.questsLabels.specialChallenges[save.specialChallenge?.challengeId ?? 'sc_1'] ?? '';

  const leagueProg = getLeagueProgress(save.trophies ?? 0);
  const displayNick = (cloudNickname || save.nickname || 'Player').trim() || 'Player';
  const freeCasesCount =
    Math.max(0, Math.floor(save.casesInventory?.burger_box ?? 0)) +
    Math.max(0, Math.floor(save.casesInventory?.neon_case ?? 0)) +
    Math.max(0, Math.floor(save.casesInventory?.gold_safe ?? 0));

  const moveKeysLabel = `${formatKeyCodeLabel(kb.moveForward, save.language)}${formatKeyCodeLabel(kb.moveLeft, save.language)}${formatKeyCodeLabel(kb.moveBackward, save.language)}${formatKeyCodeLabel(kb.moveRight, save.language)}`;
  const jumpKeyLabel = formatKeyCodeLabel(kb.jump, save.language);
  const dashKeyLabel = formatKeyCodeLabel(kb.dash, save.language);
  const pauseKeyLabel = formatKeyCodeLabel(kb.pause, save.language);
  const dynamicControlHint = `${moveKeysLabel} / ${dict.lobby.hintArrows} — ${dict.lobby.hintMove} · ${jumpKeyLabel} — ${dict.lobby.hintJump} · ${dashKeyLabel} — ${dict.lobby.hintDash} · ${pauseKeyLabel} — ${dict.lobby.hintPause}`;

  const leftTiles: NavTileDef[] = [
    {
      key: 'characters',
      label: dict.characters,
      icon: <User className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-violet-400 via-purple-600 to-indigo-800',
      bottomBorder: 'border-b-black/45',
    },
    {
      key: 'shop',
      label: dict.shop,
      icon: <ShoppingBag className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-amber-400 via-orange-500 to-amber-700',
      bottomBorder: 'border-b-black/45',
    },
    {
      key: 'cases',
      label: dict.casesModal.button,
      icon: <Box className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-rose-400 via-orange-500 to-red-700',
      bottomBorder: 'border-b-black/45',
      badgeCount: freeCasesCount > 0 ? freeCasesCount : undefined,
      badgeTone: 'emerald',
    },
    {
      key: 'maps',
      label: dict.maps,
      icon: <MapIcon className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-emerald-400 via-teal-500 to-emerald-800',
      bottomBorder: 'border-b-black/45',
    },
    {
      key: 'clans',
      label: dict.clans.button,
      icon: <Shield className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-orange-400 via-red-600 to-rose-800',
      bottomBorder: 'border-b-black/45',
      badgeCount: clanInvitesCount,
    },
    {
      key: 'index',
      label: dict.indexAlbum.button,
      icon: <BookOpen className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-cyan-400 via-sky-500 to-blue-700',
      bottomBorder: 'border-b-black/45',
    },
  ];

  const rightTiles: NavTileDef[] = [
    {
      key: 'leaderboard',
      label: dict.leaderboard,
      icon: <Trophy className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-sky-400 via-blue-600 to-indigo-800',
      bottomBorder: 'border-b-black/45',
    },
    {
      key: 'friends',
      label: dict.friendsBtn,
      icon: <UserPlus className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-teal-400 via-cyan-600 to-sky-800',
      bottomBorder: 'border-b-black/45',
      badgeCount: pendingFriendRequestsCount + unreadDmCount,
    },
    {
      key: 'quests',
      label: dict.quests,
      icon: <Award className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-pink-400 via-rose-600 to-red-800',
      bottomBorder: 'border-b-black/45',
    },
    {
      key: 'wheel',
      label: dict.wheel.button,
      icon: <Gift className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-lime-400 via-emerald-500 to-green-700',
      bottomBorder: 'border-b-black/45',
      badgeText: isFreeWheelReady ? 'FREE' : undefined,
      isWheel: true,
    },
    {
      key: 'calendar',
      label: dict.loginCalendar.button,
      icon: <CalendarDays className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-yellow-400 via-amber-500 to-orange-700',
      bottomBorder: 'border-b-black/45',
      badgeText: canClaimCalendar ? '!' : undefined,
    },
    {
      key: 'promo',
      label: dict.promo.lobbyBtn,
      icon: <Ticket className="w-10 h-10 stroke-[2.4]" />,
      gradient: 'from-fuchsia-500 via-purple-600 to-amber-600',
      bottomBorder: 'border-b-black/45',
    },
  ];

  const renderTileButton = (tile: NavTileDef) => {
    const showBadge = (tile.badgeCount ?? 0) > 0 || Boolean(tile.badgeText);
    const isEmeraldBadge = tile.badgeTone === 'emerald';
    return (
      <button
        key={tile.key}
        type="button"
        data-tutorial-id={tile.key}
        data-testid={tile.isWheel ? 'open-wheel-btn' : `nav-tile-${tile.key}`}
        onMouseEnter={playHoverSound}
        onClick={() => {
          if (tile.isWheel) onOpenWheel();
          else onOpenModal(tile.key as LobbyModalKey);
        }}
        className={`group relative rounded-2xl bg-gradient-to-b ${tile.gradient} border-2 border-white/45 border-b-[5px] border-b-black/45 text-white px-2.5 py-2 shadow-xl hover:-translate-y-0.5 active:translate-y-0.5 transition-all cursor-pointer flex flex-col items-center justify-center gap-1 min-w-[104px] min-h-[96px]`}
      >
        {showBadge && (
          <span
            className={`absolute -top-2 -right-1.5 px-1.5 py-0.5 rounded-full border border-white text-[10px] font-black shadow z-10 ${
              isEmeraldBadge ? 'bg-emerald-500 animate-pulse text-slate-950' : 'bg-rose-600 text-white'
            }`}
          >
            {tile.badgeText ?? tile.badgeCount}
          </span>
        )}
        <div className="drop-shadow-[0_3px_0_rgba(0,0,0,0.45)] transition-transform group-hover:scale-110 shrink-0">
          {tile.icon}
        </div>
        <span className="font-black text-[14px] uppercase tracking-tight leading-tight text-center truncate max-w-[96px] [text-shadow:0_2px_0_#000]">
          {tile.label}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5 z-10 overflow-hidden">
      {/* FLOATING GLOWING 3D CHARACTER NAMEPLATE (CENTER STAGE) */}
      {mainLobbyTag?.visible && (
        <button
          type="button"
          data-testid="lobby-3d-character-tag"
          onMouseEnter={playHoverSound}
          onClick={() => onOpenOwnProfile?.()}
          style={{ left: mainLobbyTag.x, top: mainLobbyTag.y }}
          className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer group z-20 flex flex-col items-center gap-1 transition-transform hover:scale-105"
        >
          <div
            className="px-3.5 py-1.5 rounded-2xl bg-slate-950/90 border-2 shadow-[0_0_24px_rgba(251,191,36,0.45)] flex items-center gap-2 whitespace-nowrap backdrop-blur-sm"
            style={{ borderColor: leagueProg.current.primaryColor }}
          >
            <span className="text-base leading-none">{leagueProg.current.badgeIcon}</span>
            <span className="font-black text-xs sm:text-sm text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]">
              {formatNicknameWithTag(mainLobbyTag.nickname, mainLobbyTag.clanTag)}
            </span>
            <span className="px-1.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/60 text-[11px] font-black text-amber-300 tabular-nums">
              🏆 {mainLobbyTag.trophies}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-slate-950/85 border border-white/20 text-[9px] font-black uppercase tracking-wider text-sky-200 opacity-85 group-hover:opacity-100 transition">
            {dict.lobby.clickCharacterHint}
          </span>
        </button>
      )}

      {/* TOP BAR */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Compact FAT RUSH Logo, Clickable League Profile Card, Online Players Counter & Mode Selector */}
        <div className="pointer-events-auto w-full sm:max-w-[360px] flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <div className="animate-fat-logo select-none shrink-0">
              <svg
                viewBox="0 0 380 144"
                className="w-32 sm:w-44 h-auto drop-shadow-[0_8px_12px_rgba(15,23,42,0.6)] overflow-visible"
                role="img"
                aria-label={dict.appTitle}
              >
                <defs>
                  <linearGradient id="fatGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="48%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#ea580c" />
                  </linearGradient>
                  <linearGradient id="fatGoldRush" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="52%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#dc2626" />
                  </linearGradient>
                  <linearGradient id="burgerBun" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fcd34d" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>

                <polygon points="316,14 303,38 318,38 308,60 336,30 320,30" fill="#fde047" stroke="#172554" strokeWidth="3.5" strokeLinejoin="round" />
                <polygon points="342,36 333,51 344,51 337,65 356,45 345,45" fill="#fb923c" stroke="#172554" strokeWidth="3" strokeLinejoin="round" />

                <g transform="translate(0, 7)">
                  <text
                    x="196"
                    y="66"
                    textAnchor="middle"
                    fontFamily="'Arial Black', 'Impact', system-ui, sans-serif"
                    fontWeight="900"
                    fontSize="66"
                    letterSpacing="4"
                    fill="#0f172a"
                    stroke="#0f172a"
                    strokeWidth="16"
                    strokeLinejoin="round"
                  >
                    FAT
                  </text>
                  <text
                    x="196"
                    y="126"
                    textAnchor="middle"
                    fontFamily="'Arial Black', 'Impact', system-ui, sans-serif"
                    fontWeight="900"
                    fontSize="64"
                    letterSpacing="3"
                    fill="#0f172a"
                    stroke="#0f172a"
                    strokeWidth="16"
                    strokeLinejoin="round"
                  >
                    RUSH
                  </text>
                </g>

                <text
                  x="196"
                  y="66"
                  textAnchor="middle"
                  fontFamily="'Arial Black', 'Impact', system-ui, sans-serif"
                  fontWeight="900"
                  fontSize="66"
                  letterSpacing="4"
                  fill="url(#fatGold)"
                  stroke="#172554"
                  strokeWidth="14"
                  strokeLinejoin="round"
                  style={{ paintOrder: 'stroke fill' }}
                >
                  FAT
                </text>
                <text
                  x="196"
                  y="126"
                  textAnchor="middle"
                  fontFamily="'Arial Black', 'Impact', system-ui, sans-serif"
                  fontWeight="900"
                  fontSize="64"
                  letterSpacing="3"
                  fill="url(#fatGoldRush)"
                  stroke="#172554"
                  strokeWidth="14"
                  strokeLinejoin="round"
                  style={{ paintOrder: 'stroke fill' }}
                >
                  RUSH
                </text>

                <g transform="translate(18, 44) rotate(-14)">
                  <ellipse cx="32" cy="24" rx="28" ry="15" fill="url(#burgerBun)" stroke="#172554" strokeWidth="4" />
                  <circle cx="22" cy="18" r="2.2" fill="#fef9c3" />
                  <circle cx="33" cy="16" r="2.2" fill="#fef9c3" />
                  <circle cx="43" cy="19" r="2.2" fill="#fef9c3" />
                  <path d="M 6 32 Q 16 26 26 32 Q 36 38 46 31 Q 54 27 59 33" fill="none" stroke="#22c55e" strokeWidth="6" strokeLinecap="round" />
                  <rect x="6" y="34" width="52" height="10" rx="5" fill="#78350f" stroke="#172554" strokeWidth="3.5" />
                  <polygon points="16,35 30,35 23,44" fill="#facc15" />
                  <polygon points="34,35 48,35 41,44" fill="#facc15" />
                  <rect x="8" y="44" width="48" height="10" rx="5" fill="url(#burgerBun)" stroke="#172554" strokeWidth="3.5" />
                </g>
              </svg>
            </div>

            {/* Live Online Players Counter + Active Skin Pill */}
            <div className="flex flex-col gap-1 min-w-0">
              <div
                data-testid="online-players-counter"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/90 border border-emerald-400/60 text-[10px] sm:text-[11px] font-black text-emerald-200 shadow"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="truncate tabular-nums">
                  {displayTotalOnline} {dict.lobby.onlinePlayersSuffix}
                </span>
              </div>
              {activeSkinName && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 border border-yellow-100 border-b-2 border-b-amber-800 text-[10px] font-black text-slate-950 shadow truncate max-w-[175px]">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span className="truncate">{activeSkinName}</span>
                </span>
              )}
            </div>
          </div>

          {/* Clickable Profile & Ranked League Card */}
          <button
            type="button"
            data-testid="lobby-profile-card"
            onMouseEnter={playHoverSound}
            onClick={() => onOpenOwnProfile?.()}
            className="w-full rounded-2xl bg-slate-950/90 hover:bg-slate-900 border-2 border-b-4 p-2.5 shadow-xl flex items-center gap-2.5 text-left cursor-pointer transition group"
            style={{ borderColor: leagueProg.current.primaryColor }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border border-white/25 shadow-inner"
              style={{
                background: `linear-gradient(135deg, ${leagueProg.current.primaryColor}45, ${leagueProg.current.secondaryColor}85)`,
              }}
            >
              {leagueProg.current.badgeIcon}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-xs sm:text-sm text-white truncate flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{formatNicknameWithTag(displayNick, save.clanTag)}</span>
                </span>
                <span className="text-[10px] font-black text-sky-300 uppercase shrink-0 opacity-80 group-hover:opacity-100">
                  {dict.lobby.profileHint} →
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                <span style={{ color: leagueProg.current.accentColor }}>
                  {dict.leagues.names[leagueProg.current.id]}
                </span>
                <span className="text-amber-300 tabular-nums">🏆 {leagueProg.trophies}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${leagueProg.progressPct}%`,
                    backgroundColor: leagueProg.current.primaryColor,
                  }}
                />
              </div>
            </div>
          </button>

          {/* Compact Mode Selector + Featured Ranked Card */}
          <div
            data-tutorial-id="modes"
            className="bg-slate-950/90 border-2 border-slate-600/70 border-b-4 border-b-slate-950 rounded-2xl p-2 flex flex-col gap-1.5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1">
                <Swords className="w-3 h-3 text-amber-300" />
                <span>{dict.lobby.modePickerTitle}</span>
              </span>
              <button
                type="button"
                data-testid="open-mode-picker-btn"
                onMouseEnter={playHoverSound}
                onClick={() => {
                  AudioEngine.playClick();
                  setModePickerOpen(true);
                }}
                className="px-2 py-0.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 text-[9px] font-black uppercase tracking-wider text-amber-300 cursor-pointer transition"
              >
                {dict.shopLabels.select}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {modes.map((m) => {
                const active = !onlineModeSelected && save.selectedMode === m;
                const isSpecial = m === 'special';
                const modeLiveCount = isSpecial ? presence.specialCount : presence.classicCount;
                return (
                  <button
                    key={m}
                    type="button"
                    data-testid={`mode-btn-${m}`}
                    onMouseEnter={playHoverSound}
                    onClick={() => onSelectMode(m)}
                    className={`relative px-1.5 pt-1 pb-1.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wide leading-[1.15] border border-b-[3px] transition cursor-pointer flex flex-col items-center justify-between gap-1 text-center min-h-[54px] ${
                      active
                        ? isSpecial
                          ? 'bg-gradient-to-b from-fuchsia-300 via-purple-500 to-indigo-700 border-fuchsia-200/80 border-b-purple-950 text-white shadow-lg ring-1 ring-amber-200/80'
                          : 'bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 border-yellow-100 border-b-orange-800 text-slate-950 shadow-lg'
                        : isSpecial
                          ? 'bg-gradient-to-b from-purple-900/95 to-fuchsia-950/95 border-amber-400/60 border-b-purple-950 text-amber-200 hover:brightness-115'
                          : 'bg-gradient-to-b from-slate-800 to-slate-900 border-slate-600/80 border-b-slate-950 text-slate-200 hover:brightness-115'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      {isSpecial && save.specialChallenge?.completed ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0 stroke-[3]" />
                      ) : (
                        <span />
                      )}
                      <span
                        data-testid={`inline-live-count-${isSpecial ? 'special' : 'classic'}`}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-950/85 border border-emerald-400/50 text-[9px] font-black text-emerald-200 tabular-nums leading-none shadow-sm"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span>{modeLiveCount}</span>
                      </span>
                    </div>
                    <span className="break-words">{dict.modes[m].name}</span>
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="mode-btn-online"
                onMouseEnter={playHoverSound}
                onClick={() => {
                  if (onSelectOnlineMode) onSelectOnlineMode();
                  else onOpenOnline();
                }}
                className={`relative px-1.5 pt-1 pb-1.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-wide leading-[1.15] border border-b-[3px] transition cursor-pointer flex flex-col items-center justify-between gap-1 text-center min-h-[54px] ${
                  onlineModeSelected
                    ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 border-sky-100 border-b-blue-900 text-white shadow-lg ring-1 ring-sky-200/80'
                    : 'bg-gradient-to-b from-slate-800 to-slate-900 border-sky-500/45 border-b-slate-950 text-sky-200 hover:brightness-115'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span
                    data-testid="inline-live-count-online"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-950/85 border border-emerald-400/50 text-[9px] font-black text-emerald-200 tabular-nums leading-none shadow-sm"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span>{presence.onlineTotal}</span>
                  </span>
                </div>
                <span className="break-words">{dict.lobby.onlineModeTitle}</span>
              </button>
            </div>

            {/* Prominent Gold-Purple Ranked Card */}
            <div
              role="button"
              tabIndex={0}
              data-testid="mode-btn-ranked"
              onMouseEnter={playHoverSound}
              onClick={() => onSelectMode('ranked')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectMode('ranked');
                }
              }}
              className={`rounded-xl px-2.5 py-2 border-2 border-b-[4px] transition cursor-pointer flex flex-col gap-1.5 text-left ${
                !onlineModeSelected && save.selectedMode === 'ranked'
                  ? 'bg-gradient-to-br from-amber-400/35 via-purple-600/85 to-indigo-950 border-amber-300 border-b-purple-950 ring-2 ring-amber-200/80 shadow-[0_0_18px_rgba(251,191,36,0.4)]'
                  : 'bg-gradient-to-br from-amber-500/18 via-purple-900/75 to-slate-950 border-amber-400/60 border-b-purple-950 hover:brightness-110'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-black uppercase tracking-wide text-amber-200 truncate [text-shadow:0_1px_0_#000]">
                    {dict.modes.ranked.name}
                  </span>
                </div>
                <span
                  data-testid="inline-live-count-ranked"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/50 text-[9px] font-black text-emerald-200 tabular-nums shrink-0 shadow-sm"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span>
                    {presence.rankedTotal} {dict.lobby.inGameCountSuffix}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black text-purple-100 truncate">
                  {leagueProg.current.badgeIcon} {dict.leagues.names[leagueProg.current.id]} ·{' '}
                  <span className="text-amber-300 tabular-nums">
                    🏆 {leagueProg.trophies}
                    {leagueProg.next ? ` / ${leagueProg.next.minTrophies}` : ''}
                  </span>
                </span>
                <div
                  className="flex items-center bg-slate-950/85 border border-amber-300/60 rounded-lg p-0.5 gap-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {(['1v1', '2v2'] as const).map((fmt) => {
                    const fmtCount = fmt === '1v1' ? presence.ranked1v1 : presence.ranked2v2;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        data-testid={`lobby-ranked-format-${fmt}`}
                        onClick={() => {
                          AudioEngine.playClick();
                          onSelectMode('ranked');
                          onSelectRankedFormat?.(fmt);
                        }}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase cursor-pointer transition inline-flex items-center gap-1 ${
                          rankedFmt === fmt
                            ? 'bg-gradient-to-b from-yellow-300 to-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <span>{fmt}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 px-1 py-px rounded-full text-[9px] tabular-nums leading-none ${
                            rankedFmt === fmt
                              ? 'bg-slate-950/85 text-emerald-300'
                              : 'bg-slate-900 text-emerald-300'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                          <span>{fmtCount}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-950/90 border border-amber-300/35 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-yellow-300 via-amber-400 to-fuchsia-400 transition-all duration-300"
                  style={{ width: `${leagueProg.progressPct}%` }}
                />
              </div>
              <div className="text-[9px] sm:text-[10px] font-extrabold text-amber-100/95 leading-tight">
                {dict.online.rankedRulesLine}
              </div>
            </div>

            {onlineModeSelected ? (
              <div className="grid grid-cols-4 gap-1 px-0.5">
                {(['1v1', '2v2', '3v3', '4v4'] as const).map((fmt) => {
                  const fmtCount =
                    fmt === '1v1'
                      ? presence.online1v1
                      : fmt === '2v2'
                        ? presence.online2v2
                        : fmt === '3v3'
                          ? presence.online3v3
                          : presence.online4v4;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      data-testid={`lobby-online-format-${fmt}`}
                      onClick={() => {
                        AudioEngine.playClick();
                        onOpenOnline();
                      }}
                      className="px-1.5 py-1 rounded-lg bg-slate-900/95 hover:bg-sky-950/80 border border-sky-500/45 text-[10px] font-black text-sky-100 flex items-center justify-between gap-1 cursor-pointer transition"
                    >
                      <span>{fmt}</span>
                      <span className="inline-flex items-center gap-0.5 px-1 py-px rounded-full bg-slate-950 text-emerald-300 text-[9px] tabular-nums leading-none">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span>{fmtCount}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : save.selectedMode !== 'ranked' ? (
              <p className="text-[10px] sm:text-[11px] text-slate-200 px-1 font-semibold leading-snug line-clamp-2">
                {save.selectedMode === 'special' && specialChallengeDesc
                  ? specialChallengeDesc
                  : dict.modes[save.selectedMode]?.desc ?? dict.modes.endless.desc}
              </p>
            ) : null}
            {(save.activeBoosters?.coinMult20 || save.activeBoosters?.startWeight15) && (
              <div className="flex flex-wrap items-center gap-1.5 px-1">
                {save.activeBoosters.coinMult20 && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/70 text-[10px] font-black text-emerald-200">
                    {dict.hud.boosterCoinsActive}
                  </span>
                )}
                {save.activeBoosters.startWeight15 && (
                  <span className="px-2 py-0.5 rounded-lg bg-orange-500/20 border border-orange-400/70 text-[10px] font-black text-orange-200">
                    {dict.hud.boosterWeightActive}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: WinStreak, Coins, Language, Mute, Tutorial, Settings */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
          {save.winStreak >= 2 && (
            <div className="flex items-center gap-1 bg-orange-600/95 border-2 border-yellow-200/80 border-b-4 border-b-orange-900 rounded-2xl px-2.5 py-1.5 shadow-lg">
              <Flame className="w-4 h-4 text-yellow-200 fill-yellow-200" />
              <span className="font-black text-white tabular-nums text-xs sm:text-sm">
                {save.winStreak}
              </span>
            </div>
          )}

          <div
            className={`relative flex items-center gap-2 rounded-2xl px-3 py-1.5 sm:py-2 shadow-lg transition-colors ${
              coinCounterOverride?.resetting
                ? 'bg-rose-950 border-2 border-rose-400 border-b-4 border-b-rose-700 animate-input-shake'
                : 'bg-slate-900/95 border-2 border-amber-400/90 border-b-4 border-b-amber-700'
            }`}
          >
            <Coins
              className={`w-4 h-4 sm:w-5 sm:h-5 ${
                coinCounterOverride?.resetting ? 'text-rose-400 animate-spin' : 'text-amber-400'
              }`}
            />
            <span
              className={`font-black tabular-nums text-sm sm:text-lg ${
                coinCounterOverride?.resetting ? 'text-rose-200' : 'text-amber-300'
              }`}
            >
              {coinCounterOverride ? coinCounterOverride.value : save.coins}
            </span>
            {coinCounterOverride?.resetting && (
              <div className="pointer-events-none absolute inset-0 overflow-visible">
                {[
                  { tx: '-26px', tx2: '-42px', rot: '-90deg', rot2: '-360deg', delay: '0ms' },
                  { tx: '12px', tx2: '24px', rot: '110deg', rot2: '420deg', delay: '60ms' },
                  { tx: '-10px', tx2: '-18px', rot: '-140deg', rot2: '-480deg', delay: '120ms' },
                  { tx: '28px', tx2: '46px', rot: '85deg', rot2: '340deg', delay: '180ms' },
                  { tx: '0px', tx2: '-6px', rot: '160deg', rot2: '520deg', delay: '240ms' },
                  { tx: '-20px', tx2: '-34px', rot: '-65deg', rot2: '-290deg', delay: '320ms' },
                ].map((shard, i) => (
                  <span
                    key={i}
                    style={
                      {
                        '--tx': shard.tx,
                        '--tx2': shard.tx2,
                        '--rot': shard.rot,
                        '--rot2': shard.rot2,
                        animationDelay: shard.delay,
                      } as React.CSSProperties
                    }
                    className="absolute left-1/2 top-1/2 w-3 h-3 rounded-full bg-amber-400 border border-yellow-100 shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-coin-shatter"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              id="lobby-language-btn"
              data-testid="lobby-language-btn"
              onMouseEnter={playHoverSound}
              onClick={() => {
                AudioEngine.playClick();
                setLangModalOpen(true);
              }}
              className="flex items-center gap-2 px-3 py-1.5 sm:py-2 rounded-2xl bg-slate-900/95 border-2 border-slate-600 border-b-4 border-b-slate-950 hover:border-amber-400 text-white cursor-pointer shadow-lg transition"
            >
              <Globe className="w-4 h-4 text-sky-400 shrink-0" />
              <LanguageFlagIcon
                lang={save.language}
                className="w-5 h-3.5 rounded-[3px] shadow-sm shrink-0"
              />
              <span className="text-[11px] sm:text-xs font-black uppercase tracking-wide hidden sm:inline">
                {dict.languageModal.button}
              </span>
            </button>

            <button
              type="button"
              aria-label={dict.hud.mute}
              onMouseEnter={playHoverSound}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="p-2 rounded-2xl bg-slate-900/95 border-2 border-slate-600 border-b-4 border-b-slate-950 hover:border-amber-400 text-slate-100 cursor-pointer shadow-lg transition"
            >
              {save.audio.muted ? (
                <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
              )}
            </button>

            <button
              type="button"
              data-testid="open-tutorial-btn"
              onMouseEnter={playHoverSound}
              onClick={onStartTutorial}
              className="px-2.5 py-2 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border-2 border-yellow-100 border-b-4 border-b-orange-800 text-slate-950 font-black text-[11px] sm:text-xs uppercase tracking-wide cursor-pointer shadow-lg transition hover:brightness-105 flex items-center gap-1"
            >
              <GraduationCap className="w-4 h-4 stroke-[2.5] shrink-0" />
              <span className="hidden sm:inline">{dict.tutorial.button.replace('🎓 ', '')}</span>
            </button>

            <button
              type="button"
              aria-label={dict.settings}
              onMouseEnter={playHoverSound}
              onClick={() => onOpenModal('settings')}
              className="p-2 rounded-2xl bg-slate-900/95 border-2 border-slate-600 border-b-4 border-b-slate-950 hover:border-amber-400 text-slate-100 cursor-pointer shadow-lg transition"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* MIDDLE AREA: Left & Right Vertical Rails on lg+, leaving center unobstructed for 3D character */}
      <div className="flex-1 flex items-center justify-between gap-2 my-1.5 min-h-0">
        {/* Left Navigation Grid (desktop 2x3 so enlarged 104x96 tiles fit cleanly without clipping) */}
        <div className="pointer-events-auto hidden lg:grid grid-cols-2 gap-2">
          {leftTiles.map(renderTileButton)}
        </div>

        {/* Center Notifications Column (Party / Invites, positioned away from character center if any) */}
        <div className="flex-1 flex flex-col items-center justify-start gap-2 self-start pt-1">
          {party && party.members.length > 0 && (
            <div
              data-testid="active-party-strip"
              className="pointer-events-auto bg-slate-950/95 border-2 border-emerald-400/80 rounded-2xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2 max-w-md"
            >
              <span className="text-[11px] font-black uppercase text-emerald-300 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {dict.online.party.title} ({party.members.length}/{party.maxSize}):
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {party.members.map((m) => (
                  <span
                    key={m.socketId}
                    className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-white flex items-center gap-1"
                  >
                    {m.isLeader && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span>{formatNicknameWithTag(m.nickname, m.clanTag)}</span>
                  </span>
                ))}
              </div>
              {onLeaveParty && (
                <button
                  type="button"
                  onMouseEnter={playHoverSound}
                  onClick={onLeaveParty}
                  className="ml-auto px-2 py-0.5 rounded-lg bg-rose-950/80 hover:bg-rose-800 border border-rose-500/60 text-[10px] font-black text-rose-200 cursor-pointer"
                >
                  {dict.online.party.leaveParty}
                </button>
              )}
            </div>
          )}

          {incomingLobbyInvite && (
            <div className="pointer-events-auto bg-slate-950/95 border-2 border-sky-400 rounded-2xl px-4 py-2 shadow-2xl flex items-center gap-3 max-w-md">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black uppercase text-sky-300">
                  {dict.friends.inviteBannerTitle}
                </div>
                <div className="text-xs sm:text-sm font-bold text-white truncate">
                  {incomingLobbyInvite.fromNickname} · #{incomingLobbyInvite.roomCode}
                </div>
              </div>
              <button
                type="button"
                onMouseEnter={playHoverSound}
                onClick={() => onAcceptLobbyInvite?.(incomingLobbyInvite)}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs uppercase cursor-pointer"
              >
                {dict.friends.inviteJoinBtn}
              </button>
              <button
                type="button"
                onMouseEnter={playHoverSound}
                onClick={() => onDismissLobbyInvite?.(incomingLobbyInvite)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                {dict.friends.inviteDismissBtn}
              </button>
            </div>
          )}
        </div>

        {/* Right Navigation Grid (desktop 2x3) */}
        <div className="pointer-events-auto hidden lg:grid grid-cols-2 gap-2">
          {rightTiles.map(renderTileButton)}
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="flex flex-col gap-2">
        {/* Mobile/Tablet nav grid */}
        <div className="pointer-events-auto grid grid-cols-3 sm:grid-cols-6 gap-1.5 lg:hidden">
          {[...leftTiles, ...rightTiles].map(renderTileButton)}
        </div>

        {/* Emotes Strip + Selected Map & Play CTAs */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-2.5 sm:gap-3">
          {/* Bottom-Left: Emotes Strip */}
          <div className="pointer-events-auto flex items-center gap-1.5 self-start flex-wrap max-w-2xl">
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-[11px] font-black text-amber-300">
              <Smile className="w-3.5 h-3.5" />
            </span>
            {EMOTES.filter((em) =>
              (save.unlockedEmotes ?? ['wave', 'flip', 'breakdance']).includes(em.id),
            ).map((em) => {
              const onCooldown = emoteCooldownLeft > 0;
              const cooldownPct = onCooldown
                ? Math.min(100, Math.max(0, (emoteCooldownLeft / GAME_CONSTANTS.EMOTE_COOLDOWN_SEC) * 100))
                : 0;
              const keyLabel = getEmoteDisplayKey(em.id, em.keyHint, kb, save.language);
              const EmoteIcon =
                em.id === 'wave'
                  ? Hand
                  : em.id === 'flip'
                    ? RotateCw
                    : em.id === 'breakdance'
                      ? Disc3
                      : em.id === 'breakbeat'
                        ? Music
                        : em.id === 'moonwalk'
                          ? Sparkles
                          : em.id === 'robot'
                            ? Cpu
                            : Crown;
              return (
                <button
                  key={em.id}
                  type="button"
                  data-testid={`lobby-emote-${em.id}`}
                  disabled={onCooldown}
                  onMouseEnter={playHoverSound}
                  onClick={() => onTriggerEmote(em.id)}
                  className={`relative overflow-hidden px-2.5 py-1.5 rounded-xl border border-b-[3px] text-[11px] font-black flex items-center gap-1.5 transition shadow ${
                    onCooldown
                      ? 'bg-slate-950/90 border-slate-700 border-b-slate-950 text-slate-400 opacity-75 cursor-not-allowed'
                      : 'bg-slate-900/90 hover:bg-slate-800 border-slate-600 border-b-slate-950 text-white cursor-pointer active:translate-y-0.5'
                  }`}
                >
                  {onCooldown && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-amber-500/25 pointer-events-none"
                      style={{ width: `${cooldownPct}%` }}
                    />
                  )}
                  <EmoteIcon className={`relative z-10 w-3.5 h-3.5 ${onCooldown ? 'text-slate-400' : 'text-amber-300'}`} />
                  <span className={`relative z-10 ${onCooldown ? 'text-slate-400' : 'text-amber-300'}`}>
                    [{keyLabel}]
                  </span>
                  <span className="relative z-10">{dict.emotesData[em.id].name}</span>
                  {onCooldown && (
                    <span
                      data-testid={`lobby-emote-cooldown-${em.id}`}
                      className="relative z-10 ml-0.5 px-1.5 py-0.5 rounded-md bg-slate-950/90 text-[10px] font-black text-amber-300 tabular-nums"
                    >
                      {emoteCooldownLeft.toFixed(1)}s
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Bottom-Right: Large Interactive Map Card + Single Main Launch CTA */}
          <div className="pointer-events-auto flex flex-col sm:flex-row items-stretch sm:items-end gap-2 sm:gap-3 shrink-0">
            {(() => {
              const difficultyStars =
                currentMapDef.difficulty === 'easy'
                  ? '⭐'
                  : currentMapDef.difficulty === 'medium'
                    ? '⭐⭐'
                    : '⭐⭐⭐';
              const difficultyText =
                currentMapDef.difficulty === 'easy'
                  ? dict.lobby.difficultyEasy
                  : currentMapDef.difficulty === 'medium'
                    ? dict.lobby.difficultyMedium
                    : dict.lobby.difficultyHard;
              const difficultyBadgeClass =
                currentMapDef.difficulty === 'easy'
                  ? 'bg-emerald-950/90 border-emerald-400/75 text-emerald-200'
                  : currentMapDef.difficulty === 'medium'
                    ? 'bg-amber-950/90 border-amber-400/75 text-amber-200'
                    : 'bg-rose-950/90 border-rose-400/75 text-rose-200';

              return (
                <button
                  type="button"
                  data-testid="lobby-mode-map-card"
                  onMouseEnter={playHoverSound}
                  onClick={() => {
                    AudioEngine.playClick();
                    onOpenModal('maps');
                  }}
                  className={`group sm:-skew-x-3 min-h-[78px] sm:min-h-[88px] rounded-2xl bg-gradient-to-br from-slate-900/95 via-slate-900/92 to-slate-950/95 border-2 ${currentMapRarity.border} border-b-[6px] border-b-slate-950 ${currentMapRarity.cardGlow} px-2.5 py-2 sm:px-3.5 sm:py-2.5 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 transition cursor-pointer flex items-center text-left`}
                >
                  <div className="sm:skew-x-3 flex items-center gap-3 w-full">
                    <div className="relative w-24 h-16 sm:w-32 sm:h-[70px] rounded-xl overflow-hidden border-2 border-white/40 bg-slate-800 shrink-0 shadow-md">
                      {mapThumb ? (
                        <img
                          src={mapThumb}
                          alt={currentMapInfo.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-700" />
                      )}
                      <span className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-slate-950/85 border border-white/30 flex items-center justify-center text-amber-300 shadow">
                        <ArrowUpDown className="w-3 h-3" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          data-testid="lobby-map-rarity-badge"
                          className={`px-2 py-0.5 rounded-md border border-white/25 text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow-sm ${currentMapRarity.badge}`}
                        >
                          {dict.shopLabels.rarities[currentMapDef.rarity]}
                        </span>
                        <span
                          data-testid="lobby-map-difficulty-badge"
                          className={`px-2 py-0.5 rounded-md border text-[9px] sm:text-[10px] font-black uppercase tracking-wide ${difficultyBadgeClass}`}
                        >
                          {difficultyStars} {difficultyText}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-black text-sm sm:text-base text-white truncate max-w-[190px] sm:max-w-[230px] drop-shadow">
                          {currentMapInfo.name}
                        </span>
                        <ArrowUpDown className="w-3.5 h-3.5 text-sky-300 opacity-75 group-hover:opacity-100 shrink-0 transition" />
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-sky-200/95 truncate max-w-[210px] sm:max-w-[250px]">
                        <MapIcon className="w-3 h-3 text-emerald-300 shrink-0" />
                        <span className="truncate">{dict.lobby.clickToChangeMap}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })()}

            <button
              type="button"
              data-testid={
                onlineModeSelected
                  ? 'play-online-main-btn'
                  : save.selectedMode === 'ranked'
                    ? 'play-ranked-main-btn'
                    : 'main-play-btn'
              }
              data-start="true"
              onMouseEnter={playHoverSound}
              onClick={() => {
                if (onlineModeSelected) {
                  onOpenOnline();
                } else if (save.selectedMode === 'ranked') {
                  if (onStartRanked) onStartRanked();
                  else onStart();
                } else {
                  onStart();
                }
              }}
              className={`sm:-skew-x-3 min-h-[78px] sm:min-h-[88px] py-3.5 sm:py-4 px-6 sm:px-9 rounded-2xl font-black text-base sm:text-xl tracking-wider border-2 border-b-[6px] text-white hover:-translate-y-0.5 active:translate-y-1 flex items-center justify-center gap-2.5 cursor-pointer transition ${
                onlineModeSelected
                  ? 'play-cta-online'
                  : save.selectedMode === 'ranked'
                    ? 'play-cta-ranked'
                    : save.selectedMode === 'special'
                      ? 'play-cta-special'
                      : 'play-cta-classic'
              }`}
            >
              <span className="sm:skew-x-3 flex items-center gap-2 uppercase font-black [text-shadow:0_2px_0_rgba(15,23,42,0.85)]">
                {onlineModeSelected ? (
                  <Users className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 text-white" />
                ) : save.selectedMode === 'ranked' ? (
                  <Crown className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 text-yellow-100" />
                ) : save.selectedMode === 'special' ? (
                  <Zap className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 text-amber-200 fill-amber-200" />
                ) : (
                  <Play className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 text-white fill-white" />
                )}
                <span>{dict.lobby.mainPlayBtn}</span>
              </span>
            </button>
          </div>
        </div>

        {/* Subtle Control Hint */}
        <div className="hidden sm:flex justify-center">
          <p className="px-3.5 py-1 rounded-full bg-slate-950/75 border border-slate-700/70 text-[11px] font-semibold text-slate-200 text-center shadow">
            {dynamicControlHint} · {dict.shopLabels.dragToRotate}
          </p>
        </div>
      </div>

      {/* Mode Selection Modal */}
      {modePickerOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div
            data-testid="lobby-mode-picker-modal"
            className="w-full max-w-lg rounded-3xl bg-slate-950 border-2 border-amber-400/80 shadow-[0_24px_75px_rgba(0,0,0,0.85)] p-5 text-white space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 font-black text-base sm:text-lg text-amber-300 uppercase tracking-wide">
                <Swords className="w-5 h-5 shrink-0" />
                <span>{dict.lobby.modePickerTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => setModePickerOpen(false)}
                aria-label={dict.settingsLabels.close}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {/* 1. Casual Mode Cards (Classic / Special Challenge) */}
              <div
                className={`rounded-2xl border-2 p-3.5 space-y-2.5 transition ${
                  !onlineModeSelected && save.selectedMode === 'special'
                    ? 'bg-rose-950/35 border-rose-500 shadow-lg'
                    : !onlineModeSelected && save.selectedMode !== 'ranked'
                      ? 'bg-amber-950/35 border-amber-400 shadow-lg'
                      : 'bg-slate-900/90 border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex items-center gap-2 font-black text-sm uppercase ${
                      !onlineModeSelected && save.selectedMode === 'special'
                        ? 'text-rose-300'
                        : 'text-amber-300'
                    }`}
                  >
                    <Play
                      className={`w-4 h-4 shrink-0 ${
                        !onlineModeSelected && save.selectedMode === 'special'
                          ? 'fill-rose-300'
                          : 'fill-amber-300'
                      }`}
                    />
                    <span>{dict.lobby.casualModeTitle}</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {modes.map((m) => {
                    const active = !onlineModeSelected && save.selectedMode === m;
                    const isSpecial = m === 'special';
                    const modeLiveCount = isSpecial ? presence.specialCount : presence.classicCount;
                    return (
                      <button
                        key={m}
                        type="button"
                        data-testid={`picker-select-${m}`}
                        onClick={() => {
                          onSelectMode(m);
                          setModePickerOpen(false);
                        }}
                        className={`relative pt-8 pb-2.5 px-3 rounded-xl text-xs font-black uppercase border cursor-pointer transition flex items-center justify-center gap-1.5 text-center ${
                          active
                            ? isSpecial
                              ? 'bg-gradient-to-b from-rose-500 to-rose-700 border-rose-200 text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]'
                              : 'bg-gradient-to-b from-yellow-400 to-orange-500 border-yellow-100 text-white shadow-[0_4px_14px_rgba(249,115,22,0.4)] [text-shadow:0_1px_0_rgba(124,45,18,0.85)]'
                            : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                        }`}
                      >
                        <span
                          data-testid={`picker-live-count-${isSpecial ? 'special' : 'classic'}`}
                          className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/55 text-[10px] font-black text-emerald-200 tabular-nums shadow"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                          <span>
                            {modeLiveCount} {dict.lobby.inGameCountSuffix}
                          </span>
                        </span>
                        {isSpecial && <Zap className="w-3.5 h-3.5 shrink-0" />}
                        <span>{dict.modes[m].name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Online 1v1–4v4 */}
              <button
                type="button"
                data-testid="picker-select-online"
                onClick={() => {
                  onSelectOnlineMode?.();
                  setModePickerOpen(false);
                }}
                className={`relative w-full text-left rounded-2xl border-2 p-3.5 flex flex-col gap-2 cursor-pointer transition ${
                  onlineModeSelected
                    ? 'bg-sky-950/60 border-sky-400 shadow-lg'
                    : 'bg-slate-900/90 border-slate-700 hover:border-sky-400/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-2 font-black text-sm text-sky-300 uppercase">
                      <Users className="w-4 h-4 shrink-0" />
                      <span>{dict.lobby.onlineModeTitle}</span>
                      {onlineModeSelected && <Check className="w-4 h-4 text-sky-300 shrink-0" />}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-300 mt-0.5">
                      {dict.online.formatPickerSubtitle}
                    </p>
                  </div>
                  <span
                    data-testid="picker-live-count-online"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/55 text-[10px] font-black text-emerald-200 tabular-nums shrink-0 shadow"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span>
                      {presence.onlineTotal} {dict.lobby.inGameCountSuffix}
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['1v1', '2v2', '3v3', '4v4'] as const).map((fmt) => {
                    const fmtCount =
                      fmt === '1v1'
                        ? presence.online1v1
                        : fmt === '2v2'
                          ? presence.online2v2
                          : fmt === '3v3'
                            ? presence.online3v3
                            : presence.online4v4;
                    return (
                      <span
                        key={fmt}
                        className="px-2 py-1 rounded-lg bg-slate-950/85 border border-sky-500/40 text-[10px] font-black text-sky-100 flex items-center justify-between gap-1"
                      >
                        <span>{dict.online.formats[fmt].title}</span>
                        <span className="inline-flex items-center gap-0.5 text-emerald-300 tabular-nums">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                          <span>{fmtCount}</span>
                        </span>
                      </span>
                    );
                  })}
                </div>
              </button>

              {/* 3. Ranked 🏆 */}
              <div
                className={`relative rounded-2xl border-2 p-3.5 space-y-2 transition ${
                  !onlineModeSelected && save.selectedMode === 'ranked'
                    ? 'bg-gradient-to-br from-amber-500/25 via-purple-900/70 to-slate-950 border-amber-400 shadow-lg'
                    : 'bg-slate-900/90 border-slate-700 hover:border-amber-400/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    data-testid="picker-select-ranked"
                    onClick={() => {
                      onSelectMode('ranked');
                      setModePickerOpen(false);
                    }}
                    className="flex items-center gap-2 font-black text-sm text-amber-300 uppercase cursor-pointer text-left flex-1"
                  >
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>{dict.modes.ranked.name}</span>
                  </button>
                  <span
                    data-testid="picker-live-count-ranked"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/55 text-[10px] font-black text-emerald-200 tabular-nums shrink-0 shadow"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span>
                      {presence.rankedTotal} {dict.lobby.inGameCountSuffix}
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['1v1', '2v2'] as const).map((fmt) => {
                    const fmtCount = fmt === '1v1' ? presence.ranked1v1 : presence.ranked2v2;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        data-testid={`picker-ranked-format-${fmt}`}
                        onClick={() => {
                          AudioEngine.playClick();
                          onSelectMode('ranked');
                          onSelectRankedFormat?.(fmt);
                          setModePickerOpen(false);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase cursor-pointer transition flex items-center justify-between gap-2 border ${
                          rankedFmt === fmt
                            ? 'bg-gradient-to-b from-yellow-300 to-amber-500 border-yellow-100 text-slate-950 shadow'
                            : 'bg-slate-950/90 hover:bg-slate-800 border-amber-400/50 text-slate-200'
                        }`}
                      >
                        <span>{dict.online.formats[fmt].title}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums leading-none ${
                            rankedFmt === fmt
                              ? 'bg-slate-950/90 text-emerald-300'
                              : 'bg-slate-900 border border-emerald-400/40 text-emerald-300'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                          <span>{fmtCount}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] font-semibold text-amber-100/90">
                  {dict.online.rankedRulesLine}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {langModalOpen && (
        <div className="pointer-events-auto">
          <LanguageModal
            currentLang={save.language}
            onSelect={onChangeLang}
            onClose={() => setLangModalOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
