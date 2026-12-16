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
import { CASE_ORDER, LOOT_CASES, MAPS, PETS, SKINS, TRAILS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import {
  buildArena,
  buildGoldenCoinMesh,
  buildLootCaseMesh,
  buildPetRig,
  buildPlayerRig,
  disposeObjectTree,
} from '../game/Models';
import { getLootCaseOdds, openLootCaseInSave, RARITY_COLORS } from '../game/rules';
import {
  ensureThumbnailsGenerated,
  getPetThumbnail,
  getSkinThumbnail,
} from '../game/SkinThumbnails';
import { CaseId, CaseOddsEntry, CaseOpenOutcome, Rarity, SaveData, TrailId } from '../game/types';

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

const RARITY_ACCENTS: Record<
  Rarity,
  {
    hex: number;
    raysBg: string;
    topBanner: string;
    cardGlow: string;
  }
> = {
  common: {
    hex: 0x94a3b8,
    raysBg:
      'bg-[conic-gradient(from_0deg,rgba(148,163,184,0.34)_0deg_18deg,transparent_18deg_45deg,rgba(226,232,240,0.28)_45deg_63deg,transparent_63deg_90deg,rgba(148,163,184,0.34)_90deg_108deg,transparent_108deg_135deg,rgba(226,232,240,0.28)_135deg_153deg,transparent_153deg_180deg,rgba(148,163,184,0.34)_180deg_198deg,transparent_198deg_225deg,rgba(226,232,240,0.28)_225deg_243deg,transparent_243deg_270deg,rgba(148,163,184,0.34)_270deg_288deg,transparent_288deg_315deg,rgba(226,232,240,0.28)_315deg_333deg,transparent_333deg_360deg)]',
    topBanner:
      'bg-gradient-to-r from-slate-600 via-slate-500 to-slate-600 border-slate-200/80 text-white shadow-[0_0_24px_rgba(148,163,184,0.6)]',
    cardGlow: 'shadow-[0_0_55px_rgba(148,163,184,0.28)]',
  },
  rare: {
    hex: 0x38bdf8,
    raysBg:
      'bg-[conic-gradient(from_0deg,rgba(56,189,248,0.48)_0deg_18deg,transparent_18deg_45deg,rgba(14,165,233,0.32)_45deg_63deg,transparent_63deg_90deg,rgba(56,189,248,0.48)_90deg_108deg,transparent_108deg_135deg,rgba(14,165,233,0.32)_135deg_153deg,transparent_153deg_180deg,rgba(56,189,248,0.48)_180deg_198deg,transparent_198deg_225deg,rgba(14,165,233,0.32)_225deg_243deg,transparent_243deg_270deg,rgba(56,189,248,0.48)_270deg_288deg,transparent_288deg_315deg,rgba(14,165,233,0.32)_315deg_333deg,transparent_333deg_360deg)]',
    topBanner:
      'bg-gradient-to-r from-sky-600 via-cyan-400 to-blue-600 border-sky-200 text-slate-950 shadow-[0_0_28px_rgba(56,189,248,0.75)]',
    cardGlow: 'shadow-[0_0_65px_rgba(56,189,248,0.34)]',
  },
  epic: {
    hex: 0xc084fc,
    raysBg:
      'bg-[conic-gradient(from_0deg,rgba(192,132,252,0.52)_0deg_18deg,transparent_18deg_45deg,rgba(232,121,249,0.36)_45deg_63deg,transparent_63deg_90deg,rgba(192,132,252,0.52)_90deg_108deg,transparent_108deg_135deg,rgba(232,121,249,0.36)_135deg_153deg,transparent_153deg_180deg,rgba(192,132,252,0.52)_180deg_198deg,transparent_198deg_225deg,rgba(232,121,249,0.36)_225deg_243deg,transparent_243deg_270deg,rgba(192,132,252,0.52)_270deg_288deg,transparent_288deg_315deg,rgba(232,121,249,0.36)_315deg_333deg,transparent_333deg_360deg)]',
    topBanner:
      'bg-gradient-to-r from-purple-600 via-fuchsia-400 to-indigo-600 border-fuchsia-200 text-white shadow-[0_0_32px_rgba(217,70,239,0.82)]',
    cardGlow: 'shadow-[0_0_72px_rgba(192,132,252,0.4)]',
  },
  legendary: {
    hex: 0xfacc15,
    raysBg:
      'bg-[conic-gradient(from_0deg,rgba(250,204,21,0.62)_0deg_18deg,transparent_18deg_45deg,rgba(249,115,22,0.4)_45deg_63deg,transparent_63deg_90deg,rgba(250,204,21,0.62)_90deg_108deg,transparent_108deg_135deg,rgba(249,115,22,0.4)_135deg_153deg,transparent_153deg_180deg,rgba(250,204,21,0.62)_180deg_198deg,transparent_198deg_225deg,rgba(249,115,22,0.4)_225deg_243deg,transparent_243deg_270deg,rgba(250,204,21,0.62)_270deg_288deg,transparent_288deg_315deg,rgba(249,115,22,0.4)_315deg_333deg,transparent_333deg_360deg)]',
    topBanner:
      'bg-gradient-to-r from-amber-400 via-yellow-200 to-orange-400 border-yellow-100 text-slate-950 shadow-[0_0_36px_rgba(250,204,21,0.92)]',
    cardGlow: 'shadow-[0_0_82px_rgba(250,204,21,0.46)]',
  },
  exotic: {
    hex: 0x34d399,
    raysBg:
      'bg-[conic-gradient(from_0deg,rgba(52,211,153,0.58)_0deg_18deg,transparent_18deg_45deg,rgba(34,211,238,0.42)_45deg_63deg,transparent_63deg_90deg,rgba(52,211,153,0.58)_90deg_108deg,transparent_108deg_135deg,rgba(34,211,238,0.42)_135deg_153deg,transparent_153deg_180deg,rgba(52,211,153,0.58)_180deg_198deg,transparent_198deg_225deg,rgba(34,211,238,0.42)_225deg_243deg,transparent_243deg_270deg,rgba(52,211,153,0.58)_270deg_288deg,transparent_288deg_315deg,rgba(34,211,238,0.42)_315deg_333deg,transparent_333deg_360deg)]',
    topBanner:
      'bg-gradient-to-r from-emerald-400 via-teal-200 to-cyan-400 border-emerald-100 text-slate-950 shadow-[0_0_34px_rgba(52,211,153,0.88)]',
    cardGlow: 'shadow-[0_0_80px_rgba(52,211,153,0.44)]',
  },
};

function formatOddsPercent(prob: number): string {
  const pct = prob * 100;
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  if (pct >= 1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(2)}%`;
}

function getOutcomeRarity(outcome: CaseOpenOutcome): Rarity {
  if (outcome.skinId) {
    return SKINS.find((s) => s.id === outcome.skinId)?.rarity ?? 'common';
  }
  if (outcome.petId) {
    return PETS.find((p) => p.id === outcome.petId)?.rarity ?? 'rare';
  }
  if (outcome.trailId) {
    return TRAILS.find((t) => t.id === outcome.trailId)?.rarity ?? 'rare';
  }
  if (outcome.mapId) {
    return MAPS[outcome.mapId]?.rarity ?? 'rare';
  }
  return LOOT_CASES[outcome.caseId].rarity;
}

function buildTrailPresentationMesh(trailId: TrailId): {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
} {
  const group = new THREE.Group();
  const palette: Record<TrailId, { main: number; glow: number; accent: number }> = {
    dust: { main: 0xd6d3d1, glow: 0xfde68a, accent: 0x94a3b8 },
    crumbs: { main: 0xf59e0b, glow: 0xfef08a, accent: 0x92400e },
    neon: { main: 0x22d3ee, glow: 0xd946ef, accent: 0x818cf8 },
    fire: { main: 0xf97316, glow: 0xef4444, accent: 0xfacc15 },
    gold: { main: 0xfacc15, glow: 0xfef08a, accent: 0xf59e0b },
    diamond_dust: { main: 0x67e8f9, glow: 0xffffff, accent: 0x38bdf8 },
  };
  const pal = palette[trailId] ?? palette.neon;

  const mainMat = new THREE.MeshStandardMaterial({
    color: pal.main,
    emissive: pal.glow,
    emissiveIntensity: 0.7,
    roughness: 0.18,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    emissive: pal.glow,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.65,
  });

  // Helical kinetic ribbon around glowing core
  const curvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const p = i / 28;
    const ang = p * Math.PI * 3.2;
    const rad = 0.22 + (1 - p) * 0.52;
    curvePts.push(new THREE.Vector3(Math.cos(ang) * rad, -0.5 + p * 1.15, Math.sin(ang) * rad));
  }
  const ribbonMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 40, 0.085, 10, false),
    mainMat,
  );
  group.add(ribbonMesh);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
  coreGem.position.y = 0.16;
  group.add(coreGem);

  const orbiters: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const geom =
      trailId === 'crumbs'
        ? new THREE.BoxGeometry(0.16, 0.16, 0.16)
        : trailId === 'fire'
          ? new THREE.ConeGeometry(0.11, 0.28, 8)
          : new THREE.OctahedronGeometry(0.12, 0);
    const orb = new THREE.Mesh(geom, i % 2 === 0 ? mainMat : accentMat);
    const a = (i / 6) * Math.PI * 2;
    orb.position.set(Math.cos(a) * 0.68, -0.15 + (i % 3) * 0.28, Math.sin(a) * 0.68);
    group.add(orb);
    orbiters.push(orb);
  }

  return {
    group,
    update: (t, dt) => {
      coreGem.rotation.y += dt * 1.6;
      coreGem.rotation.x = Math.sin(t * 2.2) * 0.2;
      for (let i = 0; i < orbiters.length; i++) {
        orbiters[i].rotation.y += dt * 2.5;
        orbiters[i].position.y += Math.sin(t * 4 + i) * 0.0025;
      }
    },
  };
}

function buildCoinPilePresentationMesh(): {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
} {
  const group = new THREE.Group();
  const stackGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
    roughness: 0.2,
    metalness: 0.88,
  });
  const rimGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.92,
  });

  const flatCoinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.068, 20);
  const stackSpecs: Array<[number, number, number]> = [
    [-0.42, 0.12, 3],
    [0.42, 0.14, 3],
    [-0.14, -0.34, 4],
    [0.18, 0.34, 4],
    [-0.3, -0.14, 5],
    [0.28, -0.16, 5],
    [0, 0.02, 7],
  ];

  for (const [sx, sz, count] of stackSpecs) {
    for (let k = 0; k < count; k++) {
      const c = new THREE.Mesh(flatCoinGeo, k === count - 1 ? rimGoldMat : stackGoldMat);
      c.position.set(sx + Math.sin(k * 2.1) * 0.018, k * 0.072 + 0.036, sz + Math.cos(k * 1.7) * 0.018);
      c.rotation.y = k * 0.6;
      group.add(c);
    }
  }

  // Hero standing star coins perched atop & beside the hoard
  const heroCoins: THREE.Group[] = [];
  const heroPositions: Array<[number, number, number, number, number]> = [
    [0, 0.36, 0.08, 1.15, 0],
    [-0.46, -0.05, 0.26, 0.85, 0.4],
    [0.48, -0.02, -0.18, 0.85, -0.45],
  ];
  for (const [hx, hy, hz, sc, ry] of heroPositions) {
    const hc = buildGoldenCoinMesh();
    hc.scale.setScalar(sc);
    hc.position.set(hx, hy, hz);
    hc.rotation.y = ry;
    group.add(hc);
    heroCoins.push(hc);
  }

  return {
    group,
    update: (t, dt) => {
      for (let i = 0; i < heroCoins.length; i++) {
        heroCoins[i].rotation.y += dt * (i === 0 ? 1.5 : 1.1);
        heroCoins[i].position.y += Math.sin(t * 3 + i * 1.4) * 0.0014;
      }
    },
  };
}

interface Case3DPreviewProps {
  caseId: CaseId;
  className?: string;
}

const Case3DPreview: React.FC<Case3DPreviewProps> = ({ caseId, className }) => {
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
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftGl ? 1 : 2));

    const width = Math.max(120, container.clientWidth || 156);
    const height = Math.max(110, container.clientHeight || 138);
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
    camera.position.set(0, 1.08, 3.05);
    camera.lookAt(0, 0.12, 0);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x0f172a, 0.65);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(2.4, 3.8, 3.2);
    const rimLight = new THREE.PointLight(CASE_ACCENT_LIGHTS[caseId], 2.2, 8);
    rimLight.position.set(-2.1, 1.3, 1.8);
    scene.add(hemi, keyLight, rimLight);

    const caseMesh = buildLootCaseMesh(caseId);
    scene.add(caseMesh);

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

      caseMesh.rotation.y = elapsed * 0.95;
      caseMesh.position.y = Math.sin(elapsed * 2.4) * 0.07;
      caseMesh.rotation.z = Math.sin(elapsed * 1.5) * 0.04;
      if (lidPivot) {
        lidPivot.rotation.x = -0.05 + Math.sin(elapsed * 2.2) * 0.03;
      }
      if (wheel) {
        wheel.rotation.z = elapsed * 0.7;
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
  }, [caseId]);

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

interface CasePresentationStage3DProps {
  outcome: CaseOpenOutcome;
  phase: 'opening' | 'revealed';
  rarityHex: number;
  thumbsReady: boolean;
  className?: string;
}

/**
 * Single persistent WebGL stage at the exact center of the Cases modal:
 * 1) Shakes the 3D loot chest with building light from seams during 'opening'
 * 2) Hides the chest on the peak white flash and elastically pops out (0.2 -> 1.15 -> 1.0)
 *    the rotating 3D reward model (Skin rig in victory stance / Pet / Trail / Map / Coin pile)
 *    in the exact same spot!
 */
const CasePresentationStage3D: React.FC<CasePresentationStage3DProps> = ({
  outcome,
  phase,
  rarityHex,
  thumbsReady,
  className,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef(phase);
  const revealStartMsRef = useRef<number | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    phaseRef.current = phase;
    if (phase === 'revealed') {
      revealStartMsRef.current = performance.now();
    } else {
      revealStartMsRef.current = null;
    }
  }, [phase]);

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
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftGl ? 1 : 2));

    const width = Math.max(220, container.clientWidth || 420);
    const height = Math.max(200, container.clientHeight || 280);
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

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0, 1.4, 3.85);
    camera.lookAt(0, 0.52, 0);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x0f172a, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(2.8, 4.4, 3.8);
    const rimLight = new THREE.PointLight(CASE_ACCENT_LIGHTS[outcome.caseId], 2.5, 10);
    rimLight.position.set(-2.2, 1.5, 2.0);
    const rarityLight = new THREE.PointLight(rarityHex, 2.2, 10);
    rarityLight.position.set(2.2, 1.8, -1.5);
    scene.add(hemi, keyLight, rimLight, rarityLight);

    // 1. Chest mesh (centered around y = 0.52)
    const casePivot = new THREE.Group();
    casePivot.position.set(0, -0.08, 0);
    const caseMesh = buildLootCaseMesh(outcome.caseId);
    caseMesh.scale.setScalar(1.22);
    casePivot.add(caseMesh);

    const burstGeo = new THREE.SphereGeometry(0.46, 18, 16);
    const burstMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const burstMesh = new THREE.Mesh(burstGeo, burstMat);
    burstMesh.position.set(0, 0.42, 0);
    caseMesh.add(burstMesh);

    const seamGlowMat = new THREE.MeshBasicMaterial({
      color: rarityHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const seamRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 10, 32), seamGlowMat);
    seamRing.rotation.x = Math.PI / 2;
    seamRing.position.set(0, 0.9, 0);
    caseMesh.add(seamRing);

    scene.add(casePivot);

    // 2. Reward 3D model placed at the EXACT same center position as the chest!
    const rewardRoot = new THREE.Group();
    rewardRoot.position.set(0, 0.52, 0);
    rewardRoot.visible = false;

    const rewardSpinPivot = new THREE.Group();
    rewardRoot.add(rewardSpinPivot);

    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -0.92, 0);
    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.045, 10, 42),
      new THREE.MeshBasicMaterial({
        color: rarityHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    pedRing.rotation.x = Math.PI / 2;
    const pedDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.8, 36),
      new THREE.MeshBasicMaterial({
        color: rarityHex,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pedDisc.rotation.x = -Math.PI / 2;
    pedestalGroup.add(pedRing, pedDisc);
    rewardRoot.add(pedestalGroup);

    let updateRewardAnim: ((t: number, dt: number) => void) | null = null;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    if (outcome.skinId) {
      const skin = SKINS.find((s) => s.id === outcome.skinId) ?? SKINS[0];
      const rig = buildPlayerRig(skin);
      rig.applyWeight(skin.characterId === 'svyatik' ? 48 : 76);
      rig.shadowDisc.visible = false;
      rig.setEndAnimShowcase('victory_champ');
      rig.root.scale.setScalar(0.88);
      rig.root.position.set(0, -0.9, 0);
      rewardSpinPivot.add(rig.root);
      updateRewardAnim = (t, dt) => {
        rig.animate('victory', dt, t, 0);
      };
    } else if (outcome.petId) {
      const petRig = buildPetRig(outcome.petId);
      petRig.root.scale.setScalar(1.55);
      petRig.root.position.set(0, -0.78, 0);
      rewardSpinPivot.add(petRig.root);
      updateRewardAnim = (t, dt) => {
        petRig.animate(t, dt);
      };
    } else if (outcome.mapId) {
      const mapDef = MAPS[outcome.mapId];
      const builtArena = buildArena(mapDef, maxAniso);
      disposeObjectTree(builtArena.surroundGroup);
      builtArena.platformGroup.scale.setScalar(0.094);
      builtArena.platformGroup.rotation.x = 0.28;
      builtArena.platformGroup.position.set(0, 0.04, 0);
      rewardSpinPivot.add(builtArena.platformGroup);
      updateRewardAnim = (t) => {
        builtArena.platformGroup.position.y = 0.04 + Math.sin(t * 2.2) * 0.05;
      };
    } else if (outcome.trailId) {
      const trailBuilt = buildTrailPresentationMesh(outcome.trailId);
      trailBuilt.group.position.set(0, -0.05, 0);
      rewardSpinPivot.add(trailBuilt.group);
      updateRewardAnim = trailBuilt.update;
    } else {
      const coinBuilt = buildCoinPilePresentationMesh();
      coinBuilt.group.position.set(0, -0.45, 0);
      rewardSpinPivot.add(coinBuilt.group);
      updateRewardAnim = coinBuilt.update;
    }

    scene.add(rewardRoot);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !renderer) return;
      const w = Math.max(140, Math.round(entry.contentRect.width));
      const h = Math.max(140, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const startMs = performance.now();
    let prevMs = startMs;
    let disposed = false;

    const renderLoop = (now: number) => {
      if (disposed || !renderer) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevMs) / 1000));
      prevMs = now;
      const elapsed = (now - startMs) / 1000;

      if (phaseRef.current === 'opening') {
        casePivot.visible = true;
        rewardRoot.visible = false;
        const lidPivot = caseMesh.userData.lidPivot as THREE.Object3D | undefined;
        const wheel = caseMesh.userData.wheel as THREE.Object3D | undefined;
        const t = Math.min(1.25, elapsed);

        if (t < 0.82) {
          const buildRatio = t / 0.82;
          const intensity = 0.05 + buildRatio * 0.16;
          caseMesh.rotation.z = Math.sin(elapsed * 48) * intensity;
          caseMesh.rotation.x = Math.cos(elapsed * 41) * intensity * 0.65;
          caseMesh.rotation.y = elapsed * 2.0 + Math.sin(elapsed * 32) * 0.2;
          caseMesh.position.y = Math.abs(Math.sin(elapsed * 24)) * 0.14;
          if (wheel) wheel.rotation.z = elapsed * 8.5;
          seamGlowMat.opacity = 0.25 + buildRatio * 0.65;
          seamRing.scale.setScalar(1 + Math.sin(elapsed * 24) * 0.08);
          burstMat.opacity = buildRatio * 0.38;
          burstMesh.scale.setScalar(0.55 + buildRatio * 0.45);
          rimLight.intensity = 2.6 + buildRatio * 4.2;
        } else {
          const popT = Math.min(1, (t - 0.82) / 0.43);
          const easeOut = 1 - Math.pow(1 - popT, 3);
          caseMesh.rotation.z *= 0.82;
          caseMesh.rotation.x = -0.1 * easeOut;
          caseMesh.rotation.y = 0.28 + easeOut * 0.55;
          caseMesh.position.y = Math.sin(popT * Math.PI) * 0.26;
          if (lidPivot) {
            lidPivot.rotation.x = -1.48 * easeOut;
          }
          if (wheel) {
            wheel.rotation.z = elapsed * 12;
          }
          seamGlowMat.opacity = 0.9 * (1 - popT * 0.4);
          burstMat.opacity = Math.min(1, 0.45 + easeOut * 0.65);
          burstMesh.scale.setScalar(0.95 + easeOut * 2.3);
          rimLight.intensity = 6.8 + easeOut * 5.0;
        }
      } else {
        // Chest vanishes under the white flash; 3D reward pops in elastically (0.2 -> 1.15 -> 1.0)
        casePivot.visible = false;
        rewardRoot.visible = true;

        const revealElapsed = revealStartMsRef.current
          ? (now - revealStartMsRef.current) / 1000
          : 1;
        const p = Math.min(1, revealElapsed / 0.45);
        let popScale = 1;
        if (p < 0.65) {
          const k = p / 0.65;
          const easeOut = 1 - Math.pow(1 - k, 3);
          popScale = 0.2 + (1.15 - 0.2) * easeOut;
        } else {
          const k = (p - 0.65) / 0.35;
          const smooth = 1 - Math.pow(1 - k, 2);
          popScale = 1.15 - 0.15 * smooth;
        }
        rewardRoot.scale.setScalar(popScale);

        rewardSpinPivot.rotation.y += dt * 0.88;
        pedRing.rotation.z += dt * 0.9;
        rarityLight.intensity = 2.8 + Math.sin(elapsed * 3.5) * 0.45;
        updateRewardAnim?.(elapsed, dt);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      scene.remove(casePivot, rewardRoot);
      disposeObjectTree(casePivot);
      disposeObjectTree(rewardRoot);
      envTarget.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [outcome, rarityHex]);

  if (webglFailed) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-slate-900/50 border border-white/15 ${className ?? ''}`}
      >
        {phase === 'opening' ? (
          <Gift className="w-20 h-20 text-amber-300 animate-bounce" />
        ) : outcome.skinId && thumbsReady && getSkinThumbnail(outcome.skinId) ? (
          <img
            src={getSkinThumbnail(outcome.skinId) ?? undefined}
            alt={outcome.skinId}
            className="w-40 h-40 object-contain"
          />
        ) : outcome.petId && thumbsReady && getPetThumbnail(outcome.petId) ? (
          <img
            src={getPetThumbnail(outcome.petId) ?? undefined}
            alt={outcome.petId}
            className="w-36 h-36 object-contain"
          />
        ) : outcome.trailId ? (
          <Footprints className="w-20 h-20 text-sky-300" />
        ) : outcome.mapId ? (
          <MapIcon className="w-20 h-20 text-emerald-300" />
        ) : (
          <Coins className="w-20 h-20 text-amber-300" />
        )}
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
  const [presentationOutcome, setPresentationOutcome] = useState<CaseOpenOutcome | null>(null);
  const [revealedOutcome, setRevealedOutcome] = useState<CaseOpenOutcome | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [oddsCaseId, setOddsCaseId] = useState<CaseId | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [displayCoins, setDisplayCoins] = useState(save.coins);
  const [coinGainPop, setCoinGainPop] = useState<number | null>(null);

  const timersRef = useRef<number[]>([]);
  const coinRafRef = useRef<number>(0);
  const pendingOutcomeRef = useRef<CaseOpenOutcome | null>(null);
  const isAnimatingCoinsRef = useRef(false);
  const onSaveUpdatedRef = useRef(onSaveUpdated);
  onSaveUpdatedRef.current = onSaveUpdated;

  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      cancelAnimationFrame(coinRafRef.current);
      if (pendingOutcomeRef.current) {
        onSaveUpdatedRef.current(pendingOutcomeRef.current.save);
        pendingOutcomeRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!openingCaseId && !isAnimatingCoinsRef.current) {
      setDisplayCoins(save.coins);
    }
  }, [save.coins, openingCaseId]);

  const clearAnimTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const animateCoinCounter = (fromVal: number, toVal: number) => {
    cancelAnimationFrame(coinRafRef.current);
    const delta = toVal - fromVal;
    if (delta <= 0) {
      isAnimatingCoinsRef.current = false;
      setDisplayCoins(toVal);
      return;
    }
    isAnimatingCoinsRef.current = true;
    setCoinGainPop(delta);
    const start = performance.now();
    const duration = 680;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const easeOut = 1 - Math.pow(1 - p, 3);
      setDisplayCoins(Math.round(fromVal + delta * easeOut));
      if (p < 1) {
        coinRafRef.current = requestAnimationFrame(step);
      } else {
        isAnimatingCoinsRef.current = false;
        setDisplayCoins(toVal);
        const popTid = window.setTimeout(() => setCoinGainPop(null), 1100);
        timersRef.current.push(popTid);
      }
    };
    coinRafRef.current = requestAnimationFrame(step);
  };

  const handleClose = () => {
    if (pendingOutcomeRef.current) {
      onSaveUpdatedRef.current(pendingOutcomeRef.current.save);
      pendingOutcomeRef.current = null;
    }
    onClose();
  };

  const handleOpenCase = (caseId: CaseId) => {
    if (openingCaseId || presentationOutcome) return;
    const res = openLootCaseInSave(save, caseId);
    if (!res.ok || !res.outcome) {
      AudioEngine.playTrophyLoss();
      setFeedback(dict.casesModal.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 1800);
      return;
    }

    const outcome = res.outcome;
    const def = LOOT_CASES[caseId];
    const nextInv: Record<CaseId, number> = {
      burger_box: Math.max(0, Math.floor(save.casesInventory?.burger_box ?? 0)),
      neon_case: Math.max(0, Math.floor(save.casesInventory?.neon_case ?? 0)),
      gold_safe: Math.max(0, Math.floor(save.casesInventory?.gold_safe ?? 0)),
    };
    if (outcome.usedFreeBox) {
      nextInv[caseId] = Math.max(0, nextInv[caseId] - 1);
    }

    // STEP 1 (Instant): deduct strictly the full case price (or 1 free ticket) — NO reward/refund yet!
    const deductedCoins = save.coins - (outcome.usedFreeBox ? 0 : def.price);
    const deductedSave: SaveData = {
      ...save,
      coins: deductedCoins,
      casesInventory: nextInv,
    };

    pendingOutcomeRef.current = outcome;
    onSaveUpdated(deductedSave);
    setDisplayCoins(deductedCoins);
    setCoinGainPop(null);
    setRevealedOutcome(null);
    setOddsCaseId(null);
    setPresentationOutcome(outcome);
    setOpeningCaseId(caseId);
    clearAnimTimers();

    [0, 180, 360, 560, 760, 960].forEach((ms) => {
      const tid = window.setTimeout(() => AudioEngine.playWheelTick(), ms);
      timersRef.current.push(tid);
    });

    // STEP 3 (Exact moment of White Flash & 3D reward reveal): unlock reward or credit 45% duplicate refund!
    const revealTimer = window.setTimeout(() => {
      AudioEngine.playCaseOpen();
      pendingOutcomeRef.current = null;
      onSaveUpdated(outcome.save);
      setFlashKey((k) => k + 1);
      setOpeningCaseId(null);
      setRevealedOutcome(outcome);
      if (outcome.save.coins > deductedCoins) {
        animateCoinCounter(deductedCoins, outcome.save.coins);
      }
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

  const resolvePresentationMeta = (outcome: CaseOpenOutcome) => {
    const rarity = getOutcomeRarity(outcome);
    const rarityStyle = RARITY_COLORS[rarity];
    const accentStyle = RARITY_ACCENTS[rarity];
    const isRu = save.language === 'ru';
    const rarityLabel =
      isRu && rarity === 'epic'
        ? 'ЭПИЧЕСКИЙ'
        : dict.shopLabels.rarities[rarity].toUpperCase();

    let title = '';
    let subtitle = '';

    if (outcome.skinId) {
      const skinDef = SKINS.find((s) => s.id === outcome.skinId);
      const rawName = dict.skinsNames[outcome.skinId] ?? outcome.skinId;
      const charName = skinDef
        ? dict.charactersData[skinDef.characterId].name
        : '';
      if (charName && rawName.startsWith(`${charName} `)) {
        const suffix = rawName.slice(charName.length + 1);
        title = `${charName.toUpperCase()} — ${suffix.toUpperCase()}`;
      } else {
        title = rawName.toUpperCase();
      }
      if (isRu) {
        const collLabel =
          outcome.skinId === 'yura_god'
            ? 'Божественная коллекция'
            : rarity === 'legendary'
              ? 'Легендарная коллекция'
              : rarity === 'epic'
                ? 'Эпическая коллекция'
                : rarity === 'rare'
                  ? 'Редкая коллекция'
                  : 'Базовая коллекция';
        subtitle = `${dict.profileModal.fighterLabel}: ${charName} • ${collLabel}`;
      } else {
        subtitle = `${dict.profileModal.fighterLabel}: ${charName} • ${dict.shopLabels.rarities[rarity]}`;
      }
    } else if (outcome.petId) {
      title = (dict.petsData[outcome.petId]?.name ?? outcome.petId).toUpperCase();
      const buffText = dict.shopLabels.petBuffTexts[outcome.petId] ?? '';
      subtitle = `${dict.casesModal.categoryPets}${buffText ? ` • ${buffText}` : ''}`;
    } else if (outcome.trailId) {
      title = (dict.trailsData[outcome.trailId]?.name ?? outcome.trailId).toUpperCase();
      subtitle = `${dict.casesModal.categoryTrails} • ${dict.casesModal.names[outcome.caseId].name}`;
    } else if (outcome.mapId) {
      title = (dict.mapsData[outcome.mapId]?.name ?? outcome.mapId).toUpperCase();
      const mech = dict.mapsData[outcome.mapId]?.mechanicName ?? '';
      subtitle = `${dict.casesModal.categoryMaps}${mech ? ` • ${mech}` : ''}`;
    } else {
      title = `+${outcome.coinsAwarded.toLocaleString()} 💰`;
      subtitle = `${dict.casesModal.categoryCoins} • ${dict.casesModal.names[outcome.caseId].name}`;
    }

    return {
      rarity,
      rarityStyle,
      accentStyle,
      rarityLabel,
      title,
      subtitle,
    };
  };

  const presentationMeta = presentationOutcome
    ? resolvePresentationMeta(presentationOutcome)
    : null;

  return (
    <div
      data-testid="cases-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-950 border-2 border-amber-400/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white">
        {/* Header (always visible so Step 1 deduction & Step 3 coin count-up are clearly seen) */}
        <div className="relative z-40 flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border-b border-slate-800 shrink-0">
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
            {coinGainPop !== null && (
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/70 text-emerald-300 text-xs font-black tabular-nums animate-bounce">
                +{coinGainPop.toLocaleString()}
              </span>
            )}
            <div className="px-3 py-1 rounded-xl bg-slate-900 border border-amber-400/70 flex items-center gap-1.5 text-sm font-black text-amber-300 tabular-nums">
              <Coins className="w-4 h-4" />
              <span>{displayCoins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              aria-label={dict.casesModal.close}
              onClick={handleClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 overflow-y-auto">
          <div className="p-4 sm:p-5 space-y-5">
            {feedback && (
              <div className="px-4 py-2 rounded-2xl bg-rose-950/90 border border-rose-400 text-rose-100 text-xs font-black text-center">
                {feedback}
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
                        <Case3DPreview caseId={cid} className="w-full h-full" />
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
                        disabled={Boolean(openingCaseId || presentationOutcome) || !canAfford}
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

          {/* Unified Central 3D Presentation Stage (Shake -> White Flash -> 3D Reward Pop) */}
          {presentationOutcome && presentationMeta && (
            <div
              data-testid={openingCaseId ? 'case-opening-stage' : 'case-reward-reveal'}
              className="absolute inset-0 z-30 bg-slate-950/94 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 overflow-hidden"
            >
              {/* Spinning Radial Rarity Light Rays behind 3D model when revealed */}
              {revealedOutcome && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                  <div
                    className={`w-[560px] h-[560px] sm:w-[700px] sm:h-[700px] rounded-full opacity-75 blur-[1px] animate-case-rays-spin ${presentationMeta.accentStyle.raysBg}`}
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_24%,rgba(2,6,23,0.88)_74%)]" />
                </div>
              )}

              {/* Top Glowing Rarity Plaque (strictly above the 3D viewport, never overlapping model) */}
              <div className="relative z-10 min-h-[44px] flex items-center justify-center">
                {revealedOutcome ? (
                  <div
                    className={`px-6 py-1.5 rounded-xl border-2 font-black text-sm sm:text-base uppercase tracking-[0.18em] animate-case-plaque-in ${presentationMeta.accentStyle.topBanner}`}
                  >
                    {presentationMeta.rarityLabel}
                  </div>
                ) : (
                  <div className="px-5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-300/60 text-amber-200 font-black text-xs sm:text-sm uppercase tracking-[0.2em] animate-pulse">
                    {dict.casesModal.openingLabel}
                  </div>
                )}
              </div>

              {/* Central Unobstructed 3D Canvas (chest & reward occupy exact same center point) */}
              <div className="relative z-10 w-full flex-1 min-h-[210px] sm:min-h-[270px] flex items-center justify-center">
                <CasePresentationStage3D
                  outcome={presentationOutcome}
                  phase={openingCaseId ? 'opening' : 'revealed'}
                  rarityHex={presentationMeta.accentStyle.hex}
                  thumbsReady={thumbsReady}
                  className="w-full h-full max-w-lg"
                />
              </div>

              {/* Bottom Item Title, Collection/Fighter & Duplicate Refund Badge + Claim CTA */}
              <div className="relative z-10 w-full max-w-lg min-h-[124px] flex flex-col items-center justify-end text-center gap-2.5">
                {revealedOutcome && (
                  <div
                    className={`w-full rounded-2xl bg-slate-900/90 border-2 ${presentationMeta.rarityStyle.border} ${presentationMeta.accentStyle.cardGlow} px-5 py-3.5 flex flex-col items-center gap-2 animate-case-plaque-in`}
                  >
                    <div className="text-xl sm:text-2xl font-black tracking-wide text-white leading-tight drop-shadow">
                      {presentationMeta.title}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-300">
                      {presentationMeta.subtitle}
                    </div>

                    {revealedOutcome.isDuplicate && (
                      <div className="mt-0.5 px-3.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-300/80 text-amber-200 text-xs sm:text-sm font-black shadow-inner tabular-nums">
                        {save.language === 'ru'
                          ? `♻️ ДУБЛИКАТ! Возврат 45%: +${revealedOutcome.duplicateCoins.toLocaleString()} 💰`
                          : `♻️ ${dict.casesModal.duplicateNote} +${revealedOutcome.duplicateCoins.toLocaleString()} 💰`}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        AudioEngine.playClick();
                        setRevealedOutcome(null);
                        setPresentationOutcome(null);
                      }}
                      className="mt-1 px-8 py-2.5 rounded-2xl bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-2 border-emerald-100 border-b-4 border-b-emerald-900 hover:brightness-105 active:translate-y-0.5 text-slate-950 font-black text-sm uppercase tracking-wider cursor-pointer shadow-lg"
                    >
                      {dict.questsLabels.claim.toUpperCase()}
                    </button>
                  </div>
                )}
              </div>

              {/* Dazzling White Flash (opacity: 1 -> 0 over 0.45s) triggered at exact reveal peak */}
              {flashKey > 0 && revealedOutcome && (
                <div
                  key={flashKey}
                  className="pointer-events-none absolute inset-0 z-40 bg-white animate-case-white-flash"
                />
              )}
            </div>
          )}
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
