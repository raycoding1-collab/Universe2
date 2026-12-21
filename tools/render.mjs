// Renders the film to video, frame by frame, with titles and captions.
//   node tools/render.mjs out.mp4                 the whole film on this machine
//   node tools/render.mjs part-07.mp4 --part 7/20 one of 20 equal shares of the work, picture only
// env: SIZE (3840x1608), FPS (24), VOL (scale of the soft volumetric layers, .5), CRF (18), PRESET (medium), FROM/TO (seconds, instead of --part)
// Every frame depends only on its time, so shares made on different machines join without a seam.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { open, root } from './browser.mjs';
const env = process.env, argv = process.argv.slice(2), out = argv[0] || 'film.mp4', [w, h] = (env.SIZE || '3840x1608').split('x').map(Number);
const fps = Number(env.FPS || 24), vol = Number(env.VOL || .5), END = 360, total = END * fps;

// Cut the film where the measured cost says each share is equal.
const share = (i, n) => {
  const { list } = JSON.parse(fs.readFileSync(path.join(root, 'tools/costs.json'), 'utf8')), OVERHEAD = 1.1;
  const at = f => { const t = f / fps; let k = 0; while (k < list.length - 1 && list[k + 1][0] < t) k++; const a = list[k], b = list[Math.min(k + 1, list.length - 1)], u = b === a ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * u + OVERHEAD; };
  const sum = [0]; for (let f = 0; f < total; f++) sum.push(sum[f] + at(f));
  const cut = k => { const want = sum[total] * k / n; let f = 0; while (f < total && sum[f] < want) f++; return f; };
  return [cut(i), i + 1 === n ? total : cut(i + 1)];
};
const flag = argv.indexOf('--part'); let a = Math.round(Number(env.FROM || 0) * fps), b = Math.round(Number(env.TO || END) * fps), part = false;
if (flag > 0) { const [i, n] = argv[flag + 1].split('/').map(Number); [a, b] = share(i, n); part = true; }
if (argv.includes('--dry')) { console.log(a, b, `${(a / fps).toFixed(1)}s to ${(b / fps).toFixed(1)}s`); process.exit(0); }

const setup = async ([w, h, vol, from, to]) => {
  U.volScale = vol; await window.UNIVERSE_OFFLINE(w, h, window.UNIVERSE_TIMELINE.filter(s => s.at < to + 1 && s.end + 4 > from).map(s => s.id));
  document.querySelectorAll('#cover, #controls, #caption').forEach(e => e.remove());
  await Promise.all(['300 100px Jost', '400 30px Jost', '500 20px Jost'].map(f => document.fonts.load(f)));
  if (!document.fonts.check('300 100px Jost')) throw new Error('the typeface did not load');
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), k = h / 804, M = 96 * k;
  const wrap = (text, max) => { const L = []; let l = ''; for (const x of text.split(' ')) { if (l && g.measureText(l + ' ' + x).width > max) { L.push(l); l = x; } else l = l ? l + ' ' + x : x; } return [...L, l]; };
  const words = (text, x, y, color, a) => { g.globalAlpha = a; g.fillStyle = color; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 14 * k; g.shadowOffsetY = k; g.fillText(text, x, y); g.fillText(text, x, y); g.shadowBlur = 0; g.shadowOffsetY = 0; g.globalAlpha = 1; };
  const { ss } = U;
  window.SHOOT = (f, fps) => {
    const t = f / fps, dt = 1 / fps; window.UNIVERSE_DRAW(t, w, h, window.UNIVERSE_SAMPLES(t, dt, w, h), dt);
    g.drawImage(U.gl.canvas, 0, 0);
    const c1 = window.UNIVERSE_CAPTION(t);
    if (c1) {
      g.font = `400 ${28 * k}px Jost`; const L = wrap(c1.line, 860 * k), base = h - 62 * k - (L.length - 1) * 37 * k;
      const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [p, a] of [[0, .5], [.3, .42], [.55, .26], [.78, .09], [1, 0]]) s.addColorStop(p, `rgba(6,5,10,${a * c1.a})`);
      g.save(); g.translate(M + 400 * k, base + 8 * k); g.scale(700 * k, 175 * k); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore();
      L.forEach((l, i) => words(l, M, base + i * 37 * k, '#fff', c1.a));
      if (c1.place) { g.font = `500 ${20 * k}px Jost`; words(c1.place, M, base - 35 * k, '#ffd9b3', c1.a); }
    }
    const title = Math.min(ss(.9, 2.3, t), ss(4.6, 3.6, t));
    if (title > 0) {
      const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [p, a] of [[0, .62], [.35, .5], [.65, .24], [.85, .07], [1, 0]]) s.addColorStop(p, `rgba(4,4,8,${a * title})`);
      g.save(); g.translate(w / 2, h / 2); g.scale(560 * k, 190 * k); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); g.font = `300 ${112 * k}px Jost`; g.textAlign = 'center'; g.letterSpacing = `${-2 * k}px`; words('Point of light', w / 2, h / 2 + 34 * k, '#fff3de', title); g.letterSpacing = '0px'; g.textAlign = 'left'; }
    const dark = Math.max(ss(.6, 0, t), ss(window.UNIVERSE_END - 1.8, window.UNIVERSE_END - .15, t)); if (dark > 0) { g.globalAlpha = dark; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    const e = U.gl.getError(); if (e) throw new Error('GL error ' + e);
    return c.toDataURL('image/jpeg', 1).slice(23);
  };
};

const began = Date.now(), sec = () => Math.round((Date.now() - began) / 1000), tab = await open(w, h);
await tab.page.evaluate(setup, [w, h, vol, a / fps, b / fps]);
console.log(`frames ${a} to ${b} at ${w}x${h}, ready after ${sec()}s`);
const film = part ? out : out + '.picture.mp4';
// Two pictures come out of the same frames: full size, and half size for easy sharing.
// aq-mode 3 spends bits on the dark skies, where banding would show first.
const colour = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-video_track_timescale', '24000'], half = film.replace(/(\.mp4)$/, '.half$1');
const x264 = crf => ['-c:v', 'libx264', '-preset', env.PRESET || 'medium', '-crf', crf, '-aq-mode', '3', '-x264-params', 'keyint=48:open-gop=0', ...colour], tv = 'in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p';
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-filter_complex', `[0:v]split[a][b];[a]scale=${tv}[big];[b]scale=${w / 2}:${h / 2}:${tv}[small]`,
  '-map', '[big]', ...x264(env.CRF || '18'), '-maxrate', '64M', '-bufsize', '128M', film, '-map', '[small]', ...x264(env.CRF_HALF || '17'), half], { stdio: ['pipe', 'inherit', 'inherit'] });
// The next frame is drawn while the last one is being encoded.
let last = 0;
for (let i = a; i < b; i++) {
  const jpg = await tab.page.evaluate(([f, fps]) => window.SHOOT(f, fps), [i, fps]);
  if (!ff.stdin.write(Buffer.from(jpg, 'base64'))) await once(ff.stdin, 'drain');
  if (Date.now() - last > 30000) { last = Date.now(); const n = i - a + 1; console.log(`${n} of ${b - a} frames, ${sec()}s, ${((Date.now() - began) / n / 1000).toFixed(2)}s each, about ${Math.round((b - i) * (Date.now() - began) / n / 60000)} min left`); }
}
ff.stdin.end(); const [code] = await once(ff, 'close'); if (code) throw new Error('ffmpeg ' + code);
const odd = tab.log.filter(l => !/ERR_/.test(l)); if (odd.length) console.log(odd.slice(0, 5).join('\n').slice(0, 1500));
await tab.browser.close();
if (!part) for (const [from, to] of [[film, out], [half, out.replace(/(\.mp4)?$/, '.half.mp4')]]) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', from, '-ss', String(a / fps), '-t', String((b - a) / fps), '-i', path.join(root, 'assets/score.mp3'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', to]); fs.unlinkSync(from);
}
console.log(`wrote ${out} in ${sec()}s`);
