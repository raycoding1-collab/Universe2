// Frame-by-frame access for tools/ (open index.html?offline). The page itself does not use it.
{
  const cv = document.getElementById('view'), baked = new Set();
  // Bake what the named shots need, plus the shared volumes. Safe to call again with other shots.
  window.UNIVERSE_BAKE = async ids => {
    if (ids.includes('web') || ids.includes('all')) await U.loadWeb();
    for (const b of U.bakes) if (!baked.has(b) && (!b.id || ids.includes(b.id))) { baked.add(b); for (const _ of b.fn()); }
  };
  window.UNIVERSE_OFFLINE = async (w, h, ids) => {
    cv.width = w; cv.height = h; cv.style.cssText = `width:${w}px;height:${h}px;position:static`;
    if (!U.gl) { U.offline = true; if (!U.start(cv)) throw new Error('no webgl2'); await U.loadMaps(); }
    await window.UNIVERSE_BAKE(ids);
  };
  // How far the picture slides, in pixels, between t and t + dt: a dry run of the cameras alone.
  const cams = t => {
    const keep = [U.pass, U.points, U.strips, U.tmp, U.clear, U.cam], list = [], P = U.plan(t);
    U.pass = U.points = U.strips = U.clear = () => {}; U.tmp = (n, w, h) => ({ w, h });
    U.cam = (c, l) => { const r = keep[5](c, l); list.push({ m: r.uCam, F: r.uF, d: U.V.len(U.V.sub(c.ro, c.ta)) }); return r; };
    try { for (const [s, at] of [[P.a, P.sa], [P.b, P.sb]]) if (s) U.scenes[s.id].draw({ w: 100, h: 100 }, at, { dur: s.dur, t }); } finally { [U.pass, U.points, U.strips, U.tmp, U.clear, U.cam] = keep; }
    return list;
  };
  window.UNIVERSE_SLIDE = (t, dt, w, h) => {
    const A = cams(t), B = cams(t + dt); if (A.length !== B.length) return 0;
    const turn = (a, b, i) => Math.acos(Math.min(1, U.V.dot(a.slice(i, i + 3), b.slice(i, i + 3)))), M = U.span(w, h);
    return Math.max(0, ...A.map((a, i) => { const b = B[i]; return turn(a.m, b.m, 6) * a.F * M / 2 + turn(a.m, b.m, 3) * w / 5 + Math.abs(Math.log(b.F / a.F)) * w / 5 + Math.abs(Math.log((b.d + 1e-6) / (a.d + 1e-6))) * h / 5; }));
  };
  // Moments averaged into one frame. Fast camera moves get more; shots with quick subjects start higher.
  const BASE = { jupiter: 6, saturn: 6, helix: 6, collision: 5, waves: 6 };
  window.UNIVERSE_SAMPLES = (t, dt, w, h) => { const P = U.plan(t); return Math.round(U.clamp(window.UNIVERSE_SLIDE(t, dt, w, h) * .5 / 6, P.a ? 4 : BASE[P.b.id] || 4, 12)); };
  // One finished frame. sub moments are averaged across a half-open shutter, each nudged by part of a
  // pixel and with its own dither, so together they blur motion, smooth edges and refine the volumes.
  const vdc = i => { let r = 0, f = .5; for (; i; i >>= 1, f /= 2) r += f * (i & 1); return r; };
  let sum, n = 0;
  window.UNIVERSE_DRAW = (t, w, h, sub = 1, dt = 1 / 24) => {
    if (sub <= 1) { U.frame = n++; return U.render(t, w, h); }
    if (!sum || sum.w !== w || sum.h !== h) { U.free(sum); sum = U.target(w, h); }
    U.clear(sum); U.step = Math.max(.34, 2 / sub);
    for (let i = 0; i < sub; i++) {
      U.frame = n++; const M = U.span(w, h);
      U.jit = [(((i + .5) / sub) - .5) * 1.7 / M, (vdc(i) + .5 / sub - .5) * 1.7 / M];
      U.render(t + dt * .5 * (i + .5) / sub, w, h, { sum, k: 1 / sub, last: i === sub - 1 });
    }
    U.jit = [0, 0]; U.step = 1;
  };
  window.UNIVERSE_FRAME = (t, w, h, sub) => {
    const a = performance.now(); if (sub === 0) sub = window.UNIVERSE_SAMPLES(t, 1 / 24, w, h);
    window.UNIVERSE_DRAW(t, w, h, sub);
    U.gl.readPixels(0, 0, 1, 1, U.gl.RGBA, U.gl.UNSIGNED_BYTE, new Uint8Array(4));
    const ms = Math.round(performance.now() - a), e = U.gl.getError();
    return { ms: ms + 'ms x' + (sub || 1) + (e ? ' GLERR ' + e : ''), png: cv.toDataURL('image/png') };
  };
}
