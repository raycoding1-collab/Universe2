// Jupiter's clouds are baked once: every texel is traced backwards through jets, eddies
// and vortices to find which band its gas came from. No blur, so filaments stay sharp.
{
  const { V, keys } = U, D = Math.PI / 180;
  const bake = U.prog(`uniform vec2 uTile;
vec3 band(float y,float n){ // y: latitude in degrees
  float a=y+n;vec3 c=vec3(.80,.72,.60);
  #define B(lo,hi,s,col) c=mix(c,col,smoothstep(lo-s,lo+s,a)*smoothstep(hi+s,hi-s,a));
  B(7.,18.,1.2,vec3(.50,.25,.13)) B(9.5,14.,1.,vec3(.38,.17,.09)) B(24.,30.,1.5,vec3(.56,.38,.25)) B(36.,41.,2.,vec3(.52,.43,.34))
  B(-20.,-8.,1.2,vec3(.55,.30,.17)) B(-17.5,-14.,1.,vec3(.40,.20,.12)) B(-9.8,-8.,.6,vec3(.36,.18,.11)) B(-33.,-27.,1.6,vec3(.58,.42,.31)) B(-43.,-39.,2.,vec3(.50,.44,.38))
  B(-6.5,6.,1.5,vec3(.90,.84,.72)) B(-1.,.6,.8,vec3(.72,.60,.46)) B(-26.,-21.,1.5,vec3(.90,.86,.78))
  float p=smoothstep(42.,68.,abs(a));return mix(c,vec3(.36,.38,.42),p*.85);}
float jet(float y){float s=0.;s+=1.0*exp(-pow((y-7.)/3.,2.))+.9*exp(-pow((y+7.)/3.,2.));s-=.55*exp(-pow((y-17.)/2.5,2.))+.75*exp(-pow((y+20.)/2.5,2.));
  s+=.95*exp(-pow((y-23.5)/2.,2.))+.5*exp(-pow((y+27.)/2.5,2.));s-=.3*exp(-pow((y-31.)/3.,2.))+.3*exp(-pow((y+33.)/3.,2.));s+=.35*exp(-pow((y-38.)/3.,2.))+.35*exp(-pow((y+37.)/3.,2.));return s;}
vec3 dirOf(float lon,float lat){return vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));}
float psi(vec3 x){float n=texture(uNoise,x*.95).b*.034+texture(uNoise,x*2.3+.37).a*.0135+texture(uNoise,x*5.7+.71).b*.0030;return n;}
void main(){vec2 uv=gl_FragCoord.xy/uRes;float lon=(uv.x-.5)*2.*PI,lat=(uv.y-.5)*PI;vec3 x=dirOf(lon,lat);
  vec3 g0=dirOf(.20,-22.3*PI/180.);vec3 gE=normalize(cross(vec3(0.,1.,0.),g0)),gN=cross(g0,gE);
  float spot=0.,white=0.,turb=0.;const int N=54;
  for(int i=0;i<N;i++){float y=asin(clamp(x.y,-1.,1.))*180./PI;vec3 E=normalize(vec3(x.z,0.,-x.x));
    float e=.0035;vec3 a=normalize(cross(x,vec3(.31,.77,.55))),b=cross(x,a);float p0=psi(x);
    vec3 gr=a*(psi(x+a*e)-p0)/e+b*(psi(x+b*e)-p0)/e;
    float quiet=mix(1.,.55,smoothstep(3.,0.,abs(y)))*mix(1.,1.35,smoothstep(38.,60.,abs(y)));
    vec3 v=cross(x,gr)*.105*quiet+E*jet(y)*.20;
    vec2 q=vec2(dot(x,gE)/1.55,dot(x,gN));float r=length(q)/.088;if(dot(x,g0)>0.){float iso=smoothstep(1.15,2.1,r);v*=mix(.05,1.,iso);float s=1.05*exp(-r*r*.75)*r;vec2 w=vec2(-q.y,q.x)/max(length(q),1e-4);v+=(gE*w.x*1.35+gN*w.y)*s*.105;}
    for(int k=0;k<8;k++){float lo=float(k)*.42+1.35+.09*sin(float(k)*5.1);vec3 o=dirOf(lo,(-33.4+sin(float(k)*3.)*.6)*PI/180.);vec3 dl=x-o;float rr=length(dl)/.026;if(rr<3.5)v+=cross(o,dl)*exp(-rr*rr*.7)*1.7;}
    x=normalize(x-v*.052);}
  float y=asin(clamp(x.y,-1.,1.))*180./PI;
  vec3 c=band(y,1.3*fbm(vec3(x.x,x.y*1.5,x.z)*.8)+.8*fbm(x*2.7+.2)+.4*fbm(x*8.));
  c*=1.+.20*fbm(x*3.7)+.14*fbm(x*11.);c=mix(c,c*vec3(1.10,.96,.82),sat(fbm(x*1.7+.4)));
  vec2 q=vec2(dot(x,gE)/1.55,dot(x,gN));float r=dot(x,g0)>0.?length(q)/.088:9.;
  c=mix(c,vec3(.86,.80,.70),smoothstep(1.45,1.0,r)*.75);
  c=mix(c,mix(vec3(.62,.20,.09),vec3(.80,.36,.19),sat(.5+1.4*fbm(x*6.))),smoothstep(.95,.62,r));
  c=mix(c,vec3(.50,.13,.06),smoothstep(.35,.1,r)*.7);
  for(int k=0;k<8;k++){float lo=float(k)*.42+1.35+.09*sin(float(k)*5.1);vec3 o=dirOf(lo,(-33.4+sin(float(k)*3.)*.6)*PI/180.);c=mix(c,vec3(.93,.90,.84),smoothstep(.027,.012,length(x-o))*.9);}
  O=vec4(c,1.);}`);
  U.bake('jupiter', function* () {
    const gl = U.gl, w = U.lite ? 2048 : 4096, h = w / 2, t = U.target(w, h, { wrap: 1, mips: 1 }), n = U.lite ? 4 : 16;
    gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < n; i++) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, i * h / n, w, h / n); U.pass(bake, t, {}); gl.disable(gl.SCISSOR_TEST); gl.flush(); yield; }
    U.mips(t); U.jupiter = t;
  });
  const fs = U.prog(`uniform sampler2D uMap; uniform vec3 uSun,uIo; uniform float uIoR;
const float OB=1.069;
vec4 io(vec3 n){float a=texture(uNoise,n*.55).g,b=fbm(n*1.1),f=fbm(n*4.);vec3 c=mix(vec3(.80,.58,.24),vec3(.88,.78,.55),sat(b*1.6+.5));
  c=mix(c,vec3(.55,.24,.08),smoothstep(.15,.5,fbm(n*.9+.3)));float v=smoothstep(.70,.80,texture(uNoise,n*1.05+.2).g);c=mix(c,vec3(.06,.04,.03),v);c*=.85+.35*f;return vec4(c,1.);}
void main(){vec3 d=ray(),o=uRo;float px=pxa();vec3 c=sky(d,px)*.6;
  vec3 k=vec3(1.,OB,1.);vec3 os=o*k,ds=d*k;float A=dot(ds,ds),B=dot(os,ds),C=dot(os,os)-1.;float h=B*B-A*C;
  float tc=-dot(o,d);float t=1e9;
  if(h>0.){t=(-B-sqrt(h))/A;if(t<0.)t=1e9;}
  if(t<1e8){vec3 p=o+d*t,n=normalize(p*k*k),s=normalize(p*k);
    float lat=asin(clamp(s.y,-1.,1.))/PI+.5,yy=(lat-.5)*180.;
    float lon=atan(s.x,s.z)/(2.*PI)+.5;float drift=uT*.0011;
    float lod=log2(max(t*px/max(sqrt(-dot(n,d)),.25)/(2.*PI/float(textureSize(uMap,0).x)),1.));
    vec2 uv=vec2(lon-drift,lat);
    vec3 det=vec3(s.x,s.y*3.2,s.z);float f=fbm(det*7.+vec3(uT*.002,0.,0.))*.6+fbm(det*17.)*.5*sat(1.5-lod);
    uv+=vec2(.0010,.0005)*vec2(f,fbm(det*9.+.5));
    vec3 al=textureLod(uMap,uv,lod).rgb;al*=al*1.25;al*=1.+.22*f;
    float nl=dot(n,uSun),nv=max(-dot(n,d),0.);
    float li=smoothstep(-.06,.10,nl)*pow(max(nl,0.),.86);
    vec3 tl=mix(vec3(1.,.42,.18),vec3(1.),smoothstep(0.,.28,nl));
    // Io's shadow
    vec3 w=p-uIo;float al2=dot(w,uSun);float ds2=length(w-uSun*al2);if(al2<0.)li*=1.-.97*smoothstep(uIoR*1.25,uIoR*.80,ds2);
    vec3 col=al*tl*li*2.35*(.55+.45*pow(nv,.35));
    col+=vec3(.55,.62,.80)*pow(1.-nv,4.)*max(nl+.05,0.)*.42;
    float night=smoothstep(.02,-.12,nl);
    if(night>0.){for(int q=0;q<3;q++){vec3 g=s*(26.+7.*float(q))+float(q)*3.;ivec3 ce=ivec3(floor(g));float ti=floor(uT*3.1+float(q)*.33);vec3 hh=h33(ce+ivec3(int(ti)*13,q,int(ti)));
      float lt=step(.9965,hh.x)*exp(-dot(fract(g)-.5,fract(g)-.5)*14.)*exp(-fract(uT*3.1+float(q)*.33)*5.);col+=night*lt*vec3(.6,.75,1.)*3.;}
      float pl=smoothstep(.915,.955,abs(s.y))*smoothstep(.990,.955,abs(s.y));col+=night*pl*vec3(.25,.35,1.)*.22*(.5+fbm(s*3.+uT*.02));}
    c=col;
  }else if(tc>0.){vec3 pc=o+d*tc;float rr=length(pc*k)-1.;c+=vec3(.50,.55,.75)*exp(-rr/.006)*max(dot(normalize(pc),uSun)+.1,0.)*.6;
    }
  // faint dust ring
  if(abs(d.y)>1e-5){float tr=-o.y/d.y;if(tr>0.&&tr<t){float r=length((o+d*tr).xz);c+=vec3(1.,.62,.36)*.005*smoothstep(1.70,1.80,r)*smoothstep(1.812,1.800,r)/max(abs(d.y),.06);}}
  vec2 e=sph(o-uIo,d,uIoR);
  if(e.x<e.y&&e.x>0.&&e.x<t){vec3 n=(o+d*e.x-uIo)/uIoR;float nl=max(dot(n,uSun),0.);vec3 m=normalize(n+.10*vec3(fbm(n*2.),fbm(n*2.+.3),fbm(n*2.+.6)));
    vec3 al=io(n).rgb;c=al*al*1.35*max(dot(m,uSun),0.)*smoothstep(0.,.1,nl)*2.4+al*vec3(.10,.07,.045)*max(-dot(n,normalize(uIo)),0.)*.8;
    }
  {vec3 v=normalize(vec3(.62,.70,.35));vec3 pv=uIo+v*uIoR;float tv=dot(pv-o,d);vec3 q=o+d*tv-pv;float hgt=dot(q,v)/uIoR,sd=length(q-v*dot(q,v))/uIoR;
    if(hgt>-.02&&hgt<.5&&tv<t&&!(e.x<e.y&&e.x<tv-.0*uIoR&&hgt<0.)){float pl=exp(-pow((length(vec2(sd,hgt))-.27)/.06,2.))*.8+exp(-sd*sd*120.)*exp(-hgt*4.);c+=vec3(.45,.60,1.)*pl*.16*(.6+fbm(q/uIoR*.8));}}
  O=vec4(c,1.);}`);
  U.scenes.jupiter = {
    grade: () => ({ exp: 1.05, bloom: .03, sharp: .3 }),
    draw(to, s, x) {
      const sun = V.norm([-.72, .10, .55]);
      const az = keys([[0, -.10], [8, .26], [17, .62]], s), el = keys([[0, -.34], [8, -.20], [17, -.02]], s), r = keys([[0, 1.52], [7, 1.92], [17, 3.9]], s);
      const ro = V.sph(r, az, el), rt = V.norm(V.cross([0, 1, 0], ro));
      const ta = V.add(V.mul(rt, keys([[0, .32], [17, -.10]], s)), [0, keys([[0, -.10], [17, -.02]], s), 0]);
      const io = V.sph(keys([[0, 1.36], [6, 1.42], [17, 1.9]], s), keys([[0, .62], [7, .30], [17, .02]], s), keys([[0, -.30], [7, -.09], [17, .0]], s));
      const c = U.cam({ ro, ta, fov: 46, roll: keys([[0, -.42], [9, -.12], [17, .1]], s) }, x.look);
      U.pass(fs, to, { ...c, uT: s, uSun: sun, uIo: io, uIoR: .040, uMap: U.jupiter });
    }
  };
}
