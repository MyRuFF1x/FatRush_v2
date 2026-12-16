import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bot,
  Check,
  Clock,
  Copy,
  Cpu,
  Crown,
  Disc3,
  DoorOpen,
  Eye,
  Flame,
  Gift,
  Hand,
  Link2,
  Lock,
  MessageCircle,
  Music,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Shield,
  ShieldAlert,
  Smile,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  Vote,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CHARACTER_ORDER,
  DEFAULT_KEYBINDINGS,
  EMOTES,
  GAME_CONSTANTS,
  MAP_ORDER,
  MATCH_DURATIONS,
  SKINS,
  TEAM_FORMAT_TEAM_SIZE,
} from '../game/data';
import { createEmptyLivePresenceCounts, fetchFriendsList } from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import {
  formatNicknameWithTag,
  getEmoteDisplayKey,
  getLeagueForTrophies,
  getLeagueProgress,
  getTeamTargetWeight,
  isOnlineFormatAllowed,
} from '../game/rules';
import type {
  CharacterId,
  EmoteAnimId,
  FriendProfileInfo,
  Keybindings,
  Language,
  LeaguePromotionInfo,
  LivePresenceCounts,
  MapId,
  MatchDurationSec,
  OnlineChatMessage,
  OnlineGameMode,
  OnlineMatchResults,
  OnlineRoomSnapshot,
  PartyState,
  ProjectedPlayerTag,
  SaveData,
  TeamFormat,
  TeamId,
  TeamMatchRule,
} from '../game/types';

// ===== 1. FORMAT & MATCH TYPE PICKER MODAL (1v1-4v4 + PARTY LOCKING + JOIN BY CODE) =====

interface OnlineFormatModalProps {
  save: SaveData;
  party: PartyState | null;
  livePresence?: LivePresenceCounts;
  initialRoomCode: string;
  connected: boolean;
  pingMs: number | null;
  errorCode: string | null;
  loading: boolean;
  onSaveNickname: (name: string) => void;
  onStartOnlineMatch: (format: TeamFormat, nickname: string) => void;
  onStartRankedMatch?: (format: '1v1' | '2v2', nickname: string) => void;
  onCreateCustomLobby: (format: TeamFormat, nickname: string) => void;
  onJoinLobby: (nickname: string, code: string, asSpectator?: boolean) => void;
  onLeaveParty?: () => void;
  onClose: () => void;
}

export const OnlineFormatModal: React.FC<OnlineFormatModalProps> = ({
  save,
  party,
  livePresence,
  initialRoomCode,
  connected,
  pingMs,
  errorCode,
  loading,
  onSaveNickname,
  onStartOnlineMatch,
  onStartRankedMatch,
  onCreateCustomLobby,
  onJoinLobby,
  onLeaveParty,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const presence = livePresence ?? createEmptyLivePresenceCounts();
  const [nickname, setNickname] = useState(save.nickname || '');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [localError, setLocalError] = useState<string | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<TeamFormat | null>(null);
  const [rankedFormat, setRankedFormat] = useState<'1v1' | '2v2'>(
    save.rankedFormat === '2v2' ? '2v2' : '1v1',
  );
  const leagueProg = getLeagueProgress(save.trophies ?? 0);

  useEffect(() => {
    if (initialRoomCode) setRoomCode(initialRoomCode.toUpperCase());
  }, [initialRoomCode]);

  const partySize = Math.max(1, party?.members.length ?? 1);
  const formats: TeamFormat[] = ['1v1', '2v2', '3v3', '4v4'];

  const validateNick = (): string | null => {
    const trimmed = nickname.trim().slice(0, 16);
    if (trimmed.length < 2) {
      setLocalError(dict.online.errors.INVALID_NICKNAME);
      return null;
    }
    setLocalError(null);
    onSaveNickname(trimmed);
    return trimmed;
  };

  const handleChooseFormat = (fmt: TeamFormat) => {
    setLocalError(null);
    setSelectedFormat(fmt);
  };

  const handlePickMatchType = (type: 'online' | 'custom') => {
    if (!selectedFormat) return;
    const valid = validateNick();
    if (!valid) return;
    if (type === 'online') {
      if (!isOnlineFormatAllowed(selectedFormat, partySize)) {
        setLocalError(
          partySize === 2 && selectedFormat === '1v1'
            ? dict.online.party.locked1v1InParty2
            : dict.online.party.lockedMinSize,
        );
        return;
      }
      onStartOnlineMatch(selectedFormat, valid);
    } else {
      onCreateCustomLobby(selectedFormat, valid);
    }
  };

  const handleJoin = (asSpectator = false) => {
    const valid = validateNick();
    if (!valid) return;
    const cleanCode = roomCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setLocalError(dict.online.errors.ROOM_NOT_FOUND);
      return;
    }
    onJoinLobby(valid, cleanCode, asSpectator);
  };

  const displayError =
    localError ||
    (errorCode
      ? errorCode === 'PARTY_LOCKED'
        ? dict.online.party.lockedMinSize
        : dict.online.errors[errorCode as keyof typeof dict.online.errors] || errorCode
      : null);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80">
      <div
        data-testid="online-format-modal"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-slate-950 border-2 border-sky-400/80 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col gap-4 text-white"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {selectedFormat ? (
              <button
                type="button"
                onClick={() => setSelectedFormat(null)}
                className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-400 text-sky-300 cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="p-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-300">
                <Swords className="w-5 h-5" />
              </div>
            )}
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-wide">
                {selectedFormat
                  ? `${dict.online.matchTypeTitle} · ${dict.online.formats[selectedFormat].title}`
                  : dict.online.formatPickerTitle}
              </h2>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {connected ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">{dict.online.connected}</span>
                    {pingMs !== null && (
                      <span className="text-slate-400 tabular-nums">· {pingMs} ms</span>
                    )}
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-300">{dict.online.connecting}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.settingsLabels.close}
            className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-sky-200/90 font-semibold -mt-2">
          {dict.online.formatPickerSubtitle}
        </p>

        {/* Active Party Summary */}
        {party && party.members.length > 0 && (
          <div className="bg-emerald-950/50 border border-emerald-400/60 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span className="text-emerald-300 font-black uppercase">
                {dict.online.party.title} ({partySize}/4):
              </span>
              {party.members.map((m) => (
                <span
                  key={m.socketId}
                  className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                >
                  {formatNicknameWithTag(m.nickname, m.clanTag)}
                </span>
              ))}
            </div>
            {onLeaveParty && (
              <button
                type="button"
                onClick={onLeaveParty}
                className="px-2.5 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-800 text-[11px] font-black text-rose-200 cursor-pointer"
              >
                {dict.online.party.leaveParty}
              </button>
            )}
          </div>
        )}

        {/* Nickname Field */}
        <div className="bg-slate-900/90 border border-slate-700 rounded-2xl p-3 flex flex-col gap-1.5">
          <label
            htmlFor="online-nickname-input"
            className="text-xs font-extrabold uppercase tracking-wider text-amber-300"
          >
            {dict.online.nicknameTitle}
          </label>
          <input
            id="online-nickname-input"
            data-testid="online-nickname-input"
            type="text"
            maxLength={16}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={dict.online.nicknamePlaceholder}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border-2 border-slate-700 focus:border-sky-400 outline-none font-bold text-sm text-white"
          />
        </div>

        {/* Error Box */}
        {displayError && (
          <div
            data-testid="online-error-banner"
            className="bg-rose-950/90 border border-rose-400 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-bold text-rose-100 flex flex-col gap-2"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{displayError}</span>
            </div>
            {errorCode === 'MATCH_IN_PROGRESS' && (
              <button
                type="button"
                onClick={() => handleJoin(true)}
                className="self-start px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {dict.online.spectator}
              </button>
            )}
          </div>
        )}

        {/* Step 1: Featured Ranked Card + Format 1v1 / 2v2 / 3v3 / 4v4 */}
        {!selectedFormat ? (
          <div className="flex flex-col gap-3">
            {/* Featured Ranked Card (Gold-Purple Gradient) */}
            <div
              data-testid="online-ranked-card"
              className="rounded-3xl bg-gradient-to-br from-amber-500/25 via-purple-700/75 to-indigo-950 border-[3px] border-amber-400 border-b-[6px] border-b-purple-950 p-3.5 sm:p-4 shadow-[0_0_28px_rgba(251,191,36,0.3)] flex flex-col gap-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-gradient-to-b from-yellow-300 to-amber-500 text-slate-950 shadow">
                    <Crown className="w-5 h-5 stroke-[2.6]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base sm:text-lg font-black uppercase tracking-wide text-amber-200 drop-shadow-[0_2px_0_rgba(15,23,42,0.85)]">
                        {dict.online.rankedTitle}
                      </span>
                      <span
                        data-testid="online-modal-live-ranked"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/55 text-[10px] font-black text-emerald-200 tabular-nums shadow"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span>
                          {presence.rankedTotal} {dict.lobby.inGameCountSuffix}
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] font-extrabold text-purple-100 flex items-center gap-1.5">
                      <span>{leagueProg.current.badgeIcon}</span>
                      <span>{dict.leagues.names[leagueProg.current.id]}</span>
                      <span className="text-amber-300 tabular-nums">
                        · 🏆 {leagueProg.trophies}
                        {leagueProg.next ? ` / ${leagueProg.next.minTrophies}` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 1v1 / 2v2 Format Switcher with Live Player Counts */}
                <div className="flex items-center bg-slate-950/85 border border-amber-300/60 rounded-xl p-1 gap-1">
                  {(['1v1', '2v2'] as const).map((fmt) => {
                    const active = rankedFormat === fmt;
                    const fmtCount = fmt === '1v1' ? presence.ranked1v1 : presence.ranked2v2;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        data-testid={`online-ranked-format-${fmt}`}
                        onClick={() => setRankedFormat(fmt)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase cursor-pointer transition inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-gradient-to-b from-yellow-300 to-amber-500 text-slate-950 shadow'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <span>{fmt}</span>
                        <span
                          data-testid={`online-modal-live-ranked-${fmt}`}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums leading-none ${
                            active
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
              </div>

              {/* League Progress Bar */}
              <div className="h-2 w-full rounded-full bg-slate-950/90 border border-amber-300/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-yellow-300 via-amber-400 to-fuchsia-400 transition-all duration-300"
                  style={{ width: `${leagueProg.progressPct}%` }}
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-amber-100">
                  {dict.online.rankedRulesLine}
                </span>
                <button
                  type="button"
                  data-testid="online-play-ranked-btn"
                  disabled={loading || !connected || !isOnlineFormatAllowed(rankedFormat, partySize)}
                  onClick={() => {
                    const valid = validateNick();
                    if (!valid) return;
                    if (!isOnlineFormatAllowed(rankedFormat, partySize)) {
                      setLocalError(
                        partySize === 2 && rankedFormat === '1v1'
                          ? dict.online.party.locked1v1InParty2
                          : dict.online.party.lockedMinSize,
                      );
                      return;
                    }
                    onStartRankedMatch?.(rankedFormat, valid);
                  }}
                  className="px-4 py-2 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-purple-600 border-2 border-yellow-100 border-b-4 border-b-purple-950 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wide shadow-xl cursor-pointer hover:brightness-110 active:translate-y-0.5 disabled:opacity-50 shrink-0"
                >
                  {dict.online.playRanked} ({rankedFormat})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {formats.map((fmt) => {
                const onlineAllowed = isOnlineFormatAllowed(fmt, partySize);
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
                    data-testid={`format-btn-${fmt}`}
                    onClick={() => handleChooseFormat(fmt)}
                    className="text-left p-3.5 rounded-2xl bg-gradient-to-b from-slate-800/95 to-slate-900 border-2 border-slate-600 hover:border-amber-400 border-b-4 border-b-slate-950 shadow-lg cursor-pointer transition flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg sm:text-xl font-black text-amber-300">
                        {dict.online.formats[fmt].title}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          data-testid={`online-modal-live-${fmt}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/55 text-[11px] font-black text-emerald-200 tabular-nums shadow"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                          <span>{fmtCount}</span>
                        </span>
                        {!onlineAllowed && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/60 text-[10px] font-black text-amber-200">
                            <Lock className="w-3 h-3" />
                            {dict.online.customMatchBtn}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-300 font-semibold leading-snug">
                      {dict.online.formats[fmt].subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Step 2: Choose Match Type (Online Match vs Custom Game) */
          (() => {
            const onlineAllowed = isOnlineFormatAllowed(selectedFormat, partySize);
            const lockReason =
              partySize === 2 && selectedFormat === '1v1'
                ? dict.online.party.locked1v1InParty2
                : dict.online.party.lockedMinSize;
            return (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  data-testid="match-type-online-btn"
                  disabled={loading || !connected || !onlineAllowed}
                  onClick={() => handlePickMatchType('online')}
                  className={`w-full text-left p-4 rounded-2xl border-2 border-b-[5px] transition flex flex-col gap-1 ${
                    onlineAllowed
                      ? 'bg-gradient-to-b from-sky-400 via-sky-500 to-blue-700 border-sky-200 border-b-blue-950 text-white cursor-pointer hover:brightness-110'
                      : 'bg-slate-900/90 border-rose-500/50 border-b-slate-950 text-slate-400 opacity-85 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base sm:text-lg font-black uppercase flex items-center gap-2">
                      {onlineAllowed ? <Users className="w-5 h-5" /> : <Lock className="w-5 h-5 text-rose-400" />}
                      {dict.online.onlineMatchBtn} ({dict.online.formats[selectedFormat].title})
                    </span>
                  </div>
                  <p className="text-xs font-semibold opacity-95">
                    {onlineAllowed ? dict.online.onlineMatchDesc : lockReason}
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="match-type-custom-btn"
                  disabled={loading || !connected}
                  onClick={() => handlePickMatchType('custom')}
                  className="w-full text-left p-4 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 disabled:opacity-50 text-slate-950 border-2 border-yellow-100 border-b-[5px] border-b-orange-900 cursor-pointer hover:brightness-105 transition flex flex-col gap-1"
                >
                  <span className="text-base sm:text-lg font-black uppercase flex items-center gap-2">
                    <Sparkles className="w-5 h-5" />
                    {dict.online.customMatchBtn} ({dict.online.formats[selectedFormat].title})
                  </span>
                  <p className="text-xs font-bold text-slate-900/90">
                    {dict.online.customMatchDesc}
                  </p>
                </button>
              </div>
            );
          })()
        )}

        <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
          <div className="h-px flex-1 bg-slate-800" />
          <span>{dict.online.orDivider}</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* Join by Code */}
        <div className="flex items-center gap-2">
          <input
            data-testid="join-code-input"
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder={dict.online.codePlaceholder}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-900 border-2 border-slate-700 focus:border-sky-400 outline-none font-black tracking-widest uppercase text-center text-base text-sky-200"
          />
          <button
            type="button"
            data-testid="join-lobby-btn"
            disabled={loading || !connected}
            onClick={() => handleJoin(false)}
            className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-black text-sm sm:text-base cursor-pointer shadow-lg shrink-0"
          >
            {dict.online.joinBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

// ===== 1B. LEGACY ONLINE ENTRY MODAL (NICKNAME + CREATE / JOIN) =====

interface OnlineEntryModalProps {
  save: SaveData;
  initialRoomCode: string;
  connected: boolean;
  pingMs: number | null;
  errorCode: string | null;
  loading: boolean;
  onSaveNickname: (name: string) => void;
  onCreateLobby: (nickname: string) => void;
  onJoinLobby: (nickname: string, code: string, asSpectator?: boolean) => void;
  onClose: () => void;
}

export const OnlineEntryModal: React.FC<OnlineEntryModalProps> = ({
  save,
  initialRoomCode,
  connected,
  pingMs,
  errorCode,
  loading,
  onSaveNickname,
  onCreateLobby,
  onJoinLobby,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [nickname, setNickname] = useState(save.nickname || '');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (initialRoomCode) setRoomCode(initialRoomCode.toUpperCase());
  }, [initialRoomCode]);

  const validateNick = (): string | null => {
    const trimmed = nickname.trim().slice(0, 16);
    if (trimmed.length < 2) {
      setLocalError(dict.online.errors.INVALID_NICKNAME);
      return null;
    }
    setLocalError(null);
    onSaveNickname(trimmed);
    return trimmed;
  };

  const handleCreate = () => {
    const valid = validateNick();
    if (!valid) return;
    onCreateLobby(valid);
  };

  const handleJoin = (asSpectator = false) => {
    const valid = validateNick();
    if (!valid) return;
    const cleanCode = roomCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setLocalError(dict.online.errors.ROOM_NOT_FOUND);
      return;
    }
    onJoinLobby(valid, cleanCode, asSpectator);
  };

  const displayError =
    localError ||
    (errorCode
      ? dict.online.errors[errorCode as keyof typeof dict.online.errors] || errorCode
      : null);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75">
      <div className="w-full max-w-md bg-slate-950 border-2 border-sky-400/80 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col gap-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-wide">
                {dict.online.onlineHubTitle}
              </h2>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {connected ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">{dict.online.connected}</span>
                    {pingMs !== null && (
                      <span className="text-slate-400 tabular-nums">· {pingMs} ms</span>
                    )}
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-300">{dict.online.connecting}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.settingsLabels.close}
            className="p-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nickname Field */}
        <div className="bg-slate-900/90 border border-slate-700 rounded-2xl p-3 flex flex-col gap-1.5">
          <label
            htmlFor="online-nickname-input"
            className="text-xs font-extrabold uppercase tracking-wider text-amber-300"
          >
            {dict.online.nicknameTitle}
          </label>
          <input
            id="online-nickname-input"
            data-testid="online-nickname-input"
            type="text"
            maxLength={16}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={dict.online.nicknamePlaceholder}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border-2 border-slate-700 focus:border-sky-400 outline-none font-bold text-sm sm:text-base text-white"
          />
          <p className="text-[11px] text-slate-400">{dict.online.nicknameHint}</p>
        </div>

        {/* Error Box */}
        {displayError && (
          <div
            data-testid="online-error-banner"
            className="bg-rose-950/90 border border-rose-400 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-bold text-rose-100 flex flex-col gap-2"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{displayError}</span>
            </div>
            {errorCode === 'MATCH_IN_PROGRESS' && (
              <button
                type="button"
                onClick={() => handleJoin(true)}
                className="self-start px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {dict.online.spectator}
              </button>
            )}
          </div>
        )}

        {/* Create Lobby CTA */}
        <button
          type="button"
          data-testid="create-lobby-btn"
          disabled={loading || !connected}
          onClick={handleCreate}
          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 disabled:opacity-50 text-slate-950 font-black text-base sm:text-lg border-2 border-amber-100 shadow-[0_5px_0_#9a3412] active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-5 h-5" />
          {dict.online.createLobby}
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
          <div className="h-px flex-1 bg-slate-800" />
          <span>{dict.online.orDivider}</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* Join by Code */}
        <div className="flex items-center gap-2">
          <input
            data-testid="join-code-input"
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder={dict.online.codePlaceholder}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-900 border-2 border-slate-700 focus:border-sky-400 outline-none font-black tracking-widest uppercase text-center text-base text-sky-200"
          />
          <button
            type="button"
            data-testid="join-lobby-btn"
            disabled={loading || !connected}
            onClick={() => handleJoin(false)}
            className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-black text-sm sm:text-base cursor-pointer shadow-lg shrink-0"
          >
            {dict.online.joinBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

// ===== 2. FRIEND LOBBY OVERLAY (3D STAGE + CHAT + READY + HOST CONTROLS) =====

interface OnlineFriendLobbyProps {
  room: OnlineRoomSnapshot;
  selfId: string;
  save: SaveData;
  tags: ProjectedPlayerTag[];
  connected: boolean;
  pingMs: number | null;
  startError: string | null;
  onSetReady: (ready: boolean) => void;
  onStartMatch: (fillBots?: boolean) => void;
  onLeaveLobby: () => void;
  onKickPlayer: (targetId: string) => void;
  onChangeMap: (mapId: MapId) => void;
  onChangeMode: (mode: OnlineGameMode) => void;
  onChangeRuleMode?: (ruleMode: TeamMatchRule) => void;
  onChangeDuration?: (durationSec: MatchDurationSec) => void;
  onAssignTeam?: (targetPlayerId: string, team: TeamId) => void;
  onAddBot?: (team?: TeamId) => void;
  onRemoveBot?: (botId: string) => void;
  onSubmitVote?: (optionId: string) => void;
  onSwitchTeam: (team: 'red' | 'blue') => void;
  onSelectFighter: (charId: CharacterId, skinId: string) => void;
  onSendChat: (text: string) => void;
  onSendEmote: (emote: string) => void;
  emoteCooldownLeft?: number;
  onTriggerAnimEmote: (emoteId: EmoteAnimId) => void;
  myNicknameLower?: string | null;
  onInviteFriend?: (friendLower: string) => Promise<void>;
  onSelectPlayer?: (player: {
    id: string;
    nickname: string;
    isBot?: boolean;
    characterId?: CharacterId;
    skinId?: string;
    trophies?: number;
  }) => void;
}

export const OnlineFriendLobby: React.FC<OnlineFriendLobbyProps> = ({
  room,
  selfId,
  save,
  tags,
  connected,
  pingMs,
  startError,
  onSetReady,
  onStartMatch,
  onLeaveLobby,
  onKickPlayer,
  onChangeMap,
  onChangeMode,
  onChangeRuleMode,
  onChangeDuration,
  onAssignTeam,
  onAddBot,
  onRemoveBot,
  onSubmitVote,
  onSwitchTeam,
  onSelectFighter,
  onSendChat,
  onSendEmote,
  emoteCooldownLeft = 0,
  onTriggerAnimEmote,
  myNicknameLower,
  onInviteFriend,
  onSelectPlayer,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [chatText, setChatText] = useState('');
  const [mobileTab, setMobileTab] = useState<'room' | 'fighter' | 'chat'>('room');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsList, setFriendsList] = useState<FriendProfileInfo[]>([]);
  const [invitedFriends, setInvitedFriends] = useState<Record<string, boolean>>({});
  const [invitingFriend, setInvitingFriend] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevReadyRef = useRef<Record<string, boolean>>({});
  const readyAnimTimersRef = useRef<Record<string, number>>({});
  const [justReadyMap, setJustReadyMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const prev = prevReadyRef.current;
    const newlyReady: string[] = [];
    const nextSnapshot: Record<string, boolean> = {};
    for (const p of room.players) {
      nextSnapshot[p.id] = Boolean(p.ready);
      if (prev[p.id] === false && p.ready === true) {
        newlyReady.push(p.id);
      }
    }
    prevReadyRef.current = nextSnapshot;
    if (newlyReady.length > 0) {
      setJustReadyMap((cur) => {
        const updated = { ...cur };
        for (const id of newlyReady) {
          updated[id] = (updated[id] ?? 0) + 1;
        }
        return updated;
      });
      for (const id of newlyReady) {
        const existingTimer = readyAnimTimersRef.current[id];
        if (existingTimer) window.clearTimeout(existingTimer);
        readyAnimTimersRef.current[id] = window.setTimeout(() => {
          setJustReadyMap((cur) => {
            if (!(id in cur)) return cur;
            const copy = { ...cur };
            delete copy[id];
            return copy;
          });
          delete readyAnimTimersRef.current[id];
        }, 700);
      }
    }
  }, [room.players]);

  useEffect(() => {
    return () => {
      for (const timerId of Object.values(readyAnimTimersRef.current)) {
        window.clearTimeout(timerId);
      }
      readyAnimTimersRef.current = {};
    };
  }, []);

  const openInviteModal = async () => {
    setInviteOpen(true);
    if (!myNicknameLower) {
      setFriendsList([]);
      return;
    }
    setFriendsLoading(true);
    try {
      const list = await fetchFriendsList(myNicknameLower);
      setFriendsList(list);
    } finally {
      setFriendsLoading(false);
    }
  };

  const handleSendFriendLobbyInvite = async (friendLower: string) => {
    if (!onInviteFriend || invitingFriend === friendLower) return;
    setInvitingFriend(friendLower);
    try {
      await onInviteFriend(friendLower);
      setInvitedFriends((prev) => ({ ...prev, [friendLower]: true }));
    } finally {
      setInvitingFriend(null);
    }
  };

  const self = room.players.find((p) => p.id === selfId);
  const isHost = room.hostId === selfId;
  const activeCount = room.players.filter((p) => p.connected && !p.spectator).length;
  const realHumanCount = room.players.filter(
    (p) => p.connected && !p.spectator && !p.isBot,
  ).length;
  const allOthersReady = room.players
    .filter((p) => p.connected && !p.spectator && p.id !== room.hostId)
    .every((p) => p.ready);
  const canStart = isHost && activeCount >= 2 && allOthersReady && room.phase === 'lobby';

  const [waitElapsedSec, setWaitElapsedSec] = useState(0);
  const waitingForRealPlayerInOnline =
    isHost && room.matchType === 'online' && room.phase === 'lobby' && realHumanCount < 2;

  useEffect(() => {
    if (!waitingForRealPlayerInOnline) {
      setWaitElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setWaitElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [waitingForRealPlayerInOnline, room.code]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat.length]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedType('code');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard blocked in some contexts; keep silent
    }
  };

  const copyLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.search = `?room=${room.code}`;
      await navigator.clipboard.writeText(url.toString());
      setCopiedType('link');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  const onlineModes: OnlineGameMode[] = ['weight_king', 'last_standing', 'team_battle'];
  const currentCharSkins = SKINS.filter(
    (s) =>
      s.characterId === (self?.characterId ?? save.selectedCharacter) &&
      save.unlockedSkins.includes(s.id),
  );

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-2.5 sm:p-5">
      {/* Overhead 3D Projected Tags */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {tags.map((t) => {
          const matchedPlayer = room.players.find((rp) => rp.id === t.id);
          const tagTrophies = Math.max(0, Math.floor(t.trophies ?? matchedPlayer?.trophies ?? 0));
          const league = getLeagueForTrophies(tagTrophies);
          return (
            <div
              key={t.id}
              className="fixed -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5 pointer-events-auto"
              style={{ left: t.x, top: t.y }}
            >
              {t.emoteText && (
                <div
                  key={t.emoteText}
                  className="animate-chat-bubble px-2.5 py-0.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs border-2 border-slate-950 shadow-lg whitespace-nowrap pointer-events-none"
                >
                  {t.emoteText}
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  onSelectPlayer?.({
                    id: t.id,
                    nickname: t.nickname,
                    isBot: Boolean(t.isBot ?? matchedPlayer?.isBot),
                    characterId: matchedPlayer?.characterId,
                    skinId: matchedPlayer?.skinId,
                    trophies: tagTrophies,
                  })
                }
                className={`px-2.5 py-1 rounded-xl bg-slate-950/92 border-2 shadow-[0_0_16px_rgba(15,23,42,0.85)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:scale-105 transition ${
                  room.mode === 'team_battle'
                    ? t.team === 'red'
                      ? 'border-rose-400'
                      : 'border-sky-400'
                    : t.isSelf
                      ? 'border-amber-400 ring-1 ring-amber-300/60'
                      : 'border-slate-500 hover:border-amber-300'
                }`}
              >
                <span className="text-xs leading-none" title={dict.leagues.names[league.id]}>
                  {league.badgeIcon}
                </span>
                {t.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                <span className="text-xs font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {formatNicknameWithTag(t.nickname, t.clanTag)}
                </span>
                <span className="text-[10px] font-black text-amber-300 tabular-nums">
                  🏆{tagTrophies}
                </span>
                <span
                  data-testid={`overhead-ready-badge-${t.id}`}
                  className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                    t.ready
                      ? `lobby-ready-pill ${justReadyMap[t.id] ? 'animate-ready-just-activated' : ''}`
                      : 'lobby-not-ready-pill'
                  }`}
                >
                  <span aria-hidden="true">{t.ready ? '✅' : '⏳'}</span>
                  <span>{t.ready ? dict.online.ready : dict.online.notReady}</span>
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* 7-Second Pre-Arena Voting Overlay (Online Team Matches) */}
      {room.phase === 'voting' && room.voting && (
        <div
          data-testid="match-voting-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 pointer-events-auto"
        >
          <div className="w-full max-w-2xl bg-slate-950 border-[3px] border-amber-400 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-amber-300 flex items-center gap-2 uppercase">
                  <Vote className="w-6 h-6" />
                  <span>{dict.online.voting.title}</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 font-semibold mt-0.5">
                  {dict.online.voting.subtitle}
                </p>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-amber-400 text-slate-950 font-black text-xl tabular-nums shrink-0 shadow-lg">
                {room.voting.remainingSec} {dict.online.voting.secLeft}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {room.voting.options.map((opt) => {
                const isSelected = room.voting?.votes[selfId] === opt.id;
                const isWinner = room.voting?.winningOptionId === opt.id;
                const voteCount = Object.values(room.voting?.votes ?? {}).filter(
                  (v) => v === opt.id,
                ).length;
                const targetKg = getTeamTargetWeight(room.teamFormat);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`vote-opt-${opt.ruleMode}`}
                    onClick={() => onSubmitVote?.(opt.id)}
                    className={`text-left p-4 rounded-2xl border-2 border-b-[5px] transition cursor-pointer flex flex-col justify-between gap-3 ${
                      isWinner
                        ? 'bg-gradient-to-b from-emerald-400 to-teal-700 border-emerald-100 border-b-teal-950 text-slate-950 ring-2 ring-white'
                        : isSelected
                          ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border-yellow-100 border-b-orange-900 text-slate-950'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-700 border-b-slate-950 text-white'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-sm uppercase">
                          {dict.online.rules[opt.ruleMode].name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-black tabular-nums ${
                            isSelected || isWinner
                              ? 'bg-slate-950/20 text-slate-950'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {opt.durationSec} {dict.online.customLobby.secondsUnit}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] font-semibold leading-snug ${
                          isSelected || isWinner ? 'text-slate-900' : 'text-slate-300'
                        }`}
                      >
                        {opt.ruleMode === 'target_race'
                          ? `${dict.online.rules.target_race.desc} (${targetKg} ${dict.hud.kg})`
                          : dict.online.rules[opt.ruleMode].desc}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>
                        {dict.online.voting.votesLabel}: {voteCount}
                      </span>
                      {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Countdown 3-2-1 Overlay */}
      {room.phase === 'countdown' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/60 pointer-events-none">
          <div className="text-sm sm:text-lg font-black uppercase tracking-widest text-amber-300 mb-2">
            {dict.online.countdownStarting}
          </div>
          {room.isDualPlatform && (
            <div className="px-4 py-1.5 rounded-xl bg-slate-900/95 border border-amber-400/70 text-xs sm:text-sm font-black text-white mb-2">
              {dict.online.voting.winnerChosen} {dict.online.rules[room.ruleMode].name} ·{' '}
              {room.roundDurationSec} {dict.online.customLobby.secondsUnit}
            </div>
          )}
          <div
            data-testid="countdown-number"
            className="text-8xl sm:text-9xl font-black text-amber-400 drop-shadow-[0_8px_0_#9a3412]"
          >
            {room.countdown > 0 ? room.countdown : dict.online.go}
          </div>
        </div>
      )}

      {/* Top Header Strip */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 bg-slate-950/92 border-2 border-slate-700 rounded-2xl px-3 py-2 shadow-xl">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-slate-900 border border-amber-400/70 rounded-xl px-2.5 py-1.5">
            <span className="text-[10px] sm:text-xs font-extrabold text-slate-400">
              {dict.online.roomCode}:
            </span>
            <span
              data-testid="lobby-room-code"
              className="text-sm sm:text-lg font-black tracking-widest text-amber-300 tabular-nums"
            >
              {room.code}
            </span>
          </div>

          <button
            type="button"
            data-testid="copy-code-btn"
            onClick={copyCode}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-300" />}
            <span>{copiedType === 'code' ? dict.online.copied : dict.online.copyCode}</span>
          </button>

          <button
            type="button"
            data-testid="copy-link-btn"
            onClick={copyLink}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            {copiedType === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5 text-amber-300" />}
            <span className="hidden sm:inline">
              {copiedType === 'link' ? dict.online.copied : dict.online.copyLink}
            </span>
          </button>

          {onInviteFriend && myNicknameLower && room.phase === 'lobby' && (
            <button
              type="button"
              data-testid="lobby-invite-friends-btn"
              onClick={() => void openInviteModal()}
              className="px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 hover:brightness-105 text-slate-950 font-black text-xs border border-amber-100 shadow flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>{dict.online.inviteFriendsBtn}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold">
            {connected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300 hidden sm:inline">{dict.online.connected}</span>
                {pingMs !== null && <span className="text-slate-300 tabular-nums">{pingMs}ms</span>}
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-rose-300">{dict.online.reconnecting}</span>
              </>
            )}
          </div>

          <button
            type="button"
            data-testid="leave-lobby-btn"
            onClick={onLeaveLobby}
            className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <DoorOpen className="w-4 h-4" />
            <span className="hidden sm:inline">{dict.online.leaveLobby}</span>
          </button>
        </div>
      </div>

      {/* Middle Area: Side Panels leaving center 3D stage clear */}
      <div className="flex-1 min-h-0 flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-2 my-2 overflow-hidden">
        {/* Mobile Tab Switcher */}
        <div className="pointer-events-auto grid grid-cols-3 gap-1 bg-slate-950/92 border border-slate-700 rounded-xl p-1 sm:hidden shrink-0">
          {(['room', 'fighter', 'chat'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMobileTab(tab)}
              className={`py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                mobileTab === tab ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              {tab === 'room'
                ? `${dict.online.playersCount} (${room.players.length}/${room.maxPlayers})`
                : tab === 'fighter'
                  ? dict.online.customizeFighter
                  : dict.online.chatTitle}
            </button>
          ))}
        </div>

        {/* Left Panel: Players Roster + Mode/Rule/Duration & Map Settings */}
        <div
          className={`pointer-events-auto w-full sm:w-96 max-h-64 sm:max-h-full overflow-y-auto bg-slate-950/92 border-2 border-slate-700 rounded-2xl p-3 flex flex-col gap-2.5 shadow-2xl ${
            mobileTab === 'room' ? 'flex' : 'hidden sm:flex'
          }`}
        >
          {room.isDualPlatform ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-1 rounded-xl border text-xs font-black uppercase ${
                    room.matchType === 'ranked'
                      ? 'bg-gradient-to-r from-amber-500/30 to-purple-600/40 border-amber-400 text-amber-200'
                      : 'bg-amber-400/20 border-amber-400/60 text-amber-300'
                  }`}
                >
                  {dict.online.formats[room.teamFormat].title} ·{' '}
                  {room.matchType === 'ranked'
                    ? dict.online.rankedTitle
                    : room.matchType === 'online'
                      ? dict.online.onlineMatchBtn
                      : dict.online.customMatchBtn}
                </span>
                <span className="text-[11px] font-bold text-slate-300 tabular-nums">
                  {room.players.length}/{room.maxPlayers}
                </span>
              </div>

              {room.matchType === 'custom' && (
                <>
                  {/* Rule Selector (Host only) */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      {dict.online.customLobby.ruleLabel}
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['time', 'target_race', 'survival'] as TeamMatchRule[]).map((r) => {
                        const active = room.ruleMode === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            disabled={!isHost}
                            onClick={() => onChangeRuleMode?.(r)}
                            className={`px-1.5 py-1.5 rounded-xl text-[10px] font-black leading-tight transition ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            } ${isHost ? 'cursor-pointer hover:brightness-110' : 'opacity-80 cursor-default'}`}
                          >
                            {dict.online.rules[r].name}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-slate-300 leading-snug">
                      {dict.online.rules[room.ruleMode].desc}
                    </p>
                  </div>

                  {/* Fixed Round Duration Picker: 60..300s */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-sky-400" />
                      {dict.online.customLobby.roundTimeLabel}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {MATCH_DURATIONS.map((sec) => {
                        const active = room.roundDurationSec === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            data-testid={`duration-btn-${sec}`}
                            disabled={!isHost}
                            onClick={() => onChangeDuration?.(sec)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-black tabular-nums transition ${
                              active
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            } ${isHost ? 'cursor-pointer hover:bg-slate-700' : 'opacity-80 cursor-default'}`}
                          >
                            {sec}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Legacy Mode Selection */
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                {dict.online.selectMode}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {onlineModes.map((m) => {
                  const active = room.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onChangeMode(m)}
                      className={`px-1.5 py-1.5 rounded-xl text-[11px] font-extrabold leading-tight transition ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      } ${isHost ? 'cursor-pointer hover:brightness-110' : 'opacity-85 cursor-default'}`}
                    >
                      {dict.online.modes[m].name}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-300">{dict.online.modes[room.mode].desc}</p>
            </div>
          )}

          {/* Map Selection (Host in Custom or Legacy Lobby) */}
          {(!room.isDualPlatform || room.matchType === 'custom') && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  {dict.online.selectMap}
                </span>
                {!isHost && (
                  <span
                    data-testid="host-only-map-notice"
                    className="text-[10px] font-bold text-amber-300/90"
                  >
                    {dict.online.hostOnlyMapNotice}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {MAP_ORDER.map((mid) => {
                  const active = room.mapId === mid;
                  const owned = save.unlockedMaps.includes(mid);
                  const lockedForHost = isHost && !owned;
                  const disabled = !isHost || lockedForHost;
                  return (
                    <button
                      key={mid}
                      type="button"
                      data-testid={`online-map-${mid}`}
                      disabled={disabled}
                      title={
                        lockedForHost
                          ? dict.online.mapLockedUnowned
                          : !isHost
                            ? dict.online.hostOnlyMapNotice
                            : undefined
                      }
                      onClick={() => onChangeMap(mid)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                        active
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      } ${
                        !disabled
                          ? 'cursor-pointer hover:bg-slate-700'
                          : lockedForHost
                            ? 'opacity-45 cursor-not-allowed'
                            : 'opacity-70 cursor-default'
                      }`}
                    >
                      {lockedForHost && <Lock className="w-3 h-3 shrink-0" />}
                      <span>{dict.mapsData[mid].name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Players List: Dual Team Roster or Legacy Roster */}
          {room.isDualPlatform ? (
            <div className="flex flex-col gap-2">
              <div className="text-[10px] font-bold text-slate-400">
                {dict.online.customLobby.splitTeamsHint}
              </div>
              {(['blue', 'red'] as TeamId[]).map((teamId) => {
                const teamCap = TEAM_FORMAT_TEAM_SIZE[room.teamFormat];
                const members = room.players.filter((p) => !p.spectator && p.team === teamId);
                const isBlue = teamId === 'blue';
                return (
                  <div
                    key={teamId}
                    className={`rounded-2xl border p-2 flex flex-col gap-1.5 ${
                      isBlue
                        ? 'bg-sky-950/35 border-sky-500/50'
                        : 'bg-rose-950/35 border-rose-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-black uppercase ${
                          isBlue ? 'text-sky-300' : 'text-rose-300'
                        }`}
                      >
                        {isBlue ? dict.online.teamBlue : dict.online.teamRed} ({members.length}/
                        {teamCap})
                      </span>
                      {isHost && room.matchType === 'custom' && members.length < teamCap && onAddBot && (
                        <button
                          type="button"
                          data-testid={`add-bot-${teamId}`}
                          onClick={() => onAddBot(teamId)}
                          className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-amber-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{dict.online.customLobby.botTag}</span>
                        </button>
                      )}
                    </div>

                    {members.map((p) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl border ${
                          p.id === selfId
                            ? 'bg-slate-900 border-amber-400/70'
                            : 'bg-slate-900/75 border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onSelectPlayer?.({
                              id: p.id,
                              nickname: p.nickname,
                              isBot: Boolean(p.isBot),
                              characterId: p.characterId,
                              skinId: p.skinId,
                              trophies: p.trophies ?? 0,
                            })
                          }
                          className="flex items-center gap-1 min-w-0 text-left cursor-pointer hover:text-amber-300"
                        >
                          {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                          {p.isBot && <Bot className="w-3 h-3 text-emerald-400 shrink-0" />}
                          <span className="font-bold text-xs text-white truncate hover:underline">
                            {formatNicknameWithTag(p.nickname, p.clanTag)}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            data-testid={`roster-ready-badge-${p.id}`}
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                              p.ready
                                ? `lobby-ready-pill ${justReadyMap[p.id] ? 'animate-ready-just-activated' : ''}`
                                : 'lobby-not-ready-pill'
                            }`}
                          >
                            <span aria-hidden="true">{p.ready ? '✅' : '⏳'}</span>
                            <span>{p.ready ? dict.online.ready : dict.online.notReady}</span>
                          </span>
                          {isHost && room.matchType === 'custom' && onAssignTeam && (
                            <button
                              type="button"
                              onClick={() => onAssignTeam(p.id, isBlue ? 'red' : 'blue')}
                              title={
                                isBlue
                                  ? dict.online.customLobby.moveToRed
                                  : dict.online.customLobby.moveToBlue
                              }
                              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                          )}
                          {isHost && p.isBot && onRemoveBot && (
                            <button
                              type="button"
                              onClick={() => onRemoveBot(p.id)}
                              title={dict.online.customLobby.removeBot}
                              className="p-1 rounded-lg bg-rose-900/70 hover:bg-rose-600 text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                          {isHost && !p.isBot && p.id !== selfId && (
                            <button
                              type="button"
                              onClick={() => onKickPlayer(p.id)}
                              title={dict.online.kick}
                              className="p-1 rounded-lg bg-rose-900/70 hover:bg-rose-600 text-rose-200 cursor-pointer"
                            >
                              <UserMinus className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {onInviteFriend &&
                      myNicknameLower &&
                      room.phase === 'lobby' &&
                      Array.from({ length: Math.max(0, teamCap - members.length) }).map((_, idx) => (
                        <button
                          key={`empty-${teamId}-${idx}`}
                          type="button"
                          onClick={() => void openInviteModal()}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-dashed border-slate-700 hover:border-amber-400/80 bg-slate-900/40 hover:bg-slate-800/70 text-[11px] font-bold text-slate-400 hover:text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{dict.online.inviteEmptySlotBtn}</span>
                        </button>
                      ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                <span>
                  {dict.online.playersCount} ({room.players.length}/{room.maxPlayers})
                </span>
                {room.mode === 'team_battle' && self && (
                  <button
                    type="button"
                    onClick={() => onSwitchTeam(self.team === 'red' ? 'blue' : 'red')}
                    className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-extrabold cursor-pointer"
                  >
                    {dict.online.switchTeam}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-1">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                      p.id === selfId
                        ? 'bg-slate-900 border-amber-400/70'
                        : 'bg-slate-900/70 border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectPlayer?.({
                          id: p.id,
                          nickname: p.nickname,
                          isBot: Boolean(p.isBot),
                          characterId: p.characterId,
                          skinId: p.skinId,
                          trophies: p.trophies ?? 0,
                        })
                      }
                      className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer hover:text-amber-300"
                    >
                      {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      {room.mode === 'team_battle' && (
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            p.team === 'red' ? 'bg-rose-500' : 'bg-sky-400'
                          }`}
                        />
                      )}
                      <span className="font-bold text-xs text-white truncate hover:underline">
                        {formatNicknameWithTag(p.nickname, p.clanTag)}
                      </span>
                      {!p.connected && (
                        <span className="text-[10px] text-rose-400 font-bold">
                          ({dict.online.disconnectedTag})
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        data-testid={`legacy-ready-badge-${p.id}`}
                        className={`text-[10px] font-black px-1.5 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                          p.ready
                            ? `lobby-ready-pill ${justReadyMap[p.id] ? 'animate-ready-just-activated' : ''}`
                            : 'lobby-not-ready-pill'
                        }`}
                      >
                        <span aria-hidden="true">{p.ready ? '✅' : '⏳'}</span>
                        <span>{p.ready ? dict.online.ready : dict.online.notReady}</span>
                      </span>
                      {isHost && p.id !== selfId && (
                        <button
                          type="button"
                          onClick={() => onKickPlayer(p.id)}
                          title={dict.online.kick}
                          aria-label={dict.online.kick}
                          className="p-1 rounded-lg bg-rose-900/70 hover:bg-rose-600 text-rose-200 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {onInviteFriend &&
                  myNicknameLower &&
                  room.phase === 'lobby' &&
                  Array.from({ length: Math.max(0, room.maxPlayers - room.players.length) }).map((_, idx) => (
                    <button
                      key={`empty-legacy-${idx}`}
                      type="button"
                      onClick={() => void openInviteModal()}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-dashed border-slate-700 hover:border-amber-400/80 bg-slate-900/40 hover:bg-slate-800/70 text-[11px] font-bold text-slate-400 hover:text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{dict.online.inviteEmptySlotBtn}</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Fighter/Skin Quick Switcher + Chat + Quick Emotes */}
        <div
          className={`pointer-events-auto w-full sm:w-80 max-h-60 sm:max-h-full bg-slate-950/92 border-2 border-slate-700 rounded-2xl p-3 flex flex-col gap-2.5 shadow-2xl ${
            mobileTab !== 'room' ? 'flex' : 'hidden sm:flex'
          }`}
        >
          {/* Quick Fighter & Skin Switcher */}
          <div className={`${mobileTab === 'fighter' ? 'flex' : 'hidden sm:flex'} flex-col gap-1.5`}>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              {dict.online.customizeFighter}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {CHARACTER_ORDER.map((cid) => {
                const active = (self?.characterId ?? save.selectedCharacter) === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      const skinId = save.selectedSkins[cid];
                      onSelectFighter(cid, skinId);
                    }}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-extrabold truncate cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {dict.charactersData[cid].name}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-1">
              {currentCharSkins.map((sk) => {
                const active = self?.skinId === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => onSelectFighter(sk.characterId, sk.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      active
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {dict.skinsNames[sk.id]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chat & Emotes */}
          <div className={`${mobileTab === 'chat' ? 'flex' : 'hidden sm:flex'} flex-col gap-1.5 flex-1 min-h-0`}>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
              <span>{dict.online.chatTitle}</span>
            </div>

            <div className="flex-1 min-h-[76px] max-h-32 overflow-y-auto bg-slate-900/90 border border-slate-800 rounded-xl p-2 flex flex-col gap-1 text-xs">
              {room.chat.map((m) => (
                <div key={m.id} className="leading-snug break-words">
                  <span className="font-black text-amber-300">
                    {formatNicknameWithTag(m.senderName, m.senderClanTag)}:{' '}
                  </span>
                  <span className={m.isEmote ? 'text-sky-300 font-bold' : 'text-slate-100'}>
                    {m.text}
                  </span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Animation Emotes (1..7) + Quick Chat Emotes */}
            <div className="flex flex-wrap gap-1">
              {EMOTES.filter((em) =>
                (save.unlockedEmotes ?? ['wave', 'flip', 'breakdance']).includes(em.id),
              ).map((em) => {
                const onCooldown = emoteCooldownLeft > 0;
                const cooldownPct = onCooldown
                  ? Math.min(100, Math.max(0, (emoteCooldownLeft / GAME_CONSTANTS.EMOTE_COOLDOWN_SEC) * 100))
                  : 0;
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
                    disabled={onCooldown}
                    onClick={() => onTriggerAnimEmote(em.id)}
                    className={`relative overflow-hidden px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 transition ${
                      onCooldown
                        ? 'bg-slate-900 border-slate-700 text-slate-400 opacity-70 cursor-not-allowed'
                        : 'bg-sky-900/70 hover:bg-sky-800 border-sky-400/50 text-sky-200 cursor-pointer'
                    }`}
                  >
                    {onCooldown && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 bg-amber-500/25 pointer-events-none"
                        style={{ width: `${cooldownPct}%` }}
                      />
                    )}
                    <EmoteIcon className="relative z-10 w-3 h-3 shrink-0" />
                    <span className="relative z-10">
                      [{getEmoteDisplayKey(em.id, em.keyHint, save.keybindings, save.language)}] {dict.emotesData[em.id].name}
                    </span>
                    {onCooldown && (
                      <span className="relative z-10 text-amber-300 tabular-nums">
                        {emoteCooldownLeft.toFixed(1)}s
                      </span>
                    )}
                  </button>
                );
              })}
              {dict.online.quickEmotes.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSendEmote(em)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-200 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <form onSubmit={submitChat} className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={160}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={dict.online.chatPlaceholder}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-sky-400 outline-none text-xs text-white"
              />
              <button
                type="submit"
                aria-label={dict.online.send}
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar: Ready + Host Start */}
      <div className="pointer-events-auto flex flex-col sm:flex-row items-center justify-center gap-2.5">
        {self && (
          <button
            type="button"
            data-testid="toggle-ready-btn"
            onClick={() => onSetReady(!self.ready)}
            className={`w-full sm:w-56 py-3 px-5 rounded-2xl font-black text-base tracking-wide border-2 border-b-[5px] cursor-pointer transition-colors flex items-center justify-center gap-2 ${
              self.ready
                ? `lobby-ready-btn ${justReadyMap[self.id] ? 'animate-ready-just-activated' : ''}`
                : 'lobby-not-ready-btn hover:brightness-105 active:translate-y-0.5'
            }`}
          >
            <span className="text-lg leading-none" aria-hidden="true">
              {self.ready ? '✅' : '⏳'}
            </span>
            <span>{self.ready ? dict.online.ready : dict.online.notReady}</span>
          </button>
        )}

        {isHost ? (
          <div className="flex flex-col items-center gap-1 w-full sm:w-auto">
            <div className="flex flex-wrap items-center justify-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                data-testid="host-start-btn"
                disabled={
                  room.isDualPlatform
                    ? room.matchType === 'online' || room.matchType === 'ranked'
                      ? !allOthersReady || realHumanCount < 2 || room.phase !== 'lobby'
                      : !allOthersReady || activeCount < 2 || room.phase !== 'lobby'
                    : !canStart
                }
                onClick={() => onStartMatch(room.isDualPlatform && room.matchType === 'online')}
                className="w-full sm:w-56 py-3 px-5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 disabled:opacity-45 text-slate-950 font-black text-base border-2 border-amber-100 shadow-[0_5px_0_#9a3412] active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-slate-950" />
                <span>{dict.online.startMatch}</span>
              </button>

              {room.matchType === 'online' && realHumanCount < 2 && waitElapsedSec >= 15 && (
                <button
                  type="button"
                  data-testid="online-start-with-bots-btn"
                  disabled={room.phase !== 'lobby'}
                  onClick={() => onStartMatch(true)}
                  className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-gradient-to-b from-emerald-300 via-emerald-400 to-teal-600 disabled:opacity-45 text-slate-950 font-black text-sm border-2 border-emerald-100 shadow-[0_5px_0_#115e59] active:translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span>{dict.online.startWithBots}</span>
                </button>
              )}

              {room.isDualPlatform && room.matchType === 'custom' && activeCount < room.maxPlayers && (
                <button
                  type="button"
                  data-testid="host-start-bots-btn"
                  disabled={!allOthersReady || room.phase !== 'lobby'}
                  onClick={() => onStartMatch(true)}
                  className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-gradient-to-b from-emerald-300 via-emerald-400 to-teal-600 disabled:opacity-45 text-slate-950 font-black text-sm border-2 border-emerald-100 shadow-[0_5px_0_#115e59] active:translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span>{dict.online.customLobby.addBot} & {dict.online.startMatch}</span>
                </button>
              )}
            </div>
            {(startError ||
              ((room.matchType === 'online' || room.matchType === 'ranked') && realHumanCount < 2) ||
              (!canStart &&
                !(
                  room.isDualPlatform &&
                  (room.matchType === 'online' || room.matchType === 'ranked') &&
                  allOthersReady &&
                  realHumanCount >= 2
                ))) && (
              <span className="px-3 py-0.5 rounded-lg bg-slate-950/90 text-[11px] font-bold text-amber-200">
                {room.matchType === 'ranked' && realHumanCount < 2
                  ? dict.online.rankedOnlyHumansHint
                  : room.matchType === 'online' && realHumanCount < 2
                    ? waitElapsedSec < 15
                      ? `${dict.online.waitingRealPlayers} (${Math.max(0, 15 - waitElapsedSec)}s)`
                      : dict.online.startWithBots
                    : activeCount < 2 && !(room.isDualPlatform && room.matchType === 'custom' && allOthersReady)
                      ? dict.online.needPlayersHint
                      : !allOthersReady
                        ? dict.online.needReadyHint
                        : startError}
              </span>
            )}
          </div>
        ) : (
          <div className="px-4 py-2.5 rounded-2xl bg-slate-950/90 border border-slate-700 text-xs sm:text-sm font-bold text-slate-300">
            {dict.online.waitingHost}
          </div>
        )}
      </div>

      {/* Friend Invite Modal inside Lobby */}
      {inviteOpen && (
        <div
          data-testid="lobby-invite-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 pointer-events-auto"
        >
          <div className="w-full max-w-md bg-slate-950 border-[3px] border-amber-400/90 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-300 font-black text-sm sm:text-base uppercase">
                <UserPlus className="w-5 h-5" />
                <span>{dict.online.inviteModalTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {friendsLoading ? (
                <div className="py-8 text-center text-xs font-bold text-slate-400">
                  {dict.online.inviteLoadingFriends}
                </div>
              ) : friendsList.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-slate-400 leading-relaxed">
                  {dict.online.inviteNoFriends}
                </div>
              ) : (
                friendsList.map((f) => {
                  const alreadyInRoom = room.players.some(
                    (p) => p.nickname.trim().toLowerCase() === f.nicknameLower,
                  );
                  const sent = Boolean(invitedFriends[f.nicknameLower]);
                  const busy = invitingFriend === f.nicknameLower;
                  return (
                    <div
                      key={f.nicknameLower}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-slate-900 border border-slate-800"
                    >
                      <div className="min-w-0 flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              f.presenceStatus === 'in_lobby'
                                ? 'bg-amber-400'
                                : f.presenceStatus === 'online'
                                  ? 'bg-emerald-400'
                                  : 'bg-slate-600'
                            }`}
                          />
                          <span className="text-sm font-black text-white truncate">
                            {formatNicknameWithTag(f.nickname, f.clanTag)}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-slate-400 pl-4">
                          {f.presenceStatus === 'in_lobby'
                            ? dict.friends.statusInLobby
                            : f.presenceStatus === 'online'
                              ? dict.friends.statusOnline
                              : dict.friends.statusOffline}{' '}
                          · {Math.round(f.bestWeight)} {dict.hud.kg}
                        </span>
                      </div>

                      {alreadyInRoom ? (
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black">
                          {dict.online.ready}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={sent || busy}
                          onClick={() => void handleSendFriendLobbyInvite(f.nicknameLower)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shrink-0 transition ${
                            sent
                              ? 'bg-emerald-600/30 border border-emerald-400/50 text-emerald-200 cursor-default'
                              : 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 hover:brightness-105 cursor-pointer'
                          }`}
                        >
                          {sent ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{dict.online.inviteSentBtn}</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>{dict.online.inviteSendBtn}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ===== 3. IN-MATCH MULTIPLAYER OVERLAY (OVERHEAD TAGS + STANDINGS + EMOTES/CHAT) =====

interface OnlineMatchOverlayProps {
  room: OnlineRoomSnapshot;
  selfId: string;
  lang: Language;
  unlockedEmotes?: EmoteAnimId[];
  keybindings?: Keybindings;
  tags: ProjectedPlayerTag[];
  connected: boolean;
  pingMs: number | null;
  chatMessages: OnlineChatMessage[];
  onSendChat: (text: string) => void;
  onSendEmote: (emote: string) => void;
  emoteCooldownLeft?: number;
  onTriggerAnimEmote: (emoteId: EmoteAnimId) => void;
  onLeave: () => void;
}

export const OnlineMatchOverlay: React.FC<OnlineMatchOverlayProps> = ({
  room,
  selfId,
  lang,
  unlockedEmotes = ['wave', 'flip', 'breakdance'],
  keybindings = DEFAULT_KEYBINDINGS,
  tags,
  connected,
  pingMs,
  chatMessages,
  onSendChat,
  onSendEmote,
  emoteCooldownLeft = 0,
  onTriggerAnimEmote,
  onLeave,
}) => {
  const dict = TRANSLATIONS[lang];
  const [chatOpen, setChatOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [chatText, setChatText] = useState('');

  const self = room.players.find((p) => p.id === selfId);
  const participants = room.players.filter((p) => !p.spectator);
  const sorted = [...participants].sort((a, b) => b.weight - a.weight || b.score - a.score);
  const redWeight = participants
    .filter((p) => p.team === 'red')
    .reduce((s, p) => s + p.weight, 0);
  const blueWeight = participants
    .filter((p) => p.team === 'blue')
    .reduce((s, p) => s + p.weight, 0);

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-20 overflow-hidden">
      {/* Overhead 3D Projected Nickname + Weight + Emote Tags */}
      {tags.map((t) => (
        <div
          key={t.id}
          className="fixed -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5 pointer-events-none"
          style={{ left: t.x, top: t.y }}
        >
          {t.emoteText && (
            <div
              key={t.emoteText}
              className="animate-chat-bubble px-2 py-0.5 rounded-xl bg-amber-300 text-slate-950 font-black text-[11px] sm:text-xs border-2 border-slate-950 shadow whitespace-nowrap"
            >
              {t.emoteText}
            </div>
          )}
          <div
            className={`px-2 py-0.5 rounded-lg bg-slate-950/90 border text-[11px] font-extrabold shadow flex items-center gap-1.5 whitespace-nowrap ${
              room.mode === 'team_battle'
                ? t.team === 'red'
                  ? 'border-rose-400 text-rose-100'
                  : 'border-sky-400 text-sky-100'
                : t.isSelf
                  ? 'border-amber-400 text-amber-200'
                  : 'border-slate-600 text-white'
            }`}
          >
            {t.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
            <span>{formatNicknameWithTag(t.nickname, t.clanTag)}</span>
            <span className="text-amber-300 tabular-nums">{t.weight}kg</span>
          </div>
        </div>
      ))}

      {/* Reconnecting / Spectator / Eliminated Top Notices */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        {!connected && (
          <div className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs sm:text-sm shadow-xl flex items-center gap-2">
            <WifiOff className="w-4 h-4" />
            <span>{dict.online.reconnecting}</span>
          </div>
        )}
        {self?.spectator && (
          <div className="px-4 py-1.5 rounded-xl bg-sky-950/95 border border-sky-400 text-sky-100 font-bold text-xs sm:text-sm shadow-xl">
            {dict.online.spectatingNotice}
          </div>
        )}
        {self && !self.spectator && !self.alive && (
          <div className="px-4 py-1.5 rounded-xl bg-rose-950/95 border border-rose-400 text-rose-100 font-black text-xs sm:text-sm shadow-xl">
            {room.mode === 'last_standing' ? dict.online.eliminated : dict.online.respawning}
          </div>
        )}
      </div>

      {/* Team Score Bar (Dual-Platform Team Battle or Legacy Team Battle) */}
      {(room.isDualPlatform || room.mode === 'team_battle') && (() => {
        const myTeam: TeamId = self?.team === 'red' ? 'red' : 'blue';
        const oppTeam: TeamId = myTeam === 'red' ? 'blue' : 'red';
        const myWeight = myTeam === 'red' ? redWeight : blueWeight;
        const oppWeight = oppTeam === 'red' ? redWeight : blueWeight;
        return (
          <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none">
            <div className="bg-slate-950/92 border-2 border-slate-700 rounded-2xl px-3.5 py-1.5 flex items-center gap-3 text-xs sm:text-sm font-black shadow-xl">
              <span className={myTeam === 'blue' ? 'text-sky-300 tabular-nums' : 'text-rose-300 tabular-nums'}>
                {room.isDualPlatform
                  ? `${myTeam === 'blue' ? dict.online.teamBlue : dict.online.teamRed} (${dict.leaderboardLabels.youBadge})`
                  : myTeam === 'blue'
                    ? dict.online.teamBlue
                    : dict.online.teamRed}
                : {myWeight}kg
              </span>
              <Swords className="w-4 h-4 text-amber-300 shrink-0" />
              <span className={oppTeam === 'red' ? 'text-rose-300 tabular-nums' : 'text-sky-300 tabular-nums'}>
                {oppTeam === 'red' ? dict.online.teamRed : dict.online.teamBlue}: {oppWeight}kg
              </span>
            </div>
            {room.isDualPlatform && (
              <div className="flex items-center gap-2 text-[10px] font-black uppercase">
                <span className="px-2 py-0.5 rounded-lg bg-slate-950/85 border border-slate-700 text-amber-300">
                  {dict.online.rules[room.ruleMode].name}
                  {room.ruleMode === 'target_race'
                    ? ` · ${dict.hud.target}: ${room.targetTeamWeight}kg`
                    : ''}
                </span>
                {self?.carryingBomb && (
                  <span className="px-2 py-0.5 rounded-lg bg-orange-500 text-slate-950 flex items-center gap-1 shadow">
                    <Flame className="w-3 h-3" />
                    {dict.hud.carryingBomb}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Left-Side Compact Live Weight Standings + Ping + Exit (enlarged ~1.4x, cleared below HUD) */}
      <div className="fixed left-2.5 sm:left-4 top-48 sm:top-56 pointer-events-auto flex flex-col gap-2 max-w-[235px] sm:max-w-[295px]">
        <div className="bg-slate-950/95 border border-slate-700 rounded-2xl p-3 shadow-2xl flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold uppercase text-slate-300">
            <span>{dict.online.liveStandings}</span>
            {pingMs !== null && <span className="text-emerald-300 tabular-nums">{pingMs}ms</span>}
          </div>
          {sorted.slice(0, 6).map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 text-xs sm:text-sm font-bold px-2 py-1 rounded-lg ${
                p.id === selfId ? 'bg-amber-400/20 text-amber-200' : 'text-slate-100'
              } ${!p.alive ? 'opacity-45 line-through' : ''}`}
            >
              <span className="truncate">
                {idx + 1}. {formatNicknameWithTag(p.nickname, p.clanTag)}
              </span>
              <span className="tabular-nums text-amber-300 shrink-0">{p.weight}kg</span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setEmoteOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-amber-400 text-xs font-bold text-amber-300 flex items-center gap-1 cursor-pointer shadow"
          >
            <Smile className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-sky-400 text-xs font-bold text-sky-300 flex items-center gap-1 cursor-pointer shadow"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{dict.online.chatToggle}</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            aria-label={dict.online.leaveLobby}
            className="px-2.5 py-1.5 rounded-xl bg-rose-950/90 border border-rose-500/70 hover:bg-rose-800 text-xs font-bold text-rose-200 flex items-center gap-1 cursor-pointer shadow"
          >
            <DoorOpen className="w-3.5 h-3.5" />
          </button>
        </div>

        {emoteOpen && (
          <div className="bg-slate-950/95 border border-amber-400/70 rounded-xl p-1.5 flex flex-wrap gap-1 shadow-xl">
            {EMOTES.filter((em) => unlockedEmotes.includes(em.id)).map((em) => {
              const onCooldown = emoteCooldownLeft > 0;
              const cooldownPct = onCooldown
                ? Math.min(100, Math.max(0, (emoteCooldownLeft / GAME_CONSTANTS.EMOTE_COOLDOWN_SEC) * 100))
                : 0;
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
                  disabled={onCooldown}
                  onClick={() => {
                    onTriggerAnimEmote(em.id);
                    setEmoteOpen(false);
                  }}
                  className={`relative overflow-hidden px-2 py-1 rounded-lg border text-[10px] font-black flex items-center gap-1 transition ${
                    onCooldown
                      ? 'bg-slate-900 border-slate-700 text-slate-400 opacity-70 cursor-not-allowed'
                      : 'bg-sky-900/75 hover:bg-sky-800 border-sky-400/50 text-sky-200 cursor-pointer'
                  }`}
                >
                  {onCooldown && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-amber-500/25 pointer-events-none"
                      style={{ width: `${cooldownPct}%` }}
                    />
                  )}
                  <EmoteIcon className="relative z-10 w-3 h-3 shrink-0" />
                  <span className="relative z-10">
                    [{getEmoteDisplayKey(em.id, em.keyHint, keybindings, lang)}] {dict.emotesData[em.id].name}
                  </span>
                  {onCooldown && (
                    <span className="relative z-10 text-amber-300 tabular-nums">
                      {emoteCooldownLeft.toFixed(1)}s
                    </span>
                  )}
                </button>
              );
            })}
            {dict.online.quickEmotes.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onSendEmote(em);
                  setEmoteOpen(false);
                }}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-200 cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {chatOpen && (
          <div className="bg-slate-950/95 border border-sky-400/70 rounded-xl p-2 flex flex-col gap-1.5 shadow-xl w-64">
            <div className="max-h-28 overflow-y-auto flex flex-col gap-1 text-[11px]">
              {chatMessages.slice(-8).map((m) => (
                <div key={m.id} className="break-words">
                  <span className="font-black text-amber-300">
                    {formatNicknameWithTag(m.senderName, m.senderClanTag)}:{' '}
                  </span>
                  <span className="text-slate-100">{m.text}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 border-t border-slate-800 pt-1">
              {dict.online.quickEmotes.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSendEmote(em)}
                  className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-200 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
            <form onSubmit={submitChat} className="flex gap-1">
              <input
                type="text"
                maxLength={120}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={dict.online.chatPlaceholder}
                className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg bg-sky-500 text-slate-950 cursor-pointer"
              >
                <Send className="w-3 h-3" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

// ===== 4. ONLINE RESULTS MODAL =====

interface OnlineResultsModalProps {
  results: OnlineMatchResults;
  selfId: string;
  lang: Language;
  trophySummary?: {
    trophyDelta: number;
    mvpBonus: number;
    bronzeProtected: boolean;
    promotions: LeaguePromotionInfo[];
    rankedEligible: boolean;
  } | null;
  onOpenCases?: () => void;
  onRematch: () => void;
  onExit: () => void;
}

export const OnlineResultsModal: React.FC<OnlineResultsModalProps> = ({
  results,
  selfId,
  lang,
  trophySummary,
  onOpenCases,
  onRematch,
  onExit,
}) => {
  const dict = TRANSLATIONS[lang];
  const winnerPlayer = results.standings.find((p) => p.id === results.winnerId);
  const selfRow = results.standings.find((p) => p.id === selfId);
  const [displayCoins, setDisplayCoins] = useState(0);

  useEffect(() => {
    const target = selfRow?.coinsEarned ?? 0;
    if (target <= 0) {
      setDisplayCoins(0);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const duration = 700;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayCoins(Math.round(target * eased));
      if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [selfRow?.coinsEarned]);

  const selfBreakdown = selfRow?.coinBreakdown;
  const isSelfMvp = Boolean(results.mvpId && results.mvpId === selfId) || Boolean(selfRow?.isMvp);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80">
      <div
        data-testid="online-results-modal"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-slate-950 border-2 border-amber-400 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col gap-4 text-white"
      >
        <div className="text-center flex flex-col items-center gap-1">
          <div className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
            {dict.online.results.title} · {dict.online.modes[results.mode].name}
          </div>

          {results.mode === 'team_battle' || Boolean(results.winnerTeam) || Boolean(results.teamFormat) ? (
            <div className="flex flex-col items-center gap-1.5">
              <h2 className="text-2xl sm:text-3xl font-black text-amber-300">
                {results.winnerTeam
                  ? `${dict.online.results.teamWins}: ${
                      results.winnerTeam === 'red' ? dict.online.teamRed : dict.online.teamBlue
                    }`
                  : dict.online.results.drawLabel}
              </h2>
              <div className="flex items-center gap-4 text-sm font-black">
                <span className="text-rose-400">
                  {dict.online.teamRed}: {results.teamWeights.red} kg
                </span>
                <span className="text-sky-400">
                  {dict.online.teamBlue}: {results.teamWeights.blue} kg
                </span>
              </div>
            </div>
          ) : (
            <h2 className="text-2xl sm:text-3xl font-black text-amber-300 flex items-center gap-2">
              <Crown className="w-7 h-7 text-amber-400" />
              <span>
                {winnerPlayer
                  ? `${dict.online.results.winnerLabel}: ${formatNicknameWithTag(
                      winnerPlayer.nickname,
                      winnerPlayer.clanTag,
                    )}`
                  : dict.online.results.drawLabel}
              </span>
            </h2>
          )}

          {selfRow && (
            <div className="flex flex-col items-center gap-1.5 mt-1">
              <div className="text-sm sm:text-base font-black text-emerald-300 tabular-nums">
                {dict.online.results.youPlaced}: #{selfRow.place} · +{displayCoins}{' '}
                {dict.online.results.coinsEarned}
              </div>

              {/* Ranked Trophies & MVP Pill */}
              {trophySummary && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {trophySummary.rankedEligible ? (
                    trophySummary.bronzeProtected ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-950/75 border border-amber-400/60 text-xs font-black text-amber-200">
                        <Shield className="w-3.5 h-3.5 text-amber-300" />
                        <span>{dict.online.results.bronzeProtectedNotice}</span>
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl border text-xs font-black tabular-nums ${
                          trophySummary.trophyDelta > 0
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : trophySummary.trophyDelta < 0
                              ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>
                          {dict.online.results.trophyDeltaLabel}:{' '}
                          {trophySummary.trophyDelta > 0
                            ? `+${trophySummary.trophyDelta}`
                            : trophySummary.trophyDelta}{' '}
                          🏆
                        </span>
                      </span>
                    )
                  ) : (
                    <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-400">
                      {dict.online.results.unrankedNotice}
                    </span>
                  )}

                  {isSelfMvp && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-yellow-300 to-amber-500 text-slate-950 text-xs font-black shadow">
                      <Crown className="w-3.5 h-3.5" />
                      <span>
                        {dict.online.results.mvpBadge}
                        {trophySummary.mvpBonus > 0 ? ` (+${trophySummary.mvpBonus} 🏆)` : ''}
                      </span>
                    </span>
                  )}
                </div>
              )}

              {selfBreakdown && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200">
                    {dict.result.breakdown.base}: +{selfBreakdown.baseCoins}
                  </span>
                  {selfBreakdown.scoreCoins > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-sky-300">
                      {dict.result.breakdown.scoreBonus}: +{selfBreakdown.scoreCoins}
                    </span>
                  )}
                  {selfBreakdown.survivalCoins > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-emerald-300">
                      {dict.result.breakdown.survivalBonus}: +{selfBreakdown.survivalCoins}
                    </span>
                  )}
                  {selfBreakdown.placementCoins > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-amber-300">
                      {dict.result.breakdown.placementBonus}: +{selfBreakdown.placementCoins}
                    </span>
                  )}
                  {selfBreakdown.arenaCoins > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-yellow-300">
                      {dict.result.breakdown.arenaBonus}: +{selfBreakdown.arenaCoins}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* League Promotion Rewards Banner */}
        {trophySummary && trophySummary.promotions.length > 0 && (
          <div className="rounded-2xl bg-gradient-to-br from-amber-950/90 via-yellow-950/70 to-purple-950/90 border-2 border-amber-300 p-3.5 shadow-xl space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>{dict.leagues.promotionTitle}</span>
                </div>
                <div className="text-[11px] font-semibold text-amber-100/90">
                  {dict.leagues.promotionSubtitle}
                </div>
              </div>
              {onOpenCases && trophySummary.promotions.some((p) => p.rewardCaseId) && (
                <button
                  type="button"
                  onClick={onOpenCases}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>{dict.casesModal.button}</span>
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {trophySummary.promotions.map((promo) => {
                const league = getLeagueForTrophies(
                  promo.leagueId === 'silver'
                    ? 200
                    : promo.leagueId === 'gold'
                      ? 500
                      : promo.leagueId === 'diamond'
                        ? 1000
                        : promo.leagueId === 'master'
                          ? 2000
                          : 3500,
                );
                return (
                  <div
                    key={promo.leagueId}
                    className="rounded-xl bg-slate-950/75 border border-amber-400/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-black text-white flex items-center gap-1.5">
                      <span className="text-base">{league.badgeIcon}</span>
                      <span>{dict.leagues.names[promo.leagueId]}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 font-black">
                      <span className="text-amber-300">+{promo.rewardCoins} 🪙</span>
                      {promo.rewardCaseId && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                          {dict.casesModal.names[promo.rewardCaseId].name}
                        </span>
                      )}
                      {promo.rewardTrailId && (
                        <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-200">
                          {dict.trailsData[promo.rewardTrailId].name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Standings Table */}
        <div className="flex flex-col gap-2">
          {results.standings.map((row) => {
            const rowIsMvp = Boolean(results.mvpId && results.mvpId === row.id) || Boolean(row.isMvp);
            return (
              <div
                key={row.id}
                className={`rounded-2xl border p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  row.id === selfId
                    ? 'bg-slate-900 border-amber-400'
                    : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-sm ${
                      row.place === 1
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {row.place}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(results.mode === 'team_battle' || Boolean(results.teamFormat)) && (
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            row.team === 'red' ? 'bg-rose-500' : 'bg-sky-400'
                          }`}
                        />
                      )}
                      <span className="font-black text-sm sm:text-base">
                        {formatNicknameWithTag(row.nickname, row.clanTag)}
                      </span>
                      {rowIsMvp && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-yellow-400 text-slate-950 font-black uppercase">
                          👑 {dict.online.results.mvpBadge}
                        </span>
                      )}
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-bold">
                        {dict.online.results.titles[row.titleKey]}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-semibold">
                      {dict.charactersData[row.characterId].name} ·{' '}
                      {dict.online.results.burgersEaten}: {row.burgersEaten} ·{' '}
                      {dict.online.results.veggieHits}: {row.hitsTaken}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 text-right">
                  <div>
                    <div className="text-base sm:text-lg font-black text-amber-300 tabular-nums">
                      {row.weight} {dict.hud.kg}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {dict.online.results.maxWeight}: {row.maxWeight}kg
                    </div>
                  </div>
                  <div className="text-xs font-black text-emerald-300 tabular-nums">
                    +{row.coinsEarned}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            data-testid="online-rematch-btn"
            onClick={onRematch}
            className="py-3 px-4 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 font-black text-sm sm:text-base border-2 border-amber-100 shadow-[0_4px_0_#9a3412] flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{dict.online.results.backToLobby}</span>
          </button>
          <button
            type="button"
            data-testid="online-exit-btn"
            onClick={onExit}
            className="py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black text-sm sm:text-base border border-slate-600 flex items-center justify-center gap-2 cursor-pointer"
          >
            <DoorOpen className="w-4 h-4" />
            <span>{dict.online.results.exit}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
