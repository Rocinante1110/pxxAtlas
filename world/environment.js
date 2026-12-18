import * as T from './three.js'
import {field} from './air.js'

// One prefiltered sky per local renderer. The atlas has its own renderer.
// The low horizon and warm ground provide a dark reflection line on the car.
const environments=new WeakMap()
function skyProbe(renderer){
 if(environments.has(renderer))return environments.get(renderer)
 const sky=new T.Scene()
 const dome=new T.Mesh(new T.SphereGeometry(10,24,12),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:field+`
   varying vec3 ray;
   void main(){
    vec3 d=normalize(ray);
    float sun=max(0.,dot(d,normalize(vec3(.46,.54,-.78))));
    float cloud=valueNoise(d.xz*5./(.31+abs(d.y)));
    vec3 zenith=mix(vec3(.083,.248,.55),vec3(.76,.84,.97),smoothstep(.47,.81,cloud));
    vec3 sky=mix(vec3(.96,1.04,1.18),zenith,smoothstep(.0,.68,d.y));
    vec3 land=mix(vec3(.22,.168,.101),vec3(.027,.062,.059),smoothstep(-.56,.0,d.y));
    float ridge=.04+.11*valueNoise(d.xz*9.)+.038*valueNoise(d.xz*51.);
    vec3 c=mix(land,sky,smoothstep(ridge-.01,ridge+.01,d.y));
    c+=vec3(1.,.84,.61)*(2.4*pow(sun,28.)+48.*pow(sun,1250.));
    gl_FragColor=vec4(c,1.);
   }`
 }))
 sky.add(dome)
 const generator=new T.PMREMGenerator(renderer)
 try{
  const probe=generator.fromScene(sky,0,.1,40)
  environments.set(renderer,probe.texture)
  return probe.texture
 }finally{
  generator.dispose()
  dome.material.dispose();dome.geometry.dispose()
 }
}

export function supportsProbe(renderer){
 return renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
}

export function lightLandscape(renderer,scene,sun,name){
 const lake=name==='lake',forest=name==='forest'
 if(supportsProbe(renderer)){
  scene.environment=skyProbe(renderer)
 }
 sun.color.set(lake?0xffe0b2:0xffe9c9)
 sun.intensity=lake?3.25:forest?3.05:2.78
 const sky=scene.children.find(light=>light.isHemisphereLight)
 sky.color.set(0xc1deff)
 sky.groundColor.set(forest?0x7e9266:0xc3a88d)
 sky.intensity=forest?1.14:1.21
 if(scene.environment)scene.fog.density=name==='kalajun'?.00145:name==='glacier'?.00185:.00225
}
