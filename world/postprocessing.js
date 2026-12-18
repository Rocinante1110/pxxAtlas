import * as T from './three.js'

// Local scenes only. Keep intermediate targets linear, including the distant
// mountain reflection. Apply ACES and the display transfer exactly once.
const pipelines=new WeakMap()
const fullscreen=`varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
function pass(fragmentShader,uniforms){
 return new T.ShaderMaterial({vertexShader:fullscreen,fragmentShader,uniforms,
  depthTest:false,depthWrite:false})
}

export function cinema(renderer){
 if(pipelines.has(renderer))return pipelines.get(renderer)
 const hdr=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float')
 if(!hdr)return (scene,cam)=>renderer.render(scene,cam)
 const size=new T.Vector2()
 const image=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)})
 const glow=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const frame=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={source:{value:image.texture},pixel:{value:new T.Vector2()}}
 const bright=pass(`varying vec2 st;
  uniform sampler2D source;uniform vec2 pixel;
  void main(){
   vec3 sum=vec3(0.);
   for(int i=0;i<4;i++){
    vec2 p=vec2(mod(float(i),2.),floor(float(i)/2.))-.5;
    vec3 c=texture2D(source,st+2.*pixel*p).rgb;
    sum+=min(c,vec3(4.))*smoothstep(.89,1.68,max(c.r,max(c.g,c.b)));
   }
   gl_FragColor=vec4(.25*sum,1.);
  }`,uniforms)
 const grade=pass(`varying vec2 st;
  uniform sampler2D source,depthMap,bloom;
  uniform mat4 unproject,world;
  uniform vec2 pixel;
  uniform float intensity,haze,rain;
  void main(){
   vec3 c=texture2D(source,st).rgb;
   float z=texture2D(depthMap,st).r;
   vec4 point=unproject*vec4(st*2.-1.,z*2.-1.,1.);
   vec3 eye=point.xyz/point.w;
   float height=(world*vec4(eye,1.)).y;
   float range=length(eye);
   // Inversion along the valley floor. Sky above the ridge is untouched.
   float air=(1.-exp(-max(range-28.,0.)*.0034))*exp(-max(height,0.)*.017);
   air*=1.-smoothstep(920.,1260.,range);
   c=mix(c,vec3(.46,.635,.82),air*haze);
   if(rain>0.){
    float curtain=smoothstep(55.,460.,range)*(1.-smoothstep(910.,1280.,range));
    c=mix(c,c*vec3(.33,.39,.45)+vec3(.035,.055,.074),rain*curtain);
    c=mix(c,vec3(.084,.115,.154),rain*curtain*.52);
   }
   vec3 halo=vec3(0.);
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 q=vec2(float(i),float(j));
    halo+=texture2D(bloom,st+q*pixel*5.).rgb*(2.-abs(q.x))*(2.-abs(q.y));
   }
   c+=halo*(intensity/16.);
   vec2 corner=st-.5;
   c*=1.-.085*smoothstep(.085,.48,dot(corner,corner));
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,{...uniforms,depthMap:{value:image.depthTexture},bloom:{value:glow.texture},
      unproject:{value:null},world:{value:null},intensity:{value:.095},haze:{value:.27},rain:{value:0}})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),bright)
 plane.frustumCulled=false;frame.add(plane)
 function render(scene,cam){
  const previous=renderer.getRenderTarget(),tone=renderer.toneMapping,exposure=renderer.toneMappingExposure
  renderer.getDrawingBufferSize(size)
  const w=size.x,h=size.y
  if(!w||!h)return
  const mobile=innerWidth<=850
  image.samples=mobile?0:Math.min(2,renderer.capabilities.maxSamples)
  image.setSize(w,h);glow.setSize(Math.ceil(w/4),Math.ceil(h/4))
  uniforms.pixel.value.set(1/w,1/h)
  grade.uniforms.unproject.value=cam.projectionMatrixInverse
  grade.uniforms.world.value=cam.matrixWorld
  grade.uniforms.rain.value=scene.userData.rain??0
  grade.uniforms.haze.value=scene.name==='kalajun'?.108:scene.name==='glacier'?.31:scene.name==='lake'?.16:.23
  try{
   renderer.setRenderTarget(image);renderer.render(scene,cam)
   plane.material=bright;renderer.setRenderTarget(glow);renderer.render(frame,screen)
   renderer.toneMapping=T.ACESFilmicToneMapping
   renderer.toneMappingExposure=1.03
   plane.material=grade;renderer.setRenderTarget(previous);renderer.render(frame,screen)
  }finally{
   renderer.toneMapping=tone;renderer.toneMappingExposure=exposure
   renderer.setRenderTarget(previous)
  }
 }
 pipelines.set(renderer,render)
 return render
}
