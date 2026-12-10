import * as THREE from 'three';
import { mesh } from './utils.js';

// 탈것 모델 (앞쪽이 +z)
export function makeVehicle(id) {
  if (id === 'boat') return makeBoat();
  const g = new THREE.Group();
  g.userData.spin = [];
  if (id === 'bike') {
    const pink = 0xff7aa8;
    for (const z of [-0.6, 0.6]) {
      const w = new THREE.Group(); w.position.set(0, 0.42, z);
      const tire = mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 20), 0x3a3a3a); tire.rotation.y = Math.PI / 2;
      const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), 0xdddddd); hub.rotation.z = Math.PI / 2;
      for (let k = 0; k < 3; k++) { const sp = mesh(new THREE.BoxGeometry(0.02, 0.68, 0.02), 0xdddddd); sp.rotation.x = k * Math.PI / 3; w.add(sp); }
      w.add(tire, hub); g.add(w); g.userData.spin.push(w);
    }
    const bar = (len, x, y, z, rx) => { const b = mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), pink); b.position.set(x, y, z); b.rotation.x = rx; g.add(b); };
    bar(1.1, 0, 0.75, 0, Math.PI / 2);
    bar(0.6, 0, 0.6, -0.35, 0.6);
    bar(0.6, 0, 0.62, 0.45, -0.4);
    bar(0.5, 0, 0.95, 0.55, 0);
    const handle = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), 0x555555); handle.rotation.z = Math.PI / 2; handle.position.set(0, 1.2, 0.55); g.add(handle);
    const seat = mesh(new THREE.BoxGeometry(0.25, 0.08, 0.38), 0x5a3a2a); seat.position.set(0, 0.95, -0.3); g.add(seat);
    const basket = mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.25, 10, 1, true), 0xd9a066, { side: THREE.DoubleSide }); basket.position.set(0, 1.05, 0.78); g.add(basket);
    g.userData.seatY = 0.55; g.userData.seatZ = -0.25;
  } else if (id === 'skate') {
    const board = mesh(new THREE.CapsuleGeometry(0.22, 0.8, 4, 10), 0x8fd3ff); board.rotation.x = Math.PI / 2; board.scale.set(1, 1, 0.25); board.position.y = 0.16; g.add(board);
    const star = mesh(new THREE.CircleGeometry(0.12, 5), 0xffd84d); star.rotation.x = -Math.PI / 2; star.position.y = 0.21; g.add(star);
    for (const z of [-0.38, 0.38]) for (const x of [-0.15, 0.15]) {
      const wh = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), 0xff7aa8); wh.rotation.z = Math.PI / 2; wh.position.set(x, 0.07, z); g.add(wh);
    }
    g.userData.seatY = 0.2; g.userData.seatZ = 0;
  } else if (id === 'plane') {
    const body = mesh(new THREE.CapsuleGeometry(0.55, 1.8, 6, 14), 0xffd84d); body.rotation.x = Math.PI / 2; body.position.y = 0.9; g.add(body);
    const nose = mesh(new THREE.SphereGeometry(0.3, 12, 10), 0xff6b6b); nose.position.set(0, 0.9, 1.45); g.add(nose);
    const wing = mesh(new THREE.BoxGeometry(4.2, 0.12, 0.9), 0x8fd3ff); wing.position.set(0, 0.75, 0.2); g.add(wing);
    for (const s of [-1, 1]) { const tip = mesh(new THREE.SphereGeometry(0.2, 8, 6), 0xff6b6b); tip.position.set(2.1 * s, 0.75, 0.2); g.add(tip); }
    const tail = mesh(new THREE.BoxGeometry(1.5, 0.08, 0.5), 0x8fd3ff); tail.position.set(0, 1.0, -1.25); g.add(tail);
    const fin = mesh(new THREE.BoxGeometry(0.08, 0.7, 0.55), 0xff6b6b); fin.position.set(0, 1.35, -1.25); g.add(fin);
    const prop = new THREE.Group(); prop.position.set(0, 0.9, 1.65);
    const blade = mesh(new THREE.BoxGeometry(1.4, 0.14, 0.04), 0x6a5060); prop.add(blade);
    const blade2 = blade.clone(); blade2.rotation.z = Math.PI / 2; prop.add(blade2);
    g.add(prop); g.userData.prop = prop;
    const window_ = mesh(new THREE.SphereGeometry(0.42, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xbfe8ff, { transparent: true, opacity: 0.55 });
    window_.position.set(0, 1.35, 0.35); window_.scale.set(1, 0.7, 1.3); g.add(window_);
    for (const s of [-1, 1]) { const wl = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), 0x3a3a3a); wl.rotation.z = Math.PI / 2; wl.position.set(0.6 * s, 0.18, 0.4); g.add(wl); }
    g.userData.seatY = 0.75; g.userData.seatZ = -0.15;
  } else if (id === 'car') {
    // 26.12.10 따님 4차 3단계 : 뚜껑 없는 동글동글 자동차. 뒷자리에 산책 중인 동물 4마리까지 (CAR_SEATS)
    const body = 0xff8a7a, trim = 0xffffff;
    const base = mesh(new THREE.BoxGeometry(1.9, 0.5, 3.3), body); base.position.y = 0.6; g.add(base);
    for (const z of [1.62, -1.62]) { const end = mesh(new THREE.CapsuleGeometry(0.25, 1.4, 4, 10), body); end.rotation.z = Math.PI / 2; end.position.set(0, 0.6, z); g.add(end); }
    const hood = mesh(new THREE.BoxGeometry(1.8, 0.25, 0.9), body); hood.position.set(0, 0.95, 1.2); g.add(hood);
    for (const s of [-1, 1]) { const side = mesh(new THREE.BoxGeometry(0.14, 0.38, 2.4), body); side.position.set(0.88 * s, 1.0, -0.35); g.add(side); }
    const back = mesh(new THREE.BoxGeometry(1.9, 0.38, 0.14), body); back.position.set(0, 1.0, -1.6); g.add(back);
    const stripe = mesh(new THREE.BoxGeometry(1.94, 0.08, 3.34), trim); stripe.position.y = 0.72; g.add(stripe);
    const glass = mesh(new THREE.BoxGeometry(1.6, 0.5, 0.06), 0xbfe8ff, { transparent: true, opacity: 0.5 }); glass.position.set(0, 1.32, 0.72); glass.rotation.x = -0.25; g.add(glass);
    const seat1 = mesh(new THREE.BoxGeometry(0.7, 0.25, 0.5), 0x8fd3ff); seat1.position.set(0, 0.95, 0.2); g.add(seat1);
    const seatB = mesh(new THREE.BoxGeometry(0.7, 0.5, 0.12), 0x8fd3ff); seatB.position.set(0, 1.15, -0.05); g.add(seatB);
    const bench = mesh(new THREE.BoxGeometry(1.6, 0.12, 1.3), 0xffe0a8); bench.position.set(0, 0.88, -0.85); g.add(bench);
    const wheel = mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), 0x3a3a3a); wheel.position.set(0, 1.3, 0.62); wheel.rotation.x = -0.6; g.add(wheel);
    for (const s of [-1, 1]) {
      const hl = mesh(new THREE.SphereGeometry(0.16, 10, 8), 0xfff6c0, { emissive: 0x8a7a30 }); hl.position.set(0.6 * s, 0.75, 1.86); g.add(hl);
      const tl = mesh(new THREE.SphereGeometry(0.12, 8, 6), 0xff3a3a, { emissive: 0x6a1010 }); tl.position.set(0.6 * s, 0.75, -1.86); g.add(tl);
      for (const z of [-1.05, 1.05]) {
        const w = new THREE.Group(); w.position.set(0.92 * s, 0.38, z);
        const tire = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 16), 0x3a3a3a); tire.rotation.z = Math.PI / 2; w.add(tire);
        const hub = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 10), 0xffffff); hub.rotation.z = Math.PI / 2; w.add(hub);
        g.add(w); g.userData.spin.push(w);
      }
    }
    g.userData.seatY = 0.6; g.userData.seatZ = 0.2;
  }
  return g;
}
// 26.12.10 5단계 : 작은 나무배 (돛 하나). 바다 위에서만 다님, 산책 중인 동물 4마리까지 (BOAT_SEATS)
export function makeBoat() {
  const g = new THREE.Group(); g.userData.spin = [];
  const wood = 0xc4925f, dark = 0x8a6240;
  const hull = mesh(new THREE.BoxGeometry(1.7, 0.55, 3.4), 0x3a8fd0); hull.position.y = 0.28; g.add(hull);
  const bow = mesh(new THREE.ConeGeometry(0.85, 1.2, 4), 0x3a8fd0); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.45); bow.position.set(0, 0.28, 2.3); g.add(bow);
  const rim = mesh(new THREE.BoxGeometry(1.8, 0.1, 3.5), 0xffffff); rim.position.y = 0.58; g.add(rim);
  const floor = mesh(new THREE.BoxGeometry(1.5, 0.06, 3.2), wood); floor.position.y = 0.5; g.add(floor);
  for (const z of [0.9, -0.2, -1.2]) { const b = mesh(new THREE.BoxGeometry(1.5, 0.08, 0.35), dark); b.position.set(0, 0.62, z); g.add(b); }
  const mast = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), 0xf2efe6); mast.position.set(0, 2.1, 1.2); g.add(mast);
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 2.6); s.lineTo(-1.5, 0); s.lineTo(0, 0);
  const sail = mesh(new THREE.ShapeGeometry(s), 0xfff4e0, { side: THREE.DoubleSide }); sail.rotation.y = Math.PI / 2; sail.position.set(0, 0.85, 1.15); g.add(sail);
  const flag = mesh(new THREE.BoxGeometry(0.03, 0.25, 0.4), 0xff5a7a); flag.position.set(0, 3.55, 1.0); g.add(flag);
  const rod = mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.6, 5), dark); rod.position.set(0.7, 1.0, 0.2); rod.rotation.x = 0.9; g.add(rod);
  g.userData.seatY = 0.4; g.userData.seatZ = 0.0;
  return g;
}
export const BOAT_SEATS = [[-0.4, 0.55, -0.9], [0.4, 0.55, -0.9], [-0.4, 0.55, -1.4], [0.4, 0.55, -1.4]];
// 자동차 뒷자리 (자동차 기준 위치 : 옆 x, 높이 y, 앞뒤 z)
export const CAR_SEATS = [[-0.42, 0.94, -0.55], [0.42, 0.94, -0.55], [-0.42, 0.94, -1.2], [0.42, 0.94, -1.2]];

export function animateVehicle(v, id, speed, dt) {
  if (id === 'bike') v.userData.spin.forEach(w => w.rotation.x += speed * dt / 0.36);
  if (id === 'car') v.userData.spin.forEach(w => w.rotation.x += speed * dt / 0.38);
  if (id === 'plane' && v.userData.prop) v.userData.prop.rotation.z += dt * (8 + speed * 2);
}
