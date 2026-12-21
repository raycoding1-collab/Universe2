"""Synthesises the film's score, locked to js/timeline.js. No samples: every sound is
built here from sines, noise and one artificial reverb.
  python3 tools/score.py            writes assets/score.mp3 (needs numpy, scipy, ffmpeg)
"""
import json, re, subprocess, sys, time
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; rng = np.random.default_rng(7)
src = open('js/timeline.js').read()
TL = json.loads(src[src.index('['):src.index('];')+1]); END = float(re.search(r'UNIVERSE_END = ([\d.]+)', src).group(1))
AT = {s['id']: s['at'] for s in TL}
N = int((END+5)*SR); dry = np.zeros((2, N), np.float32); wet = np.zeros((2, N), np.float32)
hz = lambda m: 440*2**((m-69)/12)
names = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def nt(s):
    m = re.match(r'([A-G])([#b]?)(-?\d)', s); return 12*(int(m[3])+1)+names[m[1]]+{'#': 1, 'b': -1, '': 0}[m[2]]
def put(x, t, pan=0., send=.5, gain=1.):
    i = int(t*SR); x = x[:max(0, N-i)] if x.ndim == 1 else x[:, :max(0, N-i)]
    if i < 0 or not x.size: return
    st = np.stack([x*np.cos((pan+1)*np.pi/4), x*np.sin((pan+1)*np.pi/4)])*1.2 if x.ndim == 1 else x
    dry[:, i:i+st.shape[1]] += (st*gain*(1-send*.6)).astype(np.float32); wet[:, i:i+st.shape[1]] += (st*gain*send).astype(np.float32)
def env(n, a, r, curve=1.6):
    e = np.ones(n, np.float32); a = max(1, min(int(a*SR), n)); r = max(1, min(int(r*SR), n))
    e[:a] *= np.sin(np.linspace(0, np.pi/2, a))**curve; e[-r:] *= np.cos(np.linspace(0, np.pi/2, r))**curve; return e
def pad(m, t, d, amp=.05, bright=5., a=2.5, r=3.5, send=.6, vow=None, uni=3, spread=.7, swell=None, det=6.):
    """Detuned additive ensemble; vow: list of (freq, width, gain) formants for a choir."""
    n = int((d+r)*SR); tt = np.arange(n, dtype=np.float32)/SR; f = hz(m); K = int(min(28, 9000/f)); e = env(n, a, r)
    if swell: e *= np.interp(tt, *zip(*swell)).astype(np.float32)
    for u in range(uni):
        c = (u-(uni-1)/2)*det+rng.uniform(-1, 1); fu = f*2**(c/1200); x = np.zeros(n, np.float32)
        vib = (.0022 if vow else .0009)*np.sin(2*np.pi*(4.6+.5*u if vow else .21+.07*u)*tt+rng.uniform(0, 6))
        ph = 2*np.pi*np.cumsum(fu*(1+vib))/SR
        for k in range(1, K+1):
            g = np.exp(-k/bright)/k**.35 if not vow else sum(G*np.exp(-((k*f-F)/W)**2) for F, W, G in vow)/k**.2
            if g < 2e-3: continue
            x += g*np.sin(k*ph+rng.uniform(0, 6.28))*(1+.25*np.sin(2*np.pi*rng.uniform(.05, .25)*tt+rng.uniform(0, 6)))
        put(x*e*amp/uni**.5, t, pan=(u-(uni-1)/2)*spread, send=send)
AH = [(700, 260, 1.), (1150, 260, .55), (2800, 500, .16)]; OO = [(330, 170, 1.), (820, 220, .30), (2500, 500, .05)]
def chord(ns, t, d, amp=.05, **k): [pad(nt(x), t+i*.06, d, amp*(1 if nt(x) < 72 else .75), **k) for i, x in enumerate(ns.split())]
def bell(m, t, amp=.12, dec=3.5, pan=0., send=.75):
    f = hz(m) if not isinstance(m, str) else hz(nt(m)); n = int(dec*2.2*SR); tt = np.arange(n)/SR; x = 0
    for r, g, q in [(1, 1, 1), (2.0, .42, .7), (2.99, .20, .45), (4.17, .13, .3), (5.43, .08, .2), (.5, .15, 1.2)]: x = x+g*np.sin(2*np.pi*f*r*tt+rng.uniform(0, 6))*np.exp(-tt/(dec*q)*2.2)
    x *= np.minimum(1, tt/.004); put(x.astype(np.float32)*amp, t, pan, send)
def pluck(m, t, amp=.08, dec=1.3, pan=0., send=.45, br=6.):
    f = hz(m); n = int(dec*3*SR); tt = np.arange(n, dtype=np.float32)/SR; x = np.zeros(n, np.float32)
    for k in range(1, int(min(16, 9000/f))+1): x += np.exp(-k/br)*np.sin(2*np.pi*f*k*np.sqrt(1+.00035*k*k)*tt+.3*k)*np.exp(-tt*(1.5+.45*k)/dec)
    put(x*np.minimum(1, tt/.006)*amp, t, pan, send)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x).astype(np.float32)
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x).astype(np.float32)
def boom(t, amp=.9, f0=95, f1=27, dec=2.6, send=.35, grit=.35):
    n = int(dec*3*SR); tt = np.arange(n)/SR; f = f1+(f0-f1)*np.exp(-tt*7); x = np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt/dec*2.2)
    x += grit*lp(rng.standard_normal(n), 260)*np.exp(-tt*5)*3; put((x*np.minimum(1, tt/.003)*amp).astype(np.float32), t, 0, send)
def wash(t, d, amp=.1, lo=200, hi=5000, up=True, send=.5, shape=2.5):
    """Noise whose brightness opens (up) or closes over its length."""
    n = int(d*SR); u = np.linspace(0, 1, n); u = u if up else 1-u; out = []
    for ch in range(2):
        w = rng.standard_normal(n); fs = np.geomspace(lo, hi, 6); s = 0
        for i, f in enumerate(fs): s = s+bp(w, f*.7, min(f*1.4, 16000))*np.clip(u*6-i+1, 0, 1)*.7
        out.append(s)
    put((np.stack(out)*u**shape*amp).astype(np.float32), t, send=send)
def rumble(t, d, amp=.2, f=90, a=3, r=3, send=.2):
    n = int(d*SR); s = np.stack([lp(rng.standard_normal(n), f)*6 for _ in range(2)]); tt = np.arange(n)/SR
    put((s*env(n, a, r)*(1+.4*np.sin(2*np.pi*.13*tt)))*amp, t, send=send)
def sub(m, t, d, amp=.25, a=1.5, r=2.5):
    n = int((d+r)*SR); tt = np.arange(n)/SR; f = hz(nt(m)); put((np.sin(2*np.pi*f*tt)+.22*np.sin(4*np.pi*f*tt)).astype(np.float32)*env(n, a, r)*amp, t, 0, .08)
def arp(notes, t0, t1, step, amp=.05, dec=.9, br=5., acc=None):
    seq = [nt(x) for x in notes.split()]; t = t0; i = 0
    while t < t1:
        u = (t-t0)/(t1-t0); g = np.sin(np.pi*min(1, u*4)/2)*min(1, (1-u)*5+.1)
        pluck(seq[i % len(seq)]+(12 if (i//len(seq)) % 4 == 3 else 0), t+rng.normal(0, .004), amp*g*(1.25 if i % len(seq) == 0 else .85+.2*rng.random()), dec, pan=.7*np.sin(i*.9), send=.5, br=br)
        t += step*(1 if not acc else np.interp(u, [0, 1], acc)); i += 1
T0 = time.time(); say = lambda s: print(f'{time.time()-T0:5.1f}s', s, flush=True)

# ---- Earth: one note in the dark, then dawn ------------------------------------------------
for t, m, a in [(1.2, 81, .10), (4.4, 88, .05), (6.2, 76, .06)]: bell(m, t, a, 4.5, pan=.2)
rumble(0, 34, .06, 70, 5, 6); sub('D1', 2, 30, .16, 6, 5)
chord('D3 A3', 2.5, 7, .030, bright=2.5, a=5)
wash(3.5, 4.8, .030, 300, 5000)
chord('D2 A2 E3 A3 D4 A4', 8.0, 9.5, .062, bright=5.5, a=1.6); bell(81, 8.25, .16, 5); bell(86, 8.3, .09, 5, -.3)
chord('G2 D3 B3 D4 A4', 16.6, 7, .060, bright=5); chord('D2 A2 F#3 A3 E4', 23.6, 8, .055, bright=4)
for i, m in enumerate([69, 74, 76, 81, 78, 76, 74, 69]): pluck(m, 11.5+i*2.45, .085, 2.4, pan=.3*np.sin(i), send=.7, br=3)
# ---- Eclipse: the light goes, hush, the diamond ----------------------------------------------
e = AT['eclipse']; chord('B1 F#2 D3 C#4', e-.5, 9.5, .062, bright=4); sub('B0', e, 9.5, .22); wash(e+4, 5.4, .035, 150, 1800, True)
chord('F#4 B4 C#5 F#5', e+9.0, 6.0, .040, vow=OO, a=1.8, r=2.5, send=.9); chord('E4 A4', e+11, 4.5, .030, vow=AH, a=2, r=2, send=.9); bell(85, e+10.5, .06, 5, -.4); bell(90, e+13, .04, 5, .4)
bell(93, e+15.35, .13, 5); chord('A1 E2 A2 E3 C#4 A4', e+15.3, 5.2, .075, bright=7, a=.7); wash(e+14.8, 5.4, .06, 400, 9000)
# ---- Sun ---------------------------------------------------------------------------------------
s = AT['sun']; boom(s+.9, .55, 80, 30, 3.4); rumble(s, 19, .22, 120, 1.5, 4); sub('D1', s+.6, 6, .30)
chord('D2 A2 D3 F#3 A3 E4', s+.6, 6.2, .066, bright=8, a=1.2); chord('F#1 C#2 A2 E3 A3 C#4', s+6.6, 5.2, .062, bright=8, a=1.6); chord('G1 D2 B2 D3 A3 F#4', s+11.6, 6, .066, bright=8, a=1.6); sub('G1', s+11.6, 6, .24)
for i in range(6): boom(s+3.1+i*2.4, .16, 60, 32, 1.5, .5, .15)
say('inner planets')
# ---- Jupiter, Saturn -----------------------------------------------------------------------------
j = AT['jupiter']; arp('B3 F#4 D4 A4 F#4 B4 A4 F#4', j+.2, j+15.4, .30, .050, 1.0); sub('B0', j, 7.5, .28); sub('G1', j+7.5, 7.5, .24)
chord('B1 F#2 D3 A3 C#4', j, 7.2, .058, bright=5.5); chord('G1 D2 B2 F#3 A3', j+7.4, 7.6, .058, bright=5.5); boom(j+.9, .45, 70, 29, 2.6)
a = AT['saturn']; chord('E2 B2 G3 D4 F#4', a-.2, 5, .055, bright=5, a=1.4); chord('G2 D3 A3 B3 F#4', a+4.8, 5.4, .058, bright=6, a=1.4); wash(a+5.8, 4.2, .050, 500, 9000); sub('E1', a, 5, .2); sub('G1', a+4.8, 5, .24)
arp('G4 D5 A4 B4 F#5 D5', a+2.2, a+10.2, .24, .030, .8, 4)
for i in range(46): bell(rng.choice([86, 90, 93, 95, 98, 102]), a+7.4+rng.random()*3.2, .012+.012*rng.random(), .8, rng.uniform(-1, 1), .6)
chord('D2 A2 E4 A4', a+10.4, 9, .050, bright=3, a=2.4); chord('D4 F#4 A4 E5', a+11.2, 7.6, .034, vow=OO, a=2.5, send=.9); bell(81, a+12.6, .15, 5.5, .1); bell(88, a+15.8, .07, 5, -.2)
# ---- Helix: the circles let go ---------------------------------------------------------------------
h = AT['helix']; arp('D4 A4 E4 A4', h, h+4.2, .42, .045, 1.1, 4); chord('D3 A3 E4', h, 4, .04, bright=3.5)
boom(h+4.0, .5, 80, 29, 3); wash(h+1.4, 2.9, .05, 300, 6000)
for k, (c, b) in enumerate([('Bb1 F2 D3 A3 C4 F4', 'Bb0'), ('F2 C3 A3 E4 G4', 'F1'), ('C2 G2 E3 D4 G4', 'C1'), ('D2 A2 F#3 E4 A4', 'D1')]): chord(c, h+4.0+k*3.85, 3.9, .064, bright=6.5, a=.9, r=2.4); sub(b, h+4.0+k*3.85, 3.6, .26, .5, 1.4)
for k, q in enumerate(['Bb3 F4 D4 A4 F4 C5', 'A3 E4 C4 G4 E4 C5', 'G3 E4 C4 G4 D5 E4', 'A3 F#4 D4 A4 E5 F#4']): arp(q, h+4.0+k*3.85, h+7.95+k*3.85, .2137, .055, .9, 5.5)
say('nebula')
# ---- Nebula ------------------------------------------------------------------------------------------
n = AT['nebula']; chord('Eb2 Bb2 G3 D4 F4', n-.2, 8, .056, bright=4.5, a=2.4); chord('C2 G2 Eb3 Bb3 D4', n+7.8, 7.6, .056, bright=4.5, a=2.4); chord('Ab1 Eb2 C3 G3 Bb3 D4', n+15.2, 8, .056, bright=4.5, a=2.4)
chord('G4 Bb4', n+2, 9, .034, vow=OO, a=3, send=.9); chord('F4 Eb5', n+11, 10, .032, vow=AH, a=3.5, send=.9)
for i, m in enumerate([79, 82, 86, 84, 79, 77, 75, 82, 87, 86]): pluck(m, n+1.6+i*2.05, .070, 2.8, pan=.5*np.sin(i*1.7), send=.85, br=2.6)
for i in range(26): bell(rng.choice([87, 91, 94, 98, 99, 101]), n+rng.random()*21, .010+.010*rng.random(), 1.6, rng.uniform(-1, 1), .8)
# ---- Supernova -----------------------------------------------------------------------------------------
v = AT['nova']; B = v+6.2; rumble(v, 6, .34, 85, 2, .25); chord('C2 Db2 G2', v, 5.4, .075, bright=6, a=2.5, r=.35, swell=[(0, .4), (5.4, 1.5)]); chord('F#3 C4 Db4', v+2.6, 3.0, .050, bright=8, a=2.4, r=.25)
for i, t in enumerate([.8, 2.0, 3.1, 4.0, 4.7, 5.2, 5.55]): boom(v+t, .34+.05*i, 70, 34, .8, .3, .2)
wash(v+2.4, 3.45, .15, 120, 9000, True, .35, 3.2)
boom(B, 1.35, 150, 24, 6.0, .6, .9); boom(B+.05, .8, 60, 30, 4, .5, .2); wash(B, 7.5, .24, 90, 12000, False, .6, 2.6)
chord('C2 G2 Eb3 Bb3 D4 G4', B+.5, 8.2, .062, bright=6, a=1.2); chord('C5 G5', B+1.2, 6, .026, vow=AH, a=1.5, send=.95); sub('C1', B+.4, 17, .22, 1, 3)
chord('Ab1 Eb2 G3 C4', B+8.4, 5.6, .050, bright=4); chord('F1 C2 Ab2 G3 Eb4', B+13.6, 5.4, .050, bright=4)
x = np.arange(13, 25.4, .002); az = np.interp(x, [6.2, 12, 19, 27.5], [.8, 1.5, 2.2, 2.75]); ph = (2*np.pi*x/1.25-np.pi/2+az)/np.pi
for i in np.nonzero(np.diff(np.floor(ph)))[0]:      # each time a beam crosses the camera
    g = min(1, (x[i]-12.4)/1.6)*min(1, (25.8-x[i])/1.6); boom(v+x[i]-.02, .34*g, 130, 44, .35, .35, .5); bell(96, v+x[i]-.02, .022*g, .35, .5*(-1)**i, .5)
say('galaxy')
# ---- Milky Way: the theme in full ------------------------------------------------------------------------
g = AT['galaxy']; chord('A3 D4 E4', g-.5, 6, .036, bright=3, a=2.5); sub('A0', g, 5.5, .16); wash(g+2.5, 4.8, .06, 250, 8000)
TH = [('D2 A2 D3 F#3 A3 E4 A4', 'D1'), ('C#2 A2 E3 A3 C#4 E4 A4', 'C#1'), ('B1 F#2 D3 A3 D4 F#4', 'B0'), ('G1 D2 B2 F#3 B3 D4 A4', 'G0')]
for k, (c, b) in enumerate(TH): chord(c, g+7.0+k*4.6, 4.8, .066, bright=7.5, a=1.0, r=3); sub(b, g+7.0+k*4.6, 4.4, .30, .4, 1.6); chord(['A4 F#5', 'A4 E5', 'F#4 D5', 'B4 F#5'][k], g+7.0+k*4.6, 4.4, .034, vow=AH, a=1.4, send=.85)
boom(g+7.0, .6, 90, 28, 3.4)
for i, (m, w) in enumerate([(81, 0), (86, 1.15), (88, 2.3), (93, 3.45), (90, 4.6), (88, 5.75), (86, 6.9), (81, 8.05), (83, 9.2), (86, 10.35), (88, 11.5), (90, 12.65), (86, 13.8), (88, 14.95), (93, 16.1)]): pluck(m, g+7.0+w, .095, 2.4, pan=.25*np.sin(i), send=.7, br=3.4)
for k, q in enumerate(['D4 A4 F#4 E5', 'C#4 A4 E4 E5', 'D4 B4 F#4 D5', 'D4 B4 G4 F#5']): arp(q, g+7+k*4.6, g+11.7+k*4.6, .2875, .030, .8, 4)
# ---- Andromeda -----------------------------------------------------------------------------------------------
c = AT['collision']
for k, (q, b, m) in enumerate([('B1 F#2 D3 A3 C#4', 'B0', 78), ('F#1 C#2 A2 E3 G#3', 'F#0', 76), ('G1 D2 B2 F#3 A3', 'G0', 74), ('E2 B2 G3 D4 F#4', 'E1', 83)]):
    chord(q, c+k*5.1, 5.0, .060, bright=5.5+k, a=1.5, r=3); sub(b if b not in ('F#0', 'G0') else b[:-1]+'1', c+k*5.1, 4.8, .22); pluck(m, c+.8+k*5.1, .085, 3, -.5, .8, 3); pluck(m+[5, 7, 9, 4][k], c+2.5+k*5.1, .085, 3, .5, .8, 3); pluck(m-5, c+4.0+k*5.1, .06, 3, 0, .8, 3)
wash(c+5, 5, .045, 200, 5000); wash(c+13, 6.5, .06, 200, 7000); boom(c+10.0, .42, 80, 30, 3)
say('waves')
# ---- Two black holes: the chirp follows the orbit on screen -----------------------------------------------------
w = AT['waves']; TC = 12.6; tt = np.arange(int((TC+3.5)*SR))/SR; u = np.maximum(TC-tt, 1e-3)
f = np.where(tt < TC, np.minimum(33*(u/TC)**(-3/8)*(1+1.4*np.exp(-u*1.7)), 430), 430*np.exp(-(tt-TC)*.12)); amp = np.where(tt < TC, .10+.55*np.minimum(1, (u/.55)**(-.62)), 1.2*np.exp(-(tt-TC)*5.5))
p = 2*np.pi*np.cumsum(f)/SR; orb = 5.6*(u+.02)**.625*2; trem = np.where(tt < TC, .62+.38*np.cos(orb), 1)
x = (np.sin(p)+.45*np.sin(2*p+.4)+.2*np.sin(3*p))*amp*trem*np.minimum(1, tt/2.5)*.42; pan = .5*np.cos(orb/2)*(tt < TC)
put(np.stack([x*np.sqrt(.5-.5*pan), x*np.sqrt(.5+.5*pan)]).astype(np.float32), w, send=.35)
chord('E2 B2 F#3', w-.3, 8, .046, bright=4, a=2.5); chord('F2 C3 G3 B3', w+7.6, 4.6, .055, bright=6, a=2.4, r=.4, swell=[(0, .6), (4.6, 1.5)]); wash(w+8.6, 4.0, .08, 150, 9000, True, .4, 3)
boom(w+TC, 1.15, 170, 26, 4.5, .55, .5); bell(81, w+TC+.05, .10, 5); chord('D2 A2 E4 A4', w+TC+.4, 5.2, .046, bright=3, a=1.2)
for k in range(5): boom(w+TC+1.0+k*.95, .26*.62**k, 70, 34, .9, .6, .1)
# ---- The supermassive black hole ----------------------------------------------------------------------------------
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
say('the beginning')
# ---- Nothing, then everything ----------------------------------------------------------------------------------------
b = AT['bang']; bell(81, b+2.0, .055, 4); BG = b+4.2; wash(BG-.75, .75, .10, 200, 9000, True, .2, 4)
boom(BG, 1.5, 190, 22, 7, .6, .9); boom(BG+.12, .8, 55, 27, 6, .5, .1); wash(BG, 9.5, .26, 70, 14000, False, .65, 2.2)
for q in range(1, 21): pad(26+12*np.log2(q), BG+.15+q*.045, 7.5, .072/q**.45, bright=2.2, a=.8+q*.07, r=5, uni=2, spread=1.2, send=.75)      # the harmonic series of one low D
chord('D4 A4 D5 F#5 A5', BG+.6, 7, .036, vow=AH, a=1.4, r=4, send=.9); sub('D1', BG+.2, 10, .30, .3, 4)
# ---- The web: the theme again, interlocked ------------------------------------------------------------------------------
q = AT['web']; chord('D3 A3 E4', q-1, 7, .040, bright=3, a=3); rumble(q, 27, .10, 80, 4, 5)
for i in range(60): bell(rng.choice([74, 78, 81, 86, 88, 90, 93]), q+12*np.sqrt(rng.random()), .014+.012*rng.random(), 1.4, rng.uniform(-1, 1), .75)
for i, (cc, bb, vo) in enumerate([('D2 A2 D3 F#3 A3 E4 A4', 'D1', 'A4 F#5'), ('G1 D2 B2 F#3 B3 D4 A4', 'G1', 'B4 F#5'), ('B1 F#2 D3 A3 D4 F#4', 'B0', 'F#4 D5'), ('A1 E2 C#3 A3 E4 A4', 'A0', 'E4 C#5 A5')]):
    t = q+7.2+i*4.7; chord(cc, t, 4.9, .070, bright=7.5, a=1.0, r=3); sub(bb, t, 4.4, .30, .4, 1.6); chord(vo, t, 4.5, .038, vow=AH, a=1.3, send=.85)
    arp(['D4 A4 F#4 E5 A4 F#5', 'D4 B4 G4 F#5 B4 D5', 'D4 B4 F#4 D5 A4 F#5', 'C#4 A4 E4 E5 A4 C#5'][i], t, t+4.8, .1958, .038, .8, 4.6)
boom(q+7.2, .6, 90, 28, 3.6); boom(q+16.6, .5, 80, 28, 3.4)
for i, m in enumerate([81, 86, 88, 93, 90, 88, 86, 83, 86, 88, 90, 93, 98, 97, 93, 88]): pluck(m, q+7.2+i*1.175, .090, 2.4, .3*np.sin(i), .7, 3.4)
# ---- All of it, then the first note again ------------------------------------------------------------------------------------
y = AT['all']; chord('D2 A2 E3 A3 D4 F#4', y-.4, 7, .058, bright=5, a=1.5, r=4); chord('G2 D3 A3 B3 E4', y+6.4, 6.5, .046, bright=3.5, a=2.4, r=5); chord('A4 E5', y+2, 11, .028, vow=OO, a=4, r=5, send=.95); sub('D1', y, 7, .22); wash(y+8, 7, .04, 100, 3000, False, .7, 1.5)
for i, m in enumerate([93, 90, 88, 86, 81]): pluck(m, y+4+i*2.7, .070*.85**i, 3.2, .3*np.sin(i), .9, 2.6)
bell(81, y+16.4, .12, 5, .1); bell(88, y+18.9, .05, 5, -.2)
o = AT['home']; wash(o-1.0, 2.6, .025, 300, 4000); chord('D2 A2 E3 A3 D4 A4', o+.6, 8.2, .056, bright=5, a=2.2, r=5); chord('D4 F#4 A4', o+2, 6.5, .026, vow=OO, a=3, r=5, send=.95); sub('D1', o+.6, 8, .20, 2, 5)
for t, m, a0 in [(1.0, 81, .13), (3.4, 86, .06), (5.8, 88, .06), (8.6, 81, .11)]: bell(m, o+t, a0, 5, .15)
say('reverb')
L = int(6.5*SR); tt = np.arange(L)/SR; ir = np.zeros((2, L))
for ch in range(2):
    z = rng.standard_normal(L)
    for lo, hi, rt in [(40, 250, 5.2), (250, 1200, 4.6), (1200, 4500, 3.0), (4500, 14000, 1.5)]: ir[ch] += bp(z, lo, hi)*10**(-3*tt/rt)
    ir[ch] *= np.minimum(1, tt/.028)
ir /= np.sqrt((ir**2).sum(1, keepdims=True))
mix = np.stack([dry[c]+1.05*fftconvolve(wet[c], ir[c].astype(np.float32))[:N]+.22*fftconvolve(wet[1-c], ir[c][::1].astype(np.float32))[:N] for c in range(2)])
mix = sosfilt(butter(2, 28, 'high', fs=SR, output='sos'), mix)
# tilt: ease the lows back and open the top, so it carries on small speakers as well as large ones
low = np.stack([lp(m, 105, 1) for m in mix]); top = mix-np.stack([lp(m, 900, 1) for m in mix]); mix = mix-.62*low+1.15*top
# gentle programme compression, then a soft ceiling
key = mix-np.stack([lp(m, 160, 1) for m in mix]); lev = np.sqrt(np.maximum(lp((key**2).mean(0), .8, 1), 1e-9)); ref = np.percentile(lev, 70); gain = (ref/np.maximum(lev, ref*.16))**.30
hush = np.interp(np.arange(N)/SR, [k+40.5, b+.2, BG-.05, BG], [1, .45, .45, 1]); mix *= gain*hush
mix *= .150/np.sqrt((mix**2).mean()); mix = np.tanh(mix*1.05)*.93
fade = np.ones(N); m0 = int((END-2.5)*SR); fade[m0:] = np.linspace(1, 0, N-m0)**1.5; mix = (mix*fade)[:, :int(END*SR)]
say('peak %.2f rms %.3f' % (np.abs(mix).max(), np.sqrt((mix**2).mean())))
for i in range(0, int(END), 12): print(i, '#'*int(150*np.sqrt((mix[:, i*SR:(i+12)*SR]**2).mean())))
pcm = (np.clip(mix.T, -1, 1)*32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', 'assets/score.mp3'], input=pcm, check=True)
if len(sys.argv) > 1: open(sys.argv[1], 'wb').write(pcm)
say('done')
