// 省電畫質檢查：node tests/lowgfx.mjs <網址> → shots/v2-lowgfx-*.png
import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://127.0.0.1:47123/'; const J = BASE.includes('?') ? '&' : '?';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = []; const out = {};
for (const [name, q, vp] of [['desktop', 'lowgfx=1', { width: 1280, height: 760 }], ['desktop-hq', 'lowgfx=0', { width: 1280, height: 760 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE + J + 'test=1&' + q);
  await p.waitForFunction(() => window.__pdReady, null, { timeout: 120000 });
  await p.click('#btnStart'); await p.waitForFunction(() => window.__pdStarted, null, { timeout: 120000 });
  await p.evaluate(() => __pd.api.goFloor(7)); await p.waitForFunction(() => __pd.F.n === 7 && !__pd.transit, null, { timeout: 120000 });
  await p.waitForTimeout(4000);
  out[name] = await p.evaluate(() => ({ lowgfx: __pd.lowgfx, pixelRatio: __pd.pixelRatio, fps: __pd.perf.fps }));
  await p.screenshot({ path: `/workspace/pet-dungeon/shots/v2-lowgfx-${name}.png` });
  await p.close();
}
console.log(JSON.stringify(out), 'errors', errs);
await b.close();
