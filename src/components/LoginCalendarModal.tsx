import React, { useEffect, useState } from 'react';
import { CalendarDays, Check, Coins, Crown, Gift, Sparkles, X } from 'lucide-react';
import { LOGIN_CALENDAR_REWARDS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import { getNextDay7CalendarPet, getNormalizedCalendarState } from '../game/rules';
import { ensureThumbnailsGenerated, getPetThumbnail } from '../game/SkinThumbnails';
import { PetId, SaveData } from '../game/types';

interface LoginCalendarModalProps {
  save: SaveData;
  onClaim: () => {
    ok: boolean;
    dayClaimed: number;
    coinsAwarded: number;
    petUnlocked: PetId | null;
  };
  onClose: () => void;
}

export const LoginCalendarModal: React.FC<LoginCalendarModalProps> = ({
  save,
  onClaim,
  onClose,
}) => {
  const lang = save?.language && TRANSLATIONS[save.language] ? save.language : 'ru';
  const dict = TRANSLATIONS[lang];
  const safeSaveForCalendar = {
    ...(save ?? {}),
    unlockedPets: Array.isArray(save?.unlockedPets) ? save.unlockedPets : [],
    loginStreak:
      typeof (save as SaveData & { loginStreak?: number })?.loginStreak === 'number'
        ? (save as SaveData & { loginStreak?: number }).loginStreak
        : (save?.loginCalendar?.currentDay ?? 0),
    lastLoginClaimDate:
      (save as SaveData & { lastLoginClaimDate?: string })?.lastLoginClaimDate ??
      save?.loginCalendar?.lastClaimDate ??
      '',
    weeklyPetRotationIndex:
      typeof (save as SaveData & { weeklyPetRotationIndex?: number })?.weeklyPetRotationIndex ===
      'number'
        ? (save as SaveData & { weeklyPetRotationIndex?: number }).weeklyPetRotationIndex
        : 0,
    claimedWeeklyPets: Array.isArray(
      (save as SaveData & { claimedWeeklyPets?: unknown[] })?.claimedWeeklyPets,
    )
      ? (save as SaveData & { claimedWeeklyPets?: unknown[] }).claimedWeeklyPets
      : [],
    loginCalendar: save?.loginCalendar ?? {
      currentDay: 0,
      claimedDays: [],
      lastClaimDate: '',
    },
  };
  const calState = getNormalizedCalendarState(safeSaveForCalendar);
  const claimedDaysList = Array.isArray(calState?.claimedDays) ? calState.claimedDays : [];
  const [thumbsReady, setThumbsReady] = useState(false);
  const [claimedToast, setClaimedToast] = useState<{
    day: number;
    coins: number;
    petId: PetId | null;
  } | null>(null);

  useEffect(() => {
    try {
      ensureThumbnailsGenerated();
    } catch {
      // ignore thumbnail fallback errors
    }
    setThumbsReady(true);
  }, []);

  const nextDay7Pet = getNextDay7CalendarPet(safeSaveForCalendar);
  const displayPetId: PetId = nextDay7Pet ?? 'pet_golden_burger_king';
  const displayPetText = dict.petsData?.[displayPetId] ?? { name: 'Pet', desc: '' };
  const crownSlimeThumb = thumbsReady ? getPetThumbnail(displayPetId) : null;
  const alreadyOwnsExclusive = nextDay7Pet === null;

  const handleClaimClick = () => {
    const res = onClaim();
    if (res?.ok) {
      setClaimedToast({
        day: res.dayClaimed,
        coins: res.coinsAwarded,
        petId: res.petUnlocked,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm">
      <div
        data-testid="login-calendar-modal"
        className="w-full max-w-2xl max-h-[88vh] bg-slate-950 border-2 border-amber-400/85 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-amber-950/60 via-slate-950 to-orange-950/50">
          <div className="flex items-center gap-2.5 font-black text-base sm:text-lg text-amber-300">
            <CalendarDays className="w-5 h-5 text-amber-400 shrink-0" />
            <span>{dict.loginCalendar.title}</span>
          </div>
          <button
            type="button"
            aria-label={dict.loginCalendar.close}
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          <p className="text-xs sm:text-sm text-slate-300 font-semibold text-center">
            {dict.loginCalendar.subtitle}
          </p>

          {claimedToast && (
            <div
              data-testid="calendar-claimed-toast"
              className="rounded-2xl border-2 border-emerald-400 bg-emerald-950/70 px-4 py-2.5 flex items-center justify-center gap-2.5 text-emerald-200 font-black text-xs sm:text-sm shadow-lg"
            >
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                {dict.loginCalendar.rewardClaimedTitle}{' '}
                {claimedToast.petId && dict.petsData?.[claimedToast.petId]
                  ? dict.petsData[claimedToast.petId].name
                  : `+${claimedToast.coins} ${dict.shopLabels.coins}`}
              </span>
            </div>
          )}

          {/* Days 1-6 Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {LOGIN_CALENDAR_REWARDS.filter((r) => r.day < 7).map((reward) => {
              const claimed = claimedDaysList.includes(reward.day);
              const isCurrent = calState.canClaimToday && calState.nextClaimDay === reward.day;
              return (
                <div
                  key={reward.day}
                  data-testid={`calendar-day-${reward.day}`}
                  className={`rounded-2xl border-2 p-3 flex flex-col items-center justify-between gap-2 text-center transition ${
                    claimed
                      ? 'bg-emerald-950/35 border-emerald-500/60 opacity-85'
                      : isCurrent
                        ? 'bg-gradient-to-b from-amber-500/30 via-orange-600/20 to-slate-900 border-amber-300 ring-2 ring-amber-400/70 shadow-lg'
                        : 'bg-slate-900/90 border-slate-800'
                  }`}
                >
                  <div className="w-full flex items-center justify-between text-[11px] font-black uppercase">
                    <span className={isCurrent ? 'text-amber-300' : 'text-slate-400'}>
                      {dict.loginCalendar.dayPrefix} {reward.day}
                    </span>
                    {claimed && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px]">
                        <Check className="w-3 h-3 stroke-[3]" />
                        {dict.loginCalendar.claimedBadge}
                      </span>
                    )}
                  </div>

                  <div className="w-11 h-11 rounded-2xl bg-slate-950/80 border border-amber-400/40 flex items-center justify-center">
                    <Coins className="w-6 h-6 text-amber-400" />
                  </div>

                  <div className="font-black text-base text-amber-300 tabular-nums">
                    +{reward.coins}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Day 7 Grand Prize Card */}
          {(() => {
            const day7 = LOGIN_CALENDAR_REWARDS[6] ?? { day: 7, coins: 1500 };
            const claimed7 = claimedDaysList.includes(7);
            const isCurrent7 = calState.canClaimToday && calState.nextClaimDay === 7;
            return (
              <div
                data-testid="calendar-day-7"
                className={`rounded-3xl border-[3px] p-4 flex flex-col sm:flex-row items-center justify-between gap-4 ${
                  claimed7
                    ? 'bg-emerald-950/35 border-emerald-400/70'
                    : isCurrent7
                      ? 'bg-gradient-to-r from-amber-500/35 via-yellow-500/20 to-orange-600/35 border-amber-300 ring-2 ring-amber-300/80 shadow-xl'
                      : 'bg-gradient-to-r from-amber-950/50 via-slate-900 to-orange-950/40 border-amber-500/60'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-20 h-20 rounded-2xl bg-slate-950/80 border-2 border-amber-300/70 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                    {crownSlimeThumb ? (
                      <img
                        src={crownSlimeThumb}
                        alt={displayPetText.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Crown className="w-9 h-9 text-amber-300" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        {dict.loginCalendar.dayPrefix} 7
                      </span>
                      {claimed7 && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-emerald-500/25 text-emerald-300 text-[10px] font-black uppercase">
                          <Check className="w-3 h-3 stroke-[3]" />
                          {dict.loginCalendar.claimedBadge}
                        </span>
                      )}
                    </div>
                    <div className="font-black text-base sm:text-lg text-amber-200 mt-1">
                      {alreadyOwnsExclusive
                        ? `${day7.coins} ${dict.shopLabels.coins}`
                        : dict.loginCalendar.exclusivePetLabel}
                    </div>
                    <p className="text-xs text-slate-300 leading-snug mt-0.5">
                      {alreadyOwnsExclusive ? dict.loginCalendar.repeatBonusLabel : displayPetText.desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Gift className="w-6 h-6 text-amber-300" />
                </div>
              </div>
            );
          })()}

          {/* Bottom Claim CTA */}
          <div className="pt-1 flex flex-col items-center gap-2">
            {calState.canClaimToday ? (
              <button
                type="button"
                data-testid="calendar-claim-btn"
                onClick={handleClaimClick}
                className="w-full sm:w-auto px-8 py-3 rounded-2xl border-2 border-yellow-100 border-b-[5px] border-b-orange-900 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-sm sm:text-base uppercase tracking-wide shadow-xl hover:brightness-105 active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Gift className="w-5 h-5" />
                <span>
                  {dict.loginCalendar.claimBtn} ({dict.loginCalendar.dayPrefix}{' '}
                  {calState.nextClaimDay})
                </span>
              </button>
            ) : (
              <div className="px-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 text-xs sm:text-sm font-bold text-slate-300 text-center">
                {dict.loginCalendar.todayClaimedHint}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
