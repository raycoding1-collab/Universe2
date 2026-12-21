"""Synthesises the film's score, locked to js/timeline.js. No samples: every sound is built
here from sines, noise and one synthetic concert hall.
  python3 tools/score.py [master.wav]
writes assets/score-master.m4a (48 kHz, for the video) and assets/score.mp3 (for the page).
Needs numpy, scipy and ffmpeg.
"""
import json, re, subprocess, sys, time
from multiprocessing import Pool
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import fftconvolve, butter, sosfilt
SR = 48000; rng = np.random.default_rng(7)
src = open('js/timeline.js').read()
TL = json.loads(src[src.index('['):src.index('];')+1]); END = float(re.search(r'UNIVERSE_END = ([\d.]+)', src).group(1))
AT = {s['id']: s['at'] for s in TL}
N = int((END+5)*SR); dry = wet = None
hz = lambda m: 440*2**((m-69)/12)
names = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def nt(s):
    m = re.match(r'([A-G])([#b]?)(-?\d)', s); return 12*(int(m[3])+1)+names[m[1]]+{'#': 1, 'b': -1, '': 0}[m[2]]
def put(x, t, pan=0., send=.5, gain=1.):
    """Place a mono or stereo sound at time t. send: how much of it is heard as hall."""
    i = int(t*SR)
    if i < 0: x = x[..., -i:]; i = 0
    x = x[..., :max(0, N-i)]
    if not x.size: return
    if x.ndim == 1:                                     # place by level and by a fraction of a millisecond, as two ears would
        d = int(abs(pan)*.00045*SR); l, r = np.cos((pan+1)*np.pi/4), np.sin((pan+1)*np.pi/4); y = np.zeros((2, x.size+d), np.float32)
        y[0, d if pan > 0 else 0:][:x.size] = x*l*1.2; y[1, d if pan < 0 else 0:][:x.size] = x*r*1.2; x = y[:, :max(0, N-i)]
    dry[:, i:i+x.shape[1]] += (x*gain*(1-send*.6)).astype(np.float32); wet[:, i:i+x.shape[1]] += (x*gain*send).astype(np.float32)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x).astype(np.float32)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x).astype(np.float32)
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x).astype(np.float32)
def env(n, a, r, curve=1.6):
    e = np.ones(n, np.float32); a = max(1, min(int(a*SR), n)); r = max(1, min(int(r*SR), n))
    e[:a] *= np.sin(np.linspace(0, np.pi/2, a))**curve; e[-r:] *= np.cos(np.linspace(0, np.pi/2, r))**curve; return e
def slow(n, rate, depth):                                # a wandering, unrepeating drift
    k = max(4, int(n/SR*rate)+3); return np.interp(np.linspace(0, k-1, n), np.arange(k), rng.standard_normal(k)*depth).astype(np.float32)
def pad(m, t, d, amp=.05, bright=5., a=2.5, r=3.5, send=.6, vow=None, uni=5, spread=.85, swell=None, det=7.):
    """A section of players, each a little out of tune and out of step. vow: (freq, width, gain) formants make it a choir."""
    n = int((d+r)*SR); tt = np.arange(n, dtype=np.float32)/SR; f = hz(m); K = int(min(34, 13500/f)); e = env(n, a, r)
    if swell: e *= np.interp(tt, *zip(*swell)).astype(np.float32)
    for u in range(uni):
        c = (u-(uni-1)/2)*det*2/(uni-1 or 1)+rng.uniform(-1.5, 1.5); fu = f*2**(c/1200); x = np.zeros(n, np.float32)
        rate, dep = (4.7+.4*rng.random(), .0026) if vow else (5.0+.7*rng.random(), .0013)
        vib = dep*np.sin(2*np.pi*rate*tt+rng.uniform(0, 6))*np.minimum(1, tt/1.4)+slow(n, .8, .0009)
        ph = 2*np.pi*np.cumsum(fu*(1+vib), dtype=np.float64)/SR; ph = np.mod(ph, 2*np.pi*840).astype(np.float32)
        for k in range(1, K+1):
            g = np.exp(-k/bright)/k**.35+.05*np.exp(-k/(bright*2.6))/k**.5 if not vow else sum(G*np.exp(-((k*f-F)/W)**2) for F, W, G in vow)/k**.2
            if g < 1.2e-3: continue
            x += g*np.sin(k*ph+rng.uniform(0, 6.28))*(1+.25*np.sin(2*np.pi*rng.uniform(.05, .3)*tt+rng.uniform(0, 6)))
        # breath for voices, rosin for strings: the air that tells the ear it is not a machine
        w = rng.standard_normal(n).astype(np.float32); x += (bp(w, 2300, 8500)*.055 if vow else bp(w, min(2600, f*4), 9500)*.020*min(1.5, bright/5))*(1+slow(n, 3, .25))
        put(x*e*(1+slow(n, .7, .07))*amp/uni**.5*1.05, t+rng.uniform(0, .05), pan=(u-(uni-1)/2)*2*spread/(uni-1 or 1), send=send)
AH = [(700, 260, 1.), (1150, 260, .55), (2800, 500, .20), (3500, 600, .09)]; OO = [(330, 170, 1.), (820, 220, .30), (2500, 500, .06)]
def chord(ns, t, d, amp=.05, **k): [pad(nt(x), t+i*.06, d, amp*(1 if nt(x) < 72 else .75), **k) for i, x in enumerate(ns.split())]
def organ(ns, t, d, amp=.05, a=.14, r=.6, stops=((.5, .55), (1, 1.), (2, .75), (3, .30), (4, .48), (6, .16), (8, .26), (12, .07), (16, .09)), send=.72, swell=None):
    """Pipes: steady, many, and speaking a moment apart, with a breath of wind as each one starts."""
    for i, name in enumerate(ns.split()):
        f = hz(nt(name)); n = int((d+r)*SR); tt = np.arange(n, dtype=np.float64)/SR; e = env(n, a, r, 1.); pan = -.7+1.4*((i*3) % 7)/6
        if swell: e = e*np.interp(tt, *zip(*swell)).astype(np.float32)
        x = np.zeros((2, n), np.float32)
        for s, g in stops:
            if f*s > 9000: continue
            for ch in (0, 1):
                q = f*s*2**(rng.uniform(-2.2, 2.2)/1200); on = np.clip((tt-rng.uniform(0, .05))/(.03+.10/s), 0, 1)
                for h, hg in ((1, 1.), (2, .30), (3, .16), (4, .06)): x[ch] += (g*hg*on*np.sin(2*np.pi*q*h*tt+rng.uniform(0, 6))).astype(np.float32)
        chiff = bp(rng.standard_normal(n), min(f*2, 6000), min(f*7, 11000))*np.exp(-tt*16)*.22+bp(rng.standard_normal(n), 900, 7000)*.006
        x = (x+chiff)*e*amp*(1 if nt(name) > 40 else 1.15); x[0] *= np.cos((pan+1)*np.pi/4)*1.3; x[1] *= np.sin((pan+1)*np.pi/4)*1.3; put(x, t, send=send)
def bell(m, t, amp=.12, dec=3.5, pan=0., send=.75):
    f = hz(m) if not isinstance(m, str) else hz(nt(m)); n = int(dec*2.2*SR); tt = np.arange(n)/SR; x = 0
    for r, g, q in [(1, 1, 1), (1.0015, .5, 1), (2.0, .42, .7), (2.99, .20, .45), (4.17, .13, .3), (5.43, .08, .2), (8.1, .03, .1), (.5, .15, 1.2)]: x = x+g*np.sin(2*np.pi*f*r*tt+rng.uniform(0, 6))*np.exp(-tt/(dec*q)*2.2)
    x *= np.minimum(1, tt/.003)*.8; put(x.astype(np.float32)*amp, t, pan, send)
def pluck(m, t, amp=.08, dec=1.3, pan=0., send=.45, br=6.):
    """A felted piano: three strings to a note, a soft hammer, and the knock of the key."""
    f = hz(m); n = int(dec*3.2*SR); tt = np.arange(n, dtype=np.float32)/SR; x = np.zeros((2, n), np.float32)
    for j, c in enumerate((-1.1, .15, 1.3)):
        fj = f*2**(c/1200); y = np.zeros(n, np.float32)
        for k in range(1, int(min(20, 12000/f))+1): y += np.exp(-k/br)*np.sin(2*np.pi*fj*k*np.sqrt(1+.00035*k*k)*tt+.3*k+j)*(.8*np.exp(-tt*(1.5+.45*k)/dec*1.15)+.2*np.exp(-tt*(.5+.2*k)/dec))
        x[0] += y*(.50-.12*(j-1)); x[1] += y*(.50+.12*(j-1))
    knock = (lp(rng.standard_normal(n), 420)*5*np.exp(-tt*55)+bp(rng.standard_normal(n), 1500, 5000)*.35*np.exp(-tt*130))*.16
    x = (x+knock)*np.minimum(1, tt/.005)*amp*np.array([[np.cos((pan*.8+1)*np.pi/4)], [np.sin((pan*.8+1)*np.pi/4)]])*1.35; put(x.astype(np.float32), t, send=send)
def boom(t, amp=.9, f0=95, f1=27, dec=2.6, send=.35, grit=.35):
    n = int(dec*3*SR); tt = np.arange(n)/SR; f = f1+(f0-f1)*np.exp(-tt*7); x = np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt/dec*2.2)
    x += .30*np.sin(4*np.pi*np.cumsum(f)/SR+.5)*np.exp(-tt/dec*4)                                     # an octave up, so small speakers still carry the hit
    x += grit*lp(rng.standard_normal(n), 260)*np.exp(-tt*5)*3+grit*.5*bp(rng.standard_normal(n), 700, 4000)*np.exp(-tt*28); put((x*np.minimum(1, tt/.003)*amp).astype(np.float32), t, 0, send)
def wash(t, d, amp=.1, lo=200, hi=5000, up=True, send=.5, shape=2.5):
    """Noise whose brightness opens (up) or closes over its length."""
    n = int(d*SR); u = np.linspace(0, 1, n); u = u if up else 1-u; out = []
    for ch in range(2):
        w = rng.standard_normal(n); fs = np.geomspace(lo, hi, 6); s = 0
        for i, f in enumerate(fs): s = s+bp(w, f*.7, min(f*1.4, 17000))*np.clip(u*6-i+1, 0, 1)*.7
        out.append(s)
    e = np.minimum(1, np.minimum(np.arange(n), n-1-np.arange(n))/(.004*SR)); put((np.stack(out)*u**shape*e*amp).astype(np.float32), t, send=send)
def whoosh(t, d=2.6, amp=.10, side=1, lo=140, hi=2600):
    """Something vast going past: the pitch of the air rises, peaks at t, and falls away on the other side."""
    n = int(d*SR); u = np.linspace(-1, 1, n); bend = np.exp(-(u/.42)**2); x = np.zeros(n, np.float32); w = rng.standard_normal(n)
    for i, f in enumerate(np.geomspace(lo, hi, 9)):
        c = i/8; x += bp(w, f*.75, f*1.35)*np.exp(-((bend-c)/.20)**2)*(1.5-.7*c)
    x += lp(w, 90)*3*bend**2; g = bend**1.6*(1+slow(n, 9, .12)); pan = np.clip(side*u*1.5, -1, 1)
    put((np.stack([x*np.cos((pan+1)*np.pi/4), x*np.sin((pan+1)*np.pi/4)])*g*amp*1.3).astype(np.float32), t-d/2, send=.45)
def rumble(t, d, amp=.2, f=90, a=3, r=3, send=.2):
    n = int(d*SR); s = np.stack([lp(rng.standard_normal(n), f)*6 for _ in range(2)]); tt = np.arange(n)/SR
    put((s*env(n, a, r)*(1+.4*np.sin(2*np.pi*.13*tt)))*amp, t, send=send)
def sub(m, t, d, amp=.25, a=1.5, r=2.5):
    n = int((d+r)*SR); tt = np.arange(n)/SR; f = hz(nt(m)); put((np.sin(2*np.pi*f*tt)+.30*np.sin(4*np.pi*f*tt)+.12*np.sin(6*np.pi*f*tt)).astype(np.float32)*env(n, a, r)*amp, t, 0, .08)
def arp(notes, t0, t1, step, amp=.05, dec=.9, br=5., acc=None):
    seq = [nt(x) for x in notes.split()]; t = t0; i = 0
    while t < t1:
        u = (t-t0)/(t1-t0); g = np.sin(np.pi*min(1, u*4)/2)*min(1, (1-u)*5+.1)
        pluck(seq[i % len(seq)]+(12 if (i//len(seq)) % 4 == 3 else 0), t+rng.normal(0, .004), amp*g*(1.25 if i % len(seq) == 0 else .85+.2*rng.random()), dec, pan=.7*np.sin(i*.9), send=.5, br=br)
        t += step*(1 if not acc else np.interp(u, [0, 1], acc)); i += 1

# ---- Earth: one note in the dark, then dawn ------------------------------------------------
def part0():
    for t, m, a in [(1.2, 81, .10), (4.4, 88, .05), (6.2, 76, .06)]: bell(m, t, a, 4.5, pan=.2)
    rumble(0, 34, .06, 70, 5, 6); sub('D1', 2, 30, .16, 6, 5)
    chord('D3 A3', 2.5, 7, .030, bright=2.5, a=5)
    wash(3.5, 4.8, .030, 300, 5000)
    chord('D2 A2 E3 A3 D4 A4', 8.0, 9.5, .062, bright=5.5, a=1.6); bell(81, 8.25, .16, 5); bell(86, 8.3, .09, 5, -.3)
    chord('G2 D3 B3 D4 A4', 16.6, 7, .060, bright=5); chord('D2 A2 F#3 A3 E4', 23.6, 8, .055, bright=4)
    for i, m in enumerate([69, 74, 76, 81, 78, 76, 74, 69]): pluck(m, 11.5+i*2.45, .085, 2.4, pan=.3*np.sin(i), send=.7, br=3)

# ---- Eclipse: the light goes, hush, the diamond ----------------------------------------------
def part1():
    e = AT['eclipse']; chord('B1 F#2 D3 C#4', e-.5, 9.5, .062, bright=4); sub('B0', e, 9.5, .22); wash(e+4, 5.4, .035, 150, 1800, True)
    chord('F#4 B4 C#5 F#5', e+9.0, 6.0, .040, vow=OO, a=1.8, r=2.5, send=.9); chord('E4 A4', e+11, 4.5, .030, vow=AH, a=2, r=2, send=.9); bell(85, e+10.5, .06, 5, -.4); bell(90, e+13, .04, 5, .4)
    bell(93, e+15.35, .13, 5); chord('A1 E2 A2 E3 C#4 A4', e+15.3, 5.2, .075, bright=7, a=.7); wash(e+14.8, 5.4, .06, 400, 9000)

# ---- Sun ---------------------------------------------------------------------------------------
def part2():
    s = AT['sun']; boom(s+.9, .55, 80, 30, 3.4); rumble(s, 19, .22, 120, 1.5, 4); sub('D1', s+.6, 6, .30)
    chord('D2 A2 D3 F#3 A3 E4', s+.6, 6.2, .066, bright=8, a=1.2); chord('F#1 C#2 A2 E3 A3 C#4', s+6.6, 5.2, .062, bright=8, a=1.6); chord('G1 D2 B2 D3 A3 F#4', s+11.6, 6, .066, bright=8, a=1.6); sub('G1', s+11.6, 6, .24)
    for i in range(6): boom(s+3.1+i*2.4, .16, 60, 32, 1.5, .5, .15)

# ---- Jupiter, Saturn -----------------------------------------------------------------------------
def part3():
    j = AT['jupiter']; arp('B3 F#4 D4 A4 F#4 B4 A4 F#4', j+.2, j+15.4, .30, .050, 1.0); sub('B0', j, 7.5, .28); sub('G1', j+7.5, 7.5, .24)
    chord('B1 F#2 D3 A3 C#4', j, 7.2, .058, bright=5.5); chord('G1 D2 B2 F#3 A3', j+7.4, 7.6, .058, bright=5.5); boom(j+.9, .45, 70, 29, 2.6)
    a = AT['saturn']; chord('E2 B2 G3 D4 F#4', a-.2, 5, .055, bright=5, a=1.4); chord('G2 D3 A3 B3 F#4', a+4.8, 5.4, .058, bright=6, a=1.4); wash(a+5.8, 4.2, .050, 500, 9000); sub('E1', a, 5, .2); sub('G1', a+4.8, 5, .24)
    arp('G4 D5 A4 B4 F#5 D5', a+2.2, a+10.2, .24, .030, .8, 4)
    for i in range(46): bell(rng.choice([86, 90, 93, 95, 98, 102]), a+7.4+rng.random()*3.2, .012+.012*rng.random(), .8, rng.uniform(-1, 1), .6)
    chord('D2 A2 E4 A4', a+10.4, 9, .050, bright=3, a=2.4); chord('D4 F#4 A4 E5', a+11.2, 7.6, .034, vow=OO, a=2.5, send=.9); bell(81, a+12.6, .15, 5.5, .1); bell(88, a+15.8, .07, 5, -.2)

# ---- Helix: the circles let go ---------------------------------------------------------------------
def part4():
    h = AT['helix']; arp('D4 A4 E4 A4', h, h+4.2, .42, .045, 1.1, 4); chord('D3 A3 E4', h, 4, .04, bright=3.5)
    boom(h+4.0, .5, 80, 29, 3); wash(h+1.4, 2.9, .05, 300, 6000)
    for k, (c, b) in enumerate([('Bb1 F2 D3 A3 C4 F4', 'Bb0'), ('F2 C3 A3 E4 G4', 'F1'), ('C2 G2 E3 D4 G4', 'C1'), ('D2 A2 F#3 E4 A4', 'D1')]): chord(c, h+4.0+k*3.85, 3.9, .064, bright=6.5, a=.9, r=2.4); sub(b, h+4.0+k*3.85, 3.6, .26, .5, 1.4)
    for k, q in enumerate(['Bb3 F4 D4 A4 F4 C5', 'A3 E4 C4 G4 E4 C5', 'G3 E4 C4 G4 D5 E4', 'A3 F#4 D4 A4 E5 F#4']): arp(q, h+4.0+k*3.85, h+7.95+k*3.85, .2137, .055, .9, 5.5)

# ---- Nebula ------------------------------------------------------------------------------------------
def part5():
    n = AT['nebula']; chord('Eb2 Bb2 G3 D4 F4', n-.2, 8, .056, bright=4.5, a=2.4); chord('C2 G2 Eb3 Bb3 D4', n+7.8, 7.6, .056, bright=4.5, a=2.4); chord('Ab1 Eb2 C3 G3 Bb3 D4', n+15.2, 8, .056, bright=4.5, a=2.4)
    chord('G4 Bb4', n+2, 9, .034, vow=OO, a=3, send=.9); chord('F4 Eb5', n+11, 10, .032, vow=AH, a=3.5, send=.9)
    for i, m in enumerate([79, 82, 86, 84, 79, 77, 75, 82, 87, 86]): pluck(m, n+1.6+i*2.05, .070, 2.8, pan=.5*np.sin(i*1.7), send=.85, br=2.6)
    for i in range(26): bell(rng.choice([87, 91, 94, 98, 99, 101]), n+rng.random()*21, .010+.010*rng.random(), 1.6, rng.uniform(-1, 1), .8)

# ---- Supernova -----------------------------------------------------------------------------------------
def part6():
    v = AT['nova']; B = v+6.2; rumble(v, 6, .34, 85, 2, .25); chord('C2 Db2 G2', v, 5.4, .075, bright=6, a=2.5, r=.35, swell=[(0, .4), (5.4, 1.5)]); chord('F#3 C4 Db4', v+2.6, 3.0, .050, bright=8, a=2.4, r=.25)
    for i, t in enumerate([.8, 2.0, 3.1, 4.0, 4.7, 5.2, 5.55]): boom(v+t, .34+.05*i, 70, 34, .8, .3, .2)
    wash(v+2.4, 3.45, .15, 120, 9000, True, .35, 3.2)
    boom(B, 1.35, 150, 24, 6.0, .6, .9); boom(B+.05, .8, 60, 30, 4, .5, .2); wash(B, 7.5, .24, 90, 12000, False, .6, 2.6)
    chord('C2 G2 Eb3 Bb3 D4 G4', B+.5, 8.2, .062, bright=6, a=1.2); chord('C5 G5', B+1.2, 6, .026, vow=AH, a=1.5, send=.95); sub('C1', B+.4, 17, .22, 1, 3)
    chord('Ab1 Eb2 G3 C4', B+8.4, 5.6, .050, bright=4); chord('F1 C2 Ab2 G3 Eb4', B+13.6, 5.4, .050, bright=4)
    x = np.arange(13, 25.4, .002); az = np.interp(x, [6.2, 12, 19, 27.5], [.8, 1.5, 2.2, 2.75]); ph = (2*np.pi*x/1.25-np.pi/2+az)/np.pi
    for i in np.nonzero(np.diff(np.floor(ph)))[0]:      # each time a beam crosses the camera
        g = min(1, (x[i]-12.4)/1.6)*min(1, (25.8-x[i])/1.6); boom(v+x[i]-.02, .34*g, 130, 44, .35, .35, .5); bell(96, v+x[i]-.02, .022*g, .35, .5*(-1)**i, .5)

# ---- Milky Way: the theme in full ------------------------------------------------------------------------
def part7():
    g = AT['galaxy']; chord('A3 D4 E4', g-.5, 6, .036, bright=3, a=2.5); sub('A0', g, 5.5, .16); wash(g+2.5, 4.8, .06, 250, 8000)
    TH = [('D2 A2 D3 F#3 A3 E4 A4', 'D1'), ('C#2 A2 E3 A3 C#4 E4 A4', 'C#1'), ('B1 F#2 D3 A3 D4 F#4', 'B0'), ('G1 D2 B2 F#3 B3 D4 A4', 'G0')]
    for k, (c, b) in enumerate(TH): chord(c, g+7.0+k*4.6, 4.8, .066, bright=7.5, a=1.0, r=3); sub(b, g+7.0+k*4.6, 4.4, .30, .4, 1.6); chord(['A4 F#5', 'A4 E5', 'F#4 D5', 'B4 F#5'][k], g+7.0+k*4.6, 4.4, .034, vow=AH, a=1.4, send=.85)
    boom(g+7.0, .6, 90, 28, 3.4)
    for i, (m, w) in enumerate([(81, 0), (86, 1.15), (88, 2.3), (93, 3.45), (90, 4.6), (88, 5.75), (86, 6.9), (81, 8.05), (83, 9.2), (86, 10.35), (88, 11.5), (90, 12.65), (86, 13.8), (88, 14.95), (93, 16.1)]): pluck(m, g+7.0+w, .095, 2.4, pan=.25*np.sin(i), send=.7, br=3.4)
    for k, q in enumerate(['D4 A4 F#4 E5', 'C#4 A4 E4 E5', 'D4 B4 F#4 D5', 'D4 B4 G4 F#5']): arp(q, g+7+k*4.6, g+11.7+k*4.6, .2875, .030, .8, 4)

# ---- Andromeda -----------------------------------------------------------------------------------------------
def part8():
    c = AT['collision']
    for k, (q, b, m) in enumerate([('B1 F#2 D3 A3 C#4', 'B0', 78), ('F#1 C#2 A2 E3 G#3', 'F#0', 76), ('G1 D2 B2 F#3 A3', 'G0', 74), ('E2 B2 G3 D4 F#4', 'E1', 83)]):
        chord(q, c+k*5.1, 5.0, .060, bright=5.5+k, a=1.5, r=3); sub(b if b not in ('F#0', 'G0') else b[:-1]+'1', c+k*5.1, 4.8, .22); pluck(m, c+.8+k*5.1, .085, 3, -.5, .8, 3); pluck(m+[5, 7, 9, 4][k], c+2.5+k*5.1, .085, 3, .5, .8, 3); pluck(m-5, c+4.0+k*5.1, .06, 3, 0, .8, 3)
    wash(c+5, 5, .045, 200, 5000); wash(c+13, 6.5, .06, 200, 7000); boom(c+10.0, .42, 80, 30, 3)

# ---- Two black holes: the chirp follows the orbit on screen -----------------------------------------------------
def part9():
    w = AT['waves']; TC = 12.6; tt = np.arange(int((TC+3.5)*SR))/SR; u = np.maximum(TC-tt, 1e-3)
    f = np.where(tt < TC, np.minimum(33*(u/TC)**(-3/8)*(1+1.4*np.exp(-u*1.7)), 430), 430*np.exp(-(tt-TC)*.12)); amp = np.where(tt < TC, .10+.55*np.minimum(1, (u/.55)**(-.62)), 1.2*np.exp(-(tt-TC)*5.5))
    p = 2*np.pi*np.cumsum(f)/SR; orb = 5.6*(u+.02)**.625*2; trem = np.where(tt < TC, .62+.38*np.cos(orb), 1)
    x = (np.sin(p)+.45*np.sin(2*p+.4)+.2*np.sin(3*p))*amp*trem*np.minimum(1, tt/2.5)*.42; pan = .5*np.cos(orb/2)*(tt < TC)
    put(np.stack([x*np.sqrt(.5-.5*pan), x*np.sqrt(.5+.5*pan)]).astype(np.float32), w, send=.35)
    chord('E2 B2 F#3', w-.3, 8, .046, bright=4, a=2.5); chord('F2 C3 G3 B3', w+7.6, 4.6, .055, bright=6, a=2.4, r=.4, swell=[(0, .6), (4.6, 1.5)]); wash(w+8.6, 4.0, .08, 150, 9000, True, .4, 3)
    boom(w+TC, 1.15, 170, 26, 4.5, .55, .5); bell(81, w+TC+.05, .10, 5); chord('D2 A2 E4 A4', w+TC+.4, 5.2, .046, bright=3, a=1.2)
    for k in range(5): boom(w+TC+1.0+k*.95, .26*.62**k, 70, 34, .9, .6, .1)

# ---- The supermassive black hole ----------------------------------------------------------------------------------
def part10():
    k = AT['hole']; boom(k+.9, 1.0, 90, 23, 6, .55, .4); rumble(k, 41, .26, 60, 4, 4)
    for i, (q, b) in enumerate([('D1 A1 D2 A2 F3', 'D1'), ('Bb0 F1 D2 A2 D3', 'Bb0'), ('G0 D1 Bb1 F2 A2 D3', 'G1'), ('A0 E1 Bb1 E2 A2 C#3', 'A0')]): chord(q, k+.8+i*8.0, 8.2, .085, bright=9, a=2.6, r=4, det=9); sub(b, k+.8+i*8.0, 7.6, .30, 1.5, 3)
    for i, q in enumerate(['A3 D4 F4', 'A3 D4 F4', 'G3 Bb3 D4 A4', 'G3 A3 C#4 E4']): chord(q, k+4.0+i*7.6, 7.0, .042, vow=OO if i < 2 else AH, a=3, r=4, send=.95)
    for i in range(4): boom(k+8.8+i*8.0, .5, 75, 25, 4, .6, .2)
    for i, m in enumerate([81, 77, 76, 74, 81, 82, 81]): pluck(m, k+6+i*3.6, .060, 3.4, .4*np.sin(i*2), .95, 2.4)
    # the sky closes: everything slides down as time stretches
    n0 = int(10.5*SR); tt = np.arange(n0)/SR; fall = 2**(-tt**2.1/34)
    for m, a0 in [(38, .15), (45, .11), (50, .09), (57, .07), (64, .05), (69, .045)]:
        y = sum(np.exp(-q/3.)*np.sin(q*2*np.pi*np.cumsum(hz(m)*fall*(1+d/1200))/SR+rng.uniform(0, 6)) for q in range(1, 7) for d in (-5, 5)); put((y*a0*.35*env(n0, 1.5, 4.5)).astype(np.float32), k+31.6, (m-54)/40, .8)
    wash(k+30, 6, .085, 100, 6000, True, .5, 2); wash(k+36, 5.5, .085, 60, 6000, False, .6, 1.6)

# ---- Nothing, then everything ----------------------------------------------------------------------------------------
def part11():
    b = AT['bang']; bell(81, b+2.0, .055, 4); BG = b+4.2; wash(BG-.75, .75, .10, 200, 9000, True, .2, 4)
    boom(BG, 1.5, 190, 22, 7, .6, .9); boom(BG+.12, .8, 55, 27, 6, .5, .1); wash(BG, 9.5, .26, 70, 14000, False, .65, 2.2)
    for q in range(1, 21): pad(26+12*np.log2(q), BG+.15+q*.045, 7.5, .072/q**.45, bright=2.2, a=.8+q*.07, r=5, uni=2, spread=1.2, send=.75)      # the harmonic series of one low D
    chord('D4 A4 D5 F#5 A5', BG+.6, 7, .036, vow=AH, a=1.4, r=4, send=.9); sub('D1', BG+.2, 10, .30, .3, 4)

# ---- The web: the theme again, interlocked ------------------------------------------------------------------------------
def part12():
    q = AT['web']; chord('D3 A3 E4', q-1, 7, .040, bright=3, a=3); rumble(q, 27, .10, 80, 4, 5)
    for i in range(60): bell(rng.choice([74, 78, 81, 86, 88, 90, 93]), q+12*np.sqrt(rng.random()), .014+.012*rng.random(), 1.4, rng.uniform(-1, 1), .75)
    for i, (cc, bb, vo) in enumerate([('D2 A2 D3 F#3 A3 E4 A4', 'D1', 'A4 F#5'), ('G1 D2 B2 F#3 B3 D4 A4', 'G1', 'B4 F#5'), ('B1 F#2 D3 A3 D4 F#4', 'B0', 'F#4 D5'), ('A1 E2 C#3 A3 E4 A4', 'A0', 'E4 C#5 A5')]):
        t = q+7.2+i*4.7; chord(cc, t, 4.9, .070, bright=7.5, a=1.0, r=3); sub(bb, t, 4.4, .30, .4, 1.6); chord(vo, t, 4.5, .038, vow=AH, a=1.3, send=.85)
        arp(['D4 A4 F#4 E5 A4 F#5', 'D4 B4 G4 F#5 B4 D5', 'D4 B4 F#4 D5 A4 F#5', 'C#4 A4 E4 E5 A4 C#5'][i], t, t+4.8, .1958, .038, .8, 4.6)
    boom(q+7.2, .6, 90, 28, 3.6); boom(q+16.6, .5, 80, 28, 3.4)
    for i, m in enumerate([81, 86, 88, 93, 90, 88, 86, 83, 86, 88, 90, 93, 98, 97, 93, 88]): pluck(m, q+7.2+i*1.175, .090, 2.4, .3*np.sin(i), .7, 3.4)

# ---- All of it, then the first note again ------------------------------------------------------------------------------------
def part13():
    y = AT['all']; chord('D2 A2 E3 A3 D4 F#4', y-.4, 7, .058, bright=5, a=1.5, r=4); chord('G2 D3 A3 B3 E4', y+6.4, 6.5, .046, bright=3.5, a=2.4, r=5); chord('A4 E5', y+2, 11, .028, vow=OO, a=4, r=5, send=.95); sub('D1', y, 7, .22); wash(y+8, 7, .04, 100, 3000, False, .7, 1.5)
    for i, m in enumerate([93, 90, 88, 86, 81]): pluck(m, y+4+i*2.7, .070*.85**i, 3.2, .3*np.sin(i), .9, 2.6)
    bell(81, y+16.4, .12, 5, .1); bell(88, y+18.9, .05, 5, -.2)
    o = AT['home']; wash(o-1.0, 2.6, .025, 300, 4000); chord('D2 A2 E3 A3 D4 A4', o+.6, 8.2, .056, bright=5, a=2.2, r=5); chord('D4 F#4 A4', o+2, 6.5, .026, vow=OO, a=3, r=5, send=.95); sub('D1', o+.6, 8, .20, 2, 5)
    for t, m, a0 in [(1.0, 81, .13), (3.4, 86, .06), (5.8, 88, .06), (8.6, 81, .11)]: bell(m, o+t, a0, 5, .15)

# ---- The joins: every cut that falls away gets a rush of air -------------------------------------
def part14():
    for i, k in enumerate(('jupiter', 'saturn', 'helix', 'nebula', 'nova', 'galaxy', 'collision', 'waves', 'all')):
        c = next(s for s in TL if s['id'] == k); whoosh(c['at']+c['len']*.5, c['len']+1.6, .085, 1 if i % 2 else -1)
    whoosh(AT['hole']+31.4, 5.0, .10, 1, 90, 1500); whoosh(AT['eclipse']+15.4, 2.2, .05, -1, 400, 5000); whoosh(AT['web']+18.0, 5.0, .06, 1, 160, 2400)

# ---- The organ: the black hole, and the moment the web closes over everything -------------------------
def part15():
    k = AT['hole']; q = AT['web']; g = AT['galaxy']
    organ('D2 A2 D3 F3', k+4.0, 6.6, .020, a=2.4, r=2.0, swell=[(0, .5), (6, 1.)]); organ('D2 F2 A2 D3 F3 A3', k+10.4, 6.4, .024, a=.5, r=1.4)
    organ('Bb1 F2 Bb2 D3 F3 A3', k+16.8, 7.8, .027, a=.35, r=1.6); organ('G1 D2 G2 Bb2 D3 A3', k+24.6, 6.4, .030, a=.25, r=1.2, swell=[(0, .8), (6, 1.25)])
    for i, m in enumerate('A4 F4 A4 E5 D5 A4 F4 D5 A4 F5 E5 D5'.split()): organ(m, k+10.4+i*1.6, 1.62, .017, a=.05, r=.5, stops=((1, 1.), (2, .55), (4, .30), (8, .10)))
    for i, c in enumerate(('D2 A2 D3 F#3 A3 D4 F#4', 'G1 D2 G2 B2 D3 G3 B3 F#4', 'B1 F#2 B2 D3 F#3 B3 D4', 'A1 E2 A2 C#3 E3 A3 C#4 E4')): organ(c, q+7.2+i*4.7, 4.55, .019+.004*i, a=.25, r=1.4)
    for i, c in enumerate(('D2 A2 D3 F#3 A3', 'C#2 A2 E3 A3', 'B1 F#2 D3 F#3', 'G1 D2 B2 D3 G3')): organ(c, g+7.0+i*4.6, 4.5, .013+.003*i, a=.6, r=1.6)

# ---- Small events in the picture: stars switching on, light falling into the dark, other universes -----
def part16():
    n = AT['nebula']; b = AT['bang']; y = AT['all']; e = AT['eclipse']
    for t, m in ((5.8, 'G3 Bb3 D4 F4'), (10.2, 'Ab3 C4 Eb4 G4'), (14.6, 'C4 Eb4 G4 D5')):         # a star lights: a soft blow, a flare of voices
        boom(n+t, .30, 85, 36, 1.9, .5, .25); chord(m, n+t-.05, 1.6, .034, vow=AH, a=.12, r=3.4, send=.9); bell(nt(m.split()[-1])+24, n+t, .05, 3.5, .3); wash(n+t, 2.6, .035, 300, 9000, False, .7, 2.2)
    boom(e+9.7, .26, 60, 30, 3.0, .7, .5); wash(e+9.6, 5.0, .030, 150, 2600, False, .7, 1.2)
    wash(b+.7, 3.35, .085, 120, 9500, True, .55, 2.4)                                                      # everything left falls towards one point
    x = np.arange(int(3.5*SR))/SR; f = 55*2**(x/3.5*2.6)
    for q, pan in ((1, -.5), (1.5, .5), (2.01, 0)): put(((np.sin(2*np.pi*np.cumsum(f*q)/SR)+.4*np.sin(4*np.pi*np.cumsum(f*q)/SR))*(x/3.5)**2.2*np.minimum(1, (3.5-x)/.05)*.045).astype(np.float32), b+.6, pan, .7)
    for i in range(150):                                                                                    # each bubble a note, thickening, then thinning to one
        u = rng.random(); t = 9.4+10.2*u; bell(rng.choice([69, 74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]), y+t, (.010+.016*rng.random())*np.sin(np.pi*min(1, u*1.02))**.7, 1.8+1.2*rng.random(), rng.uniform(-1, 1), .85)
    chord('D3 A3 D4 E4 A4', y+10.4, 5.2, .044, vow=OO, a=2.6, r=4.0, send=.95); chord('B2 F#3 A3 D4 F#4', y+10.6, 5.0, .040, bright=5, a=2.6, r=4.0); sub('B0', y+10.6, 5.0, .20, 2.5, 3)

PARTS = [part0, part1, part2, part3, part4, part5, part6, part7, part8, part9, part10, part11, part12, part13, part14, part15, part16]
def run(i):
    """One section on its own pair of buffers; hands back only the stretch it used."""
    global dry, wet, rng
    rng = np.random.default_rng(70+i); dry = np.zeros((2, N), np.float32); wet = np.zeros((2, N), np.float32); PARTS[i]()
    used = np.nonzero(np.abs(dry).max(0) > 0)[0]; a, b = used[0], used[-1]+1; return a, dry[:, a:b].copy(), wet[:, a:b].copy()

def hall():
    """A large stone room: scattered early echoes, then a tail that darkens as it dies. Left and right never match."""
    L = int(7.5*SR); tt = np.arange(L)/SR; ir = np.zeros((2, L)); r = np.random.default_rng(3)
    for ch in range(2):
        z = r.standard_normal(L)
        for lo, hi, rt, g in [(40, 250, 5.6, .9), (250, 1200, 5.2, 1.), (1200, 4500, 3.6, 1.), (4500, 15000, 1.9, .9)]: ir[ch] += g*bp(z, lo, hi)*10**(-3*tt/rt)
        ir[ch] *= np.minimum(1, tt/.045)
        for k in range(26): d = int((.011+.075*(k/26)**1.2+r.uniform(0, .004))*SR); ir[ch, d:d+3] += r.choice([-1, 1])*np.array([.5, 1, .5])*2.4*np.exp(-k/14)
    return (ir/np.sqrt((ir**2).sum(1, keepdims=True))).astype(np.float32)
def limiter(x, ceil=.84, look=.006, rel=.18):
    """Looks ahead, turns down before a peak arrives, lets go slowly. No clipping."""
    n = int(look*SR); need = np.minimum(1, ceil/np.maximum(maximum_filter1d(np.abs(x).max(0), 2*n+1), 1e-6)); g = np.empty_like(need); h = 1.; k = 1-np.exp(-1/(rel*SR/64))
    env_ = need[:need.size//64*64].reshape(-1, 64).min(1); out = np.empty_like(env_)
    for i, v in enumerate(env_): h = min(v, h+(1-h)*k); out[i] = h
    g = np.minimum(np.interp(np.arange(need.size), np.arange(out.size)*64+32, out), need); return x*uniform_filter1d(g, n)

if __name__ == '__main__':
    T0 = time.time(); say = lambda s: print(f'{time.time()-T0:5.1f}s', s, flush=True)
    dry = np.zeros((2, N), np.float32); wet = np.zeros((2, N), np.float32)
    with Pool(4) as pool:
        for a, d, w in pool.imap_unordered(run, range(len(PARTS))): dry[:, a:a+d.shape[1]] += d; wet[:, a:a+w.shape[1]] += w
    say('played'); ir = hall(); wet = np.stack([hp(c, 70, 1) for c in wet])
    with Pool(4) as pool: r = pool.starmap(fftconvolve, [(wet[0], ir[0]), (wet[1], ir[1]), (wet[0], ir[1]), (wet[1], ir[0])])
    mix = np.stack([dry[0]+1.0*r[0][:N]+.35*r[3][:N], dry[1]+1.0*r[1][:N]+.35*r[2][:N]]); mix = np.stack([hp(m, 26) for m in mix]); say('in the hall')
    # tone: ease the lows back, open the top; keep everything under 120 Hz in the middle
    low = np.stack([lp(m, 105, 1) for m in mix]); top = mix-np.stack([lp(m, 1100, 1) for m in mix]); air = mix-np.stack([lp(m, 6000, 1) for m in mix]); mix = mix-.60*low+1.0*top+.7*air
    side = (mix[0]-mix[1])/2; mid = (mix[0]+mix[1])/2; side = hp(side, 120)*1.12; mix = np.stack([mid+side, mid-side])
    # ride the level the way a mixer would: lift the quiet passages a little, leave the loud ones their size
    key = mix-np.stack([lp(m, 160, 1) for m in mix]); lev = np.sqrt(np.maximum(lp((key**2).mean(0), .6, 1), 1e-9)); ref = np.percentile(lev, 70); gain = (ref/np.maximum(lev, ref*.12))**.24
    ts = np.arange(N)/SR; k, b, v = AT['hole'], AT['bang'], AT['nova']; BG = b+4.2; B = v+6.2
    hush = np.interp(ts, [B-.32, B-.22, B-.02, B, k+40.5, b+.2, BG-.12, BG-.02, BG], [1, .10, .05, 1, 1, .45, .80, .02, 1])          # a held breath before each blast
    ride = np.interp(ts, [0, 30, 60, B-1, B, B+6, AT['galaxy']+6, AT['galaxy']+9, AT['collision'], AT['waves'], k, k+30, BG, BG+6, AT['web'], AT['web']+8, AT['web']+22, AT['all']+4, END],
                         [.80, .82, .95, 1.0, 1.35, 1.0, .85, 1.08, .92, .92, 1.0, 1.12, 1.45, 1.0, .85, 1.12, 1.22, .9, .82])
    mix *= gain*hush*ride; mix *= .118/np.sqrt((mix**2).mean()); mix = limiter(mix)
    fade = np.ones(N); m0 = int((END-2.5)*SR); m1 = int(END*SR); fade[m0:m1] = np.linspace(1, 0, m1-m0)**1.5; mix = (mix*fade)[:, :m1]
    say('peak %.2f rms %.3f' % (np.abs(mix).max(), np.sqrt((mix**2).mean())))
    pcm = mix.T.astype('<f4').tobytes(); raw = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']
    jobs = [['-c:a', 'aac', '-b:a', '320k', 'assets/score-master.m4a'], ['-c:a', 'libmp3lame', '-b:a', '160k', 'assets/score.mp3']]+([['-c:a', 'pcm_s24le', sys.argv[1]]] if len(sys.argv) > 1 else [])
    for j in jobs: subprocess.run(raw+j, input=pcm, check=True)
    say('done')
