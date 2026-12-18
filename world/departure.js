import * as T from './three.js'

// The weather is a pure function of photo progress, including on reverse scroll.
export function departure(scene,sky,sun,pavement){
 const asphalt=pavement.find(p=>p.material.isMeshStandardMaterial)
 const base=sun.intensity,ambient=scene.children.find(o=>o.isHemisphereLight)
 const fill=ambient.intensity,density=scene.fog.density,tint=scene.fog.color.clone()
 const dark=new T.Color(0x778894)
 const texture=sky.material.uniforms.rain
 const vertices=[]
 let seed=47
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<(innerWidth<=850?850:1900);i++){
  const x=rnd(),y=rnd(),z=rnd()
  vertices.push(x,y,z,x,y,z)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 const mat=new T.ShaderMaterial({
  uniforms:{time:{value:0},amount:texture},
  transparent:true,depthWrite:false,depthTest:false,
  vertexShader:`uniform float time,amount;
   varying float alpha;
   void main(){
    float tail=mod(float(gl_VertexID),2.);
    float near=position.z;
    float fall=time*(.65+near*.87)+tail*(.007+.022*near);
    vec2 p=fract(position.xy+fall*vec2(-.13,-1.));
    float border=step(.04,p.y)*step(p.y,.96)*step(.009,p.x)*step(p.x,.991);
    alpha=amount*border*(.04+.24*near)*(.23+tail*.77);
    gl_Position=vec4(p*2.1-1.05,0.,1.);
   }`,
  fragmentShader:`varying float alpha;
   void main(){
    gl_FragColor=vec4(.68,.78,.89,alpha);
    #include <colorspace_fragment>
   }`
 })
 const drops=new T.LineSegments(geo,mat)
 drops.frustumCulled=false;drops.renderOrder=99
 scene.add(drops)
 return amount=>{
  scene.userData.rain=amount
  drops.visible=amount>.001
  texture.value=amount;mat.uniforms.time.value=performance.now()*.001
  ambient.intensity=fill*(1-.38*amount)
  sun.intensity=base*(1-.93*amount)
  scene.fog.density=density+.009*amount
  scene.fog.color.copy(tint).lerp(dark,amount)
  if(asphalt){
   asphalt.material.roughness=.84-.6*amount
   asphalt.material.color.setScalar(1-.57*amount)
  }
 }
}
