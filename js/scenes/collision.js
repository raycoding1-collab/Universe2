// Two spirals fall together. 131,072 stars are integrated through the moving gravity of both
// galaxies on the GPU, saved as keyframes, and replayed, so the film can be scrubbed.
{
  const { V, keys, ss } = U, KEYS = 56, STEPS = 1120, TEND = 33.6, DT = TEND / STEPS;
  const M1 = 1, M2 = .82, EPS = .9;
  // orbit of the two centres, with dynamical friction
  const path = (() => {
    const out = []; let d = [7.6, 1.3, 2.2], v = [-.50, .05, .18];
    const acc = (d, v) => { const r = V.len(d) + 1e-6, a = V.mul(d, -(M1 + M2) / (r * (r + EPS) ** 2)); return V.add(a, V.mul(v, -.42 / (1 + (r / 1.5) ** 3) - .0)); };
    for (let i = 0; i <= STEPS; i++) { out.push(d); for (let k = 0; k < 4; k++) { const h = DT / 4; v = V.add(v, V.mul(acc(d, v), h / 2)); d = V.add(d, V.mul(v, h)); v = V.add(v, V.mul(acc(d, v), h / 2)); } }
    return out;
  })();
  const c1 = i => V.mul(path[Math.min(STEPS, i)], -M2 / (M1 + M2)), c2 = i => V.mul(path[Math.min(STEPS, i)], M1 / (M1 + M2));
  U.mergeAt = path.findIndex(p => V.len(p) < .05) * DT;
  const SET = `uniform vec3 uC1,uC2,uV1,uV2; const float M1=1.,M2=.82,EPS=.9;
vec3 acc(vec3 p){vec3 a=p-uC1,b=p-uC2;float r=sqrt(dot(a,a)+.0025),s=sqrt(dot(b,b)+.0025);return -M1*a/(r*(r+EPS)*(r+EPS))-M2*b/(s*(s+EPS)*(s+EPS));}
`;
  const init = U.prog(SET + `uniform float uWhat;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);bool g=i.y*2>=int(uRes.y);vec3 h=h33(ivec3(i,4)),k=h33(ivec3(i,9));
  float r=min(-.52*log(1.-.97*h.x),2.1)*(g?.92:1.08)+.015;float a=h.y*6.28318;
  float arm=a-log(r+.12)*2.6;r=r;a-=.30*sin(2.*arm)*smoothstep(.15,.5,r);
  vec3 n=g?normalize(vec3(.62,.62,-.48)):normalize(vec3(-.22,.95,.20));vec3 e=normalize(cross(n,vec3(.2,.1,1.))),f=cross(n,e);
  vec3 q=r*(cos(a)*e+sin(a)*f)+n*(k.x+k.y+k.z-1.5)*(.05+.14*exp(-r*5.));float M=g?M2:M1;
  float vc=sqrt(M*r)/(r+EPS)*(1.+.05*(k.z-.5));vec3 v=vc*(-sin(a)*e+cos(a)*f)*(g?-1.:1.);
  O=uWhat<.5?vec4((g?uC2:uC1)+q,r):vec4((g?uV2:uV1)+v,g?1.:0.);}`);
  const kick = U.prog(SET + `uniform sampler2D uP,uV; uniform float uDt;void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 v=texelFetch(uV,i,0);O=vec4(v.xyz+acc(texelFetch(uP,i,0).xyz)*uDt,v.w);}`);
  const drift = U.prog(`uniform sampler2D uP,uV; uniform float uDt;void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(uP,i,0);O=vec4(p.xyz+texelFetch(uV,i,0).xyz*uDt,p.w);}`);
  const copy = U.prog(`uniform sampler2D uP;void main(){O=texelFetch(uP,ivec2(gl_FragCoord.xy),0);}`);
  U.bake('collision', function* () {
    const gl = U.gl, w = 512, h = U.lite ? 128 : 256, full = !!gl.getExtension('EXT_color_buffer_float'), o = { full, near: 1 };
    let p0 = U.target(w, h, o), p1 = U.target(w, h, o), v0 = U.target(w, h, o), v1 = U.target(w, h, o);
    const arr = gl.createTexture(), fbo = gl.createFramebuffer(), T = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(T, arr); gl.texStorage3D(T, 1, gl.RGBA16F, w, h, KEYS + 1);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, k, v);
    const vel = (f) => V.mul(V.sub(f(1), f(0)), 1 / DT), at = i => ({ uC1: c1(i), uC2: c2(i), uV1: vel(c1), uV2: vel(c2) });
    U.pass(init, p0, { ...at(0), uWhat: 0 }); U.pass(init, v0, { ...at(0), uWhat: 1 });
    const every = STEPS / KEYS;
    for (let i = 0; i <= STEPS; i++) {
      if (i % every === 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, arr, 0, i / every); U.pass(copy, { w, h, fbo }, { uP: p0 }); }
      if (i === STEPS) break;
      U.pass(kick, v1, { ...at(i), uP: p0, uV: v0, uDt: DT / 2 }); U.pass(drift, p1, { uP: p0, uV: v1, uDt: DT }); U.pass(kick, v0, { ...at(i + 1), uP: p1, uV: v1, uDt: DT / 2 });
      [p0, p1] = [p1, p0]; if (i % 40 === 39) yield;
    }
    [p0, p1, v0, v1].forEach(U.free); U.dance = { tex: arr, target: T, w, h };
  });
  const LOAD = `uniform sampler2DArray uK; uniform float uKt; uniform ivec2 uDim; uniform float uBurst;
vec4 P;float gal;vec3 pos(int id){ivec2 i=ivec2(id%uDim.x,id/uDim.x);float k=clamp(uKt,0.,${KEYS}.-.001);int a=int(k);float f=fract(k);
  P=texelFetch(uK,ivec3(i,a),0);vec3 p1=P.xyz,p2=texelFetch(uK,ivec3(i,a+1),0).xyz,p0=texelFetch(uK,ivec3(i,max(a-1,0)),0).xyz,p3=texelFetch(uK,ivec3(i,min(a+2,${KEYS})),0).xyz;
  if(a==0)p0=2.*p1-p2;gal=float(i.y*2>=uDim.y);
  return .5*(2.*p1+(p2-p0)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(3.*p1-3.*p2+p3-p0)*f*f*f);}
vec3 tone(vec3 h){float r=P.w;vec3 old=mix(vec3(1.,.62,.32),vec3(1.,.82,.60),h.x),yn=mix(vec3(.34,.54,1.),vec3(.70,.84,1.),h.x);
  vec3 c=mix(old,yn,smoothstep(.25,.95,r+.45*(h.y-.5)));if(h.z>.955&&r>.3)c=vec3(1.,.24,.42)*2.2;return mix(c,c*vec3(1.08,.95,.80),gal);}
`;
  const pts = U.sprites(LOAD + `void main(){int id=gl_VertexID;vec3 p=pos(id),h=h33(ivec3(id,6,1)),k=h33(ivec3(id,8,8));float b=.16+pow(k.x,18.)*7.;
  vec3 c=tone(h);c*=mix(1.,1.+2.2*uBurst,smoothstep(.2,.8,P.w));place(p,.010,c*b*.75*(.25+.75*smoothstep(.05,.5,P.w)),1.25);}`);
  const gas = U.sprites(LOAD + `void main(){int id=gl_VertexID*7;vec3 p=pos(id),h=h33(ivec3(id,6,1));float s=.05+.13*h.y*h.y;vec3 c=tone(vec3(h.xy,h.z>.9?.99:.5));place(p,s*2.,c*(.0021+.0030*uBurst)*(.35+1.1*smoothstep(.1,.7,P.w)),1.);}`);
  const back = U.prog(`uniform vec4 uN[2];void main(){vec3 d=ray();vec3 g=stars(d,pxa())*.12;
  for(int i=0;i<3;i++){float G=i==0?16.:i==1?40.:110.;int f;vec2 u=(cface(d,f).xy*.5+.5)*G;ivec2 c=ivec2(floor(u));vec3 h=h33(ivec3(c,f+20+i));if(h.z>.55)continue;vec3 k=h33(ivec3(c,f+120+i));vec2 q=rot(k.x*6.28)*(fract(u)-.25-.5*h.xy);q.y*=1.+3.*k.y;float s=.010+.045*k.z*k.z;float r=length(q);
    g+=mix(vec3(1.,.70,.44),vec3(.50,.68,1.),k.x)*(exp(-r/s*1.5)*.09+exp(-r*r/(s*s*.05))*.12)*(.4+k.y);}
  for(int i=0;i<2;i++){vec3 w=uN[i].xyz-uRo;float dd=length(w),a=acos(clamp(dot(d,w/dd),-1.,1.))*dd;g+=uN[i].w*vec3(1.,.80,.56)*(.0016/(a*a+.0016)*.8+.016*exp(-a*3.4));}
  O=vec4(g,1.);}`);
  const add = U.prog(`uniform sampler2D uV;void main(){O=vec4(texture(uV,gl_FragCoord.xy/uRes).rgb,1.);}`);
  U.scenes.collision = {
    grade: () => ({ exp: 1.1, bloom: .05, sharp: .25 }),
    draw(to, s, x) {
      const T = keys([[0, 3.2], [23.4, 32.6]], 0) + (32.6 - 3.2) * (s / 23.4), i = T / DT, i0 = Math.floor(i), f = i - i0;
      const A = V.mix(c1(i0), c1(i0 + 1), f), B = V.mix(c2(i0), c2(i0 + 1), f), sep = V.len(V.sub(A, B));
      const az = keys([[0, .35], [23.4, 1.55]], s), el = keys([[0, .95], [9, .62], [16, .80], [23.4, 1.05]], s), r = keys([[0, 7.6], [5, 6.0], [10, 6.4], [16, 6.6], [23.4, 3.6]], s);
      const ro = V.sph(r, az, el), c = U.cam({ ro, ta: V.mul(V.add(A, B), .3 * ss(12, 0, s)), fov: 50, roll: keys([[0, -.25], [23.4, .18]], s) }, x.look);
      const near = Math.exp(-((sep - .8) ** 2) / 1.2) * ss(4, 9, s), P = { ...c, uK: U.dance, uKt: T / TEND * KEYS, uDim: [U.dance.w, U.dance.h], uBurst: near };
      U.pass(back, to, { ...c, uN: [...A, 1, ...B, .85] });
      const g = U.tmp('gas', to.w / 2, to.h / 2); U.clear(g); U.points(gas, g, Math.floor(U.dance.w * U.dance.h / 7), P); U.pass(add, to, { uV: g }, true);
      U.points(pts, to, U.dance.w * U.dance.h, P);
    }
  };
}
