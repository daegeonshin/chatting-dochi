import * as THREE from 'three';
import { mesh } from './utils.js';
import { ORES } from './cave.js';
import { makeBerryMesh, BERRY_NAMES } from './berries.js';
import { makeDandelionMesh } from './dandelions.js';
import { FISH, makeFishMesh } from './fish.js';

// 26.12.10 따님 4차 4단계 : 🛍️ 봉지(늘 들고 다님)와 🗃️ 보관 상자(집 가구). 모으는 재미 (쓰임은 없음, 따님 결정)
// 물건 이름 : 'shell' 조개, 'dandelion' 민들레, 'berry:색' 열매, 'ore:종류' 광석
const BERRY_EMO = { green: '🟢', blue: '🔵', white: '⚪', yellow: '🟡', pink: '🩷', purple: '🟣', red: '🔴' };

export function itemInfo(key) {
  if (key === 'shell') return { name: '조개', emo: '🐚' };
  if (key === 'dandelion') return { name: '민들레', emo: '🌼' };
  const [k, v] = key.split(':');
  if (k === 'berry') return { name: `${BERRY_NAMES[v] || ''} 열매`, emo: BERRY_EMO[v] || '🫐' };
  if (k === 'ore' && ORES[v]) return { name: ORES[v].name, emo: ORES[v].emo };
  if (k === 'fish' && FISH[v]) return { name: FISH[v].name, emo: FISH[v].emo };
  return { name: key, emo: '❔' };
}
// 보기 좋은 순서 : 조개, 민들레, 열매, 광석
const ORDER = k => k === 'shell' ? 0 : k === 'dandelion' ? 1 : k.startsWith('berry') ? 2 : k.startsWith('fish') ? 3 : 4;
export function listItems(store) {
  return Object.entries(store || {}).filter(([, n]) => n > 0).sort((a, b) => ORDER(a[0]) - ORDER(b[0]) || a[0].localeCompare(b[0]));
}
export const countAll = store => Object.values(store || {}).reduce((a, n) => a + (n > 0 ? n : 0), 0);
export function addTo(store, key, n = 1) { store[key] = (store[key] || 0) + n; return store[key]; }
export function takeFrom(store, key, n = 1) { if (!(store[key] >= n)) return false; store[key] -= n; if (store[key] <= 0) delete store[key]; return true; }

// 예전 저장 옮기기 : 조개 숫자(S.shells)와 광석(S.ores)을 봉지로
export function migrateBag(S) {
  if (!S.bag) S.bag = {};
  if (!S.box) S.box = {};
  if (S.shells > 0) { addTo(S.bag, 'shell', S.shells); S.shells = 0; }
  if (S.ores) { for (const [k, n] of Object.entries(S.ores)) if (n > 0) addTo(S.bag, 'ore:' + k, n); S.ores = {}; }
}

// 손에 드는 모양
export function makeShellMesh(color = 0xfff0e0) {
  const g = new THREE.Group();
  const sh = mesh(new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), color); sh.scale.set(1.2, 0.6, 1); g.add(sh);
  for (let k = -2; k <= 2; k++) { const r = mesh(new THREE.BoxGeometry(0.02, 0.02, 0.34), 0xe8c8b0); r.position.set(k * 0.07, 0.1 - Math.abs(k) * 0.02, 0); r.rotation.y = k * 0.25; g.add(r); }
  return g;
}
export function makeOreMesh(kind) {
  const o = ORES[kind] || ORES.coal;
  const g = new THREE.Group();
  const gem = mesh(new THREE.OctahedronGeometry(0.16, 0), o.hex, { emissive: kind === 'coal' ? 0x101018 : new THREE.Color(o.hex).multiplyScalar(0.5).getHex() });
  gem.scale.y = 1.4; g.add(gem);
  return g;
}
// 봉지에서 꺼내 손에 들 것 : { kind, obj, data }
export function carryFor(key) {
  if (key === 'dandelion') return { kind: 'dandelion', obj: makeDandelionMesh() };
  const [k, v] = key.split(':');
  if (k === 'berry') return { kind: 'berry', obj: makeBerryMesh(v), data: { color: v } };
  if (key === 'shell') return { kind: 'item', obj: makeShellMesh(), data: { key } };
  if (k === 'fish') { const m = makeFishMesh(v); m.scale.setScalar(0.8); return { kind: 'item', obj: m, data: { key } }; }
  return { kind: 'item', obj: makeOreMesh(v), data: { key } };
}
// 손에 든 것의 봉지 이름 (봉지에 못 넣는 것이면 null)
export function keyOfCarry(c) {
  if (!c) return null;
  if (c.kind === 'item') return c.data.key;
  if (c.kind === 'dandelion') return 'dandelion';
  if (c.kind === 'berry' && c.data && c.data.color) return 'berry:' + c.data.color;
  return null;
}
