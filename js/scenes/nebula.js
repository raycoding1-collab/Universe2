// Pillars of cold dust being carved by the light of the stars that formed from it.
{
  const { V, keys } = U;
  const NEB = `uniform vec3 uL;
float pill(vec3 q,vec2 c,float h,float r,vec2 lean){float y=h-q.y;vec2 a=c+lean*y;float R=r*(.55+.45*smoothstep(0.,.5,y)+.16*max(y,0.));float d=length(q.xz-a)-R;return y<0.?length(vec2(max(d+R*.6,0.),y))-R*.25:d;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float shape(vec3 p){vec4 w=texture(uNoise,p*.105+vec3(.2,.6,.1));vec3 q=p+vec3(w.b,w.a*.5,w.r)*.55;
  float d=pill(q,vec2(-1.05,.15),1.42,.36,vec2(-.10,.02));d=smin(d,pill(q,vec2(.18,-.30),.72,.27,vec2(.05,.06)),.4);d=smin(d,pill(q,vec2(1.16,.35),.10,.24,vec2(.12,-.05)),.4);
  d=smin(d,q.y+1.55+.35*sin(q.x*1.2+q.z),.8);return d;}
float densAt(vec3 p,float d,float lod){if(d>.75)return 0.;
  vec3 s=vec3(p.x,p.y*.62-uT*.0016,p.z);float n=texture(uNoise,s*.23).r*.52+texture(uNoise,s*.61+.3).r*.27;
  if(lod<.5)n+=texture(uNoise,s*1.55+.7).r*.15+texture(uNoise,s*3.9+.1).r*.075;
  return sat((-d-n*.95+.06)*3.4);}
float dens(vec3 p,float lod){return densAt(p,shape(p),lod);}
float haze(vec3 p){float n=.42+.9*texture(uNoise,p*.085+.5).r+.5*texture(uNoise,p*.21+vec3(0.,uT*.001,0.)).r+.28*texture(uNoise,p*.55+.2).r;return max(n,0.)*smoothstep(6.5,2.,length(p*vec3(.75,1.,.75)));}
`;
  const vol = U.prog(NEB + `uniform vec3 uIgn;
void main(){vec3 d=ray(),o=uRo;vec3 L=vec3(0.);float A=1.;float j=ign(gl_FragCoord.xy);
  vec2 b=sph(o,d,5.6);float t=max(b.x,.02),t1=b.y;int N=int(78.*mix(1.,uStep,.8)+.5);
  if(b.x<b.y&&t1>0.){t+=j*.07/uStep;for(int i=0;i<N;i++){if(t>t1||A<.012)break;vec3 p=o+d*t;float sd=shape(p);float st=clamp(sd*.42,.052/uStep,max(.26,.052/uStep))*(1.+t*.035);
      float D=densAt(p,sd,0.);vec3 l=uL-p;float ld=length(l);l/=ld;
      float h=haze(p);float at=1./(1.+ld*ld*.42);
      float g2=h*h;float lo=smoothstep(.9,-1.6,p.y);
      vec3 e=(vec3(.020,.26,.36)*g2*(.05+3.0*at*at+.5*at)+vec3(.70,.085,.10)*g2*.30*lo+vec3(.05,.09,.30)*g2*.10+vec3(1.,.55,.28)*pow(at,3.)*.5*h)*.135;
      float ex=.05*h;
      if(D>.003){float s=0.;s+=dens(p+l*.07,0.)*.07;s+=dens(p+l*.19,1.)*.15;s+=dens(p+l*.42,1.)*.27;s+=dens(p+l*.85,1.)*.5;
        float T=exp(-s*13.);float edge=exp(-D*3.0);
        vec3 front=mix(vec3(1.,.20,.05),vec3(1.,.66,.30),T*T)*T*(edge*8.+.45)*at*1.75;
        front+=vec3(.06,.50,.62)*T*edge*edge*1.1*at;
        vec3 deep=vec3(.020,.0065,.0060)+vec3(.030,.010,.016)*edge;
        e+=D*(front+deep)*1.15;ex+=D*13.;}
      vec3 q=p-vec3(-.98,1.02,.46);float g3=dot(q,q);e+=uIgn.x*(D*vec3(1.,.42,.20)*2.6/(1.+g3*34.)+vec3(1.,.62,.36)*(.0045/(g3+.0025)*exp(-g3*9.)+.045*h*exp(-g3*5.)));
      q=p-vec3(.26,.42,.02);g3=dot(q,q);e+=uIgn.y*(D*vec3(1.,.38,.18)*2.6/(1.+g3*38.)+vec3(1.,.58,.32)*(.0045/(g3+.0025)*exp(-g3*9.)+.045*h*exp(-g3*5.)));
      q=p-vec3(1.20,-.16,.62);g3=dot(q,q);e+=uIgn.z*(D*vec3(.80,.60,.60)*2.4/(1.+g3*38.)+vec3(.70,.82,1.)*(.0045/(g3+.0025)*exp(-g3*9.)+.045*h*exp(-g3*5.)));
      float a=exp(-ex*st);L+=A*e*(ex>1e-4?(1.-a)/ex:st);A*=a;t+=st;}}
  O=vec4(L,A);}`);
  const comp = U.prog(`uniform sampler2D uV;void main(){vec4 v=texture(uV,gl_FragCoord.xy/uRes);vec3 d=ray();
  O=vec4(v.rgb+v.a*(stars(d,pxa())*1.3+vec3(.002,.004,.008)),1.);}`);
  // bright stars with a hexagonal mirror's diffraction spikes
  const spiked = U.prog(`in vec4 vC; in float vS;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float s=0.;
  for(int i=0;i<3;i++){float a=float(i)*1.0472+.5236;vec2 q=vec2(dot(p,vec2(cos(a),sin(a))),dot(p,vec2(-sin(a),cos(a))));s+=exp(-abs(q.y)*vS*.55)*exp(-abs(q.x)*5.5);}
  s+=.35*exp(-abs(p.y)*vS*.6)*exp(-abs(p.x)*11.);
  float c=exp(-r*r*vS*vS*.045)*3.+.016/(r*r+.012)*.12;O=vec4(vC.rgb*(s*.42+c)*smoothstep(1.,.6,r),1.);}`,
  NEB + `uniform float uN2;
float den2(vec3 p){float d=shape(p);return d>.75?0.:sat((-d-texture(uNoise,vec3(p.x,p.y*.62-uT*.0016,p.z)*.23).r*.5+.06)*3.4);}
void main(){vec3 h=h33(ivec3(gl_VertexID,4,4)),g=h33(ivec3(gl_VertexID,9,2));vec3 p;float m;
  if(gl_VertexID<26){vec3 q=(h+h33(ivec3(gl_VertexID,2,1))-1.);p=uL+q*vec3(.75,.55,.75);m=.5+4.*pow(g.x,4.);if(gl_VertexID==0){p=uL;m=6.5;}}
  else{p=(h-.5)*vec3(8.,5.5,8.);m=.08+3.2*pow(g.x,14.);}
  vec3 c=mix(vec3(1.,.72,.48),vec3(.62,.78,1.),smoothstep(.25,.5,g.y));
  vec3 w=uRo-p;float len=length(w),T=0.;for(int i=1;i<=12;i++)T+=den2(p+w*(float(i)-.5)/12.);T=exp(-T*len/12.*9.);
  float px=clamp(m*uM*.13/pow(max(len,.4),.7),2.6,uM*.55);vec3 v=(p-uRo)*uCam;
  gl_Position=v.z<.05?vec4(9.,9.,9.,1.):vec4((v.xy*uF-uJit*v.z)*uM/uRes,0.,v.z);gl_PointSize=min(px,512.);vS=min(px,512.);vC=vec4(c*T*(.35+m*.8)*smoothstep(.05,.5,v.z),1.);}`);
  U.scenes.nebula = {
    grade: () => ({ exp: 1.5, bloom: .05, spread: 1.0, sharp: .3 }),
    draw(to, s, x) {
      const az = keys([[0, -1.25], [7, -.62], [14, .30], [20, .95], [25, 1.25]], s), el = keys([[0, -.20], [7, .10], [13, .02], [19, .34], [25, .62]], s), r = keys([[0, 5.3], [7, 2.55], [13, 2.05], [19, 3.1], [25, 5.0]], s);
      const ro = V.sph(r, az, el), ta = keys([[0, [.0, .5, 0]], [7, [-.75, .80, .1]], [13, [.15, .30, 0]], [19, [.2, .25, 0]], [25, [.1, .3, 0]]], s);
      const c = U.cam({ ro, ta, fov: 52, roll: keys([[0, .24], [10, -.08], [18, -.20], [25, -.05]], s) }, x.look), lit = t0 => s < t0 ? 0 : (1 - Math.exp(-(s - t0) * 9)) * (.62 + 2.2 * Math.exp(-(s - t0) * 1.5)), L = [.35, 2.15, .75];
      const k = U.volScale || 1, v = U.tmp('vol', to.w * k, to.h * k);
      U.pass(vol, v, { ...c, uT: s, uL: L, uIgn: [lit(5.8), lit(10.2), lit(14.6)] });
      U.pass(comp, to, { ...c, uV: v });
      U.points(spiked, to, 86, { ...c, uT: s, uL: L });
    }
  };
}
