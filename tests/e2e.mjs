// 寵物地城 v2 端對端測試：node tests/e2e.mjs <網址> <輸出標籤> [只跑某段，例如 floors]
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.argv[2] || 'http://127.0.0.1:47123/';
const TAG = process.argv[3] || 'v2-local';
const ONLY = process.argv[4] || '';
const URL_ = BASE + (BASE.includes('?') ? '&' : '?') + 'test=1';
const SHOTS = '/workspace/pet-dungeon/shots/';
fs.mkdirSync(SHOTS, { recursive: true });
const results = []; const errors = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + ' ' + JSON.stringify(detail ?? '').slice(0, 700)); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' console.error: ' + m.text()); });
  page.on('pageerror', (e) => errors.push(label + ' pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push(label + ' requestfailed: ' + r.url()));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (page, fn, arg) => page.evaluate(fn, arg);
async function waitFor(page, fn, arg, timeout = 30000) { try { await page.waitForFunction(fn, arg, { timeout, polling: 100 }); return true; } catch { return false; } }
const want = (k) => !ONLY || ONLY.split(',').includes(k);
async function walkTo(page, x, z, tol = 0.7, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const p = await ev(page, () => __pd.hero.obj.position.toArray());
    const dx = x - p[0], dz = z - p[2];
    if (Math.hypot(dx, dz) < tol) return true;
    const keys = [];
    if (dx > 0.3) keys.push('d'); if (dx < -0.3) keys.push('a'); if (dz > 0.3) keys.push('s'); if (dz < -0.3) keys.push('w');
    for (const k of keys) await page.keyboard.down(k);
    await sleep(110);
    for (const k of keys) await page.keyboard.up(k);
  }
  return false;
}
async function heroClip(page, w = 300, h = 330) { const s = await ev(page, () => __pd.api.heroScreen()); return { x: Math.max(0, s.x - w / 2), y: Math.max(0, s.y - h * 0.55), width: w, height: h }; }
// 在主角身邊找一塊空地（房間中間）
async function quiet(page) { await ev(page, () => { __pd.api.clearMonsters(); __pd.api.freezeSpawns(); const L = __pd.level; const r = L.map.start; const c = L.cellCenter(r.cx, r.cy); __pd.api.teleport(c.x, c.z); }); await sleep(300); }

// ============ 電腦版 ============
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); watch(page, 'desktop');
await page.goto(URL_);
await waitFor(page, () => window.__pdReady, null, 120000);
await ev(page, () => localStorage.clear());
await page.reload();
const t0 = Date.now();
const loaded = await waitFor(page, () => window.__pdReady, null, 120000);
check('載入完成', loaded, { ms: Date.now() - t0, msg: await page.textContent('#loadMsg') });
await page.screenshot({ path: SHOTS + `${TAG}-01-start.png` });
await page.click('#btnStart');
await waitFor(page, () => window.__pdStarted, null, 120000);
await sleep(600);
const audio1 = await ev(page, () => ({ ...__pd.audioState, unlocked: __pd.audioState.unlocked, muted: __pd.audioState.muted, mode: __pd.audioState.mode }));
check('第一次點擊後才開聲音，背景音樂開始', audio1.unlocked && audio1.mode === 'normal', audio1);

if (want('basic')) {
  await quiet(page);
  const p0 = await ev(page, () => __pd.hero.obj.position.toArray());
  await page.keyboard.down('d'); await sleep(900); await page.keyboard.up('d');
  const p1 = await ev(page, () => __pd.hero.obj.position.toArray());
  await page.keyboard.down('ArrowUp'); await sleep(900); await page.keyboard.up('ArrowUp');
  const p2 = await ev(page, () => __pd.hero.obj.position.toArray());
  check('主角移動（D 往右、↑ 往上）', p1[0] - p0[0] > 0.5 && p1[2] - p2[2] > 0.5, { dx: +(p1[0] - p0[0]).toFixed(2), dzUp: +(p1[2] - p2[2]).toFixed(2) });
  // 自動攻擊＋頭暈＋掉寶
  await quiet(page);
  const k0 = await ev(page, () => __pd.runtime.kills);
  await ev(page, () => __pd.api.spawnNear('slime', 1.8));
  const sawDizzy = await waitFor(page, () => __pd.monsters.some((m) => __pd.now < m.dizzyUntil), null, 30000);
  const killed = await waitFor(page, (k) => __pd.runtime.kills > k, k0, 40000);
  check('自動攻擊打倒怪物（中間會先頭暈）', killed && sawDizzy, { kills: await ev(page, () => __pd.runtime.kills), sawDizzy });
  await sleep(500);
  const lootInfo = await ev(page, () => __pd.loot.map((l) => ({ kind: l.kind, x: l.x, z: l.z, name: l.item?.name })));
  const inv0 = await ev(page, () => __pd.save.inventory.length);
  for (const l of lootInfo) await walkTo(page, l.x, l.z, 0.6);
  await sleep(500);
  const inv1 = await ev(page, () => __pd.save.inventory.length);
  check('怪物掉寶，走過去撿起來', lootInfo.some((l) => l.kind === 'item') && inv1 > inv0, { drops: lootInfo.map((l) => l.kind + (l.name ? ':' + l.name : '')), inv: [inv0, inv1] });
  // 技能冷卻
  const s0 = await ev(page, () => __pd.runtime.skillUses);
  await page.keyboard.press('q'); await sleep(150);
  const cooling = await page.evaluate(() => document.getElementById('btnSkill').classList.contains('cooling'));
  await page.keyboard.press('q'); await sleep(150);
  const s1 = await ev(page, () => __pd.runtime.skillUses);
  const ready = await waitFor(page, () => !document.getElementById('btnSkill').classList.contains('cooling'), null, 20000);
  await page.keyboard.press('q'); await sleep(150);
  const s2 = await ev(page, () => __pd.runtime.skillUses);
  check('技能 Q 有冷卻（冷卻中再按沒用，冷卻完可再用）', s1 - s0 === 1 && cooling && ready && s2 - s0 === 2, { uses: [s0, s1, s2] });
}

// ---------- 1. 多樓層 ----------
if (want('floors')) {
  await quiet(page);
  const f1 = await ev(page, () => ({ n: __pd.F.n, quota: __pd.F.quota, grid: Array.from(__pd.level.grid).join(''), label: document.getElementById('floorLabel').textContent, goal: document.getElementById('floorGoal').textContent }));
  // 一般流程：打倒足夠的怪 → 傳送門出現 → 走進去
  await ev(page, () => { __pd.F.kills = __pd.F.quota - 1; });
  await ev(page, () => __pd.api.spawnNear('skeleton', 1.8));
  const opened = await waitFor(page, () => __pd.F.open && !!__pd.api.portalPos(), null, 45000);
  const goalOpen = await page.textContent('#floorGoal');
  const pp = await ev(page, () => __pd.api.portalPos());
  // 走到傳送門旁邊再用鍵盤走進去
  await ev(page, (p) => __pd.api.teleport(p.x, p.z + 2.6), pp);
  await sleep(400);
  await page.screenshot({ path: SHOTS + `${TAG}-portal.png` });
  await walkTo(page, pp.x, pp.z, 0.5, 15000);
  const went = await waitFor(page, () => __pd.F.n === 2 && !__pd.transit, null, 60000);
  const f2 = await ev(page, () => ({ n: __pd.F.n, grid: Array.from(__pd.level.grid).join(''), saveFloor: __pd.save.floor, best: __pd.save.bestFloor, label: document.getElementById('floorLabel').textContent, monsters: __pd.monsters.length, stairsSfx: __pd.audioState.played }));
  check('打倒足夠的怪 → 傳送門出現 → 走進去到第 2 層', opened && went && f2.n === 2 && f2.saveFloor === 2 && f2.best === 2 && f2.label.includes('第 2 層'), { f1: { n: f1.n, quota: f1.quota, label: f1.label, goal: f1.goal }, goalOpen, f2: { ...f2, grid: undefined } });
  check('每層地圖都不一樣（房間＋走廊）', f1.grid !== f2.grid, { sameGrid: f1.grid === f2.grid });
  // 越深越難：同一種怪在第 1 層跟第 8 層比較
  const cmp = await ev(page, async () => {
    const out = {};
    for (const n of [1, 4, 8]) { await __pd.api.goFloor(n); __pd.api.clearMonsters(); const id = await __pd.api.spawnNear('slime', 4); const m = __pd.monsters.find((x) => x.id === id); out[n] = { hp: m.maxHp, atk: +m.atk.toFixed(1), level: m.level, quota: __pd.F.quota, pool: __pd.F.pool.length, theme: __pd.F.theme.name }; }
    return out;
  });
  check('越深越難（血量、攻擊、怪物等級都變高）', cmp[8].hp > cmp[4].hp && cmp[4].hp > cmp[1].hp && cmp[8].atk > cmp[1].atk && cmp[8].level > cmp[1].level, cmp);
  // 樓層 2、5 多出新怪；HUD
  const unlock = await ev(page, async () => { const r = {}; for (const n of [1, 2, 5, 8, 10]) { await __pd.api.goFloor(n); r[n] = [...new Set(__pd.monsters.map((m) => m.key))]; } return r; });
  check('新的怪物隨樓層慢慢解鎖', unlock[1].every((k) => ['slime', 'mushnub', 'pigeon', 'skeleton'].includes(k)) && unlock[10].some((k) => !['slime', 'mushnub', 'pigeon', 'skeleton'].includes(k)), unlock);
  await ev(page, () => __pd.api.goFloor(7));
  await ev(page, () => { __pd.api.freezeSpawns(); });
  await sleep(1500);
  await page.screenshot({ path: SHOTS + `${TAG}-deeper-floor.png` });
  // 重新整理後還在第 7 層
  await sleep(4500);
  await page.reload(); await waitFor(page, () => window.__pdReady, null, 120000);
  const btn = await page.textContent('#btnStart');
  await page.click('#btnStart'); await waitFor(page, () => window.__pdStarted, null, 120000);
  const after = await ev(page, () => ({ n: __pd.F.n, best: __pd.save.bestFloor }));
  check('存檔記得目前樓層和最深樓層', after.n === 7 && after.best >= 8 && btn.includes('第 7 層'), { btn, after });
}

// ---------- 2. 魔王 ----------
if (want('boss')) {
  const kinds = await ev(page, async () => { const r = {}; for (const n of [3, 6, 9, 12]) { await __pd.api.goFloor(n); r[n] = __pd.api.bossInfo()?.key; } return r; });
  check('每 3 層一隻魔王，4 種輪流', new Set(Object.values(kinds)).size === 4 && Object.values(kinds).every(Boolean), kinds);
  await ev(page, () => __pd.api.goFloor(3));
  await ev(page, () => { __pd.api.freezeSpawns(); for (const m of [...__pd.monsters]) if (!m.boss) { m.dead = true; } __pd.api.clearMonsters && 0; });
  await ev(page, () => { for (const m of [...__pd.monsters]) if (!m.boss) { __pd.monsters.splice(__pd.monsters.indexOf(m), 1); m.obj.visible = false; m.bar.visible = false; } });
  const b0 = await ev(page, () => __pd.api.bossInfo());
  await ev(page, (b) => { __pd.api.heroInvincible(true); __pd.api.teleport(b.x, b.z + 3.5); }, b0);
  const awoke = await waitFor(page, () => __pd.api.bossInfo().awake, null, 20000);
  const barVisible = await page.isVisible('#bossBar');
  const musicBoss = await ev(page, () => __pd.audioState.mode);
  // 逼出各種招式，看預警紅圈
  const shown0 = await ev(page, () => __pd.runtime.telegraphsShown);
  await ev(page, () => { __pd.api.bossPattern('slam'); });
  await sleep(250);
  const teleNow = await ev(page, () => __pd.telegraphs.length);
  await page.screenshot({ path: SHOTS + `${TAG}-boss-telegraph.png` });
  await sleep(2500);
  await ev(page, () => { __pd.api.bossPattern('ring'); }); await sleep(400);
  await page.screenshot({ path: SHOTS + `${TAG}-boss-telegraph-ring.png` });
  await sleep(2500);
  await ev(page, () => { __pd.api.bossPattern('summon'); }); await sleep(2000);
  const pats = await ev(page, () => ({ ...__pd.runtime.bossAttacks }));
  const shown1 = await ev(page, () => __pd.runtime.telegraphsShown);
  check('魔王醒來：大血條、魔王音樂', awoke && barVisible && musicBoss === 'boss', { awoke, barVisible, musicBoss, boss: b0.key });
  check('魔王至少 2 種招式，出招前有紅色預警圈', Object.keys(pats).length >= 2 && shown1 - shown0 >= 2 && teleNow >= 1, { pats, telegraphs: shown1 - shown0, onScreen: teleNow });
  // 不無敵時，站在紅圈裡會被打到
  const hpA = await ev(page, () => { __pd.api.heroInvincible(false); __pd.hero.hp = __pd.hero.maxHp; return __pd.hero.hp; });
  await ev(page, () => __pd.api.bossPattern('slam'));
  await waitFor(page, () => __pd.telegraphs.length === 0, null, 15000);
  const hpB = await ev(page, () => __pd.hero.hp);
  check('站在紅圈裡會被打到（要躲）', hpB < hpA, { hpA, hpB });
  // 打倒魔王 → 保證掉金色以上＋傳送門
  await ev(page, () => { __pd.api.heroInvincible(true); __pd.api.aiOff(true); });
  const bossId = await ev(page, () => __pd.api.bossInfo().id);
  await ev(page, (id) => { const m = __pd.monsters.find((x) => x.id === id); __pd.api.hitMonster(id, m.maxHp * 2); }, bossId);
  const dizzy = await ev(page, () => __pd.api.bossInfo().dizzy);
  await sleep(5500);
  await ev(page, (id) => { __pd.api.hitMonster(id, 99999); }, bossId);
  await sleep(500);
  const drop = await ev(page, () => ({ dead: __pd.api.bossInfo().dead, loot: __pd.loot.filter((l) => l.kind === 'item').map((l) => ({ r: l.item.rarity, set: l.item.set, name: l.item.name })), open: __pd.F.open, kills: __pd.save.stats.bossKills, music: __pd.audioState.mode }));
  await page.screenshot({ path: SHOTS + `${TAG}-boss-drop.png` });
  check('打倒魔王：先頭暈，掉傳說（金）以上套裝，傳送門打開', dizzy && drop.dead && drop.loot.some((l) => l.r >= 3 && l.set) && drop.open && drop.music === 'normal', { dizzy, ...drop });
  // 魔王捕捉（機率很低，測試時設 100%）
  await ev(page, () => __pd.api.goFloor(6));
  await ev(page, () => { for (const m of [...__pd.monsters]) if (!m.boss) { __pd.monsters.splice(__pd.monsters.indexOf(m), 1); m.obj.visible = false; m.bar.visible = false; } });
  const b6 = await ev(page, () => __pd.api.bossInfo());
  const chance = await ev(page, async () => { const m = await import('./src/data.js?v=2'); return { boss10pct: +m.captureChance(0.1, true).toFixed(3), boss1pct: +m.captureChance(0.01, true).toFixed(3), normal25: m.captureChance(0.25), normal1: +m.captureChance(0.01).toFixed(2) }; });
  await ev(page, (b) => { __pd.api.teleport(b.x, b.z + 3.5); __pd.save.balls = 5; __pd.api.setCaptureLuck(1); }, b6);
  await ev(page, (id) => { const m = __pd.monsters.find((x) => x.id === id); __pd.api.hitMonster(id, m.maxHp * 2); }, b6.id);
  await page.keyboard.press('e');
  await waitFor(page, () => !__pd.projectiles.some((x) => x.kind === 'jar'), null, 15000);
  await sleep(500);
  const cap = await ev(page, () => ({ bossPet: __pd.save.pets.find((p) => p.boss), open: __pd.F.open, loot: __pd.loot.filter((l) => l.kind === 'item' && l.item.rarity >= 3).length }));
  await ev(page, () => { __pd.api.setCaptureLuck(null); __pd.api.aiOff(false); __pd.api.heroInvincible(false); });
  check('魔王可以抓（機率很低：10% 血時約 ' + Math.round(chance.boss10pct * 100) + '%）', !!cap.bossPet && cap.open && cap.loot >= 1 && chance.boss10pct < 0.15, { cap, chance });
}

// ---------- 3. 聲音 ----------
if (want('sound')) {
  await quiet(page);
  const a0 = await ev(page, () => ({ played: __pd.audioState.played, errors: __pd.audioState.errors }));
  await ev(page, () => __pd.api.spawnNear('slime', 1.8));
  await sleep(3000);
  const a1 = await ev(page, () => ({ played: __pd.audioState.played, errors: __pd.audioState.errors }));
  await page.click('#btnMenu'); await sleep(200);
  await page.click('#btnMute'); await sleep(200);
  const m1 = await ev(page, () => ({ muted: __pd.audioState.muted, saved: __pd.save.settings.muted, text: document.getElementById('btnMute').textContent }));
  const pm = await ev(page, () => __pd.audioState.played);
  await sleep(1500);
  const pm2 = await ev(page, () => __pd.audioState.played);
  await page.click('#btnMute'); await sleep(200);
  const m2 = await ev(page, () => ({ muted: __pd.audioState.muted, text: document.getElementById('btnMute').textContent }));
  await page.keyboard.press('Escape');
  check('打怪有音效；設定裡可以靜音／打開（不會出錯）', a1.played > a0.played && a1.errors === 0 && m1.muted && m1.saved && pm2 === pm && !m2.muted, { a0, a1, m1, mutedPlayed: [pm, pm2], m2 });
}

// ---------- 4. 各種怪物、寵物、圖鑑、套裝 ----------
if (want('variety')) {
  await ev(page, () => __pd.api.goFloor(10));
  await quiet(page);
  const all = await ev(page, async () => {
    const keys = ['slime', 'mushnub', 'pigeon', 'skeleton', 'chicken', 'skelmage', 'armabee', 'cactoro', 'skelwarrior', 'glub', 'goleling', 'ghost', 'puffer', 'ninja', 'wizard', 'skelrogue', 'orc', 'squidle', 'hywirl', 'yeti', 'alien', 'alpaking', 'dragonling', 'tribal', 'demon', 'frog'];
    __pd.api.heroInvincible(true);
    const L = __pd.level; const ids = [];
    for (let i = 0; i < keys.length; i++) { const r = L.map.rooms[i % L.map.rooms.length]; const p = L.roomPoint(r); ids.push(await __pd.api.spawn(keys[i], p.x, p.z, { awake: true })); }
    return { n: ids.filter(Boolean).length, models: new Set(__pd.monsters.map((m) => m.obj.userData.inner?.uuid ? m.key : 'fallback')).size };
  });
  // 讓牠們打一陣子
  const r0 = await ev(page, () => ({ tele: __pd.runtime.telegraphsShown }));
  await sleep(12000);
  const r1 = await ev(page, () => ({ tele: __pd.runtime.telegraphsShown, proj: __pd.projectiles.length, alive: __pd.monsters.length, hp: __pd.hero.hp }));
  await page.screenshot({ path: SHOTS + `${TAG}-varied-monsters.png` });
  check('26 種怪物都能生出來、各自行動（衝撞／射擊／召喚／自爆…）', all.n === 26 && r1.tele > r0.tele, { all, r0, r1 });
  await ev(page, () => { __pd.api.clearMonsters(); __pd.api.heroInvincible(false); });
  // 寵物：抓一隻 → 升到 5 級、10 級會進化（換模型）
  await quiet(page);
  await ev(page, () => { __pd.save.balls = 10; __pd.api.setCaptureLuck(0); });
  const id0 = await ev(page, () => __pd.api.spawnNear('chicken', 1.8));
  await waitFor(page, () => __pd.monsters.some((m) => __pd.now < m.dizzyUntil), null, 30000);
  const pets0 = await ev(page, () => __pd.save.pets.length);
  await page.keyboard.press('e'); await waitFor(page, () => !__pd.projectiles.some((x) => x.kind === 'jar'), null, 15000); await sleep(300);
  const failCap = await ev(page, (n) => ({ pets: __pd.save.pets.length, same: __pd.save.pets.length === n }), pets0);
  await ev(page, () => __pd.api.setCaptureLuck(1));
  await sleep(300);
  // 失敗那隻可能已經被打倒了：確保有一隻低血量的咕咕雞可以抓
  await ev(page, async () => { let m = __pd.monsters.find((x) => x.key === 'chicken'); if (!m) { const id = await __pd.api.spawnNear('chicken', 1.8, { awake: true }); m = __pd.monsters.find((x) => x.id === id); } if (m) __pd.api.setMonsterHpFrac(m.id, 0.2); });
  await waitFor(page, () => __pd.monsters.some((m) => m.key === 'chicken' && m.hp / m.maxHp <= 0.25), null, 20000);
  await page.keyboard.press('e'); await waitFor(page, () => !__pd.projectiles.some((x) => x.kind === 'jar'), null, 15000); await sleep(300);
  const got = await ev(page, () => ({ pets: __pd.save.pets.length, last: __pd.save.pets[__pd.save.pets.length - 1], codex: __pd.save.codex.chicken }));
  check('捕捉：失敗會掙脫、成功變寵物、圖鑑記錄', failCap.same && got.pets === pets0 + 1 && got.last.type === 'chicken' && got.codex.caught >= 1, { failCap, got });
  await ev(page, () => __pd.api.setCaptureLuck(null));
  const evo = await ev(page, async () => {
    __pd.save.activePets = []; await __pd.api.addPet('orc', 4); const id = __pd.save.activePets[0];
    const pe = () => __pd.petEnts.find((x) => x.data.id === id);
    const s0 = { stage: pe().stage, model: pe().obj.userData.inner?.name || '', uuid: pe().obj.uuid };
    await __pd.api.setPetLevel(id, 5); const s1 = { stage: pe().stage, uuid: pe().obj.uuid };
    await __pd.api.setPetLevel(id, 10); const s2 = { stage: pe().stage, uuid: pe().obj.uuid };
    return { s0, s1, s2, evolutions: __pd.runtime.evolutions };
  });
  check('寵物 5 級、10 級進化（換成新的模型）', evo.s0.stage === 0 && evo.s1.stage === 1 && evo.s2.stage === 2 && evo.s0.uuid !== evo.s1.uuid && evo.s1.uuid !== evo.s2.uuid, evo);
  // 寵物能力有在用
  await quiet(page);
  const ab = await ev(page, async () => {
    __pd.save.activePets = []; await __pd.api.addPet('mushnub', 3); await __pd.api.addPet('slime', 3);
    __pd.hero.hp = __pd.hero.maxHp * 0.5; __pd.api.heroInvincible(true);
    await __pd.api.spawnNear('skeleton', 2.5, { awake: true }); await __pd.api.spawnNear('skeleton', 2.5, { awake: true });
    return __pd.petEnts.map((p) => p.ability);
  });
  // 怪物被打倒就補，讓能力有目標可以用（最多 30 秒）
  for (let t = 0; t < 15; t++) {
    await sleep(2000);
    const st = await ev(page, async () => { if (__pd.monsters.length < 2) await __pd.api.spawnNear('skeleton', 2.5, { awake: true }); const u = __pd.runtime.abilityUses; return (u.heal || 0) >= 1 && (u.aoe || 0) >= 1; });
    if (st && t >= 5) break;
  }
  const abUse = await ev(page, () => ({ ...__pd.runtime.abilityUses, petDamage: __pd.runtime.petDamage }));
  await page.screenshot({ path: SHOTS + `${TAG}-pets-fighting.png` });
  check('寵物特殊能力會發動（補血、範圍震擊）', abUse.heal >= 1 && abUse.aoe >= 1 && abUse.petDamage > 0, { ab, abUse });
  await ev(page, () => { __pd.api.clearMonsters(); __pd.api.heroInvincible(false); });
  // 圖鑑
  await page.keyboard.press('c'); await sleep(500);
  await waitFor(page, () => [...document.querySelectorAll('#codexGrid img')].every((i) => i.complete && i.naturalWidth > 0), null, 60000);
  const cx = await ev(page, () => ({ cells: document.querySelectorAll('#codexGrid .cx').length, imgs: [...document.querySelectorAll('#codexGrid img')].filter((i) => i.naturalWidth > 0).length, count: document.getElementById('codexCount').textContent }));
  await page.click('#codexGrid .cx[data-k="orc"]').catch(() => {});
  await waitFor(page, () => document.querySelectorAll('#evoRow img').length === 3, null, 30000);
  await sleep(300);
  await page.screenshot({ path: SHOTS + `${TAG}-codex.png` });
  check('圖鑑：26 種怪＋4 魔王，看過的有頭像，點開看 3 個進化外型', cx.cells === 30 && cx.imgs >= 20 && (await ev(page, () => document.querySelectorAll('#evoRow img').length)) === 3, cx);
  await page.keyboard.press('Escape');
  // 寵物面板
  await page.keyboard.press('p'); await sleep(300);
  await page.click('#petList [data-pet].on'); await sleep(300);
  const off = await ev(page, () => __pd.save.activePets.length);
  await page.click('#petList [data-pet]:not(.on)'); await sleep(500);
  const on = await ev(page, () => __pd.save.activePets.length);
  await waitFor(page, () => [...document.querySelectorAll('#petList img')].every((i) => i.naturalWidth > 0), null, 30000);
  await page.screenshot({ path: SHOTS + `${TAG}-pet-panel.png` });
  await page.keyboard.press('Escape');
  check('寵物面板可以換出戰（最多 2 隻），有頭像、稀有度、能力', off === 1 && on === 2, { off, on });
  // 套裝
  await quiet(page);
  const st0 = await ev(page, () => __pd.api.stats());
  await ev(page, () => __pd.api.equipSet('paladin', 3));
  const st1 = await ev(page, () => ({ s: __pd.api.stats(), sets: __pd.api.setCount() }));
  await page.keyboard.press('i'); await sleep(400);
  const setTxt = await page.textContent('#setBox');
  await page.screenshot({ path: SHOTS + `${TAG}-gear-sets.png` });
  await page.keyboard.press('Escape');
  check('套裝加成：聖騎士 6 件（防禦+8、生命+20%、殺怪回血）', st1.sets.paladin === 6 && st1.s.healOnKill === 0.05 && setTxt.includes('6/6') && setTxt.includes('✓'), { sets: st1.sets, def: [st0.def, st1.s.def], hp: [st0.maxHp, st1.s.maxHp], healOnKill: st1.s.healOnKill, setTxt });
  // 自動穿最強
  const ae = await ev(page, () => { __pd.api.giveItem('weapon', 4, 'w_greatsword', null); __pd.api.giveItem('helmet', 4, 'h_crown', null); const before = __pd.appearance(); const n = __pd.api.autoEquip(); return { n, changed: before !== __pd.appearance(), weapon: __pd.save.equipped.weapon.rarity, affixes: __pd.save.equipped.weapon.affixes.length }; });
  check('自動穿最強（換上神話橘裝，有 4 條隨機詞綴）', ae.n >= 1 && ae.changed && ae.weapon === 4 && ae.affixes === 4, ae);
}

// ---------- 外觀：每個部位都會改變主角外觀 ----------
if (want('look')) {
  await quiet(page);
  await ev(page, () => { for (const s of ['weapon', 'helmet', 'armor', 'cape', 'boots', 'shield']) __pd.api.unequip(s); __pd.api.freezeHeroAnim(true); __pd.api.faceHero(0.6); __pd.api.aiOff(true); __pd.petEnts.forEach((p) => { p.obj.visible = false; }); __pd.loot.forEach((l) => { l.obj.visible = false; }); });
  await sleep(400);
  await page.screenshot({ path: SHOTS + `${TAG}-hero-before-front.png`, clip: await heroClip(page) });
  const plan = [['weapon', 'w_hammer'], ['helmet', 'h_mage'], ['armor', 'a_bone'], ['cape', 'c_angel'], ['boots', 'b_flame'], ['shield', 's_spikes']];
  const bases = await ev(page, async () => { const m = await import('./src/data.js?v=2'); return Object.fromEntries(Object.entries(m.GEAR_BASES).map(([k, v]) => [k, v.map((b) => b.key)])); });
  await ev(page, () => __pd.api.heroDiff());
  const noise = [];
  for (let i = 0; i < 3; i++) { await sleep(300); noise.push((await ev(page, () => __pd.api.heroDiff())).changedPct); }
  for (const [slot, pref] of plan) {
    const base = bases[slot].includes(pref) ? pref : bases[slot][1];
    const id = await ev(page, ([s, b]) => __pd.api.giveItem(s, 2, b, null), [slot, base]);
    await ev(page, () => { const A = __pd.api; A.faceHero(Math.PI * 0.8); A.heroDiff(); A._pb = A._prev; A.faceHero(0.6); A.heroDiff(); A._pf = A._prev; });
    if (await page.isHidden('#invPanel')) await page.keyboard.press('i');
    await page.click(`#invGrid .cell[data-id="${id}"]`);
    await page.click('#dEquip'); await sleep(300);
    await page.keyboard.press('Escape'); await sleep(200);
    const diff = await ev(page, () => { const A = __pd.api; A.faceHero(0.6); A._prev = A._pf; const f = A.heroDiff(); A.faceHero(Math.PI * 0.8); A._prev = A._pb; const b = A.heroDiff(); return { front: f.changedPct, back: b.changedPct, max: Math.max(f.changedPct, b.changedPct) }; });
    check(`穿上「${slot}：${base}」主角外觀改變`, diff.max > Math.max(0.8, Math.max(...noise) * 3), { diff, noise });
  }
  await ev(page, () => __pd.api.faceHero(0.6)); await sleep(300);
  await page.screenshot({ path: SHOTS + `${TAG}-hero-after-front.png`, clip: await heroClip(page) });
  await ev(page, () => { __pd.api.freezeHeroAnim(false); __pd.api.aiOff(false); __pd.petEnts.forEach((p) => { p.obj.visible = true; }); __pd.loot.forEach((l) => { l.obj.visible = true; }); });
}

// ---------- 存檔 ----------
if (want('save')) {
  await sleep(4500);
  const snap = await ev(page, () => ({ lvl: __pd.save.player.level, eq: Object.values(__pd.save.equipped).filter(Boolean).map((i) => i.id), pets: __pd.save.pets.map((p) => p.id), floor: __pd.save.floor, sig: __pd.appearance(), codex: Object.keys(__pd.save.codex).length }));
  await page.reload(); await waitFor(page, () => window.__pdReady, null, 120000);
  await page.click('#btnStart'); await waitFor(page, () => window.__pdStarted, null, 120000);
  const snap2 = await ev(page, () => ({ lvl: __pd.save.player.level, eq: Object.values(__pd.save.equipped).filter(Boolean).map((i) => i.id), pets: __pd.save.pets.map((p) => p.id), floor: __pd.save.floor, sig: __pd.appearance(), codex: Object.keys(__pd.save.codex).length, petEnts: __pd.petEnts.length }));
  check('重新整理後讀回存檔（樓層、裝備、寵物、圖鑑、外觀）', JSON.stringify({ ...snap }) === JSON.stringify({ ...snap2, petEnts: undefined }), { snap, snap2 });
  // v1 舊存檔
  const v1 = { v: 1, player: { id: 'p_old', name: '勇者', level: 6, xp: 10, hp: 120 }, equipped: { weapon: { id: 'it_a', slot: 'weapon', variant: 1, rarity: 2, level: 5, name: '暗影戰斧', stats: { atk: 20 } }, helmet: null, armor: { id: 'it_b', slot: 'armor', variant: 2, rarity: 1, level: 4, name: '鐵甲', stats: { def: 5, hp: 20 } }, cape: null, boots: null, shield: null }, inventory: [{ id: 'it_c', slot: 'cape', variant: 1, rarity: 0, level: 2, name: '披風', stats: { hp: 10 } }], pets: [{ id: 'pet_1', type: 'minion', name: '小骷髏 1 號', level: 3, xp: 5 }, { id: 'pet_2', type: 'slime', name: '史萊姆 1 號', level: 2 }], activePets: ['pet_1', 'pet_2'], balls: 4, stats: { kills: 30, captures: 2, itemsLooted: 9 } };
  await ev(page, (s) => { localStorage.removeItem('petDungeon.save.v2'); localStorage.setItem('petDungeon.save.v1', JSON.stringify(s)); }, v1);
  await page.reload(); await waitFor(page, () => window.__pdReady, null, 120000);
  const btnText = await page.textContent('#btnStart');
  await page.click('#btnStart'); await waitFor(page, () => window.__pdStarted, null, 120000);
  const mig = await ev(page, () => ({ lvl: __pd.save.player.level, weapon: __pd.save.equipped.weapon?.base, armor: __pd.save.equipped.armor?.base, pets: __pd.save.pets.map((p) => p.type), petEnts: __pd.petEnts.length, floor: __pd.F.n }));
  // 壞掉的存檔也不會當掉
  await ev(page, () => { localStorage.setItem('petDungeon.save.v2', '{壞掉的'); });
  await page.reload(); await waitFor(page, () => window.__pdReady, null, 120000);
  await page.click('#btnStart'); const okBroken = await waitFor(page, () => window.__pdStarted, null, 120000);
  check('v1 舊存檔會自動搬過來；壞掉的存檔也不會當掉', mig.lvl === 6 && mig.weapon && mig.armor && mig.pets.length === 2 && mig.petEnts === 2 && okBroken, { btnText, mig, okBroken });
  // 畫質切換
  const g = await ev(page, () => { document.getElementById('btnGfx').click(); const a = __pd.save.settings.lowgfx; document.getElementById('btnGfx').click(); return [a, __pd.save.settings.lowgfx]; });
  check('設定：畫質高／省電可以切換', g[0] !== g[1], g);
}
const perfDesk = await ev(page, () => __pd.perf.fps);
await ctx.close();

// ============ 手機 390x844 ============
if (want('phone')) {
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const mp = await mctx.newPage(); watch(mp, 'phone');
  await mp.goto(URL_);
  await waitFor(mp, () => window.__pdReady, null, 120000);
  await mp.screenshot({ path: SHOTS + `${TAG}-phone-start.png` });
  const startFits = await mp.evaluate(() => { const r = document.getElementById('btnStart').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; });
  await mp.tap('#btnStart');
  await waitFor(mp, () => window.__pdStarted, null, 120000);
  await quiet(mp);
  const touchUi = await mp.evaluate(() => {
    const vis = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; };
    const ov = (a, b) => { const A = document.getElementById(a).getBoundingClientRect(), B = document.getElementById(b).getBoundingClientRect(); return !(A.right <= B.left || B.right <= A.left || A.bottom <= B.top || B.bottom <= A.top); };
    return { touchClass: document.body.classList.contains('touch'), joy: vis('joyBase'), skill: vis('btnSkill'), cap: vis('btnCapture'), inv: vis('btnInv'), codex: vis('btnCodex'), menu: vis('btnMenu'), noHScroll: document.documentElement.scrollWidth <= innerWidth, hpOverlapsButtons: ov('topLeft', 'topRight'), lowgfx: __pd.lowgfx, pixelRatio: __pd.pixelRatio };
  });
  const cdp = await mctx.newCDPSession(mp);
  const jb = await mp.evaluate(() => { const r = document.getElementById('joyBase').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const mp0 = await ev(mp, () => __pd.hero.obj.position.toArray());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jb.x, y: jb.y, id: 1 }] });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: jb.x + i * 10, y: jb.y - i * 8, id: 1 }] }); await sleep(40); }
  await sleep(1400);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const mp1 = await ev(mp, () => __pd.hero.obj.position.toArray());
  const sk0 = await ev(mp, () => __pd.runtime.skillUses);
  await mp.tap('#btnSkill'); await sleep(300);
  const sk1 = await ev(mp, () => __pd.runtime.skillUses);
  await mp.tap('#btnCapture'); await sleep(300);
  const capToast = await mp.textContent('#toast');
  const audioPhone = await ev(mp, () => __pd.audioState.unlocked);
  check('手機 390x844：觸控搖桿、技能鈕、捕捉鈕、上方按鈕不重疊', touchUi.touchClass && touchUi.joy && touchUi.skill && touchUi.cap && touchUi.codex && touchUi.menu && touchUi.noHScroll && !touchUi.hpOverlapsButtons && startFits && mp1[0] - mp0[0] > 0.5 && mp0[2] - mp1[2] > 0.4 && sk1 === sk0 + 1 && capToast.includes('頭暈') && audioPhone, { touchUi, startFits, moved: [+(mp1[0] - mp0[0]).toFixed(2), +(mp0[2] - mp1[2]).toFixed(2)], skill: [sk0, sk1], audioPhone });
  check('手機預設省電畫質（lowgfx：沒有陰影、解析度 1x）', touchUi.lowgfx === true && touchUi.pixelRatio === 1, { lowgfx: touchUi.lowgfx, pixelRatio: touchUi.pixelRatio });
  await ev(mp, async () => { await __pd.api.spawnNear('slime', 3); await __pd.api.spawnNear('skeleton', 3.5); });
  await sleep(2500);
  await mp.screenshot({ path: SHOTS + `${TAG}-phone-gameplay.png` });
  // 手機魔王
  await ev(mp, () => __pd.api.goFloor(3));
  await ev(mp, () => { const b = __pd.api.bossInfo(); __pd.api.heroInvincible(true); __pd.api.teleport(b.x, b.z + 3.5); __pd.api.wakeBoss(); __pd.api.bossPattern('ring'); });
  await sleep(600);
  await mp.screenshot({ path: SHOTS + `${TAG}-phone-boss.png` });
  for (const [btn, panel, name] of [['#btnInv', 'invPanel', 'inventory'], ['#btnCodex', 'codexPanel', 'codex'], ['#btnPets', 'petPanel', 'pets']]) {
    await mp.tap(btn); await sleep(600);
    const fits = await mp.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }, panel);
    await mp.screenshot({ path: SHOTS + `${TAG}-phone-${name}.png` });
    check(`手機「${name}」面板在畫面內`, fits, {});
    await mp.tap(`[data-close="${panel}"]`); await sleep(200);
  }
  await mctx.close();
}
await browser.close();
check('全程沒有錯誤訊息（console error / 頁面錯誤 / 載入失敗）', errors.length === 0, errors.slice(0, 10));
const passed = results.filter((r) => r.ok).length;
console.log(`\n${TAG}: ${passed}/${results.length} 通過（桌機 fps ${perfDesk}，軟體繪圖）`);
fs.writeFileSync(`/workspace/pet-dungeon/tests/results-${TAG}.json`, JSON.stringify({ when: new Date().toString(), url: URL_, only: ONLY, passed, total: results.length, results, errors }, null, 2));
process.exit(passed === results.length ? 0 : 1);
