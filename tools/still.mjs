// node tools/still.mjs out.png WxH t1 t2 ...   contact sheet of film frames
import { open } from './browser.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [out, size, ...ts] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const { browser, page, log } = await open(w, h);
try {
  await page.evaluate(async ([w, h, ts, vol]) => { const ids = ts.flatMap(t => { const p = U.plan(Number(t)); return [p.a, p.b].filter(Boolean).map(s => s.id); }); U.volScale = vol; await window.UNIVERSE_OFFLINE(w, h, ids); }, [w, h, ts, Number(process.env.VOL || 1)]);
  const files = [];
  for (const t of ts) {
    const r = await page.evaluate(([t, w, h, n]) => window.UNIVERSE_FRAME(t, w, h, n), [Number(t), w, h, Number(process.env.SUB || 1)]);
    const f = `${out}.${t}.png`; fs.writeFileSync(f, Buffer.from(r.png.split(',')[1], 'base64')); files.push(f); console.log(t, r.ms + 'ms');
  }
  const cols = Number(process.env.COLS || Math.min(2, files.length));
  if (files.length > 1) execFileSync('python3', ['-c', `
import sys
from PIL import Image
c=int(sys.argv[2]);fs=sys.argv[3:];im=[Image.open(f).convert('RGB') for f in fs];w,h=im[0].size;r=-(-len(im)//c)
o=Image.new('RGB',(c*w,r*h))
for i,x in enumerate(im):o.paste(x,(i%c*w,i//c*h))
o.save(sys.argv[1])`, out, String(cols), ...files]); else fs.copyFileSync(files[0], out);
  files.forEach(f => fs.unlinkSync(f));
} finally { if (log.length) console.log(log.slice(0, 12).join('\n').slice(0, 3000)); await browser.close(); }
