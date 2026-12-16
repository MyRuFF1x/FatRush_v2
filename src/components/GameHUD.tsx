import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Crown,
  Disc3,
  Hand,
  Music,
  Pause,
  RotateCcw,
  RotateCw,
  Shield,
  Smile,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { CHARACTERS, DEFAULT_KEYBINDINGS, EMOTES, GAME_CONSTANTS, SKIN_ABILITIES } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import {
  computeComboMultiplier,
  computeVeggieChainMultiplier,
  formatKeyCodeLabel,
  getEmoteDisplayKey,
} from '../game/rules';
import { ensureThumbnailsGenerated, getSkinThumbnail } from '../game/SkinThumbnails';
import {
  ComicPopup,
  EmoteAnimId,
  GameMode,
  HudSnapshot,
  Keybindings,
  Language,
  PowerUpType,
} from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  popups: ComicPopup[];
  mode: GameMode;
  lang: Language;
  muted: boolean;
  selectedSkinId?: string;
  isOnline?: boolean;
  unlockedEmotes?: EmoteAnimId[];
  keybindings?: Keybindings;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  emoteCooldownLeft?: number;
  onTriggerEmote?: (emoteId: EmoteAnimId) => void;
  onTriggerSkinAbility?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  popups,
  mode,
  lang,
  muted,
  selectedSkinId,
  isOnline = false,
  unlockedEmotes = ['wave', 'flip', 'breakdance'],
  keybindings = DEFAULT_KEYBINDINGS,
  onPause,
  onRestart,
  onToggleMute,
  emoteCooldownLeft = 0,
  onTriggerEmote,
  onTriggerSkinAbility,
}) => {
  const dict = TRANSLATIONS[lang];
  const minDanger = hud.weight <= 48;
  const weightProgress = Math.min(
    100,
    Math.max(
      0,
      ((hud.weight - GAME_CONSTANTS.MIN_WEIGHT) /
        (GAME_CONSTANTS.VISUAL_MAX_WEIGHT - GAME_CONSTANTS.MIN_WEIGHT)) *
        100,
    ),
  );

  const comboMult = computeComboMultiplier(hud.combo);
  const windStrength = Math.hypot(hud.windVector.x, hud.windVector.z);

  const [thumbsReady, setThumbsReady] = useState(false);
  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
  }, []);

  // Typewriter reveal + Undertale voice blips synced to quipSeq
  const [typedLen, setTypedLen] = useState(0);
  const quipIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (quipIntervalRef.current !== null) {
      window.clearInterval(quipIntervalRef.current);
      quipIntervalRef.current = null;
    }
    if (!hud.quipText) {
      setTypedLen(0);
      return;
    }

    const fullText = hud.quipText;
    const charId = hud.quipCharacterId;
    let idx = 0;
    setTypedLen(0);

    quipIntervalRef.current = window.setInterval(() => {
      idx += 1;
      setTypedLen(idx);
      const ch = fullText[idx - 1];
      if (ch && ch !== ' ' && idx % 2 === 1) {
        AudioEngine.playVoiceBlip(charId);
      }
      if (idx >= fullText.length && quipIntervalRef.current !== null) {
        window.clearInterval(quipIntervalRef.current);
        quipIntervalRef.current = null;
      }
    }, 32);

    return () => {
      if (quipIntervalRef.current !== null) {
        window.clearInterval(quipIntervalRef.current);
        quipIntervalRef.current = null;
      }
    };
  }, [hud.quipSeq, hud.quipText, hud.quipCharacterId]);

  const portraitSkinId =
    selectedSkinId && !isOnline
      ? selectedSkinId
      : CHARACTERS[hud.quipCharacterId]?.defaultSkinId ?? 'yura_fat';
  const portraitUrl = thumbsReady ? getSkinThumbnail(portraitSkinId) : null;
  const charDisplayName = dict.charactersData[hud.quipCharacterId]?.name ?? 'FIGHTER';

  // Flashing red/orange border feedback during debuff alarm or active debuff
  const [flashTick, setFlashTick] = useState(false);
  useEffect(() => {
    if (!hud.debuffAlert) {
      setFlashTick(false);
      return;
    }
    const id = window.setInterval(() => setFlashTick((v) => !v), 240);
    return () => window.clearInterval(id);
  }, [hud.debuffAlert]);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 overflow-hidden">
      {/* Low-weight danger peripheral vignette */}
      {minDanger && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.55)',
          }}
        />
      )}

      {/* Ghost Spook Eerie Fog Vignette (Abandoned Castle Event) */}
      {hud.ghostSpookSec > 0 && (
        <div
          data-testid="ghost-spook-overlay"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(15, 23, 42, 0.08) 25%, rgba(88, 28, 135, 0.55) 75%, rgba(14, 116, 144, 0.72) 100%)',
            boxShadow: 'inset 0 0 110px rgba(34, 211, 238, 0.52)',
          }}
        />
      )}

      {/* Sticky Caramel Screen Edge Glow (Candy Land Event) */}
      {hud.caramelSlowActive && (
        <div
          data-testid="caramel-slow-overlay"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 85px rgba(217, 119, 6, 0.55)',
          }}
        />
      )}

      {/* Debuff Alarm / Active Debuff Screen Border */}
      {(hud.debuffAlert || hud.activeDebuff) && (
        <div
          data-testid="debuff-border-flash"
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            borderWidth: hud.debuffAlert ? '6px' : '3px',
            borderStyle: 'solid',
            borderColor: hud.debuffAlert
              ? flashTick
                ? 'rgba(239, 68, 68, 0.92)'
                : 'rgba(249, 115, 22, 0.85)'
              : 'rgba(249, 115, 22, 0.45)',
            boxShadow: hud.debuffAlert
              ? flashTick
                ? 'inset 0 0 85px rgba(239, 68, 68, 0.48)'
                : 'inset 0 0 65px rgba(249, 115, 22, 0.36)'
              : 'inset 0 0 36px rgba(249, 115, 22, 0.22)',
          }}
        />
      )}

      {/* Floating Comic Popups */}
      {popups.map((p) => (
        <div
          key={p.id}
          className="fixed font-black text-lg sm:text-2xl tracking-wider whitespace-nowrap pointer-events-none"
          style={{
            left: p.x,
            top: p.y,
            color: p.color,
            opacity: p.opacity,
            transform: `translate(-50%, -50%) scale(${p.scale})`,
            textShadow: '0 3px 0 #0f172a, -2px -2px 0 #0f172a, 2px -2px 0 #0f172a',
          }}
        >
          {p.text}
        </div>
      ))}

      {/* Top Row Perimeter Clusters */}
      <div className="flex items-start justify-between p-2.5 sm:p-4 gap-1.5 sm:gap-3">
        {/* Top-Left: Weight Gauge, Score & Match Boosters (enlarged ~1.4x high-contrast HUD) */}
        <div className="flex flex-col gap-2">
          <div
            className={`bg-slate-950/95 border-2 rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3.5 shadow-2xl min-w-[178px] sm:min-w-[285px] ${
              minDanger ? 'border-rose-500' : 'border-amber-400/80'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-300">
                {dict.hud.weight}
              </span>
              {hud.weight >= GAME_CONSTANTS.VISUAL_MAX_WEIGHT && (
                <span className="text-[10px] sm:text-xs font-black text-amber-300">
                  MAX SIZE
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span
                className={`text-3xl sm:text-5xl font-black tabular-nums leading-none ${
                  minDanger ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {hud.weight}
              </span>
              <span className="text-sm sm:text-lg font-black text-slate-200">
                {dict.hud.kg}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 sm:h-3.5 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700">
              <div
                className={`h-full transition-all duration-150 ${
                  minDanger ? 'bg-rose-500' : 'bg-gradient-to-r from-amber-400 to-orange-500'
                }`}
                style={{ width: `${weightProgress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-slate-950/95 border border-slate-700 rounded-xl px-3.5 py-1.5 sm:px-4 sm:py-2 shadow-xl">
              <div className="text-[11px] sm:text-xs font-extrabold uppercase text-slate-300">
                {dict.hud.score}
              </div>
              <div className="text-xl sm:text-3xl font-black text-white tabular-nums leading-tight">
                {hud.score}
              </div>
            </div>

            {hud.combo >= 2 && (
              <div className="bg-orange-600/95 border-2 border-amber-300 rounded-xl px-3.5 py-1.5 sm:px-4 sm:py-2 shadow-xl">
                <div className="text-[11px] sm:text-xs font-extrabold uppercase text-amber-100">
                  {dict.hud.combo}
                </div>
                <div className="text-xl sm:text-3xl font-black text-white tabular-nums leading-tight">
                  x{comboMult.toFixed(1).replace('.0', '')}
                </div>
              </div>
            )}
          </div>

          {(hud.poisonChain ?? 0) >= 1 && (
            <div
              data-testid="hud-poison-combo"
              className={`rounded-xl border-2 px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-lg ${
                (hud.poisonChain ?? 0) >= 2
                  ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                  : 'bg-slate-950/90 border-emerald-600/70 text-emerald-200'
              }`}
            >
              {(hud.poisonChain ?? 0) >= 2 && (
                <div className="text-[10px] sm:text-xs font-black text-lime-300 leading-tight">
                  {dict.hud.poisonComboPrefix} x{hud.poisonChain} (×
                  {Number(computeVeggieChainMultiplier(hud.poisonChain ?? 1).toFixed(2))}) (
                  {dict.hud.poisonNextHit} -{hud.nextPoisonDamage} {dict.hud.kg}!)
                </div>
              )}
              <div className="text-[10px] sm:text-[11px] font-extrabold text-cyan-300 mt-0.5 tabular-nums">
                {dict.hud.cleanseProgress} {hud.cleanseStreak ?? 0}/{hud.cleanseTarget ?? GAME_CONSTANTS.CLEANSE_STREAK_TARGET} {dict.hud.cleanseUnit}
              </div>
            </div>
          )}

          {(hud.runBoosters?.coinMult20 || hud.runBoosters?.startWeight15) && (
            <div className="flex flex-wrap gap-1">
              {hud.runBoosters.coinMult20 && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-950/90 border border-emerald-400 text-[10px] font-black text-emerald-300">
                  {dict.hud.boosterCoinsActive}
                </span>
              )}
              {hud.runBoosters.startWeight15 && (
                <span className="px-2 py-0.5 rounded-lg bg-orange-950/90 border border-orange-400 text-[10px] font-black text-orange-300">
                  {dict.hud.boosterWeightActive}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Timer, Special Challenge Objective, Boss Warning, Debuff Alarm & Undertale Dialog */}
        <div className="flex flex-col items-center gap-1.5 max-w-[46vw] sm:max-w-[420px]">
          {!hud.tutorialState?.active && (
            <div className="bg-slate-950/90 border border-slate-700 rounded-2xl px-3 py-1 sm:px-4 sm:py-1.5 shadow-lg text-center">
              <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                {dict.hud.time}
              </div>
              <div className="text-lg sm:text-2xl font-black text-white tabular-nums">
                {hud.timeRemaining}s
              </div>
            </div>
          )}

          {mode === 'special' && hud.specialChallengeStatus && (
            <div
              data-testid="hud-special-challenge"
              className={`px-3 py-1 rounded-xl border-2 text-center shadow-lg ${
                hud.specialChallengeStatus.completed
                  ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                  : hud.specialChallengeStatus.failed
                    ? 'bg-rose-950/95 border-rose-500 text-rose-200'
                    : 'bg-purple-950/95 border-amber-400 text-amber-200'
              }`}
            >
              <div className="text-[9px] font-black uppercase tracking-wider opacity-90">
                {dict.hud.specialChallengeLabel}
              </div>
              <div className="text-[11px] sm:text-xs font-extrabold leading-tight">
                {hud.specialChallengeStatus.progressText}
              </div>
            </div>
          )}

          {(hud.rimCollapseWarningSec ?? 0) > 0 && (
            <div
              data-testid="hud-rim-collapse-warn"
              className="rounded-2xl border-2 border-yellow-200 bg-red-700 px-3 py-1.5 text-center shadow-2xl animate-pulse"
            >
              <div className="text-xs sm:text-sm font-black text-white tabular-nums">
                {dict.hud.rimCollapseWarn} {hud.rimCollapseWarningSec}s!
              </div>
            </div>
          )}

          {hud.bossWarning && (
            <div className="bg-rose-950/95 border-2 border-amber-300 rounded-xl px-3 py-1 sm:px-4 sm:py-1.5 text-center shadow-lg min-w-[175px]">
              <div className="text-[11px] sm:text-xs font-black text-white">
                {dict.hud.bossHpLabel} · {hud.bossHp ?? GAME_CONSTANTS.BOSS_MAX_HP}/{hud.bossMaxHp ?? GAME_CONSTANTS.BOSS_MAX_HP} HP
              </div>
              <div className="mt-1 h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-rose-400/50">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-150"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((hud.bossHp ?? GAME_CONSTANTS.BOSS_MAX_HP) /
                          (hud.bossMaxHp ?? GAME_CONSTANTS.BOSS_MAX_HP)) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.carryingBomb && (
            <div
              data-testid="hud-carrying-bomb"
              className="rounded-xl border-2 border-amber-300 bg-orange-600/95 px-3 py-1 text-center shadow-xl text-[11px] sm:text-xs font-black text-white"
            >
              {dict.hud.carryingBomb}
            </div>
          )}

          {/* Top Alarm Warning Banner when Debuff launches */}
          {hud.debuffAlert && (
            <div
              data-testid="debuff-alarm-banner"
              className="rounded-2xl border-2 border-yellow-200 bg-gradient-to-r from-red-700 via-orange-600 to-red-700 px-3 py-1.5 sm:px-4 sm:py-2 text-center shadow-2xl"
            >
              <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black text-white tracking-wide">
                <AlertTriangle className="w-4 h-4 text-yellow-200 shrink-0" />
                <span>
                  {dict.hud.debuffAlarmPrefix} {dict.hud.debuffs[hud.debuffAlert].name}
                </span>
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-yellow-100 mt-0.5">
                {dict.hud.debuffs[hud.debuffAlert].desc}
              </div>
            </div>
          )}

          {/* Active Debuff Countdown Chip */}
          {hud.activeDebuff && !hud.debuffAlert && (
            <div
              data-testid="active-debuff-chip"
              className="rounded-xl border border-orange-400 bg-slate-950/95 px-3 py-1 text-center shadow-lg flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span className="text-[11px] font-black text-orange-200">
                {dict.hud.debuffs[hud.activeDebuff.type].name}
              </span>
              <span className="text-[11px] font-black text-white tabular-nums">
                {Math.ceil(hud.activeDebuff.remainingSec)}s
              </span>
            </div>
          )}

          {windStrength > 0.4 && !hud.activeDebuff && !hud.activeMapEvent && (
            <div className="bg-sky-900/90 border border-sky-400 rounded-xl px-2.5 py-0.5 text-[11px] font-bold text-sky-200 flex items-center gap-1 shadow">
              <Wind className="w-3 h-3 text-sky-300" />
              <span>{dict.hud.wind}</span>
            </div>
          )}

          {/* 9-Map Interactive Arena Event Banner */}
          {hud.activeMapEvent && (
            <div
              data-testid="hud-map-event-banner"
              className={`rounded-2xl border-2 px-3 py-1.5 sm:px-4 sm:py-2 text-center shadow-2xl ${
                hud.activeMapEvent.phase === 'warning'
                  ? 'border-amber-200 bg-gradient-to-r from-amber-600 via-orange-600 to-rose-700'
                  : 'border-cyan-300 bg-slate-950/92'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black text-white tracking-wide">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {hud.activeMapEvent.phase === 'warning'
                    ? dict.hud.mapEventWarnPrefix
                    : dict.hud.mapEventActivePrefix}{' '}
                  {dict.hud.mapEvents[hud.activeMapEvent.id]?.name}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-slate-950/75 text-amber-300 text-[11px] tabular-nums">
                  {Math.max(1, Math.ceil(hud.activeMapEvent.remainingSec))}s
                </span>
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-amber-100 mt-0.5">
                {hud.activeMapEvent.phase === 'warning'
                  ? dict.hud.mapEvents[hud.activeMapEvent.id]?.warnDesc
                  : dict.hud.mapEvents[hud.activeMapEvent.id]?.activeDesc}
              </div>
            </div>
          )}

          {/* Ghost Spook Status Chip */}
          {hud.ghostSpookSec > 0 && (
            <div
              data-testid="hud-ghost-spook-chip"
              className="rounded-xl border-2 border-cyan-300 bg-purple-950/95 px-3 py-1 text-center shadow-xl flex items-center gap-2 text-xs font-black text-cyan-200"
            >
              <span>{dict.hud.ghostSpookActive}</span>
              <span className="tabular-nums text-white">{Math.ceil(hud.ghostSpookSec)}s</span>
            </div>
          )}

          {/* Caramel Slow Status Chip */}
          {hud.caramelSlowActive && (
            <div
              data-testid="hud-caramel-slow-chip"
              className="rounded-xl border-2 border-amber-400 bg-amber-950/95 px-3 py-1 text-center shadow-xl text-xs font-black text-amber-200"
            >
              {dict.hud.caramelSlowActive}
            </div>
          )}

          {/* Undertale-style Top-Center Dialog Box */}
          {hud.quipText && (
            <div
              data-testid="undertale-dialog-box"
              className="mt-1 w-[240px] sm:w-[360px] bg-[#050509] border-[3px] sm:border-[4px] border-white px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_8px_0_rgba(0,0,0,0.88)] flex items-center gap-2.5 sm:gap-3 text-left"
            >
              <div className="w-11 h-11 sm:w-14 sm:h-14 border-2 border-white bg-slate-900 shrink-0 overflow-hidden flex items-center justify-center">
                {portraitUrl ? (
                  <img
                    src={portraitUrl}
                    alt={charDisplayName}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs font-black text-white">{charDisplayName[0]}</span>
                )}
              </div>
              <div className="min-w-0 flex-1 font-mono leading-snug">
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-300">
                  * {charDisplayName}
                </div>
                <div className="text-[11px] sm:text-sm font-bold text-white break-words">
                  * {hud.quipText.slice(0, typedLen)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Utility Buttons, Dash, Sahurnya Shield, Powerups & Emotes */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={dict.hud.mute}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="p-2 sm:p-2.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-amber-400 text-white cursor-pointer shadow-lg"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>
            {!isOnline && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={dict.hud.restart}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                  className="p-2 sm:p-2.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-amber-400 text-white cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={dict.hud.pause}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPause();
                  }}
                  className="p-2 sm:p-2.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-amber-400 text-white cursor-pointer shadow-lg"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Dash Meter */}
          <div className="bg-slate-950/90 border border-slate-700 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5 min-w-[104px] sm:min-w-[124px] shadow-lg">
            <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-slate-300">
              <span className="flex items-center gap-1">
                <Zap className="w-3 h-3 text-sky-400" />
                {dict.hud.dash}
              </span>
              <span className={hud.dashCooldownRatio >= 1 ? 'text-sky-300' : 'text-slate-400'}>
                {hud.dashCooldownRatio >= 1
                  ? dict.hud.ready
                  : `${Math.round(hud.dashCooldownRatio * 100)}%`}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-75"
                style={{ width: `${Math.round(hud.dashCooldownRatio * 100)}%` }}
              />
            </div>
          </div>

          {/* Sahurnya Passive Energy Shield Status */}
          {hud.sahurnyaShield && (
            <div
              data-testid="hud-sahurnya-shield"
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-extrabold border shadow ${
                hud.sahurnyaShield.active
                  ? 'bg-teal-950/95 border-teal-300 text-teal-200'
                  : 'bg-slate-950/90 border-slate-700 text-slate-300'
              }`}
            >
              <Shield
                className={`w-3.5 h-3.5 ${
                  hud.sahurnyaShield.active ? 'text-teal-300' : 'text-slate-400'
                }`}
              />
              {hud.sahurnyaShield.active ? (
                <span>{dict.hud.sahurnyaShieldReady}</span>
              ) : (
                <span className="tabular-nums">
                  {dict.hud.sahurnyaShieldRecharging}: {Math.ceil(hud.sahurnyaShield.cooldownRemaining)}s
                </span>
              )}
            </div>
          )}

          {/* Active Power-ups */}
          <div className="flex flex-col items-end gap-1">
            {(Object.keys(hud.activePowerUps) as PowerUpType[]).map((key) => {
              const sec = hud.activePowerUps[key];
              if (!sec || sec <= 0) return null;
              return (
                <div
                  key={key}
                  className="flex items-center gap-1.5 bg-slate-950/90 border border-sky-400/80 rounded-xl px-2.5 py-1 text-xs font-extrabold text-sky-200 shadow"
                >
                  {key === 'shield' ? (
                    <Shield className="w-3.5 h-3.5 text-sky-400" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{dict.hud.powerups[key]}</span>
                  <span className="tabular-nums text-white">{Math.ceil(sec)}s</span>
                </div>
              );
            })}
          </div>

          {/* Quick 1-7 Animation Emotes */}
          {onTriggerEmote && (
            <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 max-w-[155px] sm:max-w-[280px]">
              <Smile className="w-3.5 h-3.5 text-amber-300 hidden sm:block" />
              {EMOTES.filter((em) => unlockedEmotes.includes(em.id)).map((em) => {
                const onCooldown = emoteCooldownLeft > 0;
                const cooldownPct = onCooldown
                  ? Math.min(
                      100,
                      Math.max(0, (emoteCooldownLeft / GAME_CONSTANTS.EMOTE_COOLDOWN_SEC) * 100),
                    )
                  : 0;
                const EmoteIcon =
                  em.id === 'wave'
                    ? Hand
                    : em.id === 'flip'
                      ? RotateCw
                      : em.id === 'breakdance'
                        ? Disc3
                        : em.id === 'breakbeat'
                          ? Music
                          : em.id === 'moonwalk'
                            ? Sparkles
                            : em.id === 'robot'
                              ? Cpu
                              : Crown;
                return (
                  <button
                    key={em.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`hud-emote-${em.id}`}
                    disabled={onCooldown}
                    title={dict.emotesData[em.id].name}
                    aria-label={dict.emotesData[em.id].name}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerEmote(em.id);
                    }}
                    className={`relative overflow-hidden px-2 py-1 rounded-lg border text-[10px] sm:text-xs font-black flex items-center gap-1 shadow transition ${
                      onCooldown
                        ? 'bg-slate-950/90 border-slate-700 text-slate-400 opacity-75 cursor-not-allowed'
                        : 'bg-slate-950/85 border-slate-700 hover:border-amber-400 text-amber-300 cursor-pointer'
                    }`}
                  >
                    {onCooldown && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-0 right-0 bg-amber-500/30 pointer-events-none"
                        style={{ height: `${cooldownPct}%` }}
                      />
                    )}
                    <EmoteIcon className="relative z-10 w-3 h-3 shrink-0" />
                    <span className="relative z-10 tabular-nums">
                      {onCooldown
                        ? `${emoteCooldownLeft.toFixed(1)}s`
                        : getEmoteDisplayKey(em.id, em.keyHint, keybindings, lang)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right 72x72 Circular Legendary Skin Ability Button */}
      {hud.skinAbility && (() => {
        const sa = hud.skinAbility;
        const abilityDef = SKIN_ABILITIES[sa.id];
        const abilityInfo = dict.skinAbilities[sa.id];
        const keyLabel = formatKeyCodeLabel(keybindings.skinAbility ?? 'KeyF', lang);
        const isActive = sa.activeRemaining > 0;
        const onCooldown = sa.cooldownRemaining > 0;
        const isReady = !isActive && !onCooldown;
        const cdFrac =
          onCooldown && sa.maxCooldown > 0
            ? Math.min(1, Math.max(0, sa.cooldownRemaining / sa.maxCooldown))
            : 0;
        const cdDeg = Math.round(cdFrac * 360);

        return (
          <div className="fixed bottom-28 right-4 sm:bottom-6 sm:right-6 pointer-events-auto z-30 flex flex-col items-center">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-skin-ability-btn"
              disabled={onCooldown}
              title={`${abilityInfo.name} [${keyLabel}] — ${abilityInfo.desc}`}
              aria-label={abilityInfo.name}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerSkinAbility?.();
              }}
              className={`relative w-[72px] h-[72px] rounded-full border-[3px] flex items-center justify-center transition-transform select-none ${
                isActive
                  ? 'border-emerald-300 bg-slate-950/95 ring-4 ring-emerald-400/75 shadow-[0_0_26px_rgba(52,211,153,0.85)] scale-105 cursor-not-allowed'
                  : isReady
                    ? 'border-amber-300 bg-gradient-to-b from-amber-400/25 to-slate-950/95 ring-2 ring-amber-300/80 shadow-[0_0_24px_rgba(250,204,21,0.75)] hover:scale-105 active:scale-95 cursor-pointer'
                    : 'border-slate-600 bg-slate-950/95 shadow-xl cursor-not-allowed'
              }`}
              style={
                isReady
                  ? { boxShadow: `0 0 24px ${abilityDef.accentColor}b3` }
                  : undefined
              }
            >
              {/* Radial Dark Cooldown Sweep */}
              {onCooldown && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full pointer-events-none"
                  style={{
                    background: `conic-gradient(rgba(2, 6, 23, 0.88) ${cdDeg}deg, transparent 0deg)`,
                  }}
                />
              )}

              {/* Ability Icon */}
              <span
                className={`relative z-10 text-3xl leading-none drop-shadow transition-opacity ${
                  onCooldown && !isActive ? 'opacity-40' : 'opacity-100'
                }`}
              >
                {abilityDef.icon}
              </span>

              {/* Cooldown / Active Countdown Overlay */}
              {isActive ? (
                <span className="absolute -top-2 px-1.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black tabular-nums shadow">
                  {sa.activeRemaining.toFixed(1)}s
                </span>
              ) : onCooldown ? (
                <span className="absolute inset-0 z-20 flex items-center justify-center text-xl font-black text-white tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                  {Math.ceil(sa.cooldownRemaining)}
                </span>
              ) : null}

              {/* Hotkey Corner Pill */}
              <span className="absolute -bottom-2 z-20 px-2 py-0.5 rounded-full bg-slate-950 border border-amber-300 text-[10px] font-black text-amber-300 tracking-wider shadow">
                [{keyLabel}]
              </span>
            </button>
          </div>
        );
      })()}
    </div>
  );
};
