// Low orbit before dawn, then a long fall away from home.
{
  const { V, ss, keys, lerp } = U, D = Math.PI / 180;
  const HR = .0021, X = 1 / HR;
  const fs = U.prog(`uniform sampler2D uDay,uNight,uCloud; uniform vec3 uSun,uSunC; uniform float uLit;
const float HR=.0021,HM=.0007,RA=1.024;
const vec3 bR=vec3(.050,.112,.268)/HR,bO=vec3(.0110,.0285,.0016)/HR; const float bM=.014/HM;
float chap(float X,float h,float c){float q=sqrt(X+h);
  if(c>=0.)return q/(q*c+1.)*exp(-h);
  float x0=sqrt(max(1.-c*c,0.))*(X+h),c0=sqrt(x0);
  return 2.*c0*exp(min(X-x0,40.))-q/(1.-q*c)*exp(-h);}
vec3 sunAt(vec3 p){float r=length(p),h=max(r-1.,0.),c=dot(p,uSun)/r;
  return exp(-min((bR+bO)*HR*chap(1./HR,h/HR,c)+bM*1.1*HM*chap(1./HM,h/HM,c),vec3(70.)));}
void air(vec3 o,vec3 d,float a,float b,out vec3 L,out vec3 Tr){
  int N=int(26.*max(uStep,.5)+.5);float ds=(b-a)/float(N),j=ign(gl_FragCoord.xy);vec3 od=vec3(0.);L=vec3(0.);
  float mu=dot(d,uSun),g=.76,pR=.0597*(1.+mu*mu),pM=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  for(int i=0;i<N;i++){vec3 p=o+d*(a+(float(i)+j)*ds);float h=max(length(p)-1.,0.),dR=exp(-h/HR),dM=exp(-h/HM);
    vec3 e=(bR+bO)*dR+bM*1.1*dM,s=sunAt(p);
    L+=exp(-od-e*ds*.5)*(s*(bR*dR*pR+bM*dM*pM)+bR*dR*s*.02)*ds;od+=e*ds;}
  Tr=exp(-od);L*=15.;}
vec2 ll(vec3 n){return vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5);}
float cloud(vec3 n,float lod){float c=textureLod(uCloud,ll(n),lod).r;
  float d=fbm(n*9.)*.55+fbm(n*31.)*.35*sat(1.5-lod*.6);return sat(c*(1.05+d*1.5)-.02);}
vec3 aurora(vec3 o,vec3 d){vec2 a=sph(o,d,1.052),b=sph(o,d,1.0145);if(a.x>a.y)return vec3(0.);
  float t0=max(a.x,0.),t1=a.y;if(b.x<b.y&&b.x>0.)t1=b.x;if(t1<=t0)return vec3(0.);
  vec3 pole=normalize(vec3(-.17,.985,.04)),ex=normalize(cross(pole,vec3(0.,0.,1.))),ez=cross(ex,pole),L=vec3(0.);
  int N=int(44.*uStep+.5);float ds=(t1-t0)/float(N),j=ign(gl_FragCoord.xy+17.),hz=sqrt(dot(o,o)-1.);
  for(int i=0;i<N;i++){vec3 p=o+d*(t0+(float(i)+j)*ds);float r=length(p),h=(r-1.0145)/.0375;vec3 n=p/r;
    float c=dot(n,pole);if(c<.8253||c>.9759||h<0.)continue;float th=acos(c),ph=atan(dot(n,ex),dot(n,ez));
    vec3 q=vec3(cos(ph),sin(ph),0.)*.6;
    float w=.36+.045*fbm(q+vec3(0.,0.,uT*.006))+.012*fbm(q*5.+vec3(0.,0.,uT*.02));
    float s=0.;for(int k=0;k<3;k++){float f=float(k);float x=(th-w-.026*f-.012*fbm(q*3.+f*.37+vec3(0.,0.,uT*.012)))/(.0032+.002*f);s+=exp(-x*x)*(1.-.25*f)*sat(.35+1.6*fbm(q*2.+f*.21+uT*.01));}
    s+=.16*exp(-pow((th-w-.02)/.03,2.));
    float ray=.45+1.1*pow(sat(.5+fbm(vec3(q.xy*24.,uT*.03))),2.);
    float base=smoothstep(0.,.05,h);
    L+=s*ray*base*smoothstep(1.30,.70,(t0+(float(i)+j)*ds)/hz)*(vec3(.10,1.,.38)*exp(-h*5.5)+vec3(.55,.10,.75)*.42*exp(-pow((h-.42)/.27,2.))+vec3(1.,.10,.28)*.16*exp(-pow((h-.75)/.25,2.)))*ds;}
  return L*30.;}
vec3 glare(vec3 d,vec3 c){vec3 v=d*uCam,s=uSun*uCam;if(s.z<0.)return vec3(0.);float a=acos(clamp(dot(d,uSun),-1.,1.));
  float f=atan(v.y-s.y,v.x-s.x);float sp=.6+.8*fbm(vec3(cos(f),sin(f),.3)*.9)+.5*pow(abs(cos(f*3.+.4)),40.);
  return c*(.00042*sp/(a*a+.00005)+.020*exp(-a*9.)+vec3(.004,.006,.012)*exp(-a*2.6));}
void main(){vec3 d=ray(),o=uRo;vec2 e=sph(o,d,1.),a=sph(o,d,RA);vec3 c=vec3(0.),L=vec3(0.),Tr=vec3(1.);
  bool hit=e.x<e.y&&e.x>0.;
  if(a.x<a.y&&a.y>0.)air(o,d,max(a.x,0.),hit?e.x:a.y,L,Tr);
  if(hit){vec3 n=o+d*e.x;float ndv=max(-dot(n,d),.03),nl=dot(n,uSun);
    float lod=log2(max(e.x*pxa()/pow(ndv,.55)/(2.*PI/4096.),1.));vec2 uv=ll(n);
    vec3 al=textureLod(uDay,uv,lod).rgb,ni=textureLod(uNight,uv,lod).rgb;
    float det=fbm(n*24.)*.5+fbm(n*71.)*.5*sat(2.-lod);al*=1.+.35*det;
    float wat=sat((al.b-al.r*1.25)*30.)*sat(1.3-al.g*8.);
    float cl=cloud(n,lod),sh=cloud(normalize(n+uSun*.006),lod);
    vec3 S=sunAt(n*1.0005);float nd=max(nl,0.);
    vec3 col=al*(S*nd*(1.-.65*sh)*5.2+vec3(.05,.10,.2)*.35*smoothstep(-.12,.3,nl));
    vec3 hv=normalize(uSun-d);col+=wat*S*nd*pow(max(dot(n,hv),0.),160.)*2.2*(1.-cl);
    float city=max(ni.r-ni.b*.75-.004,0.);
    float den=lum(vec3(city))*14.,px=e.x*pxa()/pow(ndv,.6),pts=0.;vec2 q=uv*vec2(2.*PI*max(cos(asin(n.y)),.2),PI);
    for(int k=0;k<4;k++){float g=1500./exp2(float(k));vec2 u=q*g;vec3 h=h33(ivec3(floor(u),k+40));vec2 f=fract(u)-.25-.5*h.xy;
      float w=max(.13,px*g*.55);pts+=step(h.z,den*(1.1-.2*float(k))+.004*step(.004,city))*exp(-dot(f,f)/(w*w))*(.017/(w*w))*sat(1.6-px*g*1.1)*(.5+float(k)*.55);}
    vec3 warm=mix(vec3(1.,.47,.15),vec3(1.,.86,.66),sat(fbm(n*29.)*1.6+.35+city*2.));
    float dark=smoothstep(.05,-.10,nl);
    col+=warm*(city*(3.2+9.*sat(px*300.-.4))+pts*1.5)*dark*(1.-.8*cl);
    vec3 cc=vec3(.92)*(sunAt(n*1.0018)*max(nl*.92+.06,0.)*5.0*(1.-.35*sat(sh-cl+.3)))+vec3(.05,.09,.17)*.5*smoothstep(-.14,.25,nl);
    cc+=vec3(.0018,.0026,.0048)*(1.+det);col+=al*vec3(.012,.018,.032)*dark;
    c=mix(col,cc,sat(cl*1.1));
  }else c=sky(d,pxa());
  c=c*Tr+L;
  float tc=-dot(o,d);if(tc>0.&&!hit){float rc=length(o+d*tc);
    c+=(vec3(.16,.62,.30)*exp(-pow((rc-1.0150)/.0013,2.))+vec3(.5,.22,.12)*.25*exp(-pow((rc-1.021)/.006,2.)))*.020;
    if(dot(d,uSun)>.9999892)c+=Tr*vec3(1.,.93,.82)*900.;}
  if(uLit>0.)c+=aurora(o,d)*uLit;c+=glare(d,uSunC);
  O=vec4(c,1.);}`);

  const chap = (x, h, c) => {
    const q = Math.sqrt(x + h); if (c >= 0) return q / (q * c + 1) * Math.exp(-h);
    const x0 = Math.sqrt(1 - c * c) * (x + h); return 2 * Math.sqrt(x0) * Math.exp(Math.min(x - x0, 40)) - q / (1 - q * c) * Math.exp(-h);
  };
  // colour and strength of the Sun as the camera sees it, through whatever air is in the way
  const sunColour = (ro, sun) => {
    const r = V.len(ro), c = V.dot(ro, sun) / r;
    const dep = r * Math.sqrt(1 - c * c), vis = c > 0 ? 1 : ss(.9965, 1.0035, dep), t = c > 0 ? 0 : HR * 2 * Math.sqrt(Math.max(dep, 1) * X) * Math.exp(-Math.max(dep - 1, 0) / HR);
    return [.061, .140, .27].map((b, i) => vis * Math.exp(-Math.min(b / HR * t * .55, 12)) * [1, .93, .82][i]);
  };
  U.scenes.earth = {
    grade: s => ({ bloom: .05, streak: .05, exp: keys([[0, 1.5], [9, 1.35], [16, .95], [32, 1.05]], s) }),
    view(s, look) {
      const h = keys([[0, .15], [10, .20], [17, .32], [25, 1.5], [35, 3.9]], s);
      const lat = 42 * D, lon = keys([[0, -9 * D], [18, 5 * D], [35, 15 * D]], s);
      const c = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)], east = [Math.cos(lon), 0, -Math.sin(lon)], north = V.cross(c, east);
      const az = 38 * D, a = V.norm(V.add(V.mul(east, Math.cos(az)), V.mul(north, Math.sin(az))));
      const dip = Math.acos(1 / (1 + h));
      const el = keys([[0, -19 * D], [5.5, -2.6 * D], [8, .10 * D], [12, 1.4 * D], [18, 5 * D], [35, 64 * D]], s);
      const A = Math.PI / 2 + dip - el, sun = V.add(V.mul(c, Math.cos(A)), V.mul(a, Math.sin(A)));
      const beta = lerp(dip + 9 * D, Math.PI / 2 - 7 * D * Math.min(1, 3 / (1 + h)), U.sss(17, 27, s));
      const ro = V.mul(c, 1 + h), f = V.add(V.mul(a, Math.cos(beta)), V.mul(c, -Math.sin(beta))), up = V.add(V.mul(a, Math.sin(beta)), V.mul(c, Math.cos(beta)));
      const cam = U.cam({ ro, ta: V.add(ro, f), up, fov: 50, roll: keys([[0, -.16], [14, -.05], [32, .95]], s) }, look);
      return { cam, sun, ro, h };
    },
    draw(to, s, x) {
      const { cam, sun, ro, h } = this.view(s, x.look);
      U.pass(fs, to, { ...cam, uT: s, uSun: sun, uSunC: V.mul(sunColour(ro, sun), 1), uDay: U.maps.day, uNight: U.maps.night, uCloud: U.maps.clouds, uLit: ss(1.6, .5, h) });
    }
  };
  // The last shot is the first sunrise again. The dot the universe shrinks to lands on the Sun.
  const DAWN = 8.15, RATE = .42;
  U.scenes.home = {
    grade: s => U.scenes.earth.grade(DAWN + s * RATE),
    draw(to, s, x) { U.scenes.earth.draw(to, DAWN + s * RATE, x); }
  };
  U.dawnAt = s => {   // where the Sun sits on screen, s seconds into that last shot
    const { cam, sun } = U.scenes.earth.view(DAWN + s * RATE), c = cam.uCam, z = V.dot(sun, c.slice(6));
    return [V.dot(sun, c.slice(0, 3)) / z * cam.uF, V.dot(sun, c.slice(3, 6)) / z * cam.uF];
  };
}
