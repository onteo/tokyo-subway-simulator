import {airShader,skyOutput} from './daylight.ts'

/** The Seine: opaque grey-green water, short ripples from the wind in drifting patches, and the
 *  banks mirrored in it. Nothing is rendered twice. The reflected ray is followed to the plane of
 *  the quay, where the wall, trees, houses and lamps are known, and to the tower behind it.
 *  Ripples too small for a pixel lengthen those reflections instead of flickering.
 *  Local coordinates: x along the river, y across it, both in metres from the middle. */
export const seineVertex=`
#include <fog_pars_vertex>
varying vec3 vPos;
varying vec2 vSpot;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vPos=p.xyz;vSpot=vec2(position.x,-position.z);
  vec4 mvPosition=viewMatrix*p;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
export const seinePixel=`
varying vec3 vPos;
varying vec2 vSpot;
uniform float phase;
uniform float travel;
uniform vec2 heading;
uniform float span;
uniform vec4 iron;
uniform vec2 gild;
uniform vec4 quay;
#include <fog_pars_fragment>
${airShader}
${skyOutput}
uniform vec2 skyRotation;
uniform samplerCube radiance;
uniform vec3 periods;
float grain(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// Value noise and its slope.
vec3 ripple(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
  float a=grain(i),b=grain(i+vec2(1,0)),c=grain(i+vec2(0,1)),d=grain(i+vec2(1,1));
  return vec3(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),
    du.x*mix(b-a,d-c,u.y),du.y*mix(c-a,d-b,u.x));
}
float below(float h,float top,float blur){return 1./(1.+exp(clamp((h-top)*1.8/blur,-30.,30.)));}
vec3 skyAt(vec3 ray){
  vec3 p=vec3(skyRotation.x*ray.x-skyRotation.y*ray.z,ray.y,skyRotation.y*ray.x+skyRotation.x*ray.z);
  vec3 cloud=textureLod(radiance,p,2.4).rgb;
  float sun=towardsLight(ray),l=dot(cloud,vec3(.2126,.7152,.0722));
  vec3 rim=airColour(fogColor,ray);
  if(periods.x>.5){
    float clear=smoothstep(.04,.35,(cloud.b-cloud.r)/max(.12,cloud.b));
    vec3 c=cloud*mix(vec3(1.25,1.36,1.49),vec3(.57,1.36,2.49),clear)+vec3(.028,.071,.145);
    return mix(rim,min(c,vec3(2.)),smoothstep(-.03,.24,ray.y));
  }
  vec3 detail=cloud/(1.+.39*l);
  if(periods.y>.5){
    float low=1.-smoothstep(.04,.52,ray.y);
    vec3 hue=mix(vec3(.141,.264,.47),vec3(.82,.46,.196),low*(.28+.72*sun));
    vec3 c=detail*hue*(.65+.53*smoothstep(.67,2.7,l))+rim*low*.21+vec3(1.,.57,.17)*.28*sun*low;
    return mix(rim,c,smoothstep(0.,.06,ray.y));
  }
  return detail*vec3(.008,.017,.036)+rim*.64*(1.-smoothstep(0.,.40,ray.y));
}
void main(){
  vec3 toEye=cameraPosition-vPos;
  float r=length(toEye);
  vec3 eye=toEye/r;
  vec2 p=vSpot;
  float footprint=max(length(fwidth(p)),travel*.7);
  // Gusts: patches of ruffled and of smoother water that drift downstream.
  float gust=ripple(p*vec2(.013,.031)+vec2(phase*.017,phase*.006)).x*.62+ripple(p*vec2(.047,.09)-vec2(phase*.03,0.)).x*.38;
  float wind=mix(.45,1.5,smoothstep(.28,.72,gust));
  vec2 slope=vec2(0.);
  float rough=.00022;
  vec2 q=mat2(.87,-.49,.49,.87)*p;
  vec3 w=ripple(q*vec2(.13,.24)+vec2(phase*.16,phase*.21));
  float keep=1.-smoothstep(1.4,5.,footprint);
  slope+=w.yz*vec2(.13,.24)*.36*keep;rough+=.0006*(1.-keep);
  // Each finer layer is carried on the last, which hides the lattice of the noise.
  vec2 carried=w.yz*1.3;
  q=mat2(.62,-.78,.78,.62)*p+carried;
  w=ripple(q*vec2(.52,1.02)+vec2(-phase*.42,phase*.58));
  keep=1.-smoothstep(.32,1.3,footprint);
  slope+=w.yz*vec2(.52,1.02)*.125*keep*wind;rough+=.0013*(1.-keep)*wind*wind;
  carried+=w.yz*.55;
  q=mat2(.96,.28,-.28,.96)*p+carried;
  w=ripple(q*vec2(1.7,3.1)+vec2(phase*.9,-phase*1.25));
  keep=1.-smoothstep(.1,.42,footprint);
  slope+=w.yz*vec2(1.7,3.1)*.046*keep*wind;rough+=.0016*(1.-keep)*wind*wind;
#ifndef SEINE_PLAIN
  carried+=w.yz*.22;
  q=mat2(.71,-.7,.7,.71)*p+carried;
  w=ripple(q*vec2(5.6,8.4)+vec2(-phase*2.1,phase*2.6));
  keep=1.-smoothstep(.03,.13,footprint);
  slope+=w.yz*vec2(5.6,8.4)*.0125*keep*wind;rough+=.0009*(1.-keep)*wind*wind;
#else
  rough+=.0009*wind*wind;
#endif
  // Slopes from river to world axes: x along the heading's right, y ahead.
  vec2 tilt=vec2(slope.x*heading.x-slope.y*heading.y,-slope.x*heading.y-slope.y*heading.x);
  vec3 n=normalize(vec3(-tilt.x,1.,-tilt.y));
  float facing=max(dot(n,eye),0.);
  vec3 ray=reflect(-eye,n);
  float sigma=sqrt(rough);
  ray.y=max(ray.y,.004+.55*sigma);
  float level=length(ray.xz);
  vec2 way=vec2(ray.x*heading.x-ray.z*heading.y,-ray.x*heading.y-ray.z*heading.x)/max(level,1e-4);
  float climb=ray.y/max(level,1e-4);
  vec3 mirror=skyAt(normalize(ray));
  // The shaded side of everything seen in the water is lit by the sky, the other by the sun.
  vec3 sunHat=vec3(keyDirection.x*heading.x-keyDirection.z*heading.y,0.,-keyDirection.x*heading.y-keyDirection.z*heading.x);
  float bank=way.y<0.?-1.:1.;
  float lit=smoothstep(-.25,.5,-bank*sunHat.y);
  vec3 stone=vec3(.40,.365,.30)*mix(.55,1.15,lit)*periods.x+mix(vec3(.10,.10,.115),vec3(.34,.21,.12),lit)*periods.y+vec3(.0052,.0062,.0088)*periods.z;
  vec3 leaf=vec3(.085,.098,.043)*mix(.6,1.25,lit)*periods.x+mix(vec3(.026,.032,.026),vec3(.09,.066,.026),lit)*periods.y+vec3(.0012,.0018,.0018)*periods.z;
  float tall=2.4*sigma;
  if(iron.w>0.){
    vec2 to=iron.xy-p;
    float ahead=dot(to,way),aside=abs(to.x*way.y-to.y*way.x);
    if(ahead>0.){
      float h=ahead*climb-iron.z,blur=2.+tall*ahead,soft=2.5+tall*climb*ahead*1.5;
      float wide=5.+62.*exp(-max(h,0.)/62.);
      float cover=below(h,322.,blur)*below(aside,wide,soft)*(1.-.75*below(h,46.,blur)*below(aside,30.,soft));
      vec3 metal=vec3(.21,.165,.125)*periods.x+vec3(.12,.082,.055)*periods.y+vec3(.005,.005,.007)*periods.z;
      metal=mix(airColour(fogColor,ray),metal,exp(-fogDensity*fogDensity*ahead*ahead));
      metal+=gild.x*vec3(1.75,.93,.29)*(1.+gild.y*(grain(floor(p*2.)+floor(phase*9.))-.3));
      mirror=mix(mirror,metal,cover*.72);
    }
  }
  float edge=span*bank,across=abs(way.y);
  // Far up or down the river, the ranks of houses at the bend stand in the haze.
  float off=(1110.*sign(way.x)-p.x)/(abs(way.x)<.001?.001:way.x);
  mirror=mix(mirror,mix(airColour(fogColor,ray),stone*.9,exp(-fogDensity*fogDensity*(off+r)*(off+r))),below(off*climb,28.,1.+tall*off)*step(off,(span+44.)/max(across,.001)+400.));
  float aslant=smoothstep(.03,.14,across);
  if(across>.03){
    // Houses behind the riverside road, the plane trees on the quay, its wall, and the low quay.
    float t=(abs(edge+bank*44.-p.y))/across,at=p.x+way.x*t,h=t*climb,blur=.6+tall*t;
    float plot=floor(at/23.),roofs=25.+7.*grain(vec2(plot,bank*3.));
    float open=iron.w>0.&&bank*iron.y>0.?smoothstep(128.,150.,abs(at-iron.x)):1.;
    float veil=exp(-fogDensity*fogDensity*(t+r)*(t+r));
    vec3 far=airColour(fogColor,ray);
    vec3 house=stone*(.82+.3*grain(vec2(plot,7.)))*(.8+.2*smoothstep(.2,.5,abs(fract(h/3.1)-.5)));
    float room=grain(vec2(floor(at/3.6),floor(h/3.1)));
    house+=vec3(1.,.60,.25)*step(.72,room)*(.055*periods.y+.12*periods.z);
    float reach=(1.-smoothstep(1000.,1110.,abs(at)))*aslant;
    mirror=mix(mirror,mix(far,house,veil),below(h,roofs,blur)*open*reach);
    t=(abs(edge+bank*quay.x-p.y))/across;at=p.x+way.x*t;h=t*climb;blur=.4+tall*t;
    veil=exp(-fogDensity*fogDensity*(t+r)*(t+r));
    float crown=abs(fract(at/quay.y+.5)-.5)*2.,bushy=ripple(vec2(at*.55,h*.6)).x;
    float cover=below(h,quay.z+14.8-3.2*crown*crown+2.6*bushy,blur)*(1.-below(h,quay.z+3.+1.6*crown,blur)*.85);
    mirror=mix(mirror,mix(far,leaf*(.55+.95*bushy),veil),cover*reach*.94);
    // Lamps, spread by the ripples into long columns of light.
    float lamps=quay.w,side=(fract(at/lamps+.5)-.5)*lamps,narrow=.16+tall*climb*t*1.1+.0016*t,lift=(h-quay.z-5.6)/(.5+tall*t*1.25);
    float column=exp(-side*side/(narrow*narrow))*exp(-lift*lift)*min(1.,.85/narrow);
    mirror+=vec3(1.,.62,.27)*column*reach*(1.6*periods.y+4.2*periods.z)*step(9.,abs(at));
    t=(abs(edge+bank*9.-p.y))/across;at=p.x+way.x*t;h=t*climb;blur=.12+tall*t;
    veil=exp(-fogDensity*fogDensity*(t+r)*(t+r));
    vec3 wall=stone*(.78+.34*grain(floor(vec2(at/1.3,h/.62))))*mix(.62,1.,smoothstep(1.,quay.z,h));
    wall+=vec3(1.,.60,.27)*(.012*periods.y+.05*periods.z)*exp(-side*side*.012)*smoothstep(0.,quay.z,h);
    mirror=mix(mirror,mix(far,wall,veil),below(h,quay.z+1.,blur)*reach);
    t=(abs(edge-p.y))/across;h=t*climb;
    mirror=mix(mirror,mix(far,stone*.34,veil),below(h,2.,.06+tall*t)*reach);
  }
  // The viaduct overhead.
  float deck=below(abs(p.x),10.,2.+climb*0.);
  mirror*=1.-.55*deck*smoothstep(.05,.6,ray.y);
  // What the water itself sends back: silt, a little green, and the light of the sky in it.
  vec3 body=vec3(.071,.080,.050)*periods.x+vec3(.020,.0215,.0185)*periods.y+vec3(.0008,.0012,.0015)*periods.z;
  body*=(.86+.3*gust)*(1.-.35*deck);
  body*=mix(.55,1.,smoothstep(0.,16.,span-abs(p.y)));
  float grazing=1.-max(facing,.7*sigma);
  float g2=grazing*grazing;
  float f=.02+.98*g2*g2*grazing/(1.+9.*sigma);
  vec3 light=mix(body,mirror,f);
  // The sun or moon on ripples tilted the right way.
  vec3 halfway=normalize(eye+keyDirection);
  vec2 need=-halfway.xz/max(halfway.y,.05)-tilt;
  float s2=rough+.0007;
  float glitter=exp(-dot(need,need)/(2.*s2))/(6.2832*s2);
  float mirrorF=.02+.98*pow(1.-max(dot(halfway,eye),0.),5.);
  vec3 beam=periods.x*vec3(3.6,3.35,2.95)+periods.y*vec3(2.5,1.25,.42)+periods.z*vec3(.045,.07,.12);
  light+=min(beam*mirrorF*glitter*.25/max(eye.y,.12),vec3(5.))*(1.-deck);
  float fog=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  gl_FragColor=vec4(skyColour(mix(light,airColour(fogColor,-eye),fog)),1.);
}`
