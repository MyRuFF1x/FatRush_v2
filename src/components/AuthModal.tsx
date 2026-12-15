import React, { useEffect, useState } from 'react';
import { AlertTriangle, Cloud, Eye, EyeOff, Globe, LogIn, UserPlus } from 'lucide-react';
import {
  AuthErrorCode,
  loginCloudAccount,
  readLocalDeviceLock,
  registerCloudAccount,
} from '../game/FirebaseService';
import { TRANSLATIONS } from '../game/i18n';
import { CloudUserProfile, Language, SaveData } from '../game/types';

interface AuthModalProps {
  save: SaveData;
  lockedNickname: string | null;
  onChangeLang: (lang: Language) => void;
  onAuthenticated: (saveData: SaveData, profile: CloudUserProfile, isNewAccount?: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  save,
  lockedNickname,
  onChangeLang,
  onAuthenticated,
}) => {
  const dict = TRANSLATIONS[save.language];
  const initialLocalLock = readLocalDeviceLock()?.nickname ?? lockedNickname ?? null;
  const [mode, setMode] = useState<'register' | 'login'>(initialLocalLock ? 'login' : 'register');
  const [nickname, setNickname] = useState<string>(initialLocalLock ?? '');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [knownLockedNick, setKnownLockedNick] = useState<string | null>(initialLocalLock);

  useEffect(() => {
    const currentLock = readLocalDeviceLock()?.nickname ?? lockedNickname ?? null;
    setKnownLockedNick(currentLock);
    if (currentLock) {
      setNickname((prev) => prev || currentLock);
    }
  }, [lockedNickname]);

  const mapErrorToText = (code?: AuthErrorCode, lockNick?: string): string => {
    switch (code) {
      case 'DEVICE_LOCKED':
        return `${dict.auth.deviceLockedPrefix} ${lockNick || knownLockedNick || ''}`.trim();
      case 'NICKNAME_TAKEN':
        return dict.auth.errNicknameTaken;
      case 'INVALID_NICKNAME':
        return dict.auth.errNicknameInvalid;
      case 'PASSWORD_TOO_SHORT':
        return dict.auth.errPasswordShort;
      case 'INVALID_CREDENTIALS':
        return dict.auth.errInvalidCredentials;
      default:
        return dict.auth.errNetwork;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (mode === 'register') {
      const localLock = readLocalDeviceLock();
      if (localLock) {
        setKnownLockedNick(localLock.nickname);
        setErrorMsg(`${dict.auth.deviceLockedPrefix} ${localLock.nickname}`);
        return;
      }
    }

    setErrorMsg(null);
    setLoading(true);
    let timeoutId: number | undefined;
    try {
      const authPromise =
        mode === 'register'
          ? registerCloudAccount(nickname, password, save)
          : loginCloudAccount(nickname, password);

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error('AUTH_TIMEOUT')), 4000);
      });

      const res = await Promise.race([authPromise, timeoutPromise]);

      if (res.ok && res.saveData && res.profile) {
        onAuthenticated(res.saveData, res.profile, mode === 'register');
        return;
      }

      if (res.error === 'DEVICE_LOCKED' && res.lockedNickname) {
        setKnownLockedNick(res.lockedNickname);
      }
      setErrorMsg(mapErrorToText(res.error, res.lockedNickname));
    } catch (err) {
      console.error('Auth request error:', err);
      setErrorMsg(dict.auth.errNetwork);
    } finally {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/82 backdrop-blur-md">
      <div className="w-full max-w-md bg-slate-950 border-[3px] border-amber-400/90 rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-300 font-black text-xl tracking-wide uppercase">
              <Cloud className="w-6 h-6 text-sky-400 shrink-0" />
              <span>{mode === 'register' ? dict.auth.titleRegister : dict.auth.titleLogin}</span>
            </div>
            <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-0.5 gap-0.5">
              <Globe className="w-3.5 h-3.5 text-sky-400 ml-1" />
              {(['ru', 'en', 'es'] as Language[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => onChangeLang(lng)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase cursor-pointer ${
                    save.language === lng
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {lng}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-300 font-medium leading-relaxed">
            {dict.auth.subtitle}
          </p>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1 rounded-2xl border border-slate-800">
            <button
              type="button"
              data-testid="auth-tab-register"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'register'
                  ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{dict.auth.tabRegister}</span>
            </button>

            <button
              type="button"
              data-testid="auth-tab-login"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'login'
                  ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{dict.auth.tabLogin}</span>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div
              data-testid="auth-error-banner"
              className="rounded-2xl bg-rose-950/75 border border-rose-400/75 px-3.5 py-2.5 flex items-start gap-2.5 text-xs font-bold text-rose-100"
            >
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-slate-300">
              {dict.auth.nicknameLabel}
            </span>
            <input
              type="text"
              data-testid="auth-nickname-input"
              maxLength={16}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={dict.auth.nicknamePlaceholder}
              className="w-full px-4 py-2.5 rounded-2xl bg-slate-900 border-2 border-slate-700 focus:border-amber-400 outline-none text-white font-bold text-sm"
              required
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-slate-300">
              {dict.auth.passwordLabel}
            </span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                data-testid="auth-password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={dict.auth.passwordPlaceholder}
                className="w-full px-4 py-2.5 pr-11 rounded-2xl bg-slate-900 border-2 border-slate-700 focus:border-amber-400 outline-none text-white font-bold text-sm"
                required
              />
              <button
                type="button"
                aria-label="Toggle password"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            data-testid="auth-submit-btn"
            disabled={loading}
            className={`w-full py-3.5 px-5 rounded-2xl border-b-4 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition active:translate-y-0.5 disabled:opacity-60 ${
              mode === 'register'
                ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-orange-800 text-slate-950'
                : 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 border-b-blue-900 text-white'
            }`}
          >
            {mode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>
              {loading
                ? dict.auth.loading
                : mode === 'register'
                  ? dict.auth.submitRegister
                  : dict.auth.submitLogin}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
