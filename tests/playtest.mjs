// 自然玩 N 秒（不用測試捷徑）：一直走向最近的怪，捕捉鈕亮了就按 E
import { chromium } from 'playwright';
const URL_ = (process.argv[2] || 'http://127.0.0.1:47123/') + '?test=1';
const SECS = +(process.argv[3] || 90);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(URL_); await p.waitForFunction(() => window.__pdReady);
await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => window.__pdReady);
await p.click('#btnStart');
const t0 = Date.now(); let held = [];
while (Date.now() - t0 < SECS * 1000) {
  const st = await p.evaluate(() => {
    const h = __pd.hero.obj.position; let best = null, bd = 1e9;
    for (const l of __pd.loot) { const d = Math.hypot(l.x - h.x, l.z - h.z); if (d < bd) { bd = d; best = [l.x, l.z]; } }
    if (!best || bd > 6) for (const m of __pd.monsters) { const d = Math.hypot(m.obj.position.x - h.x, m.obj.position.z - h.z); if (d < bd) { bd = d; best = [m.obj.position.x, m.obj.position.z]; } }
    return { h: [h.x, h.z], best, bd, ready: document.getElementById('btnCapture').classList.contains('ready'), cd: document.getElementById('btnSkill').classList.contains('cooling'), inv: __pd.save.inventory.length };
  });
  if (st.ready) await p.keyboard.press('e');
  if (!st.cd && st.bd < 3) await p.keyboard.press('q');
  if (st.inv >= 3) { await p.keyboard.press('i'); await p.click('#btnAutoEquip'); await p.keyboard.press('Escape'); }
  const keys = [];
  if (st.best && st.bd > 1.5) { const dx = st.best[0] - st.h[0], dz = st.best[1] - st.h[1]; if (dx > 0.4) keys.push('d'); if (dx < -0.4) keys.push('a'); if (dz > 0.4) keys.push('s'); if (dz < -0.4) keys.push('w'); }
  for (const k of held) if (!keys.includes(k)) await p.keyboard.up(k);
  for (const k of keys) if (!held.includes(k)) await p.keyboard.down(k);
  held = keys;
  await new Promise((r) => setTimeout(r, 200));
}
const r = await p.evaluate(() => ({ gameSecs: +__pd.now.toFixed(1), level: __pd.save.player.level, kills: __pd.runtime.kills, deaths: __pd.runtime.deaths, captureAttempts: __pd.runtime.captureAttempts, pets: __pd.save.pets.map((x) => x.name + ' Lv' + x.level), equipped: Object.values(__pd.save.equipped).filter(Boolean).map((i) => i.name + '(' + ['白', '藍', '紫', '金'][i.rarity] + ')'), inv: __pd.save.inventory.length, balls: __pd.save.balls, petDamage: __pd.runtime.petDamage, heroDamage: __pd.runtime.heroDamage }));
await p.screenshot({ path: '/workspace/pet-dungeon/shots/playtest-end.png' });
console.log(JSON.stringify(r, null, 1), 'errors:', errs);
await b.close();
