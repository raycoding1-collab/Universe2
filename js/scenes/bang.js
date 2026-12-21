// Nothing. Then everything: a hot fog that thins until light can cross it.
{
  const { keys, ss } = U;
  U.BANG = 4.2;                                  // the instant, seconds into the shot; shared with the score
  const fs = U.prog(`uniform float uA,uTemp,uFog,uMap,uSeed;
float oct(vec3 n,float z){float s=0.,w=0.;for(int k=0;k<5;k++){float f=fract(z+float(k)/5.);float sc=.16*exp2((1.-f)*5.);float a=sin(PI*f);a*=a;s+=a*texture(uNoise,n*sc+float(k)*.213).r;w+=a;}return s/w*1.7;}
void main(){vec3 d=ray();vec2 p=suv();float r=length(p);vec3 c=vec3(0.);
  if(uA<0.){float k=uSeed;c=vec3(.75,.86,1.)*k*(.00006/(r*r+.00002)+.0012*exp(-r*8.));O=vec4(c,1.);return;}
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
      U.pass(fs, to, { ...c, uA: a, uSeed: ss(1.8, 4.2, s) * (1 + .3 * Math.sin(s * 9)), uTemp: a > 0 ? 5.5 * Math.exp(-a * 1.05) + .50 : 0, uFog: ss(15.6, 10.8, s) * (1 - .25 * ss(6, 11, s)), uMap: ss(7.6, 10.2, s) });
    }
  };
}
