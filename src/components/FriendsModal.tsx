import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  DoorOpen,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import {
  fetchFriendsList,
  markDirectMessagesRead,
  removeFriend,
  respondFriendRequest,
  searchPlayersByNickname,
  sendDirectMessage,
  sendFriendRequest,
  subscribeDirectMessages,
} from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import { formatNicknameWithTag, getLeagueForTrophies } from '../game/rules';
import {
  DirectMessage,
  FriendProfileInfo,
  FriendRequestItem,
  PresenceStatus,
  SaveData,
} from '../game/types';

interface FriendsModalProps {
  save: SaveData;
  myNickname: string;
  incomingRequests: FriendRequestItem[];
  unreadBySender?: Record<string, number>;
  currentRoomCode?: string | null;
  initialChatPeerNickname?: string | null;
  onOpenProfile?: (nickname: string) => void;
  onJoinRoomCode?: (code: string) => void;
  onInviteToLobby: (friendNicknameLower: string) => Promise<void> | void;
  onInviteToParty?: (friendNickname: string) => Promise<{ ok: boolean; reason?: string } | void> | void;
  onClose: () => void;
}

const CHAT_STICKERS = ['🍔', '🔥', '👑', '😎', '💪', '🏆'];

export const FriendsModal: React.FC<FriendsModalProps> = ({
  save,
  myNickname,
  incomingRequests,
  unreadBySender = {},
  currentRoomCode = null,
  initialChatPeerNickname = null,
  onOpenProfile,
  onJoinRoomCode,
  onInviteToLobby,
  onInviteToParty,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const myLower = myNickname.trim().toLowerCase();

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendProfileInfo[] | null>(null);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());
  const [friends, setFriends] = useState<FriendProfileInfo[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [invitedFriend, setInvitedFriend] = useState<string | null>(null);
  const [partyFeedback, setPartyFeedback] = useState<{ nick: string; ok: boolean; msg: string } | null>(null);

  const [activeChatPeer, setActiveChatPeer] = useState<{
    nickname: string;
    nicknameLower: string;
    clanTag?: string | null;
    presenceStatus?: PresenceStatus;
  } | null>(() =>
    initialChatPeerNickname
      ? {
          nickname: initialChatPeerNickname,
          nicknameLower: initialChatPeerNickname.trim().toLowerCase(),
        }
      : null,
  );
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([]);
  const [dmText, setDmText] = useState('');
  const [dmSending, setDmSending] = useState(false);
  const [dmNotice, setDmNotice] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const prevMsgCountRef = useRef(0);

  useEffect(() => {
    if (initialChatPeerNickname) {
      setActiveChatPeer({
        nickname: initialChatPeerNickname,
        nicknameLower: initialChatPeerNickname.trim().toLowerCase(),
      });
    }
  }, [initialChatPeerNickname]);

  const loadFriends = useCallback(async (forceRefresh = false) => {
    if (!myLower) return;
    setLoadingFriends(true);
    try {
      const list = await fetchFriendsList(myLower, { forceRefresh });
      setFriends(list);
    } finally {
      setLoadingFriends(false);
    }
  }, [myLower]);

  useEffect(() => {
    loadFriends();
    const id = window.setInterval(() => {
      if (!document.hidden) {
        loadFriends();
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [loadFriends]);

  // Subscribe to real-time Direct Chat when a peer is selected
  useEffect(() => {
    if (!activeChatPeer || !myNickname) {
      setDmMessages([]);
      prevMsgCountRef.current = 0;
      return;
    }
    prevMsgCountRef.current = 0;
    const unsub = subscribeDirectMessages(myNickname, activeChatPeer.nickname, (msgs) => {
      if (msgs.length > prevMsgCountRef.current && prevMsgCountRef.current > 0) {
        const last = msgs[msgs.length - 1];
        if (last && last.fromNicknameLower !== myLower) {
          AudioEngine.playChatPop();
        }
      }
      prevMsgCountRef.current = msgs.length;
      setDmMessages(msgs);
      if (msgs.some((m) => m.toNicknameLower === myLower && !m.read)) {
        void markDirectMessagesRead(myNickname, activeChatPeer.nickname);
      }
    });
    void markDirectMessagesRead(myNickname, activeChatPeer.nickname);
    return () => unsub();
  }, [activeChatPeer?.nicknameLower, myNickname, myLower]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [dmMessages.length, activeChatPeer?.nicknameLower]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (q.length < 2) return;
    setSearching(true);
    try {
      const found = await searchPlayersByNickname(q, myLower);
      setSearchResults(found);
    } finally {
      setSearching(false);
    }
  };

  const handleAddFriend = async (target: FriendProfileInfo) => {
    const res = await sendFriendRequest(myNickname, target.nickname);
    if (res.ok || res.reason === 'ALREADY_SENT') {
      setSentRequests((prev) => new Set(prev).add(target.nicknameLower));
    }
  };

  const handleRespond = async (req: FriendRequestItem, accept: boolean) => {
    await respondFriendRequest(req, accept);
    if (accept) {
      await loadFriends();
    }
  };

  const handleRemove = async (friendLower: string) => {
    await removeFriend(myLower, friendLower);
    setFriends((prev) => prev.filter((f) => f.nicknameLower !== friendLower));
  };

  const handleInvite = async (friendLower: string) => {
    await onInviteToLobby(friendLower);
    setInvitedFriend(friendLower);
    window.setTimeout(() => setInvitedFriend(null), 2200);
  };

  const handleSendDm = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeChatPeer || dmSending) return;
    const text = dmText.trim();
    if (!text) return;
    setDmSending(true);
    setDmText('');
    AudioEngine.playChatPop();
    try {
      await sendDirectMessage({
        fromNickname: myNickname,
        toNickname: activeChatPeer.nickname,
        text,
        type: 'text',
      });
    } finally {
      setDmSending(false);
    }
  };

  const handleSendSticker = async (sticker: string) => {
    if (!activeChatPeer || dmSending) return;
    setDmSending(true);
    AudioEngine.playChatPop();
    try {
      await sendDirectMessage({
        fromNickname: myNickname,
        toNickname: activeChatPeer.nickname,
        text: sticker,
        type: 'sticker',
      });
    } finally {
      setDmSending(false);
    }
  };

  const handleSendRoomInvite = async () => {
    if (!activeChatPeer || dmSending) return;
    if (!currentRoomCode) {
      setDmNotice(dict.friends.chatNoRoomNotice);
      window.setTimeout(() => setDmNotice(null), 2600);
      return;
    }
    setDmSending(true);
    AudioEngine.playChatPop();
    try {
      await sendDirectMessage({
        fromNickname: myNickname,
        toNickname: activeChatPeer.nickname,
        text: `${dict.friends.chatRoomCodeLabel} #${currentRoomCode}`,
        type: 'room_invite',
        roomCode: currentRoomCode,
      });
    } finally {
      setDmSending(false);
    }
  };

  const renderStatusBadge = (status: PresenceStatus) => {
    if (status === 'in_lobby') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/70 text-[10px] font-black text-sky-300">
          <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
          {dict.friends.statusInLobby}
        </span>
      );
    }
    if (status === 'online') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/70 text-[10px] font-black text-emerald-300">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          {dict.friends.statusOnline}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-400">
        <span className="w-2 h-2 rounded-full bg-slate-500" />
        {dict.friends.statusOffline}
      </span>
    );
  };

  const handleInviteParty = async (friendNickname: string) => {
    if (!onInviteToParty) return;
    const res = await onInviteToParty(friendNickname);
    if (res && !res.ok) {
      const msg =
        res.reason === 'PARTY_FULL'
          ? dict.friends.partyFull
          : res.reason === 'ALREADY_IN_PARTY'
            ? dict.friends.alreadyInParty
            : dict.friends.playerOffline;
      setPartyFeedback({ nick: friendNickname.toLowerCase(), ok: false, msg });
    } else {
      setPartyFeedback({
        nick: friendNickname.toLowerCase(),
        ok: true,
        msg: dict.friends.partySent,
      });
    }
    window.setTimeout(() => setPartyFeedback(null), 2200);
  };

  const friendLowerSet = new Set(friends.map((f) => f.nicknameLower));
  const matchedFriendMeta = activeChatPeer
    ? friends.find((f) => f.nicknameLower === activeChatPeer.nicknameLower)
    : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-xl max-h-[86vh] bg-slate-950 border-2 border-amber-400/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          {activeChatPeer ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  AudioEngine.playClick();
                  setActiveChatPeer(null);
                }}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <MessageCircle className="w-5 h-5 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-black text-base text-white truncate">
                  {dict.friends.chatTitlePrefix}{' '}
                  {formatNicknameWithTag(
                    matchedFriendMeta?.nickname ?? activeChatPeer.nickname,
                    matchedFriendMeta?.clanTag ?? activeChatPeer.clanTag,
                  )}
                </div>
                {matchedFriendMeta && (
                  <div className="mt-0.5">{renderStatusBadge(matchedFriendMeta.presenceStatus)}</div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 font-black text-lg text-amber-300">
              <Users className="w-5 h-5 text-sky-400" />
              <span>{dict.friends.title}</span>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {activeChatPeer && onOpenProfile && (
              <button
                type="button"
                onClick={() => {
                  AudioEngine.playClick();
                  onOpenProfile(activeChatPeer.nickname);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{dict.friends.viewProfileBtn}</span>
              </button>
            )}
            {!activeChatPeer && (
              <button
                type="button"
                data-testid="friends-sync-btn"
                onClick={() => {
                  AudioEngine.playClick();
                  void loadFriends(true);
                }}
                disabled={loadingFriends}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 hover:from-sky-300 hover:to-emerald-300 text-slate-950 font-black text-xs shadow-lg shadow-sky-500/25 flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFriends ? 'animate-spin' : ''}`} />
                <span>{dict.friends.syncBtn}</span>
              </button>
            )}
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

        {activeChatPeer ? (
          /* DIRECT CHAT VIEW */
          <div data-testid="friends-dm-panel" className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-950/90">
              {dmMessages.length === 0 ? (
                <div className="py-12 text-center text-xs sm:text-sm text-slate-400 font-semibold">
                  {dict.friends.chatEmpty}
                </div>
              ) : (
                dmMessages.map((msg) => {
                  const isMine = msg.fromNicknameLower === myLower;
                  const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  if (msg.type === 'coin_gift') {
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className="max-w-[82%] rounded-2xl px-3.5 py-2.5 bg-gradient-to-br from-amber-500/30 via-yellow-500/20 to-orange-600/30 border-2 border-amber-400 text-amber-100 shadow-lg">
                          <div className="flex items-center gap-1.5 text-xs font-black text-amber-300 uppercase">
                            <Coins className="w-4 h-4 text-amber-300" />
                            <span>{dict.friends.chatGiftBtn}</span>
                          </div>
                          <div className="text-base font-black text-yellow-200 mt-0.5">
                            {msg.text}
                          </div>
                          <div className="text-[10px] text-amber-200/70 text-right mt-1">{timeStr}</div>
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'room_invite' && msg.roomCode) {
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className="max-w-[84%] rounded-2xl px-3.5 py-2.5 bg-sky-950/75 border-2 border-sky-400 text-white shadow-lg space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-black text-sky-300 uppercase">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{dict.friends.chatRoomCodeLabel}</span>
                          </div>
                          <div className="font-black text-sm tracking-widest text-amber-300">
                            #{msg.roomCode}
                          </div>
                          {!isMine && onJoinRoomCode && (
                            <button
                              type="button"
                              onClick={() => {
                                AudioEngine.playClick();
                                onJoinRoomCode(msg.roomCode!);
                              }}
                              className="w-full py-1.5 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>{dict.friends.chatJoinRoomBtn}</span>
                            </button>
                          )}
                          <div className="text-[10px] text-sky-200/70 text-right">{timeStr}</div>
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'sticker') {
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className="flex flex-col items-end">
                          <span className="text-4xl leading-none select-none drop-shadow-md">
                            {msg.text}
                          </span>
                          <span className="text-[10px] text-slate-500 mt-0.5">{timeStr}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow ${
                          isMine
                            ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white rounded-br-sm'
                            : 'bg-slate-900 border border-slate-700 text-slate-100 rounded-bl-sm'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-medium break-words whitespace-pre-wrap">
                          {msg.text}
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 text-right ${
                            isMine ? 'text-sky-100/75' : 'text-slate-400'
                          }`}
                        >
                          {timeStr}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {dmNotice && (
              <div className="px-4 py-1.5 bg-amber-950/90 border-t border-amber-500/60 text-[11px] font-bold text-amber-200 text-center">
                {dmNotice}
              </div>
            )}

            {/* Quick stickers + Room code invite bar */}
            <div className="px-4 py-2 border-t border-slate-800 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 mr-1 hidden sm:inline">
                  {dict.friends.chatStickersLabel}:
                </span>
                {CHAT_STICKERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void handleSendSticker(st)}
                    className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-base cursor-pointer transition hover:scale-110"
                  >
                    {st}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleSendRoomInvite()}
                className="px-2.5 py-1 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/70 text-[11px] font-black text-sky-200 flex items-center gap-1 cursor-pointer"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>{dict.friends.chatSendRoomBtn}</span>
              </button>
            </div>

            {/* Message Input */}
            <form
              onSubmit={handleSendDm}
              className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2"
            >
              <input
                type="text"
                data-testid="dm-chat-input"
                maxLength={280}
                value={dmText}
                onChange={(e) => setDmText(e.target.value)}
                placeholder={dict.friends.chatPlaceholder}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 focus:border-sky-400 outline-none text-sm text-white font-medium"
              />
              <button
                type="submit"
                data-testid="dm-chat-send-btn"
                disabled={dmSending || dmText.trim().length === 0}
                className="px-4 py-2.5 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 text-white font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{dict.friends.chatSendBtn}</span>
              </button>
            </form>
          </div>
        ) : (
          /* FRIENDS LIST & SEARCH VIEW */
          <div className="p-5 overflow-y-auto space-y-5">
            {/* Search Bar */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  data-testid="friends-search-input"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={dict.friends.searchPlaceholder}
                  className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 focus:border-amber-400 outline-none text-sm text-white font-semibold"
                />
              </div>
              <button
                type="submit"
                data-testid="friends-search-btn"
                disabled={searching || searchText.trim().length < 2}
                className="px-4 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-black text-xs uppercase cursor-pointer hover:brightness-105 disabled:opacity-50"
              >
                {searching ? dict.friends.searching : dict.friends.searchBtn}
              </button>
            </form>

            {/* Search Results */}
            {searchResults !== null && (
              <div className="space-y-2">
                {searchResults.length === 0 ? (
                  <p className="text-xs text-slate-400 font-semibold text-center py-2">
                    {dict.friends.noResults}
                  </p>
                ) : (
                  searchResults.map((p) => {
                    const isFriend = friendLowerSet.has(p.nicknameLower);
                    const isSent = sentRequests.has(p.nicknameLower);
                    const pLeague = getLeagueForTrophies(p.trophies ?? 0);
                    return (
                      <div
                        key={p.nicknameLower}
                        className="bg-slate-900/95 border border-sky-500/40 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProfile?.(p.nickname)}
                          className="min-w-0 text-left cursor-pointer hover:opacity-90"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm">{pLeague.badgeIcon}</span>
                            <span className="font-black text-sm text-white truncate underline decoration-slate-600">
                              {formatNicknameWithTag(p.nickname, p.clanTag)}
                            </span>
                            {renderStatusBadge(p.presenceStatus)}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            🏆 {p.trophies ?? 0} · {dict.charactersData[p.characterId]?.name} ·{' '}
                            <span className="text-amber-300 font-bold">
                              {p.bestWeight} {dict.hud.kg}
                            </span>
                          </div>
                        </button>

                        {isFriend ? (
                          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-black flex items-center gap-1 shrink-0">
                            <UserCheck className="w-3.5 h-3.5" />
                            {dict.friends.alreadyFriend}
                          </span>
                        ) : isSent ? (
                          <span className="px-3 py-1.5 rounded-xl bg-slate-800 text-amber-300 text-xs font-black flex items-center gap-1 shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            {dict.friends.requestSent}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAddFriend(p)}
                            className="px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs uppercase flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{dict.friends.addFriendBtn}</span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Incoming Friend Requests */}
            {incomingRequests.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                  {dict.friends.incomingRequestsTitle} ({incomingRequests.length})
                </h3>
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-amber-950/35 border border-amber-400/60 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile?.(req.fromNickname)}
                      className="font-black text-sm text-white truncate hover:text-amber-300 cursor-pointer"
                    >
                      {req.fromNickname}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRespond(req, true)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        {dict.friends.acceptBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(req, false)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                      >
                        {dict.friends.declineBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Friends List */}
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                {dict.friends.friendsListTitle} ({friends.length})
              </h3>
              {friends.length === 0 && !loadingFriends ? (
                <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-6 text-center text-xs sm:text-sm text-slate-400 font-medium">
                  {dict.friends.emptyFriends}
                </div>
              ) : (
                friends.map((f) => {
                  const justInvited = invitedFriend === f.nicknameLower;
                  const unread = unreadBySender[f.nicknameLower] ?? 0;
                  const fLeague = getLeagueForTrophies(f.trophies ?? 0);
                  return (
                    <div
                      key={f.nicknameLower}
                      className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          AudioEngine.playClick();
                          onOpenProfile?.(f.nickname);
                        }}
                        className="min-w-0 text-left cursor-pointer hover:opacity-90"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm">{fLeague.badgeIcon}</span>
                          <span className="font-black text-sm sm:text-base text-white truncate underline decoration-slate-700">
                            {formatNicknameWithTag(f.nickname, f.clanTag)}
                          </span>
                          {renderStatusBadge(f.presenceStatus)}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          🏆 {f.trophies ?? 0} · {dict.skinsNames[f.skinId] || dict.charactersData[f.characterId]?.name} ·{' '}
                          <span className="text-amber-300 font-bold tabular-nums">
                            {f.bestWeight} {dict.hud.kg}
                          </span>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid={`friend-chat-btn-${f.nicknameLower}`}
                          onClick={() => {
                            AudioEngine.playClick();
                            setActiveChatPeer({
                              nickname: f.nickname,
                              nicknameLower: f.nicknameLower,
                              clanTag: f.clanTag,
                              presenceStatus: f.presenceStatus,
                            });
                          }}
                          className="relative px-3 py-1.5 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-600 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer hover:brightness-110"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{dict.friends.chatBtn}</span>
                          {unread > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 border border-white text-[9px] font-black text-white leading-none">
                              {unread}
                            </span>
                          )}
                        </button>

                        {onInviteToParty && (
                          <button
                            type="button"
                            onClick={() => handleInviteParty(f.nickname)}
                            className={`px-2.5 py-1.5 rounded-xl font-black text-xs flex items-center gap-1 cursor-pointer transition ${
                              partyFeedback?.nick === f.nicknameLower
                                ? partyFeedback.ok
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-rose-600 text-white'
                                : 'bg-emerald-500/20 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/35'
                            }`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>
                              {partyFeedback?.nick === f.nicknameLower
                                ? partyFeedback.msg
                                : dict.online.party.title}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleInvite(f.nicknameLower)}
                          className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition ${
                            justInvited
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-gradient-to-b from-sky-300 to-blue-600 text-white hover:brightness-110'
                          }`}
                        >
                          {justInvited ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{dict.friends.invitedFeedback}</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>{dict.friends.inviteBtn}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          aria-label={dict.friends.removeBtn}
                          onClick={() => handleRemove(f.nicknameLower)}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-200 cursor-pointer transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
