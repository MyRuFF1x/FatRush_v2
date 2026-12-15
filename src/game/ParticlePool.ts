import * as THREE from 'three';
import type { TrailId } from './types';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  gravity: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Zero-GC pooled particle system backed by a single InstancedMesh.
 */
export class ParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private cursor = 0;
  private capacity: number;

  constructor(capacity = 420) {
    this.capacity = capacity;
    const geo = new THREE.IcosahedronGeometry(0.18, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.05,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < capacity; i++) {
      this.slots.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0,
        gravity: 16,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed = 7,
    size = 1,
  ) {
    _color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const slot = this.slots[idx];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = Math.random() * Math.PI * 2;
      const horiz = (0.35 + Math.random() * 0.65) * speed;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.38 + Math.random() * 0.35;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * horiz;
      slot.vy = 2.5 + Math.random() * speed * 0.8;
      slot.vz = Math.sin(angle) * horiz;
      slot.size = size * (0.7 + Math.random() * 0.6);
      slot.gravity = 18;

      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitTrailStep(trailId: TrailId, x: number, y: number, z: number) {
    const paletteMap: Record<TrailId, number[]> = {
      dust: [0xe2e8f0, 0xcbd5e1, 0xf8fafc],
      crumbs: [0xd97706, 0xfacc15, 0x22c55e],
      neon: [0x22d3ee, 0xe879f9, 0x38bdf8],
      fire: [0xf97316, 0xef4444, 0xfde047],
      gold: [0xfacc15, 0xfef08a, 0xf59e0b],
      diamond_dust: [0x67e8f9, 0xe0f2fe, 0xffffff, 0x38bdf8],
    };
    const palette = paletteMap[trailId] ?? paletteMap.dust;
    const count = trailId === 'dust' ? 2 : 3;

    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const slot = this.slots[idx];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = Math.random() * Math.PI * 2;
      const spread = 0.25 + Math.random() * 0.45;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = trailId === 'gold' || trailId === 'neon' || trailId === 'diamond_dust' ? 0.56 : 0.42;
      slot.x = x + (Math.random() - 0.5) * 0.45;
      slot.y = y + 0.08 + Math.random() * 0.1;
      slot.z = z + (Math.random() - 0.5) * 0.45;
      slot.vx = Math.cos(angle) * spread;
      slot.vy = trailId === 'fire' ? 2.2 + Math.random() * 1.4 : 1.0 + Math.random() * 1.1;
      slot.vz = Math.sin(angle) * spread;
      slot.size =
        trailId === 'dust'
          ? 0.58 + Math.random() * 0.25
          : trailId === 'gold' || trailId === 'diamond_dust'
            ? 0.72 + Math.random() * 0.35
            : 0.62 + Math.random() * 0.3;
      slot.gravity =
        trailId === 'fire'
          ? -2.2
          : trailId === 'neon' || trailId === 'diamond_dust'
            ? 0.5
            : trailId === 'crumbs'
              ? 9
              : 2.8;

      _color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitConfetti(x: number, y: number, z: number, count: number) {
    const palette = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x4ade80, 0xa855f7, 0xfb923c];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const slot = this.slots[idx];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = Math.random() * Math.PI * 2;
      const spread = 1.2 + Math.random() * 2.8;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 1.55 + Math.random() * 0.85;
      slot.x = x + (Math.random() - 0.5) * 6.5;
      slot.y = y + Math.random() * 1.4;
      slot.z = z + (Math.random() - 0.5) * 3.0;
      slot.vx = Math.cos(angle) * spread * 0.6;
      slot.vy = 1.1 + Math.random() * 1.8;
      slot.vz = Math.sin(angle) * spread * 0.4;
      slot.size = 0.72 + Math.random() * 0.55;
      slot.gravity = 3.2;

      _color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitFirework(x: number, y: number, z: number, hexColor: number, count = 24) {
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const slot = this.slots[idx];
      this.cursor = (this.cursor + 1) % this.capacity;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 4.8 + Math.random() * 5.4;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.7 + Math.random() * 0.5;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.sin(phi) * Math.cos(theta) * spd;
      slot.vy = Math.cos(phi) * spd + 1.5;
      slot.vz = Math.sin(phi) * Math.sin(theta) * spd * 0.65;
      slot.size = 0.85 + Math.random() * 0.6;
      slot.gravity = 7.4;

      _color.setHex(i % 3 === 0 ? 0xfef08a : hexColor);
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitAshAndEmbers(x: number, y: number, z: number, count: number) {
    const palette = [0x3f3f46, 0x52525b, 0xef4444, 0xf97316, 0x7f1d1d];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const slot = this.slots[idx];
      this.cursor = (this.cursor + 1) % this.capacity;

      slot.active = true;
      slot.life = 0;
      slot.maxLife = 1.4 + Math.random() * 0.9;
      slot.x = x + (Math.random() - 0.5) * 8.5;
      slot.y = y + Math.random() * 1.2;
      slot.z = z + (Math.random() - 0.5) * 4.2;
      slot.vx = (Math.random() - 0.5) * 1.1;
      slot.vy = -0.5 - Math.random() * 1.1;
      slot.vz = (Math.random() - 0.5) * 0.7;
      slot.size = 0.48 + Math.random() * 0.45;
      slot.gravity = 1.35;

      _color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number) {
    let dirty = false;
    for (let i = 0; i < this.capacity; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      dirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const t = 1 - s.life / s.maxLife;
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.life * 5, s.life * 4, 0);
      _dummy.scale.setScalar(s.size * t);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.slots[i].active = false;
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
