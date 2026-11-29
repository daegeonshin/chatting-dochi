import * as THREE from 'three';
import { makePetModel } from './pets.js';
import { makeLabel, rand, angleLerp } from './utils.js';
import { cleanName } from './chatfilter.js';
import { PETS } from './data.js';
import { WORLD_R, VILLAGE, MEADOW, POND, SLOTS, VILLAS, HOUSE_W, HOUSE_D, VILLA_W, VILLA_D } from './world.js';

// 친구와 함께 (26.11.29) : 우리 집 모습 보내기와 받기, 놀러 간 친구 집 동물, 지도

const r1 = v => Math.round(v * 10) / 10;
const word = s => cleanName(String(s || '')).replace(/[,;#|]/g, '').slice(0, 8);
const num = (v, a = -200, b = 200) => { const x = +v; return isFinite(x) ? Math.max(a, Math.min(b, x)) : 0; };

// 우리 집 모습 (가구, 펫, 새, 닫힌 문, 별장, 마당) → 짧은 글자
export function packHome(S) {
  const f = (S.furniture || []).slice(0, 120).map(x => [x.id, (x.color >>> 0).toString(36), r1(x.x), r1(x.z), r1(x.rot || 0), (x.grown ? 1 : 0) + (x.nest ? 2 : 0), x.water || 0].join(',')).join(';');
  const p = (S.pets || []).slice(0, 12).map(x => [x.type, x.color, word(x.name), r1((x.at || [0, 0])[0]), r1((x.at || [0, 0])[1])].join(',')).join(';');
  const b = (S.birds || []).filter(x => !x.away).slice(0, 40).map(x => [x.kind === 'sparrow' ? 's' : 'm', x.color, x.stage[0], word(x.name), r1((x.at || [0, 0, 0])[0]), r1((x.at || [0, 0, 0])[2])].join(',')).join(';');
  const d = Object.entries(S.doors || {}).filter(([, v]) => v === false).map(([k]) => k).join(',');
  return { f: f.slice(0, 6000), p: p.slice(0, 600), b: b.slice(0, 2500), d: d.slice(0, 80), g: !!(S.expand && S.expand.green), y: !!(S.expand && S.expand.yard) };
}
// 받은 글자 → 집을 그릴 수 있는 모양 (모르는 값은 버림)
const FURN_OK = /^[a-z]{2,12}$/;
export function parseHome(h) {
  if (!h || typeof h.f !== 'string') return null;
  const rows = s => (typeof s === 'string' && s ? s.split(';') : []).map(r => r.split(','));
  const furniture = rows(h.f).filter(r => FURN_OK.test(r[0])).map((r, i) => ({ uid: 'v' + i, id: r[0], color: parseInt(r[1], 36) || 0xffb3c8, x: num(r[2], -12, 80), z: num(r[3], -16, 8), rot: num(r[4], -7, 7), grown: (+r[5] & 1) > 0, nest: (+r[5] & 2) > 0, water: num(r[6], 0, 9) }));
  const pets = rows(h.p).filter(r => PETS.some(d => d.id === r[0])).map(r => ({ type: r[0], color: String(r[1]).slice(0, 10), name: word(r[2]), x: num(r[3], -12, 80), z: num(r[4], -16, 8) }));
  const birds = rows(h.b).map((r, i) => ({ uid: 'vb' + i, kind: r[0] === 's' ? 'sparrow' : 'magpie', color: /^[a-z]{2,10}$/.test(r[1]) ? r[1] : 'black', stage: { e: 'egg', b: 'baby', a: 'adult' }[r[2]] || 'adult', name: word(r[3]), at: [num(r[4], -12, 80), 0, num(r[5], -16, 8)], placedAt: Date.now(), bornAt: Date.now(), guest: true }));
  const doors = {}; String(h.d || '').split(',').filter(k => /^[a-z0-9]{1,10}$/.test(k)).forEach(k => { doors[k] = false; });
  return { furniture, pets, birds, doors, green: !!h.g, yard: !!h.y };
}

// 놀러 간 친구 집의 펫 : 보기만 (같은 방 안에서 어슬렁)
export class VisitPets {
  constructor(house, list) {
    this.house = house;
    this.list = list.map(d => {
      const m = makePetModel(d.type, d.color);
      const room = house.roomAt(d.x, d.z) || house.roomById('living');
      const s = house.roomAt(d.x, d.z) ? { x: d.x, z: d.z } : house.spotIn(room);
      m.position.set(s.x, 0, s.z);
      if (d.name) { const lb = makeLabel(d.name, '#ffffff', 'rgba(200,120,150,0.85)'); lb.position.y = 1.4; lb.scale.multiplyScalar(0.6); m.add(lb); }
      house.scene.add(m);
      return { m, room, tgt: m.position.clone(), timer: rand(1, 4), yaw: 0 };
    });
  }
  roots() { return this.list.map(p => p.m); }
  update(dt) {
    for (const p of this.list) {
      p.timer -= dt;
      if (p.timer <= 0) { p.timer = rand(2, 6); const s = this.house.spotIn(p.room); p.tgt.set(s.x, 0, s.z); }
      const dx = p.tgt.x - p.m.position.x, dz = p.tgt.z - p.m.position.z, d = Math.hypot(dx, dz);
      const moving = d > 0.1;
      if (moving) { const sp = Math.min(d, dt * 1.6); p.m.position.x += dx / d * sp; p.m.position.z += dz / d * sp; p.yaw = angleLerp(p.yaw, Math.atan2(dx, dz), dt * 6); this.house.collide(p.m.position, 0.3); }
      p.m.rotation.y = p.yaw;
      const legs = p.m.userData.parts && p.m.userData.parts.legs;
      if (legs) legs.forEach((l, i) => l.rotation.x = moving ? Math.sin(performance.now() / 90 + i * Math.PI) * 0.6 : 0);
    }
  }
}

// 지도 : 숲 전체를 위에서 본 그림, 나와 친구 자리
export function drawMap(cv, info) {
  const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
  const R = 84, sc = Math.min(W, H) / 2 / R, cx = W / 2, cy = H / 2; // 마을, 꽃밭, 연못이 다 보이게 확대
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * sc, 0, 7); ctx.clip();
  const X = x => cx + x * sc, Z = z => cy + z * sc;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#8ed46b'; ctx.fillRect(0, 0, W, H);
  // 숲 (가장자리 무늬)
  ctx.fillStyle = 'rgba(63,143,79,0.35)';
  for (let i = 0; i < 90; i++) { const a = i * 2.39, d = 40 + (i * 37) % 70; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x - MEADOW.x, z - MEADOW.z) < MEADOW.r + 3 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 4 || Math.hypot(x, z) < VILLAGE.r + 3) continue; ctx.beginPath(); ctx.arc(X(x), Z(z), 7, 0, 7); ctx.fill(); }
  // 길
  ctx.strokeStyle = '#e8d4a0'; ctx.lineWidth = 4 * sc + 2; ctx.lineCap = 'round';
  for (const z2 of [MEADOW, POND]) { ctx.beginPath(); ctx.moveTo(X(0), Z(0)); ctx.lineTo(X(z2.x), Z(z2.z)); ctx.stroke(); }
  ctx.fillStyle = '#b2e27c'; ctx.beginPath(); ctx.arc(X(MEADOW.x), Z(MEADOW.z), MEADOW.r * sc, 0, 7); ctx.fill();
  ctx.fillStyle = '#7fd0f5'; ctx.beginPath(); ctx.arc(X(POND.x), Z(POND.z), POND.r * sc, 0, 7); ctx.fill();
  ctx.fillStyle = '#f0dcae'; ctx.beginPath(); ctx.arc(X(0), Z(0), 10 * sc, 0, 7); ctx.fill();
  ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#4a6a3a';
  ctx.fillText('꽃밭', X(MEADOW.x), Z(MEADOW.z)); ctx.fillText('연못', X(POND.x), Z(POND.z)); ctx.fillText('광장', X(0), Z(0) + 4);
  // 집과 별장
  for (const hs of info.houses) {
    const [hx, hz] = SLOTS[hs.slot] || SLOTS[0];
    ctx.fillStyle = hs.mine ? '#ff8fb3' : '#ffffff'; ctx.strokeStyle = '#7a5a6a'; ctx.lineWidth = 1.5;
    ctx.fillRect(X(hx - HOUSE_W / 2), Z(hz - HOUSE_D / 2), HOUSE_W * sc, HOUSE_D * sc); ctx.strokeRect(X(hx - HOUSE_W / 2), Z(hz - HOUSE_D / 2), HOUSE_W * sc, HOUSE_D * sc);
    ctx.fillStyle = '#5a4050'; ctx.font = 'bold 18px sans-serif'; ctx.fillText((hs.mine ? '🏠 ' : '') + hs.name, X(hx), Z(hz - HOUSE_D / 2) - 3);
    if (hs.villa) { const [vx, vz] = VILLAS[hs.slot] || VILLAS[0]; ctx.fillStyle = '#d8f5e0'; ctx.fillRect(X(vx - VILLA_W / 2), Z(vz - VILLA_D / 2), VILLA_W * sc, VILLA_D * sc); ctx.strokeRect(X(vx - VILLA_W / 2), Z(vz - VILLA_D / 2), VILLA_W * sc, VILLA_D * sc); ctx.fillText('🌿', X(vx), Z(vz) + 7); }
  }
  // 사람 : 친구는 초록, 나는 분홍 + 바라보는 쪽 화살표
  const dot = (x, z, color, name, yaw) => {
    const px = X(x), pz = Z(z);
    if (yaw !== undefined) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(px + Math.sin(yaw) * 22, pz + Math.cos(yaw) * 22); ctx.lineTo(px + Math.sin(yaw + 2.4) * 12, pz + Math.cos(yaw + 2.4) * 12); ctx.lineTo(px + Math.sin(yaw - 2.4) * 12, pz + Math.cos(yaw - 2.4) * 12); ctx.fill(); }
    ctx.fillStyle = color; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px, pz, 11, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 22px sans-serif'; ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.strokeText(name, px, pz - 17); ctx.fillStyle = '#3a2a3a'; ctx.fillText(name, px, pz - 17);
  };
  for (const f of info.friends) dot(f.x, f.z, '#3aa35a', f.name + (f.inHouse ? ' 🏠' : ''));
  dot(info.me.x, info.me.z, '#ff5a8a', '나', info.me.yaw);
  ctx.restore();
  ctx.strokeStyle = '#5a9a48'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R * sc - 3, 0, 7); ctx.stroke();
}
