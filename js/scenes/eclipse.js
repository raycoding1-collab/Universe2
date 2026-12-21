// A long lens on the Sun as the Moon slides across it. Units on screen: solar radii.
{
  const { ss, keys, clamp } = U, D = Math.PI / 180, SR = .00465;
  const fs = U.prog(`uniform sampler2D uMoon; uniform vec2 uOff,uMo,uGl; uniform float uVis,uTot,uCor,uRoll;
const float SR=.00465;
vec3 corona(vec2 p){float r=length(p);if(r<.96)return vec3(0.);float th=atan(p.y,p.x)-.42;
  float k=1.-1./max(r,1.);float t2=th-.36*sin(2.*th)*k;vec2 cs=vec2(cos(t2),sin(t2));
  float lr=log(max(r,1.));vec3 n=vec3(cs,0.);
  float eq=pow(abs(cs.x),1.5);
  float env=.30+1.5*smoothstep(-.35,.75,fbm(n*.34+vec3(0.,0.,.13+lr*.03))+eq*.55-.18);
  float f1=rdg(n*.9+vec3(0.,0.,lr*.10-uT*.006)),f2=rdg(n*2.3+vec3(.3,0.,lr*.13-uT*.013)),f3=rdg(n*5.9+vec3(0.,.2,lr*.17-uT*.026)),f4=rdg(n*14.+vec3(.1,.2,lr*.25-uT*.045));
  float fine=.42+.40*f1*f1+.36*f2*f2+.30*f3*f3+.16*f4;
  float plume=pow(sat(1.-eq),3.)*(.35+.9*pow(sat(f3),3.));
  float I=.75*pow(r,-11.)+.40*pow(r,-3.8)*env+.060*pow(r,-1.7)*env*env*env+plume*.10*pow(r,-4.);
  float lp=0.;for(int i=0;i<5;i++){float a=float(i)*1.31+.5,R=.10+.05*float(i%3);vec2 c=vec2(cos(a),sin(a));float d=abs(length(p-c)-R*(1.+.4*fbm(vec3(p*.6,float(i)*.2))));lp+=exp(-d*d/.0005)*exp(-max(r-1.,0.)*6.)*.35;}
  I=I*fine+lp*(.5+f2);
  // an eruption: a bubble of the corona tears loose and swells away
  float e=max(uT-9.6,0.)*.42;if(e>0.){vec2 w=vec2(cos(2.45),sin(2.45));vec2 q=p-w*(.98+.62*e);q=vec2(dot(q,w),dot(q,vec2(-w.y,w.x)));q.y*=.82;float R=.10+.44*e,Q=length(q);
    float fr=smoothstep(-.35,.75,q.x/max(Q,1e-3)),W=.045+.15*e,x=(Q-R)/W;
    float sh=(exp(-x*x)*.8+step(Q,R)*exp(-(R-Q)/(R*.55))*.28)*fr*(.55+.9*pow(sat(rdg(vec3(q/max(Q,1e-3)*.42,e*.08+Q/R*.22))),1.6)+.35*fbm(vec3(q/R*.9,e*.15+.3)));
    I+=max(sh,0.)*.24*smoothstep(0.,.35,e)*exp(-e*.50)*smoothstep(1.,1.05,r);}
  return I*mix(vec3(1.,.93,.86),vec3(.74,.86,1.),sat(k*1.8));}
vec3 prom(vec2 p){float r=length(p),h=r-1.;if(h<-.01||h>.16)return vec3(0.);float th=atan(p.y,p.x);vec3 n=vec3(p/r,0.);
  float H=.010+.12*pow(sat(fbm(n*.95+.21)*1.8-.12),2.);
  float w=rdg(vec3(p*2.4,uT*.022))*.7+rdg(vec3(p*6.1,.4-uT*.035))*.5;
  float b=smoothstep(H,H*.25,h)*(.25+1.2*pow(sat(w),2.));
  return vec3(1.,.17,.30)*b*7.+vec3(1.,.25,.35)*exp(-abs(h)/.006)*2.;}
void main(){vec2 s=rot(uRoll)*suv();vec2 p=(s/uF-uOff)/SR;float px=2./uM/uF/SR;
  vec3 d=normalize(vec3(s/uF,1.));d=normalize(vec3(d.x,d.y*.4+d.z*.916,-d.y*.916+d.z*.4));
  float r=length(p);vec3 c=stars(d,pxa())*.35*uTot;
  c+=corona(p)*uCor;
  float mu=sqrt(max(1.-r*r,0.)),disc=smoothstep(1.+px,1.-px,r);
  vec3 lim=pow(vec3(max(mu,.001)),vec3(.35,.50,.75));
  c=mix(c,lim*vec3(1.,.95,.88)*70.*(1.+.10*fbm(vec3(p*3.,uT*.02))),disc);
  c+=prom(p)*uTot;
  vec2 q=(p-uMo)/1.035;float a=atan(q.y,q.x),mr=length(q);vec3 mn=vec3(q/max(mr,1e-4),0.);
  float edge=1.+.0045*fbm(mn*1.9+.5)+.0032*fbm(mn*5.3)+.0016*fbm(mn*13.);
  float m=smoothstep(edge+px,edge-px,mr);
  if(m>0.){vec3 n=vec3(q,sqrt(max(1.-dot(q,q),0.)));vec2 uv=vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5);
    float al=texture(uMoon,uv).r;
    vec3 mc=vec3(.55,.70,1.)*al*al*.34*(.35+.65*n.z)*uTot+vec3(.0008,.001,.0016);c=mix(c,mc,m);}
  vec2 g=s-uGl;float ga=length(g),f=atan(g.y,g.x);
  float sp=.45+1.0*fbm(vec3(cos(f),sin(f),.7)*.8)+1.1*pow(abs(cos(f*3.+.35)),70.)+.7*pow(abs(cos(f*4.-.2)),160.);
  c+=uVis*vec3(1.,.90,.76)*(.034*max(sp,0.)/(ga*ga+.0016)+.42*exp(-ga*3.4)+.10*exp(-ga*1.1));
  float ring=exp(-pow((ga-.62)/.018,2.));c+=uVis*ring*.022*(.5+.5*cos(vec3(0.,2.1,4.2)+ga*40.));
  O=vec4(c,1.);}`);
  // fraction of the solar disc left uncovered when the Moon's centre is d solar radii away
  const open = (d, R = 1.035) => {
    d = Math.abs(d); if (d >= 1 + R) return 1; if (d <= R - 1) return 0;
    const a = Math.acos((d * d + 1 - R * R) / (2 * d)), b = Math.acos((d * d + R * R - 1) / (2 * d * R));
    return clamp(1 - (a + R * R * b - .5 * Math.sqrt((-d + 1 + R) * (d + 1 - R) * (d - 1 + R) * (d + 1 + R))) / Math.PI);
  };
  U.scenes.eclipse = {
    grade: s => ({ bloom: .06, streak: .10, exp: keys([[0, .75], [6, .55], [8.8, .8], [10.5, 1.25], [15.4, 1.3], [16.2, .85], [20, .7]], s), grain: .026 }),
    draw(to, s, x) {
      const fov = keys([[0, 24], [1.6, 9], [4, 3.3], [8.6, 2.75], [12, 2.05], [16, 1.6], [22, .9]], s);
      const m = keys([[0, 2.5], [1.8, 1.95], [5, .95], [8.4, .10], [9.4, .032], [12.4, 0], [15.3, -.0325], [16.6, -.11], [21, -.7]], s);
      const dir = [Math.cos(-.55), Math.sin(-.55)], mo = [dir[0] * m, dir[1] * m + .008];
      const vis = open(m), f = 1 / Math.tan(fov * D / 2), side = m > 0 ? -1 : 1, e = 1 - ss(0, .5, vis);
      const off = [(x.look ? -x.look[0] * .02 : 0) + SR * .25 * ss(4, 10, s) * (1 - ss(15, 20, s)), (x.look ? -x.look[1] * .02 : 0)];
      const gl = [(off[0] + side * dir[0] * SR * e) * f, (off[1] + side * dir[1] * SR * e) * f];
      const tot = 1 - ss(0, .012, vis);
      U.pass(fs, to, { uF: f, uT: s, uOff: off, uMo: mo, uGl: gl, uRoll: keys([[0, -.10], [9, .02], [22, .42]], s), uVis: Math.pow(vis, .42) * 1.15 * keys([[0, 1], [1.8, .8], [4.2, .20], [7.6, .32], [8.8, .8], [15, 1]], s), uTot: tot, uCor: .25 + 1.05 * tot, uMoon: U.maps.moon });
    }
  };
}
