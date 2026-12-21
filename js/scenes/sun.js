// Skimming the photosphere. Magnetic loops are drawn in dipole field-line coordinates.
{
  const { V, keys } = U;
  const fs = U.prog(`uniform vec3 uA[6]; uniform vec3 uM3[6]; uniform vec4 uP[6];
vec3 heat(float t){t=max(t,.02);return vec3(1.,.17,.018)*pow(t,1.7)*.62+vec3(1.,.50,.08)*pow(t,4.)*.62+vec3(.8,.75,.55)*pow(t,9.)*.5;}
float gran(vec3 n,float t,float k){vec3 w=.035*vec3(texture(uNoise,n*1.7+t*.006).b,texture(uNoise,n*1.7+.37-t*.005).b,texture(uNoise,n*1.7+.71).b);
  vec3 q=n+w;float a=texture(uNoise,q*1.9+vec3(0.,t*.004,0.)).g,b=texture(uNoise,q*4.7+vec3(t*.009,0.,0.)).g;
  float c=k>.0?texture(uNoise,q*11.3+vec3(0.,0.,t*.018)).g:.5;return a*.30+b*.42+c*.40*k+(1.-k)*.2;}
vec4 surf(vec3 n,float mu,float lod){float t=uT;float g=gran(n,t,sat(1.6-lod));
  float big=fbm(n*.62+vec3(0.,t*.0008,0.));float T=.36+2.1*(g-.47)+.22*big;
  float fil=rdg(n*1.5+.05*fbm(n*4.)+t*.0006);T+=.22*pow(sat(fil),4.);
  float ac=0.,um=0.,pn=0.;
  for(int i=0;i<6;i++){vec3 dv=n-uA[i];float q=length(dv)/uP[i].x;if(q>3.)continue;
    ac+=exp(-q*q*1.1)*uP[i].y;
    for(int k=0;k<2;k++){vec3 c=normalize(uA[i]+uM3[i]*uP[i].x*(k==0?.42:-.50));float r=length(n-c)/uP[i].x*(1.+.55*fbm(n*5.+float(k)*.3));float s=k==0?.27:.20;
      um=max(um,smoothstep(s,s*.55,r));float a=atan(dot(n-c,uM3[i]),dot(n-c,cross(uA[i],uM3[i])));
      pn=max(pn,smoothstep(s*2.1,s*.9,r)*(.65+.35*sin(a*46.+fbm(n*9.)*9.+r*3.)));}}
  T+=ac*(.42*pow(sat(rdg(n*3.3+t*.0015)),3.)+.26);
  T=mix(T,.12,pn*.72);T=mix(T,-.6,um);
  T=.18+.5*(T+sqrt(T*T+.05));T*=mix(.50,1.,pow(mu,.55));T+=.22*pow(1.-mu,5.);
  return vec4(heat(T)*.8,ac);}
void main(){vec3 d=ray(),o=uRo;vec2 e=sph(o,d,1.);vec3 c=vec3(0.);bool hit=e.x<e.y&&e.x>0.;float px=pxa();
  float tc=max(-dot(o,d),0.);vec3 pc=o+d*tc;float rc=length(pc);
  if(hit){vec3 n=o+d*e.x;float mu=max(-dot(n,d),0.);c=surf(normalize(n),mu,log2(max(e.x*px*420./max(mu,.25),1.))).rgb;}
  else{c=stars(d,px)*.25;}
  float h=rc-1.;vec3 cn=pc/rc;
  if(!hit&&tc>0.){
    float sp=.5+.5*rdg(vec3(cn*7.+uT*.004))+.6*rdg(vec3(cn*17.-uT*.007));
    c+=vec3(1.,.24,.05)*exp(-h/(.006+.007*max(sp,0.)))*1.8;
    float st=.55+.75*sat(fbm(cn*.8)+.35)+.35*rdg(cn*2.6)+.2*rdg(cn*7.);
    c+=vec3(1.,.42,.12)*(.34*exp(-h/.05)+.13*exp(-h/.24)+.05*exp(-h/.9))*max(st,.1)*.55;}
  // Field lines of a buried dipole: r = l sin^2(theta), each lying in one plane through the axis.
  vec3 L=vec3(0.);
  for(int i=0;i<6;i++){float R=uP[i].x;vec2 b=sph(o-uA[i],d,R*2.6);if(b.x>b.y||b.y<0.)continue;
    vec3 org=uA[i]*(1.-R*.34),m=uM3[i],bx=cross(uA[i],m);float tm=-dot(o-uA[i],d);
    float near=length(o+d*tm-uA[i])/R;if(!hit||tm<e.x)L+=vec3(1.,.34,.07)*.20*exp(-near*near*1.3)*uP[i].z;
    for(int k=0;k<15;k++){vec3 hh=h33(ivec3(i,k,5));float ph=(float(k)-7.+hh.x-.5)*.155;
      vec3 e1=cos(ph)*uA[i]+sin(ph)*bx,nk=cos(ph)*bx-sin(ph)*uA[i];float dn=dot(d,nk);if(abs(dn)<.004)continue;
      float t=dot(org-o,nk)/dn;if(t<=0.||(hit&&t>e.x))continue;
      vec3 p=o+d*t;if(dot(p,p)<1.)continue;vec3 q=(p-org)/R;if(dot(q,e1)<0.)continue;
      float r=length(q),ct=dot(q,m)/r,s2=max(1.-ct*ct,.03),l=r/s2;if(l>3.4)continue;
      l*=1.+.05*fbm(vec3(ph*.6,ct*.35,float(i)*.21+uT*.003));
      float alt=(length(p)-1.)/R;
      for(int j=0;j<4;j++){vec3 h=h33(ivec3(i*7+k,j,11));float lj=(.62+h.x*(1.15+.9*h.z*h.z))*(1.-.10*ph*ph);
        float w=(.008+.016*h.y)*l,g=max(w,px*t/R*1.1)/max(abs(dn),.22);float x=(l-lj)/g;if(abs(x)>5.)continue;
        float flow=.35+1.5*pow(sat(.5+1.3*texture(uNoise,vec3(ct*.16-uT*.012*(h.z-.5)*3.,h.x*7.,h.y*5.)).b),3.);
        L+=(exp(-x*x)+.10*exp(-abs(x)*.9))*min(w/(px*t/R*1.1),1.)*flow*(.5+1.3*exp(-alt*2.2))*(.3+h.z)*uP[i].z*mix(vec3(1.,.30,.05),vec3(1.,.66,.30),h.y);}}}
  c+=L*.72;
  O=vec4(c,1.);}`);
  // active regions: [azimuth, elevation, size, activity, loop brightness, field direction]
  const AR = [[.10, .26, .15, 1.0, 2.6, .4], [-.62, .33, .11, .8, 2.2, 1.2], [.66, -.20, .13, .9, 2.4, -.5], [-.20, -.36, .10, .8, 1.7, .9], [1.25, .30, .17, .9, 2.6, .1], [-1.30, -.10, .16, .9, 2.4, -.2]];
  const A = [], M = [], P = [];
  for (const [az, el, r, ac, lo, ang] of AR) {
    const n = V.sph(1, az, el), t = V.norm(V.cross([0, 1, 0], n)), b = V.cross(n, t);
    A.push(...n); M.push(...V.add(V.mul(t, Math.cos(ang)), V.mul(b, Math.sin(ang)))); P.push(r, ac, lo, 0);
  }
  U.scenes.sun = {
    grade: s => ({ bloom: .075, spread: 1.05, streak: .03, exp: keys([[0, .9], [18, .95]], s) }),
    draw(to, s, x) {
      const az = keys([[0, -.75], [10, .15], [20, 1.05]], s), el = keys([[0, .10], [9, .30], [20, .22]], s), r = keys([[0, 1.75], [6, 1.42], [12, 1.50], [20, 3.9]], s);
      const ro = V.sph(r, az, el), t = keys([[0, .95], [7, .80], [13, .72], [20, .1]], s);
      const side = V.norm(V.cross([0, 1, 0], ro)), ta = V.add(V.mul(side, t), [0, .16 * t, 0]);
      const c = U.cam({ ro, ta, fov: 48, roll: keys([[0, .62], [10, .42], [20, .10]], s) }, x.look);
      U.pass(fs, to, { ...c, uT: s * 1.6, uA: A, uM3: M, uP: P });
    }
  };
}
