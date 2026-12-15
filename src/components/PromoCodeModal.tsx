import React, { useState } from 'react';
import { Check, Coins, Crown, Gift, Sparkles, Ticket, X } from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { redeemPromoCode } from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import { PromoRedeemResult, SaveData } from '../game/types';

interface PromoCodeModalProps {
  save: SaveData;
  cloudNickname: string | null;
  onRedeemed: (updatedSave: SaveData) => void;
  onClose: () => void;
}

export const PromoCodeModal: React.FC<PromoCodeModalProps> = ({
  save,
  cloudNickname,
  onRedeemed,
  onClose,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<PromoRedeemResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    AudioEngine.playClick();
    setErrorMsg(null);
    setSuccessInfo(null);

    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg(dict.promo.emptyErr);
      return;
    }

    setLoading(true);
    const res = await redeemPromoCode(cloudNickname ?? (save.nickname || null), cleaned, save);
    setLoading(false);

    if (!res.ok || !res.save) {
      switch (res.reason) {
        case 'not_logged_in':
          setErrorMsg(dict.promo.notLoggedInErr);
          break;
        case 'invalid_code':
          setErrorMsg(dict.promo.invalidErr);
          break;
        case 'inactive':
          setErrorMsg(dict.promo.inactiveErr);
          break;
        case 'exhausted':
          setErrorMsg(dict.promo.exhaustedErr);
          break;
        case 'already_redeemed':
          setErrorMsg(dict.promo.alreadyRedeemedErr);
          break;
        default:
          setErrorMsg(dict.promo.networkErr);
      }
      return;
    }

    AudioEngine.playBuy();
    setSuccessInfo(res);
    setCodeInput('');
    onRedeemed(res.save);
  };

  return (
    <div
      data-testid="promo-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80"
    >
      <div className="w-full max-w-md bg-slate-950 border-[3px] border-amber-400 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-amber-950/75 via-slate-950 to-purple-950/75">
          <div className="flex items-center gap-2.5">
            <Ticket className="w-6 h-6 text-amber-300" />
            <h2 className="font-black text-base sm:text-lg tracking-wide text-amber-300 uppercase">
              {dict.promo.title}
            </h2>
          </div>
          <button
            type="button"
            aria-label={dict.promo.close}
            onClick={() => {
              AudioEngine.playClick();
              onClose();
            }}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-300 font-semibold leading-snug">
            {dict.promo.subtitle}
          </p>

          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder={dict.promo.placeholder}
            maxLength={32}
            autoFocus
            className="w-full px-4 py-3 rounded-2xl bg-slate-900 border-2 border-slate-700 focus:border-amber-400 focus:outline-none text-center text-base sm:text-lg font-black uppercase tracking-widest text-amber-200 placeholder:text-slate-500"
          />

          {errorMsg && (
            <div className="rounded-xl bg-rose-950/80 border border-rose-500 px-3.5 py-2.5 text-center text-xs font-black text-rose-200">
              {errorMsg}
            </div>
          )}

          {successInfo && (
            <div
              data-testid="promo-success-box"
              className={`rounded-2xl border-2 px-4 py-3 text-center space-y-2 ${
                successInfo.isAdminAllUnlock
                  ? 'bg-gradient-to-br from-amber-950/85 via-emerald-950/75 to-slate-900 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
                  : 'bg-emerald-950/70 border-emerald-400'
              }`}
            >
              {successInfo.isAdminAllUnlock ? (
                <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-black text-amber-200 leading-snug">
                  <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                  <span>{dict.promo.adminGodSuccess}</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-1.5 text-xs font-black uppercase text-emerald-300">
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{dict.promo.successTitle}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-black text-white">
                    {(successInfo.coinsAwarded ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-400/70 text-amber-300 tabular-nums">
                        <Coins className="w-4 h-4" />+{successInfo.coinsAwarded} {dict.promo.coinsReward}
                      </span>
                    )}
                    {successInfo.trailId && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/70 text-sky-200">
                        <Sparkles className="w-4 h-4" />
                        {dict.promo.trailReward}: {dict.trailsData[successInfo.trailId]?.name ?? successInfo.trailId}
                      </span>
                    )}
                    {successInfo.petId && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-500/20 border border-pink-400/70 text-pink-200">
                        <Gift className="w-4 h-4" />
                        {dict.promo.petReward}: {dict.petsData[successInfo.petId]?.name ?? successInfo.petId}
                      </span>
                    )}
                    {successInfo.skinId && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-500/20 border border-purple-400/70 text-purple-200">
                        {dict.promo.skinReward}: {dict.skinsNames[successInfo.skinId] ?? successInfo.skinId}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-5 rounded-2xl border-2 border-yellow-100 border-b-[6px] border-b-orange-900 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-sm sm:text-base uppercase tracking-wider shadow-xl hover:brightness-105 active:translate-y-0.5 disabled:opacity-60 cursor-pointer"
          >
            {loading ? dict.promo.activating : dict.promo.activateBtn}
          </button>
        </form>
      </div>
    </div>
  );
};
