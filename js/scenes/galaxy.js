// The Milky Way: a baked map of the disc (old stars, young stars, dust, star-forming gas),
// marched as a thin volume, with individual stars on top.
{
  const { V, keys, ss } = U;
  const ARMS = `
float armPhase(vec2 p){float r=length(p);return atan(p.y,p.x)-log(max(r,.02)/.20)/.235;}
vec2 wind(vec2 p){float r=length(p);return rot(log(max(r,.02)/.20)/.235*.92)*p;}
float arm(vec2 p,float off,float w){float r=length(p);vec2 q=wind(p);
  float n=texture(uNoise,vec3(q*.55,.2)).r*.60+texture(uNoise,vec3(q*1.5,.5)).r*.30;
  float a=armPhase(p)+off+n*.62;float m2=.5+.5*cos(a*2.),m4=.5+.5*cos(a*4.+.7);
  return (pow(m2,w)*1.25+.32*pow(m4,w)*smoothstep(.22,.42,r))*smoothstep(.10,.30,r)*smoothstep(1.12,.62,r);}
`;
  const bake = U.prog(ARMS + `void main(){vec2 p=(gl_FragCoord.xy/uRes*2.-1.)*1.25;float r=length(p);vec2 q=wind(p);
  vec3 s=vec3(q*2.4,.13);float f1=texture(uNoise,s*.42).r,f2=texture(uNoise,s*1.1+.3).r,f3=texture(uNoise,s*2.9+.6).r,f4=texture(uNoise,vec3(p*5.3,.8)).r,f5=texture(uNoise,vec3(p*13.,.4)).r;
  float A=arm(p,0.,2.4),D=arm(p,.24,6.);
  vec2 b=rot(.47)*p;float bar=exp(-pow(b.x/.17,2.)-pow(b.y/.052,2.));float bul=exp(-r*r/.0065);
  float old=exp(-r/.21)*1.1*(1.+.18*f1)+bar*.95+bul*2.3;old*=smoothstep(1.25,.8,r);
  float yng=A*exp(-r/.42)*(.55+1.7*sat(.35+f1+.7*f2+.5*f3))*(.7+.9*sat(f4+.4));
  yng+=.05*exp(-pow((r-.45)/.35,2.))*sat(.3+f2+f3*.6)*smoothstep(.12,.3,r);
  float fil=pow(sat(1.-abs(f2)*2.6),3.)*.55+pow(sat(1.-abs(f3)*2.4),3.)*.40+pow(sat(1.-abs(f5)*2.2),3.)*.16;
  float du=D*(.55+1.5*sat(f1+.45*f2+.3))+fil*(.16+.75*A)*smoothstep(.06,.24,r)*smoothstep(1.1,.6,r);
  vec2 lb=vec2(b.x,abs(b.y)-.018-.02*abs(b.x)/.2);du+=1.2*exp(-pow(lb.y/.010,2.))*smoothstep(.24,.10,abs(b.x))*smoothstep(.02,.05,abs(b.x))*(.6+f3);
  float kn=texture(uNoise,vec3(p*2.9,.33)).g,kn2=texture(uNoise,vec3(p*6.1,.66)).g;
  float h2=(smoothstep(.62,.80,kn)*.9+smoothstep(.62,.82,kn2)*.7)*A*exp(-r/.6)*1.5;
  O=vec4(old,max(yng,0.),max(du,0.)*exp(-r/.75),h2);}`);
  U.bake('galaxy', function* () { const n = U.lite ? 1024 : 2048, t = U.target(n, n, { mips: 1 }); U.pass(bake, t, {}); U.mips(t); U.galaxyMap = t; yield; });
  const vol = U.prog(`uniform sampler2D uMap; uniform vec4 uHome; uniform float uNear;
void main(){vec3 d=ray(),o=uRo;float j=ign(gl_FragCoord.xy);vec3 L=vec3(0.);vec3 A=vec3(1.);const float H=.115;
  float ta=(-H-o.y)/d.y,tb=(H-o.y)/d.y;float t0=max(min(ta,tb),0.),t1=max(ta,tb);
  vec2 cy=sph(vec3(o.x,0.,o.z),normalize(vec3(d.x,0.,d.z)),1.22);float hl=length(d.xz);if(cy.x>cy.y||cy.y<0.)t1=-1.;else{t0=max(t0,cy.x/hl);t1=min(t1,cy.y/hl);}
  if(t1>t0){int N=int(54.*uStep+.5);float len=t1-t0,k=smoothstep(.0,.6,length(vec3(o.x,o.y,o.z)*vec3(0.,1.,0.))*2.);
    float prev=t0;for(int i=0;i<N;i++){float u=(float(i)+j)/float(N);u=mix(u*u,u,mix(k,1.,step(.6,t0)));float t=t0+len*u;float st=max(t-prev,len/float(N)*.02);prev=t;vec3 p=o+d*t;float r=length(p.xz),y=abs(p.y);
      float lod=max(log2(max(t*pxa()/(2.5/float(textureSize(uMap,0).x)),1.)),0.);
      vec2 w=vec2(0.);if(uNear>0.)w=uNear*.010*vec2(texture(uNoise,p*9.).b,texture(uNoise,p*9.+.5).b);
      vec4 m=textureLod(uMap,(p.xz+w)/2.5+.5,lod);
      float th=.014+.010*r;float b2=exp(-(dot(p.xz,p.xz)*1.0+p.y*p.y*3.2)/.0075)*1.5+exp(-length(p*vec3(1.,1.7,1.))/.075)*.50;
      float n3=uNear>0.?1.+uNear*1.0*texture(uNoise,p*vec3(5.,16.,5.)).r+uNear*.7*texture(uNoise,p*vec3(17.,40.,17.)).r:1.;
      float du=m.b*exp(-y/(.0055+.003*r))*max(n3,0.)*(1.+.6*texture(uNoise,p*vec3(2.,9.,2.)).r);
      vec3 e=vec3(1.,.70,.40)*(m.r*exp(-y/th)*.55+b2*1.1)+vec3(.36,.55,1.)*m.g*exp(-y/.0085)*2.9+vec3(1.,.22,.36)*m.a*exp(-y/.0075)*2.6;
      vec3 a=exp(-vec3(.72,1.,1.36)*du*st*170.);L+=A*e*st*15.*(1.+(a-1.)*.5);A*=a;}}
  float hr=length(o+d*max(-dot(o,d),0.));L+=vec3(1.,.80,.60)*.010*exp(-hr*2.6);
  // where every naked-eye star lives
  if(uHome.w>0.){float t=-o.y/d.y;if(t>0.){vec3 p=o+d*t;float g=length(p-uHome.xyz),w=t*pxa()/max(abs(d.y),.25)*.9;float R=.032;
    L+=uHome.w*vec3(1.,.95,.85)*(1.6*exp(-pow((g-R)/w,2.))+1.8*exp(-g*g/(w*w*2.)));}}
  O=vec4(L,dot(A,vec3(.333)));}`);
  const comp = U.prog(`uniform sampler2D uV;void main(){vec4 v=texture(uV,gl_FragCoord.xy/uRes);vec3 d=ray();
  vec3 g=vec3(0.);for(int i=0;i<2;i++){float G=i==0?26.:70.;int f;vec2 u=(cface(d,f).xy*.5+.5)*G;ivec2 c=ivec2(floor(u));vec3 h=h33(ivec3(c,f+90+i));if(h.z>.45)continue;vec3 k=h33(ivec3(c,f+190+i));vec2 q=rot(k.x*6.28)*(fract(u)-.25-.5*h.xy);q.y*=1.+3.*k.y;float s=.012+.045*k.z*k.z;g+=mix(vec3(1.,.72,.46),vec3(.55,.70,1.),k.x)*exp(-length(q)/s*1.4)*.10*(.4+k.y);}
  O=vec4(v.rgb+v.a*g,1.);}`);
  const stars = U.sprites(ARMS + `uniform sampler2D uMap; uniform float uGain;
void main(){vec3 h=h33(ivec3(gl_VertexID,11,5)),g=h33(ivec3(gl_VertexID,2,8));bool y=gl_VertexID%5<3;
  float r=y?.12+.95*sqrt(h.x)*(.35+.65*h.x):-.20*log(1.-.985*h.x);float a=h.y*6.28318+uT*.012/max(r,.08);vec2 p=r*vec2(cos(a),sin(a));
  vec4 m=textureLod(uMap,p/2.5+.5,1.);float z=(g.x+g.y+g.z-1.5)*(y?.014:.030+.05*exp(-r*7.));
  if(gl_VertexID%211==0){float R=.10+.75*h.x*h.x;vec3 q=normalize(g*2.-1.+1e-3)*R;p=q.xz;z=q.y;y=false;m=vec4(3.);}
  vec3 hh=h33(ivec3(gl_VertexID,5,77));float b=pow(hh.x,14.)*9.+.25;
  vec3 c=y?mix(vec3(.45,.62,1.),vec3(.80,.88,1.),hh.y)*m.g*2.2+vec3(1.,.35,.45)*m.a*step(.93,hh.y)*3.:bb(3.4+2.6*hh.y)*(.10+m.r*.5);
  vec3 P=vec3(p.x,z,p.y);float up=sign(uRo.y);float occ=exp(-m.b*2.2*smoothstep(.006,-.006,z*up)-m.b*.5);
  float ds=length(P-uRo);place(P,.0011,c*b*occ*uGain*smoothstep(.003,.03,ds),1.25);}`);
  U.scenes.galaxy = {
    grade: s => ({ exp: keys([[0, .62], [7, .75], [14, .98], [29, 1.05]], s), bloom: .045, sharp: .35 }),
    draw(to, s, x) {
      const home = [.52 * Math.cos(2.35), .0012, .52 * Math.sin(2.35)], inw = V.norm([-home[0], 0, -home[2]]), sd = V.norm(V.cross([0, 1, 0], inw));
      const k = U.sss(4.0, 17, s), az = keys([[0, 0], [6, .02], [18, .62], [29, 1.25]], s), el = keys([[0, .012], [5, .05], [11, .50], [18, .98], [29, .62]], s), r = keys([[0, 0], [5, .02], [11, .62], [18, 1.55], [29, 2.35]], s);
      const cen = V.mix(home, [0, 0, 0], k), out = V.rotAx(V.mul(inw, -1), [0, 1, 0], az);
      const ro = V.add(V.add(V.mix(home, [0, 0, 0], k), V.mul(out, r * Math.cos(el) + .001)), [0, r * Math.sin(el) + .004 + .010 * ss(0, 6, s), 0]);
      const ta = V.add(V.mul(V.mix(home, [0, 0, 0], .55 + .45 * k), 1 - k * .0), V.mul(sd, .10 * (1 - k) * Math.sin(s * .2)));
      const c = U.cam({ ro, ta: V.add(ta, [0, .05 * (1 - k), 0]), fov: keys([[0, 74], [10, 60], [18, 48]], s), roll: keys([[0, -.55], [8, -.22], [18, .12], [29, -.05]], s) }, x.look);
      const q = U.volScale || 1, v = U.tmp('vol', to.w * q, to.h * q);
      const mark = ss(15, 16.5, s) * ss(25.5, 24, s);
      U.pass(vol, v, { ...c, uMap: U.galaxyMap, uHome: [...home, mark], uNear: ss(11, 3, s) });
      U.pass(comp, to, { ...c, uV: v });
      U.points(stars, to, U.lite ? 60000 : 220000, { ...c, uT: s, uMap: U.galaxyMap, uGain: .85 });
    }
  };
}
