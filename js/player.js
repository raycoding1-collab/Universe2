// The page: preparation, title, clock, captions and the controls.
if (!/[?&]offline/.test(location.search)) {
  const $ = id => document.getElementById(id), body = document.body, view = $('view'), score = $('score');
  const TL = window.UNIVERSE_TIMELINE, END = window.UNIVERSE_END, { clamp, lerp, ss } = U;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const pause = ms => new Promise(r => setTimeout(r, ms));

  // ---- state ----------------------------------------------------------------
  let mode = 'poster';          // 'poster' | 'film'
  let playing = false, t = 0;   // film time, seconds
  let lead = 0;                 // seconds left of the title fading out before the film shows
  let cover = 0;                // clock of the drifting sunrise behind the title
  let lit = 0;                  // the picture fades up from black
  let canDraw = false, ready = false, cut = true, rest = 0, words = true;
  const look = [0, 0], aim = [0, 0];

  // ---- how much picture this machine can manage -------------------------------
  // Every shot is timed once while preparing; the canvas is then sized per shot, and
  // corrected if frames still arrive late.
  const cost = {};              // GPU milliseconds per million pixels
  let post = 2, trim = 1, late = 0, seen = 0, shot = '';
  const CAP = 2.3e6, FLOOR = 640 * 360, BUDGET = 11;
  const fit = P => {
    const css = view.clientWidth * view.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    const ms = post + (cost[P.b.id] ?? 6) + (P.a ? .6 * (cost[P.a.id] ?? 6) : 0);
    const px = clamp(BUDGET / ms * 1e6 * trim, FLOOR, Math.min(CAP, css * dpr * dpr)), k = Math.sqrt(px / css);
    const w = Math.max(16, Math.round(view.clientWidth * k / 8) * 8), h = Math.max(16, Math.round(view.clientHeight * k / 8) * 8);
    const now = view.width * view.height, aspect = Math.abs(view.width / view.height - view.clientWidth / view.clientHeight) > .02;
    if (aspect || w * h > now * 1.2 || w * h < now * .84) { view.width = w; view.height = h; cut = true; }
  };
  const judge = (ms, id) => {
    if (id !== shot) { if (shot && !late) trim = Math.min(1.6, trim * 1.15); shot = id; late = seen = 0; }
    if (ms > 23) late++;
    if (++seen >= 30) { if (late > 12) trim = Math.max(.12, trim * .74); seen = 0; late = late > 12 ? 1 : 0; }
  };

  // ---- drawing ------------------------------------------------------------------
  let frames = 0, pace = 1 / 60;  // pace: smoothed seconds per frame; slow frames are not blended, or stars would smear
  const draw = (at, fade, moving) => {
    U.frame = ++frames; fit(U.plan(at));
    U.render(at, view.width, view.height, { look, fade, cut, hist: playing || mode === 'poster' ? .36 * ss(.045, .02, pace) : moving ? 0 : .8 });
    cut = false;
  };
  const posterTime = () => 12.5 + 1.95 * Math.cos(cover / 90 * 2 * Math.PI);   // starts exactly where the film ends

  let last = performance.now(), nap = 0;
  const tick = now => {
    requestAnimationFrame(tick);
    const ms = now - last, dt = Math.min(.25, ms / 1000); last = now; pace += (dt - pace) * .2;
    if (!canDraw) return;
    const spring = 1 - Math.exp(-dt * (held ? 14 : 1.7)), before = Math.abs(look[0]) + Math.abs(look[1]);
    for (const i of [0, 1]) { look[i] += (aim[i] - look[i]) * spring; if (!held && Math.abs(look[i]) < 1e-4) look[i] = 0; }
    const moving = held || before > 1e-4;
    lit = Math.min(1, lit + dt / 1.6);
    if (mode === 'poster') {
      if (!ready && now < nap) return;                       // on a slow machine, let the preparation have the time
      if (!ready && ms > 50) nap = now + ms * 8;
      if (!still.matches) cover += dt;
      if (still.matches && !moving && rest > 45) return;
      rest = still.matches && !moving ? rest + 1 : 0;
      draw(posterTime(), ss(0, 1, lit));
      if (ready) judge(ms, 'poster');
      return;
    }
    if (playing) {
      t += dt; rest = 0;
      if (!score.paused && score.readyState > 2 && !score.seeking) {   // the score is the clock whenever it is running
        const off = score.currentTime - t;
        if (Math.abs(off) > .25) t = score.currentTime; else t += off * .06;
      }
      if (t >= END) return finish();
    } else if (!moving && ++rest > 40) return;      // a paused picture settles, then stops using the graphics card
    if (lead > 0) { lead -= dt; draw(posterTime(), ss(0, .8, lead), moving); }
    else draw(t, ss(0, .6, t), moving);
    if (playing) judge(ms, U.plan(t).b.id);
    speak(); paint();
  };

  // ---- captions --------------------------------------------------------------------
  const box = $('caption'), [place, line] = box.children;
  let said = '';
  const speak = () => {
    const c = window.UNIVERSE_CAPTION(t), key = c ? c.from + '' : '';
    if (key && key !== said) { place.textContent = c.place; line.textContent = c.line; }
    if (!key && said) place.textContent = line.textContent = '';
    said = key; box.style.opacity = c && words ? c.a.toFixed(3) : 0;
  };

  // ---- the track: how wide the view is, all the way through ---------------------------
  const track = $('track'), [rest_, done] = track.querySelectorAll('path'), dot = track.querySelector('.dot'), here = track.querySelector('.here'), tip = track.querySelector('.tip');
  const width = at => {         // log10 of the width of the view, in metres
    const P = U.plan(clamp(at, 0, END)), b = P.b, v = lerp(b.scale[0], b.scale[1], P.sb / b.dur);
    if (!P.a) return v;
    return lerp(P.a.scale[1], v, ss(0, 1, P.sb / b.len));
  };
  let W = 1, H = 1;
  const STEP = .5, soft = [];   // the line is eased so that it rolls; the figure beside it is not
  for (let i = 0; i <= END / STEP; i++) { let a = 0, n = 0; for (let k = -12; k <= 12; k++) { const g = Math.exp(-k * k / 40); a += g * width(clamp((i + k) * STEP, 0, END - .01)); n += g; } soft.push(a / n); }
  const y = at => { const x = clamp(at / STEP, 0, soft.length - 1.001), i = Math.floor(x); return H - 7 - (lerp(soft[i], soft[i + 1], x - i) - 6.2) / 22.4 * (H - 14); };
  const shape = () => {
    W = track.clientWidth; H = track.clientHeight; if (!W) return;
    const n = Math.ceil(W / 2); let d = '';
    for (let i = 0; i <= n; i++) d += (i ? 'L' : 'M') + (i / n * W).toFixed(1) + ' ' + y(i / n * END).toFixed(1);
    track.querySelector('svg').setAttribute('viewBox', `0 0 ${W} ${H}`); rest_.setAttribute('d', d); done.setAttribute('d', d);
    slot = -1; paint();
  };
  const LY = 9.4607e15, short = n => n >= 99.5 ? String(Math.round(n / 10) * 10) : n >= 9.95 ? String(Math.round(n)) : n.toFixed(1).replace('.0', '');
  const say = v => {
    let m = 10 ** v, unit = ' km', big = m / 1e3;
    if (m > .08 * LY) { big = m / LY; unit = ' light-years'; if (big < .995) return big.toFixed(1) + ' light-years'; }
    for (const [k, name] of [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million'], [1e3, unit === ' km' ? '' : ' thousand']]) if (big >= k * .995) return (name ? short(big / k) : (Math.round(big / 1e3) * 1e3).toLocaleString('en')) + name + unit;
    return Math.round(big / 100) * 100 >= 100 && unit === ' km' ? Math.round(big / 100) * 100 + unit : short(big) + unit;
  };
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let slot = -1;
  const paint = () => {
    const x = t / END * W;
    dot.style.transform = `translate(${x.toFixed(1)}px,${y(t).toFixed(1)}px)`; done.style.clipPath = `inset(-20px ${(W - x).toFixed(1)}px -20px -20px)`;
    const k = Math.floor(t * 7); if (k === slot) return; slot = k;
    $('width').textContent = say(width(t));
    track.setAttribute('aria-valuenow', Math.round(t)); track.setAttribute('aria-valuetext', `${U.plan(t).b.name}, ${clock(t)} of ${clock(END)}`);
  };

  // ---- transport ---------------------------------------------------------------------
  const sync = () => { try { score.currentTime = Math.min(t, END - .05); } catch { /* not loaded yet: it catches up when it plays */ } };
  const sing = () => { const p = score.play(); if (p) p.catch(() => {}); };
  const setPlaying = on => {
    playing = on; rest = 0; body.classList.toggle('playing', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    if (on) { sync(); sing(); } else score.pause();
    wake();
  };
  const seek = to => { t = clamp(to, 0, END - .05); cut = true; rest = 0; lead = 0; slot = -1; sync(); speak(); paint(); wake(); };
  const setSound = on => { score.muted = !on; $('sound').setAttribute('aria-pressed', on); };
  const begin = sound => {
    mode = 'film'; t = 0; lead = still.matches ? 0 : .8; cut = true; body.classList.remove('poster'); setSound(sound); setPlaying(true); shape(); $('play').focus({ preventScroll: true });
  };
  const finish = () => {
    score.pause(); playing = false; mode = 'poster'; cover = 0; t = 0; said = ''; place.textContent = line.textContent = '';
    body.classList.remove('playing', 'idle'); body.classList.add('poster');
    $('begin').querySelector('.label').textContent = 'Watch again'; $('silent').hidden = true; $('begin').focus({ preventScroll: true });
  };
  score.addEventListener('playing', () => { if (Math.abs(score.currentTime - t) > .25) sync(); });
  $('begin').onclick = () => begin($('silent').hidden ? !score.muted : true);
  $('silent').onclick = () => begin(false);
  $('play').onclick = () => setPlaying(!playing);
  $('sound').onclick = () => setSound(score.muted);
  $('words').onclick = () => { words = !words; $('words').setAttribute('aria-pressed', words); speak(); };
  const full = $('full'), root = document.documentElement; full.hidden = !document.fullscreenEnabled;
  full.onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); if (p) p.catch(() => { full.hidden = true; }); };
  $('about').onclick = () => { $('notes').showModal(); $('notes-title').focus(); $('notes').scrollTop = 0; };
  $('notes').onclick = e => { if (e.target === $('notes')) $('notes').close(); };

  addEventListener('keydown', e => {
    if (mode !== 'film' || e.metaKey || e.ctrlKey || e.altKey) return;
    const on = e.target.closest && e.target.closest('button'), k = e.key;
    if ((k === ' ' || k === 'Enter') && on) return;
    const shotAt = d => { const i = TL.findIndex(s => s === U.plan(t).b); return TL[clamp(i + d, 0, TL.length - 1)].at + .01; };
    const go = { ' ': () => setPlaying(!playing), k: () => setPlaying(!playing), ArrowRight: () => seek(t + 5), ArrowLeft: () => seek(t - 5), PageDown: () => seek(shotAt(1)), PageUp: () => seek(shotAt(t - U.plan(t).b.at > 3 ? 0 : -1)), Home: () => seek(0), m: () => $('sound').click(), c: () => $('words').click(), f: () => full.click() }[k.length > 1 ? k : k.toLowerCase()];
    if (go) { e.preventDefault(); go(); wake(); }
  });

  const at = e => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width) * END; };
  const hover = e => {
    const s = at(e), x = s / END * W, p = U.plan(s).b; track.classList.add('over');
    here.style.transform = `translate(${x}px,${y(s)}px)`; tip.textContent = p.name;
    tip.style.transform = `translateX(${clamp(x - tip.offsetWidth / 2, 0, Math.max(0, W - tip.offsetWidth))}px)`;
  };
  let scrub = false;
  track.onpointerdown = e => { scrub = true; track.setPointerCapture(e.pointerId); hover(e); seek(at(e)); };
  track.onpointermove = e => { hover(e); if (scrub) seek(at(e)); };
  track.onpointerup = track.onpointercancel = e => { scrub = false; if (e.pointerType !== 'mouse') track.classList.remove('over'); };
  track.onpointerleave = () => { if (!scrub) track.classList.remove('over'); };

  // ---- looking around -------------------------------------------------------------------
  let held = null;
  view.onpointerdown = e => { if (held) return; view.setPointerCapture(e.pointerId); held = { id: e.pointerId, x: e.clientX, y: e.clientY, a: [...aim], far: 0, shown: !body.classList.contains('idle') }; };
  view.onpointermove = e => {
    if (!held || held.id !== e.pointerId) return;
    const s = 1.5 / Math.min(innerWidth, innerHeight), dx = e.clientX - held.x, dy = e.clientY - held.y; held.far = Math.max(held.far, Math.hypot(dx, dy));
    if (held.far > 5) { aim[0] = clamp(held.a[0] + dx * s, -1.6, 1.6); aim[1] = clamp(held.a[1] + dy * s, -.9, .9); }
  };
  view.onpointerup = view.onpointercancel = e => {
    if (!held || held.id !== e.pointerId) return;
    const tap = held.far <= 5 && e.type === 'pointerup', shown = held.shown; held = null; aim[0] = aim[1] = 0;
    if (!tap || mode !== 'film') return;
    if (e.pointerType === 'mouse') setPlaying(!playing); else if (shown && playing) sleep(); else wake();
  };

  // ---- controls get out of the way ---------------------------------------------------------
  let timer = 0;
  const sleep = () => { if (playing && mode === 'film' && !scrub && !$('controls').matches(':hover')) body.classList.add('idle'); };
  const wake = () => { body.classList.remove('idle'); clearTimeout(timer); timer = setTimeout(sleep, 2800); };
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && Math.abs(e.clientX - mx) + Math.abs(e.clientY - my) > 2) { mx = e.clientX; my = e.clientY; wake(); } });
  new ResizeObserver(() => { cut = true; rest = 0; shape(); }).observe(document.documentElement);
  let hid = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = playing; if (playing) setPlaying(false); } else { last = performance.now(); if (hid) setPlaying(true); } });

  // ---- preparation -----------------------------------------------------------------------------
  const label = $('begin').querySelector('.label'), fill = $('begin').querySelector('.fill');
  const progress = x => { fill.style.transform = `scaleX(${x})`; label.textContent = `Preparing ${Math.round(x * 100)}%`; };
  const stop = (title, text) => { body.classList.remove('loading'); $('begin').hidden = $('silent').hidden = true; document.querySelector('.lede').textContent = title; $('hint').textContent = text; };
  view.addEventListener('webglcontextlost', () => { canDraw = false; if (playing) setPlaying(false); mode = 'poster'; body.classList.remove('idle'); body.classList.add('poster'); stop('The graphics card stopped drawing.', 'Reload the page to carry on.'); });

  const settle = async () => {     // wait until the graphics card has finished what it was given
    const gl = U.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    for (let i = 0; i < 2000; i++) { const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; await pause(i < 4 ? 0 : 4); }
    gl.deleteSync(f);
  };
  const time = fn => { const gl = U.gl, px = new Float32Array(4), a = performance.now(); const to = fn(); gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); return performance.now() - a; };

  const prepare = async () => {
    const small = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Mac/.test(navigator.platform || '')) || /[?&]lite/.test(location.search);
    U.volScale = small ? .55 : .75; U.lite = small;
    if (!U.start(view)) return stop('This film is drawn live and needs WebGL 2.', 'This browser has it switched off or does not support it. A current version of Chrome, Edge, Firefox or Safari on a computer or a recent phone will play it.');
    progress(.01);
    const maps = U.loadMaps(), web = U.loadWeb(); web.catch(() => {});
    U.programs.slice(0, 12).forEach(U.compile);
    // noise and sky first, so the title has a picture behind it as early as possible
    let total = 0;
    const steps = { left: -1, n: 0 };
    const bake = async () => { const more = U.bakeStep(), left = U.bakeLeft(); total ||= U.bakeTotal; steps.n = left === steps.left ? steps.n + 1 : 0; steps.left = left; await settle(); return more; };
    let more = true;
    while (more && (!U.skyMap || U.bakeNext() === null)) more = await bake();
    progress(.08); await maps; progress(.16);
    for (const p of U.programs) U.compile(p);
    const N = U.programs.length; let n = 0;
    canDraw = true; body.classList.remove('loading');
    while ((n = U.programs.filter(U.ready).length) < N) { progress(.16 + .24 * n / N); await pause(60); }
    await web;
    while (more) { more = await bake(); progress(.40 + .40 * (1 - (U.bakeLeft() - steps.n / (steps.n + 14)) / total)); }
    // draw every shot once, unseen: this finishes compiling it and shows what it costs here
    const to = U.target(640, 360); let i = 0;
    for (const s of TL) {
      let worst = 0;
      for (const f of [.12, .5, .85]) {
        const go = () => { U.scenes[s.id].draw(to, s.dur * f, { dur: s.dur, look: null, t: s.at + s.dur * f }); return to; };
        const first = time(go); await pause(0); worst = Math.max(worst, first > 1.5 ? Math.min(first, time(go)) : first);
      }
      cost[s.id] = Math.max(0, worst - .4) / (.2304); progress(.80 + .20 * ++i / TL.length); await pause(0);
    }
    U.free(to); ready = true; last = performance.now();
    for (const b of [$('begin'), $('silent')]) b.disabled = false;
    label.textContent = 'Begin';
    const heavy = Object.values(cost).filter(c => (c + post) * FLOOR / 1e6 > 70).length;
    if (heavy > 2) $('hint').textContent = 'This browser is drawing slowly here, so the picture will stutter. Turning on hardware acceleration in its settings usually fixes that.';
  };
  progress(0); shape(); requestAnimationFrame(tick);
  prepare().catch(e => { console.error(e); canDraw = false; stop('The film could not be prepared.', 'Reloading usually fixes it. If it does not, the details are in the browser console.'); });
}
