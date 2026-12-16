import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { changeUserPassword } from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import { ensureThumbnailsGenerated, getSkinThumbnail } from '../game/SkinThumbnails';
import { Language } from '../game/types';

export interface ChangePasswordModalProps {
  lang: Language;
  nickname: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  lang,
  nickname,
  onClose,
  onSuccess,
}) => {
  const dict = TRANSLATIONS[lang];
  const s = dict.settingsLabels;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!successMsg) return;
    const timer = window.setTimeout(() => {
      onClose();
    }, 1300);
    return () => window.clearTimeout(timer);
  }, [successMsg, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || successMsg) return;
    setErrorMsg(null);

    if (newPassword.length < 4) {
      setErrorMsg(s.changePasswordErrShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(s.changePasswordErrMismatch);
      return;
    }

    setBusy(true);
    try {
      const res = await changeUserPassword(nickname, currentPassword, newPassword);
      if (!res.ok) {
        if (res.error === 'INVALID_CURRENT_PASSWORD') {
          setErrorMsg(s.changePasswordErrWrong);
        } else if (res.error === 'NOT_OWNER') {
          setErrorMsg(s.changePasswordErrNotLoggedIn);
        } else {
          setErrorMsg(s.changePasswordNetworkErr);
        }
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg(s.changePasswordSuccessBanner);
      onSuccess?.();
    } catch {
      setErrorMsg(s.changePasswordNetworkErr);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        id="change-password-modal"
        className="w-full max-w-md rounded-3xl bg-slate-900 border-2 border-amber-400/50 shadow-[0_24px_70px_rgba(0,0,0,0.75)] p-5 sm:p-6 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-amber-300 truncate">
                {s.changePasswordTitle}
              </h3>
              <p className="text-xs font-bold text-slate-400 truncate">@{nickname}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 transition cursor-pointer shrink-0"
            aria-label={s.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Current Password */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-1.5">
              {s.currentPasswordLabel}
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setErrorMsg(null);
                }}
                autoFocus
                required
                disabled={busy || Boolean(successMsg)}
                placeholder={s.currentPasswordLabel}
                className="w-full rounded-xl bg-slate-950/90 border border-white/15 focus:border-amber-400 px-3.5 py-2.5 pr-11 text-sm font-bold text-white outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                tabIndex={-1}
                aria-label="Toggle current password visibility"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-1.5">
              {s.newPasswordLabel}
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setErrorMsg(null);
                }}
                minLength={4}
                required
                disabled={busy || Boolean(successMsg)}
                placeholder={dict.auth.passwordPlaceholder}
                className="w-full rounded-xl bg-slate-950/90 border border-white/15 focus:border-amber-400 px-3.5 py-2.5 pr-11 text-sm font-bold text-white outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                tabIndex={-1}
                aria-label="Toggle new password visibility"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-1.5">
              {s.confirmPasswordLabel}
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setErrorMsg(null);
                }}
                minLength={4}
                required
                disabled={busy || Boolean(successMsg)}
                placeholder={s.confirmPasswordLabel}
                className="w-full rounded-xl bg-slate-950/90 border border-white/15 focus:border-amber-400 px-3.5 py-2.5 pr-11 text-sm font-bold text-white outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                tabIndex={-1}
                aria-label="Toggle confirm password visibility"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/50 px-3.5 py-2.5 text-xs font-extrabold text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-500/25 border border-emerald-400/60 px-3.5 py-2.5 text-xs sm:text-sm font-black text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-extrabold text-xs uppercase tracking-wider text-slate-200 transition cursor-pointer"
            >
              {s.close}
            </button>
            <button
              id="change-password-submit-btn"
              type="submit"
              disabled={busy || Boolean(successMsg)}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 disabled:opacity-60 text-slate-950 font-black text-xs uppercase tracking-wider shadow-[0_4px_0_#9a3412] active:translate-y-0.5 transition cursor-pointer"
            >
              {busy ? s.changePasswordSaving : s.changePasswordBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export interface DeleteAccountModalProps {
  lang: Language;
  nickname: string;
  trophies: number;
  coins: number;
  unlockedSkinsCount: number;
  selectedSkinId: string;
  onConfirmDelete: () => Promise<{ ok: boolean; errorMessage?: string }>;
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  lang,
  nickname,
  trophies,
  coins,
  unlockedSkinsCount,
  selectedSkinId,
  onConfirmDelete,
  onClose,
}) => {
  const dict = TRANSLATIONS[lang];
  const d = dict.deleteAccount;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [typedNickname, setTypedNickname] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const skinThumb = useMemo(() => {
    ensureThumbnailsGenerated();
    return getSkinThumbnail(selectedSkinId);
  }, [selectedSkinId]);

  useEffect(() => {
    if (step !== 2) return;
    setCountdown(3);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [step]);

  const nicknameMatches = typedNickname.trim() === nickname.trim() && nickname.trim().length > 0;

  const handleFinalDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nicknameMatches || deleting) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await onConfirmDelete();
      if (!res.ok) {
        setErrorMsg(res.errorMessage || d.errNetwork);
        setDeleting(false);
      }
    } catch {
      setErrorMsg(d.errNetwork);
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        id="delete-account-modal"
        className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-rose-950/50 border-2 border-rose-500/60 shadow-[0_28px_80px_rgba(244,63,94,0.28)] p-5 sm:p-6 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & 3-Step Indicator */}
        <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-rose-500/25">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-rose-300">
                {d.title}
              </h3>
              <p className="text-[11px] font-black uppercase tracking-wider text-rose-200/70">
                {d.stepLabel} {step} {d.ofLabel} 3
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {([1, 2, 3] as const).map((sNum) => (
              <div
                key={sNum}
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black border transition ${
                  step === sNum
                    ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.65)] scale-105'
                    : step > sNum
                      ? 'bg-rose-500/35 text-rose-200 border-rose-400/50'
                      : 'bg-white/5 text-slate-400 border-white/15'
                }`}
              >
                {sNum}
              </div>
            ))}
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="ml-2 p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 transition cursor-pointer"
              aria-label={dict.settingsLabels.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* STEP 1/3: Visual Loss Preview */}
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-sm sm:text-base font-black text-white leading-snug">
              {d.step1Headline}
            </p>

            {/* Loss Preview Card */}
            <div className="rounded-2xl bg-slate-950/85 border border-rose-400/35 p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-20 h-24 rounded-2xl bg-gradient-to-b from-slate-800/80 to-slate-950 border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                {skinThumb ? (
                  <img
                    src={skinThumb}
                    alt={nickname}
                    className="w-full h-full object-contain"
                    draggable={false}
                  />
                ) : (
                  <Sparkles className="w-8 h-8 text-amber-300" />
                )}
              </div>

              <div className="flex-1 w-full">
                <div className="text-base font-black text-white mb-2.5 text-center sm:text-left truncate">
                  {nickname}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-2.5 py-2 text-center">
                    <Trophy className="w-4 h-4 text-amber-300 mx-auto mb-0.5" />
                    <div className="text-sm font-black text-amber-200 tabular-nums">
                      {trophies.toLocaleString()}
                    </div>
                    <div className="text-[10px] font-bold text-amber-200/75 uppercase truncate">
                      {d.trophiesLabel}
                    </div>
                  </div>
                  <div className="rounded-xl bg-yellow-500/15 border border-yellow-400/35 px-2.5 py-2 text-center">
                    <Coins className="w-4 h-4 text-yellow-300 mx-auto mb-0.5" />
                    <div className="text-sm font-black text-yellow-200 tabular-nums">
                      {coins.toLocaleString()}
                    </div>
                    <div className="text-[10px] font-bold text-yellow-200/75 uppercase truncate">
                      {d.coinsLabel}
                    </div>
                  </div>
                  <div className="rounded-xl bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-2 text-center">
                    <Sparkles className="w-4 h-4 text-cyan-300 mx-auto mb-0.5" />
                    <div className="text-sm font-black text-cyan-200 tabular-nums">
                      {unlockedSkinsCount}
                    </div>
                    <div className="text-[10px] font-bold text-cyan-200/75 uppercase truncate">
                      {d.skinsLabel}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-3 flex items-start gap-2.5 text-xs font-bold text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{d.step1Warning}</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-[0_4px_0_#15803d] active:translate-y-0.5 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{d.keepAccountBtn}</span>
              </button>
              <button
                id="delete-account-step1-next"
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/55 text-rose-200 font-black text-xs sm:text-sm uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{d.continueStep2Btn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2/3: Checkbox + 3s Countdown */}
        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm sm:text-base font-black text-white leading-snug">
              {d.step2Headline}
            </p>

            <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-950/85 border border-rose-400/40 cursor-pointer hover:border-rose-400/75 transition">
              <input
                id="delete-account-step2-checkbox"
                type="checkbox"
                checked={confirmedCheck}
                onChange={(e) => setConfirmedCheck(e.target.checked)}
                className="mt-0.5 w-5 h-5 accent-rose-500 rounded cursor-pointer shrink-0"
              />
              <span className="text-xs sm:text-sm font-bold text-rose-100 leading-relaxed select-none">
                {d.step2Checkbox}
              </span>
            </label>

            {countdown > 0 && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-center text-xs font-black text-amber-200">
                ⏳ {d.step2TimerLabel}:{' '}
                <span className="text-sm text-amber-300 tabular-nums">{countdown}s</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmedCheck(false);
                  setStep(1);
                }}
                className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-extrabold text-xs sm:text-sm uppercase tracking-wider text-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{d.backBtn}</span>
              </button>
              <button
                id="delete-account-step2-next"
                type="button"
                disabled={!confirmedCheck || countdown > 0}
                onClick={() => setStep(3)}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-[0_4px_0_#991b1b] active:translate-y-0.5 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>
                  {countdown > 0 ? `${d.continueStep3Btn} (${countdown})` : d.continueStep3Btn}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3/3: Exact Nickname Verification */}
        {step === 3 && (
          <form onSubmit={handleFinalDelete} className="space-y-4">
            <p className="text-sm sm:text-base font-black text-rose-200 leading-snug">
              {d.step3Headline}
            </p>

            <div className="rounded-2xl bg-slate-950/85 border border-rose-500/45 p-4 space-y-2.5">
              <p className="text-xs font-bold text-slate-300 leading-relaxed">
                {d.step3InstructionPrefix}
              </p>
              <div className="inline-flex items-center px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-sm font-black text-rose-200 select-all">
                {nickname}
              </div>
              <input
                id="delete-account-nickname-input"
                type="text"
                value={typedNickname}
                onChange={(e) => {
                  setTypedNickname(e.target.value);
                  setErrorMsg(null);
                }}
                autoFocus
                disabled={deleting}
                placeholder={d.step3InputPlaceholder}
                className="w-full rounded-xl bg-slate-900 border-2 border-white/15 focus:border-rose-500 px-3.5 py-2.5 text-sm font-black text-white outline-none transition"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-400/60 px-3.5 py-2.5 text-xs font-extrabold text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setTypedNickname('');
                  setErrorMsg(null);
                  setStep(2);
                }}
                className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-50 font-extrabold text-xs sm:text-sm uppercase tracking-wider text-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{d.backBtn}</span>
              </button>
              <button
                id="delete-account-final-btn"
                type="submit"
                disabled={!nicknameMatches || deleting}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-[0_4px_0_#7f1d1d] active:translate-y-0.5 transition cursor-pointer"
              >
                {deleting ? d.deletingBtn : d.finalDeleteBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
