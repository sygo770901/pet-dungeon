// 模型：載入（用到才載）、怪物／寵物／魔王造型、進化外觀、主角裝備外觀
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { SPECIES, BOSSES, GEAR_BASES, RARITIES, SETS, baseOf, evoStage } from './data.js?v=2';

const loader = new GLTFLoader();
// 一般圖片載入比 ImageBitmap 穩（手機、無頭瀏覽器比較不會掉貼圖）
loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'pd_plain_textures' }; });
export const models = {};
const pending = {};
export const loadStats = { ok: 0, fail: 0, failed: [] };
let running = 0; const queue = [];
function pump() {
  while (running < 3 && queue.length) {
    const [key, res] = queue.shift(); running++;
    loader.loadAsync('assets/models/' + key + '.glb?v=2').then((g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      models[key] = g; loadStats.ok++;
    }).catch(() => { loadStats.fail++; loadStats.failed.push(key); console.warn('素材載入失敗，改用簡單形狀：', key); })
      .finally(() => { running--; res(models[key]); pump(); });
  }
}
export function loadModel(key) {
  if (models[key]) return Promise.resolve(models[key]);
  if (!pending[key]) pending[key] = new Promise((res) => { queue.push([key, res]); pump(); });
  return pending[key];
}
export function loadMany(keys, onProgress) {
  let n = 0; const uniq = [...new Set(keys)];
  return Promise.all(uniq.map((k) => loadModel(k).then(() => onProgress && onProgress(++n, uniq.length))));
}
export function cloneModel(key) {
  const m = models[key]; if (!m) return null;
  return m.animations.length || hasSkin(m.scene) ? SkeletonUtils.clone(m.scene) : m.scene.clone(true);
}
function hasSkin(o) { let s = false; o.traverse((x) => { if (x.isSkinnedMesh) s = true; }); return s; }
export const san = (n) => THREE.PropertyBinding.sanitizeNodeName(n);
export const getNode = (root, n) => root.getObjectByName(n) || root.getObjectByName(san(n));
export function std(color, opts = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...opts }); }
function meshes(o) { const r = []; o?.traverse((m) => { if (m.isMesh) r.push(m); }); return r; }
export function ownMaterials(o) { o.traverse((m) => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone(); m.frustumCulled = false; m.castShadow = true; } }); }
export function glowTint(o, color, amount, glow) {
  for (const m of meshes(o)) for (const mat of [].concat(m.material)) {
    if (amount > 0) mat.color.lerp(new THREE.Color(color), amount);
    if (mat.emissive && glow > 0) { mat.emissive.setHex(color); mat.emissiveIntensity = glow; }
  }
}

// ---------- 動畫 ----------
const ANIM = {
  kk: { idle: 'Idle', move: 'Running_A', attack: '1H_Melee_Attack_Chop', cast: 'Spellcast_Shoot', hit: 'Hit_A', death: 'Death_A', spin: '2H_Melee_Attack_Spin', cheer: 'Cheer' },
  qb: { idle: 'Idle', move: 'Walk', attack: 'Bite_Front', cast: 'Jump', hit: 'HitRecieve', death: 'Death', spin: 'Dance', cheer: 'Dance' },
  qg: { idle: 'Idle', move: 'Run', attack: 'Punch', cast: 'Weapon', hit: 'HitReact', death: 'Death', spin: 'Weapon', cheer: 'Wave' },
  qf: { idle: 'Flying_Idle', move: 'Fast_Flying', attack: 'Headbutt', cast: 'Punch', hit: 'HitReact', death: 'Death', spin: 'Punch', cheer: 'Flying_Idle' },
};
export function setupAnim(obj, fam, modelKey) {
  const mixer = new THREE.AnimationMixer(obj);
  const clips = fam === 'kk' ? (models.knight?.animations || []) : (models[modelKey]?.animations || []);
  const actions = {};
  for (const c of clips) actions[c.name] = mixer.clipAction(c);
  const map = {}; for (const [k, v] of Object.entries(ANIM[fam])) map[k] = actions[v] || actions[ANIM[fam].idle] || null;
  return { mixer, actions, map, cur: null, lockUntil: 0 };
}
export function playAnim(A, name, now, once = false, speed = 1) {
  if (!A) return;
  const a = A.map[name] || A.actions[name]; if (!a) return;
  if (A.cur === a && !once) return;
  const prev = A.cur;
  a.reset(); a.setEffectiveTimeScale(speed); a.setEffectiveWeight(1);
  a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
  a.fadeIn(0.12); a.play();
  if (prev && prev !== a) prev.fadeOut(0.12);
  A.cur = a;
  if (once) A.lockUntil = now + a.getClip().duration / speed * 0.9;
}

// ---------- 怪物／寵物／魔王 ----------
const heightCache = {};
function normalize(obj, key, targetH) {
  if (!heightCache[key]) {
    obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(obj, true);
    heightCache[key] = { h: Math.max(0.1, b.max.y - b.min.y), minY: b.min.y };
  }
  const { h, minY } = heightCache[key];
  const s = targetH / h;
  const wrap = new THREE.Group(); obj.scale.multiplyScalar(s); obj.position.y = -minY * s; wrap.add(obj);
  return wrap;
}
// stage：0 普通、1 第一次進化、2 第二次進化
export function modelKeyFor(def, stage) {
  if (stage > 0 && def.evo && def.evo.length) return def.evo[Math.min(stage, def.evo.length) - 1];
  return def.model;
}
export function famFor(def, stage) {
  if (stage > 0 && def.evo && def.evo.length) return (def.evoFam && def.evoFam[Math.min(stage, def.evo.length) - 1]) || def.fam;
  return def.fam;
}
export function creatureModels(def) { return [def.model, ...(def.evo || [])]; }

export function makeCreature(key, { stage = 0, boss = false, scale = 1 } = {}) {
  const def = boss ? BOSSES[key] : SPECIES[key];
  const mk = modelKeyFor(def, stage), fam = famFor(def, stage);
  let inner = cloneModel(mk), anim = null;
  const h = def.h * scale * (stage === 0 ? 1 : stage === 1 ? 1.2 : 1.35);
  let root;
  if (inner) {
    ownMaterials(inner);
    anim = setupAnim(inner, fam, mk);
    root = normalize(inner, mk, h);
  } else {
    root = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.25, h * 0.4, 6, 12), std(0xa080c0)); b.position.y = h * 0.5; root.add(b);
  }
  root.userData.h = h; root.userData.inner = inner;
  // 進化：沒有更多進化模型的，加上新的身體部件（角、翅膀、王冠、光環），輪廓真的會變
  const extraStage = stage - (def.evo ? Math.min(stage, def.evo.length) : 0);
  if (extraStage >= 1) addParts(root, h, extraStage === 1 ? ['horns', 'spikes'] : ['horns', 'wings', 'crown']);
  if (stage >= 2 && def.evo && def.evo.length >= 2) addParts(root, h, ['aura']);
  if (stage >= 2) addParts(root, h, ['aura']);
  if (boss && def.parts) addBossParts(root, inner, def.parts, h);
  return { root, anim, fam, h, modelKey: mk };
}

export function addParts(root, h, list) {
  for (const p of list) {
    if (p === 'horns') for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * 0.07, h * 0.3, 10), std(0xfff2d0, { emissive: 0xffaa33, emissiveIntensity: 0.2 })); c.position.set(sx * h * 0.18, h * 1.0, 0); c.rotation.z = -sx * 0.5; root.add(c); }
    if (p === 'spikes') for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * 0.05, h * 0.22, 8), std(0x8a5cff, { emissive: 0x6a3cff, emissiveIntensity: 0.3 })); c.position.set((i - 2) * h * 0.08, h * (0.75 + Math.abs(i - 2) * -0.05), -h * 0.22); c.rotation.x = -0.6; root.add(c); }
    if (p === 'wings') for (const sx of [-1, 1]) { const w = makeWing(h * 0.6, 0xffffff, 0xbfe3ff); w.position.set(sx * h * 0.18, h * 0.62, -h * 0.18); w.rotation.y = sx * 0.5; w.scale.x = sx; root.add(w); }
    if (p === 'crown') { const c = makeCrown(h * 0.16, 0xffc43d); c.position.y = h * 1.04; root.add(c); }
    if (p === 'aura') { const r = new THREE.Mesh(new THREE.TorusGeometry(h * 0.45, h * 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.7 })); r.rotation.x = Math.PI / 2; r.position.y = 0.08; r.userData.spin = 1; root.add(r); }
  }
}
function addBossParts(root, inner, parts, h) {
  const head = inner && getNode(inner, 'head'), hand = inner && getNode(inner, 'handslot.r'), chest = inner && getNode(inner, 'chest');
  if (parts.includes('crown')) { const c = makeCrown(0.32, 0xffc43d); if (head) { c.position.set(0, 1.25, 0); head.add(c); } else { c.position.y = h; root.add(c); } }
  if (parts.includes('bigsword')) { const s = cloneModel('sword_2handed'); if (s && hand) { s.scale.setScalar(1.6); hand.add(s); } }
  if (parts.includes('cape')) { const c = cloneModel('knight'); const cape = c && getNode(c, 'Knight_Cape'); if (cape && chest) { const m = cape.clone(); m.material = m.material.clone(); m.material.map = null; m.material.color.setHex(0xb01020); m.scale.multiplyScalar(1.3); chest.add(m); } }
}
export function makeCrown(r, color) {
  const g = new THREE.Group(); const mat = std(color, { metalness: 0.7, roughness: 0.3, emissive: color, emissiveIntensity: 0.25 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.5, 16, 1, true), mat); mat.side = THREE.DoubleSide; g.add(band);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.22, r * 0.7, 6), mat); s.position.set(Math.cos(a) * r, r * 0.55, Math.sin(a) * r); g.add(s); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.12), std(i % 2 ? 0xff3355 : 0x33aaff, { emissive: i % 2 ? 0xff3355 : 0x33aaff, emissiveIntensity: 0.5 })); gem.position.set(Math.cos(a) * r * 1.02, 0, Math.sin(a) * r * 1.02); g.add(gem); }
  return g;
}
export function makeWing(size, color, tip, bat = false) {
  const s = new THREE.Shape();
  if (bat) { s.moveTo(0, 0); s.lineTo(size, size * 0.5); s.lineTo(size * 0.85, size * 0.05); s.lineTo(size * 0.65, size * 0.25); s.lineTo(size * 0.5, -size * 0.1); s.lineTo(size * 0.3, size * 0.12); s.lineTo(0, -size * 0.2); }
  else { s.moveTo(0, 0); s.bezierCurveTo(size * 0.3, size * 0.7, size * 0.9, size * 0.8, size, size * 0.55); s.bezierCurveTo(size * 0.8, size * 0.3, size * 0.7, 0, size * 0.55, -size * 0.25); s.bezierCurveTo(size * 0.4, -size * 0.1, size * 0.2, -size * 0.2, 0, -size * 0.1); }
  const geo = new THREE.ShapeGeometry(s, 8);
  const mat = std(color, { side: THREE.DoubleSide, emissive: tip, emissiveIntensity: 0.25 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  if (!bat) for (let i = 1; i <= 2; i++) { const f = new THREE.Mesh(geo, mat); f.scale.setScalar(1 - i * 0.22); f.position.set(0, -size * 0.12 * i, 0.01 * i); g.add(f); }
  return g;
}

// ---------- 主角裝備外觀 ----------
export const GEAR_PRELOAD = () => {
  const s = new Set(['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded', 'skeleton_warrior', 'skeleton_rogue', 'skeleton_mage']);
  for (const list of Object.values(GEAR_BASES)) for (const b of list) if (b.look.model) s.add(b.look.model);
  return [...s];
};
const BODY_PARTS = { knight: 'Knight', barbarian: 'Barbarian', mage: 'Mage', rogue: 'Rogue', skeleton_warrior: 'Skeleton_Warrior', skeleton_rogue: 'Skeleton_Rogue' };

export function makeHero() {
  let obj = cloneModel('knight');
  if (!obj) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.8, 6, 12), std(0x9fb8ff)); b.position.y = 0.9; g.add(b); return { obj: g, anim: null, gear: null }; }
  ownMaterials(obj);
  const anim = setupAnim(obj, 'kk', 'knight');
  const get = (n) => getNode(obj, n);
  const body = get('Knight_Body');
  const gear = {
    root: obj, skeleton: body.skeleton, rigParent: body.parent,
    base: { body: [body, get('Knight_ArmLeft'), get('Knight_ArmRight')], legs: [get('Knight_LegLeft'), get('Knight_LegRight')], head: get('Knight_Head') },
    builtin: ['Knight_Helmet', 'Knight_Cape', '1H_Sword', '2H_Sword', '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield'].map(get).filter(Boolean),
    bones: { head: get('head'), chest: get('chest'), handR: get('handslot.r'), handL: get('handslot.l'), upperL: get('upperarm.l'), upperR: get('upperarm.r'), footL: get('foot.l'), footR: get('foot.r'), shinL: get('lowerleg.l'), shinR: get('lowerleg.r') },
    added: [],
  };
  for (const b of gear.builtin) b.visible = false;
  for (const m of [...gear.base.body, ...gear.base.legs]) m.userData.baseColor = m.material.color.clone();
  return { obj, anim, gear };
}

function skinnedFrom(gear, srcKey, meshName) {
  const src = models[srcKey] && getNode(models[srcKey].scene, meshName);
  if (!src || !src.isSkinnedMesh) return null;
  const m = new THREE.SkinnedMesh(src.geometry, src.material.clone());
  m.name = 'gear_' + meshName; m.castShadow = true; m.frustumCulled = false;
  m.bind(gear.skeleton, src.bindMatrix.clone());
  gear.rigParent.add(m); gear.added.push(m);
  return m;
}
function rigidFrom(gear, srcKey, nodeName) {
  const src = models[srcKey] && getNode(models[srcKey].scene, nodeName);
  if (!src) return null;
  const bone = getNode(gear.root, src.parent.name) || gear.bones.chest;
  const c = src.clone(true); ownMaterials(c); c.visible = true;
  bone.add(c); gear.added.push(c);
  return c;
}
function attach(gear, parent, obj) { if (!parent || !obj) return null; parent.add(obj); gear.added.push(obj); return obj; }

export function applyGear(hero, equipped) {
  const G = hero.gear; if (!G) return;
  for (const a of G.added) a.parent?.remove(a);
  G.added = [];
  const tintFor = (it) => it.set ? new THREE.Color(SETS[it.set].color).getHex() : RARITIES[it.rarity].hex;
  const amt = (it) => it.set ? 0.12 : [0, 0.06, 0.1, 0.14, 0.18][it.rarity];
  const glow = (it, strong) => (strong ? 1 : 0.25) * (it.set ? 0.2 : RARITIES[it.rarity].glow);
  const deco = (o, it, strong = false) => { if (o && it) glowTint(o, tintFor(it), amt(it), glow(it, strong)); return o; };
  const E = equipped;
  // 鎧甲：換整個身體＋手臂的模型
  const armor = E.armor && baseOf(E.armor);
  const bodyKey = armor ? armor.look.body : null;
  for (const m of G.base.body) { m.visible = !bodyKey || bodyKey === 'knight'; m.material.color.copy(m.userData.baseColor); if (!bodyKey) m.material.color.multiply(new THREE.Color(0xd2b48c)); m.material.emissiveIntensity = 0; }
  if (bodyKey && bodyKey !== 'knight') { const P = BODY_PARTS[bodyKey]; for (const n of ['_Body', '_ArmLeft', '_ArmRight']) deco(skinnedFrom(G, bodyKey, P + n), E.armor); }
  else if (bodyKey === 'knight') for (const m of G.base.body) deco(m, E.armor);
  if (armor?.look.proc) armorExtras(G, armor.look.proc, E.armor, tintFor(E.armor));
  // 鞋子：換腿的模型＋加靴子部件
  const boots = E.boots && baseOf(E.boots);
  const legKey = boots ? boots.look.legs : null;
  for (const m of G.base.legs) { m.visible = !legKey || legKey === 'knight'; m.material.color.copy(m.userData.baseColor); if (!legKey) m.material.color.multiply(new THREE.Color(0xd2b48c)); m.material.emissiveIntensity = 0; }
  if (legKey && legKey !== 'knight') { const P = BODY_PARTS[legKey]; for (const n of ['_LegLeft', '_LegRight']) deco(skinnedFrom(G, legKey, P + n), E.boots); }
  else if (legKey === 'knight') for (const m of G.base.legs) deco(m, E.boots);
  if (boots?.look.proc) bootExtras(G, boots.look.proc, tintFor(E.boots));
  // 頭盔
  G.base.head.visible = true;
  const helm = E.helmet && baseOf(E.helmet);
  if (helm) {
    if (helm.look.node) deco(rigidFrom(G, ...helm.look.node), E.helmet);
    if (helm.look.head) { G.base.head.visible = false; deco(skinnedFrom(G, ...helm.look.head), E.helmet); }
    if (helm.look.proc === 'crown') { const cr = makeCrown(0.36, tintFor(E.helmet) === 0xe8e8e8 ? 0xffc43d : tintFor(E.helmet)); cr.position.set(0, 1.05, 0); attach(G, G.bones.head, cr); }
    if (helm.look.proc === 'horns') for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.7, 10), std(0xf5ecd8, { emissive: tintFor(E.helmet), emissiveIntensity: 0.2 })); c.position.set(sx * 0.6, 1.0, 0); c.rotation.z = -sx * 0.95; attach(G, G.bones.head, c); }
  }
  // 披風
  const cape = E.cape && baseOf(E.cape);
  if (cape) {
    if (cape.look.node) deco(rigidFrom(G, ...cape.look.node), E.cape);
    if (cape.look.proc === 'angelwings' || cape.look.proc === 'demonwings') {
      const bat = cape.look.proc === 'demonwings';
      for (const sx of [-1, 1]) { const w = makeWing(1.3, bat ? 0x3a1030 : 0xffffff, bat ? 0xff2244 : tintFor(E.cape), bat); w.position.set(sx * 0.15, 0.35, -0.35); w.rotation.y = sx * (Math.PI / 2 + 0.6); w.userData.flap = sx; attach(G, G.bones.chest, w); }
    }
  }
  // 武器
  const wb = E.weapon && baseOf(E.weapon);
  if (wb) {
    let w = null;
    if (wb.look.model) w = cloneModel(wb.look.model);
    else w = makeProcWeapon(wb.look.proc);
    if (w) { ownMaterials(w); deco(w, E.weapon, true); attach(G, G.bones.handR, w); }
  }
  // 副手
  const sb = E.shield && baseOf(E.shield);
  if (sb) { const s = cloneModel(sb.look.model); if (s) { ownMaterials(s); deco(s, E.shield, true); attach(G, G.bones.handL, s); } }
}
function armorExtras(G, proc, it, col) {
  const mk = (geo, mat, bone, pos, rot) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos); if (rot) m.rotation.set(...rot); m.castShadow = true; attach(G, bone, m); };
  const metal = std(col, { metalness: 0.6, roughness: 0.3, emissive: col, emissiveIntensity: 0.15 });
  if (proc === 'pauldrons') for (const b of [G.bones.upperL, G.bones.upperR]) mk(new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal, b, new THREE.Vector3(0, 0.1, 0));
  if (proc === 'spikes') for (const b of [G.bones.upperL, G.bones.upperR]) for (let i = 0; i < 3; i++) mk(new THREE.ConeGeometry(0.08, 0.45, 8), std(0x2a2040, { emissive: col, emissiveIntensity: 0.3 }), b, new THREE.Vector3((i - 1) * 0.14, 0.25, 0), [0, 0, (i - 1) * 0.3]);
  if (proc === 'crystals') { const cm = std(0x9ff0ff, { transparent: true, opacity: 0.85, emissive: 0x40c0ff, emissiveIntensity: 0.6, roughness: 0.1 }); for (const b of [G.bones.upperL, G.bones.upperR]) { mk(new THREE.OctahedronGeometry(0.3), cm, b, new THREE.Vector3(0, 0.25, 0)); mk(new THREE.OctahedronGeometry(0.16), cm, b, new THREE.Vector3(0.15, 0.45, 0)); } mk(new THREE.OctahedronGeometry(0.22), cm, G.bones.chest, new THREE.Vector3(0, 0.35, 0.42)); }
}
function bootExtras(G, proc, col) {
  for (const [foot, shin, sx] of [[G.bones.footL, G.bones.shinL, 1], [G.bones.footR, G.bones.shinR, -1]]) {
    if (proc === 'ironboots') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.66), std(col, { metalness: 0.6, roughness: 0.3 })); b.position.set(0, 0.03, 0.08); attach(G, foot, b); }
    if (proc === 'furboots') { const f = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.12, 8, 16), std(0xf0e6d8, { roughness: 1 })); f.rotation.x = Math.PI / 2; f.position.set(0, 0.2, 0); attach(G, shin, f); }
    if (proc === 'wingboots') { const w = makeWing(0.45, 0xffffff, col); w.position.set(sx * 0.2, 0.15, -0.1); w.rotation.y = sx * Math.PI / 2; w.scale.x = -sx; attach(G, shin, w); }
    if (proc === 'flameboots') { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffd040 : 0xff5a10, transparent: true, opacity: 0.85 })); c.position.set((i - 1) * 0.14, -0.05, -0.25); c.rotation.x = -0.8; c.userData.flame = true; attach(G, foot, c); } }
  }
}
export function makeProcWeapon(kind) {
  const g = new THREE.Group();
  const wood = std(0x7a4a26), metal = std(0xcfd6e0, { metalness: 0.7, roughness: 0.3 });
  if (kind === 'hammer') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), wood); h.position.y = 0.5; g.add(h);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.45), std(0x8a8f99, { metalness: 0.5, roughness: 0.5 })); head.position.y = 1.25; g.add(head);
    for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.52), metal); cap.position.set(sx * 0.4, 1.25, 0); g.add(cap); }
  } else if (kind === 'spear') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.8, 8), wood); h.position.y = 0.7; g.add(h);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 8), metal); tip.position.y = 2.35; g.add(tip);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), std(0xffc43d, { metalness: 0.7 })); ring.rotation.x = Math.PI / 2; ring.position.y = 2.08; g.add(ring);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 8), std(0xd02030)); tassel.position.y = 1.9; tassel.rotation.x = Math.PI; g.add(tassel);
  } else if (kind === 'bow') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.05, 6, 24, Math.PI), wood); arc.rotation.z = Math.PI / 2; arc.position.set(0, 0.2, 0); g.add(arc);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.6, 4), std(0xffffff)); str.position.set(0, 0.2, 0); g.add(str);
    g.rotation.y = Math.PI / 2;
  }
  return g;
}
