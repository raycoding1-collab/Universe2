// Two black holes spiral together and shake the sheet they are lying on.
{
  const { V, keys, ss } = U, TC = 12.6;
  U.CHIRP = TC;                                  // merger time within the shot, shared with the score
  const PH = `const float TC=${TC.toFixed(2)};
float tau(float t){return max(TC-t,.0);}
float phase(float t){float u=TC-t;return u>0.?-5.6*pow(u+.02,.625):-5.6*pow(.02,.625)-u*13.;}
float sepr(float t){return 1.72*pow(tau(t)/TC,.27)+.0;}
float amp(float t){float u=TC-t;return u>0.?.30+1.15*pow(u*.55+.18,-.62)*.55:2.05*exp(u*1.15);}
vec2 bpos(float t){return .5*sepr(t)*vec2(cos(phase(t)),sin(phase(t)));}
const float C=3.1;
float strain(vec2 p,float t){float r=length(p),tr=t-r/C;float a=atan(p.y,p.x);return amp(tr)*cos(2.*(a-phase(tr)))*smoothstep(.35,2.2,r)/(1.1+.30*r);}
float well(vec2 p,float t){float m=smoothstep(.35,0.,sepr(t));vec2 b=bpos(t);float a=length(p-b),c=length(p+b);return -.62/(a+.34)-.62/(c+.34)-m*.35/(length(p)+.35);}
float hgt(vec2 p,float t){return .62*strain(p,t)+well(p,t)*.55;}
`;
  const pts = U.sprites(PH + `uniform int uN; uniform float uRad[2];
bool hid(vec3 p,vec3 c,float r){vec3 d=p-uRo;float L=length(d);d/=L;vec3 q=uRo-c;float b=dot(q,d),k=dot(q,q)-r*r,h=b*b-k;return h>0.&&-b-sqrt(h)<L&&-b>0.;}
void main(){ivec2 i=ivec2(gl_VertexID%uN,gl_VertexID/uN);vec2 u=(vec2(i)+.5)/float(uN)*2.-1.;vec2 q=u*(6.+9.*abs(u));
  float r=length(q);float h=hgt(q,uT),s=strain(q,uT);vec3 p=vec3(q.x,h,q.y);
  vec2 b=bpos(uT);float yb=-.10;vec3 A=vec3(b.x,yb,b.y),B=vec3(-b.x,yb,-b.y);bool o=hid(p,A,uRad[0])||hid(p,B,uRad[1]);
  float line=max(step(.5,float(i.x%8==0)),step(.5,float(i.y%8==0)));
  float e=abs(s);vec3 c=mix(vec3(.05,.13,.34),vec3(.16,.55,1.),sat(.5+s*1.1));c=mix(c,vec3(.80,.94,1.),sat(e*1.25-.15));
  c+=vec3(1.,.55,.25)*exp(-min(length(q-b),length(q+b))*2.1)*.9;
  float g=(.18+1.5*e*e+.55*line)*smoothstep(15.,8.,r);
  place(p,.030,c*g*(o?0.:1.)*1.55,1.25);}`);
  const bg = U.prog(PH + `uniform float uRad[2]; uniform float uFl;
void main(){vec3 d=ray(),o=uRo;vec2 b=bpos(uT);float yb=-.10;vec3 c=vec3(0.);vec3 dd=d;float bl=1.;
  for(int i=0;i<2;i++){vec3 q=(i==0?1.:-1.)*vec3(b.x,0.,b.y)+vec3(0.,yb,0.)-o;float t=dot(q,d);vec3 n=d*t-q;float r=length(n);if(t>0.)dd-=n/r*min(uRad[i]*uRad[i]*1.9/(r*t),.8);}
  dd=normalize(dd);c=sky(dd,pxa()*1.2);
  for(int i=0;i<2;i++){vec3 q=(i==0?1.:-1.)*vec3(b.x,0.,b.y)+vec3(0.,yb,0.)-o;float t=dot(q,d);vec3 n=d*t-q;float r=length(n),R=uRad[i];
    float a=atan(dot(n,uCam[1]),dot(n,uCam[0]));float w=.7+.5*fbm(vec3(cos(a),sin(a),float(i)*.4+uT*.05)*.8)+.4*sin(a+uT*2.+float(i)*3.);
    c+=vec3(1.,.62,.32)*w*(exp(-pow((r/R-1.06)/.05,2.))*3.2+exp(-max(r/R-1.,0.)*3.2)*.40)*step(R*.98,r);
    bl*=smoothstep(R*.985,R*1.015,r);}
  vec3 q=-o;float t=dot(q,d);float r=length(d*t-q);c+=uFl*vec3(.72,.86,1.)*(.05/(r*r+.01)+.8*exp(-r*.8));c*=bl;
  O=vec4(c,1.);}`);
  U.scenes.waves = {
    grade: s => ({ exp: 1.05, bloom: .05, streak: .02 + .12 * Math.exp(-Math.max(0, s - TC) * 1.6) * ss(TC - .15, TC, s), sharp: .2 }),
    draw(to, s, x) {
      const az = keys([[0, .2], [21.5, 1.45]], s), el = keys([[0, .72], [7, .40], [TC, .34], [21.5, .66]], s), r = keys([[0, 13], [6, 8.2], [TC, 5.9], [15.5, 8.6], [21.5, 6.6]], s);
      const ro = V.sph(r, az, el), c = U.cam({ ro, ta: [0, -.35, 0], fov: 52, roll: keys([[0, .2], [19.5, -.12]], s) }, x.look);
      const m = ss(.0, .5, s - TC), a = U.lerp(.36, .50, m), R = [a, U.lerp(.30, .50, m)], fl = s > TC ? 7 * Math.exp(-(s - TC) * 3.2) : .35 * ss(TC - 1.2, TC, s);
      U.pass(bg, to, { ...c, uT: s, uRad: R, uFl: fl });
      const n = U.lite ? 320 : 480; U.points(pts, to, n * n, { ...c, uT: s, uN: n, uRad: R });
    }
  };
}
