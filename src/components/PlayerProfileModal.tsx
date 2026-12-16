import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Coins,
  Crown,
  Flame,
  Gift,
  KeyRound,
  MessageCircle,
  Pencil,
  Send,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { ChangePasswordModal } from './AccountModals';
import { AudioEngine } from '../game/Audio';
import { SKINS } from '../game/data';
import {
  fetchPlayerPublicProfile,
  giftCoinsToPlayer,
  giveRespectToPlayer,
  sendFriendRequest,
} from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import { formatNicknameWithTag, getLeagueProgress } from '../game/rules';
import {
  ensureThumbnailsGenerated,
  getPetThumbnail,
  getSkinThumbnail,
} from '../game/SkinThumbnails';
import { CharacterId, Language, PublicPlayerProfile } from '../game/types';

interface PlayerProfileModalProps {
  nickname: string;
  currentUserNickname?: string | null;
  currentUserCoins?: number;
  currentRoomCode?: string | null;
  isFriend?: boolean;
  isBot?: boolean;
  botFallback?: {
    characterId: CharacterId;
    skinId: string;
    trophies?: number;
    bestWeight?: number;
  } | null;
  lang: Language;
  onClose: () => void;
  onOpenChat?: (nick: string) => void;
  onAddFriend?: (nick: string) => Promise<void> | void;
  onInviteToLobby?: (nick: string) => Promise<void> | void;
  onCoinsSpent?: (newCoins: number) => void;
  onSaveStatusMotto?: (motto: string) => Promise<string | void> | string | void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  nickname,
  currentUserNickname,
  currentUserCoins = 0,
  currentRoomCode,
  isFriend = false,
  isBot = false,
  botFallback,
  lang,
  onClose,
  onOpenChat,
  onAddFriend,
  onInviteToLobby,
  onCoinsSpent,
  onSaveStatusMotto,
}) => {
  const dict = TRANSLATIONS[lang];
  const [thumbsReady, setThumbsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PublicPlayerProfile | null>(null);
  const [respectBusy, setRespectBusy] = useState(false);
  const [respectPulse, setRespectPulse] = useState(false);

  const [mottoEditing, setMottoEditing] = useState(false);
  const [mottoDraft, setMottoDraft] = useState('');
  const [mottoBusy, setMottoBusy] = useState(false);

  const [giftOpen, setGiftOpen] = useState(false);
  const [giftAmountStr, setGiftAmountStr] = useState('500');
  const [giftBusy, setGiftBusy] = useState(false);
  const [giftStatus, setGiftStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const [friendSent, setFriendSent] = useState(false);
  const [friendBusy, setFriendBusy] = useState(false);
  const [inviteSent, setInviteSent] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [passwordChangedOk, setPasswordChangedOk] = useState(false);

  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (isBot) {
      const charId = botFallback?.characterId ?? 'yura';
      const skinId = botFallback?.skinId ?? 'yura_fat';
      setProfile({
        nickname,
        nicknameLower: nickname.trim().toLowerCase(),
        clanTag: 'BOT',
        clanName: null,
        characterId: charId,
        skinId,
        petId: null,
        trophies: botFallback?.trophies ?? 150,
        maxTrophies: botFallback?.trophies ?? 150,
        bestWeight: Math.round(botFallback?.bestWeight ?? 140),
        bestSurvivalTime: 120,
        onlineWins: 3,
        gamesPlayed: 8,
        respectCount: 12,
        respectGivenByMe: false,
        globalRank: null,
        unlockedSkinsCount: 1,
        totalSkinsCount: SKINS.length,
        presenceStatus: 'in_lobby',
      });
      setLoading(false);
      return;
    }

    setLoading(true);
    void (async () => {
      try {
        const res = await fetchPlayerPublicProfile(nickname, currentUserNickname);
        if (!cancelled) setProfile(res);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [nickname, currentUserNickname, isBot, botFallback]);

  const myLower = currentUserNickname?.trim().toLowerCase() ?? '';
  const targetLower = (profile?.nicknameLower ?? nickname.trim().toLowerCase());
  const isSelf = Boolean(myLower && myLower === targetLower);
  const loggedIn = Boolean(currentUserNickname && myLower.length >= 2);
  const effectiveIsFriend = Boolean(isFriend || profile?.isFriendByMe);

  const handleSaveMotto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isSelf || !onSaveStatusMotto || mottoBusy) return;
    const trimmed = mottoDraft.trim().slice(0, 60);
    setMottoBusy(true);
    AudioEngine.playClick();
    try {
      const saved = await onSaveStatusMotto(trimmed);
      const nextMotto = typeof saved === 'string' ? saved : trimmed;
      setProfile((prev) => (prev ? { ...prev, statusMotto: nextMotto } : prev));
      setMottoEditing(false);
    } finally {
      setMottoBusy(false);
    }
  };

  const handleRespect = async () => {
    if (!profile || isBot || isSelf || !currentUserNickname || respectBusy || profile.respectGivenByMe) {
      return;
    }
    setRespectBusy(true);
    AudioEngine.playClick();
    try {
      const res = await giveRespectToPlayer(currentUserNickname, profile.nickname);
      if (res.ok || res.alreadyGiven) {
        if (res.ok) {
          AudioEngine.playTrophyGain();
          setRespectPulse(true);
          window.setTimeout(() => setRespectPulse(false), 700);
        }
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                respectCount: Math.max(prev.respectCount, res.respectCount),
                respectGivenByMe: true,
              }
            : prev,
        );
      }
    } finally {
      setRespectBusy(false);
    }
  };

  const handleSendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !currentUserNickname || isBot || isSelf || giftBusy) return;
    const amt = Math.floor(Number(giftAmountStr));
    if (!Number.isFinite(amt) || amt < 1 || amt > 100_000) {
      setGiftStatus({ ok: false, msg: dict.profileModal.giftCoinsInvalid });
      return;
    }
    if (amt > currentUserCoins) {
      setGiftStatus({ ok: false, msg: dict.profileModal.giftCoinsNoFunds });
      return;
    }

    setGiftBusy(true);
    setGiftStatus(null);
    try {
      const res = await giftCoinsToPlayer(currentUserNickname, profile.nickname, amt);
      if (res.ok && typeof res.newSenderCoins === 'number') {
        AudioEngine.playBuy();
        onCoinsSpent?.(res.newSenderCoins);
        setGiftStatus({ ok: true, msg: dict.profileModal.giftCoinsSuccess });
        window.setTimeout(() => {
          setGiftOpen(false);
          setGiftStatus(null);
        }, 1400);
      } else if (res.reason === 'INSUFFICIENT_COINS') {
        setGiftStatus({ ok: false, msg: dict.profileModal.giftCoinsNoFunds });
      } else if (res.reason === 'INVALID_AMOUNT') {
        setGiftStatus({ ok: false, msg: dict.profileModal.giftCoinsInvalid });
      } else {
        setGiftStatus({ ok: false, msg: dict.settingsLabels.resetModalNetworkError });
      }
    } finally {
      setGiftBusy(false);
    }
  };

  const handleAddFriendClick = async () => {
    if (!profile || !currentUserNickname || isSelf || isBot || effectiveIsFriend || friendBusy || friendSent) return;
    setFriendBusy(true);
    AudioEngine.playClick();
    try {
      if (onAddFriend) {
        await onAddFriend(profile.nickname);
        setFriendSent(true);
      } else {
        const res = await sendFriendRequest(currentUserNickname, profile.nickname);
        if (res.ok || res.reason === 'ALREADY_SENT') {
          setFriendSent(true);
        } else if (res.reason === 'ALREADY_FRIENDS') {
          setProfile((prev) => (prev ? { ...prev, isFriendByMe: true } : prev));
        }
      }
    } finally {
      setFriendBusy(false);
    }
  };

  const handleInviteLobbyClick = async () => {
    if (!profile || !onInviteToLobby || isSelf || isBot || inviteBusy || inviteSent) return;
    setInviteBusy(true);
    AudioEngine.playClick();
    try {
      await onInviteToLobby(profile.nickname);
      setInviteSent(true);
    } finally {
      setInviteBusy(false);
    }
  };

  const leagueInfo = getLeagueProgress(profile?.trophies ?? 0);
  const skinThumb = thumbsReady && profile ? getSkinThumbnail(profile.skinId) : null;
  const petThumb =
    thumbsReady && profile?.petId ? getPetThumbnail(profile.petId) : null;

  return (
    <div
      data-testid="player-profile-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl max-h-[90vh] bg-slate-950 border-2 border-amber-400/80 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-2 font-black text-base sm:text-lg text-amber-300">
            {isBot ? <Bot className="w-5 h-5 text-emerald-400" /> : <Crown className="w-5 h-5" />}
            <span>{dict.profileModal.title}</span>
          </div>
          <button
            type="button"
            aria-label={dict.profileModal.close}
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {loading ? (
            <div className="py-12 text-center font-bold text-slate-300 text-sm">
              {dict.profileModal.loading}
            </div>
          ) : !profile ? (
            <div className="py-12 text-center font-bold text-rose-300 text-sm">
              {dict.profileModal.notFound}
            </div>
          ) : (
            <>
              {/* Hero Card: 2D Skin + Pet + Nickname + Clan + Rank + Presence */}
              <div className="relative rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/70 border border-slate-700/80 p-4 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-28 h-32 rounded-2xl bg-gradient-to-b from-slate-800/80 to-slate-950 border-2 border-amber-400/60 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                  {skinThumb ? (
                    <img
                      src={skinThumb}
                      alt={profile.nickname}
                      draggable={false}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Sparkles className="w-10 h-10 text-amber-300" />
                  )}
                  {petThumb && (
                    <img
                      src={petThumb}
                      alt={profile.petId ?? ''}
                      draggable={false}
                      className="absolute bottom-1 right-1 w-10 h-10 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5 w-full">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h3 className="text-xl sm:text-2xl font-black text-white truncate">
                      {formatNicknameWithTag(profile.nickname, profile.clanTag)}
                    </h3>
                    {isSelf && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        {dict.profileModal.selfProfileBadge}
                      </span>
                    )}
                    {profile.globalRank && (
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/70 text-sky-200 text-xs font-black tabular-nums">
                        {dict.profileModal.globalRankLabel} #{profile.globalRank}
                      </span>
                    )}
                  </div>

                  {/* Status / Motto right below nickname */}
                  {!isBot && (
                    <div data-testid="profile-status-motto-row" className="pt-0.5">
                      {isSelf && mottoEditing ? (
                        <form
                          onSubmit={handleSaveMotto}
                          className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5"
                        >
                          <input
                            type="text"
                            maxLength={60}
                            autoFocus
                            value={mottoDraft}
                            onChange={(e) => setMottoDraft(e.target.value.slice(0, 60))}
                            placeholder={dict.profileModal.mottoPlaceholder}
                            aria-label={dict.profileModal.mottoLabel}
                            className="flex-1 min-w-[180px] max-w-xs px-2.5 py-1 rounded-xl bg-slate-950/90 border border-amber-400/70 text-xs font-bold text-white outline-none"
                          />
                          <span className="text-[10px] font-black text-slate-400 tabular-nums">
                            {mottoDraft.length}/60
                          </span>
                          <button
                            type="submit"
                            disabled={mottoBusy}
                            data-testid="profile-motto-save-btn"
                            className="px-2.5 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{dict.profileModal.mottoSaveBtn}</span>
                          </button>
                          <button
                            type="button"
                            disabled={mottoBusy}
                            onClick={() => setMottoEditing(false)}
                            className="px-2 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-[11px] cursor-pointer"
                          >
                            {dict.profileModal.mottoCancelBtn}
                          </button>
                        </form>
                      ) : (
                        <div className="inline-flex items-center justify-center sm:justify-start gap-2 max-w-full">
                          <span
                            className={`text-xs font-bold break-words ${
                              profile.statusMotto ? 'text-amber-100/90 italic' : 'text-slate-500 italic'
                            }`}
                          >
                            {profile.statusMotto
                              ? `«${profile.statusMotto}»`
                              : isSelf
                                ? dict.profileModal.mottoEmpty
                                : null}
                          </span>
                          {isSelf && loggedIn && onSaveStatusMotto && (
                            <button
                              type="button"
                              data-testid="profile-motto-edit-btn"
                              aria-label={dict.profileModal.mottoEditBtn}
                              title={dict.profileModal.mottoEditBtn}
                              onClick={() => {
                                AudioEngine.playClick();
                                setMottoDraft(profile.statusMotto ?? '');
                                setMottoEditing(true);
                              }}
                              className="p-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 text-amber-300 cursor-pointer shrink-0 transition"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-300 font-bold">
                    <span className="text-amber-300">
                      {dict.profileModal.fighterLabel}:{' '}
                      <span className="text-white">
                        {dict.skinsNames[profile.skinId] || dict.charactersData[profile.characterId]?.name}
                      </span>
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-orange-400" />
                      {dict.profileModal.clanLabel}:{' '}
                      <span className="text-white">
                        {profile.clanName
                          ? `[${profile.clanTag}] ${profile.clanName}`
                          : profile.clanTag && !isBot
                            ? `[${profile.clanTag}]`
                            : dict.profileModal.noClan}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    {!isBot && profile.presenceStatus && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border ${
                          profile.presenceStatus === 'in_lobby'
                            ? 'bg-sky-500/20 border-sky-400/70 text-sky-300'
                            : profile.presenceStatus === 'online'
                              ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            profile.presenceStatus === 'in_lobby'
                              ? 'bg-sky-400 animate-pulse'
                              : profile.presenceStatus === 'online'
                                ? 'bg-emerald-400'
                                : 'bg-slate-500'
                          }`}
                        />
                        {profile.presenceStatus === 'in_lobby'
                          ? dict.friends.statusInLobby
                          : profile.presenceStatus === 'online'
                            ? dict.friends.statusOnline
                            : dict.friends.statusOffline}
                      </span>
                    )}

                    {typeof profile.unlockedSkinsCount === 'number' &&
                      typeof profile.totalSkinsCount === 'number' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-black text-purple-200">
                          <Sparkles className="w-3 h-3 text-purple-400" />
                          {dict.profileModal.indexProgressLabel}: {profile.unlockedSkinsCount}/
                          {profile.totalSkinsCount}
                        </span>
                      )}

                    {/* Respect Pill + Counter */}
                    <button
                      type="button"
                      data-testid="profile-respect-btn"
                      disabled={
                        isBot ||
                        isSelf ||
                        !loggedIn ||
                        respectBusy ||
                        Boolean(profile.respectGivenByMe)
                      }
                      onClick={handleRespect}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black transition ${
                        respectPulse ? 'scale-110' : ''
                      } ${
                        profile.respectGivenByMe
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200 cursor-default'
                          : isSelf || isBot || !loggedIn
                            ? 'bg-slate-900 border-slate-700 text-slate-200 cursor-default'
                            : 'bg-gradient-to-r from-rose-500 to-pink-600 border-rose-200/80 text-white hover:brightness-110 cursor-pointer shadow'
                      }`}
                    >
                      <span>
                        {profile.respectGivenByMe
                          ? dict.profileModal.respectGivenBtn
                          : isSelf || isBot || !loggedIn
                            ? `👍 ${dict.profileModal.respectLabel}`
                            : dict.profileModal.respectBtn}
                      </span>
                      <span className="px-1.5 py-0.2 rounded-full bg-slate-950/60 tabular-nums">
                        {profile.respectCount}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Ranked League Banner + Progress Bar */}
              <div
                className="rounded-2xl border-2 p-3.5 space-y-2 shadow-lg"
                style={{
                  borderColor: leagueInfo.current.primaryColor,
                  background: `linear-gradient(135deg, ${leagueInfo.current.secondaryColor}45 0%, rgba(15,23,42,0.95) 100%)`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl sm:text-3xl leading-none">
                      {leagueInfo.current.badgeIcon}
                    </span>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                        {dict.leagues.currentLeagueLabel}
                      </div>
                      <div
                        className="text-base sm:text-lg font-black"
                        style={{ color: leagueInfo.current.accentColor }}
                      >
                        {dict.leagues.names[leagueInfo.current.id]}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 font-black text-lg text-amber-300 tabular-nums">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      <span>{profile.trophies}</span>
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 tabular-nums">
                      {dict.profileModal.trophiesMax}: {profile.maxTrophies}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2.5 w-full rounded-full bg-slate-950/90 border border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${leagueInfo.progressPct}%`,
                        backgroundColor: leagueInfo.current.primaryColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                    <span>
                      {leagueInfo.next
                        ? `${dict.leagues.nextLeagueLabel}: ${leagueInfo.next.badgeIcon} ${dict.leagues.names[leagueInfo.next.id]}`
                        : dict.leagues.maxLeagueReached}
                    </span>
                    {leagueInfo.next && (
                      <span className="tabular-nums text-amber-300">
                        +{leagueInfo.remainingToNext} 🏆
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 4-Card Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded-2xl bg-slate-900 border border-amber-400/40 p-2.5">
                  <div className="text-[10px] font-black uppercase text-slate-400">
                    {dict.profileModal.bestWeight}
                  </div>
                  <div className="text-base sm:text-lg font-black text-amber-300 tabular-nums mt-0.5">
                    {profile.bestWeight} {dict.hud.kg}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-900 border border-sky-400/40 p-2.5">
                  <div className="text-[10px] font-black uppercase text-slate-400 flex items-center justify-center gap-1">
                    <Timer className="w-3 h-3 text-sky-400" />
                    <span>{dict.profileModal.bestTime}</span>
                  </div>
                  <div className="text-base sm:text-lg font-black text-sky-300 tabular-nums mt-0.5">
                    {profile.bestSurvivalTime}s
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-900 border border-emerald-400/40 p-2.5">
                  <div className="text-[10px] font-black uppercase text-slate-400 flex items-center justify-center gap-1">
                    <Flame className="w-3 h-3 text-emerald-400" />
                    <span>{dict.profileModal.onlineWins}</span>
                  </div>
                  <div className="text-base sm:text-lg font-black text-emerald-300 tabular-nums mt-0.5">
                    {profile.onlineWins}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-900 border border-slate-700 p-2.5">
                  <div className="text-[10px] font-black uppercase text-slate-400">
                    {dict.profileModal.gamesPlayed}
                  </div>
                  <div className="text-base sm:text-lg font-black text-white tabular-nums mt-0.5">
                    {profile.gamesPlayed}
                  </div>
                </div>
              </div>

              {/* Account Management for Own Cloud Profile */}
              {isSelf && loggedIn && currentUserNickname && !isBot && (
                <div
                  data-testid="profile-account-management"
                  className="rounded-2xl bg-slate-900/90 border border-amber-400/40 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                      <KeyRound className="w-4 h-4 shrink-0" />
                      <span>{dict.profileModal.accountManagementTitle}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="profile-change-password-btn"
                    onClick={() => {
                      AudioEngine.playClick();
                      setPasswordChangedOk(false);
                      setChangePasswordOpen(true);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/55 text-amber-200 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>{dict.profileModal.changePasswordBtn}</span>
                  </button>
                  {passwordChangedOk && (
                    <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/60 px-3 py-2 text-xs font-black text-emerald-200 flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>{dict.settingsLabels.changePasswordSuccessBanner}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Actions for Other Real Players */}
              {!isSelf && !isBot && (
                <>
                  {!loggedIn ? (
                    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 px-4 py-3 text-center text-xs font-bold text-slate-400">
                      {dict.profileModal.loginRequiredHint}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        {effectiveIsFriend ? (
                          <button
                            type="button"
                            disabled
                            data-testid="profile-already-friends-btn"
                            className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 font-black text-[13px] whitespace-nowrap flex items-center justify-center gap-2 opacity-45 blur-[0.6px] pointer-events-none select-none cursor-not-allowed"
                          >
                            <UserCheck className="w-4 h-4 shrink-0" />
                            <span>{dict.profileModal.alreadyFriendsBadge}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={friendSent || friendBusy}
                            onClick={handleAddFriendClick}
                            className={`px-3.5 py-2.5 rounded-2xl font-black text-[13px] whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer transition ${
                              friendSent
                                ? 'bg-slate-800 border border-amber-400/60 text-amber-300 cursor-default'
                                : 'bg-gradient-to-b from-sky-300 to-blue-600 text-white hover:brightness-110'
                            }`}
                          >
                            {friendSent ? (
                              <>
                                <Check className="w-4 h-4 shrink-0" />
                                <span>{dict.profileModal.friendRequestSent}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-4 h-4 shrink-0" />
                                <span>{dict.profileModal.addFriendBtn}</span>
                              </>
                            )}
                          </button>
                        )}

                        {onOpenChat && (
                          <button
                            type="button"
                            data-testid="profile-write-msg-btn"
                            onClick={() => {
                              AudioEngine.playClick();
                              onOpenChat(profile.nickname);
                            }}
                            className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-teal-300 via-cyan-400 to-blue-600 text-slate-950 font-black text-[13px] whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer hover:brightness-110"
                          >
                            <MessageCircle className="w-4 h-4 shrink-0" />
                            <span>{dict.profileModal.writeMessageBtn}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid="profile-gift-toggle-btn"
                          onClick={() => {
                            AudioEngine.playClick();
                            setGiftStatus(null);
                            setGiftOpen((v) => !v);
                          }}
                          className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-[13px] whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer hover:brightness-105"
                        >
                          <Gift className="w-4 h-4 shrink-0" />
                          <span>{dict.profileModal.giftCoinsBtn}</span>
                        </button>

                        {onInviteToLobby && (
                          <button
                            type="button"
                            disabled={inviteSent || inviteBusy}
                            onClick={handleInviteLobbyClick}
                            className={`px-3.5 py-2.5 rounded-2xl font-black text-[13px] whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer transition ${
                              inviteSent
                                ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-200 cursor-default'
                                : 'bg-gradient-to-b from-purple-400 to-indigo-700 text-white hover:brightness-110'
                            }`}
                          >
                            {inviteSent ? (
                              <>
                                <Check className="w-4 h-4 shrink-0" />
                                <span>{dict.profileModal.inviteLobbySent}</span>
                              </>
                            ) : (
                              <>
                                <Send className="w-4 h-4 shrink-0" />
                                <span>
                                  {currentRoomCode
                                    ? `${dict.profileModal.inviteLobbyBtn} #${currentRoomCode}`
                                    : dict.profileModal.inviteLobbyBtn}
                                </span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {/* Coin Gift Form */}
                      {giftOpen && (
                        <form
                          data-testid="profile-gift-form"
                          onSubmit={handleSendGift}
                          className="rounded-2xl bg-slate-900 border-2 border-amber-400/70 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black uppercase text-amber-300 flex items-center gap-1.5">
                              <Coins className="w-4 h-4" />
                              {dict.profileModal.giftCoinsTitle}
                            </span>
                            <span className="text-xs font-bold text-slate-400 tabular-nums">
                              {dict.shopLabels.coins}: {currentUserCoins.toLocaleString()}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {[100, 1000, 10000].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setGiftAmountStr(String(preset))}
                                className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-black text-amber-300 cursor-pointer"
                              >
                                +{preset.toLocaleString()}
                              </button>
                            ))}
                            <button
                              type="button"
                              data-testid="profile-gift-max-btn"
                              onClick={() =>
                                setGiftAmountStr(
                                  String(Math.max(1, Math.min(100_000, Math.floor(currentUserCoins)))),
                                )
                              }
                              className="px-2.5 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/70 text-xs font-black text-amber-200 cursor-pointer"
                            >
                              {dict.profileModal.giftMaxBtn}
                            </button>
                          </div>

                          <div className="flex gap-2">
                            <input
                              type="number"
                              min={1}
                              value={giftAmountStr}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === '') {
                                  setGiftAmountStr('');
                                  return;
                                }
                                const digits = raw.replace(/[^\d]/g, '');
                                if (!digits) {
                                  setGiftAmountStr('');
                                  return;
                                }
                                const num = Number(digits);
                                if (Number.isFinite(num) && num > 100_000) {
                                  setGiftAmountStr('100000');
                                } else {
                                  setGiftAmountStr(digits);
                                }
                              }}
                              aria-label={dict.profileModal.giftCoinsAmountLabel}
                              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-sm font-black text-white tabular-nums"
                            />
                            <button
                              type="submit"
                              disabled={giftBusy}
                              className="px-4 py-2 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-xs uppercase cursor-pointer hover:brightness-105 disabled:opacity-50"
                            >
                              {giftBusy
                                ? dict.profileModal.giftCoinsSending
                                : dict.profileModal.giftCoinsSendBtn}
                            </button>
                          </div>

                          {giftStatus && (
                            <div
                              className={`text-xs font-black px-3 py-1.5 rounded-xl ${
                                giftStatus.ok
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                              }`}
                            >
                              {giftStatus.msg}
                            </div>
                          )}
                        </form>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      {changePasswordOpen && currentUserNickname && (
        <ChangePasswordModal
          lang={lang}
          nickname={currentUserNickname}
          onClose={() => setChangePasswordOpen(false)}
          onSuccess={() => setPasswordChangedOk(true)}
        />
      )}
    </div>
  );
};
