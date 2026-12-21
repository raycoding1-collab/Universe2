// The orrery, then the truth: the Sun is moving too, so every orbit is a corkscrew.
{
  const { V, keys, ss } = U;
  const PATH = `uniform vec4 uGo; uniform vec3 uE1,uE2,uG; // uGo: ramp start, ramp length, top speed, now
float D(float t){float x=(t-uGo.x)/uGo.y;return uGo.z*uGo.y*(x<=0.?0.:x<1.?x*x*x-.5*x*x*x*x:x-.5);}
vec4 orb(int i){float r=i==0?0.:i==1?.95:i==2?1.45:i==3?2.0:i==4?2.7:i==5?4.7:i==6?6.7:i==7?8.8:10.8;return vec4(r,i==0?1.:2.6*pow(r,-.80),float(i)*2.4+.6,(i==5?.13:i==6?.115:i==3?.07:i>=7?.09:.055));}
vec3 tint(int i){return i==0?vec3(1.,.80,.50):i==1?vec3(.75,.68,.62):i==2?vec3(1.,.80,.48):i==3?vec3(.30,.60,1.):i==4?vec3(1.,.36,.18):i==5?vec3(1.,.66,.40):i==6?vec3(1.,.84,.52):i==7?vec3(.45,.92,.95):vec3(.32,.46,1.);}
vec3 at(int i,float tau){vec4 o=orb(i);float a=o.z+o.y*(uGo.w-tau);return o.x*(cos(a)*uE1+sin(a)*uE2)-uG*(D(uGo.w)-D(uGo.w-tau));}
`;
  const ribbon = U.prog(`in vec4 vC; in float vS; in float vX;
void main(){float g=exp(-vX*vX*5.)+.10*exp(-abs(vX)*2.6);O=vec4(vC.rgb*vC.a*(g-.0135),1.);}`,
  PATH + `out float vX; uniform float uSeg,uMix;
void main(){int i=gl_InstanceID;float k=float(gl_VertexID/2)/uSeg,sd=float(gl_VertexID&1)*2.-1.;vec4 o=orb(i);
  float per=6.28318/o.y;float len=mix(i==0?.01:per*.985,i==0?15.:min(per*7.,17.),uMix);float tau=k*len;
  vec3 p=at(i,tau),q=at(i,tau+.012);vec3 a=(p-uRo)*uCam,b=(q-uRo)*uCam;
  vec2 s=a.xy/max(a.z,.02),e=b.xy/max(b.z,.02);vec2 n=e-s;n=normalize(vec2(-n.y,n.x)+1e-9);
  float w=max((i==0?.085:.030+.010*float(i>=5))/max(a.z,.02),3.2/(uF*uM));
  float thin=(i==0?.085:.030+.010*float(i>=5))/max(a.z,.02)/w;
  vec2 c=((s+n*sd*w*2.2)*uF-uJit)*uM/uRes;vX=sd*2.2;vS=1.;
  gl_Position=a.z<.05?vec4(9.,9.,9.,1.):vec4(c,0.,1.);
  float f=pow(1.-k,1.35)*smoothstep(0.,.004,k);
  vC=vec4(tint(i)*(i==0?2.4*uMix:1.25),f*mix(.35,1.,thin)*smoothstep(.05,.6,a.z));}`);
  const bodies = U.sprites(PATH + `uniform float uPart;
void main(){int i=gl_VertexID;
  if(uPart<.5){vec4 o=orb(i);vec3 p=at(i,0.);place(p,i==0?.62:o.w*2.2,tint(i)*(i==0?30.:7.),i==0?3.:2.5);return;}
  vec3 h=h33(ivec3(i,7,2)),g=h33(ivec3(i,1,8));
  if(uPart<1.5){bool k=h.z>.38;float r=k?12.6+2.6*(g.x+g.y-1.):3.62+.42*(g.x+g.y-1.);float a=h.x*6.28318+uGo.w*2.6*pow(r,-.80);
    vec3 p=r*(cos(a)*uE1+sin(a)*uE2)+cross(uE1,uE2)*(g.z-.5)*(k?1.1:.28);place(p,.018,(k?vec3(.45,.60,.85):vec3(.85,.68,.50))*(.25+h.y*h.y*1.6),1.3);return;}
  vec3 L=vec3(90.,90.,90.);vec3 p=(fract(h+uG*D(uGo.w)*-1./L)-.5)*L;float d=length(p-uRo);
  place(p,.05,mix(bb(3.+g.x*3.),bb(7.+g.x*9.),step(.5,g.y))*pow(g.z,9.)*9.*smoothstep(45.,25.,length(p))*smoothstep(2.,5.,d),1.3);}`);
  const bg = U.prog(`uniform vec3 uE1,uE2;void main(){vec3 d=ray();vec3 c=sky(d,pxa())*.75;
  float a=acos(clamp(dot(d,normalize(-uRo)),-1.,1.));c+=vec3(1.,.72,.42)*(.010*exp(-a*5.)+.05*exp(-a*22.));
  float tr=-dot(uRo,cross(uE1,uE2))/dot(d,cross(uE1,uE2));if(tr>0.){float r=length(uRo+d*tr);c+=vec3(1.,.70,.45)*.012*exp(-r*.35);}
  O=vec4(c,1.);}`);
  // the ecliptic is tipped about 60 degrees to the direction the Sun is travelling
  const g = V.norm([.93, .37, -.10]), n = V.norm(V.add(V.mul(g, Math.cos(1.05)), V.mul(V.norm(V.cross(g, [0, 0, 1])), -Math.sin(1.05))));
  const e1 = V.norm(V.cross(n, [0, 0, 1])), e2 = V.cross(n, e1);
  U.scenes.helix = {
    grade: () => ({ exp: 1.05, bloom: .05, streak: .035 }),
    draw(to, s, x) {
      const G = { uGo: [23.6, 4.4, 2.9, s + 20], uE1: e1, uE2: e2, uG: g }, mix = U.sss(4.4, 9.5, s);
      const sd = V.norm(V.cross(g, V.norm(V.add(n, [0, .55, 0]))));
      const at = (a, b, c) => V.add(V.add(V.mul(n, a), V.mul(sd, b)), V.mul(g, c));
      const ro = keys([[0, at(13, 1, 5)], [4.4, at(25, 4, 7)], [10, at(9, 25, 3)], [15.5, at(3, 23, 4)], [21, at(12, 34, 12)]], s);
      const ta = V.mul(g, keys([[0, 0], [4.4, 0], [10.5, -5], [15.5, -8], [21, -13]], s));
      const c = U.cam({ ro, ta, up: n, fov: 52, roll: keys([[0, .7], [5, .1], [11, -.10], [21, .06]], s) }, x.look);
      U.pass(bg, to, { ...c, ...G, uT: s });
      U.points(bodies, to, 5000, { ...c, ...G, uPart: 2 });
      U.points(bodies, to, 9000, { ...c, ...G, uPart: 1 });
      const seg = 1400; U.strips(ribbon, to, seg * 2, 9, { ...c, ...G, uSeg: seg - 1, uMix: mix });
      U.points(bodies, to, 9, { ...c, ...G, uPart: 0 });
    }
  };
}
