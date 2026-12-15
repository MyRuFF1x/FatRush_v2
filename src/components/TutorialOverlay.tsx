import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Coins,
  GraduationCap,
  LogOut,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { GAME_CONSTANTS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import { Language, TutorialHudState } from '../game/types';

interface TutorialPromptModalProps {
  lang: Language;
  onStartTutorial: () => void;
  onSkip: () => void;
}

export const TutorialPromptModal: React.FC<TutorialPromptModalProps> = ({
  lang,
  onStartTutorial,
  onSkip,
}) => {
  const dict = TRANSLATIONS[lang].tutorial;

  return (
    <div
      data-testid="tutorial-prompt-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/82 backdrop-blur-md"
    >
      <div className="w-full max-w-md bg-slate-950 border-[3px] border-amber-400 rounded-3xl p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85)] text-center flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 border-2 border-yellow-100 flex items-center justify-center shadow-lg">
          <GraduationCap className="w-8 h-8 text-slate-950 stroke-[2.5]" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-black text-amber-300 tracking-wide uppercase">
            {dict.promptTitle}
          </h2>
          <p className="text-sm text-slate-200 font-semibold leading-relaxed">
            {dict.promptDesc}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-950/80 border-2 border-emerald-400/80 text-emerald-300 font-black text-sm">
          <Coins className="w-4 h-4 text-amber-300" />
          <span>+{GAME_CONSTANTS.TUTORIAL_REWARD_COINS}</span>
        </div>

        <div className="w-full flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            data-testid="tutorial-prompt-start"
            onClick={onStartTutorial}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-2 border-yellow-100 border-b-[5px] border-b-orange-800 text-slate-950 font-black text-sm sm:text-base uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5 hover:brightness-105"
          >
            <span>{dict.promptStart}</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </button>

          <button
            type="button"
            data-testid="tutorial-prompt-skip"
            onClick={onSkip}
            className="w-full py-2.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-xs sm:text-sm cursor-pointer transition"
          >
            {dict.promptSkip}
          </button>
        </div>
      </div>
    </div>
  );
};

interface TutorialSpotlightOverlayProps {
  lang: Language;
  stepIndex: number;
  onNext: () => void;
  onStartPractice: () => void;
  onSkip: () => void;
}

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const TutorialSpotlightOverlay: React.FC<TutorialSpotlightOverlayProps> = ({
  lang,
  stepIndex,
  onNext,
  onStartPractice,
  onSkip,
}) => {
  const dict = TRANSLATIONS[lang].tutorial;
  const steps = dict.stage1Steps;
  const safeIdx = Math.max(0, Math.min(steps.length - 1, stepIndex));
  const step = steps[safeIdx];
  const isLast = safeIdx >= steps.length - 1;
  const [rect, setRect] = useState<SpotRect | null>(null);

  useEffect(() => {
    const measure = () => {
      const el = document.querySelector(`[data-tutorial-id="${step.targetId}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 8;
      setRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: Math.max(24, r.width + pad * 2),
        height: Math.max(24, r.height + pad * 2),
      });
    };
    measure();
    const timer = window.setTimeout(measure, 60);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step.targetId, safeIdx]);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  return (
    <div
      data-testid="tutorial-stage1-overlay"
      className="fixed inset-0 z-50 pointer-events-auto select-none"
    >
      {/* Dimmed Backdrop (cutout around target rect when found) */}
      {rect ? (
        <>
          <div
            className="fixed left-0 top-0 right-0 bg-slate-950/78 transition-all duration-200"
            style={{ height: Math.max(0, rect.top) }}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-slate-950/78 transition-all duration-200"
            style={{ top: rect.top + rect.height }}
          />
          <div
            className="fixed left-0 bg-slate-950/78 transition-all duration-200"
            style={{
              top: rect.top,
              height: rect.height,
              width: Math.max(0, rect.left),
            }}
          />
          <div
            className="fixed right-0 bg-slate-950/78 transition-all duration-200"
            style={{
              top: rect.top,
              height: rect.height,
              left: rect.left + rect.width,
            }}
          />
          {/* Glowing Highlight Ring */}
          <div
            className="fixed rounded-2xl ring-4 ring-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.75)] pointer-events-none transition-all duration-200"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-slate-950/78" />
      )}

      {/* Centered Spotlight Explanation Card */}
      <div className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-md bg-slate-950 border-[3px] border-amber-400 rounded-3xl p-5 shadow-2xl flex flex-col gap-3.5"
          style={
            rect && rect.top > vh * 0.48
              ? { transform: 'translateY(-14%)' }
              : rect && rect.top + rect.height < vh * 0.42 && vw >= 640
                ? { transform: 'translateY(14%)' }
                : undefined
          }
        >
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-400/70 text-[11px] font-black uppercase text-amber-300 tracking-wide">
              {dict.stage1Badge} · {safeIdx + 1}/{steps.length}
            </span>
            <button
              type="button"
              data-testid="tutorial-stage1-skip"
              onClick={onSkip}
              className="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{dict.skipBtn}</span>
            </button>
          </div>

          <div className="space-y-1">
            <h3 className="text-lg sm:text-xl font-black text-white">{step.title}</h3>
            <p className="text-xs sm:text-sm text-slate-200 font-semibold leading-relaxed">
              {step.desc}
            </p>
          </div>

          {/* Step Dots */}
          <div className="flex items-center justify-center gap-1.5">
            {steps.map((s, idx) => (
              <span
                key={s.targetId}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIdx
                    ? 'w-6 bg-amber-400'
                    : idx < safeIdx
                      ? 'w-2.5 bg-emerald-400'
                      : 'w-2 bg-slate-700'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            data-testid="tutorial-stage1-next"
            onClick={isLast ? onStartPractice : onNext}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-2 border-yellow-100 border-b-4 border-b-orange-800 text-slate-950 font-black text-sm uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5 hover:brightness-105"
          >
            <span>{isLast ? dict.practiceBtn : dict.nextBtn}</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface TutorialHudGuideProps {
  lang: Language;
  state: TutorialHudState;
  onExit: () => void;
}

export const TutorialHudGuide: React.FC<TutorialHudGuideProps> = ({
  lang,
  state,
  onExit,
}) => {
  const dict = TRANSLATIONS[lang].tutorial;
  if (!state.active || state.step >= 6) return null;

  const stepInfo = dict.stage2Steps[state.step as 1 | 2 | 3 | 4 | 5];

  return (
    <div
      data-testid="tutorial-stage2-guide"
      className="fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none w-[92vw] max-w-lg"
    >
      <div className="pointer-events-auto bg-slate-950/92 border-2 border-amber-400 rounded-2xl px-4 py-3 shadow-2xl flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-amber-300">
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            <span>{dict.stage2Badge}</span>
          </span>
          <button
            type="button"
            data-testid="tutorial-exit-btn"
            onClick={onExit}
            className="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] sm:text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            <span>{dict.exitTutorialBtn}</span>
          </button>
        </div>

        <div>
          <h4 className="text-sm sm:text-base font-black text-white leading-tight">
            {stepInfo.title}
          </h4>
          <p className="text-[11px] sm:text-xs text-slate-200 font-semibold mt-0.5 leading-snug">
            {stepInfo.desc}
          </p>
        </div>

        {/* Live Step Progress */}
        {state.step === 1 && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {[
              { ok: state.moved, label: dict.stage2Steps[1].checks.move },
              { ok: state.jumped, label: dict.stage2Steps[1].checks.jump },
              { ok: state.dashed, label: dict.stage2Steps[1].checks.dash },
            ].map((item) => (
              <span
                key={item.label}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-black ${
                  item.ok
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {item.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        )}

        {state.step === 2 && (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-150"
                style={{ width: `${Math.min(100, (state.foodEaten / 4) * 100)}%` }}
              />
            </div>
            <span className="text-xs font-black text-amber-300 tabular-nums">
              {Math.min(4, state.foodEaten)}/4
            </span>
          </div>
        )}

        {state.step === 3 && (
          <div className="flex items-center justify-between text-[11px] font-black">
            <span className="text-lime-300 tabular-nums">
              🍉 {Math.min(2, state.watermelonsHit)}/2
            </span>
            <span className={state.watermelonsHit >= 2 ? 'text-cyan-300' : 'text-slate-400'}>
              🥤 / 🍔 ×3
            </span>
          </div>
        )}

        {state.step === 5 && (
          <div className="flex items-center justify-between text-[11px] font-black">
            <span className="text-orange-300 tabular-nums">
              🥦 Boss HP: {Math.max(0, state.bossHp)}/{GAME_CONSTANTS.BOSS_MAX_HP}
            </span>
            <span className="text-amber-300">
              {state.bossHp <= 0 ? '👑 +Chest' : '💣 → 🥦'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

interface TutorialCompleteModalProps {
  lang: Language;
  coinsAwarded: number;
  onReturnToMenu: () => void;
}

export const TutorialCompleteModal: React.FC<TutorialCompleteModalProps> = ({
  lang,
  coinsAwarded,
  onReturnToMenu,
}) => {
  const dict = TRANSLATIONS[lang].tutorial;

  return (
    <div
      data-testid="tutorial-complete-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/82 backdrop-blur-md"
    >
      <div className="w-full max-w-md bg-slate-950 border-[3px] border-amber-400 rounded-3xl p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85)] text-center flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 border-2 border-yellow-100 flex items-center justify-center shadow-lg">
          <Trophy className="w-9 h-9 text-slate-950 stroke-[2.5]" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl font-black text-amber-300 uppercase tracking-wide">
            {dict.completeTitle}
          </h2>
          <p className="text-sm text-slate-200 font-semibold">{dict.completeDesc}</p>
        </div>

        {coinsAwarded > 0 ? (
          <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-950/90 border-2 border-emerald-400 text-emerald-300 font-black text-base shadow-lg">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <span>{dict.completeReward}</span>
          </div>
        ) : (
          <div className="px-4 py-2 rounded-2xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300">
            {dict.completeAlreadyClaimed}
          </div>
        )}

        <button
          type="button"
          data-testid="tutorial-complete-btn"
          onClick={onReturnToMenu}
          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-2 border-yellow-100 border-b-[5px] border-b-orange-800 text-slate-950 font-black text-base uppercase tracking-wide cursor-pointer active:translate-y-0.5 hover:brightness-105"
        >
          {dict.completeReturnBtn}
        </button>
      </div>
    </div>
  );
};
