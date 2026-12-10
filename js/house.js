import * as THREE from 'three';
import { toon, outline, castAll, GFX } from './look.js';
import { mesh, mat, makeLabel, emojiSprite, clamp, rand } from './utils.js';
import { PETS, PET_HOMES, paletteHex } from './data.js';

// 넓은 집 (26.11.29) : 앞쪽 넓은 거실 + 동물 육아실, 뒤쪽 작은방 2개. 앞(+z)은 카메라 쪽이라 벽 없이 열어 둠
// 비닐하우스를 지으면 작은방 2 뒤쪽(z -7.5 ~ -15)에 유리 방이 붙음
export const ROOM = { w: 24, d: 15 }; // 본채 x : -12~12, z : -7.5~7.5
const WALL_H = 2.6, OUT_H = 4.2, GLASS_H = 3.2;
const BASE_ROOMS = [
  { id: 'living', name: '거실', x0: -12, x1: 6, z0: 0, z1: 7.5, floor: 'wood' },
  { id: 'nursery', name: '동물 육아실', x0: 6, x1: 12, z0: 0, z1: 7.5, floor: 'carpet', tile: [0xbfe8a8, 0xb2df9a] },
  { id: 'room1', name: '작은방', x0: -12, x1: 0, z0: -7.5, z1: 0, floor: 'carpet', tile: [0xffd6e7, 0xffcadf] },
  { id: 'room2', name: '작은방 2', x0: 0, x1: 12, z0: -7.5, z1: 0, floor: 'carpet', tile: [0xe6dcff, 0xdacfff] },
];
// 별장 비닐하우스 (26.11.29) : 본채와 떨어진 유리 집. 집 안 좌표에서는 본채 오른쪽 멀리(VX)에 둠 (본채와 이어진 문 없음)
export const VX = 60;
const VILLA_ROOMS = [
  { id: 'green', name: '온실', x0: VX - 9, x1: VX + 9, z0: 0, z1: 6, floor: 'soil', tile: [0xb98a5e, 0xa97a50] },
  { id: 'green2', name: '꽃방', x0: VX - 9, x1: VX, z0: -6, z1: 0, floor: 'carpet', tile: [0xdff5d0, 0xcfeebd] },
  { id: 'green3', name: '새 방', x0: VX, x1: VX + 9, z0: -6, z1: 0, floor: 'carpet', tile: [0xfff2c8, 0xffe6a8] },
];
export const GREEN_ROOM = VILLA_ROOMS[0];
// 문 : 두 방 사이 (axis 'z' : z = at 인 가로벽, 'x' : x = at 인 세로벽, c : 문 가운데, half : 문 반 폭)
const BASE_DOORS = [
  { id: 'room1', a: 'living', b: 'room1', axis: 'z', at: 0, c: -5, half: 0.8 },
  { id: 'room2', a: 'living', b: 'room2', axis: 'z', at: 0, c: 5, half: 0.8 },
  { id: 'nursery', a: 'living', b: 'nursery', axis: 'x', at: 6, c: 3.75, half: 0.85 },
];
const VILLA_DOORS = [
  { id: 'green2', a: 'green', b: 'green2', axis: 'z', at: 0, c: VX - 4.5, half: 0.85 },
  { id: 'green3', a: 'green', b: 'green3', axis: 'z', at: 0, c: VX + 4.5, half: 0.85 },
];

// 집 모양 (비닐하우스 유무에 따라)
export function layout(green) {
  const rooms = green ? [...BASE_ROOMS, ...VILLA_ROOMS] : BASE_ROOMS;
  const doors = green ? [...BASE_DOORS, ...VILLA_DOORS] : BASE_DOORS;
  const T = 0.1, walls = [];
  const hz = (z, xa, xb, h = WALL_H, glass = false) => walls.push({ x0: xa, x1: xb, z0: z - T, z1: z + T, h, glass });
  const vx = (x, za, zb, h = WALL_H, glass = false) => walls.push({ x0: x - T, x1: x + T, z0: za, z1: zb, h, glass });
  hz(0, -12, -5.8); hz(0, -4.2, 4.2); hz(0, 5.8, 12);
  vx(6, 0, 2.9); vx(6, 4.6, 7.5);
  vx(0, -7.5, 0);
  // 바깥벽 (뒤, 왼쪽, 오른쪽)
  hz(-7.5 - T, -12.2, 12.2, OUT_H);
  vx(-12 - T, -7.6, 7.5, OUT_H); vx(12 + T, -7.6, 7.5, OUT_H);
  const bounds = { x0: -11.6, x1: 11.6, z0: -7.1, z1: 7.1 };
  const blds = [{ id: 'main', b: bounds, cx: 0 }];
  if (green) {
    // 별장 : 유리벽. 안쪽 벽(z = 0)에 문 두 개, 앞(+z)은 본채처럼 열어 둠
    hz(0, VX - 9, VX - 5.35, WALL_H, true); hz(0, VX - 3.65, VX + 3.65, WALL_H, true); hz(0, VX + 5.35, VX + 9, WALL_H, true);
    vx(VX, -6, 0, WALL_H, true);
    hz(-6 - T, VX - 9.2, VX + 9.2, GLASS_H, true);
    vx(VX - 9 - T, -6.1, 6, GLASS_H, true); vx(VX + 9 + T, -6.1, 6, GLASS_H, true);
    blds.push({ id: 'villa', b: { x0: VX - 8.6, x1: VX + 8.6, z0: -5.6, z1: 5.6 }, cx: VX });
  }
  return { rooms, doors, walls, bounds, blds, green: !!green };
}
const roomIn = (rooms, x, z) => rooms.find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) || null;

// 가구 모델 (바닥이 원점, 앞쪽이 +z)
const GLASS = new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.35, depthWrite: false });

// 창밖 풍경 그림 (하늘, 언덕, 나무)
let viewTex = null;
function viewTexture() {
  if (viewTex) return viewTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 208;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 208); g.addColorStop(0, '#7cc6ff'); g.addColorStop(0.7, '#d4efff'); g.addColorStop(1, '#fff2f7');
  x.fillStyle = g; x.fillRect(0, 0, 256, 208);
  x.fillStyle = '#ffffff'; for (const [cx, cy, r] of [[50, 40, 18], [70, 36, 22], [92, 42, 16], [190, 60, 14], [206, 56, 18]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  x.fillStyle = '#9fdc7a'; x.beginPath(); x.ellipse(60, 230, 160, 90, 0, 0, 7); x.fill();
  x.fillStyle = '#86cf66'; x.beginPath(); x.ellipse(220, 236, 150, 95, 0, 0, 7); x.fill();
  for (let i = 0; i < 9; i++) {
    const tx = 12 + i * 30 + (i % 2) * 8, ty = 150 + (i % 3) * 8;
    x.fillStyle = '#8a5a3a'; x.fillRect(tx - 3, ty, 6, 22);
    x.fillStyle = i % 3 ? '#4fa85c' : '#6cc35f';
    x.beginPath(); if (i % 2) { x.moveTo(tx, ty - 40); x.lineTo(tx - 18, ty + 4); x.lineTo(tx + 18, ty + 4); } else x.arc(tx, ty - 10, 18, 0, 7); x.fill();
  }
  viewTex = new THREE.CanvasTexture(c); viewTex.colorSpace = THREE.SRGBColorSpace;
  return viewTex;
}

export function makeFurniture(id, color = 0xffb3c8, data = {}) {
  const g = new THREE.Group();
  let r = 0.6, walk = false, spot = null;
  const wood = 0xc8905a, dark = new THREE.Color(color).multiplyScalar(0.8).getHex();
  const box = (w, h, d, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), c); m.position.set(x, y, z); g.add(m); return m; };
  const cyl = (rt, rb, h, c, x, y, z, seg = 16) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c); m.position.set(x, y, z); g.add(m); return m; };
  const sph = (rad, c, x, y, z) => { const m = mesh(new THREE.SphereGeometry(rad, 12, 10), c); m.position.set(x, y, z); g.add(m); return m; };
  switch (id) {
    case 'bed':
      box(2.2, 0.45, 3.2, wood, 0, 0.22, 0);
      box(2.2, 1.3, 0.2, wood, 0, 0.65, -1.6);
      box(2.05, 0.3, 3.0, 0xffffff, 0, 0.58, 0.02);
      box(2.1, 0.12, 2.0, color, 0, 0.76, 0.5);
      { const p = mesh(new THREE.CapsuleGeometry(0.25, 0.9, 4, 8), 0xffffff); p.rotation.z = Math.PI / 2; p.position.set(0, 0.85, -1.15); g.add(p); }
      r = 1.4; break;
    case 'pond': {
      // 연못 : 오리를 풀어 둘 수 있음 (물 색은 고정, 돌 색이 꾸미기 색)
      const rim = mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.22, 28), 0xd8d0c0); rim.position.y = 0.11; g.add(rim);
      const water = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 28), 0x7fd0f5, { emissive: 0x103848 }); water.position.y = 0.2; g.add(water);
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const st = mesh(new THREE.SphereGeometry(0.2 + (k % 3) * 0.05, 8, 6), k % 2 ? color : 0xbfb8aa); st.scale.y = 0.6; st.position.set(Math.cos(a) * 1.72, 0.2, Math.sin(a) * 1.72); g.add(st); }
      for (const [x, z] of [[-0.7, 0.4], [0.6, -0.6]]) { const lp = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), 0x6cc35f); lp.position.set(x, 0.24, z); g.add(lp); }
      g.userData.water = 0.23;
      r = 1.75; break;
    }
    case 'chair':
      box(0.7, 0.1, 0.7, color, 0, 0.5, 0);
      box(0.7, 0.7, 0.1, color, 0, 0.9, -0.3);
      for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) box(0.08, 0.5, 0.08, wood, x, 0.25, z);
      r = 0.5; break;
    case 'table':
      cyl(0.9, 0.9, 0.1, color, 0, 0.78, 0, 24);
      cyl(0.1, 0.12, 0.75, wood, 0, 0.38, 0);
      cyl(0.45, 0.5, 0.06, wood, 0, 0.03, 0);
      r = 0.95; break;
    case 'sofa':
      box(2.2, 0.45, 0.95, color, 0, 0.3, 0);
      box(2.2, 0.75, 0.25, color, 0, 0.75, -0.38);
      for (const s of [-1, 1]) box(0.25, 0.6, 0.95, dark, 1.0 * s, 0.45, 0);
      for (const s of [-1, 1]) sph(0.22, 0xffffff, 0.5 * s, 0.68, -0.18).scale.set(1, 0.8, 0.5);
      r = 1.1; break;
    case 'shelf':
      box(1.6, 2.1, 0.5, wood, 0, 1.05, 0);
      for (let k = 0; k < 3; k++) {
        box(1.45, 0.06, 0.45, 0xe8c9a0, 0, 0.35 + k * 0.62, 0.03);
        for (let b = 0; b < 6; b++) box(0.16, 0.45, 0.35, [color, 0x8fd3ff, 0xffd84d, 0xc9a7ff, 0x8fdc8f][(b + k) % 5], -0.55 + b * 0.22, 0.6 + k * 0.62, 0.05);
      }
      r = 0.8; break;
    case 'plant':
      cyl(0.3, 0.22, 0.45, color, 0, 0.22, 0);
      for (let k = 0; k < 6; k++) { const a = k * 1.05; sph(0.25, 0x5fb35a, Math.cos(a) * 0.2, 0.7 + (k % 2) * 0.25, Math.sin(a) * 0.2); }
      sph(0.28, 0x6fc35f, 0, 1.05, 0);
      r = 0.4; break;
    case 'lamp': {
      cyl(0.3, 0.35, 0.06, 0x8a8a9a, 0, 0.03, 0);
      cyl(0.04, 0.04, 1.4, 0x8a8a9a, 0, 0.73, 0, 8);
      const shade = mesh(new THREE.CylinderGeometry(0.25, 0.42, 0.45, 16, 1, true), toon({ color, emissive: 0x000000, side: THREE.DoubleSide }));
      shade.position.y = 1.5; g.add(shade); g.userData.glow = shade.material;
      r = 0.35; break;
    }
    case 'rug':
      cyl(1.4, 1.4, 0.03, color, 0, 0.015, 0, 32);
      cyl(1.0, 1.0, 0.035, 0xffffff, 0, 0.017, 0, 32);
      cyl(0.6, 0.6, 0.04, color, 0, 0.02, 0, 32);
      walk = true; r = 1.4; break;
    case 'bear': {
      const br = 0xc8905a;
      sph(0.32, br, 0, 0.32, 0).scale.set(1, 1.05, 0.9);
      sph(0.24, br, 0, 0.78, 0.03);
      for (const s of [-1, 1]) { sph(0.09, br, 0.18 * s, 0.98, 0); sph(0.1, br, 0.3 * s, 0.4, 0.12); sph(0.11, br, 0.17 * s, 0.08, 0.2); }
      sph(0.09, 0xf0d2a8, 0, 0.73, 0.22);
      for (const s of [-1, 1]) sph(0.03, 0x1a1214, 0.08 * s, 0.83, 0.23);
      const bow = sph(0.07, color, 0, 0.56, 0.22); bow.scale.set(2.2, 0.8, 0.8);
      r = 0.4; break;
    }
    case 'wardrobe':
      box(1.6, 2.4, 0.7, color, 0, 1.2, 0);
      box(0.03, 2.2, 0.72, dark, 0, 1.2, 0);
      for (const s of [-1, 1]) sph(0.05, 0xffd84d, 0.12 * s, 1.25, 0.37);
      box(1.7, 0.12, 0.78, dark, 0, 2.45, 0);
      r = 0.9; break;
    case 'flower':
      cyl(0.13, 0.18, 0.5, color, 0, 0.25, 0);
      for (let k = 0; k < 5; k++) { const a = k * 1.25; sph(0.1, [0xff7aa8, 0xfff27a, 0xffffff, 0xc9a7ff, 0xff8a8a][k], Math.cos(a) * 0.12, 0.72 + (k % 2) * 0.08, Math.sin(a) * 0.12); }
      r = 0.25; break;
    case 'tv': {
      box(1.6, 0.55, 0.55, color, 0, 0.27, 0);
      box(1.5, 0.9, 0.08, 0x2a2a3a, 0, 1.05, 0);
      const scr = mesh(new THREE.PlaneGeometry(1.36, 0.76), new THREE.MeshBasicMaterial({ color: 0x8fd3ff }));
      scr.position.set(0, 1.05, 0.05); g.add(scr); g.userData.screen = scr.material;
      r = 0.8; break;
    }
    case 'piano':
      box(1.8, 1.1, 0.6, color, 0, 0.75, -0.1);
      box(1.7, 0.08, 0.35, 0xffffff, 0, 0.75, 0.3);
      for (let k = 0; k < 7; k++) box(0.08, 0.06, 0.2, 0x2a2a2a, -0.65 + k * 0.22, 0.81, 0.24);
      for (const s of [-1, 1]) box(0.1, 0.7, 0.1, dark, 0.8 * s, 0.35, 0.3);
      r = 0.9; break;
    case 'clock': {
      box(0.7, 2.1, 0.45, color, 0, 1.05, 0);
      const face = mesh(new THREE.CircleGeometry(0.26, 20), 0xffffff); face.position.set(0, 1.7, 0.23); g.add(face);
      box(0.03, 0.18, 0.02, 0x2a2a2a, 0, 1.75, 0.24);
      const pend = new THREE.Group(); pend.position.set(0, 1.35, 0.23);
      const rod = mesh(new THREE.BoxGeometry(0.03, 0.6, 0.02), 0xffd84d); rod.position.y = -0.3; pend.add(rod);
      const bob = mesh(new THREE.SphereGeometry(0.09, 10, 8), 0xffd84d); bob.position.y = -0.62; pend.add(bob);
      g.add(pend); g.userData.pend = pend;
      r = 0.45; break;
    }
    case 'cushion':
      sph(0.45, color, 0, 0.13, 0).scale.set(1, 0.3, 1);
      walk = true; r = 0.45; break;
    case 'banana': {
      // 26.12.6 원숭이 밥 : 접시 위 바나나 한 송이
      cyl(0.42, 0.34, 0.08, color, 0, 0.04, 0, 20);
      for (let k = 0; k < 5; k++) {
        const b = mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 12, Math.PI * 0.8), 0xffd84a);
        b.rotation.set(Math.PI / 2, 0, -0.6 + k * 0.3); b.position.set(-0.04 + k * 0.02, 0.13 + k * 0.012, 0.02); g.add(b);
      }
      sph(0.05, 0x6a4a2a, -0.18, 0.15, -0.05);
      g.userData.banana = true;
      r = 0.4; break;
    }
    case 'cake':
      cyl(0.45, 0.45, 0.35, 0xfff4e0, 0, 0.18, 0, 20);
      cyl(0.46, 0.46, 0.08, color, 0, 0.37, 0, 20);
      cyl(0.3, 0.3, 0.25, 0xfff4e0, 0, 0.52, 0, 20);
      cyl(0.31, 0.31, 0.06, color, 0, 0.66, 0, 20);
      for (let k = 0; k < 5; k++) { const a = k * 1.256; sph(0.05, 0xff4a6a, Math.cos(a) * 0.2, 0.72, Math.sin(a) * 0.2); }
      cyl(0.025, 0.025, 0.2, 0x8fd3ff, 0, 0.8, 0, 6);
      { const fl = mesh(new THREE.SphereGeometry(0.04, 6, 5), 0xffc84a, { emissive: 0xffa020 }); fl.position.set(0, 0.93, 0); fl.scale.y = 1.6; g.add(fl); }
      r = 0.5; break;
    // ───── 펫 집 ─────
    case 'cattower': {
      box(1.1, 0.12, 1.1, color, 0, 0.06, 0);
      for (const [x, z, h] of [[-0.35, -0.35, 1.55], [0.35, 0.3, 0.8]]) cyl(0.09, 0.09, h, 0xe8d2a8, x, h / 2, z, 10);
      cyl(0.48, 0.48, 0.1, color, 0.3, 0.85, 0.25, 20); spot = { x: 0.3, y: 0.92, z: 0.25 };
      cyl(0.45, 0.45, 0.1, color, -0.3, 1.6, -0.3, 20);
      const cube = box(0.6, 0.5, 0.6, dark, -0.15, 0.37, 0.2);
      { const hole = mesh(new THREE.CircleGeometry(0.16, 14), 0x3a2a3a); hole.position.set(-0.15, 0.36, 0.51); g.add(hole); }
      sph(0.07, 0xffd84d, 0.6, 0.72, 0.25);
      g.userData.spotTop = { x: -0.3, y: 1.67, z: -0.3 };
      r = 0.75; break;
    }
    case 'birdcage': {
      cyl(0.55, 0.6, 0.12, wood, 0, 0.06, 0, 20);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; cyl(0.015, 0.015, 1.25, color, Math.cos(a) * 0.52, 0.72, Math.sin(a) * 0.52, 4); }
      const dome = mesh(new THREE.SphereGeometry(0.53, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), color); dome.position.y = 1.33; dome.scale.y = 0.6; g.add(dome);
      sph(0.07, color, 0, 1.68, 0);
      { const perch = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), wood); perch.rotation.z = Math.PI / 2; perch.position.y = 0.62; g.add(perch); }
      cyl(0.5, 0.5, 0.04, 0xf4e6c8, 0, 0.14, 0, 20);
      spot = { x: 0, y: 0.64, z: 0 };
      r = 0.65; break;
    }
    case 'grasscage': {
      box(1.8, 0.08, 1.3, 0x6fc35f, 0, 0.04, 0);
      for (let k = 0; k < 22; k++) { const b = mesh(new THREE.ConeGeometry(0.05, 0.18, 4), 0x5fb34f); b.position.set(-0.8 + (k % 11) * 0.16, 0.16, k < 11 ? -0.5 : 0.45); g.add(b); }
      for (const z of [-0.65, 0.65]) for (let k = 0; k <= 9; k++) cyl(0.025, 0.025, 0.5, wood, -0.9 + k * 0.2, 0.3, z, 5);
      for (const x of [-0.9, 0.9]) for (let k = 0; k <= 6; k++) cyl(0.025, 0.025, 0.5, wood, x, 0.3, -0.65 + k * 0.217, 5);
      for (const z of [-0.65, 0.65]) box(1.82, 0.05, 0.05, wood, 0, 0.55, z);
      const hut = box(0.6, 0.4, 0.5, color, -0.5, 0.28, -0.25);
      { const rf = mesh(new THREE.ConeGeometry(0.48, 0.3, 4), dark); rf.rotation.y = Math.PI / 4; rf.position.set(-0.5, 0.63, -0.25); g.add(rf); }
      sph(0.08, 0xff9a3a, 0.4, 0.13, 0.2).scale.set(0.6, 0.6, 1.6);
      spot = { x: 0.25, y: 0.08, z: 0.05 }; g.userData.spot2 = { x: -0.25, y: 0.08, z: 0.3 };
      r = 1.0; break;
    }
    case 'doghouse': {
      box(1.15, 0.9, 1.1, color, 0, 0.45, 0);
      for (const s of [-1, 1]) { const rf = box(0.7, 0.08, 1.25, dark, 0.3 * s, 1.1, 0); rf.rotation.z = -0.65 * s; }
      { const hole = mesh(new THREE.CircleGeometry(0.3, 16, 0, Math.PI), 0x3a2a3a); hole.position.set(0, 0.25, 0.56); g.add(hole); const hb = mesh(new THREE.PlaneGeometry(0.6, 0.25), 0x3a2a3a); hb.position.set(0, 0.13, 0.56); g.add(hb); }
      { const bone = mesh(new THREE.CapsuleGeometry(0.03, 0.18, 4, 6), 0xffffff); bone.rotation.z = Math.PI / 2; bone.position.set(0.25, 0.75, 0.57); g.add(bone); }
      spot = { x: 0, y: 0, z: 0.9 }; g.userData.sleepSpot = { x: 0, y: 0, z: 0.1 };
      r = 0.75; break;
    }
    case 'slothtree': {
      cyl(0.35, 0.28, 0.4, color, 0, 0.2, 0);
      cyl(0.1, 0.13, 1.6, 0x9a6a44, 0, 1.1, 0, 8);
      { const br = mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 6), 0x9a6a44); br.rotation.z = Math.PI / 2; br.position.set(0.45, 1.45, 0); g.add(br); }
      for (let k = 0; k < 5; k++) { const a = k * 1.25; sph(0.3, 0x6fc35f, Math.cos(a) * 0.25, 2.0 + (k % 2) * 0.15, Math.sin(a) * 0.25); }
      spot = { x: 0.6, y: 1.05, z: 0 }; g.userData.hang = true;
      r = 0.45; break;
    }
    case 'monkeytree': {
      cyl(0.4, 0.32, 0.4, color, 0, 0.2, 0);
      cyl(0.11, 0.14, 1.8, 0x8a5a3a, 0, 1.2, 0, 8);
      for (const s2 of [-1, 1]) { const br = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), 0x8a5a3a); br.rotation.z = Math.PI / 2; br.position.set(0.4 * s2, 1.35 + (s2 > 0 ? 0.25 : 0), 0); g.add(br); }
      { const rope = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), 0xd8b078); rope.position.set(-0.75, 1.0, 0); g.add(rope); }
      for (let k = 0; k < 6; k++) { const a = k * 1.05; sph(0.32, 0x4fb34f, Math.cos(a) * 0.3, 2.2 + (k % 2) * 0.15, Math.sin(a) * 0.3); }
      for (let k = 0; k < 3; k++) { const b = mesh(new THREE.CapsuleGeometry(0.035, 0.14, 3, 6), 0xffd84a); b.position.set(0.25 + k * 0.06, 1.9, 0.2); b.rotation.z = 0.4; g.add(b); }
      spot = { x: 0.6, y: 1.3, z: 0 }; g.userData.hang = true;
      r = 0.5; break;
    }
    case 'chickbox': {
      box(0.9, 0.06, 0.7, 0xd8b078, 0, 0.03, 0);
      for (const s of [-1, 1]) { box(0.9, 0.45, 0.05, 0xd8b078, 0, 0.25, 0.33 * s); box(0.05, 0.45, 0.7, 0xd8b078, 0.43 * s, 0.25, 0); }
      for (let k = 0; k < 14; k++) { const st = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 3), 0xf2d27a); st.rotation.set(Math.random() * 3, 0, Math.random() * 3); st.position.set((Math.random() - 0.5) * 0.7, 0.1, (Math.random() - 0.5) * 0.5); g.add(st); }
      { const lbl = mesh(new THREE.BoxGeometry(0.3, 0.15, 0.01), color); lbl.position.set(0, 0.3, 0.36); g.add(lbl); }
      spot = { x: 0, y: 0.08, z: 0 };
      r = 0.55; break;
    }
    case 'sapling': {
      if (!data.grown) {
        // 새싹 : 물을 주면 자람
        cyl(0.28, 0.22, 0.35, color, 0, 0.17, 0);
        cyl(0.25, 0.25, 0.04, 0x7a5030, 0, 0.35, 0);
        cyl(0.02, 0.025, 0.25 + (data.water || 0) * 0.1, 0x5fae4c, 0, 0.45 + (data.water || 0) * 0.05, 0, 5);
        const top = 0.58 + (data.water || 0) * 0.1;
        for (const s2 of [-1, 1]) { const lf = sph(0.09 + (data.water || 0) * 0.02, 0x7fcf62, 0.08 * s2, top, 0); lf.scale.set(1.4, 0.5, 0.8); lf.rotation.z = 0.4 * s2; }
        spot = { x: 0, y: top + 0.1, z: 0 };
        r = 0.35;
      } else {
        cyl(0.4, 0.32, 0.45, color, 0, 0.22, 0);
        cyl(0.36, 0.36, 0.04, 0x7a5030, 0, 0.45, 0);
        cyl(0.08, 0.12, 1.3, 0x9a6a44, 0, 1.1, 0, 8);
        sph(0.62, 0x6fc35f, 0, 2.0, 0).scale.set(1, 0.85, 1);
        sph(0.4, 0x5fb34f, 0.35, 1.75, 0.2);
        sph(0.38, 0x7fcf62, -0.3, 1.85, -0.2);
        spot = { x: 0, y: 2.5, z: 0 };
        if (data.nest) {
          const ring = mesh(new THREE.TorusGeometry(0.26, 0.09, 8, 16), 0x8a5a3a); ring.rotation.x = Math.PI / 2; ring.position.set(0, 2.5, 0); g.add(ring);
          cyl(0.24, 0.16, 0.1, 0x7a5030, 0, 2.45, 0, 12);
          spot = { x: 0, y: 2.5, z: 0 };
        }
        r = 0.55;
      }
      break;
    }
    case 'tank': {
      // 26.12.10 5단계 : 수조 (물고기는 main에서 넣고 헤엄침). 받침 색은 고른 색
      box(1.7, 0.6, 0.8, color, 0, 0.3, 0);
      box(1.74, 0.06, 0.84, 0xffffff, 0, 0.62, 0);
      const water = mesh(new THREE.BoxGeometry(1.56, 0.86, 0.66), 0x7fd8f0, { transparent: true, opacity: 0.38, depthWrite: false }); water.position.set(0, 1.1, 0); water.userData.noOutline = true; g.add(water);
      const glass = mesh(new THREE.BoxGeometry(1.64, 0.96, 0.74), 0xe0f8ff, { transparent: true, opacity: 0.16, depthWrite: false }); glass.position.set(0, 1.13, 0); glass.userData.noOutline = true; g.add(glass);
      box(1.56, 0.08, 0.66, 0xf2e0a8, 0, 0.7, 0);
      for (const [x, h, c] of [[-0.6, 0.45, 0x4fb34f], [-0.48, 0.3, 0x6fd06f], [0.58, 0.38, 0x4fb34f]]) { const w = mesh(new THREE.CylinderGeometry(0.03, 0.05, h, 5), c); w.position.set(x, 0.74 + h / 2, -0.15); g.add(w); }
      sph(0.08, 0xff9ab0, 0.4, 0.78, 0.12); sph(0.06, 0xb8a8ff, -0.2, 0.77, 0.18);
      box(1.68, 0.05, 0.78, 0x3a4a5a, 0, 1.62, 0);
      g.userData.tankBox = { cy: 1.1, cz: 0, w: 1.5, h: 0.75, d: 0.6 };
      r = 0.95; break;
    }
    case 'storebox': {
      // 26.12.10 4차 : 보관 상자 (톡 하면 봉지 물건을 넣고 꺼냄). 뚜껑은 고른 색
      const wood = 0xb57a48;
      box(1.3, 0.7, 0.85, wood, 0, 0.35, 0);
      for (const x of [-0.45, 0, 0.45]) box(0.06, 0.72, 0.87, 0x8a5a30, x, 0.35, 0);
      box(1.36, 0.22, 0.9, color, 0, 0.8, 0);
      const lidTop = mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.36, 14, 1, false, 0, Math.PI), color); lidTop.rotation.z = Math.PI / 2; lidTop.scale.set(1, 1, 1); lidTop.position.set(0, 0.9, 0); g.add(lidTop);
      box(1.4, 0.06, 0.94, 0xffd23a, 0, 0.7, 0);
      box(0.2, 0.24, 0.06, 0xffd23a, 0, 0.66, 0.46);
      sph(0.04, 0x8a5a20, 0, 0.62, 0.5);
      r = 0.75; break;
    }
    case 'nest': {
      cyl(0.32, 0.25, 0.25, 0xc8905a, 0, 0.12, 0, 12);
      const ring = mesh(new THREE.TorusGeometry(0.36, 0.13, 8, 18), 0x9a6a44); ring.rotation.x = Math.PI / 2; ring.position.y = 0.32; g.add(ring);
      for (let k = 0; k < 10; k++) { const tw = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 3), 0x7a5030); tw.rotation.set(Math.PI / 2, 0, k * 0.63); tw.position.set(Math.cos(k * 0.63) * 0.36, 0.36, Math.sin(k * 0.63) * 0.36); g.add(tw); }
      cyl(0.3, 0.3, 0.03, 0xe8d2a8, 0, 0.27, 0, 14);
      spot = { x: 0, y: 0.3, z: 0 };
      r = 0.5; break;
    }
  }
  g.userData.spot = spot;
  g.userData.r = r; g.userData.walk = walk; g.userData.kind = id;
  return g;
}

export class House {
  constructor(profile, saveData, ctx) {
    this.ctx = ctx; // { onSave, toast }
    this.saveData = saveData;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xffeef4);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffe8d8, 1.6);
    this.dir = new THREE.DirectionalLight(0xfff4e0, 1.0); this.dir.position.set(4, 12, 8);
    if (GFX.level === 'high') { const d = this.dir; d.castShadow = true; d.shadow.mapSize.set(1024, 1024); const c = d.shadow.camera; c.left = -14; c.right = 14; c.top = 12; c.bottom = -12; c.far = 40; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.001; d.shadow.normalBias = 0.03; d.shadow.radius = 3; }
    this.lamp = new THREE.PointLight(0xffc87a, 0, 16); this.lamp.position.set(0, 3.4, 3.5);
    this.lamp2 = new THREE.PointLight(0xffc87a, 0, 16); this.lamp2.position.set(-6, 3.4, -3.8);
    this.lamp3 = new THREE.PointLight(0xffc87a, 0, 16); this.lamp3.position.set(6, 3.4, -3.8);
    this.lamp4 = new THREE.PointLight(0xffc87a, 0, 22); this.lamp4.position.set(VX, 3.4, 0);
    this.amb = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(this.hemi, this.dir, this.lamp, this.lamp2, this.lamp3, this.lamp4, this.amb);
    this.L = layout(!!(saveData.expand && saveData.expand.green));
    this.shell = new THREE.Group(); this.scene.add(this.shell);
    this.furnGroup = new THREE.Group(); this.scene.add(this.furnGroup);
    this.buildShell(profile);
    this.items = [];
    if (!saveData.furniture.some(f => f.id === 'bed')) saveData.furniture.unshift({ id: 'bed', color: 0xffb3c8, x: -9.6, z: -5.6, rot: 0 });
    if (saveData.furniture.length === 1) saveData.furniture.push({ id: 'rug', color: 0xc9a7ff, x: 0.5, z: 3.5, rot: 0 });
    saveData.furniture.forEach(f => this.addItem(f, false));
    this.bowl = { x: 9.6, z: 6.0 };
    this.bowlMesh = null;
    this.selected = null;
    this.selRing = mesh(new THREE.TorusGeometry(1, 0.05, 6, 32), 0xff7aa8, { emissive: 0xff7aa8 });
    this.selRing.rotation.x = Math.PI / 2; this.selRing.visible = false; this.scene.add(this.selRing);
    this.t = 0;
  }

  buildShell(profile) {
    this.profile = profile;
    this.shell.clear();
    const wallHex = paletteHex(profile.houseColor);
    const wallC = new THREE.Color(wallHex).lerp(new THREE.Color(0xffffff), 0.55).getHex();
    const innerC = new THREE.Color(wallHex).lerp(new THREE.Color(0xffffff), 0.75).getHex();
    const D = ROOM.d;
    // 방마다 바닥 (그림 한 장씩)
    for (const r of this.L.rooms) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), toon({ color: 0xffffff, map: floorTexture(r, w, d) }));
      fl.rotation.x = -Math.PI / 2; fl.position.set((r.x0 + r.x1) / 2, 0.002, (r.z0 + r.z1) / 2);
      fl.userData.noOutline = true; this.shell.add(fl);
    }
    const under = mesh(new THREE.BoxGeometry(ROOM.w + 0.6, 0.2, D + 0.4), 0xd8b48a); under.position.set(0, -0.1, 0); this.shell.add(under);
    if (this.L.green) { const u2 = mesh(new THREE.BoxGeometry(18.6, 0.2, 12.4), 0xd8d0c0); u2.position.set(VX, -0.1, 0); this.shell.add(u2); }
    // 벽 (카메라와 나 사이에 있으면 흐려짐)
    this.walls = [];
    for (const w of this.L.walls) {
      const m = w.glass ? new THREE.MeshBasicMaterial({ color: 0xe2fbe8, transparent: true, opacity: 0.28, depthWrite: false }) : toon({ color: w.h > WALL_H ? wallC : innerC });
      const g = mesh(new THREE.BoxGeometry(w.x1 - w.x0, w.h, w.z1 - w.z0), m);
      g.position.set((w.x0 + w.x1) / 2, w.h / 2, (w.z0 + w.z1) / 2);
      g.userData.noOutline = true;
      const cap = mesh(new THREE.BoxGeometry(w.x1 - w.x0 + 0.04, 0.08, w.z1 - w.z0 + 0.04), toon({ color: 0xffffff }));
      cap.position.set(g.position.x, w.h, g.position.z); cap.userData.noOutline = true;
      this.shell.add(g, cap);
      if (w.glass) cap.material = mat(0x9ad0a0);
      this.walls.push({ box: w, mats: w.glass ? [m] : [m, cap.material], fade: 1, base: w.glass ? 0.28 : 1 });
    }
    // 문틀과 문짝 (문짝을 톡 누르면 열리고 닫힘)
    this.doorMeshes = [];
    for (const dr of this.L.doors) {
      for (const s of [-1, 1]) {
        const pm = toon({ color: 0xffffff });
        const post = mesh(new THREE.BoxGeometry(0.26, WALL_H + 0.1, 0.26), pm);
        if (dr.axis === 'z') post.position.set(dr.c + s * dr.half, WALL_H / 2, dr.at); else post.position.set(dr.at, WALL_H / 2, dr.c + s * dr.half);
        this.shell.add(post);
        const px = post.position.x, pz = post.position.z;
        this.walls.push({ box: { x0: px - 0.13, x1: px + 0.13, z0: pz - 0.13, z1: pz + 0.13 }, mats: [pm], fade: 1, base: 1 }); // 카메라를 가리면 흐려짐
      }
      const base = new THREE.Group();
      if (dr.axis === 'z') base.position.set(dr.c - dr.half + 0.12, 0, dr.at); else { base.position.set(dr.at, 0, dr.c - dr.half + 0.12); base.rotation.y = -Math.PI / 2; }
      const pivot = new THREE.Group(); base.add(pivot);
      const wDoor = dr.half * 2 - 0.24;
      const panel = mesh(new THREE.BoxGeometry(wDoor, 2.2, 0.08), dr.id.startsWith('green') ? 0x9ad0a0 : 0xd9a066); panel.position.set(wDoor / 2, 1.1, 0); pivot.add(panel);
      const knob = mesh(new THREE.SphereGeometry(0.07, 8, 6), 0xffd84d); knob.position.set(wDoor - 0.15, 1.05, 0.07); pivot.add(knob);
      const win = mesh(new THREE.BoxGeometry(wDoor * 0.5, 0.5, 0.09), 0xfff4e0); win.position.set(wDoor / 2, 1.7, 0); pivot.add(win);
      base.traverse(o => { o.userData.door = dr.id; });
      const openRot = -1.55;
      pivot.rotation.y = this.doorOpen(dr.id) ? openRot : 0;
      this.shell.add(base);
      this.doorMeshes.push({ d: dr, hinge: pivot, openRot, root: base });
      const room = this.roomById(dr.b);
      const lb = makeLabel(room.name, '#7a5a6a', 'rgba(255,255,255,0.9)');
      lb.position.set((room.x0 + room.x1) / 2, WALL_H + 0.55, room.z0 + 0.6);
      lb.scale.multiplyScalar(0.75); this.shell.add(lb);
    }
    // 창문 : 뒤 벽(b, 작은방 2), 왼쪽 벽(l, 작은방), 오른쪽 벽(r, 작은방 2). 앞쪽 두 개(fl, fr)는 거실
    this.skyMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: viewTexture() });
    this.wins = {};
    const addWin = (key, x, z, rotY) => {
      const w = new THREE.Group(); w.position.set(x, 2.4, z); w.rotation.y = rotY;
      const frame = mesh(new THREE.BoxGeometry(1.9, 1.6, 0.1), 0xffffff); w.add(frame);
      const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), this.skyMat); view.position.z = 0.06; w.add(view);
      const sill = mesh(new THREE.BoxGeometry(2.0, 0.1, 0.35), 0xffffff); sill.position.set(0, -0.82, 0.15); w.add(sill);
      const panes = [-1, 1].map(s => {
        const hinge = new THREE.Group(); hinge.position.set(0.8 * s, 0, 0.1);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, 0.02), GLASS); glass.position.x = -0.4 * s; hinge.add(glass);
        const fr = mesh(new THREE.BoxGeometry(0.05, 1.3, 0.05), 0xffffff); fr.position.x = -0.78 * s; hinge.add(fr);
        const fr2 = mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), 0xffffff); fr2.position.set(-0.4 * s, 0, 0); hinge.add(fr2);
        w.add(hinge); return hinge;
      });
      const curs = [-1, 1].map(s => {
        const c = new THREE.Group(); c.position.set(0.5 * s, 0, 0.2);
        const m = mesh(new THREE.BoxGeometry(1.0, 1.8, 0.06), 0xffb3c8); m.position.x = 0; c.add(m);
        for (let k = -2; k <= 2; k++) { const fold = mesh(new THREE.BoxGeometry(0.06, 1.8, 0.08), 0xff9ec0); fold.position.x = k * 0.2; c.add(fold); }
        w.add(c); return c;
      });
      const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), 0xc8905a); rod.rotation.z = Math.PI / 2; rod.position.set(0, 0.95, 0.22); w.add(rod);
      w.userData.win = key;
      w.traverse(o => { o.userData.win = key; });
      this.shell.add(w);
      const inward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      this.wins[key] = { group: w, panes, curs, spot: new THREE.Vector3(x, 0, z).addScaledVector(inward, 0.6) };
    };
    addWin('b', 1.4, -D / 2 + 0.02, 0);
    addWin('l', -ROOM.w / 2 + 0.02, -3.75, Math.PI / 2);
    addWin('r', ROOM.w / 2 - 0.02, -3.75, -Math.PI / 2);
    this.fixtures = [];
    if (this.L.green) { addWin('g', VX + 4.5, -6 + 0.02, 0); addWin('g2', VX - 4.5, -6 + 0.02, 0); this.buildGreenDecor(); }
    if (this.saveData && this.saveData.windows) this.applyWindows(this.saveData.windows);
    // 액자 (작은방)
    const pic = mesh(new THREE.BoxGeometry(1.1, 0.8, 0.06), 0xffd84d); pic.position.set(-8, 2.6, -D / 2 + 0.03); this.shell.add(pic);
    const picIn = mesh(new THREE.PlaneGeometry(0.9, 0.6), 0x8fdc8f); picIn.position.set(-8, 2.6, -D / 2 + 0.07); this.shell.add(picIn);
    const sun = mesh(new THREE.CircleGeometry(0.1, 12), 0xff8a5a); sun.position.set(-7.75, 2.75, -D / 2 + 0.08); this.shell.add(sun);
    // 붙박이 (육아실)
    this.buildFixtures();
    // 현관 매트
    const mat_ = mesh(new THREE.BoxGeometry(2, 0.04, 0.9), 0xff8fb3); mat_.position.set(0, 0.02, D / 2 - 0.2); this.shell.add(mat_);
    const lb = makeLabel('현관', '#ffffff', 'rgba(255,143,179,0.9)'); lb.position.set(0, 0.5, D / 2 - 0.2); lb.scale.multiplyScalar(0.8); this.shell.add(lb);
    // 집 이름 (거실 위)
    const nm = makeLabel(`${profile.houseName}`, '#b0507a', 'rgba(255,255,255,0.92)'); nm.position.set(0, 3.7, -D / 2 + 0.2); nm.scale.multiplyScalar(1.2); this.shell.add(nm);
    this.shell.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  }

  buildGreenDecor() {
    const g = new THREE.Group(), x0 = VX - 9, x1 = VX + 9, z0 = -6, z1 = 6;
    for (let k = 0; k <= 4; k++) for (const z of [z0, z1]) { const p = mesh(new THREE.BoxGeometry(0.12, GLASS_H, 0.12), 0xffffff); p.position.set(x0 + (x1 - x0) * k / 4, GLASS_H / 2, z); g.add(p); }
    // 지붕 뼈대는 카메라를 가려서 안에서는 그리지 않음 (밖 모습에만)
    // 화분 상자 (온실 왼쪽 유리벽을 따라)
    for (let k = 0; k < 2; k++) {
      const z = 1.6 + k * 2.6, bx = x0 + 0.7;
      const box = mesh(new THREE.BoxGeometry(0.9, 0.5, 2.0), 0x9a6a44); box.position.set(bx, 0.25, z); g.add(box);
      for (let j = 0; j < 4; j++) { const lf = mesh(new THREE.SphereGeometry(0.2, 8, 6), [0x6cc35f, 0x8fdc8f, 0xff9ec3, 0xffd84d][(k + j) % 4]); lf.position.set(bx, 0.64, z - 0.7 + j * 0.45); g.add(lf); }
      this.fixtures.push({ x0: bx - 0.45, x1: bx + 0.45, z0: z - 1, z1: z + 1 });
    }
    outline(g, 0.016, 0x4a3048, 0.06);
    this.shell.add(g);
    const nm = makeLabel('🌿 별장 비닐하우스', '#ffffff', 'rgba(90,150,100,0.9)'); nm.position.set(VX, 3.9, -5.8); nm.scale.multiplyScalar(1.1); this.shell.add(nm);
    const mt = mesh(new THREE.BoxGeometry(2, 0.04, 0.9), 0x9ad0a0); mt.position.set(VX, 0.02, z1 - 0.2); this.shell.add(mt);
    const lb = makeLabel('현관', '#ffffff', 'rgba(90,150,100,0.9)'); lb.position.set(VX, 0.5, z1 - 0.2); lb.scale.multiplyScalar(0.8); this.shell.add(lb);
  }

  // 육아실 : 장난감
  buildFixtures() {
    const add = (g, box) => { outline(g, 0.018, 0x4a3048, 0.06); castAll(g, GFX.level === 'high', false); this.shell.add(g); if (box) this.fixtures.push(box); };
    // 육아실 : 장난감 공
    { const g = new THREE.Group();
      for (const [x, z, c] of [[10.5, 2.5, 0xff7aa8], [8.0, 4.8, 0x8fd3ff], [11.4, 6.8, 0xffd84d]]) { const b = mesh(new THREE.SphereGeometry(0.2, 12, 10), c); b.position.set(x, 0.2, z); g.add(b); }
      add(g, null); }
  }

  addItem(f, isNew = true) {
    const g = makeFurniture(f.id, f.color, f);
    outline(g, 0.018, 0x4a3048, 0.06); castAll(g, GFX.level === 'high', false);
    g.position.set(f.x, 0, f.z); g.rotation.y = f.rot || 0;
    g.userData.data = f;
    this.furnGroup.add(g);
    this.items.push(g);
    if (isNew) { this.saveData.furniture.push(f); this.ctx.onSave(); }
    return g;
  }
  removeItem(g) {
    if (g.userData.kind === 'bed') { this.ctx.toast('침대는 꼭 있어야 해요'); return false; }
    this.furnGroup.remove(g);
    this.items = this.items.filter(i => i !== g);
    this.saveData.furniture = this.saveData.furniture.filter(f => f !== g.userData.data);
    this.ctx.onSave();
    return true;
  }
  // 모양이 바뀌면 (작은 나무가 자람 등) 다시 만들기
  rebuild(g) {
    const d = g.userData.data;
    this.furnGroup.remove(g);
    this.items = this.items.filter(i => i !== g);
    return this.addItem(d, false);
  }
  recolor(g, color) {
    const d = g.userData.data;
    d.color = color;
    this.furnGroup.remove(g);
    this.items = this.items.filter(i => i !== g);
    return this.addItem(d, false);
  }
  select(g) {
    this.selected = g;
    this.selRing.visible = !!g;
    if (g) { const r = g.userData.r + 0.15; this.selRing.scale.set(r, r, 1); }
  }
  // 반려동물 밥그릇 (여러 마리 몫)
  setPets(pets) {
    if (this.bowlMesh) this.scene.remove(this.bowlMesh);
    this.bowlMesh = null;
    if (!pets.length) return;
    const first = pets[0];
    const def = PETS.find(p => p.id === first.type);
    const g = new THREE.Group();
    const b = mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.25, 20), 0xff8fb3); b.position.y = 0.12; g.add(b);
    const inner = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 20), 0xffffff); inner.position.y = 0.25; g.add(inner);
    const food = new THREE.Group();
    const foodC = pets.map(p => ({ dog: 0xa0663e, cat: 0x8fb8d8, chick: 0xf2d27a, rabbit: 0xff9a3a, parrot: 0x6a5a4a, redpanda: 0x7fcf62, sloth: 0x5fb35a, monkey: 0xffd84a }[p.type]));
    for (let k = 0; k < 12; k++) { const a = k * 0.52, rr = (k % 3) * 0.1 + 0.05; const f = mesh(new THREE.SphereGeometry(0.08, 6, 5), foodC[k % foodC.length]); f.position.set(Math.cos(a) * rr, 0.3 + (k % 2) * 0.04, Math.sin(a) * rr); food.add(f); }
    g.add(food); this.foodMesh = food;
    const icon = emojiSprite(pets.length > 1 ? '🍽️' : def.food, 0.5); icon.position.y = 0.9; g.add(icon); this.bowlIcon = icon;
    g.position.set(this.bowl.x, 0, this.bowl.z);
    g.userData.kind = 'bowl';
    outline(g, 0.018, 0x4a3048, 0.06);
    this.scene.add(g); this.bowlMesh = g;
    this.refreshBowl();
  }
  get bowlFull() { return (this.saveData.bowl || 0) > 0; }
  refreshBowl() {
    if (!this.foodMesh) return;
    this.foodMesh.visible = this.bowlFull;
    this.bowlIcon.visible = !this.bowlFull;
  }
  fillBowl(n) { this.saveData.bowl = n; this.refreshBowl(); this.ctx.onSave(); }
  eat() { this.saveData.bowl = Math.max(0, (this.saveData.bowl || 0) - 1); this.refreshBowl(); this.ctx.onSave(); }

  // 펫 집 찾기 (가구 kind)
  findItem(kind) { return this.items.find(i => i.userData.kind === kind); }
  itemByUid(id) { return this.items.find(i => i.userData.data.uid === id); }
  // 가구 안 자리 → 방 좌표
  spotOf(item, key = 'spot') {
    const s = item.userData[key] || item.userData.spot;
    if (!s) return null;
    return new THREE.Vector3(s.x, s.y, s.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), item.rotation.y).add(item.position);
  }
  // 새가 앉을 곳 (가구 꼭대기, 창틀)
  perchSpots() {
    const out = [];
    const box = new THREE.Box3();
    for (const it of this.items) {
      if (it.userData.walk) continue;
      box.setFromObject(it);
      out.push(new THREE.Vector3(it.position.x, box.max.y, it.position.z));
    }
    for (const w of Object.values(this.wins)) out.push(w.spot.clone().setY(1.62));
    return out;
  }

  // 창문 상태 반영
  applyWindows(state) { this.winState = state; }
  animWindows(dt) {
    const st = this.winState; if (!st) return;
    const k = Math.min(1, dt * 6);
    for (const [key, w] of Object.entries(this.wins)) {
      const s = st[key];
      w.panes.forEach((p, i) => { const goal = s.open ? (i ? -1 : 1) * -1.55 : 0; p.rotation.y += (goal - p.rotation.y) * k; });
      w.curs.forEach((c, i) => {
        const sx = i ? 1 : -1;
        const gx = s.cur ? 1.08 * sx : 0.45 * sx, gs = s.cur ? 0.28 : 1;
        c.position.x += (gx - c.position.x) * k; c.scale.x += (gs - c.scale.x) * k;
      });
    }
  }
  anyOpen(needCurtain) {
    const st = this.winState; if (!st) return null;
    for (const [k, s] of Object.entries(st)) if (s.open && (!needCurtain || s.cur)) return k;
    return null;
  }
  // 앞 창문(fl, fr)은 방에서 보이지 않으므로 문 쪽 자리
  winSpot(key) { return this.wins[key] ? this.wins[key].spot.clone() : new THREE.Vector3(key === 'fl' ? -2.5 : 2.5, 0, ROOM.d / 2 - 0.9); }

  roomAt(x, z) { return roomIn(this.L.rooms, x, z); }
  roomById(id) { return this.L.rooms.find(r => r.id === id); }
  roomOf(p) { return this.roomAt(p.x, p.z); }
  get bounds() { return this.L.bounds; }
  // 어느 건물 안인지 (본채 / 별장)
  bldAt(p) { return (this.L.blds.length > 1 && p.x > VX / 2) ? this.L.blds[1] : this.L.blds[0]; }
  boundsAt(p) { return this.bldAt(p).b; }
  inVilla(p) { return this.bldAt(p).id === 'villa'; }
  zMax(room) { return Math.min(room.z1, this.boundsAt({ x: room.x0 + 0.1 }).z1); }
  doorOpen(id) { const d = this.saveData.doors || {}; return d[id] !== false; }
  // 문 닫힘 상자 (닫힌 문은 벽처럼 막음)
  doorBox(d) { return d.axis === 'z' ? { x0: d.c - d.half, x1: d.c + d.half, z0: d.at - 0.12, z1: d.at + 0.12 } : { x0: d.at - 0.12, x1: d.at + 0.12, z0: d.c - d.half, z1: d.c + d.half }; }
  toggleDoor(id) {
    if (!this.saveData.doors) this.saveData.doors = {};
    const open = !this.doorOpen(id);
    this.saveData.doors[id] = open;
    this.ctx.onSave();
    return open;
  }
  // 비닐하우스 짓기 → 집 모양 다시 만들기
  setGreen(on) {
    if (!this.saveData.expand) this.saveData.expand = {};
    this.saveData.expand.green = !!on;
    this.L = layout(!!on);
    this.buildShell(this.profile);
    this.ctx.onSave();
  }

  freeSpot(near) {
    const r = (near && this.roomAt(near.x, near.z)) || this.roomById('living');
    for (let k = 0; k < 40; k++) {
      const x = rand(r.x0 + 1, r.x1 - 1), z = rand(r.z0 + 1, this.zMax(r) - 1);
      if (this.items.every(i => i.userData.walk || Math.hypot(i.position.x - x, i.position.z - z) > i.userData.r + 0.8) && !this.inFixture(x, z, 0.6)) return { x, z };
    }
    return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
  }
  // 갈 수 있는 방 중 빈 곳 (from을 주면 70%는 같은 방)
  randomSpot(from) {
    let r = from && Math.random() < 0.7 ? this.roomOf(from) : null;
    if (!r) {
      const can = from ? this.L.rooms.filter(x => this.path(this.roomOf(from), x)) : this.L.rooms;
      r = can.length ? can[Math.floor(Math.random() * can.length)] : this.L.rooms[0];
    }
    return this.spotIn(r);
  }
  // 새가 갈 수 있는 방 (열린 문으로 이어진 방)
  reachableRooms(p) { const r = this.roomOf(p); return r ? this.L.rooms.filter(x => this.path(r, x)) : []; }
  // 새가 날아갈 길 : 열린 문 가운데를 차례로 지남 (벽은 못 지나감). 못 가면 null
  birdPath(from, to) {
    const ra = this.roomOf(from), rb = this.roomOf(to);
    if (!ra || !rb) return null;
    const p = this.path(ra, rb);
    if (!p) return null;
    // 문과 문 사이에는 지나가는 방 가운데를 거침 (같은 벽 줄의 두 문을 곧장 날면 벽을 지나가므로)
    const out = []; let cur = ra;
    p.forEach((d, i) => {
      if (i > 0) out.push(new THREE.Vector3((cur.x0 + cur.x1) / 2, 1.25, (cur.z0 + Math.min(cur.z1, this.zMax(cur))) / 2));
      // 문 앞 → 문 뒤 (벽 두께를 비스듬히 스치지 않게 문을 똑바로 지나감)
      const side = d.axis === 'z' ? Math.sign((cur.z0 + cur.z1) / 2 - d.at) : Math.sign((cur.x0 + cur.x1) / 2 - d.at);
      for (const k of [side, -side]) out.push(d.axis === 'z' ? new THREE.Vector3(d.c, 1.25, d.at + k * 0.6) : new THREE.Vector3(d.at + k * 0.6, 1.25, d.c));
      cur = this.roomById(d.a === cur.id ? d.b : d.a);
    });
    return out;
  }
  // 방 안에 머물게 (벽에서 조금 띄움)
  keepIn(p, room, m = 0.35) {
    if (!room) return p;
    p.x = clamp(p.x, room.x0 + m, room.x1 - m); p.z = clamp(p.z, room.z0 + m, this.zMax(room) - m);
    return p;
  }
  // 이 방에 있는 창문 (앞 창문 fl, fr은 거실)
  winKeysIn(room) {
    if (!room) return [];
    return ['fl', 'fr', 'l', 'r', 'b', 'g', 'g2'].filter(k => (!k.startsWith('g') || this.L.green) && this.roomOf(this.winSpot(k)) === room);
  }
  // 새가 방에서 밖으로 나가는 자리 : 창문, 창문이 없으면 열린 앞쪽
  exitSpot(room) {
    const k = this.winKeysIn(room)[0];
    if (k) return { key: k, pos: this.winSpot(k).setY(1.7) };
    return { key: this.inVilla({ x: room.x0 + 0.1 }) ? 'g' : 'fl', pos: new THREE.Vector3((room.x0 + room.x1) / 2, 1.7, this.zMax(room) + 0.2) };
  }
  spotIn(r) {
    for (let k = 0; k < 20; k++) {
      const x = rand(r.x0 + 0.7, r.x1 - 0.7), z = rand(r.z0 + 0.7, this.zMax(r) - 0.6);
      if (!this.inFixture(x, z, 0.4)) return { x, z };
    }
    return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
  }
  inFixture(x, z, m = 0) { return (this.fixtures || []).some(b => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m); }
  bedItem() { return this.items.find(i => i.userData.kind === 'bed'); }

  // 방 사이 길 (열린 문만). 다음에 지나갈 문 목록
  path(ra, rb) {
    if (!ra || !rb) return null;
    if (ra === rb) return [];
    const prev = new Map([[ra.id, null]]), q = [ra.id];
    while (q.length) {
      const cur = q.shift();
      for (const d of this.L.doors) {
        if (!this.doorOpen(d.id)) continue;
        const nx = d.a === cur ? d.b : d.b === cur ? d.a : null;
        if (!nx || prev.has(nx)) continue;
        prev.set(nx, { from: cur, door: d }); q.push(nx);
      }
    }
    if (!prev.has(rb.id)) return null;
    const out = []; let k = rb.id;
    while (prev.get(k)) { out.unshift(prev.get(k).door); k = prev.get(k).from; }
    return out;
  }
  // 다른 방으로 갈 때 거쳐 갈 문 앞 자리. 문이 닫혀 못 가면 { blocked }
  route(from, tx, tz) {
    const rf = this.roomOf(from), rt = this.roomAt(tx, tz);
    if (!rf || !rt || rf === rt) return null;
    const p = this.path(rf, rt);
    if (!p) return { blocked: true, x: from.x, z: from.z };
    const dr = p[0];
    const ctr = (rf.x0 + rf.x1) / 2, ctz = (rf.z0 + rf.z1) / 2;
    const side = dr.axis === 'z' ? Math.sign(ctz - dr.at) : Math.sign(ctr - dr.at); // 지금 방 쪽
    const pt = s => dr.axis === 'z' ? { x: dr.c, z: dr.at + s * 0.9 } : { x: dr.at + s * 0.9, z: dr.c };
    const along = dr.axis === 'z' ? from.x - dr.c : from.z - dr.c;
    const across = dr.axis === 'z' ? from.z - dr.at : from.x - dr.at;
    const inDoor = Math.abs(along) < dr.half - 0.2 && Math.abs(across) < 1.1;
    return inDoor ? pt(-side * 1.3) : pt(side);
  }
  clampItem(p) { const b = this.boundsAt(p); p.x = clamp(p.x, b.x0 + 0.4, b.x1 - 0.4); p.z = clamp(p.z, b.z0 + 0.4, b.z1 - 0.6); return p; }

  // 방 안 충돌 (가구, 밥그릇, 벽, 닫힌 문, 붙박이)
  collide(pos, rad, skip = null) {
    for (const it of this.items) {
      if (it.userData.walk || it === skip) continue;
      const dx = pos.x - it.position.x, dz = pos.z - it.position.z;
      const rr = it.userData.r * 0.85 + rad, d = Math.hypot(dx, dz);
      if (d < rr && d > 1e-5) { pos.x = it.position.x + dx / d * rr; pos.z = it.position.z + dz / d * rr; }
    }
    if (this.bowlMesh) {
      const dx = pos.x - this.bowl.x, dz = pos.z - this.bowl.z, d = Math.hypot(dx, dz), rr = 0.45 + rad;
      if (d < rr && d > 1e-5) { pos.x = this.bowl.x + dx / d * rr; pos.z = this.bowl.z + dz / d * rr; }
    }
    for (const b of this.L.walls) pushOut(pos, rad, b);
    for (const d of this.L.doors) if (!this.doorOpen(d.id)) pushOut(pos, rad, this.doorBox(d));
    for (const b of this.fixtures || []) pushOut(pos, rad, b);
    const bd = this.bldAt(pos), B = bd.b;
    pos.x = clamp(pos.x, B.x0, B.x1);
    pos.z = clamp(pos.z, B.z0, Math.abs(pos.x - bd.cx) < 1.6 ? B.z1 + 0.3 : B.z1);
  }
  get env() { return { height: () => 0, collide: (p, r, a, b, skip) => this.collide(p, r, skip), route: (f, x, z) => this.route(f, x, z) }; }

  // 카메라와 나 사이를 가리는 벽은 흐리게
  fadeWalls(cam, target, dt) {
    const k = Math.min(1, dt * 8);
    for (const w of this.walls || []) {
      const b = w.box;
      const hit = segBox(cam.x, cam.z, target.x, target.z, b.x0 - 0.3, b.x1 + 0.3, b.z0 - 0.3, b.z1 + 0.3);
      const goal = hit ? 0.18 : 1;
      if (Math.abs(goal - w.fade) < 0.005) continue;
      w.fade += (goal - w.fade) * k;
      for (const m of w.mats) { m.opacity = w.fade * (w.base || 1); const tr = w.fade < 0.98 || w.base < 1; if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; } }
    }
    // 문짝 열고 닫히는 움직임
    for (const dm of this.doorMeshes || []) {
      const goal = this.doorOpen(dm.d.id) ? dm.openRot : 0;
      dm.hinge.rotation.y += (goal - dm.hinge.rotation.y) * k;
    }
  }

  update(dt, night, weather) {
    this.t += dt;
    this.animWindows(dt);
    if (weather) this.skyMat.color.setScalar(1 - weather.cloud * 0.35);
    if (night > 0.5) this.skyMat.color.setHex(0x2a3060); else if (!weather) this.skyMat.color.setHex(0xffffff);
    this.lamp.intensity = this.lamp2.intensity = this.lamp3.intensity = this.lamp4.intensity = night > 0.5 ? 22 : 0;
    this.hemi.intensity = night > 0.5 ? 0.6 : 1.2;
    this.dir.intensity = night > 0.5 ? 0.3 : 1.0;
    this.amb.intensity = night > 0.5 ? 0.35 : 0.7;
    this.scene.background.setHex(night > 0.5 ? 0x3a3050 : 0xffeef4);
    for (const it of this.items) {
      if (it.userData.glow) it.userData.glow.emissive.setHex(night > 0.5 ? 0xffc87a : 0x000000);
      if (it.userData.pend) it.userData.pend.rotation.z = Math.sin(this.t * 3) * 0.3;
      if (it.userData.screen) it.userData.screen.color.setHSL((this.t * 0.05) % 1, 0.6, 0.7);
    }
    if (this.selected) { this.selRing.position.set(this.selected.position.x, 0.05, this.selected.position.z); }
    if (this.bowlIcon) this.bowlIcon.position.y = 0.9 + Math.sin(this.t * 3) * 0.06;
  }
}

// 원(pos, rad)을 상자 밖으로 밀어냄
function pushOut(pos, rad, b) {
  const cx = clamp(pos.x, b.x0, b.x1), cz = clamp(pos.z, b.z0, b.z1);
  const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
  if (d >= rad) return;
  if (d > 1e-5) { pos.x = cx + dx / d * rad; pos.z = cz + dz / d * rad; return; }
  const l = pos.x - b.x0, r = b.x1 - pos.x, t = pos.z - b.z0, bt = b.z1 - pos.z, m = Math.min(l, r, t, bt);
  if (m === l) pos.x = b.x0 - rad; else if (m === r) pos.x = b.x1 + rad; else if (m === t) pos.z = b.z0 - rad; else pos.z = b.z1 + rad;
}
// 선분이 상자와 만나는지 (2D)
function segBox(ax, az, bx, bz, x0, x1, z0, z1) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t0 <= t1;
}
// 바닥 그림 (나무, 타일, 카펫)
const floorCache = new Map();
const cssHex = h => '#' + h.toString(16).padStart(6, '0');
function floorTexture(r, w, d) {
  if (floorCache.has(r.id)) return floorCache.get(r.id);
  const px = 32, c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(d * px);
  const x = c.getContext('2d');
  if (r.floor === 'wood') {
    const n = Math.round(d * 1.6);
    for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? '#e8c49a' : '#dfb98c'; x.fillRect(0, i * c.height / n, c.width, c.height / n); }
    x.strokeStyle = 'rgba(150,100,60,0.25)'; x.lineWidth = 2;
    for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(0, i * c.height / n); x.lineTo(c.width, i * c.height / n); x.stroke(); }
  } else if (r.floor === 'tile') {
    const s = px * 0.75;
    for (let i = 0; i * s < c.width; i++) for (let j = 0; j * s < c.height; j++) { x.fillStyle = cssHex(r.tile[(i + j) % 2]); x.fillRect(i * s, j * s, s, s); }
    x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 2;
    for (let i = 0; i * s < c.width; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, c.height); x.stroke(); }
    for (let j = 0; j * s < c.height; j++) { x.beginPath(); x.moveTo(0, j * s); x.lineTo(c.width, j * s); x.stroke(); }
  } else {
    x.fillStyle = cssHex(r.tile[0]); x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = cssHex(r.tile[1]);
    for (let i = 0; i < c.width; i += 14) for (let j = ((i / 14) % 2) * 7; j < c.height; j += 14) { x.beginPath(); x.arc(i, j, 2.2, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  floorCache.set(r.id, t);
  return t;
}

// 예전 작은 집(12×10) 가구를 넓은 집으로 옮기기 (한 번만)
export function migrateHouse(S) {
  if (S.houseV >= 2) return false;
  const petHomes = new Set(PET_HOMES.map(h => h.id));
  let ph = 0;
  for (const f of S.furniture) {
    if (f.id === 'bed') { f.x = -9.6; f.z = -5.6; f.rot = 0; continue; }
    if (petHomes.has(f.id)) { f.x = 7.4 + (ph % 3) * 1.8; f.z = 1.6 + Math.floor(ph / 3) * 2.2; ph++; continue; }
    f.x = clamp(f.x, -5.2, 5.2); f.z = clamp(1.2 + (f.z + 5) * 0.52, 0.9, 6.2);
  }
  S.houseV = 2;
  return true;
}
// 붙어 있던 비닐하우스(x 0~12, z -15~-7.5) → 별장 온실(VX-9~VX+9, z 0~6)로 (26.11.29)
export function migrateVilla(S) {
  if (S.houseV >= 4) return false;
  const inOld = (x, z) => z < -7.5 && x > -0.5 && x < 12.5;
  const mv = (x, z) => [clamp(VX - 9 + x * 1.5, VX - 8, VX + 8), clamp((z + 15) * 0.8, 0.8, 5.4)];
  for (const f of S.furniture || []) if (inOld(f.x, f.z)) [f.x, f.z] = mv(f.x, f.z);
  for (const b of S.birds || []) if (b.at && inOld(b.at[0], b.at[2])) { const [x, z] = mv(b.at[0], b.at[2]); b.at = [x, b.at[1], z]; }
  for (const p of S.pets || []) if (p.at && inOld(p.at[0], p.at[1])) p.at = mv(p.at[0], p.at[1]);
  if (S.doors) delete S.doors.green;
  S.houseV = 4;
  return true;
}
// 화장실, 주방을 없앤 집 (26.11.29) : 새로 생긴 가운데 벽(x = 0, 뒤쪽)에 걸친 가구만 옆으로
export function migrateHouse3(S) {
  if (S.houseV >= 3) return false;
  for (const f of S.furniture) if (f.z < 0 && f.z > -7.5 && Math.abs(f.x) < 1.3) f.x = f.x < 0 ? -1.6 : 1.6;
  if (S.doors) { delete S.doors.bath; delete S.doors.kitchen; }
  S.houseV = 3;
  return true;
}
