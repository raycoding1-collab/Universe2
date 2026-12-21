"""Particle-mesh N-body run that grows the cosmic web shown in the film.

128^3 particles on a 256^3 mesh in a periodic 140 Mpc/h box, Zel'dovich initial
conditions from a cold-dark-matter power spectrum (BBKS), flat Omega_m = 0.31.
Writes assets/web.js: a 64^3 sub-lattice at two epochs plus the final density.
  python3 tools/cosmic_web.py [scratch_dir]
"""
import base64, io, sys, time
import numpy as np, scipy.fft as sf
from PIL import Image
np.random.seed(20130719)
NP, NG, L, OM, H = 128, 256, 140.0, 0.31, 0.68
W = dict(workers=4)
k1 = 2*np.pi*np.fft.fftfreq(NG, L/NG).astype(np.float32); kz = 2*np.pi*np.fft.rfftfreq(NG, L/NG).astype(np.float32)
KX, KY, KZ = k1[:, None, None], k1[None, :, None], kz[None, None, :]
K2 = KX**2+KY**2+KZ**2; K2[0, 0, 0] = 1
E = lambda a: np.sqrt(OM/a**3+1-OM)
def growth(a):
    x = np.linspace(1e-4, a, 4000); return 2.5*OM*E(a)*np.trapezoid(1/(x*E(x))**3, x)
D1 = growth(1.0); D = lambda a: growth(a)/D1
# power spectrum, normalised to sigma8 = 0.82
k = np.sqrt(K2); q = k/(OM*H)
def T(q): return np.log(1+2.34*q)/(2.34*q)*(1+3.89*q+(16.1*q)**2+(5.46*q)**3+(6.71*q)**4)**-.25
P = k**.965*T(q)**2
kk = np.logspace(-3, 2, 4000); x = 8*kk; w = 3*(np.sin(x)-x*np.cos(x))/x**3
P *= .82**2/np.trapezoid(kk**2*kk**.965*T(kk/(OM*H))**2*w*w/(2*np.pi**2), kk)
white = sf.rfftn(np.random.standard_normal((NG,)*3).astype(np.float32), **W)
dk = white*np.sqrt(P*NG**3/L**3).astype(np.float32); dk[0, 0, 0] = 0
dk *= (k < np.pi*NP/L)
g = (np.arange(NP, dtype=np.float32)+.5)*L/NP
X = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1)
idx = (np.arange(NP)*NG//NP)
psi = np.stack([sf.irfftn(1j*K/K2*dk, s=(NG,)*3, **W)[np.ix_(idx, idx, idx)] for K in (KX, KY, KZ)], -1).astype(np.float32)
a = 0.04; pos = (X+D(a)*psi).reshape(-1, 3)
f = OM**.55 if a > .9 else 1.0
mom = (a**2*E(a)*f*D(a)*psi).reshape(-1, 3)          # p = a^2 dx/dt, H0 = 1
def cic(p, n=NG):
    s = p*(n/L); i = np.floor(s).astype(np.int32); d = s-i; i %= n; j = (i+1) % n
    r = np.zeros(n**3, np.float32)
    for bx in (0, 1):
        for by in (0, 1):
            for bz in (0, 1):
                w = (d[:, 0] if bx else 1-d[:, 0])*(d[:, 1] if by else 1-d[:, 1])*(d[:, 2] if bz else 1-d[:, 2])
                ii = ((j[:, 0] if bx else i[:, 0])*n+(j[:, 1] if by else i[:, 1]))*n+(j[:, 2] if bz else i[:, 2])
                r += np.bincount(ii, w, n**3).astype(np.float32)
    return r.reshape(n, n, n)
def sample(F, p, n=NG):
    s = p*(n/L); i = np.floor(s).astype(np.int32); d = (s-i).astype(np.float32); i %= n; j = (i+1) % n; F = F.ravel(); o = 0
    for bx in (0, 1):
        for by in (0, 1):
            for bz in (0, 1):
                w = (d[:, 0] if bx else 1-d[:, 0])*(d[:, 1] if by else 1-d[:, 1])*(d[:, 2] if bz else 1-d[:, 2])
                o = o+w*F[((j[:, 0] if bx else i[:, 0])*n+(j[:, 1] if by else i[:, 1]))*n+(j[:, 2] if bz else i[:, 2])]
    return o
def force(p, a):
    r = cic(p); r = r/r.mean()-1; rk = sf.rfftn(r, **W); ph = -1.5*OM/a*rk/K2; ph[0, 0, 0] = 0
    return np.stack([sample(sf.irfftn(-1j*K*ph, s=(NG,)*3, **W), p) for K in (KX, KY, KZ)], -1)
steps = 44; A = np.linspace(a**.5, 1, steps+1)**2; t0 = time.time(); mid = None
F = force(pos, a)
for n in range(steps):
    a0, a1 = A[n], A[n+1]; am = (a0+a1)/2; da = a1-a0
    mom += F*(da/2/(a0*E(a0)))                    # dp/da = F/(a H)
    pos += mom*(da/(am**3*E(am)))                 # dx/da = p/(a^3 H)
    F = force(pos % L, a1); mom += F*(da/2/(a1*E(a1)))
    if mid is None and D(a1) >= .5: mid = pos.copy(); aM = a1
    if n % 8 == 0: print(n, round(a1, 3), round(time.time()-t0, 1), 's', flush=True)
r = sf.rfftn(cic(pos % L), **W)
rho = sf.irfftn(r*np.exp(-K2*(.42)**2/2), s=(NG,)*3, **W); rho /= rho.mean()
v = np.clip(np.log(np.maximum(rho.reshape(128, 2, 128, 2, 128, 2).mean((1, 3, 5)), .04)/.04)/np.log(200/.04), 0, 1)
print('density range', v.min(), v.mean(), v.max(), 'mid D', D(aM))
atlas = np.zeros((1024, 2048), np.uint8)
for z in range(128): atlas[z//16*128:z//16*128+128, z % 16*128:z % 16*128+128] = (v[:, :, z].T*255).astype(np.uint8)
b = io.BytesIO(); Image.fromarray(atlas).convert('RGB').save(b, 'WEBP', quality=86, method=6)
sub = np.arange(0, NP, 2); pick = lambda p: (p.reshape(NP, NP, NP, 3)[np.ix_(sub, sub, sub)]-X[np.ix_(sub, sub, sub)])/L
enc = lambda d: np.clip(np.round((d+.25)*2*65535), 0, 65535).astype('<u2').reshape(-1, 3)
m, e = pick(mid), pick(pos); print('max shift', np.abs(e).max())
order = np.random.permutation(64**3).astype(np.int64)          # shuffled so any prefix is a fair sample
raw = np.concatenate([enc(m)[order], enc(e)[order]], 1)
g64 = np.stack(np.meshgrid(*[np.arange(64)]*3, indexing='ij'), -1).reshape(-1, 3)[order].astype(np.uint8)
dens = np.clip(np.log(np.maximum(sample(rho.astype(np.float32), pos % L), .04)/.04)/np.log(200/.04), 0, 1)
dens = (dens.reshape(NP, NP, NP)[np.ix_(sub, sub, sub)].reshape(-1)[order]*255).astype(np.uint8)
e64 = lambda x: base64.b64encode(x).decode()
open('assets/web.js', 'w').write('window.UNIVERSE_WEB={\nn:64,mid:%.4f,\nshift:"%s",\ngrid:"%s",\ndensity:"data:image/webp;base64,%s"};\n' % (
    D(aM), e64(raw.tobytes()), e64(np.concatenate([g64, dens[:, None]], 1).tobytes()), e64(b.getvalue())))
if len(sys.argv) > 1:
    s = rho[:, :, :48].mean(2); Image.fromarray((np.clip(np.log(s/.05)/np.log(400), 0, 1)*255).astype(np.uint8)).resize((1024, 1024)).save(sys.argv[1]+'/web.png')
print('done', round(time.time()-t0), 's; atlas KB', len(b.getvalue())//1024)
