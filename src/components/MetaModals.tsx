import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Cloud,
  Coins,
  Crown,
  Download,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Home,
  Keyboard,
  KeyRound,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import {
  ACHIEVEMENTS,
  CLAN_CONSTANTS,
  COSMETICS,
  DAILY_ALL_COMPLETE_BONUS,
  DAILY_QUEST_POOL,
  DEFAULT_KEYBINDINGS,
  GAME_CONSTANTS,
  KEY_ACTION_ORDER,
} from '../game/data';
import {
  fetchGlobalLeaderboard,
  fetchTopClansLeaderboard,
  fetchTrophyLeaderboard,
  invalidateLeaderboardAndClanCaches,
  verifyCloudAccountPassword,
} from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import {
  formatKeyCodeLabel,
  formatNicknameWithTag,
  getCosmeticQuestProgress,
  getLeagueForTrophies,
  getWeightTierKey,
  RARITY_COLORS,
} from '../game/rules';
import { ensureThumbnailsGenerated, getCosmeticThumbnail } from '../game/SkinThumbnails';
import {
  ClanLeaderboardRow,
  GlobalLeaderboardRow,
  KeyAction,
  Language,
  RunSummary,
  SaveData,
} from '../game/types';
import { renderClanIcon } from './ClansModal';
import { ChangePasswordModal, DeleteAccountModal } from './AccountModals';
import { LanguageCardGrid } from './LanguageSelector';

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const QuestsAchievementsModal: React.FC<{
  save: SaveData;
  onClaimQuest: (questId: string) => void;
  onClaimSpecialChallenge: () => void;
  onPlaySpecialMode: () => void;
  onClose: () => void;
}> = ({
  save,
  onClaimQuest,
  onClaimSpecialChallenge,
  onPlaySpecialMode,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [now, setNow] = useState(() => Date.now());
  const [thumbsReady, setThumbsReady] = useState(false);

  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const sc = save.specialChallenge;
  const scDesc =
    dict.questsLabels.specialChallenges[sc?.challengeId ?? 'sc_1'] ?? '';
  const scCooldownMs = Math.max(0, (sc?.nextAvailableAt ?? 0) - now);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65">
      <div className="w-full max-w-xl max-h-[84vh] bg-slate-950 border-2 border-amber-400/70 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2 font-black text-lg text-amber-300">
            <Award className="w-5 h-5" />
            {dict.quests}
          </div>
          <button
            type="button"
            aria-label={dict.settingsLabels.close}
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Highlighted Daily Special Challenge Card */}
          <div
            data-testid="daily-special-challenge-card"
            className="rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-purple-950/90 via-fuchsia-950/75 to-amber-950/75 p-4 shadow-xl space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
                <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-amber-300">
                  {dict.questsLabels.specialDailyTitle}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                +{GAME_CONSTANTS.SPECIAL_CHALLENGE_REWARD}
              </span>
            </div>

            <p className="text-sm sm:text-base font-extrabold text-white leading-snug">
              {scDesc}
            </p>

            {sc?.claimed ? (
              <div className="flex items-center justify-between gap-2 pt-1 text-xs font-bold text-emerald-300">
                <span className="flex items-center gap-1">
                  <Check className="w-4 h-4" />
                  {dict.questsLabels.claimed}
                </span>
                <span className="flex items-center gap-1 text-slate-200 tabular-nums">
                  <Timer className="w-3.5 h-3.5 text-sky-400" />
                  {dict.questsLabels.specialDailyNextIn}: {formatCountdown(scCooldownMs)}
                </span>
              </div>
            ) : sc?.completed ? (
              <button
                type="button"
                data-testid="claim-special-challenge-btn"
                onClick={onClaimSpecialChallenge}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105 shadow-lg"
              >
                <Coins className="w-4 h-4" />
                <span>
                  {dict.questsLabels.claim} +{GAME_CONSTANTS.SPECIAL_CHALLENGE_REWARD}
                </span>
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] font-semibold text-amber-100/90">
                  {dict.questsLabels.specialDailyPlayHint}
                </span>
                <button
                  type="button"
                  onClick={onPlaySpecialMode}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs uppercase flex items-center justify-center gap-1 cursor-pointer hover:bg-amber-300 shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>{dict.play}</span>
                </button>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
              {dict.questsLabels.dailyTitle}
            </h3>
            <div className="space-y-2">
              {save.dailyQuests.map((qp) => {
                const def = DAILY_QUEST_POOL.find((d) => d.id === qp.id);
                if (!def) return null;
                const ready = qp.progress >= def.target && !qp.claimed;
                return (
                  <div
                    key={qp.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex-1">
                      <div className="text-sm font-bold text-white">
                        {dict.questsLabels.questDesc[def.id]}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400"
                            style={{ width: `${Math.min(100, (qp.progress / def.target) * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-300 tabular-nums">
                          {qp.progress}/{def.target}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimQuest(def.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 ${
                        qp.claimed
                          ? 'bg-slate-800 text-emerald-400'
                          : ready
                            ? 'bg-amber-400 text-slate-950 cursor-pointer hover:bg-amber-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {qp.claimed ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {dict.questsLabels.claimed}
                        </>
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5" />+{def.rewardCoins}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}

              {/* Daily 3/3 All-Complete Bonus Banner */}
              {(() => {
                const claimedCount = save.dailyQuests.filter((q) => q.claimed).length;
                const bonusClaimed = save.dailyBonusClaimedDate === save.dailyDate;
                return (
                  <div
                    className={`rounded-2xl p-3 border flex items-center justify-between gap-3 ${
                      bonusClaimed
                        ? 'bg-emerald-950/40 border-emerald-500/70'
                        : 'bg-amber-950/35 border-amber-400/70'
                    }`}
                  >
                    <div>
                      <div className="font-black text-sm text-amber-300">
                        {dict.questsLabels.dailyBonusTitle} ({claimedCount}/3)
                      </div>
                      <div className="text-xs text-slate-300">
                        {dict.questsLabels.dailyBonusDesc}
                      </div>
                    </div>
                    <div
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shrink-0 ${
                        bonusClaimed
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      {bonusClaimed ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{dict.questsLabels.dailyBonusClaimed}</span>
                        </>
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5" />
                          <span>+{DAILY_ALL_COMPLETE_BONUS}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
              {dict.questsLabels.achievementsTitle}
            </h3>
            <div className="space-y-2">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = save.unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-2xl p-3 border flex items-center justify-between gap-3 ${
                      unlocked
                        ? 'bg-emerald-950/40 border-emerald-500/70'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-extrabold text-sm text-white">
                        {dict.questsLabels.achTitle[ach.id]}
                      </div>
                      <div className="text-xs text-slate-300">
                        {dict.questsLabels.achDesc[ach.id]}
                      </div>
                    </div>
                    <div className="text-xs font-black px-2.5 py-1 rounded-xl bg-slate-800 text-amber-300">
                      +{ach.rewardCoins}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cosmetic Quests Section */}
          <div data-testid="cosmetic-quests-section">
            <div className="flex items-center gap-1.5 mb-1">
              <Crown className="w-4 h-4 text-amber-300" />
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                {dict.questsLabels.cosmeticQuestsTitle}
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 mb-2.5">
              {dict.questsLabels.cosmeticQuestsSubtitle}
            </p>
            <div className="space-y-2">
              {COSMETICS.map((cos) => {
                const unlocked = (save.unlockedCosmetics ?? []).includes(cos.id);
                const progress = getCosmeticQuestProgress(save, cos);
                const pct = Math.min(100, Math.round((progress / cos.questTarget) * 100));
                const rarity = RARITY_COLORS[cos.rarity];
                const info = dict.cosmeticsData[cos.id];
                const cosThumb = thumbsReady ? getCosmeticThumbnail(cos.id) : null;

                return (
                  <div
                    key={cos.id}
                    className={`rounded-2xl p-3 border flex items-center justify-between gap-3 ${
                      unlocked
                        ? 'bg-emerald-950/40 border-emerald-500/70'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-xl bg-slate-950/85 border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                      {cosThumb ? (
                        <img
                          src={cosThumb}
                          alt={info.name}
                          draggable={false}
                          className={`w-full h-full object-contain ${unlocked ? '' : 'opacity-80'}`}
                        />
                      ) : (
                        <Crown className="w-6 h-6 text-amber-300" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-sm text-white">
                          {info.name}
                        </span>
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${rarity.badge}`}>
                          {dict.shopLabels.cosmeticSlots[cos.slot]}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {dict.questsLabels.cosmeticQuestDesc[cos.id]}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${unlocked ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-300 tabular-nums">
                          {progress}/{cos.questTarget}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 shrink-0 ${
                        unlocked
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{dict.questsLabels.unlocked}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>{dict.questsLabels.locked}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LeaderboardModal: React.FC<{
  save: SaveData;
  onInspectPlayer?: (nickname: string) => void;
  onClose: () => void;
}> = ({ save, onInspectPlayer, onClose }) => {
  const dict = TRANSLATIONS[save.language];
  const [tab, setTab] = useState<'my' | 'global' | 'clans'>('my');
  const [sortMetric, setSortMetric] = useState<'trophies' | 'weight'>('trophies');
  const [globalRows, setGlobalRows] = useState<GlobalLeaderboardRow[]>([]);
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [clanRows, setClanRows] = useState<ClanLeaderboardRow[]>([]);
  const [loadingClans, setLoadingClans] = useState(false);

  const loadGlobal = async (
    metric: 'trophies' | 'weight' = sortMetric,
    forceRefresh = false,
  ) => {
    setLoadingGlobal(true);
    try {
      const rows =
        metric === 'trophies'
          ? await fetchTrophyLeaderboard(100, { forceRefresh })
          : await fetchGlobalLeaderboard(100, { forceRefresh });
      setGlobalRows(rows);
    } catch {
      setGlobalRows([]);
    } finally {
      setLoadingGlobal(false);
    }
  };

  const loadClans = async (forceRefresh = false) => {
    setLoadingClans(true);
    try {
      if (forceRefresh) {
        invalidateLeaderboardAndClanCaches();
      }
      const rows = await fetchTopClansLeaderboard(50);
      setClanRows(rows);
    } catch {
      setClanRows([]);
    } finally {
      setLoadingClans(false);
    }
  };

  useEffect(() => {
    if (tab === 'global') {
      loadGlobal(sortMetric);
    } else if (tab === 'clans') {
      loadClans();
    }
  }, [tab, sortMetric]);

  const myNickLower = save.nickname.trim().toLowerCase();
  const myTrophies = Math.max(0, Math.floor(save.trophies ?? 0));
  const myLeague = getLeagueForTrophies(myTrophies);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[84vh] bg-slate-950 border-2 border-amber-400/70 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2 font-black text-lg text-amber-300">
            <Trophy className="w-5 h-5" />
            <span>{dict.leaderboardLabels.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="leaderboard-sync-btn"
              onClick={() => {
                AudioEngine.playClick();
                if (tab === 'clans') {
                  void loadClans(true);
                } else {
                  if (tab === 'my') setTab('global');
                  void loadGlobal(sortMetric, true);
                }
              }}
              disabled={loadingGlobal || loadingClans}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 hover:from-amber-200 hover:to-orange-300 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/25 flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingGlobal || loadingClans ? 'animate-spin' : ''}`}
              />
              <span>{dict.leaderboardLabels.syncBtn}</span>
            </button>
            <button
              type="button"
              aria-label={dict.settingsLabels.close}
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3 Tabs: My Records | World Ranking | Top Bands */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800 flex-1">
            <button
              type="button"
              data-testid="leaderboard-tab-my"
              onClick={() => setTab('my')}
              className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer transition ${
                tab === 'my'
                  ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{dict.leaderboardLabels.myRecordsTab}</span>
            </button>
            <button
              type="button"
              data-testid="leaderboard-tab-global"
              onClick={() => setTab('global')}
              className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer transition ${
                tab === 'global'
                  ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{dict.leaderboardLabels.globalTab}</span>
            </button>
            <button
              type="button"
              data-testid="leaderboard-tab-clans"
              onClick={() => setTab('clans')}
              className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer transition ${
                tab === 'clans'
                  ? 'bg-gradient-to-b from-orange-300 via-orange-500 to-red-600 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{dict.leaderboardLabels.clansTab}</span>
            </button>
          </div>
          {(tab === 'global' || tab === 'clans') && (
            <button
              type="button"
              onClick={() => (tab === 'global' ? loadGlobal(sortMetric, true) : loadClans(true))}
              aria-label={dict.leaderboardLabels.refreshBtn}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-400 text-slate-200 cursor-pointer shrink-0"
            >
              <RefreshCw
                className={`w-4 h-4 ${(tab === 'global' ? loadingGlobal : loadingClans) ? 'animate-spin' : ''}`}
              />
            </button>
          )}
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'my' && (
            <>
              {/* Personal League Banner */}
              <div className="bg-gradient-to-r from-slate-900 via-amber-950/35 to-slate-900 border border-amber-400/50 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{myLeague.badgeIcon}</span>
                  <div>
                    <div className="text-[10px] font-black uppercase text-amber-300/90">
                      {dict.leagues.currentLeagueLabel}
                    </div>
                    <div className="text-sm sm:text-base font-black text-white">
                      {dict.leagues.names[myLeague.id]}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-amber-300 tabular-nums">
                    🏆 {myTrophies}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 tabular-nums">
                    {dict.leagues.maxTrophiesLabel}: {Math.max(myTrophies, save.maxTrophies ?? 0)}
                  </div>
                </div>
              </div>

              {/* Personal Summary Cards */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="bg-slate-900 border border-amber-400/50 rounded-2xl p-3">
                  <div className="text-[10px] font-black uppercase text-slate-400">
                    {dict.leaderboardLabels.bestWeightStat}
                  </div>
                  <div className="text-xl font-black text-amber-300 tabular-nums mt-0.5">
                    {save.stats.maxWeightEver} {dict.hud.kg}
                  </div>
                </div>
                <div className="bg-slate-900 border border-sky-400/40 rounded-2xl p-3">
                  <div className="text-[10px] font-black uppercase text-slate-400">
                    {dict.leaderboardLabels.bestTimeStat}
                  </div>
                  <div className="text-xl font-black text-sky-300 tabular-nums mt-0.5">
                    {save.stats.bestSurvivalTime}s
                  </div>
                </div>
                <div className="bg-slate-900 border border-emerald-400/40 rounded-2xl p-3">
                  <div className="text-[10px] font-black uppercase text-slate-400">
                    {dict.leaderboardLabels.onlineWinsStat}
                  </div>
                  <div className="text-xl font-black text-emerald-300 tabular-nums mt-0.5">
                    {save.stats.onlineWins}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
                  {dict.leaderboardLabels.recentRunsTitle}
                </h3>
                {save.leaderboard.length === 0 ? (
                  <p className="text-center text-slate-400 py-6 font-medium text-sm">
                    {dict.leaderboardLabels.empty}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {save.leaderboard.slice(0, 10).map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : idx === 1
                                  ? 'bg-slate-300 text-slate-950'
                                  : idx === 2
                                    ? 'bg-amber-700 text-amber-100'
                                    : 'bg-slate-800 text-amber-300'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-white truncate">
                              {dict.charactersData[entry.characterId]?.name} ·{' '}
                              {dict.mapsData[entry.mapId]?.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {entry.date} · {dict.modes[entry.mode]?.name} · {entry.survivalTime}s
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-black text-amber-300 tabular-nums">
                            {entry.maxWeight} {dict.hud.kg}
                          </div>
                          <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                            {entry.score} pts
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'global' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
                  <button
                    type="button"
                    data-testid="leaderboard-sort-trophies"
                    onClick={() => setSortMetric('trophies')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase cursor-pointer transition ${
                      sortMetric === 'trophies'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {dict.leaderboardLabels.trophySortTab}
                  </button>
                  <button
                    type="button"
                    data-testid="leaderboard-sort-weight"
                    onClick={() => setSortMetric('weight')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase cursor-pointer transition ${
                      sortMetric === 'weight'
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {dict.leaderboardLabels.weightSortTab}
                  </button>
                </div>
                {onInspectPlayer && (
                  <span className="text-[11px] font-semibold text-slate-400">
                    {dict.leaderboardLabels.clickToInspectHint}
                  </span>
                )}
              </div>

              {loadingGlobal ? (
                <p className="text-center text-slate-300 py-8 font-bold text-sm">
                  {dict.leaderboardLabels.loading}
                </p>
              ) : globalRows.length === 0 ? (
                <p className="text-center text-slate-400 py-8 font-medium text-sm">
                  {dict.leaderboardLabels.globalEmpty}
                </p>
              ) : (
                <div className="space-y-2">
                  {globalRows.map((row, idx) => {
                    const isSelf = row.nicknameLower === myNickLower;
                    const rowTrophies = Math.max(0, Math.floor(row.trophies ?? 0));
                    const rowLeague = getLeagueForTrophies(rowTrophies);
                    return (
                      <button
                        key={row.nicknameLower}
                        type="button"
                        onClick={() => {
                          if (onInspectPlayer) {
                            AudioEngine.playClick();
                            onInspectPlayer(row.nickname);
                          }
                        }}
                        className={`w-full text-left rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 transition ${
                          onInspectPlayer ? 'cursor-pointer hover:border-sky-400/80' : ''
                        } ${
                          isSelf
                            ? 'bg-amber-950/45 border-amber-400 ring-1 ring-amber-400/60'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : idx === 1
                                  ? 'bg-slate-300 text-slate-950'
                                  : idx === 2
                                    ? 'bg-amber-700 text-amber-100'
                                    : 'bg-slate-800 text-sky-300'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm shrink-0" title={dict.leagues.names[rowLeague.id]}>
                                {rowLeague.badgeIcon}
                              </span>
                              <span className="font-black text-sm text-white truncate">
                                {formatNicknameWithTag(row.nickname, row.clanTag)}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                                  {dict.leaderboardLabels.youBadge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {dict.leagues.names[rowLeague.id]} ·{' '}
                              {dict.skinsNames[row.skinId] ||
                                dict.charactersData[row.characterId]?.name}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          {sortMetric === 'trophies' ? (
                            <>
                              <div className="font-black text-base text-amber-300 tabular-nums">
                                🏆 {rowTrophies}
                              </div>
                              <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                                {row.bestWeight} {dict.hud.kg}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-black text-base text-amber-300 tabular-nums">
                                {row.bestWeight} {dict.hud.kg}
                              </div>
                              <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                                🏆 {rowTrophies}
                                {row.bestSurvivalTime > 0 ? ` · ${row.bestSurvivalTime}s` : ''}
                              </div>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'clans' && (
            <>
              {loadingClans ? (
                <p className="text-center text-slate-300 py-8 font-bold text-sm">
                  {dict.leaderboardLabels.loading}
                </p>
              ) : clanRows.length === 0 ? (
                <p className="text-center text-slate-400 py-8 font-medium text-sm">
                  {dict.leaderboardLabels.clansEmpty}
                </p>
              ) : (
                <div className="space-y-2">
                  {clanRows.map((row, idx) => {
                    const isMyClan = save.clanId === row.id;
                    return (
                      <div
                        key={row.id}
                        className={`rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 ${
                          isMyClan
                            ? 'bg-amber-950/45 border-amber-400 ring-1 ring-amber-400/60'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : idx === 1
                                  ? 'bg-slate-300 text-slate-950'
                                  : idx === 2
                                    ? 'bg-amber-700 text-amber-100'
                                    : 'bg-slate-800 text-orange-300'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-white border border-white/25 shrink-0"
                            style={{ backgroundColor: row.color }}
                          >
                            {renderClanIcon(row.icon, 'w-4 h-4')}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-black text-sm text-white truncate">
                                <span style={{ color: row.color }}>[{row.tag}]</span> {row.name}
                              </span>
                              {isMyClan && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                                  {dict.leaderboardLabels.youBadge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {row.leaderNickname} · {row.memberCount}/{CLAN_CONSTANTS.MAX_MEMBERS}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-black text-base text-amber-300 tabular-nums">
                            {row.totalBestWeight} {dict.hud.kg}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{
  save: SaveData;
  cloudNickname?: string | null;
  onUpdateAudio: (audio: SaveData['audio']) => void;
  onChangeLang: (lang: Language) => void;
  onUpdateKeybinding: (action: KeyAction, code: string) => void;
  onResetKeybindings: () => void;
  onResetSave: () => void;
  onDeleteAccount?: () => Promise<{ ok: boolean; errorMessage?: string }>;
  onLogout?: () => void;
  onClose: () => void;
}> = ({
  save,
  cloudNickname,
  onUpdateAudio,
  onChangeLang,
  onUpdateKeybinding,
  onResetKeybindings,
  onResetSave,
  onDeleteAccount,
  onLogout,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [passwordChangedBanner, setPasswordChangedBanner] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetShakeKey, setResetShakeKey] = useState(0);
  const [resetChecking, setResetChecking] = useState(false);
  const [listeningAction, setListeningAction] = useState<KeyAction | null>(null);
  const kb = save.keybindings ?? DEFAULT_KEYBINDINGS;
  const activeAccountNick = (cloudNickname || save.nickname || '').trim();

  useEffect(() => {
    if (!listeningAction) {
      delete document.body.dataset.rebinding;
      return;
    }
    document.body.dataset.rebinding = '1';
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.code || e.code === 'Unidentified') return;
      onUpdateKeybinding(listeningAction, e.code);
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      delete document.body.dataset.rebinding;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [listeningAction, onUpdateKeybinding]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65">
      <div className="w-full max-w-lg max-h-[86vh] bg-slate-950 border-2 border-amber-400/70 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          <h2 className="font-black text-lg text-amber-300">
            {dict.settingsLabels.title}
          </h2>
          <button
            type="button"
            aria-label={dict.settingsLabels.close}
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-slate-300">
              <span>{dict.settingsLabels.musicVolume}</span>
              <span className="tabular-nums">{Math.round(save.audio.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.audio.musicVolume}
              onChange={(e) =>
                onUpdateAudio({ ...save.audio, musicVolume: Number(e.target.value) })
              }
              className="w-full accent-amber-400"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-slate-300">
              <span>{dict.settingsLabels.sfxVolume}</span>
              <span className="tabular-nums">{Math.round(save.audio.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.audio.sfxVolume}
              onChange={(e) =>
                onUpdateAudio({ ...save.audio, sfxVolume: Number(e.target.value) })
              }
              className="w-full accent-amber-400"
            />
          </label>

          <button
            type="button"
            onClick={() => onUpdateAudio({ ...save.audio, muted: !save.audio.muted })}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center gap-2 font-bold text-sm cursor-pointer hover:border-amber-400"
          >
            {save.audio.muted ? (
              <>
                <VolumeX className="w-4 h-4 text-rose-400" />
                {dict.settingsLabels.muted}
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-emerald-400" />
                {dict.settingsLabels.unmuted}
              </>
            )}
          </button>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-amber-300" />
              <span>{dict.settingsLabels.language}</span>
            </div>
            <LanguageCardGrid
              currentLang={save.language}
              onSelect={onChangeLang}
              compact
            />
          </div>

          {/* Controls / Keybindings Section */}
          <div
            data-testid="settings-keybindings-section"
            className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                <Keyboard className="w-4 h-4 shrink-0" />
                <span>{dict.settingsLabels.controlsTitle}</span>
              </div>
              <button
                type="button"
                data-testid="reset-keybindings-btn"
                onClick={() => {
                  setListeningAction(null);
                  onResetKeybindings();
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{dict.settingsLabels.resetKeybindings}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {KEY_ACTION_ORDER.map((action) => {
                const isListening = listeningAction === action;
                const label = formatKeyCodeLabel(kb[action], save.language);
                return (
                  <div
                    key={action}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/85 border border-slate-800"
                  >
                    <span className="text-xs font-bold text-slate-200 truncate">
                      {dict.settingsLabels.keyActions[action]}
                    </span>
                    <button
                      type="button"
                      data-testid={`rebind-${action}`}
                      onClick={() => setListeningAction(isListening ? null : action)}
                      className={`min-w-[110px] px-3 py-1 rounded-lg border text-xs font-black uppercase tracking-wide cursor-pointer transition ${
                        isListening
                          ? 'bg-amber-400 border-yellow-100 text-slate-950 animate-pulse'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-amber-300'
                      }`}
                    >
                      {isListening ? dict.settingsLabels.pressKeyPrompt : label}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {cloudNickname && (
            <div className="rounded-2xl bg-slate-900 border border-sky-500/40 px-3.5 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {dict.settingsLabels.cloudAccountLabel}
                    </div>
                    <div className="text-xs font-black text-white truncate">{cloudNickname}</div>
                  </div>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    data-testid="settings-logout-btn"
                    onClick={() => {
                      AudioEngine.playClick();
                      setShowLogoutConfirm(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{dict.settingsLabels.logoutBtn}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                id="settings-change-password-btn"
                data-testid="settings-change-password-btn"
                onClick={() => {
                  AudioEngine.playClick();
                  setPasswordChangedBanner(false);
                  setShowChangePasswordModal(true);
                }}
                className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>{dict.settingsLabels.changePasswordButton}</span>
              </button>

              {passwordChangedBanner && (
                <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/60 px-3 py-2 text-xs font-black text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>{dict.settingsLabels.changePasswordSuccessBanner}</span>
                </div>
              )}
            </div>
          )}

          <div className="pt-1 space-y-2">
            <button
              type="button"
              data-testid="settings-reset-progress-btn"
              onClick={() => {
                AudioEngine.playClick();
                setResetPassword('');
                setResetError(null);
                setShowResetPassword(false);
                setResetShakeKey(0);
                setShowResetModal(true);
              }}
              className="w-full py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs font-bold cursor-pointer hover:bg-rose-900/60 transition"
            >
              {dict.settingsLabels.resetProgress}
            </button>

            {activeAccountNick && onDeleteAccount && (
              <button
                type="button"
                id="settings-delete-account-btn"
                data-testid="settings-delete-account-btn"
                onClick={() => {
                  AudioEngine.playClick();
                  setShowDeleteAccountModal(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-700/90 via-rose-700/90 to-red-800/90 hover:brightness-110 border border-rose-400/70 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md transition"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>{dict.settingsLabels.deleteAccountBtn}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {showChangePasswordModal && activeAccountNick && (
        <ChangePasswordModal
          lang={save.language}
          nickname={activeAccountNick}
          onClose={() => setShowChangePasswordModal(false)}
          onSuccess={() => setPasswordChangedBanner(true)}
        />
      )}

      {showDeleteAccountModal && activeAccountNick && onDeleteAccount && (
        <DeleteAccountModal
          lang={save.language}
          nickname={activeAccountNick}
          trophies={Math.max(0, Math.floor(save.trophies ?? 0))}
          coins={Math.max(0, Math.floor(save.coins ?? 0))}
          unlockedSkinsCount={save.unlockedSkins?.length ?? 0}
          selectedSkinId={save.selectedSkins[save.selectedCharacter]}
          onConfirmDelete={onDeleteAccount}
          onClose={() => setShowDeleteAccountModal(false)}
        />
      )}

      {/* Reassuring Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div
          data-testid="logout-confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm bg-slate-950 border-2 border-sky-400/80 rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800">
              <h3 className="font-black text-lg text-sky-300">
                {dict.settingsLabels.logoutConfirmTitle}
              </h3>
            </div>
            <div className="p-5 space-y-5">
              <p className="text-sm text-slate-200 leading-relaxed font-medium">
                {dict.settingsLabels.logoutConfirmBeforeBold}
                <strong className="text-sky-300 font-black">
                  {dict.settingsLabels.logoutConfirmBold}
                </strong>
                {dict.settingsLabels.logoutConfirmAfterBold}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="logout-cancel-btn"
                  onClick={() => {
                    AudioEngine.playClick();
                    setShowLogoutConfirm(false);
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-black text-xs sm:text-sm cursor-pointer transition"
                >
                  {dict.settingsLabels.logoutConfirmStay}
                </button>
                <button
                  type="button"
                  data-testid="logout-confirm-btn"
                  onClick={() => {
                    AudioEngine.playClick();
                    setShowLogoutConfirm(false);
                    onLogout?.();
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 border-b-4 border-b-blue-900 text-white font-black text-xs sm:text-sm cursor-pointer transition active:translate-y-0.5"
                >
                  {dict.settingsLabels.logoutConfirmYes}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Password-Protected Full Progress Reset Modal */}
      {showResetModal && (
        <div
          data-testid="reset-password-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (resetChecking) return;
              const targetNick = (cloudNickname || save.nickname || '').trim();
              setResetError(null);
              setResetChecking(true);
              try {
                const res = await verifyCloudAccountPassword(targetNick, resetPassword);
                if (!res.ok) {
                  AudioEngine.playTrophyLoss();
                  setResetError(
                    res.error === 'NETWORK_ERROR'
                      ? dict.settingsLabels.resetModalNetworkError
                      : dict.settingsLabels.resetModalWrongPassword,
                  );
                  setResetShakeKey((k) => k + 1);
                  return;
                }
                setShowResetModal(false);
                onResetSave();
              } catch {
                AudioEngine.playTrophyLoss();
                setResetError(dict.settingsLabels.resetModalNetworkError);
                setResetShakeKey((k) => k + 1);
              } finally {
                setResetChecking(false);
              }
            }}
            className="w-full max-w-md bg-slate-950 border-2 border-rose-500/90 rounded-3xl shadow-[0_24px_80px_rgba(225,29,72,0.35)] overflow-hidden"
          >
            <div className="px-5 py-4 bg-gradient-to-b from-rose-950/85 to-slate-950 border-b border-rose-500/40 flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
              <h3 className="font-black text-sm sm:text-base text-rose-200 tracking-wide">
                {dict.settingsLabels.resetModalTitle}
              </h3>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-rose-100/95 leading-relaxed font-semibold">
                {dict.settingsLabels.resetModalBody}
              </p>

              <div
                key={resetShakeKey}
                className={resetShakeKey > 0 ? 'animate-input-shake' : undefined}
              >
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    data-testid="reset-password-input"
                    value={resetPassword}
                    onChange={(e) => {
                      setResetPassword(e.target.value);
                      if (resetError) setResetError(null);
                    }}
                    placeholder={dict.settingsLabels.resetModalPasswordPlaceholder}
                    aria-label={dict.settingsLabels.resetModalPasswordPlaceholder}
                    autoFocus
                    className={`w-full px-4 py-2.5 pr-11 rounded-2xl bg-slate-900 border-2 outline-none text-white font-bold text-sm transition ${
                      resetError
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-slate-700 focus:border-rose-400'
                    }`}
                  />
                  <button
                    type="button"
                    aria-label="Toggle password"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showResetPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {resetError && (
                <div
                  data-testid="reset-password-error"
                  className="rounded-xl bg-rose-950/85 border border-rose-500/80 px-3 py-2 text-xs font-black text-rose-200 flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="reset-cancel-btn"
                  disabled={resetChecking}
                  onClick={() => {
                    AudioEngine.playClick();
                    setShowResetModal(false);
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-slate-700 hover:bg-slate-600 text-white font-black text-xs sm:text-sm cursor-pointer transition disabled:opacity-60"
                >
                  {dict.settingsLabels.resetModalCancel}
                </button>
                <button
                  type="submit"
                  data-testid="reset-confirm-btn"
                  disabled={resetChecking}
                  className="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-rose-500 to-red-700 hover:from-rose-400 hover:to-red-600 border-b-4 border-b-red-950 text-white font-black text-xs sm:text-sm cursor-pointer transition active:translate-y-0.5 disabled:opacity-60"
                >
                  {resetChecking
                    ? dict.settingsLabels.resetModalChecking
                    : dict.settingsLabels.resetModalConfirm}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const PauseModal: React.FC<{
  lang: Language;
  onResume: () => void;
  onRestart: () => void;
  onToLobby: () => void;
}> = ({ lang, onResume, onRestart, onToLobby }) => {
  const dict = TRANSLATIONS[lang];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70">
      <div className="w-full max-w-sm bg-slate-950 border-2 border-amber-400 rounded-3xl p-6 shadow-2xl text-center space-y-4">
        <h2 className="text-3xl font-black text-amber-300">{dict.pause.title}</h2>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-2xl bg-amber-400 text-slate-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer hover:bg-amber-300"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            {dict.pause.resume}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 rounded-2xl bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-slate-700"
          >
            <RotateCcw className="w-4 h-4" />
            {dict.pause.restart}
          </button>
          <button
            type="button"
            onClick={onToLobby}
            className="w-full py-3 rounded-2xl bg-slate-900 border border-slate-700 text-slate-300 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-slate-800"
          >
            <Home className="w-4 h-4" />
            {dict.pause.toLobby}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ResultModal: React.FC<{
  summary: RunSummary;
  lang: Language;
  onPlayAgain: () => void;
  onToLobby: () => void;
}> = ({ summary, lang, onPlayAgain, onToLobby }) => {
  const dict = TRANSLATIONS[lang];
  const tier = getWeightTierKey(summary.maxWeight);
  const [displayCoins, setDisplayCoins] = useState(0);

  useEffect(() => {
    const target = summary.coinsEarned;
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
  }, [summary.coinsEarned]);

  const reasonText =
    summary.reason === 'special_complete'
      ? dict.result.reasonSpecialComplete
      : summary.reason === 'special_failed'
        ? dict.result.reasonSpecialFailed
        : summary.reason === 'target_reached'
          ? dict.result.reasonTarget
          : summary.reason === 'too_thin'
            ? dict.result.reasonThin
            : summary.reason === 'fell_off'
              ? dict.result.reasonFell
              : dict.result.reasonTime;

  const bd = summary.coinBreakdown;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75 overflow-y-auto">
      <div className="w-full max-w-lg bg-slate-950 border-2 border-amber-400 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="text-center space-y-1">
          <div className="flex flex-wrap items-center justify-center gap-1.5 mb-1">
            {summary.isNewRecord && (
              <div className="inline-block px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                {dict.result.newRecord}
              </div>
            )}
            {summary.winStreak !== undefined && summary.winStreak >= 2 && (
              <div className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-orange-500 text-white text-xs font-black shadow">
                <Flame className="w-3.5 h-3.5 fill-yellow-200 text-yellow-200" />
                <span>
                  {dict.result.streakLabel} {summary.winStreak} (×{bd?.streakMultiplier ?? 1.2})
                </span>
              </div>
            )}
          </div>
          <h2
            className={`text-3xl sm:text-4xl font-black ${
              summary.victory ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {summary.victory ? dict.result.victory : dict.result.gameOver}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 font-medium">{reasonText}</p>
        </div>

        {/* Funny weight-tier commentary */}
        <div className="bg-slate-900 border border-amber-400/40 rounded-2xl px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-amber-200">
          {dict.result.weightComments[tier]}
        </div>

        {/* Snapshot / Screenshot mode preview */}
        {summary.screenshotDataUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-900">
            <img
              src={summary.screenshotDataUrl}
              alt="FAT RUSH Run Snapshot"
              className="w-full h-36 object-cover"
            />
            <a
              href={summary.screenshotDataUrl}
              download={`fat-rush-${summary.maxWeight}kg.png`}
              className="absolute bottom-2 right-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-600 text-xs font-bold text-white flex items-center gap-1 hover:border-amber-400"
            >
              <Download className="w-3.5 h-3.5" />
              {dict.result.saveScreenshot}
            </a>
          </div>
        )}

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {dict.result.maxWeight}
            </div>
            <div className="text-lg font-black text-amber-300 tabular-nums">
              {summary.maxWeight} {dict.hud.kg}
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {dict.result.score}
            </div>
            <div className="text-lg font-black text-white tabular-nums">
              {summary.score}
            </div>
          </div>
          <div className="bg-slate-900 border border-amber-400/50 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {dict.result.coinsEarned}
            </div>
            <div
              data-testid="result-coins-earned"
              className="text-lg font-black text-amber-400 tabular-nums"
            >
              +{displayCoins}
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-2">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {dict.result.time}
            </div>
            <div className="text-sm font-black text-slate-200 tabular-nums">
              {summary.survivalTime}s
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-2">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {dict.result.junkEaten}
            </div>
            <div className="text-sm font-black text-slate-200 tabular-nums">
              {summary.junkEaten}
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-2">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {dict.result.maxCombo}
            </div>
            <div className="text-sm font-black text-slate-200 tabular-nums">
              x{summary.maxCombo}
            </div>
          </div>
        </div>

        {/* Itemized Coin Breakdown */}
        {bd && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200">
              {dict.result.breakdown.base}: +{bd.baseCoins}
            </span>
            {bd.scoreCoins > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-sky-300">
                {dict.result.breakdown.scoreBonus}: +{bd.scoreCoins}
              </span>
            )}
            {bd.survivalCoins > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-emerald-300">
                {dict.result.breakdown.survivalBonus}: +{bd.survivalCoins}
              </span>
            )}
            {bd.placementCoins > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-amber-300">
                {dict.result.breakdown.placementBonus}: +{bd.placementCoins}
              </span>
            )}
            {bd.arenaCoins > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-yellow-300">
                {dict.result.breakdown.arenaBonus}: +{bd.arenaCoins}
              </span>
            )}
            {bd.streakBonusCoins > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-orange-950/70 border border-orange-500/60 text-orange-300">
                {dict.result.breakdown.streakBonus}: +{bd.streakBonusCoins}
              </span>
            )}
            {(bd.boosterBonusCoins ?? 0) > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-950/70 border border-emerald-500/60 text-emerald-300">
                {dict.result.breakdown.boosterBonus}: +{bd.boosterBonusCoins}
              </span>
            )}
          </div>
        )}

        <div className="flex gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 py-3 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            {dict.result.playAgain}
          </button>
          <button
            type="button"
            onClick={onToLobby}
            className="px-5 py-3 rounded-2xl bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-700"
          >
            <Home className="w-4 h-4" />
            {dict.result.toLobby}
          </button>
        </div>
      </div>
    </div>
  );
};
