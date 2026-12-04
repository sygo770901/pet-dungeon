// 寵物地城 v2 — 遊戲主程式
import * as THREE from 'three';
import {
  SAVE_KEY, OLD_SAVE_KEY, SAVE_VERSION, RARITIES, SLOTS, WEAPON_CLASSES, SETS, SPECIES, BOSSES, PET_ABILITIES, EVO_LEVELS,
  CAPTURE_HP_FRAC, DIZZY_SECONDS, bossForFloor, evoStage, captureChance, floorScale, monsterLevel, killQuota,
  xpToNext, heroBaseStats, petStats, newId, rollRarity, baseOf, makeItem, makeSetItem, itemScore, statText, affixText, newSave, migrateV1,
} from './data.js?v=2';
import { unlockAudio, setMuted, sfx, playMusic, audioState } from './audio.js?v=2';
import { generate, Level, themeFor, CELL, makeGlowTexture } from './dungeon.js?v=2';
import * as M from './models.js?v=2';

const Q = new URLSearchParams(location.search);
const TEST = Q.has('test');
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const MAX_INV = 40;
const RANGED_ROLES = { ranged: 5.5, slower: 5, sniper: 7, ringshot: 4.5, summoner: 6, healer: 5 };
const RANGED_PET = new Set(['ranged', 'slow', 'heal', 'summon']);
const DECO_MODELS = ['barrel_large', 'crates_stacked', 'barrel_small_stack', 'box_stacked', 'keg_decorated', 'trunk_large_A', 'rubble_large', 'table_long_decorated_A', 'shelf_small_candles', 'bed_decorated', 'sword_shield_gold', 'coin_stack_large', 'candle_triple', 'rubble_half', 'pillar', 'pillar_decorated', 'torch_mounted'];

// ---------- 存檔 ----------
let save = null, saveNote = '';
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === SAVE_VERSION) {
        const base = newSave();
        const out = { ...base, ...s, player: { ...base.player, ...s.player }, equipped: { ...base.equipped, ...s.equipped }, stats: { ...base.stats, ...s.stats }, settings: { ...base.settings, ...s.settings }, codex: s.codex || {} };
        // 壞掉的物品／寵物直接丟掉，不讓遊戲當掉
        out.inventory = (out.inventory || []).filter((it) => it && it.stats && SLOTS.some((x) => x.key === it.slot));
        for (const k of Object.keys(out.equipped)) if (out.equipped[k] && !out.equipped[k].stats) out.equipped[k] = null;
        out.pets = (out.pets || []).filter((p) => p && (p.boss ? BOSSES[p.type] : SPECIES[p.type]));
        out.activePets = (out.activePets || []).filter((id) => out.pets.some((p) => p.id === id)).slice(0, 2);
        out.floor = Math.max(1, out.floor | 0); out.bestFloor = Math.max(out.floor, out.bestFloor | 0);
        return out;
      }
    }
    const old = localStorage.getItem(OLD_SAVE_KEY);
    if (old) {
      const s = migrateV1(JSON.parse(old));
      saveNote = s.migratedFrom ? '已把舊版存檔搬過來了（等級、裝備、寵物都還在）' : '舊版存檔讀不到，幫你重新開始';
      return s;
    }
  } catch (e) { saveNote = '存檔壞掉了，幫你重新開始'; console.warn('存檔讀取失敗', e); }
  return null;
}
function writeSave() {
  if (!save) return;
  if (hero) save.player.hp = Math.round(hero.hp);
  save.savedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 空間滿了也不要當掉 */ }
}
save = loadSave();

// ---------- three 基本 ----------
const isPhone = window.matchMedia('(pointer: coarse)').matches;
let lowgfx = Q.has('lowgfx') ? Q.get('lowgfx') !== '0' : (save?.settings?.lowgfx ?? isPhone);
const renderer = new THREE.WebGLRenderer({ antialias: !lowgfx, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1424);
scene.fog = new THREE.Fog(0x1b1424, 30, 60);
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 200);
const hemi = new THREE.HemisphereLight(0xcfc0ff, 0x4a3326, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);
// 輪廓光：從後上方打一道冷色光，角色邊緣會亮起來（很便宜的「描邊」效果）
const rim = new THREE.DirectionalLight(0x9fc0ff, 1.1);
scene.add(rim, rim.target);
function applyGfx() {
  renderer.setPixelRatio(lowgfx ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !lowgfx; sun.castShadow = !lowgfx;
  scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  $('btnGfx').textContent = lowgfx ? '✨ 畫質：省電（手機比較順）' : '✨ 畫質：高';
}
applyGfx();
const clock = new THREE.Clock();
let now = 0;
function onResize() { renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); }
window.addEventListener('resize', onResize);

// ---------- 共用小工具 ----------
const _v = new THREE.Vector3();
function dist2(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function faceTo(obj, t) { obj.rotation.y = Math.atan2(t.x - obj.position.x, t.z - obj.position.z); }
function std(c, o) { return M.std(c, o); }
function makeHpBar(w = 1.3) {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.65, depthTest: false, fog: false }));
  const fgGeo = new THREE.PlaneGeometry(w, 0.13); fgGeo.translate(w / 2, 0, 0);
  const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: 0xe83b3b, depthTest: false, transparent: true, fog: false }));
  fg.position.set(-w / 2, 0, 0.001); bg.renderOrder = 998; fg.renderOrder = 999;
  g.add(bg, fg); g.userData.fg = fg; return g;
}
function setBar(bar, f, color) { bar.userData.fg.scale.x = Math.max(0.001, f); if (color != null) bar.userData.fg.material.color.setHex(color); }
function makeStars() {
  const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false });
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), m); s.position.set(Math.cos(i * 2.09) * 0.5, 0, Math.sin(i * 2.09) * 0.5); g.add(s); }
  g.visible = false; return g;
}
function matsOf(o) { const r = []; o.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) if (x.emissive) { x.userData.e0 = x.emissive.getHex(); x.userData.ei0 = x.emissiveIntensity; r.push(x); } }); return r; }
function flash(ent, on) {
  if (ent.flashOn === on) return; ent.flashOn = on;
  for (const m of ent.mats) { if (on) { m.emissive.setHex(0xff3030); m.emissiveIntensity = 0.7; } else { m.emissive.setHex(m.userData.e0); m.emissiveIntensity = m.userData.ei0; } }
}
function setOpacity(ent, a) {
  if (ent.opacity === a) return; ent.opacity = a;
  for (const m of ent.mats) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; }
}

// ---------- 遊戲狀態 ----------
let hero = null, level = null, started = false, transit = false;
const monsters = [], petEnts = [], loot = [], projectiles = [], effects = [], telegraphs = [], dying = [];
const runtime = { petDamage: 0, heroDamage: 0, skillUses: 0, captureAttempts: 0, kills: 0, deaths: 0, captureLuck: null, aiOff: false, noSpawn: false, freezeFx: false, floorsDescended: 0, bossAttacks: {}, abilityUses: {}, telegraphsShown: 0, evolutions: 0, pity: 0 };
const F = { n: 1, kills: 0, quota: 8, bossKey: null, boss: null, portal: null, open: false, theme: null, pool: [], spawnT: 6 };

// ---------- 主角 ----------
function createHero() {
  hero = M.makeHero();
  hero.hp = 100; hero.maxHp = 100; hero.atkT = 0; hero.skillReadyAt = 0; hero.dead = false; hero.shield = 0; hero.slowUntil = 0; hero.stats = {};
  scene.add(hero.obj);
  recalcStats(); applyAppearance();
  hero.hp = Math.min(hero.maxHp, save.player.hp || hero.maxHp);
  if (hero.hp <= 0) hero.hp = hero.maxHp;
}
function setCount() { const c = {}; for (const it of Object.values(save.equipped)) if (it && it.set) c[it.set] = (c[it.set] || 0) + 1; return c; }
function recalcStats() {
  const b = heroBaseStats(save.player.level);
  const s = { maxHp: b.maxHp, atk: b.atk, def: b.def, speed: b.speed, crit: 0.08, critDmg: 0.8, lifesteal: 0, atkSpd: 0, skillCdr: 0, skillDmg: 0, petDmg: 0, captureBonus: 0, magicFind: 0, healOnKill: 0 };
  let atkPct = 0, hpPct = 0;
  for (const it of Object.values(save.equipped)) {
    if (!it) continue;
    s.atk += it.stats.atk || 0; s.def += it.stats.def || 0; s.maxHp += it.stats.hp || 0; s.speed += it.stats.spd || 0;
    for (const a of it.affixes || []) { if (a.key === 'hp') s.maxHp += a.v; else if (a.key === 'spd') s.speed += a.v; else s[a.key] = (s[a.key] || 0) + a.v; }
  }
  const sc = setCount();
  for (const [k, n] of Object.entries(sc)) for (const [need, bon] of Object.entries(SETS[k].bonus)) if (n >= +need) for (const [bk, bv] of Object.entries(bon)) {
    if (bk === 'text') continue;
    if (bk === 'atkPct') atkPct += bv; else if (bk === 'hpPct') hpPct += bv; else if (bk === 'spd') s.speed += bv; else s[bk] = (s[bk] || 0) + bv;
  }
  s.atk *= 1 + atkPct; s.maxHp = Math.round(s.maxHp * (1 + hpPct));
  s.speed = Math.min(8.5, s.speed);
  hero.stats = s; hero.maxHp = s.maxHp; hero.hp = Math.min(hero.hp, hero.maxHp);
  hero.wcls = WEAPON_CLASSES[save.equipped.weapon ? baseOf(save.equipped.weapon).cls : 'fist'];
}
function applyAppearance() { M.applyGear(hero, save.equipped); hero.gearSig = appearanceSignature(); }
function appearanceSignature() { return SLOTS.map((s) => { const it = save.equipped[s.key]; return it ? `${s.key}:${it.base}:${it.set || ''}:${it.rarity}` : `${s.key}:-`; }).join('|'); }

// ---------- 怪物 ----------
let mid = 0;
function markSeen(key) { const c = save.codex[key] || (save.codex[key] = { seen: false, caught: 0 }); if (!c.seen) { c.seen = true; if (started) toast(`📖 圖鑑新增：<b>${(SPECIES[key] || BOSSES[key]).name}</b>`); } }
function spawnMonster(key, x, z, opts = {}) {
  const boss = !!opts.boss;
  const def = boss ? BOSSES[key] : SPECIES[key];
  if (!def) return null;
  const c = M.makeCreature(key, { boss, scale: opts.mini ? 0.62 : 1 });
  const sc = floorScale(F.n);
  const lvl = opts.level || monsterLevel(F.n);
  const hpMul = boss ? (1 + Math.max(0, F.n - 3) * 0.25) : sc * (opts.mini ? 0.35 : 1) * (opts.summoned ? 0.6 : 1);
  const m = {
    id: 'm' + (++mid), key, def, boss, role: boss ? 'boss' : def.role, mini: !!opts.mini, summoned: !!opts.summoned,
    obj: c.root, anim: c.anim, h: c.h, level: lvl,
    maxHp: Math.round(def.hp * hpMul), atk: def.atk * (boss ? 1 + Math.max(0, F.n - 3) * 0.2 : sc), dfn: (def.def || 0) * sc, speed: def.speed,
    attackT: rand(0.5, 1.5), abilityT: rand(1.5, 3), dizzyUntil: 0, dizzyUsed: false, awake: !!opts.awake, hurtT: 0, wander: new THREE.Vector3(x, 0, z), wanderT: 0,
    slowUntil: 0, poison: null, dash: null, phaseUntil: 0, casting: false, enraged: false, children: 0, patIdx: 0,
  };
  m.hp = m.maxHp;
  m.mats = matsOf(m.obj);
  m.obj.position.set(x, 0, z); m.obj.rotation.y = rand(0, Math.PI * 2);
  m.bar = makeHpBar(boss ? 2.4 : 1.3); m.barY = c.h + (boss ? 0.8 : 0.45);
  m.stars = makeStars();
  scene.add(m.obj, m.bar, m.stars);
  if (m.anim) M.playAnim(m.anim, 'idle', now);
  monsters.push(m);
  markSeen(key);
  return m;
}
function removeMonster(m) { scene.remove(m.obj, m.bar, m.stars); const i = monsters.indexOf(m); if (i >= 0) monsters.splice(i, 1); m.dead = true; if (m.parent) m.parent.children--; }
const isDizzy = (m) => now < m.dizzyUntil;

// ---------- 寵物 ----------
function petDef(p) { return p.boss ? BOSSES[p.type] : SPECIES[p.type]; }
function petRarity(p) { return p.boss ? 4 : (SPECIES[p.type].rarity || 0); }
function petAbility(p) { return petDef(p).pet || 'melee'; }
function petNameFor(type, boss) { const n = save.pets.filter((p) => p.type === type).length + 1; return (boss ? BOSSES[type] : SPECIES[type]).name + ' ' + n + ' 號'; }
function petFullStats(p) {
  const st = petStats(p.type, p.level, !!p.boss); const rm = 1 + petRarity(p) * 0.12;
  const ab = petAbility(p);
  return { maxHp: Math.round(st.maxHp * rm * (ab === 'taunt' ? 1.8 : 1)), atk: st.atk * rm * (1 + (hero?.stats.petDmg || 0)), def: st.def };
}
function buildPetEnt(p, idx) {
  const stage = evoStage(p.level);
  const c = M.makeCreature(p.type, { stage, boss: !!p.boss, scale: p.boss ? 0.42 : 0.82 });
  const st = petFullStats(p);
  const pe = { data: p, idx, obj: c.root, anim: c.anim, h: c.h, stage, ability: petAbility(p), ranged: RANGED_PET.has(petAbility(p)), maxHp: st.maxHp, hp: st.maxHp, atk: st.atk, dfn: st.def, attackT: 0.5, abilityT: rand(2, 4), faintUntil: 0, hitCount: 0 };
  pe.mats = matsOf(pe.obj);
  const P = hero.obj.position;
  pe.obj.position.set(P.x + (idx ? 1.6 : -1.6), 0, P.z + 1.2);
  pe.bar = makeHpBar(1.0); pe.barY = c.h + 0.35;
  // 寵物腳下一圈綠色光環，跟怪物分得出來
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 28), new THREE.MeshBasicMaterial({ color: 0x6ee07a, transparent: true, opacity: 0.7, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; pe.obj.add(ring);
  scene.add(pe.obj, pe.bar);
  return pe;
}
function syncPetEntities() {
  const want = save.activePets.map((id) => save.pets.find((p) => p.id === id)).filter(Boolean);
  for (const pe of [...petEnts]) {
    if (!want.includes(pe.data) || pe.stage !== evoStage(pe.data.level)) { scene.remove(pe.obj, pe.bar); petEnts.splice(petEnts.indexOf(pe), 1); }
  }
  want.forEach((p, i) => { let pe = petEnts.find((x) => x.data === p); if (!pe) { pe = buildPetEnt(p, i); petEnts.push(pe); } pe.idx = i; });
  petEnts.sort((a, b) => a.idx - b.idx);
  renderPetBar();
}
async function ensurePetModels() {
  const keys = []; for (const id of save.activePets) { const p = save.pets.find((x) => x.id === id); if (p) keys.push(...M.creatureModels(petDef(p))); }
  await M.loadMany(keys);
}

// ---------- 掉寶 ----------
function dropLoot(kind, x, z, item, count = 1) {
  const g = new THREE.Group(); let color = 0xff9ad8;
  if (kind === 'item') {
    color = item.set ? new THREE.Color(SETS[item.set].color).getHex() : RARITIES[item.rarity].hex;
    const gem = new THREE.Mesh(item.set ? new THREE.IcosahedronGeometry(0.36) : new THREE.OctahedronGeometry(0.34), std(color, { emissive: color, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 }));
    gem.position.y = 0.6; gem.castShadow = true; g.add(gem); g.userData.spin = gem;
    if (item.rarity >= 1) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, item.rarity >= 3 ? 7 : 4, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = item.rarity >= 3 ? 3.5 : 2; g.add(beam);
    }
  } else {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 14), std(0xffb6e6, { emissive: 0xff5fc0, emissiveIntensity: 0.4 }));
    jar.position.y = 0.4; g.add(jar); g.userData.spin = jar;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14), std(0xb0602a)); lid.position.y = 0.7; g.add(lid);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  // 掉在牆裡的話拉回主角腳邊
  if (level && !level.isFloor(x, z)) { x = hero.obj.position.x; z = hero.obj.position.z; }
  g.position.set(x, 0, z); scene.add(g);
  const L = { id: newId('l'), kind, item, count, obj: g, x, z, born: now };
  loot.push(L); return L;
}
function pickupLoot(L) {
  if (L.kind === 'item') {
    if (save.inventory.length >= MAX_INV) { if (!L.fullWarned) { toast('背包滿了！先整理一下（按 I）'); L.fullWarned = true; } return; }
    save.inventory.push(L.item); save.stats.itemsLooted++;
    const R = RARITIES[L.item.rarity];
    toast(`撿到 <b style="color:${R.color}">${L.item.name}</b>（${R.name}${L.item.set ? '・套裝' : ''}）`);
    sfx(L.item.rarity >= 2 || L.item.set ? 'rare' : 'pickup');
    if (!invOpen()) $('btnInv').classList.add('badge');
  } else { save.balls += L.count; toast(`撿到捕捉罐 ×${L.count}`); sfx('pickup'); }
  scene.remove(L.obj); loot.splice(loot.indexOf(L), 1);
  updateHud(); if (invOpen()) renderInventory();
}
function countLootBalls() { return loot.filter((l) => l.kind === 'ball').reduce((a, l) => a + l.count, 0); }

// ---------- 特效 ----------
function spawnRing(pos, radius, color, dur = 0.4) {
  const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.8, radius, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.15, pos.z); scene.add(m);
  effects.push({ mesh: m, t: 0, dur, grow: true });
}
function spawnSparkle(pos, color, n = 10, y = 1) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.set(pos.x, y, pos.z); scene.add(m);
    effects.push({ mesh: m, t: 0, dur: 0.8, vel: new THREE.Vector3(rand(-3, 3), rand(2, 5), rand(-3, 3)) });
  }
}
function floatText(pos, text, cls = '', y = 2.2) {
  _v.set(pos.x, y, pos.z).project(camera); if (_v.z > 1) return;
  const d = document.createElement('div'); d.className = 'dmg ' + cls; d.textContent = text;
  d.style.left = ((_v.x + 1) / 2 * innerWidth + rand(-12, 12)) + 'px'; d.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  $('dmgLayer').appendChild(d); setTimeout(() => d.remove(), 850);
}

// ---------- 預警圈（紅圈／紅線）----------
const teleMat = (op) => new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false });
function teleCircle(x, z, r, dur, onDone, owner) {
  const g = new THREE.Group();
  const edge = new THREE.Mesh(new THREE.RingGeometry(r * 0.94, r, 48), teleMat(0.9));
  const base = new THREE.Mesh(new THREE.CircleGeometry(r, 48), teleMat(0.25));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 48), teleMat(0.45));
  for (const o of [edge, base, fill]) { o.rotation.x = -Math.PI / 2; o.renderOrder = 5; g.add(o); }
  edge.position.y = 0.09; base.position.y = 0.07; fill.position.y = 0.08;
  g.position.set(x, 0, z); scene.add(g);
  const t = { kind: 'circle', g, fill, x, z, r, t: 0, dur, onDone, owner };
  telegraphs.push(t); runtime.telegraphsShown++; return t;
}
function teleLine(x, z, ang, len, width, dur, onDone, owner) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, len); geo.translate(0, len / 2, 0);
  const base = new THREE.Mesh(geo, teleMat(0.25));
  const fill = new THREE.Mesh(geo, teleMat(0.45));
  for (const o of [base, fill]) { o.rotation.x = -Math.PI / 2; o.renderOrder = 5; g.add(o); }
  base.position.y = 0.07; fill.position.y = 0.08;
  // PlaneGeometry 的 +y 轉到地上會變成 -z，所以要轉 ang+π 才會指向 (sin ang, cos ang)
  g.position.set(x, 0, z); g.rotation.y = ang + Math.PI; scene.add(g);
  const t = { kind: 'line', g, fill, x, z, dx: Math.sin(ang), dz: Math.cos(ang), len, width, t: 0, dur, onDone, owner };
  telegraphs.push(t); runtime.telegraphsShown++; return t;
}
function inLine(p, t) { const rx = p.x - t.x, rz = p.z - t.z; const along = rx * t.dx + rz * t.dz; if (along < -0.5 || along > t.len + 0.5) return false; return Math.abs(rx * t.dz - rz * t.dx) < t.width / 2 + 0.3; }
// 對範圍裡的主角跟寵物造成傷害
function hitArea(test, dmg, src) {
  if (!hero.dead && test(hero.obj.position)) damageHero(dmg, src);
  for (const pe of petEnts) if (now >= pe.faintUntil && test(pe.obj.position)) damagePet(pe, dmg);
}

// ---------- 投射物 ----------
function shoot(from, opts) {
  const color = opts.color ?? 0xb36bff;
  let mesh;
  if (opts.kind === 'arrow') { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xffe9b0 })); a.rotation.x = Math.PI / 2; mesh = new THREE.Group(); mesh.add(a); }
  else if (opts.kind === 'spike') { const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 6), new THREE.MeshBasicMaterial({ color })); c.rotation.x = Math.PI / 2; mesh = new THREE.Group(); mesh.add(c); }
  else mesh = new THREE.Mesh(new THREE.SphereGeometry(opts.size || 0.22, 10, 8), new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(from.x, opts.y ?? 1.2, from.z); scene.add(mesh);
  let dir = opts.dir;
  if (!dir && opts.target) { const tp = opts.target.obj.position; const l = Math.hypot(tp.x - from.x, tp.z - from.z) || 1; dir = { x: (tp.x - from.x) / l, z: (tp.z - from.z) / l }; }
  const p = { mesh, dir: { ...dir }, speed: opts.speed || 10, life: opts.life || 2.4, dmg: opts.dmg, team: opts.team, target: opts.homing ? opts.target : null, splash: opts.splash || 0, effect: opts.effect || null, src: opts.src || '' };
  mesh.rotation.y = Math.atan2(p.dir.x, p.dir.z);
  projectiles.push(p); return p;
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    if (pr.kind === 'jar') {
      pr.t += dt; const k = Math.min(1, pr.t / pr.dur); const tp = pr.target.obj.position;
      pr.mesh.position.set(pr.from.x + (tp.x - pr.from.x) * k, 1.5 + Math.sin(k * Math.PI) * 2.2 - k * 0.8, pr.from.z + (tp.z - pr.from.z) * k);
      pr.mesh.rotation.x += dt * 12;
      if (k >= 1) { scene.remove(pr.mesh); projectiles.splice(i, 1); resolveCapture(pr.target); }
      continue;
    }
    pr.life -= dt;
    if (pr.target && !pr.target.dead) { const tp = pr.target.obj.position; const dx = tp.x - pr.mesh.position.x, dz = tp.z - pr.mesh.position.z, l = Math.hypot(dx, dz) || 1; pr.dir.x = dx / l; pr.dir.z = dz / l; pr.mesh.rotation.y = Math.atan2(pr.dir.x, pr.dir.z); }
    pr.mesh.position.x += pr.dir.x * pr.speed * dt; pr.mesh.position.z += pr.dir.z * pr.speed * dt;
    const pp = pr.mesh.position;
    let hit = false;
    if (pr.team === 'm') {
      if (!hero.dead && dist2(pp, hero.obj.position) < 0.7) { damageHero(pr.dmg, pr.src); if (pr.effect === 'slow') { hero.slowUntil = now + 2; floatText(hero.obj.position, '變慢了', 'info', 2.6); } hit = true; }
      else for (const pe of petEnts) if (now >= pe.faintUntil && dist2(pp, pe.obj.position) < 0.65) { damagePet(pe, pr.dmg); hit = true; break; }
    } else {
      for (const m of [...monsters]) {
        if (m.dead || isDizzy(m) || m.beingCaught) continue;
        if (dist2(pp, m.obj.position) < 0.6 + m.h * 0.15) {
          damageMonster(m, pr.dmg, pr.src, pr.crit);
          if (pr.effect && !m.dead) applyEffect(m, pr.effect, pr.dmg);
          if (pr.splash) { spawnRing(pp, pr.splash, 0x9fd0ff, 0.3); for (const o of [...monsters]) if (o !== m && !o.dead && !isDizzy(o) && dist2(o.obj.position, pp) < pr.splash) damageMonster(o, pr.dmg * 0.6, pr.src); }
          hit = true; break;
        }
      }
    }
    if (hit || pr.life <= 0 || (level && !level.isFloor(pp.x, pp.z))) { scene.remove(pr.mesh); projectiles.splice(i, 1); }
  }
}
function applyEffect(m, eff, dmg) {
  if (eff === 'poison') m.poison = { dps: dmg * 0.35, until: now + 4 };
  if (eff === 'slow') m.slowUntil = now + 2.5;
}

// ---------- 戰鬥 ----------
function damageMonster(m, raw, source, forceCrit) {
  if (m.dead) return;
  if (now < m.phaseUntil) raw *= 0.25; // 幽靈隱身時只吃 1/4 傷害
  let dmg = Math.max(1, Math.round(raw * 50 / (50 + m.dfn)));
  const crit = !!forceCrit;
  if (crit) dmg = Math.round(dmg * (1 + (source === 'pet' ? 1 : hero.stats.critDmg)));
  const lowLine = m.maxHp * CAPTURE_HP_FRAC;
  let hp = m.hp - dmg;
  if (!m.dizzyUsed && hp <= lowLine) {
    hp = Math.max(1, Math.min(hp, Math.round(m.maxHp * (m.boss ? 0.2 : 0.18))));
    m.dizzyUsed = true; m.dizzyUntil = now + (m.boss ? 4.5 : DIZZY_SECONDS); m.dash = null; m.casting = false;
    for (const t of telegraphs) if (t.owner === m) t.cancel = true;
    floatText(m.obj.position, m.boss ? '魔王頭暈了！可以試著抓！' : '頭暈了！快抓！', 'info', Math.min(5, m.h + 1));
  }
  const real = Math.max(0, m.hp - hp); m.hp = hp;
  if (source === 'pet') runtime.petDamage += real; else runtime.heroDamage += real;
  if (source === 'hero' && hero.stats.lifesteal > 0 && !hero.dead) hero.hp = Math.min(hero.maxHp, hero.hp + real * hero.stats.lifesteal);
  floatText(m.obj.position, String(real || dmg), source === 'pet' ? 'pet' : crit ? 'big' : '', Math.min(4.5, m.h + 0.4));
  m.hurtT = 0.12; if (!m.boss) m.awake = true;
  sfx(crit ? 'crit' : 'hit');
  if (m.hp <= 0) killMonster(m);
  else if (!isDizzy(m) && !m.casting && !m.boss && m.anim && now >= m.anim.lockUntil) M.playAnim(m.anim, 'hit', now, true, 1.6);
}
function killMonster(m, captured = false) {
  if (m.dead && !captured) return;
  m.hp = 0; m.dead = true;
  save.stats.kills++; runtime.kills++;
  if (m.mini) F.kills += 0.5; else if (!m.summoned) F.kills++;
  if (m.parent) m.parent.children--;
  gainXp(m.def.xp * (1 + (m.level - 1) * 0.18) * (m.summoned ? 0.3 : m.mini ? 0.4 : 1));
  const p = m.obj.position.clone();
  if (hero.stats.healOnKill) hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * hero.stats.healOnKill);
  if (m.boss) bossDefeated(m, captured);
  else if (!m.summoned) {
    const lootPet = petEnts.some((pe) => pe.ability === 'loot');
    const chance = save.stats.kills <= 1 || runtime.pity >= 3 ? 1 : (m.mini ? 0.12 : 0.38) + hero.stats.magicFind + (lootPet ? 0.15 : 0);
    if (Math.random() < chance) { runtime.pity = 0; dropLoot('item', p.x + rand(-0.6, 0.6), p.z + rand(-0.6, 0.6), rollItem(m.level, hero.stats.magicFind + (lootPet ? 0.3 : 0))); }
    else runtime.pity++;
    if (Math.random() < (lootPet ? 0.45 : 0.3) || save.balls + countLootBalls() < 2) dropLoot('ball', p.x + rand(-0.8, 0.8), p.z + rand(-0.8, 0.8), null, Math.random() < 0.3 ? 2 : 1);
  }
  if (m.role === 'splitter' && !m.mini && !captured) for (const sx of [-0.8, 0.8]) { const c = spawnMonster(m.key, p.x + sx, p.z, { mini: true, awake: true }); if (c && !level.isFloor(c.obj.position.x, c.obj.position.z)) c.obj.position.copy(p); }
  spawnSparkle(p, 0xffffff); sfx('death');
  scene.remove(m.bar, m.stars);
  const i = monsters.indexOf(m); if (i >= 0) monsters.splice(i, 1);
  if (!captured && m.anim && m.anim.map.death) { M.playAnim(m.anim, 'death', now, true, 1.3); dying.push({ m, until: now + 1.1 }); }
  else scene.remove(m.obj);
  checkPortal();
}
function rollItem(lvl, mf) {
  const r = rollRarity(F.n, mf);
  if (r >= 2 && Math.random() < 0.3) return makeSetItem(r, lvl);
  return makeItem(SLOTS[Math.floor(Math.random() * SLOTS.length)].key, r, lvl);
}
function gainXp(x) {
  const P = save.player; P.xp += Math.round(x); let leveled = false;
  while (P.xp >= xpToNext(P.level)) { P.xp -= xpToNext(P.level); P.level++; leveled = true; }
  if (leveled) { recalcStats(); hero.hp = hero.maxHp; toast(`升級了！現在 Lv ${P.level}`); spawnRing(hero.obj.position, 2.5, 0xffd86b, 0.7); M.playAnim(hero.anim, 'Cheer', now, true, 1.6); sfx('levelup'); writeSave(); }
  for (const pe of [...petEnts]) {
    const d = pe.data; d.xp = (d.xp || 0) + Math.round(x * 0.8); let up = false;
    const need = () => Math.round(xpToNext(d.level) * 0.7);
    while (d.xp >= need()) { d.xp -= need(); d.level++; up = true; }
    if (up) petLeveled(pe);
  }
  renderPetBar();
}
function petLeveled(pe) {
  const d = pe.data; const st = petFullStats(d);
  pe.maxHp = st.maxHp; pe.atk = st.atk; pe.dfn = st.def; pe.hp = pe.maxHp;
  if (evoStage(d.level) !== pe.stage) {
    const pos = pe.obj.position.clone();
    syncPetEntities();
    const ne = petEnts.find((x) => x.data === d); if (ne) ne.obj.position.copy(pos);
    runtime.evolutions++;
    spawnSparkle(pos, 0xfff27a, 24); spawnRing(pos, 2.4, 0xfff27a, 0.8); sfx('levelup');
    toast(`✨ <b>${d.name}</b> 進化了！外型變了！`);
  } else toast(`${d.name} 升到 Lv ${d.level}！`);
}
function damageHero(raw, src) {
  if (hero.dead || runtime.invincible) return;
  let dmg = Math.max(1, Math.round(raw * 60 / (60 + hero.stats.def)));
  if (hero.shield > 0) { const a = Math.min(hero.shield, dmg); hero.shield -= a; dmg -= a; if (!dmg) { floatText(hero.obj.position, '護盾擋下', 'pet'); return; } }
  hero.hp -= dmg; floatText(hero.obj.position, '-' + dmg, 'hero'); sfx('hurt');
  if (hero.hp <= 0) {
    hero.hp = 0; hero.dead = true; runtime.deaths++;
    M.playAnim(hero.anim, 'Death_A', now, true); $('deadMsg').classList.remove('hidden');
    later(2.5, () => { if (hero.dead) respawnHero(); });
  }
  updateHud();
}
function respawnHero() {
  hero.dead = false; hero.hp = hero.maxHp; hero.shield = 0;
  const s = level.cellCenter(level.map.start.cx, level.map.start.cy);
  hero.obj.position.set(s.x, 0, s.z); updateCamera(0, true);
  if (hero.anim) hero.anim.lockUntil = 0; M.playAnim(hero.anim, 'Idle', now);
  $('deadMsg').classList.add('hidden');
  for (const pe of petEnts) { pe.obj.position.set(s.x + (pe.idx ? 1.6 : -1.6), 0, s.z + 1.2); pe.hp = pe.maxHp; pe.faintUntil = 0; pe.obj.visible = true; pe.bar.visible = true; }
  // 魔王回一點血，等你再進房間
  if (F.boss && !F.boss.dead) { F.boss.awake = false; F.boss.casting = false; F.boss.dash = null; F.boss.hp = Math.min(F.boss.maxHp, F.boss.hp + F.boss.maxHp * 0.3); hideBossBar(); playMusic('normal'); }
  for (const t of telegraphs) t.cancel = true;
  updateHud(); writeSave();
}
function damagePet(pe, raw) {
  if (now < pe.faintUntil) return;
  const dmg = Math.max(1, Math.round(raw * 50 / (50 + pe.dfn)));
  pe.hp -= dmg; floatText(pe.obj.position, '-' + dmg, 'hero', 1.8);
  if (pe.hp <= 0) { pe.hp = 0; pe.faintUntil = now + 8; pe.obj.visible = false; pe.bar.visible = false; toast(`${pe.data.name} 累倒了，8 秒後回來`); }
  renderPetBar();
}

// ---------- 技能與捕捉 ----------
function useSkill() {
  if (!hero || hero.dead || !started || transit) return;
  if (now < hero.skillReadyAt) return;
  hero.skillReadyAt = now + 5 * Math.max(0.35, 1 - hero.stats.skillCdr);
  runtime.skillUses++;
  M.playAnim(hero.anim, '2H_Melee_Attack_Spin', now, true, 1.6);
  spawnRing(hero.obj.position, 4, 0x9f8cff, 0.45); sfx('skill');
  const p = hero.obj.position;
  for (const m of [...monsters]) if (!m.dead && dist2(m.obj.position, p) < 4.2 + m.h * 0.1) damageMonster(m, hero.stats.atk * 1.8 * (1 + hero.stats.skillDmg), 'skill');
}
function tryCapture() {
  if (!hero || hero.dead || !started || transit) return;
  const p = hero.obj.position; let best = null, bd = 1e9;
  for (const m of monsters) { const d = dist2(m.obj.position, p); if (d < 10 && m.hp / m.maxHp <= CAPTURE_HP_FRAC && d < bd && !m.beingCaught) { best = m; bd = d; } }
  if (!best) { toast('先把怪物打到<b>頭暈</b>（血量很少）才能抓！'); return; }
  if (save.balls <= 0) { toast('捕捉罐用完了，打怪會掉喔'); return; }
  save.balls--; runtime.captureAttempts++; updateHud();
  best.beingCaught = true; best.dizzyUntil = Math.max(best.dizzyUntil, now + 1.2);
  faceTo(hero.obj, best.obj.position); M.playAnim(hero.anim, 'Throw', now, true, 1.6); sfx('throw');
  const jar = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), std(0xffb6e6, { emissive: 0xff5fc0, emissiveIntensity: 0.6 }));
  jar.position.set(p.x, 1.5, p.z); scene.add(jar);
  projectiles.push({ kind: 'jar', mesh: jar, from: p.clone(), target: best, t: 0, dur: 0.55 });
}
function resolveCapture(m) {
  m.beingCaught = false; if (m.dead) return;
  const chance = runtime.captureLuck ?? captureChance(m.hp / m.maxHp, m.boss, hero.stats.captureBonus);
  if (Math.random() < chance) {
    const pet = { id: newId('pet'), type: m.key, boss: m.boss || undefined, name: petNameFor(m.key, m.boss), level: Math.max(1, Math.min(m.level, save.player.level)), xp: 0, caughtAt: Date.now() };
    save.pets.push(pet); save.stats.captures++;
    const c = save.codex[m.key] || (save.codex[m.key] = { seen: true, caught: 0 }); c.caught++;
    spawnSparkle(m.obj.position, 0xff9ad8, 20); sfx('capture');
    let msg = `抓到了！<b>${pet.name}</b>（${PET_ABILITIES[petAbility(pet)]}）`;
    if (save.activePets.length < 2) { save.activePets.push(pet.id); msg += '，已經跟著你出戰'; }
    toast(msg);
    if (m.boss) killMonster(m, true);
    else { removeMonster(m); if (!m.summoned) F.kills++; checkPortal(); }
    syncPetEntities(); writeSave();
  } else {
    m.dizzyUntil = 0; sfx('captureFail');
    floatText(m.obj.position, `掙脫了！（成功率 ${Math.round(chance * 100)}%）`, 'info', Math.min(5, m.h + 1));
  }
  if (petOpen()) renderPets();
}

// ---------- 樓層 ----------
function speciesPool(n) {
  const unlocked = Object.keys(SPECIES).filter((k) => SPECIES[k].floor <= n);
  const fresh = unlocked.filter((k) => SPECIES[k].floor >= n - 1);
  const older = unlocked.filter((k) => !fresh.includes(k)).sort(() => Math.random() - 0.5);
  return [...fresh, ...older].slice(0, n === 1 ? 4 : 7);
}
function themeModels(theme) { return [theme.floor, theme.alt, theme.wall, theme.wall2, theme.banner, ...DECO_MODELS]; }
async function enterFloor(n, opts = {}) {
  transit = true;
  $('loading').classList.remove('hidden');
  const theme = themeFor(n);
  const bossKey = bossForFloor(n);
  $('loadingText').innerHTML = `第 ${n} 層 · ${theme.name}${bossKey ? '<br><span style="color:#ff9090">⚠️ 魔王樓層：' + BOSSES[bossKey].name + '</span>' : ''}`;
  for (const m of [...monsters]) removeMonster(m);
  for (const d of dying) scene.remove(d.m.obj); dying.length = 0;
  for (const l of loot) scene.remove(l.obj); loot.length = 0;
  for (const p of projectiles) scene.remove(p.mesh); projectiles.length = 0;
  for (const t of telegraphs) scene.remove(t.g); telegraphs.length = 0;
  timers.length = 0;
  if (F.portal) { scene.remove(F.portal); F.portal = null; }
  if (level) level.dispose(scene);
  hideBossBar();
  const pool = speciesPool(n);
  const need = [...themeModels(theme), ...pool.flatMap((k) => M.creatureModels(SPECIES[k]))];
  if (bossKey) { need.push(...M.creatureModels(BOSSES[bossKey])); if (BOSSES[bossKey].summon) need.push(...M.creatureModels(SPECIES[BOSSES[bossKey].summon])); }
  for (const k of pool) if (SPECIES[k].role === 'summoner') need.push(...M.creatureModels(SPECIES[k === 'wizard' ? 'slime' : 'pigeon']));
  await Promise.all([M.loadMany(need), ensurePetModels()]);
  const map = generate(n, opts.seed ?? Math.floor(Math.random() * 1e9), !!bossKey);
  level = new Level(map, n); level.build(M.models, scene);
  scene.background.setHex(theme.fog); scene.fog.color.setHex(theme.fog);
  hemi.color.setHex(theme.light); hemi.groundColor.setHex(theme.ground);
  Object.assign(F, { n, kills: 0, quota: killQuota(n), bossKey, boss: null, open: false, theme, pool, spawnT: 6 });
  save.floor = n; if (n > save.bestFloor) save.bestFloor = n;
  const s = level.cellCenter(map.start.cx, map.start.cy);
  hero.obj.position.set(s.x, 0, s.z); hero.dead = false; hero.slowUntil = 0; $('deadMsg').classList.add('hidden');
  if (hero.anim) hero.anim.lockUntil = 0;
  syncPetEntities();
  for (const pe of petEnts) { pe.obj.position.set(s.x + (pe.idx ? 1.4 : -1.4), 0, s.z + 1); pe.faintUntil = 0; pe.obj.visible = true; pe.bar.visible = true; pe.hp = pe.maxHp; }
  // 每個房間放怪（起點房間不放）
  for (const r of map.rooms) {
    if (r === map.start) continue;
    if (bossKey && r === map.end) continue;
    const cnt = (r.w * r.h >= 12 ? 3 : 2) + (n >= 5 ? 1 : 0) - (bossKey ? 1 : 0);
    for (let i = 0; i < cnt; i++) { const p = level.roomPoint(r); spawnMonster(weightedPick(pool), p.x, p.z); }
  }
  if (bossKey) { const c = level.cellCenter(map.end.cx, map.end.cy); F.boss = spawnMonster(bossKey, c.x, c.z, { boss: true, level: monsterLevel(n) + 2 }); }
  updateCamera(0, true);
  playMusic('normal');
  $('loading').classList.add('hidden');
  transit = false;
  updateHud(); writeSave();
  if (opts.toast !== false) toast(bossKey ? `第 ${n} 層：魔王 <b>${BOSSES[bossKey].name}</b> 在最裡面的大房間！` : `第 ${n} 層：打倒 ${F.quota} 隻怪物，傳送門就會出現`);
}
function weightedPick(pool) {
  const w = pool.map((k) => 1 + SPECIES[k].floor * 0.4); const tot = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * tot; for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}
function checkPortal() {
  if (F.open || transit || !level) return;
  const ok = F.bossKey ? (F.boss && F.boss.dead) : F.kills >= F.quota;
  if (ok) openPortal();
}
function openPortal() {
  if (F.open) return; F.open = true;
  const r = level.map.end; const c = level.cellCenter(r.cx, r.cy);
  F.portal = makePortal(); F.portal.position.set(c.x, 0, c.z); scene.add(F.portal);
  sfx('portal');
  toast('🌀 <b>傳送門出現了！</b>走進去前往下一層（看上面的箭頭）');
}
function makePortal() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.16, 12, 40), std(0xb48cff, { emissive: 0x8a4dff, emissiveIntensity: 1.2 }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshBasicMaterial({ color: 0x5a2aff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  const face = new THREE.Group(); face.position.y = 1.4; face.add(ring, disc); g.add(face);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1.5, 36), new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.45, depthWrite: false }));
  pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06; g.add(pad);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.2, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xa07aff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 7; g.add(beam);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0xa07aff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(5, 5, 1); glow.position.y = 1.4; g.add(glow);
  g.userData = { ring, disc, face };
  return g;
}
async function descend() {
  if (transit) return;
  sfx('stairs'); runtime.floorsDescended++;
  await enterFloor(F.n + 1);
}

// ---------- 魔王 ----------
function bossAwake(m) {
  m.awake = true;
  $('bossBar').classList.remove('hidden'); $('bossName').textContent = `👑 ${m.def.name}（Lv ${m.level}）`;
  playMusic('boss'); sfx('bossroar');
  toast(`⚠️ <b>${m.def.name}</b> 出現了！看到<b style="color:#ff6060">紅圈</b>快閃開！`);
}
function hideBossBar() { $('bossBar').classList.add('hidden'); }
function bossDefeated(m, captured) {
  save.stats.bossKills++;
  const p = m.obj.position;
  // 保證掉：一件傳說（金）以上的套裝＋一件史詩以上＋捕捉罐
  const top = Math.random() < 0.3 ? 4 : 3;
  dropLoot('item', p.x + 1, p.z, makeSetItem(top, m.level + 2));
  dropLoot('item', p.x - 1, p.z, makeItem(pick(SLOTS).key, Math.max(2, rollRarity(F.n + 6, 0.5)), m.level + 1));
  dropLoot('ball', p.x, p.z + 1, null, 3);
  spawnSparkle(p, 0xffd86b, 40, 2); spawnRing(p, 6, 0xffd86b, 1);
  hideBossBar(); playMusic('normal');
  toast(captured ? `👑 你收服了 <b>${m.def.name}</b>！還掉了傳說裝備！` : `👑 打倒了 <b>${m.def.name}</b>！掉了傳說裝備！`);
  for (const t of telegraphs) if (t.owner === m) t.cancel = true;
}
function bossAI(m, dt, P, td) {
  if (!m.awake) { if (td < 11 && level.lineClear(m.obj.position, P)) bossAwake(m); return false; }
  if (hero.dead) return false;
  if (!m.enraged && m.hp / m.maxHp < 0.4) { m.enraged = true; toast(`${m.def.name} 生氣了！攻擊變快！`); sfx('bossroar'); }
  const mp = m.obj.position;
  if (m.dash) {
    const d = m.dash; const step = 15 * dt; const before = mp.clone();
    level.move(m.obj, d.dx * step, d.dz * step, 0.9); d.left -= step;
    if (!d.hit && dist2(mp, P) < 1.9) { d.hit = true; damageHero(m.atk * 1.6, 'charge'); }
    if (d.left <= 0 || dist2(before, mp) < step * 0.3) { m.dash = null; m.casting = false; }
    return true;
  }
  if (m.casting) return false;
  m.abilityT -= dt;
  if (m.abilityT <= 0) {
    const pat = m.def.attacks[m.patIdx++ % m.def.attacks.length];
    m.abilityT = m.enraged ? 2.6 : 3.6;
    bossPattern(m, pat, P);
    return false;
  }
  if (td > 2.8) { const [sx, sz] = level.steer(mp, P); const sp = m.speed * (m.enraged ? 1.25 : 1) * dt; level.move(m.obj, sx * sp, sz * sp, 0.9); faceTo(m.obj, P); return true; }
  faceTo(m.obj, P); m.attackT -= dt;
  if (m.attackT <= 0) { m.attackT = 1.6; M.playAnim(m.anim, 'attack', now, true, 1.3); later(0.35, () => { if (!m.dead && !isDizzy(m) && dist2(m.obj.position, hero.obj.position) < 3.6) damageHero(m.atk, 'boss'); }); }
  return false;
}
function bossPattern(m, pat, P) {
  if (!m || m.dead) return;
  runtime.bossAttacks[pat] = (runtime.bossAttacks[pat] || 0) + 1;
  const mp = m.obj.position; const E = m.enraged;
  sfx('warn');
  if (pat === 'slam') {
    m.casting = true; M.playAnim(m.anim, 'cast', now, true, 0.8);
    const spots = [[P.x, P.z]]; if (E) for (let i = 0; i < 2; i++) spots.push([P.x + rand(-3.5, 3.5), P.z + rand(-3.5, 3.5)]);
    spots.forEach(([x, z], i) => teleCircle(x, z, 2.6, 1.1 + i * 0.15, (t) => { hitArea((p) => dist2(p, t) < t.r, m.atk * 1.6, 'slam'); spawnRing(t, t.r, 0xff8040, 0.35); sfx('boom'); if (i === 0) { m.casting = false; M.playAnim(m.anim, 'attack', now, true, 1.4); } }, m));
  }
  if (pat === 'ring') {
    m.casting = true; M.playAnim(m.anim, 'cast', now, true, 0.7);
    const cx = mp.x, cz = mp.z;
    teleCircle(cx, cz, 6.5, 1.35, (t) => { hitArea((p) => dist2(p, t) < t.r, m.atk * 1.3, 'ring'); spawnRing(t, t.r, 0xff5040, 0.5); sfx('boom'); m.casting = false; }, m);
  }
  if (pat === 'spin') {
    m.casting = true; M.playAnim(m.anim, 'spin', now, true, 1);
    teleCircle(mp.x, mp.z, 4.2, 0.85, (t) => { hitArea((p) => dist2(p, t) < t.r, m.atk * 1.5, 'spin'); spawnRing(t, t.r, 0xffc040, 0.4); sfx('boom'); m.casting = false; }, m);
  }
  if (pat === 'charge') {
    m.casting = true; faceTo(m.obj, P);
    const ang = Math.atan2(P.x - mp.x, P.z - mp.z);
    teleLine(mp.x, mp.z, ang, 13, 2.4, 0.95, (t) => { m.dash = { dx: t.dx, dz: t.dz, left: t.len, hit: false }; M.playAnim(m.anim, 'move', now, false, 2); }, m);
  }
  if (pat === 'meteor') {
    M.playAnim(m.anim, 'cast', now, true, 0.8);
    const n = E ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const x = P.x + (i ? rand(-4, 4) : 0), z = P.z + (i ? rand(-4, 4) : 0);
      if (!level.isFloor(x, z)) continue;
      teleCircle(x, z, 2.0, 1.3 + i * 0.12, (t) => { hitArea((p) => dist2(p, t) < t.r, m.atk * 1.4, 'meteor'); spawnRing(t, t.r, 0xff6020, 0.35); spawnSparkle(t, 0xff8030, 6, 0.4); sfx('boom'); }, m);
    }
  }
  if (pat === 'summon') {
    M.playAnim(m.anim, 'cast', now, true, 0.8); sfx('magic');
    const sk = m.def.summon || 'slime';
    for (let i = 0; i < (E ? 4 : 3); i++) { const a = i * 2.1; const x = mp.x + Math.cos(a) * 2.5, z = mp.z + Math.sin(a) * 2.5; if (level.isFloor(x, z)) spawnMonster(sk, x, z, { summoned: true, awake: true }); }
    spawnRing(mp, 3, 0xc080ff, 0.6);
  }
}
function updateTelegraphs(dt) {
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const t = telegraphs[i];
    if (t.cancel || (t.owner && t.owner.dead)) { scene.remove(t.g); telegraphs.splice(i, 1); if (t.owner) t.owner.casting = false; continue; }
    t.t += dt; const k = Math.min(1, t.t / t.dur);
    if (t.kind === 'circle') t.fill.scale.setScalar(Math.max(0.01, k)); else t.fill.scale.y = Math.max(0.01, k);
    t.fill.material.opacity = 0.3 + 0.25 * k + 0.1 * Math.sin(now * 20);
    if (k >= 1) { scene.remove(t.g); telegraphs.splice(i, 1); t.onDone(t); }
  }
}

// ---------- 延遲事件（跟著遊戲時間走，換樓層會清掉）----------
const timers = [];
function later(sec, fn) { timers.push({ at: now + sec, fn }); }
function runTimers() { for (let i = timers.length - 1; i >= 0; i--) if (now >= timers[i].at) { const t = timers.splice(i, 1)[0]; try { t.fn(); } catch (e) { console.error(e); } } }

// ---------- 怪物 AI ----------
function pickTarget(m) {
  const mp = m.obj.position; let tgt = null, td = 1e9;
  if (!hero.dead) { td = dist2(mp, hero.obj.position); tgt = hero; }
  for (const pe of petEnts) {
    if (now < pe.faintUntil) continue;
    let d = dist2(mp, pe.obj.position);
    if (pe.ability === 'taunt' && d < 7) d *= 0.3;
    if (d < td) { td = d; tgt = pe; }
  }
  return tgt ? [tgt, dist2(mp, tgt.obj.position)] : [null, 1e9];
}
function hurtTarget(t, dmg) { if (t === hero) damageHero(dmg); else damagePet(t, dmg); }
function monsterAI(m, dt) {
  const mp = m.obj.position; const P = hero.obj.position;
  if (m.boss) return bossAI(m, dt, P, dist2(mp, P));
  const [tgt, td] = pickTarget(m);
  if (!m.awake) {
    if (tgt && td < 8.5 && level.lineClear(mp, tgt.obj.position)) { m.awake = true; m.attackT = Math.max(m.attackT, 0.6); }
    else return wander(m, dt);
  }
  if (!tgt || td > 18) { if (td > 18) m.awake = false; return wander(m, dt); }
  const tp = tgt.obj.position; const role = m.role;
  const spd = m.speed * (now < m.slowUntil ? 0.5 : 1) * dt;
  if (m.dash) {
    const d = m.dash; const step = (d.speed || 12) * dt; const before = mp.clone();
    level.move(m.obj, d.dx * step, d.dz * step, 0.45); d.left -= step;
    if (!d.hit) for (const t of [hero, ...petEnts]) { if (t === hero ? hero.dead : now < t.faintUntil) continue; if (dist2(mp, t.obj.position) < 1.2) { d.hit = true; hurtTarget(t, m.atk * (d.mult || 1.6)); break; } }
    if (d.left <= 0 || dist2(before, mp) < step * 0.3) { m.dash = null; m.casting = false; }
    return true;
  }
  if (m.casting) { faceTo(m.obj, tp); return false; }
  m.attackT -= dt; m.abilityT -= dt;
  // 各種怪的特殊行為
  if (role === 'exploder' && td < 1.9) {
    m.casting = true; M.playAnim(m.anim, 'cast', now, true, 1.5); sfx('warn');
    teleCircle(mp.x, mp.z, 2.4, 1.0, (t) => { if (m.dead) return; hitArea((p) => dist2(p, t) < t.r, m.atk * 1.4); spawnRing(t, t.r, 0xff8040, 0.4); spawnSparkle(t, 0xffa040, 14); sfx('boom'); m.casting = false; m.summoned = true; killMonster(m); F.kills++; checkPortal(); }, m);
    return false;
  }
  if (role === 'charger' && m.abilityT <= 0 && td > 2.5 && td < 8) {
    m.abilityT = rand(4, 6); m.casting = true; faceTo(m.obj, tp);
    const ang = Math.atan2(tp.x - mp.x, tp.z - mp.z);
    teleLine(mp.x, mp.z, ang, Math.min(9, td + 2.5), 1.3, 0.75, (t) => { m.dash = { dx: t.dx, dz: t.dz, left: t.len, speed: 13, mult: 1.6 }; M.playAnim(m.anim, 'move', now, false, 2.2); }, m);
    return false;
  }
  if (role === 'leaper' && m.abilityT <= 0 && td < 7) {
    m.abilityT = rand(4.5, 6); m.casting = true; M.playAnim(m.anim, 'cast', now, true, 1);
    teleCircle(tp.x, tp.z, 2.0, 0.9, (t) => { if (level.isFloor(t.x, t.z)) { mp.x = t.x; mp.z = t.z; } hitArea((p) => dist2(p, t) < t.r, m.atk * 1.5); spawnRing(t, t.r, 0x80ff80, 0.4); sfx('boom'); m.casting = false; }, m);
    return false;
  }
  if (role === 'assassin' && m.abilityT <= 0 && td < 9 && td > 2.5) {
    m.abilityT = rand(5, 7);
    const bx = tp.x - Math.sin(tgt.obj.rotation.y) * 1.3, bz = tp.z - Math.cos(tgt.obj.rotation.y) * 1.3;
    if (level.isFloor(bx, bz)) { spawnSparkle(mp, 0x6040a0, 8); mp.x = bx; mp.z = bz; spawnSparkle(mp, 0x6040a0, 8); sfx('magic'); m.attackT = 0.35; }
  }
  if (role === 'phaser' && m.abilityT <= 0) { m.abilityT = rand(4, 5.5); m.phaseUntil = now + 1.6; }
  if (role === 'spinner' && m.abilityT <= 0 && td < 3.2) {
    m.abilityT = rand(4, 5); m.casting = true; M.playAnim(m.anim, 'spin', now, true, 1.4);
    teleCircle(mp.x, mp.z, 3.0, 0.7, (t) => { hitArea((p) => dist2(p, t) < t.r, m.atk * 1.3); spawnRing(t, t.r, 0xa0e0ff, 0.35); m.casting = false; }, m);
    return false;
  }
  if (role === 'sniper' && m.abilityT <= 0 && td < 10 && level.lineClear(mp, tp)) {
    m.abilityT = rand(4, 5.5); m.casting = true; faceTo(m.obj, tp); M.playAnim(m.anim, 'cast', now, true, 0.7);
    const ang = Math.atan2(tp.x - mp.x, tp.z - mp.z);
    teleLine(mp.x, mp.z, ang, 11, 0.9, 1.0, (t) => {
      hitArea((p) => inLine(p, t), m.atk * 1.7);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, t.len), new THREE.MeshBasicMaterial({ color: 0x80ff80, transparent: true }));
      beam.position.set(t.x + t.dx * t.len / 2, 1.1, t.z + t.dz * t.len / 2); beam.rotation.y = Math.atan2(t.dx, t.dz); scene.add(beam);
      effects.push({ mesh: beam, t: 0, dur: 0.25, fade: true }); sfx('magic'); m.casting = false;
    }, m);
    return false;
  }
  if (role === 'ringshot' && m.abilityT <= 0 && td < 8) {
    m.abilityT = rand(3, 4); M.playAnim(m.anim, 'cast', now, true, 1.2); sfx('shoot');
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + m.obj.rotation.y; shoot(mp, { dir: { x: Math.sin(a), z: Math.cos(a) }, dmg: m.atk * 0.8, team: 'm', speed: 7, kind: m.key === 'cactoro' ? 'spike' : 'orb', color: m.key === 'cactoro' ? 0x9be36a : 0xff6030, life: 1.4 }); }
  }
  if (role === 'summoner' && m.abilityT <= 0 && m.children < 3) {
    m.abilityT = rand(6, 8); M.playAnim(m.anim, 'cast', now, true, 1); sfx('magic');
    const sk = m.key === 'wizard' ? 'slime' : 'pigeon';
    for (let i = 0; i < 2; i++) { const x = mp.x + rand(-1.5, 1.5), z = mp.z + rand(-1.5, 1.5); if (level.isFloor(x, z)) { const c = spawnMonster(sk, x, z, { summoned: true, awake: true }); if (c) { m.children++; c.parent = m; } } }
    spawnRing(mp, 1.8, 0xc080ff, 0.5);
  }
  if (role === 'healer' && m.abilityT <= 0) {
    const hurt = monsters.filter((o) => o !== m && !o.dead && !o.boss && o.hp < o.maxHp && !isDizzy(o) && dist2(o.obj.position, mp) < 6);
    if (hurt.length) { m.abilityT = 5; M.playAnim(m.anim, 'cast', now, true, 1); spawnRing(mp, 6, 0x60ff80, 0.6); sfx('heal'); for (const o of hurt) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.2); floatText(o.obj.position, '+補血', 'pet', o.h + 0.3); } }
    else m.abilityT = 1;
  }
  // 移動：遠程的保持距離，近戰的貼上來
  const keep = RANGED_ROLES[role];
  const range = keep ? keep + 1 : 1.5 + m.h * 0.15;
  let mv = false;
  if (keep && td < keep - 1.8) { level.move(m.obj, (mp.x - tp.x) / td * spd * 0.8, (mp.z - tp.z) / td * spd * 0.8, 0.45); mv = true; }
  else if (td > (keep || range * 0.85) || (keep && !level.lineClear(mp, tp))) { const [sx, sz] = level.steer(mp, tp); level.move(m.obj, sx * spd, sz * spd, 0.45); mv = true; }
  if (!m.anim || now >= m.anim.lockUntil) faceTo(m.obj, tp);
  if (m.attackT <= 0 && td <= range && (!keep || level.lineClear(mp, tp))) {
    if (keep) {
      if (role === 'ringshot' || role === 'summoner') m.attackT = 2.2;
      else {
        m.attackT = role === 'slower' ? 2.0 : 1.8; M.playAnim(m.anim, 'cast', now, true, 1.4); sfx('shoot');
        const color = role === 'slower' ? 0x7fd8ff : role === 'healer' ? 0x80ff90 : m.key === 'dragonling' ? 0xff7020 : m.key === 'squidle' ? 0x302040 : 0xb36bff;
        shoot(mp, { target: tgt, dmg: m.atk, team: 'm', speed: 8.5, color, effect: role === 'slower' ? 'slow' : null, size: role === 'slower' ? 0.3 : 0.22 });
      }
    } else {
      m.attackT = { fast: 0.9, tank: 1.7, assassin: 1.0 }[role] || 1.25;
      M.playAnim(m.anim, 'attack', now, true, 1.4);
      const t2 = tgt; later(0.25, () => { if (m.dead || isDizzy(m)) return; if (dist2(m.obj.position, t2.obj.position) < range + 0.7) hurtTarget(t2, m.atk); });
    }
  }
  return mv;
}
function wander(m, dt) {
  const mp = m.obj.position; m.wanderT -= dt;
  if (m.wanderT <= 0) { m.wanderT = rand(2, 5); const x = mp.x + rand(-3, 3), z = mp.z + rand(-3, 3); if (level.isFloor(x, z)) m.wander.set(x, 0, z); }
  const dx = m.wander.x - mp.x, dz = m.wander.z - mp.z, l = Math.hypot(dx, dz);
  if (l > 0.5) { const s = m.speed * 0.3 * dt; level.move(m.obj, dx / l * s, dz / l * s, 0.45); m.obj.rotation.y = Math.atan2(dx, dz); return true; }
  return false;
}

// ---------- 寵物 AI ----------
function useAb(ab) { runtime.abilityUses[ab] = (runtime.abilityUses[ab] || 0) + 1; }
function petAI(pe, i, dt) {
  const pp = pe.obj.position, P = hero.obj.position;
  if (now < pe.faintUntil) return false;
  if (!pe.obj.visible) { pe.obj.visible = true; pe.bar.visible = true; pe.hp = pe.maxHp; pp.set(P.x + (i ? 1.6 : -1.6), 0, P.z + 1.2); renderPetBar(); }
  const ab = pe.ability;
  pe.abilityT -= dt;
  if (pe.abilityT <= 0) {
    pe.abilityT = { heal: 6, shield: 8, aoe: 5, explode: 10, summon: 9 }[ab] || 99;
    const near = monsters.filter((m) => !m.dead && !isDizzy(m) && !m.beingCaught && dist2(m.obj.position, pp) < 3.2);
    const any = monsters.some((m) => !m.dead && m.awake && dist2(m.obj.position, P) < 9);
    if (ab === 'heal' && hero.hp < hero.maxHp && !hero.dead) { const v = Math.round(hero.maxHp * 0.08 + pe.data.level * 6); hero.hp = Math.min(hero.maxHp, hero.hp + v); floatText(P, '+' + v, 'pet', 2.6); spawnRing(P, 1.6, 0x60ff80, 0.5); sfx('heal'); useAb(ab); }
    else if (ab === 'shield' && any) { hero.shield = Math.round(hero.maxHp * 0.12 + pe.data.level * 3); spawnRing(P, 1.4, 0x7fd8ff, 0.5); floatText(P, '護盾！', 'pet', 2.6); useAb(ab); }
    else if (ab === 'aoe' && near.length) { spawnRing(pp, 3.2, 0x9be36a, 0.4); for (const m of near) damageMonster(m, pe.atk * 1.3, 'pet'); useAb(ab); }
    else if (ab === 'explode' && near.length) { spawnRing(pp, 3.2, 0xff8040, 0.5); spawnSparkle(pp, 0xffa040, 14); sfx('boom'); for (const m of near) damageMonster(m, pe.atk * 3, 'pet'); pe.faintUntil = now + 5; pe.obj.visible = false; pe.bar.visible = false; useAb(ab); return false; }
    else if (ab === 'summon' && any) { const ts = monsters.filter((m) => !m.dead && !isDizzy(m) && !m.beingCaught && dist2(m.obj.position, P) < 9).slice(0, 3); for (const t of ts) shoot(pp, { target: t, homing: true, dmg: pe.atk * 0.9, team: 'h', speed: 9, color: 0xfff27a, size: 0.18, src: 'pet' }); if (ts.length) { spawnRing(pp, 1.2, 0xfff27a, 0.4); useAb(ab); } }
    else pe.abilityT = Math.min(pe.abilityT, 1);
  }
  let tgt = null, td = 1e9;
  for (const m of monsters) { if (isDizzy(m) || m.beingCaught || m.dead || !m.awake) continue; if (dist2(m.obj.position, P) > 9) continue; const d = dist2(m.obj.position, pp); if (d < td) { td = d; tgt = m; } }
  let mv = false; const speed = ab === 'dash' ? 7.5 : 6.2;
  if (tgt) {
    const want = pe.ranged ? 5.5 : 1.3 + tgt.h * 0.15; const tp = tgt.obj.position;
    if (td > want) { const [sx, sz] = level.steer(pp, tp); level.move(pe.obj, sx * speed * dt, sz * speed * dt, 0.4); mv = true; }
    faceTo(pe.obj, tp);
    pe.attackT -= dt;
    if (pe.attackT <= 0 && td <= want + 0.5) {
      pe.attackT = pe.ranged ? 1.4 : 1.0; pe.hitCount++;
      if (pe.ranged) { M.playAnim(pe.anim, 'cast', now, true, 1.4); shoot(pp, { target: tgt, homing: true, dmg: pe.atk, team: 'h', speed: 11, color: ab === 'slow' ? 0x7fd8ff : 0x7fe6ff, effect: ab === 'slow' ? 'slow' : null, src: 'pet' }); }
      else {
        M.playAnim(pe.anim, 'attack', now, true, 1.5);
        const t2 = tgt; const dashHit = ab === 'dash' && pe.hitCount % 3 === 0; const crit = ab === 'crit' && Math.random() < 0.35;
        if (dashHit) { const d = dist2(pp, t2.obj.position); if (d > 0.1) level.move(pe.obj, (t2.obj.position.x - pp.x) / d * 1.2, (t2.obj.position.z - pp.z) / d * 1.2, 0.4); useAb('dash'); }
        later(0.22, () => {
          if (t2.dead || dist2(t2.obj.position, pe.obj.position) > 2.6 + t2.h * 0.2) return;
          damageMonster(t2, pe.atk * (dashHit ? 2 : 1), 'pet', crit);
          if (t2.dead) return;
          if (ab === 'poison') { applyEffect(t2, 'poison', pe.atk); useAb('poison'); }
          if (ab === 'slow') applyEffect(t2, 'slow');
          if (crit) useAb('crit');
          if (ab === 'melee' || ab === 'taunt' || ab === 'loot') useAb(ab);
        });
      }
    }
  } else {
    const fx = P.x + (i ? 1.6 : -1.6), fz = P.z + 1.3; const dx = fx - pp.x, dz = fz - pp.z, l = Math.hypot(dx, dz);
    if (l > 0.4) { const s = Math.min(l * 3, speed * 1.2); const [sx, sz] = l > 4 ? level.steer(pp, { x: fx, z: fz }) : [dx / l, dz / l]; level.move(pe.obj, sx * s * dt, sz * s * dt, 0.4); pe.obj.rotation.y = Math.atan2(sx, sz); mv = l > 0.8; }
    if (l > 14) pp.set(P.x, 0, P.z + 0.5);
  }
  return mv;
}

// ---------- 輸入 ----------
const keys = new Set();
const joy = { x: 0, z: 0, active: false, id: null };
function firstGesture() { unlockAudio(); setMuted(!!save?.settings?.muted); if (started) playMusic(F.boss && F.boss.awake && !F.boss.dead ? 'boss' : 'normal'); }
window.addEventListener('pointerdown', firstGesture, { capture: true });
window.addEventListener('keydown', firstGesture, { capture: true });
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k); if (e.repeat || !started) return;
  if (k === 'q') useSkill();
  if (k === 'e') tryCapture();
  if (k === 'i') togglePanel('invPanel');
  if (k === 'p') togglePanel('petPanel');
  if (k === 'c') togglePanel('codexPanel');
  if (k === 'm') toggleMute();
  if (k === 'escape') closeAll();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());
const joyZone = $('joyZone'), joyBase = $('joyBase'), joyKnob = $('joyKnob');
function setTouchMode() { document.body.classList.add('touch'); }
if (isPhone || 'ontouchstart' in window) setTouchMode();
function joyMove(e) {
  const r = joyBase.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy; const max = r.width / 2, len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const nx = dx / max, ny = dy / max; joy.x = Math.abs(nx) > 0.15 ? nx : 0; joy.z = Math.abs(ny) > 0.15 ? ny : 0;
}
joyZone.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') setTouchMode(); joy.active = true; joy.id = e.pointerId; joyZone.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault(); });
joyZone.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) joyMove(e); });
const joyEnd = (e) => { if (e.pointerId !== joy.id) return; joy.active = false; joy.x = joy.z = 0; joyKnob.style.transform = ''; };
joyZone.addEventListener('pointerup', joyEnd); joyZone.addEventListener('pointercancel', joyEnd);
$('btnSkill').addEventListener('pointerdown', (e) => { e.preventDefault(); useSkill(); });
$('btnCapture').addEventListener('pointerdown', (e) => { e.preventDefault(); tryCapture(); });
$('btnInv').addEventListener('click', () => togglePanel('invPanel'));
$('btnPets').addEventListener('click', () => togglePanel('petPanel'));
$('btnCodex').addEventListener('click', () => togglePanel('codexPanel'));
$('btnMenu').addEventListener('click', () => togglePanel('menuPanel'));
$('btnMute').addEventListener('click', () => toggleMute());
$('btnGfx').addEventListener('click', () => { lowgfx = !lowgfx; save.settings.lowgfx = lowgfx; applyGfx(); writeSave(); });
$('btnReset').addEventListener('click', () => { if (transit) return; closeAll(); enterFloor(F.n, { toast: false }).then(() => toast('這一層重新產生了')); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closePanel(b.dataset.close)));
function toggleMute() {
  save.settings.muted = !save.settings.muted; setMuted(save.settings.muted); writeSave();
  $('btnMute').textContent = save.settings.muted ? '🔇 聲音：關' : '🔊 聲音：開';
  toast(save.settings.muted ? '🔇 已靜音' : '🔊 聲音打開了'); if (!save.settings.muted) sfx('click');
}

// ---------- UI ----------
function toast(html) {
  const d = document.createElement('div'); d.className = 'toastMsg'; d.innerHTML = html;
  $('toast').appendChild(d); while ($('toast').children.length > 3) $('toast').firstChild.remove();
  setTimeout(() => d.remove(), 2600);
}
const ARROWS = ['➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '⬆️', '↗️'];
function updateHud() {
  if (!hero) return;
  const P = save.player;
  $('lvNum').textContent = P.level;
  $('hpFill').style.width = (hero.hp / hero.maxHp * 100) + '%';
  $('shieldFill').style.width = Math.min(100, hero.shield / hero.maxHp * 100) + '%';
  $('hpText').textContent = `${Math.max(0, Math.round(hero.hp))}/${hero.maxHp}`;
  $('xpFill').style.width = (P.xp / xpToNext(P.level) * 100) + '%';
  $('ballCount').textContent = save.balls;
  $('floorLabel').textContent = `第 ${F.n} 層 · ${F.theme?.name || ''}　最深 ${save.bestFloor} 層`;
  const g = $('floorGoal');
  if (F.open && F.portal) {
    const dx = F.portal.position.x - hero.obj.position.x, dz = F.portal.position.z - hero.obj.position.z;
    const a = Math.round(Math.atan2(dz, dx) / (Math.PI / 4));
    g.textContent = `🌀 傳送門開了！往 ${ARROWS[(a + 8) % 8]} 走（${Math.round(Math.hypot(dx, dz))} 步）`; g.classList.add('ready');
  } else {
    g.classList.remove('ready');
    g.textContent = F.bossKey ? `👑 打倒魔王「${BOSSES[F.bossKey].name}」（最裡面的大房間）` : `⚔️ 擊倒怪物 ${Math.floor(F.kills)}/${F.quota} 打開傳送門`;
  }
  if (F.boss && F.boss.awake && !F.boss.dead) $('bossFill').style.width = (F.boss.hp / F.boss.maxHp * 100) + '%';
}
function renderPetBar() {
  $('petBar').innerHTML = petEnts.map((pe) => `<div class="petChip">${pe.data.boss ? '👑' : '🐾'} ${pe.data.name} Lv${pe.data.level}${pe.stage ? ' ✨' : ''}<div class="mini"><div style="width:${pe.hp / pe.maxHp * 100}%"></div></div></div>`).join('');
}
const PANELS = ['invPanel', 'petPanel', 'codexPanel', 'menuPanel'];
const isOpen = (id) => !$(id).classList.contains('hidden');
const invOpen = () => isOpen('invPanel'), petOpen = () => isOpen('petPanel');
function togglePanel(id) { if (isOpen(id)) closePanel(id); else openPanel(id); }
function openPanel(id) {
  for (const p of PANELS) if (p !== id) closePanel(p);
  $(id).classList.remove('hidden'); sfx('click');
  if (id === 'invPanel') { selectedItem = null; renderInventory(); $('btnInv').classList.remove('badge'); }
  if (id === 'petPanel') renderPets();
  if (id === 'codexPanel') { $('codexDetail').classList.add('hidden'); renderCodex(); }
  if (id === 'menuPanel') { $('btnMute').textContent = save.settings.muted ? '🔇 聲音：關' : '🔊 聲音：開'; $('menuInfo').innerHTML = `擊倒 ${save.stats.kills} 隻 · 抓到 ${save.stats.captures} 隻 · 打倒魔王 ${save.stats.bossKills} 次 · 最深第 ${save.bestFloor} 層`; }
}
function closePanel(id) { $(id).classList.add('hidden'); }
function closeAll() { for (const p of PANELS) closePanel(p); }

let selectedItem = null;
const slotIcon = (k) => SLOTS.find((s) => s.key === k).icon;
const itemColor = (it) => RARITIES[it.rarity].color;
function renderInventory() {
  const s = hero.stats;
  $('statLine').innerHTML = `❤️ ${hero.maxHp}　⚔️ ${Math.round(s.atk)}　🛡️ ${Math.round(s.def)}　👟 ${s.speed.toFixed(1)}　💥 暴擊 ${Math.round((s.crit + (hero.wcls.crit || 0)) * 100)}%　🗡️ ${hero.wcls.name}`;
  $('equipSlots').innerHTML = SLOTS.map((sl) => {
    const it = save.equipped[sl.key]; const c = it ? itemColor(it) : '#fff3';
    return `<button class="slot" data-slot="${sl.key}" style="border-color:${c}"><div class="sn">${sl.icon} ${sl.name}${it?.set ? ' <span style="color:#7dff9a">套</span>' : ''}</div><div class="in" style="color:${it ? c : '#fff8'}">${it ? it.name : '（空）'}</div></button>`;
  }).join('');
  const sc = setCount();
  $('setBox').innerHTML = Object.entries(sc).map(([k, n]) => `<div class="setline"><b style="color:${SETS[k].color}">${SETS[k].name}套裝 ${n}/6</b>　${Object.entries(SETS[k].bonus).map(([need, b]) => `<span class="${n >= +need ? 'on' : 'off'}">(${need}) ${b.text}${n >= +need ? ' ✓' : ''}</span>`).join('　')}</div>`).join('');
  $('invCount').textContent = `背包 ${save.inventory.length}/${MAX_INV}`;
  $('invGrid').innerHTML = save.inventory.length ? save.inventory.map((it) => {
    const better = itemScore(it) > itemScore(save.equipped[it.slot]);
    return `<button class="cell ${better ? 'up' : ''}" data-id="${it.id}" style="border-color:${itemColor(it)};background:${itemColor(it)}22">${slotIcon(it.slot)}${it.set ? '<span class="set">套</span>' : ''}<span class="lvl">Lv${it.level}</span></button>`;
  }).join('') : '<div class="empty" style="grid-column:1/-1">還沒有東西，去打怪撿寶吧！</div>';
  $('equipSlots').querySelectorAll('.slot').forEach((b) => b.addEventListener('click', () => { const it = save.equipped[b.dataset.slot]; if (it) showDetail(it, true); }));
  $('invGrid').querySelectorAll('.cell').forEach((b) => b.addEventListener('click', () => showDetail(save.inventory.find((i) => i.id === b.dataset.id), false)));
  if (!selectedItem) $('itemDetail').classList.add('hidden');
}
function itemInfo(it) {
  const R = RARITIES[it.rarity], sl = SLOTS.find((s) => s.key === it.slot), b = baseOf(it);
  const cls = it.slot === 'weapon' ? `・${WEAPON_CLASSES[b.cls].name}` : '';
  return `<div><b style="color:${R.color}">${it.name}</b>　<span class="small">${R.name} · ${sl.name}${cls} · Lv${it.level}</span></div>
    <div style="margin-top:4px">${statText(it.stats)}</div>
    ${affixText(it).map((t) => `<div class="affix">◆ ${t}</div>`).join('')}
    ${it.set ? `<div class="small" style="color:${SETS[it.set].color};opacity:1">套裝：${SETS[it.set].name}（${Object.entries(SETS[it.set].bonus).map(([n, x]) => `${n}件 ${x.text}`).join('、')}）</div>` : ''}`;
}
function showDetail(it, equipped) {
  if (!it) return; selectedItem = it; const cur = save.equipped[it.slot];
  $('itemDetail').classList.remove('hidden');
  $('itemDetail').innerHTML = `${itemInfo(it)}
    ${!equipped && cur ? `<div class="small" style="margin-top:6px">目前穿著：${cur.name}（${statText(cur.stats)}）</div>` : ''}
    <div class="btnrow">${equipped ? '<button id="dUnequip">脫下</button>' : '<button class="eq" id="dEquip">裝備</button><button id="dDrop">丟掉</button>'}</div>`;
  if (equipped) $('dUnequip').onclick = () => unequip(it.slot);
  else { $('dEquip').onclick = () => equipItem(it.id); $('dDrop').onclick = () => { save.inventory = save.inventory.filter((i) => i.id !== it.id); selectedItem = null; renderInventory(); writeSave(); }; }
}
function gearChanged() {
  const before = hero.gearSig; recalcStats(); applyAppearance(); updateHud(); selectedItem = null;
  if (invOpen()) renderInventory();
  writeSave(); if (before !== hero.gearSig) sfx('equip');
  for (const pe of petEnts) pe.atk = petFullStats(pe.data).atk;
}
function equipItem(id) {
  const it = save.inventory.find((i) => i.id === id); if (!it) return;
  const cur = save.equipped[it.slot];
  save.inventory = save.inventory.filter((i) => i.id !== id); if (cur) save.inventory.push(cur);
  save.equipped[it.slot] = it; gearChanged();
  toast(`穿上了 <b style="color:${itemColor(it)}">${it.name}</b>`);
}
function unequip(slot) {
  const cur = save.equipped[slot]; if (!cur) return;
  if (save.inventory.length >= MAX_INV) { toast('背包滿了'); return; }
  save.equipped[slot] = null; save.inventory.push(cur); gearChanged();
}
function autoEquip() {
  let n = 0;
  for (const sl of SLOTS) {
    const best = save.inventory.filter((i) => i.slot === sl.key).sort((a, b) => itemScore(b) - itemScore(a))[0];
    if (best && itemScore(best) > itemScore(save.equipped[sl.key])) { const cur = save.equipped[sl.key]; save.inventory = save.inventory.filter((i) => i.id !== best.id); if (cur) save.inventory.push(cur); save.equipped[sl.key] = best; n++; }
  }
  gearChanged(); toast(n ? `換上了 ${n} 件更強的裝備` : '已經是最強的了');
  return n;
}
$('btnAutoEquip').addEventListener('click', autoEquip);
// 一鍵清掉比身上弱的普通／稀有裝備（套裝跟史詩以上不會動）
const btnClean = document.createElement('button'); btnClean.id = 'btnClean'; btnClean.textContent = '🗑️ 清掉弱裝';
btnClean.style.cssText = 'padding:8px 10px;border-radius:12px;background:#5a3a8a;font-size:13px;margin-left:6px';
$('btnAutoEquip').after(btnClean);
btnClean.addEventListener('click', () => {
  const before = save.inventory.length;
  save.inventory = save.inventory.filter((it) => it.rarity >= 2 || it.set || itemScore(it) > itemScore(save.equipped[it.slot]));
  toast(`清掉了 ${before - save.inventory.length} 件比較弱的普通／稀有裝備`); renderInventory(); writeSave();
});

// 寵物、圖鑑的小頭像（用另一個小畫布拍照，存起來重複用）
let thumbR = null, thumbScene = null, thumbCam = null; const thumbCache = {};
let thumbChain = Promise.resolve();
function thumb(key, boss, stage = 0) {
  const ck = `${key}:${boss ? 1 : 0}:${stage}`; if (thumbCache[ck]) return Promise.resolve(thumbCache[ck]);
  thumbChain = thumbChain.then(async () => {
    if (thumbCache[ck]) return;
    await M.loadMany(M.creatureModels(boss ? BOSSES[key] : SPECIES[key]));
    if (!thumbR) {
      thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); thumbR.setSize(128, 128); thumbR.toneMapping = THREE.ACESFilmicToneMapping;
      thumbScene = new THREE.Scene(); thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x554466, 1.3)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 6, 6); thumbScene.add(d);
      thumbCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    }
    const c = M.makeCreature(key, { stage, boss });
    if (c.anim) { M.playAnim(c.anim, 'idle', 0); c.anim.mixer.update(0.3); }
    c.root.rotation.y = 0.45; thumbScene.add(c.root); c.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c.root, true); const sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const r = Math.max(sz.x, sz.y, sz.z) * 0.6;
    thumbCam.position.set(ctr.x, ctr.y + r * 0.5, ctr.z + r / Math.tan(THREE.MathUtils.degToRad(15))); thumbCam.lookAt(ctr);
    thumbR.render(thumbScene, thumbCam);
    thumbCache[ck] = thumbR.domElement.toDataURL('image/png');
    thumbScene.remove(c.root);
  }).catch((e) => console.warn('頭像失敗', e));
  return thumbChain.then(() => thumbCache[ck]);
}
function renderPets() {
  const L = $('petList');
  if (!save.pets.length) { L.innerHTML = '<div class="empty">還沒有寵物。把怪物打到頭暈冒星星，再按 🫙 捕捉！<br>每一種怪物都能抓，5 級、10 級會進化變身。</div>'; return; }
  L.innerHTML = save.pets.map((p) => {
    const on = save.activePets.includes(p.id); const st = petFullStats(p); const R = RARITIES[petRarity(p)]; const stg = evoStage(p.level);
    const nextEvo = EVO_LEVELS.find((l) => l > p.level);
    return `<div class="petRow ${on ? 'on' : ''}"><div class="pic"><img data-thumb="${p.type}" data-boss="${p.boss ? 1 : 0}" data-stage="${stg}" alt=""></div><div class="info"><b>${p.name}</b><span class="rar" style="color:${R.color};border-color:${R.color}">${R.name}</span>　Lv${p.level}${stg ? ` <span style="color:#fff27a">進化 ${stg}</span>` : ''}
      <div class="small">✦ ${PET_ABILITIES[petAbility(p)]}</div><div class="small">生命 ${st.maxHp} · 攻擊 ${Math.round(st.atk)} · ${nextEvo ? `Lv${nextEvo} 進化` : '已完全進化'}</div></div>
      <button class="${on ? 'on' : ''}" data-pet="${p.id}">${on ? '出戰中' : '帶出戰'}</button><button data-free="${p.id}" title="放生">🕊️</button></div>`;
  }).join('');
  L.querySelectorAll('img[data-thumb]').forEach((img) => thumb(img.dataset.thumb, img.dataset.boss === '1', +img.dataset.stage).then((u) => { if (u) img.src = u; }));
  L.querySelectorAll('[data-pet]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.pet;
    if (save.activePets.includes(id)) save.activePets = save.activePets.filter((x) => x !== id);
    else { if (save.activePets.length >= 2) { toast('最多只能帶 2 隻，先讓一隻休息'); return; } save.activePets.push(id); }
    await ensurePetModels(); syncPetEntities(); renderPets(); writeSave();
  }));
  L.querySelectorAll('[data-free]').forEach((b) => b.addEventListener('click', () => {
    const p = save.pets.find((x) => x.id === b.dataset.free);
    if (!TEST && !confirm(`確定要放生 ${p.name} 嗎？`)) return;
    save.pets = save.pets.filter((x) => x.id !== p.id); save.activePets = save.activePets.filter((x) => x !== p.id);
    syncPetEntities(); renderPets(); writeSave();
  }));
}
function codexEntries() { return [...Object.keys(SPECIES).map((k) => ({ k, boss: false, d: SPECIES[k] })), ...Object.keys(BOSSES).map((k) => ({ k, boss: true, d: BOSSES[k] }))]; }
function renderCodex() {
  const E = codexEntries(); const seen = E.filter((e) => save.codex[e.k]?.seen).length, caught = E.filter((e) => save.codex[e.k]?.caught).length;
  $('codexCount').textContent = `看過 ${seen}/${E.length} · 抓到 ${caught}/${E.length}`;
  $('codexGrid').innerHTML = E.map((e) => {
    const c = save.codex[e.k];
    return `<button class="cx ${c?.caught ? 'caught' : ''} ${e.boss ? 'boss' : ''}" data-k="${e.k}" data-boss="${e.boss ? 1 : 0}">${c?.seen ? `<img data-thumb="${e.k}" data-boss="${e.boss ? 1 : 0}" alt="">` : '<div class="q">？</div>'}<div>${c?.seen ? e.d.name : (e.boss ? '???魔王' : '???')}</div>${c?.caught ? '<span class="tag">✅</span>' : e.boss ? '<span class="tag">👑</span>' : ''}</button>`;
  }).join('');
  $('codexGrid').querySelectorAll('img[data-thumb]').forEach((img) => thumb(img.dataset.thumb, img.dataset.boss === '1').then((u) => { if (u) img.src = u; }));
  $('codexGrid').querySelectorAll('.cx').forEach((b) => b.addEventListener('click', () => codexDetail(b.dataset.k, b.dataset.boss === '1')));
}
function codexDetail(k, boss) {
  const d = boss ? BOSSES[k] : SPECIES[k]; const c = save.codex[k]; const el = $('codexDetail'); el.classList.remove('hidden');
  if (!c?.seen) { el.innerHTML = boss ? '還沒遇過。每 3 層會出現一隻魔王。' : `還沒遇過。第 ${d.floor} 層以後會出現。`; return; }
  const R = RARITIES[boss ? 4 : d.rarity || 0];
  el.innerHTML = `<b>${d.name}</b><span class="rar" style="color:${R.color};border-color:${R.color}">${R.name}</span>　${boss ? '👑 魔王' : `第 ${d.floor} 層起`}
    <div class="small" style="opacity:1;margin-top:4px">外型：${d.look}</div>
    <div class="small">當寵物：${PET_ABILITIES[d.pet]}　抓到 ${c.caught || 0} 隻</div>
    ${boss ? '' : '<div class="small">進化：普通 → Lv5 → Lv10</div><div id="evoRow" style="display:flex;gap:6px;margin-top:6px"></div>'}`;
  if (!boss) for (let s = 0; s < 3; s++) thumb(k, false, s).then((u) => { const row = $('evoRow'); if (!row || !u) return; const im = document.createElement('img'); im.src = u; im.dataset.stage = s; im.style.cssText = `width:72px;height:72px;border-radius:8px;background:#2a2238;order:${s}`; row.appendChild(im); });
}

// ---------- 主迴圈 ----------
let saveT = 0;
const camOffset = new THREE.Vector3();
function update(dt) {
  now += dt;
  runTimers();
  const P = hero.obj.position;
  let mx = 0, mz = 0;
  if (!hero.dead) {
    if (keys.has('w') || keys.has('arrowup')) mz -= 1;
    if (keys.has('s') || keys.has('arrowdown')) mz += 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    mx += joy.x; mz += joy.z;
  }
  const len = Math.hypot(mx, mz), moving = len > 0.05;
  if (moving) {
    const sp = hero.stats.speed * (now < hero.slowUntil ? 0.6 : 1) * Math.min(1, len) / len;
    level.move(hero.obj, mx * sp * dt, mz * sp * dt, 0.45);
    if (!hero.anim || now >= hero.anim.lockUntil) hero.obj.rotation.y = Math.atan2(mx, mz);
  }
  if (!hero.dead && hero.anim && now >= hero.anim.lockUntil) M.playAnim(hero.anim, moving ? 'Running_A' : 'Idle', now);
  heroAttack(dt);
  for (const m of [...monsters]) {
    if (m.dead) continue;
    const mp = m.obj.position; const dizzy = isDizzy(m);
    m.stars.visible = dizzy;
    if (dizzy) { m.stars.position.set(mp.x, m.barY - 0.3, mp.z); m.stars.rotation.y += dt * 4; }
    if (m.poison) { if (now > m.poison.until) m.poison = null; else { m.poisonT = (m.poisonT || 0) - dt; if (m.poisonT <= 0) { m.poisonT = 1; damageMonster(m, m.poison.dps, 'pet'); if (m.dead) continue; } } }
    let mv = false;
    if (!dizzy && !m.beingCaught && !runtime.aiOff && !hero.dead) mv = monsterAI(m, dt);
    else if (!dizzy && !m.beingCaught && !runtime.aiOff && !m.boss) mv = wander(m, dt);
    if (m.dead) continue;
    if (m.anim && now >= m.anim.lockUntil && !m.dash) M.playAnim(m.anim, mv ? 'move' : 'idle', now);
    flash(m, m.hurtT > 0); m.hurtT -= dt;
    setOpacity(m, now < m.phaseUntil ? 0.3 : 1);
    if (m.anim) m.anim.mixer.update(dt * (now < m.slowUntil ? 0.6 : 1));
    const frac = m.hp / m.maxHp;
    setBar(m.bar, frac, frac <= CAPTURE_HP_FRAC ? 0xffd33d : m.boss ? 0xff4040 : m.poison ? 0x8cff60 : 0xe83b3b);
    m.bar.position.set(mp.x, m.barY, mp.z); m.bar.quaternion.copy(camera.quaternion);
    m.bar.visible = m.awake || frac < 1;
  }
  for (let i = dying.length - 1; i >= 0; i--) { const d = dying[i]; d.m.anim.mixer.update(dt); if (now > d.until) { scene.remove(d.m.obj); dying.splice(i, 1); } }
  petEnts.forEach((pe, i) => {
    const mv = petAI(pe, i, dt);
    if (pe.anim) { if (now >= pe.anim.lockUntil) M.playAnim(pe.anim, mv ? 'move' : 'idle', now); pe.anim.mixer.update(dt); }
    setBar(pe.bar, pe.hp / pe.maxHp, 0x6ee07a); pe.bar.position.set(pe.obj.position.x, pe.barY, pe.obj.position.z); pe.bar.quaternion.copy(camera.quaternion);
  });
  separate();
  updateProjectiles(dt);
  updateTelegraphs(dt);
  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i]; ef.t += dt; const k = ef.t / ef.dur;
    if (ef.grow) { ef.mesh.scale.setScalar(0.3 + k * 0.9); ef.mesh.material.opacity = 0.8 * (1 - k); }
    if (ef.vel) { ef.mesh.position.addScaledVector(ef.vel, dt); ef.vel.y -= 9 * dt; ef.mesh.material.opacity = 1 - k; }
    if (ef.fade) ef.mesh.material.opacity = 1 - k;
    if (k >= 1) { scene.remove(ef.mesh); effects.splice(i, 1); }
  }
  for (const L of [...loot]) {
    if (L.obj.userData.spin) { L.obj.userData.spin.rotation.y += dt * 2; L.obj.userData.spin.position.y = (L.kind === 'item' ? 0.6 : 0.4) + Math.sin(now * 3 + L.x) * 0.1; }
    if (!hero.dead && now - L.born > 0.35 && Math.hypot(L.x - P.x, L.z - P.z) < 1.3) pickupLoot(L);
  }
  if (F.portal) {
    const u = F.portal.userData;
    if (!runtime.freezeFx) { u.ring.rotation.z += dt * 2; u.disc.material.opacity = 0.45 + Math.sin(now * 4) * 0.15; }
    u.face.rotation.y = Math.atan2(camera.position.x - F.portal.position.x, camera.position.z - F.portal.position.z);
    if (!hero.dead && !transit && dist2(F.portal.position, P) < 1.5) descend();
  }
  const cd = hero.skillReadyAt - now;
  $('btnSkill').classList.toggle('cooling', cd > 0); $('skillCd').textContent = cd > 0 ? Math.ceil(cd) : '';
  $('btnCapture').classList.toggle('ready', monsters.some((m) => m.hp / m.maxHp <= CAPTURE_HP_FRAC && dist2(m.obj.position, P) < 10));
  if (!hero.dead && hero.hp < hero.maxHp && !monsters.some((m) => m.awake && dist2(m.obj.position, P) < 9)) hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.04 * dt);
  // 補怪：怪太少時從遠一點的房間補（傳送門開了就不補）
  F.spawnT -= dt;
  if (F.spawnT <= 0 && !runtime.noSpawn) {
    F.spawnT = 7;
    const alive = monsters.filter((m) => !m.boss && !m.summoned).length;
    if (alive < 5 && !F.open) {
      const rooms = level.map.rooms.filter((r) => r !== level.map.start && dist2(level.cellCenter(r.cx, r.cy), P) > 12);
      if (rooms.length) { const p = level.roomPoint(pick(rooms)); spawnMonster(weightedPick(F.pool), p.x, p.z); }
    }
  }
  saveT -= dt; if (saveT <= 0) { saveT = 4; writeSave(); }
  if (hero.anim) hero.anim.mixer.update(dt);
  if (!runtime.freezeFx) hero.obj.traverse((o) => { if (o.userData.flap) o.rotation.z = Math.sin(now * 6) * 0.25 * o.userData.flap; if (o.userData.flame) o.scale.y = 0.8 + Math.random() * 0.4; });
  updateCamera(dt, false);
}
function heroAttack(dt) {
  hero.atkT -= dt;
  if (hero.dead || hero.atkT > 0) return;
  const P = hero.obj.position, W = hero.wcls;
  let best = null, bd = 1e9;
  for (const m of monsters) {
    if (m.dead || isDizzy(m) || m.beingCaught) continue;
    const d = dist2(m.obj.position, P) - m.h * 0.12;
    if (d < W.range && d < bd && (W.range < 4 || level.lineClear(P, m.obj.position))) { bd = d; best = m; }
  }
  if (!best) return;
  hero.atkT = W.cd / (1 + hero.stats.atkSpd);
  faceTo(hero.obj, best.obj.position);
  M.playAnim(hero.anim, W.anim, now, true, 1.9 * (1 + hero.stats.atkSpd * 0.5));
  const dmg = hero.stats.atk * W.mult * rand(0.9, 1.1);
  const crit = Math.random() < hero.stats.crit + (W.crit || 0);
  const target = best;
  if (W.proj) {
    sfx(W.proj === 'orb' ? 'magic' : 'shoot');
    later(0.15, () => { if (target.dead) return; const p = shoot(hero.obj.position, { target, homing: true, dmg, team: 'h', speed: W.proj === 'arrow' ? 18 : 12, kind: W.proj === 'arrow' ? 'arrow' : 'orb', color: 0x9fd0ff, splash: W.splash || 0, src: 'hero' }); p.crit = crit; });
    return;
  }
  later(0.16, () => {
    if (target.dead || dist2(target.obj.position, hero.obj.position) > W.range + 1 + target.h * 0.12) return;
    damageMonster(target, dmg, 'hero', crit);
    if (W.cleave) for (const o of [...monsters]) if (o !== target && !o.dead && !isDizzy(o) && dist2(o.obj.position, target.obj.position) < W.cleave) damageMonster(o, dmg * 0.6, 'hero');
    if (W.pierce) { const a = hero.obj.rotation.y; const t = { x: hero.obj.position.x, z: hero.obj.position.z, dx: Math.sin(a), dz: Math.cos(a), len: W.range + 1, width: 1.4 }; for (const o of [...monsters]) if (o !== target && !o.dead && !isDizzy(o) && inLine(o.obj.position, t)) damageMonster(o, dmg * 0.7, 'hero'); }
  });
}
function separate() {
  const bodies = [{ o: hero.obj, r: 0.55, fixed: true }, ...monsters.map((m) => ({ o: m.obj, r: m.boss ? 1.3 : 0.32 + m.h * 0.12, fixed: m.boss })), ...petEnts.filter((pe) => pe.obj.visible).map((pe) => ({ o: pe.obj, r: 0.4 }))];
  for (let a = 0; a < bodies.length; a++) for (let c = a + 1; c < bodies.length; c++) {
    const A = bodies[a], B = bodies[c];
    if (A.fixed && B.fixed) continue;
    const dx = B.o.position.x - A.o.position.x, dz = B.o.position.z - A.o.position.z, d = Math.hypot(dx, dz) || 0.01, min = A.r + B.r;
    if (d < min) {
      const push = (min - d) / 2, nx = dx / d, nz = dz / d;
      if (!A.fixed) level.move(A.o, -nx * push * (B.fixed ? 2 : 1), -nz * push * (B.fixed ? 2 : 1), 0.3);
      if (!B.fixed) level.move(B.o, nx * push * (A.fixed ? 2 : 1), nz * push * (A.fixed ? 2 : 1), 0.3);
    }
  }
}
function updateCamera(dt, snap) {
  const P = hero.obj.position; const portrait = innerHeight > innerWidth;
  camOffset.set(0, portrait ? 17 : 13, portrait ? 11 : 10);
  const want = _v.set(P.x, 0, P.z).add(camOffset);
  if (snap) camera.position.copy(want); else camera.position.lerp(want, Math.min(1, dt * 6));
  camera.lookAt(camera.position.x, 0, camera.position.z - camOffset.z + (portrait ? 1.5 : 0));
  camera.updateMatrixWorld();
  sun.position.set(P.x + 8, 20, P.z + 6); sun.target.position.set(P.x, 0, P.z);
  rim.position.set(P.x - 4, 10, P.z - 14); rim.target.position.set(P.x, 0, P.z);
}
let lastHud = 0;
const perf = { frames: 0, t0: performance.now(), fps: 0 };
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  if (started && !transit && level && hero) { update(dt); if (now - lastHud > 0.1) { lastHud = now; updateHud(); } }
  renderer.render(scene, camera);
  perf.frames++; const t = performance.now(); if (t - perf.t0 > 1000) { perf.fps = Math.round(perf.frames * 1000 / (t - perf.t0)); perf.frames = 0; perf.t0 = t; }
}

// ---------- 開始 ----------
async function boot() {
  $('loadMsg').textContent = '載入角色與裝備…';
  await M.loadMany(M.GEAR_PRELOAD(), (n, tot) => { $('loadMsg').textContent = `載入中… ${n}/${tot}`; });
  $('loadMsg').textContent = M.loadStats.fail ? '部分素材載入失敗，改用簡單形狀' : (saveNote || '準備好了！');
  $('btnStart').disabled = false;
  $('btnStart').textContent = save ? `繼續冒險（Lv ${save.player.level} · 第 ${save.floor} 層）` : '開始冒險';
  if (save) $('btnNew').classList.remove('hidden');
  camera.position.set(0, 15, 22); camera.lookAt(0, 0, 8);
  loop();
  window.__pdReady = true;
}
let starting = false;
async function startGame() {
  if (started || starting) return;
  starting = true;
  if (!save) save = newSave();
  $('btnStart').disabled = true; $('btnStart').textContent = '進入地城…';
  if (hero) scene.remove(hero.obj);
  createHero();
  await enterFloor(save.floor || 1, { toast: false });
  $('start').classList.add('hidden'); $('hud').classList.remove('hidden');
  started = true; updateHud(); writeSave();
  firstGesture();
  toast(saveNote || '走到怪物旁邊就會自動攻擊！'); saveNote = '';
  window.__pdStarted = true;
}
$('btnStart').addEventListener('click', startGame);
$('btnNew').addEventListener('click', () => {
  if (!TEST && !confirm('確定要清除存檔、從頭開始嗎？')) return;
  localStorage.removeItem(SAVE_KEY); save = null; saveNote = ''; startGame();
});

// 測試用（只有網址加 ?test=1 才打開）
if (TEST) {
  const nearPoint = (d) => { const P = hero.obj.position; for (let i = 0; i < 60; i++) { const a = rand(0, Math.PI * 2); const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (level.isFloor(x, z) && level.isFloor(x + 0.7, z + 0.7) && level.isFloor(x - 0.7, z - 0.7) && level.lineClear(P, { x, z })) return [x, z]; } return [P.x, P.z + 0.5]; };
  window.__pd = {
    get save() { return save; }, get hero() { return hero; }, get level() { return level; }, get F() { return F; }, get now() { return now; }, get started() { return started; }, get transit() { return transit; }, get lowgfx() { return lowgfx; }, get pixelRatio() { return renderer.getPixelRatio(); },
    monsters, petEnts, loot, runtime, projectiles, telegraphs, audioState, perf, loadStats: M.loadStats,
    appearance: appearanceSignature,
    api: {
      clearMonsters() { for (const m of [...monsters]) removeMonster(m); },
      async spawn(key, x, z, opts = {}) { await M.loadMany(M.creatureModels(opts.boss ? BOSSES[key] : SPECIES[key])); return spawnMonster(key, x, z, opts)?.id; },
      async spawnNear(key, d = 3, opts = {}) { const [x, z] = nearPoint(d); return this.spawn(key, x, z, opts); },
      nearPoint,
      async goFloor(n) { await enterFloor(n, { toast: false }); },
      openPortal() { openPortal(); },
      portalPos() { return F.portal ? { x: F.portal.position.x, z: F.portal.position.z } : null; },
      bossInfo() { const b = F.boss; return b ? { key: b.key, id: b.id, hp: b.hp, maxHp: b.maxHp, awake: b.awake, dead: !!b.dead, x: b.obj.position.x, z: b.obj.position.z, enraged: b.enraged, dizzy: isDizzy(b) } : null; },
      wakeBoss() { if (F.boss && !F.boss.awake) bossAwake(F.boss); },
      bossPattern(p) { bossPattern(F.boss, p, hero.obj.position); },
      setMonsterHpFrac(id, f) { const m = monsters.find((x) => x.id === id); if (m) { m.hp = Math.max(1, Math.round(m.maxHp * f)); m.dizzyUsed = true; } },
      hitMonster(id, dmg) { const m = monsters.find((x) => x.id === id); if (m) damageMonster(m, dmg, 'hero'); },
      setCaptureLuck(v) { runtime.captureLuck = v; },
      giveItem(slot, rarity, base, set) { const it = makeItem(slot, rarity, save.player.level, base, set); save.inventory.push(it); return it.id; },
      equip: equipItem, autoEquip, unequip,
      equipSet(setKey, rarity = 3) { for (const s of SLOTS) { const it = makeItem(s.key, rarity, save.player.level, SETS[setKey].pieces[s.key], setKey); save.inventory.push(it); equipItem(it.id); } },
      teleport(x, z) { hero.obj.position.set(x, 0, z); updateCamera(0, true); },
      freezeSpawns() { runtime.noSpawn = true; }, aiOff(on) { runtime.aiOff = on; },
      heroInvincible(on = true) { runtime.invincible = on; },
      freezeHeroAnim(on) { if (hero.anim) hero.anim.mixer.timeScale = on ? 0 : 1; runtime.freezeFx = on; },
      faceHero(rad) { hero.obj.rotation.y = rad; },
      async addPet(type, lvl = 1, boss = false) { const p = { id: newId('pet'), type, boss: boss || undefined, name: petNameFor(type, boss), level: lvl, xp: 0, caughtAt: Date.now() }; save.pets.push(p); if (save.activePets.length < 2) save.activePets.push(p.id); await ensurePetModels(); syncPetEntities(); return p.id; },
      async setPetLevel(id, lvl) { const p = save.pets.find((x) => x.id === id); p.level = lvl; await ensurePetModels(); const pe = petEnts.find((x) => x.data === p); if (pe) petLeveled(pe); return evoStage(lvl); },
      gainXp(x) { gainXp(x); },
      setLevel(l) { save.player.level = l; recalcStats(); hero.hp = hero.maxHp; },
      stats() { return { ...hero.stats, maxHp: hero.maxHp, wcls: hero.wcls.name }; },
      openPanel, closeAll, setCount,
      heroScreen() { _v.copy(hero.obj.position); _v.y = 1.1; _v.project(camera); return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight }; },
      heroDiff(w = 150, h = 190) {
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
