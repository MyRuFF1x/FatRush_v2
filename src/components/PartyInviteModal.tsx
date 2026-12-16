import React, { useEffect, useState } from 'react';
import { Check, Gamepad2, Shield, Sparkles, Swords, Trophy, Users, X } from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { CHARACTERS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import { formatNicknameWithTag, getLeagueProgress } from '../game/rules';
import { ensureThumbnailsGenerated, getSkinThumbnail } from '../game/SkinThumbnails';
import { Language, LeagueId, PartyInviteItem } from '../game/types';

interface PartyInviteModalProps {
  invite: PartyInviteItem;
  lang: Language;
  onAccept: (invite: PartyInviteItem) => void;
  onDecline: (invite: PartyInviteItem, muteFor5Min: boolean) => void;
}

const LEAGUE_BADGE_CLASSES: Record<LeagueId, string> = {
  bronze: 'from-amber-500 to-amber-900 border-amber-300 text-amber-100',
  silver: 'from-slate-200 to-slate-600 border-slate-100 text-slate-950',
  gold: 'from-yellow-300 to-amber-600 border-yellow-100 text-slate-950',
  diamond: 'from-sky-300 to-blue-700 border-cyan-200 text-white',
  master: 'from-orange-400 to-rose-700 border-yellow-200 text-white',
  mass_king: 'from-purple-400 via-fuchsia-600 to-indigo-900 border-yellow-300 text-yellow-100',
};

export const PartyInviteModal: React.FC<PartyInviteModalProps> = ({
  invite,
  lang,
  onAccept,
  onDecline,
}) => {
  const dict = TRANSLATIONS[lang];
  const [thumbsReady, setThumbsReady] = useState(false);
  const [muteFor5Min, setMuteFor5Min] = useState(false);

  useEffect(() => {
    try {
      ensureThumbnailsGenerated();
    } catch {
      // ignore thumbnail fallback errors
    }
    setThumbsReady(true);
  }, []);

  const charId =
    invite.fromCharacterId && CHARACTERS[invite.fromCharacterId]
      ? invite.fromCharacterId
      : 'yura';
  const skinId = invite.fromSkinId || CHARACTERS[charId].defaultSkinId;
  const senderThumb = thumbsReady ? getSkinThumbnail(skinId) : null;

  const trophies = Math.max(0, Math.round(invite.fromTrophies ?? 0));
  const leagueProg = getLeagueProgress(trophies);
  const leagueName = dict.leagues.names[leagueProg.current.id];
  const leagueBadgeCls = LEAGUE_BADGE_CLASSES[leagueProg.current.id] ?? LEAGUE_BADGE_CLASSES.bronze;

  const displayName = formatNicknameWithTag(invite.fromNickname, invite.fromClanTag);
  const modeText = invite.modeLabel || dict.online.party.defaultModeLabel;

  return (
    <div
      data-testid="party-invite-fullscreen-modal"
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-[#080c18]/78 backdrop-blur-[14px] [-webkit-backdrop-filter:blur(14px)]"
    >
      <div className="relative w-[min(460px,92vw)] rounded-[28px] border-[3px] border-[#fbbf24] bg-gradient-to-b from-[#1e3a8a] to-[#0f172a] shadow-[0_0_48px_rgba(251,191,36,0.45),0_20px_50px_rgba(0,0,0,0.7)] overflow-hidden animate-party-card-in">
        {/* Header */}
        <div className="relative px-5 py-4 bg-gradient-to-r from-[#1d4ed8]/90 via-[#2563eb]/90 to-[#d97706]/85 border-b-[3px] border-[#fbbf24] flex items-center justify-center gap-2.5 text-center shadow-lg">
          <Swords className="w-6 h-6 text-[#fde047] shrink-0 drop-shadow" />
          <h2 className="font-black text-lg sm:text-xl tracking-wider uppercase text-white [text-shadow:0_2px_0_#000]">
            {dict.online.party.modalTitle}
          </h2>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Sender Showcase Card */}
          <div className="rounded-2xl border-2 border-[#60a5fa]/65 bg-[#080c18]/75 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-inner">
            <div className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-2xl border-[3px] border-[#fbbf24] bg-gradient-to-b from-[#1e3a8a]/80 to-[#0f172a] flex items-center justify-center shrink-0 overflow-hidden shadow-[0_0_20px_rgba(251,191,36,0.3)]">
              {senderThumb ? (
                <img
                  src={senderThumb}
                  alt={invite.fromNickname}
                  draggable={false}
                  className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
                />
              ) : (
                <Sparkles className="w-9 h-9 text-amber-300" />
              )}
              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-slate-950/90 border border-sky-400/70 text-[10px] font-black text-sky-200 flex items-center gap-0.5">
                <Users className="w-3 h-3" />
                {invite.memberCount}/4
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="font-black text-lg sm:text-xl text-white truncate [text-shadow:0_2px_0_#000]">
                {displayName}
              </div>

              {/* League Emblem + Trophies Row */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border bg-gradient-to-b ${leagueBadgeCls} text-[11px] font-black shadow`}
                >
                  <Shield className="w-3 h-3 shrink-0" />
                  <span>{leagueProg.current.badgeIcon}</span>
                  <span>{leagueName}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/75 text-amber-200 text-xs font-black tabular-nums">
                  <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>🏆 {trophies.toLocaleString()}</span>
                </span>
              </div>

              {/* Invited Mode Chip */}
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/60 text-sky-100 text-xs font-extrabold">
                <Gamepad2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="truncate">
                  {dict.online.party.modePrefix}: {modeText}
                </span>
              </div>
            </div>
          </div>

          {/* Two Side-by-Side Brawl Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="party-invite-accept-btn"
              onMouseEnter={() => AudioEngine.playHover()}
              onClick={() => onAccept(invite)}
              className="w-full py-3.5 px-3 rounded-2xl border-2 border-[#86efac]/85 border-b-[5px] border-b-[#14532d] bg-gradient-to-b from-[#22c55e] to-[#16a34a] text-white font-black text-sm sm:text-base uppercase tracking-wider shadow-[0_6px_22px_rgba(34,197,94,0.4)] flex items-center justify-center gap-1.5 cursor-pointer transition hover:brightness-110 active:translate-y-0.5 [text-shadow:0_2px_0_rgba(0,0,0,0.45)]"
            >
              <span>{dict.online.party.acceptBtn}</span>
            </button>

            <button
              type="button"
              data-testid="party-invite-decline-btn"
              onMouseEnter={() => AudioEngine.playHover()}
              onClick={() => onDecline(invite, muteFor5Min)}
              className="w-full py-3.5 px-3 rounded-2xl border-2 border-[#fca5a5]/80 border-b-[5px] border-b-[#7f1d1d] bg-gradient-to-b from-[#ef4444] to-[#dc2626] text-white font-black text-sm sm:text-base uppercase tracking-wider shadow-[0_6px_22px_rgba(239,68,68,0.35)] flex items-center justify-center gap-1.5 cursor-pointer transition hover:brightness-110 active:translate-y-0.5 [text-shadow:0_2px_0_rgba(0,0,0,0.45)]"
            >
              <span>{dict.online.party.declineBtn}</span>
            </button>
          </div>

          {/* Interactive Blue -> Orange Mute-for-5-Min Checkbox Row */}
          <label
            data-testid="party-invite-mute-checkbox-row"
            className="flex items-center justify-center gap-2.5 pt-1 cursor-pointer select-none group"
          >
            <input
              type="checkbox"
              data-testid="party-invite-mute-checkbox"
              checked={muteFor5Min}
              onChange={(e) => {
                AudioEngine.playClick();
                setMuteFor5Min(e.target.checked);
              }}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`w-6 h-6 rounded-[6px] flex items-center justify-center transition-colors shrink-0 shadow-md ${
                muteFor5Min
                  ? 'bg-[#f97316] border-2 border-[#fdba74]'
                  : 'bg-[#2563eb] border-2 border-[#60a5fa] group-hover:brightness-110'
              }`}
            >
              {muteFor5Min && <Check className="w-4 h-4 text-white stroke-[3.5]" />}
            </span>
            <span className="text-sm font-black text-slate-100 tracking-wide">
              {dict.online.party.mute5MinBtn}
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
