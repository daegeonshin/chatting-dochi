import * as THREE from 'three';
import { makeMagpie, makeSparrow, makeEgg, poseMagpie } from './wildlife.js';
import { makeLabel, rand, pick, angleLerp } from './utils.js';
import { EGG_HATCH_MIN, MAGPIE_GROW_MIN, HOME_LAY_MIN, breedColor } from './data.js';
import { uid } from './save.js';
import { sfx } from './audio.js';

const MIN = 60000;

// 집 안의 새 : 내가 키우는 까치(알 → 아기 → 어른), 데려온 참새(손님)
// S.birds : { uid, kind, color, name, stage, placedAt, bornAt, nest, away, awayAt, awayKey, guest, at }
// 26.11.29 : 새는 벽과 닫힌 문을 못 지나감(열린 문 가운데로만 다른 방에 감), 창문은 나가기만, 나간 까치는 돌아오지 않음
export class HomeBirds {
  constructor(house, S, ctx) {
    this.house = house; this.S = S; this.ctx = ctx; // ctx : { toast, onSave, inHouse(), raining() }
    this.views = new Map(); // uid → { root, model, label, state, ... }
    this.t = 0; this.checkT = 0;
    // 26.11.29 B : 알 부화와 아기 성장은 게임을 켜 둔 시간(b.age, ms)으로만 셈. 게임을 나가면 멈춤
    const now = Date.now();
    for (const b of S.birds || []) {
      if (typeof b.age === 'number') continue;
      if (b.stage === 'egg') b.age = Math.max(0, Math.min(now - (b.placedAt || now), EGG_HATCH_MIN * MIN - MIN));
      else if (b.stage === 'baby') b.age = Math.max(0, Math.min(now - (b.bornAt || now), MAGPIE_GROW_MIN * MIN - MIN));
    }
  }
  // 알이 깨기까지 남은 분
  minsLeft(b) { return Math.max(1, Math.ceil((EGG_HATCH_MIN * MIN - (b.age || 0)) / MIN)); }
  // 게임이 켜져 있는 동안만 나이 먹기 (화면이 꺼졌다 돌아오면 그 사이는 세지 않음)
  tickAge() {
    const now = Date.now();
    let d = now - (this.lastNow || now);
    this.lastNow = now;
    if (d < 0 || d > 3000) d = 0;
    for (const b of this.S.birds) if ((b.stage === 'egg' || (b.stage === 'baby' && !b.forever)) && !b.away) b.age = (b.age || 0) + d;
  }
  list() { return this.S.birds; }
  mine() { return this.S.birds.filter(b => b.kind === 'magpie' && !b.guest); }

  addEgg(color, nestUid) {
    const b = { uid: uid(), kind: 'magpie', color, name: '', stage: 'egg', placedAt: Date.now(), age: 0, nest: nestUid };
    this.S.birds.push(b); this.ctx.onSave(); return b;
  }
  addBird(kind, color, opts = {}) {
    const b = { uid: uid(), kind, color, name: opts.name || '', stage: 'adult', bornAt: Date.now() - MAGPIE_GROW_MIN * MIN, guest: !!opts.guest };
    this.S.birds.push(b); this.ctx.onSave(); return b;
  }
  remove(b) { this.S.birds = this.S.birds.filter(x => x !== b); this.drop(b); this.ctx.onSave(); }
  drop(b) { const v = this.views.get(b.uid); if (v) { this.house.scene.remove(v.root); this.views.delete(b.uid); } }

  // 나이에 따라 단계 바꾸기 (실제 시간 기준, 앱을 꺼도 흐름)
  grow() {
    const now = Date.now();
    const msgs = [];
    for (const b of this.S.birds) {
      const v = this.views.get(b.uid);
      if (v && v.state === 'carried') continue; // 안고 있는 동안은 바뀌지 않음
      if (b.stage === 'egg' && (b.age || 0) >= EGG_HATCH_MIN * MIN) {
        b.stage = 'baby'; b.bornAt = now; b.age = 0; b.name = b.name || '아기 까치';
        this.drop(b); msgs.push('🐣 둥지의 알에서 아기 까치가 태어났어요! 꾹 눌러 이름을 지어 줘요');
      }
      if (b.stage === 'baby' && !b.forever && (b.age || 0) >= MAGPIE_GROW_MIN * MIN) {
        b.stage = 'adult'; if (b.name === '아기 까치') b.name = '까치';
        this.drop(b); msgs.push(`🐦 ${b.name}(이)가 어른 까치가 되어 날 수 있어요!`);
      }
    }
    if (msgs.length) { this.ctx.onSave(); if (this.ctx.inHouse()) msgs.forEach((m, i) => setTimeout(() => this.ctx.toast(m, 3500), i * 3600)); else this.pending = (this.pending || []).concat(msgs); }
  }
  // 집에 들어왔을 때 밀린 소식
  flushNews() { (this.pending || []).forEach((m, i) => setTimeout(() => this.ctx.toast(m, 3500), 800 + i * 3600)); this.pending = []; }

  buildView(b) {
    const root = new THREE.Group();
    let model;
    if (b.stage === 'egg') model = makeEgg();
    else if (b.kind === 'magpie') model = makeMagpie(b.color, b.stage === 'baby');
    else model = makeSparrow();
    root.add(model);
    const v = { root, model, b, state: 'idle', timer: rand(1, 3), from: new THREE.Vector3(), to: new THREE.Vector3(), k: 0, dur: 1, yaw: rand(0, 6), ph: Math.random() * 6 };
    if (b.name && b.stage !== 'egg') { v.label = makeLabel((b.forever ? '🌼 ' : '') + b.name, '#ffffff', 'rgba(90,110,160,0.85)'); v.label.scale.multiplyScalar(0.6); v.label.position.y = 0.75; root.add(v.label); }
    root.userData.bird = b;
    this.house.scene.add(root);
    // 시작 자리
    if (b.stage === 'egg') this.placeEgg(v);
    else if (b.at && this.house.roomAt(b.at[0], b.at[2])) root.position.set(b.at[0], b.stage === 'adult' ? b.at[1] : 0, b.at[2]); // 있던 방 그대로
    else { const s = this.house.randomSpot(); root.position.set(s.x, 0, s.z); }
    this.views.set(b.uid, v);
    return v;
  }
  placeEgg(v) {
    const nest = this.house.itemByUid(v.b.nest);
    if (!nest) { const s = this.house.randomSpot(); v.root.position.set(s.x, 0.1, s.z); return; }
    const eggsHere = this.S.birds.filter(x => x.stage === 'egg' && x.nest === v.b.nest && !(this.views.get(x.uid) && this.views.get(x.uid).state === 'carried'));
    const i = eggsHere.indexOf(v.b);
    const p = this.house.spotOf(nest);
    v.root.position.set(p.x + (i - (eggsHere.length - 1) / 2) * 0.18, p.y + 0.08, p.z + (i % 2) * 0.06);
  }
  // 둥지마다 알을 나란히 다시 놓기 (알을 옮겼을 때)
  layoutEggs() { for (const v of this.views.values()) if (v.b.stage === 'egg' && v.state !== 'carried') this.placeEgg(v); }
  // 알을 다른 둥지로
  moveEgg(v, nestUid) { v.b.nest = nestUid; v.state = 'idle'; this.layoutEggs(); this.ctx.onSave(); }
  // 민들레 : 계속 아기로
  keepBaby(b) { b.forever = true; this.drop(b); this.ctx.onSave(); }
  rename(b, name) { b.name = name; this.drop(b); this.ctx.onSave(); }
  dye(b, color) { b.color = color; this.drop(b); this.ctx.onSave(); }

  // 다 자란 작은 나무 + 어른 까치 두 마리 → 둥지를 틀고 알을 낳음
  breed() {
    const adults = this.S.birds.filter(b => b.kind === 'magpie' && !b.guest && b.stage === 'adult' && !b.away);
    if (adults.length < 2) return;
    const trees = this.house.items.filter(i => i.userData.kind === 'sapling' && i.userData.data.grown);
    const now = Date.now();
    for (const tr of trees) {
      const d = tr.userData.data;
      if (this.S.birds.some(b => b.stage === 'egg' && b.nest === d.uid)) continue;
      if (!d.nest) {
        d.nest = true; d.lastLay = now - (HOME_LAY_MIN - 1) * 60000; // 둥지를 틀고 1분 뒤 알
        this.house.rebuild(tr); this.ctx.onSave();
        this.say('🪺 까치들이 작은 나무에 둥지를 틀었어요!');
        return;
      }
      if (now - (d.lastLay || 0) < HOME_LAY_MIN * 60000) continue;
      d.lastLay = now;
      const a = adults[Math.floor(Math.random() * adults.length)];
      const others = adults.filter(x => x !== a);
      const b = others[Math.floor(Math.random() * others.length)];
      const cnt = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < cnt; i++) this.S.birds.push({ uid: uid(), kind: 'magpie', color: breedColor(a.color, b.color), name: '', stage: 'egg', placedAt: now, nest: d.uid, parents: [a.uid, b.uid] });
      this.ctx.onSave();
      const an = a.name || '까치', bn = b.name || '까치';
      const wa = (an.charCodeAt(an.length - 1) - 0xac00) % 28 ? '과' : '와';
      this.say(`🥚 ${an}${wa} ${bn}(이)가 알을 ${cnt}개 낳았어요! 10분 뒤에 태어나요`);
      return;
    }
  }
  say(msg) { if (this.ctx.inHouse()) this.ctx.toast(msg, 3500); else this.pending = (this.pending || []).concat([msg]); }

  tapTargets() { return [...this.views.values()].filter(v => v.state !== 'carried').map(v => v.root); }
  viewOfRoot(root) { return [...this.views.values()].find(v => v.root === root); }
  groundCircles() {
    const out = [];
    for (const v of this.views.values()) if (v.b.stage !== 'egg' && v.state !== 'carried' && v.root.position.y < 0.1) out.push({ x: v.root.position.x, z: v.root.position.z, r: v.b.kind === 'magpie' ? 0.28 : 0.18 });
    return out;
  }

  // 들기 : 이 새를 화면에서 떼어 냄 (main이 안고 다님)
  take(v) { v.state = 'carried'; return v; }
  putBack(v, pos) {
    v.state = 'idle'; v.timer = rand(1, 2); v.legs = null;
    v.root.position.copy(pos); v.root.position.y = 0;
    const r = this.house.roomOf(pos); if (r) this.house.keepIn(v.root.position, r);
    this.remember(v);
  }
  remember(v) { const p = v.root.position; v.b.at = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]; }

  // 창문(또는 열린 앞쪽)으로 나감. 같은 방 안에서만 날아가므로 벽을 지나지 않음
  flyOut(v, key, pos = null) {
    v.state = 'out'; v.k = 0; v.legs = null; v.from.copy(v.root.position);
    v.to.copy(pos || this.house.winSpot(key).setY(1.7));
    v.dur = Math.max(0.8, v.from.distanceTo(v.to) / 4);
    v.outKey = key;
  }
  // 다음 구간 (문 가운데 → 문 가운데 → 목적지)
  startLeg(v) {
    const R = v.root;
    v.from.copy(R.position); v.to.copy(v.legs.shift()); v.k = 0;
    v.dur = Math.max(0.5, v.from.distanceTo(v.to) / (v.state === 'fly' ? 4 : 0.9));
    v.arc = v.state === 'fly' ? (v.legs.length || v.door ? 0.25 : 0.9) : 0;
  }
  // 메뉴 : 이 방 어른 까치 내보내기 (알과 아기는 그대로)
  adultsIn(room) {
    return [...this.views.values()].filter(v => v.b.kind === 'magpie' && !v.b.guest && v.b.stage === 'adult' && v.state !== 'carried' && v.state !== 'out' && this.house.roomOf(v.root.position) === room);
  }
  sendOut(room) {
    const list = this.adultsIn(room);
    const ex = this.house.exitSpot(room);
    list.forEach((v, i) => { this.flyOut(v, ex.key, ex.pos.clone().add(new THREE.Vector3((i % 3 - 1) * 0.3, 0, 0))); v.quiet = true; });
    return list.length;
  }
  // 메뉴 : 아기 까치 모두, 참새 모두
  viewsOf(fn) { return [...this.views.values()].filter(v => v.state !== 'carried' && v.state !== 'out' && fn(v.b)); }

  update(dt) {
    this.t += dt; this.checkT -= dt;
    const inHouse = this.ctx.inHouse();
    this.tickAge();
    if (this.checkT <= 0) {
      this.checkT = 2;
      this.grow();
      this.breed();
    }
    // 보이게 만들기
    for (const b of this.S.birds) if (!b.away && !this.views.has(b.uid)) this.buildView(b);
    for (const [id, v] of this.views) if (!this.S.birds.includes(v.b) || v.b.away) { this.house.scene.remove(v.root); this.views.delete(id); }

    const perches = this.house.perchSpots();
    const st = this.house.winState || {};
    for (const v of this.views.values()) {
      const b = v.b, m = v.model, R = v.root;
      if (b.stage === 'egg') { m.rotation.z = Math.sin(this.t * 3 + v.ph) * ((b.age || 0) > (EGG_HATCH_MIN - 1) * MIN ? 0.25 : 0.03); continue; }
      if (v.state === 'carried') { if (b.kind === 'magpie') poseMagpie(m, 'perch', this.t + v.ph); continue; }
      const canFly = b.stage === 'adult';
      // 창문은 그 방에 있는 새만 나갈 수 있음 (참새 : 창문 열림, 내 까치 : 창문과 커튼 열림이면 가끔)
      if (v.state !== 'out' && canFly) {
        const keys = this.house.winKeysIn(this.house.roomOf(R.position));
        if (b.kind === 'sparrow' || b.guest) { const k = keys.find(k => st[k] && st[k].open); if (k) this.flyOut(v, k); }
        else if (Math.random() < dt / 40) { const k = keys.find(k => st[k] && st[k].open && st[k].cur); if (k) this.flyOut(v, k); }
      }

      if (v.state === 'out') {
        v.k += dt / v.dur; const k = Math.min(1, v.k);
        R.position.lerpVectors(v.from, v.to, k); R.position.y += Math.sin(k * Math.PI) * 0.6;
        R.rotation.y = Math.atan2(v.to.x - v.from.x, v.to.z - v.from.z);
        this.flap(v, 'fly');
        if (k >= 1) {
          if (b.kind === 'sparrow' || b.guest) { if (inHouse) this.ctx.toast(b.kind === 'sparrow' ? '🐦 참새가 창문으로 날아갔어요' : '🐦 까치가 창문으로 날아갔어요'); this.remove(b); }
          else { b.away = true; b.awayAt = Date.now(); b.awayKey = v.outKey; delete b.at; this.ctx.onSave(); if (inHouse && !v.quiet) this.ctx.toast(`🐦 ${b.name || '까치'}(이)가 창밖으로 날아갔어요. 숲에서 만날 수 있어요`, 3200); }
        }
        continue;
      }
      if (v.state === 'idle') {
        v.timer -= dt;
        this.flap(v, 'perch');
        if (R.position.y > 0.05 && !canFly && b.kind === 'magpie') R.position.y = Math.max(0, R.position.y - dt * 2);
        if (v.timer <= 0) {
          v.timer = rand(2, 6);
          const H = this.house;
          let here = H.roomOf(R.position);
          if (!here) { const s = H.randomSpot(); R.position.set(s.x, 0, s.z); here = H.roomOf(R.position); } // 집 밖으로 삐져나갔으면 안으로
          let target = null, legs = [];
          if (canFly) {
            // 75%는 같은 방, 나머지는 열린 문으로 이어진 방
            const rooms = H.reachableRooms(R.position);
            const room = Math.random() < 0.75 || rooms.length < 2 ? here : pick(rooms);
            const ps = perches.filter(q => H.roomOf(q) === room);
            if (Math.random() < 0.6 && ps.length) target = pick(ps).clone();
            else { const s = H.spotIn(room); target = new THREE.Vector3(s.x, 0, s.z); }
            legs = H.birdPath(R.position, target) || [];
            if (H.roomOf(target) !== here && !legs.length) target = null; // 문이 닫혀 못 감
          } else {
            // 아기 까치 : 같은 방 바닥에서 깡충
            target = new THREE.Vector3(R.position.x + rand(-1, 1), 0, R.position.z + rand(-1, 1));
            H.collide(target, 0.2); H.keepIn(target, here);
          }
          if (target) {
            v.state = canFly ? 'fly' : 'hop';
            v.legs = [...legs, target];
            this.startLeg(v);
          }
          if (b.kind === 'sparrow' && Math.random() < 0.5) sfx.tweet(0.04);
          if (b.kind === 'magpie' && Math.random() < 0.15) sfx.magpie(0.06);
        }
      } else if (v.state === 'fly' || v.state === 'hop') {
        v.k += dt / v.dur; const k = Math.min(1, v.k);
        R.position.lerpVectors(v.from, v.to, k);
        if (v.state === 'fly') R.position.y += Math.sin(k * Math.PI) * (v.arc ?? 0.9);
        else R.position.y = Math.abs(Math.sin(k * Math.PI * Math.max(2, Math.round(v.dur * 3)))) * 0.08;
        const yaw = Math.atan2(v.to.x - v.from.x, v.to.z - v.from.z);
        R.rotation.y = angleLerp(R.rotation.y, yaw, Math.min(1, dt * 8));
        this.flap(v, v.state === 'fly' ? (k > 0.8 && !(v.legs && v.legs.length) ? 'flare' : 'fly') : 'perch');
        if (k >= 1) {
          if (v.legs && v.legs.length) this.startLeg(v);
          else { v.state = 'idle'; v.timer = rand(2, 6); v.legs = null; this.remember(v); }
        }
      }
    }
  }
  flap(v, mode) {
    if (v.b.kind === 'magpie') { poseMagpie(v.model, mode, this.t + v.ph, v.ph); return; }
    const W = v.model.userData.wings;
    W.forEach((w, i) => w.rotation.z = mode === 'perch' ? 0 : (i ? -1 : 1) * Math.sin(this.t * 35) * 1);
  }
}
