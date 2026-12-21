// Runs the timeline: picks the shots for a moment, renders them in HDR, joins and grades them.
{
  const TL = window.UNIVERSE_TIMELINE, END = window.UNIVERSE_END, { clamp, ss } = U;
  TL.forEach((s, i) => { s.end = i + 1 < TL.length ? TL[i + 1].at : END; s.dur = s.end - s.at; });

  const joinFs = U.prog(`uniform sampler2D uA,uB,uH; uniform vec4 uZ; uniform vec4 uW; uniform vec3 uFlash; uniform float uHist; uniform vec2 uC;
vec3 tap(sampler2D s,vec2 uv,float z,float b){vec2 c=.5+uC;
  if(b<.001)return texture(s,c+(uv-c)*z).rgb;
  vec3 a=vec3(0.);float j=ign(gl_FragCoord.xy);
  for(int i=0;i<12;i++){float k=(float(i)+j)/12.;a+=texture(s,c+(uv-c)*z*(1.-b*k)).rgb;}return a/12.;}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 c=vec3(0.);
  if(uW.x>0.)c+=uW.x*tap(uA,uv,uZ.x,uZ.z);
  if(uW.y>0.)c+=uW.y*tap(uB,uv,uZ.y,uZ.w);
  c+=uFlash; c=min(max(c,0.),vec3(600.)); if(any(isnan(c)))c=vec3(0.);
  if(uHist>0.)c=mix(c,texture(uH,uv).rgb,uHist);
  O=vec4(c,1.);}`);
  const downFs = U.prog(`uniform sampler2D uA; uniform float uFirst;
vec3 t(vec2 u,vec2 o){return texture(uA,u+o).rgb;}
vec3 k(vec3 c){return uFirst>.5?c/(1.+lum(c)*.06):c;}
void main(){vec2 u=gl_FragCoord.xy/uRes,p=1./vec2(textureSize(uA,0));
  vec3 a=k(t(u,p*vec2(-1.,-1.)))+k(t(u,p*vec2(1.,-1.)))+k(t(u,p*vec2(-1.,1.)))+k(t(u,p*vec2(1.,1.)));
  vec3 b=k(t(u,p*vec2(-2.,-2.)))+k(t(u,p*vec2(2.,-2.)))+k(t(u,p*vec2(-2.,2.)))+k(t(u,p*vec2(2.,2.)));
  vec3 c=k(t(u,p*vec2(0.,-2.)))+k(t(u,p*vec2(0.,2.)))+k(t(u,p*vec2(-2.,0.)))+k(t(u,p*vec2(2.,0.)));
  O=vec4(a*.125+b*.03125+c*.0625+k(t(u,vec2(0.)))*.125,1.);}`);
  const upFs = U.prog(`uniform sampler2D uA,uB; uniform float uK;
void main(){vec2 u=gl_FragCoord.xy/uRes,p=1./vec2(textureSize(uB,0));vec3 s=texture(uB,u).rgb*4.;
  for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 e=vec2(cos(a),sin(a));s+=2.*texture(uB,u+p*e).rgb;s+=texture(uB,u+p*(e+e.yx*vec2(-1.,1.))).rgb;}
  O=vec4(texture(uA,u).rgb+uK*s/16.,1.);}`);
  const streakFs = U.prog(`uniform sampler2D uA; uniform float uS;
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 s=vec3(0.);float w=0.;float px=uS/float(textureSize(uA,0).x);
  for(int i=-7;i<=7;i++){float x=float(i),k=exp(-x*x/18.);vec3 c=texture(uA,u+vec2(x*px,0.)).rgb;s+=k*c;w+=k;}O=vec4(s/w,1.);}`);
  const gradeFs = U.prog(`uniform sampler2D uA,uB,uS; uniform vec4 uG; uniform float uExp,uGrain,uFade;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;
  v=(v*(v+.0245786))/(v*(.983729*v+.4329510)+.238081);
  return sat(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v);}
void main(){vec2 u=gl_FragCoord.xy/uRes,q=u-.5,e=q*uRes/max(uRes.x,uRes.y);float r2=dot(e,e);
  vec2 ca=q*r2*uG.x;
  vec3 c=vec3(texture(uA,u+ca).r,texture(uA,u).g,texture(uA,u-ca).b);
  vec2 px=1./vec2(textureSize(uA,0));
  vec3 nb=(texture(uA,u+px*vec2(1.,0.)).rgb+texture(uA,u-px*vec2(1.,0.)).rgb+texture(uA,u+px*vec2(0.,1.)).rgb+texture(uA,u-px*vec2(0.,1.)).rgb)*.25;
  c=max(c+clamp(c-nb,-c,c)*uG.w,vec3(0.));
  vec3 b=texture(uB,u).rgb;
  c=c+b*uG.y; c+=texture(uS,u).rgb*vec3(.35,.6,1.)*uG.z;
  c*=uExp*(1.-1.15*r2);
  c=aces(c*1.25);
  c=max(mix(vec3(lum(c)),c,1.10),0.);
  c=pow(c,vec3(1./2.2));
  vec3 g=h33(ivec3(gl_FragCoord.xy,int(uFr)))-.5;
  c+=g.x*uGrain*(1.-.6*lum(c))+(g-.5*g.yzx)/255.;
  O=vec4(c*uFade,1.);}`);

  let T = null;
  const tmp = {};
  U.tmp = (name, w, h, o) => {
    let t = tmp[name]; w = Math.max(1, w | 0); h = Math.max(1, h | 0);
    if (!t || t.w !== w || t.h !== h) { U.free(t); t = tmp[name] = U.target(w, h, o); }
    return t;
  };
  const alloc = (w, h) => {
    if (T && T.w === w && T.h === h) return;
    if (T) [T.a, T.b, T.j0, T.j1, T.st0, T.st1, ...T.d, ...T.u].forEach(U.free);
    T = { w, h, a: U.target(w, h), b: U.target(w, h), j0: U.target(w, h), j1: U.target(w, h), d: [], u: [], fresh: true };
    let x = w, y = h;
    for (let i = 0; i < 7; i++) { x = Math.ceil(x / 2); y = Math.ceil(y / 2); T.d.push(U.target(x, y)); T.u.push(U.target(x, y)); }
    T.st0 = U.target(w / 8, h / 8); T.st1 = U.target(w / 8, h / 8);
  };

  // Which shots are on screen at time t, and how they are joined.
  const plan = t => {
    let i = TL.length - 1; while (i > 0 && t < TL[i].at) i--;
    const b = TL[i], s = t - b.at, P = { b, sb: s, W: [0, 1], Z: [1, 1, 0, 0], F: [0, 0, 0], C: [0, 0] };
    if (i > 0 && s < b.len) {
      const x = s / b.len, a = TL[i - 1]; P.a = a; P.sa = t - a.at;
      const e = ss(0, 1, x);
      if (b.cut === 'fade') P.W = [1 - e, e];
      if (b.cut === 'black') P.W = [ss(.5, 0, x), ss(.4, 1, x)];
      if (b.cut === 'white') { P.W = [ss(.55, .2, x), ss(.35, .7, x)]; const f = ss(0, .42, x) * ss(1, .42, x); P.F = [f * 9, f * 8, f * 6.6]; }
      if (b.cut === 'zoom') {
        // leave by falling backwards: the old shot shrinks towards the point where the new one opens
        P.W = [ss(.80, .25, x), ss(.15, .85, x)];
        P.Z = [1 + 1.6 * x * x, .55 + .45 * (1 - (1 - x) ** 3), .30 * ss(0, .8, x), .30 * ss(1, .1, x)];
      }
    }
    return P;
  };
  U.plan = plan;

  // Render the film at time t into the canvas. w,h: internal resolution.
  U.render = (t, w, h, o = {}) => {
    alloc(w, h);
    const P = plan(t), S = U.scenes, look = o.look;
    const shot = (def, s, to) => { const sc = S[def.id]; sc.draw(to, s, { dur: def.dur, look, t }); };
    if (P.a && P.W[0] > 0) shot(P.a, P.sa, T.a);
    if (P.W[1] > 0) shot(P.b, P.sb, T.b);
    const sc = S[P.b.id], g = { ...U.grade, ...(sc.grade ? sc.grade(P.sb) : null) };
    if (P.a && S[P.a.id].grade) { const ga = { ...U.grade, ...S[P.a.id].grade(P.sa) }, m = P.W[1] / (P.W[0] + P.W[1] || 1); for (const k in g) g[k] = U.lerp(ga[k], g[k], m); }
    const hist = T.fresh || o.cut ? 0 : (o.hist ?? .0);
    U.pass(joinFs, T.j1, { uA: T.a, uB: T.b, uH: T.j0, uW: [P.W[0], P.W[1], 0, 0], uZ: P.Z, uFlash: P.F, uHist: hist, uC: P.C });
    T.fresh = false; [T.j0, T.j1] = [T.j1, T.j0];
    if (o.sum) { U.pass(U.copyFs, o.sum, { uA: T.j0, uK: o.k }, true); if (!o.last) return; U.pass(U.copyFs, T.j0, { uA: o.sum, uK: 1 }); }
    let src = T.j0;
    T.d.forEach((d, i) => { U.pass(downFs, d, { uA: src, uFirst: i ? 0 : 1 }); src = d; });
    let up = T.d[6];
    for (let i = 5; i >= 0; i--) { U.pass(upFs, T.u[i], { uA: T.d[i], uB: up, uK: g.spread }); up = T.u[i]; }
    U.pass(streakFs, T.st0, { uA: T.d[2], uS: 1.6 }); U.pass(streakFs, T.st1, { uA: T.st0, uS: 5 }); U.pass(streakFs, T.st0, { uA: T.st1, uS: 14 });
    const fade = o.fade ?? 1;
    U.pass(gradeFs, null, { uA: T.j0, uB: up, uS: T.st0, uExp: g.exp, uG: [g.ca, g.bloom, g.streak, g.sharp], uGrain: g.grain, uFade: fade });
  };
  U.copyFs = U.prog(`uniform sampler2D uA; uniform float uK; void main(){O=vec4(texture(uA,gl_FragCoord.xy/uRes).rgb*uK,1.);}`);
  U.grade = { exp: 1, bloom: .035, spread: 1.0, streak: .0, ca: .012, grain: .022, sharp: .12 };

  // Run the baking queue a slice at a time; returns false when nothing is left.
  let run = null, todo = null;
  U.bakeStep = only => {
    if (!todo) { todo = U.bakes.filter(b => !only || !b.id || only.includes(b.id)); U.bakeTotal = todo.length; }
    if (!run) { const b = todo.shift(); if (!b) return false; run = b.fn(); }
    if (run.next().done) run = null;
    return !!(run || todo.length);
  };
  U.bakeNext = () => (todo && !run && todo[0] ? todo[0].id : null);
  U.bakeLeft = () => (todo ? todo.length + (run ? 1 : 0) : U.bakes.length);
}
