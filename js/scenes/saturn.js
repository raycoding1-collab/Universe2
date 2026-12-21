// From the lit side, through the ring plane, into the shadow, where the rings light up
// and one of the dots is home (after Cassini's "The Day the Earth Smiled", 2013).
{
  const { V, keys, ss } = U;
  const fs = U.prog(`uniform vec3 uSun,uDot; uniform float uDotK;
const float OB=1.108;
float n1(float r,float w){float s=0.,a=1.,f=9.;for(int i=0;i<7;i++){float k=sat(1.4-f*w*1.6);s+=a*k*(texture(uNoise,vec3(r*f*.125,.137*float(i)+.05,.31)).b);a*=.80;f*=2.13;}return s;}
// normal optical depth of the rings, r in planet radii, w: filter width
float tau(float r,float w){if(r<1.11||r>2.34)return 0.;float n=n1(r,w);w=max(w,.0012);
  #define S(a,b) (smoothstep(a-w,a+w,r)*smoothstep(b+w,b-w,r))
  float t=.012*S(1.11,1.235);
  t+=(.10+.05*n+.10*pow(sat(n*.6+.35),4.))*S(1.239,1.527);
  t+=max(.95+1.5*n+.9*smoothstep(1.62,1.80,r)*smoothstep(1.95,1.84,r),.12)*S(1.527,1.951);
  t+=(.09+.07*n)*S(1.951,2.027);
  t+=max(.50+.55*n+.18*smoothstep(2.05,2.03,r),.05)*S(2.027,2.269);
  t*=1.-S(2.2125,2.2165)*.97;t*=1.-S(2.2635,2.2645)*.8;
  t+=.35*exp(-pow((r-2.326)/max(.0022,w),2.))*(.0022/max(.0022,w));
  return max(t,0.);}
float hitP(vec3 o,vec3 d){vec3 k=vec3(1.,OB,1.),a=o*k,b=d*k;float A=dot(b,b),B=dot(a,b),C=dot(a,a)-1.,h=B*B-A*C;if(h<0.)return -1.;float t=(-B-sqrt(h))/A;return t>0.?t:-1.;}
float shade(vec3 p){vec3 k=vec3(1.,OB,1.),a=p*k,b=uSun*k;float B=dot(a,b);if(B>0.)return 1.;float A=dot(b,b);vec3 q=a-b*B/A;return smoothstep(.990,1.012,length(q));}
void main(){vec3 d=ray(),o=uRo;float px=pxa();vec3 c=sky(d,px)*.55;vec3 k=vec3(1.,OB,1.);
  float t=hitP(o,d);
  if(t>0.){vec3 p=o+d*t,n=normalize(p*k*k),s=normalize(p*k);float y=asin(clamp(s.y,-1.,1.))*180./PI,yy=y+.5*fbm(s*1.7)+.2*fbm(s*5.);
    float b=fbm(vec3(yy*.021,.3,.1))+.55*fbm(vec3(yy*.060,.7,.2))+.35*fbm(vec3(yy*.17,.2,.6));
    vec3 al=mix(vec3(.86,.70,.44),vec3(.72,.52,.29),sat(.45+b*1.1));al=mix(al,vec3(.90,.80,.58),smoothstep(9.,2.,abs(yy)));al=mix(al,vec3(.42,.46,.42),smoothstep(58.,82.,abs(y))*.8);
    float hx=smoothstep(77.,78.,y)*.25;al*=1.-hx;al*=1.+.10*fbm(vec3(s.x,s.y*5.,s.z)*3.);
    float nl=dot(n,uSun),nv=max(-dot(n,d),0.);float li=smoothstep(-.05,.12,nl)*pow(max(nl,0.),.9);
    // rings' shadow on the clouds
    float ts=-p.y/uSun.y;if(ts>0.){float r=length((p+uSun*ts).xz);li*=mix(1.,exp(-tau(r,.004)/abs(uSun.y)*.55),.93);}
    c=al*al*li*2.9*(.6+.4*pow(nv,.4))*mix(vec3(1.,.55,.28),vec3(1.),smoothstep(0.,.3,nl));
    // night side: ring-light
    float up=n.y*sign(uSun.y);c+=al*vec3(1.,.86,.62)*.050*smoothstep(.05,-.2,nl)*(.25+.75*smoothstep(.75,.1,abs(s.y)))*(up>0.?1.:.35);
  }
  // refracted sunrise all the way round the limb, seen from inside the shadow
  float tc=-dot(o,d);if(tc>0.){vec3 pc=o+d*tc;float r=length(pc*k)-1.;float back=smoothstep(.35,.98,dot(d,uSun));
    float rim=r>0.?exp(-r/.0055):exp(r/.0035);c+=vec3(1.,.70,.40)*rim*back*2.4+vec3(1.,.50,.22)*exp(-max(r,0.)/.022)*step(0.,r)*back*.28;}
  // rings
  if(abs(d.y)>1e-6){float tr=-o.y/d.y;if(tr>0.&&(t<0.||tr<t)){vec3 p=o+d*tr;float r=length(p.xz);
    float w=tr*px/max(abs(d.y),.02)*mix(1.,abs(d.y),pow(abs(dot(normalize(p.xz),normalize(d.xz+1e-6))),0.));w=tr*px*(1.+.8*abs(dot(normalize(p.xz),normalize(d.xz+1e-5)))/max(abs(d.y),.015));
    float T=tau(r,w*.6);if(T>0.){float mu=max(abs(d.y),.012),ms=max(abs(uSun.y),.03);bool lit=sign(o.y)==sign(uSun.y);
      float cs=dot(d,uSun);float fw=.10+.9*pow(sat(cs),1.)*.5+5.5*pow(sat(cs),26.)+26.*pow(sat(cs),420.);float bk=.55+.45*pow(sat(-cs),3.);
      float x=T/mu,y=T/ms;float refl=(1.-exp(-(x+y)))*ms/(ms+mu)*1.55*bk;
      float trn=abs(mu-ms)<.002?y*exp(-y):ms/(mu-ms)*(exp(-T/mu)-exp(-T/ms));trn=max(trn,0.)*fw*1.55;
      float m=n1(r+3.7,w);vec3 rc=mix(vec3(.62,.47,.31),vec3(.86,.72,.53),smoothstep(1.4,1.9,r));rc=mix(rc,vec3(.68,.60,.52),smoothstep(1.95,2.05,r));rc*=.72+.55*m+.35*sat(T*.5);
      float g=1.+.06*fbm(vec3(p.xz*3.,.2));
      vec3 rl=rc*(lit?refl:trn)*g;if(lit)rl+=rc*trn*0.;
      float sh=shade(p);rl*=sh;rl+=rc*.006*(1.-exp(-x))*(1.-sh);
      float dust=(.0040/(.0040+T*T*.2))*0.;
      c=c*exp(-x)+rl*(1.+dust);}
    // the diffuse E ring, blue ice from Enceladus, only visible against the light
    float E=exp(-pow((r-3.95)/.42,2.))*.75+.30*smoothstep(2.6,3.9,r)*smoothstep(6.6,4.2,r)+.35*exp(-pow((r-2.81)/.05,2.));
    c+=vec3(.36,.58,1.)*E*pow(sat(dot(d,uSun)),30.)*.020/max(abs(d.y),.08)*shade(p);}}
  float a=acos(clamp(dot(d,uDot),-1.,1.));if(t<0.){float w=max(px*1.15,.0004);c+=uDotK*vec3(.46,.68,1.)*(5.*exp(-a*a/(w*w))+.03*exp(-a/(w*5.)));}
  O=vec4(c,1.);}`);
  const rocks = U.sprites(`uniform vec3 uSun; uniform float uNear;
void main(){vec3 h=h33(ivec3(gl_VertexID,3,9)),g=h33(ivec3(gl_VertexID,5,1));
  vec3 c=vec3(uRo.x,0.,uRo.z)+vec3(uCam[2].x,0.,uCam[2].z)*.10;float L=.24;
  vec2 q=(fract(h.xy-c.xz/L)-.5)*L;vec3 p=vec3(c.x+q.x,(h.z-.5)*.0011,c.z+q.y);
  float r=length(p.xz);float on=smoothstep(1.53,1.6,r)*smoothstep(2.26,2.2,r)*(1.-smoothstep(1.94,1.952,r)*smoothstep(2.03,2.018,r));
  float sz=.000035+.00042*pow(g.x,14.);float fade=smoothstep(.5*L,.25*L,length(q))*smoothstep(.055,.006,abs(uRo.y));
  float l=.5+.5*g.y;place(p,sz*2.,vec3(.95,.86,.74)*l*3.2*fade*on*uNear,1.2);}`);
  U.scenes.saturn = {
    grade: s => ({ exp: keys([[0, .95], [9, 1.0], [13, 1.45], [21, 1.5]], s), bloom: .04, streak: .02, sharp: .25 }),
    draw(to, s, x) {
      const sun = V.norm([.30, .235, -1]);
      // azimuth measured from the anti-solar direction
      const az = keys([[0, 3.55], [6, 4.45], [10.5, 5.42], [15, 6.02], [22, 6.16]], s), y = keys([[0, .72], [5, .30], [8.2, .035], [9.4, -.03], [13, -.40], [22, -.72]], s), r = keys([[0, 4.2], [5, 2.9], [8.6, 2.16], [11, 2.7], [16, 3.7], [22, 4.4]], s);
      const ro = [r * Math.sin(az), y, r * Math.cos(az)];
      const k = ss(6, 11, s), ta = V.mix(V.mul(V.norm(V.cross([0, 1, 0], ro)), keys([[0, .1], [7.5, .75], [12, .15], [22, .0]], s)), [0, -.05, 0], k * .3);
      const c = U.cam({ ro, ta, fov: 50, roll: keys([[0, .30], [7, .12], [12, -.20], [22, -.10]], s) }, x.look);
      const f = c.uCam.slice(6), rt = c.uCam.slice(0, 3), up = c.uCam.slice(3, 6);
      const dot = V.norm([.335, -.16, -1]);
      U.pass(fs, to, { ...c, uT: s, uSun: sun, uDot: dot, uDotK: ss(10.5, 13, s) });
      U.points(rocks, to, U.lite ? 30000 : 90000, { ...c, uT: s, uSun: sun, uNear: ss(5.6, 7.2, s) * ss(11, 9.6, s) });
      U.saturnDot = null;
    }
  };
}
