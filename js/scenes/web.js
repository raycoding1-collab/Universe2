// The cosmic web, from a real N-body gravity run (tools/cosmic_web.py), then all of it at once.
{
  const { V, keys, ss } = U;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let slab = null;
  U.loadWeb = async () => {
    if (slab || U.web) return;
    await U.asset('assets/web.js');
    const im = new Image(); im.src = window.UNIVERSE_WEB.density; await im.decode();
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, 2048, 1024).data; slab = new Uint8Array(128 ** 3);
    for (let z = 0; z < 128; z++) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) slab[(z * 128 + y) * 128 + x] = d[(((z >> 4) * 128 + y) * 2048 + (z & 15) * 128 + x) * 4];
  };
  const make = function* () {
    if (U.web) return;
    const gl = U.gl, W = window.UNIVERSE_WEB, tex = gl.createTexture(), T = gl.TEXTURE_3D;
    gl.bindTexture(T, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage3D(T, 4, gl.R8, 128, 128, 128);
    gl.texSubImage3D(T, 0, 0, 0, 0, 128, 128, 128, gl.RED, gl.UNSIGNED_BYTE, slab);
    for (const w of ['S', 'T', 'R']) gl.texParameteri(T, gl['TEXTURE_WRAP_' + w], gl.REPEAT);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.generateMipmap(T); yield;
    const n = W.n ** 3, S = new Uint16Array(bytes(W.shift).buffer), G = bytes(W.grid), A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { A[i * 4 + k] = (G[i * 4 + k] + .25) / W.n; B[i * 4 + k] = S[i * 6 + k] / 65535 / 2 - .25; C[i * 4 + k] = S[i * 6 + 3 + k] / 65535 / 2 - .25; }
      A[i * 4 + 3] = G[i * 4 + 3] / 255;
    }
    const up = a => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 512, 512); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 512, gl.RGBA, gl.FLOAT, a); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return { tex: t, target: gl.TEXTURE_2D }; };
    const a = up(A); yield; const b = up(B); yield; const c = up(C); yield;
    U.web = { rho: { tex, target: T }, a, b, c, n, mid: W.mid }; slab = null;
  };
  U.bake('web', make); U.bake('all', make);
  const GLOW = `uniform sampler3D uRho; uniform float uG;
// stored value is log density: .378 is the cosmic mean
vec3 glow(float v,float g,out float rho){float x=(v-.378)*g*8.517;rho=exp(min(x,7.));float w=smoothstep(.2,2.6,x),k=smoothstep(2.0,4.6,x);
  vec3 c=mix(vec3(.10,.10,.42),vec3(.42,.22,.95),w);c=mix(c,vec3(1.,.56,.26),k);c=mix(c,vec3(1.,.90,.74),smoothstep(4.2,6.,x));
  return c*(.0016*rho*rho/(1.+rho)+.016*pow(rho,.95)*w+.020*pow(rho,.98)*k);}
`;
  const vol = U.prog(GLOW + `uniform float uFar,uPulse;
void main(){vec3 d=ray(),o=uRo;float j=ign(gl_FragCoord.xy);vec3 L=vec3(0.);float A=1.;int N=int(104.*uStep+.5);
  float t=.012;for(int i=0;i<N;i++){float st0=.0055+t*.0145,st=st0/uStep;vec3 p=o+d*(t+st*j);t+=st;if(t>uFar)break;
    float lod=clamp(log2(st0*128.)-.2,0.,3.);float v=textureLod(uRho,p,lod).r;float rho;vec3 c=glow(v,uG,rho);
    if(uPulse>0.&&rho>2.){float ph=texture(uNoise,p*.35).b*3.+texture(uNoise,p*1.1+.4).a*1.2+dot(p,vec3(.5,.8,.3))*2.;float w=pow(.5+.5*sin(ph*6.-uT*1.9),18.);c*=1.+uPulse*w*vec3(3.4,3.8,5.)*smoothstep(2.,7.,rho)*smoothstep(260.,40.,rho);}
    float f=exp(-t*1.15)*smoothstep(.01,.16,t);L+=A*c*st*30.*f;A*=exp(-min(rho,60.)*st*.10);if(A<.02)break;}
  O=vec4(L+vec3(.0006,.0005,.0016),1.);}`);
  const comp = U.prog(`uniform sampler2D uV;void main(){O=vec4(texture(uV,gl_FragCoord.xy/uRes).rgb,1.);}`);
  const pts = U.sprites(`uniform sampler2D uA,uB,uC; uniform float uD,uMid;
void main(){ivec2 i=ivec2(gl_VertexID%512,gl_VertexID/512);vec4 a=texelFetch(uA,i,0);vec3 b=texelFetch(uB,i,0).xyz,c=texelFetch(uC,i,0).xyz;
  vec3 x=a.xyz+b*uD*(1.-uD)/(uMid*(1.-uMid))+c*uD*(uD-uMid)/(1.-uMid);
  vec3 r=fract(x-uRo+.5)-.5;float e=max(abs(r.x),max(abs(r.y),abs(r.z)));vec3 h=h33(ivec3(gl_VertexID,3,3));
  float v=mix(.42,a.w,smoothstep(.25,1.,uD));vec3 k=mix(vec3(.30,.36,1.),vec3(.72,.60,1.),smoothstep(.38,.58,v));k=mix(k,vec3(1.,.76,.48),smoothstep(.55,.80,v));
  float g=(.10+pow(h.x,7.)*1.9)*mix(.55,1.5,smoothstep(.35,.8,v));
  place(uRo+r,.00062,k*g*smoothstep(.5,.34,e)*smoothstep(.015,.07,length(r))*4.2,1.2);}`);
  // flight plan past the densest cluster in the box (box units; the volume repeats)
  const HUB = [.566, .145, .785], rel = l => l.map(([t, x, y, z]) => [t, [HUB[0] + x, HUB[1] + y, HUB[2] + z]]);
  const PATH = rel([[0, -.44, .24, -.42], [12, -.32, .12, -.24], [18, -.17, .06, -.20], [23, .10, -.02, -.25], [31, .46, -.16, -.62]]);
  const AIM = rel([[0, .05, .10, .20], [13, 0, 0, 0], [23, 0, 0, 0], [31, -.05, .06, .25]]);
  U.scenes.web = {
    grade: s => ({ exp: keys([[0, 1.9], [6, 1.35], [12, 1.0], [30, 1.0]], s), bloom: .06, spread: 1.05, sharp: .25 }),
    draw(to, s, x) {
      const D = keys([[0, .06], [3, .24], [7.2, .74], [11.5, 1], [31, 1]], s);
      const ro = keys(PATH, s), ta = keys(AIM, s);
      const c = U.cam({ ro, ta, fov: 58, roll: keys([[0, .35], [14, -.10], [31, .35]], s) }, x.look), q = U.volScale || 1, v = U.tmp('vol', to.w * q, to.h * q);
      U.pass(vol, v, { ...c, uT: s, uRho: U.web.rho, uG: Math.pow(D, .8), uFar: 1.9, uPulse: ss(12.5, 17, s) });
      U.pass(comp, to, { uV: v });
      U.points(pts, to, U.lite ? U.web.n / 2 : U.web.n, { ...c, uA: U.web.a, uB: U.web.b, uC: U.web.c, uD: D, uMid: U.web.mid });
    }
  };
  const ball = U.prog(GLOW + `uniform float uDot; uniform vec2 uAt; uniform float uTile;
void main(){vec3 d=ray(),o=uRo;vec2 b=sph(o,d,1.);vec3 L=vec3(0.);float A=1.;
  if(b.x<b.y&&b.y>0.){float t0=max(b.x,0.),t1=b.y;int N=int(90.*uStep+.5);float ds=(t1-t0)/float(N),j=ign(gl_FragCoord.xy);
    float lod=clamp(log2(max(ds*uStep,t0*pxa())*uTile*128.)-.6,0.,3.);
    for(int i=0;i<N;i++){vec3 p=o+d*(t0+(float(i)+j)*ds);float r=length(p);float rho;vec3 c=glow(textureLod(uRho,p*uTile+.37,lod).r,1.-.55*smoothstep(.2,1.,r),rho);
      // further out is further back in time: smoother, hotter, then the fog itself
      c=mix(c,c*vec3(1.5,.75,.55),smoothstep(.5,1.,r));L+=A*c*ds*44.*smoothstep(1.,.93,r)*smoothstep(0.,.05,distance(p,o));A*=exp(-min(rho,40.)*ds*.07);}
    if(b.x>0.||true){for(int s=0;s<2;s++){float t=s==0?b.x:b.y;if(t<0.)continue;vec3 n=o+d*t;float mu=abs(dot(n,d));float m=.62*texture(uNoise,n*1.3).r+.6*texture(uNoise,n*4.1+.3).r;
        vec3 pl=mix(vec3(.05,.16,.62),vec3(.98,.60,.26),smoothstep(-.22,.24,m));L+=(s==0?1.:A)*pl*(.0045+.62*pow(1.-mu,6.)+.030*pow(1.-mu,2.5));}}}
  float rc=length(o+d*max(-dot(o,d),0.));if(b.x>=b.y)L+=vec3(.30,.40,1.)*.05*exp(-(rc-1.)/.035)+vec3(.35,.42,1.)*.012*exp(-(rc-1.)/.25);
  vec2 q=suv()-uAt;float a=dot(q,q);L+=uDot*vec3(1.,.86,.68)*(.00016/(a+.00002)+.004*exp(-sqrt(a)*7.));
  O=vec4(L,1.);}`);
  // Outside: a guess. Other bubbles, each with its own light, until ours is one star among them.
  const others = U.prog(`in vec4 vC; in float vS; in vec3 vH;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float x=r/.72;vec3 c;
  float mu=sqrt(max(1.-x*x,0.));vec3 n=vec3(p/.72,mu);float web=pow(sat(rdg(n*.8+vH*3.)*.8+.35*rdg(n*2.1+vH)),5.);
  float in_=step(x,1.)*(.10*web+.05+.75*pow(1.-mu,4.)),halo=exp(-max(x-1.,0.)*9.)*.16*step(1.,x);
  c=vC.rgb*(in_*mix(vec3(1.),vH*1.3,.15)+halo);float pt=exp(-r*r*5.)*1.1;c=mix(vC.rgb*pt,c,smoothstep(7.,26.,vS));O=vec4(c*vC.a*smoothstep(1.,.85,r),1.);}`,
  `out vec3 vH; uniform float uShow;
void main(){vec3 h=h33(ivec3(gl_VertexID,31,5)),g=h33(ivec3(gl_VertexID,8,61));vH=g;float R=11.*exp(pow(h.x,.62)*6.6),y=h.y*2.-1.,a=h.z*6.28318;
  vec3 P=R*vec3(sqrt(1.-y*y)*cos(a),y,sqrt(1.-y*y)*sin(a)),v=(P-uRo)*uCam;float s=(.7+1.5*g.x*g.x)*uF*uM/max(v.z,1e-3)/.72,px=max(s,uM/804.*2.1);
  vec3 c=g.y<.42?vec3(.34,.52,1.):g.y<.64?vec3(1.,.70,.40):g.y<.86?vec3(.56,.40,1.):vec3(.86,.90,1.);
  vec3 us=-uRo*uCam;float clear=v.z>us.z?1.:smoothstep(1.,1.7,length(v.xy/v.z-us.xy/us.z)/(1.3/us.z+2.2/v.z));
  gl_Position=v.z<.5?vec4(9.,9.,9.,1.):vec4((v.xy*uF-uJit*v.z)*uM/uRes,0.,v.z);gl_PointSize=min(px,1000.);vS=px*804./uM;
  vC=vec4(c*mix(.22+1.1*pow(g.z,6.),.46,smoothstep(6.,24.,vS)),clear*uShow*smoothstep(.5,6.,v.z)*pow(min(s/px,1.),.20));}`);
  U.scenes.all = {
    grade: s => ({ exp: keys([[0, 1], [10, 1.05], [24, 1.1]], s), bloom: .05, streak: .03 }),
    draw(to, s, x) {
      const dist = Math.exp(keys([[0, Math.log(.75)], [5, Math.log(2.1)], [10, Math.log(3.6)], [15, Math.log(26)], [19.5, Math.log(900)], [26, Math.log(5000)]], s));
      const at = U.dawnAt(Math.max(0, s - 21)), k = ss(11, 19.5, s), aim = [at[0] * k, at[1] * k];
      const ro = V.sph(dist, .5 + s * .055, .22), f = 1 / Math.tan(25 * Math.PI / 180), c0 = U.cam({ ro, ta: [0, 0, 0], fov: 50 }, x.look), C = c0.uCam;
      // swing the lens so the sphere drifts to where the Sun will rise
      const fw = V.norm(V.sub(V.sub(V.mul(C.slice(6), f), V.mul(C.slice(0, 3), aim[0])), V.mul(C.slice(3, 6), aim[1])));
      const c = U.cam({ ro, ta: V.add(ro, fw), fov: 50 });
      U.pass(ball, to, { ...c, uT: s, uRho: U.web.rho, uG: 1, uTile: 1.25, uDot: ss(12.5, 18, s) * ss(25.2, 22.5, s), uAt: aim });
      if (s > 9) U.points(others, to, 5200, { ...c, uShow: ss(9.2, 14, s) });
    }
  };
}
