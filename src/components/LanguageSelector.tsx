import React from 'react';
import { Check, Globe, X } from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { TRANSLATIONS } from '../game/i18n';
import { Language } from '../game/types';

export interface LanguageOptionMeta {
  code: Language;
  nativeName: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOptionMeta[] = [
  { code: 'uk', nativeName: 'Українська' },
  { code: 'en', nativeName: 'English' },
  { code: 'ru', nativeName: 'Русский' },
  { code: 'es', nativeName: 'Español' },
  { code: 'de', nativeName: 'Deutsch' },
  { code: 'pl', nativeName: 'Polski' },
  { code: 'ja', nativeName: '日本語' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'pt', nativeName: 'Português' },
  { code: 'ko', nativeName: '한국어' },
];

export const LanguageFlagIcon: React.FC<{
  lang: Language;
  className?: string;
}> = ({ lang, className = 'w-11 h-7' }) => {
  switch (lang) {
    case 'uk':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="20" fill="#0057B7" />
          <rect y="20" width="60" height="20" fill="#FFD700" />
        </svg>
      );
    case 'en':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="40" fill="#012169" />
          <path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" strokeWidth="7" />
          <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="4" />
          <path d="M30,0 V40 M0,20 H60" stroke="#FFFFFF" strokeWidth="11" />
          <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="6.5" />
        </svg>
      );
    case 'ru':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="13.4" fill="#FFFFFF" />
          <rect y="13.3" width="60" height="13.4" fill="#0039A6" />
          <rect y="26.6" width="60" height="13.4" fill="#D52B1E" />
        </svg>
      );
    case 'es':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="10" fill="#AA151B" />
          <rect y="10" width="60" height="20" fill="#F1BF00" />
          <rect y="30" width="60" height="10" fill="#AA151B" />
          <rect x="13" y="14" width="7" height="11" rx="2" fill="#AA151B" />
          <rect x="14.5" y="16" width="4" height="5" rx="1" fill="#F1BF00" />
        </svg>
      );
    case 'de':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="13.4" fill="#111827" />
          <rect y="13.3" width="60" height="13.4" fill="#DD0000" />
          <rect y="26.6" width="60" height="13.4" fill="#FFCE00" />
        </svg>
      );
    case 'pl':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="20" fill="#FFFFFF" />
          <rect y="20" width="60" height="20" fill="#DC143C" />
        </svg>
      );
    case 'ja':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="40" fill="#FFFFFF" />
          <circle cx="30" cy="20" r="10.5" fill="#BC002D" />
        </svg>
      );
    case 'fr':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="20" height="40" fill="#0055A4" />
          <rect x="20" width="20" height="40" fill="#FFFFFF" />
          <rect x="40" width="20" height="40" fill="#EF4135" />
        </svg>
      );
    case 'pt':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="24" height="40" fill="#006600" />
          <rect x="24" width="36" height="40" fill="#FF0000" />
          <circle cx="24" cy="20" r="7.5" fill="#FFCC00" />
          <rect x="21" y="17" width="6" height="6.5" rx="1.5" fill="#FFFFFF" stroke="#003399" strokeWidth="1.2" />
        </svg>
      );
    case 'ko':
      return (
        <svg viewBox="0 0 60 40" className={`${className} rounded-md shadow-sm ring-1 ring-white/25 overflow-hidden`} aria-hidden="true">
          <rect width="60" height="40" fill="#FFFFFF" />
          <path d="M30,10 A10,10 0 0,1 30,30 A5,5 0 0,1 30,20 A5,5 0 0,0 30,10 Z" fill="#CD2E3A" />
          <path d="M30,30 A10,10 0 0,1 30,10 A5,5 0 0,1 30,20 A5,5 0 0,0 30,30 Z" fill="#0047A0" />
          <g stroke="#111827" strokeWidth="2.1" strokeLinecap="round">
            <line x1="11" y1="12" x2="17" y2="7" />
            <line x1="13" y1="14.5" x2="19" y2="9.5" />
            <line x1="43" y1="7" x2="49" y2="12" />
            <line x1="41" y1="9.5" x2="47" y2="14.5" />
            <line x1="11" y1="28" x2="17" y2="33" />
            <line x1="13" y1="25.5" x2="19" y2="30.5" />
            <line x1="43" y1="33" x2="49" y2="28" />
            <line x1="41" y1="30.5" x2="47" y2="25.5" />
          </g>
        </svg>
      );
  }
};

export const LanguageCardGrid: React.FC<{
  currentLang: Language;
  onSelect: (lang: Language) => void;
  compact?: boolean;
}> = ({ currentLang, onSelect, compact = false }) => {
  return (
    <div
      data-testid="language-card-grid"
      className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5"
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = opt.code === currentLang;
        return (
          <button
            key={opt.code}
            type="button"
            data-testid={`lang-card-${opt.code}`}
            aria-pressed={active}
            onClick={() => {
              AudioEngine.playClick();
              onSelect(opt.code);
            }}
            className={`relative flex flex-col items-center justify-between gap-2 rounded-2xl border-2 px-2.5 py-2.5 cursor-pointer transition ${
              compact ? 'min-h-[82px]' : 'min-h-[96px]'
            } ${
              active
                ? 'border-amber-300 bg-gradient-to-b from-amber-500/25 via-emerald-950/60 to-emerald-900/50 ring-2 ring-emerald-400/80 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
                : 'border-slate-700/90 bg-slate-900/90 hover:border-amber-400/70 hover:bg-slate-800/90'
            }`}
          >
            {active && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-400 border-2 border-slate-950 text-slate-950 flex items-center justify-center shadow">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            )}
            <span
              className={`text-xs sm:text-[13px] font-black leading-tight text-center ${
                active ? 'text-amber-200' : 'text-slate-100'
              }`}
            >
              {opt.nativeName}
            </span>
            <LanguageFlagIcon
              lang={opt.code}
              className={compact ? 'w-11 h-7 shrink-0' : 'w-12 h-8 shrink-0'}
            />
          </button>
        );
      })}
    </div>
  );
};

export const LanguageModal: React.FC<{
  currentLang: Language;
  onSelect: (lang: Language) => void;
  onClose: () => void;
}> = ({ currentLang, onSelect, onClose }) => {
  const dict = TRANSLATIONS[currentLang];

  return (
    <div
      data-testid="language-selector-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl bg-slate-950 border-2 border-amber-400/85 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="font-black text-base sm:text-lg text-amber-300 leading-tight">
                {dict.languageModal.title}
              </h2>
              <p className="text-[11px] font-semibold text-slate-400">
                {dict.languageModal.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={dict.languageModal.close}
            onClick={() => {
              AudioEngine.playClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          <LanguageCardGrid
            currentLang={currentLang}
            onSelect={(lng) => {
              onSelect(lng);
            }}
          />
        </div>
      </div>
    </div>
  );
};
