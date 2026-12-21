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
  // One frame as a PNG; sub > 1 averages that many moments across the open shutter.
  let sum, n = 0;
  window.UNIVERSE_FRAME = (t, w, h, sub = 1, dt = 1 / 24) => {
    const a = performance.now();
    if (sub <= 1) { U.frame = n++; U.render(t, w, h); }
    else {
      if (!sum || sum.w !== w || sum.h !== h) { U.free(sum); sum = U.target(w, h); }
      U.clear(sum);
      for (let i = 0; i < sub; i++) { U.frame = n++; U.render(t + dt * .5 * (i + .5) / sub, w, h, { sum, k: 1 / sub, last: i === sub - 1 }); }
    }
    U.gl.readPixels(0, 0, 1, 1, U.gl.RGBA, U.gl.UNSIGNED_BYTE, new Uint8Array(4));
    const ms = Math.round(performance.now() - a), e = U.gl.getError();
    return { ms: ms + (e ? ' GLERR ' + e : ''), png: cv.toDataURL('image/png') };
  };
}
