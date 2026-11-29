import * as THREE from 'three';
import { toon, outline, castAll, GFX, waterMat, TIME } from './look.js';
import { mat, mesh, seeded, makeLabel, clamp } from './utils.js';
import { COLORS7, paletteHex } from './data.js';
import { seaHeight, seaCollide, SEA, isSea } from './seaside.js';

export const WORLD_R = 112;
export const VILLAGE = { x: 0, z: 0, r: 34 }; // 26.11.29 마을 넓힘 (24 → 34)
export const MEADOW = { x: 58, z: -32, r: 28 };
export const POND = { x: -52, z: 30, r: 13 };
export const WATER_Y = -0.35;
export const HOUSE_POS = { x: 0, z: -17 }; // 내 집 (광장 쪽을 바라봄)
export const VILLA_POS = { x: 0, z: -29 }; // 내 별장 비닐하우스 (집 뒤 떨어진 곳)
// 친구 방의 집 자리 (0번은 방장). 모두 +z(광장 쪽)를 바라보고, 길과 겹치지 않는 평평한 곳
// 큰 집(가로 10, 세로 8)이 서로 겹치지 않고 길 위에 놓이지 않는 자리
export const SLOTS = [[0, -17], [-14, -17], [13, -21], [-22, -2], [21, 3]];
// 집 자리마다 별장 비닐하우스 자리 (마을 가장자리, 길과 다른 집에 안 겹치게)
export const VILLAS = [[0, -29], [-15, -29], [16, -31], [-31, -8], [31, 9]];
export const VILLA_W = 8, VILLA_D = 5.6;
export const HOUSE_W = 10, HOUSE_D = 8;
const HB = { x: HOUSE_W / 2 + 0.2, zb: HOUSE_D / 2 + 0.2, zf: HOUSE_D / 2 + 0.15, door: HOUSE_D / 2 + 1.3 }; // 충돌 상자와 문 앞
export function setHouseSlot(n) { const p = SLOTS[n] || SLOTS[0]; HOUSE_POS.x = p[0]; HOUSE_POS.z = p[1]; const v = VILLAS[n] || VILLAS[0]; VILLA_POS.x = v[0]; VILLA_POS.z = v[1]; }
const ZONES = [VILLAGE, MEADOW, POND];

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dZone = (z, x, y) => Math.hypot(x - z.x, y - z.z);
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
const PATHS = [[VILLAGE, MEADOW], [VILLAGE, POND]];
export function pathDist(x, z) {
  return Math.min(...PATHS.map(([a, b]) => segDist(x, z, a.x, a.z, b.x, b.z)));
}

// 땅 높이
// 26.11.29 E : 숲 동쪽 산고개 너머로 바닷가 마을이 이어짐. x 125~165에서 두 땅을 섞고, 고개 길(z -40~12)은 낮춤
export function height(x, z) {
  let h = x < 125 ? forestH(x, z) : x > 165 ? seaHeight(x - SEA.x, z - SEA.z) : forestH(x, z) + (seaHeight(x - SEA.x, z - SEA.z) - forestH(x, z)) * smooth(125, 165, x);
  if (x > 98 && x < 228 && z > -46 && z < 16) {
    const k = smooth(98, 114, x) * smooth(228, 206, x) * smooth(-46, -36, z) * smooth(16, 8, z);
    h += (3.2 + 0.6 * Math.sin(x * 0.11) - h) * k;
  }
  return h;
}
function forestH(x, z) {
  let flat = 1;
  for (const zn of ZONES) flat = Math.min(flat, smooth(zn.r, zn.r + 16, dZone(zn, x, z)));
  flat = Math.min(flat, smooth(2, 9, pathDist(x, z)));
  let h = (1.6 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.038) + 0.7 * Math.sin((x + z) * 0.07) + 0.9) * flat;
  const dp = dZone(POND, x, z);
  if (dp < POND.r + 2) h -= 1.5 * smooth(POND.r + 2, POND.r * 0.3, dp);
  const dc = Math.hypot(x, z);
  h += smooth(WORLD_R - 4, WORLD_R + 18, dc) * 9;
  return h;
}

export function inPond(x, z, margin = 0) { return dZone(POND, x, z) < POND.r - margin; }
export function inMeadow(x, z) { return dZone(MEADOW, x, z) < MEADOW.r; }

export class World {
  constructor(scene, profile) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.circles = []; // { x, z, r }
    this.boxes = [];   // { x0, x1, z0, z1 }
    this.trees = [];   // { x, z, y, h, r, type }
    this.nightMats = [];
    this.treeMeshes = []; this.grassMeshes = [];
    this.rng = seeded(20261115);
    this.buildGround();
    this.buildPond();
    this.buildTrees();
    this.buildGrass();
    this.buildVillage(profile);
    this.buildSky();
    this.dressUp();
  }

  // 윤곽선과 그림자
  dressUp() {
    const hi = GFX.level === 'high';
    this.ground.userData.noOutline = true;
    this.grassMeshes.forEach(m => { m.userData.noOutline = true; });
    if (!hi) this.treeMeshes.forEach(m => { m.userData.noOutline = true; });
    outline(this.group, 0.05, 0x3a4a3a, 0.12);
    castAll(this.group, hi, false);
    this.grassMeshes.forEach(m => { m.castShadow = false; });
    this.ground.castShadow = false;
    this.ground.receiveShadow = true;
  }

  buildGround() {
    const size = 280, seg = 140;
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const grass = new THREE.Color(0x8ed46b), grass2 = new THREE.Color(0x76c25a), meadowC = new THREE.Color(0xb2e27c);
    const sand = new THREE.Color(0xeedc9e), plaza = new THREE.Color(0xf0dcae), pathC = new THREE.Color(0xe8d4a0), hill = new THREE.Color(0x6fae55);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, height(x, z));
      const n = (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin(x * 0.11 + z * 0.13)) * 0.25 + 0.5;
      c.copy(grass).lerp(grass2, n);
      const dm = dZone(MEADOW, x, z);
      if (dm < MEADOW.r + 6) c.lerp(meadowC, smooth(MEADOW.r + 6, MEADOW.r - 4, dm) * 0.85);
      const pd = pathDist(x, z);
      if (pd < 2.6) c.lerp(pathC, smooth(2.6, 1.4, pd));
      const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
      if (dv < 10) c.lerp(plaza, smooth(10, 8.5, dv));
      const dp = dZone(POND, x, z);
      if (dp < POND.r + 3) c.lerp(sand, smooth(POND.r + 3, POND.r + 1, dp));
      const dc = Math.hypot(x, z);
      if (dc > WORLD_R) c.lerp(hill, smooth(WORLD_R, WORLD_R + 10, dc));
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, toon({ vertexColors: true }));
    ground.name = 'ground';
    this.ground = ground;
    this.group.add(ground);
  }

  buildPond() {
    const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 1.6, 48),
      waterMat());
    water.rotation.x = -Math.PI / 2;
    water.position.set(POND.x, WATER_Y, POND.z);
    this.water = water;
    this.group.add(water);
    const r = this.rng;
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = r() * (POND.r - 3) + 1;
      const pad = mesh(new THREE.CircleGeometry(0.7 + r() * 0.4, 12, 0.3, Math.PI * 1.8), 0x5bb35a);
      pad.rotation.x = -Math.PI / 2; pad.rotation.z = r() * 6;
      pad.position.set(POND.x + Math.cos(a) * d, WATER_Y + 0.03, POND.z + Math.sin(a) * d);
      this.group.add(pad);
      if (i % 3 === 0) { const fl = mesh(new THREE.SphereGeometry(0.18, 8, 6), 0xffb3d0); fl.position.copy(pad.position).y += 0.12; this.group.add(fl); }
    }
    // 연못가 돌
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + r() * 0.3, d = POND.r + 1.2 + r() * 1.2;
      const x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d;
      const s = 0.4 + r() * 0.6;
      const rock = mesh(new THREE.DodecahedronGeometry(s, 0), 0xb8b4ac);
      rock.position.set(x, height(x, z) + s * 0.3, z); rock.rotation.set(r() * 3, r() * 3, 0);
      this.group.add(rock);
    }
    // 물 안에는 못 들어감
    this.pondBlock = { x: POND.x, z: POND.z, r: POND.r - 0.5 };
  }

  okForTree(x, z, extra = 0) {
    if (Math.hypot(x, z) > WORLD_R + 14) return false;
    if (dZone(VILLAGE, x, z) < VILLAGE.r + 3 + extra) return false;
    if (dZone(MEADOW, x, z) < MEADOW.r + 1 + extra) return false;
    if (dZone(POND, x, z) < POND.r + 5 + extra) return false;
    if (pathDist(x, z) < 3.6) return false;
    return true;
  }

  buildTrees() {
    const r = this.rng;
    const spots = [];
    const grid = new Map();
    const key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    const near = (x, z, d) => {
      const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const arr = grid.get(`${gx + i},${gz + j}`);
        if (arr && arr.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d)) return true;
      }
      return false;
    };
    for (let tries = 0; tries < 9000 && spots.length < 520; tries++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (WORLD_R + 12);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!this.okForTree(x, z)) continue;
      const rim = d > WORLD_R - 6;
      if (near(x, z, rim ? 2.6 : 3.6)) continue;
      // 숲 안에 작은 빈터 몇 군데
      if (!rim && Math.sin(x * 0.09) * Math.cos(z * 0.08) > 0.72) continue;
      const p = { x, z };
      spots.push(p);
      const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p);
    }
    // 마을 가장자리 장식 나무
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      const x = Math.cos(a) * (VILLAGE.r + 0.5), z = Math.sin(a) * (VILLAGE.r + 0.5);
      const onLot = SLOTS.some(([sx, sz]) => Math.abs(x - sx) < HOUSE_W / 2 + 2.5 && z > sz - HOUSE_D / 2 - 4 && z < sz + HOUSE_D / 2 + 6)
        || VILLAS.some(([sx, sz]) => Math.abs(x - sx) < VILLA_W / 2 + 3 && Math.abs(z - sz) < VILLA_D / 2 + 4); // 집과 별장 자리는 비움
      if (pathDist(x, z) > 4 && !onLot) spots.push({ x, z, deco: true });
    }

    const pines = [], rounds = [], birches = [];
    for (const s of spots) {
      const t = s.deco ? 1 : r();
      (t < 0.58 ? pines : t < 0.88 ? rounds : birches).push(s);
    }
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const inst = (geo, count, color) => {
      const im = new THREE.InstancedMesh(geo, toon({ color: 0xffffff }), count);
      im.userData.base = color; this.group.add(im); this.treeMeshes.push(im); return im;
    };
    const place = (im, i, x, y, z, s, sy = s, rot = 0, color) => {
      dummy.position.set(x, y, z); dummy.scale.set(s, sy, s); dummy.rotation.set(0, rot, 0); dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (color !== undefined) im.setColorAt(i, col.set(color));
    };
    const vary = (base, k = 0.12) => col.set(base).offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * k, (r() - 0.5) * k).getHex();

    // 소나무
    const pTrunk = inst(new THREE.CylinderGeometry(0.22, 0.32, 2, 7).translate(0, 1, 0), pines.length);
    const pLayers = [0, 1, 2].map(k => inst(softTier(2.1 - k * 0.55, 1.5 - k * 0.15).translate(0, 2.4 + k * 1.45, 0), pines.length));
    pines.forEach((p, i) => {
      const s = 0.8 + r() * 0.65, y = height(p.x, p.z) - 0.1, rot = r() * 6;
      place(pTrunk, i, p.x, y, p.z, s, s, rot, 0x8a5a3a);
      const g = vary(0x3f8f4f);
      pLayers.forEach((L, k) => place(L, i, p.x, y, p.z, s, s, rot + k, col.set(g).offsetHSL(0, 0, k * 0.04).getHex()));
      this.circles.push({ x: p.x, z: p.z, r: 0.55 * s });
      this.trees.push({ x: p.x, z: p.z, y, h: 6.6 * s, r: 0.3 * s, trunkY: 1.6 * s, type: 'pine', cy: 6.25 * s, cr: 0, cry: 0 });
    });
    // 둥근 나무
    const rTrunk = inst(new THREE.CylinderGeometry(0.25, 0.38, 2.8, 7).translate(0, 1.4, 0), rounds.length);
    const rTop = inst(new THREE.IcosahedronGeometry(1.9, 1).translate(0, 3.9, 0), rounds.length);
    const rTop2 = inst(new THREE.IcosahedronGeometry(1.3, 1).translate(1.1, 3.3, 0.4), rounds.length);
    const fruitPalette = [0x6cc35f, 0x7fcf62, 0x9ad468, 0xf3a6c4];
    rounds.forEach((p, i) => {
      const s = 0.85 + r() * 0.5, y = height(p.x, p.z) - 0.1, rot = r() * 6;
      const g = vary(fruitPalette[Math.floor(r() * (p.deco ? 4 : 3))]);
      place(rTrunk, i, p.x, y, p.z, s, s, rot, 0x9a6a44);
      place(rTop, i, p.x, y, p.z, s, s * 0.9, rot, g);
      place(rTop2, i, p.x, y, p.z, s, s * 0.9, rot, col.set(g).offsetHSL(0, 0, -0.05).getHex());
      this.circles.push({ x: p.x, z: p.z, r: 0.6 * s });
      this.trees.push({ x: p.x, z: p.z, y, h: 5.6 * s, r: 0.33 * s, trunkY: 1.4 * s, type: 'round', cy: 3.51 * s, cr: 1.9 * s, cry: 1.71 * s });
    });
    // 자작나무
    const bTrunk = inst(new THREE.CylinderGeometry(0.16, 0.22, 4.2, 7).translate(0, 2.1, 0), birches.length);
    const bTop = inst(new THREE.IcosahedronGeometry(1.4, 1).translate(0, 4.6, 0), birches.length);
    birches.forEach((p, i) => {
      const s = 0.85 + r() * 0.4, y = height(p.x, p.z) - 0.1, rot = r() * 6;
      place(bTrunk, i, p.x, y, p.z, s, s, rot, 0xf2efe6);
      place(bTop, i, p.x, y, p.z, s, s * 1.3, rot, vary(0xb6dd5c));
      this.circles.push({ x: p.x, z: p.z, r: 0.4 * s });
      this.trees.push({ x: p.x, z: p.z, y, h: 6.2 * s, r: 0.2 * s, trunkY: 2.2 * s, type: 'birch', cy: 5.98 * s, cr: 1.4 * s, cry: 1.82 * s });
    });
    this.group.children.forEach(o => { if (o.isInstancedMesh && o.instanceColor) o.instanceColor.needsUpdate = true; });
  }

  buildGrass() {
    const r = this.rng;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    // 풀 포기 : 넓적하고 끝이 둥근 잎이 바깥으로 휘어짐 (26.11.29, 가시 같던 원뿔 대신)
    const tuft = grassTuft(5);
    const N = GFX.level === 'high' ? 4200 : 2200;
    const grass = new THREE.InstancedMesh(tuft, toon({ color: 0xffffff, side: THREE.DoubleSide }), N);
    let n = 0;
    for (let tries = 0; tries < N * 4 && n < N; tries++) {
      let x, z;
      if (n < N * 0.45) { const a = r() * 6.283, d = Math.sqrt(r()) * MEADOW.r; x = MEADOW.x + Math.cos(a) * d; z = MEADOW.z + Math.sin(a) * d; }
      else { const a = r() * 6.283, d = Math.sqrt(r()) * WORLD_R; x = Math.cos(a) * d; z = Math.sin(a) * d; }
      if (dZone(POND, x, z) < POND.r + 1.5 || pathDist(x, z) < 1.8 || Math.hypot(x, z) < 11) continue;
      dummy.position.set(x, height(x, z), z);
      const s = 0.6 + r() * 0.7; dummy.scale.set(s * 1.1, s, s * 1.1); dummy.rotation.set(0, r() * 6, 0); dummy.updateMatrix();
      grass.setMatrixAt(n, dummy.matrix);
      grass.setColorAt(n, col.set(0x3f9632).offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.08));
      n++;
    }
    grass.count = n; grass.instanceColor.needsUpdate = true; this.grassMeshes.push(grass);
    this.group.add(grass);
    // 들판 꽃 (줄기 + 꽃잎 다섯 장)
    const stemGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.32, 4).translate(0, 0.16, 0);
    const petals = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; petals.push(new THREE.SphereGeometry(0.075, 6, 4).scale(1, 0.45, 1).translate(Math.cos(a) * 0.08, 0.34, Math.sin(a) * 0.08)); }
    petals.push(new THREE.SphereGeometry(0.05, 6, 4).translate(0, 0.36, 0));
    const headGeo = mergeGeos(petals);
    const FN = GFX.level === 'high' ? 700 : 400;
    const stems = new THREE.InstancedMesh(stemGeo, toon({ color: 0x5fae4c }), FN);
    const flowers = new THREE.InstancedMesh(headGeo, toon({ color: 0xffffff }), FN);
    const fc = [0xffffff, 0xfff27a, 0xffa6c9, 0xc9a7ff, 0xff8a8a];
    for (let i = 0; i < FN; i++) {
      const inM = i < FN * 0.75;
      const a = r() * 6.283, d = Math.sqrt(r()) * (inM ? MEADOW.r : VILLAGE.r + 6);
      const cx = inM ? MEADOW.x : 0, cz = inM ? MEADOW.z : 0;
      let x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!inM && Math.hypot(x, z) < 11) { x *= 1.8; z *= 1.8; }
      dummy.position.set(x, height(x, z), z); dummy.scale.setScalar(0.9 + r() * 0.7); dummy.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3); dummy.updateMatrix();
      stems.setMatrixAt(i, dummy.matrix);
      flowers.setMatrixAt(i, dummy.matrix);
      flowers.setColorAt(i, col.set(fc[Math.floor(r() * fc.length)]));
    }
    flowers.instanceColor.needsUpdate = true;
    this.group.add(stems, flowers); this.grassMeshes.push(stems, flowers);
    // 덤불
    for (let i = 0; i < 40; i++) {
      const a = r() * 6.283, d = 30 + r() * 78;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!this.okForTree(x, z, -2)) continue;
      const b = new THREE.Group(), sz = 0.7 + r() * 0.4;
      for (let k = 0; k < 4; k++) { const a2 = k * 1.9 + r(), q = mesh(new THREE.SphereGeometry(sz * (k ? 0.7 : 1), 12, 9), k % 2 ? 0x6cbb52 : 0x5fae4c); q.scale.y = 0.75; q.position.set(k ? Math.cos(a2) * sz * 0.7 : 0, k ? 0.1 : 0.2, k ? Math.sin(a2) * sz * 0.7 : 0); b.add(q); }
      b.position.set(x, height(x, z) + 0.2, z);
      this.group.add(b);
      this.circles.push({ x, z, r: 0.9 });
    }
  }

  buildVillage(profile) {
    // 광장 분수
    const fountain = new THREE.Group();
    const basin = mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.6, 24), 0xe8e2d6); basin.position.y = 0.3;
    const water = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.1, 24), 0x7fd0f5, { emissive: 0x103040 }); water.position.y = 0.55;
    const pillar = mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 10), 0xe8e2d6); pillar.position.y = 1.1;
    const top = mesh(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8e2d6); top.position.y = 1.9;
    const spout = mesh(new THREE.SphereGeometry(0.3, 10, 8), 0xaee6ff, { emissive: 0x204050, transparent: true, opacity: 0.8 }); spout.position.y = 2.2;
    this.spout = spout;
    fountain.add(basin, water, pillar, top, spout);
    this.group.add(fountain);
    this.circles.push({ x: 0, z: 0, r: 2.7 });

    // 가로등
    this.lampMat = toon({ color: 0xfff6cc, emissive: 0x000000 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * 11, z = Math.sin(a) * 11;
      const post = mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6), 0x5a5a6a); post.position.set(x, 1.3, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), this.lampMat); bulb.position.set(x, 2.75, z);
      const cap = mesh(new THREE.ConeGeometry(0.34, 0.25, 8), 0x5a5a6a); cap.position.set(x, 3.05, z);
      this.group.add(post, bulb, cap);
      this.circles.push({ x, z, r: 0.25 });
    }
    // 벤치
    for (const a of [0.9, 2.3, 3.9, 5.4]) {
      const x = Math.cos(a) * 6.5, z = Math.sin(a) * 6.5;
      const b = new THREE.Group();
      const seat = mesh(new THREE.BoxGeometry(2, 0.12, 0.6), 0xc8905a); seat.position.y = 0.5;
      const back = mesh(new THREE.BoxGeometry(2, 0.5, 0.1), 0xc8905a); back.position.set(0, 0.85, -0.28);
      [-0.8, 0.8].forEach(lx => { const l = mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), 0x6a5a5a); l.position.set(lx, 0.25, 0); b.add(l); });
      b.add(seat, back); b.position.set(x, 0, z); b.lookAt(0, 0, 0);
      this.group.add(b);
      this.circles.push({ x, z, r: 0.8 });
    }

    // 내 집
    this.myHouse = this.makeHouse(profile.houseColor, profile.houseName, profile.houseStyle);
    this.myHouse.position.set(HOUSE_POS.x, 0, HOUSE_POS.z);
    this.group.add(this.myHouse);
    this.boxes.push({ x0: HOUSE_POS.x - HB.x, x1: HOUSE_POS.x + HB.x, z0: HOUSE_POS.z - HB.zb, z1: HOUSE_POS.z + HB.zf });
    this.door = new THREE.Vector3(HOUSE_POS.x, 0, HOUSE_POS.z + HB.door);

    // 친구 집터 : 방의 집 자리(SLOTS) 중 내 자리를 뺀 곳. 친구가 들어오면 그 자리에 친구 집이 생김
    this.lots = {}; this.friendHouses = {}; this.friendWinMats = [];
    SLOTS.forEach(([x, z], n) => {
      if (x === HOUSE_POS.x && z === HOUSE_POS.z) return;
      const lot = new THREE.Group();
      const base = mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.08, 28), 0xd9ecb0); base.position.y = 0.04;
      lot.add(base);
      for (let k = 0; k < 16; k++) {
        const fa = (k / 16) * Math.PI * 2;
        const fl = mesh(new THREE.SphereGeometry(0.16, 7, 5), [0xffa6c9, 0xfff27a, 0xffffff][k % 3]);
        fl.position.set(Math.cos(fa) * 4.0, 0.2, Math.sin(fa) * 4.0); lot.add(fl);
      }
      const sign = mesh(new THREE.BoxGeometry(0.08, 1, 0.08), 0x9a6a44); sign.position.y = 0.5; lot.add(sign);
      const label = makeLabel('친구 집 자리', '#7a5a3a', 'rgba(255,248,230,0.95)'); label.position.y = 1.25; label.scale.multiplyScalar(0.8); lot.add(label);
      lot.position.set(x, 0, z);
      this.group.add(lot);
      this.lots[n] = lot;
    });
  }

  makeHouse(colorId, name, style = 'basic') {
    // 큰 집 (26.11.22) : 안이 방 6개라 밖도 넓게. 문과 창문 크기는 그대로, 몸체와 창문 수를 늘림
    const W = HOUSE_W, D = HOUSE_D, H = 3.4;
    const wall = paletteHex(colorId);
    const roofC = colorId === 'white' ? 0x8fb8ff : style === 'dome' ? 0xff6b7a : new THREE.Color(wall).offsetHSL(0.02, 0.05, -0.22).getHex();
    const g = new THREE.Group();
    const body = mesh(new THREE.BoxGeometry(W, H, D), wall); body.position.y = H / 2;
    const trim = mesh(new THREE.BoxGeometry(W + 0.2, 0.3, D + 0.2), 0xffffff); trim.position.y = 0.15;
    const band = mesh(new THREE.BoxGeometry(W + 0.12, 0.18, D + 0.12), 0xffffff); band.position.y = H - 0.05;
    // 지붕 : 네모난 모임지붕 + 앞쪽 작은 박공(다락 창)
    const roof = mesh(new THREE.ConeGeometry(W * 0.75, 3.0, 4, 1), roofC); roof.position.y = H + 1.5; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, (D + 0.9) / (W + 0.9));
    const gable = mesh(new THREE.ConeGeometry(1.5, 1.6, 4, 1), roofC); gable.rotation.y = Math.PI / 4; gable.position.set(0, H + 1.05, D / 2 - 0.9); gable.scale.set(1, 1, 0.7);
    const gableWall = mesh(new THREE.BoxGeometry(1.9, 1.0, 1.2), wall); gableWall.position.set(0, H + 0.45, D / 2 - 0.7);
    const attic = mesh(new THREE.CircleGeometry(0.32, 16), 0xbfe8ff, { emissive: 0x000000 }); attic.position.set(0, H + 0.5, D / 2 - 0.08);
    const atticFrame = mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 16), 0xffffff); atticFrame.position.copy(attic.position);
    const chimney = mesh(new THREE.BoxGeometry(0.8, 2.0, 0.8), 0xd98a7a); chimney.position.set(W * 0.28, H + 1.9, -D * 0.15);
    const chimTop = mesh(new THREE.BoxGeometry(1.0, 0.2, 1.0), 0xc87a6a); chimTop.position.set(W * 0.28, H + 2.95, -D * 0.15);
    // 현관 : 문 + 작은 지붕과 기둥
    const fz = D / 2 + 0.02;
    const door = mesh(new THREE.BoxGeometry(1.2, 2, 0.12), 0xa0663e); door.position.set(0, 1.05, fz);
    const doorTop = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 16, 1, false, 0, Math.PI), 0xa0663e);
    doorTop.rotation.set(Math.PI / 2, Math.PI / 2, 0); doorTop.position.set(0, 2.05, fz);
    const knob = mesh(new THREE.SphereGeometry(0.07, 8, 6), 0xffd84d); knob.position.set(0.4, 1.0, fz + 0.08);
    const step = mesh(new THREE.BoxGeometry(2.4, 0.15, 1.1), 0xd8d0c0); step.position.set(0, 0.08, fz + 0.55);
    const porch = mesh(new THREE.BoxGeometry(2.8, 0.16, 1.3), 0xffffff); porch.position.set(0, 2.75, fz + 0.6);
    const porchRoof = mesh(new THREE.BoxGeometry(3.0, 0.14, 1.45), roofC); porchRoof.position.set(0, 2.9, fz + 0.62); porchRoof.rotation.x = 0.12;
    g.add(body, trim, band, door, doorTop, knob, step, porch, porchRoof);
    if (style === 'basic') g.add(roof, gable, gableWall, attic, atticFrame, chimney, chimTop);
    else g.add(...houseRoof(style, W, D, H, wall, roofC));
    for (const s of [-1, 1]) { const col = mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 8), 0xffffff); col.position.set(s * 1.25, 1.37, fz + 1.15); g.add(col); }
    this.windowMat = this.windowMat || toon({ color: 0xbfe8ff, emissive: 0x000000 });
    // 창문 : 문 양쪽(fl, fr), 왼쪽(l), 오른쪽(r), 뒤(b)는 열고 닫는 창문. 나머지(d로 시작)는 장식 창문
    const wins = {};
    const makeWin = (key, x, y, z, rotY, flowers) => {
      const w = new THREE.Group(); w.position.set(x, y, z); w.rotation.y = rotY;
      const frame = mesh(new THREE.BoxGeometry(1.1, 1.1, 0.1), 0xffffff); w.add(frame);
      const hole = mesh(new THREE.BoxGeometry(0.86, 0.86, 0.05), 0x5a4060); hole.position.z = 0.04; w.add(hole);
      const curtain = mesh(new THREE.BoxGeometry(0.84, 0.84, 0.02), 0xffb3c8); curtain.position.z = 0.07; w.add(curtain);
      const panes = [-1, 1].map(s => {
        const hinge = new THREE.Group(); hinge.position.set(0.43 * s, 0, 0.1);
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.86, 0.04), this.windowMat); p.position.x = -0.215 * s; hinge.add(p);
        const bar = mesh(new THREE.BoxGeometry(0.04, 0.86, 0.05), 0xffffff); bar.position.x = -0.42 * s; hinge.add(bar);
        w.add(hinge); return hinge;
      });
      if (flowers) {
        const box = mesh(new THREE.BoxGeometry(1.2, 0.25, 0.35), 0x9a6a44); box.position.set(0, -0.65, 0.18); w.add(box);
        for (let k = 0; k < 3; k++) { const f = mesh(new THREE.SphereGeometry(0.12, 7, 5), [0xff7aa8, 0xfff27a, 0xffffff][k]); f.position.set((k - 1) * 0.35, -0.45, 0.18); w.add(f); }
      }
      g.add(w);
      wins[key] = { panes, curtain, hole };
    };
    makeWin('fl', -2.2, 1.9, fz, 0, true);
    makeWin('fr', 2.2, 1.9, fz, 0, true);
    makeWin('d1', -3.9, 1.9, fz, 0, true);
    makeWin('d2', 3.9, 1.9, fz, 0, true);
    makeWin('l', -W / 2 - 0.02, 1.9, -1.6, -Math.PI / 2, false);
    makeWin('d3', -W / 2 - 0.02, 1.9, 1.6, -Math.PI / 2, false);
    makeWin('r', W / 2 + 0.02, 1.9, -1.6, Math.PI / 2, false);
    makeWin('d4', W / 2 + 0.02, 1.9, 1.6, Math.PI / 2, false);
    makeWin('b', 0, 1.9, -D / 2 - 0.02, Math.PI, false);
    makeWin('d5', -3, 1.9, -D / 2 - 0.02, Math.PI, false);
    makeWin('d6', 3, 1.9, -D / 2 - 0.02, Math.PI, false);
    g.userData.wins = wins;
    if (this.winState) applyWindows(g, this.winState);
    outline(g, 0.045, 0x4a3048, 0.1);
    castAll(g, true, true);
    // 꽃밭 (집 앞 양옆)
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const f = mesh(new THREE.SphereGeometry(0.16, 7, 5), [0xff7aa8, 0xfff27a, 0xffffff, 0xc9a7ff, 0xff9a5a][k]); f.position.set(s * (2.0 + k * 0.6), 0.18, fz + 0.45); g.add(f); }
    if (name) { const lb = makeLabel(name, '#ffffff', 'rgba(176,80,122,0.9)'); lb.position.set(0, 3.55, fz + 1.3); lb.scale.multiplyScalar(1.3); g.add(lb); this.houseLabel = lb; }
    return g;
  }

  // 창문 열기, 커튼
  setWindows(state) { this.winState = state; applyWindows(this.myHouse, state); }

  // 별장 비닐하우스 (26.11.29) : 집 뒤 떨어진 곳의 유리 집. 안은 house.js의 별장 방 3개
  setGreenhouse(on) {
    if (this.greenhouse) { this.group.remove(this.greenhouse); this.boxes.splice(this.boxes.indexOf(this.greenhouseBox), 1); this.greenhouse = null; this.villaDoor = null; }
    if (!on) return;
    const g = makeVilla();
    const cx = VILLA_POS.x, cz = VILLA_POS.z, W = VILLA_W, D = VILLA_D;
    g.position.set(cx, 0, cz);
    this.group.add(g); this.greenhouse = g;
    this.greenhouseBox = { x0: cx - W / 2 - 0.1, x1: cx + W / 2 + 0.1, z0: cz - D / 2 - 0.1, z1: cz + D / 2 + 0.1 };
    this.boxes.push(this.greenhouseBox);
    this.villaDoor = new THREE.Vector3(cx, 0, cz + D / 2 + 1.3);
    this.greenWin = new THREE.Vector3(cx + 2, 1.5, cz - D / 2 - 0.5);  // 새 방 창문 (g)
    this.greenWin2 = new THREE.Vector3(cx - 2, 1.5, cz - D / 2 - 0.5); // 꽃방 창문 (g2)
  }
  // 마당 : 집 앞 울타리. 문(가운데)으로 사람만 드나듦, 동물은 울타리 안에서만
  get yardRect() { return { x0: HOUSE_POS.x - 3.4, x1: HOUSE_POS.x + 3.4, z0: HOUSE_POS.z + HOUSE_D / 2 + 1.4, z1: HOUSE_POS.z + HOUSE_D / 2 + 5.2 }; } // 가로등, 벤치와 겹치지 않는 크기
  setYard(on) {
    if (this.yard) { this.group.remove(this.yard); for (const b of this.yardBoxes) this.boxes.splice(this.boxes.indexOf(b), 1); this.yard = null; }
    if (!on) return;
    const R = this.yardRect, g = new THREE.Group(), T = 0.08;
    this.yardBoxes = [];
    const seg = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.8));
      for (let k = 0; k <= n; k++) { const p = mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), 0xffffff); p.position.set(x0 + (x1 - x0) * k / n, 0.45, z0 + (z1 - z0) * k / n); g.add(p); }
      for (const y of [0.35, 0.72]) { const r = mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) + T, 0.07, Math.abs(z1 - z0) + T), 0xfff4e0); r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); g.add(r); }
      this.yardBoxes.push({ x0: Math.min(x0, x1) - T, x1: Math.max(x0, x1) + T, z0: Math.min(z0, z1) - T, z1: Math.max(z0, z1) + T });
    };
    const gx = HOUSE_POS.x, gate = 0.9;
    seg(R.x0, R.z0, R.x0, R.z1); seg(R.x1, R.z0, R.x1, R.z1);
    seg(R.x0, R.z1, gx - gate, R.z1); seg(gx + gate, R.z1, R.x1, R.z1);
    // 뒤쪽은 현관 기둥 옆까지
    seg(R.x0, R.z0, HOUSE_POS.x - 1.5, R.z0); seg(HOUSE_POS.x + 1.5, R.z0, R.x1, R.z0);
    const grass = mesh(new THREE.CylinderGeometry(1, 1, 0.03, 24), 0xa8e08a); grass.scale.set((R.x1 - R.x0) / 2, 1, (R.z1 - R.z0) / 2); grass.position.set((R.x0 + R.x1) / 2, 0.03, (R.z0 + R.z1) / 2); grass.userData.noOutline = true; g.add(grass);
    const sign = makeLabel('🏡 마당', '#5a7a3a', 'rgba(255,255,255,0.9)'); sign.position.set(gx + gate + 0.6, 1.4, R.z1); sign.scale.multiplyScalar(0.7); g.add(sign);
    outline(g, 0.02, 0x4a3048, 0.05);
    this.group.add(g); this.yard = g;
    this.boxes.push(...this.yardBoxes);
  }

  // 친구 집 짓기와 허물기 (slot : 집 자리 번호)
  setFriendHouse(slot, colorId, name, style = 'basic') {
    this.removeFriendHouse(slot);
    const pos = SLOTS[slot]; if (!pos) return null;
    const tmp = { windowMat: null, houseLabel: null, winState: null };
    const h = World.prototype.makeHouse.call(tmp, colorId, name, style);
    h.position.set(pos[0], 0, pos[1]);
    this.group.add(h);
    const box = { x0: pos[0] - HB.x, x1: pos[0] + HB.x, z0: pos[1] - HB.zb, z1: pos[1] + HB.zf, friend: slot };
    this.boxes.push(box);
    if (this.lots[slot]) this.lots[slot].visible = false;
    this.friendHouses[slot] = { mesh: h, box, winMat: tmp.windowMat, label: tmp.houseLabel, door: new THREE.Vector3(pos[0], 0, pos[1] + HB.door) };
    return this.friendHouses[slot];
  }
  setFriendVilla(slot, on) {
    this.friendVillas = this.friendVillas || {};
    const old = this.friendVillas[slot];
    if (old) { this.group.remove(old.mesh); this.boxes.splice(this.boxes.indexOf(old.box), 1); delete this.friendVillas[slot]; }
    const v = VILLAS[slot];
    if (!on || !v) return;
    const g = makeVilla('🌿 친구 별장'); g.position.set(v[0], 0, v[1]); this.group.add(g);
    const box = { x0: v[0] - VILLA_W / 2 - 0.1, x1: v[0] + VILLA_W / 2 + 0.1, z0: v[1] - VILLA_D / 2 - 0.1, z1: v[1] + VILLA_D / 2 + 0.1 };
    this.boxes.push(box);
    this.friendVillas[slot] = { mesh: g, box };
  }
  removeFriendHouse(slot) {
    const f = this.friendHouses[slot]; if (!f) return;
    this.group.remove(f.mesh);
    this.boxes.splice(this.boxes.indexOf(f.box), 1);
    if (this.lots[slot]) this.lots[slot].visible = true;
    delete this.friendHouses[slot];
  }
  rebuildHouse(profile) {
    this.group.remove(this.myHouse);
    this.myHouse = this.makeHouse(profile.houseColor, profile.houseName, profile.houseStyle);
    this.myHouse.position.set(HOUSE_POS.x, 0, HOUSE_POS.z);
    this.group.add(this.myHouse);
  }

  buildSky() {
    // 별
    const N = 700, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.45 + 0.05;
      pos[i * 3] = Math.cos(u) * Math.cos(v * Math.PI) * 400;
      pos[i * 3 + 1] = Math.abs(Math.sin(v * Math.PI)) * 300 + 40;
      pos[i * 3 + 2] = Math.sin(u) * Math.cos(v * Math.PI) * 400;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.scene.add(this.stars);
    this.sunMesh = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1a8, fog: false }));
    this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfdf6d8, fog: false }));
    this.scene.add(this.sunMesh, this.moonMesh);
    // 반딧불이 (밤)
    const FN = 140, fp = new Float32Array(FN * 3);
    this.fireflySeeds = [];
    for (let i = 0; i < FN; i++) {
      const inM = i < 70;
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * (inM ? MEADOW.r : 90);
      const x = (inM ? MEADOW.x : 0) + Math.cos(a) * d, z = (inM ? MEADOW.z : 0) + Math.sin(a) * d;
      this.fireflySeeds.push({ x, z, y: height(x, z) + 0.6 + Math.random() * 1.6, p: Math.random() * 10 });
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    this.fireflies = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xf6ff8a, size: 0.28, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.fireflies);
  }

  update(dt, t, night) {
    TIME.value = t;
    if (this.spout) this.spout.scale.y = 1 + Math.sin(t * 6) * 0.15;
    if (this.water) this.water.material.emissive.setHex(night > 0.5 ? 0x0a1a30 : 0x1a4a66);
    if (night > 0.01) {
      const p = this.fireflies.geometry.attributes.position;
      this.fireflySeeds.forEach((f, i) => {
        p.setXYZ(i, f.x + Math.sin(t * 0.7 + f.p) * 1.2, f.y + Math.sin(t * 1.3 + f.p * 2) * 0.4, f.z + Math.cos(t * 0.6 + f.p) * 1.2);
      });
      p.needsUpdate = true;
    }
    this.fireflies.material.opacity = night * (0.6 + Math.sin(t * 3) * 0.3);
    this.fireflies.visible = night > 0.01;
  }

  // 충돌 처리 (원 + 상자 + 연못 + 세계 경계)
  collide(pos, rad, allowWater = false, skipObstacles = false) {
    if (isSea(pos.x)) return seaCollide(pos, rad, allowWater, skipObstacles);
    if (Math.hypot(pos.x, pos.z) > WORLD_R - 1 && pos.x > 90) { pos.z = Math.max(-60, Math.min(60, pos.z)); return this.collideObstacles(pos, rad, skipObstacles); } // 동쪽 산 : 바닷가 마을로 넘어감 (고갯길이 가장 낮음)
    const near = skipObstacles ? [] : this.circles;
    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const rr = c.r + rad;
      if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; pos.x += dx * k; pos.z += dz * k; }
    }
    for (const b of (skipObstacles ? [] : this.boxes)) {
      if (pos.x > b.x0 - rad && pos.x < b.x1 + rad && pos.z > b.z0 - rad && pos.z < b.z1 + rad) {
        const pl = pos.x - (b.x0 - rad), pr = (b.x1 + rad) - pos.x, pb = pos.z - (b.z0 - rad), pf = (b.z1 + rad) - pos.z;
        const m = Math.min(pl, pr, pb, pf);
        if (m === pl) pos.x = b.x0 - rad; else if (m === pr) pos.x = b.x1 + rad; else if (m === pb) pos.z = b.z0 - rad; else pos.z = b.z1 + rad;
      }
    }
    if (!allowWater) {
      const p = this.pondBlock, dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz), rr = p.r + rad;
      if (d < rr && d > 1e-6) { pos.x = p.x + dx / d * rr; pos.z = p.z + dz / d * rr; }
    }
    const dc = Math.hypot(pos.x, pos.z);
    if (dc > WORLD_R - 1) { pos.x *= (WORLD_R - 1) / dc; pos.z *= (WORLD_R - 1) / dc; }
  }

  collideObstacles(pos, rad, skip) {
    if (skip) return;
    for (const c of this.circles) { const dx = pos.x - c.x, dz = pos.z - c.z, rr = c.r + rad; if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue; const d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; pos.x += dx * k; pos.z += dz * k; } }
  }
  // 26.11.29 E : 고개 근처에서는 먼 숲 물건을 그리지 않음 (바닷가 쪽에서 숲 전체가 한눈에 들어올 때 무거워서)
  cullFar(px, pz, on) {
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (const c of this.group.children) {
      if (c.userData.cullR === undefined) { box.setFromObject(c); c.userData.cullR = box.isEmpty() ? 0 : box.getSize(v).length() / 2; box.getCenter(v); c.userData.cullC = [v.x, v.z]; }
      const r = c.userData.cullR, cc = c.userData.cullC;
      const hide = on && r < 40 && Math.hypot(cc[0] - px, cc[1] - pz) > 95 + r;
      if (!!c.userData.culled !== hide) { c.userData.culled = hide; c.traverse(o => o.layers.set(hide ? 1 : 0)); }
    }
  }
  height(x, z) { return height(x, z); }

  // 올라탈 나무 (잎이 낮은 소나무는 빼고)
  nearestTree(x, z, maxD = 30) {
    let best = null, bd = maxD * maxD;
    for (const t of this.trees) {
      if (t.type === 'pine') continue; const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < bd) { bd = d; best = t; } }
    return best;
  }
}

export function applyWindows(house, state) {
  const wins = house && house.userData.wins;
  if (!wins || !state) return;
  for (const [k, w] of Object.entries(wins)) {
    const st = state[k] || { open: false, cur: true };
    w.panes.forEach((p, i) => { p.rotation.y = st.open ? (i ? 1 : -1) * 1.9 : 0; });
    w.curtain.visible = !st.cur;
  }
}

// 여러 지오메트리를 하나로 합치기 (index 없는 형태)
export function mergeGeos(geos) {
  const ng = geos.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; ng.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of ng) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// 별장 비닐하우스 밖 모습 : 흰 뼈대, 둥근 유리 지붕, 앞문과 이름표, 안에 보이는 화분
export function makeVilla(name = '🌿 별장 비닐하우스') {
  const g = new THREE.Group(), W = VILLA_W, D = VILLA_D, H = 2.4;
  const glass = new THREE.MeshBasicMaterial({ color: 0xe6fff0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  const base = mesh(new THREE.BoxGeometry(W + 0.3, 0.25, D + 0.3), 0xe8e2d6); base.position.y = 0.12; g.add(base);
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), glass); body.position.y = H / 2 + 0.25; g.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, W, 20, 1, true, 0, Math.PI), glass);
  roof.rotation.z = Math.PI / 2; roof.scale.set(0.5, 1, 1); roof.position.y = H + 0.25; g.add(roof);
  for (let k = 0; k <= 4; k++) {
    const x = -W / 2 + W * k / 4;
    const arc = mesh(new THREE.TorusGeometry(D / 2, 0.05, 5, 20, Math.PI), 0xffffff); arc.rotation.y = Math.PI / 2; arc.scale.y = 0.5; arc.position.set(x, H + 0.25, 0); g.add(arc);
    for (const sz of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.09, H, 0.09), 0xffffff); p.position.set(x, H / 2 + 0.25, sz * D / 2); g.add(p); }
  }
  for (const y of [0.3, H + 0.25]) for (const sz of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(W, 0.08, 0.08), 0xffffff); r.position.set(0, y, sz * D / 2); g.add(r); }
  // 안에 보이는 화분과 꽃
  for (let k = 0; k < 8; k++) {
    const x = -W / 2 + 0.8 + (k % 4) * (W - 1.6) / 3, z = k < 4 ? -D / 2 + 0.8 : 0.4;
    const pot = mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.35, 10), 0xc8905a); pot.position.set(x, 0.42, z); g.add(pot);
    const lf = mesh(new THREE.SphereGeometry(0.36, 9, 7), [0x6cc35f, 0x8fdc8f, 0xff9ec3, 0xffd84d][k % 4]); lf.position.set(x, 0.85, z); g.add(lf);
  }
  // 앞문
  const door = mesh(new THREE.BoxGeometry(1.2, 2, 0.08), 0x9ad0a0); door.position.set(0, 1.25, D / 2 + 0.03); g.add(door);
  const knob = mesh(new THREE.SphereGeometry(0.07, 8, 6), 0xffd84d); knob.position.set(0.4, 1.2, D / 2 + 0.1); g.add(knob);
  const step = mesh(new THREE.BoxGeometry(2, 0.15, 0.9), 0xd8d0c0); step.position.set(0, 0.08, D / 2 + 0.5); g.add(step);
  // 뒤 창문 두 개
  for (const x of [-2, 2]) { const w = mesh(new THREE.BoxGeometry(1.0, 0.8, 0.06), 0xffffff); w.position.set(x, 1.5, -D / 2 - 0.03); g.add(w); }
  outline(g, 0.03, 0x4a3048, 0.08);
  const lb = makeLabel(name, '#ffffff', 'rgba(90,150,100,0.9)'); lb.position.set(0, H + 1.9, D / 2); lb.scale.multiplyScalar(1.0); g.add(lb);
  return g;
}

// 풀 한 포기 : 잎 n장. 잎은 아래가 넓고 끝이 둥글며 바깥으로 휨
export function grassTuft(n = 7) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const h = 0.32 + ((i * 37) % 10) / 10 * 0.28, w = 0.095, bend = 0.12 + ((i * 53) % 7) / 7 * 0.12, seg = 3;
    const pos = [], nor = [];
    const pt = t => { const ww = w * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3))) + 0.01; /* 끝이 둥근 잎 */ return [ww, t * h, bend * t * t]; };
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg, t1 = (k + 1) / seg, a = pt(t0), b = pt(t1);
      const q = [[-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]];
      for (const v of q) { pos.push(...v); nor.push(0, 0.65, -0.76); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.rotateY(i / n * Math.PI * 2 + (i % 2) * 0.4);
    g.translate(Math.cos(i * 2.3) * 0.05, 0, Math.sin(i * 2.3) * 0.05);
    parts.push(g);
  }
  return mergeGeos(parts);
}
// 말랑한 나무 층 : 아래가 둥글게 부푼 납작한 덩이
function softTier(r, h) {
  const g = new THREE.SphereGeometry(1, 18, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); const k = y > 0 ? 1 - y * 0.55 : 1; // 위로 갈수록 좁아짐
    p.setXYZ(i, p.getX(i) * r * k, y * h * 0.55, p.getZ(i) * r * k);
  }
  g.computeVertexNormals();
  return g;
}

// 집 지붕 모양 (기본 모임지붕 말고) : 세모 지붕, 버섯 집, 성
function houseRoof(style, W, D, H, wall, roofC) {
  const out = [];
  if (style === 'gable') {
    const sh = new THREE.Shape(); sh.moveTo(-W / 2 - 0.5, 0); sh.lineTo(W / 2 + 0.5, 0); sh.lineTo(0, 3.0); sh.lineTo(-W / 2 - 0.5, 0);
    const roof = mesh(new THREE.ExtrudeGeometry(sh, { depth: D + 0.8, bevelEnabled: false }), roofC); roof.position.set(0, H, -D / 2 - 0.4); out.push(roof);
    const tri = new THREE.Shape(); tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, 2.6); tri.lineTo(-W / 2, 0);
    for (const z of [D / 2 + 0.41, -D / 2 - 0.51]) { const f = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), wall); f.position.set(0, H, z); out.push(f); } // 앞뒤 세모 벽 (지붕 끝보다 조금 작게)
    const win = mesh(new THREE.CircleGeometry(0.38, 16), 0xbfe8ff); win.position.set(0, H + 1.0, D / 2 + 0.53); out.push(win);
    const fr = mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 16), 0xffffff); fr.position.copy(win.position); out.push(fr);
    const ch = mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), 0xd98a7a); ch.position.set(W * 0.3, H + 1.8, -D * 0.2); out.push(ch);
  } else if (style === 'dome') {
    // 버섯 집 : 둥근 빨간 갓 + 흰 점
    const cap = mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), roofC);
    cap.scale.set(W / 2 + 0.9, 3.0, D / 2 + 0.9); cap.position.y = H - 0.1; out.push(cap);
    const rim = mesh(new THREE.TorusGeometry(1, 0.09, 8, 40), roofC); rim.rotation.x = Math.PI / 2; rim.scale.set(W / 2 + 0.9, D / 2 + 0.9, 1); rim.position.y = H - 0.1; out.push(rim);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2 + 0.3, up = 0.35 + (k % 3) * 0.2;
      const d = mesh(new THREE.SphereGeometry(0.32 + (k % 2) * 0.12, 10, 8), 0xffffff);
      d.scale.y = 0.45;
      d.position.set(Math.cos(a) * (W / 2 + 0.9) * Math.cos(up), H - 0.1 + Math.sin(up) * 3.0, Math.sin(a) * (D / 2 + 0.9) * Math.cos(up));
      d.lookAt(0, H - 4, 0); out.push(d);
    }
    const top = mesh(new THREE.SphereGeometry(0.5, 12, 10), 0xffffff); top.scale.y = 0.4; top.position.y = H + 2.85; out.push(top);
  } else if (style === 'castle') {
    // 성 : 평평한 지붕 + 톱니 + 앞쪽 양 모서리 탑과 뾰족 지붕, 깃발
    const deck = mesh(new THREE.BoxGeometry(W + 0.3, 0.3, D + 0.3), wall); deck.position.y = H + 0.1; out.push(deck);
    const n = 9;
    for (let k = 0; k < n; k++) for (const z of [D / 2, -D / 2]) { const b = mesh(new THREE.BoxGeometry(0.6, 0.55, 0.4), wall); b.position.set(-W / 2 + 0.3 + k * (W - 0.6) / (n - 1), H + 0.5, z); out.push(b); }
    for (let k = 1; k < 6; k++) for (const x of [W / 2, -W / 2]) { const b = mesh(new THREE.BoxGeometry(0.4, 0.55, 0.6), wall); b.position.set(x, H + 0.5, -D / 2 + k * D / 6); out.push(b); }
    for (const sx of [-1, 1]) for (const sz of [1, -1]) {
      const x = sx * (W / 2 + 0.2), z = sz * (D / 2 + 0.2);
      const tw = mesh(new THREE.CylinderGeometry(0.9, 1.0, H + 1.6, 16), wall); tw.position.set(x, (H + 1.6) / 2, z); out.push(tw);
      const cone = mesh(new THREE.ConeGeometry(1.15, 2.0, 16), roofC); cone.position.set(x, H + 2.6, z); out.push(cone);
      if (sz > 0) {
        const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), 0x8a8a9a); pole.position.set(x, H + 4.0, z); out.push(pole);
        const flag = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.03), 0xff7aa8); flag.position.set(x + 0.27, H + 4.3, z); out.push(flag);
        const slit = mesh(new THREE.BoxGeometry(0.18, 0.5, 0.05), 0x5a4060); slit.position.set(x, H + 0.4, z + 0.98); out.push(slit);
      }
    }
  }
  return out;
}
