import * as THREE from 'three';
import { mesh } from './utils.js';

// 26.12.10 따님 4차 5단계 : 바다 낚시로 잡는 물고기, 집 🐠 수조에서 키우기
// 잡은 물고기는 🛍️ 봉지('fish:종류')에 들어가고, 집 수조를 톡 하면 수조로 옮김 (S.tank : 종류 목록)
export const FISH = {
  mackerel: { name: '고등어', emo: '🐟', w: 30, c: 0x5f86b8, belly: 0xe8eef4 },
  clown: { name: '흰동가리', emo: '🐠', w: 22, c: 0xff8a30, belly: 0xff8a30, bands: 0xffffff },
  tang: { name: '블루탱', emo: '💙', w: 20, c: 0x2f6fe0, belly: 0x2f6fe0, tail: 0xffd23a },
  puffer: { name: '복어', emo: '🐡', w: 15, c: 0xf2d060, belly: 0xfff6d8, round: true },
  rainbow: { name: '무지개 물고기', emo: '🌈', w: 9, c: 0xff7ac8, belly: 0xb8f0ff, shine: true },
  gold: { name: '황금 물고기', emo: '✨', w: 4, c: 0xffcf3a, belly: 0xfff0a0, shine: true },
};
export const TANK_MAX = 8; // 수조 하나에 들어가는 물고기

export function pickFish(r = Math.random) {
  const all = Object.entries(FISH), sum = all.reduce((a, [, f]) => a + f.w, 0);
  let x = r() * sum;
  for (const [k, f] of all) { x -= f.w; if (x <= 0) return k; }
  return 'mackerel';
}

// 물고기 모양 (앞쪽 +z, 길이 약 0.6)
export function makeFishMesh(type) {
  const f = FISH[type] || FISH.mackerel;
  const g = new THREE.Group();
  const glow = f.shine ? { emissive: new THREE.Color(f.c).multiplyScalar(0.35).getHex() } : undefined;
  const body = mesh(new THREE.SphereGeometry(0.2, 14, 10), f.c, glow);
  body.scale.set(0.55, f.round ? 1.05 : 0.8, f.round ? 1.1 : 1.45); g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.17, 12, 8), f.belly); belly.scale.set(0.5, 0.55, f.round ? 1 : 1.3); belly.position.y = -0.06; g.add(belly);
  if (f.bands) for (const z of [0.12, -0.08]) { const b = mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 14), f.bands); b.scale.set(0.95, 1.3, 1); b.position.z = z; g.add(b); }
  if (type === 'mackerel') for (let k = 0; k < 4; k++) { const s = mesh(new THREE.BoxGeometry(0.02, 0.07, 0.03), 0x2a3a5a); s.position.set(0, 0.1, 0.15 - k * 0.1); s.rotation.x = 0.4; g.add(s); }
  if (f.round) for (let k = 0; k < 10; k++) { const a = k * 0.63; const sp = mesh(new THREE.ConeGeometry(0.02, 0.07, 4), 0xd8a830); sp.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.2, 0.05); sp.lookAt(Math.cos(a) * 2, Math.sin(a) * 2, 0.05); sp.rotateX(Math.PI / 2); g.add(sp); }
  if (type === 'rainbow') for (const [z, c] of [[0.1, 0xffe14d], [0, 0x8fe08a], [-0.1, 0x8fb8ff]]) { const s = mesh(new THREE.BoxGeometry(0.115, 0.05, 0.05), c, { emissive: new THREE.Color(c).multiplyScalar(0.3).getHex() }); s.position.set(0, 0.05, z); g.add(s); }
  const tail = new THREE.Group(); tail.position.z = f.round ? -0.2 : -0.27;
  const tf = mesh(new THREE.ConeGeometry(0.13, 0.2, 4), f.tail || f.c); tf.rotation.x = -Math.PI / 2; tf.scale.x = 0.25; tf.position.z = -0.07; tail.add(tf); g.add(tail);
  const fin = mesh(new THREE.ConeGeometry(0.06, 0.12, 4), f.tail || f.c); fin.position.set(0, f.round ? 0.2 : 0.16, -0.02); fin.scale.z = 0.3; g.add(fin);
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.035, 8, 6), 0xffffff); e.position.set(0.1 * s, 0.04, f.round ? 0.16 : 0.2); g.add(e);
    const pu = mesh(new THREE.SphereGeometry(0.02, 6, 5), 0x1a1214); pu.position.set(0.12 * s, 0.04, f.round ? 0.18 : 0.22); g.add(pu);
  }
  g.userData.tail = tail;
  return g;
}

// 집 수조들에 물고기 나눠 넣기 (수조마다 최대 TANK_MAX)
export function syncTanks(tanks, list) {
  const key = list.join(',') + '|' + tanks.map(t => t.userData.data && t.userData.data.uid).join(',');
  tanks.forEach((t, ti) => {
    const box = t.userData.tankBox; if (!box) return;
    const want = list.filter((_, i) => i % tanks.length === ti).slice(0, TANK_MAX);
    if (t.userData.fishKey === key && t.userData.fishG) return;
    if (t.userData.fishG) t.remove(t.userData.fishG);
    const fg = new THREE.Group(); t.add(fg); t.userData.fishG = fg; t.userData.fishKey = key;
    want.forEach((type, i) => {
      const m = makeFishMesh(type); m.scale.setScalar(0.5);
      m.userData.sw = { ph: i * 1.7 + ti, sp: 0.6 + (i % 3) * 0.15, y: box.cy - box.h * 0.3 + (i % 4) * box.h * 0.2 };
      fg.add(m);
    });
  });
}
// 수조 안에서 빙글빙글 헤엄
export function updateTanks(tanks, t) {
  for (const tk of tanks) {
    const box = tk.userData.tankBox, fg = tk.userData.fishG; if (!box || !fg) continue;
    for (const m of fg.children) {
      const s = m.userData.sw, a = t * s.sp + s.ph;
      m.position.set(Math.sin(a) * box.w * 0.38, s.y + Math.sin(a * 1.7) * 0.05, box.cz + Math.cos(a) * box.d * 0.32);
      m.rotation.y = a + Math.PI / 2; // 도는 방향을 바라봄
      if (m.userData.tail) m.userData.tail.rotation.y = Math.sin(t * 10 + s.ph) * 0.5;
    }
  }
}
