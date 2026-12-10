import * as THREE from 'three';
const G_SLOT = { v: 0 }; // 내 집 번호 (G보다 먼저 정해짐)
import { HAIR_STYLES, HAIR_COLORS, EYE_COLORS, COLORS7, PALETTE, OUTFITS, HOUSE_STYLES, paletteHex, PETS, VEHICLES, FURNITURE, FURN_COLORS } from './data.js';
import { load, save } from './save.js';
import { Avatar } from './avatar.js';
import { World, height, HOUSE_POS, setHouseSlot, HOUSE_W, HOUSE_D } from './world.js';
import { Net, normCode, validCode, MAX_SLOTS } from './net.js';
import { Friends, packMe } from './friends.js';
import { cleanChat } from './chatfilter.js';
import { saveNow } from './save.js';
import { makeLabel } from './utils.js';
import { Player } from './player.js';
import { Input, onPress } from './input.js';
import { DayNight } from './daynight.js';
import { House, migrateHouse, migrateHouse3, migrateVilla, ROOM, VX } from './house.js';
import { HomeDucks } from './ducks.js';
import { POND } from './world.js';
import { Pet, makePetModel } from './pets.js';
import { Weather, WEATHERS } from './weather.js';
import { HomeBirds } from './homebirds.js';
import { makeEgg } from './wildlife.js';
import { PET_HOMES, homeFor } from './data.js';
import { uid } from './save.js';
import { BerryTrees, makeBerryMesh, BERRY_NAMES } from './berries.js';
import { Dandelions, makeDandelionMesh } from './dandelions.js';
import { SeaTown, SEA, isSea, SEA_WY, BOAT_Y, boatCollide, boatStart, landNear, atBoatDock } from './seaside.js';
import { FISH, pickFish, TANK_MAX, syncTanks, updateTanks } from './fish.js';
import { Cave, ORES, CAVE_START, CAVE_ROOF } from './cave.js';
import { Road, ROAD_START } from './road.js';
import { itemInfo, listItems, countAll, addTo, takeFrom, migrateBag, makeShellMesh, carryFor, keyOfCarry } from './bag.js';
import { Baseball, MINI_GAMES } from './minigames.js';
import { SAPLING_WATER, MAGPIE_COLORS } from './data.js';
import { Wildlife } from './wildlife.js';
import { Floaters, clamp, lerp, angleLerp, rand } from './utils.js';
import { sfx, unlockAudio } from './audio.js';
import { toon, outline, makeSkyDome, GFX, setGfx } from './look.js';
import { $, toast, openPanel, closePanel, prompt, transition, el, hexCss } from './ui.js';
import { packHome, parseHome, VisitPets, drawMap } from './social.js';
import { unpackStyle } from './data.js';
import { SLOTS } from './world.js';

const S = load();
migrateHouse(S); migrateHouse3(S); migrateVilla(S); migrateBag(S); // 26.12.10 조개, 광석 숫자는 🛍️ 봉지로
if (!Array.isArray(S.tank)) S.tank = []; // 26.12.10 수조 물고기 // 넓은 집으로 이사, 화장실과 주방 없앰, 비닐하우스는 별장으로 (예전 가구 자리 옮김)
if (S.room) setHouseSlot(S.room.slot); // 친구 방에서는 내 집이 방에서 맡은 자리에 있음
G_SLOT.v = S.room ? S.room.slot : 0;
const persist = () => {
  if (G.dn) S.clock = G.dn.serialize();
  if (G.pets) for (const p of G.pets) if (p.mode === 'home' && p.sub !== 'carried') p.data.at = [+p.pos.x.toFixed(2), +p.pos.z.toFixed(2)];
  save(S);
};

// 렌더러
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = GFX.level === 'high';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (G.mode === 'customize') setPreviewOffset();
}
addEventListener('resize', resize);

const input = new Input(canvas);
const G = { mySlot: G_SLOT.v, mode: 'customize', camYaw: Math.PI, camPitch: 0.42, houseYaw: 0, housePitch: 0.22, t: 0, deco: false, drag: null, pet: null, petWalking: false, built: false };

// ───────── 캐릭터 꾸미기 ─────────
const draft = S.profile ? { ...S.profile } : { name: '', houseName: '', houseColor: 'sky', houseStyle: 'basic', hair: 'twin', hairColor: 'brown', eye: 'darkbrown', cloth: 'lilac', outfit: 'dress' };
const preview = { scene: new THREE.Scene(), avatar: null, yaw: 0.3, house: null };
preview.scene.background = new THREE.Color(0xffd6e7);
preview.scene.add(new THREE.HemisphereLight(0xffffff, 0xffc8dc, 1.4));
{ const d = new THREE.DirectionalLight(0xffffff, 1.2); d.position.set(2, 5, 4); preview.scene.add(d); }
{
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.3, 40), toon({ color: 0xffffff }));
  floor.position.y = -0.15; preview.scene.add(floor);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), toon({ color: [0xff9ec3, 0xffe27a, 0x9fd8ff, 0xc9a7ff][i % 4] }));
    b.position.set(Math.cos(a) * 2.1, 0.05, Math.sin(a) * 2.1); preview.scene.add(b);
  }
}
function rebuildPreview() {
  if (preview.avatar) preview.scene.remove(preview.avatar.root);
  preview.avatar = new Avatar(draft);
  preview.scene.add(preview.avatar.root);
  if (preview.house) preview.scene.remove(preview.house);
  const tmp = { windowMat: null, houseLabel: null };
  preview.house = World.prototype.makeHouse.call(tmp, draft.houseColor, draft.houseName || '', draft.houseStyle);
  preview.house.scale.setScalar(0.2);
  preview.house.position.set(1.7, 0, -1.8);
  preview.house.rotation.y = -0.5;
  preview.scene.add(preview.house);
}
function setPreviewOffset() {
  const panelW = Math.min(430, innerWidth * 0.52);
  camera.setViewOffset(innerWidth, innerHeight, panelW / 2, 0, innerWidth, innerHeight);
}
function swatches(box, list, key) {
  box.innerHTML = '';
  for (const c of list) {
    const b = el('button', 'sw' + (draft[key] === c.id ? ' on' : ''));
    b.style.background = hexCss(c.hex);
    b.title = c.name;
    b.onclick = () => { draft[key] = c.id; sfx.click(); buildCustomize(); rebuildPreview(); };
    box.appendChild(b);
  }
}
function chips(box, list, key, def) {
  box.innerHTML = '';
  for (const h of list) {
    const b = el('button', 'chip' + ((draft[key] || def) === h.id ? ' on' : ''), h.name);
    b.onclick = () => { draft[key] = h.id; sfx.click(); buildCustomize(); rebuildPreview(); };
    box.appendChild(b);
  }
}
function buildCustomize() {
  swatches($('sw-house'), PALETTE, 'houseColor');
  swatches($('sw-hair'), HAIR_COLORS, 'hairColor');
  swatches($('sw-eye'), EYE_COLORS, 'eye');
  swatches($('sw-cloth'), PALETTE, 'cloth');
  chips($('ch-hair'), HAIR_STYLES, 'hair', 'twin');
  chips($('ch-outfit'), OUTFITS, 'outfit', 'dress');
  chips($('ch-house'), HOUSE_STYLES, 'houseStyle', 'basic');
  $('btn-start').disabled = !(draft.name.trim() && draft.houseName.trim());
  $('btn-start').textContent = G.built ? '다 꾸몄어요' : '시작하기';
}
$('in-name').value = draft.name; $('in-house').value = draft.houseName;
$('in-name').addEventListener('input', e => { draft.name = e.target.value; buildCustomize(); });
let houseNameTimer;
$('in-house').addEventListener('input', e => { draft.houseName = e.target.value; buildCustomize(); clearTimeout(houseNameTimer); houseNameTimer = setTimeout(rebuildPreview, 400); });
buildCustomize(); rebuildPreview();

$('btn-start').addEventListener('click', async () => {
  unlockAudio(); sfx.happy();
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* 지원 안 함 */ }
  try { await screen.orientation.lock('landscape'); } catch { /* 지원 안 함 */ }
  draft.name = draft.name.trim(); draft.houseName = draft.houseName.trim();
  S.profile = { ...draft };
  persist();
  camera.clearViewOffset();
  $('customize').classList.add('hidden');
  if (!G.built) startGame();
  else { applyProfile(); setMode(G.prevMode || 'forest'); $('hud').classList.remove('hidden'); }
});

// ───────── 게임 시작 ─────────
function startGame() {
  G.built = true;
  G.forest = new THREE.Scene();
  G.world = new World(G.forest, S.profile);
  G.world.setWindows(S.windows);
  G.berries = new BerryTrees(G.world, S);
  G.dand = new Dandelions(G.world, S);
  // 26.11.29 E : 숲 동쪽 산고개 너머 바닷가 마을 (걸어서, 비행기로 넘어감)
  G.sea = new SeaTown(G.forest, S);
  G.place = 'forest';
  // 26.12.10 따님 4차 2단계 : 바닷가 서쪽 절벽 동굴 (들어가면 따로 있는 공간)
  G.cave = new Cave(S);
  // 26.12.10 따님 4차 3단계 : 숲 마을과 바닷가 마을 사이 도로 (인도, 가로등)
  G.road = new Road(G.forest, height);
  const rs = makeLabel('🚗 바닷가 마을 가는 길 ➡️', '#ffffff', 'rgba(70,90,130,0.9)'); rs.position.set(ROAD_START.x + 2, height(ROAD_START.x, ROAD_START.z) + 3.4, ROAD_START.z - 4); rs.scale.multiplyScalar(1.5); G.forest.add(rs);
  const sign = makeLabel('🏖️ 바닷가 마을 ➡️ (산고개 너머)', '#2a6ab0', 'rgba(255,255,255,0.92)');
  sign.position.set(100, height(100, -14) + 3, -14); sign.scale.multiplyScalar(1.8);
  G.world.group.add(sign);
  G.weather = new Weather(G.forest);
  G.weather.onChange = k => { const w = WEATHERS[k]; toast(`${w.icon} 날씨가 바뀌었어요 : ${w.name}`); };
  G.dn = new DayNight(G.forest, G.world, S.clock);
  G.dn.weather = G.weather;
  G.dn.onChange = phase => {
    persist();
    if (S.room && G.net && amHost()) G.net.setWorld(G.dn.clock);
    if (phase === 'day' && G.groupSleep) setTimeout(wakeUp, 300);
    if (phase === 'night') toast('밤이 되었어요 🌙 새와 오리는 집으로 갔어요. 침대에서 자요', 4000);
    else { toast('아침이 밝았어요 ☀️', 3000); sfx.morning(); }
  };
  G.wild = new Wildlife(G.forest, G.world, {
    isNight: () => G.dn.isNight, nightLevel: () => G.dn.night, weather: G.weather,
    house: { anyOpen: () => G.house.anyOpen(), doorPos: new THREE.Vector3(HOUSE_POS.x, 0, HOUSE_POS.z), windowWorld },
    onBirdEnter: () => {}, // 26.11.29 창문으로는 새가 들어오지 않음
    onYardChange: n => { S.yardSparrows = n; persist(); },
    others: () => forestFriends(),
    sendEv: ev => { if (G.net) G.net.wildEvent(ev); },
    // 26.11.29 B : 내보낸 내 까치의 숲 둥지 (저장)
    onMineNests: (why, n) => {
      S.freeNests = G.wild.mineNests(); persist();
      if (why === 'built') toast(`🪺 ${n.name}(이)가 숲에 둥지를 틀었어요!`, 3500);
      else if (why === 'eggs' && G.mode === 'forest') toast(`🥚 ${n.name}의 숲 둥지에 알이 생겼어요`, 3200);
    },
  });
  G.wild.restoreNests(S.freeNests);
  G.avatar = new Avatar(S.profile);
  G.player = new Player(G.avatar);
  G.floatF = new Floaters(G.forest);
  G.house = new House(S.profile, S, { onSave: persist, toast });
  G.house.applyWindows(S.windows);
  G.floatH = new Floaters(G.house.scene);
  G.birds = new HomeBirds(G.house, S, { toast, onSave: persist, inHouse: () => G.mode === 'house', raining: () => G.weather.raining });
  G.player.pos.set(HOUSE_POS.x, 0, HOUSE_POS.z + HOUSE_D / 2 + 3);
  G.player.yaw = 0; G.camYaw = 0.5;
  camTarget.set(G.player.pos.x, 1.3, G.player.pos.z);
  G.forest.add(G.player.root);
  G.pets = [];
  S.pets.forEach(d => createPet(d));
  G.pets.filter(p => p.data.walking).forEach(p => startWalk(p, true)); // 산책 중에 껐으면 다시 산책
  G.house.setPets(S.pets);
  G.ducks = new HomeDucks(G.house, S);
  if (!S.expand) S.expand = {};
  if (!S.freeBirds) S.freeBirds = [];
  if (!S.windows.g) S.windows.g = { open: false, cur: true };
  if (!S.windows.g2) S.windows.g2 = { open: false, cur: true };
  G.world.setGreenhouse(!!S.expand.green);
  G.world.setYard(!!S.expand.yard);
  G.wild.syncYard(S.yardSparrows || 0, S.expand.yard ? G.world.yardRect : null);
  setInterval(syncFreeBirds, 1000);
  setInterval(trimOutsideMagpies, 2000);
  setInterval(yardTick, 3000);
  buildCatalog();
  setMode('forest');
  $('hud').classList.remove('hidden');
  setTimeout(() => {
    toast(`${S.profile.name}, 숲속 마을에 온 걸 환영해요!`, 3200);
    const hungry = G.pets.find(p => new Date(p.data.lastFed).toDateString() !== new Date().toDateString());
    if (hungry) setTimeout(() => toast(`${hungry.data.name}(이)가 아침밥을 기다려요 🍽️`, 3500), 3600);
  }, 600);
  setInterval(persist, 5000);
  initNet();
  addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
}

// 집 밖 창문 위치 (참새가 날아 들어가는 곳)
function windowWorld(key) {
  if (key === 'g' && G.world.greenWin) return G.world.greenWin.clone();
  if (key === 'g2' && G.world.greenWin2) return G.world.greenWin2.clone();
  const hw = HOUSE_W / 2 + 0.4, hd = HOUSE_D / 2 + 0.4;
  const o = { fl: [-2.2, hd], fr: [2.2, hd], l: [-hw, -1.6], r: [hw, -1.6], b: [0, -hd] }[key] || [0, hd];
  return new THREE.Vector3(HOUSE_POS.x + o[0], 1.9, HOUSE_POS.z + o[1]);
}
function applyWindowState() { G.world.setWindows(S.windows); G.house.applyWindows(S.windows); persist(); }

function applyProfile() {
  G.avatar.build(S.profile);
  G.world.rebuildHouse(S.profile);
  G.world.setWindows(S.windows);
  G.house.buildShell(S.profile);
}

function petCtx() {
  return { world: G.world, player: G.player, get floaters() { return G.mode === 'house' ? G.floatH : G.mode === 'cave' ? G.cave.floaters : G.floatF; }, onSave: persist, toast, isNight: () => G.dn.isNight, yardRect: () => G.world.yard ? G.world.yardRect : null };
}
function createPet(d) {
  const pet = new Pet(d, petCtx());
  pet.setScene(G.house.scene);
  const p = d.at && G.house.roomAt(d.at[0], d.at[1]) ? { x: d.at[0], z: d.at[1] } : G.house.randomSpot(); pet.pos.set(p.x, 0, p.z); // 있던 방 그대로
  pet.checkHealth();
  G.pets.push(pet);
  return pet;
}
const walkers = () => G.pets.filter(p => p.mode === 'walk' && p.sub !== 'carried');
const mainWalker = () => { const w = walkers(); return w.find(p => p === G.walkPet) || w[w.length - 1] || null; };

function setMode(m) {
  if (G.carry) G.carry.warned = false;
  G.mode = m;
  const inHouse = m === 'house';
  $('deco-bar').classList.toggle('hidden', !inHouse);
  $('btn-window').classList.toggle('hidden', !inHouse);
  $('btn-expand').classList.toggle('hidden', !inHouse);
  $('btn-menu').classList.toggle('hidden', !inHouse);
  $('btn-map').classList.toggle('hidden', m !== 'forest');
  if (!inHouse) setDeco(false);
  $('btn-ride').classList.toggle('disabled', m !== 'forest');
  // 친구 모습은 내가 보는 곳에 있는 친구만
  if (G.friends) {
    if (m === 'house') G.friends.setView(G.house.scene, 'h' + G.mySlot);
    else if (m === 'visit' && G.visit) G.friends.setView(G.visit.house.scene, 'h' + G.visit.slot);
    else if (m === 'cave') G.friends.setView(G.cave.scene, 'cave'); // 동굴 안에서는 친구가 보이지 않음
    else G.friends.setView(G.forest, 'forest');
  }
  refreshButtons();
}

// 들고 있는 것 (펫, 새, 알)을 새 장소로 옮기기
function moveCarryTo(scene) {
  const c = G.carry; if (!c) return;
  if (c.kind === 'pet') c.pet.setScene(scene);
  else if (c.kind === 'homes') c.views.forEach(v => { if (v.root.parent) v.root.parent.remove(v.root); scene.add(v.root); });
  else { if (c.obj.parent) c.obj.parent.remove(c.obj); scene.add(c.obj); }
  if (c.babies) c.babies.forEach((m, i) => { if (m.parent) m.parent.remove(m); scene.add(m); m.position.copy(G.player.pos); m.position.z += 0.6 + i * 0.4; });
}

// 집 들어가기와 나가기
function enterHouse(where = 'main') {
  if (G.player.riding) return;
  sfx.door();
  const villa = where === 'villa' && G.house.L.green;
  const cx = villa ? VX : 0, fz = villa ? 6 : ROOM.d / 2;
  transition(() => {
    G.forest.remove(G.player.root);
    G.house.scene.add(G.player.root);
    G.player.pos.set(cx, 0, fz - 1.3); G.player.yaw = Math.PI; G.player.vy = 0;
    G.houseYaw = 0; G.housePitch = 0.22; G.houseCamReset = true;
    walkers().forEach((pet, i) => { pet.goHome(); pet.setScene(G.house.scene); pet.pos.set(cx + 1.2 - i * 0.8, 0, fz - 1.5); });
    moveCarryTo(G.house.scene);
    G.walkPet = null;
    setMode('house');
    G.birds.flushNews();
  });
}
function exitHouse(withPet = null) {
  sfx.door();
  const door = G.house.inVilla(G.player.pos) && G.world.villaDoor ? G.world.villaDoor : G.world.door;
  transition(() => {
    G.house.scene.remove(G.player.root);
    G.forest.add(G.player.root);
    G.player.pos.set(door.x, 0, door.z + 0.5); G.player.yaw = 0; G.player.vy = 0;
    G.camYaw = 0.5;
    camTarget.set(G.player.pos.x, 1.3, G.player.pos.z);
    G.avatar.pose = 'stand';
    moveCarryTo(G.forest);
    setMode('forest');
    if (withPet) startWalk(withPet);
  });
}
// 26.12.10 동굴 들어가기와 나가기 (산책 중인 펫, 들고 있는 것도 같이)
function enterCave() {
  if (G.player.riding) { toast('탈것에서 내려서 들어가요'); return; }
  sfx.door();
  transition(() => {
    G.forest.remove(G.player.root);
    G.cave.scene.add(G.player.root);
    G.player.pos.set(CAVE_START.x, 0, CAVE_START.z); G.player.yaw = Math.PI; G.player.vy = 0;
    G.camYaw = 0; G.camPitch = 0.32;
    camTarget.set(G.player.pos.x, 1.3, G.player.pos.z);
    walkers().forEach((pet, i) => {
      if (pet.sub !== 'perch') pet.sub = 'follow';
      pet.climbing = 0; pet.ground = () => 0; pet.setScene(G.cave.scene);
      pet.pos.set(CAVE_START.x + (i % 2 ? -0.7 : 0.7), 0, CAVE_START.z + 1 + Math.floor(i / 2) * 0.8); G.cave.collide(pet.pos, 0.3);
    });
    moveCarryTo(G.cave.scene);
    setMode('cave');
    if (!S.caveSeen) { S.caveSeen = true; persist(); setTimeout(() => toast('🕳️ 바위 동굴이에요! 반짝이는 돌을 톡톡톡 눌러 광석을 캐요. 동굴에서는 밧줄 길로만 다녀요', 5000), 400); }
    else toast('🕳️ 바위 동굴에 들어왔어요 ⛏️', 2500);
  });
}
function exitCave() {
  sfx.door();
  const d = G.sea.caveDoor;
  transition(() => {
    G.cave.scene.remove(G.player.root);
    G.forest.add(G.player.root);
    G.player.pos.set(d.x + 1.2, 0, d.z); G.player.pos.y = height(G.player.pos.x, G.player.pos.z);
    G.player.yaw = Math.PI / 2; G.player.vy = 0;
    G.camYaw = -Math.PI / 2;
    camTarget.set(G.player.pos.x, G.player.pos.y + 1.3, G.player.pos.z);
    walkers().forEach((pet, i) => {
      pet.ground = null; pet.setScene(G.forest);
      pet.pos.set(d.x + 0.2, 0, d.z + (i % 2 ? -1 : 1) * (0.8 + Math.floor(i / 2) * 0.6)); pet.pos.y = height(pet.pos.x, pet.pos.z);
    });
    moveCarryTo(G.forest);
    setMode('forest');
    updatePlace(G.player.pos.x);
  });
}
function startWalk(pet, quiet = false) {
  if (!pet) return;
  if (G.mode === 'house' && !quiet) { exitHouse(pet); return; }
  if (G.mode === 'cave' && !quiet) { toast('동굴 밖에서 산책을 시작해요'); return; }
  if (G.carry && G.carry.pet === pet) { G.carry = null; G.avatar.holding = false; }
  pet.setScene(G.forest);
  const p = G.player;
  pet.walkIdx = walkers().length;
  pet.pos.set(p.pos.x - Math.sin(p.yaw) * 1.5, 0, p.pos.z - Math.cos(p.yaw) * 1.5);
  pet.pos.y = height(pet.pos.x, pet.pos.z);
  pet.startWalk();
  G.walkPet = pet;
  if (!quiet) toast(`${pet.data.name}(이)랑 산책해요! ✨ 버튼을 눌러 봐요`, 3200);
  refreshButtons();
}
function endWalk(pet) {
  const list = pet ? [pet] : walkers();
  for (const p of list) {
    p.goHome(); p.setScene(G.house.scene);
    const s = G.house.randomSpot(); p.pos.set(s.x, 0, s.z);
  }
  walkers().forEach((p, i) => p.walkIdx = i);
  if (list.length) toast(list.length > 1 ? '모두 집으로 돌아갔어요' : `${list[0].data.name}(이)가 집으로 돌아갔어요`);
  refreshButtons();
}

// 잠자기 (지금은 혼자 접속이라 내가 자면 바로 아침)
function sleep() {
  if (!G.dn.isNight) { const l = G.dn.label(); toast(`밤에만 잘 수 있어요 (${l.text})`); return; }
  if (G.carry) dropCarry();
  const bed = G.house.bedItem();
  const others = G.friends ? G.friends.online() : [];
  if (S.room && others.length) {
    // 친구가 같이 접속해 있으면 모두 잠들 때까지 기다림
    sfx.sleep();
    G.sleeping = true; G.groupSleep = true;
    G.player.pos.set(bed.position.x, 0, bed.position.z); G.player.yaw = bed.rotation.y;
    G.avatar.pose = 'sleep';
    const awake = others.filter(f => !(f.st && f.st.s === 1)).map(f => f.name);
    toast(awake.length ? `💤 ${awake.join(', ')}(이)가 아직 안 자요. 모두 자면 아침이 와요` : '💤 모두 잠들었어요...', 4000);
    return;
  }
  sfx.sleep();
  G.sleeping = true;
  G.player.pos.set(bed.position.x, 0, bed.position.z);
  G.player.yaw = bed.rotation.y;
  G.avatar.pose = 'sleep';
  setTimeout(() => {
    transition(() => {
      G.dn.skipNight();
      G.avatar.pose = 'stand';
      const a = bed.rotation.y;
      G.player.pos.set(bed.position.x + Math.cos(a) * 1.7, 0, bed.position.z - Math.sin(a) * 1.7 + 0.5);
      G.sleeping = false;
      persist();
    }, '쿨쿨... 💤', 1400);
  }, 1300);
}

function wakeUp() {
  if (!G.sleeping) return;
  const bed = G.house.bedItem();
  transition(() => {
    G.avatar.pose = 'stand';
    const a = bed.rotation.y;
    G.player.pos.set(bed.position.x + Math.cos(a) * 1.7, 0, bed.position.z - Math.sin(a) * 1.7 + 0.5);
    G.sleeping = false; G.groupSleep = false;
    persist();
  }, G.dn.isNight ? '' : '☀️ 아침이에요!', 900);
}

// ───────── 친구와 함께 (26.11.29) ─────────
const friendsOnline = () => (G.friends ? G.friends.online() : []);
function forestFriends() { return friendsOnline().filter(f => f.st && f.st.m === 'forest').map(f => ({ x: +f.st.x || 0, y: +f.st.y || 0, z: +f.st.z || 0 })); }
// 숲 동물을 움직이는 사람 : 접속한 사람 중 집 번호가 가장 작은 사람
function amHost() { if (!S.room || !G.friends) return true; return friendsOnline().every(f => typeof f.slot !== 'number' || f.slot > S.room.slot); }
const FAR = { pos: new THREE.Vector3(9999, 0, 9999), flying: false };
G.homeT = 0; G.bellSeen = new Set(); G.bellOk = {};
function netTick(dt) {
  if (!S.room || !G.net || !G.net.live || !G.friends) { if (G.wild && G.wild.remote) G.wild.setRemote(false); return; }
  const host = amHost(), others = friendsOnline();
  const fresh = G.lastWildAt && performance.now() - G.lastWildAt < 4000;
  G.wild.setRemote(!host && !!fresh);
  if (host && others.length) {
    if (G.mode !== 'forest') G.wild.update(dt, FAR); // 내가 집 안에 있어도 친구들 숲은 움직임
    G.net.sendWild(G.wild.pack());
    if (!G.worldInit && performance.now() - (G.netStart || 0) > 3000) { G.worldInit = true; G.net.setWorld(G.dn.clock); }
    // 모두 잠들면 아침
    if (G.dn.isNight && G.sleeping && others.every(f => f.st && f.st.s === 1)) G.dn.skipNight();
  }
  G.homeT -= dt;
  if (G.homeT <= 0) { G.homeT = 4; G.net.sendHome(packHome(S)); G.friends.setVillas(G.net.homes); }
}
function onWorld(v) {
  G.worldInit = true;
  if (!v || (v.phase !== 'day' && v.phase !== 'night') || typeof v.start !== 'number') return;
  const c = G.dn.clock;
  if (c.phase === v.phase && Math.abs(c.start - v.start) < 3000) return;
  const before = c.phase;
  G.dn.clock = { phase: v.phase, start: v.start };
  G.dn.catchUp(Date.now());
  if (G.dn.clock.phase !== before) { G.dn.dawn = G.dn.clock.phase === 'day'; G.dn.onChange && G.dn.onChange(G.dn.clock.phase); }
}
function onBell(inbox) {
  for (const [from, v] of Object.entries(inbox || {})) {
    if (!v || v.st !== 'ring') continue;
    const key = from + ':' + v.t;
    if (G.bellSeen.has(key)) continue;
    G.bellSeen.add(key);
    sfx.happy();
    const name = cleanChat(v.n || '친구').slice(0, 8);
    openPanel('🔔 띵동!', body => {
      const q = el('div', 'p-info'); q.style.cssText = 'font-size:19px;text-align:center;font-weight:bold';
      q.textContent = `${name}(이)가 우리 집에 놀러 오고 싶대요`;
      const row = el('div', 'center'); row.style.cssText += ';gap:10px;margin-top:10px';
      const yes = el('button', 'p-btn green', '허락하기'), no = el('button', 'p-btn gray', '다음에');
      yes.style.cssText = no.style.cssText = 'font-size:18px;padding:12px 24px';
      yes.onclick = () => { G.net.answer(from, true); closePanel(); toast(`${name}(이)가 놀러 올 수 있어요 🏠`); };
      no.onclick = () => { G.net.answer(from, false); closePanel(); };
      row.append(yes, no); body.append(q, row);
    });
  }
}
async function ringBell(slot) {
  const f = G.friends && G.friends.bySlot(slot);
  if (!f) return;
  if (G.carry) { toast('들고 있는 걸 내려놓고 놀러 가요'); return; }
  if (G.player.riding) { toast('탈것에서 내려서 초인종을 눌러요'); return; }
  sfx.door();
  let cur = null;
  try { cur = await G.net.getBell(f.uid); } catch { /* */ }
  if ((cur && cur.st === 'ok' && Math.abs(Date.now() - cur.t) < 3600000) || (G.bellOk[f.uid] && Date.now() - G.bellOk[f.uid] < 3600000)) { visitFriend(f.uid); return; }
  try { await G.net.ring(f.uid); } catch { toast('초인종을 누르지 못했어요. 다시 해 봐요'); return; }
  toast(f.isOnline() ? `띵동! 🔔 ${f.name}(이)가 허락하면 들어갈 수 있어요` : `${f.name}(이)는 지금 없어요. 초인종 소식을 남겼어요 🔔`, 3500);
  G.bellWait = f.uid;
  G.net.watchBell(f.uid, v => {
    if (!v || G.bellWait !== f.uid) return;
    if (v.st === 'ok') {
      G.bellOk[f.uid] = Date.now(); G.bellWait = null;
      const h = G.world.friendHouses[slot];
      if (G.mode === 'forest' && h && Math.hypot(G.player.pos.x - h.door.x, G.player.pos.z - h.door.z) < 5) { toast(`${f.name}(이)가 허락했어요! 🏠`); setTimeout(() => visitFriend(f.uid), 700); }
      else toast(`${f.name}(이)가 허락했어요! 초인종을 다시 누르면 들어가요 🏠`, 3500);
    } else if (v.st === 'no') { G.bellWait = null; toast(`${f.name}(이)가 지금은 안 된대요. 다음에 놀러 가요`, 3000); G.net.clearBell(f.uid, G.net.uid); }
  });
}
// 친구 집에 놀러 가기 (보기만 : 친구 집 동물은 데려갈 수 없음)
function visitFriend(uid) {
  const f = G.friends.list.get(uid), m = G.net.members[uid];
  const home = parseHome(G.net.homes && G.net.homes[uid]);
  if (!f || !m || !home) { toast('친구 집 모습을 아직 못 받았어요. 친구가 게임을 켜면 들어갈 수 있어요', 3500); return; }
  if (G.carry) { toast('들고 있는 걸 내려놓고 놀러 가요'); return; }
  if (walkers().length) endWalk();
  const hc = unpackStyle(m.look && m.look.houseColor, HOUSE_STYLES).color;
  const prof = { houseColor: PALETTE.some(c => c.id === hc) ? hc : 'sky', houseName: cleanChat(m.house || '').slice(0, 10) || '친구 집' };
  const wins = {}; for (const k of ['fl', 'fr', 'l', 'r', 'b', 'g', 'g2']) wins[k] = { open: false, cur: true };
  const save2 = { furniture: home.furniture, expand: { green: home.green }, doors: home.doors, windows: wins, bowl: 1 };
  const H = new House(prof, save2, { onSave() {}, toast });
  const birds = new HomeBirds(H, { birds: home.birds }, { toast() {}, onSave() {}, inHouse: () => false, raining: () => G.weather.raining });
  const pets = new VisitPets(H, home.pets);
  sfx.door();
  transition(() => {
    G.forest.remove(G.player.root);
    H.scene.add(G.player.root);
    G.visit = { uid, slot: f.slot, house: H, birds, pets, name: prof.houseName };
    G.player.pos.set(0, 0, ROOM.d / 2 - 1.3); G.player.yaw = Math.PI; G.player.vy = 0;
    G.houseYaw = 0; G.housePitch = 0.22; G.houseCamReset = true;
    setMode('visit');
    setTimeout(() => toast(`${prof.houseName}에 놀러 왔어요! 🏠 친구 집 동물은 데려갈 수 없어요`, 3500), 400);
  });
}
function leaveVisit() {
  const v = G.visit; if (!v) return;
  sfx.door();
  const h = G.world.friendHouses[v.slot];
  transition(() => {
    v.house.scene.remove(G.player.root);
    G.forest.add(G.player.root);
    const d = h ? h.door : G.world.door;
    G.player.pos.set(d.x, 0, d.z + 0.5); G.player.yaw = 0; G.player.vy = 0;
    G.camYaw = 0.5; camTarget.set(G.player.pos.x, 1.3, G.player.pos.z);
    G.visit = null;
    setMode('forest');
  });
}
// 지도
function mapPanel() {
  if (G.place === 'sea') { toast('🗺️ 지도는 숲 마을에서 볼 수 있어요'); return; }
  openPanel('🗺️ 지도', body => {
    const cv = document.createElement('canvas'); cv.width = 520; cv.height = 520;
    cv.style.cssText = 'width:min(320px,62vh);height:min(320px,62vh);display:block;margin:0 auto;border-radius:50%';
    body.appendChild(cv);
    body.appendChild(el('div', 'p-info', '분홍 점이 나, 초록 점이 친구예요. 🏠는 집 안에 있는 친구예요.'));
    const draw = () => {
      if (!cv.isConnected) return;
      const houses = [{ slot: G.mySlot, name: S.profile.houseName, mine: true, villa: !!(S.expand && S.expand.green) }];
      const friends = [];
      if (G.net && G.friends) {
        for (const [u, m] of Object.entries(G.net.members || {})) {
          if (u === G.net.uid || !m || typeof m.slot !== 'number') continue;
          houses.push({ slot: m.slot, name: cleanChat(m.house || '').slice(0, 10) || '친구 집', villa: !!(G.net.homes && G.net.homes[u] && G.net.homes[u].g) });
        }
        for (const f of friendsOnline()) {
          if (!f.st) continue;
          if (f.st.m === 'forest') friends.push({ x: +f.st.x || 0, z: +f.st.z || 0, name: f.name });
          else { const sl = SLOTS[f.st.h] || SLOTS[f.slot] || SLOTS[0]; friends.push({ x: sl[0], z: sl[1], name: f.name, inHouse: true }); }
        }
      }
      const me = G.mode === 'forest' ? { x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.yaw } : { x: HOUSE_POS.x, z: HOUSE_POS.z };
      drawMap(cv, { houses, friends, me });
      setTimeout(draw, 500);
    };
    draw();
  });
}

// 열매를 들고 까치를 톡 → 까치 색이 열매 색으로 (흰 무늬는 그대로)
function useBerryOn(applyFn, name) {
  const c = G.carry;
  const color = c.data.color;
  if (c.obj.parent) c.obj.parent.remove(c.obj);
  G.carry = null; G.avatar.holding = false;
  applyFn(color);
  sfx.happy();
  toast(`✨ ${name}(이)가 ${BERRY_NAMES[color]}색 까치가 되었어요!`, 3200);
  refreshButtons(); persist();
}

// 작은 나무에 물 주기
function waterSapling(item) {
  const d = item.userData.data;
  if (d.grown) { toast('작은 나무가 튼튼하게 자랐어요 🌳 까치 두 마리가 있으면 둥지를 틀어요'); return; }
  const now = Date.now();
  if (d.lastWater && now - d.lastWater < 8000) { toast('물이 땅에 스며들고 있어요. 조금 있다가 또 줘요 💧'); return; }
  d.water = (d.water || 0) + 1; d.lastWater = now;
  for (let i = 0; i < 4; i++) setTimeout(() => G.floatH.add('💧', item.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.1, (Math.random() - 0.5) * 0.5)), 0.4), i * 120);
  sfx.place();
  if (d.water >= SAPLING_WATER) { d.grown = true; G.house.rebuild(item); sfx.happy(); toast('🌳 새싹이 작은 나무로 자랐어요!', 3200); }
  else { G.house.rebuild(item); toast(`💧 물을 줬어요 (${d.water}/${SAPLING_WATER})`); }
  persist();
}

// ───────── 안고 다니기 ─────────
// G.carry : { kind: 'pet', pet } | { kind: 'wild', obj, data } | { kind: 'home', obj, view } | { kind: 'egg', obj, data, view? } | { kind: 'homes', obj, views } | { kind: 'dandelion', obj }
function pickUp(c) {
  if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return false; }
  if (G.player.riding) { toast('탈것에서 내려서 안아요'); return false; }
  G.carry = c;
  G.avatar.holding = true;
  sfx.happy();
  refreshButtons();
  return true;
}
function carryPos() {
  const p = G.player;
  return new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 0.42, p.pos.y + 0.62, p.pos.z + Math.cos(p.yaw) * 0.42);
}
function updateCarry() {
  const c = G.carry; if (!c) return;
  const pos = carryPos();
  if (c.kind === 'pet') { c.pet.pos.copy(pos).y -= 0.25; c.pet.yaw = G.player.yaw; }
  else if (c.kind === 'homes') {
    // 품에 여러 마리 : 두 줄로 쌓기
    const yaw = G.player.yaw, sx = Math.cos(yaw), sz = -Math.sin(yaw);
    c.views.forEach((v, i) => {
      const col = (i % 3) - 1, row = Math.floor(i / 3);
      v.root.position.set(pos.x + sx * col * 0.24, pos.y + row * 0.2, pos.z + sz * col * 0.24);
      v.root.rotation.y = yaw;
    });
  }
  else { c.obj.position.copy(pos); c.obj.rotation.y = G.player.yaw; }
  // 아기 오리들은 줄줄이 따라옴
  if (c.babies) {
    let lead = G.player.pos;
    c.babies.forEach((m, i) => {
      const dx = lead.x - m.position.x, dz = lead.z - m.position.z, d = Math.hypot(dx, dz), gap = i ? 0.45 : 0.9;
      if (d > gap) { const k = (d - gap) / d; m.position.x += dx * k * 0.25; m.position.z += dz * k * 0.25; m.rotation.y = Math.atan2(dx, dz); }
      if (G.mode === 'house') { G.house.collide(m.position, 0.15); m.position.y = 0; } else if (G.mode === 'cave') { G.cave.collide(m.position, 0.15); m.position.y = 0; } else m.position.y = height(m.position.x, m.position.z);
      m.userData.legs.forEach((L, j) => L.rotation.x = d > gap + 0.05 ? Math.sin(G.t * 14 + j * Math.PI + i) * 0.7 : 0);
      lead = m.position;
    });
  }
}
function frontSpot() {
  const p = G.player;
  const v = new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 0.9, 0, p.pos.z + Math.cos(p.yaw) * 0.9);
  if (G.mode === 'house') G.house.collide(v, 0.3); else if (G.mode === 'cave') { G.cave.collide(v, 0.3); v.y = 0; } else v.y = height(v.x, v.z);
  return v;
}
function dropCarry() {
  const c = G.carry; if (!c) return;
  if (c.kind === 'item') { bagPut(); return; }
  const inHouse = G.mode === 'house';
  // 26.12.10 동굴 안에서는 펫만 내려놓음 (새, 알, 오리는 동굴 밖에서)
  if (G.mode === 'cave' && !['pet', 'dandelion', 'berry', 'item'].includes(c.kind)) { toast('동굴 밖에 나가서 내려놓아요 ☀️'); return; }
  if (c.kind === 'egg') {
    if (!inHouse) {
      // 26.11.29 B : 밖에 둔 알은 사라짐 (한 번 더 눌러야 내려놓음)
      if (!c.warned) { c.warned = true; refreshButtons(); toast('밖에 두면 알이 사라져요 🥚 집 둥지에 놓아 줘요. 그래도 놓으려면 한 번 더 눌러요', 3800); return; }
      if (c.obj.parent) c.obj.parent.remove(c.obj);
      if (c.view) G.birds.remove(c.view.b);
      G.carry = null; G.avatar.holding = false; sfx.place();
      toast('알을 밖에 두었더니 사라졌어요 🥚'); refreshButtons(); persist(); return;
    }
    const nest = nearestNest();
    if (!nest) { toast('둥지가 없어요. 꾸미기에서 🪺 둥지를 놓아 주세요'); return; }
    placeEgg(nest); return;
  }
  if (c.kind === 'dandelion') {
    if (c.obj.parent) c.obj.parent.remove(c.obj);
    G.carry = null; G.avatar.holding = false; sfx.place();
    toast('민들레를 내려놓았어요 🌼'); refreshButtons(); return;
  }
  if (c.kind === 'berry') {
    if (c.obj.parent) c.obj.parent.remove(c.obj);
    G.carry = null; G.avatar.holding = false; sfx.place();
    toast('열매를 내려놓았어요'); refreshButtons(); return;
  }
  if (c.kind === 'duck') {
    if (inHouse) {
      const pond = G.ducks.nearestPond(G.player.pos, 4);
      if (!pond) { toast(G.ducks.ponds().length ? '연못 가까이 가서 내려놓아요 💧' : '꾸미기에서 💧 연못을 먼저 놓아 주세요', 3000); return; }
      G.ducks.add(pond, c.obj, c.babies);
      toast(c.babies.length ? `오리 가족이 연못에서 헤엄쳐요 🦆 (아기 ${c.babies.length}마리)` : '오리가 연못에서 헤엄쳐요 🦆', 3000);
    } else {
      if (Math.hypot(G.player.pos.x - POND.x, G.player.pos.z - POND.z) > POND.r + 7) { toast('숲 연못 가까이 가서 풀어 줘요 💧'); return; }
      G.wild.releaseDucks(c.obj, c.babies, G.player.pos);
      toast('오리 가족을 연못에 풀어 주었어요 🦆');
    }
    G.carry = null; G.avatar.holding = false; sfx.place(); persist(); refreshButtons(); return;
  }
  const at = frontSpot();
  if (c.kind === 'homes') {
    if (!inHouse) {
      const babies = c.views.filter(v => v.b.kind === 'magpie');
      if (babies.length) { toast('아기 까치는 아직 못 날아요. 집에서 키워 줘요 🐣'); return; }
      for (const v of c.views) { G.birds.remove(v.b); G.wild.release('sparrow', 'brown', carryPos()); }
      toast(c.views.length > 1 ? `참새 ${c.views.length}마리가 숲으로 날아갔어요 🐦` : '참새가 숲으로 날아갔어요 🐦');
      persist();
    } else {
      c.views.forEach((v, i) => { const a = (i / c.views.length) * Math.PI * 2; const q = at.clone().add(new THREE.Vector3(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45)); G.house.collide(q, 0.2); G.birds.putBack(v, q); });
    }
    G.carry = null; G.avatar.holding = false; sfx.place(); refreshButtons(); return;
  }
  if (c.kind === 'pet') {
    c.pet.pos.copy(at);
    c.pet.putDown(!inHouse);
    if (!inHouse) { c.pet.walkIdx = walkers().length - 1; G.walkPet = c.pet; }
  } else if (c.kind === 'wild') {
    if (c.obj.parent) c.obj.parent.remove(c.obj);
    if (inHouse) {
      // 집에 데려온 까치는 내 까치, 참새는 손님
      const b = c.data.kind === 'magpie' ? G.birds.addBird('magpie', c.data.color, { name: c.data.name || '까치' }) : G.birds.addBird('sparrow', 'brown', { guest: true });
      const v = G.birds.buildView(b); v.root.position.copy(at);
      if (c.data.mine) toast(`${c.data.name || '까치'}(이)가 집으로 돌아왔어요 🏠`, 3000);
      else if (c.data.kind === 'magpie') toast('까치가 우리 집 식구가 되었어요! 꾹 눌러 이름을 지어 줘요', 3500);
    } else if (c.data.mine) { S.freeBirds.push({ uid: c.data.mine, color: c.data.color, name: c.data.name || '', outAt: Date.now() }); syncFreeBirds(carryPos()); persist(); }
    else G.wild.release(c.data.kind, c.data.color, carryPos());
  } else if (c.kind === 'home') {
    if (!inHouse) {
      const b = c.view.b;
      if (b.kind === 'magpie' && b.stage !== 'adult') { toast('아기 까치는 아직 못 날아요. 집에서 키워 줘요 🐣'); return; }
      // 밖에 내려놓으면 방생 : 숲에서 자기 색 그대로 돌아다님 (안으면 다시 데려올 수 있음)
      if (c.obj.parent) c.obj.parent.remove(c.obj);
      G.birds.remove(b);
      if (b.kind === 'magpie' && !b.guest) {
        S.freeBirds.push({ uid: b.uid, color: b.color, name: b.name || '', outAt: Date.now() });
        syncFreeBirds(carryPos());
        toast(`${b.name || '까치'}(을)를 숲에 놓아주었어요 🌳 숲에서 만날 수 있어요`, 3500);
      } else { G.wild.release('sparrow', 'brown', carryPos()); toast('참새가 숲으로 날아갔어요 🐦'); }
      persist();
    } else G.birds.putBack(c.view, at);
  }
  G.carry = null; G.avatar.holding = false; sfx.place();
  refreshButtons();
}
function nearestNest() {
  let best = null, bd = 1e9;
  for (const n of G.house.items.filter(i => i.userData.kind === 'nest')) { const d = n.position.distanceTo(G.player.pos); if (d < bd) { bd = d; best = n; } }
  return best;
}
function placeEgg(nest) {
  const c = G.carry;
  let left = 10;
  if (c.view) { G.birds.moveEgg(c.view, nest.userData.data.uid); left = G.birds.minsLeft(c.view.b); } // 집 알을 다른 둥지로
  else { if (c.obj.parent) c.obj.parent.remove(c.obj); G.birds.addEgg(c.data.color, nest.userData.data.uid); }
  G.carry = null; G.avatar.holding = false; sfx.place();
  toast(`둥지에 알을 놓았어요 🪺 ${left}분 뒤에 아기 까치가 태어나요`, 3500);
  refreshButtons();
}

// ───────── 버튼 ─────────
function refreshButtons() {
  const p = G.player;
  if (!p) return;
  const r = p.riding;
  $('btn-jump').style.display = (r === 'bike' || r === 'plane' || r === 'car' || r === 'boat' || G.sleeping) ? 'none' : '';
  $('btn-up').style.display = $('btn-down').style.display = r === 'plane' ? '' : 'none';
  $('btn-dismount').style.display = r ? '' : 'none';
  const sp = $('btn-special');
  const wk = G.pets && mainWalker();
  $('btn-drop').style.display = G.carry && G.carry.kind !== 'item' ? '' : 'none';
  $('btn-bagput').style.display = keyOfCarry(G.carry) ? '' : 'none';
  if (G.carry) $('btn-drop').textContent = G.carry.kind === 'egg' ? (G.mode === 'house' ? '🪺 둥지에 놓기' : G.carry.warned ? '⚠️ 진짜 내려놓기' : '⬇️ 내려놓기') : G.carry.kind === 'berry' ? '⬇️ 열매 버리기' : G.carry.kind === 'dandelion' ? '⬇️ 민들레 버리기' : '⬇️ 내려놓기';
  if (wk && G.mode === 'forest') { sp.style.display = ''; sp.textContent = wk.specialLabel(); sp.style.width = 'auto'; sp.style.padding = '0 14px'; sp.style.borderRadius = '29px'; sp.style.fontSize = '16px'; }
  else sp.style.display = 'none';
}
onPress($('btn-jump'), () => { unlockAudio(); G.player.jump(); });
addEventListener('keydown', e => {
  if (G.mode === 'customize' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') G.player.jump();
  if (e.code === 'KeyE') $('btn-context').dispatchEvent(new PointerEvent('pointerdown'));
});
for (const [id, v] of [['btn-up', 1], ['btn-down', -1]]) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); G.player.lift = v; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (G.player.lift === v) G.player.lift = 0; });
}
onPress($('btn-dismount'), () => {
  if (G.player.riding === 'boat') { leaveBoat(); return; }
  const r = G.player.dismount();
  if (r === 'landing') toast('천천히 내려가요 ✈️');
  refreshButtons();
});
onPress($('btn-drop'), () => dropCarry());
// ───────── 26.12.10 따님 4차 : 🛍️ 봉지와 🗃️ 보관 상자 (모으는 재미) ─────────
const curScene = () => G.mode === 'house' ? G.house.scene : G.mode === 'cave' ? G.cave.scene : G.forest;
function bagPut() {
  const c = G.carry, key = keyOfCarry(c); if (!key) return;
  if (c.obj && c.obj.parent) c.obj.parent.remove(c.obj);
  G.carry = null; G.avatar.holding = false; sfx.place();
  const n = addTo(S.bag, key), it = itemInfo(key);
  toast(`🛍️ 봉지에 쏙! ${it.emo} ${it.name} ${n}개`, 2600);
  refreshButtons(); persist();
}
onPress($('btn-bagput'), bagPut);
function bagTake(key) {
  if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
  if (G.player.riding) { toast('탈것에서 내려서 꺼내요'); return; }
  if (!takeFrom(S.bag, key)) return;
  const c = carryFor(key);
  curScene().add(c.obj);
  pickUp(c);
  closePanel(); persist();
  const it = itemInfo(key);
  toast(`${it.emo} ${it.name}(을)를 꺼내 들었어요`);
}
function itemGrid(store, onPick, empty) {
  const list = listItems(store);
  if (!list.length) return el('div', 'p-info', empty);
  const grid = el('div', 'grid');
  for (const [k, n] of list) {
    const it = itemInfo(k);
    const card = el('div', 'card', `<div class="emo">${it.emo}</div><div>${it.name}</div><small>${n}${k.startsWith('fish:') ? '마리' : '개'}</small>`);
    if (onPick) card.onclick = () => onPick(k);
    grid.appendChild(card);
  }
  return grid;
}
function bagPanel() {
  openPanel(`🛍️ 봉지 (모두 ${countAll(S.bag)}개)`, body => {
    body.appendChild(itemGrid(S.bag, bagTake, '봉지가 비었어요. 조개, 열매, 민들레를 들고 🛍️ 봉지에 넣기를 눌러요. 동굴에서 캔 광석도 여기로 들어와요'));
    body.appendChild(el('div', 'p-info', '물건을 누르면 손에 꺼내 들어요. 집에 🗃️ 보관 상자를 놓으면 봉지 물건을 넣어 둘 수 있어요'));
  });
}
onPress($('btn-bag'), bagPanel);
// ───────── 26.12.10 따님 4차 5단계 : ⛵ 배 타기, 🎣 낚시, 🐠 수조 ─────────
// 배는 선착장 가로 데크 끝에서 타고, 바다 위에서만 다님. 물가나 선착장 가까이에서 내림
const boatEnv = { height: () => BOAT_Y, collide: p => boatCollide(p) };
function boardBoat() {
  if (G.player.riding) { toast('탈것에서 내려서 타요'); return; }
  if (G.carry && G.carry.kind !== 'pet') { toast('들고 있는 건 🛍️ 봉지에 넣거나 내려놓고 타요'); return; }
  if (G.carry) dropCarry();
  sfx.splash();
  const s = boatStart(), p = G.player;
  p.mount('boat'); p.pos.set(s.x, BOAT_Y, s.z); p.yaw = 0; p.vy = 0; p.speed = 0;
  G.camYaw = Math.PI; camTarget.set(p.pos.x, p.pos.y + 1.3, p.pos.z);
  walkers().forEach(w => w.sitInCar(p));
  const n = Math.min(4, walkers().filter(w => w.sub !== 'perch').length);
  toast(`⛵ 배를 탔어요!${n ? ` 동물 ${n}마리도 같이 탔어요.` : ''} 🎣 낚시하기를 눌러 물고기를 잡아요`, 4000);
  refreshButtons();
}
function leaveBoat() {
  const p = G.player, spot = landNear(p.pos.x, p.pos.z);
  if (!spot) { toast('물가나 선착장 가까이 가서 내려요 ⛵', 2600); return; }
  fishStop();
  p.removeVehicle();
  p.pos.set(spot.x, height(spot.x, spot.z), spot.z); p.vy = 0;
  walkers().forEach((w, i) => { w.sitInCar(p); w.pos.set(spot.x + (i % 2 ? -0.6 : 0.6), 0, spot.z + 0.5 + Math.floor(i / 2) * 0.5); w.pos.y = height(w.pos.x, w.pos.z); });
  sfx.place(); toast('배에서 내렸어요 ⚓'); refreshButtons();
}
// 낚시 : 던지기 → 기다리기(찌가 둥둥) → 입질(❗) 때 당기면 잡음. 늦거나 빠르면 도망감
G.fishing = { st: 0, t: 0, bob: null };
function fishStop() { const f = G.fishing; if (f.bob) { G.forest.remove(f.bob); f.bob = null; } f.st = 0; }
function fishPress() {
  const f = G.fishing, p = G.player;
  if (f.st === 0) {
    if (p.speed > 1.5) { toast('배를 멈추고 던져요 🎣'); return; }
    const bob = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), toon({ color: 0xff4a4a })); top.position.y = 0.1; bob.add(top);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), toon({ color: 0xffffff })); bob.add(bot);
    const x = p.pos.x + Math.sin(p.yaw + 0.5) * 4, z = p.pos.z + Math.cos(p.yaw + 0.5) * 4;
    bob.position.set(x, SEA_WY, z); G.forest.add(bob);
    f.bob = bob; f.st = 1; f.t = rand(2.5, 6.5); f.at = [p.pos.x, p.pos.z];
    sfx.splash(); toast('🎣 퐁! 찌가 쏙 들어가면 당겨요', 2500);
  } else if (f.st === 1) { fishStop(); toast('너무 빨리 당겼어요. 다시 던져요 🎣'); }
  else if (f.st === 2) {
    fishStop();
    const k = pickFish(), fi = FISH[k], n = addTo(S.bag, 'fish:' + k);
    sfx.homerun ? sfx.homerun() : sfx.happy();
    G.floatF.add(fi.emo, new THREE.Vector3(p.pos.x, p.pos.y + 2.2, p.pos.z), 0.8);
    toast(`${fi.emo} ${fi.name}(을)를 잡았어요! 🛍️ 봉지에 쏙 (${n}마리). 집 🐠 수조에서 키울 수 있어요`, 4000);
    persist();
  }
  refreshButtons();
}
function fishUpdate(dt) {
  const f = G.fishing; if (!f.st) return;
  const p = G.player;
  if (p.riding !== 'boat' || Math.hypot(p.pos.x - f.at[0], p.pos.z - f.at[1]) > 2.5) { fishStop(); toast('배가 움직여서 낚싯줄을 감았어요 🎣'); return; }
  f.t -= dt;
  if (f.st === 1) {
    f.bob.position.y = SEA_WY + Math.sin(G.t * 3) * 0.05;
    if (f.t <= 0) { f.st = 2; f.t = 1.6; sfx.splash(); toast('❗ 입질! 지금 당겨요!', 1600); }
  } else if (f.st === 2) {
    f.bob.position.y = SEA_WY - 0.18 + Math.sin(G.t * 18) * 0.08;
    if (f.t <= 0) { fishStop(); toast('앗, 물고기가 도망갔어요 🐟 다시 던져요'); }
  }
}
// 수조 : 봉지 물고기를 넣고 꺼내기 (수조가 여러 개면 나눠 들어감, 수조마다 최대 TANK_MAX)
const tankItems = () => G.house.items.filter(i => i.userData.kind === 'tank');
function tankPanel() {
  const cap = tankItems().length * TANK_MAX;
  openPanel(`🐠 수조 (${S.tank.length}/${cap}마리)`, body => {
    const fishKeys = Object.fromEntries(listItems(S.bag).filter(([k]) => k.startsWith('fish:')));
    body.appendChild(el('div', 'p-info', '🛍️ 봉지 → 수조 : 누르면 한 마리씩 넣어요'));
    body.appendChild(itemGrid(fishKeys, k => {
      if (S.tank.length >= cap) { toast(`수조가 꽉 찼어요. 🐠 수조를 하나 더 놓으면 ${TANK_MAX}마리 더 들어가요`, 3200); return; }
      if (takeFrom(S.bag, k)) { S.tank.push(k.slice(5)); sfx.splash(); persist(); tankPanel(); }
    }, '봉지에 물고기가 없어요. 바닷가 ⛵ 배를 타고 🎣 낚시해요'));
    body.appendChild(el('div', 'p-info', '🐠 수조 → 봉지 : 누르면 한 마리씩 꺼내요'));
    const inTank = {}; for (const t of S.tank) inTank['fish:' + t] = (inTank['fish:' + t] || 0) + 1;
    body.appendChild(itemGrid(inTank, k => { const i = S.tank.indexOf(k.slice(5)); if (i >= 0) { S.tank.splice(i, 1); addTo(S.bag, k); sfx.click(); persist(); tankPanel(); } }, '수조가 비었어요'));
  });
}
function boxPanel() {
  openPanel(`🗃️ 보관 상자 (모두 ${countAll(S.box)}개)`, body => {
    body.appendChild(el('div', 'p-info', '🛍️ 봉지 → 상자 : 누르면 하나씩 넣어요'));
    body.appendChild(itemGrid(S.bag, k => { if (takeFrom(S.bag, k)) { addTo(S.box, k); sfx.place(); persist(); boxPanel(); } }, '봉지가 비었어요'));
    if (countAll(S.bag)) {
      const r = el('div', 'center'); const all = el('button', 'p-btn', '🛍️ 봉지 물건 모두 넣기');
      all.onclick = () => { for (const [k, n] of listItems(S.bag)) { addTo(S.box, k, n); delete S.bag[k]; } sfx.happy(); persist(); boxPanel(); };
      r.appendChild(all); body.appendChild(r);
    }
    body.appendChild(el('div', 'p-info', '🗃️ 상자 → 봉지 : 누르면 하나씩 꺼내요'));
    body.appendChild(itemGrid(S.box, k => { if (takeFrom(S.box, k)) { addTo(S.bag, k); sfx.click(); persist(); boxPanel(); } }, '상자가 비었어요'));
  });
}
onPress($('btn-special'), () => {
  const wk = mainWalker();
  if (!wk) return;
  const msg = wk.special();
  if (msg) toast(msg);
  refreshButtons();
});
onPress($('btn-context'), () => {
  const c = G.context;
  if (c === 'enter') enterHouse();
  else if (c === 'enterVilla') enterHouse('villa');
  else if (c === 'exit') exitHouse();
  else if (c === 'exitVisit') leaveVisit();
  else if (c === 'enterCave') enterCave();
  else if (c === 'boat') boardBoat();
  else if (c && c.startsWith('fish')) fishPress();
  else if (c === 'exitCave') exitCave();
  else if (c === 'wake') wakeUp();

  else if (c && c.startsWith('bell:')) ringBell(+c.slice(5));
});

// 채팅 (4단계에서 친구 서버와 연결)
// ───────── 친구 (같은 방, 단톡방) ─────────
G.chat = []; G.unread = 0;
const txt = (tag, cls, text) => { const e = el(tag, cls); e.textContent = text; return e; }; // 친구가 쓴 글은 꼭 textContent로
const isChatOpen = () => !$('panel').classList.contains('hidden') && $('panel-title').textContent.startsWith('💬');
function setUnread(n) {
  G.unread = n;
  const b = $('btn-chat');
  b.dataset.badge = n > 0 ? (n > 9 ? '9+' : String(n)) : '';
  b.classList.toggle('badge', n > 0);
}
async function initNet() {
  G.net = new Net(S, {
    onMembers: m => { if (G.friends) G.friends.setMembers(m); if (isChatOpen()) chatPanel(true); },
    onPos: pos => { if (G.friends) G.friends.setPos(pos); },
    onChat: msg => addChat(msg),
    onKicked: msg => backToSolo(msg),
    onWorld: v => onWorld(v),
    onWild: v => { G.lastWildAt = performance.now(); if (!amHost() && G.wild) { G.wild.setRemote(true); G.wild.applyRemote(v.s); } },
    onWildEv: (k, v) => { if (!amHost()) return; if (typeof v.t === 'number' && Math.abs(Date.now() - v.t) < 60000) G.wild.onEvent(v); G.net.clearWildEvent(k); },
    onBell: inbox => onBell(inbox),
    onHomes: homes => { if (G.friends) G.friends.setVillas(homes); },
  });
  G.netStart = performance.now();
  if (!G.net.enabled) return;
  const link = normCode(new URLSearchParams(location.search).get('room'));
  if (S.room) {
    if (!await G.net.connect()) { toast('친구 서버에 연결하지 못했어요. 혼자 놀 수 있어요', 3500); return; }
    G.friends = new Friends(G.forest, G.world, G.net.uid);
    G.chatHistory = true;
    if (await G.net.enter()) {
      setTimeout(() => { G.chatHistory = false; }, 2500);
      setTimeout(() => {
        const n = G.friends.online().length;
        toast(n ? `친구 ${n}명이 숲에 있어요 👋` : `친구 방(${S.room.code})에 들어왔어요`, 3000);
      }, 4200);
    }
  }
  if (validCode(link) && (!S.room || S.room.code !== link)) setTimeout(() => joinPanel(link), 1500);
}
// 방에 들어가거나 나오면 집 자리가 바뀌므로 새로 시작
const urlNoRoom = () => { const u = new URL(location.href); u.searchParams.delete('room'); return u.pathname + u.search; };
function restart(msg) {
  saveNow(S);
  transition(() => location.replace(urlNoRoom()), msg, 3000);
}
function backToSolo(msg) {
  if (!S.room) return;
  if (G.net) G.net.stop();
  S.room = null; S.clock = G.dn.serialize();
  toast(msg, 3000);
  setTimeout(() => restart('혼자 놀기로 돌아가요 🏡'), 1500);
}
function addChat(msg) {
  G.chat.push(msg);
  if (G.chat.length > 40) G.chat.shift();
  if (G.chatHistory) { if (isChatOpen()) appendChat(msg); return; }
  if (msg.uid !== G.net.uid) {
    if (G.friends) G.friends.say(msg.uid, msg.text);
    if (isChatOpen()) appendChat(msg); else { setUnread(G.unread + 1); sfx.click(); }
  } else {
    if (G.myBubble) G.player.root.remove(G.myBubble);
    G.myBubble = makeLabel('💬 ' + msg.text, '#5a4050', 'rgba(255,255,255,0.95)');
    G.myBubble.position.y = 2.75; G.myBubble.scale.multiplyScalar(0.8);
    G.player.root.add(G.myBubble); G.myBubbleT = 6;
    if (isChatOpen()) appendChat(msg);
  }
}
function chatLine(c) {
  const mine = c.uid === G.net.uid;
  const line = el('div', 'chat-line' + (mine ? ' mine' : ''));
  if (!mine) line.appendChild(txt('div', 'chat-name', c.name));
  line.appendChild(txt('div', 'chat-msg', c.text));
  return line;
}
// 단톡방이 열려 있으면 한 줄만 붙임 (입력 중인 글자와 키보드 유지)
function appendChat(c) {
  const log = $('chat-log');
  if (!log) return chatPanel(true);
  const empty = log.querySelector('.chat-empty'); if (empty) empty.remove();
  log.appendChild(chatLine(c));
  while (log.children.length > 40) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
}
function inviteLink() { return location.origin + location.pathname + '?room=' + S.room.code; }
async function shareInvite() {
  const url = inviteLink();
  const text = `채팅도치에서 같이 놀자! 초대 코드 ${S.room.code}`;
  try { if (navigator.share) { await navigator.share({ title: '채팅도치', text, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast('초대 링크를 복사했어요. 친구에게 보내 주세요 📋', 3000); }
  catch { toast(`초대 코드 : ${S.room.code}`, 5000); }
}
function joinPanel(code) {
  openPanel('💬 친구 방 초대', body => {
    body.appendChild(txt('div', 'p-info', `초대 코드 ${code} 방에 들어갈까요?`));
    if (S.room) body.appendChild(txt('div', 'p-info', `지금 있는 방(${S.room.code})에서는 나오게 돼요.`));
    body.appendChild(el('div', 'p-info', '친구 방에 들어가면 내 집이 친구 마을로 이사 가요.<br>반려동물과 가구는 그대로예요.'));
    const row = el('div', 'center');
    const ok = el('button', 'p-btn green', '들어가기');
    ok.onclick = () => doJoin(code, ok);
    const no = el('button', 'p-btn gray', '다음에');
    no.onclick = () => { closePanel(); history.replaceState(null, '', urlNoRoom()); };
    row.append(ok, no); body.appendChild(row);
  });
}
async function doJoin(code, btn) {
  if (btn) { btn.disabled = true; btn.textContent = '들어가는 중...'; }
  try {
    const r = await G.net.joinRoom(code);
    if (S.room && S.room.code !== r.code) await G.net.leave();
    S.room = r; S.clock = G.dn.serialize();
    closePanel();
    restart('친구 마을로 이사 가요 🚚');
  } catch (e) {
    toast(e.message || '들어가지 못했어요', 3500);
    if (btn) { btn.disabled = false; btn.textContent = '들어가기'; }
  }
}
async function doCreate(btn) {
  btn.disabled = true; btn.textContent = '만드는 중...';
  try {
    S.room = await G.net.createRoom(); S.clock = G.dn.serialize();
    closePanel();
    restart('새 방을 만들었어요 🏡');
  } catch (e) { toast(e.message || '방을 만들지 못했어요', 3500); btn.disabled = false; btn.textContent = '🏡 새 방 만들기'; }
}
function chatPanel(refresh = false) {
  const keepText = refresh && $('chat-in') ? $('chat-in').value : '';
  const hadFocus = refresh && document.activeElement && document.activeElement.id === 'chat-in';
  const build = body => {
    if (!G.net || !G.net.enabled) {
      body.appendChild(el('div', 'p-info', '친구들이 숲에 들어오면 여기서 다 같이 이야기할 수 있어요.<br>초대 코드를 아는 친구만 들어올 수 있고, 나쁜 말은 자동으로 가려져요.'));
      body.appendChild(el('div', 'p-info', '🚧 친구 기능은 어른이 서버를 연결하면 열려요!'));
      return;
    }
    if (!S.room) {
      body.appendChild(el('div', 'p-info', `방을 만들고 초대 코드를 친구에게 알려 주세요. 최대 ${MAX_SLOTS}명이 같은 숲에서 놀 수 있어요.<br>이름(닉네임)만 보이고, 나쁜 말과 전화번호는 자동으로 가려져요.`));
      const row = el('div', 'center');
      const mk = el('button', 'p-btn green', '🏡 새 방 만들기'); mk.onclick = () => doCreate(mk);
      const jn = el('button', 'p-btn', '🔑 초대 코드로 들어가기');
      jn.onclick = async () => {
        const c = normCode(await prompt('친구에게 받은 초대 코드 6글자', ''));
        if (!c) return;
        if (!validCode(c)) { toast('초대 코드는 6글자예요'); return; }
        doJoin(c);
      };
      row.append(mk, jn); body.appendChild(row);
      return;
    }
    // 방 안
    const head = el('div', 'chat-head');
    head.appendChild(txt('span', 'chat-code', `초대 코드 ${S.room.code}`));
    const sh = el('button', 'p-btn small', '📨 친구 부르기'); sh.onclick = shareInvite; head.appendChild(sh);
    body.appendChild(head);
    const mem = el('div', 'chat-members');
    const owner = G.net.meta && G.net.meta.owner;
    const on = new Set(G.friends ? G.friends.online().map(f => f.uid) : []);
    const entries = Object.entries(G.net.members).sort((a, b) => a[1].slot - b[1].slot);
    for (const [uid, m] of entries) {
      const me = uid === G.net.uid;
      const chip = el('span', 'mem' + (me || on.has(uid) ? ' on' : ''));
      chip.appendChild(txt('span', '', (me || on.has(uid) ? '🟢 ' : '⚪ ') + (me ? S.profile.name : cleanChat(m.name).slice(0, 8) || '친구') + (uid === owner ? ' 👑' : '') + (me ? ' (나)' : '')));
      if (G.net.isOwner && !me) {
        const k = el('button', 'kick', '내보내기');
        k.onclick = async () => { k.disabled = true; try { await G.net.kick(uid); toast('방에서 내보냈어요'); } catch { toast('내보내지 못했어요'); } };
        chip.appendChild(k);
      }
      mem.appendChild(chip);
    }
    body.appendChild(mem);
    const log = el('div', 'chat-log'); log.id = 'chat-log';
    if (!G.chat.length) log.appendChild(txt('div', 'chat-empty', '아직 이야기가 없어요. 먼저 인사해 볼까요? 👋'));
    for (const c of G.chat) log.appendChild(chatLine(c));
    body.appendChild(log);
    const form = el('div', 'chat-form');
    const inp = el('input'); inp.id = 'chat-in'; inp.maxLength = 40; inp.placeholder = '하고 싶은 말'; inp.autocomplete = 'off'; inp.value = keepText;
    const send = el('button', 'p-btn green', '보내기');
    const doSend = async () => {
      const v = inp.value.trim(); if (!v) return;
      if (performance.now() - (G.lastSay || 0) < 1200) { toast('조금 천천히 보내요 🙂'); return; }
      G.lastSay = performance.now();
      inp.value = '';
      try { await G.net.say(v); } catch { toast('보내지 못했어요. 인터넷을 확인해 주세요'); inp.value = v; }
    };
    send.onclick = doSend;
    inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) doSend(); };
    form.append(inp, send); body.appendChild(form);
    const quick = el('div', 'chat-quick');
    for (const q of ['안녕 👋', '같이 놀자!', '어디야?', '우리 집 와!', '잘 자 🌙', '고마워 💖']) {
      const b = txt('button', 'chip', q);
      b.onclick = () => { inp.value = q; doSend(); };
      quick.appendChild(b);
    }
    body.appendChild(quick);
    const foot = el('div', 'center');
    if (G.net.isOwner) {
      const locked = !!(G.net.meta && G.net.meta.locked);
      const lk = el('button', 'p-btn gray small', locked ? '🔓 새 친구 받기' : '🔒 방 잠그기 (새 친구 못 들어옴)');
      lk.onclick = async () => { await G.net.setLocked(!locked); chatPanel(true); };
      foot.appendChild(lk);
    }
    const lv = el('button', 'p-btn gray small', '🚪 방 나가기');
    lv.onclick = () => {
      if (lv.dataset.sure) { lv.disabled = true; G.net.leave().then(() => { S.room = null; S.clock = G.dn.serialize(); restart('혼자 놀기로 돌아가요 🏡'); }); return; }
      lv.dataset.sure = '1'; lv.textContent = '정말 나갈까요? 한 번 더 누르면 나가요';
    };
    foot.appendChild(lv);
    body.appendChild(foot);
    setTimeout(() => { log.scrollTop = log.scrollHeight; if (hadFocus) inp.focus(); }, 0);
  };
  if (refresh) { const body = $('panel-body'); body.innerHTML = ''; build(body); }
  else { setUnread(0); openPanel('💬 친구들 단톡방', build); }
}
onPress($('btn-chat'), () => chatPanel());

// 반려동물 (종류마다 한 마리씩)
onPress($('btn-pet'), () => petListPanel());
function petListPanel() {
  openPanel('🐾 우리 집 동물들', body => {
    if (!G.pets.length) body.appendChild(el('div', 'p-info', '아직 반려동물이 없어요. 입양해 볼까요?'));
    const grid = el('div', 'grid');
    G.pets.forEach(pet => {
      const def = pet.def;
      const where = pet.sub === 'carried' ? '안고 있어요' : pet.mode === 'walk' ? '산책 중' : '집에 있어요';
      const card = el('div', 'card', `<div class="emo">${def.emo}</div><div>${pet.data.name}</div><small>${where}${pet.data.sick ? ' 🤒' : ''}</small>`);
      card.onclick = () => petInfoPanel(pet);
      grid.appendChild(card);
    });
    const mine = G.birds.mine().filter(b => !b.away);
    mine.forEach(b => grid.appendChild(el('div', 'card', `<div class="emo">${b.stage === 'egg' ? '🥚' : '🐦'}</div><div>${b.stage === 'egg' ? '까치 알' : b.name || '까치'}</div><small>${b.stage === 'egg' ? '둥지에서 기다려요' : b.stage === 'baby' ? '아기 까치' : '어른 까치'}</small>`)));
    body.appendChild(grid);
    const row = el('div', 'center');
    if (PETS.some(p => !G.pets.some(x => x.def.id === p.id))) { const ad = el('button', 'p-btn', '➕ 새 친구 입양하기'); ad.onclick = () => adoptPanel(); row.appendChild(ad); }
    if (walkers().length) { const ew = el('button', 'p-btn green', '🏠 모두 산책 끝내기'); ew.onclick = () => { closePanel(); endWalk(); }; row.appendChild(ew); }
    body.appendChild(row);
    body.appendChild(el('div', 'p-info', '같은 동물은 한 마리씩만 키울 수 있어요 (까치는 여러 마리 가능).<br>동물을 두 번 톡톡 누르면 안아 줄 수 있어요.'));
  });
}
// replace : 바꿀 펫 (다른 동물로 바꾸기)
function adoptPanel(replace = null) {
  const pickSel = { type: null, color: null };
  const owned = new Set(G.pets.filter(p => p !== replace).map(p => p.def.id));
  openPanel(replace ? `🔄 ${replace.data.name}(을)를 다른 동물로` : '🐾 반려동물 입양하기', body => {
    const grid = el('div', 'grid');
    const btn = el('button', 'p-btn', replace ? '이 동물로 바꿀래요' : '이 친구로 입양할래요');
    btn.disabled = true; btn.style.opacity = 0.5;
    PETS.filter(p => !owned.has(p.id)).forEach(p => {
      const card = el('div', 'card', `<div class="emo">${p.emo}</div><div>${p.name}</div>`);
      const sws = el('div', 'sws');
      p.colors.forEach(([cid, cname, hex]) => {
        const sw = el('button', 'sw');
        sw.style.background = cid === 'rainbow' ? 'conic-gradient(#e8433f 0 33%, #ffd84d 0 66%, #3a6bd5 0)' : hexCss(hex);
        sw.title = cname;
        sw.onclick = ev => {
          ev.stopPropagation();
          grid.querySelectorAll('.card').forEach(c => c.classList.remove('on'));
          grid.querySelectorAll('.sw').forEach(c => c.classList.remove('on'));
          card.classList.add('on'); sw.classList.add('on');
          pickSel.type = p.id; pickSel.color = cid; sfx.click();
          btn.disabled = false; btn.style.opacity = 1;
          btn.textContent = replace ? `${cname} ${p.name}(으)로 바꿀래요` : `${cname} ${p.name} 입양할래요`;
        };
        sws.appendChild(sw);
      });
      card.onclick = () => sws.firstChild.onclick({ stopPropagation() {} });
      card.appendChild(sws);
      grid.appendChild(card);
    });
    body.appendChild(grid);
    const row = el('div', 'center'); row.appendChild(btn); body.appendChild(row);
    btn.onclick = async () => {
      if (!pickSel.type) return;
      const def = PETS.find(p => p.id === pickSel.type);
      closePanel();
      const name = await prompt(`${def.name} 이름을 지어 주세요`, replace ? replace.data.name : def.name);
      const now = Date.now();
      if (replace) {
        // 이름, 배부름, 행복은 그대로 두고 동물만 바꿈
        const d = replace.data;
        if (G.carry && G.carry.pet === replace) { G.carry = null; G.avatar.holding = false; }
        const wasWalking = replace.mode === 'walk';
        const pos = replace.pos.clone();
        replace.goHome();
        if (replace.scene) replace.scene.remove(replace.root);
        G.pets = G.pets.filter(p => p !== replace);
        d.type = def.id; d.color = pickSel.color; d.name = name || d.name;
        const np = createPet(d);
        if (wasWalking) startWalk(np, true); else np.pos.copy(pos);
        toast(`${d.name}(이)가 ${def.name}(으)로 바뀌었어요! ✨`, 3200);
      } else {
        const d = { uid: uid(), type: def.id, color: pickSel.color, name: name || def.name, adoptedAt: now, lastFed: now, lastPetted: now, sick: false };
        S.pets.push(d);
        createPet(d);
        toast(`${d.name}(이)가 우리 집에 왔어요! 🏠`, 3200);
        const h = homeFor(def.id);
        if (h) setTimeout(() => toast(`꾸미기에서 ${h.emo} ${h.name}을(를) 놓아 주면 거기서 놀고 자요`, 3500), 3400);
      }
      G.house.setPets(S.pets);
      persist(); sfx.happy();
    };
  });
}
function petInfoPanel(pet) {
  const d = pet.data, def = pet.def;
  openPanel(`${def.emo} ${d.name}`, body => {
    const hf = pet.hoursSinceFed, hp = pet.hoursSincePet;
    const food = hf < 3 ? '😋 배불러요' : hf < 12 ? '🙂 조금 배고파요' : '😢 배고파요';
    const mood = hp < 3 ? '💖 행복해요' : hp < 12 ? '🙂 좋아요' : '🥺 쓰다듬어 줘요';
    body.appendChild(el('div', 'pet-stat', `<span>${food}</span><span>${mood}</span>${d.sick ? '<span>🤒 아파요 (밥 주고 쓰다듬어 주면 나아요)</span>' : ''}`));
    body.appendChild(el('div', 'p-info', `집에 있는 밥그릇을 누르면 ${def.foodName}${def.food}을(를) 챙겨 줄 수 있어요.<br>${d.name}(이)를 톡 누르면 쓰다듬고, 두 번 톡톡 누르면 안아요. 꾹 누르면 이름을 바꿔요.`));
    const row = el('div', 'center');
    const walking = pet.mode === 'walk';
    const walk = el('button', 'p-btn green', walking ? '🏠 산책 끝내기' : '🌲 산책 가기');
    walk.onclick = () => { closePanel(); walking ? endWalk(pet) : startWalk(pet); };
    const rn = el('button', 'p-btn', '✏️ 이름 바꾸기');
    rn.onclick = () => { closePanel(); renamePet(pet); };
    const ch = el('button', 'p-btn gray', '🔄 다른 동물로 바꾸기');
    ch.onclick = () => adoptPanel(pet);
    row.append(walk, rn, ch);
    body.appendChild(row);
  });
}
async function renamePet(pet) {
  const name = await prompt('새 이름을 지어 주세요', pet.data.name);
  if (name) { pet.setName(name); persist(); toast(`이제 이름은 ${name}!`); }
}
async function renameBird(b) {
  const name = await prompt('까치 이름을 지어 주세요', b.name || '까치');
  if (name) { G.birds.rename(b, name); toast(`이제 이름은 ${name}!`); }
}

// 미니게임
onPress($('btn-game'), () => openPanel('🎮 미니게임', body => {
  const grid = el('div', 'grid');
  MINI_GAMES.forEach(gm => {
    const best = (S.best && S.best[gm.id]) || 0;
    const card = el('div', 'card', `<div class="emo">${gm.emo}</div><div>${gm.name}</div><small>${gm.desc}</small><small>🏆 최고 ${best}점</small>`);
    card.onclick = () => { closePanel(); startMini(gm.id); };
    grid.appendChild(card);
  });
  body.appendChild(grid);
}));
function startMini(id) {
  if (id !== 'baseball') return;
  if (!S.best) S.best = {};
  G.paused = true;
  const root = $('mini'); root.classList.remove('hidden');
  const shirt = '#' + paletteHex(S.profile.cloth).toString(16).padStart(6, '0');
  new Baseball(root, {
    best: S.best.baseball || 0, shirt,
    onEnd: score => { S.best.baseball = Math.max(S.best.baseball || 0, score); persist(); },
    onExit: () => { root.classList.add('hidden'); G.paused = false; },
  });
}

// ───────── 집 넓히기 (비닐하우스, 마당) ─────────
onPress($('btn-expand'), () => expandPanel());
function expandPanel() {
  const E = S.expand;
  openPanel('➕ 집 넓히기', body => {
    const grid = el('div', 'grid');
    const card = (emo, name, desc, done, onBuild) => {
      const c = el('div', 'card' + (done ? ' on' : ''));
      c.appendChild(el('div', 'emo', emo));
      const t = el('div', ''); t.textContent = name; c.appendChild(t);
      const d = el('small', ''); d.textContent = desc; c.appendChild(d);
      const b = el('button', 'p-btn' + (done ? ' gray' : ' green'), done ? '✔ 있어요' : '짓기');
      b.disabled = done; b.onclick = onBuild; c.appendChild(b);
      grid.appendChild(c);
    };
    card('🌿', '별장 비닐하우스', '집 뒤 떨어진 곳에 유리 별장을 지어요. 온실, 꽃방, 새 방이 있어요', !!E.green, () => {
      G.house.setGreen(true); G.world.setGreenhouse(true);
      S.windows.g = S.windows.g || { open: false, cur: true }; S.windows.g2 = S.windows.g2 || { open: false, cur: true }; applyWindowState();
      sfx.happy(); closePanel(); toast('별장 비닐하우스를 지었어요! 🌿 밖에 나가서 집 뒤로 가 보세요', 3800);
    });
    card('🏡', '마당', '집 앞 울타리. 현관문을 열어 두면 동물들이 마당에 나와 놀아요', !!E.yard, () => {
      E.yard = true; E.frontOpen = true; G.world.setYard(true); G.wild.syncYard(S.yardSparrows || 0, G.world.yardRect); persist();
      sfx.happy(); closePanel(); toast('마당을 만들었어요! 🏡 현관문이 열려 있으면 동물들이 마당에 나가요', 3800);
    });
    body.appendChild(grid);
    if (E.yard) {
      const row = el('div', 'center');
      const b = el('button', 'p-btn' + (E.frontOpen ? ' green' : ' gray'), E.frontOpen ? '🚪 현관문 열려 있어요 (동물이 마당에 나가요)' : '🚪 현관문 닫혀 있어요');
      b.onclick = () => { E.frontOpen = !E.frontOpen; persist(); sfx.door(); if (!E.frontOpen) yardTick(true); expandPanel(); };
      row.appendChild(b); body.appendChild(row);
    }
    body.appendChild(el('div', 'p-info', '집 안의 문짝을 톡 누르면 열리고 닫혀요. 닫힌 문으로는 동물이 못 지나가요.<br>숲 연못의 오리를 두 번 톡톡 누르면 안을 수 있고, 아기 오리들은 따라와요.'));
  });
}
// 마당 : 현관문이 열려 있으면 집 동물이 가끔 마당에 나가고, 밤이나 문을 닫으면 들어옴
function yardTick(force = false) {
  if (!G.pets) return;
  const E = S.expand || {};
  // 낮에 가끔 참새가 마당에 내려앉음 (한 번 들어오면 스스로는 못 나감, 최대 6마리)
  if (E.yard && G.world.yard && !G.dn.isNight && !G.weather.raining && (S.yardSparrows || 0) < 6 && Math.random() < 0.015) {
    G.wild.yardLand(G.world.yardRect); S.yardSparrows = G.wild.yardBirds.length; persist();
    if (G.mode === 'forest' && Math.hypot(G.player.pos.x - G.world.door.x, G.player.pos.z - G.world.door.z) < 25) toast('🐦 참새가 마당에 내려앉았어요. 울타리 안에서 놀아요');
  }
  const can = E.yard && E.frontOpen && !G.dn.isNight && G.world.yard;
  for (const pt of G.pets) {
    if (pt.sub === 'carried' || pt.mode === 'walk') continue;
    if (pt.mode === 'yard' && (!can || force || Math.random() < 0.06)) {
      pt.goHome(); pt.setScene(G.house.scene); pt.pos.set(rand(-1, 1), 0, ROOM.d / 2 - 1.4);
    } else if (pt.mode === 'home' && can && !['sleep', 'toBed', 'eat', 'toBowl', 'inHome'].includes(pt.sub) && G.house.path(G.house.roomOf(pt.pos), G.house.roomById('living')) && Math.random() < 0.12) {
      pt.mode = 'yard'; pt.sub = 'idle'; pt.timer = 0.5; pt.skipItem = null;
      pt.setScene(G.forest);
      pt.pos.set(G.world.door.x + rand(-1, 1), 0, G.world.door.z + 0.6); pt.pos.y = height(pt.pos.x, pt.pos.z);
      if (G.mode === 'house') toast(`${pt.data.name}(이)가 마당에 놀러 나갔어요 🏡`);
    }
  }
}
// 방생했거나 창문으로 나간 내 까치를 숲에 보이게 (색과 이름 그대로)
function syncFreeBirds(at = null) {
  if (!G.wild || !S.freeBirds) return;
  const want = new Map();
  for (const f of S.freeBirds) want.set(f.uid, f);
  for (const b of S.birds) if (b.kind === 'magpie' && !b.guest && b.away) want.set(b.uid, b);
  const have = new Map(G.wild.magpies.filter(m => m.mine).map(m => [m.mine, m]));
  for (const [id, mp] of have) {
    if (!want.has(id)) { G.wild.group.remove(mp.m); G.wild.magpies.splice(G.wild.magpies.indexOf(mp), 1); continue; }
    const w = want.get(id);
    if (w.color !== mp.color) { w.color = mp.color; persist(); } // 숲에서 열매로 물들이면 저장
  }
  for (const [id, w] of want) {
    if (have.has(id)) continue;
    const from = at || (w.away ? windowWorld(w.awayKey || 'b') : new THREE.Vector3(G.world.door.x, 3, G.world.door.z + 1));
    const mp = G.wild.release('magpie', w.color, from, true);
    mp.mine = id; mp.name = w.name || '';
    mp.label = makeLabel(w.name || '내 까치', '#ffffff', 'rgba(110,150,220,0.85)');
    mp.label.position.y = 0.75; mp.label.scale.multiplyScalar(0.55);
    mp.m.add(mp.label);
  }
}

// 26.12.6 따님 : 밖 까치는 가장 최근에 나온 15마리만. 오래된 까치부터 날아가서 영영 사라짐 (이름표 까치도, 집 안 까치는 빼고)
// 나온 시각 : 숲 까치 bornAt, 내보낸 까치 outAt, 창문으로 나간 까치 awayAt. 예전에 나가 시각이 없는 까치는 가장 오래된 것으로 봄
const OUT_MAGPIES = 15;
function trimOutsideMagpies() {
  if (!G.wild) return;
  const all = G.wild.magpies;
  const over = all.length - OUT_MAGPIES;
  if (over <= 0) return;
  const outAt = mp => {
    if (!mp.mine) return mp.bornAt || 0;
    const f = S.freeBirds.find(x => x.uid === mp.mine) || S.birds.find(b => b.uid === mp.mine);
    return f ? (f.outAt || f.awayAt || 0) : 0;
  };
  const old = all.slice().sort((a, b) => outAt(a) - outAt(b)).slice(0, over);
  let gone = 0;
  for (const mp of old) {
    if (!G.wild.dropMagpie(mp)) continue; // 친구 폰이 움직이는 숲 까치는 그 폰이 줄임
    if (mp.mine) {
      S.freeBirds = S.freeBirds.filter(f => f.uid !== mp.mine);
      const aw = S.birds.find(b => b.uid === mp.mine && b.away);
      if (aw) G.birds.remove(aw);
    }
    gone++;
  }
  if (gone) persist();
}

// 창문 (집 안에서)
onPress($('btn-window'), () => windowPanel());
onPress($('btn-map'), () => mapPanel());
// 메뉴 (집 안) : 아기 까치 모두 안기, 이 방 까치 내보내기, 참새 모두 안기
onPress($('btn-menu'), () => menuPanel());
function carryMany(list, what) {
  if (!list.length) { toast(`집 안에 ${what}(이)가 없어요`); return; }
  if (!pickUp({ kind: 'homes', obj: list[0].root, views: list })) return;
  list.forEach(v => G.birds.take(v));
  closePanel();
  toast(`${what} ${list.length}마리를 안았어요 🤗`);
}
// 26.12.6 따님 : 그 색 까치 모두 안기 (밖에 있는 그 색 까치 + 집 안의 그 색 까치, 아기 포함, 알 제외)
function carryColor(color) {
  const nm = `${MAGPIE_COLORS[color].name}색 까치`;
  if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
  const list = G.birds.viewsOf(b => b.kind === 'magpie' && b.color === color && b.stage !== 'egg');
  let outN = 0;
  for (const mp of (G.wild ? G.wild.magpies.slice() : [])) {
    if (mp.color !== color) continue;
    const d = G.wild.takeBird(mp.m); if (!d) continue;
    let name = d.name || '';
    if (d.mine) {
      S.freeBirds = S.freeBirds.filter(f => f.uid !== d.mine);
      const aw = S.birds.find(b => b.uid === d.mine);
      if (aw) { name = aw.name || name; G.birds.remove(aw); }
    }
    const b = G.birds.addBird('magpie', color, { name });
    const v = G.birds.buildView(b); v.root.position.copy(G.player.pos);
    list.push(v); outN++;
  }
  if (!list.length) { toast(`${nm}(이)가 밖에도 집에도 없어요`); return; }
  if (!pickUp({ kind: 'homes', obj: list[0].root, views: list })) return;
  list.forEach(v => G.birds.take(v));
  closePanel(); persist();
  toast(outN ? `${nm} ${list.length}마리를 안았어요 🤗 (밖에서 ${outN}마리 날아왔어요)` : `${nm} ${list.length}마리를 안았어요 🤗`, 3200);
}
function menuPanel() {
  const room = G.house.roomOf(G.player.pos);
  openPanel('📋 메뉴', body => {
    const col = el('div', ''); col.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    const btn = (label, fn) => { const b = el('button', 'p-btn green', label); b.style.cssText = 'font-size:17px;padding:12px'; b.onclick = fn; col.appendChild(b); return b; };
    btn('🐣 아기 까치 모두 안기', () => carryMany(G.birds.viewsOf(b => b.kind === 'magpie' && b.stage === 'baby'), '아기 까치'));
    btn(`🪟 이 방 까치 내보내기${room ? ` (${room.name})` : ''}`, () => {
      const n = room ? G.birds.adultsIn(room).length : 0;
      if (!n) { toast('이 방에는 어른 까치가 없어요'); return; }
      body.innerHTML = '';
      const q = el('div', 'p-info'); q.style.cssText = 'font-size:20px;text-align:center;font-weight:bold';
      q.textContent = `진짜요? ${room.name}의 어른 까치 ${n}마리가 밖으로 나가요`;
      const row = el('div', 'center'); row.style.cssText += ';gap:10px;margin-top:10px';
      const yes = el('button', 'p-btn green', '네'), no = el('button', 'p-btn gray', '아니요');
      yes.style.cssText = no.style.cssText = 'font-size:18px;padding:12px 28px';
      yes.onclick = () => { const k = G.birds.sendOut(room); closePanel(); sfx.happy(); toast(`🐦 까치 ${k}마리를 밖으로 내보냈어요. 숲에서 만날 수 있어요`, 3200); };
      no.onclick = () => menuPanel();
      row.append(yes, no); body.append(q, row);
    });
    btn('🐦 참새 모두 안기', () => carryMany(G.birds.viewsOf(b => b.kind === 'sparrow'), '참새'));
    for (const [c, e] of [['teal', '🩵'], ['mint', '💚'], ['beige', '🤎']]) btn(`${e} ${MAGPIE_COLORS[c].name}색 까치 안기`, () => carryColor(c));
    body.appendChild(col);
    body.appendChild(el('div', 'p-info', '알과 아기 까치는 내보내지 않아요. 색깔 까치 안기는 밖에 있는 그 색 까치와 집 안의 그 색 까치(아기도)를 모두 안아요. 안은 새는 ⬇️ 내려놓기로 놓아 줘요.'));
  });
}
const WIN_NAMES = { fl: '거실 왼쪽 창문', fr: '거실 오른쪽 창문', l: '작은방 창문', r: '작은방 2 옆 창문', b: '작은방 2 뒤 창문', g2: '별장 꽃방 창문', g: '별장 새 방 창문' };
function windowPanel() {
  openPanel('🪟 창문과 커튼', body => {
    const list = el('div', '');
    list.style.cssText = 'display:flex;flex-direction:column;gap:6px';
    for (const [k, nm] of Object.entries(WIN_NAMES)) {
      if (k.startsWith('g') && !(S.expand && S.expand.green)) continue;
      const st = S.windows[k];
      const row = el('div', 'center');
      row.style.cssText += ';justify-content:space-between;gap:6px';
      const lb = el('span', '', nm); lb.style.cssText = 'min-width:110px;font-weight:bold';
      const w = el('button', 'p-btn' + (st.open ? ' green' : ' gray'), st.open ? '🪟 열림' : '🪟 닫힘');
      w.onclick = () => { st.open = !st.open; sfx.click(); applyWindowState(); windowPanel(); };
      const c = el('button', 'p-btn' + (st.cur ? ' green' : ' gray'), st.cur ? '커튼 열림' : '커튼 닫힘');
      c.onclick = () => { st.cur = !st.cur; sfx.click(); applyWindowState(); windowPanel(); };
      row.append(lb, w, c); list.appendChild(row);
    }
    body.appendChild(list);
    body.appendChild(el('div', 'p-info', '창문을 열면 그 방에 있는 참새가 밖으로 날아가요. 창문과 커튼이 다 열려 있으면 그 방의 까치도 날아갈 수 있어요.<br>창문으로 나간 새는 돌아오지 않아요. 숲에서 만날 수 있어요.'));
  });
}
function toggleWindowTap(key) {
  const st = S.windows[key];
  if (!st.cur) st.cur = true; else st.open = !st.open;
  sfx.click(); applyWindowState();
  toast(!st.cur ? '커튼을 닫았어요' : st.open ? '창문을 열었어요 🌿' : '창문을 닫았어요');
}

// 탈것
onPress($('btn-ride'), () => {
  if (G.mode === 'house') { toast('탈것은 밖에서 탈 수 있어요'); return; }
  if (G.player.riding === 'boat') { toast('배에서 내린 다음 골라요 ⛵ 물가에서 내리기를 눌러요'); return; }
  openPanel('🚲 탈것', body => {
    const grid = el('div', 'grid');
    VEHICLES.filter(v => !v.hidden).forEach(v => {
      const card = el('div', 'card' + (G.player.riding === v.id ? ' on' : ''), `<div class="emo">${v.emo}</div><div>${v.name}</div>`);
      card.onclick = () => {
        closePanel(); sfx.click();
        G.player.mount(v.id);
        if (v.id === 'plane') { sfx.plane(); toast('⬆️ 버튼으로 하늘로 올라가요!'); }
        if (v.id === 'car') { const n = Math.min(4, walkers().filter(w => w.sub !== 'perch').length); toast(n ? `🚗 부릉부릉! 동물 ${n}마리가 뒷자리에 탔어요. 도로에서는 더 빨라요` : '🚗 부릉부릉! 도로에서는 더 빨라요', 3500); }
        refreshButtons();
      };
      grid.appendChild(card);
    });
    body.appendChild(grid);
    if (G.player.riding) { const r = el('div', 'center'); const b = el('button', 'p-btn gray', '내리기'); b.onclick = () => { closePanel(); $('btn-dismount').dispatchEvent(new PointerEvent('pointerdown')); }; r.appendChild(b); body.appendChild(r); }
  });
});

// 설정
onPress($('btn-setting'), () => openPanel('⚙️ 설정', body => {
  const row = el('div', 'center');
  const re = el('button', 'p-btn', '👗 캐릭터와 집 다시 꾸미기');
  re.onclick = () => {
    closePanel();
    G.prevMode = G.mode; G.mode = 'customize';
    Object.assign(draft, S.profile);
    $('in-name').value = draft.name; $('in-house').value = draft.houseName;
    buildCustomize(); rebuildPreview(); setPreviewOffset();
    $('customize').classList.remove('hidden');
    $('hud').classList.add('hidden');
  };
  const night = el('button', 'p-btn gray', '🌙 테스트 : 지금 밤으로');
  night.onclick = () => { closePanel(); G.dn.forceNight(); };
  const gfx = el('button', 'p-btn gray', GFX.level === 'high' ? '✨ 그래픽 : 예쁘게 (폰이 느리면 눌러요)' : '⚡ 그래픽 : 빠르게 (누르면 예쁘게)');
  gfx.onclick = () => { persist(); setGfx(GFX.level === 'high' ? 'low' : 'high'); location.reload(); };
  const wbtn = el('button', 'p-btn gray', `${G.weather.info.icon} 테스트 : 날씨 바꾸기`);
  wbtn.onclick = () => { const ks = Object.keys(WEATHERS); G.weather.override = ks[(ks.indexOf(G.weather.kind) + 1) % ks.length]; closePanel(); };
  row.append(re, night, gfx, wbtn);
  body.appendChild(row);
  body.appendChild(el('div', 'p-info', '밤은 25분마다 와요. 모두 자면 바로 아침이 되고, 안 자면 5분 뒤에 아침이 돼요.'));
}));

// ───────── 집 꾸미기 ─────────
let furnColor = FURN_COLORS[0];
function buildCatalog() {
  const cat = $('catalog'); cat.innerHTML = '';
  const cols = el('div', ''); cols.style.cssText = 'display:flex;flex-direction:column;gap:4px;justify-content:center;flex:none';
  const r1 = el('div', ''), r2 = el('div', '');
  r1.style.cssText = r2.style.cssText = 'display:flex;gap:4px';
  FURN_COLORS.forEach((c, i) => {
    const s = el('button', 'sw' + (c === furnColor ? ' on' : ''));
    s.style.cssText += ';width:22px;height:22px;border-width:2px;background:' + hexCss(c);
    s.onclick = () => { furnColor = c; sfx.click(); buildCatalog(); if (G.house.selected) recolorSelected(c); };
    (i < 4 ? r1 : r2).appendChild(s);
  });
  cols.append(r1, r2); cat.appendChild(cols);
  [...FURNITURE, ...PET_HOMES].forEach(f => {
    const b = el('button', 'cat-item' + (f.for ? ' pet-home' : ''), `${f.emo}<small>${f.name}</small>`);
    b.onclick = () => {
      const s = G.house.freeSpot(G.player.pos);
      const item = G.house.addItem({ uid: uid(), id: f.id, color: furnColor, x: s.x, z: s.z, rot: 0 });
      G.house.select(item); sfx.place();
      $('deco-edit').classList.remove('hidden');
    };
    cat.appendChild(b);
  });
}
function recolorSelected(c) { G.house.select(G.house.recolor(G.house.selected, c)); persist(); }
function setDeco(on) {
  G.deco = on;
  $('catalog').classList.toggle('hidden', !on);
  $('btn-deco').classList.toggle('hidden', on);
  $('deco-edit').classList.toggle('hidden', !on);
  if (!on && G.house) G.house.select(null);
  $('btn-jump').parentElement.style.visibility = on ? 'hidden' : '';
  $('btn-game').style.visibility = on ? 'hidden' : '';
}
onPress($('btn-deco'), () => { setDeco(true); toast('가구를 골라 놓고, 끌어서 옮겨요'); });
onPress($('btn-deco-done'), () => { setDeco(false); persist(); toast('예쁘게 꾸몄어요! 💕'); });
onPress($('btn-rot'), () => { const g = G.house.selected; if (!g) return; g.rotation.y += Math.PI / 4; g.userData.data.rot = g.rotation.y; sfx.place(); persist(); });
onPress($('btn-del'), () => { const g = G.house.selected; if (!g) return; if (G.house.removeItem(g)) { G.house.select(null); sfx.click(); } });

// ───────── 터치 (쓰다듬기, 밥그릇, 침대, 가구) ─────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function hit(x, y, objs) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(objs, true)[0] || null;
}
const ownerOf = (obj, roots) => { while (obj) { if (roots.includes(obj)) return obj; obj = obj.parent; } return null; };
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

let lastTap = { o: null, t: 0, x: 0, y: 0 };
const near = (pos, d) => Math.hypot(G.player.pos.x - pos.x, G.player.pos.z - pos.z) < d;
// 26.12.10 동굴 광석 캐기 : 톡톡톡 세 번
function mineOre(o) {
  if (!near(o.position, 3.4)) { toast('반짝이는 돌에 가까이 가요 ⛏️'); return; }
  const r = G.cave.hitOre(o); if (!r) return;
  G.player.yaw = Math.atan2(o.position.x - G.player.pos.x, o.position.z - G.player.pos.z);
  sfx.bat();
  if (!r.done) { if (r.left === 2) toast('⛏️ 톡! 두 번 더'); return; }
  const k = ORES[r.kind];
  sfx.happy();
  toast(`${k.emo} ${k.name}(을)를 캤어요! 🛍️ 봉지에 쏙 (${r.count}개)`, 3000);
  persist();
}
input.handlers.tap = (x, y) => {
  if (G.mode === 'customize' || !G.built) return;
  unlockAudio();
  if (G.mode === 'visit') {
    if (!G.visit) return;
    const h = hit(x, y, [...G.visit.pets.roots(), ...G.visit.birds.tapTargets()]);
    if (h) { sfx.tweet(0.06); toast('친구 집 동물은 데려갈 수 없어요. 눈으로만 귀여워해요 💕'); }
    return;
  }
  const scene = G.mode === 'house' ? G.house.scene : G.mode === 'cave' ? G.cave.scene : G.forest;
  const petRoots = G.pets.filter(p => p.scene === scene && p.sub !== 'carried').map(p => p.root);
  const targets = [...petRoots];
  let birdRoots = [], wildRoots = [], seaRoots = [];
  if (G.mode === 'house') {
    if (G.house.bowlMesh) targets.push(G.house.bowlMesh);
    if (!G.deco) {
      const bed = G.house.bedItem(); if (bed) targets.push(bed);
      birdRoots = G.birds.tapTargets(); targets.push(...birdRoots);
      targets.push(...Object.values(G.house.wins).map(w => w.group));
      targets.push(...(G.house.doorMeshes || []).map(d => d.root));
      targets.push(...G.ducks.tapTargets());
      targets.push(...G.house.items.filter(i => i.userData.kind === 'nest')); // 둥지 : 알 놓기, 톡톡 하면 알 들기
      targets.push(...G.house.items.filter(i => i.userData.kind === 'storebox' || i.userData.kind === 'tank')); // 26.12.10 보관 상자, 수조
    }
    if (G.deco) targets.push(...G.house.items);
  } else if (G.mode === 'cave') targets.push(...G.cave.tapTargets());
  else if (G.place === 'sea') { seaRoots = G.sea.tapTargets(); targets.push(...seaRoots); }
  else { wildRoots = [...G.wild.tapTargets(), ...G.berries.tapTargets(), ...G.dand.tapTargets()]; targets.push(...wildRoots); }
  if (G.mode === 'house' && !G.deco) targets.push(...G.house.items.filter(i => i.userData.kind === 'sapling'));
  const now = performance.now();
  // 두 번째 톡은 동물이 움직여도 같은 자리면 같은 대상으로
  let o, dbl = false;
  if (lastTap.o && now - lastTap.t < 420 && Math.hypot(x - lastTap.x, y - lastTap.y) < 45 && targets.includes(lastTap.o)) { o = lastTap.o; dbl = true; }
  else {
    const h = hit(x, y, targets);
    if (!h) { if (G.deco) G.house.select(null); lastTap = { o: null, t: 0 }; return; }
    o = ownerOf(h.object, targets);
  }
  lastTap = { o: dbl ? null : o, t: now, x, y };
  if (o && o.userData.ore) { mineOre(o); return; }
  if (o && o.userData.kind === 'tank' && G.mode === 'house' && !G.deco) { if (!near(o.position, 4)) { toast('수조에 가까이 가요 🐠'); return; } sfx.splash(); tankPanel(); return; }
  if (o && o.userData.kind === 'storebox' && G.mode === 'house' && !G.deco) { if (!near(o.position, 4)) { toast('보관 상자에 가까이 가요 🗃️'); return; } sfx.door(); boxPanel(); return; }

  const pet = G.pets.find(p => p.root === o);
  if (pet) {
    if (!near(pet.pos, 6)) { toast(`${pet.data.name}(이)에게 가까이 가요`); return; }
    if (!dbl) { pet.pat(); return; }
    // 두 번 톡톡 : 앵무새는 팔 ↔ 바닥, 다른 동물은 안기
    if (pet.def.id === 'parrot' && pet.mode === 'walk' && (pet.sub === 'perch' || pet.groundWalk)) { const m = pet.toggleGround(); if (m) toast(m); return; }
    if (pickUp({ kind: 'pet', pet })) { pet.pickUp(); toast(`${pet.data.name}(을)를 안았어요 🤗`); }
    return;
  }
  if (birdRoots.includes(o)) {
    const v = G.birds.viewOfRoot(o);
    if (!v) return;
    if (G.carry && G.carry.kind === 'berry' && v.b.kind === 'magpie' && v.b.stage !== 'egg') { useBerryOn(col => G.birds.dye(v.b, col), v.b.name || '까치'); return; }
    if (G.carry && G.carry.kind === 'dandelion') {
      if (v.b.kind === 'magpie' && v.b.stage === 'baby') {
        if (v.b.forever) { toast(`${v.b.name || '아기 까치'}(은)는 벌써 계속 아기예요 🌼`); return; }
        if (G.carry.obj.parent) G.carry.obj.parent.remove(G.carry.obj);
        G.carry = null; G.avatar.holding = false; refreshButtons();
        G.birds.keepBaby(v.b); sfx.happy();
        toast(`🌼 ${v.b.name || '아기 까치'}(은)는 이제 계속 아기 까치로 남아요`, 3500); persist();
      } else toast('민들레는 아기 까치에게만 줄 수 있어요 🌼');
      return;
    }
    if (v.b.stage === 'egg') {
      // 26.11.29 B : 두 번 톡톡 하면 알 들기 (다른 둥지로 옮길 수 있음)
      if (dbl) { if (pickUp({ kind: 'egg', obj: v.root, view: v, data: { color: v.b.color } })) { G.birds.take(v); G.birds.layoutEggs(); toast('알을 들었어요 🥚 둥지를 톡 누르거나 🪺 둥지에 놓기', 3200); } return; }
      toast(`아기 까치가 태어나기까지 ${G.birds.minsLeft(v.b)}분 남았어요 🥚 두 번 톡톡 하면 들 수 있어요`); return;
    }
    if (dbl) { if (pickUp({ kind: 'home', obj: v.root, view: v })) { G.birds.take(v); toast(`${v.b.name || '새'}(을)를 안았어요 🤗`); } }
    else { sfx.tweet(0.06); G.floatH.add('💗', v.root.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0.4); }
    return;
  }
  if (G.mode === 'house' && G.ducks.famOfMesh(o)) {
    if (!dbl) { sfx.quack ? sfx.quack(0.1) : sfx.tweet(0.05); return; }
    if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
    const fam = G.ducks.take(G.ducks.famOfMesh(o));
    if (fam && pickUp({ kind: 'duck', obj: fam.mom, babies: fam.babies })) { moveCarryTo(G.house.scene); toast(fam.babies.length ? '오리를 안았어요. 아기 오리들이 따라와요 🦆' : '오리를 안았어요 🦆'); persist(); }
    return;
  }
  if (seaRoots.includes(o)) {
    const at = o.getWorldPosition(new THREE.Vector3());
    if (!near(at, 5)) { toast('조금 더 가까이 가요'); return; }
    if (o.userData.chest) { sfx.happy(); toast(G.sea.openChest() ? '✨ 보물 상자를 열었어요! 반짝이는 진주가 들어 있어요' : '보물 상자를 닫았어요'); return; }
    if (o.userData.clam) {
      if (!near(o.getWorldPosition(new THREE.Vector3()), 6)) { toast('조개에 조금 더 가까이 가요 🐚'); return; }
      if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
      if (G.player.riding) { toast('탈것에서 내려서 주워요'); return; }
      if (!G.sea.pickClam(o)) return;
      const sm = makeShellMesh(o.children[0] && o.children[0].material.color ? o.children[0].material.color.getHex() : 0xfff0e0); G.forest.add(sm);
      pickUp({ kind: 'item', obj: sm, data: { key: 'shell' } });
      toast('🐚 조개를 들었어요! 🛍️ 봉지에 넣기를 누르면 가져가요', 3200); persist();
    }
    return;
  }
  if (wildRoots.includes(o) && G.wild.isDuck(o)) {
    if (!near(o.position, 22)) { toast('연못에 조금 더 가까이 가요'); return; }
    if (!dbl) { if (sfx.quack) sfx.quack(0.1); return; }
    if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
    const fam = G.wild.takeDuck(o);
    if (fam && pickUp({ kind: 'duck', obj: fam.mom, babies: fam.babies })) { moveCarryTo(G.forest); toast(fam.babies.length ? `오리를 안았어요! 아기 오리 ${fam.babies.length}마리가 따라와요 🦆` : '오리를 안았어요 🦆 집 연못에 풀어 줄 수 있어요', 3500); }
    return;
  }
  if (wildRoots.includes(o)) {
    if (o.userData.berry) {
      if (!near(o.getWorldPosition(new THREE.Vector3()), 6)) { toast('열매 나무에 조금 더 가까이 가요'); return; }
      if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
      const color = G.berries.pick(o);
      if (!color) return;
      const bm = makeBerryMesh(color); G.forest.add(bm);
      pickUp({ kind: 'berry', obj: bm, data: { color } });
      toast(`${BERRY_NAMES[color]} 열매를 땄어요! 까치를 톡 누르면 까치 색이 바뀌어요`, 3500);
      persist();
      return;
    }
    if (G.carry && G.carry.kind === 'berry' && G.wild.magpies.some(m => m.m === o)) {
      if (!near(o.position, 8)) { toast('까치에게 조금 더 가까이 가요'); return; }
      useBerryOn(col => G.wild.dye(o, col), '까치'); return;
    }
    if (o.userData.dandelion) {
      if (!near(o.position, 6)) { toast('민들레에 조금 더 가까이 가요 🌼'); return; }
      if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
      if (!G.dand.pick(o)) return;
      const dm = makeDandelionMesh(); G.forest.add(dm);
      pickUp({ kind: 'dandelion', obj: dm });
      toast('🌼 민들레를 땄어요! 집에서 아기 까치를 톡 누르면 계속 아기로 남아요', 3800);
      persist();
      return;
    }
    if (o.userData.wildEgg) {
      if (!near(o.getWorldPosition(new THREE.Vector3()), 8)) { toast('알에 조금 더 가까이 가요'); return; }
      if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
      const data = G.wild.takeEgg(o);
      const egg = makeEgg(); G.forest.add(egg);
      pickUp({ kind: 'egg', obj: egg, data });
      toast('까치 알을 들었어요! 집에 가서 🪺 둥지에 놓아요', 3500);
      return;
    }
    if (!near(o.position, 5)) { toast('조금 더 가까이 가요'); return; }
    if (dbl) {
      const data = G.wild.takeBird(o);
      if (data && data.mine) {
        // 방생했거나 창문으로 나간 내 까치
        S.freeBirds = S.freeBirds.filter(f => f.uid !== data.mine);
        const away = S.birds.find(b => b.uid === data.mine);
        if (away) G.birds.remove(away);
        persist();
      }
      if (data) { G.forest.add(o); if (pickUp({ kind: 'wild', obj: o, data })) toast(data.kind === 'magpie' ? '까치를 안았어요! 집에 데려가면 함께 살아요' : '참새를 안았어요 🐦'); }
    } else sfx.tweet(0.05);
    return;
  }
  if (o === G.house.bowlMesh) {
    if (!G.pets.length) { toast('먼저 반려동물을 입양해요'); return; }
    if (G.house.bowlFull) toast('밥그릇이 벌써 가득해요');
    else { G.house.fillBowl(G.pets.length); sfx.eat(); toast(G.pets.length > 1 ? '모두 먹을 만큼 밥을 담았어요. 배고프면 먹을 거예요' : `${G.pets[0].def.foodName}${G.pets[0].def.food}을(를) 담았어요. 배고프면 먹을 거예요`); }
    return;
  }
  if (G.deco) { G.house.select(o); return; }
  if (o && o.userData.kind === 'nest') {
    if (G.carry && G.carry.kind === 'egg') { placeEgg(o); return; }
    // 알이 작아서 둥지를 눌러도 알을 들 수 있음
    const eggs = G.birds.viewsOf(b => b.stage === 'egg' && b.nest === o.userData.data.uid);
    if (!eggs.length) { toast('빈 둥지예요 🪺 숲의 둥지에서 알을 가져와요'); return; }
    if (!dbl) { toast(`알 ${eggs.length}개 🥚 ${G.birds.minsLeft(eggs[0].b)}분 뒤에 태어나요. 두 번 톡톡 하면 들 수 있어요`); return; }
    if (G.carry) { toast('먼저 들고 있는 걸 내려놓아요'); return; }
    const v = eggs[eggs.length - 1];
    if (pickUp({ kind: 'egg', obj: v.root, view: v, data: { color: v.b.color } })) { G.birds.take(v); G.birds.layoutEggs(); toast('알을 들었어요 🥚 둥지를 톡 누르거나 🪺 둥지에 놓기', 3200); }
    return;
  }
  if (o && o.userData.door) { const open = G.house.toggleDoor(o.userData.door); sfx.door(); toast(open ? '문을 열었어요 🚪' : '문을 닫았어요 🚪 동물들이 못 지나가요'); return; }
  if (o && o.userData.win) { toggleWindowTap(o.userData.win); return; }
  if (o && o.userData.kind === 'sapling') { waterSapling(o); return; }
  if (o && o.userData.kind === 'bed') sleep();
};
input.handlers.longpress = (x, y) => {
  if (G.mode === 'customize' || !G.built) return;
  const scene = G.mode === 'house' ? G.house.scene : G.mode === 'cave' ? G.cave.scene : G.forest;
  const roots = G.pets.filter(p => p.scene === scene).map(p => p.root);
  const birdRoots = G.mode === 'house' ? G.birds.tapTargets() : [];
  const winRoots = G.mode === 'house' ? Object.values(G.house.wins).map(w => w.group) : [];
  const all = [...roots, ...birdRoots, ...winRoots];
  const h = hit(x, y, all);
  if (!h) return;
  const o = ownerOf(h.object, all);
  const pet = G.pets.find(p => p.root === o);
  if (pet) { renamePet(pet); return; }
  const v = G.birds.viewOfRoot(o);
  if (v && v.b.stage !== 'egg' && v.b.kind === 'magpie') { renameBird(v.b); return; }
  if (o && o.userData.win) { const st = S.windows[o.userData.win]; st.cur = !st.cur; sfx.click(); applyWindowState(); toast(st.cur ? '커튼을 열었어요' : '커튼을 닫았어요'); }
};
input.handlers.dragStart = (x, y) => {
  if (G.mode !== 'house' || !G.deco) return false;
  const h = hit(x, y, G.house.items);
  if (!h) return false;
  const o = ownerOf(h.object, G.house.items);
  G.house.select(o);
  G.drag = o;
  return true;
};
input.handlers.dragMove = (x, y) => {
  if (!G.drag) return;
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(floorPlane, p)) {
    G.drag.position.x = p.x; G.drag.position.z = p.z;
    G.house.clampItem(G.drag.position);
  }
};
input.handlers.dragEnd = () => {
  if (!G.drag) return;
  const d = G.drag.userData.data; d.x = G.drag.position.x; d.z = G.drag.position.z;
  G.drag = null; sfx.place(); persist();
};

// ───────── 매 프레임 ─────────
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const camRay = new THREE.Ray(), camBox = new THREE.Box3(), camHit = new THREE.Vector3();
let clockTick = 0;

function frame() {
  requestAnimationFrame(frame);
  if (G.paused) { clock.getDelta(); return; } // 미니게임 중에는 숲을 멈춤
  const dt = Math.min(clock.getDelta(), 0.05);
  G.t += dt;
  const look = input.takeLook();

  if (G.mode === 'customize' || !G.built) {
    preview.yaw += look.dx * 0.01 + dt * 0.25;
    if (preview.avatar) { preview.avatar.root.rotation.y = preview.yaw; preview.avatar.update(dt, 0, false); }
    camera.position.set(0, 1.45, 4.6);
    camera.lookAt(0, 0.95, 0);
    renderer.render(preview.scene, camera);
    return;
  }

  const p = G.player;
  const mv = (G.sleeping) ? { x: 0, y: 0, mag: 0 } : input.getMove();
  G.dn.update(p.pos);
  const night = G.dn.night;
  G.weather.update(dt, G.mode === 'forest' ? camera.position : p.pos);
  updatePets(dt);
  G.birds.update(dt);
  G.ducks.update(dt);

  if (G.mode === 'forest') {
    G.camYaw -= look.dx * 0.006;
    G.camPitch = clamp(G.camPitch + look.dy * 0.004, 0.05, 1.2);
    p.update(dt, mv, G.camYaw, p.riding === 'boat' ? boatEnv : G.world);
    if (p.riding === 'boat') { p.pos.y = BOAT_Y + Math.sin(G.t * 1.4) * 0.05; walkers().forEach(w => w.sitInCar(p)); fishUpdate(dt); }
    if (p.riding === 'car') walkers().forEach(w => w.sitInCar(p)); // 차가 움직인 뒤 뒷자리에 딱 붙게
    pushFromAnimals(G.forest, G.wild.groundCircles());
    updatePlace(p.pos.x);
    G.world.update(dt, G.t, night);
    G.road.update(night);
    if (G.place === 'sea') {
      G.world.fireflies.visible = false;
      G.sea.update(dt, G.t, night);
      G.wild.update(dt, FAR); // 숲 동물은 계속 (친구들이 숲에 있을 수 있음)
    } else {
      G.berries.update(dt, G.t);
      G.dand.update(dt, G.t);
      G.wild.update(dt, p);
    }
    if (G.friends) G.friends.update(dt, night);
    updateCarry();
    G.floatF.update(dt);

    // 카메라 (뒤에서 따라감)
    const dist = p.riding === 'plane' ? 12 : p.riding === 'car' ? 9.5 : p.riding ? 8.5 : 7.5;
    camTarget.lerp(new THREE.Vector3(p.pos.x, p.pos.y + 1.3, p.pos.z), 1 - Math.pow(0.0001, dt));
    const cy = Math.sin(G.camPitch) * dist, ch = Math.cos(G.camPitch) * dist;
    const cx = camTarget.x + Math.sin(G.camYaw) * ch, cz = camTarget.z + Math.cos(G.camYaw) * ch;
    camera.position.set(cx, Math.max(camTarget.y + cy, height(cx, cz) + 0.6), cz);
    // 집 벽에 카메라가 묻히지 않게
    camRay.origin.copy(camTarget);
    camRay.direction.copy(camera.position).sub(camTarget);
    const camLen = camRay.direction.length(); camRay.direction.normalize();
    for (const bx of (G.place === 'sea' ? G.sea.boxes : G.world.boxes)) {
      camBox.min.set(bx.x0 - 0.3, -1, bx.z0 - 0.3); camBox.max.set(bx.x1 + 0.3, 6, bx.z1 + 0.3);
      const h = camRay.intersectBox(camBox, camHit);
      if (h) { const d = h.distanceTo(camTarget); if (d < camLen) camera.position.copy(camTarget).addScaledVector(camRay.direction, Math.max(1.2, d)); }
    }
    // 나무 기둥이 가리면 카메라를 앞으로
    if (!p.flying) {
      const ox = camTarget.x, oz = camTarget.z, vx = camera.position.x - ox, vz = camera.position.z - oz;
      const L2 = vx * vx + vz * vz;
      let best = 1;
      for (const tr of G.world.trees) {
        const wx = tr.x - ox, wz = tr.z - oz;
        if (Math.abs(wx) > dist + 2 || Math.abs(wz) > dist + 2) continue;
        const k = (wx * vx + wz * vz) / L2;
        if (k <= 0.05 || k >= 1) continue;
        const dx = wx - vx * k, dz = wz - vz * k;
        if (dx * dx + dz * dz < (tr.r + 0.35) ** 2) best = Math.min(best, k - 0.08);
      }
      if (best < 1) { const k = Math.max(0.18, best); camera.position.set(ox + vx * k, Math.max(camera.position.y * k + camTarget.y * (1 - k), height(ox + vx * k, oz + vz * k) + 0.6), oz + vz * k); }
    }
    canopyClear();
    camera.lookAt(camTarget);

    // 집 문 앞
    const nearDoor = !p.riding && Math.hypot(p.pos.x - G.world.door.x, p.pos.z - G.world.door.z) < 3;
    const vd = G.world.villaDoor, nearVilla = vd && !p.riding && Math.hypot(p.pos.x - vd.x, p.pos.z - vd.z) < 3;
    let bell = null;
    if (!p.riding && G.friends) for (const [sl, h] of Object.entries(G.world.friendHouses)) if (Math.hypot(p.pos.x - h.door.x, p.pos.z - h.door.z) < 3) bell = 'bell:' + sl;
    const cd = G.place === 'sea' && G.sea.caveDoor, nearCave = cd && !p.riding && Math.hypot(p.pos.x - cd.x, p.pos.z - cd.z) < 3;
    const boatC = p.riding === 'boat' ? 'fish' + G.fishing.st : !p.riding && G.place === 'sea' && atBoatDock(p.pos.x, p.pos.z) ? 'boat' : null;
    setContext(boatC || (nearDoor ? 'enter' : nearVilla ? 'enterVilla' : nearCave ? 'enterCave' : bell));
    renderer.render(G.forest, camera);
  } else if (G.mode === 'cave') {
    // 26.12.10 동굴 : 숲처럼 뒤에서 따라가는 카메라, 천장과 바위벽 속으로는 안 들어감
    G.camYaw -= look.dx * 0.006;
    G.camPitch = clamp(G.camPitch + look.dy * 0.004, 0.05, 0.85);
    p.update(dt, mv, G.camYaw, G.cave.env);
    pushFromAnimals(G.cave.scene);
    G.cave.update(dt, G.t);
    updateCarry();
    camTarget.lerp(new THREE.Vector3(p.pos.x, p.pos.y + 1.3, p.pos.z), 1 - Math.pow(0.0001, dt));
    let dist = 6.5;
    for (let k = 0; k < 10; k++) { const ch = Math.cos(G.camPitch) * dist; if (G.cave.camOk(camTarget.x + Math.sin(G.camYaw) * ch, camTarget.z + Math.cos(G.camYaw) * ch)) break; dist *= 0.85; }
    const ch = Math.cos(G.camPitch) * dist;
    camera.position.set(camTarget.x + Math.sin(G.camYaw) * ch, Math.min(camTarget.y + Math.sin(G.camPitch) * dist, CAVE_ROOF - 0.5), camTarget.z + Math.cos(G.camYaw) * ch);
    camera.lookAt(camTarget);
    setContext('exitCave');
    renderer.render(G.cave.scene, camera);
  } else if (G.mode === 'visit' && G.visit) {
    // 친구 집 (보기만)
    const H = G.visit.house;
    G.houseYaw -= look.dx * 0.006;
    G.housePitch = clamp(G.housePitch + look.dy * 0.004, 0.12, 1.25);
    p.update(dt, mv, G.houseYaw, H.env);
    H.update(dt, night, G.weather); G.visit.birds.update(dt); G.visit.pets.update(dt);
    if (G.friends) G.friends.update(dt, night);
    const goalT = new THREE.Vector3(p.pos.x - Math.sin(G.houseYaw) * 1.5, 1.35, p.pos.z - Math.cos(G.houseYaw) * 1.5);
    if (G.houseCamReset) { camTarget.copy(goalT); G.houseCamReset = false; } else camTarget.lerp(goalT, 1 - Math.pow(0.0001, dt));
    const pitch = G.housePitch; let dist = 5.6 + pitch * 4.5;
    const dir = new THREE.Vector3(Math.sin(G.houseYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(G.houseYaw) * Math.cos(pitch));
    for (let k = 0; k < 12; k++) { const cx = camTarget.x + dir.x * dist, cz = camTarget.z + dir.z * dist, B = H.boundsAt(camTarget); if (cx > B.x0 && cx < B.x1 && cz > B.z0 && cz < B.z1 + 3) break; dist *= 0.85; }
    camera.position.copy(camTarget).addScaledVector(dir, Math.max(dist, 1.6));
    camera.lookAt(camTarget);
    H.fadeWalls(camera.position, p.pos, dt);
    setContext('exitVisit');
    renderer.render(H.scene, camera);
  } else {
    // 집 안 시점 : 좌우로 끌면 돌아보고, 위아래로 끌면 높이 (위로 올리면 집 전체가 보임)
    G.houseYaw -= look.dx * 0.006;
    G.housePitch = clamp(G.housePitch + look.dy * 0.004, 0.12, 1.25);
    if (!G.sleeping) p.update(dt, mv, G.houseYaw, G.house.env);
    else p.avatar.update(dt, 0, false);
    if (!G.sleeping) pushFromAnimals(G.house.scene, G.birds.groundCircles());
    G.house.update(dt, night, G.weather);
    { const tk = tankItems(); if (tk.length) { syncTanks(tk, S.tank); updateTanks(tk, G.t); } }
    updateCarry();
    G.floatH.update(dt);
    // 넓은 집 : 카메라가 나를 따라다니고, 가리는 벽은 흐려짐
    // 캐릭터 조금 앞을 바라봄 (앞이 잘 보이게)
    const goalT = new THREE.Vector3(p.pos.x - Math.sin(G.houseYaw) * 1.5, 1.35, p.pos.z - Math.cos(G.houseYaw) * 1.5);
    if (G.houseCamReset) { camTarget.copy(goalT); G.houseCamReset = false; } else camTarget.lerp(goalT, 1 - Math.pow(0.0001, dt));
    // 꾸미기 중에는 위에서 넓게, 평소에는 숲처럼 뒤에서 (높이에 따라 거리도 늘어남)
    const pitch = G.deco ? Math.max(G.housePitch, 0.95) : G.housePitch;
    let dist = G.deco ? 12 : 5.6 + pitch * 4.5;
    const dir = new THREE.Vector3(Math.sin(G.houseYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(G.houseYaw) * Math.cos(pitch));
    // 바깥벽 밖으로 나가지 않게 (앞쪽은 열려 있어 조금 여유)
    for (let k = 0; k < 12; k++) {
      const cx = camTarget.x + dir.x * dist, cz = camTarget.z + dir.z * dist;
      const B = G.house.boundsAt(camTarget);
      if (cx > B.x0 && cx < B.x1 && cz > B.z0 && cz < B.z1 + 3) break;
      dist *= 0.85;
    }
    camera.position.copy(camTarget).addScaledVector(dir, Math.max(dist, 1.6));
    camera.lookAt(camTarget);
    G.house.fadeWalls(camera.position, p.pos, dt);
    // 밖으로는 🚪 나가기 버튼으로만 (26.11.29)
    setContext(G.groupSleep ? 'wake' : 'exit');
    if (G.friends) G.friends.update(dt, night);
    renderer.render(G.house.scene, camera);
  }

  netTick(dt);
  if (G.net && S.room && G.friends) G.net.sendPos(packMe(G, walkers()));
  if (G.myBubbleT > 0 && (G.myBubbleT -= dt) <= 0) { G.player.root.remove(G.myBubble); G.myBubble = null; }

  clockTick -= dt;
  if (clockTick <= 0) {
    clockTick = 0.5;
    const l = G.dn.label();
    $('clock-icon').textContent = l.icon; $('clock-text').textContent = l.text;
    refreshButtons();
    G.pets.forEach(pt => pt.checkHealth());
    $('weather-icon').textContent = G.weather.info.icon;
  }
}

// 모든 펫 움직이기 (집에 있는 펫은 내가 밖에 있어도 움직임)
function updatePets(dt) {
  const inCave = G.mode === 'cave';
  for (const pt of G.pets) {
    const cv = inCave && pt.mode === 'walk';
    pt.ground = cv ? () => 0 : null;
    pt.update(dt, cv ? G.cave.env : pt.mode === 'walk' || pt.mode === 'yard' ? G.world : G.house.env, G.house);
  }
  // 펫끼리 겹치지 않게
  for (let i = 0; i < G.pets.length; i++) for (let j = i + 1; j < G.pets.length; j++) {
    const a = G.pets[i], b = G.pets[j];
    if (a.scene !== b.scene || !a.onGround || !b.onGround) continue;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), rr = 0.6;
    if (d < rr && d > 1e-4) { const k = (rr - d) / d / 2; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
  }
}
// 동물을 통과하지 않고 부딪히기
function pushFromAnimals(scene, extra = []) {
  const p = G.player.pos;
  if (G.player.riding === 'plane') return;
  const circles = [...extra];
  for (const pt of G.pets) if (pt.scene === scene && pt.onGround) circles.push({ x: pt.pos.x, z: pt.pos.z, r: pt.def.id === 'chick' || pt.def.id === 'parrot' ? 0.25 : 0.38, y: pt.pos.y });
  for (const c of circles) {
    if (c.y !== undefined && Math.abs(c.y - p.y) > 0.8) continue;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), rr = c.r + 0.38;
    if (d < rr && d > 1e-4) { p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr; }
  }
}
// 카메라가 나뭇잎 속에 들어가면 나무 밖으로 당김
const _cv = new THREE.Vector3();
function inCanopy(tr, x, y, z) {
  let cy, rx, ry;
  if (tr.type === 'pine') { const s = tr.h / 6.6; cy = tr.y + 3.6 * s; rx = 2.1 * s; ry = 2.8 * s; }
  else { cy = tr.y + tr.cy; rx = tr.cr * 1.15; ry = tr.cry * 1.15; }
  const dx = (x - tr.x) / rx, dy = (y - cy) / ry, dz = (z - tr.z) / rx;
  return dx * dx + dy * dy + dz * dz < 1;
}
function canopyClear() {
  const c = camera.position;
  for (const tr of G.world.trees) {
    if (Math.abs(tr.x - c.x) > 5 || Math.abs(tr.z - c.z) > 5) continue;
    if (!inCanopy(tr, c.x, c.y, c.z)) continue;
    if (tr.type !== 'pine') {
      // 둥근 나무 : 잎 아래로 카메라를 내림 (나무 밑에서 올려다보기)
      const rx = tr.cr * 1.15, ry = tr.cry * 1.15;
      const hx = (c.x - tr.x) / rx, hz = (c.z - tr.z) / rx;
      const under = tr.y + tr.cy - ry * Math.sqrt(Math.max(0, 1 - hx * hx - hz * hz)) - 0.25;
      const gy = height(c.x, c.z) + 0.5;
      if (under > gy) { c.y = under; continue; }
    }
    // 소나무나 너무 낮은 잎 : 플레이어 쪽으로 당기되 너무 가깝지 않게
    let lo = 0, hi = 1;
    for (let i = 0; i < 8; i++) {
      const m = (lo + hi) / 2;
      _cv.lerpVectors(camTarget, c, m);
      if (inCanopy(tr, _cv.x, _cv.y, _cv.z)) hi = m; else lo = m;
    }
    c.lerpVectors(camTarget, c.clone(), Math.max(0.5, lo * 0.95));
  }
}
// ───────── 숲과 바닷가 마을 (26.11.29 E) ─────────
// 고개 근처(x 90~230)에서는 두 마을을 같이 그리고, 벗어나면 한 마을만 그림
function updatePlace(x) {
  const fv = x < 230, sv = x > 90;
  G.cullT = (G.cullT || 0) - 1;
  if (G.cullT <= 0) { G.cullT = 20; const near = x > 100 && x < 230; if (near || G.culling) { G.world.cullFar(x, G.player.pos.z, near); G.culling = near; } }
  if (G.sea.group.visible !== sv) G.sea.setVisible(sv);
  if (G.world.group.visible !== fv) { G.world.group.visible = fv; G.wild.group.visible = fv; }
  const pl = isSea(x) ? 'sea' : 'forest';
  if (G.place === pl) return;
  G.place = pl;
  if (G.mode === 'forest') toast(pl === 'sea' ? '🏖️ 바닷가 마을에 왔어요! 등대, 방파제, 갯벌을 구경해요' : '🌳 숲 마을로 돌아왔어요', 3500);
}
function setContext(c) {
  if (G.context === c) return;
  G.context = c;
  const b = $('btn-context');
  if (!c) { b.style.display = 'none'; return; }
  b.style.display = '';
  const bf = c.startsWith('bell:') && G.friends ? G.friends.bySlot(+c.slice(5)) : null;
  b.textContent = c === 'enter' ? `🏠 ${S.profile.houseName} 들어가기` : c === 'enterVilla' ? '🌿 별장 들어가기' : c === 'enterCave' ? '🕳️ 동굴 들어가기' : c === 'boat' ? '⛵ 배 타기' : c === 'fish0' ? '🎣 낚시하기' : c === 'fish1' ? '🎣 기다려요…' : c === 'fish2' ? '❗ 지금 당겨요!' : c === 'exitCave' ? '☀️ 동굴 나가기' : c === 'wake' ? '☀️ 일어나기' :  bf ? `🔔 ${bf.name}네 초인종` : '🚪 나가기';
}

resize();
setPreviewOffset();
frame();

// 홈 화면 앱 (https에서만 동작)
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});

// 테스트용 핸들 (개발자 도구에서 사용)
window.__T = { boardBoat, leaveBoat, fishPress, tankPanel, bagPut, bagTake, bagPanel, boxPanel, enterCave, exitCave, mineOre, renderer, updatePlace, hit, chatPanel, addChat, waterSapling, startMini, camera, input, G, S, startWalk, endWalk, enterHouse, exitHouse, sleep, createPet, persist, pickUp, dropCarry, applyWindowState, menuPanel, amHost, visitFriend, leaveVisit, ringBell, mapPanel, wakeUp };
