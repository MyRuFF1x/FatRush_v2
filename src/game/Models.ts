import * as THREE from 'three';
import { computePlayerStats } from './rules';
import type {
  BossType,
  CaseId,
  CosmeticId,
  DefeatAnimId,
  EmoteAnimId,
  EquippedCosmetics,
  HealthyFoodId,
  JunkFoodId,
  MapDef,
  PetId,
  PowerUpType,
  SkinAbilityId,
  SkinDef,
  VictoryAnimId,
} from './types';

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        disposeSingleMaterial(m);
      }
    } else if (mat) {
      disposeSingleMaterial(mat);
    }
  });
}

function disposeSingleMaterial(m: THREE.Material): void {
  const std = m as THREE.MeshStandardMaterial;
  std.map?.dispose?.();
  std.emissiveMap?.dispose?.();
  std.roughnessMap?.dispose?.();
  std.metalnessMap?.dispose?.();
  std.normalMap?.dispose?.();
  m.dispose();
}

export type EndShowcaseAnimId = VictoryAnimId | DefeatAnimId | 'crying_floor';
export type FacialExpression =
  | 'idle'
  | 'sprint'
  | 'jump'
  | 'eat'
  | 'hurt'
  | 'podium_win'
  | 'podium_lose'
  | 'chat_shock';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  // Explicit hierarchical joint pivots for character animation
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  // Backwards-compatible aliases
  torsoGroup: THREE.Group;
  bellyMesh: THREE.Mesh;
  headGroup: THREE.Group;
  leftCheek: THREE.Mesh;
  rightCheek: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  shieldMesh: THREE.Mesh;
  gravityAuraMesh: THREE.Group;
  poisonAuraMesh: THREE.Group;
  carryBombMesh: THREE.Group;
  shadowDisc: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  applyWeight: (weight: number) => void;
  animate: (
    state: 'idle' | 'run' | 'jump' | 'hurt' | 'victory' | 'fall',
    dt: number,
    time: number,
    moveSpeedRatio: number,
  ) => void;
  playEmote: (id: EmoteAnimId, durationSec?: number) => void;
  isPlayingEmote: () => boolean;
  setExpression: (expr: FacialExpression, durationSec?: number) => void;
  triggerChatReaction: (durationSec?: number) => void;
  setEndAnimShowcase: (animId: EndShowcaseAnimId | null) => void;
  setHitFlash: (active: boolean) => void;
  setShieldVisible: (visible: boolean, mode?: 'powerup' | 'sahurnya') => void;
  setGravityAuraVisible: (visible: boolean) => void;
  setPoisonAuraVisible: (visible: boolean) => void;
  setCarryBombVisible: (visible: boolean) => void;
  setSkinAbilityFx: (abilityId: SkinAbilityId | null) => void;
  setCosmetics: (cosmetics?: EquippedCosmetics) => void;
}

// Shared radial contact shadow texture
let _shadowTex: THREE.CanvasTexture | null = null;
export function getShadowTexture(): THREE.CanvasTexture {
  if (_shadowTex) return _shadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  _shadowTex = new THREE.CanvasTexture(c);
  _shadowTex.colorSpace = THREE.SRGBColorSpace;
  return _shadowTex;
}

export function createContactShadow(radius = 0.7): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

function makeOutlineShell(
  geo: THREE.BufferGeometry,
  scale = 1.055,
  color = 0x1e1b2e,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.scale.setScalar(scale);
  return m;
}

/**
 * Builds an expressive, stylized Fall Guys / Brawl Stars-inspired 3D character
 * with strict hierarchical joint pivots (torso, head, leftArm, rightArm, leftLeg, rightLeg),
 * layered face details, clothing trim, and distinct skin accessories.
 */
export function buildPlayerRig(skin: SkinDef): PlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Nested vertical spin pivot inside bodyPivot so breakdance spins cleanly while upside-down
  const spinGroup = new THREE.Group();
  bodyPivot.add(spinGroup);

  const shadowDisc = createContactShadow(0.88);
  root.add(shadowDisc);

  const makeOverlayMat = <T extends THREE.Material>(mat: T): T => {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    return mat;
  };
  const frontOverlays: Array<{ mesh: THREE.Object3D; zOffset: number; yOffset?: number }> = [];

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const makeMat = (
    color: number,
    roughness = 0.48,
    metalness = 0.08,
    emissive = 0x000000,
    emissiveIntensity = 0,
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
    });
    mat.userData.baseEmissiveHex = emissive;
    mat.userData.baseEmissiveIntensity = emissiveIntensity;
    hitFlashMaterials.push(mat);
    return mat;
  };

  const primaryMat = makeMat(skin.primaryColor, 0.42, 0.1);
  const secondaryMat = makeMat(skin.secondaryColor, 0.58, 0.08);
  const skinMat = makeMat(skin.skinTone, 0.55, 0.02);
  const accentMat = makeMat(
    skin.accentColor,
    0.24,
    0.45,
    skin.emissiveAccent ?? 0x000000,
    skin.emissiveAccent ? 0.55 : 0,
  );
  const makeHairVariantMat = (hex: number, roughness = 0.66) => {
    // Disable negative polygonOffset on hair to avoid depth-fighting speckles across overlapping strands/helmets
    const mat = makeMat(hex, roughness, 0.06);
    mat.polygonOffset = false;
    return mat;
  };
  const hairBaseColor = new THREE.Color(skin.hairColor);
  const hairMat = makeHairVariantMat(skin.hairColor, 0.68);
  const hairShadeMat = makeHairVariantMat(
    hairBaseColor.clone().multiplyScalar(0.76).getHex(),
    0.76,
  );
  const hairHighlightMat = makeHairVariantMat(
    hairBaseColor.clone().lerp(new THREE.Color(0xffffff), 0.16).getHex(),
    0.58,
  );
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 });
  const glowingIrisColor =
    skin.id === 'dima_cyber' || skin.id === 'dima_samurai'
      ? 0x22d3ee
      : skin.id === 'ilya_demon'
        ? 0xf97316
        : skin.id === 'sanya_titan'
          ? 0xfef08a
          : skin.characterId === 'yura'
            ? 0x4f46e5
            : skin.characterId === 'ilya'
              ? 0xd97706
              : skin.characterId === 'svyatik'
                ? 0x0ea5e9
                : 0x1e293b;
  const hasGlowIris =
    skin.id === 'dima_cyber' ||
    skin.id === 'dima_samurai' ||
    skin.id === 'ilya_demon' ||
    skin.id === 'sanya_titan';
  const irisMat = new THREE.MeshStandardMaterial({
    color: glowingIrisColor,
    roughness: 0.15,
    emissive: hasGlowIris ? glowingIrisColor : 0x000000,
    emissiveIntensity: hasGlowIris ? 0.65 : 0,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.62,
    transparent: true,
    opacity: 0.58,
  });
  const collarMat = makeMat(0xf8fafc, 0.4, 0.05);

  // ===== TORSO PIVOT (origin at waist/hip center, trimmed belly radius ~25% slimmer at base weight) =====
  const BASE_BELLY_R = 0.368;
  const BASE_TORSO_Y = 1.04;
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  spinGroup.add(torso);

  // Unified torso: for Kiwi, build an anatomical hourglass LatheGeometry (44 radial segments)
  // with narrow waist (0.72x width / 0.68x depth), smooth 1.05x flared hips, and dual-lobe cosine chest curve.
  const isKiwiChar = skin.characterId === 'svyatik';
  // Knots: [y, rx, rz, bustZ, gluteZ] relative to BASE_BELLY_R = 0.368
  const kiwiSplineKnots: Array<[number, number, number, number, number]> = [
    [-0.38, 0.01, 0.01, 0.0, 0.0],
    [-0.355, 0.248, 0.205, 0.0, 0.022],
    [-0.245, 0.368 * 1.05, 0.272, 0.004, 0.078], // Hips: 1.05x flare (~0.386) + soft rear contour
    [-0.135, 0.336, 0.256, 0.002, 0.04],
    [-0.02, 0.368 * 0.72, 0.368 * 0.68, 0.0, 0.0], // Narrow waist: 0.72x (~0.265) / 0.68x (~0.250)
    [0.075, 0.312, 0.256, 0.044, 0.0],
    [0.17, 0.338, 0.266, 0.082, 0.002], // Expressive rounded twin-curve chest contour
    [0.275, 0.314, 0.236, 0.032, 0.0],
    [0.365, 0.205, 0.178, 0.004, 0.0],
    [0.41, 0.138, 0.128, 0.0, 0.0],
    [0.422, 0.01, 0.01, 0.0, 0.0],
  ];

  const catmull1D = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  };

  const sampleKiwiTorsoParams = (
    y: number,
  ): { rx: number; rz: number; bustZ: number; gluteZ: number } => {
    const lastIdx = kiwiSplineKnots.length - 1;
    if (y <= kiwiSplineKnots[0][0]) {
      return { rx: kiwiSplineKnots[0][1], rz: kiwiSplineKnots[0][2], bustZ: 0, gluteZ: 0 };
    }
    if (y >= kiwiSplineKnots[lastIdx][0]) {
      return { rx: kiwiSplineKnots[lastIdx][1], rz: kiwiSplineKnots[lastIdx][2], bustZ: 0, gluteZ: 0 };
    }
    for (let i = 0; i < lastIdx; i++) {
      const y1 = kiwiSplineKnots[i][0];
      const y2 = kiwiSplineKnots[i + 1][0];
      if (y >= y1 && y <= y2) {
        const t = Math.max(0, Math.min(1, (y - y1) / Math.max(1e-5, y2 - y1)));
        const k0 = kiwiSplineKnots[Math.max(0, i - 1)];
        const k1 = kiwiSplineKnots[i];
        const k2 = kiwiSplineKnots[i + 1];
        const k3 = kiwiSplineKnots[Math.min(lastIdx, i + 2)];
        return {
          rx: Math.max(0.01, catmull1D(k0[1], k1[1], k2[1], k3[1], t)),
          rz: Math.max(0.01, catmull1D(k0[2], k1[2], k2[2], k3[2], t)),
          bustZ: Math.max(0, catmull1D(k0[3], k1[3], k2[3], k3[3], t)),
          gluteZ: Math.max(0, catmull1D(k0[4], k1[4], k2[4], k3[4], t)),
        };
      }
    }
    return { rx: 0.28, rz: 0.24, bustZ: 0, gluteZ: 0 };
  };

  // angle follows LatheGeometry phi convention: x = r * sin(angle), z = r * cos(angle) (angle = 0 is +Z front)
  const evalKiwiSurfacePoint = (y: number, angle: number, offset = 0): THREE.Vector3 => {
    const { rx, rz, bustZ, gluteZ } = sampleKiwiTorsoParams(y);
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const poleFade = Math.min(1, Math.max(0, (rx - 0.015) / 0.1));
    const effOff = offset * poleFade;
    // Smooth dual-lobe raised-cosine chest relief (+Z forward & slight ±X fullness, zero central peak at X=0)
    const evalChestLobe = (centerAngle: number) => {
      const d = Math.atan2(Math.sin(angle - centerAngle), Math.cos(angle - centerAngle));
      const norm = Math.abs(d) / 0.72;
      if (norm >= 1) return 0;
      const c = 0.5 * (1 + Math.cos(Math.PI * norm));
      return Math.pow(c, 1.5);
    };
    const lobeL = evalChestLobe(-0.4);
    const lobeR = evalChestLobe(0.4);
    const backMask = dirZ < 0 ? dirZ * dirZ : 0;
    return new THREE.Vector3(
      dirX * (rx + effOff) + bustZ * 0.24 * (lobeR - lobeL),
      y,
      dirZ * (rz + effOff) + bustZ * (lobeL + lobeR) - gluteZ * backMask,
    );
  };

  const weldLatheSeamNormals = (
    geo: THREE.BufferGeometry,
    radialSegs: number,
    profileLen: number,
  ) => {
    const norm = geo.attributes.normal as THREE.BufferAttribute | undefined;
    if (!norm) return;
    for (let j = 0; j < profileLen; j++) {
      const i0 = j;
      const i1 = radialSegs * profileLen + j;
      if (i1 >= norm.count) break;
      const nx = norm.getX(i0) + norm.getX(i1);
      const ny = norm.getY(i0) + norm.getY(i1);
      const nz = norm.getZ(i0) + norm.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i0, nx / len, ny / len, nz / len);
      norm.setXYZ(i1, nx / len, ny / len, nz / len);
    }
    norm.needsUpdate = true;
  };

  const buildKiwiDeformedLathe = (
    yMin: number,
    yMax: number,
    radialOffset = 0,
    capBottom = false,
    capTop = false,
    rings = 24,
    taperKiwiPelvis = false,
  ): THREE.LatheGeometry => {
    const radialSegs = 44;
    const pts: THREE.Vector2[] = [];
    const safeMin = Math.max(-0.38, yMin);
    const safeMax = Math.min(0.422, yMax);
    if (capBottom && safeMin > -0.375) {
      pts.push(new THREE.Vector2(0.01, safeMin - 0.005));
      pts.push(new THREE.Vector2(Math.max(0.02, 0.92), safeMin));
    }
    for (let r = 0; r <= rings; r++) {
      const yy = safeMin + (safeMax - safeMin) * (r / rings);
      pts.push(new THREE.Vector2(1.0, yy));
    }
    if (capTop && safeMax < 0.418) {
      pts.push(new THREE.Vector2(Math.max(0.02, 0.92), safeMax));
    }
    // Start phi at Math.PI so the seam sits at the back (-Z) rather than front chest (+Z), then weld normals
    const geo = new THREE.LatheGeometry(pts, radialSegs, Math.PI, Math.PI * 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < pos.count; vi++) {
      const vx = pos.getX(vi);
      const vy = pos.getY(vi);
      const vz = pos.getZ(vi);
      const planar = Math.hypot(vx, vz);
      if (planar < 1e-5) {
        pos.setXYZ(vi, 0, vy, 0);
        continue;
      }
      const angle = Math.atan2(vx, vz);
      const isCenterCap = planar < 0.05;
      const isInnerLip = !isCenterCap && planar < 0.96;
      const effOffset = isInnerLip
        ? radialOffset > 0
          ? Math.max(0.005, radialOffset - 0.01)
          : 0
        : radialOffset;
      const p = evalKiwiSurfacePoint(vy, angle, effOffset);
      if (isCenterCap) {
        pos.setXYZ(vi, p.x * 0.02, vy, p.z * 0.02);
      } else if (taperKiwiPelvis && vy < -0.08) {
        const tBot = Math.min(1, Math.max(0, (-0.08 - vy) / 0.115));
        const shrink = 1 - 0.48 * tBot * tBot;
        pos.setXYZ(vi, p.x * shrink, vy, p.z * shrink);
      } else {
        pos.setXYZ(vi, p.x, p.y, p.z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    weldLatheSeamNormals(geo, radialSegs, pts.length);
    return geo;
  };

  const buildKiwiOverlayLathe = (
    yMin: number,
    yMax: number,
    radialOffset = 0.018,
    capBottom = false,
    capTop = false,
    taperKiwiPelvis = false,
  ): THREE.LatheGeometry =>
    buildKiwiDeformedLathe(yMin, yMax, radialOffset, capBottom, capTop, 28, taperKiwiPelvis);

  let bellyGeo: THREE.BufferGeometry;
  if (isKiwiChar) {
    bellyGeo = buildKiwiDeformedLathe(-0.195, 0.422, 0, true, false, 30, true);
  } else {
    bellyGeo = new THREE.SphereGeometry(BASE_BELLY_R, 28, 22);
  }
  const bellyMesh = new THREE.Mesh(
    bellyGeo,
    skin.id === 'svyatik_astro' ? skinMat : primaryMat,
  );
  bellyMesh.position.set(0, 0.02, 0.02);
  bellyMesh.castShadow = true;
  // Keep Kiwi's dark BackSide outline shell tightly inside clothing clearance so it never bleeds through
  bellyMesh.add(makeOutlineShell(bellyGeo, isKiwiChar ? 1.012 : 1.042));
  torso.add(bellyMesh);

  let kiwiSkirtGroup: THREE.Group | null = null;

  // Smooth rounded pelvis/hip shorts cap for non-Kiwi rigs (Kiwi uses smooth continuous LatheGeometry + undershorts)
  const pelvisGeo = new THREE.SphereGeometry(
    0.305,
    22,
    14,
    0,
    Math.PI * 2,
    Math.PI * 0.42,
    Math.PI * 0.58,
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, makeOverlayMat(secondaryMat.clone()));
  pelvisMesh.position.set(0, -0.15, 0.02);
  pelvisMesh.visible = !isKiwiChar;
  torso.add(pelvisMesh);

  // Stylish chest collar / neckline trim (+0.020 offset from neck/chest seam)
  const collarGeo = new THREE.TorusGeometry(0.245, 0.042, 12, 24);
  collarGeo.rotateX(Math.PI / 2 + 0.1);
  const collarMatChoice =
    skin.id === 'ilya_king'
      ? collarMat
      : skin.id === 'svyatik_astro'
        ? skinMat
        : skin.rarity === 'legendary' || skin.rarity === 'epic'
          ? accentMat
          : secondaryMat;
  const collarMesh = new THREE.Mesh(collarGeo, makeOverlayMat(collarMatChoice.clone()));
  collarMesh.position.set(0, 0.44, 0.03);
  collarMesh.visible = !isKiwiChar;
  torso.add(collarMesh);

  // Casual/starter outfits & Kiwi skins (Kiwi uses +0.025 contoured waist belts directly on bellyMesh)
  const casualNoBeltSkins = new Set([
    'yura_fat',
    'yura_sport',
    'sanya_jock',
    'sanya_chef',
    'dima_ninja',
    'dima_chill',
    'dima_skater',
    'ilya_king',
    'ilya_agent',
    'svyatik_astro',
    'svyatik_dj',
    'svyatik_pirate',
    'svyatik_shaman',
    'svyatik_alien',
    'svyatik_sunguardian',
  ]);
  const showBelt = !casualNoBeltSkins.has(skin.id);
  const beltGeo = new THREE.TorusGeometry(0.355, 0.044, 12, 30);
  beltGeo.rotateX(Math.PI / 2);
  const beltMesh = new THREE.Mesh(beltGeo, makeOverlayMat(secondaryMat.clone()));
  beltMesh.position.set(0, -0.21, 0.02);
  beltMesh.visible = showBelt;
  torso.add(beltMesh);

  const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.065), makeOverlayMat(accentMat.clone()));
  buckleFrame.position.set(0, -0.21, 0.37);
  buckleFrame.visible = showBelt;
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.075, 0.08), makeOverlayMat(secondaryMat.clone()));
  buckleInner.position.set(0, -0.21, 0.378);
  buckleInner.visible = showBelt;
  torso.add(buckleFrame, buckleInner);

  // ===== HEAD PIVOT (origin at neck base) =====
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.5, 0.02);
  torso.add(head);

  // Clear sculpted neck so head & collar separation reads crisply without gaps
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isKiwiChar ? 0.12 : 0.155, isKiwiChar ? 0.145 : 0.195, 0.2, 16),
    skinMat,
  );
  neckMesh.position.y = 0.035;
  head.add(neckMesh);

  // Slightly squashed cute stylized head sphere centered above neck pivot
  const headRadius = 0.365;
  const headCenterY = 0.28;
  const headGeo = new THREE.SphereGeometry(headRadius, 24, 20);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.y = headCenterY;
  headMesh.scale.set(1.04, 0.96, 1.0);
  headMesh.castShadow = true;
  headMesh.add(makeOutlineShell(headGeo, 1.05));
  head.add(headMesh);

  // Cute rounded ears
  const earGeo = new THREE.SphereGeometry(0.085, 12, 10);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.36, headCenterY - 0.01, 0.0);
  leftEar.scale.set(0.65, 1.0, 0.8);
  const rightEar = leftEar.clone();
  rightEar.position.x = 0.36;
  head.add(leftEar, rightEar);

  // Character-specific face traits (5 distinct personalities matching lineup reference)
  const charId = skin.characterId;
  const isKiwi = charId === 'svyatik';
  const faceProfile =
    charId === 'yura'
      ? {
          // Bob: focused gamer guy, dark angled brows, determined slight mouth
          eyeScaleX: 1.05,
          eyeScaleY: 0.96,
          browY: 0.148,
          browBaseRot: 0.22,
          browThick: 0.026,
          browLen: 0.098,
          asymRightRot: 0.22,
          asymRightY: 0,
          smileSkew: 0,
          smileWidth: 0.075,
        }
      : charId === 'dima'
        ? {
            // Oliver: cheerful expressive eyes, upbeat brows, joyful open grin
            eyeScaleX: 1.04,
            eyeScaleY: 1.16,
            browY: 0.168,
            browBaseRot: 0.1,
            browThick: 0.021,
            browLen: 0.095,
            asymRightRot: 0.1,
            asymRightY: 0,
            smileSkew: 0,
            smileWidth: 0.115,
          }
        : charId === 'sanya'
          ? {
              // Miro: friendly athletic smile, soft warm brows
              eyeScaleX: 1.04,
              eyeScaleY: 1.04,
              browY: 0.158,
              browBaseRot: 0.06,
              browThick: 0.022,
              browLen: 0.095,
              asymRightRot: 0.06,
              asymRightY: 0,
              smileSkew: 0.004,
              smileWidth: 0.095,
            }
          : charId === 'ilya'
            ? {
                // Kiro: sharp serious eyes, bold angled brows, composed smirk
                eyeScaleX: 1.08,
                eyeScaleY: 0.86,
                browY: 0.144,
                browBaseRot: 0.26,
                browThick: 0.026,
                browLen: 0.104,
                asymRightRot: 0.22,
                asymRightY: 0.004,
                smileSkew: 0.022,
                smileWidth: 0.088,
              }
            : {
                // Kiwi: big bright feminine eyes with eyelashes, gentle soft brows, sweet smile
                eyeScaleX: 1.1,
                eyeScaleY: 1.18,
                browY: 0.168,
                browBaseRot: -0.06,
                browThick: 0.017,
                browLen: 0.084,
                asymRightRot: -0.06,
                asymRightY: 0,
                smileSkew: 0,
                smileWidth: 0.082,
              };

  const faceGroup = new THREE.Group();
  faceGroup.name = 'faceGroup';
  head.add(faceGroup);

  // Expressive multi-layered eyes (sclera + iris + pupil + bright specular catchlight + upper eyelid)
  const eyeGeo = new THREE.SphereGeometry(0.082, 16, 14);
  const irisGeo = new THREE.SphereGeometry(0.056, 14, 12);
  const pupilGeo = new THREE.SphereGeometry(0.036, 12, 10);
  const shineGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const lidGeo = new THREE.SphereGeometry(0.088, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 });

  const eyeGroups: THREE.Group[] = [];
  const eyeLids: THREE.Mesh[] = [];

  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.135, headCenterY + 0.045, 0.315);
    eyeGroup.rotation.y = side * 0.14;
    eyeGroup.scale.set(faceProfile.eyeScaleX, faceProfile.eyeScaleY, 1);

    const sclera = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    sclera.scale.set(0.95, 1.1, 0.72);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, -0.004, 0.04);
    iris.scale.set(1, 1.06, 0.65);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, -0.004, 0.058);
    pupil.scale.set(1, 1.04, 0.55);

    const mainShine = new THREE.Mesh(shineGeo, shineMat);
    mainShine.position.set(0.022, 0.024, 0.074);

    const subShine = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), shineMat);
    subShine.position.set(-0.018, -0.018, 0.072);

    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.position.set(0, 0.01, 0.008);
    lid.scale.set(1.02, 1.15, 0.8);
    lid.rotation.x = -Math.PI * 0.45;
    lid.visible = false;
    eyeLids.push(lid);

    eyeGroup.add(sclera, iris, pupil, mainShine, subShine, lid);

    // Subtle upper eyelashes for Kiwi
    if (isKiwi) {
      for (let li = 0; li < 3; li++) {
        const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.032, 3, 6), lashMat);
        lash.position.set(side * (0.058 + li * 0.016), 0.064 - li * 0.016, 0.036);
        lash.rotation.z = -side * (0.65 + li * 0.25);
        eyeGroup.add(lash);
      }
    }

    eyeGroups.push(eyeGroup);
    return eyeGroup;
  };
  faceGroup.add(buildEye(-1), buildEye(1));

  // Happy ^ ^ eye arcs (visible when eating junk food)
  const happyEyeGroup = new THREE.Group();
  happyEyeGroup.visible = false;
  for (const side of [-1, 1] as const) {
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.055, -0.015, 0),
      new THREE.Vector3(0, 0.042, 0.015),
      new THREE.Vector3(0.055, -0.015, 0),
    ]);
    const arcMesh = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 10, 0.017, 6, false), pupilMat);
    arcMesh.position.set(side * 0.138, headCenterY + 0.048, 0.352);
    arcMesh.rotation.y = side * 0.14;
    happyEyeGroup.add(arcMesh);
  }
  faceGroup.add(happyEyeGroup);

  // Squeezed > < hurt eyes (visible on veggie/wave hit)
  const hurtEyeGroup = new THREE.Group();
  hurtEyeGroup.visible = false;
  for (const side of [-1, 1] as const) {
    const chevCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.045, 0.042, 0),
      new THREE.Vector3(side * 0.04, 0, 0.014),
      new THREE.Vector3(-side * 0.045, -0.042, 0),
    ]);
    const chevMesh = new THREE.Mesh(new THREE.TubeGeometry(chevCurve, 8, 0.017, 6, false), pupilMat);
    chevMesh.position.set(side * 0.135, headCenterY + 0.045, 0.354);
    chevMesh.rotation.y = side * 0.14;
    hurtEyeGroup.add(chevMesh);
  }
  faceGroup.add(hurtEyeGroup);

  // Expressive character eyebrows
  const browGeo = new THREE.CapsuleGeometry(faceProfile.browThick, faceProfile.browLen, 4, 8);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.14, headCenterY + faceProfile.browY, 0.318);
  leftBrow.rotation.z = Math.PI / 2 + faceProfile.browBaseRot;
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.14, headCenterY + faceProfile.browY + faceProfile.asymRightY, 0.318);
  rightBrow.rotation.z = Math.PI / 2 - faceProfile.asymRightRot;
  faceGroup.add(leftBrow, rightBrow);

  // Cute small button nose
  const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), skinMat);
  noseMesh.position.set(0, headCenterY - 0.02, 0.365);
  noseMesh.scale.set(1.15, 0.82, 0.85);
  faceGroup.add(noseMesh);

  // Mouth Variants (only 1 visible per facial expression)
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.4 });
  let mouthBase: THREE.Object3D;
  if (charId === 'dima') {
    // Oliver's joyful wide open grin with white teeth + tongue
    const oliverMouth = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), pupilMat);
    bg.position.set(0, headCenterY - 0.095, 0.336);
    bg.scale.set(1.42, 0.85, 0.44);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.04), eyeWhiteMat);
    teeth.position.set(0, headCenterY - 0.068, 0.354);
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), tongueMat);
    tongue.position.set(0, headCenterY - 0.125, 0.348);
    tongue.scale.set(1.15, 0.48, 0.44);
    oliverMouth.add(bg, teeth, tongue);
    mouthBase = oliverMouth;
  } else {
    const midY = charId === 'yura' ? headCenterY - 0.084 : headCenterY - 0.112;
    const endY = charId === 'yura' ? headCenterY - 0.088 : headCenterY - 0.075;
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-faceProfile.smileWidth, endY - faceProfile.smileSkew * 0.4, 0.33),
      new THREE.Vector3(0, midY, 0.355),
      new THREE.Vector3(faceProfile.smileWidth, endY + faceProfile.smileSkew, 0.33),
    ]);
    mouthBase = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 14, 0.018, 8, false), pupilMat);
  }
  faceGroup.add(mouthBase);

  const mouthEatHappy = new THREE.Group();
  const eatOuter = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), pupilMat);
  eatOuter.position.set(0, headCenterY - 0.095, 0.338);
  eatOuter.scale.set(1.35, 0.92, 0.48);
  const eatTongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), tongueMat);
  eatTongue.position.set(0, headCenterY - 0.118, 0.352);
  eatTongue.scale.set(1.1, 0.55, 0.45);
  mouthEatHappy.add(eatOuter, eatTongue);
  mouthEatHappy.visible = false;
  faceGroup.add(mouthEatHappy);

  const mouthOpenO = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), pupilMat);
  mouthOpenO.position.set(0, headCenterY - 0.098, 0.342);
  mouthOpenO.scale.set(0.88, 1.15, 0.5);
  mouthOpenO.visible = false;
  faceGroup.add(mouthOpenO);

  const mouthClench = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.11, 4, 8), eyeWhiteMat);
  mouthClench.rotation.z = Math.PI / 2;
  mouthClench.position.set(0, headCenterY - 0.092, 0.346);
  mouthClench.visible = false;
  faceGroup.add(mouthClench);

  const frownCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.085, headCenterY - 0.125, 0.332),
    new THREE.Vector3(0, headCenterY - 0.08, 0.354),
    new THREE.Vector3(0.085, headCenterY - 0.125, 0.332),
  ]);
  const mouthSadFrown = new THREE.Mesh(new THREE.TubeGeometry(frownCurve, 12, 0.019, 8, false), pupilMat);
  mouthSadFrown.visible = false;
  faceGroup.add(mouthSadFrown);

  // Rosy plump cheeks (scale dynamically with player weight)
  const cheekGeo = new THREE.SphereGeometry(0.082, 12, 10);
  const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
  leftCheek.position.set(-0.245, headCenterY - 0.055, 0.245);
  leftCheek.scale.set(1.1, 0.85, 0.75);
  const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
  rightCheek.position.set(0.245, headCenterY - 0.055, 0.245);
  rightCheek.scale.set(1.1, 0.85, 0.75);
  faceGroup.add(leftCheek, rightCheek);

  // Crying tears (shown during 'crying_floor' & defeat showcase)
  const tearGroup = new THREE.Group();
  tearGroup.visible = false;
  const tearMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.9,
    roughness: 0.12,
  });
  const tearGeo = new THREE.SphereGeometry(0.042, 10, 8);
  const leftTearA = new THREE.Mesh(tearGeo, tearMat);
  const leftTearB = new THREE.Mesh(tearGeo, tearMat);
  const rightTearA = new THREE.Mesh(tearGeo, tearMat);
  const rightTearB = new THREE.Mesh(tearGeo, tearMat);
  leftTearA.scale.set(0.8, 1.35, 0.8);
  leftTearB.scale.set(0.75, 1.25, 0.75);
  rightTearA.scale.set(0.8, 1.35, 0.8);
  rightTearB.scale.set(0.75, 1.25, 0.75);
  tearGroup.add(leftTearA, leftTearB, rightTearA, rightTearB);
  head.add(tearGroup);

  // Sculpted per-character hairstyles: base cap radius = headRadius * 1.03,
  // bottom edge seated flush on upper skull hemisphere (y = headCenterY + headRadius * 0.12),
  // zero floating gap and zero hair overlay on closed helmets/visors.
  const hairGroup = new THREE.Group();
  hairGroup.position.y = headCenterY;
  head.add(hairGroup);

  const fullHatAccessories = [
    'cap',
    'helmet',
    'chef_hat',
    'ninja_mask',
    'samurai',
    'phantom_hood',
    'dark_lord',
    'skater_beanie',
    'master_ninja',
    'cyber_dragon',
    'viking_helm',
    'robo_armor',
    'space_knight',
  ];
  const hasFullHat = fullHatAccessories.includes(skin.accessory);
  let kiwiHairBackPivot: THREE.Group | null = null;
  let kiwiPigtailL: THREE.Group | null = null;
  let kiwiPigtailR: THREE.Group | null = null;

  const hairCapRadius = headRadius * 1.03;
  const capRx = hairCapRadius * 1.04;
  const capRy = hairCapRadius * 0.96;
  const capRz = hairCapRadius;
  // Exact polar angle so cap lower rim sits at y = headRadius * 0.12 on upper skull hemisphere
  const baseCapTheta = Math.acos(0.12 / (1.03 * 0.96));
  const createFittedHairCap = (
    tiltX = -0.26,
    thetaLength = baseCapTheta,
    mat: THREE.Material = hairShadeMat,
  ) => {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(hairCapRadius, 24, 16, 0, Math.PI * 2, 0, thetaLength),
      mat,
    );
    // Centered at head sphere origin (0, 0, 0 inside hairGroup => y = headCenterY in head space)
    cap.position.set(0, 0, 0);
    cap.scale.set(1.04, 0.96, 1.0);
    cap.rotation.x = tiltX;
    return cap;
  };

  // Projects any skull-hugging anchor point directly onto the 1.03 ellipsoid cap surface (compensating for strand X/Z scale)
  const snapToCap = (
    x: number,
    y: number,
    z: number,
    outOff = 0,
    scaleX = 1,
    scaleZ = 1,
  ): [number, number, number] => {
    const rx = capRx + outOff;
    const ry = capRy + outOff;
    const rz = capRz + outOff;
    const k = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2) || 1;
    return [x / k / scaleX, y / k, z / k / scaleZ];
  };

  const addTaperedHairStrand = (
    parent: THREE.Object3D,
    pts: Array<[number, number, number]>,
    radiusStart: number,
    radiusEnd: number,
    mat: THREE.Material = hairMat,
    scaleX = 1.04,
    scaleZ = 0.88,
    tubularSegs = 16,
    radialSegs = 10,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false);
    const posAttr = tubeGeo.attributes.position as THREE.BufferAttribute;
    const center = new THREE.Vector3();
    const offset = new THREE.Vector3();
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const r = radiusStart + (radiusEnd - radiusStart) * t;
      curve.getPointAt(t, center);
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        offset.fromBufferAttribute(posAttr, idx).sub(center).multiplyScalar(r).add(center);
        posAttr.setXYZ(idx, offset.x, offset.y, offset.z);
      }
    }
    posAttr.needsUpdate = true;
    tubeGeo.computeVertexNormals();

    const strand = new THREE.Mesh(tubeGeo, mat);
    strand.scale.set(scaleX, 1, scaleZ);
    strand.castShadow = true;

    const startPt = pts[0];
    const startCap = new THREE.Mesh(new THREE.SphereGeometry(radiusStart * 0.96, 10, 8), mat);
    startCap.position.set(startPt[0], startPt[1], startPt[2]);

    const endPt = pts[pts.length - 1];
    const endCap = new THREE.Mesh(new THREE.SphereGeometry(radiusEnd * 0.98, 10, 8), mat);
    endCap.position.set(endPt[0], endPt[1], endPt[2]);

    strand.add(startCap, endCap);
    parent.add(strand);
    return strand;
  };

  if (!hasFullHat) {
    if (isKiwi) {
      // Kiwi: fitted 1.03 base cap + swept curtain bangs strictly above brows + 10 tapered wavy 3D chestnut locks
      hairGroup.add(createFittedHairCap(-0.24, baseCapTheta, hairShadeMat));

      for (const side of [-1, 1] as const) {
        // Swept curtain bangs snapped directly to 1.03 cap surface
        addTaperedHairStrand(
          hairGroup,
          [
            snapToCap(side * 0.02, 0.325, 0.19, 0.006, 1.05, 0.82),
            snapToCap(side * 0.15, 0.275, 0.28, 0.01, 1.05, 0.82),
            snapToCap(side * 0.27, 0.205, 0.265, 0.014, 1.05, 0.82),
            snapToCap(side * 0.355, 0.11, 0.175, 0.016, 1.05, 0.82),
          ],
          0.058,
          0.032,
          hairMat,
          1.05,
          0.82,
        );

        // Soft upper framing highlight strand hugging cap contour
        addTaperedHairStrand(
          hairGroup,
          [
            snapToCap(side * 0.035, 0.34, 0.11, 0.008, 1.04, 0.84),
            snapToCap(side * 0.2, 0.3, 0.2, 0.01, 1.04, 0.84),
            snapToCap(side * 0.335, 0.2, 0.15, 0.012, 1.04, 0.84),
            snapToCap(side * 0.385, 0.085, 0.075, 0.014, 1.04, 0.84),
          ],
          0.054,
          0.03,
          hairHighlightMat,
          1.04,
          0.84,
        );

        // Wavy shoulder-framing front locks anchored cleanly to temple cap
        const waveRoot = snapToCap(side * 0.365, 0.085, 0.065, 0.004);
        const wavePivot = new THREE.Group();
        wavePivot.position.set(waveRoot[0], waveRoot[1], waveRoot[2]);
        addTaperedHairStrand(
          wavePivot,
          [
            [0, 0.045, 0.008],
            [side * 0.048, -0.11, 0.095],
            [side * 0.018, -0.28, 0.08],
            [side * 0.062, -0.45, 0.11],
            [side * 0.025, -0.58, 0.125],
          ],
          0.072,
          0.036,
          hairMat,
          1.03,
          0.8,
        );
        hairGroup.add(wavePivot);
        if (side === -1) kiwiPigtailL = wavePivot;
        else kiwiPigtailR = wavePivot;
      }

      if (skin.accessory !== 'pirate_hat') {
        const partCrown = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), hairHighlightMat);
        partCrown.position.set(0, capRy - 0.022, 0.085);
        partCrown.scale.set(1.15, 0.38, 1.05);
        hairGroup.add(partCrown);
      }

      // 4 long cascading wavy back locks anchored flush to nape of 1.03 cap
      kiwiHairBackPivot = new THREE.Group();
      kiwiHairBackPivot.position.set(0, 0.085, -0.245);
      const backStrands: Array<{ pts: Array<[number, number, number]>; r0: number; r1: number; m: THREE.Material }> = [
        {
          pts: [
            [-0.2, 0.1, -0.02],
            [-0.255, -0.14, -0.135],
            [-0.215, -0.37, -0.09],
            [-0.26, -0.59, -0.13],
          ],
          r0: 0.092,
          r1: 0.044,
          m: hairShadeMat,
        },
        {
          pts: [
            [-0.075, 0.125, -0.04],
            [-0.085, -0.15, -0.16],
            [-0.055, -0.41, -0.12],
            [-0.09, -0.64, -0.155],
          ],
          r0: 0.102,
          r1: 0.046,
          m: hairMat,
        },
        {
          pts: [
            [0.075, 0.125, -0.04],
            [0.085, -0.15, -0.16],
            [0.055, -0.41, -0.12],
            [0.09, -0.64, -0.155],
          ],
          r0: 0.102,
          r1: 0.046,
          m: hairMat,
        },
        {
          pts: [
            [0.2, 0.1, -0.02],
            [0.255, -0.14, -0.135],
            [0.215, -0.37, -0.09],
            [0.26, -0.59, -0.13],
          ],
          r0: 0.092,
          r1: 0.044,
          m: hairShadeMat,
        },
      ];
      for (const b of backStrands) {
        addTaperedHairStrand(kiwiHairBackPivot, b.pts, b.r0, b.r1, b.m, 1.1, 0.78);
      }
      hairGroup.add(kiwiHairBackPivot);
    } else if (charId === 'yura') {
      // Bob: flush 1.03 cap + 11 tousled locks snapped strictly onto cap surface (above visor & brows)
      hairGroup.add(createFittedHairCap(-0.28, baseCapTheta, hairShadeMat));

      const bobBangs: Array<[number, number, number, number]> = [
        [-0.21, 0.225, 0.285, -0.3],
        [-0.105, 0.21, 0.33, -0.14],
        [0.0, 0.205, 0.338, 0.03],
        [0.11, 0.212, 0.328, 0.16],
        [0.215, 0.228, 0.28, 0.3],
      ];
      bobBangs.forEach(([tx, ty, tz, sweepX], idx) => {
        addTaperedHairStrand(
          hairGroup,
          [
            snapToCap(tx * 0.4, 0.33, 0.11, 0.006, 1.06, 0.88),
            snapToCap(tx * 0.82, 0.295, 0.24, 0.01, 1.06, 0.88),
            snapToCap(tx + sweepX * 0.035, ty, tz, 0.018, 1.06, 0.88),
          ],
          0.06,
          0.032,
          idx % 2 === 0 ? hairMat : hairHighlightMat,
          1.06,
          0.88,
        );
      });

      const bobCrownLocks: Array<{ pts: Array<[number, number, number]>; mat: THREE.Material }> = [
        {
          pts: [
            snapToCap(-0.135, 0.33, 0.1, 0.008, 1.08, 0.94),
            snapToCap(-0.175, 0.33, -0.075, 0.01, 1.08, 0.94),
            snapToCap(-0.155, 0.23, -0.3, 0.008, 1.08, 0.94),
          ],
          mat: hairMat,
        },
        {
          pts: [
            snapToCap(0.015, 0.35, 0.09, 0.01, 1.08, 0.94),
            snapToCap(0.025, 0.345, -0.09, 0.012, 1.08, 0.94),
            snapToCap(0.01, 0.235, -0.32, 0.008, 1.08, 0.94),
          ],
          mat: hairHighlightMat,
        },
        {
          pts: [
            snapToCap(0.14, 0.33, 0.1, 0.008, 1.08, 0.94),
            snapToCap(0.18, 0.33, -0.075, 0.01, 1.08, 0.94),
            snapToCap(0.16, 0.23, -0.3, 0.008, 1.08, 0.94),
          ],
          mat: hairMat,
        },
        {
          pts: [
            snapToCap(0.0, 0.26, -0.24, 0.006, 1.08, 0.94),
            snapToCap(0.0, 0.165, -0.34, 0.008, 1.08, 0.94),
            snapToCap(0.0, 0.07, -0.35, 0.008, 1.08, 0.94),
          ],
          mat: hairShadeMat,
        },
      ];
      for (const lock of bobCrownLocks) {
        addTaperedHairStrand(hairGroup, lock.pts, 0.072, 0.04, lock.mat, 1.08, 0.94);
      }

      for (const side of [-1, 1] as const) {
        addTaperedHairStrand(
          hairGroup,
          [
            snapToCap(side * 0.25, 0.285, 0.055, 0.008, 1.03, 0.92),
            snapToCap(side * 0.37, 0.185, -0.04, 0.012, 1.03, 0.92),
            snapToCap(side * 0.345, 0.07, -0.14, 0.012, 1.03, 0.92),
          ],
          0.064,
          0.036,
          hairMat,
          1.03,
          0.92,
        );
      }
    } else if (charId === 'sanya') {
      // Miro: flush 1.03 base cap + 13 sculpted 3D curls snapped cleanly onto cap surface & oriented outward
      hairGroup.add(createFittedHairCap(-0.24, baseCapTheta, hairShadeMat));

      const addSculptedCurl = (
        x: number,
        y: number,
        z: number,
        r: number,
        mat: THREE.Material,
        subDx: number,
        subDy: number,
      ) => {
        const [sx, sy, sz] = snapToCap(x, y, z, -0.015);
        const curlCluster = new THREE.Group();
        curlCluster.position.set(sx, sy, sz);
        // Orient local +Z along the outward skull normal so lobes/rings never sink back into the skull
        const normal = new THREE.Vector3(sx / capRx, sy / capRy, sz / capRz).normalize();
        curlCluster.lookAt(sx + normal.x, sy + normal.y, sz + normal.z);

        const mainLobe = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
        mainLobe.scale.set(1.1, 0.94, 0.95);
        mainLobe.castShadow = true;

        const subLobe = new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 12, 10), hairHighlightMat);
        subLobe.position.set(subDx * r * 0.48, subDy * r * 0.38, r * 0.32);
        subLobe.scale.set(1.04, 0.9, 0.95);

        const curlRing = new THREE.Mesh(
          new THREE.TorusGeometry(r * 0.42, r * 0.19, 8, 14, Math.PI * 1.45),
          mat,
        );
        curlRing.position.set(-subDx * r * 0.2, r * 0.18, r * 0.42);
        curlRing.rotation.set(0.45, subDx * 0.35, subDy * 0.65);

        curlCluster.add(mainLobe, subLobe, curlRing);
        hairGroup.add(curlCluster);
      };

      const miroCurls: Array<[number, number, number, number, THREE.Material, number, number]> = [
        // Front hairline curls anchored cleanly on cap above brows
        [0.0, 0.285, 0.24, 0.098, hairMat, 0.4, 0.7],
        [-0.145, 0.265, 0.225, 0.094, hairHighlightMat, -0.6, 0.5],
        [0.145, 0.265, 0.225, 0.094, hairMat, 0.6, 0.5],
        // Upper temples
        [-0.31, 0.195, 0.12, 0.096, hairMat, -0.7, 0.3],
        [0.31, 0.195, 0.12, 0.096, hairHighlightMat, 0.7, 0.3],
        // Crown curls sitting flush on 1.03 cap
        [-0.115, 0.34, 0.06, 0.106, hairHighlightMat, -0.4, 0.8],
        [0.115, 0.34, 0.065, 0.105, hairMat, 0.5, 0.8],
        [0.0, 0.345, -0.09, 0.106, hairMat, 0.2, 0.9],
        [-0.24, 0.285, -0.09, 0.102, hairShadeMat, -0.7, 0.6],
        [0.24, 0.285, -0.09, 0.102, hairShadeMat, 0.7, 0.6],
        // Back & nape curls
        [-0.16, 0.2, -0.28, 0.098, hairShadeMat, -0.5, -0.4],
        [0.16, 0.2, -0.28, 0.098, hairMat, 0.5, -0.4],
        [0.0, 0.15, -0.32, 0.096, hairShadeMat, 0.3, -0.5],
      ];
      for (const [cx, cy, cz, cr, cmat, dx, dy] of miroCurls) {
        addSculptedCurl(cx, cy, cz, cr, cmat, dx, dy);
      }
    } else if (charId === 'dima') {
      // Oliver: flush 1.03 cap + snapped curved quiff crest, lifted bangs, temple sweeps & cowlick
      hairGroup.add(createFittedHairCap(-0.26, baseCapTheta, hairShadeMat));

      // 1. Curved swept quiff crest anchored directly onto front-top of 1.03 cap
      addTaperedHairStrand(
        hairGroup,
        [
          snapToCap(-0.075, 0.245, 0.285, 0.012, 1.08, 0.94),
          snapToCap(0.02, 0.335, 0.185, 0.02, 1.08, 0.94),
          snapToCap(0.065, 0.355, 0.02, 0.018, 1.08, 0.94),
          snapToCap(0.035, 0.295, -0.2, 0.01, 1.08, 0.94),
        ],
        0.076,
        0.042,
        hairHighlightMat,
        1.08,
        0.94,
      );

      // 2-4. Three lifted upward-and-sideways bangs strictly above eyebrows
      addTaperedHairStrand(
        hairGroup,
        [
          snapToCap(-0.16, 0.22, 0.285, 0.014, 1.06, 0.88),
          snapToCap(-0.075, 0.285, 0.265, 0.012, 1.06, 0.88),
          snapToCap(0.03, 0.325, 0.2, 0.008, 1.06, 0.88),
        ],
        0.054,
        0.032,
        hairMat,
        1.06,
        0.88,
      );
      addTaperedHairStrand(
        hairGroup,
        [
          snapToCap(0.02, 0.205, 0.315, 0.016, 1.06, 0.88),
          snapToCap(0.135, 0.26, 0.285, 0.014, 1.06, 0.88),
          snapToCap(0.235, 0.285, 0.195, 0.01, 1.06, 0.88),
        ],
        0.056,
        0.032,
        hairMat,
        1.06,
        0.88,
      );
      addTaperedHairStrand(
        hairGroup,
        [
          snapToCap(-0.225, 0.215, 0.24, 0.014, 1.04, 0.88),
          snapToCap(-0.275, 0.275, 0.165, 0.012, 1.04, 0.88),
          snapToCap(-0.205, 0.32, 0.055, 0.008, 1.04, 0.88),
        ],
        0.052,
        0.03,
        hairHighlightMat,
        1.04,
        0.88,
      );

      // 5-6. Sculpted temple side-sweeps
      for (const side of [-1, 1] as const) {
        addTaperedHairStrand(
          hairGroup,
          [
            snapToCap(side * 0.225, 0.295, 0.085, 0.008, 1.03, 0.9),
            snapToCap(side * 0.355, 0.195, 0.05, 0.012, 1.03, 0.9),
            snapToCap(side * 0.345, 0.08, -0.055, 0.012, 1.03, 0.9),
          ],
          0.068,
          0.036,
          hairMat,
          1.03,
          0.9,
        );
      }

      // 7. Crown cowlick strand anchored flush onto cap (zero air gap)
      addTaperedHairStrand(
        hairGroup,
        [
          snapToCap(0.03, 0.345, -0.05, 0.002, 1.04, 0.94),
          snapToCap(0.065, 0.34, -0.11, 0.024, 1.04, 0.94),
          snapToCap(0.115, 0.315, -0.175, 0.032, 1.04, 0.94),
        ],
        0.044,
        0.022,
        hairHighlightMat,
        1.04,
        0.94,
      );

      // 8-9. Layered back nape locks
      for (const side of [-1, 1] as const) {
        addTaperedHairStrand(
          hairGroup,
          [
            snapToCap(side * 0.13, 0.285, -0.19, 0.008, 1.08, 0.92),
            snapToCap(side * 0.14, 0.175, -0.33, 0.008, 1.08, 0.92),
            snapToCap(side * 0.095, 0.075, -0.345, 0.008, 1.08, 0.92),
          ],
          0.072,
          0.04,
          hairShadeMat,
          1.08,
          0.92,
        );
      }
    } else {
      // Kiro: flush 1.03 cap + 10 thick curved 3D locks snapped strictly to skull cap (zero levitation)
      hairGroup.add(createFittedHairCap(-0.26, baseCapTheta, hairShadeMat));

      const kiroLocks: Array<{ pts: Array<[number, number, number]>; r0: number; r1: number; mat: THREE.Material }> = [
        // 3 lifted swept front bangs strictly above sharp brows
        {
          pts: [
            snapToCap(-0.04, 0.345, 0.095, 0.008, 1.06, 0.92),
            snapToCap(-0.085, 0.295, 0.245, 0.014, 1.06, 0.92),
            snapToCap(-0.155, 0.205, 0.305, 0.02, 1.06, 0.92),
          ],
          r0: 0.07,
          r1: 0.032,
          mat: hairMat,
        },
        {
          pts: [
            snapToCap(0.035, 0.35, 0.1, 0.01, 1.06, 0.92),
            snapToCap(0.02, 0.295, 0.255, 0.016, 1.06, 0.92),
            snapToCap(0.045, 0.2, 0.32, 0.022, 1.06, 0.92),
          ],
          r0: 0.074,
          r1: 0.032,
          mat: hairHighlightMat,
        },
        {
          pts: [
            snapToCap(0.135, 0.335, 0.08, 0.008, 1.06, 0.92),
            snapToCap(0.17, 0.28, 0.24, 0.014, 1.06, 0.92),
            snapToCap(0.22, 0.205, 0.275, 0.018, 1.06, 0.92),
          ],
          r0: 0.068,
          r1: 0.03,
          mat: hairMat,
        },
        // 2 dramatic side-temple sweeping locks
        {
          pts: [
            snapToCap(-0.215, 0.31, 0.035, 0.008, 1.06, 0.92),
            snapToCap(-0.34, 0.22, 0.085, 0.012, 1.06, 0.92),
            snapToCap(-0.355, 0.085, 0.095, 0.014, 1.06, 0.92),
          ],
          r0: 0.068,
          r1: 0.032,
          mat: hairShadeMat,
        },
        {
          pts: [
            snapToCap(0.215, 0.31, 0.035, 0.008, 1.06, 0.92),
            snapToCap(0.34, 0.22, 0.085, 0.012, 1.06, 0.92),
            snapToCap(0.355, 0.085, 0.095, 0.014, 1.06, 0.92),
          ],
          r0: 0.068,
          r1: 0.032,
          mat: hairShadeMat,
        },
        // 3 swept upper-crown sculpted locks hugging 1.03 cap
        {
          pts: [
            snapToCap(-0.115, 0.345, -0.02, 0.01, 1.06, 0.92),
            snapToCap(-0.175, 0.31, -0.155, 0.012, 1.06, 0.92),
            snapToCap(-0.22, 0.22, -0.295, 0.01, 1.06, 0.92),
          ],
          r0: 0.074,
          r1: 0.038,
          mat: hairMat,
        },
        {
          pts: [
            snapToCap(0.01, 0.36, -0.02, 0.012, 1.06, 0.92),
            snapToCap(0.02, 0.325, -0.16, 0.014, 1.06, 0.92),
            snapToCap(0.01, 0.23, -0.32, 0.01, 1.06, 0.92),
          ],
          r0: 0.078,
          r1: 0.04,
          mat: hairHighlightMat,
        },
        {
          pts: [
            snapToCap(0.125, 0.345, -0.02, 0.01, 1.06, 0.92),
            snapToCap(0.185, 0.31, -0.155, 0.012, 1.06, 0.92),
            snapToCap(0.22, 0.22, -0.295, 0.01, 1.06, 0.92),
          ],
          r0: 0.074,
          r1: 0.038,
          mat: hairMat,
        },
        // 2 full layered back nape locks
        {
          pts: [
            snapToCap(-0.125, 0.265, -0.22, 0.008, 1.06, 0.92),
            snapToCap(-0.14, 0.16, -0.34, 0.008, 1.06, 0.92),
            snapToCap(-0.1, 0.065, -0.345, 0.008, 1.06, 0.92),
          ],
          r0: 0.074,
          r1: 0.04,
          mat: hairShadeMat,
        },
        {
          pts: [
            snapToCap(0.125, 0.265, -0.22, 0.008, 1.06, 0.92),
            snapToCap(0.14, 0.16, -0.34, 0.008, 1.06, 0.92),
            snapToCap(0.1, 0.065, -0.345, 0.008, 1.06, 0.92),
          ],
          r0: 0.074,
          r1: 0.04,
          mat: hairShadeMat,
        },
      ];
      for (const kl of kiroLocks) {
        addTaperedHairStrand(hairGroup, kl.pts, kl.r0, kl.r1, kl.mat, 1.06, 0.92);
      }
    }
  }
  // When hasFullHat is true (closed helmets, hoods, caps, beanies), skip hair cap/strands completely so nothing clips or Z-fights through the helmet!

  // Signature starter outfits with +0.018..+0.024 surface clearance & polygonOffset to eliminate Z-fighting
  if (skin.id === 'yura_fat') {
    // Bob: Gamepad icon + "GAMER" decal cleanly floating off front tee
    const teeCanvas = document.createElement('canvas');
    teeCanvas.width = 256;
    teeCanvas.height = 256;
    const tctx = teeCanvas.getContext('2d')!;
    tctx.clearRect(0, 0, 256, 256);
    tctx.fillStyle = '#cbd5e1';
    tctx.beginPath();
    tctx.roundRect(52, 58, 152, 74, 34);
    tctx.fill();
    tctx.fillStyle = '#475569';
    tctx.fillRect(74, 88, 32, 12);
    tctx.fillRect(84, 78, 12, 32);
    const btnColors = ['#22c55e', '#ef4444', '#38bdf8', '#facc15'];
    const btnPos = [
      [164, 78],
      [182, 94],
      [146, 94],
      [164, 110],
    ];
    btnPos.forEach(([bx, by], idx) => {
      tctx.fillStyle = btnColors[idx];
      tctx.beginPath();
      tctx.arc(bx, by, 7, 0, Math.PI * 2);
      tctx.fill();
    });
    tctx.fillStyle = '#cbd5e1';
    tctx.font = '900 36px Arial, sans-serif';
    tctx.textAlign = 'center';
    tctx.fillText('GAMER', 128, 178);
    const teeTex = new THREE.CanvasTexture(teeCanvas);
    teeTex.colorSpace = THREE.SRGBColorSpace;
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.34),
      makeOverlayMat(new THREE.MeshBasicMaterial({ map: teeTex, transparent: true, depthWrite: false })),
    );
    decal.position.set(0, 0.1, 0.4);
    torso.add(decal);
    frontOverlays.push({ mesh: decal, zOffset: 0.022, yOffset: 0.1 });
  } else if (skin.id === 'sanya_jock') {
    // Miro: Two-tone zip hoodie chest panel mounted directly on bellyMesh with +0.020 radial clearance (zero Z-fighting!)
    const slatePanel = new THREE.Mesh(
      new THREE.SphereGeometry(BASE_BELLY_R + 0.02, 24, 16, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.18, Math.PI * 0.3),
      makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55 })),
    );
    slatePanel.rotation.y = Math.PI / 2 - Math.PI * 0.5;
    bellyMesh.add(slatePanel);

    const zipper = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.54, 0.04),
      makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25 })),
    );
    zipper.position.set(0, 0.04, 0.39);
    const hoodRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.265, 0.068, 10, 22, Math.PI * 1.25),
      makeOverlayMat(secondaryMat.clone()),
    );
    hoodRim.rotation.x = Math.PI / 2 - 0.25;
    hoodRim.rotation.z = Math.PI * 0.88;
    hoodRim.position.set(0, 0.43, -0.04);
    torso.add(zipper, hoodRim);
    frontOverlays.push({ mesh: zipper, zOffset: 0.024, yOffset: 0.04 });
  } else if (skin.id === 'dima_ninja') {
    // Oliver: Hoodie drawstrings, hood collar & kangaroo pocket trim with +0.020 clearance
    const hoodRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.265, 0.066, 10, 22, Math.PI * 1.3),
      makeOverlayMat(secondaryMat.clone()),
    );
    hoodRim.rotation.x = Math.PI / 2 - 0.22;
    hoodRim.rotation.z = Math.PI * 0.85;
    hoodRim.position.set(0, 0.43, -0.04);
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.065),
      makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.65 })),
    );
    pocket.position.set(0, -0.09, 0.38);
    frontOverlays.push({ mesh: pocket, zOffset: 0.02, yOffset: -0.09 });
    for (const s of [-1, 1] as const) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.19, 6), makeOverlayMat(secondaryMat.clone()));
      cord.position.set(s * 0.065, 0.26, 0.37);
      cord.rotation.z = s * 0.08;
      torso.add(cord);
      frontOverlays.push({ mesh: cord, zOffset: 0.018, yOffset: 0.26 });
    }
    torso.add(hoodRim, pocket);
  } else if (skin.id === 'ilya_king') {
    // Kiro: Crisp white collared dress shirt, black tie & twin suspenders cleanly outside belly
    const blackMat = makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42 }));
    const metalClipMat = makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 }));
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.35, 0.045), blackMat);
    tie.position.set(0, 0.14, 0.39);
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.055), blackMat);
    tieKnot.position.set(0, 0.34, 0.35);
    torso.add(tie, tieKnot);
    frontOverlays.push({ mesh: tie, zOffset: 0.022, yOffset: 0.14 });
    frontOverlays.push({ mesh: tieKnot, zOffset: 0.022, yOffset: 0.34 });
    for (const s of [-1, 1] as const) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(BASE_BELLY_R + 0.02, 0.026, 8, 28), blackMat);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(s * 0.145, 0, 0);
      strap.scale.set(1.03, 1.03, 0.94);
      bellyMesh.add(strap);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.052, 0.05), metalClipMat);
      clip.position.set(s * 0.145, -0.14, 0.38);
      torso.add(clip);
      frontOverlays.push({ mesh: clip, zOffset: 0.024, yOffset: -0.14 });
    }
  } else if (isKiwiChar) {
    // ALL Kiwi skins use contoured +0.015 outer clothing shells + matching athletic undershorts tucked strictly inside the mini-skirt
    const kiwiShortsColor =
      skin.id === 'svyatik_astro'
        ? skin.secondaryColor
        : new THREE.Color(skin.secondaryColor).multiplyScalar(0.62).getHex();
    const kiwiShortsMat = makeOverlayMat(
      new THREE.MeshStandardMaterial({ color: kiwiShortsColor, roughness: 0.62 }),
    );
    const baseBriefs = new THREE.Mesh(
      buildKiwiOverlayLathe(-0.185, -0.05, 0.009, false, false, true),
      kiwiShortsMat,
    );
    bellyMesh.add(baseBriefs);

    const addKiwiFlaredSkirt = (
      mat: THREE.Material,
      topY: number,
      bottomY: number,
      bottomTargetR: number,
    ) => {
      kiwiSkirtGroup = new THREE.Group();
      kiwiSkirtGroup.name = 'kiwiSkirt';
      const radialSegs = 60;
      const heightSegs = 8;
      const flareSpan = Math.max(0.055, bottomTargetR - 0.395);

      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let yi = 0; yi <= heightSegs; yi++) {
        const t = yi / heightSegs;
        const y = topY + (bottomY - topY) * t;
        for (let xi = 0; xi <= radialSegs; xi++) {
          const u = xi / radialSegs;
          const angle = u * Math.PI * 2;
          const basePt = evalKiwiSurfacePoint(y, angle, 0.016);
          const dirX = Math.sin(angle);
          const dirZ = Math.cos(angle);
          // Outward-only pleat waves (>= 0) so pleats NEVER dip into hips or undershorts
          const pleat = (0.012 * Math.sin(angle * 10) + 0.012) * Math.sin(t * Math.PI * 0.5);
          const flare = flareSpan * Math.pow(t, 0.82) + pleat;
          positions.push(basePt.x + dirX * flare, y, basePt.z + dirZ * flare);
          uvs.push(u, 1 - t);
        }
      }

      const stride = radialSegs + 1;
      for (let yi = 0; yi < heightSegs; yi++) {
        for (let xi = 0; xi < radialSegs; xi++) {
          const a = yi * stride + xi;
          const b = a + 1;
          const c = (yi + 1) * stride + xi;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const skirtGeo = new THREE.BufferGeometry();
      skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      skirtGeo.setIndex(indices);
      skirtGeo.computeVertexNormals();

      const skirtMesh = new THREE.Mesh(skirtGeo, mat);
      skirtMesh.castShadow = true;
      kiwiSkirtGroup.add(skirtMesh);
      bellyMesh.add(kiwiSkirtGroup);
    };

    if (skin.id === 'svyatik_astro') {
      // Base Kiwi: black cropped off-shoulder top (+0.018), bright-pink waist ribbon + bow, 20% shorter navy pleated mini-skirt
      const cropTopMesh = new THREE.Mesh(
        buildKiwiOverlayLathe(0.065, 0.355, 0.018, true, true),
        makeOverlayMat(primaryMat.clone()),
      );
      cropTopMesh.castShadow = true;
      bellyMesh.add(cropTopMesh);

      // Contoured off-shoulder neckline trim hugging the dual-lobe bust/clavicle curve cleanly
      const collarCurvePts: THREE.Vector3[] = [];
      for (let ci = 0; ci < 36; ci++) {
        const ang = (ci / 36) * Math.PI * 2;
        collarCurvePts.push(evalKiwiSurfacePoint(0.336, ang, 0.02));
      }
      const offShoulderTrim = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(collarCurvePts, true), 36, 0.02, 8, true),
        makeOverlayMat(primaryMat.clone()),
      );
      bellyMesh.add(offShoulderTrim);

      // Bright-pink waist ribbon belt (+0.022) + sleek contoured front bow
      const ribbonBeltMat = makeOverlayMat(accentMat.clone());
      const pinkBelt = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.072, -0.008, 0.022, true, true),
        ribbonBeltMat,
      );
      bellyMesh.add(pinkBelt);

      const bowAnchor = evalKiwiSurfacePoint(-0.04, 0, 0.028);
      const bowGroup = new THREE.Group();
      bowGroup.position.copy(bowAnchor);
      const bowKnot = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.018, 6, 10), ribbonBeltMat);
      bowKnot.rotation.z = Math.PI / 2;
      const bowLoopL = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.013, 8, 16), ribbonBeltMat);
      bowLoopL.position.set(-0.044, 0.006, 0);
      bowLoopL.scale.set(1.2, 0.78, 0.55);
      bowLoopL.rotation.z = 0.25;
      const bowLoopR = bowLoopL.clone();
      bowLoopR.position.x = 0.044;
      bowLoopR.rotation.z = -0.25;
      const bowTailL = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.068, 6, 8), ribbonBeltMat);
      bowTailL.position.set(-0.03, -0.052, 0.006);
      bowTailL.rotation.z = -0.34;
      const bowTailR = bowTailL.clone();
      bowTailR.position.x = 0.03;
      bowTailR.rotation.z = 0.34;
      bowGroup.add(bowKnot, bowLoopL, bowLoopR, bowTailL, bowTailR);
      bellyMesh.add(bowGroup);

      // Dark-blue pleated mini-skirt (20% shorter: -0.055 to -0.231, height 0.176 vs 0.220)
      const skirtMat = makeOverlayMat(
        new THREE.MeshStandardMaterial({
          color: skin.secondaryColor,
          roughness: 0.48,
          metalness: 0.05,
          side: THREE.DoubleSide,
        }),
      );
      addKiwiFlaredSkirt(skirtMat, -0.055, -0.231, 0.468);

      // Delicate silver star necklace resting outside cropped top collarbone
      const silverMat = makeOverlayMat(
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.85, roughness: 0.2 }),
      );
      const starAnchor = evalKiwiSurfacePoint(0.26, 0, 0.028);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), silverMat);
      star.position.copy(starAnchor);
      star.scale.set(1, 1, 0.32);
      bellyMesh.add(star);
    } else if (skin.id === 'svyatik_sunguardian') {
      // Sun Guardian: sculpted golden cuirass hugging Kiwi's slim hourglass silhouette (+0.018 clearance)
      const sunArmorMat = makeOverlayMat(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 0.28,
          metalness: 0.72,
          roughness: 0.22,
        }),
      );
      const cuirass = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.03, 0.375, 0.018, true, true),
        sunArmorMat,
      );
      cuirass.castShadow = true;
      const waistGirdle = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.088, -0.02, 0.023, true, true),
        makeOverlayMat(secondaryMat.clone()),
      );
      bellyMesh.add(cuirass, waistGirdle);

      const tassetMat = makeOverlayMat(
        new THREE.MeshStandardMaterial({
          color: skin.secondaryColor,
          metalness: 0.45,
          roughness: 0.35,
          side: THREE.DoubleSide,
        }),
      );
      addKiwiFlaredSkirt(tassetMat, -0.068, -0.23, 0.464);
    } else if (skin.id === 'svyatik_shaman') {
      const tunic = new THREE.Mesh(
        buildKiwiOverlayLathe(0.01, 0.37, 0.018, true, true),
        makeOverlayMat(primaryMat.clone()),
      );
      const tribalBelt = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.082, 0.005, 0.022, true, true),
        makeOverlayMat(accentMat.clone()),
      );
      bellyMesh.add(tunic, tribalBelt);
      addKiwiFlaredSkirt(
        makeOverlayMat(
          new THREE.MeshStandardMaterial({
            color: skin.secondaryColor,
            roughness: 0.55,
            side: THREE.DoubleSide,
          }),
        ),
        -0.062,
        -0.228,
        0.464,
      );
    } else if (skin.id === 'svyatik_pirate') {
      const corset = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.02, 0.37, 0.018, true, true),
        makeOverlayMat(primaryMat.clone()),
      );
      const goldBelt = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.09, -0.015, 0.022, true, true),
        makeOverlayMat(accentMat.clone()),
      );
      bellyMesh.add(corset, goldBelt);
      addKiwiFlaredSkirt(
        makeOverlayMat(
          new THREE.MeshStandardMaterial({
            color: skin.secondaryColor,
            roughness: 0.5,
            side: THREE.DoubleSide,
          }),
        ),
        -0.068,
        -0.232,
        0.466,
      );
    } else if (skin.id === 'svyatik_dj') {
      const jacket = new THREE.Mesh(
        buildKiwiOverlayLathe(0.04, 0.375, 0.018, true, true),
        makeOverlayMat(primaryMat.clone()),
      );
      const eqBelt = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.072, 0.0, 0.022, true, true),
        makeOverlayMat(accentMat.clone()),
      );
      bellyMesh.add(jacket, eqBelt);
      addKiwiFlaredSkirt(
        makeOverlayMat(
          new THREE.MeshStandardMaterial({
            color: skin.secondaryColor,
            roughness: 0.42,
            side: THREE.DoubleSide,
          }),
        ),
        -0.055,
        -0.223,
        0.464,
      );
    } else {
      // svyatik_alien & any future Kiwi skin: contoured bio-suit chestplate + glowing waist belt + shortened cyber-skirt (+0.018)
      const bioArmor = new THREE.Mesh(
        buildKiwiOverlayLathe(0.0, 0.38, 0.018, true, true),
        makeOverlayMat(secondaryMat.clone()),
      );
      const neonBelt = new THREE.Mesh(
        buildKiwiOverlayLathe(-0.075, -0.005, 0.022, true, true),
        makeOverlayMat(accentMat.clone()),
      );
      bellyMesh.add(bioArmor, neonBelt);
      addKiwiFlaredSkirt(
        makeOverlayMat(
          new THREE.MeshStandardMaterial({
            color: skin.secondaryColor,
            roughness: 0.35,
            metalness: 0.2,
            side: THREE.DoubleSide,
          }),
        ),
        -0.058,
        -0.224,
        0.462,
      );
    }
  }

  // Skin accessories + tracked shoulder pauldron anchors so armor moves smoothly with high weight
  const pauldronAnchors: Array<{ mesh: THREE.Object3D; side: -1 | 1 }> = [];
  addSkinAccessory(
    head,
    headCenterY,
    torso,
    bellyMesh,
    skin,
    accentMat,
    secondaryMat,
    primaryMat,
    hairMat,
    pauldronAnchors,
    frontOverlays,
    makeOverlayMat,
  );

  // Wearable Quest Cosmetics mount anchors (elevated clearance above hair/headphones)
  const cosmeticHatGroup = new THREE.Group();
  cosmeticHatGroup.name = 'cosmeticHatGroup';
  const hatLiftY = skin.accessory === 'headphones' ? 0.08 : 0.055;
  cosmeticHatGroup.position.set(0, headCenterY + hatLiftY, 0);
  head.add(cosmeticHatGroup);

  const cosmeticBackGroup = new THREE.Group();
  cosmeticBackGroup.name = 'cosmeticBackGroup';
  torso.add(cosmeticBackGroup);

  // ===== LEFT & RIGHT ARM PIVOTS (origin strictly outside torso sides) =====
  const armGeo = new THREE.CapsuleGeometry(isKiwi ? 0.098 : 0.115, 0.3, 6, 14);
  const cuffGeo = new THREE.TorusGeometry(isKiwi ? 0.104 : 0.122, 0.03, 8, 18);
  cuffGeo.rotateX(Math.PI / 2);
  const handGeo = new THREE.SphereGeometry(isKiwi ? 0.11 : 0.128, 14, 12);
  const thumbGeo = new THREE.SphereGeometry(isKiwi ? 0.044 : 0.05, 10, 8);
  const handMeshes: THREE.Mesh[] = [];
  const isShortSleeve = skin.id === 'yura_fat' || skin.id === 'yura_sport';

  const isOffShoulderKiwi = skin.id === 'svyatik_astro';

  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.name = side === -1 ? 'leftArm' : 'rightArm';
    pivot.position.set(side * (isKiwi ? 0.398 : 0.342), 0.255, 0);

    // Rounded shoulder cap strictly centered at pivot (0,0,0) and embedded ~28% into torso shoulder
    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(isKiwi ? 0.114 : 0.142, 16, 14),
      isOffShoulderKiwi ? skinMat : primaryMat,
    );
    shoulder.castShadow = true;

    if (isShortSleeve) {
      // Short sleeve tee upper arm + bare forearm
      const sleeveGeo = new THREE.CapsuleGeometry(0.122, 0.12, 6, 12);
      const sleeve = new THREE.Mesh(sleeveGeo, primaryMat);
      sleeve.position.y = -0.11;
      sleeve.castShadow = true;
      sleeve.add(makeOutlineShell(sleeveGeo, 1.06));
      const forearmGeo = new THREE.CapsuleGeometry(0.095, 0.2, 6, 12);
      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.y = -0.27;
      forearm.castShadow = true;
      pivot.add(sleeve, forearm);
    } else if (isOffShoulderKiwi) {
      const offCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.106, 0.026, 8, 16),
        makeOverlayMat(primaryMat.clone()),
      );
      offCuff.rotation.x = Math.PI / 2;
      offCuff.position.y = -0.085;
      const sleeveArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.096, 0.22, 6, 12), primaryMat);
      sleeveArm.position.y = -0.21;
      sleeveArm.castShadow = true;
      sleeveArm.add(makeOutlineShell(new THREE.CapsuleGeometry(0.096, 0.22, 6, 12), 1.055));
      const cuff = new THREE.Mesh(cuffGeo, accentMat);
      cuff.position.y = -0.35;
      pivot.add(offCuff, sleeveArm, cuff);
    } else {
      const arm = new THREE.Mesh(armGeo, primaryMat);
      arm.position.y = -0.2;
      arm.castShadow = true;
      arm.add(makeOutlineShell(armGeo, 1.06));

      const cuff = new THREE.Mesh(cuffGeo, secondaryMat);
      cuff.position.y = -0.35;
      pivot.add(arm, cuff);
    }

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.43;
    hand.scale.set(1.0, 1.08, 0.92);
    hand.add(makeOutlineShell(handGeo, 1.055));

    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(-side * (isKiwi ? 0.078 : 0.09), -0.41, 0.055);

    handMeshes.push(hand, thumb);
    pivot.add(shoulder, hand, thumb);
    torso.add(pivot);
    return pivot;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ===== LEFT & RIGHT LEG PIVOTS (origin at hip sockets) =====
  const isShorts = skin.id === 'yura_fat' || skin.id === 'yura_sport';
  const isSkirtKiwi = isKiwi;
  const legGeo = new THREE.CapsuleGeometry(0.145, 0.33, 6, 14);
  const shoeUpperGeo = new THREE.CapsuleGeometry(0.155, 0.14, 6, 14);
  shoeUpperGeo.rotateX(Math.PI / 2);
  const shoeSoleGeo = new THREE.CapsuleGeometry(0.165, 0.16, 6, 14);
  shoeSoleGeo.rotateX(Math.PI / 2);

  const defaultShoeMeshes: THREE.Mesh[] = [];
  const shoeCosmeticGroups: THREE.Group[] = [];

  const buildLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.name = side === -1 ? 'leftLeg' : 'rightLeg';
    const legYOff = isSkirtKiwi ? -0.24 : -0.07;
    pivot.position.set(side * (isKiwi ? 0.175 : 0.18), isSkirtKiwi ? 0.80 : 0.63, 0);

    // Rounded hip joint ball centered strictly at hip socket so ±45° leg swing never reveals gaps
    const hipCapMat = isSkirtKiwi ? skinMat : secondaryMat;
    const hipCap = new THREE.Mesh(
      new THREE.SphereGeometry(isKiwi ? 0.15 : 0.156, 18, 14),
      hipCapMat,
    );
    hipCap.position.y = isSkirtKiwi ? 0.015 : 0;
    hipCap.castShadow = true;

    if (isShorts) {
      const shortGeo = new THREE.CylinderGeometry(0.156, 0.165, 0.26, 14);
      const shortMesh = new THREE.Mesh(shortGeo, secondaryMat);
      shortMesh.position.y = -0.145;
      shortMesh.castShadow = true;
      const shinGeo = new THREE.CapsuleGeometry(0.11, 0.18, 6, 12);
      const shinMesh = new THREE.Mesh(shinGeo, skinMat);
      shinMesh.position.y = -0.34;
      shinMesh.castShadow = true;
      pivot.add(shortMesh, shinMesh);
    } else if (isSkirtKiwi) {
      // Full, shapely LatheGeometry leg (36 radial segments) re-centered on lifted hip pivot (y = 0.80)
      // so upper thigh dome (0.108 -> world 0.908) nests smoothly inside pelvis/skirt without gaps
      const legProfilePts = [
        new THREE.Vector2(0.082, -0.45),
        new THREE.Vector2(0.088, -0.41),
        new THREE.Vector2(0.102, -0.325),
        new THREE.Vector2(0.105, -0.265),
        new THREE.Vector2(0.11, -0.195),
        new THREE.Vector2(0.148, -0.115),
        new THREE.Vector2(0.182, -0.045),
        new THREE.Vector2(0.19, 0.005),
        new THREE.Vector2(0.165, 0.055),
        new THREE.Vector2(0.112, 0.092),
        new THREE.Vector2(0.01, 0.108),
      ];
      const legSplinePts = new THREE.SplineCurve(legProfilePts).getPoints(32);
      legSplinePts[0].set(0.082, -0.45);
      legSplinePts[legSplinePts.length - 1].set(0.01, 0.108);
      const legRadialSegs = 36;
      const bareLegGeo = new THREE.LatheGeometry(legSplinePts, legRadialSegs, Math.PI, Math.PI * 2);
      bareLegGeo.computeVertexNormals();
      weldLatheSeamNormals(bareLegGeo, legRadialSegs, legSplinePts.length);

      const bareLeg = new THREE.Mesh(bareLegGeo, skinMat);
      bareLeg.castShadow = true;

      const sockMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
      const shortSock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.104, 0.08, 20),
        sockMat,
      );
      shortSock.position.y = -0.215 + legYOff;
      shortSock.castShadow = true;

      const sockCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.091, 0.011, 8, 20),
        sockMat,
      );
      sockCuff.rotation.x = Math.PI / 2;
      sockCuff.position.y = -0.175 + legYOff;

      pivot.add(bareLeg, shortSock, sockCuff);
    } else {
      const leg = new THREE.Mesh(legGeo, secondaryMat);
      leg.position.y = -0.245;
      leg.castShadow = true;
      leg.add(makeOutlineShell(legGeo, 1.06));
      pivot.add(leg);
    }

    const shoeMat =
      skin.id === 'yura_fat'
        ? makeMat(0x475569, 0.45, 0.1)
        : skin.id === 'ilya_king'
          ? makeMat(0x1c1917, 0.28, 0.2)
          : skin.id === 'svyatik_astro'
            ? makeMat(0x1e293b, 0.38, 0.12)
            : accentMat;
    const shoeTrimMat = new THREE.MeshStandardMaterial({
      color: skin.id === 'ilya_king' ? 0x52525b : 0xf8fafc,
      roughness: 0.35,
    });
    const bootUpper = new THREE.Mesh(shoeUpperGeo, shoeMat);
    bootUpper.position.set(0, -0.375 + legYOff, 0.06);
    bootUpper.scale.set(1.0, 0.85, 1.05);
    bootUpper.castShadow = true;

    // Stylish sneaker toe cap, ankle collar & sporty side stripe
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10), shoeTrimMat);
    toeCap.position.set(0, -0.39 + legYOff, 0.16);
    toeCap.scale.set(1.04, 0.66, 0.88);
    const anklePad = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.028, 8, 18),
      skin.id === 'svyatik_astro' ? makeOverlayMat(accentMat.clone()) : shoeTrimMat,
    );
    anklePad.rotation.x = Math.PI / 2;
    anklePad.position.set(0, -0.31 + legYOff, 0.02);
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.322, 0.042, 0.16), shoeTrimMat);
    sideStripe.position.set(0, -0.385 + legYOff, 0.05);

    const bootSole = new THREE.Mesh(
      shoeSoleGeo,
      new THREE.MeshStandardMaterial({
        color: skin.id === 'ilya_king' ? 0x292524 : 0xf8fafc,
        roughness: 0.4,
      }),
    );
    bootSole.position.set(0, -0.458 + legYOff, 0.06);
    bootSole.scale.set(1.04, 0.48, 1.1);
    bootSole.castShadow = true;

    defaultShoeMeshes.push(bootUpper, toeCap, anklePad, sideStripe, bootSole);

    const shoeCosmetic = new THREE.Group();
    shoeCosmetic.name = side === -1 ? 'cosmeticShoeLeft' : 'cosmeticShoeRight';
    shoeCosmetic.position.y = legYOff;
    shoeCosmeticGroups.push(shoeCosmetic);

    pivot.add(hipCap, bootUpper, toeCap, anklePad, sideStripe, bootSole, shoeCosmetic);
    spinGroup.add(pivot);
    return pivot;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Power-up / Sahurnya passive shield bubble
  const shieldGeo = new THREE.SphereGeometry(1.32, 24, 18);
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 1.08;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Heavy Gravity purple glowing aura around fighter
  const gravityAuraMesh = new THREE.Group();
  const auraShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
  );
  auraShell.position.y = 1.05;
  const auraRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.055, 8, 28),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
  );
  auraRing1.rotation.x = Math.PI / 2;
  auraRing1.position.y = 0.22;
  const auraRing2 = auraRing1.clone();
  auraRing2.position.y = 1.15;
  auraRing2.scale.setScalar(1.12);
  gravityAuraMesh.add(auraShell, auraRing1, auraRing2);
  gravityAuraMesh.visible = false;
  root.add(gravityAuraMesh);

  // Green toxic poison aura (active from x2 veggie poison combo)
  const poisonAuraMesh = new THREE.Group();
  const poisonShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 18, 12),
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  poisonShell.position.y = 1.05;
  const poisonRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.06, 8, 28),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  poisonRing1.rotation.x = Math.PI / 2;
  poisonRing1.position.y = 0.25;
  const poisonRing2 = poisonRing1.clone();
  poisonRing2.position.y = 1.35;
  poisonRing2.scale.setScalar(0.86);
  poisonAuraMesh.add(poisonShell, poisonRing1, poisonRing2);
  poisonAuraMesh.visible = false;
  root.add(poisonAuraMesh);

  // Carried classic metallic sphere bomb overhead/front indicator for Boss Counterattack
  const carryBombMesh = buildClassicSphereBombCore(0.68);
  carryBombMesh.position.set(0, 2.4, 0.28);
  carryBombMesh.visible = false;
  root.add(carryBombMesh);

  // Active Skin Ability 3D FX Group (handles golden dome, titan plates, darklord magnet rings, flash halo, sun beams)
  const abilityFxGroup = new THREE.Group();
  root.add(abilityFxGroup);

  const fxGodHalo = new THREE.Group();
  const fxGodShield = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 22, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  fxGodShield.position.y = 1.08;
  const fxGodRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.08, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, depthWrite: false }),
  );
  fxGodRing.rotation.x = Math.PI / 2;
  fxGodRing.position.y = 1.1;
  const fxGodCrownRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.05, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  fxGodCrownRing.rotation.x = Math.PI / 2;
  fxGodCrownRing.position.y = 2.15;
  const fxGodAuraRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.8, 0.09, 10, 44),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  fxGodAuraRing.rotation.x = Math.PI / 2;
  fxGodAuraRing.position.y = 0.42;
  fxGodHalo.add(fxGodShield, fxGodRing, fxGodCrownRing, fxGodAuraRing);
  fxGodHalo.visible = false;
  abilityFxGroup.add(fxGodHalo);

  const fxMagnetAura = new THREE.Group();
  const fxMagShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  fxMagShell.position.y = 1.05;
  const fxMagRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.3, 0.06, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  fxMagRing1.rotation.x = Math.PI / 2;
  fxMagRing1.position.y = 0.4;
  const fxMagRing2 = fxMagRing1.clone();
  fxMagRing2.position.y = 1.5;
  fxMagRing2.scale.setScalar(0.92);
  fxMagnetAura.add(fxMagShell, fxMagRing1, fxMagRing2);
  fxMagnetAura.visible = false;
  abilityFxGroup.add(fxMagnetAura);

  const fxTitanArmor = new THREE.Group();
  const fxTitanShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.28, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.3,
      metalness: 0.85,
      roughness: 0.2,
      depthWrite: false,
    }),
  );
  fxTitanShell.position.y = 1.08;
  const fxTitanBand = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.07, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  fxTitanBand.rotation.x = Math.PI / 2;
  fxTitanBand.position.y = 1.05;
  fxTitanArmor.add(fxTitanShell, fxTitanBand);
  fxTitanArmor.visible = false;
  abilityFxGroup.add(fxTitanArmor);

  const fxGolemDome = new THREE.Group();
  const fxDomeSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 22, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      metalness: 0.4,
      depthWrite: false,
    }),
  );
  fxDomeSphere.position.y = 1.1;
  const fxDomeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.075, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  fxDomeRing.rotation.x = Math.PI / 2;
  fxDomeRing.position.y = 0.25;
  fxGolemDome.add(fxDomeSphere, fxDomeRing);
  fxGolemDome.visible = false;
  abilityFxGroup.add(fxGolemDome);

  const fxSunBeams = new THREE.Group();
  const beamGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 4.4, 8), beamGlowMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(Math.cos(ang) * 2.4, 0.95, Math.sin(ang) * 2.4);
    beam.rotation.y = -ang;
    fxSunBeams.add(beam);
  }
  const fxSunHalo = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.08, 8, 42),
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  fxSunHalo.rotation.x = Math.PI / 2;
  fxSunHalo.position.y = 0.45;
  fxSunBeams.add(fxSunHalo);
  fxSunBeams.visible = false;
  abilityFxGroup.add(fxSunBeams);

  const fxFeastGlow = new THREE.Group();
  const fxFeastRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.065, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88, depthWrite: false }),
  );
  fxFeastRing.rotation.x = Math.PI / 2;
  fxFeastRing.position.y = 0.65;
  const fxFeastBarrierSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 22, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.68,
      transparent: true,
      opacity: 0.24,
      roughness: 0.14,
      metalness: 0.35,
      depthWrite: false,
    }),
  );
  fxFeastBarrierSphere.position.y = 1.08;
  const fxFeastBarrierRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.075, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  fxFeastBarrierRing.rotation.x = Math.PI / 2;
  fxFeastBarrierRing.position.y = 0.25;
  fxFeastGlow.add(fxFeastRing, fxFeastBarrierSphere, fxFeastBarrierRing);
  fxFeastGlow.visible = false;
  abilityFxGroup.add(fxFeastGlow);

  let gaitPhase = 0;
  let currentBelly = 1;
  let currentLimb = 1;
  let activeEmote: EmoteAnimId | null = null;
  let emoteElapsed = 0;
  let emoteDuration = 1.6;
  let endAnimShowcase: EndShowcaseAnimId | null = null;
  let endAnimElapsed = 0;

  let baseExpr: FacialExpression = 'idle';
  let timedExpr: FacialExpression | null = null;
  let timedExprTimer = 0;
  let chatReactionTimer = 0;
  let blinkPhase = 2.6;

  const setExpression = (expr: FacialExpression, durationSec?: number) => {
    if (durationSec !== undefined && durationSec > 0) {
      timedExpr = expr;
      timedExprTimer = durationSec;
    } else {
      baseExpr = expr;
    }
  };

  const triggerChatReaction = (durationSec = 0.35) => {
    chatReactionTimer = Math.max(chatReactionTimer, durationSec);
    setExpression('chat_shock', durationSec);
  };

  const applyFacialPose = (expr: FacialExpression, dt: number) => {
    blinkPhase -= dt;
    if (blinkPhase <= -0.13) {
      blinkPhase = 3.1 + (charId.length % 3) * 0.35;
    }
    const blinking = blinkPhase <= 0 && expr !== 'eat' && expr !== 'hurt' && expr !== 'chat_shock';

    for (const lid of eyeLids) {
      if (blinking) {
        lid.visible = true;
        lid.rotation.x = 0.06;
      } else {
        lid.visible = false;
      }
    }

    const useHappyEyes = expr === 'eat';
    const useHurtEyes = expr === 'hurt';
    happyEyeGroup.visible = useHappyEyes;
    hurtEyeGroup.visible = useHurtEyes;
    for (const eg of eyeGroups) {
      eg.visible = !useHappyEyes && !useHurtEyes;
      if (expr === 'chat_shock') {
        eg.scale.set(faceProfile.eyeScaleX * 1.24, faceProfile.eyeScaleY * 1.32, 1);
      } else if (expr === 'jump') {
        eg.scale.set(faceProfile.eyeScaleX * 1.08, faceProfile.eyeScaleY * 1.16, 1);
      } else if (expr === 'sprint') {
        eg.scale.set(faceProfile.eyeScaleX * 1.04, faceProfile.eyeScaleY * 0.82, 1);
      } else {
        eg.scale.set(faceProfile.eyeScaleX, faceProfile.eyeScaleY, 1);
      }
    }

    mouthBase.visible = expr === 'idle';
    mouthEatHappy.visible = expr === 'eat' || expr === 'podium_win';
    mouthOpenO.visible = expr === 'jump' || expr === 'chat_shock';
    if (expr === 'chat_shock') {
      mouthOpenO.scale.set(1.14, 1.48, 0.5);
    } else {
      mouthOpenO.scale.set(0.88, 1.15, 0.5);
    }
    mouthClench.visible = expr === 'sprint';
    mouthSadFrown.visible = expr === 'hurt' || expr === 'podium_lose';

    if (expr === 'chat_shock') {
      leftBrow.position.y = headCenterY + faceProfile.browY + 0.044;
      rightBrow.position.y = headCenterY + faceProfile.browY + faceProfile.asymRightY + 0.044;
      leftBrow.rotation.z = Math.PI / 2 - 0.16;
      rightBrow.rotation.z = Math.PI / 2 + 0.16;
    } else if (expr === 'sprint' || expr === 'hurt') {
      leftBrow.position.y = headCenterY + faceProfile.browY - 0.022;
      rightBrow.position.y = headCenterY + faceProfile.browY - 0.022;
      leftBrow.rotation.z = Math.PI / 2 + 0.34;
      rightBrow.rotation.z = Math.PI / 2 - 0.34;
    } else if (expr === 'jump' || expr === 'eat' || expr === 'podium_win') {
      leftBrow.position.y = headCenterY + faceProfile.browY + 0.026;
      rightBrow.position.y = headCenterY + faceProfile.browY + faceProfile.asymRightY + 0.026;
      leftBrow.rotation.z = Math.PI / 2 + faceProfile.browBaseRot * 0.4;
      rightBrow.rotation.z = Math.PI / 2 - faceProfile.asymRightRot * 0.4;
    } else if (expr === 'podium_lose') {
      leftBrow.position.y = headCenterY + faceProfile.browY - 0.012;
      rightBrow.position.y = headCenterY + faceProfile.browY - 0.012;
      leftBrow.rotation.z = Math.PI / 2 - 0.24;
      rightBrow.rotation.z = Math.PI / 2 + 0.24;
    } else {
      leftBrow.position.y = headCenterY + faceProfile.browY;
      rightBrow.position.y = headCenterY + faceProfile.browY + faceProfile.asymRightY;
      leftBrow.rotation.z = Math.PI / 2 + faceProfile.browBaseRot;
      rightBrow.rotation.z = Math.PI / 2 - faceProfile.asymRightRot;
    }
  };

  const applyWeight = (weight: number) => {
    const stats = computePlayerStats(weight);
    const visualWeight = Math.min(400, Math.max(40, weight));

    if (isKiwiChar) {
      // Kiwi stays slim and hourglass-shaped up to 60 kg (lobby / preview / match start),
      // expanding dynamically in waist & belly only as weight increases above 60 kg in match.
      const gainNorm = Math.max(0, (visualWeight - 60) / 100);
      const kiwiScaleX = 1.0 + gainNorm * 0.62;
      const kiwiScaleY = 1.0 + Math.min(0.16, gainNorm * 0.05);
      const kiwiScaleZ = 1.0 + gainNorm * 0.74;
      currentBelly = 0.86 + gainNorm * 0.62;
      currentLimb = 0.9 + Math.min(1.75, gainNorm * 0.36);

      bellyMesh.scale.set(kiwiScaleX, kiwiScaleY, kiwiScaleZ);
      bellyMesh.position.z = 0.02 + gainNorm * 0.14;

      leftCheek.scale.set(
        (0.84 + gainNorm * 0.36) * 1.1,
        (0.84 + gainNorm * 0.36) * 0.85,
        (0.84 + gainNorm * 0.36) * 0.75,
      );
      rightCheek.scale.copy(leftCheek.scale);

      const shoulderTorsoX = 0.324 * kiwiScaleX;
      const shoulderRadius = 0.114 * currentLimb;
      const armX = shoulderTorsoX + shoulderRadius * 0.72;
      leftArm.position.x = -armX;
      rightArm.position.x = armX;
      leftArm.scale.set(currentLimb, 1, currentLimb);
      rightArm.scale.set(currentLimb, 1, currentLimb);

      const pauldronScale = Math.min(1.5, 0.86 + gainNorm * 0.18);
      for (const anchor of pauldronAnchors) {
        anchor.mesh.position.x = anchor.side * (armX - 0.028 * currentLimb);
        anchor.mesh.scale.setScalar(pauldronScale);
      }

      leftLeg.scale.set(currentLimb, 1, currentLimb);
      rightLeg.scale.set(currentLimb, 1, currentLimb);
      leftLeg.position.x = -(0.175 + Math.max(0, currentLimb - 0.9) * 0.19);
      rightLeg.position.x = 0.175 + Math.max(0, currentLimb - 0.9) * 0.19;

      shadowDisc.scale.setScalar(0.76 + gainNorm * 0.42);
      const bellyBackZ = bellyMesh.position.z - 0.255 * kiwiScaleZ;
      cosmeticBackGroup.position.z = Math.min(0, bellyBackZ + 0.26);
      return;
    }

    currentBelly = stats.bellyScale;
    currentLimb = stats.limbScale;

    bellyMesh.scale.set(currentBelly * 0.98, 1.06, currentBelly * 1.04);
    bellyMesh.position.z = 0.02 + (currentBelly - 0.85) * 0.14;

    // Smooth hip cap matches belly width so thigh pivots remain flush at any mass
    pelvisMesh.scale.set(Math.max(1, currentBelly * 0.96), 1, Math.max(1, currentBelly * 0.98));
    pelvisMesh.position.z = bellyMesh.position.z * 0.72;

    const beltSliceRatio = 0.97;
    const bellyWidthRatio = 0.98;
    const bellyDepthRatio = 1.04;
    beltMesh.scale.set(
      currentBelly * bellyWidthRatio * beltSliceRatio,
      1.0,
      currentBelly * bellyDepthRatio * beltSliceRatio,
    );
    beltMesh.position.z = bellyMesh.position.z;
    const beltFrontZ = bellyMesh.position.z + 0.355 * currentBelly * bellyDepthRatio * beltSliceRatio;
    buckleFrame.position.z = beltFrontZ + 0.022;
    buckleInner.position.z = buckleFrame.position.z + 0.008;

    // Keep all chest clothing/armor overlays strictly outside curved front belly & chest surface (+zOffset)
    const bellyRadiusY = BASE_BELLY_R * 1.06;
    const bellyRadiusZ = BASE_BELLY_R * currentBelly * bellyDepthRatio;
    for (const fo of frontOverlays) {
      const dy = (fo.yOffset ?? 0.15) - 0.02;
      const slice = Math.sqrt(Math.max(0.22, 1 - Math.min(0.84, (dy * dy) / (bellyRadiusY * bellyRadiusY))));
      fo.mesh.position.z = bellyMesh.position.z + bellyRadiusZ * slice + fo.zOffset;
    }

    leftCheek.scale.set(stats.cheekScale * 1.1, stats.cheekScale * 0.85, stats.cheekScale * 0.75);
    rightCheek.scale.set(stats.cheekScale * 1.1, stats.cheekScale * 0.85, stats.cheekScale * 0.75);

    // Embed shoulder ball ~28% into torso shoulder slice so arms attach cleanly at any weight (60..300+ kg)
    const torsoShoulderSlice = 0.798;
    const torsoShoulderRadius = BASE_BELLY_R * bellyWidthRatio * currentBelly * torsoShoulderSlice;
    const shoulderRadius = 0.142 * currentLimb;
    const armX = torsoShoulderRadius + shoulderRadius * 0.72;
    leftArm.position.x = -armX;
    rightArm.position.x = armX;
    leftArm.scale.set(currentLimb, 1, currentLimb);
    rightArm.scale.set(currentLimb, 1, currentLimb);

    const pauldronScale = Math.min(1.5, 0.95 + (currentBelly - 0.8) * 0.16);
    for (const anchor of pauldronAnchors) {
      anchor.mesh.position.x = anchor.side * (armX - 0.03 * currentLimb);
      anchor.mesh.scale.setScalar(pauldronScale);
    }

    leftLeg.scale.set(currentLimb, 1, currentLimb);
    rightLeg.scale.set(currentLimb, 1, currentLimb);
    leftLeg.position.x = -(0.18 + (currentLimb - 0.9) * 0.12);
    rightLeg.position.x = 0.18 + (currentLimb - 0.9) * 0.12;

    shadowDisc.scale.setScalar(0.84 + (currentBelly - 0.8) * 0.42);
    const bellyBackZ = bellyMesh.position.z - bellyRadiusZ;
    cosmeticBackGroup.position.z = Math.min(0, bellyBackZ + 0.38);
  };

  const playEmote = (id: EmoteAnimId, durationSec?: number) => {
    activeEmote = id;
    emoteElapsed = 0;
    spinGroup.rotation.set(0, 0, 0);
    bodyPivot.rotation.set(0, 0, 0);
    const defaultDur: Record<EmoteAnimId, number> = {
      wave: 1.8,
      flip: 1.0,
      breakdance: 2.6,
      breakbeat: 4.0,
      moonwalk: 4.2,
      robot: 4.0,
      victory_flex: 4.5,
    };
    emoteDuration = durationSec ?? defaultDur[id] ?? 1.8;
  };

  const isPlayingEmote = () => activeEmote !== null;

  const setEndAnimShowcase = (animId: EndShowcaseAnimId | null) => {
    endAnimShowcase = animId;
    endAnimElapsed = 0;
    tearGroup.visible = animId === 'crying_floor';
    spinGroup.rotation.set(0, 0, 0);
    if (!animId) {
      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);
      torso.position.y = BASE_TORSO_Y;
      torso.rotation.set(0, 0, 0);
      head.rotation.set(0, 0, 0);
      leftArm.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
    }
  };

  const animate = (
    state: 'idle' | 'run' | 'jump' | 'hurt' | 'victory' | 'fall',
    dt: number,
    time: number,
    moveSpeedRatio: number,
  ) => {
    if (timedExprTimer > 0) {
      timedExprTimer = Math.max(0, timedExprTimer - dt);
      if (timedExprTimer <= 0) timedExpr = null;
    }

    let effectiveExpr: FacialExpression = baseExpr;
    if (timedExpr === 'chat_shock') {
      effectiveExpr = 'chat_shock';
    } else if (endAnimShowcase) {
      effectiveExpr = endAnimShowcase.startsWith('victory_') ? 'podium_win' : 'podium_lose';
    } else if (timedExpr) {
      effectiveExpr = timedExpr;
    } else if (state === 'hurt') {
      effectiveExpr = 'hurt';
    } else if (state === 'jump') {
      effectiveExpr = 'jump';
    } else if (state === 'victory') {
      effectiveExpr = 'podium_win';
    } else if (activeEmote === 'flip' || activeEmote === 'victory_flex') {
      effectiveExpr = 'podium_win';
    }
    applyFacialPose(effectiveExpr, dt);

    // Smoothly return squash/stretch to neutral
    bodyPivot.scale.x = THREE.MathUtils.damp(bodyPivot.scale.x, 1, 10, dt);
    bodyPivot.scale.y = THREE.MathUtils.damp(bodyPivot.scale.y, 1, 10, dt);
    bodyPivot.scale.z = THREE.MathUtils.damp(bodyPivot.scale.z, 1, 10, dt);

    if (shieldMesh.visible) {
      shieldMesh.rotation.y += dt * 1.8;
    }
    if (gravityAuraMesh.visible) {
      gravityAuraMesh.rotation.y -= dt * 2.6;
      const pulse = 1 + Math.sin(time * 8) * 0.05;
      gravityAuraMesh.scale.set(pulse, 1, pulse);
    }
    if (poisonAuraMesh.visible) {
      poisonAuraMesh.rotation.y += dt * 3.1;
      const pPulse = 1 + Math.sin(time * 9.5) * 0.06;
      poisonAuraMesh.scale.set(pPulse, 1, pPulse);
    }
    if (carryBombMesh.visible) {
      carryBombMesh.rotation.y += dt * 4.2;
      carryBombMesh.position.y = 2.4 + Math.sin(time * 9) * 0.08;
      animateClassicBombFx(carryBombMesh, time);
    }
    if (kiwiHairBackPivot) {
      kiwiHairBackPivot.rotation.x = Math.max(-0.35, -head.rotation.x * 0.45);
    }
    if (kiwiPigtailL && kiwiPigtailR) {
      const swayAmt = state === 'run' ? 0.18 + moveSpeedRatio * 0.14 : state === 'jump' ? 0.22 : 0.06;
      const swayFreq = state === 'run' ? gaitPhase : time * 2.4;
      const swingZ = Math.sin(swayFreq) * swayAmt;
      const swingX = state === 'run' ? 0.16 + Math.cos(swayFreq) * 0.12 : state === 'jump' ? -0.25 : 0.04;
      kiwiPigtailL.rotation.set(swingX, 0, swingZ);
      kiwiPigtailR.rotation.set(swingX, 0, -swingZ);
    }
    if (fxGodHalo.visible) {
      fxGodHalo.rotation.y += dt * 3.8;
      const s = 1 + Math.sin(time * 9) * 0.06;
      fxGodHalo.scale.setScalar(s);
    }
    if (fxMagnetAura.visible) {
      fxMagnetAura.rotation.y -= dt * 4.5;
      fxMagRing1.position.y = 0.4 + Math.abs(Math.sin(time * 6)) * 1.1;
    }
    if (fxTitanArmor.visible) {
      fxTitanBand.rotation.z += dt * 3.2;
    }
    if (fxGolemDome.visible) {
      fxGolemDome.rotation.y += dt * 2.4;
      const gp = 1 + Math.sin(time * 8) * 0.04;
      fxGolemDome.scale.setScalar(gp);
    }
    if (fxSunBeams.visible) {
      fxSunBeams.rotation.y += dt * 2.6;
    }
    if (fxFeastGlow.visible) {
      fxFeastGlow.rotation.y += dt * 2.2;
      fxFeastRing.position.y = 0.4 + ((time * 1.2) % 1) * 1.4;
      fxFeastRing.scale.setScalar(1 + Math.sin(time * 8) * 0.08);
      const barrierPulse = 1 + Math.sin(time * 7) * 0.035;
      fxFeastBarrierSphere.scale.setScalar(barrierPulse);
    }
    if (propellerSpinObj) {
      propellerSpinObj.rotation.y += dt * 11;
    }
    if (jetpackFlames.length > 0) {
      const fPulse = 0.84 + Math.abs(Math.sin(time * 22)) * 0.36;
      for (const fl of jetpackFlames) {
        fl.scale.set(1, fPulse, 1);
      }
    }

    const applyPose = () => {
    if (activeEmote) {
      emoteElapsed += dt;
      if (emoteElapsed >= emoteDuration) {
        activeEmote = null;
        spinGroup.rotation.set(0, 0, 0);
        bodyPivot.position.set(0, 0, 0);
        bodyPivot.rotation.set(0, 0, 0);
      } else if (activeEmote === 'wave') {
        spinGroup.rotation.set(0, 0, 0);
        bodyPivot.position.set(0, 0, 0);
        bodyPivot.rotation.set(0, 0, 0);
        torso.position.y = BASE_TORSO_Y + Math.abs(Math.sin(emoteElapsed * 5.5)) * 0.06;
        torso.rotation.x = 0;
        torso.rotation.z = -0.06;
        rightArm.rotation.z = 2.45 + Math.sin(emoteElapsed * 15) * 0.42;
        rightArm.rotation.x = -0.32;
        leftArm.rotation.z = -0.25;
        leftArm.rotation.x = 0.05;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        leftLeg.rotation.z = 0;
        rightLeg.rotation.z = 0;
        head.rotation.z = 0.14;
        head.rotation.y = Math.sin(emoteElapsed * 4.5) * 0.14;
        head.rotation.x = -0.04;
        return;
      } else if (activeEmote === 'flip') {
        // Clean 3-phase forward somersault: 0..0.15 crouch -> 0.15..0.85 pure X flip -> 0.85..1.0 upright landing
        const t = Math.min(1, emoteElapsed / emoteDuration);
        spinGroup.rotation.set(0, 0, 0);
        if (t < 0.15) {
          const p = t / 0.15;
          const ease = p * p;
          bodyPivot.position.set(0, -0.12 * ease, 0);
          bodyPivot.rotation.set(0, 0, 0);
          torso.position.y = BASE_TORSO_Y;
          torso.rotation.set(0.22 * ease, 0, 0);
          leftLeg.rotation.set(-0.52 * ease, 0, 0);
          rightLeg.rotation.set(-0.52 * ease, 0, 0);
          leftArm.rotation.set(0.35 * ease, 0, -0.25);
          rightArm.rotation.set(0.35 * ease, 0, 0.25);
          head.rotation.set(-0.15 * ease, 0, 0);
        } else if (t < 0.85) {
          const raw = (t - 0.15) / 0.7;
          const smoothFlip = raw * raw * (3 - 2 * raw);
          const tuck = Math.sin(raw * Math.PI);
          bodyPivot.position.set(0, Math.sin(raw * Math.PI) * 1.75, 0);
          bodyPivot.rotation.set(smoothFlip * Math.PI * 2, 0, 0);
          torso.position.y = BASE_TORSO_Y;
          torso.rotation.set(0.24 * tuck, 0, 0);
          leftLeg.rotation.set(-1.15 * tuck, 0, 0);
          rightLeg.rotation.set(-1.15 * tuck, 0, 0);
          leftArm.rotation.set(-1.2 * tuck, 0, -0.32);
          rightArm.rotation.set(-1.2 * tuck, 0, 0.32);
          head.rotation.set(0.3 * tuck, 0, 0);
        } else {
          const p = (t - 0.85) / 0.15;
          const absorb = Math.sin(p * Math.PI);
          bodyPivot.position.set(0, -0.1 * absorb, 0);
          bodyPivot.rotation.set(0, 0, 0);
          torso.position.y = BASE_TORSO_Y;
          torso.rotation.set(0.14 * absorb, 0, 0);
          leftLeg.rotation.set(-0.4 * absorb, 0, 0);
          rightLeg.rotation.set(-0.4 * absorb, 0, 0);
          leftArm.rotation.set(-0.25 * absorb, 0, -0.35);
          rightArm.rotation.set(-0.25 * absorb, 0, 0.35);
          head.rotation.set(-0.08 * absorb, 0, 0);
        }
        return;
      } else if (activeEmote === 'breakdance') {
        // Inverted headspin: tilt upside-down (bodyPivot.rotation.z = PI), spin spinGroup.rotation.y smoothly
        const t = Math.min(1, emoteElapsed / emoteDuration);
        const tiltInEnd = 0.14;
        const spinEnd = 0.86;
        let tiltBlend = 1;
        let spinProgress = 1;
        if (t < tiltInEnd) {
          const p = t / tiltInEnd;
          tiltBlend = p * p * (3 - 2 * p);
          spinProgress = 0;
        } else if (t > spinEnd) {
          const p = (1 - t) / (1 - spinEnd);
          tiltBlend = p * p * (3 - 2 * p);
          spinProgress = 1;
        } else {
          spinProgress = (t - tiltInEnd) / (spinEnd - tiltInEnd);
        }
        bodyPivot.position.set(0, 1.66 * tiltBlend, 0);
        bodyPivot.rotation.set(0, 0, Math.PI * tiltBlend);
        spinGroup.rotation.set(0, spinProgress * Math.PI * 8, 0);
        torso.position.y = BASE_TORSO_Y;
        torso.rotation.set(0, 0, 0);
        leftArm.rotation.set(0, 0, -0.98 * tiltBlend);
        rightArm.rotation.set(0, 0, 0.98 * tiltBlend);
        const legKick = Math.sin(emoteElapsed * 10.5) * 0.32 * tiltBlend;
        leftLeg.rotation.set(legKick, 0, -0.74 * tiltBlend);
        rightLeg.rotation.set(-legKick, 0, 0.74 * tiltBlend);
        head.rotation.set(0, 0, 0);
        return;
      } else if (activeEmote === 'breakbeat') {
        // Punchy funk street groove with bounce, shoulder pops, and stomp
        const beat = emoteElapsed * 8.5;
        spinGroup.rotation.set(0, 0, 0);
        bodyPivot.position.set(Math.sin(beat * 0.5) * 0.18, Math.abs(Math.sin(beat)) * 0.16, 0);
        bodyPivot.rotation.set(0, Math.sin(beat * 0.5) * 0.45, 0);
        torso.position.y = 0.92 + Math.abs(Math.cos(beat)) * 0.08;
        torso.rotation.set(0.14, Math.sin(beat) * 0.28, Math.cos(beat) * 0.14);
        leftArm.rotation.set(-0.9 + Math.sin(beat * 2) * 0.65, 0, -0.85 - Math.cos(beat) * 0.4);
        rightArm.rotation.set(-0.9 - Math.sin(beat * 2) * 0.65, 0, 0.85 + Math.cos(beat) * 0.4);
        leftLeg.rotation.set(Math.sin(beat) * 0.55, 0, -0.18);
        rightLeg.rotation.set(-Math.sin(beat) * 0.55, 0, 0.18);
        head.rotation.set(Math.sin(beat * 2) * 0.14, -Math.sin(beat * 0.5) * 0.25, 0);
        return;
      } else if (activeEmote === 'moonwalk') {
        // Silky backward glide with alternating heel-toe slide & cool lean
        const glide = emoteElapsed * 5.6;
        const slideCycle = Math.sin(glide);
        spinGroup.rotation.set(0, 0, 0);
        bodyPivot.position.set(0, Math.abs(Math.cos(glide)) * 0.05, Math.sin(emoteElapsed * 1.5) * 0.35);
        bodyPivot.rotation.set(0, Math.sin(emoteElapsed * 1.5) * 0.32, 0);
        torso.position.y = BASE_TORSO_Y;
        torso.rotation.set(-0.14, Math.sin(glide) * 0.16, 0.06);
        leftArm.rotation.set(0.42 * slideCycle, 0, -0.45);
        rightArm.rotation.set(-0.42 * slideCycle, 0, 0.45);
        leftLeg.rotation.set(0.55 * Math.max(0, slideCycle) - 0.35 * Math.max(0, -slideCycle), 0, 0);
        rightLeg.rotation.set(0.55 * Math.max(0, -slideCycle) - 0.35 * Math.max(0, slideCycle), 0, 0);
        head.rotation.set(0.12, Math.sin(glide * 0.5) * 0.18, -0.08);
        return;
      } else if (activeEmote === 'robot') {
        // Quantized robotic mechanical isolations
        const q = Math.floor(emoteElapsed * 4.5) / 4.5;
        const stepIdx = Math.floor(emoteElapsed * 4.5) % 4;
        spinGroup.rotation.set(0, 0, 0);
        bodyPivot.position.set(0, 0, 0);
        bodyPivot.rotation.set(0, (stepIdx === 1 ? 0.3 : stepIdx === 3 ? -0.3 : 0), 0);
        torso.position.y = BASE_TORSO_Y;
        torso.rotation.set(stepIdx === 2 ? 0.16 : 0, Math.sin(q * 7) * 0.28, (stepIdx - 1.5) * 0.08);
        leftArm.rotation.set(stepIdx % 2 === 0 ? -1.4 : -0.35, 0, stepIdx === 0 ? -1.2 : -0.4);
        rightArm.rotation.set(stepIdx % 2 === 1 ? -1.4 : -0.35, 0, stepIdx === 2 ? 1.2 : 0.4);
        leftLeg.rotation.set(stepIdx === 1 ? -0.25 : 0, 0, 0);
        rightLeg.rotation.set(stepIdx === 3 ? -0.25 : 0, 0, 0);
        head.rotation.set(stepIdx === 0 ? 0.15 : -0.08, (stepIdx - 1.5) * 0.38, stepIdx === 2 ? 0.2 : -0.1);
        return;
      } else if (activeEmote === 'victory_flex') {
        // Big heavyweight bicep flex & triumphant chest puff
        const t = Math.min(1, emoteElapsed / emoteDuration);
        const pulse = Math.sin(emoteElapsed * 8);
        const finaleJump = t > 0.78 ? Math.sin(((t - 0.78) / 0.22) * Math.PI) * 0.65 : 0;
        spinGroup.rotation.set(0, 0, 0);
        bodyPivot.position.set(0, finaleJump, 0);
        bodyPivot.rotation.set(0, Math.sin(emoteElapsed * 2.2) * 0.42, 0);
        torso.position.y = 0.99 + Math.abs(pulse) * 0.04;
        torso.rotation.set(-0.12, 0, Math.sin(emoteElapsed * 3.5) * 0.08);
        leftArm.rotation.set(-0.45, 0, -2.15 - pulse * 0.2);
        rightArm.rotation.set(-0.45, 0, 2.15 + pulse * 0.2);
        leftLeg.rotation.set(0, 0, -0.18);
        rightLeg.rotation.set(0, 0, 0.18);
        head.rotation.set(-0.1, Math.sin(emoteElapsed * 2.5) * 0.2, 0);
        return;
      }
    }

    if (endAnimShowcase) {
      endAnimElapsed += dt;
      tearGroup.visible = endAnimShowcase === 'crying_floor';
      spinGroup.rotation.set(0, 0, 0);
      if (endAnimShowcase === 'victory_dance') {
        const b = endAnimElapsed * 7.4;
        bodyPivot.position.set(Math.sin(b * 0.5) * 0.14, Math.abs(Math.sin(b)) * 0.18, 0);
        bodyPivot.rotation.set(0, Math.sin(b * 0.5) * 0.26, 0);
        torso.position.y = BASE_TORSO_Y + Math.abs(Math.sin(b)) * 0.06;
        torso.rotation.set(0.06, Math.sin(b) * 0.2, Math.cos(b) * 0.12);
        leftArm.rotation.set(-0.5, 0, -2.35 - Math.sin(b) * 0.35);
        rightArm.rotation.set(-0.5, 0, 2.35 + Math.cos(b) * 0.35);
        leftLeg.rotation.set(Math.sin(b) * 0.38, 0, -0.12);
        rightLeg.rotation.set(-Math.sin(b) * 0.38, 0, 0.12);
        head.rotation.set(-0.08, Math.sin(b * 0.5) * 0.18, Math.cos(b) * 0.1);
        return;
      } else if (endAnimShowcase === 'victory_flip') {
        const cycle = endAnimElapsed % 2.4;
        if (cycle < 1.0) {
          const t = cycle / 1.0;
          if (t < 0.15) {
            const ease = (t / 0.15) * (t / 0.15);
            bodyPivot.position.set(0, -0.11 * ease, 0);
            bodyPivot.rotation.set(0, 0, 0);
            torso.position.y = BASE_TORSO_Y;
            torso.rotation.set(0.2 * ease, 0, 0);
            leftArm.rotation.set(0.3 * ease, 0, -0.35);
            rightArm.rotation.set(0.3 * ease, 0, 0.35);
            leftLeg.rotation.set(-0.48 * ease, 0, 0);
            rightLeg.rotation.set(-0.48 * ease, 0, 0);
            head.rotation.set(-0.12 * ease, 0, 0);
          } else if (t < 0.85) {
            const raw = (t - 0.15) / 0.7;
            const smoothFlip = raw * raw * (3 - 2 * raw);
            const tuck = Math.sin(raw * Math.PI);
            bodyPivot.position.set(0, Math.sin(raw * Math.PI) * 1.55, 0);
            bodyPivot.rotation.set(smoothFlip * Math.PI * 2, 0, 0);
            torso.position.y = BASE_TORSO_Y;
            torso.rotation.set(0.2 * tuck, 0, 0);
            leftArm.rotation.set(-1.1 * tuck, 0, -0.4);
            rightArm.rotation.set(-1.1 * tuck, 0, 0.4);
            leftLeg.rotation.set(-1.05 * tuck, 0, 0);
            rightLeg.rotation.set(-1.05 * tuck, 0, 0);
            head.rotation.set(0.25 * tuck, 0, 0);
          } else {
            const absorb = Math.sin(((t - 0.85) / 0.15) * Math.PI);
            bodyPivot.position.set(0, -0.09 * absorb, 0);
            bodyPivot.rotation.set(0, 0, 0);
            torso.position.y = BASE_TORSO_Y;
            torso.rotation.set(0.12 * absorb, 0, 0);
            leftArm.rotation.set(-0.2, 0, -0.45);
            rightArm.rotation.set(-0.2, 0, 0.45);
            leftLeg.rotation.set(-0.32 * absorb, 0, 0);
            rightLeg.rotation.set(-0.32 * absorb, 0, 0);
            head.rotation.set(0, 0, 0);
          }
        } else {
          bodyPivot.position.set(0, 0, 0);
          bodyPivot.rotation.set(0, 0, 0);
          torso.position.y = BASE_TORSO_Y + Math.sin(endAnimElapsed * 4) * 0.04;
          torso.rotation.set(-0.08, 0, 0);
          leftArm.rotation.set(-0.2, 0, -2.4);
          rightArm.rotation.set(-0.2, 0, 2.4);
          leftLeg.rotation.set(0, 0, -0.16);
          rightLeg.rotation.set(0, 0, 0.16);
          head.rotation.set(-0.1, 0, 0);
        }
        return;
      } else if (endAnimShowcase === 'victory_champ') {
        const breath = Math.sin(endAnimElapsed * 3.2);
        bodyPivot.position.set(0, Math.max(0, breath) * 0.08, 0);
        bodyPivot.rotation.set(0, Math.sin(endAnimElapsed * 1.2) * 0.18, 0);
        torso.position.y = 1.0;
        torso.rotation.set(-0.1, 0, 0);
        leftArm.rotation.set(-0.25, 0, -2.65 - breath * 0.12);
        rightArm.rotation.set(-0.25, 0, 2.65 + breath * 0.12);
        leftLeg.rotation.set(0, 0, -0.18);
        rightLeg.rotation.set(0, 0, 0.18);
        head.rotation.set(-0.14, Math.sin(endAnimElapsed * 1.6) * 0.16, 0);
        return;
      } else if (endAnimShowcase === 'defeat_sigh') {
        const sigh = Math.sin(endAnimElapsed * 2.2);
        bodyPivot.position.set(0, 0, 0);
        bodyPivot.rotation.set(0, 0, 0);
        torso.position.y = 0.89 + sigh * 0.03;
        torso.rotation.set(0.28 + sigh * 0.05, 0, 0);
        leftArm.rotation.set(0.28, 0, -0.14);
        rightArm.rotation.set(0.28, 0, 0.14);
        leftLeg.rotation.set(-0.08, 0, 0);
        rightLeg.rotation.set(0.08, 0, 0);
        head.rotation.set(0.42 + sigh * 0.06, Math.sin(endAnimElapsed * 1.3) * 0.22, 0);
        return;
      } else if (endAnimShowcase === 'defeat_knees') {
        const sob = Math.sin(endAnimElapsed * 5.2);
        bodyPivot.position.set(0, -0.34, 0);
        bodyPivot.rotation.set(0, 0, 0);
        torso.position.y = 0.92;
        torso.rotation.set(0.42 + sob * 0.05, 0, 0);
        leftArm.rotation.set(-0.75, 0, -0.25);
        rightArm.rotation.set(-0.75, 0, 0.25);
        leftLeg.rotation.set(1.25, 0, -0.16);
        rightLeg.rotation.set(1.25, 0, 0.16);
        head.rotation.set(0.45 + sob * 0.08, 0, 0);
        return;
      } else if (endAnimShowcase === 'defeat_shrug') {
        const shrug = 0.5 + 0.5 * Math.sin(endAnimElapsed * 3.4);
        bodyPivot.position.set(0, 0, 0);
        bodyPivot.rotation.set(0, Math.sin(endAnimElapsed * 1.4) * 0.12, 0);
        torso.position.y = 0.94 + shrug * 0.05;
        torso.rotation.set(0.05, 0, Math.sin(endAnimElapsed * 1.7) * 0.08);
        leftArm.rotation.set(-0.55, 0, -1.15 - shrug * 0.28);
        rightArm.rotation.set(-0.55, 0, 1.15 + shrug * 0.28);
        leftLeg.rotation.set(0, 0, -0.12);
        rightLeg.rotation.set(0, 0, 0.12);
        head.rotation.set(0.04, Math.sin(endAnimElapsed * 2.1) * 0.26, shrug * 0.18 - 0.09);
        return;
      } else if (endAnimShowcase === 'crying_floor') {
        // 4th place seated on the floor behind the podium, face buried in hands, sobbing with tear drops
        const sobFast = Math.sin(endAnimElapsed * 10.5);
        const sobSlow = Math.sin(endAnimElapsed * 3.4);
        bodyPivot.position.set(0, -0.38, 0);
        bodyPivot.rotation.set(0, -0.18, 0);
        torso.position.y = 0.88 + Math.abs(sobFast) * 0.028;
        torso.rotation.set(0.56 + sobFast * 0.06, 0, sobSlow * 0.05);
        // Hands raised covering eyes / cheeks
        leftArm.rotation.set(-2.05 + sobFast * 0.06, -0.32, 0.52);
        rightArm.rotation.set(-2.05 - sobFast * 0.06, 0.32, -0.52);
        // Sitting legs forward on the floor
        leftLeg.rotation.set(-1.38, 0, -0.24);
        rightLeg.rotation.set(-1.38, 0, 0.24);
        head.rotation.set(0.52 + sobFast * 0.08, sobSlow * 0.16, sobFast * 0.04);

        // Animate streaming tear droplets down both cheeks
        const t1 = (endAnimElapsed * 1.45) % 1;
        const t2 = (endAnimElapsed * 1.45 + 0.5) % 1;
        leftTearA.position.set(-0.15 - t1 * 0.08, headCenterY + 0.02 - t1 * 0.34, 0.36 + t1 * 0.06);
        leftTearB.position.set(-0.17 - t2 * 0.09, headCenterY + 0.02 - t2 * 0.34, 0.36 + t2 * 0.06);
        rightTearA.position.set(0.15 + t1 * 0.08, headCenterY + 0.02 - t1 * 0.34, 0.36 + t1 * 0.06);
        rightTearB.position.set(0.17 + t2 * 0.09, headCenterY + 0.02 - t2 * 0.34, 0.36 + t2 * 0.06);
        return;
      }
    }
    tearGroup.visible = false;

    spinGroup.rotation.set(0, 0, 0);
    bodyPivot.position.set(0, 0, 0);
    bodyPivot.rotation.set(0, 0, 0);
    leftLeg.rotation.z = 0;
    rightLeg.rotation.z = 0;

    if (state === 'run') {
      gaitPhase += dt * (7.2 + moveSpeedRatio * 7.2);
      const swing = Math.sin(gaitPhase) * 0.74 * Math.max(0.35, moveSpeedRatio);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.9;
      rightArm.rotation.x = swing * 0.9;
      leftArm.rotation.z = -0.25;
      rightArm.rotation.z = 0.25;
      torso.position.y = BASE_TORSO_Y + Math.abs(Math.cos(gaitPhase)) * 0.085;
      torso.rotation.x = 0.14 * moveSpeedRatio;
      torso.rotation.z = Math.cos(gaitPhase) * 0.06;
      head.rotation.x = -0.07;
      head.rotation.y = Math.sin(gaitPhase * 0.5) * 0.05;
      head.rotation.z = 0;
    } else if (state === 'jump') {
      leftLeg.rotation.x = -0.46;
      rightLeg.rotation.x = 0.36;
      leftArm.rotation.z = -1.2;
      rightArm.rotation.z = 1.2;
      leftArm.rotation.x = -0.28;
      rightArm.rotation.x = -0.28;
      torso.rotation.x = -0.1;
      torso.rotation.z = 0;
      head.rotation.x = -0.1;
    } else if (state === 'hurt') {
      torso.rotation.x = -0.35;
      torso.rotation.z = Math.sin(time * 28) * 0.16;
      leftArm.rotation.z = -1.5;
      rightArm.rotation.z = 1.5;
      leftLeg.rotation.x = 0.4;
      rightLeg.rotation.x = -0.4;
      head.rotation.x = -0.18;
    } else if (state === 'victory') {
      const bounce = Math.abs(Math.sin(time * 6.5));
      torso.position.y = BASE_TORSO_Y + bounce * 0.24;
      leftArm.rotation.z = -2.45 - Math.sin(time * 8) * 0.22;
      rightArm.rotation.z = 2.45 + Math.sin(time * 8) * 0.22;
      leftLeg.rotation.x = Math.sin(time * 6.5) * 0.3;
      rightLeg.rotation.x = -Math.sin(time * 6.5) * 0.3;
      head.rotation.y = Math.sin(time * 3.2) * 0.14;
    } else if (state === 'fall') {
      torso.rotation.x = Math.sin(time * 14) * 0.4;
      leftArm.rotation.z = -2.2 - Math.sin(time * 20) * 0.45;
      rightArm.rotation.z = 2.2 + Math.sin(time * 20) * 0.45;
      leftLeg.rotation.x = Math.sin(time * 22) * 0.7;
      rightLeg.rotation.x = -Math.sin(time * 22) * 0.7;
    } else {
      // Friendly rhythmic idle breathing + subtle weight shift + gentle sway
      const breath = Math.sin(time * 2.8);
      const sway = Math.sin(time * 1.4);
      torso.position.y = BASE_TORSO_Y + breath * 0.035;
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0.03 * breath, 8, dt);
      torso.rotation.z = THREE.MathUtils.damp(torso.rotation.z, sway * 0.035, 8, dt);
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 10, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, Math.sin(time * 2.1) * 0.08, 10, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -Math.sin(time * 2.1) * 0.08, 10, dt);
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.24 - breath * 0.05, 10, dt);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.24 + breath * 0.05, 10, dt);
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y, Math.sin(time * 1.25) * 0.14, 8, dt);
      head.rotation.z = THREE.MathUtils.damp(head.rotation.z, Math.cos(time * 1.4) * 0.06, 8, dt);
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x, breath * 0.04, 8, dt);
    }
    };
    applyPose();

    if (chatReactionTimer > 0) {
      chatReactionTimer = Math.max(0, chatReactionTimer - dt);
      const decay = Math.min(1, chatReactionTimer / 0.35);
      const shudder = Math.sin(time * 62) * 0.036 * decay;
      bodyPivot.position.x += shudder;
      bodyPivot.position.y += Math.abs(Math.sin(time * 38)) * 0.03 * decay;
      bodyPivot.rotation.z += Math.sin(time * 54) * 0.065 * decay;
      head.rotation.z += Math.cos(time * 58) * 0.085 * decay;
    }
  };

  const setHitFlash = (active: boolean) => {
    for (const m of hitFlashMaterials) {
      if (active) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 0.85;
      } else if (currentAbilityFx === 'oliver_samurai_ghost') {
        m.emissive.setHex(0x22d3ee);
        m.emissiveIntensity = 0.45;
      } else {
        m.emissive.setHex((m.userData.baseEmissiveHex as number | undefined) ?? 0x000000);
        m.emissiveIntensity = (m.userData.baseEmissiveIntensity as number | undefined) ?? 0;
      }
    }
  };

  const setShieldVisible = (visible: boolean, mode: 'powerup' | 'sahurnya' = 'powerup') => {
    shieldMesh.visible = visible;
    if (visible) {
      if (mode === 'sahurnya') {
        shieldMat.color.setHex(0x2dd4bf);
        shieldMat.emissive.setHex(0x0d9488);
        shieldMat.opacity = 0.34;
      } else {
        shieldMat.color.setHex(0x38bdf8);
        shieldMat.emissive.setHex(0x0284c7);
        shieldMat.opacity = 0.28;
      }
    }
  };

  const setGravityAuraVisible = (visible: boolean) => {
    gravityAuraMesh.visible = visible;
  };

  const setPoisonAuraVisible = (visible: boolean) => {
    poisonAuraMesh.visible = visible;
  };

  const setCarryBombVisible = (visible: boolean) => {
    carryBombMesh.visible = visible;
  };

  let currentAbilityFx: SkinAbilityId | null = null;
  const setSkinAbilityFx = (abilityId: SkinAbilityId | null) => {
    if (currentAbilityFx === abilityId) return;
    currentAbilityFx = abilityId;

    fxGodHalo.visible = abilityId === 'bob_god_flash';
    fxMagnetAura.visible = abilityId === 'bob_darklord_magnet';
    fxTitanArmor.visible = abilityId === 'miro_titan_armor';
    fxGolemDome.visible = abilityId === 'miro_golem_dome';
    fxSunBeams.visible = abilityId === 'kiwi_sun_beams';
    fxFeastGlow.visible = abilityId === 'kiro_emperor_feast';

    // Ghost Samurai semi-transparent phase
    const isGhost = abilityId === 'oliver_samurai_ghost';
    for (const m of hitFlashMaterials) {
      m.transparent = isGhost;
      m.opacity = isGhost ? 0.42 : 1;
      if (isGhost) {
        m.emissive.setHex(0x22d3ee);
        m.emissiveIntensity = 0.45;
      } else {
        m.emissive.setHex((m.userData.baseEmissiveHex as number | undefined) ?? 0x000000);
        m.emissiveIntensity = (m.userData.baseEmissiveIntensity as number | undefined) ?? 0;
      }
    }

    // Alien Slime giant hands
    const isGiantHands = abilityId === 'kiwi_alien_slime';
    for (const hm of handMeshes) {
      if (isGiantHands) {
        hm.scale.set(1.85, 1.95, 1.8);
      } else if (hm === handMeshes[0] || hm === handMeshes[2]) {
        hm.scale.set(1.0, 1.08, 0.92);
      } else {
        hm.scale.set(1, 1, 1);
      }
    }
  };

  let propellerSpinObj: THREE.Object3D | null = null;
  let jetpackFlames: THREE.Mesh[] = [];
  let appliedCosmeticKey = '';

  const setCosmetics = (cosmetics?: EquippedCosmetics) => {
    const hatId = cosmetics?.hat ?? null;
    const backId = cosmetics?.back ?? null;
    const shoesId = cosmetics?.shoes ?? null;
    const key = `${hatId ?? ''}|${backId ?? ''}|${shoesId ?? ''}`;
    if (key === appliedCosmeticKey) return;
    appliedCosmeticKey = key;

    clearGroupChildren(cosmeticHatGroup);
    clearGroupChildren(cosmeticBackGroup);
    for (const sg of shoeCosmeticGroups) clearGroupChildren(sg);
    propellerSpinObj = null;
    jetpackFlames = [];

    if (hatId) {
      const built = buildHatCosmetic(hatId);
      cosmeticHatGroup.add(built.group);
      propellerSpinObj = built.propeller ?? null;
    }
    if (backId) {
      const built = buildBackCosmetic(backId);
      cosmeticBackGroup.add(built.group);
      jetpackFlames = built.flames;
    }

    const hasShoes = Boolean(shoesId);
    for (const dm of defaultShoeMeshes) {
      dm.visible = !hasShoes;
    }
    if (shoesId) {
      for (let idx = 0; idx < shoeCosmeticGroups.length; idx++) {
        const side: -1 | 1 = idx === 0 ? -1 : 1;
        shoeCosmeticGroups[idx].add(buildShoeCosmetic(shoesId, side));
      }
    }
  };

  applyWeight(isKiwiChar ? 48 : 60);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    torsoGroup: torso,
    bellyMesh,
    headGroup: head,
    leftCheek,
    rightCheek,
    leftArmPivot: leftArm,
    rightArmPivot: rightArm,
    leftLegPivot: leftLeg,
    rightLegPivot: rightLeg,
    shieldMesh,
    gravityAuraMesh,
    poisonAuraMesh,
    carryBombMesh,
    shadowDisc,
    hitFlashMaterials,
    applyWeight,
    animate,
    playEmote,
    isPlayingEmote,
    setExpression,
    triggerChatReaction,
    setEndAnimShowcase,
    setHitFlash,
    setShieldVisible,
    setGravityAuraVisible,
    setPoisonAuraVisible,
    setCarryBombVisible,
    setSkinAbilityFx,
    setCosmetics,
  };
}

function addShoulderPauldrons(
  torso: THREE.Group,
  mat: THREE.Material,
  trimMat: THREE.Material,
  anchors?: Array<{ mesh: THREE.Object3D; side: -1 | 1 }>,
) {
  const padGeo = new THREE.SphereGeometry(0.182, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const trimGeo = new THREE.TorusGeometry(0.176, 0.025, 8, 18);
  trimGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    const pad = new THREE.Mesh(padGeo, mat);
    pad.position.set(side * 0.315, 0.28, 0);
    pad.rotation.z = -side * 0.28;
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = 0.02;
    pad.add(trim);
    torso.add(pad);
    anchors?.push({ mesh: pad, side });
  }
}

function addCape(torso: THREE.Group, mat: THREE.Material, claspMat: THREE.Material) {
  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.34, 0.4);
  capeShape.lineTo(0.34, 0.4);
  capeShape.lineTo(0.48, -0.45);
  capeShape.quadraticCurveTo(0, -0.55, -0.48, -0.45);
  capeShape.closePath();

  const capeGeo = new THREE.ExtrudeGeometry(capeShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
  });
  const cape = new THREE.Mesh(capeGeo, mat);
  cape.position.set(0, 0.02, -0.37);
  cape.rotation.x = 0.16;
  cape.castShadow = true;
  torso.add(cape);

  // Golden clasps on shoulders
  const claspGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const cL = new THREE.Mesh(claspGeo, claspMat);
  cL.position.set(-0.26, 0.41, 0.14);
  const cR = cL.clone();
  cR.position.x = 0.26;
  torso.add(cL, cR);
}

function addWings(
  torso: THREE.Group,
  wingMat: THREE.Material,
  detailMat: THREE.Material,
  demonStyle = false,
) {
  for (const side of [-1, 1] as const) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.2, 0.16, -0.35);
    wing.rotation.y = side * -0.42;

    if (demonStyle) {
      const batShape = new THREE.Shape();
      batShape.moveTo(0, 0.02);
      batShape.quadraticCurveTo(side * 0.34, 0.44, side * 0.62, 0.3);
      batShape.quadraticCurveTo(side * 0.48, 0.04, side * 0.44, -0.14);
      batShape.quadraticCurveTo(side * 0.28, -0.05, side * 0.18, -0.2);
      batShape.quadraticCurveTo(side * 0.08, -0.06, 0, -0.12);
      batShape.closePath();
      const fin = new THREE.Mesh(
        new THREE.ExtrudeGeometry(batShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 }),
        wingMat,
      );
      fin.position.set(side * 0.06, 0.08, -0.02);
      wing.add(fin);
    } else {
      // Sculpted layered angel feathers
      for (let i = 0; i < 3; i++) {
        const feather = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.095 - i * 0.015, 0.46 - i * 0.09, 4, 10),
          i === 0 ? wingMat : detailMat,
        );
        feather.position.set(side * (0.22 + i * 0.11), 0.22 - i * 0.12, -i * 0.02);
        feather.rotation.z = side * -(0.78 + i * 0.18);
        feather.scale.z = 0.35;
        wing.add(feather);
      }
    }
    torso.add(wing);
  }
}

function addSkinAccessory(
  head: THREE.Group,
  hy: number,
  torso: THREE.Group,
  bellyMesh: THREE.Mesh,
  skin: SkinDef,
  accentMat: THREE.Material,
  secondaryMat: THREE.Material,
  primaryMat: THREE.Material,
  hairMat: THREE.Material,
  pauldronAnchors: Array<{ mesh: THREE.Object3D; side: -1 | 1 }>,
  frontOverlays: Array<{ mesh: THREE.Object3D; zOffset: number; yOffset?: number }>,
  makeOverlayMat: <T extends THREE.Material>(mat: T) => T,
) {
  const crownGems = [0xef4444, 0x38bdf8, 0x22c55e, 0xa855f7];

  const makeCurvedHornMesh = (
    pts: Array<[number, number, number]>,
    radius: number,
    mat: THREE.Material,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 10, false), mat);
    const tip = pts[pts.length - 1];
    const cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.85, 8, 8), mat);
    cap.position.set(tip[0], tip[1], tip[2]);
    grp.add(body, cap);
    return grp;
  };

  const addCrown = (scale = 1, yOffset = 0.38) => {
    const crownGroup = new THREE.Group();
    crownGroup.position.y = hy + yOffset;
    crownGroup.scale.setScalar(scale);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.13, 16), accentMat);
    crownGroup.add(band);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const prong = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.09, 6, 10), accentMat);
      prong.position.set(Math.cos(angle) * 0.18, 0.09, Math.sin(angle) * 0.18);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), accentMat);
      pearl.position.set(Math.cos(angle) * 0.18, 0.16, Math.sin(angle) * 0.18);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036, 0),
        new THREE.MeshStandardMaterial({
          color: crownGems[i],
          emissive: crownGems[i],
          emissiveIntensity: 0.4,
          roughness: 0.15,
        }),
      );
      gem.position.set(Math.cos(angle) * 0.22, 0.0, Math.sin(angle) * 0.22);
      crownGroup.add(prong, pearl, gem);
    }
    head.add(crownGroup);
  };

  switch (skin.accessory) {
    case 'crown': {
      addCrown(1.0, 0.36);
      addShoulderPauldrons(torso, secondaryMat, accentMat, pauldronAnchors);
      break;
    }
    case 'cape': {
      // Royal Prince: jeweled crown + pink/gold velvet cape + shoulder pauldrons
      addCrown(0.95, 0.36);
      addCape(torso, primaryMat, accentMat);
      addShoulderPauldrons(torso, accentMat, secondaryMat, pauldronAnchors);
      break;
    }
    case 'halo': {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.042, 12, 28),
        new THREE.MeshStandardMaterial({
          color: skin.id === 'svyatik_alien' ? 0xa855f7 : 0xfef08a,
          emissive: skin.emissiveAccent ?? 0xfacc15,
          emissiveIntensity: 1.0,
          roughness: 0.18,
          metalness: 0.75,
        }),
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = hy + 0.55;
      head.add(halo);

      if (skin.id === 'yura_god') {
        const wingWhite = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfef3c7,
          emissiveIntensity: 0.25,
          roughness: 0.3,
        });
        addWings(torso, wingWhite, accentMat, false);
        // Smooth curved golden divine sash wrapped cleanly outside bellyMesh (+0.020 clearance)
        const sash = new THREE.Mesh(
          new THREE.TorusGeometry(0.368 + 0.02, 0.036, 10, 32),
          makeOverlayMat(accentMat.clone()),
        );
        sash.rotation.order = 'ZYX';
        sash.rotation.y = Math.PI / 2;
        sash.rotation.z = -0.58;
        bellyMesh.add(sash);
        addShoulderPauldrons(torso, accentMat, wingWhite, pauldronAnchors);
      } else {
        // Sahurnya Alien: glowing sci-fi antennae + neon shoulder armor
        const stemGeo = new THREE.CylinderGeometry(0.022, 0.03, 0.24, 8);
        const bulbGeo = new THREE.SphereGeometry(0.06, 10, 10);
        for (const s of [-1, 1] as const) {
          const stem = new THREE.Mesh(stemGeo, primaryMat);
          stem.position.set(s * 0.16, hy + 0.42, 0);
          stem.rotation.z = -s * 0.3;
          const bulb = new THREE.Mesh(bulbGeo, accentMat);
          bulb.position.set(s * 0.21, hy + 0.54, 0);
          head.add(stem, bulb);
        }
        addShoulderPauldrons(torso, secondaryMat, accentMat, pauldronAnchors);
      }
      break;
    }
    case 'cap': {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
        makeOverlayMat(accentMat.clone()),
      );
      dome.position.y = hy + 0.125;
      dome.scale.set(1.04, 0.98, 1.02);
      dome.rotation.x = -0.18;
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.34, 0.036, 16, 1, false, -0.68, 1.36),
        makeOverlayMat(secondaryMat.clone()),
      );
      visor.position.set(0, hy + 0.21, 0.24);
      visor.rotation.x = -0.14;
      const badge = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), makeOverlayMat(secondaryMat.clone()));
      badge.position.set(0, hy + 0.325, 0.36);
      badge.scale.z = 0.45;
      head.add(dome, visor, badge);
      break;
    }
    case 'headband': {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.382, 0.044, 10, 26),
        makeOverlayMat(accentMat.clone()),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = hy + 0.14;
      band.scale.set(1.04, 1.02, 1.0);
      head.add(band);
      addShoulderPauldrons(torso, primaryMat, accentMat, pauldronAnchors);
      break;
    }
    case 'ninja_mask': {
      const mask = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.39, 0.21, 18),
        makeOverlayMat(secondaryMat.clone()),
      );
      mask.position.y = hy - 0.09;
      mask.scale.set(1.04, 1, 1.02);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.388, 0.042, 8, 24),
        makeOverlayMat(accentMat.clone()),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = hy + 0.16;
      band.scale.set(1.04, 1.02, 1.0);
      head.add(mask, band);

      // Crossed katana hilts cleanly mounted behind slimmer torso
      const hiltMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 });
      for (const s of [-1, 1] as const) {
        const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.9, 8), secondaryMat);
        sheath.position.set(s * 0.05, 0.15, -0.37);
        sheath.rotation.z = s * 0.52;
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 8), accentMat);
        guard.position.set(s * -0.15, 0.52, -0.37);
        guard.rotation.z = s * 0.52;
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8), hiltMat);
        hilt.position.set(s * -0.2, 0.6, -0.37);
        hilt.rotation.z = s * 0.52;
        torso.add(sheath, guard, hilt);
      }
      break;
    }
    case 'chef_hat': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.26, 0.16, 16), secondaryMat);
      band.position.y = hy + 0.38;
      const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), puffMat);
      puff.position.y = hy + 0.56;
      puff.scale.set(1.05, 0.9, 1.05);
      // Red chef neckerchief
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 8, 20), accentMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.43;
      head.add(band, puff);
      torso.add(scarf);
      break;
    }
    case 'helmet': {
      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 20, 16),
        new THREE.MeshPhysicalMaterial({
          color: 0xbae6fd,
          roughness: 0.08,
          metalness: 0.12,
          transparent: true,
          opacity: 0.38,
        }),
      );
      visor.position.y = hy;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 10, 24), accentMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = hy - 0.26;
      head.add(visor, ring);

      // Twin space jetpack canisters on back
      for (const s of [-1, 1] as const) {
        const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 12), secondaryMat);
        tank.position.set(s * 0.16, 0.1, -0.48);
        const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.082, 0.14, 12), accentMat);
        thruster.position.set(s * 0.16, -0.16, -0.48);
        torso.add(tank, thruster);
      }
      break;
    }
    case 'sunglasses': {
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x09090b,
        roughness: 0.08,
        metalness: 0.9,
      });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.07), accentMat);
      frame.position.set(0, hy + 0.05, 0.36);
      const leftLens = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.095, 0.08), glassMat);
      leftLens.position.set(-0.12, hy + 0.05, 0.365);
      const rightLens = leftLens.clone();
      rightLens.position.x = 0.12;
      head.add(frame, leftLens, rightLens);
      if (skin.id === 'sanya_gold') {
        addShoulderPauldrons(torso, accentMat, secondaryMat, pauldronAnchors);
        const chain = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 20), accentMat);
        chain.position.set(0, 0.25, 0.26);
        chain.rotation.x = 0.55;
        torso.add(chain);
      }
      break;
    }
    case 'headphones': {
      const isBobStarter = skin.id === 'yura_fat';
      const hpMat = isBobStarter
        ? new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.35 })
        : accentMat;
      const padMat = isBobStarter
        ? new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
        : secondaryMat;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.452, 0.044, 10, 24, Math.PI), hpMat);
      arc.position.y = hy + 0.05;
      const cupGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.11, 16);
      const cupL = new THREE.Mesh(cupGeo, hpMat);
      cupL.rotation.z = Math.PI / 2;
      cupL.position.set(-0.435, hy + 0.01, 0);
      const cupR = cupL.clone();
      cupR.position.x = 0.435;
      const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 16), padMat);
      ringL.rotation.y = Math.PI / 2;
      ringL.position.set(-0.49, hy + 0.01, 0);
      const ringR = ringL.clone();
      ringR.position.x = 0.49;
      head.add(arc, cupL, cupR, ringL, ringR);

      if (isBobStarter) {
        // Bob's headset microphone boom pointing toward cheek/mouth
        const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), hpMat);
        boom.position.set(0.35, hy - 0.08, 0.16);
        boom.rotation.z = 0.65;
        boom.rotation.x = 0.85;
        const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), padMat);
        micTip.position.set(0.24, hy - 0.13, 0.28);
        head.add(boom, micTip);
      }

      if (skin.id === 'dima_cyber') {
        // Sleek dark housing + glowing cyan visor slit + neon chest armor trim
        const housingMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.25,
          metalness: 0.65,
        });
        const visorMat = new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.92,
          roughness: 0.12,
          metalness: 0.35,
        });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.09), housingMat);
        frame.position.set(0, hy + 0.055, 0.345);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.085, 0.105), visorMat);
        visor.position.set(0, hy + 0.055, 0.352);
        head.add(frame, visor);
        addShoulderPauldrons(torso, secondaryMat, accentMat, pauldronAnchors);

        // Glowing neon chest V-plate mounted cleanly outside belly front
        const neonBarL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.34, 0.055), makeOverlayMat(visorMat.clone()));
        neonBarL.position.set(-0.13, 0.16, 0.39);
        neonBarL.rotation.z = 0.35;
        const neonBarR = neonBarL.clone();
        neonBarR.position.x = 0.13;
        neonBarR.rotation.z = -0.35;
        torso.add(neonBarL, neonBarR);
        frontOverlays.push({ mesh: neonBarL, zOffset: 0.022, yOffset: 0.16 });
        frontOverlays.push({ mesh: neonBarR, zOffset: 0.022, yOffset: 0.16 });
      }
      break;
    }
    case 'horns': {
      for (const s of [-1, 1] as const) {
        head.add(
          makeCurvedHornMesh(
            [
              [s * 0.17, hy + 0.28, 0.03],
              [s * 0.27, hy + 0.42, 0.08],
              [s * 0.24, hy + 0.56, 0.02],
            ],
            0.055,
            accentMat,
          ),
        );
      }
      addWings(torso, secondaryMat, accentMat, true);
      addShoulderPauldrons(torso, secondaryMat, accentMat, pauldronAnchors);
      break;
    }
    case 'samurai': {
      // Kabuto samurai helmet dome + flared neck guard + crescent/horn crest
      const helmetMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        roughness: 0.28,
        metalness: 0.55,
      }));
      const neonBladeMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.15,
        roughness: 0.12,
        metalness: 0.3,
      }));
      const goldTrimMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.78,
      }));

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        helmetMat,
      );
      dome.position.y = hy + 0.08;
      dome.scale.set(1.04, 0.98, 1.02);
      dome.rotation.x = -0.15;

      const neckGuard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.5, 0.22, 18, 1, true, Math.PI * 0.6, Math.PI * 0.8),
        secondaryMat,
      );
      neckGuard.position.set(0, hy + 0.02, -0.04);

      const crestBand = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.036, 8, 26), goldTrimMat);
      crestBand.rotation.x = Math.PI / 2 - 0.14;
      crestBand.position.y = hy + 0.15;
      crestBand.scale.set(1.04, 1.02, 1.0);

      for (const s of [-1, 1] as const) {
        head.add(
          makeCurvedHornMesh(
            [
              [s * 0.04, hy + 0.34, 0.34],
              [s * 0.2, hy + 0.44, 0.29],
              [s * 0.3, hy + 0.56, 0.2],
            ],
            0.032,
            goldTrimMat,
          ),
        );
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), neonBladeMat);
      gem.position.set(0, hy + 0.33, 0.36);
      head.add(dome, neckGuard, crestBand, gem);

      // Neon samurai armor pauldrons + glowing chest plate
      addShoulderPauldrons(torso, secondaryMat, neonBladeMat, pauldronAnchors);
      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), neonBladeMat);
      chestCore.position.set(0, 0.2, 0.39);
      chestCore.scale.z = 0.45;
      torso.add(chestCore);
      frontOverlays.push({ mesh: chestCore, zOffset: 0.022, yOffset: 0.2 });

      // Glowing energy katana mounted cleanly on back
      const katanaGroup = new THREE.Group();
      katanaGroup.position.set(0.08, 0.22, -0.4);
      katanaGroup.rotation.z = -0.62;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.15, 0.03), neonBladeMat);
      blade.position.y = -0.1;
      const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.035, 10), goldTrimMat);
      tsuba.position.y = 0.48;
      const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), helmetMat);
      tsuka.position.y = 0.63;
      katanaGroup.add(blade, tsuba, tsuka);
      torso.add(katanaGroup);
      break;
    }
    case 'titan': {
      // Golden Titan Crown + heavy gold shoulder armor + glowing lightning aura arcs
      const goldArmorMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.32,
        roughness: 0.18,
        metalness: 0.85,
      }));
      const lightningMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfef08a,
        emissiveIntensity: 1.25,
        roughness: 0.1,
      }));

      addCrown(1.12, 0.38);
      addShoulderPauldrons(torso, goldArmorMat, lightningMat, pauldronAnchors);

      // Titan golden chest crest
      const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.07), goldArmorMat);
      chestPlate.position.set(0, 0.2, 0.38);
      const chestLightning = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lightningMat);
      chestLightning.position.set(0, 0.2, 0.42);
      torso.add(chestPlate, chestLightning);
      frontOverlays.push({ mesh: chestPlate, zOffset: 0.02, yOffset: 0.2 });
      frontOverlays.push({ mesh: chestLightning, zOffset: 0.055, yOffset: 0.2 });

      for (const s of [-1, 1] as const) {
        const boltGroup = new THREE.Group();
        boltGroup.position.set(s * 0.4, 0.34, -0.32);
        boltGroup.rotation.z = -s * 0.42;
        const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.05), lightningMat);
        seg1.position.set(0, 0.12, 0);
        seg1.rotation.z = s * 0.35;
        const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.05), lightningMat);
        seg2.position.set(s * 0.08, 0.36, 0);
        seg2.rotation.z = -s * 0.45;
        boltGroup.add(seg1, seg2);
        torso.add(boltGroup);
      }
      break;
    }
    case 'cyberpunk_visor': {
      const neonCyan = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.15,
        roughness: 0.12,
      }));
      const neonPink = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xec4899,
        emissiveIntensity: 0.95,
        roughness: 0.16,
      }));
      const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.14), makeOverlayMat(secondaryMat.clone()));
      visorBand.position.set(0, hy + 0.06, 0.34);
      const visorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.16), neonCyan);
      visorGlow.position.set(0, hy + 0.06, 0.35);
      const techCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.052, 8, 22, Math.PI * 1.4),
        makeOverlayMat(secondaryMat.clone()),
      );
      techCollar.rotation.x = Math.PI / 2;
      techCollar.rotation.z = Math.PI * 0.8;
      techCollar.position.set(0, 0.44, -0.04);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.15), secondaryMat);
      pack.position.set(0, 0.12, -0.38);
      const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.17), neonPink);
      packCore.position.set(0, 0.12, -0.4);
      head.add(visorBand, visorGlow);
      torso.add(techCollar, pack, packCore);
      addShoulderPauldrons(torso, secondaryMat, neonCyan, pauldronAnchors);
      break;
    }
    case 'phantom_hood': {
      const hoodDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
        makeOverlayMat(secondaryMat.clone()),
      );
      hoodDome.position.y = hy + 0.05;
      hoodDome.scale.set(1.04, 0.98, 1.02);
      hoodDome.rotation.x = -0.22;
      const cowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.44, 0.28, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9),
        makeOverlayMat(secondaryMat.clone()),
      );
      cowl.position.set(0, hy - 0.04, -0.02);
      const spectralGlow = new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 1.25,
        roughness: 0.1,
      });
      const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, 0.1), spectralGlow);
      eyeSlit.position.set(0, hy + 0.06, 0.35);
      head.add(hoodDome, cowl, eyeSlit);
      addCape(torso, secondaryMat, accentMat);
      break;
    }
    case 'dark_lord': {
      const darkArmor = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x09090b,
        roughness: 0.26,
        metalness: 0.72,
      }));
      const crimsonGlow = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.35,
        roughness: 0.1,
      }));
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(0.418, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
        darkArmor,
      );
      hood.position.y = hy + 0.06;
      hood.scale.set(1.04, 0.98, 1.02);
      hood.rotation.x = -0.18;
      head.add(hood);
      addCrown(1.12, 0.4);
      for (const s of [-1, 1] as const) {
        head.add(
          makeCurvedHornMesh(
            [
              [s * 0.19, hy + 0.28, 0.06],
              [s * 0.31, hy + 0.42, 0.1],
              [s * 0.26, hy + 0.58, 0.02],
            ],
            0.048,
            crimsonGlow,
          ),
        );
      }
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crimsonGlow);
      rune.position.set(0, 0.2, 0.39);
      rune.scale.z = 0.4;
      torso.add(rune);
      frontOverlays.push({ mesh: rune, zOffset: 0.022, yOffset: 0.2 });
      addWings(torso, darkArmor, crimsonGlow, true);
      addShoulderPauldrons(torso, darkArmor, crimsonGlow, pauldronAnchors);
      break;
    }
    case 'skater_beanie': {
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.405, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        makeOverlayMat(accentMat.clone()),
      );
      beanie.position.y = hy + 0.11;
      beanie.scale.set(1.04, 0.98, 1.02);
      beanie.rotation.x = -0.22;
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.39, 0.062, 8, 24),
        makeOverlayMat(secondaryMat.clone()),
      );
      cuff.rotation.x = Math.PI / 2 - 0.2;
      cuff.position.y = hy + 0.14;
      cuff.scale.set(1.04, 1.02, 1.0);
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.08), secondaryMat);
      shades.position.set(0, hy + 0.05, 0.36);
      head.add(beanie, cuff, shades);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.045), accentMat);
      board.position.set(0, 0.12, -0.39);
      board.rotation.z = 0.45;
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 });
      for (const wy of [-0.28, 0.28]) {
        for (const wx of [-0.1, 0.1]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, wy, -0.05);
          board.add(w);
        }
      }
      torso.add(board);
      break;
    }
    case 'master_ninja': {
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(0.405, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        makeOverlayMat(secondaryMat.clone()),
      );
      hood.position.y = hy + 0.06;
      hood.scale.set(1.04, 0.98, 1.02);
      const mask = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.39, 0.22, 18),
        makeOverlayMat(secondaryMat.clone()),
      );
      mask.position.y = hy - 0.08;
      mask.scale.set(1.04, 1, 1.02);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.395, 0.045, 8, 24),
        makeOverlayMat(accentMat.clone()),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = hy + 0.16;
      band.scale.set(1.04, 1.02, 1.0);
      const eyeGlow = new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xc026d3,
        emissiveIntensity: 1.15,
      });
      const eyeBand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.08), eyeGlow);
      eyeBand.position.set(0, hy + 0.05, 0.35);
      head.add(hood, mask, band, eyeBand);
      for (const s of [-1, 1] as const) {
        const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.96, 8), accentMat);
        scabbard.position.set(s * 0.06, 0.16, -0.38);
        scabbard.rotation.z = s * 0.54;
        torso.add(scabbard);
      }
      addShoulderPauldrons(torso, secondaryMat, accentMat, pauldronAnchors);
      break;
    }
    case 'cyber_dragon': {
      const neonGreen = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x22c55e,
        emissiveIntensity: 1.25,
        roughness: 0.15,
      }));
      const crest = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        makeOverlayMat(secondaryMat.clone()),
      );
      crest.position.y = hy + 0.08;
      crest.scale.set(1.04, 0.98, 1.02);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.1), neonGreen);
      visor.position.set(0, hy + 0.06, 0.355);
      head.add(crest, visor);
      for (const s of [-1, 1] as const) {
        head.add(
          makeCurvedHornMesh(
            [
              [s * 0.16, hy + 0.3, 0.0],
              [s * 0.26, hy + 0.45, -0.05],
              [s * 0.22, hy + 0.62, -0.12],
            ],
            0.044,
            neonGreen,
          ),
        );
      }
      addWings(torso, secondaryMat, neonGreen, true);
      addShoulderPauldrons(torso, secondaryMat, neonGreen, pauldronAnchors);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), neonGreen);
      core.position.set(0, 0.2, 0.39);
      core.scale.z = 0.45;
      torso.add(core);
      frontOverlays.push({ mesh: core, zOffset: 0.022, yOffset: 0.2 });
      break;
    }
    case 'viking_helm': {
      const ironMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.78,
        roughness: 0.28,
      }));
      const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 });
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.41, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        ironMat,
      );
      helm.position.y = hy + 0.1;
      helm.scale.set(1.04, 0.98, 1.02);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.398, 0.045, 8, 24),
        makeOverlayMat(accentMat.clone()),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = hy + 0.11;
      rim.scale.set(1.04, 1.02, 1.0);
      for (const s of [-1, 1] as const) {
        head.add(
          makeCurvedHornMesh(
            [
              [s * 0.31, hy + 0.21, 0.0],
              [s * 0.45, hy + 0.29, 0.04],
              [s * 0.43, hy + 0.46, 0.08],
            ],
            0.048,
            ivoryMat,
          ),
        );
      }
      const beardGroup = new THREE.Group();
      for (const [bx, by, len, rad] of [
        [0, hy - 0.19, 0.18, 0.095],
        [-0.08, hy - 0.17, 0.14, 0.065],
        [0.08, hy - 0.17, 0.14, 0.065],
      ] as const) {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 6, 10), hairMat);
        lock.position.set(bx, by, 0.28);
        lock.scale.set(1, 1, 0.72);
        beardGroup.add(lock);
      }
      head.add(helm, rim, beardGroup);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18), primaryMat);
      shield.rotation.x = Math.PI / 2;
      shield.position.set(0, 0.12, -0.4);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), ironMat);
      boss.position.set(0, 0.12, -0.44);
      torso.add(shield, boss);
      addShoulderPauldrons(torso, ironMat, accentMat, pauldronAnchors);
      break;
    }
    case 'robo_armor': {
      const steelMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.82,
        roughness: 0.22,
      }));
      const cyanCore = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.2,
      }));
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        steelMat,
      );
      dome.position.y = hy + 0.08;
      dome.scale.set(1.04, 0.98, 1.02);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.12), cyanCore);
      visor.position.set(0, hy + 0.05, 0.34);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.22, 8), accentMat);
      antenna.position.set(0.22, hy + 0.46, 0);
      head.add(dome, visor, antenna);
      const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.075, 14), cyanCore);
      reactor.rotation.x = Math.PI / 2;
      reactor.position.set(0, 0.18, 0.39);
      torso.add(reactor);
      frontOverlays.push({ mesh: reactor, zOffset: 0.02, yOffset: 0.18 });
      addShoulderPauldrons(torso, steelMat, cyanCore, pauldronAnchors);
      break;
    }
    case 'golden_golem': {
      const goldRock = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        metalness: 0.72,
        roughness: 0.28,
      }));
      const amberCore = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.25,
      }));
      for (let i = -1; i <= 1; i++) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), amberCore);
        crystal.position.set(i * 0.16, hy + 0.42 - Math.abs(i) * 0.04, 0.02);
        crystal.rotation.z = -i * 0.3;
        head.add(crystal);
      }
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), amberCore);
      core.position.set(0, 0.18, 0.39);
      core.scale.z = 0.45;
      torso.add(core);
      frontOverlays.push({ mesh: core, zOffset: 0.024, yOffset: 0.18 });
      addShoulderPauldrons(torso, goldRock, amberCore, pauldronAnchors);
      break;
    }
    case 'agent_suit': {
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x09090b,
        roughness: 0.08,
        metalness: 0.9,
      });
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.08), glassMat);
      shades.position.set(0, hy + 0.06, 0.36);
      const earpiece = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), accentMat);
      earpiece.position.set(0.38, hy + 0.01, 0.04);
      head.add(shades, earpiece);
      const shirtShape = new THREE.Shape();
      shirtShape.moveTo(-0.145, 0.15);
      shirtShape.lineTo(0.145, 0.15);
      shirtShape.quadraticCurveTo(0.06, -0.04, 0, -0.15);
      shirtShape.quadraticCurveTo(-0.06, -0.04, -0.145, 0.15);
      shirtShape.closePath();
      const shirtV = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shirtShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 }),
        makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })),
      );
      shirtV.position.set(0, 0.24, 0.37);
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.045), makeOverlayMat(accentMat.clone()));
      tie.position.set(0, 0.18, 0.4);
      torso.add(shirtV, tie);
      frontOverlays.push({ mesh: shirtV, zOffset: 0.02, yOffset: 0.25 });
      frontOverlays.push({ mesh: tie, zOffset: 0.038, yOffset: 0.18 });
      break;
    }
    case 'space_knight': {
      const knightHelm = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        makeOverlayMat(secondaryMat.clone()),
      );
      knightHelm.position.y = hy + 0.08;
      knightHelm.scale.set(1.04, 0.98, 1.02);
      const visorGlow = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.1,
      }));
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), visorGlow);
      visor.position.set(0, hy + 0.06, 0.35);
      const plume = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.42), accentMat);
      plume.position.set(0, hy + 0.46, -0.04);
      head.add(knightHelm, visor, plume);
      addCape(torso, primaryMat, visorGlow);
      addShoulderPauldrons(torso, secondaryMat, visorGlow, pauldronAnchors);
      break;
    }
    case 'emperor_crown': {
      addCrown(1.18, 0.4);
      addCape(torso, accentMat, secondaryMat);
      addShoulderPauldrons(torso, accentMat, secondaryMat, pauldronAnchors);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), makeOverlayMat(accentMat.clone()));
      crest.position.set(0, 0.2, 0.39);
      crest.scale.z = 0.4;
      torso.add(crest);
      frontOverlays.push({ mesh: crest, zOffset: 0.022, yOffset: 0.2 });
      break;
    }
    case 'pirate_hat': {
      const hatMat = makeOverlayMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }));
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 18), hatMat);
      brim.position.set(0, hy + 0.28, 0);
      brim.scale.set(1.1, 1, 0.78);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.425, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hatMat);
      crown.position.set(0, hy + 0.28, 0);
      const emblem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.072, 0.028, 12),
        makeOverlayMat(accentMat.clone()),
      );
      emblem.rotation.x = Math.PI / 2;
      emblem.position.set(0, hy + 0.39, 0.38);
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), hatMat);
      patch.rotation.x = Math.PI / 2;
      patch.position.set(-0.135, hy + 0.045, 0.36);
      head.add(brim, crown, emblem, patch);
      break;
    }
    case 'shaman_mask': {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
      const tealGlow = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.05,
      }));
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.14), woodMat);
      mask.position.set(0, hy + 0.02, 0.34);
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), tealGlow);
      eyeL.position.set(-0.12, hy + 0.06, 0.41);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.12;
      head.add(mask, eyeL, eyeR);
      const featherColors = [0xef4444, 0xfacc15, 0x2dd4bf, 0xf97316];
      for (let i = 0; i < 4; i++) {
        const angle = (i - 1.5) * 0.38;
        const feather = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.055, 0.28, 4, 8),
          new THREE.MeshStandardMaterial({ color: featherColors[i], roughness: 0.4 }),
        );
        feather.position.set(Math.sin(angle) * 0.28, hy + 0.44, -0.05);
        feather.rotation.z = -angle;
        head.add(feather);
      }
      addShoulderPauldrons(torso, woodMat, tealGlow, pauldronAnchors);
      break;
    }
    case 'sun_guardian': {
      const sunMat = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.1,
        metalness: 0.65,
        roughness: 0.18,
      }));
      const sunRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 10, 28), sunMat);
      sunRing.position.set(0, hy + 0.16, -0.22);
      head.add(sunRing);

      // Sculpted rounded sunburst petals (zero ConeGeometry spikes)
      const rayShape = new THREE.Shape();
      rayShape.moveTo(-0.046, 0);
      rayShape.quadraticCurveTo(-0.032, 0.14, 0, 0.22);
      rayShape.quadraticCurveTo(0.032, 0.14, 0.046, 0);
      rayShape.closePath();
      const rayGeo = new THREE.ExtrudeGeometry(rayShape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
      });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(rayGeo, sunMat);
        ray.position.set(Math.cos(ang) * 0.58, hy + 0.16 + Math.sin(ang) * 0.58, -0.236);
        ray.rotation.z = ang - Math.PI / 2;
        head.add(ray);
      }

      // Flat bevelled Sun Crest medallion flush on sculpted golden cuirass (snug against Kiwi's dual-lobe chest)
      const crestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.024, 16), sunMat);
      crestPlate.rotation.x = Math.PI / 2 - 0.1;
      crestPlate.position.set(0, 0.195, 0.33);
      const crestGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.052, 0),
        makeOverlayMat(
          new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xfef08a,
            emissiveIntensity: 1.2,
          }),
        ),
      );
      crestGem.position.set(0, 0.195, 0.342);
      crestGem.scale.z = 0.32;
      bellyMesh.add(crestPlate, crestGem);
      addShoulderPauldrons(torso, primaryMat, sunMat, pauldronAnchors);
      break;
    }
    case 'neon_boss': {
      const neonPink = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xec4899,
        emissiveIntensity: 1.25,
        roughness: 0.12,
      }));
      const neonCyan = makeOverlayMat(new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.15,
        roughness: 0.12,
      }));
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.1), neonCyan);
      visor.position.set(0, hy + 0.055, 0.355);
      head.add(visor);
      addCrown(1.06, 0.38);
      const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), neonPink);
      starCore.position.set(0, 0.2, 0.39);
      starCore.scale.z = 0.4;
      torso.add(starCore);
      frontOverlays.push({ mesh: starCore, zOffset: 0.024, yOffset: 0.2 });
      addShoulderPauldrons(torso, secondaryMat, neonPink, pauldronAnchors);
      break;
    }
    default: {
      const tuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.1, 8, 10), hairMat);
      tuft.position.set(0, hy + 0.38, 0.08);
      tuft.rotation.x = 0.35;
      head.add(tuft);
      break;
    }
  }
}

function clearGroupChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else if (mat) {
        mat.dispose();
      }
    });
  }
}

function buildHatCosmetic(id: CosmeticId): { group: THREE.Group; propeller?: THREE.Object3D } {
  const g = new THREE.Group();
  if (id === 'cos_burger_crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.18,
    });
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.4, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.16, 16), goldMat);
    crownGroup.add(band);
    const gems = [0xef4444, 0x38bdf8, 0x22c55e, 0xa855f7, 0xf43f5e, 0x22d3ee];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.11, 6, 10), goldMat);
      prong.position.set(Math.cos(ang) * 0.25, 0.11, Math.sin(ang) * 0.25);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), goldMat);
      pearl.position.set(Math.cos(ang) * 0.25, 0.19, Math.sin(ang) * 0.25);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.042, 0),
        new THREE.MeshStandardMaterial({
          color: gems[i],
          emissive: gems[i],
          emissiveIntensity: 0.45,
        }),
      );
      gem.position.set(Math.cos(ang) * 0.3, 0.01, Math.sin(ang) * 0.3);
      crownGroup.add(prong, pearl, gem);
    }
    // Royal burger sitting inside crown
    const bunMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });
    const pattyMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3 });
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
    const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.07, 14), bunMat);
    botBun.position.y = 0.07;
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.07, 14), pattyMat);
    patty.position.y = 0.13;
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.34), cheeseMat);
    cheese.position.y = 0.18;
    cheese.rotation.y = Math.PI / 4;
    const lettuce = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 14), lettuceMat);
    lettuce.rotation.x = Math.PI / 2;
    lettuce.position.y = 0.21;
    const topBun = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      bunMat,
    );
    topBun.position.y = 0.22;
    crownGroup.add(botBun, patty, cheese, lettuce, topBun);
    g.add(crownGroup);
    return { group: g };
  }

  // cos_propeller_cap
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.47),
    domeMat,
  );
  dome.position.y = 0.14;
  dome.rotation.x = -0.15;
  const stripe = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 10, -0.4, 0.8, 0, Math.PI * 0.47),
    redMat,
  );
  stripe.position.y = 0.14;
  stripe.rotation.x = -0.15;
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.37, 0.042, 16, 1, false, -0.7, 1.4),
    yellowMat,
  );
  visor.position.set(0, 0.21, 0.26);
  visor.rotation.x = -0.14;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 10), redMat);
  post.position.set(0, 0.56, 0);

  const propeller = new THREE.Group();
  propeller.position.set(0, 0.63, 0);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 0.09), yellowMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.68), yellowMat);
  const spinner = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), redMat);
  propeller.add(blade1, blade2, spinner);
  g.add(dome, stripe, visor, post, propeller);
  return { group: g, propeller };
}

function buildBackCosmetic(id: CosmeticId): { group: THREE.Group; flames: THREE.Mesh[] } {
  const g = new THREE.Group();
  const flames: THREE.Mesh[] = [];

  if (id === 'cos_superhero_cape') {
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      metalness: 0.8,
      roughness: 0.2,
    });
    const shape = new THREE.Shape();
    shape.moveTo(-0.38, 0.42);
    shape.lineTo(0.38, 0.42);
    shape.lineTo(0.58, -0.62);
    shape.quadraticCurveTo(0, -0.74, -0.58, -0.62);
    shape.closePath();

    const capeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
    });
    const cape = new THREE.Mesh(capeGeo, crimsonMat);
    cape.position.set(0, 0.02, -0.5);
    cape.rotation.x = 0.2;
    cape.castShadow = true;

    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
    emblem.position.set(0, 0.14, -0.56);
    emblem.scale.z = 0.35;

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.055, 8, 20, Math.PI),
      goldMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.43, -0.26);

    g.add(cape, emblem, collar);
    return { group: g, flames };
  }

  // cos_jetpack
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.78,
    roughness: 0.24,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.32,
    metalness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.35,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xfacc15,
    emissiveIntensity: 1.25,
    roughness: 0.15,
  });

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.18), darkMat);
  bridge.position.set(0, 0.14, -0.48);
  g.add(bridge);

  for (const s of [-1, 1] as const) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.42, 8, 14), bodyMat);
    tank.position.set(s * 0.2, 0.1, -0.56);
    tank.castShadow = true;

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.148, 0.18, 12), redMat);
    cone.position.set(s * 0.2, 0.4, -0.56);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.14, 12), darkMat);
    nozzle.position.set(s * 0.2, -0.2, -0.56);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 10), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(s * 0.2, -0.38, -0.56);
    flames.push(flame);

    g.add(tank, cone, nozzle, flame);
  }
  return { group: g, flames };
}

function buildShoeCosmetic(id: CosmeticId, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();

  if (id === 'cos_fire_sneakers') {
    const upperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });

    const upperGeo = new THREE.CapsuleGeometry(0.178, 0.19, 8, 14);
    upperGeo.rotateX(Math.PI / 2);
    const upper = new THREE.Mesh(upperGeo, upperMat);
    upper.position.set(0, -0.365, 0.08);
    upper.scale.set(1.05, 0.88, 1.12);

    const soleGeo = new THREE.CapsuleGeometry(0.19, 0.21, 8, 14);
    soleGeo.rotateX(Math.PI / 2);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.448, 0.08);
    sole.scale.set(1.06, 0.48, 1.14);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), whiteMat);
    toeCap.position.set(0, -0.385, 0.22);
    toeCap.scale.set(1.02, 0.72, 0.8);

    // Swept-back outer flame wing
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 6), flameMat);
    wing.position.set(side * 0.19, -0.295, -0.06);
    wing.rotation.x = -1.1;
    wing.rotation.z = -side * 0.45;

    g.add(upper, sole, toeCap, wing);
    return g;
  }

  // cos_shark_slippers
  const sharkBlue = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.72 });
  const bellyWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const mouthPink = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.6 });
  const eyeDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  const bodyGeo = new THREE.CapsuleGeometry(0.19, 0.22, 8, 14);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, sharkBlue);
  body.position.set(0, -0.375, 0.09);
  body.scale.set(1.12, 0.84, 1.15);

  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), sharkBlue);
  fin.position.set(0, -0.195, -0.04);
  fin.rotation.x = -0.42;

  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), mouthPink);
  mouth.position.set(0, -0.395, 0.23);
  mouth.scale.set(1.1, 0.55, 0.7);

  for (let i = -1; i <= 1; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.065, 5), bellyWhite);
    tooth.position.set(i * 0.065, -0.325, 0.29);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }

  for (const s of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeDark);
    eye.position.set(s * 0.14, -0.285, 0.18);
    g.add(eye);
  }

  g.add(body, fin, mouth);
  return g;
}

/**
 * Standalone centered 3D mesh for Quest Cosmetic thumbnail cards.
 */
export function buildCosmeticPreviewMesh(id: CosmeticId): THREE.Group {
  const root = new THREE.Group();
  if (id === 'cos_burger_crown' || id === 'cos_propeller_cap') {
    const built = buildHatCosmetic(id);
    built.group.position.set(0, id === 'cos_burger_crown' ? -0.48 : -0.34, 0);
    built.group.scale.setScalar(1.38);
    root.add(built.group);
    return root;
  }
  if (id === 'cos_superhero_cape' || id === 'cos_jetpack') {
    const built = buildBackCosmetic(id);
    built.group.position.set(0, id === 'cos_jetpack' ? -0.08 : 0.06, 0.48);
    built.group.rotation.y = id === 'cos_superhero_cape' ? Math.PI + 0.42 : Math.PI - 0.38;
    built.group.scale.setScalar(1.25);
    root.add(built.group);
    return root;
  }
  // Shoes pair side-by-side
  const leftShoe = buildShoeCosmetic(id, -1);
  leftShoe.position.set(-0.22, 0.44, -0.08);
  leftShoe.rotation.y = 0.28;
  const rightShoe = buildShoeCosmetic(id, 1);
  rightShoe.position.set(0.22, 0.44, -0.04);
  rightShoe.rotation.y = -0.12;
  root.add(leftShoe, rightShoe);
  root.scale.setScalar(1.45);
  return root;
}

export function buildGoldenCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.6,
    roughness: 0.18,
    metalness: 0.88,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.8,
  });

  const coinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 20), goldMat);
  coinBody.rotation.x = Math.PI / 2;
  coinBody.position.y = 0.58;
  coinBody.castShadow = true;

  const coinRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 10, 24), rimMat);
  coinRim.position.y = 0.58;

  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), rimMat);
  star.position.y = 0.58;
  star.scale.z = 0.45;

  g.add(coinBody, coinRim, star);
  return g;
}

/**
 * Builds composite 3D junk food models (3-6 parts each).
 */
export function buildJunkFoodMesh(id: JunkFoodId): THREE.Group {
  const g = new THREE.Group();
  const isGolden = id === 'golden_burger';
  const bunMat = new THREE.MeshStandardMaterial({
    color: isGolden ? 0xfacc15 : 0xeab308,
    roughness: isGolden ? 0.2 : 0.65,
    metalness: isGolden ? 0.85 : 0.05,
    emissive: isGolden ? 0xf59e0b : 0x000000,
    emissiveIntensity: isGolden ? 0.45 : 0,
  });

  switch (id) {
    case 'burger':
    case 'golden_burger': {
      const bottomBun = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.16, 14), bunMat);
      bottomBun.position.y = 0.1;
      const patty = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.47, 0.14, 14),
        new THREE.MeshStandardMaterial({
          color: isGolden ? 0xfde047 : 0x78350f,
          roughness: 0.75,
          metalness: isGolden ? 0.8 : 0,
        }),
      );
      patty.position.y = 0.25;
      const cheese = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.06, 0.74),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
      );
      cheese.position.y = 0.34;
      cheese.rotation.y = Math.PI / 4;
      const topBun = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        bunMat,
      );
      topBun.position.y = 0.36;
      g.add(bottomBun, patty, cheese, topBun);
      if (isGolden) {
        g.scale.setScalar(1.28);
      }
      break;
    }
    case 'fries': {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.48, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
      );
      box.position.y = 0.26;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.57, 0.12, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
      );
      stripe.position.y = 0.25;
      g.add(box, stripe);
      const fryMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 });
      const fryGeo = new THREE.BoxGeometry(0.08, 0.42, 0.08);
      for (let i = -2; i <= 2; i++) {
        const fry = new THREE.Mesh(fryGeo, fryMat);
        fry.position.set(i * 0.09, 0.56 + (Math.abs(i) % 2) * 0.06, (i % 2) * 0.05);
        fry.rotation.z = i * 0.07;
        g.add(fry);
      }
      break;
    }
    case 'pizza': {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(0.45, 0.85);
      shape.lineTo(-0.45, 0.85);
      shape.closePath();
      const sliceGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
      });
      sliceGeo.rotateX(-Math.PI / 2);
      sliceGeo.translate(0, 0.25, 0.4);
      const slice = new THREE.Mesh(
        sliceGeo,
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
      );
      const crust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.94, 10),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 }),
      );
      crust.rotation.z = Math.PI / 2;
      crust.position.set(0, 0.3, -0.43);
      const pepMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 });
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10), pepMat);
      p1.position.set(0.05, 0.34, -0.15);
      const p2 = p1.clone();
      p2.position.set(-0.1, 0.34, 0.08);
      g.add(slice, crust, p1, p2);
      break;
    }
    case 'donut': {
      const dough = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.16, 12, 22),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }),
      );
      dough.rotation.x = Math.PI / 2;
      dough.position.y = 0.28;
      const icing = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.145, 12, 22),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.25 }),
      );
      icing.rotation.x = Math.PI / 2;
      icing.position.y = 0.31;
      const spr1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.04, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xfef08a }),
      );
      spr1.position.set(0.25, 0.45, 0.1);
      const spr2 = spr1.clone();
      spr2.position.set(-0.22, 0.45, -0.15);
      spr2.rotation.y = 1.1;
      g.add(dough, icing, spr1, spr2);
      break;
    }
    case 'soda': {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.21, 0.65, 14),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }),
      );
      cup.position.y = 0.36;
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.08, 14),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 }),
      );
      lid.position.y = 0.7;
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }),
      );
      straw.position.set(0.06, 0.85, 0);
      straw.rotation.z = -0.25;
      g.add(cup, lid, straw);
      break;
    }
    case 'hotdog': {
      const bun = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.18, 0.56, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.68 }),
      );
      bun.rotation.z = Math.PI / 2;
      bun.position.y = 0.26;
      const sausage = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.12, 0.7, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 }),
      );
      sausage.rotation.z = Math.PI / 2;
      sausage.position.y = 0.34;
      const mustard = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.05, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25 }),
      );
      mustard.position.y = 0.45;
      g.add(bun, sausage, mustard);
      break;
    }
    case 'cake': {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.35, 16),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }),
      );
      base.position.y = 0.22;
      const cream = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 0.14, 16),
        new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.3 }),
      );
      cream.position.y = 0.42;
      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.18 }),
      );
      cherry.position.y = 0.56;
      g.add(base, cream, cherry);
      break;
    }
  }

  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = true;
  });
  return g;
}

/**
 * Builds composite 3D healthy food projectile models.
 */
export function buildHealthyFoodMesh(id: HealthyFoodId): THREE.Group {
  const g = new THREE.Group();
  switch (id) {
    case 'apple': {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }),
      );
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 0.18, 6),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }),
      );
      stem.position.y = 0.42;
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.04, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 }),
      );
      leaf.position.set(0.12, 0.46, 0);
      leaf.rotation.z = 0.35;
      g.add(body, stem, leaf);
      break;
    }
    case 'banana': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.35, -0.1, 0),
        new THREE.Vector3(0, 0.18, 0),
        new THREE.Vector3(0.35, -0.1, 0),
      ]);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, 0.13, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
      );
      const tipL = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x713f12 }),
      );
      tipL.position.set(-0.36, -0.1, 0);
      const tipR = tipL.clone();
      tipR.position.set(0.36, -0.1, 0);
      g.add(tube, tipL, tipR);
      break;
    }
    case 'carrot': {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.78, 12),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }),
      );
      cone.rotation.x = Math.PI / 2;
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
      const l1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), leafMat);
      l1.rotation.x = -Math.PI / 2;
      l1.position.z = -0.45;
      const l2 = l1.clone();
      l2.rotation.y = 0.3;
      g.add(cone, l1, l2);
      break;
    }
    case 'broccoli': {
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.14, 0.48, 10),
        new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.65 }),
      );
      stalk.position.y = -0.16;
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
      const offsets: [number, number, number, number][] = [
        [0, 0.24, 0, 0.32],
        [-0.22, 0.14, 0.14, 0.24],
        [0.22, 0.14, 0.14, 0.24],
        [0, 0.14, -0.22, 0.24],
      ];
      g.add(stalk);
      for (const [x, y, z, r] of offsets) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), crownMat);
        puff.position.set(x, y, z);
        g.add(puff);
      }
      break;
    }
    case 'watermelon': {
      const melon = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 }),
      );
      melon.scale.set(1.15, 0.95, 0.95);
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0x052e16, roughness: 0.55 });
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 6, 16), stripeMat);
        ring.rotation.y = (i / 3) * Math.PI;
        g.add(ring);
      }
      g.add(melon);
      break;
    }
    case 'tomato': {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 }),
      );
      body.scale.y = 0.86;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.12, 5),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }),
      );
      cap.position.y = 0.32;
      g.add(body, cap);
      break;
    }
    case 'cucumber': {
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.18, 0.58, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }),
      );
      body.rotation.x = Math.PI / 2;
      const bump = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0x14532d }),
      );
      bump.position.set(0.16, 0.05, 0.1);
      const bump2 = bump.clone();
      bump2.position.set(-0.15, -0.05, -0.15);
      g.add(body, bump, bump2);
      break;
    }
    case 'grape': {
      const grapeMat = new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.25 });
      const coords: [number, number, number][] = [
        [0, 0.16, 0],
        [-0.16, 0, 0.1],
        [0.16, 0, 0.1],
        [0, 0, -0.15],
        [0, -0.2, 0],
      ];
      for (const [x, y, z] of coords) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), grapeMat);
        b.position.set(x, y, z);
        g.add(b);
      }
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x16a34a }),
      );
      stem.position.y = 0.35;
      g.add(stem);
      break;
    }
  }
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = true;
  });
  return g;
}

export function buildBossMesh(type: BossType): THREE.Group {
  const base = buildHealthyFoodMesh(type === 'giant_broccoli' ? 'broccoli' : 'watermelon');
  base.scale.setScalar(4.4);
  // Angry eyes
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
  });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), eyeMat);
  eyeL.position.set(-0.22, 0.18, 0.42);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.22;
  base.add(eyeL, eyeR);
  return base;
}

export function buildPowerUpMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();
  const colorMap: Record<PowerUpType, number> = {
    shield: 0x38bdf8,
    magnet: 0xf43f5e,
    slowmo: 0xa855f7,
    double: 0xfacc15,
  };
  const color = colorMap[type];
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.6,
      roughness: 0.18,
      metalness: 0.55,
    }),
  );
  core.position.y = 0.65;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.05, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: color,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );
  ring.position.y = 0.65;
  g.add(core, ring);
  return g;
}

/**
 * Generates procedural platform surface texture tailored to each arena theme.
 */
function createPlatformTexture(map: MapDef, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (map.id === 'kitchen') {
    const size = 64;
    for (let y = 0; y < 512; y += size) {
      for (let x = 0; x < 512; x += size) {
        const odd = ((x / size) + (y / size)) % 2 === 0;
        ctx.fillStyle = odd ? '#f8fafc' : '#fed7aa';
        ctx.fillRect(x, y, size, size);
      }
    }
    // Glossy butter patches
    ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
    ctx.beginPath();
    ctx.ellipse(180, 220, 75, 45, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(360, 340, 65, 55, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (map.id === 'beach') {
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(217,119,6,0.18)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect((i * 73) % 512, (i * 137) % 512, 4, 4);
    }
  } else if (map.id === 'space') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  } else if (map.id === 'rooftop') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(256, 256, 175, 0, Math.PI * 2);
    ctx.stroke();
    // Helipad 'H'
    ctx.fillStyle = '#facc15';
    ctx.fillRect(190, 170, 28, 172);
    ctx.fillRect(294, 170, 28, 172);
    ctx.fillRect(190, 242, 132, 28);
  } else if (map.id === 'cyber_arena') {
    ctx.fillStyle = '#090d1f';
    ctx.fillRect(0, 0, 512, 512);
    // Glowing synthwave grid lines
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 172, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 256, 94, 0, Math.PI * 2);
    ctx.stroke();
  } else if (map.id === 'ice_peak') {
    const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 280);
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(0.65, '#bae6fd');
    grad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 35, 256 + Math.sin(a) * 35);
      ctx.lineTo(256 + Math.cos(a + 0.16) * 235, 256 + Math.sin(a + 0.16) * 235);
      ctx.stroke();
    }
  } else if (map.id === 'abandoned_castle') {
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(0, 0, 512, 512);
    // Cobblestone tile grid + moss spots
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const shade = ((x + y) / 64) % 2 === 0 ? '#52525b' : '#3f3f46';
        ctx.fillStyle = shade;
        ctx.fillRect(x + 3, y + 3, 58, 58);
      }
    }
    ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc((i * 89 + 40) % 480, (i * 131 + 50) % 480, 24 + (i % 3) * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (map.id === 'candy_land') {
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(0, 0, 512, 512);
    const ringColors = ['#f9a8d4', '#f472b6', '#fef08a'];
    ringColors.forEach((col, idx) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(256, 256, 70 + idx * 64, 0, Math.PI * 2);
      ctx.stroke();
    });
    const sprinkles = ['#f43f5e', '#22d3ee', '#facc15', '#4ade80', '#a855f7'];
    for (let i = 0; i < 95; i++) {
      ctx.save();
      ctx.translate((i * 79 + 23) % 490 + 11, (i * 113 + 31) % 490 + 11);
      ctx.rotate((i * 0.7) % Math.PI);
      ctx.fillStyle = sprinkles[i % sprinkles.length];
      ctx.fillRect(-7, -2.5, 14, 5);
      ctx.restore();
    }
  } else {
    // Lava stone cracks
    ctx.fillStyle = '#292524';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 97) % 512, (i * 53) % 512);
      ctx.lineTo(((i + 3) * 149) % 512, ((i + 5) * 83) % 512);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export type AmbientCueType =
  | 'lava_pop'
  | 'helicopter_pass'
  | 'meteor_whoosh'
  | 'shark_splash'
  | 'cyber_pass'
  | 'blizzard_wind'
  | 'castle_spook'
  | 'confetti_pop';

export interface BuiltArena {
  platformGroup: THREE.Group;
  surroundGroup: THREE.Group;
  platformRim: THREE.Mesh;
  iceOverlay: THREE.Mesh;
  halfIceOverlay: THREE.Mesh;
  animatedProps: Array<(time: number, dt: number) => void>;
  setRimCollapseState: (warningActive: boolean, collapsedTier: number, clockTime: number) => void;
  setDualPlatformMode: (enabled: boolean, scale: number, gapOffset: number) => void;
}

/**
 * Builds the playable platform and atmospheric 3D world scenery beyond the arena
 * so there is never an empty void box.
 */
export function buildArena(
  map: MapDef,
  maxAnisotropy: number,
  onAmbientCue?: (cue: AmbientCueType) => void,
): BuiltArena {
  const platformGroup = new THREE.Group();
  const surroundGroup = new THREE.Group();
  const animatedProps: Array<(time: number, dt: number) => void> = [];

  const tex = createPlatformTexture(map, maxAnisotropy);
  const topMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    roughness: map.id === 'kitchen' ? 0.2 : 0.68,
    metalness: map.id === 'space' ? 0.35 : 0.05,
  });

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(map.baseRadius, map.baseRadius * 0.92, 1.4, 48),
    [
      new THREE.MeshStandardMaterial({ color: map.rimColor, roughness: 0.45, metalness: 0.2 }),
      topMat,
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
    ],
  );
  deck.position.y = -0.7;
  deck.receiveShadow = true;
  platformGroup.add(deck);

  // Glossy translucent ice sheet overlay (shown during 'ice' debuff)
  const iceGeo = new THREE.CircleGeometry(map.baseRadius - 0.12, 48);
  iceGeo.rotateX(-Math.PI / 2);
  const iceOverlay = new THREE.Mesh(
    iceGeo,
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.32,
      roughness: 0.06,
      metalness: 0.25,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  iceOverlay.position.y = 0.032;
  iceOverlay.visible = false;
  platformGroup.add(iceOverlay);

  // Semicircular half-arena ice sheet overlay for Ice Peak's Flash Freeze event
  const halfIceGeo = new THREE.CircleGeometry(map.baseRadius - 0.12, 48, -Math.PI / 2, Math.PI);
  halfIceGeo.rotateX(-Math.PI / 2);
  const halfIceOverlay = new THREE.Mesh(
    halfIceGeo,
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.48,
      roughness: 0.04,
      metalness: 0.3,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
  );
  halfIceOverlay.position.y = 0.036;
  halfIceOverlay.visible = false;
  platformGroup.add(halfIceOverlay);

  // Tapered underside rock/base
  const underCone = new THREE.Mesh(
    new THREE.ConeGeometry(map.baseRadius * 0.88, 6.5, 18),
    new THREE.MeshStandardMaterial({
      color: map.hemiGroundColor,
      roughness: 0.85,
      flatShading: true,
    }),
  );
  underCone.rotation.x = Math.PI;
  underCone.position.y = -4.6;
  platformGroup.add(underCone);

  // Danger rim ring
  const rimMat = new THREE.MeshStandardMaterial({
    color: map.rimColor,
    emissive: map.rimColor,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const platformRim = new THREE.Mesh(
    new THREE.TorusGeometry(map.baseRadius - 0.1, 0.16, 10, 48),
    rimMat,
  );
  platformRim.rotation.x = Math.PI / 2;
  platformRim.position.y = 0.03;
  platformGroup.add(platformRim);

  // Outer crumbling rim ring segments (warning flashes bright red for 3s, then drops away)
  const crumblingRingMat = new THREE.MeshStandardMaterial({
    color: map.rimColor,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.45,
    metalness: 0.15,
  });
  const crumblingSegments: THREE.Mesh[] = [];
  const crumblingRimGroup = new THREE.Group();
  const segCount = 12;
  const arcSpan = (Math.PI * 2) / segCount;
  for (let s = 0; s < segCount; s++) {
    const segGeo = new THREE.CylinderGeometry(
      map.baseRadius,
      map.baseRadius * 0.96,
      0.55,
      8,
      1,
      false,
      s * arcSpan,
      arcSpan * 0.92,
    );
    const seg = new THREE.Mesh(segGeo, crumblingRingMat);
    seg.position.y = -0.22;
    crumblingRimGroup.add(seg);
    crumblingSegments.push(seg);
  }
  crumblingRimGroup.visible = false;
  platformGroup.add(crumblingRimGroup);

  const setRimCollapseState = (warningActive: boolean, collapsedTier: number, clockTime: number) => {
    if (!warningActive && collapsedTier <= 0) {
      crumblingRimGroup.visible = false;
      crumblingRingMat.emissive.setHex(0x000000);
      crumblingRingMat.emissiveIntensity = 0;
      return;
    }
    crumblingRimGroup.visible = true;
    if (warningActive) {
      const flash = 0.5 + 0.5 * Math.sin(clockTime * 18);
      crumblingRingMat.color.setHex(0xef4444);
      crumblingRingMat.emissive.setHex(0xdc2626);
      crumblingRingMat.emissiveIntensity = 0.4 + flash * 1.1;
      for (let i = 0; i < crumblingSegments.length; i++) {
        crumblingSegments[i].position.y = -0.22 + (Math.sin(clockTime * 28 + i) * 0.04);
        crumblingSegments[i].rotation.x = 0;
      }
    } else {
      crumblingRingMat.color.setHex(0x7f1d1d);
      crumblingRingMat.emissive.setHex(0x000000);
      crumblingRingMat.emissiveIntensity = 0;
      for (let i = 0; i < crumblingSegments.length; i++) {
        crumblingSegments[i].position.y = -12 - (i % 3) * 1.4;
        crumblingSegments[i].rotation.x = 0.45 * (i % 2 === 0 ? 1 : -1);
      }
    }
  };

  // Dual-platform twin decks (Blue at -gapOffset, Red at +gapOffset) for 1v1..4v4 team battles
  const dualPlatformsGroup = new THREE.Group();
  const buildTeamDeck = (teamColor: number) => {
    const g = new THREE.Group();
    const dMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(map.baseRadius, map.baseRadius * 0.92, 1.4, 48),
      [
        new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.4, metalness: 0.2 }),
        topMat,
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
      ],
    );
    dMesh.position.y = -0.7;
    dMesh.receiveShadow = true;
    const uCone = new THREE.Mesh(
      new THREE.ConeGeometry(map.baseRadius * 0.88, 6.5, 18),
      new THREE.MeshStandardMaterial({
        color: map.hemiGroundColor,
        roughness: 0.85,
        flatShading: true,
      }),
    );
    uCone.rotation.x = Math.PI;
    uCone.position.y = -4.6;
    const tRim = new THREE.Mesh(
      new THREE.TorusGeometry(map.baseRadius - 0.1, 0.22, 10, 48),
      new THREE.MeshStandardMaterial({
        color: teamColor,
        emissive: teamColor,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
    );
    tRim.rotation.x = Math.PI / 2;
    tRim.position.y = 0.04;
    g.add(dMesh, uCone, tRim);
    return g;
  };
  const blueDeck = buildTeamDeck(0x3b82f6);
  const redDeck = buildTeamDeck(0xef4444);
  dualPlatformsGroup.add(blueDeck, redDeck);
  dualPlatformsGroup.visible = false;
  surroundGroup.add(dualPlatformsGroup);

  const perimeterGroup = new THREE.Group();
  surroundGroup.add(perimeterGroup);
  let orbitRadiusScale = 1;
  const minSafeRadius = Math.max(36, map.baseRadius * 3.2);
  const isFrontCameraCorridor = (x: number, z: number) => z > 6 && Math.abs(x) < 24;

  const setDualPlatformMode = (enabled: boolean, scale: number, gapOffset: number) => {
    dualPlatformsGroup.visible = enabled;
    platformGroup.visible = !enabled;
    if (enabled) {
      blueDeck.position.set(-gapOffset, 0, 0);
      blueDeck.scale.set(scale, 1, scale);
      redDeck.position.set(gapOffset, 0, 0);
      redDeck.scale.set(scale, 1, scale);
      const requiredOuter = gapOffset + map.baseRadius * scale + 15;
      const ringScale = Math.max(1, requiredOuter / minSafeRadius);
      perimeterGroup.scale.setScalar(ringScale);
      orbitRadiusScale = ringScale;
    } else {
      perimeterGroup.scale.setScalar(1);
      orbitRadiusScale = 1;
    }
  };

  // Map-specific background scenery & ambient 3D animations (all static props safely outside arena & camera cone)
  if (map.id === 'kitchen') {
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(160, 32),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -14;
    surroundGroup.add(sea);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.35;
      const dist = minSafeRadius + 2 + (i % 2) * 6;
      const px = Math.cos(angle) * dist;
      const pz = Math.sin(angle) * dist;
      if (isFrontCameraCorridor(px, pz)) continue;
      const prop = new THREE.Group();
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 1.8, 3.8, 16),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf97316 : 0x38bdf8, roughness: 0.35 }),
      );
      const handle = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.25, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
      );
      handle.position.x = 2.0;
      prop.add(mug, handle);
      prop.position.set(px, -6.5 + (i % 2) * 1.2, pz);
      prop.rotation.y = angle;
      perimeterGroup.add(prop);
    }
  } else if (map.id === 'beach') {
    const ocean = new THREE.Mesh(
      new THREE.CircleGeometry(180, 48),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.18, metalness: 0.15 }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -4.8;
    surroundGroup.add(ocean);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.45;
      const r = minSafeRadius + 2 + (i % 2) * 6;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      if (isFrontCameraCorridor(px, pz)) continue;
      const island = new THREE.Group();
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(4.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: 0xfcd34d, roughness: 0.85 }),
      );
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.55, 5.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 }),
      );
      trunk.position.y = 3.2;
      trunk.rotation.z = 0.15;
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 1.4, 7),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }),
      );
      canopy.position.set(-0.4, 5.8, 0);
      island.add(mound, trunk, canopy);
      island.position.set(px, -5.2, pz);
      perimeterGroup.add(island);
    }

    const sharkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 });
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const sharks: Array<{ group: THREE.Group; radius: number; speed: number; offset: number }> = [];
    for (let i = 0; i < 2; i++) {
      const sg = new THREE.Group();
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.85, 4), sharkMat);
      fin.scale.set(0.32, 1, 1.25);
      fin.rotation.x = -0.22;
      fin.position.y = 0.55;
      const wake = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.8, 16), wakeMat);
      wake.rotation.x = -Math.PI / 2;
      wake.position.y = 0.05;
      sg.add(fin, wake);
      surroundGroup.add(sg);
      sharks.push({ group: sg, radius: 22 + i * 5.5, speed: i === 0 ? 0.36 : -0.3, offset: i * Math.PI });
    }
    let sharkSoundCd = 5;
    animatedProps.push((t, dt) => {
      sharkSoundCd -= dt;
      for (const s of sharks) {
        const rad = s.radius * orbitRadiusScale;
        const angle = t * s.speed + s.offset;
        const x = Math.cos(angle) * rad;
        const z = Math.sin(angle) * rad;
        s.group.position.set(x, -4.72 + Math.sin(t * 2.4 + s.offset) * 0.14, z);
        s.group.rotation.y = -angle + (s.speed > 0 ? 0 : Math.PI);
      }
      if (sharkSoundCd <= 0) {
        sharkSoundCd = 8.5 + Math.random() * 6;
        onAmbientCue?.('shark_splash');
      }
    });
  } else if (map.id === 'space') {
    const starGeo = new THREE.OctahedronGeometry(0.28, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const stars = new THREE.InstancedMesh(starGeo, starMat, 140);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 140; i++) {
      const theta = (i * 2.399) % (Math.PI * 2);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 140);
      const rad = 46 + (i % 5) * 10;
      dummy.position.set(
        rad * Math.sin(phi) * Math.cos(theta),
        rad * Math.cos(phi),
        rad * Math.sin(phi) * Math.sin(theta),
      );
      dummy.scale.setScalar(0.5 + (i % 4) * 0.35);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    surroundGroup.add(stars);

    const planet = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(7.5, 24, 20),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }),
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(10, 14.5, 36),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        roughness: 0.5,
      }),
    );
    ring.rotation.x = Math.PI * 0.42;
    planet.add(sphere, ring);
    planet.position.set(-34, 13, -48);
    perimeterGroup.add(planet);
    animatedProps.push((t) => {
      planet.rotation.y = t * 0.08;
    });

    const meteorHeadMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const meteorTailMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.65,
    });
    const meteors = [0, 1, 2].map((idx) => {
      const mg = new THREE.Group();
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), meteorHeadMat);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.8, 8), meteorTailMat);
      tail.rotation.z = Math.PI / 2;
      tail.position.x = -2.1;
      mg.add(rock, tail);
      mg.visible = false;
      surroundGroup.add(mg);
      return {
        group: mg,
        cooldown: 2 + idx * 3.4,
        active: false,
        progress: 0,
        startX: -42,
        startY: 16,
        startZ: -32,
        vx: 28,
        vy: -7,
        vz: 8,
      };
    });
    animatedProps.push((_t, dt) => {
      for (const m of meteors) {
        if (!m.active) {
          m.cooldown -= dt;
          if (m.cooldown <= 0) {
            m.active = true;
            m.progress = 0;
            const side = Math.random() < 0.5 ? -1 : 1;
            m.startX = side * 44;
            m.startY = 10 + Math.random() * 14;
            m.startZ = -24 - Math.random() * 20;
            m.vx = -side * (30 + Math.random() * 12);
            m.vy = -5 - Math.random() * 6;
            m.vz = (Math.random() - 0.5) * 14;
            m.group.rotation.y = Math.atan2(-m.vz, m.vx);
            m.group.visible = true;
            onAmbientCue?.('meteor_whoosh');
          }
        } else {
          m.progress += dt;
          m.group.position.set(
            m.startX + m.vx * m.progress,
            m.startY + m.vy * m.progress,
            m.startZ + m.vz * m.progress,
          );
          if (m.progress >= 2.6) {
            m.active = false;
            m.group.visible = false;
            m.cooldown = 4.5 + Math.random() * 5.5;
          }
        }
      }
    });
  } else if (map.id === 'rooftop') {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.5,
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = minSafeRadius + 4 + (i % 3) * 8;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      if (isFrontCameraCorridor(px, pz)) continue;
      const h = 18 + (i % 4) * 7;
      const bGroup = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.BoxGeometry(5.5, h, 5.5), towerMat);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 4.2), winMat);
      beacon.position.y = h / 2 + 0.25;
      bGroup.add(tower, beacon);
      bGroup.position.set(px, -h / 2 - 4.5 + (i % 3) * 1.5, pz);
      perimeterGroup.add(bGroup);
    }

    const heliBodyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.25 });
    const heliGlassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.15, metalness: 0.4 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    const skidMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 });
    const searchBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const searchBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const helis: Array<{
      group: THREE.Group;
      mainRotor: THREE.Group;
      tailRotor: THREE.Group;
      radius: number;
      speed: number;
      y: number;
      offset: number;
    }> = [];

    for (let i = 0; i < 2; i++) {
      const hg = new THREE.Group();
      const cabin = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 1.4, 6, 12), heliBodyMat);
      cabin.rotation.z = Math.PI / 2;
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), heliGlassMat);
      glass.position.set(0.7, 0.08, 0);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.5, 8), heliBodyMat);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-1.8, 0.18, 0);

      // Landing skids for grounded silhouette clarity
      for (const s of [-1, 1] as const) {
        const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8), skidMat);
        skid.rotation.z = Math.PI / 2;
        skid.position.set(0.05, -0.82, s * 0.52);
        hg.add(skid);
      }

      // Nose searchlight pod + visible translucent spotlight cone aimed down toward arena perimeter
      const lightPod = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), searchBulbMat);
      lightPod.position.set(0.78, -0.58, 0);
      const beamLen = 7.6;
      const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.1, beamLen, 18, 1, true), searchBeamMat);
      beamCone.position.set(0, -beamLen * 0.5, 0);
      const beamPivot = new THREE.Group();
      beamPivot.position.set(0.78, -0.58, 0);
      beamPivot.rotation.z = 0.24;
      beamPivot.rotation.x = i === 0 ? -0.34 : 0.34;
      beamPivot.add(beamCone);

      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 0.92, 0);
      const bladeA = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.05, 0.22), rotorMat);
      const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 3.6), rotorMat);
      mainRotor.add(bladeA, bladeB);

      const tailRotor = new THREE.Group();
      tailRotor.position.set(-2.95, 0.25, 0.2);
      const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.05), rotorMat);
      tailRotor.add(tBlade);

      hg.add(cabin, glass, tail, lightPod, beamPivot, mainRotor, tailRotor);
      hg.scale.setScalar(1.35);
      surroundGroup.add(hg);
      helis.push({
        group: hg,
        mainRotor,
        tailRotor,
        radius: 16.4 + i * 3.8,
        speed: i === 0 ? 0.38 : -0.3,
        y: 5.8 + i * 2.5,
        offset: i * 2.5,
      });
    }

    let heliSoundCd = 4.5;
    animatedProps.push((t, dt) => {
      heliSoundCd -= dt;
      for (const h of helis) {
        const rad = dualPlatformsGroup.visible ? (h.radius + 9.6) * orbitRadiusScale : h.radius;
        const ang = t * h.speed + h.offset;
        h.group.position.set(Math.cos(ang) * rad, h.y + Math.sin(t * 2 + h.offset) * 0.35, Math.sin(ang) * rad);
        h.group.rotation.y = -ang + (h.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
        h.mainRotor.rotation.y += dt * 28;
        h.tailRotor.rotation.z += dt * 32;
      }
      if (heliSoundCd <= 0) {
        heliSoundCd = 9 + Math.random() * 5;
        onAmbientCue?.('helicopter_pass');
      }
    });
  } else if (map.id === 'lava') {
    const lavaSea = new THREE.Mesh(
      new THREE.CircleGeometry(180, 48),
      new THREE.MeshStandardMaterial({
        color: 0xea580c,
        emissive: 0xdc2626,
        emissiveIntensity: 0.75,
        roughness: 0.35,
      }),
    );
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.y = -5.2;
    surroundGroup.add(lavaSea);

    // Jagged obsidian spires placed strictly outside arena perimeter & camera front corridor
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.85,
      flatShading: true,
    });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = minSafeRadius + 3 + (i % 2) * 7;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      if (isFrontCameraCorridor(px, pz)) continue;
      const h = 11 + (i % 3) * 3.5;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.8, h, 6), spireMat);
      spire.position.set(px, -4.5 + h * 0.32, pz);
      perimeterGroup.add(spire);
    }

    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xfacc15,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const bubbles = [0, 1, 2, 3, 4].map((i) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), bubbleMat);
      const a = (i / 5) * Math.PI * 2 + 0.5;
      const r = minSafeRadius * 0.72 + (i % 3) * 4;
      mesh.position.set(Math.cos(a) * r, -5.1, Math.sin(a) * r);
      perimeterGroup.add(mesh);
      return { mesh, phase: i * 0.65, speed: 0.32 + (i % 3) * 0.08 };
    });
    let lavaSoundCd = 2.5;
    animatedProps.push((_t, dt) => {
      lavaSoundCd -= dt;
      for (const b of bubbles) {
        b.phase += dt * b.speed;
        if (b.phase >= 1) {
          b.phase = 0;
          if (lavaSoundCd <= 0) {
            lavaSoundCd = 3.2 + Math.random() * 2.5;
            onAmbientCue?.('lava_pop');
          }
        }
        const s = 0.25 + Math.pow(b.phase, 1.4) * 1.45;
        b.mesh.scale.set(s, s * 0.72, s);
      }
    });
  } else if (map.id === 'cyber_arena') {
    const cyberFloor = new THREE.Mesh(
      new THREE.CircleGeometry(180, 48),
      new THREE.MeshStandardMaterial({
        color: 0x09061a,
        emissive: 0x1e1b4b,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      }),
    );
    cyberFloor.rotation.x = -Math.PI / 2;
    cyberFloor.position.y = -11;
    surroundGroup.add(cyberFloor);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.65 });
    const cyanNeon = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.25,
    });
    const pinkNeon = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xd946ef,
      emissiveIntensity: 1.25,
    });
    const holoRings: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dist = minSafeRadius + 3 + (i % 2) * 6;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      if (isFrontCameraCorridor(px, pz)) continue;
      const h = 15 + (i % 3) * 5;
      const pg = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 2.6), pillarMat);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.35, 2.75), i % 2 === 0 ? cyanNeon : pinkNeon);
      strip.position.y = h / 2 - 1.2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 24), i % 2 === 0 ? pinkNeon : cyanNeon);
      ring.position.y = h / 2 + 1.4;
      holoRings.push(ring);
      pg.add(pillar, strip, ring);
      pg.position.set(px, -6.5, pz);
      perimeterGroup.add(pg);
    }

    const cars: Array<{ group: THREE.Group; radius: number; speed: number; y: number; offset: number }> = [];
    for (let i = 0; i < 3; i++) {
      const cg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.15), pillarMat);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 1.05), i % 2 === 0 ? cyanNeon : pinkNeon);
      visor.position.set(0.35, 0.32, 0);
      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.6, 10), pinkNeon);
      thruster.rotation.z = Math.PI / 2;
      thruster.position.set(-1.35, 0, 0);
      cg.add(body, visor, thruster);
      surroundGroup.add(cg);
      cars.push({
        group: cg,
        radius: 25 + i * 4.5,
        speed: i % 2 === 0 ? 0.55 : -0.44,
        y: 6.2 + i * 2.2,
        offset: i * 2.1,
      });
    }
    let cyberCd = 4.2;
    animatedProps.push((t, dt) => {
      cyberCd -= dt;
      holoRings.forEach((r, idx) => {
        r.rotation.y = t * (idx % 2 === 0 ? 1.4 : -1.4);
        r.rotation.x = Math.sin(t * 1.2 + idx) * 0.35;
      });
      for (const c of cars) {
        const rad = c.radius * orbitRadiusScale;
        const ang = t * c.speed + c.offset;
        c.group.position.set(Math.cos(ang) * rad, c.y + Math.sin(t * 3 + c.offset) * 0.35, Math.sin(ang) * rad);
        c.group.rotation.y = -ang + (c.speed > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      if (cyberCd <= 0) {
        cyberCd = 7.5 + Math.random() * 5;
        onAmbientCue?.('cyber_pass');
      }
    });
  } else if (map.id === 'ice_peak') {
    const glacierFloor = new THREE.Mesh(
      new THREE.CircleGeometry(180, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.25, metalness: 0.15 }),
    );
    glacierFloor.rotation.x = -Math.PI / 2;
    glacierFloor.position.y = -11;
    surroundGroup.add(glacierFloor);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, flatShading: true });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.15,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = minSafeRadius + 2 + (i % 3) * 6;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      if (isFrontCameraCorridor(px, pz)) continue;
      const h = 14 + (i % 4) * 4.5;
      const peak = new THREE.Group();
      const base = new THREE.Mesh(new THREE.ConeGeometry(4.6, h, 6), rockMat);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.4, h * 0.48, 6), snowMat);
      cap.position.y = h * 0.28;
      peak.add(base, cap);
      peak.position.set(px, -6.5, pz);
      perimeterGroup.add(peak);
      if (i % 2 === 0) {
        const cDist = dist - 2.5;
        const cx = Math.cos(a + 0.22) * cDist;
        const cz = Math.sin(a + 0.22) * cDist;
        if (!isFrontCameraCorridor(cx, cz)) {
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), crystalMat);
          crystal.scale.set(0.7, 2.2, 0.7);
          crystal.position.set(cx, -4.5, cz);
          perimeterGroup.add(crystal);
        }
      }
    }

    const flakes = Array.from({ length: 48 }, (_, idx) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), snowMat);
      const x = ((idx * 37) % 34) - 17;
      const z = ((idx * 53) % 34) - 17;
      const y = 3.5 + ((idx * 0.55) % 12);
      m.position.set(x, y, z);
      surroundGroup.add(m);
      return { mesh: m, speedY: 2.2 + (idx % 4) * 0.65, driftX: 1.4 + (idx % 3) * 0.5 };
    });
    let blizzardCd = 5.5;
    animatedProps.push((t, dt) => {
      blizzardCd -= dt;
      for (const f of flakes) {
        f.mesh.position.y -= f.speedY * dt;
        f.mesh.position.x += Math.sin(t + f.mesh.position.y) * f.driftX * dt;
        if (f.mesh.position.y < -4) {
          f.mesh.position.y = 14;
        }
      }
      if (blizzardCd <= 0) {
        blizzardCd = 9 + Math.random() * 6;
        onAmbientCue?.('blizzard_wind');
      }
    });
  } else if (map.id === 'abandoned_castle') {
    const moatFloor = new THREE.Mesh(
      new THREE.CircleGeometry(180, 40),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
    );
    moatFloor.rotation.x = -Math.PI / 2;
    moatFloor.position.y = -11;
    surroundGroup.add(moatFloor);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.88, flatShading: true });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.75 });
    const torchMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xfacc15,
      emissiveIntensity: 1.35,
    });
    const torches: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const dist = minSafeRadius + 2 + (i % 2) * 5;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      if (isFrontCameraCorridor(px, pz)) continue;
      const tg = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 16, 10), stoneMat);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.5, 10), roofMat);
      spire.position.y = 10.7;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 6), torchMat);
      flame.position.set(0, 7.2, -3.1);
      torches.push(flame);
      tg.add(tower, spire, flame);
      tg.position.set(px, -5.5, pz);
      tg.lookAt(0, -5.5, 0);
      perimeterGroup.add(tg);
    }

    const batMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.7 });
    const ghostMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x67e8f9,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.42,
    });
    const bats = Array.from({ length: 5 }, (_, idx) => {
      const bg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), batMat);
      const wL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.35), batMat);
      wL.position.x = -0.45;
      const wR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.35), batMat);
      wR.position.x = 0.45;
      bg.add(body, wL, wR);
      surroundGroup.add(bg);
      return { group: bg, wL, wR, radius: 22 + idx * 2.2, speed: 0.55 + idx * 0.08, y: 6.8 + (idx % 3) * 1.6, offset: idx * 1.3 };
    });
    const ghosts = Array.from({ length: 2 }, (_, idx) => {
      const gm = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 1.3, 6, 10), ghostMat);
      surroundGroup.add(gm);
      return { mesh: gm, radius: 26 + idx * 4, speed: idx === 0 ? -0.25 : 0.22, offset: idx * Math.PI };
    });
    let spookCd = 6;
    animatedProps.push((t, dt) => {
      spookCd -= dt;
      for (const fl of torches) {
        const s = 0.85 + Math.sin(t * 16 + fl.position.x) * 0.22;
        fl.scale.set(1, s, 1);
      }
      for (const b of bats) {
        const rad = b.radius * orbitRadiusScale;
        const ang = t * b.speed + b.offset;
        b.group.position.set(Math.cos(ang) * rad, b.y + Math.sin(t * 4 + b.offset) * 0.6, Math.sin(ang) * rad);
        b.group.rotation.y = -ang;
        const flap = Math.sin(t * 16 + b.offset) * 0.55;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;
      }
      for (const gh of ghosts) {
        const rad = gh.radius * orbitRadiusScale;
        const ang = t * gh.speed + gh.offset;
        gh.mesh.position.set(Math.cos(ang) * rad, 3.8 + Math.sin(t * 2 + gh.offset) * 1.2, Math.sin(ang) * rad);
        gh.mesh.rotation.y = -ang;
      }
      if (spookCd <= 0) {
        spookCd = 9.5 + Math.random() * 5;
        onAmbientCue?.('castle_spook');
      }
    });
  } else if (map.id === 'candy_land') {
    const syrupSea = new THREE.Mesh(
      new THREE.CircleGeometry(180, 48),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 }),
    );
    syrupSea.rotation.x = -Math.PI / 2;
    syrupSea.position.y = -11;
    surroundGroup.add(syrupSea);

    // Giant lollipops strictly pushed outside max arena perimeter & away from camera sightline
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const lolliColors = [0xf43f5e, 0x22d3ee, 0xfacc15, 0xa855f7, 0x4ade80];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const dist = minSafeRadius + 2 + (i % 2) * 6;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      if (isFrontCameraCorridor(px, pz)) continue;
      const lg = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 11, 10), stickMat);
      const candy = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.6, 0.85, 20),
        new THREE.MeshStandardMaterial({ color: lolliColors[i % lolliColors.length], roughness: 0.25 }),
      );
      candy.rotation.x = Math.PI / 2;
      candy.position.y = 6.2;
      lg.add(stick, candy);
      lg.position.set(px, -6.5 + (i % 2) * 1.2, pz);
      lg.lookAt(0, lg.position.y, 0);
      perimeterGroup.add(lg);
    }

    const balloons = Array.from({ length: 4 }, (_, idx) => {
      const bg = new THREE.Group();
      const env = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 16, 12),
        new THREE.MeshStandardMaterial({ color: lolliColors[idx % lolliColors.length], roughness: 0.35 }),
      );
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.6, 0.75),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 }),
      );
      basket.position.y = -2.4;
      bg.add(env, basket);
      surroundGroup.add(bg);
      return { group: bg, radius: 26 + idx * 4.2, speed: idx % 2 === 0 ? 0.22 : -0.18, y: 9.5 + idx * 1.4, offset: idx * 1.6 };
    });
    let candyCd = 5.5;
    animatedProps.push((t, dt) => {
      candyCd -= dt;
      for (const b of balloons) {
        const rad = b.radius * orbitRadiusScale;
        const ang = t * b.speed + b.offset;
        b.group.position.set(Math.cos(ang) * rad, b.y + Math.sin(t * 1.6 + b.offset) * 0.7, Math.sin(ang) * rad);
      }
      if (candyCd <= 0) {
        candyCd = 8.5 + Math.random() * 5;
        onAmbientCue?.('confetti_pop');
      }
    });
  }

  return {
    platformGroup,
    surroundGroup,
    platformRim,
    iceOverlay,
    halfIceOverlay,
    animatedProps,
    setRimCollapseState,
    setDualPlatformMode,
  };
}

export interface PodiumPedestalSlot {
  place: 1 | 2 | 3;
  x: number;
  z: number;
  topY: number;
}

export function buildPodiumStage(): {
  group: THREE.Group;
  pedestals: PodiumPedestalSlot[];
  applyOutcomeTheme: (victory: boolean) => void;
  updateFx: (time: number, dt: number, victory: boolean) => number;
} {
  const group = new THREE.Group();
  const baseH = 0.32;

  const daisMat = new THREE.MeshStandardMaterial({
    color: 0x0f2557,
    roughness: 0.35,
    metalness: 0.25,
  });
  const dais = new THREE.Mesh(new THREE.BoxGeometry(9.2, baseH, 3.8), daisMat);
  dais.position.set(0, baseH / 2, 0.15);
  dais.receiveShadow = true;
  group.add(dais);

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const trim = new THREE.Mesh(new THREE.BoxGeometry(9.35, 0.08, 3.95), trimMat);
  trim.position.set(0, baseH - 0.02, 0.15);
  group.add(trim);

  const specs: Array<{
    place: 1 | 2 | 3;
    x: number;
    z: number;
    height: number;
  }> = [
    { place: 1, x: 0, z: -0.05, height: 1.55 },
    { place: 2, x: -2.45, z: 0.32, height: 1.08 },
    { place: 3, x: 2.45, z: 0.32, height: 0.78 },
  ];

  const pedestals: PodiumPedestalSlot[] = [];
  const bodyMats: THREE.MeshStandardMaterial[] = [];
  const capMats: THREE.MeshStandardMaterial[] = [];
  const badgeCanvases: Array<{
    place: 1 | 2 | 3;
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
  }> = [];

  for (const spec of specs) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.32,
      metalness: 0.28,
    });
    bodyMats.push(bodyMat);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.24, spec.height, 24),
      bodyMat,
    );
    body.position.set(spec.x, baseH + spec.height / 2, spec.z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.35,
    });
    capMats.push(capMat);
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.18, 0.1, 24),
      capMat,
    );
    const topY = baseH + spec.height + 0.05;
    topCap.position.set(spec.x, topY - 0.05, spec.z);
    topCap.receiveShadow = true;
    group.add(topCap);

    // Front place badge texture (white 1, 2, 3 numeral on uniform blue/red badge)
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 128;
    badgeCanvas.height = 128;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    badgeCanvases.push({ place: spec.place, canvas: badgeCanvas, tex: badgeTex });

    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.72),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true }),
    );
    badge.position.set(spec.x, baseH + spec.height * 0.52, spec.z + 1.21);
    group.add(badge);

    pedestals.push({
      place: spec.place,
      x: spec.x,
      z: spec.z,
      topY,
    });
  }

  // Victory stage FX: volumetric spotlight god-rays + rotating golden halo
  const victoryFxGroup = new THREE.Group();
  const rayGeo = new THREE.CylinderGeometry(0.22, 1.65, 7.4, 18, 1, true);
  const victoryRays: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];
  const raySpecs = [
    { x: 0, z: -0.05, color: 0xfef08a, rotZ: 0, phase: 0 },
    { x: -2.45, z: 0.32, color: 0x60a5fa, rotZ: 0.18, phase: 1.4 },
    { x: 2.45, z: 0.32, color: 0x38bdf8, rotZ: -0.18, phase: 2.8 },
    { x: 0, z: 0.2, color: 0x93c5fd, rotZ: 0.08, phase: 4.1 },
  ];
  for (const rs of raySpecs) {
    const rayMat = new THREE.MeshBasicMaterial({
      color: rs.color,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(rs.x, 4.2, rs.z);
    ray.rotation.z = rs.rotZ;
    victoryFxGroup.add(ray);
    victoryRays.push({ mesh: ray, baseRotZ: rs.rotZ, phase: rs.phase });
  }

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const goldenHalo = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.065, 8, 48), haloMat);
  goldenHalo.rotation.x = Math.PI / 2;
  goldenHalo.position.set(0, baseH + 0.06, 0.1);
  victoryFxGroup.add(goldenHalo);

  const centerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.34, 0.045, 8, 36),
    haloMat,
  );
  centerRing.rotation.x = Math.PI / 2;
  centerRing.position.set(0, baseH + 1.56, -0.05);
  victoryFxGroup.add(centerRing);
  group.add(victoryFxGroup);

  // Defeat stage FX: flickering crimson warning beam + jagged background lightning bolts
  const defeatFxGroup = new THREE.Group();
  const defeatBeamMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const defeatBeam = new THREE.Mesh(rayGeo, defeatBeamMat);
  defeatBeam.position.set(0, 4.2, -0.05);
  defeatFxGroup.add(defeatBeam);

  const lightningBolts: Array<{ grp: THREE.Group; mat: THREE.MeshBasicMaterial }> = [];
  const boltXPositions = [-4.2, 0.4, 4.3];
  for (let bIdx = 0; bIdx < boltXPositions.length; bIdx++) {
    const boltGrp = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xfecaca,
      transparent: true,
      opacity: 0,
    });
    const segCoords: Array<[number, number, number, number]> = [
      [0, 5.2, 1.35, 0.38],
      [-0.25, 4.05, 1.35, -0.44],
      [0.24, 2.95, 1.35, 0.36],
      [-0.22, 1.85, 1.35, -0.4],
    ];
    for (const [sx, sy, len, rz] of segCoords) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.14, len, 0.14), boltMat);
      seg.position.set(sx, sy, 0);
      seg.rotation.z = rz;
      boltGrp.add(seg);
    }
    boltGrp.position.set(boltXPositions[bIdx], 0.4, -3.9 - (bIdx % 2) * 0.7);
    boltGrp.visible = false;
    defeatFxGroup.add(boltGrp);
    lightningBolts.push({ grp: boltGrp, mat: boltMat });
  }
  defeatFxGroup.visible = false;
  group.add(defeatFxGroup);

  let lightningCooldown = 0.65;
  let lightningFlash = 0;
  let activeBoltIdx = 0;

  const applyOutcomeTheme = (victory: boolean) => {
    victoryFxGroup.visible = victory;
    defeatFxGroup.visible = !victory;
    lightningCooldown = 0.35;
    lightningFlash = victory ? 0 : 0.85;

    if (victory) {
      daisMat.color.setHex(0x0f2557);
      trimMat.color.setHex(0x60a5fa);
      trimMat.emissive.setHex(0x2563eb);
      for (const m of bodyMats) {
        m.color.setHex(0x2563eb);
      }
      for (const c of capMats) {
        c.color.setHex(0x60a5fa);
        c.emissive.setHex(0x1d4ed8);
      }
    } else {
      daisMat.color.setHex(0x3b0909);
      trimMat.color.setHex(0xf87171);
      trimMat.emissive.setHex(0xdc2626);
      for (const m of bodyMats) {
        m.color.setHex(0xdc2626);
      }
      for (const c of capMats) {
        c.color.setHex(0xf87171);
        c.emissive.setHex(0x991b1b);
      }
    }

    for (const b of badgeCanvases) {
      const bctx = b.canvas.getContext('2d')!;
      bctx.clearRect(0, 0, 128, 128);
      bctx.fillStyle = victory ? '#1e3a8a' : '#7f1d1d';
      bctx.beginPath();
      bctx.arc(64, 64, 54, 0, Math.PI * 2);
      bctx.fill();
      bctx.lineWidth = 7;
      bctx.strokeStyle = victory ? '#93c5fd' : '#fca5a5';
      bctx.stroke();
      bctx.fillStyle = '#ffffff';
      bctx.font = '900 70px Arial, sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText(String(b.place), 64, 68);
      b.tex.needsUpdate = true;
    }
  };

  const updateFx = (time: number, dt: number, victory: boolean): number => {
    if (victory) {
      goldenHalo.rotation.z += dt * 0.9;
      centerRing.rotation.z -= dt * 1.4;
      haloMat.emissiveIntensity = 0.75 + Math.sin(time * 4.2) * 0.25;
      for (const r of victoryRays) {
        r.mesh.rotation.z = r.baseRotZ + Math.sin(time * 1.15 + r.phase) * 0.08;
        (r.mesh.material as THREE.MeshBasicMaterial).opacity =
          0.11 + Math.sin(time * 2.4 + r.phase) * 0.04;
      }
      return 0;
    }

    // Defeat flickering beam + dramatic background lightning bolts
    const flicker = 0.08 + Math.abs(Math.sin(time * 11.5)) * 0.1 + Math.sin(time * 31) * 0.03;
    defeatBeamMat.opacity = Math.max(0.05, flicker);
    defeatBeam.rotation.z = Math.sin(time * 1.8) * 0.12;

    lightningCooldown -= dt;
    if (lightningCooldown <= 0) {
      lightningCooldown = 1.15 + Math.random() * 1.4;
      lightningFlash = 1;
      activeBoltIdx = (activeBoltIdx + 1) % lightningBolts.length;
    }
    lightningFlash = Math.max(0, lightningFlash - dt * 3.8);

    for (let i = 0; i < lightningBolts.length; i++) {
      const bolt = lightningBolts[i];
      const show = i === activeBoltIdx && lightningFlash > 0.05;
      bolt.grp.visible = show;
      if (show) {
        bolt.mat.opacity = Math.min(1, lightningFlash * 1.25);
      }
    }
    return lightningFlash;
  };

  applyOutcomeTheme(true);

  return { group, pedestals, applyOutcomeTheme, updateFx };
}

// ===== 3D ANIMATED PETS =====

export interface PetRig {
  root: THREE.Group;
  animate: (time: number, dt: number) => void;
}

export function buildPetRig(petId: PetId): PetRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shadow = createContactShadow(0.36);
  shadow.material = (shadow.material as THREE.MeshBasicMaterial).clone();
  (shadow.material as THREE.MeshBasicMaterial).opacity = 0.45;
  root.add(shadow);

  let animFn: (time: number, dt: number) => void = () => {};

  if (petId === 'pet_ninja_sushi') {
    const bunMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    const pattyMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3 });
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.25, roughness: 0.35 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

    const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.11, 16), bunMat);
    botBun.position.y = -0.11;
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16), pattyMat);
    patty.position.y = 0;
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.5), cheeseMat);
    cheese.position.y = 0.07;
    cheese.rotation.y = Math.PI / 4;
    const lettuce = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 6, 14), lettuceMat);
    lettuce.rotation.x = Math.PI / 2;
    lettuce.position.y = 0.1;
    const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), bunMat);
    topBun.position.y = 0.11;

    // Cute eyes on top bun
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
      eye.position.set(s * 0.12, 0.21, 0.26);
      body.add(eye);
    }

    // Flapping angel wings
    const wingL = new THREE.Group();
    wingL.position.set(-0.34, 0.08, -0.02);
    const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.22), wingMat);
    wingMeshL.position.x = -0.17;
    wingL.add(wingMeshL);

    const wingR = new THREE.Group();
    wingR.position.set(0.34, 0.08, -0.02);
    const wingMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.22), wingMat);
    wingMeshR.position.x = 0.17;
    wingR.add(wingMeshR);

    body.add(botBun, patty, cheese, lettuce, topBun, wingL, wingR);
    body.position.y = 0.72;

    animFn = (t) => {
      body.position.y = 0.72 + Math.sin(t * 4.5) * 0.14;
      const flap = Math.sin(t * 14) * 0.58;
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
      body.rotation.z = Math.sin(t * 2.4) * 0.08;
    };
  } else if (petId === 'pet_mini_ufo') {
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const glazeMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 0.35, roughness: 0.2 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.85, roughness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });

    const dough = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.14, 14, 24), doughMat);
    dough.rotation.x = Math.PI / 2;
    const glaze = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.125, 14, 24), glazeMat);
    glaze.rotation.x = Math.PI / 2;
    glaze.position.y = 0.04;

    const coreEye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), cyanMat);
    coreEye.position.set(0, 0.02, 0.18);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), darkMat);
    mast.position.y = 0.18;

    const rotor = new THREE.Group();
    rotor.position.y = 0.29;
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.024, 0.09), cyanMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.76), cyanMat);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), darkMat);
    rotor.add(bladeA, bladeB, hub);

    body.add(dough, glaze, coreEye, mast, rotor);
    body.position.y = 0.85;

    animFn = (t, dt) => {
      rotor.rotation.y += dt * 18;
      body.position.y = 0.85 + Math.sin(t * 3.8) * 0.12;
      body.rotation.x = Math.sin(t * 2.2) * 0.08;
    };
  } else if (petId === 'pet_fire_phoenix' || petId === 'pet_cyber_phoenix') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const flameTipMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.25,
      roughness: 0.15,
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.5 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xffffff, emissiveIntensity: 1 });

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), bodyMat);
    const flameHair = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), flameTipMat);
    flameHair.position.y = 0.34;
    for (const s of [-1, 1] as const) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), hornMat);
      horn.position.set(s * 0.18, 0.24, 0.04);
      horn.rotation.z = -s * 0.5;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
      eye.position.set(s * 0.1, 0.05, 0.24);
      body.add(horn, eye);
    }

    const orbit = new THREE.Group();
    const embers: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const em = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), flameTipMat);
      orbit.add(em);
      embers.push(em);
    }

    body.add(sphere, flameHair, orbit);
    body.position.y = 0.78;

    animFn = (t) => {
      body.position.y = 0.78 + Math.sin(t * 5.2) * 0.14;
      flameHair.scale.y = 0.9 + Math.sin(t * 14) * 0.18;
      orbit.rotation.y = t * 4.2;
      embers.forEach((em, idx) => {
        const a = (idx / 3) * Math.PI * 2;
        em.position.set(Math.cos(a) * 0.42, Math.sin(t * 6 + idx) * 0.1, Math.sin(a) * 0.42);
      });
    };
  } else if (
    petId === 'pet_cyber_dog' ||
    petId === 'pet_pirate_parrot' ||
    petId === 'pet_space_axolotl'
  ) {
    const rocketMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.25 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const catMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.5 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
    });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf97316,
      emissiveIntensity: 1.3,
    });

    const rocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.38, 8, 12), whiteMat);
    rocket.rotation.x = Math.PI / 2;
    rocket.position.y = -0.08;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 12), rocketMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.08, 0.35);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, -0.08, -0.4);

    // Cat sitting in mini-rocket saddle
    const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), catMat);
    catHead.position.set(0, 0.18, 0.04);
    for (const s of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), catMat);
      ear.position.set(s * 0.11, 0.34, 0.04);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      );
      eye.position.set(s * 0.075, 0.2, 0.2);
      body.add(ear, eye);
    }
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), glassMat);
    helmet.position.set(0, 0.19, 0.04);

    body.add(rocket, nose, flame, catHead, helmet);
    body.position.y = 0.84;

    animFn = (t) => {
      body.position.y = 0.84 + Math.sin(t * 4.2) * 0.13;
      body.rotation.z = Math.sin(t * 3.0) * 0.1;
      flame.scale.set(1, 0.85 + Math.sin(t * 24) * 0.25, 1);
    };
  } else if (petId === 'pet_disco_ball') {
    // Exotic Disco Ball Pet (100% Character Index reward): Faceted chrome-neon sphere, rainbow mirrors & rotating beams
    const chromeCoreMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      metalness: 0.92,
      roughness: 0.1,
    });
    const ballGroup = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 16), chromeCoreMat);
    ballGroup.add(core);

    const tileColors = [0x00ff88, 0x00d2ff, 0xfde047, 0xf472b6, 0xa855f7, 0xffffff];
    const tileMats = tileColors.map(
      (col, idx) =>
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: idx === 5 ? 0.3 : 0.75,
          metalness: 0.85,
          roughness: 0.12,
        }),
    );
    const tileGeo = new THREE.BoxGeometry(0.072, 0.072, 0.022);
    const rings = [
      { lat: -0.95, count: 7 },
      { lat: -0.48, count: 11 },
      { lat: 0, count: 13 },
      { lat: 0.48, count: 11 },
      { lat: 0.95, count: 7 },
    ];
    let tIdx = 0;
    for (const r of rings) {
      const ringRad = Math.cos(r.lat) * 0.288;
      const ringY = Math.sin(r.lat) * 0.288;
      for (let i = 0; i < r.count; i++) {
        const ang = (i / r.count) * Math.PI * 2;
        const tile = new THREE.Mesh(tileGeo, tileMats[tIdx % tileMats.length]);
        tile.position.set(Math.cos(ang) * ringRad, ringY, Math.sin(ang) * ringRad);
        tile.lookAt(tile.position.clone().multiplyScalar(2));
        ballGroup.add(tile);
        tIdx++;
      }
    }

    // Hanging chrome eyelet + rotating neon light ring + sparkles
    const eyelet = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.018, 8, 18),
      chromeCoreMat,
    );
    eyelet.position.y = 0.31;
    ballGroup.add(eyelet);

    const beamGroup = new THREE.Group();
    const beamColors = [0x00ff88, 0x00d2ff, 0xf472b6, 0xfde047];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const beamMat = new THREE.MeshBasicMaterial({
        color: beamColors[i],
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 8, 1, true), beamMat);
      beam.position.set(Math.cos(ang) * 0.4, 0, Math.sin(ang) * 0.4);
      beam.rotation.z = Math.PI / 2;
      beam.rotation.y = -ang;
      beamGroup.add(beam);
    }

    const sparkleGroup = new THREE.Group();
    const sparkles: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055, 0),
        tileMats[i % tileMats.length],
      );
      sparkleGroup.add(sp);
      sparkles.push(sp);
    }

    body.add(ballGroup, beamGroup, sparkleGroup);
    body.position.y = 0.78;

    animFn = (t, dt) => {
      body.position.y = 0.78 + Math.sin(t * 4.4) * 0.13;
      ballGroup.rotation.y += dt * 2.2;
      ballGroup.rotation.z = Math.sin(t * 2.1) * 0.14;
      beamGroup.rotation.y -= dt * 3.1;
      beamGroup.rotation.x = Math.sin(t * 2.6) * 0.25;
      sparkleGroup.rotation.y = t * 3.4;
      sparkles.forEach((sp, idx) => {
        const a = (idx / 4) * Math.PI * 2;
        sp.position.set(Math.cos(a) * 0.45, Math.sin(t * 5.2 + idx * 1.4) * 0.16, Math.sin(a) * 0.45);
        sp.rotation.y += dt * 4;
      });
    };
  } else {
    // pet_crown_slime (Golden Crown Slime - Exclusive Day 7 Calendar reward)
    const slimeMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.2,
      transparent: true,
      opacity: 0.92,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      metalness: 0.88,
      roughness: 0.16,
    });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });

    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), slimeMat);
    blob.scale.set(1.12, 0.86, 1.12);
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMat);
      eye.position.set(s * 0.12, 0.04, 0.3);
      body.add(eye);
    }

    const crownGroup = new THREE.Group();
    crownGroup.position.y = 0.28;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.1, 14), goldMat);
    crownGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 6), goldMat);
      tip.position.set(Math.cos(ang) * 0.14, 0.08, Math.sin(ang) * 0.14);
      crownGroup.add(tip);
    }

    body.add(blob, crownGroup);
    body.position.y = 0.54;

    animFn = (t) => {
      const bounce = Math.abs(Math.sin(t * 4.8));
      body.position.y = 0.46 + bounce * 0.28;
      const squash = 1 + (1 - bounce) * 0.16;
      blob.scale.set(1.12 * squash, 0.86 / Math.sqrt(squash), 1.12 * squash);
      crownGroup.position.y = 0.24 + (1 / squash) * 0.06;
    };
  }

  body.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = true;
  });

  return {
    root,
    animate: animFn,
  };
}

// ===== 9-MAP INTERACTIVE EVENT 3D HAZARDS =====

export function buildPanWarningStripMesh(radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2.05, 3.1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.045;
  return mesh;
}

export function buildRollingPanMesh(): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.3,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xef4444,
    emissiveIntensity: 1.15,
    roughness: 0.22,
  });
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.38, 0.42, 24), ironMat);
  pan.position.y = 0.36;
  const hotRim = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.09, 8, 28), glowMat);
  hotRim.rotation.x = Math.PI / 2;
  hotRim.position.y = 0.56;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 10), ironMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(2.15, 0.52, 0);
  g.add(pan, hotRim, handle);
  return g;
}

export function buildGeyserWarningCircleMesh(radius: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius * 0.45, radius, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.05;
  return mesh;
}

export function buildLavaGeyserMesh(radius: number): THREE.Group {
  const g = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf97316,
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.88,
    roughness: 0.15,
  });
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.0,
    transparent: true,
    opacity: 0.56,
    roughness: 0.25,
  });
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.72, 7.2, 18), coreMat);
  inner.position.y = 3.6;
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 0.98, 6.2, 18), outerMat);
  outer.position.y = 3.1;
  g.add(inner, outer);
  return g;
}

export function buildTidalWaveMesh(width: number): THREE.Group {
  const g = new THREE.Group();
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.74,
    roughness: 0.16,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, width), waterMat);
  body.position.y = 1.2;
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, width, 14), foamMat);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0.35, 2.45, 0);
  g.add(body, crest);
  return g;
}

export function buildLaserBeamMesh(length: number): THREE.Group {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xff1f5a,
    emissiveIntensity: 1.5,
    roughness: 0.1,
  });
  const nodeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.8,
    roughness: 0.25,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, length, 10), beamMat);
  beam.rotation.x = Math.PI / 2;
  beam.position.y = 0.62;
  for (const s of [-1, 1] as const) {
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.9, 10), nodeMat);
    emitter.position.set(0, 0.45, s * (length * 0.5));
    g.add(emitter);
  }
  g.add(beam);
  return g;
}

export function buildCastleGhostMesh(): THREE.Group {
  const g = new THREE.Group();
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: 0x67e8f9,
    emissiveIntensity: 0.78,
    transparent: true,
    opacity: 0.68,
    roughness: 0.22,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.3,
  });
  const dome = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.75, 8, 14), ghostMat);
  dome.position.y = 1.15;
  for (const s of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
    eye.position.set(s * 0.16, 1.38, 0.39);
    g.add(eye);
  }
  g.add(dome);
  return g;
}

export function buildCaramelPuddleMesh(radius: number): THREE.Group {
  const g = new THREE.Group();
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.18,
    transparent: true,
    opacity: 0.88,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, 0.06, 22), puddleMat);
  disc.position.y = 0.035;
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.22, 10, 8), puddleMat);
  bubble.position.set(radius * 0.32, 0.12, -radius * 0.2);
  g.add(disc, bubble);
  return g;
}

export function buildMegaColaMesh(): THREE.Group {
  const g = new THREE.Group();
  const bottleMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.25,
  });
  const labelMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.85, 16), bottleMat);
  body.position.y = 0.65;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.345, 0.32, 16), labelMat);
  label.position.y = 0.68;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 0.26, 14), bottleMat);
  neck.position.y = 1.18;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), capMat);
  cap.position.y = 1.35;
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.055, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.78 }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.58;
  g.add(body, label, neck, cap, halo);
  return g;
}

export function buildClassicSphereBombCore(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.68,
    roughness: 0.32,
  });
  const darkCollarMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    metalness: 0.72,
    roughness: 0.34,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xd6b37c,
    roughness: 0.85,
    metalness: 0.05,
  });
  const sparkOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.95,
  });
  const sparkCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff1e1e,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Main metallic cartoon bomb sphere
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), steelMat);
  sphere.position.y = 0.44;
  sphere.castShadow = true;

  // Cylindrical top neck collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.14, 16), darkCollarMat);
  collar.position.y = 0.85;
  collar.castShadow = true;

  // Top collar metallic lip rim
  const collarLip = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 8, 18), steelMat);
  collarLip.rotation.x = Math.PI / 2;
  collarLip.position.y = 0.91;

  // Curved rope fuse emerging from the collar
  const fuseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.9, 0),
    new THREE.Vector3(0.05, 1.07, 0.02),
    new THREE.Vector3(0.17, 1.18, 0.05),
    new THREE.Vector3(0.28, 1.13, 0.06),
  ]);
  const fuseRope = new THREE.Mesh(new THREE.TubeGeometry(fuseCurve, 14, 0.032, 8, false), ropeMat);

  // Burning orange-yellow spark cluster at fuse tip
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(0.28, 1.13, 0.06);
  const sparkOuter = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), sparkOuterMat);
  const sparkInner = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), sparkCoreMat);
  const sparkCross = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), sparkCoreMat);
  sparkCross.rotation.set(0.5, 0.7, 0.4);
  sparkGroup.add(sparkOuter, sparkInner, sparkCross);

  // Pulsing red warning indicator dome on bomb front
  const warningLamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), lampMat);
  warningLamp.position.set(0, 0.5, 0.39);
  const lampBezel = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16), darkCollarMat);
  lampBezel.position.set(0, 0.5, 0.39);

  g.add(sphere, collar, collarLip, fuseRope, sparkGroup, warningLamp, lampBezel);
  g.scale.setScalar(scale);
  g.userData.spark = sparkGroup;
  g.userData.warningLamp = warningLamp;
  g.userData.lampMat = lampMat;
  return g;
}

export function animateClassicBombFx(bombGroup: THREE.Object3D, time: number): void {
  const spark = bombGroup.userData.spark as THREE.Object3D | undefined;
  if (spark) {
    const flicker = 0.85 + Math.sin(time * 28) * 0.25 + Math.cos(time * 43) * 0.15;
    spark.scale.setScalar(Math.max(0.65, flicker));
    spark.rotation.y = time * 9.5;
    spark.rotation.z = time * 6.5;
  }
  const lampMat = bombGroup.userData.lampMat as THREE.MeshStandardMaterial | undefined;
  const pulse = 0.5 + 0.5 * Math.sin(time * 11);
  if (lampMat) {
    lampMat.emissiveIntensity = 0.65 + pulse * 1.9;
  }
  const dangerRing = bombGroup.userData.pulseRing as THREE.Mesh | undefined;
  if (dangerRing) {
    const ringScale = 0.92 + pulse * 0.18;
    dangerRing.scale.set(ringScale, ringScale, 1);
    const rMat = dangerRing.material as THREE.MeshBasicMaterial;
    if (rMat) rMat.opacity = 0.45 + pulse * 0.48;
  }
}

export function buildBurgerBombMesh(): THREE.Group {
  const g = buildClassicSphereBombCore(1.0);
  const dangerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.055, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85 }),
  );
  dangerRing.rotation.x = Math.PI / 2;
  dangerRing.position.y = 0.08;
  g.add(dangerRing);
  g.userData.pulseRing = dangerRing;
  return g;
}

export function buildBossChestMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    roughness: 0.5,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.85,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.64), woodMat);
  base.position.y = 0.42;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.68;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.68), goldMat);
  trim.position.y = 0.66;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), goldMat);
  lock.position.set(0, 0.58, 0.35);
  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.06, 8, 26),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 }),
  );
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.45;
  g.add(base, lid, trim, lock, aura);
  return g;
}

export function buildDemonBatMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bodyMat);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 5), bodyMat);
  earL.position.set(-0.1, 0.22, 0);
  const earR = earL.clone();
  earR.position.x = 0.1;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
  eyeL.position.set(-0.08, 0.04, 0.19);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;

  const wingL = new THREE.Group();
  wingL.position.set(-0.18, 0.04, 0);
  const wMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.26), bodyMat);
  wMeshL.position.x = -0.28;
  wingL.add(wMeshL);

  const wingR = new THREE.Group();
  wingR.position.set(0.18, 0.04, 0);
  const wMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.26), bodyMat);
  wMeshR.position.x = 0.28;
  wingR.add(wMeshR);

  g.userData.wingL = wingL;
  g.userData.wingR = wingR;
  g.add(body, earL, earR, eyeL, eyeR, wingL, wingR);
  return g;
}

export function buildAlienSlimePuddleMesh(radius = 4.5): THREE.Group {
  const g = new THREE.Group();
  const slimeMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.64,
    roughness: 0.12,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.04, 0.06, 32), slimeMat);
  disc.position.y = 0.04;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.08, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.78, depthWrite: false }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.07;
  g.add(disc, rim);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = radius * (0.45 + (i % 2) * 0.25);
    const bub = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (i % 3) * 0.06, 8, 8), slimeMat);
    bub.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    g.add(bub);
  }
  return g;
}

export function buildCyberPulseRingMesh(): THREE.Mesh {
  const geo = new THREE.TorusGeometry(1, 0.12, 10, 42);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.25;
  return mesh;
}

export function buildGoldenPillarBoltFx(): {
  group: THREE.Group;
  pillarMat: THREE.MeshBasicMaterial;
  boltMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  });
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.6, 22, 18, 1, true), pillarMat);
  pillar.position.y = 11;

  const zigPoints = [
    new THREE.Vector3(0, 18, 0),
    new THREE.Vector3(0.55, 13.5, 0.2),
    new THREE.Vector3(-0.6, 9.2, -0.2),
    new THREE.Vector3(0.45, 5.2, 0.2),
    new THREE.Vector3(-0.25, 2.2, 0),
    new THREE.Vector3(0, 0.2, 0),
  ];
  const bolt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zigPoints), 24, 0.16, 6, false), boltMat);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 10, 32), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;

  group.add(pillar, bolt, ring);
  return { group, pillarMat, boltMat, ringMat, ring };
}

export function buildLootCaseMesh(caseId: CaseId): THREE.Group {
  const root = new THREE.Group();
  const lidPivot = new THREE.Group();

  if (caseId === 'burger_box') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.15,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.18,
      roughness: 0.24,
      metalness: 0.35,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.4,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 1.18), redMat);
    body.position.y = 0.46;

    // Vertical & horizontal yellow gift ribbons
    const ribbonFront = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.94, 1.22), yellowMat);
    ribbonFront.position.y = 0.46;
    const ribbonSide = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.94, 0.26), yellowMat);
    ribbonSide.position.y = 0.46;

    // Corner yellow bumpers
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.11), yellowMat);
        post.position.set(sx * 0.69, 0.48, sz * 0.57);
        root.add(post);
      }
    }

    // Burger medallion clasp on front
    const claspRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 20), yellowMat);
    claspRing.rotation.x = Math.PI / 2;
    claspRing.position.set(0, 0.52, 0.62);
    const claspBun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), creamMat);
    claspBun.rotation.x = Math.PI / 2;
    claspBun.position.set(0, 0.52, 0.65);

    // Hinged lid at back edge
    lidPivot.position.set(0, 0.92, -0.58);
    const lidBox = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.28, 1.28), yellowMat);
    lidBox.position.set(0, 0.14, 0.58);
    const lidStripe = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.1, 1.3), redMat);
    lidStripe.position.set(0, 0.16, 0.58);
    const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 10, 18), redMat);
    bowL.position.set(-0.18, 0.36, 0.58);
    bowL.rotation.set(0.3, 0.4, 0.45);
    const bowR = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 10, 18), redMat);
    bowR.position.set(0.18, 0.36, 0.58);
    bowR.rotation.set(0.3, -0.4, -0.45);
    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), yellowMat);
    bowKnot.position.set(0, 0.34, 0.58);

    lidPivot.add(lidBox, lidStripe, bowL, bowR, bowKnot);
    root.add(body, ribbonFront, ribbonSide, claspRing, claspBun, lidPivot);
  } else if (caseId === 'neon_case') {
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      metalness: 0.72,
      roughness: 0.22,
    });
    const violetArmorMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      metalness: 0.55,
      roughness: 0.25,
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.25,
      roughness: 0.15,
      metalness: 0.3,
    });
    const magentaGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xd946ef,
      emissiveIntensity: 1.15,
      roughness: 0.15,
      metalness: 0.3,
    });

    const baseHull = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.88, 1.14), hullMat);
    baseHull.position.y = 0.46;

    // Beveled purple side plates
    for (const sx of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 1.02), violetArmorMat);
      plate.position.set(sx * 0.78, 0.46, 0);
      const neonBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.82), cyanGlowMat);
      neonBar.position.set(sx * 0.85, 0.46, 0);
      root.add(plate, neonBar);
    }

    // Glowing bottom neon rail & front energy strips
    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.11, 1.22), cyanGlowMat);
    lowerRail.position.y = 0.08;
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.06), cyanGlowMat);
    stripL.position.set(-0.52, 0.48, 0.58);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.06), cyanGlowMat);
    stripR.position.set(0.52, 0.48, 0.58);

    // Center diamond cyber lock
    const lockDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), magentaGlowMat);
    lockDiamond.scale.set(1, 1.1, 0.45);
    lockDiamond.position.set(0, 0.52, 0.6);

    // Top sci-fi canopy lid
    lidPivot.position.set(0, 0.9, -0.56);
    const lidMain = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.28, 1.18), violetArmorMat);
    lidMain.position.set(0, 0.14, 0.56);
    const lidCrest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.84), hullMat);
    lidCrest.position.set(0, 0.32, 0.56);
    const topNeon1 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.1), cyanGlowMat);
    topNeon1.position.set(0, 0.39, 0.34);
    const topNeon2 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.1), magentaGlowMat);
    topNeon2.position.set(0, 0.39, 0.78);

    lidPivot.add(lidMain, lidCrest, topNeon1, topNeon2);
    root.add(baseHull, lowerRail, stripL, stripR, lockDiamond, lidPivot);
  } else {
    // Legendary Gold Safe with helm wheel & crown
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      metalness: 0.88,
      roughness: 0.16,
    });
    const brightGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      metalness: 0.92,
      roughness: 0.12,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      metalness: 0.78,
      roughness: 0.28,
    });
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.1,
      roughness: 0.12,
      metalness: 0.25,
    });
    const diamondMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.05,
      roughness: 0.1,
    });

    const vaultBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.18, 1.24), goldMat);
    vaultBody.position.y = 0.65;

    // Corner armored feet & pillars
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 12), bronzeMat);
        foot.position.set(sx * 0.6, 0.07, sz * 0.5);
        const cornerBand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.22, 0.16), brightGoldMat);
        cornerBand.position.set(sx * 0.68, 0.65, sz * 0.58);
        root.add(foot, cornerBand);
      }
    }

    // Recessed front vault door + hinges
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.96, 0.12), bronzeMat);
    doorFrame.position.set(0, 0.65, 0.61);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.84, 0.08), brightGoldMat);
    doorPanel.position.set(0, 0.65, 0.66);
    for (const hy of [0.36, 0.94]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), bronzeMat);
      hinge.position.set(-0.54, hy, 0.66);
      root.add(hinge);
    }

    // Rotating Ship-Helm Lock Wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0.04, 0.65, 0.74);
    const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 24), bronzeMat);
    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 14), brightGoldMat);
    wheelHub.rotation.x = Math.PI / 2;
    const wheelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), rubyMat);
    wheelGem.position.z = 0.06;
    wheelGroup.add(wheelRing, wheelHub, wheelGem);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), brightGoldMat);
      spoke.rotation.z = (i / 4) * Math.PI;
      wheelGroup.add(spoke);
    }

    // Top crown lid group
    lidPivot.position.set(0, 1.24, -0.58);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.3), brightGoldMat);
    topCap.position.set(0, 0.07, 0.58);

    // Royal Crown mounted on top of the Gold Safe
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.16, 18), brightGoldMat);
    crownBase.position.set(0, 0.22, 0.58);
    lidPivot.add(topCap, crownBase);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 8), brightGoldMat);
      spike.position.set(Math.cos(ang) * 0.3, 0.39, 0.58 + Math.sin(ang) * 0.3);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), i % 2 === 0 ? rubyMat : diamondMat);
      gem.position.set(Math.cos(ang) * 0.3, 0.51, 0.58 + Math.sin(ang) * 0.3);
      lidPivot.add(spike, gem);
    }
    const centerOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), diamondMat);
    centerOrb.position.set(0, 0.34, 0.58);
    lidPivot.add(centerOrb);

    root.userData.wheel = wheelGroup;
    root.add(vaultBody, doorFrame, doorPanel, wheelGroup, lidPivot);
  }

  // Slight centered vertical alignment for modal preview framing
  const pivotOffset = new THREE.Group();
  root.position.y = -0.62;
  pivotOffset.add(root);
  pivotOffset.userData.lidPivot = lidPivot;
  pivotOffset.userData.wheel = root.userData.wheel;
  pivotOffset.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = true;
  });
  return pivotOffset;
}

