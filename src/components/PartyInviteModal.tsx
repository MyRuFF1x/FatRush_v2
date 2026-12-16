import React, { useEffect, useState } from 'react';
import { BellOff, Check, Gamepad2, Shield, Sparkles, Swords, Trophy, Users, X } from 'lucide-react';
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
  onDecline: (invite: PartyInviteItem) => void;
  onMute5Min: (invite: PartyInviteItem) => void;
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
  onMute5Min,
}) => {
  const dict = TRANSLATIONS[lang];
  const [thumbsReady, setThumbsReady] = useState(false);

  useEffect(() => {
    try {
      ensureThumbnailsGenerated();
    } catch {
      // ignore thumbnail fallback errors
    }
    setThumbsReady(true);
  }, []);

  const charId = invite.fromCharacterId && CHARACTERS[invite.fromCharacterId]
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
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/65 backdrop-blur-[8px]"
    >
      <div className="relative w-full max-w-md rounded-[30px] border-[3px] border-amber-300 bg-gradient-to-b from-slate-900 via-blue-950/95 to-slate-950 shadow-[0_0_52px_rgba(56,189,248,0.45),0_0_24px_rgba(250,204,21,0.55)] overflow-hidden animate-party-card-in">
        {/* Top Glowing Brawl Header Strip */}
        <div className="relative px-5 py-4 bg-gradient-to-r from-sky-600/85 via-blue-600/85 to-amber-500/85 border-b-[3px] border-amber-200/80 flex items-center justify-center gap-2.5 text-center shadow-lg">
          <Swords className="w-6 h-6 text-yellow-200 shrink-0 drop-shadow" />
          <h2 className="font-black text-lg sm:text-xl tracking-wider uppercase text-white drop-shadow-[0_3px_0_rgba(15,23,42,0.9)]">
            {dict.online.party.modalTitle}
          </h2>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Sender Showcase Card */}
          <div className="rounded-2xl border-2 border-sky-400/60 bg-slate-950/80 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-inner">
            <div className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-2xl border-[3px] border-amber-300 bg-gradient-to-b from-sky-900/70 via-slate-900 to-slate-950 flex items-center justify-center shrink-0 overflow-hidden shadow-[0_0_20px_rgba(56,189,248,0.35)]">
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
              <div className="font-black text-lg sm:text-xl text-white truncate drop-shadow">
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
                  <span>{trophies.toLocaleString()}</span>
                </span>
              </div>

              {/* Selected Mode Chip */}
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-400/50 text-sky-200 text-xs font-extrabold">
                <Gamepad2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="truncate">
                  {dict.online.party.modePrefix}: {modeText}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="party-invite-accept-btn"
              onMouseEnter={() => AudioEngine.playHover()}
              onClick={() => onAccept(invite)}
              className="w-full py-3.5 px-4 rounded-2xl border-2 border-emerald-200 border-b-[6px] border-b-emerald-800 bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 text-slate-950 font-black text-base sm:text-lg uppercase tracking-wider shadow-[0_6px_22px_rgba(16,185,129,0.45)] flex items-center justify-center gap-2 cursor-pointer transition hover:brightness-110 active:translate-y-0.5"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              <span>{dict.online.party.acceptBtn}</span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="party-invite-decline-btn"
                onMouseEnter={() => AudioEngine.playHover()}
                onClick={() => onDecline(invite)}
                className="w-full py-2.5 px-3 rounded-2xl border-2 border-rose-300/80 border-b-4 border-b-rose-900 bg-gradient-to-b from-rose-500 to-red-700 text-white font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition hover:brightness-110 active:translate-y-0.5"
              >
                <X className="w-4 h-4 stroke-[3]" />
                <span>{dict.online.party.declineBtn}</span>
              </button>

              <button
                type="button"
                data-testid="party-invite-mute-btn"
                onMouseEnter={() => AudioEngine.playHover()}
                onClick={() => onMute5Min(invite)}
                className="w-full py-2.5 px-3 rounded-2xl border-2 border-slate-500 border-b-4 border-b-slate-900 bg-gradient-to-b from-slate-600 to-slate-800 text-slate-100 font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition hover:brightness-110 active:translate-y-0.5"
              >
                <BellOff className="w-4 h-4 shrink-0" />
                <span>{dict.online.party.mute5MinBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
