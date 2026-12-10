import * as THREE from 'three';
import { mesh, rand, pick, angleLerp } from './utils.js';
import { outline } from './look.js';
import { POND, WATER_Y, WORLD_R, VILLAGE, MEADOW, height, inPond } from './world.js';
import { MAGPIE_COLORS, breedColor } from './data.js';
import { sfx } from './audio.js';

const S = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
function eye2(g, y, z, x, r = 0.025) {
  for (const s of [-1, 1]) {
    const e = mesh(S(r, 6, 5), 0x1a1214); e.position.set(x * s, y, z); g.add(e);
    const h = mesh(S(r * 0.4, 4, 3), 0xffffff, { emissive: 0xffffff }); h.position.set(x * s + r * 0.3, y + r * 0.4, z + r * 0.5); g.add(h);
  }
}
const ease = k => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;

// ───────── 모델 ─────────
function makeFish(color) {
  const g = new THREE.Group();
  const body = mesh(S(0.22, 12, 8), color); body.scale.set(0.55, 0.8, 1.3); g.add(body);
  const tail = mesh(new THREE.ConeGeometry(0.16, 0.22, 4), color); tail.rotation.x = -Math.PI / 2; tail.position.z = -0.35; tail.scale.x = 0.3; g.add(tail);
  eye2(g, 0.05, 0.2, 0.08, 0.03);
  g.userData.tail = tail;
  return g;
}
const HIT_MAT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
export function makeDuck(baby) {
  const g = new THREE.Group();
  const bodyC = baby ? 0xffe14d : 0xfaf8f0;
  const body = mesh(S(0.3, 14, 10), bodyC); body.scale.set(0.85, 0.7, 1.15); body.position.y = 0.28; g.add(body);
  const head = mesh(S(0.18, 12, 10), baby ? 0xffe14d : 0x3a9a5a); head.position.set(0, 0.6, 0.25); g.add(head);
  if (!baby) { const ring = mesh(new THREE.TorusGeometry(0.12, 0.025, 4, 12), 0xffffff); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.45, 0.22); g.add(ring); }
  const beak = mesh(S(0.08, 8, 6), 0xff9a3a); beak.scale.set(1, 0.4, 1.4); beak.position.set(0, 0.57, 0.43); g.add(beak);
  eye2(g, 0.65, 0.38, 0.1);
  const tail = mesh(new THREE.ConeGeometry(0.1, 0.2, 4), bodyC); tail.rotation.x = -2.2; tail.position.set(0, 0.38, -0.33); g.add(tail);
  const legs = [-1, 1].map(s => { const L = new THREE.Group(); L.position.set(0.1 * s, 0.12, 0); const l = mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), 0xff9a3a); l.position.y = -0.06; const f = mesh(new THREE.BoxGeometry(0.12, 0.02, 0.14), 0xff9a3a); f.position.set(0, -0.12, 0.04); L.add(l, f); g.add(L); return L; });
  const wings = [-1, 1].map(s => {
    const w = new THREE.Group(); w.position.set(0.22 * s, 0.36, 0);
    const wm = mesh(S(0.2, 10, 8), baby ? 0xffd83a : 0xd8d4c8); wm.scale.set(0.25, 0.55, 1); wm.position.set(0.04 * s, 0, -0.03); w.add(wm);
    g.add(w); return w;
  });
  g.userData.legs = legs; g.userData.head = head; g.userData.wings = wings;
  outline(g, 0.014, 0x4a3048, 0.05);
  // 누르기 쉽게 보이지 않는 큰 공 (작은 오리도 톡 누르기 쉽게)
  const hitBall = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), HIT_MAT); hitBall.position.y = 0.35; hitBall.userData.noOutline = true; g.add(hitBall);
  if (baby) g.scale.setScalar(0.5);
  return g;
}
export function makeSparrow() {
  const g = new THREE.Group();
  const body = mesh(S(0.11, 10, 8), 0xa07850); body.scale.set(0.9, 0.85, 1.3); body.position.y = 0.12; g.add(body);
  const belly = mesh(S(0.09, 8, 6), 0xf0e0c8); belly.position.set(0, 0.1, 0.03); g.add(belly);
  const head = new THREE.Group(); head.position.set(0, 0.21, 0.09); g.add(head);
  head.add(mesh(S(0.075, 10, 8), 0x8a5a3a));
  const cheek = mesh(S(0.05, 6, 5), 0xffffff); cheek.position.set(0, -0.02, 0.03); head.add(cheek);
  const beak = mesh(new THREE.ConeGeometry(0.02, 0.05, 4), 0x3a3a3a); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0, 0.08); head.add(beak);
  eye2(head, 0.015, 0.055, 0.04, 0.015);
  const tail = mesh(new THREE.BoxGeometry(0.06, 0.015, 0.12), 0x6a4a2a); tail.position.set(0, 0.14, -0.16); tail.rotation.x = -0.4; g.add(tail);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(0.09 * s, 0.15, 0); const wm = mesh(S(0.07, 6, 5), 0x7a5030); wm.scale.set(0.3, 0.7, 1.2); wm.position.set(0.02 * s, -0.02, -0.02); w.add(wm); g.add(w); return w; });
  g.userData.head = head; g.userData.wings = wings;
  outline(g, 0.01, 0x4a3048, 0.05);
  g.scale.setScalar(1.25);
  return g;
}
// 까치 (발이 원점). colorId는 검정 부분 색, 흰 무늬는 그대로
export function makeMagpie(colorId = 'black', baby = false) {
  const c = (MAGPIE_COLORS[colorId] || MAGPIE_COLORS.black).hex;
  const tailC = colorId === 'black' ? 0x23305a : new THREE.Color(c).multiplyScalar(0.85).getHex();
  const g = new THREE.Group();
  const bodyG = new THREE.Group(); bodyG.position.y = 0.2; g.add(bodyG);
  const body = mesh(S(0.17, 12, 10), c); body.scale.set(0.85, 0.85, 1.4); bodyG.add(body);
  const belly = mesh(S(0.13, 10, 8), 0xffffff); belly.position.set(0, -0.05, 0.03); belly.scale.set(1, 0.8, 1.2); bodyG.add(belly);
  const head = new THREE.Group(); head.position.set(0, 0.12, 0.22); bodyG.add(head);
  head.add(mesh(S(0.11, 12, 10), c));
  const beak = mesh(new THREE.ConeGeometry(0.03, 0.1, 5), 0x2a2a2a); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.01, 0.14); head.add(beak);
  eye2(head, 0.03, 0.09, 0.06, 0.022);
  const tail = new THREE.Group(); tail.position.set(0, 0.02, -0.2); bodyG.add(tail);
  const tm = mesh(new THREE.BoxGeometry(0.09, 0.025, 0.5), tailC); tm.position.z = -0.24; tail.add(tm);
  const wings = [-1, 1].map(s => {
    const w = new THREE.Group(); w.position.set(0.12 * s, 0.05, 0);
    const wm = mesh(new THREE.BoxGeometry(0.4, 0.025, 0.26), c); wm.position.x = 0.2 * s; w.add(wm);
    const patch = mesh(new THREE.BoxGeometry(0.15, 0.03, 0.12), 0xffffff); patch.position.set(0.2 * s, 0, 0.02); w.add(patch);
    w.rotation.z = -1.25 * s;
    bodyG.add(w); return w;
  });
  const legs = [-1, 1].map(s => {
    const L = new THREE.Group(); L.position.set(0.05 * s, 0.1, 0.02);
    const l = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4), 0x3a3a3a); l.position.y = -0.04; L.add(l);
    const f = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.08), 0x3a3a3a); f.position.set(0, -0.1, 0.02); L.add(f);
    g.add(L); return L;
  });
  g.userData = { wings, legs, body: bodyG, tail, head, color: colorId };
  outline(g, 0.012, 0x2a2030, 0.06);
  g.scale.setScalar(baby ? 0.75 : 1.3);
  return g;
}
export function makeEgg() {
  const e = mesh(S(0.09, 10, 8), 0xdfeee6);
  e.scale.set(1, 1.3, 1);
  for (let i = 0; i < 5; i++) { const d = mesh(S(0.018, 4, 3), 0x6a8a7a); const a = i * 1.3; d.position.set(Math.cos(a) * 0.085, (i % 3 - 1) * 0.05, Math.sin(a) * 0.085); e.add(d); }
  return e;
}
export function makeNestMesh() {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 16), 0x8a5a3a); ring.rotation.x = Math.PI / 2; g.add(ring);
  const bottom = mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.12, 12), 0x7a5030); bottom.position.y = -0.06; g.add(bottom);
  for (let k = 0; k < 8; k++) { const tw = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 3), 0x6a4528); tw.rotation.set(Math.PI / 2, 0, k * 0.8); tw.position.set(Math.cos(k * 0.8) * 0.33, 0.04, Math.sin(k * 0.8) * 0.33); g.add(tw); }
  outline(g, 0.012, 0x3a2a20, 0.1);
  return g;
}

// 까치 자세 (perch : 앉음 / fly : 날기 / flare : 착지 직전)
export function poseMagpie(m, mode, t, k = 0) {
  const U = m.userData;
  if (mode === 'fly' || mode === 'flare') {
    const flap = mode === 'flare' ? Math.sin(t * 26) * 0.35 + 0.2 : Math.sin(t * 18) * 0.85;
    U.wings.forEach((w, i) => w.rotation.z = (i ? -1 : 1) * flap);
    U.body.rotation.x = mode === 'flare' ? -0.55 : 0.05;
    U.tail.rotation.x = mode === 'flare' ? 0.5 : 0;
    U.legs.forEach(L => { L.visible = mode === 'flare'; L.rotation.x = 0.3; });
  } else {
    U.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * 1.25);
    U.body.rotation.x = -0.28 + Math.sin(t * 2) * 0.02;
    U.tail.rotation.x = 0.55 + Math.max(0, Math.sin(t * 3.1)) * 0.25;
    U.legs.forEach(L => { L.visible = true; L.rotation.x = 0; });
    U.head.rotation.y = Math.sin(t * 0.9 + k) * 0.6;
  }
}

// ───────── 길가 동물 ─────────
// ctx : { isNight(), nightLevel(), weather, house : { anyOpen(), doorPos }, onBirdEnter(kind, color) }
export class Wildlife {
  constructor(scene, world, ctx) {
    this.scene = scene; this.world = world; this.ctx = ctx;
    this.group = new THREE.Group(); scene.add(this.group);
    this.t = 0;
    this.fish = [];
    for (let i = 0; i < 8; i++) {
      const f = makeFish(pick([0xff8a3a, 0xffd84d, 0xff6b6b, 0xffffff]));
      this.group.add(f);
      this.fish.push({ m: f, a: Math.random() * 6.28, r: rand(2, POND.r - 2.5), sp: rand(0.25, 0.5) * (Math.random() < 0.5 ? -1 : 1), d: rand(0.25, 0.6), jump: -1 });
    }
    this.families = []; this.duckTimer = 6;
    this.sparrows = []; this.sparrowTimer = 2; this.flockId = 0;
    this.yardBirds = []; // 마당에 들어온 참새 (스스로는 못 나감)
    this.magpies = []; this.nests = [];
    this.nid = 0; this.remote = false; this.gone = new Map(); // 친구와 같이 볼 때 : 번호, 남이 움직이는 중인지, 방금 내가 데려간 번호
    const trees = world.trees.filter(t => Math.hypot(t.x, t.z) < 75 && t.type !== 'pine');
    for (let i = 0; i < 5; i++) {
      const m = makeMagpie('black'); this.group.add(m);
      const tr = pick(trees);
      const mp = { id: this.newId(), m, tree: tr, state: 'perch', timer: rand(3, 10), from: new THREE.Vector3(), to: new THREE.Vector3(), k: 0, dur: 1, partner: null, leader: false, paired: 0, color: 'black', ph: Math.random() * 6, bornAt: Date.now() };
      this.perchSpot(tr, m.position);
      this.magpies.push(mp);
    }
  }

  newId() { return (++this.nid).toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  // 나뭇잎 표면 위에 앉는 자리 (나무에 꽂히지 않게)
  perchSpot(tr, out, side = Math.random() * 6.28, frac = rand(0.15, 0.5)) {
    if (!tr.cr) return out.set(tr.x, tr.y + tr.cy + 0.02, tr.z);
    const d = tr.cr * frac;
    const y = tr.y + tr.cy + tr.cry * Math.sqrt(Math.max(0, 1 - frac * frac));
    return out.set(tr.x + Math.cos(side) * d, y - 0.04, tr.z + Math.sin(side) * d);
  }
  nearestTree(x, z, maxD = 20, noPine = false) {
    let best = null, bd = maxD * maxD;
    for (const t of this.world.trees) { if (noPine && t.type === 'pine') continue; const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < bd) { bd = d; best = t; } }
    return best;
  }

  // ── 오리 ──
  pondFarthest(x, z) {
    let best = null, bd = -1;
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, r = POND.r - 2.2 - (i % 2) * 2;
      const px = POND.x + Math.cos(a) * r, pz = POND.z + Math.sin(a) * r;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d > bd) { bd = d; best = { x: px, z: pz }; }
    }
    return best;
  }
  spawnFamily() {
    const babies = Math.random() < 0.4 ? 0 : Math.min(8, 1 + Math.floor(Math.random() * 4 + Math.random() * 4));
    const a = Math.random() * 6.28;
    const from = new THREE.Vector3(POND.x + Math.cos(a) * 75, 26, POND.z + Math.sin(a) * 75);
    const la = Math.random() * 6.28, lr = rand(1, POND.r - 4);
    const to = new THREE.Vector3(POND.x + Math.cos(la) * lr, -0.47, POND.z + Math.sin(la) * lr);
    const dir = to.clone().sub(from).setY(0).normalize();
    const fam = { id: this.newId(), ducks: [], state: 'arrive', life: 0, maxLife: rand(300, 540), fleeCool: 0 };
    for (let i = 0; i <= babies; i++) {
      const m = makeDuck(i > 0); this.group.add(m);
      const off = dir.clone().multiplyScalar(-i * 0.9);
      const d = { m, baby: i > 0, yaw: Math.atan2(dir.x, dir.z), from: from.clone().add(off).setY(from.y + i * 0.2), to: to.clone().add(off), k: -i * 0.06, dur: 7 };
      m.position.copy(d.from);
      fam.ducks.push(d);
    }
    this.families.push(fam);
  }
  updateDucks(dt, px, pz, player) {
    const night = this.ctx.isNight() || this.ctx.nightLevel() > 0.35;
    if (!night && this.families.length < 3) {
      this.duckTimer -= dt;
      if (this.duckTimer <= 0) { this.spawnFamily(); this.duckTimer = rand(30, 75); }
    }
    const t = this.t;
    for (let fi = this.families.length - 1; fi >= 0; fi--) {
      const fam = this.families[fi];
      fam.life += dt; fam.fleeCool -= dt;
      const mom = fam.ducks[0];
      if ((night || fam.life > fam.maxLife) && fam.state === 'swim') {
        fam.state = 'leave';
        const a = Math.random() * 6.28;
        fam.ducks.forEach((d, i) => { d.from = d.m.position.clone(); d.to = new THREE.Vector3(POND.x + Math.cos(a) * 80 - i * 0.6, 28, POND.z + Math.sin(a) * 80); d.k = -i * 0.05; d.dur = 7; });
        sfx.quack(0.08);
      }
      if (fam.state === 'arrive' || fam.state === 'leave') {
        let done = true;
        fam.ducks.forEach((d, i) => {
          d.k += dt / d.dur;
          const k = Math.max(0, Math.min(1, d.k));
          if (k < 1) done = false;
          const kk = fam.state === 'arrive' ? 1 - (1 - k) ** 2 : k * k;
          d.m.position.lerpVectors(d.from, d.to, kk);
          d.yaw = Math.atan2(d.to.x - d.from.x, d.to.z - d.from.z);
          const flying = fam.state === 'leave' ? d.k > 0.02 : k < 0.97;
          d.m.userData.wings.forEach((w, s) => w.rotation.z = (s ? -1 : 1) * (flying ? Math.sin(t * 20 + i) * 1.1 : 0));
          d.m.userData.legs.forEach(L => L.rotation.x = flying ? 0.9 : 0);
          if (fam.state === 'arrive' && k >= 1 && !d.landed) { d.landed = true; if (Math.hypot(px - d.m.position.x, pz - d.m.position.z) < 40) sfx.splash(); }
          d.m.rotation.y = d.yaw;
        });
        if (done) {
          if (fam.state === 'arrive') { fam.state = 'swim'; fam.target = null; if (Math.hypot(px - mom.m.position.x, pz - mom.m.position.z) < 40) sfx.quack(0.1); }
          else { fam.ducks.forEach(d => this.group.remove(d.m)); this.families.splice(fi, 1); }
        }
        continue;
      }
      // 헤엄 : 엄마가 앞장서고 아기들은 줄줄이. 다가가면 연못 안에서 가장 먼 곳으로
      const dp = Math.hypot(px - mom.m.position.x, pz - mom.m.position.z);
      if (dp < 7 && !player.flying && fam.fleeCool <= 0) { fam.target = this.pondFarthest(px, pz); fam.fast = true; fam.fleeCool = 2.5; sfx.quack(0.12); }
      else if (fam.fleeCool <= 0) { const o = this.others.find(o => Math.hypot(o.x - mom.m.position.x, o.z - mom.m.position.z) < 7 && o.y < 3); if (o) { fam.target = this.pondFarthest(o.x, o.z); fam.fast = true; fam.fleeCool = 2.5; } }
      if (!fam.target || (!fam.fast && Math.random() < dt * 0.08)) {
        const a = Math.random() * 6.28, r = rand(1, POND.r - 3.5);
        fam.target = { x: POND.x + Math.cos(a) * r, z: POND.z + Math.sin(a) * r }; fam.fast = false;
      }
      const spd = fam.fast ? 3.4 : 0.8;
      fam.ducks.forEach((d, i) => {
        const m = d.m;
        let tx, tz;
        if (i === 0) { tx = fam.target.x; tz = fam.target.z; }
        else { const prev = fam.ducks[i - 1]; const gap = i === 1 ? 0.7 : 0.45; tx = prev.m.position.x - Math.sin(prev.yaw) * gap; tz = prev.m.position.z - Math.cos(prev.yaw) * gap; }
        const dx = tx - m.position.x, dz = tz - m.position.z, dd = Math.hypot(dx, dz);
        if (dd > 0.15) {
          d.yaw = angleLerp(d.yaw, Math.atan2(dx, dz), dt * (fam.fast ? 6 : 2.5));
          const sp = i === 0 ? spd : Math.min(spd * 1.4 + dd, dd * 3);
          m.position.x += Math.sin(d.yaw) * sp * dt; m.position.z += Math.cos(d.yaw) * sp * dt;
        } else if (i === 0 && fam.fast) fam.fast = false;
        const ox = m.position.x - POND.x, oz = m.position.z - POND.z, od = Math.hypot(ox, oz), lim = POND.r - 1.6;
        if (od > lim) { m.position.x = POND.x + ox / od * lim; m.position.z = POND.z + oz / od * lim; }
        m.position.y = WATER_Y - 0.12 * (d.baby ? 0.5 : 1) + Math.sin(t * 2.4 + i) * 0.02;
        m.userData.wings.forEach(w => w.rotation.z = 0);
        m.userData.legs.forEach(L => L.rotation.x = 0);
        m.rotation.y = d.yaw;
      });
      if (Math.random() < dt * 0.05 && dp < 30) sfx.quack(0.04);
    }
  }

  // ── 참새 ──
  spawnSparrows(px, pz) {
    let x, z;
    const roll = Math.random();
    if (roll < 0.5) { const a = Math.random() * 6.28, r = rand(10, 26); x = px + Math.cos(a) * r; z = pz + Math.sin(a) * r; }
    else if (roll < 0.75) { const a = Math.random() * 6.28, r = rand(4, 12); x = VILLAGE.x + Math.cos(a) * r; z = VILLAGE.z + Math.sin(a) * r; }
    else { const a = Math.random() * 6.28, r = rand(0, MEADOW.r - 4); x = MEADOW.x + Math.cos(a) * r; z = MEADOW.z + Math.sin(a) * r; }
    if (inPond(x, z, -3) || Math.hypot(x, z) > WORLD_R - 4) return;
    const n = Math.floor(rand(3, 7));
    const flock = ++this.flockId;
    for (let i = 0; i < n; i++) {
      const m = makeSparrow(); this.group.add(m);
      const gx = x + rand(-1.8, 1.8), gz = z + rand(-1.8, 1.8);
      const gy = height(gx, gz);
      m.position.set(gx + rand(-6, 6), gy + 14, gz + rand(-6, 6));
      this.sparrows.push({ id: this.newId(), m, flock, state: 'land', gx, gz, gy, yaw: rand(0, 6.28), timer: rand(0.5, 2), vel: new THREE.Vector3(), life: 0, hop: 0 });
    }
  }
  flyAway(s, px, pz) {
    const ax = s.m.position.x - px, az = s.m.position.z - pz, L = Math.hypot(ax, az) || 1;
    s.state = 'fly'; s.flyT = 0;
    s.vel.set(ax / L * rand(6, 9), rand(5, 8), az / L * rand(6, 9));
    s.yaw = Math.atan2(ax, az);
  }
  updateSparrows(dt, px, pz, player) {
    const night = this.ctx.isNight() || this.ctx.nightLevel() > 0.35;
    const rain = this.ctx.weather.raining;
    const t = this.t;
    const flocks = new Set(this.sparrows.filter(s => s.state !== 'fly').map(s => s.flock));
    if (!night && !rain && flocks.size < 3 && this.sparrows.length < 16) {
      this.sparrowTimer -= dt;
      if (this.sparrowTimer <= 0) { const o = this.others.length && Math.random() < this.others.length / (this.others.length + 1) ? pick(this.others) : { x: px, z: pz }; this.spawnSparrows(o.x, o.z); this.sparrowTimer = rand(5, 13); }
    }
    const scaredFlocks = new Set();
    const win = null; // 26.11.29 창문으로는 새가 들어오지 않음 (비 오면 나무 밑으로만)
    for (let i = this.sparrows.length - 1; i >= 0; i--) {
      const s = this.sparrows[i], m = s.m, W = m.userData.wings, H = m.userData.head;
      s.life += dt;
      const dp = Math.hypot(px - m.position.x, pz - m.position.z);
      if (night && s.state !== 'fly' && s.state !== 'toHouse') this.flyAway(s, px + rand(-3, 3), pz + rand(-3, 3));
      // 비가 오면 열린 창문으로 집에 들어가거나 나무 밑으로
      if (rain && (s.state === 'peck' || s.state === 'land') && !s.shelter) {
        const hp = this.ctx.house.doorPos;
        if (win && Math.hypot(hp.x - m.position.x, hp.z - m.position.z) < 30 && Math.random() < 0.5) {
          s.state = 'toHouse'; s.from = m.position.clone(); s.k = 0;
          s.to = this.ctx.house.windowWorld(win);
          s.dur = Math.max(1, s.from.distanceTo(s.to) / 8);
        } else {
          const tr = this.nearestTree(m.position.x, m.position.z, 25);
          s.shelter = true;
          if (tr) { const a = Math.random() * 6.28, rr = tr.r + 0.35 + Math.random() * 0.4; s.gx = tr.x + Math.cos(a) * rr; s.gz = tr.z + Math.sin(a) * rr; s.gy = height(s.gx, s.gz); s.state = 'land'; m.position.y = Math.max(m.position.y, s.gy + 3); }
        }
      }
      if (!rain) s.shelter = false;
      if (s.state === 'land') {
        const dx = s.gx - m.position.x, dy = s.gy - m.position.y, dz = s.gz - m.position.z;
        const L = Math.hypot(dx, dy, dz);
        if (L < 0.2) { s.state = 'peck'; m.position.set(s.gx, s.gy, s.gz); }
        else { const k = Math.min(1, 8 * dt / L); m.position.x += dx * k; m.position.y += dy * k; m.position.z += dz * k; s.yaw = Math.atan2(dx, dz); }
        W.forEach((w, k) => w.rotation.z = (k ? -1 : 1) * Math.sin(t * 30) * 0.9);
      } else if (s.state === 'peck') {
        W.forEach(w => w.rotation.z = 0);
        s.timer -= dt;
        if (s.timer <= 0) { s.timer = rand(0.4, 1.6); if (Math.random() < 0.5 && !s.shelter) { s.hop = 0.25; s.yaw += rand(-1.5, 1.5); } }
        if (s.hop > 0) {
          s.hop -= dt;
          m.position.x += Math.sin(s.yaw) * dt * 1.6; m.position.z += Math.cos(s.yaw) * dt * 1.6;
          m.position.y = height(m.position.x, m.position.z) + Math.sin((0.25 - s.hop) / 0.25 * Math.PI) * 0.12;
        } else m.position.y = height(m.position.x, m.position.z);
        H.rotation.x = (!s.shelter && Math.sin(t * 9 + i * 2) > 0.3) ? 0.9 : 0;
        if (dp < 4.5 && Math.abs(player.pos.y - m.position.y) < 6) scaredFlocks.add(s.flock);
        else if (this.others.some(o => Math.hypot(o.x - m.position.x, o.z - m.position.z) < 4.5 && Math.abs(o.y - m.position.y) < 6)) scaredFlocks.add(s.flock);
        if (Math.random() < dt * 0.06 && dp < 30) sfx.tweet(0.03);
      } else if (s.state === 'toHouse') {
        s.k += dt / s.dur;
        const k = Math.min(1, s.k);
        m.position.lerpVectors(s.from, s.to, k); m.position.y += Math.sin(k * Math.PI) * 2;
        s.yaw = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z);
        W.forEach((w, k2) => w.rotation.z = (k2 ? -1 : 1) * Math.sin(t * 35) * 1);
        if (k >= 1) { s.state = 'gone'; this.ctx.onBirdEnter('sparrow', 'brown'); }
      } else if (s.state === 'fly') {
        m.position.addScaledVector(s.vel, dt);
        s.vel.y += dt * 2;
        W.forEach((w, k) => w.rotation.z = (k ? -1 : 1) * Math.sin(t * 35) * 1);
        s.flyT += dt;
        if (s.flyT > 3.5) s.state = 'gone';
      }
      if (dp > 75 && s.state !== 'toHouse') s.state = 'gone';
      if (s.state === 'gone') { this.group.remove(m); this.sparrows.splice(i, 1); continue; }
      m.rotation.y = s.yaw;
    }
    if (scaredFlocks.size) {
      sfx.tweet(0.08);
      for (const s of this.sparrows) if (scaredFlocks.has(s.flock) && s.state !== 'fly' && s.state !== 'toHouse') this.flyAway(s, px, pz);
    }
  }

  // ── 까치 ──
  flyMagpie(mp, tree, spot) {
    mp.from.copy(mp.m.position);
    mp.tree = tree;
    if (spot) mp.to.copy(spot); else this.perchSpot(tree, mp.to);
    mp.k = 0; mp.dur = Math.max(1.2, mp.from.distanceTo(mp.to) / 8.5); mp.state = 'fly';
  }
  updateMagpies(dt, px, pz) {
    const t = this.t;
    const night = this.ctx.isNight() || this.ctx.nightLevel() > 0.45;
    const rain = this.ctx.weather.raining;
    for (const mp of this.magpies) {
      if (mp.remote) continue;
      const m = mp.m;
      m.visible = !night; // 밤에는 길가 새가 안 보임
      if (night) continue;
      const dpl = Math.hypot(px - m.position.x, pz - m.position.z);
      // 비 : 나무 밑 땅으로 숨음
      if (rain && mp.state === 'perch' && !mp.sheltered) {
        const tr = mp.tree || this.nearestTree(m.position.x, m.position.z, 30);
        const a = Math.random() * 6.28;
        const spot = new THREE.Vector3(tr.x + Math.cos(a) * (tr.r + 0.4), 0, tr.z + Math.sin(a) * (tr.r + 0.4));
        spot.y = height(spot.x, spot.z);
        this.flyMagpie(mp, tr, spot); mp.sheltered = true;
        continue;
      }
      if (!rain && mp.sheltered && mp.state === 'perch') { mp.sheltered = false; this.flyMagpie(mp, mp.tree); continue; }
      if (mp.state === 'perch') {
        mp.timer -= dt;
        poseMagpie(m, 'perch', t + mp.ph, mp.ph);
        if (mp.sheltered) continue;
        // 짝 : 혼자인 까치끼리 만나면 한 마리가 따라다님
        if (!mp.partner && mp.timer < 1 && Math.random() < dt * 0.5) {
          const other = this.magpies.find(o => o !== mp && !o.remote && !o.partner && o.state === 'perch' && !o.sheltered && o.m.position.distanceTo(m.position) < 35);
          if (other && Math.random() < (mp.mine || other.mine ? 0.8 : 0.4)) { mp.partner = other; other.partner = mp; mp.leader = true; other.leader = false; mp.paired = 0; other.paired = 0; }
        }
        if (mp.partner) mp.paired += dt;
        // 둥지 : 짝이 된 지 오래되면 나무에 둥지를 틀고 알을 낳음
        // 26.11.29 B : 내보낸 내 까치도 숲에 둥지를 틀 수 있음 (내 둥지는 따로 3개까지, 저장됨)
        const mineP = !!(mp.mine || (mp.partner && mp.partner.mine));
        const room = mineP ? this.nests.filter(n => n.mine).length < 3 : this.nests.filter(n => !n.mine).length < 2;
        if (mp.leader && !mp.nest && mp.paired > (mineP ? 40 : 70) && room && mp.tree && mp.tree.type !== 'pine' && !mp.tree.berry && !this.nests.some(n => n.tree === mp.tree)) this.buildNest(mp);
        if (mp.timer <= 0) {
          mp.timer = mp.nest ? rand(5, 10) : rand(6, 16);
          if (!mp.leader && mp.partner) continue; // 따라가는 까치는 리더를 따라감
          let next = null;
          if (mp.nest) {
            const near = this.world.trees.filter(tr => tr.type !== 'pine' && tr !== mp.tree && Math.hypot(tr.x - mp.nest.tree.x, tr.z - mp.nest.tree.z) < 14);
            next = Math.random() < 0.5 || !near.length ? mp.nest.tree : pick(near);
          } else {
            const cand = this.world.trees.filter(tr => { if (tr.type === 'pine') return false; const d = Math.hypot(tr.x - mp.tree.x, tr.z - mp.tree.z); return d > 10 && d < 38 && Math.hypot(tr.x, tr.z) < WORLD_R - 8; });
            next = Math.random() < 0.5 ? cand.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0] : pick(cand);
          }
          if (next) {
            const spot = (mp.nest && next === mp.nest.tree) ? mp.nest.perch.clone() : null;
            this.flyMagpie(mp, next, spot);
            if (dpl < 60) sfx.magpie(0.13 * Math.max(0.15, 1 - dpl / 60));
            const p = mp.partner;
            if (p) setTimeout(() => { if (p.state === 'perch' && !p.sheltered && this.magpies.includes(p)) this.flyMagpie(p, next, spot ? spot.clone().add(new THREE.Vector3(-0.7, 0, 0.3)) : this.perchSpot(next, new THREE.Vector3(), Math.random() * 6.28, 0.55)); }, 600);
          }
        }
      } else {
        mp.k += dt / mp.dur;
        const k = Math.min(1, mp.k);
        const prev = m.position.clone();
        m.position.lerpVectors(mp.from, mp.to, ease(k)); // 천천히 출발, 착지 때 속도 줄임
        m.position.y += Math.sin(k * Math.PI) * Math.min(4, mp.dur * 1.2);
        const dir = m.position.clone().sub(prev);
        if (dir.lengthSq() > 1e-7) m.rotation.y = angleLerp(m.rotation.y, Math.atan2(dir.x, dir.z), Math.min(1, dt * 10));
        poseMagpie(m, k > 0.82 ? 'flare' : 'fly', t);
        if (k >= 1) {
          mp.state = 'perch'; mp.timer = Math.max(mp.timer, rand(3, 8));
          if (dpl < 40 && Math.random() < 0.5) sfx.magpie(0.1 * Math.max(0.15, 1 - dpl / 40));
        }
      }
    }
    for (const n of this.nests) {
      n.group.visible = true;
      if (n.built < 1) { n.built = Math.min(1, n.built + dt / 25); n.group.scale.setScalar(0.3 + n.built * 0.7); if (n.built >= 1) { n.layAt = this.t + rand(15, 30); if (n.mine) n.layWall = Date.now() + (n.layAt - this.t) * 1000; } }
      else if (n.eggs.length === 0 && (n.mine ? Date.now() > (n.layWall || 0) : this.t > n.layAt)) {
        const cnt = 1 + Math.floor(Math.random() * 3);
        this.addEggs(n, cnt);
        n.layAt = Infinity; n.layWall = Infinity;
        if (n.mine) this.mineNestsChanged('eggs', n);
      }
    }
  }
  buildNest(mp) {
    const tr = mp.tree;
    const g = makeNestMesh();
    const pos = this.perchSpot(tr, new THREE.Vector3(), Math.random() * 6.28, 0.25);
    g.position.copy(pos).y += 0.05;
    g.scale.setScalar(0.3);
    this.group.add(g);
    const n = { id: this.newId(), tree: tr, group: g, eggs: [], built: 0, layAt: Infinity, color: breedColor(mp.color, mp.partner.color), perch: pos.clone().add(new THREE.Vector3(0.45, 0, 0)) };
    const owner = mp.mine ? mp : (mp.partner.mine ? mp.partner : null);
    if (owner) { n.mine = owner.mine; n.name = owner.name || '내 까치'; }
    this.nests.push(n);
    mp.nest = n; mp.partner.nest = n;
    if (n.mine) this.mineNestsChanged('built', n);
    return n;
  }
  addEggs(n, cnt) {
    for (let i = 0; i < cnt; i++) {
      const e = makeEgg(); e.position.set((i - (cnt - 1) / 2) * 0.17, 0.06, (i % 2) * 0.06);
      e.userData.wildEgg = n; n.group.add(e); n.eggs.push(e);
    }
  }
  // 내 까치 둥지 저장 : [{ x, y, z, tx, tz, color, eggs, layWall, name, mine }]
  mineNests() {
    const f = v => Math.round(v * 100) / 100;
    return this.nests.filter(n => n.mine && !n.remote).map(n => ({ x: f(n.group.position.x), y: f(n.group.position.y), z: f(n.group.position.z), tx: n.tree.x, tz: n.tree.z, color: n.color, eggs: n.eggs.length, layWall: Number.isFinite(n.layWall) ? n.layWall : 0, name: n.name, mine: n.mine }));
  }
  mineNestsChanged(why, n) { if (this.ctx.onMineNests) this.ctx.onMineNests(why, n); }
  restoreNests(list) {
    for (const s of list || []) {
      const tr = this.world.trees.find(t => Math.abs(t.x - s.tx) < 0.01 && Math.abs(t.z - s.tz) < 0.01);
      if (!tr || this.nests.some(n => n.tree === tr)) continue;
      const g = makeNestMesh(); g.position.set(s.x, s.y, s.z); this.group.add(g);
      const n = { id: this.newId(), tree: tr, group: g, eggs: [], built: 1, layAt: Infinity, layWall: s.eggs ? Infinity : (s.layWall || Date.now()), color: s.color || 'black', perch: new THREE.Vector3(s.x + 0.45, s.y - 0.05, s.z), mine: s.mine || 'x', name: s.name || '내 까치' };
      this.addEggs(n, Math.max(0, Math.min(3, s.eggs | 0)));
      this.nests.push(n);
    }
  }

  update(dt, player) {
    this.t += dt;
    const t = this.t, px = player.pos.x, pz = player.pos.z;
    for (const f of this.fish) {
      f.a += f.sp * dt / (f.r * 0.25 + 0.5);
      f.r += Math.sin(t * 0.3 + f.d * 10) * dt * 0.3;
      f.r = Math.max(1.5, Math.min(POND.r - 2.2, f.r));
      const x = POND.x + Math.cos(f.a) * f.r, z = POND.z + Math.sin(f.a) * f.r;
      let y = WATER_Y - f.d;
      if (f.jump < 0 && Math.random() < dt * 0.02) f.jump = 0;
      if (f.jump >= 0) { f.jump += dt; y = WATER_Y - 0.2 + Math.sin(f.jump * Math.PI / 0.9) * 1.1; if (f.jump > 0.9) { f.jump = -1; if (Math.hypot(px - x, pz - z) < 25) sfx.splash(); } }
      f.m.position.set(x, y, z);
      f.m.rotation.y = f.a + (f.sp > 0 ? 0 : Math.PI);
      f.m.rotation.x = f.jump >= 0 ? Math.cos(f.jump * Math.PI / 0.9) * -0.8 : 0;
      f.m.userData.tail.rotation.y = Math.sin(t * 8 + f.a) * 0.4;
    }
    if (this.remote) { this.updateRemote(dt); this.updateYard(dt); this.updateMagpies(dt, px, pz); return; } // 내 까치(이름표)만 내가 움직임
    this.updateDucks(dt, px, pz, player);
    this.updateSparrows(dt, px, pz, player);
    this.updateYard(dt);
    this.updateMagpies(dt, px, pz);
  }

  // ───────── 친구와 같은 숲 (26.11.29) ─────────
  // 접속한 사람 중 한 명(집 번호가 가장 작은 사람)이 동물을 움직이고 모습을 보냄. 나머지는 받은 모습을 그림
  get others() { return (this.ctx.others && this.ctx.others()) || []; }
  pack() {
    const f = v => Math.round(v * 10) / 10, out = [];
    out.push(this.sparrows.filter(s => s.state !== 'gone').map(s => [s.id, f(s.m.position.x), f(s.m.position.y), f(s.m.position.z), f(s.yaw || 0), s.state[0]].join(',')).join(';'));
    out.push(this.magpies.filter(mp => !mp.mine && !mp.remote).map(mp => [mp.id, mp.color, f(mp.m.position.x), f(mp.m.position.y), f(mp.m.position.z), f(mp.m.rotation.y), mp.m.visible ? (mp.state === 'fly' ? 'f' : 'p') : 'h'].join(',')).join(';'));
    out.push(this.families.map(fam => fam.id + ',' + fam.state[0] + ',' + fam.ducks.map(d => [f(d.m.position.x), f(d.m.position.y), f(d.m.position.z), f(d.yaw), d.baby ? 1 : 0].join(' ')).join('/')).join(';'));
    out.push(this.nests.map(n => [n.id, f(n.group.position.x), f(n.group.position.y), f(n.group.position.z), n.color, n.eggs.length, f(n.built)].join(',')).join(';'));
    return out.join('#');
  }
  // 내가 움직이다가 남에게 넘기거나, 받다가 내가 맡을 때 : 남의 동물은 모두 지움
  setRemote(on) {
    if (this.remote === on) return;
    this.remote = on;
    for (const s2 of this.sparrows) this.group.remove(s2.m);
    this.sparrows = [];
    for (const mp of this.magpies.filter(x => !x.mine)) { this.group.remove(mp.m); if (mp.partner) { mp.partner.partner = null; } }
    this.magpies = this.magpies.filter(x => x.mine);
    for (const fam of this.families) fam.ducks.forEach(d => this.group.remove(d.m));
    this.families = [];
    for (const n of this.nests) if (!n.mine || n.remote) this.group.remove(n.group);
    this.nests = this.nests.filter(n => n.mine && !n.remote); // 내 까치 둥지는 그대로
    for (const mp of this.magpies) { if (!this.nests.includes(mp.nest)) mp.nest = null; mp.partner = null; }
    if (!on) for (let i = 0; i < 5; i++) this.addMagpie(); // 내가 맡으면 까치 다시 날아옴
  }
  applyRemote(str) {
    const now = performance.now();
    for (const [k, t] of this.gone) if (now - t > 6000) this.gone.delete(k);
    const [S = '', M = '', D = '', N = ''] = String(str).split('#');
    const rows = x => x ? x.split(';').map(r => r.split(',')) : [];
    const n = v => { const x = +v; return isFinite(x) ? Math.max(-500, Math.min(500, x)) : 0; };
    // 참새
    const seenS = new Set();
    for (const r of rows(S)) {
      const id = r[0]; if (this.gone.has(id)) continue; seenS.add(id);
      let s2 = this.sparrows.find(x => x.id === id);
      if (!s2) { const m = makeSparrow(); this.group.add(m); m.position.set(n(r[1]), n(r[2]), n(r[3])); s2 = { id, m, remote: true, tgt: new THREE.Vector3(), yaw: n(r[4]), vel: new THREE.Vector3() }; this.sparrows.push(s2); }
      s2.tgt.set(n(r[1]), n(r[2]), n(r[3])); s2.goalYaw = n(r[4]);
      s2.state = { p: 'peck', l: 'land', f: 'fly', g: 'gone' }[r[5]] || 'peck';
    }
    this.sparrows = this.sparrows.filter(x => { if (x.remote && !seenS.has(x.id)) { this.group.remove(x.m); return false; } return true; });
    // 까치
    const seenM = new Set();
    for (const r of rows(M)) {
      const id = r[0]; if (this.gone.has(id)) continue; seenM.add(id);
      let mp = this.magpies.find(x => x.id === id);
      const color = /^[a-z]{2,10}$/.test(r[1]) ? r[1] : 'black';
      if (!mp) { const m = makeMagpie(color); this.group.add(m); m.position.set(n(r[2]), n(r[3]), n(r[4])); mp = { id, m, remote: true, color, tgt: new THREE.Vector3(), ph: Math.random() * 6, bornAt: Date.now() }; this.magpies.push(mp); }
      if (mp.color !== color) this.dye(mp.m, color, true);
      mp.tgt.set(n(r[2]), n(r[3]), n(r[4])); mp.goalYaw = n(r[5]);
      mp.state = r[6] === 'f' ? 'fly' : 'perch'; mp.hidden = r[6] === 'h';
    }
    this.magpies = this.magpies.filter(x => { if (x.remote && !seenM.has(x.id)) { this.group.remove(x.m); return false; } return true; });
    // 오리 가족
    const seenD = new Set();
    for (const r of rows(D)) {
      const id = r[0]; if (this.gone.has(id)) continue; seenD.add(id);
      const list = (r[2] || '').split('/').filter(Boolean).map(q => q.split(' '));
      let fam = this.families.find(x => x.id === id);
      if (fam && fam.ducks.length !== list.length) { fam.ducks.forEach(d => this.group.remove(d.m)); this.families.splice(this.families.indexOf(fam), 1); fam = null; }
      if (!fam) {
        fam = { id, remote: true, ducks: list.map(q => { const m = makeDuck(q[4] === '1'); this.group.add(m); m.position.set(n(q[0]), n(q[1]), n(q[2])); return { m, baby: q[4] === '1', yaw: n(q[3]), tgt: new THREE.Vector3() }; }) };
        this.families.push(fam);
      }
      fam.state = { a: 'arrive', s: 'swim', l: 'leave' }[r[1]] || 'swim';
      fam.ducks.forEach((d, i) => { const q = list[i]; d.tgt.set(n(q[0]), n(q[1]), n(q[2])); d.goalYaw = n(q[3]); });
    }
    this.families = this.families.filter(x => { if (x.remote && !seenD.has(x.id)) { x.ducks.forEach(d => this.group.remove(d.m)); return false; } return true; });
    // 숲 둥지와 알
    const seenN = new Set();
    for (const r of rows(N)) {
      const id = r[0]; seenN.add(id);
      let ne = this.nests.find(x => x.id === id && x.remote);
      if (!ne) { const g = makeNestMesh(); this.group.add(g); ne = { id, group: g, eggs: [], remote: true }; this.nests.push(ne); }
      ne.group.position.set(n(r[1]), n(r[2]), n(r[3])); ne.group.scale.setScalar(0.3 + Math.min(1, n(r[6])) * 0.7);
      ne.color = /^[a-z]{2,10}$/.test(r[4]) ? r[4] : 'black';
      const cnt = this.gone.has(id) ? Math.min(ne.eggs.length, Math.max(0, Math.min(3, n(r[5])))) : Math.max(0, Math.min(3, n(r[5])));
      while (ne.eggs.length > cnt) ne.group.remove(ne.eggs.pop());
      while (ne.eggs.length < cnt) { const i = ne.eggs.length, e = makeEgg(); e.position.set((i - 1) * 0.17, 0.06, (i % 2) * 0.06); e.userData.wildEgg = ne; ne.group.add(e); ne.eggs.push(e); }
    }
    this.nests = this.nests.filter(x => { if (x.remote && !seenN.has(x.id)) { this.group.remove(x.group); return false; } return true; });
  }
  updateRemote(dt) {
    const t = this.t, k = 1 - Math.exp(-dt * 6);
    for (const s2 of this.sparrows) {
      const m = s2.m, W = m.userData.wings;
      m.position.lerp(s2.tgt, k);
      if (m.position.distanceTo(s2.tgt) > 15) m.position.copy(s2.tgt);
      s2.yaw = angleLerp(s2.yaw || 0, s2.goalYaw || 0, k); m.rotation.y = s2.yaw;
      const flying = s2.state !== 'peck';
      W.forEach((w, i) => w.rotation.z = flying ? (i ? -1 : 1) * Math.sin(t * 32) * 1 : 0);
      m.userData.head.rotation.x = !flying && Math.sin(t * 9 + m.position.x) > 0.3 ? 0.9 : 0;
    }
    for (const mp of this.magpies) {
      if (!mp.remote) continue;
      const m = mp.m;
      m.visible = !mp.hidden;
      const before = m.position.clone();
      m.position.lerp(mp.tgt, k);
      if (m.position.distanceTo(mp.tgt) > 20) m.position.copy(mp.tgt);
      m.rotation.y = angleLerp(m.rotation.y, mp.goalYaw || 0, k);
      poseMagpie(m, mp.state === 'fly' && before.distanceTo(m.position) > dt * 0.5 ? 'fly' : 'perch', t + mp.ph, mp.ph);
    }
    for (const fam of this.families) fam.ducks.forEach((d, i) => {
      const m = d.m; m.position.lerp(d.tgt, k);
      if (m.position.distanceTo(d.tgt) > 15) m.position.copy(d.tgt);
      d.yaw = angleLerp(d.yaw, d.goalYaw || 0, k); m.rotation.y = d.yaw;
      const flying = fam.state !== 'swim';
      m.userData.wings.forEach((w, s3) => w.rotation.z = (s3 ? -1 : 1) * (flying ? Math.sin(t * 20 + i) * 1.1 : 0));
      m.userData.legs.forEach(L => L.rotation.x = flying ? 0.9 : 0);
    });
  }
  // 남이 움직이는 숲에서 내가 한 일 → 움직이는 사람에게 알림
  tell(ev) { if (this.ctx.sendEv) this.ctx.sendEv(ev); }
  forget(id) { this.gone.set(id, performance.now()); }
  // 친구가 한 일 (내가 움직이는 쪽일 때)
  onEvent(ev) {
    if (this.remote || !ev) return;
    const num = (v, d = 0) => (typeof v === 'number' && isFinite(v)) ? v : d;
    if (ev.k === 'take') {
      const si = this.sparrows.findIndex(x => x.id === ev.id);
      if (si >= 0) { this.group.remove(this.sparrows[si].m); this.sparrows.splice(si, 1); return; }
      const mp = this.magpies.find(x => x.id === ev.id && !x.mine);
      if (mp) { if (ev.c) { this.dye(mp.m, ev.c); return; } this.takeBird(mp.m); return; }
      const fam = this.families.find(x => x.id === ev.id);
      if (fam) { this.takeDuck(fam.ducks[0].m); return; }
      const ne = this.nests.find(x => x.id === ev.id);
      if (ne && ne.eggs.length) this.takeEgg(ne.eggs[ne.eggs.length - 1]);
    } else if (ev.k === 'rel') {
      const pos = new THREE.Vector3(num(ev.x), num(ev.y), num(ev.z));
      this.release(ev.c === 'sparrow' ? 'sparrow' : 'magpie', /^[a-z]{2,10}$/.test(ev.c || '') && ev.c !== 'sparrow' ? ev.c : 'black', pos);
    } else if (ev.k === 'duck') {
      const mom = makeDuck(false), babies = [];
      for (let i = 0; i < Math.min(8, num(ev.n)); i++) babies.push(makeDuck(true));
      this.releaseDucks(mom, babies, new THREE.Vector3(num(ev.x), 0, num(ev.z)));
    } else if (ev.k === 'dye') {
      const mp = this.magpies.find(x => x.id === ev.id && !x.mine);
      if (mp && /^[a-z]{2,10}$/.test(ev.c || '')) this.dye(mp.m, ev.c);
    }
  }

  // ── 마당 참새 (26.11.29) : 마당에 내려앉으면 울타리 안에서만 깡충깡충, 밤에도 그대로 ──
  yardLand(R, fromSky = true) {
    const m = makeSparrow(); this.group.add(m);
    const gx = rand(R.x0 + 0.5, R.x1 - 0.5), gz = rand(R.z0 + 0.5, R.z1 - 0.5), gy = height(gx, gz);
    m.position.set(gx + (fromSky ? rand(-4, 4) : 0), gy + (fromSky ? 10 : 0), gz + (fromSky ? rand(-4, 4) : 0));
    this.yardBirds.push({ m, R, gx, gz, gy, state: fromSky ? 'land' : 'peck', timer: rand(0.5, 2), hop: 0, yaw: rand(0, 6.28) });
  }
  // 저장된 수만큼 보이게 (마당이 없어지면 모두 없앰)
  syncYard(n, R) {
    if (!R) n = 0;
    while (this.yardBirds.length > n) this.group.remove(this.yardBirds.pop().m);
    while (this.yardBirds.length < n) this.yardLand(R, false);
  }
  updateYard(dt) {
    const t = this.t;
    for (const s of this.yardBirds) {
      const m = s.m, W = m.userData.wings, H = m.userData.head, R = s.R;
      if (s.state === 'land') {
        const dx = s.gx - m.position.x, dy = s.gy - m.position.y, dz = s.gz - m.position.z, L = Math.hypot(dx, dy, dz);
        if (L < 0.2) { s.state = 'peck'; m.position.set(s.gx, s.gy, s.gz); }
        else { const k = Math.min(1, 7 * dt / L); m.position.x += dx * k; m.position.y += dy * k; m.position.z += dz * k; s.yaw = Math.atan2(dx, dz); }
        W.forEach((w, k) => w.rotation.z = (k ? -1 : 1) * Math.sin(t * 30) * 0.9);
      } else {
        W.forEach(w => w.rotation.z = 0);
        s.timer -= dt;
        if (s.timer <= 0) { s.timer = rand(0.4, 1.8); if (Math.random() < 0.5) { s.hop = 0.25; s.yaw += rand(-1.5, 1.5); } }
        if (s.hop > 0) {
          s.hop -= dt;
          let nx = m.position.x + Math.sin(s.yaw) * dt * 1.4, nz = m.position.z + Math.cos(s.yaw) * dt * 1.4;
          if (nx < R.x0 + 0.3 || nx > R.x1 - 0.3 || nz < R.z0 + 0.3 || nz > R.z1 - 0.3) { s.yaw += Math.PI; nx = m.position.x; nz = m.position.z; } // 울타리에서 돌아섬
          m.position.x = nx; m.position.z = nz;
          m.position.y = height(nx, nz) + Math.sin((0.25 - s.hop) / 0.25 * Math.PI) * 0.12;
        } else m.position.y = height(m.position.x, m.position.z);
        H.rotation.x = Math.sin(t * 9 + s.gx * 3) > 0.3 ? 0.9 : 0;
      }
      m.rotation.y = s.yaw;
    }
  }

  // ── 터치와 들기 ──
  tapTargets() {
    const out = [];
    for (const s of this.sparrows) if (s.state === 'peck') out.push(s.m);
    for (const s of this.yardBirds) if (s.state === 'peck') out.push(s.m);
    for (const mp of this.magpies) if (mp.m.visible && mp.state === 'perch') out.push(mp.m);
    for (const n of this.nests) out.push(...n.eggs);
    for (const f of this.families) if (f.state === 'swim') for (const d of f.ducks) out.push(d.m);
    return out;
  }
  isDuck(m) { return this.families.some(f => f.ducks.some(d => d.m === m)); }
  // 오리 안기 : 엄마든 아기든 누르면 가족 전체 (엄마는 품에, 아기들은 뒤따라옴)
  takeDuck(m) {
    const fi = this.families.findIndex(f => f.state === 'swim' && f.ducks.some(d => d.m === m));
    if (fi < 0) return null;
    const fam = this.families[fi];
    this.families.splice(fi, 1);
    fam.ducks.forEach(d => this.group.remove(d.m));
    if (fam.remote) { this.forget(fam.id); this.tell({ k: 'take', id: fam.id }); }
    return { mom: fam.ducks[0].m, babies: fam.ducks.slice(1).map(d => d.m) };
  }
  // 숲 연못에 오리 가족 풀어 주기
  releaseDucks(mom, babies, at) {
    if (this.remote) { this.tell({ k: 'duck', n: Math.min(8, babies.length), x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 }); return; }
    const ox = at.x - POND.x, oz = at.z - POND.z, od = Math.hypot(ox, oz) || 1, r = POND.r - 2;
    const sx = POND.x + ox / od * r, sz = POND.z + oz / od * r;
    const fam = { id: this.newId(), ducks: [], state: 'swim', life: 0, maxLife: rand(600, 900), fleeCool: 3, target: null };
    [mom, ...babies].forEach((m, i) => {
      m.scale.setScalar(i ? 0.5 : 1); m.position.set(sx - ox / od * i * 0.5, WATER_Y, sz - oz / od * i * 0.5);
      this.group.add(m);
      fam.ducks.push({ m, baby: i > 0, yaw: Math.atan2(-ox, -oz), from: m.position.clone(), to: m.position.clone(), k: 1, dur: 1, landed: true });
    });
    this.families.push(fam);
    sfx.splash();
  }
  groundCircles() {
    const out = [];
    for (const mp of this.magpies) if (mp.sheltered && mp.state === 'perch' && mp.m.visible) out.push({ x: mp.m.position.x, z: mp.m.position.z, r: 0.25 });
    return out;
  }
  takeEgg(e) {
    const n = e.userData.wildEgg; if (!n) return null;
    if (n.remote) { n.group.remove(e); n.eggs = n.eggs.filter(x => x !== e); this.forget(n.id); this.tell({ k: 'take', id: n.id }); return { kind: 'magpie', color: n.color }; }
    n.group.remove(e); n.eggs = n.eggs.filter(x => x !== e);
    if (n.eggs.length === 0) { n.layAt = this.t + rand(200, 320); if (n.mine) n.layWall = Date.now() + (n.layAt - this.t) * 1000; } // 다 가져가면 몇 분 뒤 또 낳음
    if (n.mine) this.mineNestsChanged('take', n);
    return { kind: 'magpie', color: n.color };
  }
  takeBird(m) {
    const yi = this.yardBirds.findIndex(s => s.m === m);
    if (yi >= 0) { this.group.remove(m); this.yardBirds.splice(yi, 1); if (this.ctx.onYardChange) this.ctx.onYardChange(this.yardBirds.length); return { kind: 'sparrow', color: 'brown', yard: true }; }
    const si = this.sparrows.findIndex(s => s.m === m);
    if (si >= 0) { const sp = this.sparrows[si]; if (sp.remote) { this.forget(sp.id); this.tell({ k: 'take', id: sp.id }); } this.group.remove(m); this.sparrows.splice(si, 1); return { kind: 'sparrow', color: 'brown' }; }
    const mi = this.magpies.findIndex(x => x.m === m);
    if (mi >= 0) {
      const mp = this.magpies[mi];
      if (mp.remote) { this.forget(mp.id); this.tell({ k: 'take', id: mp.id }); this.group.remove(m); this.magpies.splice(mi, 1); return { kind: 'magpie', color: mp.color }; }
      if (mp.partner) { mp.partner.partner = null; mp.partner.leader = false; }
      this.group.remove(m); this.magpies.splice(mi, 1);
      if (mp.mine) return { kind: 'magpie', color: mp.color, mine: mp.mine, name: mp.name };
      setTimeout(() => this.addMagpie(), 60000); // 숲의 까치 수 유지
      return { kind: 'magpie', color: mp.color };
    }
    return null;
  }
  // 26.12.6 밖 까치 수 줄이기 : 날아가서 사라짐 (내가 움직이는 까치만)
  dropMagpie(mp) {
    const i = this.magpies.indexOf(mp); if (i < 0 || (mp.remote && !mp.mine)) return false;
    if (mp.partner) { mp.partner.partner = null; mp.partner.leader = false; }
    this.group.remove(mp.m); this.magpies.splice(i, 1);
    return true;
  }
  addMagpie(color = 'black', at = null) {
    const m = makeMagpie(color); this.group.add(m);
    const trees = this.world.trees.filter(t => Math.hypot(t.x, t.z) < 75 && t.type !== 'pine');
    const mp = { id: this.newId(), m, tree: pick(trees), state: 'perch', timer: 1, from: new THREE.Vector3(), to: new THREE.Vector3(), k: 0, dur: 1, partner: null, leader: false, paired: 0, color, ph: Math.random() * 6, bornAt: Date.now() };
    if (at) m.position.copy(at); else m.position.set(mp.tree.x + 60, 30, mp.tree.z);
    this.flyMagpie(mp, mp.tree);
    this.magpies.push(mp);
    return mp;
  }
  // 열매로 까치 색 바꾸기 (검정 부분만 열매 색, 흰 무늬는 그대로)
  dye(m, color, fromNet = false) {
    const mp = this.magpies.find(x => x.m === m); if (!mp) return false;
    if (mp.remote && !fromNet) this.tell({ k: 'dye', id: mp.id, c: color });
    const nm = makeMagpie(color);
    nm.position.copy(m.position); nm.rotation.copy(m.rotation);
    this.group.remove(m); this.group.add(nm);
    if (mp.label) nm.add(mp.label);
    mp.m = nm; mp.color = color;
    return true;
  }
  // 밖에서 내려놓은 새는 날아감
  release(kind, color, pos, mine = false) {
    if (this.remote && !mine) { this.tell({ k: 'rel', c: kind === 'sparrow' ? 'sparrow' : color, x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10, z: Math.round(pos.z * 10) / 10 }); return null; }
    if (kind === 'magpie') return this.addMagpie(color, pos);
    const m = makeSparrow(); this.group.add(m); m.position.copy(pos);
    const s = { id: this.newId(), m, flock: ++this.flockId, state: 'fly', yaw: 0, vel: new THREE.Vector3(), life: 0, flyT: 0 };
    this.sparrows.push(s); this.flyAway(s, pos.x - 1, pos.z - 1);
  }
}
