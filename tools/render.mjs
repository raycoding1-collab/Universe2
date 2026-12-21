// Renders the film to a video file, frame by frame, with captions and score.
//   node tools/render.mjs out.mp4 [WxH] [fps]
// env: WORKERS (default 3), VOL (scale of the volumetric layers, default .75), FROM, TO (seconds), WORK (folder for the pieces)
// Work is cut into pieces that are kept until the end, so an interrupted render carries on where it stopped.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { open, root } from './browser.mjs';
const [out = 'film.mp4', size = '1280x720', rate = '24'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), fps = Number(rate);
const from = Number(process.env.FROM || 0), to = Number(process.env.TO || 360), vol = Number(process.env.VOL || .75), LEN = 6;
const work = process.env.WORK || out + '.parts'; fs.mkdirSync(work, { recursive: true });
const pieces = []; for (let a = from; a < to; a += LEN) pieces.push({ a, b: Math.min(to, a + LEN), file: path.join(work, `${String(a).padStart(4, '0')}.mp4`) });
const queue = pieces.filter(p => !fs.existsSync(p.file)), began = Date.now(); let made = 0;

const setup = async ([w, h, vol]) => {
  U.volScale = vol; await window.UNIVERSE_OFFLINE(w, h, []);
  document.querySelectorAll('#cover, #controls, #caption').forEach(e => e.remove());
  await Promise.all(['300 100px Jost', '400 30px Jost', '500 20px Jost'].map(f => document.fonts.load(f)));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = h / 720, M = 54 * k;
  const wrap = (text, max) => { const L = []; let l = ''; for (const x of text.split(' ')) { if (l && g.measureText(l + ' ' + x).width > max) { L.push(l); l = x; } else l = l ? l + ' ' + x : x; } return [...L, l]; };
  const words = (text, x, y, color, a) => { g.globalAlpha = a; g.fillStyle = color; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 14 * k; g.shadowOffsetY = k; g.fillText(text, x, y); g.fillText(text, x, y); g.shadowBlur = 0; g.shadowOffsetY = 0; g.globalAlpha = 1; };
  window.SHOOT = (t, dt, fresh) => {
    U.frame = Math.round(t / dt); U.render(t, w, h, { hist: fresh ? 0 : .22, cut: fresh });
    g.drawImage(U.gl.canvas, 0, 0);
    const c1 = window.UNIVERSE_CAPTION(t);
    if (c1) {
      g.font = `400 ${27 * k}px Jost`; const L = wrap(c1.line, 800 * k), base = h - 58 * k - (L.length - 1) * 36 * k;
      const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [p, a] of [[0, .5], [.3, .42], [.55, .26], [.78, .09], [1, 0]]) s.addColorStop(p, `rgba(6,5,10,${a * c1.a})`);
      g.save(); g.translate(M + 400 * k, base + 8 * k); g.scale(660 * k, 175 * k); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore();
      L.forEach((l, i) => words(l, M, base + i * 36 * k, '#fff', c1.a));
      if (c1.place) { g.font = `500 ${20 * k}px Jost`; words(c1.place, M, base - 34 * k, '#ffd9b3', c1.a); }
    }
    const title = Math.min(U.ss(.8, 2, t), U.ss(4.3, 3.5, t));
    if (title > 0) { g.font = `300 ${118 * k}px Jost`; g.letterSpacing = `${-3 * k}px`; words('Point of light', M - 6 * k, h - 150 * k, '#fff3de', title); g.letterSpacing = '0px'; }
    const dark = Math.max(U.ss(.6, 0, t), U.ss(window.UNIVERSE_END - 1.6, window.UNIVERSE_END - .1, t)); if (dark > 0) { g.globalAlpha = dark; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    return c.toDataURL('image/jpeg', .97).slice(23);
  };
};

const worker = async () => {
  let tab = null;
  for (let p; (p = queue.shift());) {
    if (!tab) { tab = await open(w, h); await tab.page.evaluate(setup, [w, h, vol]); }
    // bakes are per shot: do the ones this piece needs, and the shared ones, the first time round
    await tab.page.evaluate(async ([a, b]) => { const need = window.UNIVERSE_TIMELINE.filter(s => s.at < b + 1 && s.end + 4 > a).map(s => s.id); await window.UNIVERSE_BAKE(need); }, [p.a, p.b]);
    const tmp = p.file.replace('.mp4', '.part.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', '-threads', '2', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const a = Math.round(p.a * fps), b = Math.round(p.b * fps);
    for (let i = Math.max(0, a - 3); i < b; i++) {
      const jpg = await tab.page.evaluate(([t, dt, f]) => window.SHOOT(t, dt, f), [i / fps, 1 / fps, i === Math.max(0, a - 3)]);
      if (i >= a && !ff.stdin.write(Buffer.from(jpg, 'base64'))) await once(ff.stdin, 'drain');
    }
    ff.stdin.end(); const [code] = await once(ff, 'close'); if (code) throw new Error('ffmpeg ' + code);
    fs.renameSync(tmp, p.file); made++;
    const left = queue.length, s = (Date.now() - began) / 1000;
    console.log(`${p.a}s done, ${left} pieces waiting, ${Math.round(s)}s elapsed${tab.log.length ? ' ' + tab.log.splice(0).filter(l => !/ERR_/.test(l)).join(' ').slice(0, 300) : ''}`);
  }
  if (tab) await tab.browser.close();
};
await Promise.all(Array.from({ length: Math.min(Number(process.env.WORKERS || 3), queue.length) }, worker));
const list = path.join(work, 'list.txt'); fs.writeFileSync(list, pieces.map(p => `file '${path.resolve(p.file)}'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-ss', String(from), '-t', String(to - from), '-i', path.join(root, 'assets/score.mp3'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', String(to - from), out]);
console.log('wrote', out);
