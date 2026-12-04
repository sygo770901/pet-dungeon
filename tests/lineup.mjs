// 產生 lineup 截圖：node tests/lineup.mjs <網址> <前綴>
import { chromium } from 'playwright';
const BASE = process.argv[2] || 'http://127.0.0.1:47123/'; const PRE = process.argv[3] || '/workspace/pet-dungeon/shots/v2-lineup-';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const shots = [['monsters', 'mode=monsters'], ['bosses', 'mode=bosses'], ['pets-1', 'mode=pets&page=0'], ['pets-2', 'mode=pets&page=1'], ['pets-3', 'mode=pets&page=2'], ['gear-sets', 'mode=sets'], ...['weapon', 'helmet', 'armor', 'cape', 'boots', 'shield'].map((s) => ['gear-' + s, 'mode=gear&slot=' + s])];
for (const [name, qs] of (process.argv[4] ? shots.filter((s) => s[0].startsWith(process.argv[4])) : shots)) {
  await p.goto(BASE + 'lineup.html?' + qs);
  await p.waitForFunction(() => window.__lineupReady, null, { timeout: 120000 });
  const info = await p.evaluate(() => window.__lineupReady);
  await p.screenshot({ path: PRE + name + '.png' });
  console.log(name, JSON.stringify(info));
}
console.log('errors', errs);
await b.close();
