import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  SAVE_KEY, SAVE_VERSION, RARITIES, SLOTS, SLOT_VARIANTS, MONSTERS, CAPTURE_HP_FRAC, DIZZY_SECONDS,
  captureChance, xpToNext, heroBaseStats, petStats, newId, rollRarity, makeItem, itemScore, statText, newSave,
} from './data.js?v=1';

const TEST = new URLSearchParams(location.search).has('test');
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const MAX_INV = 30;
const MAX_MONSTERS = 9;
const BOUNDS = { x: 19.2, z: 15.2 };
const HERO_SPAWN = new THREE.Vector3(0, 0, 11);

// ---------- 存檔 ----------
let save = loadSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.v !== SAVE_VERSION) return null;
    const base = newSave();
    return { ...base, ...s, player: { ...base.player, ...s.player }, equipped: { ...base.equipped, ...s.equipped }, stats: { ...base.stats, ...s.stats } };
  } catch (e) { return null; }
}
function writeSave() {
  if (!save) return;
  save.player.hp = Math.round(hero ? hero.hp : save.player.hp);
  save.savedAt = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

// ---------- three 基本 ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1424);
scene.fog = new THREE.Fog(0x1b1424, 32, 62);
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 200);
scene.add(new THREE.HemisphereLight(0xcfc0ff, 0x4a3326, 1.25));
const sun = new THREE.DirectionalLight(0xfff0d8, 1.9);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);
const clock = new THREE.Clock();
let now = 0;

function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);

// ---------- 載入素材 ----------
const loader = new GLTFLoader();
// 用一般的圖片載入（比 ImageBitmap 穩，手機與無頭瀏覽器比較不會掉貼圖）
loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'pd_plain_textures' }; });
const models = {};
let assetsOk = true;
const MODEL_FILES = ['knight', 'skeleton_minion', 'skeleton_mage', 'axe_1handed', 'dagger', 'floor_tile_large', 'wall', 'wall_corner', 'torch_mounted', 'barrel_large', 'chest', 'pillar', 'banner_red', 'crates_stacked'];
async function loadAssets() {
  let done = 0;
  const queue = [...MODEL_FILES];
  const one = async (f) => {
    try {
      models[f] = await loader.loadAsync('assets/models/' + f + '.glb?v=1');
      models[f].scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    } catch (e) {
      console.warn('素材載入失敗，改用簡單形狀：', f);
      assetsOk = false;
    }
    done++;
    $('loadMsg').textContent = `載入中… ${done}/${MODEL_FILES.length}`;
  };
  // 一次只載 2 個，手機比較不會失敗
  await Promise.all([0, 1].map(async () => { while (queue.length) await one(queue.shift()); }));
}

function cloneModel(key) {
  const m = models[key];
  if (!m) return null;
  return m.animations.length ? SkeletonUtils.clone(m.scene) : m.scene.clone(true);
}

// ---------- 地城 ----------
const colliders = []; // {x,z,r}
const torches = [];
function buildDungeon() {
  const W = 10, H = 8, T = 4;
  const x0 = -W * T / 2 + T / 2, z0 = -H * T / 2 + T / 2;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const t = cloneModel('floor_tile_large');
    if (t) { t.position.set(x0 + i * T, 0, z0 + j * T); t.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); scene.add(t); }
  }
  if (!models.floor_tile_large) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(W * T, H * T), new THREE.MeshStandardMaterial({ color: 0x6b5a7a }));
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  }
  const wallAt = (x, z, rotY, low) => {
    let w = cloneModel('wall');
    if (!w) { w = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 1), new THREE.MeshStandardMaterial({ color: 0x8a7a99 })); w.position.y = 2; const g = new THREE.Group(); g.add(w); w = g; }
    w.position.set(x, 0, z); w.rotation.y = rotY;
    if (low) w.scale.y = 0.22;
    w.traverse((o) => { if (o.isMesh) o.castShadow = !low; });
    scene.add(w);
  };
  for (let i = 0; i < W; i++) { wallAt(x0 + i * T, -H * T / 2, 0); wallAt(x0 + i * T, H * T / 2, 0, true); }
  for (let j = 0; j < H; j++) { wallAt(-W * T / 2, z0 + j * T, Math.PI / 2); wallAt(W * T / 2, z0 + j * T, Math.PI / 2); }
  // 柱子 / 木桶 / 箱子
  const props = [
    ['pillar', -10, -6, 0.9], ['pillar', 10, -6, 0.9], ['pillar', -10, 4, 0.9], ['pillar', 10, 4, 0.9],
    ['barrel_large', -17, -13, 1.0], ['barrel_large', -15, -13.3, 1.0], ['crates_stacked', 16.5, -12.5, 1.6],
    ['barrel_large', 17, 9, 1.0], ['chest', 0, -14.4, 0], ['crates_stacked', -17, 8, 1.6],
  ];
  for (const [k, x, z, r] of props) {
    let o = cloneModel(k);
    if (!o) { o = new THREE.Mesh(new THREE.CylinderGeometry(r || 0.6, r || 0.6, 3), new THREE.MeshStandardMaterial({ color: 0x9a8070 })); o.position.y = 1.5; const g = new THREE.Group(); g.add(o); o = g; }
    o.position.set(x, 0, z); scene.add(o);
    if (r) colliders.push({ x, z, r: r + 0.1 });
  }
  // 火把（北牆）
  for (const x of [-12, 0, 12]) {
    const t = cloneModel('torch_mounted');
    if (t) { t.position.set(x, 2.4, -15.5); scene.add(t); }
    const b = cloneModel('banner_red');
    if (b) { b.position.set(x + 6, 3.4, -15.45); scene.add(b); }
    const L = new THREE.PointLight(0xffa040, 30, 16, 1.6);
    L.position.set(x, 3.4, -14.4); scene.add(L); torches.push(L);
  }
}

// ---------- 小工具：模型 ----------
function std(color, opts = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...opts }); }

function makeSlimeModel(color = 0x6ee07a) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 18), std(color, { roughness: 0.25, transparent: true, opacity: 0.92 }));
  body.scale.set(1, 0.78, 1); body.position.y = 0.58; body.castShadow = true; body.name = 'slimeBody';
  g.add(body);
  for (const sx of [-0.26, 0.26]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), std(0x111111, { roughness: 0.2 }));
    eye.position.set(sx, 0.72, 0.62); g.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    hl.position.set(sx + 0.04, 0.77, 0.72); g.add(hl);
  }
  const cheek = std(0xff8fb0);
  for (const sx of [-0.42, 0.42]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), cheek); c.scale.z = 0.4; c.position.set(sx, 0.6, 0.6); g.add(c); }
  g.userData.body = body;
  return g;
}

function makeFallbackHumanoid(color) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.8, 6, 12), std(color)); b.position.y = 0.9; b.castShadow = true; g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), std(color)); h.position.y = 1.9; g.add(h);
  return g;
}

function setupAnimated(obj, key) {
  const mixer = new THREE.AnimationMixer(obj);
  const actions = {};
  if (models[key]) for (const clip of models[key].animations) actions[clip.name] = mixer.clipAction(clip);
  obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = true; o.frustumCulled = false; } });
  return { mixer, actions, cur: null, lockUntil: 0 };
}
function setAnim(e, name, once = false, speed = 1) {
  const A = e.anim; if (!A) return;
  const a = A.actions[name]; if (!a) return;
  if (A.cur === name && !once) return;
  const prev = A.actions[A.cur];
  a.reset(); a.setEffectiveTimeScale(speed); a.setEffectiveWeight(1);
  a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
  a.fadeIn(0.12); a.play();
  if (prev && prev !== a) prev.fadeOut(0.12);
  A.cur = name;
  if (once) A.lockUntil = now + a.getClip().duration / speed * 0.92;
}
function baseAnim(e, moving) {
  if (!e.anim || now < e.anim.lockUntil) return;
  setAnim(e, moving ? 'Running_A' : 'Idle');
}

// 血條（跟著鏡頭轉）
function makeHpBar(w = 1.3) {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.65, depthTest: false, fog: false }));
  const fgGeo = new THREE.PlaneGeometry(w, 0.13); fgGeo.translate(w / 2, 0, 0);
  const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: 0xe83b3b, depthTest: false, transparent: true, fog: false }));
  fg.position.set(-w / 2, 0, 0.001);
  bg.renderOrder = 998; fg.renderOrder = 999;
  g.add(bg, fg); g.userData.fg = fg;
  return g;
}
function setBar(bar, frac, color) { bar.userData.fg.scale.x = Math.max(0.001, frac); if (color != null) bar.userData.fg.material.color.setHex(color); }

function makeStars() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xffe14a });
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), m); s.position.set(Math.cos(i * 2.09) * 0.45, 0, Math.sin(i * 2.09) * 0.45); g.add(s); }
  g.visible = false;
  return g;
}

// ---------- 主角 ----------
let hero = null;
const heroGear = {}; // 外觀用的物件
function createHero() {
  let obj = cloneModel('knight');
  const h = { id: save.player.id, kind: 'hero', obj: null, anim: null, hp: 1, maxHp: 1, atkT: 0, skillReadyAt: 0, dead: false, facing: 0 };
  if (obj) { h.anim = setupAnimated(obj, 'knight'); }
  else { obj = makeFallbackHumanoid(0x9fb8ff); }
  h.obj = obj; obj.position.copy(HERO_SPAWN); scene.add(obj);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 32), new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.7 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; obj.add(ring);
  hero = h;
  setupGearRefs();
  recalcStats();
  hero.hp = Math.min(hero.maxHp, save.player.hp || hero.maxHp);
  if (hero.hp <= 0) hero.hp = hero.maxHp;
  applyAppearance();
  setAnim(hero, 'Idle');
}

function setupGearRefs() {
  const o = hero.obj;
  const get = (n) => o.getObjectByName(n) || o.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
  Object.assign(heroGear, {
    helmet: get('Knight_Helmet'), cape: get('Knight_Cape'), body: get('Knight_Body'),
    arms: [get('Knight_ArmLeft'), get('Knight_ArmRight')], legs: [get('Knight_LegLeft'), get('Knight_LegRight')],
    head: get('head'), chest: get('chest'), footL: get('foot.l'), footR: get('foot.r'), shinL: get('lowerleg.l'), shinR: get('lowerleg.r'),
    handR: get('handslot.r'), handL: get('handslot.l'),
    upperL: get('upperarm.l'), upperR: get('upperarm.r'),
    weapons: { '1H_Sword': get('1H_Sword'), '2H_Sword': get('2H_Sword') },
    shields: { Round_Shield: get('Round_Shield'), Rectangle_Shield: get('Rectangle_Shield'), Badge_Shield: get('Badge_Shield'), Spike_Shield: get('Spike_Shield') },
    offhand: get('1H_Sword_Offhand'),
    extras: [],
  });
  // 外部武器（斧頭、匕首）先做好掛在右手
  for (const [k, file] of [['axe', 'axe_1handed'], ['dagger', 'dagger']]) {
    const w = cloneModel(file);
    if (w && heroGear.handR) { w.traverse((m) => { if (m.isMesh) m.material = m.material.clone(); }); heroGear.handR.add(w); heroGear.weapons[k] = w; }
  }
  for (const sh of Object.values(heroGear.shields)) if (sh) sh.userData.s0 = sh.scale.x;
  if (heroGear.cape) heroGear.cape.scale.multiplyScalar(1.15);
  for (const m of [heroGear.helmet, heroGear.cape, heroGear.body, ...heroGear.arms, ...heroGear.legs]) if (m) m.userData.baseMap = m.material.map;
}

function meshesOf(o) { const r = []; o?.traverse((m) => { if (m.isMesh) r.push(m); }); return r; }
function tint(o, hex, glow = 0, glowHex = hex) {
  for (const m of meshesOf(o)) { m.material.color.setHex(hex); m.material.emissive?.setHex(glowHex); if (m.material.emissive) m.material.emissiveIntensity = glow; }
}
const CLOTH = 0xd2b48c;
function lerpHex(a, b, t) { return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex(); }

function applyAppearance() {
  if (!hero) return;
  const G = heroGear, E = save.equipped;
  for (const x of G.extras) x.parent?.remove(x);
  G.extras = [];
  const addTo = (parent, mesh) => { if (!parent) return; parent.add(mesh); G.extras.push(mesh); };
  const glowOf = (it) => [0, 0.25, 0.45, 0.7][it.rarity];
  if (!G.body) { // 沒有模型時：用簡單形狀表示（顏色變化）
    const it = E.armor; tint(hero.obj, it ? RARITIES[it.rarity].tint : 0x9fb8ff); return;
  }
  // 武器
  for (const w of Object.values(G.weapons)) if (w) w.visible = false;
  if (G.offhand) G.offhand.visible = false;
  if (E.weapon) {
    const model = SLOT_VARIANTS.weapon[E.weapon.variant].model;
    const w = G.weapons[model] || G.weapons['1H_Sword'];
    if (w) { w.visible = true; tint(w, lerpHex(0xffffff, RARITIES[E.weapon.rarity].tint, 0.5), glowOf(E.weapon), RARITIES[E.weapon.rarity].hex); }
  }
  // 盾牌
  for (const s of Object.values(G.shields)) if (s) s.visible = false;
  if (E.shield) {
    const s = G.shields[SLOT_VARIANTS.shield[E.shield.variant].model] || G.shields.Round_Shield;
    if (s) { s.visible = true; s.scale.setScalar(s.userData.s0 * 1.25); tint(s, lerpHex(0xffffff, RARITIES[E.shield.rarity].tint, 0.6), glowOf(E.shield), RARITIES[E.shield.rarity].hex); }
  }
  // 頭盔
  if (G.helmet) {
    G.helmet.visible = !!E.helmet;
    if (E.helmet) {
      const R = RARITIES[E.helmet.rarity];
      tint(G.helmet, lerpHex(0xffffff, R.tint, 0.55), glowOf(E.helmet), R.hex);
      const v = E.helmet.variant;
      if (v === 1) { // 羽毛
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 10), std(R.hex, { emissive: R.hex, emissiveIntensity: 0.3 }));
        p.position.set(0, 1.3, -0.15); p.rotation.x = -0.5; addTo(G.head, p);
      } else if (v === 2) { // 角
        for (const sx of [-1, 1]) {
          const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 10), std(0xf5ecd8, { emissive: R.hex, emissiveIntensity: 0.25 }));
          c.position.set(sx * 0.55, 1.05, 0); c.rotation.z = -sx * 0.9; addTo(G.head, c);
        }
      }
    }
  }
  // 披風
  if (G.cape) {
    G.cape.visible = !!E.cape;
    if (E.cape) {
      for (const m of meshesOf(G.cape)) { m.material.map = null; m.material.needsUpdate = true; }
      const R = RARITIES[E.cape.rarity];
      tint(G.cape, E.cape.variant === 1 ? lerpHex(R.hex, 0xffffff, 0.15) : lerpHex(R.hex, 0x333333, 0.25), glowOf(E.cape) * 0.6, R.hex);
    }
  }
  // 鎧甲（身體＋手臂）
  const armorCol = E.armor ? lerpHex(0xffffff, RARITIES[E.armor.rarity].tint, 0.6) : CLOTH;
  for (const m of [G.body, ...G.arms]) if (m) tint(m, armorCol, E.armor ? glowOf(E.armor) * 0.5 : 0, E.armor ? RARITIES[E.armor.rarity].hex : 0);
  if (E.armor && E.armor.variant >= 1) { // 肩甲
    const R = RARITIES[E.armor.rarity];
    for (const [bone, sx] of [[G.upperL, 1], [G.upperR, -1]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(R.hex, { metalness: 0.5, roughness: 0.35, emissive: R.hex, emissiveIntensity: 0.2 }));
      if (bone) { s.position.set(0, 0.1, 0); s.scale.setScalar(0.9); addTo(bone, s); }
      else { s.position.set(sx * 0.55, 0.45, 0); addTo(G.chest, s); }
    }
  }
  // 鞋子（腿＋靴子）
  const legCol = E.boots ? lerpHex(0xffffff, RARITIES[E.boots.rarity].hex, 0.8) : CLOTH;
  for (const m of G.legs) if (m) tint(m, legCol, E.boots ? glowOf(E.boots) * 0.4 : 0, E.boots ? RARITIES[E.boots.rarity].hex : 0);
  if (E.boots) {
    const R = RARITIES[E.boots.rarity];
    const big = E.boots.variant === 1;
    const mat = std(R.hex, { metalness: big ? 0.5 : 0.1, roughness: 0.4, emissive: R.hex, emissiveIntensity: 0.15 + glowOf(E.boots) * 0.5 });
    for (const [foot, shin] of [[G.footL, G.shinL], [G.footR, G.shinR]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.5 : 0.44, big ? 0.42 : 0.34, big ? 0.72 : 0.64), mat);
      b.position.set(0, 0.02, 0.08); addTo(foot, b);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(big ? 0.3 : 0.26, big ? 0.27 : 0.24, big ? 0.34 : 0.26, 14), mat);
      cuff.position.set(0, 0.18, 0); addTo(shin, cuff);
    }
  }
}

function appearanceSignature() {
  const G = heroGear, out = {};
  const vis = (o) => !!o && o.visible;
  const col = (o) => { const m = meshesOf(o)[0]; return m ? '#' + m.material.color.getHexString() : null; };
  out.weapon = Object.entries(G.weapons || {}).filter(([, w]) => vis(w)).map(([k, w]) => k + col(w)).join(',') || 'none';
  out.shield = Object.entries(G.shields || {}).filter(([, w]) => vis(w)).map(([k, w]) => k + col(w)).join(',') || 'none';
  out.helmet = vis(G.helmet) ? 'helmet' + col(G.helmet) : 'none';
  out.cape = vis(G.cape) ? 'cape' + col(G.cape) : 'none';
  out.armor = col(G.body);
  out.boots = col(G.legs?.[0]);
  out.extras = (G.extras || []).length;
  return out;
}

function recalcStats() {
  const b = heroBaseStats(save.player.level);
  const s = { maxHp: b.maxHp, atk: b.atk, def: b.def, speed: b.speed, spd: 0 };
  for (const it of Object.values(save.equipped)) if (it) { s.maxHp += it.stats.hp || 0; s.atk += it.stats.atk || 0; s.def += it.stats.def || 0; s.spd += it.stats.spd || 0; }
  s.speed += s.spd * 2.2;
  hero.stats = s;
  const ratio = hero.maxHp > 1 ? hero.hp / hero.maxHp : 1;
  hero.maxHp = Math.round(s.maxHp);
  hero.hp = Math.min(hero.maxHp, Math.max(1, Math.round(ratio * hero.maxHp)));
}

// ---------- 怪物 ----------
const monsters = [];
let pityCounter = 0;
const SPAWNS = [[-14, -9], [-4, -11], [6, -10], [14, -8], [-15, 0], [-6, -2], [5, -3], [15, 0], [-12, 8], [12, 10], [0, 3], [-3, -7]];
function spawnMonster(type, x, z, level) {
  const def = MONSTERS[type];
  const lv = level ?? Math.max(1, save.player.level + Math.floor(rand(-1, 1.99)));
  let obj, anim = null;
  if (def.model) {
    obj = cloneModel(def.model);
    if (obj) { anim = setupAnimated(obj, def.model); obj.scale.setScalar(def.scale); }
    else obj = makeFallbackHumanoid(type === 'mage' ? 0x9a6bd8 : 0xdedede);
  } else obj = makeSlimeModel(def.color);
  obj.position.set(x, 0, z);
  obj.rotation.y = rand(0, Math.PI * 2);
  scene.add(obj);
  const g = 1 + (lv - 1) * 0.22;
  const m = {
    id: newId('m'), kind: 'monster', type, def, level: lv, obj, anim,
    maxHp: Math.round(def.hp * g), hp: Math.round(def.hp * g), atk: def.atk * g, dfn: def.def,
    attackT: rand(0.3, 1), dizzyUntil: 0, dizzyUsed: false, dead: false, wander: new THREE.Vector3(x, 0, z), wanderT: 0, hurtT: 0,
    bar: makeHpBar(type === 'slime' ? 1.1 : 1.3), stars: makeStars(), barY: type === 'slime' ? 1.7 : 2.6,
  };
  scene.add(m.bar); scene.add(m.stars);
  monsters.push(m);
  setAnim(m, 'Idle');
  return m;
}
function removeMonster(m) {
  m.dead = true;
  scene.remove(m.obj, m.bar, m.stars);
  const i = monsters.indexOf(m); if (i >= 0) monsters.splice(i, 1);
}
function randomType() { const r = Math.random(); return r < 0.45 ? 'slime' : r < 0.8 ? 'minion' : 'mage'; }
function fillMonsters(force) {
  let tries = 0;
  while (monsters.length < MAX_MONSTERS && tries++ < 40) {
    const [x, z] = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
    const px = x + rand(-1.5, 1.5), pz = z + rand(-1.5, 1.5);
    if (!force && hero && Math.hypot(px - hero.obj.position.x, pz - hero.obj.position.z) < 10) continue;
    if (monsters.some((m) => Math.hypot(m.obj.position.x - px, m.obj.position.z - pz) < 2.5)) continue;
    spawnMonster(randomType(), px, pz);
    if (!force) break;
  }
}

// ---------- 寵物 ----------
const petEnts = [];
const PET_ICON = { slime: '🟢', minion: '💀', mage: '🧙' };
function petNameFor(type) { const n = save.pets.filter((p) => p.type === type).length + 1; return MONSTERS[type].name + ' ' + n + ' 號'; }
function syncPetEntities() {
  for (const p of petEnts) scene.remove(p.obj, p.bar);
  petEnts.length = 0;
  save.activePets = save.activePets.filter((id) => save.pets.some((p) => p.id === id)).slice(0, 2);
  save.activePets.forEach((id, idx) => {
    const data = save.pets.find((p) => p.id === id);
    const def = MONSTERS[data.type];
    let obj, anim = null;
    if (def.model) { obj = cloneModel(def.model); if (obj) { anim = setupAnimated(obj, def.model); obj.scale.setScalar(def.scale * 0.72); } else obj = makeFallbackHumanoid(0xdedede); }
    else { obj = makeSlimeModel(0x7fe6ff); obj.scale.setScalar(0.8); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 24), new THREE.MeshBasicMaterial({ color: 0x6ee07a, transparent: true, opacity: 0.8 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.scale.setScalar(1 / obj.scale.x); obj.add(ring);
    const base = hero ? hero.obj.position : HERO_SPAWN;
    obj.position.set(base.x + (idx ? 1.6 : -1.6), 0, base.z + 1.2);
    scene.add(obj);
    const st = petStats(data.type, data.level);
    const e = { ...st, id, data, idx, obj, anim, def, dfn: st.def, hp: st.maxHp, attackT: 0.5, faintUntil: 0, bar: makeHpBar(0.9), barY: def.model ? 2.0 : 1.4 };
    setBar(e.bar, 1, 0x6ee07a);
    scene.add(e.bar);
    petEnts.push(e);
    setAnim(e, 'Idle');
  });
  renderPetBar();
}

// ---------- 掉寶 ----------
const loot = [];
function dropLoot(kind, x, z, item, count = 1) {
  const g = new THREE.Group();
  let color = 0xff9ad8;
  if (kind === 'item') {
    const R = RARITIES[item.rarity]; color = R.hex;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), std(color, { emissive: color, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 }));
    gem.position.y = 0.6; gem.castShadow = true; g.add(gem); g.userData.spin = gem;
    if (item.rarity >= 1) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 4, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 2; g.add(beam);
    }
  } else {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 14), std(0xffb6e6, { emissive: 0xff5fc0, emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }));
    jar.position.y = 0.4; g.add(jar); g.userData.spin = jar;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14), std(0xb0602a)); lid.position.y = 0.7; g.add(lid);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const px = THREE.MathUtils.clamp(x, -BOUNDS.x, BOUNDS.x), pz = THREE.MathUtils.clamp(z, -BOUNDS.z, BOUNDS.z);
  g.position.set(px, 0, pz);
  scene.add(g);
  const L = { id: newId('l'), kind, item, count, obj: g, x: px, z: pz, born: now };
  loot.push(L);
  return L;
}
function pickupLoot(L) {
  if (L.kind === 'item') {
    if (save.inventory.length >= MAX_INV) { if (!L.fullWarned) { toast('背包滿了！先整理一下（按 I）'); L.fullWarned = true; } return; }
    save.inventory.push(L.item);
    save.stats.itemsLooted++;
    const R = RARITIES[L.item.rarity];
    toast(`撿到 <b style="color:${R.color}">${L.item.name}</b>（${R.name}）`);
    if (!invOpen()) $('btnInv').classList.add('badge');
  } else {
    save.balls += L.count;
    toast(`撿到捕捉罐 ×${L.count}`);
  }
  scene.remove(L.obj);
  loot.splice(loot.indexOf(L), 1);
  updateHud(); if (invOpen()) renderInventory();
  writeSave();
}

// ---------- 投射物 / 特效 ----------
const projectiles = [];
const effects = [];
function spawnOrb(from, target, dmg, color, owner) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(from.x, 1.3, from.z); scene.add(mesh);
  projectiles.push({ kind: 'orb', mesh, target, dmg, owner, life: 2.2, speed: 11 });
}
function spawnRing(pos, radius, color, dur = 0.4) {
  const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.8, radius, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.15, pos.z); scene.add(m);
  effects.push({ mesh: m, t: 0, dur, grow: true });
}
function spawnSparkle(pos, color) {
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.set(pos.x, 1, pos.z); scene.add(m);
    effects.push({ mesh: m, t: 0, dur: 0.8, vel: new THREE.Vector3(rand(-3, 3), rand(2, 5), rand(-3, 3)) });
  }
}
const _v = new THREE.Vector3();
function floatText(pos, text, cls = '', y = 2.2) {
  _v.set(pos.x, y, pos.z).project(camera);
  if (_v.z > 1) return;
  const d = document.createElement('div');
  d.className = 'dmg ' + cls; d.textContent = text;
  d.style.left = ((_v.x + 1) / 2 * window.innerWidth + rand(-12, 12)) + 'px';
  d.style.top = ((1 - _v.y) / 2 * window.innerHeight) + 'px';
  $('dmgLayer').appendChild(d);
  setTimeout(() => d.remove(), 850);
}

// ---------- 戰鬥 ----------
const runtime = { petDamage: 0, heroDamage: 0, skillUses: 0, captureAttempts: 0, kills: 0, deaths: 0, captureLuck: null };
function dist2(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function faceTo(obj, target) { obj.rotation.y = Math.atan2(target.x - obj.position.x, target.z - obj.position.z); }
function isDizzy(m) { return now < m.dizzyUntil; }

function damageMonster(m, raw, source) {
  if (m.dead) return;
  let dmg = Math.max(1, Math.round(raw - m.dfn));
  const crit = source === 'hero' && Math.random() < 0.12;
  if (crit) dmg = Math.round(dmg * 1.8);
  const lowLine = m.maxHp * CAPTURE_HP_FRAC;
  let hp = m.hp - dmg;
  if (!m.dizzyUsed && hp <= lowLine) { // 第一次被打到低血量 → 頭暈，讓你可以抓
    hp = Math.max(1, Math.min(hp, Math.round(m.maxHp * 0.18)));
    if (hp <= 0) hp = 1;
    m.dizzyUsed = true;
    m.dizzyUntil = now + DIZZY_SECONDS;
    floatText(m.obj.position, '頭暈了！快抓！', 'info', 3);
  }
  dmg = m.hp - hp > 0 ? m.hp - hp : dmg;
  m.hp = hp;
  if (source === 'pet') runtime.petDamage += dmg; else runtime.heroDamage += dmg;
  floatText(m.obj.position, String(dmg), source === 'pet' ? 'pet' : crit ? 'big' : '');
  m.hurtT = 0.15;
  if (m.hp <= 0) killMonster(m);
  else if (!isDizzy(m)) setAnim(m, 'Hit_A', true, 1.5);
}

function killMonster(m) {
  m.hp = 0;
  save.stats.kills++; runtime.kills++;
  gainXp(m.def.xp * (1 + (m.level - 1) * 0.2));
  const p = m.obj.position;
  // 掉寶：第 1 次保證掉裝備，之後 55%，連續 2 隻沒掉就保證
  const itemChance = save.stats.kills <= 1 || pityCounter >= 2 ? 1 : 0.55;
  if (Math.random() < itemChance) {
    pityCounter = 0;
    const slot = SLOTS[Math.floor(Math.random() * SLOTS.length)].key;
    dropLoot('item', p.x + rand(-0.6, 0.6), p.z + rand(-0.6, 0.6), makeItem(slot, rollRarity(), m.level));
  } else pityCounter++;
  if (Math.random() < 0.4 || save.balls + countLootBalls() < 2) dropLoot('ball', p.x + rand(-0.8, 0.8), p.z + rand(-0.8, 0.8), null, Math.random() < 0.3 ? 2 : 1);
  spawnSparkle(p, 0xffffff);
  if (m.anim && m.anim.actions.Death_A) {
    setAnim(m, 'Death_A', true, 1.3);
    m.dead = true; scene.remove(m.bar, m.stars);
    monsters.splice(monsters.indexOf(m), 1);
    setTimeout(() => scene.remove(m.obj), 1100);
  } else removeMonster(m);
}
function countLootBalls() { return loot.filter((l) => l.kind === 'ball').reduce((a, l) => a + l.count, 0); }

function gainXp(x) {
  const P = save.player;
  P.xp += Math.round(x);
  let leveled = false;
  while (P.xp >= xpToNext(P.level)) { P.xp -= xpToNext(P.level); P.level++; leveled = true; }
  if (leveled) {
    recalcStats(); hero.hp = hero.maxHp;
    toast(`升級了！現在 Lv ${P.level}`);
    spawnRing(hero.obj.position, 2.5, 0xffd86b, 0.7);
    setAnim(hero, 'Cheer', true, 1.6);
    writeSave();
  }
  for (const pe of petEnts) {
    const d = pe.data; d.xp = (d.xp || 0) + Math.round(x * 0.8);
    let up = false;
    while (d.xp >= Math.round(xpToNext(d.level) * 0.8)) { d.xp -= Math.round(xpToNext(d.level) * 0.8); d.level++; up = true; }
    if (up) { const ns = petStats(d.type, d.level); pe.maxHp = ns.maxHp; pe.atk = ns.atk; pe.dfn = ns.def; pe.hp = pe.maxHp; toast(`${d.name} 升到 Lv ${d.level}！`); }
  }
  updateHud(); renderPetBar();
}

function damageHero(raw) {
  if (hero.dead) return;
  const dmg = Math.max(1, Math.round(raw - hero.stats.def * 0.6));
  hero.hp -= dmg;
  floatText(hero.obj.position, '-' + dmg, 'hero');
  if (hero.hp <= 0) {
    hero.hp = 0; hero.dead = true; runtime.deaths++;
    setAnim(hero, 'Death_A', true);
    $('deadMsg').classList.remove('hidden');
    setTimeout(() => {
      hero.dead = false; hero.hp = hero.maxHp; hero.obj.position.copy(HERO_SPAWN); updateCamera(0, true);
      if (hero.anim) hero.anim.lockUntil = 0; setAnim(hero, 'Idle');
      $('deadMsg').classList.add('hidden');
      for (const pe of petEnts) { pe.obj.position.set(HERO_SPAWN.x + (pe.idx ? 1.6 : -1.6), 0, HERO_SPAWN.z + 1.2); pe.hp = pe.maxHp; pe.faintUntil = 0; pe.obj.visible = true; }
      updateHud(); writeSave();
    }, 2500);
  }
  updateHud();
}
function damagePet(pe, raw) {
  if (now < pe.faintUntil) return;
  const dmg = Math.max(1, Math.round(raw - pe.dfn));
  pe.hp -= dmg;
  floatText(pe.obj.position, '-' + dmg, 'hero', 1.8);
  if (pe.hp <= 0) { pe.hp = 0; pe.faintUntil = now + 8; pe.obj.visible = false; pe.bar.visible = false; toast(`${pe.data.name} 累倒了，8 秒後回來`); }
  renderPetBar();
}

function useSkill() {
  if (!hero || hero.dead || !started) return;
  if (now < hero.skillReadyAt) return;
  hero.skillReadyAt = now + 5;
  runtime.skillUses++;
  setAnim(hero, '2H_Melee_Attack_Spin', true, 1.6);
  spawnRing(hero.obj.position, 4, 0x9f8cff, 0.45);
  const p = hero.obj.position;
  for (const m of [...monsters]) if (dist2(m.obj.position, p) < 4.2) damageMonster(m, hero.stats.atk * 1.8, 'skill');
}

function tryCapture() {
  if (!hero || hero.dead || !started) return;
  const p = hero.obj.position;
  let best = null, bd = 1e9;
  for (const m of monsters) {
    const d = dist2(m.obj.position, p);
    if (d < 10 && m.hp / m.maxHp <= CAPTURE_HP_FRAC && d < bd && !m.beingCaught) { best = m; bd = d; }
  }
  if (!best) { toast('先把怪物打到<b>頭暈</b>（血量很少）才能抓！'); return; }
  if (save.balls <= 0) { toast('捕捉罐用完了，打怪會掉喔'); return; }
  save.balls--; runtime.captureAttempts++;
  updateHud();
  best.beingCaught = true;
  best.dizzyUntil = Math.max(best.dizzyUntil, now + 1.2);
  faceTo(hero.obj, best.obj.position);
  setAnim(hero, 'Throw', true, 1.6);
  const jar = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), std(0xffb6e6, { emissive: 0xff5fc0, emissiveIntensity: 0.6 }));
  jar.position.set(p.x, 1.5, p.z); scene.add(jar);
  projectiles.push({ kind: 'jar', mesh: jar, from: p.clone(), target: best, t: 0, dur: 0.55 });
}
function resolveCapture(m) {
  m.beingCaught = false;
  if (m.dead) return;
  const frac = m.hp / m.maxHp;
  const chance = runtime.captureLuck ?? captureChance(frac);
  if (Math.random() < chance) {
    const pet = { id: newId('pet'), type: m.type, name: petNameFor(m.type), level: m.level, xp: 0, caughtAt: Date.now() };
    save.pets.push(pet);
    save.stats.captures++;
    spawnSparkle(m.obj.position, 0xff9ad8);
    removeMonster(m);
    let msg = `抓到了！<b>${pet.name}</b> 成為你的寵物`;
    if (save.activePets.length < 2) { save.activePets.push(pet.id); syncPetEntities(); msg += '，已經跟著你出戰'; }
    toast(msg);
    writeSave();
  } else {
    m.dizzyUntil = 0;
    floatText(m.obj.position, `掙脫了！（成功率 ${Math.round(chance * 100)}%）`, 'info', 3);
  }
  if (petOpen()) renderPets();
}

// ---------- 輸入 ----------
const keys = new Set();
const joy = { x: 0, z: 0, active: false, id: null };
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) { keys.add(k); return; }
  keys.add(k);
  if (!started) return;
  if (k === 'q') useSkill();
  if (k === 'e') tryCapture();
  if (k === 'i') togglePanel('invPanel');
  if (k === 'p') togglePanel('petPanel');
  if (k === 'escape') { closePanel('invPanel'); closePanel('petPanel'); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

const joyZone = $('joyZone'), joyBase = $('joyBase'), joyKnob = $('joyKnob');
function setTouchMode() { document.body.classList.add('touch'); }
if (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) setTouchMode();
function joyMove(e) {
  const r = joyBase.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const max = r.width / 2, len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const dead = 0.15;
  const nx = dx / max, ny = dy / max;
  joy.x = Math.abs(nx) > dead ? nx : 0; joy.z = Math.abs(ny) > dead ? ny : 0;
}
joyZone.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') setTouchMode();
  joy.active = true; joy.id = e.pointerId; joyZone.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault();
});
joyZone.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) joyMove(e); });
const joyEnd = (e) => { if (e.pointerId !== joy.id) return; joy.active = false; joy.x = joy.z = 0; joyKnob.style.transform = ''; };
joyZone.addEventListener('pointerup', joyEnd);
joyZone.addEventListener('pointercancel', joyEnd);

$('btnSkill').addEventListener('pointerdown', (e) => { e.preventDefault(); useSkill(); });
$('btnCapture').addEventListener('pointerdown', (e) => { e.preventDefault(); tryCapture(); });
$('btnInv').addEventListener('click', () => togglePanel('invPanel'));
$('btnPets').addEventListener('click', () => togglePanel('petPanel'));
$('btnReset').addEventListener('click', () => { resetFloor(); toast('樓層重置了，怪物全部回來！'); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closePanel(b.dataset.close)));

// ---------- UI ----------
function toast(html) {
  const d = document.createElement('div');
  d.className = 'toastMsg'; d.innerHTML = html;
  $('toast').appendChild(d);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
  setTimeout(() => d.remove(), 2500);
}
function updateHud() {
  if (!hero) return;
  const P = save.player;
  $('lvNum').textContent = P.level;
  $('hpFill').style.width = (hero.hp / hero.maxHp * 100) + '%';
  $('hpText').textContent = `${Math.max(0, Math.round(hero.hp))}/${hero.maxHp}`;
  $('xpFill').style.width = (P.xp / xpToNext(P.level) * 100) + '%';
  $('ballCount').textContent = save.balls;
}
function renderPetBar() {
  $('petBar').innerHTML = petEnts.map((pe) => `<div class="petChip">${PET_ICON[pe.data.type]} ${pe.data.name} Lv${pe.data.level}<div class="mini"><div style="width:${pe.hp / pe.maxHp * 100}%"></div></div></div>`).join('');
}
const invOpen = () => !$('invPanel').classList.contains('hidden');
const petOpen = () => !$('petPanel').classList.contains('hidden');
function togglePanel(id) { if ($(id).classList.contains('hidden')) openPanel(id); else closePanel(id); }
function openPanel(id) {
  for (const p of ['invPanel', 'petPanel']) if (p !== id) closePanel(p);
  $(id).classList.remove('hidden');
  if (id === 'invPanel') { selectedItem = null; renderInventory(); $('btnInv').classList.remove('badge'); }
  if (id === 'petPanel') renderPets();
}
function closePanel(id) { $(id).classList.add('hidden'); }

let selectedItem = null;
const slotIcon = (k) => SLOTS.find((s) => s.key === k).icon;
function renderInventory() {
  const s = hero.stats;
  $('statLine').innerHTML = `❤️ 生命 ${hero.maxHp}　⚔️ 攻擊 ${Math.round(s.atk)}　🛡️ 防禦 ${Math.round(s.def)}　👟 速度 ${s.speed.toFixed(1)}`;
  $('equipSlots').innerHTML = SLOTS.map((sl) => {
    const it = save.equipped[sl.key];
    const c = it ? RARITIES[it.rarity].color : '#fff3';
    return `<button class="slot" data-slot="${sl.key}" style="border-color:${c}"><div class="sn">${sl.icon} ${sl.name}</div><div class="in" style="color:${it ? c : '#fff8'}">${it ? it.name : '（空）'}</div></button>`;
  }).join('');
  $('invCount').textContent = `背包 ${save.inventory.length}/${MAX_INV}`;
  $('invGrid').innerHTML = save.inventory.length ? save.inventory.map((it) => {
    const better = itemScore(it) > itemScore(save.equipped[it.slot]);
    return `<button class="cell ${better ? 'up' : ''}" data-id="${it.id}" style="border-color:${RARITIES[it.rarity].color};background:${RARITIES[it.rarity].color}22">${slotIcon(it.slot)}<span class="lvl">Lv${it.level}</span></button>`;
  }).join('') : '<div class="empty" style="grid-column:1/-1">還沒有東西，去打怪撿寶吧！</div>';
  $('equipSlots').querySelectorAll('.slot').forEach((b) => b.addEventListener('click', () => { const it = save.equipped[b.dataset.slot]; if (it) showDetail(it, true); }));
  $('invGrid').querySelectorAll('.cell').forEach((b) => b.addEventListener('click', () => showDetail(save.inventory.find((i) => i.id === b.dataset.id), false)));
  if (!selectedItem) $('itemDetail').classList.add('hidden');
}
function showDetail(it, equipped) {
  selectedItem = it;
  const R = RARITIES[it.rarity], cur = save.equipped[it.slot];
  const sl = SLOTS.find((s) => s.key === it.slot);
  $('itemDetail').classList.remove('hidden');
  $('itemDetail').innerHTML = `<div><b style="color:${R.color}">${it.name}</b>　<span class="small">${R.name} · ${sl.name} · Lv${it.level}</span></div>
    <div style="margin-top:4px">${statText(it.stats)}</div>
    ${!equipped && cur ? `<div class="small" style="margin-top:4px">目前穿著：${cur.name}（${statText(cur.stats)}）</div>` : ''}
    <div class="btnrow">${equipped ? '<button id="dUnequip">脫下</button>' : '<button class="eq" id="dEquip">裝備</button><button id="dDrop">丟掉</button>'}</div>`;
  if (equipped) $('dUnequip').onclick = () => { unequip(it.slot); };
  else { $('dEquip').onclick = () => equipItem(it.id); $('dDrop').onclick = () => { save.inventory = save.inventory.filter((i) => i.id !== it.id); selectedItem = null; renderInventory(); writeSave(); }; }
}
function equipItem(id) {
  const it = save.inventory.find((i) => i.id === id); if (!it) return;
  const cur = save.equipped[it.slot];
  save.inventory = save.inventory.filter((i) => i.id !== id);
  if (cur) save.inventory.push(cur);
  save.equipped[it.slot] = it;
  recalcStats(); applyAppearance(); updateHud();
  selectedItem = null; if (invOpen()) renderInventory();
  toast(`穿上了 <b style="color:${RARITIES[it.rarity].color}">${it.name}</b>`);
  writeSave();
}
function unequip(slot) {
  const cur = save.equipped[slot]; if (!cur) return;
  if (save.inventory.length >= MAX_INV) { toast('背包滿了'); return; }
  save.equipped[slot] = null; save.inventory.push(cur);
  recalcStats(); applyAppearance(); updateHud(); selectedItem = null; renderInventory(); writeSave();
}
$('btnAutoEquip').addEventListener('click', () => {
  let n = 0;
  for (const sl of SLOTS) {
    const best = save.inventory.filter((i) => i.slot === sl.key).sort((a, b) => itemScore(b) - itemScore(a))[0];
    if (best && itemScore(best) > itemScore(save.equipped[sl.key])) {
      const cur = save.equipped[sl.key];
      save.inventory = save.inventory.filter((i) => i.id !== best.id);
      if (cur) save.inventory.push(cur);
      save.equipped[sl.key] = best; n++;
    }
  }
  recalcStats(); applyAppearance(); updateHud(); selectedItem = null; renderInventory(); writeSave();
  toast(n ? `換上了 ${n} 件更強的裝備` : '已經是最強的了');
});

function renderPets() {
  const L = $('petList');
  if (!save.pets.length) { L.innerHTML = '<div class="empty">還沒有寵物。把怪物打到頭暈冒星星，再按 🫙 捕捉！</div>'; return; }
  L.innerHTML = save.pets.map((p) => {
    const on = save.activePets.includes(p.id);
    const st = petStats(p.type, p.level);
    return `<div class="petRow ${on ? 'on' : ''}"><div class="pic">${PET_ICON[p.type]}</div><div class="info"><b>${p.name}</b>　Lv${p.level}<div class="small">${MONSTERS[p.type].ranged ? '遠程' : '近戰'} · 生命 ${st.maxHp} · 攻擊 ${Math.round(st.atk)} · 經驗 ${p.xp || 0}/${Math.round(xpToNext(p.level) * 0.8)}</div></div>
      <button class="${on ? 'on' : ''}" data-pet="${p.id}">${on ? '出戰中' : '帶出戰'}</button><button data-free="${p.id}" title="放生">🕊️</button></div>`;
  }).join('');
  L.querySelectorAll('[data-pet]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.pet;
    if (save.activePets.includes(id)) save.activePets = save.activePets.filter((x) => x !== id);
    else { if (save.activePets.length >= 2) { toast('最多只能帶 2 隻，先讓一隻休息'); return; } save.activePets.push(id); }
    syncPetEntities(); renderPets(); writeSave();
  }));
  L.querySelectorAll('[data-free]').forEach((b) => b.addEventListener('click', () => {
    const p = save.pets.find((x) => x.id === b.dataset.free);
    if (!confirm(`確定要放生 ${p.name} 嗎？`)) return;
    save.pets = save.pets.filter((x) => x.id !== p.id); save.activePets = save.activePets.filter((x) => x !== p.id);
    syncPetEntities(); renderPets(); writeSave();
  }));
}

// ---------- 遊戲流程 ----------
let started = false;
function resetFloor() {
  for (const m of [...monsters]) removeMonster(m);
  for (const l of [...loot]) scene.remove(l.obj);
  loot.length = 0;
  if (hero) { hero.obj.position.copy(HERO_SPAWN); hero.hp = hero.maxHp; updateCamera(0, true); }
  for (const pe of petEnts) { pe.obj.position.set(HERO_SPAWN.x + (pe.idx ? 1.6 : -1.6), 0, HERO_SPAWN.z + 1.2); pe.hp = pe.maxHp; pe.faintUntil = 0; pe.obj.visible = true; }
  fillMonsters(true);
  updateHud();
}

function moveWithCollision(obj, dx, dz, radius = 0.5) {
  let x = obj.position.x + dx, z = obj.position.z + dz;
  x = THREE.MathUtils.clamp(x, -BOUNDS.x, BOUNDS.x); z = THREE.MathUtils.clamp(z, -BOUNDS.z, BOUNDS.z);
  for (const c of colliders) {
    const ddx = x - c.x, ddz = z - c.z, d = Math.hypot(ddx, ddz), min = c.r + radius;
    if (d < min && d > 1e-4) { x = c.x + ddx / d * min; z = c.z + ddz / d * min; }
  }
  obj.position.x = x; obj.position.z = z;
}

let spawnT = 0, saveT = 0;
const camOffset = new THREE.Vector3();
function update(dt) {
  now += dt;
  // 主角移動
  const P = hero.obj.position;
  let mx = 0, mz = 0;
  if (!hero.dead) {
    if (keys.has('w') || keys.has('arrowup')) mz -= 1;
    if (keys.has('s') || keys.has('arrowdown')) mz += 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    mx += joy.x; mz += joy.z;
  }
  const len = Math.hypot(mx, mz);
  const moving = len > 0.05;
  if (moving) {
    const sp = hero.stats.speed * Math.min(1, len) / len;
    moveWithCollision(hero.obj, mx * sp * dt, mz * sp * dt);
    if (!hero.anim || now >= hero.anim.lockUntil) hero.obj.rotation.y = Math.atan2(mx, mz);
  }
  if (!hero.dead) baseAnim(hero, moving);
  // 自動攻擊：最近、不在頭暈的怪
  hero.atkT -= dt;
  if (!hero.dead && hero.atkT <= 0) {
    let best = null, bd = 1e9;
    const range = save.equipped.weapon && SLOT_VARIANTS.weapon[save.equipped.weapon.variant].model === '2H_Sword' ? 2.7 : 2.3;
    for (const m of monsters) { if (isDizzy(m) || m.beingCaught) continue; const d = dist2(m.obj.position, P); if (d < range && d < bd) { bd = d; best = m; } }
    if (best) {
      hero.atkT = 0.7 / (1 + hero.stats.spd * 0.6);
      faceTo(hero.obj, best.obj.position);
      setAnim(hero, '1H_Melee_Attack_Chop', true, 1.9);
      const target = best;
      setTimeout(() => { if (!target.dead && dist2(target.obj.position, hero.obj.position) < 3.2) damageMonster(target, hero.stats.atk * rand(0.9, 1.1), 'hero'); }, 160);
    }
  }
  // 怪物
  for (const m of [...monsters]) {
    const mp = m.obj.position;
    const dizzy = isDizzy(m);
    m.stars.visible = dizzy;
    if (dizzy) { m.stars.position.set(mp.x, m.barY - 0.35, mp.z); m.stars.rotation.y += dt * 4; }
    // 目標：主角或寵物，最近的
    let tgt = null, td = 1e9;
    if (!hero.dead) { td = dist2(mp, P); tgt = hero; }
    for (const pe of petEnts) { if (now < pe.faintUntil) continue; const d = dist2(mp, pe.obj.position); if (d < td) { td = d; tgt = pe; } }
    let mv = false;
    if (!dizzy && tgt && td < m.def.aggro) {
      const tp = tgt.obj.position;
      const want = m.def.ranged ? m.def.range * 0.8 : m.def.range * 0.85;
      if (td > want) {
        const dx = tp.x - mp.x, dz = tp.z - mp.z, l = Math.hypot(dx, dz);
        moveWithCollision(m.obj, dx / l * m.def.speed * dt, dz / l * m.def.speed * dt, 0.45); mv = true;
      }
      if (!m.anim || now >= m.anim.lockUntil) faceTo(m.obj, tp);
      m.attackT -= dt;
      if (m.attackT <= 0 && td <= m.def.range) {
        m.attackT = m.def.attackCd;
        if (m.def.ranged) { setAnim(m, 'Spellcast_Shoot', true, 1.4); spawnOrb(mp, tgt, m.atk, 0xb36bff, m); }
        else {
          setAnim(m, m.anim ? '1H_Melee_Attack_Chop' : 'x', true, 1.4);
          if (!m.anim) m.hop = 0.3;
          const t2 = tgt;
          setTimeout(() => { if (m.dead || isDizzy(m)) return; if (dist2(m.obj.position, t2.obj.position) < m.def.range + 0.6) t2 === hero ? damageHero(m.atk) : damagePet(t2, m.atk); }, 250);
        }
      }
    } else if (!dizzy) {
      m.wanderT -= dt;
      if (m.wanderT <= 0) { m.wanderT = rand(2, 5); m.wander.set(THREE.MathUtils.clamp(mp.x + rand(-4, 4), -18, 18), 0, THREE.MathUtils.clamp(mp.z + rand(-4, 4), -14, 14)); }
      const dx = m.wander.x - mp.x, dz = m.wander.z - mp.z, l = Math.hypot(dx, dz);
      if (l > 0.5) { moveWithCollision(m.obj, dx / l * m.def.speed * 0.35 * dt, dz / l * m.def.speed * 0.35 * dt, 0.45); m.obj.rotation.y = Math.atan2(dx, dz); mv = true; }
    }
    if (m.anim) baseAnim(m, mv);
    else { // 史萊姆彈跳
      const b = m.obj.userData.body; const ph = now * (mv ? 9 : 4) + m.obj.id;
      b.scale.y = 0.78 + Math.sin(ph) * 0.08; b.scale.x = b.scale.z = 1 - Math.sin(ph) * 0.05;
      m.obj.position.y = mv ? Math.abs(Math.sin(ph)) * 0.25 : 0;
      if (m.hop) { m.hop -= dt; m.obj.position.y += 0.3; }
      b.material.emissive.setHex(m.hurtT > 0 ? 0xff4040 : 0x000000);
    }
    m.hurtT -= dt;
    if (m.anim) m.anim.mixer.update(dt);
    const frac = m.hp / m.maxHp;
    setBar(m.bar, frac, frac <= CAPTURE_HP_FRAC ? 0xffd33d : 0xe83b3b);
    m.bar.position.set(mp.x, m.barY, mp.z); m.bar.quaternion.copy(camera.quaternion);
  }
  // 寵物
  petEnts.forEach((pe, i) => {
    const pp = pe.obj.position;
    if (now < pe.faintUntil) return;
    if (!pe.obj.visible) { pe.obj.visible = true; pe.bar.visible = true; pe.hp = pe.maxHp; pp.set(P.x + (i ? 1.6 : -1.6), 0, P.z + 1.2); renderPetBar(); }
    let tgt = null, td = 1e9;
    for (const m of monsters) { if (isDizzy(m) || m.beingCaught) continue; if (dist2(m.obj.position, P) > 8) continue; const d = dist2(m.obj.position, pp); if (d < td) { td = d; tgt = m; } }
    let mv = false;
    const speed = 6.2;
    if (tgt) {
      const want = pe.def.ranged ? 5.5 : 1.5;
      const tp = tgt.obj.position;
      if (td > want) { const dx = tp.x - pp.x, dz = tp.z - pp.z, l = Math.hypot(dx, dz); moveWithCollision(pe.obj, dx / l * speed * dt, dz / l * speed * dt, 0.4); mv = true; }
      faceTo(pe.obj, tp);
      pe.attackT -= dt;
      if (pe.attackT <= 0 && td <= want + 0.4) {
        pe.attackT = pe.def.ranged ? 1.4 : 1.0;
        if (pe.def.ranged) { setAnim(pe, 'Spellcast_Shoot', true, 1.4); spawnOrb(pp, tgt, pe.atk, 0x7fe6ff, 'pet'); }
        else { setAnim(pe, '1H_Melee_Attack_Chop', true, 1.5); if (!pe.anim) pe.hop = 0.25; const t2 = tgt; setTimeout(() => { if (!t2.dead && dist2(t2.obj.position, pe.obj.position) < 2.4) damageMonster(t2, pe.atk, 'pet'); }, 220); }
      }
    } else {
      const fx = P.x + (i ? 1.6 : -1.6), fz = P.z + 1.3;
      const dx = fx - pp.x, dz = fz - pp.z, l = Math.hypot(dx, dz);
      if (l > 0.4) { const s = Math.min(l * 3, speed * 1.2); moveWithCollision(pe.obj, dx / l * s * dt, dz / l * s * dt, 0.4); pe.obj.rotation.y = Math.atan2(dx, dz); mv = l > 0.8; }
      if (l > 14) pp.set(fx, 0, fz);
    }
    if (pe.anim) { baseAnim(pe, mv); pe.anim.mixer.update(dt); }
    else { const b = pe.obj.userData.body; const ph = now * (mv ? 9 : 4) + i; b.scale.y = 0.78 + Math.sin(ph) * 0.08; pp.y = mv ? Math.abs(Math.sin(ph)) * 0.25 : 0; if (pe.hop) { pe.hop -= dt; pp.y += 0.3; } }
    setBar(pe.bar, pe.hp / pe.maxHp);
    pe.bar.position.set(pp.x, pe.barY, pp.z); pe.bar.quaternion.copy(camera.quaternion);
  });
  // 互相推開（不要疊在一起）
  const bodies = [{ o: hero.obj, r: 0.55, fixed: true }, ...monsters.map((m) => ({ o: m.obj, r: m.type === 'slime' ? 0.6 : 0.5 })), ...petEnts.filter((pe) => pe.obj.visible).map((pe) => ({ o: pe.obj, r: 0.4 }))];
  for (let a = 0; a < bodies.length; a++) for (let c = a + 1; c < bodies.length; c++) {
    const A = bodies[a], B = bodies[c];
    const dx = B.o.position.x - A.o.position.x, dz = B.o.position.z - A.o.position.z, d = Math.hypot(dx, dz) || 0.01, min = A.r + B.r;
    if (d < min) { const push = (min - d) / 2, nx = dx / d, nz = dz / d; if (!A.fixed) { A.o.position.x -= nx * push; A.o.position.z -= nz * push; } B.o.position.x += nx * push * (A.fixed ? 2 : 1); B.o.position.z += nz * push * (A.fixed ? 2 : 1); }
  }
  // 投射物
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    if (pr.kind === 'jar') {
      pr.t += dt; const k = Math.min(1, pr.t / pr.dur);
      const tp = pr.target.obj.position;
      pr.mesh.position.set(pr.from.x + (tp.x - pr.from.x) * k, 1.5 + Math.sin(k * Math.PI) * 2.2 - k * 0.8, pr.from.z + (tp.z - pr.from.z) * k);
      pr.mesh.rotation.x += dt * 12;
      if (k >= 1) { scene.remove(pr.mesh); projectiles.splice(i, 1); resolveCapture(pr.target); }
      continue;
    }
    pr.life -= dt;
    const tgt = pr.target;
    const tp = tgt.obj.position;
    const dx = tp.x - pr.mesh.position.x, dz = tp.z - pr.mesh.position.z, l = Math.hypot(dx, dz);
    const gone = tgt.dead || (tgt.faintUntil && now < tgt.faintUntil) || (tgt === hero && hero.dead);
    if (pr.life <= 0 || gone) { scene.remove(pr.mesh); projectiles.splice(i, 1); continue; }
    if (l < 0.7) {
      scene.remove(pr.mesh); projectiles.splice(i, 1);
      if (pr.owner === 'pet') { if (!isDizzy(tgt)) damageMonster(tgt, pr.dmg, 'pet'); }
      else if (tgt === hero) damageHero(pr.dmg); else damagePet(tgt, pr.dmg);
      continue;
    }
    pr.mesh.position.x += dx / l * pr.speed * dt; pr.mesh.position.z += dz / l * pr.speed * dt;
  }
  // 特效
  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i]; ef.t += dt; const k = ef.t / ef.dur;
    if (ef.grow) { ef.mesh.scale.setScalar(0.3 + k * 0.9); ef.mesh.material.opacity = 0.8 * (1 - k); }
    if (ef.vel) { ef.mesh.position.addScaledVector(ef.vel, dt); ef.vel.y -= 9 * dt; ef.mesh.material.opacity = 1 - k; }
    if (k >= 1) { scene.remove(ef.mesh); effects.splice(i, 1); }
  }
  // 撿寶
  for (const L of [...loot]) {
    if (L.obj.userData.spin) { L.obj.userData.spin.rotation.y += dt * 2; L.obj.userData.spin.position.y = (L.kind === 'item' ? 0.6 : 0.4) + Math.sin(now * 3 + L.x) * 0.1; }
    if (!hero.dead && now - L.born > 0.35 && Math.hypot(L.x - P.x, L.z - P.z) < 1.3) pickupLoot(L);
  }
  // 冷卻 UI
  const cd = hero.skillReadyAt - now;
  $('btnSkill').classList.toggle('cooling', cd > 0);
  $('skillCd').textContent = cd > 0 ? Math.ceil(cd) : '';
  $('btnCapture').classList.toggle('ready', monsters.some((m) => m.hp / m.maxHp <= CAPTURE_HP_FRAC && dist2(m.obj.position, P) < 10));
  // 慢慢回血（沒打架時）
  if (!hero.dead && hero.hp < hero.maxHp && !monsters.some((m) => dist2(m.obj.position, P) < 8)) { hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.04 * dt); }
  // 補怪
  spawnT -= dt;
  if (spawnT <= 0) { spawnT = 3; if (monsters.length < MAX_MONSTERS) fillMonsters(false); }
  saveT -= dt;
  if (saveT <= 0) { saveT = 4; writeSave(); updateHud(); }
  if (hero.anim) hero.anim.mixer.update(dt);
  // 火把閃爍
  if (!runtime.freezeFx) torches.forEach((t, i) => { t.intensity = 26 + Math.sin(now * 9 + i * 2) * 3 + Math.sin(now * 23 + i) * 2; });
  updateCamera(dt, false);
}
function updateCamera(dt, snap) {
  const P = hero.obj.position;
  const portrait = window.innerHeight > window.innerWidth;
  camOffset.set(0, portrait ? 17 : 13, portrait ? 11 : 10);
  const want = _v.set(P.x, 0, Math.min(P.z, portrait ? 10 : 8.5)).add(camOffset);
  if (snap) camera.position.copy(want); else camera.position.lerp(want, Math.min(1, dt * 6));
  camera.lookAt(camera.position.x, 0, camera.position.z - camOffset.z + (portrait ? 1.5 : 0));
  camera.updateMatrixWorld();
  sun.position.set(P.x + 8, 20, P.z + 6); sun.target.position.set(P.x, 0, P.z);
}

let lastHud = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  if (started) {
    update(dt);
    if (now - lastHud > 0.1) { lastHud = now; updateHud(); }
  }
  renderer.render(scene, camera);
}

// ---------- 開始 ----------
async function boot() {
  await loadAssets();
  buildDungeon();
  $('loadMsg').textContent = assetsOk ? '準備好了！' : '部分素材載入失敗，改用簡單形狀';
  $('btnStart').textContent = save ? `繼續冒險（Lv ${save.player.level}）` : '開始冒險';
  if (save) $('btnNew').classList.remove('hidden');
  camera.position.set(0, 15, 22); camera.lookAt(0, 0, 8);
  loop();
  window.__pdReady = true;
}
function startGame() {
  if (!save) save = newSave();
  $('start').classList.add('hidden'); $('hud').classList.remove('hidden');
  createHero(); syncPetEntities();
  updateCamera(0, true);
  fillMonsters(true);
  started = true; updateHud(); writeSave();
  toast('走到怪物旁邊就會自動攻擊！');
}
$('btnStart').addEventListener('click', startGame);
$('btnNew').addEventListener('click', () => {
  if (!confirm('確定要清除存檔、從頭開始嗎？')) return;
  localStorage.removeItem(SAVE_KEY); save = null; startGame();
});

// 測試用（只有網址加 ?test=1 才打開）
if (TEST) {
  window.__pd = {
    get save() { return save; }, get hero() { return hero; }, monsters, petEnts, loot, runtime, projectiles,
    get now() { return now; }, get started() { return started; },
    appearance: appearanceSignature,
    api: {
      clearMonsters() { for (const m of [...monsters]) removeMonster(m); },
      spawn(type, x, z, level) { const m = spawnMonster(type, x, z, level); return m.id; },
      setCaptureLuck(v) { runtime.captureLuck = v; },
      giveItem(slot, rarity, variant) { const it = makeItem(slot, rarity, save.player.level, variant); save.inventory.push(it); return it.id; },
      equip: equipItem,
      teleport(x, z) { hero.obj.position.set(x, 0, z); updateCamera(0, true); },
      freezeSpawns() { spawnT = 1e9; },
      heroInvincible() { hero.def = 0; hero.stats.def = 9999; },
      setMonsterHpFrac(id, f) { const m = monsters.find((x) => x.id === id); if (m) { m.hp = Math.max(1, Math.round(m.maxHp * f)); m.dizzyUsed = true; } },
      freezeHeroAnim(on) { if (hero.anim) hero.anim.mixer.timeScale = on ? 0 : 1; runtime.freezeFx = on; },
      faceHero(rad) { hero.obj.rotation.y = rad; },
      heroScreen() { _v.copy(hero.obj.position); _v.y = 1.1; _v.project(camera); return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight }; },
      heroDiff(w = 150, h = 190) { // 主角周圍畫面跟上一次比，平均差多少
        updateCamera(0, true); renderer.render(scene, camera);
        const sp = this.heroScreen(); const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); const dpr = renderer.getPixelRatio();
        g.drawImage(renderer.domElement, (sp.x - w / 2) * dpr, (sp.y - h / 2) * dpr, w * dpr, h * dpr, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h).data; const prev = this._prev; this._prev = d;
        if (!prev) return null; let sum = 0, changed = 0;
        for (let i = 0; i < d.length; i += 4) { const k = Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]); sum += k; if (k > 40) changed++; }
        return { mean: +(sum / (w * h)).toFixed(2), changedPct: +(changed / (w * h) * 100).toFixed(2) };
      },
    },
  };
}
boot();
