// Light is traced along Schwarzschild null geodesics (units: horizon radius = 1).
// The disc is a thin glowing gas orbiting at Kepler speed, with Doppler beaming and redshift.
{
  const { V, keys, ss } = U;
  const fs = U.prog(`uniform float uEps,uJet,uDisc,uBlue;
const float RI=2.75,RO=13.5;
float gas(vec3 p,float r,float lod){float ph=atan(p.z,p.x),Om=.7071*pow(r,-1.5)*2.1,P=9.;float s=0.;
  for(int k=0;k<2;k++){float f=fract(uT/P+float(k)*.5),a=ph+Om*(f-.5)*P+float(k)*2.1;float w=1.-abs(2.*f-1.);
    vec3 e=vec3(cos(a),sin(a),0.);float wd=a-1.3*log(r);vec3 e2=vec3(cos(wd),sin(wd),0.);
    float n=.46+.50*texture(uNoise,e2*.26+vec3(.3,.1,r*.075+float(k)*.37)).r+.46*texture(uNoise,e*.34+vec3(.1,.6,r*.26)).r+.40*texture(uNoise,e*.52+vec3(.7,.2,r*.83)).r+.30*texture(uNoise,e*.95+vec3(.2,.9,r*2.3)+p.y*.5).r;
    s+=w*n;}
  return max(s,0.);}
void main(){vec3 d=ray(),o=uRo;float r0=1.+uEps,f0=sqrt(uEps/r0);vec3 rh=normalize(o);o=rh*r0;
  float cr=dot(d,rh);vec3 tn=d-cr*rh;vec3 p=o,v=cr*rh+tn/max(f0,1e-4);vec3 hv=cross(p,v);float h2=dot(hv,hv);
  float j=ign(gl_FragCoord.xy);vec3 L=vec3(0.);float A=1.;bool esc=false;float far=max(r0+1.,24.);float mn=1e9;
  for(int i=0;i<260;i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.){A=0.;break;}if(r>far&&dot(p,v)>0.){esc=true;break;}
    mn=min(mn,r);float vl=length(v);
    float dt=clamp(.13*(r-.92),.018,1.6);
    float H=.055*r;if(r<RO+2.&&r>RI-1.){float dy=abs(p.y);dt=min(dt,max(.32*dy,H*.42));}
    if(i==0)dt*=.4+.6*j;dt/=max(vl,1.);
    vec3 a=-1.5*h2*p/(r2*r2*r);vec3 vm=v+a*dt*.5;vec3 q=p+vm*dt;float q2=dot(q,q);v=vm-1.5*h2*q/(q2*q2*sqrt(q2))*dt*.5;
    vec3 m=mix(p,q,j);float R=length(m.xz),ds=length(q-p);p=q;
    if(uDisc>0.&&R>RI*.92&&R<RO){float h=.045*R+.02;float y=m.y/h;if(abs(y)<2.6){
      float den=exp(-y*y)*smoothstep(RI*.94,RI*1.10,R)*smoothstep(RO,RO*.52,R);
      if(den>.004){float g=gas(m,R,0.);den*=g*g*g*1.7;
        float be=sqrt(.5/(R-1.));vec3 ud=normalize(vec3(-m.z,0.,m.x));float mu=dot(ud,-normalize(v));
        float gg=sqrt(1.-1./R)*sqrt(1.-be*be)/(1.-be*mu);
        float T=pow(RI/R,.75);float te=T*gg;
        vec3 c=vec3(1.,.44,.13)*pow(te,2.2)*1.5+vec3(1.,.80,.52)*pow(te,4.5)*2.6+vec3(.70,.86,1.)*pow(te,8.)*2.2;
        float e=den*ds*1.25/h*.045;L+=A*c*e*uDisc*(1.+gg*gg*.6)*3.6;A*=exp(-e*1.15);}}}
    if(uJet>0.){float hh=abs(m.y),w=.16+.105*hh;float R2=R*R/(w*w);if(R2<9.&&hh>1.1){float n=.6+.8*texture(uNoise,vec3(m.x*.12/w*.3,hh*.045-uT*.16,m.z*.12/w*.3)).r;
      L+=A*vec3(.30,.50,1.)*exp(-R2)*smoothstep(1.1,2.6,hh)*exp(-hh*.075)*max(n,0.)*ds*uJet*.060/w;}}
    if(A<.01)break;}
  if(esc){vec3 n=normalize(v);vec3 s=texture(uSky,n).rgb*1.6+stars(n,pxa()*1.25)*(1.25/uBlue);
    // a few distant galaxies, so the lensing has something to smear
    for(int i=0;i<2;i++){float G=i==0?9.:24.;int f;vec2 u=(cface(n,f).xy*.5+.5)*G;ivec2 c=ivec2(floor(u));vec3 h=h33(ivec3(c,f+50+i));if(h.z>.5)continue;vec3 k=h33(ivec3(c,f+150+i));vec2 q=rot(k.x*6.28)*(fract(u)-.25-.5*h.xy);q.y*=1.+2.5*k.y;float sg=.012+.05*k.z*k.z;s+=mix(vec3(1.,.70,.42),vec3(.45,.64,1.),k.x)*exp(-length(q)/sg*1.5)*.32;}
    L+=A*s*mix(vec3(1.),vec3(.75,1.,1.5)*uBlue*.8,smoothstep(1.,1.5,uBlue));}
  O=vec4(L,1.);}`);
  const comp = U.prog(`uniform sampler2D uV;void main(){O=vec4(texture(uV,gl_FragCoord.xy/uRes).rgb,1.);}`);
  U.scenes.hole = {
    grade: s => ({ exp: keys([[0, 1.05], [28, 1.0], [32, .62], [35, .8], [38, 1.1], [41, 5], [44, 14]], s), bloom: .042, streak: .02, sharp: .3 }),
    draw(to, s, x) {
      const r = s < 33 ? keys([[0, 40], [6, 24], [13, 14.5], [20, 13], [26, 15], [30.5, 7.6], [33, 4.0]], s) : 1 + Math.exp(keys([[33, Math.log(3)], [36, Math.log(.62)], [39.5, Math.log(.012)], [44, Math.log(3e-6)]], s));
      const el = keys([[0, .30], [7, .10], [14, .065], [20, .55], [25, 1.12], [30, .30], [33, .10], [37, .16], [44, .20]], s), az = keys([[0, 0], [14, .55], [26, 1.7], [33, 2.5], [38, 2.85], [44, 2.95]], s);
      const ro = V.sph(r, az, el), back = Math.PI * U.sss(33.6, 38.6, s);
      const side = V.norm(V.cross([0, 1, 0], ro)), inw = V.mul(V.norm(ro), -1);
      const off = keys([[0, .06], [9, .20], [20, .06], [27, -.05], [31, .30], [34, .20], [38, 0]], s);
      let f = V.rotAx(V.norm(V.add(inw, V.mul(side, off))), V.norm(V.cross(inw, side)), back);
      const up = V.cross(side, inw);
      const c = U.cam({ ro, ta: V.add(ro, f), up: V.dot(up, [0, 1, 0]) < 0 ? V.mul(up, -1) : up, fov: keys([[0, 42], [20, 48], [31, 62], [36, 80], [41, 56], [44, 40]], s), roll: keys([[0, -.28], [9, -.20], [14, -.10], [25, .35], [33, -.18], [44, .10]], s) }, x.look);
      const q = U.volScale || 1, v = U.tmp('vol', to.w * q, to.h * q);
      U.pass(fs, v, { ...c, uT: s, uEps: r - 1, uJet: 1.0 * ss(38, 34, s), uDisc: ss(43, 41, s) * .999 + .001, uBlue: Math.min(2.4, 1 / Math.sqrt((r - 1) / r)) });
      U.pass(comp, to, { uV: v });
    }
  };
}
