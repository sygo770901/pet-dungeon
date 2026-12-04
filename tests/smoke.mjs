import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://127.0.0.1:47123/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e.message)); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.type() + ' ' + m.text()));
await p.goto(BASE + '?test=1');
await p.waitForFunction(() => window.__pdReady, null, { timeout: 120000 });
await p.click('#btnStart');
await p.waitForFunction(() => window.__pdStarted, null, { timeout: 120000 });
await p.waitForTimeout(3000);
const info = await p.evaluate(() => ({ F: { n: __pd.F.n, quota: __pd.F.quota, theme: __pd.F.theme.name, pool: __pd.F.pool }, monsters: __pd.monsters.map((m) => m.key + ':' + m.obj.position.x.toFixed(1) + ',' + m.obj.position.z.toFixed(1)), hero: __pd.hero.obj.position.toArray().map((v) => +v.toFixed(1)), fps: __pd.perf.fps, failed: __pd.loadStats.failed }));
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: '/tmp/smoke1.png' });
// 走一走
await p.keyboard.down('d'); await p.waitForTimeout(1500); await p.keyboard.up('d');
await p.screenshot({ path: '/tmp/smoke2.png' });
console.log('errors', errs.slice(0, 20));
await b.close();
