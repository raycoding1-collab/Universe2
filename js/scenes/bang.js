// Nothing. Then everything: a hot fog that thins until light can cross it.
{
  const { keys, ss } = U;
  U.BANG = 4.2;                                  // the instant, seconds into the shot; shared with the score
  const fs = U.prog(`uniform float uA,uTemp,uFog,uMap,uSeed;
float oct(vec3 n,float z){float s=0.,w=0.;for(int k=0;k<5;k++){float f=fract(z+float(k)/5.);float sc=.16*exp2((1.-f)*5.);float a=sin(PI*f);a*=a;s+=a*texture(uNoise,n*sc+float(k)*.213).r;w+=a;}return s/w*1.7;}
void main(){vec3 d=ray();vec2 p=suv();float r=length(p);vec3 c=vec3(0.);
  if(uA<0.){float k=uSeed;float th=atan(p.y,p.x),q=uT/4.2,go=uT*.16+q*q*q*1.1;
    for(int i=0;i<3;i++){float fi=float(i),G=70.+90.*fi,u=(th/(2.*PI)+.5+.15*q*exp(-r*2.)*(1.+fi))*G;vec3 h=h33(ivec3(int(mod(floor(u),G)),i,77));float f=fract(h.x*7.+go*(.7+.6*h.y)),R=1.75*pow(1.-f,1.7);
      float w=(fract(u)-.5)*2.*PI*r/G,len=.012+.16*R*(.3+q);float I=exp(-w*w/(.0000022+.0000045*R))*exp(-pow((r-R-len*.5)/len,2.));c+=I*mix(vec3(1.,.42,.20),vec3(.62,.80,1.),f)*smoothstep(0.,.25,f)*(.25+h.z)*.85*smoothstep(.35,2.2,uT)*(.4+1.4*q);}
    for(int i=0;i<4;i++){float f=fract(float(i)*.25+go*.55),R=1.5*pow(1.-f,1.5);c+=vec3(.42,.55,1.)*exp(-pow((r-R)/(.006+.03*R),2.))*(.35+.9*max(fbm(vec3(cos(th),sin(th),float(i)*.3+uT*.03)*.8)+.3,0.))*.10*f*smoothstep(1.,3.,uT);}
    c+=vec3(.75,.86,1.)*k*(.00006/(r*r+.00002)+.0012*exp(-r*8.));O=vec4(c,1.);return;}
  float z=.42*log(1.+uA*5.);
  vec3 q=d+.10*vec3(texture(uNoise,d*.5+uA*.01).b,texture(uNoise,d*.5+.4).b,texture(uNoise,d*.5+.8-uA*.01).b);
  float n=oct(q,z),n2=oct(q*1.7+.3,z*1.3+.4),fl=oct(d*2.3+.7,z*.8+.1);
  float t=uTemp*(1.+.75*n+.45*n2*(.4+uMap));
  vec3 hot=vec3(1.,.36,.09)*pow(max(t,0.),1.3)+vec3(1.,.74,.36)*pow(max(t,0.),2.6)*.8+vec3(.75,.88,1.)*pow(max(t,0.),4.5)*.35;
  float ray_=.5+.5*texture(uNoise,vec3(normalize(p+1e-5)*.9,uA*.05)).r;hot+=vec3(1.,.8,.6)*uTemp*uTemp*.12*ray_/(r+.12);
  // the same fog as we see it today, in the false colours of the Planck map
  float m=.42*oct(q*2.6+.1,z*1.1)+.50*oct(q*6.1+.6,z*1.2)+.22*fl;
  m+=.16*oct(q*13.+.2,z*1.3);m=m*.85+.02;
  vec3 pl=mix(vec3(.006,.022,.16),vec3(.035,.17,.44),smoothstep(-.62,-.12,m));pl=mix(pl,vec3(.24,.37,.42),smoothstep(-.20,.04,m));pl=mix(pl,vec3(.72,.49,.21),smoothstep(-.02,.20,m));pl=mix(pl,vec3(1.,.30,.05),smoothstep(.12,.44,m));pl=mix(pl,vec3(1.,.70,.32)*1.4,smoothstep(.36,.66,m));
  c=mix(hot,pl*.62,uMap);
  O=vec4(c*uFog,1.);}`);
  U.scenes.bang = {
    grade: () => ({ exp: 1, bloom: .06, streak: .04, grain: .03 }),
    draw(to, s, x) {
      const a = s - U.BANG, c = U.cam({ ro: [0, 0, 0], ta: [Math.sin(.4 + s * .02), .1, Math.cos(.4 + s * .02)], fov: 74, roll: s * .02 }, x.look);
      U.pass(fs, to, { ...c, uT: s, uA: a, uSeed: ss(1.8, 4.2, s) * (1 + .3 * Math.sin(s * 9)), uTemp: a > 0 ? 5.5 * Math.exp(-a * 1.05) + .50 : 0, uFog: ss(15.6, 10.8, s) * (1 - .25 * ss(6, 11, s)), uMap: ss(7.6, 10.2, s) });
    }
  };
}
