import * as T from './three.js'
import {field} from './air.js'
const {sin,cos}=Math
export function reliefMaterial(map=null,time={value:0}){
 const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.95})
material.onBeforeCompile=shader=>{
 shader.uniforms.seconds=time
 const vary='varying vec3 pos, face;\n'
 shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npos=position;face=normal;')
 shader.fragmentShader=field+vary+'uniform float seconds;\n'+shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
 vec2 uv=pos.xz;
 float h=pos.y, dry=vColor.r;
 #ifdef USE_MAP
  h=3.+.68*max(h,0.);
 #endif
 float slope=1.-normalize(face).y;
 float patchN=valueNoise(uv*.18);
 float grain=valueNoise(uv*2.8+patchN);
 float seam=valueNoise(vec2(pos.x+.38*pos.z+.48*h,h*.39)+patchN);
 float gouge=grain*.31+seam*.69-.5;
 float wet=valueNoise(uv*.052+patchN*.39);
 vec3 turf=mix(vec3(.041,.143,.062),vec3(.27,.439,.109),smoothstep(.18,.74,wet));
 turf=mix(turf,vec3(.65,.523,.17),smoothstep(.52,.88,.57*vColor.g+.43*patchN));
 float stone=smoothstep(5.,14.,h+9.*slope+gouge*3.+2.*(wet-.5));
 vec3 rock=mix(vec3(.064,.083,.102),vec3(.31,.27,.198),.49+gouge);
 vec3 winter=mix(turf,rock,stone);
 float drift=2.7*face.x+3.*(wet-.5)+2.*(patchN-.5);
 float snow=smoothstep(12.5,19.,h-16.*slope+3.8*gouge+drift);
 winter=mix(winter,mix(vec3(.46,.59,.74),vec3(.91,.94,.99),smoothstep(.1,.89,snow)),snow);
 float bed=h*.72+.29*pos.x+.18*pos.z+1.17*patchN+.31*seam;
 float faults=smoothstep(.71,.98,sin(bed*2.3));
 vec3 rust=mix(vec3(.263,.063,.039),vec3(.777,.32,.123),.52+.33*sin(bed)+.32*gouge);
 rust*=1.-.33*faults;
 vec3 canyon=mix(vec3(.63,.396,.178),rust,smoothstep(2.,7.,h+6.*slope));
 vec3 col=mix(winter,canyon,dry);
 col=mix(vec3(.75,.637,.423),col,smoothstep(.09,1.09,h+.2*gouge));
 col*=.83+.22*grain+.13*patchN;
 diffuseColor.rgb=col;
 #ifdef USE_MAP
  // relief.webp stores the registered water mask in its blue channel.
  float coverage=texture2D(map,vMapUv).b;
  float deep=texture2D(map,vMapUv,2.4).b;
  float wave=valueNoise(uv*vec2(.73,4.)+vec2(.055,.17)*seconds+.71*valueNoise(uv*.54));
  vec3 waterColor=mix(vec3(.135,.49,.397),vec3(.008,.14,.26),smoothstep(.28,1.,deep));
  waterColor+=.07*(wave-.45)+.16*smoothstep(.77,.96,wave);
  float water=smoothstep(.21,.84,coverage);
  diffuseColor.rgb=mix(col,waterColor,water);
 #endif
 `)
}
 return material
}
export function firCrown(){
const crown=new T.BufferGeometry(),verts=[],tints=[]
function branch(j,y,r,b){
 const a=j*Math.PI/3.5+y*3
 verts.push(r*cos(a),y,r*sin(a))
 tints.push(b*.94,b,b*.96)
}
for(let tier=0;tier<3;tier++){
 const base=.06+tier*.213,radius=.245-tier*.052
 for(let j=0;j<7;j++){
  const rim=i=>branch(i,base+.065*sin(i*4+tier),radius*(1+.17*cos(i*5+tier)),.68+.1*tier)
  const notch=()=>branch(j+.5,base+.096,radius*.57,.54+.15*tier)
  const tip=()=>branch(0,base+.51,.013,1.4)
  rim(j);tip();notch()
  notch();tip();rim((j+1)%7)
 }
}
crown.setAttribute('position',new T.Float32BufferAttribute(verts,3))
crown.setAttribute('color',new T.Float32BufferAttribute(tints,3))
crown.computeVertexNormals()
 return crown
}
