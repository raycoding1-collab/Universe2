// Small WebGL2 layer: programs, render targets, passes, and the shared GLSL.
window.U = { scenes: {}, bakes: [] };
U.bake = (id, fn) => U.bakes.push({ id, fn });   // id: the shot that needs it, null for all
{
  const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp samplerCube; precision highp sampler2DArray;
#define PI 3.14159265359
#define sat(x) clamp(x,0.,1.)
uniform vec2 uRes;      // target size, px
uniform float uM;       // px per unit of screen space
uniform float uF;       // focal length
uniform float uT;       // seconds into this shot
uniform float uFr;      // frame counter for dithering
uniform vec2 uJit;      // sub-pixel shift of the whole picture, screen units
uniform float uStep;    // share of the full march each volume takes; the offline renderer averages several
uniform mat3 uCam;      // right, up, forward
uniform vec3 uRo;       // camera position
uniform sampler3D uNoise; // r: perlin fbm, g: worley fbm, b: perlin, a: perlin
uniform samplerCube uSky;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h33(ivec3 p){return vec3(pcg(uvec3(p)))/4294967295.;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d);vec3 q=o-b*d;float h=r*r-dot(q,q);if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// black-body tint, k in thousands of kelvin, peak-normalised
vec3 bb(float k){float t=k*10.;vec3 c;
  c.r=t<66.?1.:1.292936*pow(t-60.,-.1332047592);
  c.g=t<66.?.39008158*log(t)-.63184144:1.12989086*pow(t-60.,-.0755148492);
  c.b=t>=66.?1.:(t<19.?0.:.54320679*log(t-10.)-1.19625409);
  c=sat(c);return c*c;}
`;
  const FRAG = COMMON + `out vec4 O;
float ign(vec2 p){p+=5.588238*mod(uFr,64.);return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 suv(){return (2.*gl_FragCoord.xy-uRes)/uM+uJit;}
vec3 ray(){return normalize(uCam*vec3(suv(),uF));}
float pxa(){return 2./(uM*uF);}   // angle of one pixel
float fbm(vec3 p){return texture(uNoise,p).r;}
float fbm2(vec3 p){return texture(uNoise,p).r+.35*texture(uNoise,p*3.7+.31).r;}
float rdg(vec3 p){return 1.-abs(texture(uNoise,p).r)*2.;}
vec3 cface(vec3 d,out int f){vec3 a=abs(d);vec2 u;
  if(a.x>=a.y&&a.x>=a.z){u=d.yz/a.x;f=d.x>0.?0:1;}else if(a.y>=a.z){u=d.zx/a.y;f=d.y>0.?2:3;}else{u=d.xy/a.z;f=d.z>0.?4:5;}
  return vec3(atan(u)*1.27323954,0.);}
// one star per cell of a cube-mapped grid; flux is conserved as pixels change size
vec3 starLayer(vec3 d,float G,float w,float gain,int seed){int f;vec2 g=(cface(d,f).xy*.5+.5)*G;ivec2 c=ivec2(floor(g));
  vec3 h=h33(ivec3(c,f*31+seed)),k=h33(ivec3(c,f*31+seed+7919));
  vec2 dl=(fract(g)-.2-.6*h.xy)/G*1.5708;
  float b=gain*max(pow(h.z+.0004,-.95)-1.,0.);
  float I=b*exp(-dot(dl,dl)/(w*w));
  return I*mix(bb(mix(3.,6.,k.x)),bb(mix(7.,16.,k.x)),step(.45,k.y));}
vec3 stars(vec3 d,float w){w=max(w*.75,2e-4);
  return starLayer(d,30.,w,.035,1)+starLayer(d,64.,w,.010,2)+starLayer(d,150.,w,.0035,3);}
vec3 sky(vec3 d,float w){return texture(uSky,d).rgb+stars(d,w);}
`;
  const VERT = COMMON + `out vec4 vC; out float vS;
float V01(int i){return h33(ivec3(i,17,3)).x;}
void place(vec3 w,float r,vec3 c,float minPx){vec3 v=(w-uRo)*uCam;
  float s=r*uF*uM/max(v.z,1e-6);            // sprite diameter, px
  float k=s/max(s,minPx); s=max(s,minPx);
  gl_Position=vec4((v.xy*uF-uJit*v.z)*uM/uRes,0.,v.z);
  gl_PointSize=min(s,512.); vC=vec4(c*k*k,1.); vS=s;
  if(v.z<=1e-5)gl_Position=vec4(9.,9.,9.,1.);}
`;
  const SPRITE = FRAG + `in vec4 vC; in float vS;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;
  float a=exp(-r*4.)-.0183; O=vec4(vC.rgb*a*vC.a,1.);}`;
  const FULL = `#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`;

  U.jit = [0, 0]; U.step = 1;
  let gl, par, vao, unit = 0;
  const live = [];

  U.start = canvas => {
    gl = U.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!U.offline });
    if (!gl) return false;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
    gl.getExtension('EXT_float_blend');
    par = gl.getExtension('KHR_parallel_shader_compile');
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.DITHER);
    return true;
  };

  // Programs are declared up front, compiled in the background, linked on first use.
  U.prog = (fs, vs) => { const p = { fs, vs, h: null, u: null }; live.push(p); return p; };
  U.sprites = vs => U.prog(null, vs);
  U.programs = live;
  U.compile = p => {
    if (p.h) return;
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    p.v = mk(gl.VERTEX_SHADER, p.vs ? VERT + p.vs : FULL);
    p.f = mk(gl.FRAGMENT_SHADER, p.fs ? FRAG + p.fs : SPRITE);
    p.h = gl.createProgram(); gl.attachShader(p.h, p.v); gl.attachShader(p.h, p.f); gl.linkProgram(p.h);
  };
  U.ready = p => { U.compile(p); return p.u || !par || gl.getProgramParameter(p.h, par.COMPLETION_STATUS_KHR); };
  const link = p => {
    U.compile(p);
    if (p.u) return;
    if (!gl.getProgramParameter(p.h, gl.LINK_STATUS))
      throw new Error((gl.getShaderInfoLog(p.v) || '') + (gl.getShaderInfoLog(p.f) || '') + gl.getProgramInfoLog(p.h));
    p.u = {};
    const n = gl.getProgramParameter(p.h, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p.h, i), k = a.name.replace('[0]', ''); p.u[k] = { l: gl.getUniformLocation(p.h, a.name), t: a.type, n: a.size }; }
  };
  const put = (u, v) => {
    switch (u.t) {
      case gl.FLOAT: u.n > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, false, v); break;
      case gl.INT_VEC2: gl.uniform2iv(u.l, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(u.l, v); break;
      default: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.target || gl.TEXTURE_2D, v.tex); gl.uniform1i(u.l, unit++);
    }
  };
  const use = (p, to, uni) => {
    link(p); gl.useProgram(p.h); unit = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null);
    const w = to ? to.w : gl.drawingBufferWidth, h = to ? to.h : gl.drawingBufferHeight;
    gl.viewport(0, 0, w, h);
    const all = { uRes: [w, h], uM: U.span(w, h), uNoise: U.noise, uSky: U.skyMap, uFr: U.frame || 0, uJit: U.jit, uStep: U.step, ...uni };
    for (const k in p.u) if (all[k] !== undefined && all[k] !== null) put(p.u[k], all[k]);
  };
  // screen unit: the frame height, but never let a tall phone crop the subject
  U.span = (w, h) => Math.min(h, w / 1.25);
  U.pass = (p, to, uni, add) => {
    use(p, to, uni);
    if (add) { gl.enable(gl.BLEND); gl.blendFunc(add === 'over' ? gl.ONE : gl.ONE, add === 'over' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
  };
  U.points = (p, to, n, uni, mode) => {
    use(p, to, uni); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(mode === undefined ? gl.POINTS : mode, 0, n); gl.disable(gl.BLEND);
  };
  U.strips = (p, to, verts, count, uni) => {
    use(p, to, uni); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, verts, count); gl.disable(gl.BLEND);
  };
  U.target = (w, h, o = {}) => {
    const t = { w: Math.max(1, w | 0), h: Math.max(1, h | 0), tex: gl.createTexture(), fbo: gl.createFramebuffer(), target: gl.TEXTURE_2D };
    const full = o.full, mips = o.mips ? Math.floor(Math.log2(Math.max(t.w, t.h))) + 1 : 1;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texStorage2D(gl.TEXTURE_2D, mips, full ? gl.RGBA32F : o.byte ? gl.RGBA8 : gl.RGBA16F, t.w, t.h);
    const f = o.near ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrapT ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    return t;
  };
  U.free = t => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } };
  U.clear = (t, r = 0, g = 0, b = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
  U.mips = t => { gl.bindTexture(t.target, t.tex); gl.generateMipmap(t.target); };
  U.image = src => new Promise((ok, no) => {
    const im = new Image(); im.onerror = no;
    im.onload = () => {
      const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      const an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      ok({ tex, target: gl.TEXTURE_2D });
    };
    im.src = src;
  });

  // The big data files are plain scripts, so the film also runs from a folder on disk.
  const asked = {};
  U.asset = src => asked[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src)); document.head.append(s); });
  U.loadMaps = async () => { await U.asset('assets/maps.js'); U.maps = {}; await Promise.all(Object.entries(window.UNIVERSE_MAPS).map(async ([k, v]) => { U.maps[k] = await U.image(v); })); window.UNIVERSE_MAPS = null; };

  // ---- baked volumes ----------------------------------------------------
  const noiseFs = U.prog(`uniform float uZ; uniform float uN;
vec3 g3(ivec3 c,int p,int s){c=((c%p)+p)%p;return normalize(h33(c+ivec3(s*131,s*17,s*59))*2.-1.);}
float per(vec3 x,int p,int s){x*=float(p);ivec3 i=ivec3(floor(x));vec3 f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;
  for(int k=0;k<8;k++){ivec3 o=ivec3(k&1,(k>>1)&1,(k>>2)&1);vec3 w=mix(1.-u,u,vec3(o));r+=w.x*w.y*w.z*dot(g3(i+o,p,s),f-vec3(o));}return r*1.6;}
float wor(vec3 x,int p,int s){x*=float(p);ivec3 i=ivec3(floor(x));vec3 f=fract(x);float d=9.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ivec3 o=ivec3(a,b,c);vec3 q=vec3(o)+h33((((i+o)%p)+p)%p+ivec3(s*97,s,s*7))-f;d=min(d,dot(q,q));}
  return 1.-sat(sqrt(d));}
void main(){vec3 x=vec3(gl_FragCoord.xy/uN,uZ);
  float f=per(x,4,1)+.5*per(x,8,2)+.25*per(x,16,3)+.125*per(x,32,4)+.06*per(x,48,5);
  float w=wor(x,6,1)*.6+wor(x,12,2)*.27+wor(x,24,3)*.13;
  O=vec4(f*.72,w,per(x,8,9),per(x,8,23));}`);
  U.bake(null, function* () {
    const N = U.lite ? 64 : 128, tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_3D, tex); gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA16F, N, N, N);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of ['S', 'T', 'R']) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + w], gl.REPEAT);
    for (let z = 0; z < N; z++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, z);
      U.pass(noiseFs, { w: N, h: N, fbo }, { uZ: (z + .5) / N, uN: N });
      if (z % 16 === 15) yield;
    }
    U.noise = { tex, target: gl.TEXTURE_3D }; U.mips(U.noise);
  });
  // A faint galactic band for every sky in the film.
  const skyFs = U.prog(`uniform mat3 uFace; uniform float uN;
void main(){vec2 u=gl_FragCoord.xy/uN*2.-1.;vec3 d=normalize(uFace*vec3(u,1.));
  vec3 n=normalize(vec3(.35,.86,-.37)),c=normalize(cross(n,vec3(0.,.2,1.)));
  float b=dot(d,n),l=dot(d,c);
  vec3 q=d*.7;q+=.03*vec3(texture(uNoise,q*3.).b,texture(uNoise,q*3.+.4).b,texture(uNoise,q*3.+.7).b);
  float bb_=b+.05*fbm(q*.9);
  float disc=exp(-bb_*bb_/.012)*(.25+.75*smoothstep(-.9,1.,l)),bul=exp(-(b*b/.02+(1.-l)*3.2));
  float cl=.5+.8*fbm(q*2.3)+.6*fbm(q*7.1)+.5*fbm(q*17.);
  float du=smoothstep(.0,.55,fbm(q*2.1+.2)+.45*fbm(q*6.3)+.3*fbm(q*15.)+.30-abs(bb_)*4.5)*exp(-bb_*bb_/.008);
  vec3 col=vec3(.55,.66,1.)*disc*max(cl,.05)*.016+vec3(1.,.78,.52)*(bul*.07+disc*bul*.07)*max(cl,.25);
  col+=vec3(1.,.20,.32)*.006*disc*smoothstep(.4,.9,fbm(q*4.3+.6));
  col*=mix(vec3(1.),vec3(.16,.09,.06),sat(du*1.2));
  col+=vec3(.0004,.0006,.0012);
  O=vec4(col*.9,1.);}`);
  U.bake(null, function* () {
    const N = 512, tex = gl.createTexture(), fbo = gl.createFramebuffer(), T = gl.TEXTURE_CUBE_MAP;
    gl.bindTexture(T, tex); gl.texStorage2D(T, 1, gl.RGBA16F, N, N);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const F = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
    for (let i = 0; i < 6; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, tex, 0);
      U.pass(skyFs, { w: N, h: N, fbo }, { uFace: F[i], uN: N }); yield;
    }
    U.skyMap = { tex, target: T };
  });

  // ---- small vector kit -------------------------------------------------
  const V = U.V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]), norm: a => V.mul(a, 1 / (V.len(a) || 1)),
    mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    sph: (r, az, el) => [r * Math.cos(el) * Math.sin(az), r * Math.sin(el), r * Math.cos(el) * Math.cos(az)],
    rotAx: (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = V.cross(k, v), d = V.dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; },
  };
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  U.ss = (a, b, x) => { x = U.clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  U.sss = (a, b, x) => { x = U.clamp((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
  // smooth keyframes: [[t, value], ...] with monotone-ish cubic easing through the points
  U.keys = (k, t) => {
    if (t <= k[0][0]) return k[0][1]; const n = k.length - 1; if (t >= k[n][0]) return k[n][1];
    let i = 0; while (t > k[i + 1][0]) i++;
    const arr = Array.isArray(k[0][1]);
    const f = c => {
      const P = j => { const v = k[U.clamp(j, 0, n)][1]; return arr ? v[c] : v; }, T = j => k[U.clamp(j, 0, n)][0];
      const slope = j => {
        if (j <= 0 || j >= n) return 0;
        const a = (P(j) - P(j - 1)) / (T(j) - T(j - 1)), b = (P(j + 1) - P(j)) / (T(j + 1) - T(j));
        return a * b <= 0 ? 0 : 2 * a * b / (a + b);
      };
      const h = T(i + 1) - T(i), x = (t - T(i)) / h, x2 = x * x, x3 = x2 * x;
      return (2 * x3 - 3 * x2 + 1) * P(i) + (x3 - 2 * x2 + x) * h * slope(i) + (3 * x2 - 2 * x3) * P(i + 1) + (x3 - x2) * h * slope(i + 1);
    };
    return arr ? k[0][1].map((_, c) => f(c)) : f(0);
  };
  U.cam = (c, look) => {
    let f = V.norm(V.sub(c.ta, c.ro)), up = c.up || [0, 1, 0];
    let r = V.norm(V.cross(f, up)), u = V.cross(r, f);
    if (c.roll) { const a = V.rotAx(r, f, c.roll); u = V.rotAx(u, f, c.roll); r = a; }
    if (look && (look[0] || look[1])) { f = V.rotAx(f, u, look[0]); r = V.rotAx(r, u, look[0]); f = V.rotAx(f, r, look[1]); u = V.rotAx(u, r, look[1]); }
    return { uCam: [...r, ...u, ...f], uRo: c.ro, uF: 1 / Math.tan((c.fov || 50) * Math.PI / 360) };
  };
}
