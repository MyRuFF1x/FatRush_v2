import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COSMETICS, MAPS, MAP_ORDER, PETS, SKINS } from './data';
import { buildArena, buildCosmeticPreviewMesh, buildPetRig, buildPlayerRig } from './Models';
import { CosmeticId, MapId, PetId } from './types';

const skinThumbCache = new Map<string, string>();
const mapThumbCache = new Map<MapId, string>();
const cosmeticThumbCache = new Map<CosmeticId, string>();
const petThumbCache = new Map<PetId, string>();
let batchGenerated = false;

function disposeHierarchy(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if ((m as THREE.MeshStandardMaterial).map) {
          (m as THREE.MeshStandardMaterial).map?.dispose();
        }
        m.dispose();
      }
    } else if (mat) {
      if ((mat as THREE.MeshStandardMaterial).map) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
      }
      mat.dispose();
    }
  });
}

/**
 * Generates crisp offscreen 3D WebGL thumbnail PNGs for all skins, maps, and cosmetics in one
 * fast singleton batch, caching them in memory and freeing WebGL resources immediately.
 */
export function ensureThumbnailsGenerated(): void {
  if (batchGenerated || typeof document === 'undefined') return;
  batchGenerated = true;

  let renderer: THREE.WebGLRenderer | null = null;
  let pmrem: THREE.PMREMGenerator | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;

  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(1);

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);

    // 1. Render all skin portraits (240x280, transparent background)
    renderer.setSize(240, 280, false);
    const scene = new THREE.Scene();
    scene.environment = envRT.texture;

    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x334155, 0.95);
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(3.2, 5.0, 4.2);
    const rim = new THREE.DirectionalLight(0xbae6fd, 0.75);
    rim.position.set(-3.5, 2.5, -2.5);
    scene.add(hemi, key, rim);

    const cam = new THREE.PerspectiveCamera(34, 240 / 280, 0.1, 30);
    cam.position.set(0.35, 1.55, 4.15);
    cam.lookAt(0, 1.08, 0);

    for (let i = 0; i < SKINS.length; i++) {
      const skin = SKINS[i];
      const rig = buildPlayerRig(skin);
      rig.applyWeight(skin.characterId === 'svyatik' ? 48 : 76);
      rig.shadowDisc.visible = false;
      rig.root.rotation.y = i % 2 === 0 ? -0.22 : 0.2;
      if (skin.rarity === 'legendary') {
        rig.leftArm.rotation.z = -0.52;
        rig.rightArm.rotation.z = 0.52;
        rig.leftArm.rotation.x = -0.25;
        rig.rightArm.rotation.x = -0.25;
      } else if (i % 3 === 0) {
        rig.leftArm.rotation.z = -0.25;
        rig.rightArm.rotation.z = 2.15;
        rig.rightArm.rotation.x = -0.28;
        rig.head.rotation.z = -0.05;
      } else {
        rig.leftArm.rotation.z = -0.3;
        rig.rightArm.rotation.z = 0.3;
        rig.leftArm.rotation.x = -0.12;
        rig.rightArm.rotation.x = 0.1;
      }
      scene.add(rig.root);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, cam);
      skinThumbCache.set(skin.id, renderer.domElement.toDataURL('image/png'));
      scene.remove(rig.root);
      disposeHierarchy(rig.root);
    }

    // 2. Render all 3D Cosmetic item previews (200x200, transparent background)
    renderer.setSize(200, 200, false);
    const cosScene = new THREE.Scene();
    cosScene.environment = envRT.texture;
    const cHemi = new THREE.HemisphereLight(0xfff7ed, 0x334155, 1.05);
    const cKey = new THREE.DirectionalLight(0xffffff, 1.6);
    cKey.position.set(2.8, 4.2, 3.6);
    const cRim = new THREE.DirectionalLight(0xbae6fd, 0.85);
    cRim.position.set(-2.5, 2.0, -2.5);
    cosScene.add(cHemi, cKey, cRim);

    const cosCam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    cosCam.position.set(0.55, 0.45, 2.1);
    cosCam.lookAt(0, 0, 0);

    for (const cos of COSMETICS) {
      const mesh = buildCosmeticPreviewMesh(cos.id);
      mesh.rotation.y = -0.22;
      cosScene.add(mesh);
      renderer.setClearColor(0x000000, 0);
      renderer.render(cosScene, cosCam);
      cosmeticThumbCache.set(cos.id, renderer.domElement.toDataURL('image/png'));
      cosScene.remove(mesh);
      disposeHierarchy(mesh);
    }

    // 2b. Render all 5 3D Pet thumbnails (200x200, transparent background)
    const petCam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    petCam.position.set(0.55, 0.9, 1.95);
    petCam.lookAt(0, 0.65, 0);
    for (const pet of PETS) {
      const rig = buildPetRig(pet.id);
      rig.animate(0.65, 0.016);
      rig.root.rotation.y = -0.35;
      cosScene.add(rig.root);
      renderer.setClearColor(0x000000, 0);
      renderer.render(cosScene, petCam);
      petThumbCache.set(pet.id, renderer.domElement.toDataURL('image/png'));
      cosScene.remove(rig.root);
      disposeHierarchy(rig.root);
    }

    // 3. Render all 9 arena map isometric previews (440x252)
    renderer.setSize(440, 252, false);
    const mapCam = new THREE.PerspectiveCamera(38, 440 / 252, 0.1, 200);
    mapCam.position.set(9.8, 11.4, 16.4);
    mapCam.lookAt(0, -0.35, 0);

    for (const mapId of MAP_ORDER) {
      const map = MAPS[mapId];
      const mapScene = new THREE.Scene();
      mapScene.background = new THREE.Color(map.skyColor);
      mapScene.fog = new THREE.FogExp2(map.fogColor, 0.012);
      mapScene.environment = envRT.texture;

      const mHemi = new THREE.HemisphereLight(map.hemiSkyColor, map.hemiGroundColor, 1.05);
      const mKey = new THREE.DirectionalLight(map.keyLightColor, 1.7);
      mKey.position.set(14, 22, 12);
      mapScene.add(mHemi, mKey);

      const arena = buildArena(map, 1);
      mapScene.add(arena.platformGroup, arena.surroundGroup);
      renderer.setClearColor(map.skyColor, 1);
      renderer.render(mapScene, mapCam);
      mapThumbCache.set(mapId, renderer.domElement.toDataURL('image/png'));
      disposeHierarchy(arena.platformGroup);
      disposeHierarchy(arena.surroundGroup);
    }
  } catch {
    // Graceful fallback if WebGL context cannot be created in constrained environments
  } finally {
    envRT?.dispose();
    pmrem?.dispose();
    renderer?.dispose();
  }
}

export function getSkinThumbnail(skinId: string): string | null {
  if (!batchGenerated) ensureThumbnailsGenerated();
  return skinThumbCache.get(skinId) ?? null;
}

export function getMapThumbnail(mapId: MapId): string | null {
  if (!batchGenerated) ensureThumbnailsGenerated();
  return mapThumbCache.get(mapId) ?? null;
}

export function getCosmeticThumbnail(cosmeticId: CosmeticId): string | null {
  if (!batchGenerated) ensureThumbnailsGenerated();
  return cosmeticThumbCache.get(cosmeticId) ?? null;
}

export function getPetThumbnail(petId: PetId): string | null {
  if (!batchGenerated) ensureThumbnailsGenerated();
  return petThumbCache.get(petId) ?? null;
}

