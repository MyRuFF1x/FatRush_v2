import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Coins,
  Footprints,
  Gift,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { CASE_ORDER, LOOT_CASES } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import { openLootCaseInSave, RARITY_COLORS } from '../game/rules';
import {
  ensureThumbnailsGenerated,
  getPetThumbnail,
  getSkinThumbnail,
} from '../game/SkinThumbnails';
import { CaseId, CaseOpenOutcome, SaveData } from '../game/types';

interface CasesModalProps {
  save: SaveData;
  onSaveUpdated: (nextSave: SaveData) => void;
  onClose: () => void;
}

const CASE_GRADIENTS: Record<CaseId, string> = {
  burger_box: 'from-amber-400 via-orange-500 to-amber-800',
  neon_case: 'from-cyan-400 via-fuchsia-500 to-indigo-800',
  gold_safe: 'from-yellow-200 via-amber-400 to-orange-700',
};

export const CasesModal: React.FC<CasesModalProps> = ({
  save,
  onSaveUpdated,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [thumbsReady, setThumbsReady] = useState(false);
  const [openingCaseId, setOpeningCaseId] = useState<CaseId | null>(null);
  const [revealedOutcome, setRevealedOutcome] = useState<CaseOpenOutcome | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  const clearAnimTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const handleOpenCase = (caseId: CaseId) => {
    if (openingCaseId) return;
    const res = openLootCaseInSave(save, caseId);
    if (!res.ok || !res.outcome) {
      AudioEngine.playTrophyLoss();
      setFeedback(dict.casesModal.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 1800);
      return;
    }

    const outcome = res.outcome;
    onSaveUpdated(outcome.save);
    setRevealedOutcome(null);
    setOpeningCaseId(caseId);
    clearAnimTimers();

    // Mechanical chest rattle ticks
    [0, 180, 360, 560, 760, 960].forEach((ms) => {
      const tid = window.setTimeout(() => AudioEngine.playWheelTick(), ms);
      timersRef.current.push(tid);
    });

    const revealTimer = window.setTimeout(() => {
      AudioEngine.playCaseOpen();
      setOpeningCaseId(null);
      setRevealedOutcome(outcome);
    }, 1250);
    timersRef.current.push(revealTimer);
  };

  return (
    <div
      data-testid="cases-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-slate-950 border-2 border-amber-400/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-black text-base sm:text-lg text-amber-300 leading-tight">
                {dict.casesModal.title}
              </h2>
              <p className="text-[11px] text-slate-300 font-semibold">
                {dict.casesModal.subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-3 py-1 rounded-xl bg-slate-900 border border-amber-400/70 flex items-center gap-1.5 text-sm font-black text-amber-300 tabular-nums">
              <Coins className="w-4 h-4" />
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              aria-label={dict.casesModal.close}
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {feedback && (
            <div className="px-4 py-2 rounded-2xl bg-rose-950/90 border border-rose-400 text-rose-100 text-xs font-black text-center">
              {feedback}
            </div>
          )}

          {/* Opening Shake Stage */}
          {openingCaseId && (
            <div
              data-testid="case-opening-stage"
              className="rounded-3xl bg-gradient-to-b from-slate-900 via-amber-950/40 to-slate-950 border-2 border-amber-300 p-8 flex flex-col items-center justify-center gap-4 text-center shadow-2xl"
            >
              <div
                className={`w-28 h-28 rounded-3xl bg-gradient-to-br ${CASE_GRADIENTS[openingCaseId]} border-4 border-yellow-100 shadow-[0_0_50px_rgba(251,191,36,0.7)] flex items-center justify-center animate-input-shake`}
              >
                <Box className="w-14 h-14 text-slate-950 drop-shadow-lg" />
              </div>
              <div className="text-lg font-black uppercase tracking-widest text-amber-200 animate-pulse">
                {dict.casesModal.openingLabel}
              </div>
            </div>
          )}

          {/* Reward Reveal Stage */}
          {!openingCaseId && revealedOutcome && (
            <div
              data-testid="case-reward-reveal"
              className="rounded-3xl bg-gradient-to-br from-emerald-950/75 via-slate-900 to-amber-950/60 border-2 border-emerald-400 p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xl"
            >
              <div className="flex items-center gap-4">
                <div className="w-24 h-24 rounded-2xl bg-slate-950 border-2 border-amber-300 flex items-center justify-center shrink-0 overflow-hidden shadow-lg">
                  {revealedOutcome.skinId && thumbsReady && getSkinThumbnail(revealedOutcome.skinId) ? (
                    <img
                      src={getSkinThumbnail(revealedOutcome.skinId) ?? undefined}
                      alt={revealedOutcome.skinId}
                      className="w-full h-full object-contain"
                    />
                  ) : revealedOutcome.petId && thumbsReady && getPetThumbnail(revealedOutcome.petId) ? (
                    <img
                      src={getPetThumbnail(revealedOutcome.petId) ?? undefined}
                      alt={revealedOutcome.petId}
                      className="w-full h-full object-contain"
                    />
                  ) : revealedOutcome.trailId ? (
                    <Footprints className="w-10 h-10 text-sky-300" />
                  ) : (
                    <Coins className="w-11 h-11 text-amber-400" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-black uppercase tracking-wider text-emerald-300">
                    {dict.casesModal.rewardTitle}
                  </div>
                  <div className="text-xl font-black text-white">
                    {revealedOutcome.skinId
                      ? `${dict.casesModal.skinRewardLabel}: ${dict.skinsNames[revealedOutcome.skinId] ?? revealedOutcome.skinId}`
                      : revealedOutcome.petId
                        ? `${dict.casesModal.petRewardLabel}: ${dict.petsData[revealedOutcome.petId]?.name ?? revealedOutcome.petId}`
                        : revealedOutcome.trailId
                          ? `${dict.casesModal.trailRewardLabel}: ${dict.trailsData[revealedOutcome.trailId]?.name ?? revealedOutcome.trailId}`
                          : `${dict.casesModal.coinsRewardLabel}: +${revealedOutcome.coinsAwarded.toLocaleString()} 🪙`}
                  </div>
                  {revealedOutcome.isDuplicate && (
                    <div className="text-xs font-black text-amber-300">
                      {dict.casesModal.duplicateNote} +{revealedOutcome.duplicateCoins.toLocaleString()} 🪙
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRevealedOutcome(null)}
                className="px-5 py-2.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs uppercase cursor-pointer shrink-0"
              >
                OK
              </button>
            </div>
          )}

          {/* 3 Loot Case Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {CASE_ORDER.map((cid) => {
              const def = LOOT_CASES[cid];
              const info = dict.casesModal.names[cid];
              const freeCount = Math.max(0, Math.floor(save.casesInventory?.[cid] ?? 0));
              const rarity = RARITY_COLORS[def.rarity];
              const canAfford = freeCount > 0 || save.coins >= def.price;

              return (
                <div
                  key={cid}
                  data-testid={`case-card-${cid}`}
                  className={`relative rounded-3xl border-[3px] bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${rarity.border} p-4 flex flex-col justify-between gap-3`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${rarity.badge}`}>
                      {dict.shopLabels.rarities[def.rarity]}
                    </span>
                    {freeCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black uppercase shadow">
                        {dict.casesModal.freeCountBadge}: {freeCount}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-center text-center gap-2.5 my-1">
                    <div
                      className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${CASE_GRADIENTS[cid]} border-2 border-white/70 shadow-xl flex items-center justify-center`}
                    >
                      <Box className="w-10 h-10 text-slate-950 drop-shadow" />
                    </div>
                    <div className="font-black text-lg text-white leading-tight drop-shadow">
                      {info.name}
                    </div>
                    <p className="text-xs text-white/90 font-semibold leading-snug">
                      {info.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid={`open-case-${cid}`}
                    disabled={Boolean(openingCaseId) || !canAfford}
                    onClick={() => handleOpenCase(cid)}
                    className={`w-full py-2.5 px-3 rounded-2xl border-b-4 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:translate-y-0.5 ${
                      freeCount > 0
                        ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-b-emerald-900 text-slate-950 hover:brightness-105 cursor-pointer'
                        : canAfford
                          ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-amber-900 text-slate-950 hover:brightness-105 cursor-pointer'
                          : 'bg-slate-800/90 border-b-slate-950 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {freeCount > 0 ? (
                      <>
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>{dict.casesModal.openFreeBtn}</span>
                      </>
                    ) : (
                      <>
                        {canAfford ? (
                          <Coins className="w-4 h-4 shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 shrink-0" />
                        )}
                        <span>{dict.casesModal.buyAndOpenBtn}</span>
                        <span className="tabular-nums">({def.price.toLocaleString()})</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
