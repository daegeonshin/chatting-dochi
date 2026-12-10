import * as THREE from 'three';
import { mesh } from './utils.js';
import { toon } from './look.js';

// 26.12.10 따님 4차 3단계 : 숲 마을 광장 동쪽에서 산고개를 넘어 바닷가 마을 돌길까지 이어지는 도로
// 가운데 찻길(2차선), 양옆 인도(걸어 다님), 가로등(밤에 환해짐, 조명 대신 빛나는 재질이라 가벼움)
// 월드 좌표. 숲 광장 (0, 0), 바닷가 마을 광장 (290, -6)
const PTS = [[9, -6], [24, -6.5], [40, -3], [60, 3], [82, 3], [104, 0], [128, -6], [170, -6], [205, -5], [222, -3], [238, 1], [244, 1]];
export const ROAD_HALF = 2.3;   // 찻길 반폭
export const WALK_W = 1.4;      // 인도 폭
const SAMPLE = 1.2;

const curve = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const N = Math.ceil(curve.getLength() / SAMPLE);
const SP = curve.getSpacedPoints(N); // 길 가운데 점들
let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
for (const p of SP) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }

// 길 가운데 선까지 거리 (멀면 큰 값)
export function roadDist(x, z) {
  if (x < minX - 14 || x > maxX + 14 || z < minZ - 14 || z > maxZ + 14) return 99;
  let best = 1e9;
  for (let i = 0; i < SP.length - 1; i++) {
    const a = SP[i], b = SP[i + 1];
    if (Math.abs(a.x - x) > 16 && Math.abs(b.x - x) > 16) continue;
    const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz;
    let t = ((x - a.x) * vx + (z - a.z) * vz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - (a.x + vx * t), dz = z - (a.z + vz * t), d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
export const onRoad = (x, z) => roadDist(x, z) < ROAD_HALF + 0.3;
export const ROAD_START = { x: PTS[0][0], z: PTS[0][1] };

// 띠 모양 (길을 따라 a ~ b 만큼 옆으로) 만들기
function ribbon(h, a, b, lift) {
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = SP[i], t = curve.getTangentAt(i / N);
    const nx = -t.z, nz = t.x; // 왼쪽
    for (const o of [a, b]) {
      const x = p.x + nx * o, z = p.z + nz * o;
      pos.push(x, h(x, z, p) + lift, z);
    }
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export class Road {
  constructor(scene, height) {
    this.group = new THREE.Group();
    scene.add(this.group);
    // 길 높이 : 가운데와 양쪽 끝 중 가장 높은 땅 위 (땅에 묻히지 않게)
    const hy = new Map();
    const baseY = p => {
      const key = p.x.toFixed(2) + ',' + p.z.toFixed(2);
      if (!hy.has(key)) {
        let m = height(p.x, p.z);
        for (const s of [-1, 1]) for (const k of [0.5, 1]) {
          const i = Math.round(SP.indexOf(p)), t = curve.getTangentAt(Math.max(0, i) / N);
          m = Math.max(m, height(p.x - t.z * s * (ROAD_HALF + WALK_W) * k, p.z + t.x * s * (ROAD_HALF + WALK_W) * k));
        }
        hy.set(key, m);
      }
      return hy.get(key);
    };
    const hf = (x, z, p) => baseY(p);
    const asphalt = toon({ color: 0x5c6170, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const walkM = toon({ color: 0xe6dccb, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const curbM = toon({ color: 0xbfb4a6 });
    const road = new THREE.Mesh(ribbon(hf, -ROAD_HALF, ROAD_HALF, 0.06), asphalt); road.receiveShadow = true; this.group.add(road);
    for (const s of [-1, 1]) {
      const a = s * ROAD_HALF, b = s * (ROAD_HALF + WALK_W);
      const w = new THREE.Mesh(ribbon(hf, s > 0 ? a : b, s > 0 ? b : a, 0.16), walkM); w.receiveShadow = true; this.group.add(w);
      // 연석 (찻길과 인도 사이 턱)
      const c = new THREE.Mesh(ribbon(hf, s > 0 ? a - 0.02 : a - 0.12, s > 0 ? a + 0.12 : a + 0.02, 0.2), curbM); this.group.add(c);
    }
    // 가운데 노란 점선, 가로등
    const dash = [], lamps = [];
    for (let i = 0; i < N; i += 3) {
      const p = SP[i], t = curve.getTangentAt(i / N);
      const d = mesh(new THREE.BoxGeometry(0.16, 0.02, 1.4), 0xffd23a); d.position.set(p.x, baseY(p) + 0.08, p.z); d.rotation.y = Math.atan2(t.x, t.z); dash.push(d);
    }
    this.bulbMat = toon({ color: 0xfff3c0, emissive: 0x6a5a28 });
    const poleM = toon({ color: 0x4a5a78 });
    let side = 1;
    for (let i = 4; i < N; i += 13) {
      const p = SP[i], t = curve.getTangentAt(i / N); side = -side;
      const o = side * (ROAD_HALF + WALK_W - 0.25), x = p.x - t.z * o, z = p.z + t.x * o, y = baseY(p) + 0.16;
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(-t.z * -side, t.x * -side);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), poleM); pole.position.y = 1.8; g.add(pole);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), poleM); arm.rotation.x = Math.PI / 2; arm.position.set(0, 3.55, 0.45); g.add(arm);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.25, 10), poleM); head.position.set(0, 3.5, 0.9); g.add(head);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), this.bulbMat); bulb.position.set(0, 3.34, 0.9); g.add(bulb);
      lamps.push(g);
    }
    // 같은 재질끼리 합쳐 가볍게
    const merge = (list, m) => {
      const geos = [];
      for (const o of list) { o.updateMatrixWorld(true); o.traverse(c => { if (c.isMesh && c.material === m) geos.push(c.geometry.clone().applyMatrix4(c.matrixWorld)); }); }
      if (!geos.length) return;
      const ng = geos.map(g => g.index ? g.toNonIndexed() : g);
      let n = 0; ng.forEach(g => n += g.attributes.position.count);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of ng) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      const mm = new THREE.Mesh(out, m); mm.castShadow = false; this.group.add(mm);
    };
    merge(dash, dash[0].material);
    merge(lamps, poleM); merge(lamps, this.bulbMat);
    // 표지판
    this.signs = [];
    this.lampPos = lamps.map(g => g.position.clone());
  }
  update(night) { this.bulbMat.emissive.setHex(night > 0.4 ? 0xffd870 : 0x6a5a28); }
}
