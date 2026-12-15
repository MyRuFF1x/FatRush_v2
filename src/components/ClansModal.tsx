import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Flame,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Skull,
  Trash2,
  UserPlus,
  Users,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { CLAN_CONSTANTS } from '../game/data';
import {
  ClanErrorCode,
  createClan,
  fetchClanByIdStatus,
  fetchClanMembers,
  fetchFriendsList,
  joinClan,
  leaveOrDisbandClan,
  respondClanInvite,
  searchClans,
  sendClanInvite,
} from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import { formatNicknameWithTag, sanitizeClanName, sanitizeClanTag } from '../game/rules';
import {
  ClanIconId,
  ClanInfo,
  ClanInviteItem,
  ClanLeaderboardRow,
  ClanMemberInfo,
  FriendProfileInfo,
  SaveData,
} from '../game/types';

export function renderClanIcon(icon: ClanIconId, className = 'w-5 h-5') {
  switch (icon) {
    case 'flame':
      return <Flame className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'burger':
      return <Utensils className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'skull':
      return <Skull className={className} />;
  }
}

interface ClansModalProps {
  save: SaveData;
  myNickname: string | null;
  incomingInvites: ClanInviteItem[];
  onClanUpdated: (clanId: string | null, clanTag: string | null, newCoins?: number) => void;
  onClose: () => void;
}

export const ClansModal: React.FC<ClansModalProps> = ({
  save,
  myNickname,
  incomingInvites,
  onClanUpdated,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const myLower = (myNickname ?? '').trim().toLowerCase();

  const [subTab, setSubTab] = useState<'search' | 'create'>('search');
  const [myClan, setMyClan] = useState<ClanInfo | null>(null);
  const [members, setMembers] = useState<ClanMemberInfo[]>([]);
  const [loadingMyClan, setLoadingMyClan] = useState(Boolean(save.clanId));
  const [disbandArmed, setDisbandArmed] = useState(false);

  // Search / Join state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRows, setSearchRows] = useState<ClanLeaderboardRow[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);

  // Create Band form
  const [createName, setCreateName] = useState('');
  const [createTag, setCreateTag] = useState('');
  const [createIcon, setCreateIcon] = useState<ClanIconId>('flame');
  const [createColor, setCreateColor] = useState<string>(CLAN_CONSTANTS.COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  // Friends invite picker inside My Band
  const [friends, setFriends] = useState<FriendProfileInfo[]>([]);
  const [invitedSet, setInvitedSet] = useState<Set<string>>(new Set());

  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const showFeedback = (text: string, isError = false) => {
    setFeedback({ text, isError });
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const mapErrorToText = (err?: ClanErrorCode): string => {
    switch (err) {
      case 'INVALID_NAME':
        return dict.clans.errNameInvalid;
      case 'INVALID_TAG':
        return dict.clans.errTagInvalid;
      case 'TAG_TAKEN':
        return dict.clans.errTagTaken;
      case 'CLAN_FULL':
        return dict.clans.errClanFull;
      case 'ALREADY_IN_CLAN':
        return dict.clans.errAlreadyInClan;
      default:
        return dict.auth.errNetwork;
    }
  };

  const loadMyClanData = useCallback(async () => {
    if (!save.clanId) {
      setMyClan(null);
      setMembers([]);
      setLoadingMyClan(false);
      return;
    }
    setLoadingMyClan(true);
    try {
      const res = await fetchClanByIdStatus(save.clanId);
      if (res.status === 'not_found') {
        onClanUpdated(null, null);
        setMyClan(null);
        setMembers([]);
        return;
      }
      const info = res.status === 'ok' ? res.clan : res.cachedClan;
      if (!info) {
        setMyClan(null);
        setMembers([]);
        return;
      }
      setMyClan(info);
      const { members: memList, totalBestWeight } = await fetchClanMembers(info);
      setMembers(memList);
      setMyClan((prev) => (prev ? { ...prev, totalBestWeight } : prev));
      if (myLower) {
        const fl = await fetchFriendsList(myLower);
        setFriends(fl);
      }
    } finally {
      setLoadingMyClan(false);
    }
  }, [save.clanId, myLower, onClanUpdated]);

  const loadSearchResults = useCallback(async (q: string) => {
    setLoadingSearch(true);
    try {
      const rows = await searchClans(q);
      setSearchRows(rows);
    } catch {
      setSearchRows([]);
    } finally {
      setLoadingSearch(false);
    }
  }, []);

  useEffect(() => {
    if (save.clanId) {
      loadMyClanData();
    } else {
      loadSearchResults('');
    }
  }, [save.clanId, loadMyClanData, loadSearchResults]);

  const handleCreateClan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myNickname) {
      showFeedback(dict.auth.errNetwork, true);
      return;
    }
    if (save.coins < CLAN_CONSTANTS.CREATE_COST) {
      showFeedback(dict.clans.errNotEnoughCoins, true);
      return;
    }
    const cleanName = sanitizeClanName(createName);
    const cleanTag = sanitizeClanTag(createTag);
    if (cleanName.length < CLAN_CONSTANTS.NAME_MIN_LEN) {
      showFeedback(dict.clans.errNameInvalid, true);
      return;
    }
    if (cleanTag.length < CLAN_CONSTANTS.TAG_MIN_LEN) {
      showFeedback(dict.clans.errTagInvalid, true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await createClan(
        myNickname,
        cleanName,
        cleanTag,
        createIcon,
        createColor,
        save.stats.maxWeightEver,
      );
      if (res.ok && res.clan) {
        onClanUpdated(res.clan.id, res.clan.tag, save.coins - CLAN_CONSTANTS.CREATE_COST);
        setMyClan(res.clan);
        showFeedback(dict.clans.createdSuccess, false);
      } else {
        showFeedback(mapErrorToText(res.error), true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinClan = async (clanId: string) => {
    if (!myNickname) return;
    setSubmitting(true);
    try {
      const res = await joinClan(myNickname, clanId);
      if (res.ok && res.clan) {
        onClanUpdated(res.clan.id, res.clan.tag);
        setMyClan(res.clan);
        showFeedback(dict.clans.joinedSuccess, false);
      } else {
        showFeedback(mapErrorToText(res.error), true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveOrDisband = async (disband: boolean) => {
    if (!myNickname || !myClan) return;
    if (disband && !disbandArmed) {
      setDisbandArmed(true);
      window.setTimeout(() => setDisbandArmed(false), 3000);
      return;
    }
    setSubmitting(true);
    try {
      const res = await leaveOrDisbandClan(myNickname, myClan.id, disband);
      if (res.ok) {
        onClanUpdated(null, null);
        setMyClan(null);
        setMembers([]);
        setDisbandArmed(false);
        loadSearchResults('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleInviteFriend = async (friendLower: string) => {
    if (!myNickname || !myClan) return;
    const res = await sendClanInvite(myNickname, friendLower, myClan);
    if (res.ok || res.reason === 'ALREADY_INVITED') {
      setInvitedSet((prev) => new Set(prev).add(friendLower));
    } else if (res.reason === 'CLAN_FULL') {
      showFeedback(dict.clans.errClanFull, true);
    }
  };

  const handleRespondInvite = async (invite: ClanInviteItem, accept: boolean) => {
    if (!myNickname) return;
    setSubmitting(true);
    try {
      const res = await respondClanInvite(invite, myNickname, accept);
      if (accept) {
        if (res.ok && res.clan) {
          onClanUpdated(res.clan.id, res.clan.tag);
          setMyClan(res.clan);
          showFeedback(dict.clans.joinedSuccess, false);
        } else if (res.error) {
          showFeedback(mapErrorToText(res.error), true);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isLeader = myClan ? myClan.leaderNicknameLower === myLower : false;
  const invitableFriends = friends.filter(
    (f) => !myClan?.memberNicknames.includes(f.nicknameLower),
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm">
      <div
        data-testid="clans-modal"
        className="w-full max-w-2xl max-h-[88vh] bg-slate-950 border-2 border-amber-400/85 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2 font-black text-base sm:text-lg text-amber-300">
            <Shield className="w-5 h-5 text-orange-400" />
            <span>{dict.clans.title}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-amber-400/60 rounded-full px-3 py-1 text-xs font-black text-amber-300">
              <Coins className="w-3.5 h-3.5" />
              <span className="tabular-nums">{save.coins}</span>
            </div>
            <button
              type="button"
              aria-label={dict.settingsLabels.close}
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div
              className={`rounded-2xl px-4 py-2 text-xs sm:text-sm font-black text-center border ${
                feedback.isError
                  ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                  : 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Incoming Band Invites */}
          {incomingInvites.length > 0 && !save.clanId && (
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                {dict.clans.incomingInvitesTitle} ({incomingInvites.length})
              </h3>
              {incomingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="bg-amber-950/35 border border-amber-400/60 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-black text-sm text-white truncate">
                      [{inv.clanTag}] {inv.clanName}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {inv.fromNickname}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRespondInvite(inv, true)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      {dict.clans.acceptBtn}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRespondInvite(inv, false)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                    >
                      {dict.clans.declineBtn}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* MY CLAN VIEW */}
          {save.clanId ? (
            loadingMyClan ? (
              <p className="text-center text-slate-300 py-8 font-bold text-sm">
                {dict.leaderboardLabels.loading}
              </p>
            ) : myClan ? (
              <div className="space-y-4">
                {/* Clan Header Card */}
                <div className="rounded-3xl border-2 border-slate-700 bg-slate-900/95 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg border-2 border-white/30 shrink-0"
                      style={{ backgroundColor: myClan.color }}
                    >
                      {renderClanIcon(myClan.icon, 'w-7 h-7')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded-lg text-xs font-black text-white shadow"
                          style={{ backgroundColor: myClan.color }}
                        >
                          [{myClan.tag}]
                        </span>
                        <h3 className="font-black text-lg text-white truncate">{myClan.name}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          {myClan.memberNicknames.length} / {CLAN_CONSTANTS.MAX_MEMBERS}
                        </span>
                        <span className="font-bold text-amber-300">
                          {dict.clans.totalWeightLabel}: {myClan.totalBestWeight} {dict.hud.kg}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={loadMyClanData}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      aria-label={dict.leaderboardLabels.refreshBtn}
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleLeaveOrDisband(false)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{dict.clans.leaveBtn}</span>
                    </button>
                    {isLeader && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleLeaveOrDisband(true)}
                        className={`px-3 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition ${
                          disbandArmed
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-200'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {disbandArmed ? dict.clans.disbandConfirm : dict.clans.disbandBtn}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Members Roster */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
                    {dict.clans.membersTitle} ({members.length}/{CLAN_CONSTANTS.MAX_MEMBERS})
                  </h4>
                  <div className="space-y-1.5">
                    {members.map((m) => (
                      <div
                        key={m.nicknameLower}
                        className={`rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 ${
                          m.nicknameLower === myLower
                            ? 'bg-amber-950/35 border-amber-400/70'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {m.isLeader && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
                          <span className="font-black text-sm text-white truncate">
                            {formatNicknameWithTag(m.nickname, myClan.tag)}
                          </span>
                          {m.isLeader && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/60 text-[9px] font-black text-amber-300 uppercase">
                              {dict.clans.leaderBadge}
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-black text-sm text-amber-300 tabular-nums">
                            {m.bestWeight} {dict.hud.kg}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Invite Friends to Band */}
                {myClan.memberNicknames.length < CLAN_CONSTANTS.MAX_MEMBERS && (
                  <div className="space-y-2 pt-1">
                    <h4 className="text-xs font-black uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{dict.clans.inviteFriendTitle}</span>
                    </h4>
                    {invitableFriends.length === 0 ? (
                      <p className="text-xs text-slate-400 font-medium">
                        {dict.clans.noFriendsToInvite}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {invitableFriends.map((f) => {
                          const sent = invitedSet.has(f.nicknameLower);
                          return (
                            <div
                              key={f.nicknameLower}
                              className="rounded-2xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <span className="font-bold text-xs text-white truncate">
                                {formatNicknameWithTag(f.nickname, f.clanTag)}
                              </span>
                              <button
                                type="button"
                                disabled={sent}
                                onClick={() => handleInviteFriend(f.nicknameLower)}
                                className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0 ${
                                  sent
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                                }`}
                              >
                                {sent ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>{dict.clans.invitedFeedback}</span>
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-3 h-3" />
                                    <span>{dict.clans.inviteBtn}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null
          ) : (
            /* NO CLAN: SEARCH OR CREATE */
            <>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  data-testid="clans-tab-search"
                  onClick={() => setSubTab('search')}
                  className={`py-2 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    subTab === 'search'
                      ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 text-white shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{dict.clans.searchTab}</span>
                </button>
                <button
                  type="button"
                  data-testid="clans-tab-create"
                  onClick={() => setSubTab('create')}
                  className={`py-2 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    subTab === 'create'
                      ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{dict.clans.createTab}</span>
                </button>
              </div>

              {subTab === 'search' && (
                <div className="space-y-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      loadSearchResults(searchQuery);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={dict.clans.searchPlaceholder}
                      className="flex-1 px-3.5 py-2 rounded-2xl bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white font-semibold"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs uppercase cursor-pointer"
                    >
                      {dict.clans.searchBtn}
                    </button>
                  </form>

                  {loadingSearch ? (
                    <p className="text-center text-slate-300 py-6 font-bold text-sm">
                      {dict.leaderboardLabels.loading}
                    </p>
                  ) : searchRows.length === 0 ? (
                    <p className="text-center text-slate-400 py-6 font-medium text-sm">
                      {dict.clans.noClansFound}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {searchRows.map((row) => {
                        const isFull = row.memberCount >= CLAN_CONSTANTS.MAX_MEMBERS;
                        return (
                          <div
                            key={row.id}
                            className="rounded-2xl bg-slate-900 border border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-10 h-10 rounded-xl flex items-center justify-center text-white border border-white/25 shrink-0"
                                style={{ backgroundColor: row.color }}
                              >
                                {renderClanIcon(row.icon, 'w-5 h-5')}
                              </div>
                              <div className="min-w-0">
                                <div className="font-black text-sm text-white truncate">
                                  <span style={{ color: row.color }}>[{row.tag}]</span> {row.name}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {row.memberCount}/{CLAN_CONSTANTS.MAX_MEMBERS} ·{' '}
                                  <span className="text-amber-300 font-bold">
                                    {row.totalBestWeight} {dict.hud.kg}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isFull || submitting}
                              onClick={() => handleJoinClan(row.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-emerald-300 to-green-600 text-slate-950 font-black text-xs uppercase cursor-pointer disabled:opacity-45 shrink-0"
                            >
                              {dict.clans.joinBtn}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {subTab === 'create' && (
                <form onSubmit={handleCreateClan} className="space-y-4">
                  <div className="rounded-2xl bg-slate-900/90 border border-amber-400/40 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-white border-2 border-white/30 shadow"
                        style={{ backgroundColor: createColor }}
                      >
                        {renderClanIcon(createIcon, 'w-6 h-6')}
                      </div>
                      <div>
                        <div className="text-sm font-black text-white">
                          [{sanitizeClanTag(createTag) || 'TAG'}] {createName.trim() || dict.clans.createTitle}
                        </div>
                        <div className="text-xs text-slate-400">
                          {dict.clans.createCostLabel}:{' '}
                          <span className="text-amber-300 font-black">
                            {CLAN_CONSTANTS.CREATE_COST} {dict.shopLabels.coins}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-xs font-black uppercase text-slate-300">
                        {dict.clans.nameLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={CLAN_CONSTANTS.NAME_MAX_LEN}
                        value={createName}
                        onChange={(e) => setCreateName(e.target.value)}
                        placeholder={dict.clans.namePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white font-semibold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-black uppercase text-slate-300">
                        {dict.clans.tagLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={CLAN_CONSTANTS.TAG_MAX_LEN}
                        value={createTag}
                        onChange={(e) => setCreateTag(sanitizeClanTag(e.target.value))}
                        placeholder={dict.clans.tagPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-sm text-amber-300 font-black uppercase tracking-wider"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-black uppercase text-slate-300">
                      {dict.clans.iconLabel}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CLAN_CONSTANTS.ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setCreateIcon(ic)}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 cursor-pointer transition ${
                            createIcon === ic
                              ? 'border-amber-300 bg-slate-800 text-amber-300'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {renderClanIcon(ic, 'w-5 h-5')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-black uppercase text-slate-300">
                      {dict.clans.colorLabel}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CLAN_CONSTANTS.COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setCreateColor(col)}
                          className={`w-8 h-8 rounded-full border-2 cursor-pointer transition ${
                            createColor === col ? 'border-white scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="clans-create-submit"
                    className="w-full py-3 rounded-2xl border-2 border-yellow-100 border-b-[5px] border-b-orange-900 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-sm uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer hover:brightness-105 disabled:opacity-50"
                  >
                    <Coins className="w-4 h-4" />
                    <span>
                      {dict.clans.createBtn} ({CLAN_CONSTANTS.CREATE_COST})
                    </span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
