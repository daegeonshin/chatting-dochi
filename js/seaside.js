import * as THREE from 'three';
import { outline, castAll, GFX, waterMat, toon } from './look.js';
import { mesh, makeLabel, seeded, clamp } from './utils.js';
import { mergeGeos, height as worldHeight } from './world.js';

// 26.11.29 E : 바닷가 마을. 숲 동쪽 산고개 너머(x + 290)에 이어 붙임. 걸어서도, 비행기로도 넘어감
// 땅 높이와 충돌은 world.js의 height(), collide()가 x 값으로 알아서 바닷가 쪽을 부름. 고개를 벗어나면 한 마을만 그림
// 북쪽이 마을, 남쪽(+z)이 바다. 동쪽 곶 위에 등대, 서쪽에 갯벌과 절벽, 바다 쪽에 방파제, 선착장, 작은 무인도
export const SEA = { x: 290, z: 0 };
export const isSea = x => x > 165;
const WY = -0.4; // 바닷물 높이
// 26.12.10 5단계 : 배 타는 곳 (선착장 가로 데크 끝) 과 배 높이, 배가 다닐 수 있는 곳
export const SEA_WY = WY;
export const BOAT_Y = WY - 0.08;
const BOAT_DOCK = { x: 10, z: 46.5 };
const deep1 = (lx, lz) => seaHeight(lx, lz) < -0.85;
const deepAt = (lx, lz) => deep1(lx, lz) && deep1(lx + 1.3, lz) && deep1(lx - 1.3, lz) && deep1(lx, lz + 1.6) && deep1(lx, lz - 1.6); // 배 몸통 둘레까지
const lastBoat = { x: 0, z: 0 };
export function boatCollide(pos) {
  let lx = clamp(pos.x - SEA.x, -118, 108), lz = clamp(pos.z - SEA.z, -74, 124);
  for (const c of COL.circles) { // 매어 둔 배, 등대 기둥
    const dx = pos.x - c.x, dz = pos.z - c.z, rr = c.r + 1.0;
    if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
    const d = Math.hypot(dx, dz); if (d < rr && d > 1e-6) { lx = c.x - SEA.x + dx / d * rr; lz = c.z - SEA.z + dz / d * rr; }
  }
  if (!deepAt(lx, lz)) {
    // 땅, 모래톱, 방파제, 선착장에는 못 올라감 : x만, z만 바꿔 보고 안 되면 제자리
    if (deepAt(lx, lastBoat.z)) lz = lastBoat.z; else if (deepAt(lastBoat.x, lz)) lx = lastBoat.x; else { lx = lastBoat.x; lz = lastBoat.z; }
  }
  lastBoat.x = lx; lastBoat.z = lz;
  pos.x = lx + SEA.x; pos.z = lz + SEA.z;
}
export function boatStart() { lastBoat.x = BOAT_DOCK.x; lastBoat.z = BOAT_DOCK.z; return { x: BOAT_DOCK.x + SEA.x, z: BOAT_DOCK.z + SEA.z }; }
// 배에서 내릴 땅 (가까운 걸을 수 있는 곳, 없으면 null)
export function landNear(wx, wz, maxR = 4.5) {
  for (let r = 1.2; r <= maxR; r += 0.6) for (let k = 0; k < 20; k++) {
    const a = k / 20 * Math.PI * 2, lx = wx - SEA.x + Math.cos(a) * r, lz = wz - SEA.z + Math.sin(a) * r;
    if (seaHeight(lx, lz) > -0.25) return { x: lx + SEA.x, z: lz + SEA.z };
  }
  return null;
}
// 배 타는 곳 가까이 (선착장 가로 데크 위)
export const atBoatDock = (wx, wz) => { const lx = wx - SEA.x, lz = wz - SEA.z; return lx > 2 && lx < 20 && lz > 39 && lz < 44; };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// 바다 위 걸을 수 있는 곳 (마을 좌표)
const BREAKWATER = { x0: -23, x1: -18, z0: 12, z1: 82, y: 1.0 };
const DOCK = [{ x0: 8, x1: 11.5, z0: 12, z1: 42, y: 0.55 }, { x0: 2, x1: 20, z0: 40, z1: 43.5, y: 0.55 }];
const PIERS = [BREAKWATER, ...DOCK];
const ISLAND = { x: -46, z: 94, r: 11 };
const CAVE_MOUTH = { x: -79, z: 8 }; // 26.12.10 서쪽 절벽 동굴 입구 앞 (마을 좌표)

const flatK = x => sm(-74, -64, x) * sm(-26, -36, x);   // 갯벌 (서쪽 바닷가)
const capeK = x => sm(46, 60, x);                        // 동쪽 곶
const westK = x => sm(-74, -86, x);                      // 서쪽 절벽
const shoreZ = x => 22 + Math.sin(x * 0.07) * 1.5 + flatK(x) * 14 + capeK(x) * 32;

function landH(x, z) {
  let h = 1 + 0.3 * Math.sin(x * 0.05 + 1) * Math.cos(z * 0.07);
  h += capeK(x) * 7 + westK(x) * 9;
  h += sm(-58, -78, z) * 10 + sm(98, 116, Math.abs(x)) * 10; // 마을 뒤 언덕과 양 끝
  return h;
}
// 마을 좌표의 땅 높이
export function seaHeight(x, z) {
  const sz = shoreZ(x), land = landH(x, z);
  let beach;
  if (z < sz - 13) beach = land;
  else if (z < sz) beach = lerp(land, -0.15, sm(sz - 13, sz, z));
  else beach = -0.15 - Math.min(3, (z - sz) * 0.25);
  const fk = flatK(x);
  if (fk > 0 && z < sz + 0.5) beach = lerp(beach, -0.25, fk * sm(sz - 26, sz - 20, z));
  const ck = Math.max(capeK(x), westK(x));
  const cliff = z < sz - 2 ? land : lerp(land, -3, sm(sz - 2, sz + 1.5, z));
  let h = lerp(beach, cliff, ck);
  const di = Math.hypot(x - ISLAND.x, z - ISLAND.z);
  if (di < ISLAND.r + 4) h = Math.max(h, lerp(-2.5, 0.9, sm(ISLAND.r + 3, ISLAND.r - 4, di)));
  for (const p of PIERS) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) h = Math.max(h, p.y);
  return h;
}

// 충돌 (월드 좌표) : 건물 상자, 나무와 기둥 원, 바다
const COL = { circles: [], boxes: [] };
const lastOk = new WeakMap(); // 물에 들어가면 바로 전 자리로
const walkable = (lx, lz) => seaHeight(lx, lz) > -0.3;
export function seaCollide(pos, rad, allowWater = false, skipObstacles = false) {
  if (!skipObstacles) {
    for (const c of COL.circles) {
      const dx = pos.x - c.x, dz = pos.z - c.z, rr = c.r + rad;
      if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; pos.x += dx * k; pos.z += dz * k; }
    }
    for (const b of COL.boxes) {
      if (pos.x > b.x0 - rad && pos.x < b.x1 + rad && pos.z > b.z0 - rad && pos.z < b.z1 + rad) {
        const pl = pos.x - (b.x0 - rad), pr = (b.x1 + rad) - pos.x, pb = pos.z - (b.z0 - rad), pf = (b.z1 + rad) - pos.z;
        const m = Math.min(pl, pr, pb, pf);
        if (m === pl) pos.x = b.x0 - rad; else if (m === pr) pos.x = b.x1 + rad; else if (m === pb) pos.z = b.z0 - rad; else pos.z = b.z1 + rad;
      }
    }
  }
  let lx = clamp(pos.x - SEA.x, -130, 112), lz = clamp(pos.z - SEA.z, -74, 128);
  if (lx < -112) lz = clamp(lz, -60, 60); // 숲으로 넘어가는 산 (고갯길이 가장 낮음)
  if (!allowWater) {
    const prev = lastOk.get(pos);
    if (!walkable(lx, lz)) {
      if (prev && Math.hypot(prev[0] - lx, prev[1] - lz) < 3) {
        // 물가를 따라 미끄러지게 : x만, z만 바꿔 보고 안 되면 제자리
        if (walkable(lx, prev[1])) lz = prev[1];
        else if (walkable(prev[0], lz)) lx = prev[0];
        else { lx = prev[0]; lz = prev[1]; }
      } else {
        // 멀리서 갑자기 물에 들어온 경우 (내려앉기 등) : 섬 근처면 섬 가운데로, 아니면 뭍(북쪽)으로
        const toIsland = Math.hypot(lx - ISLAND.x, lz - ISLAND.z) < ISLAND.r + 8;
        for (let k = 0; k < 160 && !walkable(lx, lz); k++) {
          if (toIsland) { const dx = ISLAND.x - lx, dz = ISLAND.z - lz, d = Math.hypot(dx, dz) || 1; lx += dx / d * 0.3; lz += dz / d * 0.3; }
          else lz -= 0.3;
        }
      }
    }
    lastOk.set(pos, [lx, lz]);
  }
  pos.x = lx + SEA.x; pos.z = lz + SEA.z;
}

// ───────── 모양 만들기 ─────────
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function gableRoof(w, d, h, color) {
  // 세모 지붕 (앞뒤로 긴 삼각기둥)
  const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.3, 0); s.lineTo(w / 2 + 0.3, 0); s.lineTo(0, h); s.lineTo(-w / 2 - 0.3, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.6, bevelEnabled: false }); g.translate(0, 0, -(d + 0.6) / 2);
  return mesh(g, color);
}
function windowAt(g, x, y, z, w = 0.9, h = 0.8) { const m = mesh(BOX(w, h, 0.08), 0xbfe8ff, { emissive: 0x1a3040 }); m.position.set(x, y, z); g.add(m); return m; }

// 집 한 채 : 앞(+z)이 바다 쪽
function building(o) {
  const { w, d, h, wall, roof, roofH = 1.6, door = 0x8a5a3a, flat = false } = o;
  const g = new THREE.Group();
  const body = mesh(BOX(w, h, d), wall); body.position.y = h / 2; g.add(body);
  if (flat) { const r = mesh(BOX(w + 0.4, 0.35, d + 0.4), roof); r.position.y = h + 0.17; g.add(r); }
  else { const r = gableRoof(w, d, roofH, roof); r.position.y = h; g.add(r); }
  const dr = mesh(BOX(1.1, 1.9, 0.1), door); dr.position.set(o.doorX || 0, 0.95, d / 2 + 0.04); g.add(dr);
  const nw = Math.max(1, Math.floor(w / 2.6));
  for (let i = 0; i < nw; i++) {
    const x = -w / 2 + (i + 0.5) * (w / nw);
    if (Math.abs(x - (o.doorX || 0)) < 1.1) continue;
    windowAt(g, x, h * 0.6, d / 2 + 0.05);
  }
  if (o.floors === 2) for (let i = 0; i < nw; i++) windowAt(g, -w / 2 + (i + 0.5) * (w / nw), h * 0.82, d / 2 + 0.05);
  return g;
}
function palm(r) {
  const g = new THREE.Group();
  const lean = (r() - 0.5) * 0.5, dir = r() * 6.28;
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) {
    const seg = mesh(new THREE.CylinderGeometry(0.2 - i * 0.018, 0.24 - i * 0.018, 1.05, 7), i % 2 ? 0xa07a50 : 0x8f6a44);
    x += Math.cos(dir) * lean * i * 0.12; seg.position.set(x, y + 0.5, Math.sin(dir) * lean * i * 0.12 * (i / 2)); y += 1;
    g.add(seg);
  }
  const top = new THREE.Vector3(x, y, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const lf = mesh(new THREE.SphereGeometry(0.5, 8, 4), i % 2 ? 0x4fb35a : 0x3fa04e);
    lf.scale.set(3.4, 0.22, 0.75); lf.rotation.set(0, -a, -0.45);
    lf.position.set(top.x + Math.cos(a) * 1.4, top.y - 0.25, top.z + Math.sin(a) * 1.4);
    g.add(lf);
  }
  const co = mesh(new THREE.SphereGeometry(0.22, 8, 6), 0x7a5230); co.position.set(top.x + 0.25, top.y - 0.25, 0.2); g.add(co);
  return g;
}
function roundTree(r) {
  const g = new THREE.Group();
  const t = mesh(new THREE.CylinderGeometry(0.25, 0.35, 2, 7), 0x8f6a44); t.position.y = 1; g.add(t);
  const s = 1.4 + r() * 0.8;
  const c = mesh(new THREE.IcosahedronGeometry(s, 1), r() < 0.5 ? 0x6cc35f : 0x5fb35a); c.position.y = 2 + s * 0.8; g.add(c);
  return g;
}
function crate(c = 0xc08a55) { const m = mesh(BOX(0.8, 0.6, 0.6), c); m.position.y = 0.3; return m; }
function tetrapod() {
  const g = new THREE.Group();
  const dirs = [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]];
  for (const d of dirs) {
    const leg = mesh(new THREE.CylinderGeometry(0.22, 0.42, 1.4, 6), 0xd6d1c7);
    leg.position.set(d[0] * 0.6, d[1] * 0.6, d[2] * 0.6);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d));
    g.add(leg);
  }
  return g;
}
function lifebuoy() {
  const g = new THREE.Group();
  const post = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), 0xffffff); post.position.y = 0.8; g.add(post);
  for (let i = 0; i < 4; i++) {
    const q = mesh(new THREE.TorusGeometry(0.38, 0.11, 6, 4, Math.PI / 2), i % 2 ? 0xffffff : 0xff4a3a);
    q.rotation.z = i * Math.PI / 2; q.position.set(0, 1.3, 0.12); g.add(q);
  }
  return g;
}
function seagull() {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(0.22, 8, 6), 0xffffff); b.scale.set(1, 0.8, 1.6); g.add(b);
  const hd = mesh(new THREE.SphereGeometry(0.14, 8, 6), 0xffffff); hd.position.set(0, 0.15, 0.3); g.add(hd);
  const bk = mesh(new THREE.ConeGeometry(0.04, 0.16, 5), 0xffb02a); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.13, 0.48); g.add(bk);
  for (const s of [-1, 1]) { const w = mesh(BOX(0.5, 0.04, 0.26), 0xb8c0c8); w.position.set(s * 0.28, 0.08, -0.02); w.rotation.z = s * 0.25; g.add(w); }
  return g;
}
function boat(color, sail = false) {
  const g = new THREE.Group();
  const hull = mesh(BOX(1.8, 0.7, 4.2), color); hull.position.y = 0.2; g.add(hull);
  const bow = mesh(new THREE.ConeGeometry(0.9, 1.4, 4), color); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.5); bow.position.set(0, 0.2, 2.75); g.add(bow);
  const rim = mesh(BOX(1.9, 0.12, 4.3), 0xffffff); rim.position.y = 0.6; g.add(rim);
  if (sail) {
    const mast = mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 6), 0xf2efe6); mast.position.set(0, 2.8, 0.4); g.add(mast);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 3.8); s.lineTo(-2.0, 0); s.lineTo(0, 0);
    const sl = new THREE.Mesh(new THREE.ShapeGeometry(s), toon({ color: 0xfffaf0, side: THREE.DoubleSide }));
    sl.rotation.y = Math.PI / 2; sl.position.set(0, 0.8, 0.35); g.add(sl);
  } else {
    const cab = mesh(BOX(1.3, 1.1, 1.4), 0xffffff); cab.position.set(0, 1.1, -0.6); g.add(cab);
    const roof = mesh(BOX(1.5, 0.15, 1.6), color); roof.position.set(0, 1.72, -0.6); g.add(roof);
    windowAt(g, 0, 1.25, 0.12, 0.9, 0.4);
    const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5), 0xdddddd); pole.position.set(0, 2.4, -0.9); g.add(pole);
    const flag = mesh(BOX(0.04, 0.3, 0.5), 0xff5a5a); flag.position.set(0, 3.0, -1.15); g.add(flag);
  }
  return g;
}

// 같은 재질끼리 하나로 합치기 (그리는 횟수를 줄여 폰에서 가볍게)
function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map(), dead = [];
  group.traverse(o => {
    if (!o.isMesh || o.userData.keep) return;
    const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo);
    dead.push(o);
  });
  for (const o of dead) o.parent.remove(o);
  for (const [m, geos] of byMat) group.add(new THREE.Mesh(mergeGeos(geos), m));
}

export class SeaTown {
  constructor(scene, S) {
    this.S = S;
    if (!S.shells) S.shells = 0;
    if (!S.clams) S.clams = {};
    this.group = new THREE.Group(); this.group.position.set(SEA.x, 0, SEA.z);
    this.group.visible = false;
    scene.add(this.group);
    this.boxes = COL.boxes; this.circles = COL.circles;
    this.boats = []; this.clams = [];
    const st = new THREE.Group(); // 합칠 것 (움직이지 않는 것)
    this.st = st;
    this.r = seeded(20261129);
    this.buildGround();
    this.buildHarbor(st);
    this.buildTown(st);
    this.buildNature(st);
    bake(st);
    this.group.add(st);
    const hi = GFX.level === 'high';
    outline(this.group, 0.05, 0x3a4a5a, 0.12);
    castAll(this.group, hi, false);
    this.ground.castShadow = false; this.ground.receiveShadow = true;
    this.water.castShadow = false;
    this.buildLive();
  }
  // 월드 좌표로 바꾸기
  wx(x) { return x + SEA.x; } wz(z) { return z + SEA.z; }
  put(parent, obj, x, z, yOff = 0, rot = 0) { obj.position.set(x, seaHeight(x, z) + yOff, z); obj.rotation.y = rot; parent.add(obj); return obj; }
  box(x, z, w, d) { COL.boxes.push({ x0: this.wx(x - w / 2), x1: this.wx(x + w / 2), z0: this.wz(z - d / 2), z1: this.wz(z + d / 2) }); }
  circle(x, z, r) { COL.circles.push({ x: this.wx(x), z: this.wz(z), r }); }
  label(parent, text, x, y, z, color = '#ffffff', bg = 'rgba(40,110,180,0.88)', s = 1) { const lb = makeLabel(text, color, bg); lb.position.set(x, y, z); lb.scale.multiplyScalar(s * 2.2); parent.add(lb); return lb; }

  buildGround() {
    const W = 300, D = 300, segX = 150, segZ = 150;
    const g = new THREE.PlaneGeometry(W, D, segX, segZ); g.rotateX(-Math.PI / 2); g.translate(0, 0, 10);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const c = new THREE.Color(), r = this.r;
    const C = { grass: new THREE.Color(0x9fd873), grass2: new THREE.Color(0x8ccc66), sand: new THREE.Color(0xf6e3b0), wet: new THREE.Color(0xdcc490), mud: new THREE.Color(0x8d7b66), rock: new THREE.Color(0xa89f94), stone: new THREE.Color(0xe9dfcf), under: new THREE.Color(0xc8b88e) };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = worldHeight(x + SEA.x, z + SEA.z); // 숲 땅과 이음매가 맞게
      pos.setY(i, h);
      const sz = shoreZ(x);
      const slope = Math.abs(seaHeight(x + 1, z) - seaHeight(x - 1, z)) + Math.abs(seaHeight(x, z + 1) - seaHeight(x, z - 1));
      if (h < -0.3) c.copy(C.under);
      else if (flatK(x) > 0.5 && z > sz - 21 && z < sz + 1) c.copy(C.mud).offsetHSL(0, 0, (r() - 0.5) * 0.04);
      else if (slope > 2.2) c.copy(C.rock);
      else if (z > sz - 13 && h < 1.6 && Math.hypot(x - ISLAND.x, z - ISLAND.z) > ISLAND.r + 3) c.copy(z > sz - 3 ? C.wet : C.sand); // 높은 산비탈은 모래로 칠하지 않음
      else if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r + 3) c.copy(C.sand);
      else if ((Math.abs(z - 1) < 2.6 && Math.abs(x) < 62) || Math.hypot(x, z + 6) < 7.5 || (Math.abs(x) < 1.8 && z < -6 && z > -40)) c.copy(C.stone);
      else c.copy(r() < 0.5 ? C.grass : C.grass2).offsetHSL(0, 0, (r() - 0.5) * 0.05);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.ground = new THREE.Mesh(g, toon({ vertexColors: true }));
    this.ground.userData.keep = true; this.ground.userData.noOutline = true;
    this.group.add(this.ground);
    const wg = new THREE.PlaneGeometry(650, 700); wg.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wg, waterMat());
    this.water.position.set(175, WY, 280); // 숲 쪽(마을 좌표 -150 서쪽)으로는 물을 깔지 않음 this.water.userData.keep = true; this.water.userData.noOutline = true;
    this.group.add(this.water);
  }

  buildHarbor(st) {
    const r = this.r;
    // 방파제 : 바다로 길게 뻗은 돌길, 바깥쪽 낮은 담, 테트라포드, 끝에 빨간 등대
    const B = BREAKWATER, bl = B.z1 - B.z0;
    const deck = mesh(BOX(B.x1 - B.x0, 3, bl), 0xcfc9bf); deck.position.set((B.x0 + B.x1) / 2, B.y - 1.5, (B.z0 + B.z1) / 2); st.add(deck);
    const wall = mesh(BOX(0.8, 1.0, bl), 0xbdb6ab); wall.position.set(B.x0 + 0.4, B.y + 0.5, (B.z0 + B.z1) / 2); st.add(wall);
    COL.boxes.push({ x0: this.wx(B.x0), x1: this.wx(B.x0 + 0.8), z0: this.wz(B.z0 + 10), z1: this.wz(B.z1) });
    for (let z = B.z0 + 12; z < B.z1 - 1; z += 2.6) { const t = tetrapod(); t.position.set(B.x0 - 1.4 - r() * 0.8, WY + 0.3, z); t.rotation.set(r() * 3, r() * 3, r() * 3); st.add(t); }
    const tower = mesh(new THREE.CylinderGeometry(0.9, 1.1, 4.5, 12), 0xff4a3a); tower.position.set(-20.5, B.y + 2.25, B.z1 - 2); st.add(tower);
    const band = mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.6, 12), 0xffffff); band.position.set(-20.5, B.y + 2.6, B.z1 - 2); st.add(band);
    const cap = mesh(new THREE.ConeGeometry(1.1, 0.9, 12), 0xffffff); cap.position.set(-20.5, B.y + 5.0, B.z1 - 2); st.add(cap);
    this.circle(-20.5, B.z1 - 2, 1.2);
    this.label(this.group, '🚩 방파제', -20.5, 3.4, B.z0 + 14, '#ffffff', 'rgba(200,70,60,0.88)', 0.9);
    for (const z of [30, 50, 66]) { const lb = lifebuoy(); lb.position.set(B.x1 - 0.3, B.y, z); lb.rotation.y = -Math.PI / 2; st.add(lb); }
    // 선착장 : 나무 데크와 기둥
    for (const p of DOCK) {
      const dk = mesh(BOX(p.x1 - p.x0, 0.25, p.z1 - p.z0), 0xc4925f); dk.position.set((p.x0 + p.x1) / 2, p.y - 0.12, (p.z0 + p.z1) / 2); st.add(dk);
      for (let z = p.z0 + 1; z < p.z1; z += 3.5) for (const x of [p.x0 + 0.2, p.x1 - 0.2]) {
        const post = mesh(new THREE.CylinderGeometry(0.16, 0.16, 3, 6), 0x8a6240); post.position.set(x, p.y - 1.4, z); st.add(post);
      }
      if (p.x1 - p.x0 > 6) for (let x = p.x0 + 1; x < p.x1; x += 3) { const post = mesh(new THREE.CylinderGeometry(0.16, 0.16, 3, 6), 0x8a6240); post.position.set(x, p.y - 1.4, p.z1 - 0.2); st.add(post); }
    }
    this.label(this.group, '⚓ 선착장', 9.7, 3, 16, '#ffffff', 'rgba(140,90,50,0.9)', 0.9);
    this.label(this.group, '⛵ 배 타는 곳 🎣', BOAT_DOCK.x, 3.2, 41.5, '#ffffff', 'rgba(40,130,200,0.92)', 0.9);
    // 밧줄 더미, 상자, 부표
    for (const [x, z] of [[10.5, 20], [9, 36], [17, 41.6]]) { const rope = mesh(new THREE.TorusGeometry(0.35, 0.12, 6, 12), 0xd8b77a); rope.rotation.x = Math.PI / 2; rope.position.set(x, 0.65, z); st.add(rope); }
    for (const [x, z, c] of [[9, 26, 0x3a7fd0], [9.3, 26.8, 0xd04a3a], [10.5, 31, 0xc08a55]]) { const cr = crate(c); cr.position.set(x, 0.55 + 0.3, z); st.add(cr); }
    const lb2 = lifebuoy(); lb2.position.set(11.3, 0.55, 14); lb2.rotation.y = -Math.PI / 2; st.add(lb2);
    for (let i = 0; i < 9; i++) { const b = mesh(new THREE.SphereGeometry(0.35, 8, 6), i % 2 ? 0xff7a2a : 0xffd23a); b.position.set(-12 + i * 3, WY + 0.15, 62 + Math.sin(i) * 1.5); st.add(b); }
    // 어선과 돛단배 (살짝 흔들림)
    for (const [x, z, c, sail, rot] of [[5, 47.5, 0x3a7fd0, false, 0], [15, 47.5, 0xe0503a, false, 0.1], [14.2, 26, 0x2fa38a, false, Math.PI], [5.2, 30, 0xffffff, true, Math.PI], [-14, 40, 0xf0b030, false, 0.6]]) {
      const b = boat(c, sail); bake(b); b.position.set(x, WY, z); b.rotation.y = rot; this.group.add(b);
      this.boats.push({ m: b, ph: r() * 6 });
      this.circle(x, z, 1.6);
    }
    // 등대 : 동쪽 곶 위, 마을에서 가장 높은 곳
    const lx = 82, lz = 40, ly = seaHeight(lx, lz);
    const base = mesh(new THREE.CylinderGeometry(3, 3.3, 1.2, 16), 0xd8d2c8); base.position.set(lx, ly + 0.6, lz); st.add(base);
    const body = mesh(new THREE.CylinderGeometry(1.5, 2.3, 13, 16), 0xffffff); body.position.set(lx, ly + 7.7, lz); st.add(body);
    for (const y of [3.5, 7.5, 11.5]) { const s = mesh(new THREE.CylinderGeometry(2.3 - y * 0.06 + 0.04, 2.3 - (y - 1.2) * 0.06 + 0.04, 1.2, 16), 0xe23a3a); s.position.set(lx, ly + 1.2 + y, lz); st.add(s); }
    const gal = mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.3, 16), 0x3a3a48); gal.position.set(lx, ly + 14.3, lz); st.add(gal);
    this.lampMat = toon({ color: 0xfff3b0, emissive: 0x8a7a30 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 12), this.lampMat); lamp.position.set(lx, ly + 15.4, lz); lamp.userData.keep = true; this.group.add(lamp);
    const roof = mesh(new THREE.ConeGeometry(1.6, 1.6, 16), 0xe23a3a); roof.position.set(lx, ly + 17.1, lz); st.add(roof);
    this.circle(lx, lz, 3.4);
    this.label(this.group, '🗼 등대', lx, ly + 19.6, lz, '#ffffff', 'rgba(220,60,60,0.9)', 1.3);
    // 등대 옆 벤치
    const bench = mesh(BOX(2, 0.5, 0.6), 0xa0663e); this.put(st, bench, 76, 36, 0.25);
  }

  buildTown(st) {
    const r = this.r;
    // 광장 : 큰 닻 조형물
    const anchorG = new THREE.Group();
    const ped = mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.8, 12), 0xd8d2c8); ped.position.y = 0.4; anchorG.add(ped);
    const shaft = mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.4, 8), 0x3a4a6a); shaft.position.y = 2.5; anchorG.add(shaft);
    const ringA = mesh(new THREE.TorusGeometry(0.4, 0.1, 6, 12), 0x3a4a6a); ringA.position.y = 4.4; anchorG.add(ringA);
    const bar = mesh(BOX(1.8, 0.2, 0.2), 0x3a4a6a); bar.position.y = 3.7; anchorG.add(bar);
    const arc = mesh(new THREE.TorusGeometry(1.1, 0.16, 6, 16, Math.PI), 0x3a4a6a); arc.rotation.z = Math.PI; arc.position.y = 1.9; anchorG.add(arc);
    this.put(st, anchorG, 0, -6); this.circle(0, -6, 2);
    // 낚시 그물 말리는 곳
    const net = mesh(BOX(4, 1.6, 0.06), 0x3a6a5a); this.put(st, net, -40, 4, 1.0);
    for (const x of [-42, -38]) { const p = mesh(new THREE.CylinderGeometry(0.08, 0.08, 2, 6), 0x8a6240); this.put(st, p, x, 4, 1); }
    // 어부의 집 (흰 벽, 파란 지붕). 상점은 따님이 요청할 때 하나씩 지음 (26.11.29 DG님)
    const homes = [[-54, -10, 0x3d7fd6], [-46, -26, 0x2f6fb8], [-26, -28, 0x3aa6b0], [30, -26, 0x3d7fd6], [42, -12, 0x2f6fb8], [-60, -30, 0x3aa6b0]];
    homes.forEach(([x, z, roof], i) => {
      const hm = building({ w: 6, d: 5, h: 3, wall: i % 2 ? 0xffffff : 0xf4f0e8, roof, roofH: 1.5, door: 0x3a6ab0 });
      this.put(st, hm, x, z); this.box(x, z, 6, 5);
      if (i === 0) this.label(this.group, '🏠 어부의 집', x, 6, z + 2);
      const cr = crate(); this.put(st, cr, x + 3.6, z + 2.2);
    });
    // 고갯길 표지판 (숲 마을 쪽)
    const sign = new THREE.Group();
    const post = mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 6), 0x8a6240); post.position.y = 1.1; sign.add(post);
    const board = mesh(BOX(1.8, 0.6, 0.1), 0xfff4e0); board.position.y = 2; sign.add(board);
    this.put(st, sign, -72, -14);
    this.label(this.group, '⬅️ 🌳 숲 마을 (산고개 너머)', -72, 3.4, -14, '#5a7a3a', 'rgba(255,255,255,0.92)', 0.9);
    // 가로등과 벤치 (바닷가 길)
    for (let x = -50; x <= 50; x += 14) {
      const lp = mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), 0x3a4a6a); this.put(st, lp, x, 4.2, 1.6);
      const bulb = mesh(new THREE.SphereGeometry(0.25, 8, 6), 0xfff3b0, { emissive: 0x5a5020 }); this.put(st, bulb, x, 4.2, 3.3);
      this.circle(x, 4.2, 0.25);
    }
  }

  buildNature(st) {
    const r = this.r;
    // 바닷가 야자수
    for (let x = -28; x <= 46; x += 7.5) {
      const z = shoreZ(x) - 11 + r() * 2;
      this.put(st, palm(r), x, z); this.circle(x, z, 0.4);
    }
    // 마을 뒤 언덕의 둥근 나무
    for (let i = 0; i < 46; i++) {
      const x = -100 + r() * 200, z = -48 - r() * 24;
      this.put(st, roundTree(r), x, z, -0.2); this.circle(x, z, 0.5);
    }
    // 곶과 서쪽 절벽의 바위, 암초
    for (let i = 0; i < 26; i++) {
      const a = r();
      let x, z;
      if (i < 10) { x = 52 + r() * 40; z = shoreZ(x) + 1 + r() * 4; }
      else if (i < 18) { x = -78 - r() * 20; z = shoreZ(x) + r() * 5; }
      else { const t = r() * 6.28; x = ISLAND.x + Math.cos(t) * (ISLAND.r + 3 + r() * 3); z = ISLAND.z + Math.sin(t) * (ISLAND.r + 3 + r() * 3); }
      const s = 0.8 + a * 1.4;
      const rock = mesh(new THREE.DodecahedronGeometry(s, 0), i % 3 ? 0x8f8a86 : 0x7a7470);
      rock.position.set(x, WY + s * 0.2, z); rock.rotation.set(r() * 3, r() * 3, 0); st.add(rock);
    }
    this.buildCaveMouth(st);
    // 무인도 : 야자수 두 그루
    for (const [dx, dz] of [[-2, -1], [3, 2]]) { const x = ISLAND.x + dx, z = ISLAND.z + dz; this.put(st, palm(r), x, z); this.circle(x, z, 0.4); }
    this.label(this.group, '🏝️ 작은 무인도', ISLAND.x, 5.5, ISLAND.z - 4, '#ffffff', 'rgba(60,160,120,0.9)', 1);
    this.label(this.group, '🐚 갯벌', -50, 2.2, 24, '#ffffff', 'rgba(140,110,80,0.9)', 0.9);
    // 갈매기 (방파제 담과 선착장 기둥 위)
    for (const [x, z] of [[-22.6, 36], [-22.6, 44], [-22.6, 58], [8.2, 22], [11.3, 30], [19.6, 43.3]]) { const g = seagull(); const y = seaHeight(x, z) + (x < -20 ? 1.15 : 0.15); g.position.set(x, y, z); g.rotation.y = r() * 6; st.add(g); }
  }

  // 26.12.10 따님 4차 2단계 : 서쪽 절벽의 바위 동굴 입구 (입구는 동쪽 갯벌을 바라봄)
  buildCaveMouth(st) {
    const r = this.r, cx = CAVE_MOUTH.x - 3.6, cz = CAVE_MOUTH.z;
    const gh = (x, z) => worldHeight(this.wx(x), this.wz(z)); // 실제 그려진 땅 높이 (산고개 쪽은 낮춰져 있음)
    const y0 = Math.min(gh(CAVE_MOUTH.x, cz), gh(cx, cz), gh(cx + 2.4, cz));
    const cols = [0x8f8a86, 0x7a7470, 0x9a948e];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, rr = i < 10 ? 2.6 + r() * 1.4 : 1.2 + r();
      const s = 1.8 + r() * 1.6;
      const x = cx + Math.cos(a) * rr * 0.8, z = cz + Math.sin(a) * rr * 1.2;
      if (x > cx + 1.2 && Math.abs(z - cz) < 2.2) continue; // 입구 자리는 비움
      const rock = mesh(new THREE.DodecahedronGeometry(s, 0), cols[i % 3]);
      rock.position.set(x, y0 + s * 0.6 + (i >= 10 ? 2.6 : 0), z); rock.rotation.set(r() * 3, r() * 3, r() * 3); st.add(rock);
    }
    // 입구 위 아치 돌과 어두운 구멍
    const top = mesh(new THREE.DodecahedronGeometry(2.2, 0), 0x86807a); top.scale.set(0.9, 0.7, 1.4); top.position.set(cx + 2.2, y0 + 4.4, cz); st.add(top);
    for (const s of [-1, 1]) { const side = mesh(new THREE.DodecahedronGeometry(1.4, 0), 0x7a7470); side.scale.set(0.8, 1.6, 0.8); side.position.set(cx + 2.4, y0 + 1.6, cz + s * 2.2); st.add(side); }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.75, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x120e18 }));
    hole.position.set(cx + 2.75, y0 - 0.05, cz); hole.rotation.y = Math.PI / 2; hole.scale.y = 1.6; hole.userData.keep = true; hole.userData.noOutline = true;
    this.group.add(hole);
    const deep = mesh(BOX(2.4, 2.7, 3.2), 0x120e18); deep.position.set(cx + 1.4, y0 + 1.35, cz); deep.userData.noOutline = true; st.add(deep);
    // 횃불 두 개
    for (const s of [-1, 1]) {
      const pole = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.8, 6), 0x5a4030); pole.position.set(CAVE_MOUTH.x - 0.3, gh(CAVE_MOUTH.x - 0.3, cz + s * 2.4) + 0.9, cz + s * 2.4); st.add(pole);
      const fire = mesh(new THREE.SphereGeometry(0.22, 8, 6), 0xffb040, { emissive: 0xd06010 }); fire.position.set(CAVE_MOUTH.x - 0.3, gh(CAVE_MOUTH.x - 0.3, cz + s * 2.4) + 1.9, cz + s * 2.4); st.add(fire);
      this.circle(CAVE_MOUTH.x - 0.3, cz + s * 2.4, 0.2);
    }
    this.circle(cx, cz, 3.4);
    this.label(this.group, '🕳️ 바위 동굴', cx + 2.5, y0 + 6.6, cz, '#ffffff', 'rgba(90,70,130,0.92)', 1.1);
    this.caveDoor = { x: this.wx(CAVE_MOUTH.x), z: this.wz(cz) };
  }

  // 움직이거나 누를 수 있는 것 (합치지 않음)
  buildLive() {
    const r = this.r;
    // 하늘을 빙빙 도는 갈매기
    this.flock = new THREE.Group(); this.flock.position.set(-4, 14, 40); this.group.add(this.flock);
    for (let i = 0; i < 5; i++) { const g = seagull(); const a = i / 5 * 6.28; g.position.set(Math.cos(a) * (14 + i * 2), i * 0.8, Math.sin(a) * (14 + i * 2)); g.rotation.y = -a; g.scale.setScalar(1.6); this.flock.add(g); }
    bake(this.flock); outline(this.flock, 0.03, 0x3a4a5a, 0.1);
    // 보물 상자 (무인도)
    const ch = new THREE.Group();
    const bx = mesh(BOX(1.2, 0.7, 0.8), 0x9a5a2a); bx.position.y = 0.35; ch.add(bx);
    const trim = mesh(BOX(1.24, 0.12, 0.84), 0xffc93a); trim.position.y = 0.5; ch.add(trim);
    this.lid = new THREE.Group(); this.lid.position.set(0, 0.7, -0.4); ch.add(this.lid);
    const lid = mesh(BOX(1.2, 0.3, 0.8), 0xa8662e); lid.position.set(0, 0.15, 0.4); this.lid.add(lid);
    ch.userData.chest = true;
    this.chest = this.put(this.group, ch, ISLAND.x + 0.5, ISLAND.z + 3.5, 0, -0.4);
    this.circle(ISLAND.x + 0.5, ISLAND.z + 3.5, 0.8);
    outline(ch, 0.02, 0x3a2a20, 0.05);
    // 갯벌 조개 (톡 하면 주움, 몇 분 뒤 또 생김)
    for (let i = 0; i < 14; i++) {
      const x = -66 + r() * 32, z = shoreZ(x) - 18 + r() * 15;
      const g = new THREE.Group();
      const sh = mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0xfff0e0, 0xffc8b0, 0xe8d8ff][i % 3]); sh.scale.set(1.2, 0.6, 1); g.add(sh);
      g.userData.clam = { key: String(i) };
      this.put(this.group, g, x, z, 0.02, r() * 6);
      this.clams.push(g);
    }
    this.refreshClams();
  }
  refreshClams() { for (const g of this.clams) { const t = this.S.clams[g.userData.clam.key]; g.visible = !t || Date.now() - t > 4 * 60000; } }
  tapTargets() { return [this.chest, ...this.clams.filter(c => c.visible)]; }
  pickClam(g) { if (!g.visible) return false; this.S.clams[g.userData.clam.key] = Date.now(); g.visible = false; return true; } // 26.12.10 4차 : 주운 조개는 손에 듦 (봉지에 넣으면 가져감)
  openChest() { this.lidOpen = !this.lidOpen; this.lid.rotation.x = this.lidOpen ? -1.6 : 0; return this.lidOpen; }

  update(dt, t, night) {
    for (const b of this.boats) { b.m.position.y = WY + Math.sin(t * 1.2 + b.ph) * 0.06; b.m.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.03; }
    this.flock.rotation.y += dt * 0.15;
    this.lampMat.emissive.setHex(night > 0.4 ? 0xffe070 : 0x8a7a30);
    this.tick = (this.tick || 0) - dt;
    if (this.tick <= 0) { this.tick = 3; this.refreshClams(); }
  }
  setVisible(on) { this.group.visible = on; }
}
