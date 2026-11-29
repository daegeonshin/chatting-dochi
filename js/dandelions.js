import * as THREE from 'three';
import { mesh } from './utils.js';
import { outline } from './look.js';
import { height, MEADOW, VILLAGE } from './world.js';

// 26.11.29 B : 숲에서 자라는 민들레. 톡 누르면 들고, 들고서 아기 까치를 톡 하면 계속 아기로 남음
const REGROW_MIN = 3;
// 풀밭에 6송이, 마을 가장자리에 4송이 (나무, 집과 겹치지 않게 고정 자리)
const SPOTS = [
  ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2 + 0.3, r = 9 + (i % 3) * 5; return [MEADOW.x + Math.cos(a) * r, MEADOW.z + Math.sin(a) * r]; }),
  ...[0, 1, 2, 3].map(i => { const a = i / 4 * Math.PI * 2 + 0.8; return [VILLAGE.x + Math.cos(a) * (VILLAGE.r - 3), VILLAGE.z + Math.sin(a) * (VILLAGE.r - 3)]; }),
];

export function makeDandelionMesh(withLeaves = false) {
  const g = new THREE.Group();
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.42, 5), 0x5aa84a); stem.position.y = 0.21; g.add(stem);
  const head = new THREE.Group(); head.position.y = 0.44; g.add(head);
  const core = mesh(new THREE.SphereGeometry(0.07, 10, 8), 0xffc928, { emissive: 0x664400 }); core.scale.set(1, 0.6, 1); head.add(core);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const p = mesh(new THREE.SphereGeometry(0.045, 6, 4), i % 2 ? 0xffe14a : 0xffd23a);
    p.scale.set(1.6, 0.35, 0.7); p.position.set(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1); p.rotation.y = -a;
    head.add(p);
  }
  if (withLeaves) for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const l = mesh(new THREE.SphereGeometry(0.1, 6, 4), 0x4f9c45); l.scale.set(1.8, 0.25, 0.6);
    l.position.set(Math.cos(a) * 0.15, 0.03, Math.sin(a) * 0.15); l.rotation.y = -a;
    g.add(l);
  }
  outline(g, 0.01, 0x4a4020, 0.06);
  return g;
}

// S.dandelions : { 번호: 딴 시각 }
export class Dandelions {
  constructor(world, S) {
    this.S = S;
    if (!S.dandelions) S.dandelions = {};
    this.list = SPOTS.map(([x, z], i) => {
      const g = makeDandelionMesh(true);
      g.position.set(x, height(x, z), z); g.scale.setScalar(2.3); // 들꽃보다 크게 (찾기 쉽게)
      g.userData.dandelion = { key: String(i) };
      world.group.add(g);
      return g;
    });
    this.refresh();
  }
  ripe(g) { const t = this.S.dandelions[g.userData.dandelion.key]; return !t || Date.now() - t >= REGROW_MIN * 60000; }
  refresh() { for (const g of this.list) g.visible = this.ripe(g); }
  tapTargets() { return this.list.filter(g => g.visible); }
  pick(g) {
    if (!this.ripe(g)) return false;
    this.S.dandelions[g.userData.dandelion.key] = Date.now();
    g.visible = false;
    return true;
  }
  update(dt, t) {
    this.tick = (this.tick || 0) - dt;
    if (this.tick <= 0) { this.tick = 2; this.refresh(); }
    for (const g of this.list) if (g.visible) g.rotation.z = Math.sin(t * 1.3 + g.position.x) * 0.06;
  }
}
