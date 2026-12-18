import * as T from './three.js'

// A sky shared by the view and the lake's reflection. The cloud field is
// angular, so it stays on the horizon while the camera descends to the road.
export const field = `
 float hash21(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 float valueNoise(vec2 p){
  vec2 i=floor(p), t=fract(p);
  t=t*t*(3.-2.*t);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),t.x),
             mix(hash21(i+vec2(0,1)),hash21(i+1.),t.x),t.y);
 }
`

export function makeSky(storm,lake,prairie=false) {
 const sky = new T.Mesh(new T.SphereGeometry(1340,32,20),new T.ShaderMaterial({
  uniforms:{rain:{value:0},prairie:{value:prairie},storm:{value:storm},lake:{value:lake}}, side:T.BackSide, depthWrite:false,
  vertexShader:`varying vec3 dir;
   void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:field+`
   varying vec3 dir;
   uniform bool storm,lake,prairie;
   uniform float rain;
   float fieldCloud(vec2 p){
    float n=0., w=.53;
    for(int i=0;i<6;i++){
     n+=w*valueNoise(p);
     p=mat2(1.71,1.17,-1.17,1.71)*p+11.;
     w*=.49;
    }
    return n;
   }
   void main(){
    vec3 d=normalize(dir);
    float h=max(0.,d.y);
    float haze=exp(-6.42*h);
    float sun=pow(max(0.,dot(d,normalize(vec3(.58,.5,-.68)))),7.);
    vec3 blue=mix(vec3(.035,.226,.595), vec3(.84,.901,.94),haze);
    vec2 uv=d.xz/(h+.12)*1.6;
    float thin=fieldCloud(uv*vec2(.53,1.6)+.14);
    float q=fieldCloud(uv+thin*.33);
    float cover=smoothstep(.547,.731,q+.075*(thin-.5));
    float body=smoothstep(.5,.77,q);
    float rim=1.-smoothstep(.51,.645,q);
    vec3 cloud=mix(vec3(.54,.67,.826),vec3(.996,.987,.953),
                   clamp(.27+rim+.58*thin+.4*h+sun-body*.5,0.,1.));
    vec3 col=mix(blue,vec3(.88,.916,.965),smoothstep(.42,.73,thin)*.34);
    col=mix(col,cloud,cover)+vec3(.30,.22,.125)*sun;
    if(lake){
     // Broader blue openings between sunlit towers of cumulus.
     vec2 p=vec2(atan(d.x,-d.z)*3.6,h*7.2);
     float fringe=fieldCloud(p*2.4+thin*.84);
     float cloudMass=fieldCloud(p+fringe*.55+vec2(.51,4.));
     float billow=smoothstep(.53,.66,cloudMass+.07*(fringe-.45)-.065*h);
     float edge=1.-smoothstep(.56,.67,cloudMass);
     vec3 cool=vec3(.405,.552,.753);
     vec3 cloudTop=mix(cool,vec3(1.,.976,.915),clamp(.19+edge*.59+fringe*.57,0.,1.));
     col=mix(vec3(.019,.172,.51),vec3(.705,.875,.983),exp(-7.4*h));
     col=mix(col,vec3(.8,.891,.984),.22*smoothstep(.4,.74,thin));
     col=mix(col,cloudTop,billow);
    }
    if(prairie){
     float bank=fieldCloud(vec2(atan(d.x,-d.z)*3.7,h*8.)+.62*thin);
     vec3 base=mix(vec3(.39,.56,.72),vec3(.023,.147,.39),smoothstep(.0,.46,h));
     vec3 tower=mix(vec3(1.14,1.08,.97),vec3(.22,.296,.39),smoothstep(.43,.69,bank-.27*h));
     col=mix(base,tower,smoothstep(.42,.53,bank+.09*(q-.5)));
    }
    if(storm||rain>0.){
     float shade=smoothstep(.04,.31,h+.36*(q-.38)+.11*d.x);
     vec3 heavy=mix(vec3(.42,.49,.535),vec3(.009,.026,.055),shade);
     heavy+=.12*pow(1.-q,2.)+.042*thin;
     col=mix(col,heavy,storm?1.:rain);
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 }))
 sky.renderOrder=5
 sky.layers.enable(1)
 return sky
}
