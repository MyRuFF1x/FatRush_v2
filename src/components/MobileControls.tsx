import React, { useEffect, useRef, useState } from 'react';
import { TRANSLATIONS } from '../game/i18n';
import { Language } from '../game/types';

interface MobileControlsProps {
  lang: Language;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onDash: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  lang,
  onJoystick,
  onJump,
  onDash,
}) => {
  const dict = TRANSLATIONS[lang];
  const [isTouchOrSmall, setIsTouchOrSmall] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      setIsTouchOrSmall(Boolean(coarse || window.innerWidth <= 920));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  if (!isTouchOrSmall) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 p-4 flex items-end justify-between pointer-events-none z-30">
      {/* Virtual Thumbstick */}
      <div
        ref={padRef}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/75 border-2 border-slate-500/70 touch-none flex items-center justify-center"
        onPointerDown={(e) => {
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
      >
        <div
          className="w-12 h-12 rounded-full bg-amber-400 border-2 border-amber-100 shadow-lg"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Action Buttons: Dash & Jump */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          className="w-16 h-16 rounded-full bg-sky-500/90 border-2 border-sky-200 text-slate-950 font-black text-xs shadow-xl active:scale-95"
        >
          {dict.hud.mobileDash}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onJump();
          }}
          className="w-20 h-20 rounded-full bg-amber-400/95 border-2 border-amber-100 text-slate-950 font-black text-sm shadow-xl active:scale-95"
        >
          {dict.hud.mobileJump}
        </button>
      </div>
    </div>
  );
};
