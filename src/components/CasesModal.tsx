import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Coins,
  Footprints,
  Gift,
  Lock,
  Map as MapIcon,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { CASE_ORDER, LOOT_CASES } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import { buildLootCaseMesh, disposeObjectTree } from '../game/Models';
import { getLootCaseOdds, openLootCaseInSave, RARITY_COLORS } from '../game/rules';
import {
  ensureThumbnailsGenerated,
  getPetThumbnail,
  getSkinThumbnail,
} from '../game/SkinThumbnails';
import { CaseId, CaseOddsEntry, CaseOpenOutcome, SaveData } from '../game/types';

interface CasesModalProps {
  save: SaveData;
  onSaveUpdated: (nextSave: SaveData) => void;
  onClose: () => void;
}

const CASE_ACCENT_LIGHTS: Record<CaseId, number> = {
  burger_box: 0xf59e0b,
  neon_case: 0x22d3ee,
  gold_safe: 0xfacc15,
};

function formatOddsPercent(prob: number): string {
  const pct = prob * 100;
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  if (pct >= 1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(2)}%`;
}

interface Case3DPreviewProps {
  caseId: CaseId;
  mode: 'idle' | 'opening';
  className?: string;
}

const Case3DPreview: React.FC<Case3DPreviewProps> = ({ caseId, mode, className }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftGl = /swiftshader|llvmpipe|softpipe/i.test(rendererStr);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = mode === 'opening' ? 1.24 : 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftGl ? 1 : 2));

    const width = Math.max(120, container.clientWidth || (mode === 'opening' ? 240 : 156));
    const height = Math.max(110, container.clientHeight || (mode === 'opening' ? 210 : 138));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, mode === 'opening' ? 1.25 : 1.08, mode === 'opening' ? 3.25 : 3.05);
    camera.lookAt(0, 0.12, 0);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x0f172a, 0.65);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(2.4, 3.8, 3.2);
    const rimLight = new THREE.PointLight(CASE_ACCENT_LIGHTS[caseId], 2.2, 8);
    rimLight.position.set(-2.1, 1.3, 1.8);
    scene.add(hemi, keyLight, rimLight);

    const caseMesh = buildLootCaseMesh(caseId);
    if (mode === 'opening') {
      caseMesh.scale.setScalar(1.12);
    }
    scene.add(caseMesh);

    // Inner burst glow mesh visible as the lid pops open
    const burstGeo = new THREE.SphereGeometry(0.42, 16, 14);
    const burstMat = new THREE.MeshBasicMaterial({
      color: CASE_ACCENT_LIGHTS[caseId],
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const burstMesh = new THREE.Mesh(burstGeo, burstMat);
    burstMesh.position.set(0, 0.25, 0);
    caseMesh.add(burstMesh);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !renderer) return;
      const w = Math.max(96, Math.round(entry.contentRect.width));
      const h = Math.max(96, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const startMs = performance.now();
    let disposed = false;

    const renderLoop = (now: number) => {
      if (disposed || !renderer) return;
      const elapsed = (now - startMs) / 1000;
      const lidPivot = caseMesh.userData.lidPivot as THREE.Object3D | undefined;
      const wheel = caseMesh.userData.wheel as THREE.Object3D | undefined;

      if (mode === 'idle') {
        caseMesh.rotation.y = elapsed * 0.95;
        caseMesh.position.y = Math.sin(elapsed * 2.4) * 0.07;
        caseMesh.rotation.z = Math.sin(elapsed * 1.5) * 0.04;
        if (lidPivot) {
          lidPivot.rotation.x = -0.05 + Math.sin(elapsed * 2.2) * 0.03;
        }
        if (wheel) {
          wheel.rotation.z = elapsed * 0.7;
        }
      } else {
        // 1.25s energetic shake + final lid burst
        const t = Math.min(1.25, elapsed);
        if (t < 0.78) {
          const intensity = 0.05 + (t / 0.78) * 0.14;
          caseMesh.rotation.z = Math.sin(elapsed * 46) * intensity;
          caseMesh.rotation.x = Math.cos(elapsed * 39) * intensity * 0.65;
          caseMesh.rotation.y = elapsed * 1.8 + Math.sin(elapsed * 30) * 0.18;
          caseMesh.position.y = Math.abs(Math.sin(elapsed * 22)) * 0.14;
          if (wheel) wheel.rotation.z = elapsed * 7.5;
        } else {
          const popT = Math.min(1, (t - 0.78) / 0.42);
          const easeOut = 1 - Math.pow(1 - popT, 3);
          caseMesh.rotation.z *= 0.85;
          caseMesh.rotation.x = -0.08 * easeOut;
          caseMesh.rotation.y = 0.28 + easeOut * 0.55;
          caseMesh.position.y = Math.sin(popT * Math.PI) * 0.24;
          if (lidPivot) {
            lidPivot.rotation.x = -1.42 * easeOut;
          }
          if (wheel) {
            wheel.rotation.z = elapsed * 11;
          }
          burstMat.opacity = Math.sin(popT * Math.PI * 0.85) * 0.85;
          const bScale = 0.7 + easeOut * 1.55;
          burstMesh.scale.setScalar(bScale);
          rimLight.intensity = 2.4 + easeOut * 4.5;
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      scene.remove(caseMesh);
      disposeObjectTree(caseMesh);
      envTarget.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [caseId, mode]);

  if (webglFailed) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-slate-900/70 border border-white/20 ${className ?? ''}`}
      >
        <Gift className="w-12 h-12 text-amber-300" />
      </div>
    );
  }

  return <div ref={hostRef} className={className} />;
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
  const [oddsCaseId, setOddsCaseId] = useState<CaseId | null>(null);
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
    setOddsCaseId(null);
    setOpeningCaseId(caseId);
    clearAnimTimers();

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

  const activeOdds = useMemo(
    () => (oddsCaseId ? getLootCaseOdds(oddsCaseId) : null),
    [oddsCaseId],
  );

  const resolveEntryLabel = (entry: CaseOddsEntry): string => {
    if (entry.rewardType === 'coins' && entry.coinRange) {
      return `${entry.coinRange[0].toLocaleString()} – ${entry.coinRange[1].toLocaleString()} 🪙`;
    }
    const id = entry.itemId ?? '';
    if (entry.rewardType === 'skin') {
      return dict.skinsNames[id] ?? id;
    }
    if (entry.rewardType === 'pet') {
      return dict.petsData[id as keyof typeof dict.petsData]?.name ?? id;
    }
    if (entry.rewardType === 'trail') {
      return dict.trailsData[id as keyof typeof dict.trailsData]?.name ?? id;
    }
    if (entry.rewardType === 'map') {
      return dict.mapsData[id as keyof typeof dict.mapsData]?.name ?? id;
    }
    return id;
  };

  const resolveCategoryLabel = (cat: CaseOddsEntry['rewardType']): string => {
    switch (cat) {
      case 'coins':
        return dict.casesModal.categoryCoins;
      case 'skin':
        return dict.casesModal.categorySkins;
      case 'pet':
        return dict.casesModal.categoryPets;
      case 'trail':
        return dict.casesModal.categoryTrails;
      case 'map':
        return dict.casesModal.categoryMaps;
    }
  };

  return (
    <div
      data-testid="cases-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-950 border-2 border-amber-400/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white">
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

          {/* 3D Opening Shake & Lid Pop Stage */}
          {openingCaseId && (
            <div
              data-testid="case-opening-stage"
              className="rounded-3xl bg-gradient-to-b from-slate-900 via-amber-950/45 to-slate-950 border-2 border-amber-300 p-5 flex flex-col items-center justify-center gap-3 text-center shadow-2xl"
            >
              <div className="w-56 h-48 sm:w-64 sm:h-52 relative flex items-center justify-center">
                <Case3DPreview
                  caseId={openingCaseId}
                  mode="opening"
                  className="w-full h-full"
                />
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
                  ) : revealedOutcome.mapId ? (
                    <MapIcon className="w-10 h-10 text-emerald-300" />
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
                          : revealedOutcome.mapId
                            ? `${dict.casesModal.mapRewardLabel}: ${dict.mapsData[revealedOutcome.mapId]?.name ?? revealedOutcome.mapId}`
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

          {/* 3 Loot Case Cards with Real-Time 3D Models */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                    <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase ${rarity.badge}`}>
                      {dict.shopLabels.rarities[def.rarity]}
                    </span>
                    {freeCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-400 text-slate-950 text-[10px] font-black uppercase shadow">
                        {dict.casesModal.freeCountBadge}: {freeCount}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-center text-center gap-2 my-0.5">
                    <div className="w-full h-36 rounded-2xl bg-slate-950/35 border border-white/15 overflow-hidden relative flex items-center justify-center">
                      <Case3DPreview
                        caseId={cid}
                        mode="idle"
                        className="w-full h-full"
                      />
                    </div>
                    <div className="font-black text-lg text-white leading-tight drop-shadow">
                      {info.name}
                    </div>
                    <p className="text-xs text-white/90 font-semibold leading-snug min-h-[3.2rem]">
                      {info.desc}
                    </p>
                  </div>

                  <div className="space-y-2">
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

                    <button
                      type="button"
                      data-testid={`case-odds-${cid}`}
                      onClick={() => {
                        AudioEngine.playClick();
                        setOddsCaseId(cid);
                      }}
                      className="w-full py-1.5 px-3 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/25 text-[11px] font-black text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Search className="w-3.5 h-3.5 text-amber-300" />
                      <span>{dict.casesModal.oddsBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Odds & Contents Overlay */}
        {oddsCaseId && activeOdds && (
          <div
            data-testid="case-odds-modal"
            className="absolute inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 border-b border-slate-800">
              <div>
                <h3 className="font-black text-base sm:text-lg text-amber-300">
                  {dict.casesModal.oddsTitle} — {dict.casesModal.names[oddsCaseId].name}
                </h3>
                <p className="text-[11px] text-slate-300 font-semibold">
                  {dict.casesModal.oddsSubtitle}
                </p>
              </div>
              <button
                type="button"
                aria-label={dict.casesModal.close}
                onClick={() => {
                  AudioEngine.playClick();
                  setOddsCaseId(null);
                }}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Category summary grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    ['coins', activeOdds.categoryTotals.coins],
                    ['skin', activeOdds.categoryTotals.skin],
                    ['pet', activeOdds.categoryTotals.pet],
                    ['trail', activeOdds.categoryTotals.trail],
                    ['map', activeOdds.categoryTotals.map],
                  ] as const
                ).map(([cat, prob]) => (
                  <div
                    key={cat}
                    className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 flex flex-col items-center text-center"
                  >
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {resolveCategoryLabel(cat)}
                    </span>
                    <span className="text-sm font-black text-amber-300 tabular-nums">
                      {formatOddsPercent(prob)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs font-semibold text-amber-200">
                {dict.casesModal.duplicateRuleNote}
              </div>

              {/* Exact item probability list */}
              <div className="space-y-1.5">
                {activeOdds.entries.map((entry) => {
                  const rarity = RARITY_COLORS[entry.rarity];
                  return (
                    <div
                      key={entry.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 ${rarity.badge}`}
                        >
                          {resolveCategoryLabel(entry.rewardType)}
                        </span>
                        <span className="font-bold text-xs sm:text-sm text-white truncate">
                          {resolveEntryLabel(entry)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        {entry.price > 0 && (
                          <span className="text-[11px] font-semibold text-slate-400">
                            {dict.casesModal.shopPriceLabel}: {entry.price.toLocaleString()} 🪙
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-800 border border-amber-400/50 text-xs font-black text-amber-300">
                          {formatOddsPercent(entry.chance)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
