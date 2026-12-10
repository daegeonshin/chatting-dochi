import * as THREE from 'three';
import { outline, toon } from './look.js';
import { mesh, makeLabel, seeded, clamp, Floaters } from './utils.js';
import { mergeGeos } from './world.js';

// 26.12.10 따님 4차 2단계 : 바닷가 서쪽 절벽 동굴. 들어가면 따로 있는 공간(집처럼 장면을 바꿔 폰이 가벼움)
// 동굴 안에서는 산책로(밧줄 울타리 안)로만 다님. 걷기, 점프, 펫 모두 길 밖으로 못 나감. 탈것은 못 탐
// 반짝이는 광석을 톡톡톡 세 번 누르면 캐짐 (S.ores에 개수, 5분 뒤 다시 생김). 광석 쓰임은 따님이 나중에 정함

export const ORES = {
  coal: { name: '석탄', emo: '⚫', hex: 0x3a3a44, glow: 0x000000 },
  iron: { name: '철', emo: '🔩', hex: 0xc8ccd4, glow: 0x202428 },
  gold: { name: '금', emo: '🟡', hex: 0xffcf3a, glow: 0x5a4000 },
  amethyst: { name: '자수정', emo: '🟣', hex: 0xb07aff, glow: 0x40206a },
  diamond: { name: '다이아몬드', emo: '💎', hex: 0x9af0ff, glow: 0x2a7080 },
};
const ORE_BACK = 5 * 60000;
const HITS = 3;

// 산책로 : 점을 이은 길(반폭 HALF) + 넓은 방(원)
const HALF = 1.3;
const PATH = [[0, 0], [0, -7], [4, -12], [4.5, -19], [0, -24.5], [-6.5, -25], [-11, -20], [-11, -13], [-16, -8.5], [-22.5, -10.5], [-25, -17]];
const ROOMS = [{ x: 5.5, z: -15.5, r: 3.4, name: '🍄 반딧불 버섯 방' }, { x: -25.5, z: -21, r: 4.6, name: '💎 수정 광장' }];
export const CAVE_START = { x: 0, z: -1.2 };
const ROOF = 7.2;
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);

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
  for (const [m, geos] of byMat) group.add(new THREE.Mesh(mergeGeos(geos.map(g => g.index ? g.toNonIndexed() : g)), m));
}

// 점 p에서 가장 가까운 길 위 점 (선분)
function nearSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
  const k = L2 ? clamp(((px - ax) * vx + (pz - az) * vz) / L2, 0, 1) : 0;
  return [ax + vx * k, az + vz * k];
}

export class Cave {
  constructor(S) {
    this.S = S;
    if (!S.ores) S.ores = {};
    if (!S.oreT) S.oreT = {};
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1d1828);
    this.scene.fog = new THREE.Fog(0x1d1828, 10, 34);
    this.scene.add(new THREE.HemisphereLight(0xb8a8e8, 0x3a3048, 1.5));
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const dir = new THREE.DirectionalLight(0xfff0d8, 0.6); dir.position.set(3, 10, 6); this.scene.add(dir);
    this.floaters = new Floaters(this.scene);
    this.r = seeded(20261210);
    this.ores = [];
    this.segs = [];
    for (let i = 0; i < PATH.length - 1; i++) this.segs.push([...PATH[i], ...PATH[i + 1]]);
    const st = new THREE.Group();
    this.buildFloor(st);
    this.buildPath(st);
    this.buildWalls(st);
    this.buildDeco(st);
    bake(st);
    this.scene.add(st);
    outline(st, 0.04, 0x15101c, 0.1);
    this.buildOres();
    this.buildLabels();
  }

  // ───────── 길 안쪽인지, 길 안으로 밀어 넣기 ─────────
  // 길(선분 + 방) 안쪽으로 얼마나 들어와 있는지 (양수면 안쪽)
  inside(x, z) {
    let best = -1e9;
    for (const s of this.segs) { const [qx, qz] = nearSeg(x, z, ...s); best = Math.max(best, HALF - Math.hypot(x - qx, z - qz)); }
    for (const rm of ROOMS) best = Math.max(best, rm.r - Math.hypot(x - rm.x, z - rm.z));
    return best;
  }
  collide(pos, rad = 0.3) {
    const m = Math.min(rad, HALF - 0.2);
    if (this.inside(pos.x, pos.z) >= m) return;
    // 가장 가까운 길(또는 방) 안쪽 자리로
    let bx = pos.x, bz = pos.z, bd = 1e9;
    for (const s of this.segs) {
      const [qx, qz] = nearSeg(pos.x, pos.z, ...s);
      const dx = pos.x - qx, dz = pos.z - qz, d = Math.hypot(dx, dz) || 1e-6, lim = HALF - m;
      const tx = qx + dx / d * Math.min(d, lim), tz = qz + dz / d * Math.min(d, lim);
      const mv = Math.hypot(tx - pos.x, tz - pos.z);
      if (mv < bd) { bd = mv; bx = tx; bz = tz; }
    }
    for (const rm of ROOMS) {
      const dx = pos.x - rm.x, dz = pos.z - rm.z, d = Math.hypot(dx, dz) || 1e-6, lim = rm.r - m;
      const tx = rm.x + dx / d * Math.min(d, lim), tz = rm.z + dz / d * Math.min(d, lim);
      const mv = Math.hypot(tx - pos.x, tz - pos.z);
      if (mv < bd) { bd = mv; bx = tx; bz = tz; }
    }
    pos.x = bx; pos.z = bz;
  }
  height() { return 0; }
  get env() { return { height: () => 0, walkSpeed: 5.5, collide: (p, r) => this.collide(p, r) }; }

  // ───────── 모양 ─────────
  buildFloor(st) {
    const fl = mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), 0x4a4054); fl.position.set(-10, -0.03, -12); st.add(fl);
    const roof = mesh(new THREE.PlaneGeometry(90, 90).rotateX(Math.PI / 2), 0x2a2236); roof.position.set(-10, ROOF + 0.6, -12); st.add(roof);
    // 입구 : 밖의 햇빛이 비치는 둥근 구멍
    const glow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false }));
    glow.position.set(0, 2.2, 2.4); glow.rotation.y = Math.PI; glow.userData.keep = true; this.scene.add(glow);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.22, depthWrite: false }));
    beam.position.set(0, 0.02, -1); beam.userData.keep = true; this.scene.add(beam);
  }
  buildPath(st) {
    const r = this.r;
    // 돌 판을 깐 길
    for (const [ax, az, bx, bz] of this.segs) {
      const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
      const n = Math.ceil(L / 1.2);
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k;
        const t = mesh(BOX(HALF * 2 - 0.1, 0.1, 1.15), i % 2 ? 0xcfbf9f : 0xc2b18e); t.position.set(x, 0.0, z); t.rotation.y = yaw + (r() - 0.5) * 0.06; st.add(t);
      }
    }
    for (const rm of ROOMS) { const c = mesh(new THREE.CylinderGeometry(rm.r, rm.r, 0.1, 28), 0xc9b896); c.position.set(rm.x, 0.0, rm.z); st.add(c); }
    // 밧줄 울타리 : 길 가장자리를 따라 말뚝과 밧줄 (길 밖으로 못 나간다는 표시)
    const posts = [];
    const step = 2.2;
    const addEdge = (x, z) => { if (this.inside(x, z) < -0.05 && this.inside(x, z) > -0.6) posts.push([x, z]); };
    for (const [ax, az, bx, bz] of this.segs) {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let d = 0; d <= L; d += step) for (const s of [-1, 1]) addEdge(ax + ux * d - uz * s * (HALF + 0.25), az + uz * d + ux * s * (HALF + 0.25));
    }
    for (const rm of ROOMS) for (let a = 0; a < 6.28; a += step / rm.r) addEdge(rm.x + Math.cos(a) * (rm.r + 0.25), rm.z + Math.sin(a) * (rm.r + 0.25));
    const kept = [];
    for (const p of posts) if (!kept.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.3)) kept.push(p);
    for (const [x, z] of kept) { const p = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.9, 6), 0x8a6240); p.position.set(x, 0.45, z); st.add(p); }
    // 가까운 말뚝끼리 밧줄
    for (let i = 0; i < kept.length; i++) for (let j = i + 1; j < kept.length; j++) {
      const [ax, az] = kept[i], [bx, bz] = kept[j], d = Math.hypot(bx - ax, bz - az);
      if (d > 2.9) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (this.inside(mx, mz) > -0.05) continue; // 길을 가로지르는 밧줄은 없게
      const rope = mesh(new THREE.CylinderGeometry(0.03, 0.03, d, 4), 0xe0c08a);
      rope.position.set(mx, 0.75, mz); rope.rotation.set(Math.PI / 2, 0, 0); rope.rotation.order = 'YXZ'; rope.rotation.y = Math.atan2(bx - ax, bz - az); st.add(rope);
    }
    // 등불 기둥 (빛나는 재질, 조명은 쓰지 않아 가벼움)
    let side = 1;
    for (const [ax, az, bx, bz] of this.segs) {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let d = 1.5; d < L; d += 5.5) {
        side = -side;
        const x = ax + ux * d - uz * side * (HALF + 0.35), z = az + uz * d + ux * side * (HALF + 0.35);
        if (this.inside(x, z) > -0.1) continue;
        const pole = mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.1, 6), 0x5a4030); pole.position.set(x, 1.05, z); st.add(pole);
        const lamp = mesh(new THREE.SphereGeometry(0.2, 10, 8), 0xffd890, { emissive: 0xc08a30 }); lamp.position.set(x, 2.2, z); st.add(lamp);
        const cap = mesh(new THREE.ConeGeometry(0.24, 0.2, 8), 0x5a4030); cap.position.set(x, 2.45, z); st.add(cap);
      }
    }
  }
  // 길 바깥의 바위벽, 종유석, 석순
  buildWalls(st) {
    const r = this.r, cols = [0x5e536c, 0x6a5e78, 0x554a62];
    for (let gx = -42; gx <= 14; gx += 2.2) for (let gz = -36; gz <= 4; gz += 2.2) {
      const x = gx + (r() - 0.5) * 1.4, z = gz + (r() - 0.5) * 1.4;
      const dIn = -this.inside(x, z);
      if (dIn < 2.8 || dIn > 9) continue;
      if (z > 1.5 && Math.abs(x) < 3.2) continue; // 입구 구멍
      const s = 0.9 + r() * 0.9 + Math.min(1.8, (dIn - 2.8) * 0.4);
      const rock = mesh(new THREE.DodecahedronGeometry(s, 0), cols[Math.floor(r() * 3)]);
      rock.position.set(x, s * 0.9 + r() * 1.2, z); rock.rotation.set(r() * 3, r() * 3, r() * 3); rock.scale.y = 1.4 + r() * 1.2; st.add(rock);
      if (dIn > 3 && r() < 0.5) { const up = mesh(new THREE.DodecahedronGeometry(s * 0.9, 0), cols[Math.floor(r() * 3)]); up.position.set(x, ROOF - s * 0.4, z); st.add(up); }
    }
    for (let i = 0; i < 70; i++) {
      const x = -36 + r() * 46, z = -32 + r() * 34;
      const dIn = -this.inside(x, z);
      const h = 0.6 + r() * 1.8;
      if (dIn > 0.6 && dIn < 4 && r() < 0.6) { const sg = mesh(new THREE.ConeGeometry(0.25 + r() * 0.3, h, 6), 0x8a7f96); sg.position.set(x, h / 2, z); st.add(sg); }
      if (dIn > -HALF) { const sc = mesh(new THREE.ConeGeometry(0.2 + r() * 0.3, h, 6), 0x7a6f88); sc.rotation.x = Math.PI; sc.position.set(x, ROOF + 0.6 - h / 2, z); st.add(sc); }
    }
  }
  buildDeco(st) {
    const r = this.r;
    // 빛나는 수정 무리
    const cry = [0x8ff0ff, 0xc890ff, 0xff9ad8, 0x9affc8];
    const cluster = (x, z, c, s = 1) => {
      for (let k = 0; k < 5; k++) {
        const h = (0.5 + r() * 0.9) * s;
        const m = mesh(new THREE.OctahedronGeometry(0.22 * s, 0), c, { emissive: new THREE.Color(c).multiplyScalar(0.45).getHex() });
        m.scale.set(1, h / 0.3, 1); m.position.set(x + (r() - 0.5) * 0.7 * s, h * 0.45, z + (r() - 0.5) * 0.7 * s); m.rotation.set((r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7); st.add(m);
      }
    };
    const end = ROOMS[1];
    for (let a = 0; a < 6.28; a += 0.62) { const rr = end.r + 1.4 + r() * 1.2; cluster(end.x + Math.cos(a) * rr, end.z + Math.sin(a) * rr, cry[Math.floor(r() * 4)], 0.9 + r() * 0.4); }
    for (let i = 0; i < 14; i++) {
      const s = this.segs[Math.floor(r() * this.segs.length)], k = r();
      const x = s[0] + (s[2] - s[0]) * k, z = s[1] + (s[3] - s[1]) * k, a = r() * 6.28, d = HALF + 1.2 + r() * 1.5;
      const cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
      if (this.inside(cx, cz) < -0.8) cluster(cx, cz, cry[i % 4], 0.8);
    }
    // 반딧불 버섯 방 : 빛나는 버섯
    const mush = ROOMS[0];
    for (let a = 0; a < 6.28; a += 0.5) {
      const rr = mush.r + 0.8 + r() * 1.4, x = mush.x + Math.cos(a) * rr, z = mush.z + Math.sin(a) * rr, s = 0.6 + r() * 0.8;
      if (this.inside(x, z) > -0.5) continue;
      const stem = mesh(new THREE.CylinderGeometry(0.08 * s, 0.11 * s, 0.6 * s, 6), 0xf4ead8); stem.position.set(x, 0.3 * s, z); st.add(stem);
      const capC = [0x7affc0, 0x8ad8ff, 0xffa8e0][Math.floor(r() * 3)];
      const cap = mesh(new THREE.SphereGeometry(0.35 * s, 10, 6, 0, 6.29, 0, 1.6), capC, { emissive: new THREE.Color(capC).multiplyScalar(0.5).getHex() }); cap.position.set(x, 0.58 * s, z); st.add(cap);
    }
    // 수정 광장 옆 지하 호수 (길 밖)
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3ac0d8, transparent: true, opacity: 0.8 }));
    pool.position.set(end.x - 8.2, 0.04, end.z - 2); pool.userData.keep = true; this.scene.add(pool); this.pool = pool;
  }
  buildLabels() {
    const lb = (t, x, y, z, bg) => { const l = makeLabel(t, '#ffffff', bg); l.position.set(x, y, z); l.scale.multiplyScalar(1.05); this.scene.add(l); };
    for (const rm of ROOMS) lb(rm.name, rm.x, 4.4, rm.z, 'rgba(90,60,150,0.88)');
    lb('⛏️ 반짝이는 돌을 톡톡톡!', 0, 3.6, -6, 'rgba(160,110,40,0.9)');
  }

  // ───────── 광석 ─────────
  buildOres() {
    const r = this.r;
    const kinds = ['coal', 'coal', 'iron', 'coal', 'iron', 'gold', 'iron', 'amethyst', 'coal', 'gold', 'iron', 'amethyst', 'gold', 'diamond', 'amethyst', 'diamond'];
    let n = 0;
    const total = this.segs.reduce((a, s) => a + Math.hypot(s[2] - s[0], s[3] - s[1]), 0);
    let side = 1;
    for (let i = 0; i < kinds.length; i++) {
      // 길을 따라 고르게, 울타리 바로 바깥 (손이 닿는 곳)
      let d = (i + 0.6) / kinds.length * total;
      let s = this.segs[0];
      for (const sg of this.segs) { const L = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]); if (d <= L) { s = sg; break; } d -= L; }
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]), ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L;
      side = -side;
      let x = s[0] + ux * d - uz * side * (HALF + 0.75), z = s[1] + uz * d + ux * side * (HALF + 0.75);
      if (this.inside(x, z) > -0.3) { x = s[0] + ux * d + uz * side * (HALF + 0.75); z = s[1] + uz * d - ux * side * (HALF + 0.75); }
      this.ores.push(this.makeOre(String(n++), kinds[i], x, z, r));
    }
    // 수정 광장에는 다이아몬드와 금이 더
    const end = ROOMS[1];
    for (const [a, k] of [[0.6, 'diamond'], [2.2, 'gold'], [3.6, 'amethyst'], [5.0, 'diamond']]) this.ores.push(this.makeOre(String(n++), k, end.x + Math.cos(a) * (end.r + 0.7), end.z + Math.sin(a) * (end.r + 0.7), r));
    this.refreshOres();
  }
  makeOre(key, kind, x, z, r) {
    const o = ORES[kind];
    const g = new THREE.Group();
    const rock = mesh(new THREE.DodecahedronGeometry(0.55, 0), 0x7a6e86); rock.scale.set(1, 0.8, 1); rock.position.y = 0.4; g.add(rock);
    for (let k = 0; k < 6; k++) {
      const gem = mesh(new THREE.OctahedronGeometry(0.17 + r() * 0.07, 0), o.hex, { emissive: kind === 'coal' ? 0x101018 : new THREE.Color(o.hex).multiplyScalar(0.5).getHex() });
      const a = k * 1.3 + r(), b = 0.4 + r() * 0.9;
      gem.position.set(Math.cos(a) * Math.sin(b) * 0.52, 0.4 + Math.cos(b) * 0.44, Math.sin(a) * Math.sin(b) * 0.52); gem.scale.y = 1.5; gem.rotation.set(r() * 3, r() * 3, 0); g.add(gem);
    }
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    spark.position.y = 1.15; spark.userData.noOutline = true; g.add(spark); g.userData.spark = spark;
    g.position.set(x, 0, z); g.rotation.y = r() * 6;
    g.userData.ore = { key, kind, hits: 0 };
    outline(g, 0.02, 0x15101c, 0.05);
    this.scene.add(g);
    return g;
  }
  refreshOres() { for (const g of this.ores) { const t = this.S.oreT[g.userData.ore.key]; const on = !t || Date.now() - t > ORE_BACK; if (on && !g.visible) { g.userData.ore.hits = 0; g.scale.setScalar(1); } g.visible = on; } }
  tapTargets() { return this.ores.filter(g => g.visible); }
  // 한 번 톡 : 흔들리고, 세 번째에 캐짐. 캔 광석 이름을 돌려줌
  hitOre(g) {
    const d = g.userData.ore;
    if (!g.visible) return null;
    d.hits++; g.userData.shake = 0.25;
    this.floaters.add('⛏️', new THREE.Vector3(g.position.x, 1.3, g.position.z), 0.45);
    if (d.hits < HITS) return { done: false, left: HITS - d.hits };
    g.visible = false; d.hits = 0;
    this.S.oreT[d.key] = Date.now();
    // 26.12.10 4차 : 캔 광석은 바로 🛍️ 봉지로
    if (!this.S.bag) this.S.bag = {};
    const bk = 'ore:' + d.kind; this.S.bag[bk] = (this.S.bag[bk] || 0) + 1;
    this.floaters.add(ORES[d.kind].emo, new THREE.Vector3(g.position.x, 1.1, g.position.z), 0.6);
    return { done: true, kind: d.kind, count: this.S.bag[bk] };
  }

  // 카메라가 바위벽 속에 묻히지 않게 : 길에서 이만큼까지만
  camOk(x, z) { return this.inside(x, z) > -1.7; }
  update(dt, t) {
    for (const g of this.ores) {
      if (g.userData.spark) { const k = (Math.sin(t * 3 + g.position.x) + 1) / 2; g.userData.spark.scale.setScalar(0.4 + k * 1.1); g.userData.spark.rotation.y = t * 2; }
      if (g.userData.shake > 0) { g.userData.shake -= dt; g.rotation.z = Math.sin(g.userData.shake * 60) * 0.12; g.position.y = 0; }
      else if (g.rotation.z) g.rotation.z = 0;
    }
    if (this.pool) this.pool.material.opacity = 0.75 + Math.sin(t * 1.5) * 0.06;
    this.floaters.update(dt);
    this.tick = (this.tick || 0) - dt;
    if (this.tick <= 0) { this.tick = 3; this.refreshOres(); }
  }
}
export const CAVE_ROOF = ROOF;
