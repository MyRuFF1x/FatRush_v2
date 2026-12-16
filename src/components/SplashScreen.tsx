import React, { useEffect, useRef, useState } from 'react';
import { AudioEngine } from '../game/Audio';
import { TRANSLATIONS } from '../game/i18n';
import { Language } from '../game/types';

interface SplashScreenProps {
  lang: Language;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ lang, onComplete }) => {
  const t = TRANSLATIONS[lang];
  const [stage, setStage] = useState<1 | 2>(1);
  const completedRef = useRef(false);
  const playedStageRef = useRef<number>(0);
  const stage2TimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);

  const clearSplashTimers = () => {
    if (stage2TimerRef.current !== null) {
      window.clearTimeout(stage2TimerRef.current);
      stage2TimerRef.current = null;
    }
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  };

  const finishSplash = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearSplashTimers();
    AudioEngine.stopSplashAudio();
    onComplete();
  };

  useEffect(() => {
    AudioEngine.beginSplash();

    // Attempt immediate audio playback if AudioContext is already allowed
    if (playedStageRef.current !== 1) {
      playedStageRef.current = 1;
      AudioEngine.playSplashStudioChime();
    }

    stage2TimerRef.current = window.setTimeout(() => {
      if (completedRef.current) return;
      setStage(2);
      playedStageRef.current = 2;
      AudioEngine.playSplashSodaBurp();
    }, 2500);

    endTimerRef.current = window.setTimeout(() => {
      finishSplash();
    }, 5500);

    return () => {
      completedRef.current = true;
      clearSplashTimers();
      AudioEngine.stopSplashAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInteractUnlock = () => {
    if (completedRef.current) return;
    AudioEngine.unlock();
    if (stage === 1 && playedStageRef.current < 1) {
      playedStageRef.current = 1;
      AudioEngine.playSplashStudioChime();
    } else if (stage === 2) {
      AudioEngine.playClick();
    }
  };

  return (
    <div
      onPointerDown={handleInteractUnlock}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black select-none overflow-hidden"
    >
      {stage === 1 ? (
        <div
          key="splash-stage-1"
          className="animate-splash-studio flex flex-col items-center justify-center text-center px-6"
        >
          {/* Minimalist geometric white M monogram matching studio aesthetic */}
          <svg
            width="92"
            height="92"
            viewBox="0 0 120 120"
            fill="none"
            className="mb-5 drop-shadow-[0_0_24px_rgba(255,255,255,0.2)]"
          >
            <path
              d="M20 96V24L60 62L100 24V96L82 82V54L60 75L38 54V82L20 96Z"
              stroke="#FFFFFF"
              strokeWidth="8"
              strokeLinejoin="round"
            />
            <path
              d="M20 24L60 62L100 24"
              stroke="#FFFFFF"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div className="text-white font-black tracking-tight text-4xl sm:text-5xl md:text-6xl leading-none">
            MyRuFF1x
          </div>
          <div className="mt-2.5 text-zinc-200 font-light tracking-[0.42em] text-lg sm:text-xl uppercase pl-[0.42em]">
            GAMES
          </div>
          <div className="mt-4 text-zinc-500 font-medium tracking-[0.34em] text-[11px] sm:text-xs uppercase pl-[0.34em]">
            MADE WITH AI
          </div>
        </div>
      ) : (
        <div
          key="splash-stage-2"
          className="animate-splash-logo flex flex-col items-center justify-center text-center px-4"
        >
          {/* Stylized FAT RUSH glossy gold-orange emblem on pure black */}
          <div className="relative flex flex-col items-center">
            <div className="relative inline-flex items-center">
              {/* Cute cartoon cheeseburger emblem on the left */}
              <div className="hidden sm:flex items-center justify-center w-16 h-16 mr-2 rounded-2xl bg-slate-900 border-4 border-amber-400 shadow-[0_8px_24px_rgba(251,191,36,0.45)] -rotate-12 text-4xl">
                🍔
              </div>

              <div className="relative px-4 py-2">
                <div
                  className="text-6xl sm:text-7xl md:text-8xl font-black italic tracking-tight leading-none bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text text-transparent"
                  style={{
                    WebkitTextStroke: '3px #0f172a',
                    filter: 'drop-shadow(0 8px 0 #0f172a) drop-shadow(0 0 28px rgba(251,191,36,0.45))',
                  }}
                >
                  FAT
                </div>
                <div
                  className="text-6xl sm:text-7xl md:text-8xl font-black italic tracking-tight leading-[0.88] bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text text-transparent -mt-1"
                  style={{
                    WebkitTextStroke: '3px #0f172a',
                    filter: 'drop-shadow(0 8px 0 #0f172a) drop-shadow(0 0 28px rgba(249,115,22,0.45))',
                  }}
                >
                  RUSH
                </div>
              </div>

              {/* Golden lightning bolts on the right */}
              <div className="hidden sm:flex flex-col gap-1 ml-2 text-3xl text-amber-300 drop-shadow-[0_0_16px_rgba(250,204,21,0.65)] rotate-12">
                <span>⚡</span>
                <span className="text-xl ml-3">✨</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Skip button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          AudioEngine.unlock();
          finishSplash();
        }}
        className="fixed bottom-5 right-5 z-10 px-4 py-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-300 hover:text-white text-xs sm:text-sm font-bold tracking-wide transition cursor-pointer"
      >
        {t.splash.skip} →
      </button>
    </div>
  );
};
