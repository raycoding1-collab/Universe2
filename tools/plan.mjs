// Measures how long frames take along the film and writes tools/costs.json, which
// tools/render.mjs uses to give every parallel job the same amount of work.
//   node tools/plan.mjs
import fs from 'node:fs';
import path from 'node:path';
import { open, root } from './browser.mjs';
const w = 3840, h = 1608, STEP = 4, TABS = 1;
const times = []; for (let t = 1; t < 360; t += STEP) times.push(t);
const cost = {};
await Promise.all(Array.from({ length: TABS }, async (_, k) => {
  const mine = times.slice(Math.floor(k * times.length / TABS), Math.floor((k + 1) * times.length / TABS)), { browser, page } = await open(w, h);
  await page.evaluate(async ([w, h, a, b]) => { U.volScale = .5; await window.UNIVERSE_OFFLINE(w, h, window.UNIVERSE_TIMELINE.filter(s => s.at < b + 4 && s.end + 4 > a).map(s => s.id)); }, [w, h, mine[0], mine.at(-1)]);
  for (const t of mine) cost[t] = await page.evaluate(([t, w, h]) => {
    const px = new Uint8Array(4), go = (t, n) => { const a = performance.now(); window.UNIVERSE_DRAW(t, w, h, n); U.gl.readPixels(0, 0, 1, 1, U.gl.RGBA, U.gl.UNSIGNED_BYTE, px); return performance.now() - a; };
    const n = window.UNIVERSE_SAMPLES(t, 1 / 24, 3840, 1608); go(t, 2); return [n, Math.min(go(t, n), go(t + .04, n))];
  }, [t, w, h]);
  await browser.close();
}));
const list = times.map(t => [t, +(cost[t][1] / 1000).toFixed(2), cost[t][0]]);
fs.writeFileSync(path.join(root, 'tools/costs.json'), JSON.stringify({ about: 'second of the film, seconds to draw one 3840x1608 frame there on four cores, moments averaged', list }).replace(/\],\[/g, '],\n['));
console.log(list.map(x => x.join(':')).join('  ')); console.log('total frame-seconds at 24 fps:', Math.round(list.reduce((a, x) => a + x[1], 0) * STEP * 24));
