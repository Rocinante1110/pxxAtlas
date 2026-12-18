import * as T from './three.js'
import {roadZ,roadY} from './tekes.js'
import {bank} from './inlet.js'
import {earth} from './groundcover.js'
import {field} from './air.js'

const smooth=T.MathUtils.smoothstep
const seaLevel=-.78

// The far terrain and clouds are stationary. Capture just their layer once,
// and project each moving eye ray back onto a cylinder around the basin.
// This avoids a second pass over the whole landscape on every scroll event.
function mountainLight(scene,renderer,yaw,targetImage){
 const width=innerWidth<=850?640:1280
 const image=targetImage??new T.WebGLRenderTarget(width,width/4)
 const cam=new T.PerspectiveCamera(67,4,.5,1800)
 cam.layers.set(1)
 cam.position.y=seaLevel
 cam.rotation.set(.19,yaw,0,'YXZ')
 const target=renderer.getRenderTarget(),shadow=renderer.shadowMap.enabled
 try{
  renderer.setRenderTarget(image)
  renderer.shadowMap.enabled=false
  renderer.render(scene,cam)
 }finally{
  renderer.setRenderTarget(target)
  renderer.shadowMap.enabled=shadow
 }
 return {image,matrix:cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)}
}

export function lakeBasin(scene,r,name,coast,noise){
 const inlet=name==='inlet', south=name==='shore'
 const horizon=mountainLight(scene,r,inlet?-.18:south?1.1:.76)
 const water=new T.ShaderMaterial({
  uniforms:{
   rain:{value:0},sayram:{value:name==='lake'},clock:{value:0},phase:{value:0}, horizon:{value:horizon.image.texture}, projection:{value:horizon.matrix},
   deep:{value:new T.Color(inlet?0x205482:south?0x26677a:0x064e92)},
   lagoon:{value:new T.Color(inlet?0x559da9:south?0x60a8a6:0x27b7bb)}
  },
  vertexShader:`varying vec3 pt; varying float depth;
   void main(){
    pt=position;depth=uv.x;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
   }`,
  fragmentShader:field+`
   varying vec3 pt;
   varying float depth;
   uniform float phase,clock,rain; uniform bool sayram;
   uniform mat4 projection;
   uniform sampler2D horizon;
   uniform vec3 deep,lagoon;
   void main(){
    vec3 eye=normalize(cameraPosition-pt);
    float range=length(cameraPosition-pt);
    vec2 p=pt.xz;
    float bands=valueNoise(p*.076);
    vec3 ray=reflect(-eye,vec3(0,1,0));
    vec3 farSide=cameraPosition+ray*(380./max(.1,length(ray.xz)));
    farSide.y=pt.y+ray.y*(380./max(.1,length(ray.xz))-range);
    vec4 screen=projection*vec4(farSide,1.);
    vec2 uv=screen.xy/screen.w*.5+.5;
    vec3 col;
    float edge=depth+bands*1.6;
    if(!sayram){
    vec2 q=vec2(p.x*.62-p.y*.61,p.x*.72+p.y*.58);
    q.y+=.14*clock+.52*bands+.087*sin(p.x*1.4)+phase*.067;
    float chop=valueNoise(q*vec2(.47,2.9))-.5;
    float ripple=valueNoise(q*vec2(1.36,6.78)+vec2(phase*.31,2.*chop))-.5;
    float micro=valueNoise(q*vec2(3.7,17.)+chop*2.)-.5;
    float wave=chop*.65+ripple*.43+micro*.28;
    float local=1.-smoothstep(.08,.62,length(fwidth(p)));
    wave*=mix(.2,1.,local);
    vec3 base=mix(lagoon,deep,smoothstep(0.,32.,edge+bands*4.));
    base=mix(base,vec3(.34,.53,.498),.68*(1.-smoothstep(.3,2.25,edge)));
    uv+=vec2(chop*.008,wave*.067)*(.72+bands);
    vec3 reflection=texture2D(horizon,clamp(uv,.002,.998)).rgb;
    float fresnel=.06+.61*pow(1.-clamp(eye.y+wave*.085,0.,1.),5.);
    col=mix(base,reflection*vec3(.68,.83,1.),fresnel);
    col*=1.+wave*.36+bands*.08;
    col+=vec3(.48,.62,.69)*smoothstep(.34,.61,wave)*local;
    col+=vec3(.42,.52,.56)*smoothstep(.16,.35,wave+.15)*(1.-smoothstep(.1,1.7,depth));
    }else{
     // Elongated capillary ripples ride two travelling swells. Evaluate the
     // glint in angular space so distant highlights retain subpixel coverage.
     vec2 along=normalize(vec2(.74,.67));
     vec2 wind=vec2(dot(p,along),dot(p,vec2(-along.y,along.x)));
     vec2 drift=vec2(.43,-.14)*clock;
     float roll=valueNoise(wind*vec2(.49,.14)+drift);
     float crest=valueNoise(wind*vec2(2.7,.66)+roll*1.8-drift*1.4);
     vec2 gaze=vec2(atan(eye.x,eye.z),eye.y);
     vec2 detail=gaze*vec2(137.,680.)+vec2(roll*2.,crest*.74);
     float fine=valueNoise(detail+drift*2.1);
     float crossWave=valueNoise(detail*vec2(2.8,1.9)-drift*3.5);
     float slope=(roll-.5)*.37+(crest-.5)*.54+(fine-.5)*.81+(crossWave-.5)*.5;
     vec2 mirror=screen.xy/screen.w*.5+.5;
     mirror+=vec2((fine-.5)*.012,slope*(.026+.057*eye.y));
     vec3 reflected=texture2D(horizon,clamp(mirror,.001,.999)).rgb;
     // Depth bands are irregular reed and mineral shelves in the shallows.
     float shelf=valueNoise(p*.19+.62*roll);
     float pool=smoothstep(-1.,25.,depth+3.*shelf+3.*bands);
     vec3 n=normalize(vec3((fine-.5)*.041,1.,slope*.119));
     float grazing=pow(1.-clamp(dot(eye,n),0.,1.),5.);
     float shoal=exp(-.22*abs(depth-4.-shelf*2.));
     vec3 body=mix(vec3(.015,.524,.484),vec3(.002,.079,.252),pool);
     body=mix(body,vec3(.205,.516,.445),.67*(1.-smoothstep(0.,3.,edge)));
     body+=vec3(.026,.129,.087)*shoal*(.43+.57*crest);
     col=mix(body,reflected*vec3(.77,.91,1.),.085+.65*grazing);
     col*=.88+.21*valueNoise(p*vec2(.021,.053));
     col*=.94+.24*slope+.13*bands;
     float track=exp(-52.*pow(abs(gaze.x-.805+.06*roll),2.));
     float gloss=(track+.72*exp(-32.*pow(abs(gaze.x-1.42+.055*roll),2.)))*exp(-8.*abs(eye.y-.135));
     float sparkle=smoothstep(.36,.61,slope+crossWave*.07);
     col+=vec3(1.,.945,.76)*(gloss*(.072+sparkle*3.75)+.042*sparkle);
     float tide=depth+.17*sin(clock*1.67+wind.x*.5)+.42*crest+.21*roll;
     float lace=(1.-smoothstep(.09,.47,abs(tide-.71)))*smoothstep(.19,.76,shelf+fine*.38);
     col+=vec3(.57,.79,.74)*(.59*lace+.35*(1.-smoothstep(.12,1.12,tide)));
    }
    col=mix(col,vec3(.034,.089,.134)+col*.21,rain);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 water.addEventListener('dispose',()=>horizon.image.dispose())
 const surface=inlet ? basin(scene,noise) : littoral(coast)
 const lake=new T.Mesh(surface,water)
 scene.add(lake)
 return (u,rain=0)=>{
  if(scene.userData.refreshSummits){
   mountainLight(scene,r,.76,horizon.image)
   scene.userData.refreshSummits=false
  }
  water.uniforms.rain.value=rain
  water.uniforms.phase.value=u*19
  water.uniforms.clock.value=performance.now()*.001
 }
}

function littoral(coast){
 const g=new T.PlaneGeometry(1,1,2,600)
 const {position,uv}=g.attributes
 for(let i=0;i<position.count;i++){
  const z=1.6*Math.floor(i/3)-570
  const d=[790,42,-2][i%3]
  position.setXYZ(i,coast(z)-d,seaLevel,z)
  uv.setX(i,d)
 }
 return g
}

// Smooth signed shore distances, not the water polygon itself. Both meshes
// share the field, so the wet fringe also follows narrow arms of the lake.
function basin(scene,noise){
 const width=300,height=215
 const land=new T.PlaneGeometry(600,430,width,height).rotateX(-Math.PI/2)
 const g=land.clone()
 const pos=land.attributes.position,colors=new Float32Array(pos.count*3)
 const dry=new T.Color(0xae865c),wet=new T.Color(0x829a3a),sand=new T.Color(0xddd6ab)
 const green=new T.Color(0xc5c657),c=new T.Color()
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i)
  let d=bank[i]*.25
  if(i%301!==0 && i%301!==300 && i>=301 && i<pos.count-301){
   d=(4*bank[i]+2*(bank[i-1]+bank[i+1]+bank[i-301]+bank[i+301])+
      bank[i-302]+bank[i-300]+bank[i+300]+bank[i+302])/64
  }
  const fold=noise(x*.047+2,z*.035)*.7+noise(x*.139,z*.127)*.3
  const rise=smooth(-z,-27,62)
  const ribs=Math.abs(noise(.13*x+.06*z,z*.049)-.5)
  const spur=smooth(d,2,29)*rise*(.4-ribs)*9
  const base=seaLevel+spur+d*(.023+rise*(.07+.19*fold))+
   smooth(d,0,39)*(fold*5+rise*5*noise(x*.053,z*.06))
  const shelf=1-smooth(Math.abs(z-roadZ(x)),6.4,25)
  const corridor=shelf*smooth(d,1,9)*(1-smooth(Math.abs(x),140,165))
  const y=T.MathUtils.lerp(base,roadY(x),corridor)
  pos.setY(i,y)
  c.copy(wet).lerp(green,fold).lerp(dry,smooth(y,2.2,13)*(.23+.77*rise))
  c.lerp(sand,(1-smooth(Math.abs(d),0,2))*.62)
  c.lerp(green,(1-smooth(Math.abs(d-4),0,7))*(1-rise)*.85)
  c.multiplyScalar(.8-.27*ribs*rise+.26*fold+.12*noise(x*.31,z*.65)).toArray(colors,i*3)
  g.attributes.position.setY(i,seaLevel)
  g.attributes.uv.setX(i,-d*.91)
 }
 land.setAttribute('color',new T.BufferAttribute(colors,3))
 land.computeVertexNormals()
 const soil=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,envMapIntensity:.47})
 earth(soil,0)
 scene.add(new T.Mesh(land,soil))
 return g
}
