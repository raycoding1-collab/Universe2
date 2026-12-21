// A red supergiant runs out of fuel, falls in on itself, and leaves a pulsar behind.
{
  const { V, keys, ss, clamp } = U, T0 = 6.2;
  const giant = U.prog(`uniform float uR,uHeat,uFlash;
void main(){vec3 d=ray(),o=uRo;float px=pxa();vec3 c=sky(d,px)*.6;float tc=max(-dot(o,d),0.);vec3 pc=o+d*tc;float rc=length(pc);vec3 cn=pc/rc;
  float R=uR*(1.+.035*fbm(cn*.5+uT*.004)+.012*fbm(cn*1.7+uT*.01));vec2 e=sph(o,d,R);
  float sm=.5+.6*fbm(cn*.9+uT*.003)+.4*rdg(cn*2.3-uT*.004);float h=rc/uR-1.;
  c+=vec3(1.,.16,.035)*max(sm,.05)*(.85*exp(-max(h,0.)/.05)+.20*exp(-max(h,0.)/.32))*step(e.y,e.x)*(1.+uHeat);
  if(e.x<e.y&&e.x>0.){vec3 n=normalize(o+d*e.x);float mu=max(-dot(n,d),0.);
    vec3 w=n+.10*vec3(texture(uNoise,n*.5+uT*.004).b,texture(uNoise,n*.5+.4).b,texture(uNoise,n*.5+.7-uT*.003).b);
    float g=texture(uNoise,w*.42+uT*.003).g*.62+texture(uNoise,w*1.25-uT*.005).g*.34+texture(uNoise,w*3.6+uT*.008).g*.20;
    float t=.16+2.4*(g-.50)+.5*fbm(n*.3+uT*.002);t=.10+.5*(t+sqrt(t*t+.04));t*=mix(.35,1.,pow(mu,.6));t*=1.+uHeat*1.7;
    c=vec3(1.,.10,.015)*pow(t,1.5)*1.5+vec3(1.,.40,.07)*pow(t,3.2)*1.5+vec3(.8,.8,.7)*pow(t,6.)*.35;
    c+=vec3(1.,.14,.03)*pow(1.-mu,3.)*.35;}
  float a=acos(clamp(dot(d,normalize(-o)),-1.,1.));c+=uFlash*vec3(.75,.88,1.)*(.10/(a*a*18.+.004)+3.*exp(-a*1.4));
  O=vec4(c,1.);}`);
  const remnant = U.prog(`uniform float uR,uAge,uK,uPul;
void main(){vec3 d=ray(),o=uRo;vec3 L=vec3(0.);float A=1.;vec2 b=sph(o,d,uR*1.16);
  if(b.x<b.y&&b.y>0.){float t0=max(b.x,0.),t1=b.y;int N=int(64.*uStep+.5);float ds=(t1-t0)/float(N),j=ign(gl_FragCoord.xy);
    for(int i=0;i<N;i++){vec3 p=o+d*(t0+(float(i)+j)*ds);float r=length(p);vec3 n=p/r;float x=r/uR;
      x/=1.+.20*texture(uNoise,n*.33+.2).r+.07*texture(uNoise,n*1.1).r;if(x>1.10)continue;
      vec3 em=vec3(0.);float f=0.,env=smoothstep(.34,.70,x)*smoothstep(1.03,.90,x),sh=exp(-pow((x-.99)/.022,2.));
      if(env>.002||sh>.002){
        vec3 q=n+.10*vec3(texture(uNoise,n*.9+.1).b,texture(uNoise,n*.9+.4).b,texture(uNoise,n*.9+.8).b);
        float w2=1.-abs(texture(uNoise,q*1.30+vec3(0.,x*.34,.3)).a)*2.2;
        if(env>.002){float w1=1.-abs(texture(uNoise,q*.55+vec3(x*.22)).b)*2.4,w3=1.-abs(texture(uNoise,q*3.1+vec3(x*.5,.2,0.)).b)*2.;
          f=pow(sat(w1),12.)*1.3+pow(sat(w2),11.)*1.0+pow(sat(w3),9.)*.5;f*=env*(.35+1.2*sat(.5+texture(uNoise,q*.4+.6).r));
          vec3 fc=mix(vec3(1.,.11,.03),vec3(1.,.42,.10),sat(.5+texture(uNoise,q*.6+.35).r*1.5));fc=mix(fc,vec3(.08,.62,.62),smoothstep(.12,.42,texture(uNoise,q*.8+.77).a));
          em=fc*f*3.4+vec3(1.,.50,.20)*exp(-uAge*1.3)*env*2.2;}
        em+=vec3(.16,.42,1.)*sh*(.55+.8*sat(w2))*.75;}
      float sy=exp(-x*x*4.2);if(uPul>0.&&sy>.01)em+=vec3(.22,.38,.95)*max(sy*(.55+.6*texture(uNoise,p/uR*.7+vec3(0.,uT*.002,0.)).r+.35*rdg(p/uR*1.5)),0.)*.16*uPul;
      float near=smoothstep(0.,.5,length(p-o));
      L+=A*em*ds/uR*near;A*=exp(-f*ds/uR*1.3*near);}}
  O=vec4(L*uK,A);}`);
  const behind = U.prog(`uniform sampler2D uV;void main(){vec4 v=texture(uV,gl_FragCoord.xy/uRes);O=vec4(v.rgb+v.a*sky(ray(),pxa())*.8,1.);}`);
  const pulsar = U.prog(`uniform vec3 uB; uniform float uK,uSpin,uSwp;
vec3 lines(vec3 o,vec3 d,float px){vec3 L=vec3(0.);vec3 a=normalize(cross(uB,vec3(.2,.3,1.))),b=cross(uB,a);
  for(int k=0;k<11;k++){float ph=(float(k)+.5)*PI/11.;vec3 e=cos(ph)*a+sin(ph)*b,n=cos(ph)*b-sin(ph)*a;float dn=dot(d,n);if(abs(dn)<.003)continue;
    float t=-dot(o,n)/dn;if(t<=0.)continue;vec3 p=o+d*t;float r=length(p),ct=dot(p,uB)/r,s2=max(1.-ct*ct,.004),l=r/s2;
    if(r<.17||l>5.)continue;vec2 q=sph(o,d,.17);if(q.x<q.y&&q.x>0.&&t>q.x)continue;
    float side=dot(p,e)>0.?0.:50.;
    for(int j=0;j<4;j++){vec3 h=h33(ivec3(k+int(side),j,6));float lj=.42+.62*float(j)+.28*h.x+.10*float(j*j);float g=max(.006*l,px*t*1.1)/max(abs(dn),.25);float x=(l-lj)/g;if(abs(x)>5.)continue;
      float pu=.35+1.6*pow(sat(sin(ct*5.-uT*7.*(h.y>.5?1.:-1.)+h.z*6.)),6.);
      L+=(exp(-x*x)+.12*exp(-abs(x)))*min(.006*l/(px*t*1.1),1.)*pu*exp(-r*.55)*mix(vec3(.30,.48,1.),vec3(.72,.42,1.),h.y);}}
  return L;}
void main(){vec3 d=ray(),o=uRo;float px=pxa();vec3 c=vec3(0.);
  vec2 e=sph(o,d,.17);bool hit=e.x<e.y&&e.x>0.;
  if(hit){vec3 n=(o+d*e.x)/.17;float mu=-dot(n,d);float cap=smoothstep(.86,.97,abs(dot(n,uB)));c+=vec3(.42,.62,1.)*(1.5+.9*fbm(n*1.4))*(.35+.65*mu)+vec3(.9,.95,1.)*cap*14.;}
  float tc=max(-dot(o,d),0.);float rc=length(o+d*tc);if(!hit)c+=vec3(.35,.55,1.)*(.020/(rc*rc+.004)*.30+.35*exp(-(rc-.17)/.045));
  c+=lines(o,d,px)*.42;
  // the two beams
  for(int s=0;s<2;s++){vec3 a=s==0?uB:-uB;float da=dot(d,a),oa=dot(o,a),od=dot(o,d);float den=max(1.-da*da,1e-3);
    float t=(oa*da-od)/den,u=(oa-da*od)/den;if(t<0.){t=0.;u=oa;}if(u<.12)u=.12;t=max(dot(a*u-o,d),0.);float w=.016+.050*u;float q=length(o+d*t-a*u);
    if(hit&&e.x<t)continue;
    float I=exp(-q*q/(w*w))*.050/w*exp(-u*.16)/sqrt(den)*(.75+.5*texture(uNoise,vec3(u*.12-uT*.5,.3,.6)).b);
    c+=min(I,9.)*vec3(.34,.60,1.)*1.15+min(exp(-q/(w*2.2))*.012/w*exp(-u*.2),2.)*vec3(.30,.36,1.);}
  // equatorial wind: bright rings running outwards, as Chandra saw in the Crab
  if(abs(d.y)>1e-4){float t=-o.y/d.y;if(t>0.&&!(hit&&t>e.x)){vec3 p=o+d*t;float r=length(p.xz);float w=0.;for(int i=0;i<4;i++){float f=fract(uT*.16+float(i)*.25),R=.55+f*4.6;w+=exp(-pow((r-R)/(.030+.10*f),2.))*(1.-f)*smoothstep(0.,.1,f);}
      float n=.6+.6*fbm(vec3(p.xz*.55,uT*.02))+.3*rdg(vec3(p.xz*1.5,.4));c+=vec3(.22,.42,1.)*(w*.45*n+.035*exp(-r*.7)*n)/(.35+abs(d.y)*1.6);}}
  c+=uSwp*vec3(.70,.86,1.)*(.35+1.8*exp(-3.*acos(clamp(dot(d,normalize(-o)),-1.,1.))));
  O=vec4(c*uK,1.);}`);
  U.PULSE = 1.25;                          // seconds per turn, shared with the score
  U.scenes.nova = {
    grade: s => ({ exp: keys([[0, 1], [T0 - .3, 1], [T0 + .3, 1.2], [9, 1.05], [27, 1.1]], s), bloom: s < T0 + 1 ? .07 : .05, streak: .08 * ss(T0 - .3, T0, s) * ss(T0 + 2.6, T0 + .6, s) + .03 * ss(13, 15, s) }),
    draw(to, s, x) {
      const a = s - T0;
      if (a < .12) {
        const col = clamp((s - 5.35) / .85), R = 1 - .80 * col * col * col, r = keys([[0, 3.6], [4, 2.35], [T0, 2.6]], s);
        const shake = .012 * ss(3.5, 6.1, s), ro = V.sph(r, .5 + s * .045, .12 + s * .015), ta = [.42 - .42 * ss(3, 5.6, s) + shake * Math.sin(s * 61), .05 + shake * Math.sin(s * 47 + 1), 0];
        U.pass(giant, to, { ...U.cam({ ro, ta, fov: 50, roll: .2 - s * .03 }, x.look), uT: s * (1 + .10 * s), uR: R, uHeat: 2.2 * col * col + .25 * ss(3, 5.3, s), uFlash: a > -.10 ? 40 : 0 });
        return;
      }
      const R = 7.2 * (1 - Math.exp(-a / 3.4)) + .25, near = U.sss(8.6, 14.5, s);
      const r = keys([[T0, 9.5], [9.5, 8.6], [14.6, 2.15], [21, 1.75], [27.5, 5.6]], s), az = keys([[T0, .8], [12, 1.5], [19, 2.2], [27.5, 2.75]], s), el = keys([[T0, .16], [12, .34], [19, .20], [27.5, .44]], s);
      const ro = V.sph(r, az, el), c = U.cam({ ro, ta: [0, 0, 0], fov: 54, roll: keys([[T0, .05], [15, -.30], [27.5, .12]], s) }, x.look);
      const q = U.volScale || 1, gas = U.tmp('vol', to.w * q, to.h * q);
      U.pass(remnant, gas, { ...c, uT: s, uR: R, uAge: a, uK: .50 * U.lerp(1, .42, near) + 1.5 * Math.exp(-a * 1.5), uPul: ss(2, 6, a) });
      U.pass(behind, to, { ...c, uV: gas });
      const f = 14 * Math.exp(-a * 2.2) + .8 * Math.exp(-a * .7);
      const w = 2 * Math.PI * s / U.PULSE, tilt = .72, B = V.norm([Math.sin(tilt) * Math.cos(w), Math.cos(tilt), Math.sin(tilt) * Math.sin(w)]);
      const v = V.norm(ro), hit = Math.max(Math.abs(V.dot(B, v)), 0), sw = Math.pow(ss(.90, 1, hit), 2) * near * .55;
      U.pass(pulsar, to, { ...c, uT: s, uB: B, uK: ss(1.4, 5, a), uSwp: sw }, true);
      if (f > .01) U.pass(flash, to, { uK: f }, true);
    }
  };
  const flash = U.prog(`uniform float uK;void main(){vec2 p=suv();float r=length(p),f=atan(p.y,p.x);float s=.6+.9*fbm(vec3(cos(f),sin(f),.2)*.7);O=vec4(vec3(.72,.86,1.)*uK*(.03*s/(r*r+.004)+.55*exp(-r*1.3)),1.);}`);
}
