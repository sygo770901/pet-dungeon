// 寵物地城 v1 端對端測試：node tests/e2e.mjs <網址> <輸出標籤>
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.argv[2] || 'http://127.0.0.1:47123/';
const TAG = process.argv[3] || 'local';
const URL_ = BASE + (BASE.includes('?') ? '&' : '?') + 'test=1';
const SHOTS = '/workspace/pet-dungeon/shots/';
fs.mkdirSync(SHOTS, { recursive: true });
const results = []; const errors = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + ' ' + JSON.stringify(detail ?? '')); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' console.error: ' + m.text()); });
  page.on('pageerror', (e) => errors.push(label + ' pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push(label + ' requestfailed: ' + r.url()));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (page, fn, arg) => page.evaluate(fn, arg);
async function waitFor(page, fn, arg, timeout = 30000) { try { await page.waitForFunction(fn, arg, { timeout, polling: 100 }); return true; } catch { return false; } }
async function walkTo(page, x, z, tol = 0.7, timeout = 15000) {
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
async function heroClip(page, w = 300, h = 330) {
  const s = await ev(page, () => __pd.api.heroScreen());
  return { x: Math.max(0, s.x - w / 2), y: Math.max(0, s.y - h * 0.55), width: w, height: h };
}

// ============ 電腦版 ============
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); watch(page, 'desktop');
await page.goto(URL_);
await waitFor(page, () => window.__pdReady, null, 90000);
await ev(page, () => localStorage.clear());
await page.reload();
const t0 = Date.now();
const loaded = await waitFor(page, () => window.__pdReady, null, 90000);
check('載入完成', loaded, { ms: Date.now() - t0, assetsMsg: await page.textContent('#loadMsg') });
await page.screenshot({ path: SHOTS + `${TAG}-01-start.png` });
await page.click('#btnStart');
await waitFor(page, () => __pd.started && __pd.hero);
await ev(page, () => { __pd.api.clearMonsters(); __pd.api.freezeSpawns(); __pd.api.teleport(0, 4); });
await sleep(800);

// 1. 移動
let p0 = await ev(page, () => __pd.hero.obj.position.toArray());
await page.keyboard.down('d'); await sleep(900); await page.keyboard.up('d');
let p1 = await ev(page, () => __pd.hero.obj.position.toArray());
await page.keyboard.down('ArrowUp'); await sleep(900); await page.keyboard.up('ArrowUp');
let p2 = await ev(page, () => __pd.hero.obj.position.toArray());
check('主角移動（D 往右、↑ 往上）', p1[0] - p0[0] > 1 && p1[2] - p2[2] > 1, { dx: +(p1[0] - p0[0]).toFixed(2), dzUp: +(p1[2] - p2[2]).toFixed(2) });

// 主角外觀「穿裝前」
await ev(page, () => { __pd.api.teleport(0, 2); __pd.api.freezeHeroAnim(true); __pd.api.faceHero(0.6); });
await sleep(900);
await page.screenshot({ path: SHOTS + `${TAG}-hero-before-front.png`, clip: await heroClip(page) });
await ev(page, () => __pd.api.faceHero(Math.PI * 0.8)); await sleep(400);
await page.screenshot({ path: SHOTS + `${TAG}-hero-before-back.png`, clip: await heroClip(page) });
const sigBefore = await ev(page, () => __pd.appearance());
await ev(page, () => __pd.api.freezeHeroAnim(false));

// 2. 自動攻擊打死怪
const hp0 = await ev(page, () => { const h = __pd.hero.obj.position; __pd.api.spawn('slime', h.x + 1.8, h.z, 1); return __pd.runtime.kills; });
const sawDizzy = await waitFor(page, () => __pd.monsters.some((m) => m.now !== 0 && __pd.now < m.dizzyUntil), null, 20000);
await page.screenshot({ path: SHOTS + `${TAG}-02-gameplay.png` });
const killed = await waitFor(page, (k) => __pd.runtime.kills > k, hp0, 40000);
check('自動攻擊打倒怪物（中間會先頭暈）', killed, { kills: await ev(page, () => __pd.runtime.kills), heroDamage: await ev(page, () => __pd.runtime.heroDamage), sawDizzy });

// 3. 掉寶並撿起
const lootInfo = await ev(page, () => __pd.loot.map((l) => ({ kind: l.kind, x: l.x, z: l.z, name: l.item?.name })));
const inv0 = await ev(page, () => __pd.save.inventory.length);
const balls0 = await ev(page, () => __pd.save.balls);
for (const l of lootInfo) await walkTo(page, l.x, l.z, 0.6);
await sleep(500);
const inv1 = await ev(page, () => __pd.save.inventory.length);
check('怪物掉寶，走過去撿起來', lootInfo.some((l) => l.kind === 'item') && inv1 > inv0, { drops: lootInfo.map((l) => l.kind + (l.name ? ':' + l.name : '')), invBefore: inv0, invAfter: inv1, balls: [balls0, await ev(page, () => __pd.save.balls)], lootLeft: await ev(page, () => __pd.loot.length) });

// 4. 六個部位都能換外觀（用背包介面點選裝備）
await ev(page, () => { __pd.api.clearMonsters(); __pd.api.teleport(0, 2); for (const s of ['weapon', 'helmet', 'armor', 'cape', 'boots', 'shield']) { const it = __pd.save.equipped[s]; } });
const plan = [['weapon', 3, 3], ['helmet', 2, 1], ['armor', 3, 2], ['cape', 2, 1], ['boots', 1, 1], ['shield', 3, 3]];
await ev(page, () => { __pd.api.freezeHeroAnim(true); __pd.api.faceHero(Math.PI * 0.8); });
await sleep(600);
await ev(page, () => __pd.api.heroDiff());
const noiseSeq = [];
for (let i = 0; i < 4; i++) { await sleep(400); noiseSeq.push((await ev(page, () => __pd.api.heroDiff())).changedPct); }
console.log('noise sequence', noiseSeq);
const noise = { changedPct: noiseSeq[noiseSeq.length - 1] };
for (const [slot, rarity, variant] of plan) {
  // 先脫掉這個部位，確保比較的是「沒穿 → 穿上」
  const id = await ev(page, ([s, r, v]) => { const cur = __pd.save.equipped[s]; if (cur) { __pd.save.equipped[s] = null; __pd.save.inventory.push(cur); } return __pd.api.giveItem(s, r, v); }, [slot, rarity, variant]);
  await ev(page, () => { __pd.api.equip('__none__'); });
  const sig0 = await ev(page, () => __pd.appearance());
  await ev(page, () => __pd.api.faceHero(Math.PI * 0.8)); await sleep(150);
  await ev(page, () => { __pd._b1 = __pd.api.heroDiff(); __pd.api._prevBack = __pd.api._prev; __pd.api.faceHero(0.6); });
  await sleep(150);
  await ev(page, () => { __pd.api.heroDiff(); __pd.api._prevFront = __pd.api._prev; });
  if (await page.isHidden('#invPanel')) await page.keyboard.press('i');
  await page.click(`#invGrid .cell[data-id="${id}"]`);
  await page.click('#dEquip');
  await sleep(400);
  await page.keyboard.press('Escape');
  await sleep(250);
  const sig1 = await ev(page, () => __pd.appearance());
  // 正面、背面各比一次，取變化比較大的（披風從背面才看得清楚，鞋子從正面）
  const diff = await ev(page, async () => {
    const A = __pd.api; A.faceHero(0.6); A._prev = A._prevFront; const f = A.heroDiff();
    A.faceHero(Math.PI * 0.8); A._prev = A._prevBack; const b = A.heroDiff();
    return { front: f.changedPct, back: b.changedPct, changedPct: Math.max(f.changedPct, b.changedPct) };
  });
  const equipped = await ev(page, (s) => __pd.save.equipped[s]?.id, slot);
  check(`裝備「${slot}」外觀改變`, equipped === id && JSON.stringify(sig0) !== JSON.stringify(sig1) && diff.changedPct > Math.max(0.8, noise.changedPct * 3), { before: sig0[slot], after: sig1[slot], pixelChangedPct: diff, noisePct: noise.changedPct });
}
await page.screenshot({ path: SHOTS + `${TAG}-hero-after-back.png`, clip: await heroClip(page) });
await ev(page, () => __pd.api.faceHero(0.6)); await sleep(400);
await page.screenshot({ path: SHOTS + `${TAG}-hero-after-front.png`, clip: await heroClip(page) });
await page.keyboard.press('i'); await sleep(300);
await page.click('#equipSlots .slot[data-slot="weapon"]'); await sleep(200);
await page.screenshot({ path: SHOTS + `${TAG}-03-equip-panel.png` });
await page.keyboard.press('Escape');
await ev(page, () => __pd.api.freezeHeroAnim(false));
const sigAfter = await ev(page, () => __pd.appearance());
check('全身 6 件：穿裝前後外觀不同', ['weapon', 'helmet', 'armor', 'cape', 'boots', 'shield'].every((s) => sigBefore[s] !== sigAfter[s]), { before: sigBefore, after: sigAfter });

// 5. 抓寵物（打到頭暈 → 按 E）
async function catchOne(type, luck) {
  await ev(page, ([t, l]) => { __pd.api.setCaptureLuck(l); const h = __pd.hero.obj.position; return __pd.api.spawn(t, h.x + 1.8, h.z - 0.5, 1); }, [type, luck]);
  const dz = await waitFor(page, () => __pd.monsters.some((m) => __pd.now < m.dizzyUntil), null, 25000);
  const beforePets = await ev(page, () => __pd.save.pets.length);
  const beforeBalls = await ev(page, () => __pd.save.balls);
  const hpFrac = await ev(page, () => { const m = __pd.monsters.find((m) => __pd.now < m.dizzyUntil); return m ? +(m.hp / m.maxHp).toFixed(2) : null; });
  await page.keyboard.press('e');
  await sleep(300);
  await waitFor(page, () => !__pd.projectiles.some((x) => x.kind === 'jar'), null, 15000);
  await sleep(300);
  return { dizzy: dz, hpFrac, beforePets, afterPets: await ev(page, () => __pd.save.pets.length), ballsUsed: beforeBalls - (await ev(page, () => __pd.save.balls)) };
}
await ev(page, () => { __pd.save.balls = 10; });
const fail = await catchOne('slime', 0);
check('捕捉失敗時怪物會掙脫（成功率設 0）', fail.dizzy && fail.afterPets === fail.beforePets && fail.ballsUsed === 1, fail);
await ev(page, () => __pd.api.clearMonsters());
const c1 = await catchOne('minion', 1);
await ev(page, () => __pd.api.clearMonsters());
const c2 = await catchOne('mage', 1);
check('低血量怪物抓成寵物（2 隻）', c1.afterPets === c1.beforePets + 1 && c2.afterPets === c2.beforePets + 1, { c1, c2, chanceFormula: await ev(page, async () => { const m = await import('./src/data.js?v=1'); return { at25pct: m.captureChance(0.25), at12pct: +m.captureChance(0.12).toFixed(2), at1pct: +m.captureChance(0.01).toFixed(2) }; }) });
const active = await ev(page, () => ({ active: __pd.save.activePets.length, ents: __pd.petEnts.length }));
check('2 隻寵物自動出戰', active.active === 2 && active.ents === 2, active);

// 6. 寵物跟隨＋造成傷害
await ev(page, () => { __pd.api.setCaptureLuck(null); __pd.api.clearMonsters(); });
await walkTo(page, -6, 0, 0.8);
await sleep(2500);
const follow = await ev(page, () => { const h = __pd.hero.obj.position; return __pd.petEnts.map((pe) => +Math.hypot(pe.obj.position.x - h.x, pe.obj.position.z - h.z).toFixed(2)); });
check('寵物跟著主角走', follow.length === 2 && follow.every((d) => d < 4), { distances: follow });
const pd0 = await ev(page, () => __pd.runtime.petDamage);
await ev(page, () => { const h = __pd.hero.obj.position; __pd.api.spawn('minion', h.x, h.z - 5.5, 3); __pd.api.spawn('slime', h.x + 3, h.z - 5, 3); });
await sleep(2500);
await page.screenshot({ path: SHOTS + `${TAG}-04-pets-fighting.png` });
const petHit = await waitFor(page, (d) => __pd.runtime.petDamage > d + 10, pd0, 25000);
check('寵物會打怪（造成傷害）', petHit, { petDamage: await ev(page, () => __pd.runtime.petDamage) });
await ev(page, () => __pd.api.clearMonsters());
// 寵物面板：取消一隻再帶回
await page.keyboard.press('p'); await sleep(300);
await page.click('#petList [data-pet]'); await sleep(200);
const afterOff = await ev(page, () => __pd.save.activePets.length);
await page.click('#petList [data-pet]:not(.on)'); await sleep(200);
const afterOn = await ev(page, () => __pd.save.activePets.length);
await page.screenshot({ path: SHOTS + `${TAG}-05-pet-panel.png` });
await page.keyboard.press('Escape');
check('寵物面板可以換出戰', afterOff === 1 && afterOn === 2, { afterOff, afterOn });

// 7. 技能冷卻
const s0 = await ev(page, () => __pd.runtime.skillUses);
await page.keyboard.press('q'); await sleep(150);
const cooling = await page.evaluate(() => document.getElementById('btnSkill').classList.contains('cooling'));
const cdText = await page.textContent('#skillCd');
await page.keyboard.press('q'); await sleep(150);
const s1 = await ev(page, () => __pd.runtime.skillUses);
const ready = await waitFor(page, () => !document.getElementById('btnSkill').classList.contains('cooling'), null, 15000);
await page.keyboard.press('q'); await sleep(150);
const s2 = await ev(page, () => __pd.runtime.skillUses);
check('技能 Q 有冷卻（冷卻中再按沒用，冷卻完可再用）', s1 - s0 === 1 && cooling && ready && s2 - s0 === 2, { uses: [s0, s1, s2], cdText });

// 8. 存檔／讀檔
await sleep(300);
await ev(page, () => { /* 立刻存 */ window.dispatchEvent(new Event('beforeunload')); });
const snap = await ev(page, () => ({ lvl: __pd.save.player.level, eq: Object.values(__pd.save.equipped).filter(Boolean).map((i) => i.id), pets: __pd.save.pets.map((p) => p.id), active: __pd.save.activePets, inv: __pd.save.inventory.length, sig: JSON.stringify(__pd.appearance()) }));
await sleep(4500); // 自動存檔每 4 秒
const stored = await ev(page, () => JSON.parse(localStorage.getItem('petDungeon.save.v1')));
await page.reload();
await waitFor(page, () => window.__pdReady, null, 90000);
const btnText = await page.textContent('#btnStart');
await page.click('#btnStart');
await waitFor(page, () => __pd.started);
await sleep(500);
const snap2 = await ev(page, () => ({ lvl: __pd.save.player.level, eq: Object.values(__pd.save.equipped).filter(Boolean).map((i) => i.id), pets: __pd.save.pets.map((p) => p.id), active: __pd.save.activePets, inv: __pd.save.inventory.length, sig: JSON.stringify(__pd.appearance()), petEnts: __pd.petEnts.length }));
check('重新整理後讀回存檔（裝備、寵物、外觀）', !!stored && btnText.includes('繼續') && JSON.stringify(snap.eq) === JSON.stringify(snap2.eq) && JSON.stringify(snap.pets) === JSON.stringify(snap2.pets) && snap.sig === snap2.sig && snap2.petEnts === 2, { btnText, before: { ...snap, sig: undefined }, after: { ...snap2, sig: undefined }, sameLook: snap.sig === snap2.sig });
await sleep(1500);
await page.screenshot({ path: SHOTS + `${TAG}-06-after-reload.png` });
// 重置樓層按鈕
await page.click('#btnReset'); await sleep(500);
check('重置樓層會補滿怪物', (await ev(page, () => __pd.monsters.length)) >= 8, { monsters: await ev(page, () => __pd.monsters.length) });
await ctx.close();

// ============ 手機 390x844 ============
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
const mp = await mctx.newPage(); watch(mp, 'phone');
await mp.goto(URL_);
await waitFor(mp, () => window.__pdReady, null, 90000);
await mp.screenshot({ path: SHOTS + `${TAG}-07-phone-start.png` });
const startFits = await mp.evaluate(() => { const r = document.getElementById('btnStart').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; });
await mp.tap('#btnStart');
await waitFor(mp, () => __pd.started);
await ev(mp, () => { __pd.api.clearMonsters(); __pd.api.freezeSpawns(); __pd.api.teleport(0, 4); });
await sleep(600);
const touchUi = await mp.evaluate(() => {
  const vis = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; };
  return { touchClass: document.body.classList.contains('touch'), joy: vis('joyBase'), skill: vis('btnSkill'), cap: vis('btnCapture'), inv: vis('btnInv'), noHScroll: document.documentElement.scrollWidth <= innerWidth };
});
// 搖桿：真的用觸控拖曳
const cdp = await mctx.newCDPSession(mp);
const jb = await mp.evaluate(() => { const r = document.getElementById('joyBase').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const mp0 = await ev(mp, () => __pd.hero.obj.position.toArray());
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jb.x, y: jb.y, id: 1 }] });
for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: jb.x + i * 10, y: jb.y - i * 8, id: 1 }] }); await sleep(40); }
await sleep(1200);
await mp.screenshot({ path: SHOTS + `${TAG}-08-phone-joystick.png` });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const mp1 = await ev(mp, () => __pd.hero.obj.position.toArray());
const sk0 = await ev(mp, () => __pd.runtime.skillUses);
await mp.tap('#btnSkill'); await sleep(300);
const sk1 = await ev(mp, () => __pd.runtime.skillUses);
await mp.tap('#btnCapture'); await sleep(300);
const capToast = await mp.textContent('#toast');
check('手機 390x844：觸控搖桿、技能鈕、捕捉鈕', touchUi.touchClass && touchUi.joy && touchUi.skill && touchUi.cap && touchUi.noHScroll && startFits && mp1[0] - mp0[0] > 1 && mp0[2] - mp1[2] > 0.8 && sk1 === sk0 + 1 && capToast.includes('頭暈'), { touchUi, startFits, moved: [+(mp1[0] - mp0[0]).toFixed(2), +(mp0[2] - mp1[2]).toFixed(2)], skill: [sk0, sk1], capToast });
await ev(mp, () => { const h = __pd.hero.obj.position; __pd.api.spawn('slime', h.x + 2.5, h.z - 2, 1); __pd.api.spawn('minion', h.x - 2.5, h.z - 2.5, 1); });
await sleep(1800);
await mp.screenshot({ path: SHOTS + `${TAG}-09-phone-gameplay.png` });
await mp.tap('#btnInv'); await sleep(400);
const panelFits = await mp.evaluate(() => { const r = document.getElementById('invPanel').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; });
await mp.screenshot({ path: SHOTS + `${TAG}-10-phone-inventory.png` });
check('手機背包面板在畫面內', panelFits, {});
await mctx.close();
await browser.close();

check('全程沒有錯誤訊息（console error / 頁面錯誤 / 載入失敗）', errors.length === 0, errors.slice(0, 10));
const passed = results.filter((r) => r.ok).length;
console.log(`\n${TAG}: ${passed}/${results.length} 通過`);
fs.writeFileSync(`/workspace/pet-dungeon/tests/results-${TAG}.json`, JSON.stringify({ when: new Date().toString(), url: URL_, passed, total: results.length, results, errors }, null, 2));
process.exit(passed === results.length ? 0 : 1);
