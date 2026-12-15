import React, { useEffect, useRef, useState } from 'react';
import { Coins, Gift, Sparkles, Timer, X } from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { GAME_CONSTANTS, WHEEL_SECTORS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import { SaveData, WheelSpinOutcome } from '../game/types';

interface WheelModalProps {
  save: SaveData;
  onSpin: () => { ok: boolean; reason?: 'no_coins'; outcome?: WheelSpinOutcome };
  onClose: () => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function describeArcPath(
  cx: number,
  cy: number,
  r: number,
  startDegClockwiseFromTop: number,
  endDegClockwiseFromTop: number,
): string {
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(startDegClockwiseFromTop));
  const y1 = cy + r * Math.sin(toRad(startDegClockwiseFromTop));
  const x2 = cx + r * Math.cos(toRad(endDegClockwiseFromTop));
  const y2 = cy + r * Math.sin(toRad(endDegClockwiseFromTop));
  const largeArc = endDegClockwiseFromTop - startDegClockwiseFromTop > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

export const WheelModal: React.FC<WheelModalProps> = ({ save, onSpin, onClose }) => {
  const dict = TRANSLATIONS[save.language];
  const [now, setNow] = useState(() => Date.now());
  const [rotationDeg, setRotationDeg] = useState(0);
  const rotationRef = useRef(0);
  const [spinning, setSpinning] = useState(false);
  const [settledOutcome, setSettledOutcome] = useState<WheelSpinOutcome | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const freeCooldownMs = Math.max(0, (save.wheel?.nextFreeSpinAt ?? 0) - now);
  const isFreeReady = freeCooldownMs <= 0;
  const canAffordPaid = save.coins >= GAME_CONSTANTS.WHEEL_SPIN_COST;
  const sectorAngle = 360 / WHEEL_SECTORS.length;

  const handleStartSpin = () => {
    if (spinning) return;
    AudioEngine.unlock();
    AudioEngine.playClick();
    setErrorMsg(null);

    if (!isFreeReady && !canAffordPaid) {
      setErrorMsg(dict.wheel.notEnoughCoins);
      return;
    }

    const res = onSpin();
    if (!res.ok || !res.outcome) {
      setErrorMsg(dict.wheel.notEnoughCoins);
      return;
    }

    const outcome = res.outcome;
    setSettledOutcome(null);
    setSpinning(true);

    const sectorCenter = outcome.sectorIndex * sectorAngle + sectorAngle / 2;
    const jitter = (Math.random() - 0.5) * (sectorAngle * 0.45);
    const desiredMod = ((360 - (sectorCenter + jitter)) % 360 + 360) % 360;
    const currentRot = rotationRef.current;
    const currentMod = ((currentRot % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const totalDelta = 6 * 360 + deltaMod;
    const startRot = currentRot;
    const targetRot = startRot + totalDelta;
    const durationMs = 3800;
    const t0 = performance.now();
    let lastTickStep = Math.floor(startRot / sectorAngle);

    const step = (ts: number) => {
      const elapsed = ts - t0;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3.3);
      const cur = startRot + totalDelta * eased;
      rotationRef.current = cur;
      setRotationDeg(cur);

      const tickStep = Math.floor(cur / sectorAngle);
      if (tickStep > lastTickStep) {
        lastTickStep = tickStep;
        AudioEngine.playWheelTick();
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        rotationRef.current = targetRot;
        setRotationDeg(targetRot);
        setSpinning(false);
        setSettledOutcome(outcome);
        const isBig =
          outcome.sector.id === 'coins_800' ||
          outcome.sector.type === 'trail_rare' ||
          outcome.sector.type === 'trail_epic';
        AudioEngine.playWheelWin(isBig);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const SECTOR_EMOJIS: Record<string, string> = {
    coins_100: '🪙',
    coins_200: '🪙',
    coins_400: '💰',
    coins_800: '💰',
    booster_coins_20: '⚡',
    booster_weight_15: '🍔',
    trail_rare: '✨',
    trail_epic: '🔥',
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 overflow-y-auto"
      data-testid="wheel-modal"
    >
      <div className="w-full max-w-xl bg-slate-950 border-[3px] border-amber-400 rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-purple-950/80 via-slate-950 to-amber-950/70">
          <div className="flex items-center gap-2.5">
            <Gift className="w-6 h-6 text-amber-300" />
            <div>
              <h2 className="font-black text-lg sm:text-xl tracking-wide text-amber-300 leading-tight">
                {dict.wheel.title}
              </h2>
              <p className="text-[11px] font-semibold text-slate-300">{dict.wheel.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-amber-400/75 rounded-full px-3 py-1">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-black text-amber-300 tabular-nums">{save.coins}</span>
            </div>
            <button
              type="button"
              aria-label={dict.wheel.close}
              disabled={spinning}
              onClick={() => {
                if (!spinning) {
                  AudioEngine.playClick();
                  onClose();
                }
              }}
              className={`p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white ${
                spinning ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Wheel Stage */}
        <div className="p-4 sm:p-5 flex flex-col items-center gap-3.5">
          <div className="relative w-[min(86vw,380px)] h-[min(86vw,380px)] sm:w-[416px] sm:h-[416px] flex items-center justify-center shrink-0">
            {/* Fixed Golden Pointer at Top */}
            <div
              className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none drop-shadow-[0_4px_4px_rgba(0,0,0,0.6)]"
              aria-hidden="true"
            >
              <svg width="38" height="42" viewBox="0 0 38 42">
                <polygon
                  points="19,39 3,4 35,4"
                  fill="#fbbf24"
                  stroke="#0f172a"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Outer Rim */}
            <div className="w-full h-full rounded-full border-[8px] border-amber-400 shadow-[0_0_40px_rgba(251,191,36,0.4)] bg-slate-900 p-1.5">
              <svg
                viewBox="0 0 420 420"
                className="w-full h-full overflow-visible"
                style={{ transform: `rotate(${rotationDeg}deg)` }}
                role="img"
                aria-label={dict.wheel.title}
              >
                {WHEEL_SECTORS.map((sec, i) => {
                  const startDeg = i * sectorAngle;
                  const endDeg = (i + 1) * sectorAngle;
                  const midDeg = startDeg + sectorAngle / 2;
                  const labelInfo = dict.wheel.sectors[sec.id];
                  const rawShort = labelInfo?.short ?? sec.id;
                  const words = rawShort.split(' ');
                  const emoji = SECTOR_EMOJIS[sec.id] ?? '🎁';
                  const dotX = 210 + Math.cos(((startDeg - 90) * Math.PI) / 180) * 196;
                  const dotY = 210 + Math.sin(((startDeg - 90) * Math.PI) / 180) * 196;

                  return (
                    <g key={sec.id}>
                      <path
                        d={describeArcPath(210, 210, 200, startDeg, endDeg)}
                        fill={sec.color}
                        stroke="#0f172a"
                        strokeWidth="4"
                        strokeLinejoin="round"
                      />
                      <path
                        d={describeArcPath(210, 210, 200, startDeg, endDeg)}
                        fill="none"
                        stroke="#f8fafc"
                        strokeWidth="1.2"
                        strokeOpacity="0.45"
                      />
                      <circle cx={dotX} cy={dotY} r="4.8" fill="#fef08a" stroke="#0f172a" strokeWidth="1.8" />

                      {/* Wedge icon & bold label oriented cleanly radially toward outer rim */}
                      <g transform={`translate(210, 210) rotate(${midDeg})`}>
                        <text
                          x="0"
                          y="-154"
                          textAnchor="middle"
                          fontSize="26"
                          dominantBaseline="central"
                        >
                          {emoji}
                        </text>
                        {words.length >= 2 ? (
                          <>
                            <text
                              x="0"
                              y="-116"
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="16"
                              fontWeight="900"
                              fontFamily="system-ui, -apple-system, sans-serif"
                              stroke="#0f172a"
                              strokeWidth="4.5"
                              strokeLinejoin="round"
                              style={{ paintOrder: 'stroke fill' }}
                            >
                              {words[0]}
                            </text>
                            <text
                              x="0"
                              y="-96"
                              textAnchor="middle"
                              fill="#fef08a"
                              fontSize="13.5"
                              fontWeight="900"
                              fontFamily="system-ui, -apple-system, sans-serif"
                              stroke="#0f172a"
                              strokeWidth="4"
                              strokeLinejoin="round"
                              style={{ paintOrder: 'stroke fill' }}
                            >
                              {words.slice(1).join(' ')}
                            </text>
                          </>
                        ) : (
                          <text
                            x="0"
                            y="-108"
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize="22"
                            fontWeight="900"
                            fontFamily="system-ui, -apple-system, sans-serif"
                            stroke="#0f172a"
                            strokeWidth="5"
                            strokeLinejoin="round"
                            style={{ paintOrder: 'stroke fill' }}
                          >
                            {rawShort}
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}

                {/* Center Hub */}
                <circle
                  cx="210"
                  cy="210"
                  r="34"
                  fill="#0f172a"
                  stroke="#fbbf24"
                  strokeWidth="6"
                />
                <circle cx="210" cy="210" r="13" fill="#fde047" />
              </svg>
            </div>
          </div>

          {/* Prize Legend Below Wheel */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {WHEEL_SECTORS.map((sec) => (
              <div
                key={sec.id}
                className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] font-bold text-slate-200"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                  style={{ backgroundColor: sec.color }}
                />
                <span className="shrink-0">{SECTOR_EMOJIS[sec.id] ?? '🎁'}</span>
                <span className="truncate">{dict.wheel.sectors[sec.id]?.full}</span>
              </div>
            ))}
          </div>

          {/* Outcome Callout */}
          {settledOutcome && !spinning && (
            <div
              data-testid="wheel-outcome-banner"
              className="w-full rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-950/70 via-purple-950/70 to-amber-950/70 px-4 py-3 text-center space-y-1 shadow-lg"
            >
              <div className="flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                <Sparkles className="w-4 h-4" />
                <span>{dict.wheel.prizeTitle}</span>
              </div>
              <div className="text-base sm:text-lg font-black text-white">
                {dict.wheel.sectors[settledOutcome.sector.id]?.full}
              </div>
              {settledOutcome.trailUnlocked && (
                <div className="text-xs font-extrabold text-emerald-300">
                  {dict.wheel.trailUnlocked}: {dict.trailsData[settledOutcome.trailUnlocked].name}
                </div>
              )}
              {settledOutcome.compensatedCoins > 0 && (
                <div className="text-xs font-extrabold text-yellow-300">
                  {dict.wheel.trailOwnedBonus} (+{settledOutcome.compensatedCoins})
                </div>
              )}
              {settledOutcome.boosterGranted && (
                <div className="text-xs font-extrabold text-sky-300">
                  {dict.wheel.boosterGranted}
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="w-full rounded-xl bg-rose-950/80 border border-rose-500 px-3 py-2 text-center text-xs font-black text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Cooldown Timer + Spin Button */}
          <div className="w-full space-y-2">
            {!isFreeReady && (
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-300">
                <Timer className="w-4 h-4 text-sky-400" />
                <span>
                  {dict.wheel.nextFreeIn}:{' '}
                  <span className="font-black text-amber-300 tabular-nums">
                    {formatCountdown(freeCooldownMs)}
                  </span>
                </span>
              </div>
            )}

            {isFreeReady && (
              <div className="text-center text-xs font-black uppercase tracking-wider text-emerald-300">
                {dict.wheel.freeReady}
              </div>
            )}

            <button
              type="button"
              data-testid="wheel-spin-btn"
              disabled={spinning}
              onClick={handleStartSpin}
              className={`w-full py-3.5 px-5 rounded-2xl border-2 border-b-[6px] font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 shadow-xl transition ${
                spinning
                  ? 'bg-slate-800 border-slate-600 border-b-slate-950 text-slate-400 cursor-not-allowed'
                  : isFreeReady
                    ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-teal-600 border-emerald-100 border-b-emerald-900 text-slate-950 cursor-pointer hover:brightness-105 active:translate-y-0.5'
                    : canAffordPaid
                      ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-yellow-100 border-b-orange-900 text-slate-950 cursor-pointer hover:brightness-105 active:translate-y-0.5'
                      : 'bg-slate-800 border-slate-700 border-b-slate-950 text-slate-300 cursor-pointer'
              }`}
            >
              {spinning ? (
                <span>{dict.wheel.spinning}</span>
              ) : isFreeReady ? (
                <>
                  <Gift className="w-5 h-5" />
                  <span>{dict.wheel.freeSpinBtn}</span>
                </>
              ) : (
                <>
                  <Coins className="w-5 h-5" />
                  <span>{dict.wheel.paidSpinBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
