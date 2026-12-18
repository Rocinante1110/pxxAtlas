import * as T from './three.js'
import {loadModel} from './assets.js'
import {mountainFace} from './peaks.js'

const {abs,sin,cos,min,max,floor}=Math

// Bake contact occlusion into a local field instead of putting dark discs
// above the slope. Both the shader and stamps use the same world coordinates.
function groundShade(soil){
 const width=512,height=1024,data=new Uint8Array(width*height)
 const shade=new T.DataTexture(data,width,height,T.RedFormat)
 shade.minFilter=shade.magFilter=T.LinearFilter
 shade.needsUpdate=true
 const original=soil.onBeforeCompile,key=soil.customProgramCacheKey()
 soil.customProgramCacheKey=()=>key+'-ground-contact'
 soil.onBeforeCompile=(shader,renderer)=>{
  original.call(soil,shader,renderer)
  shader.uniforms.contact={value:shade}
  shader.vertexShader='varying vec2 footprint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nfootprint=position.xz/vec2(160.,320.)+.5;')
  shader.fragmentShader='varying vec2 footprint;uniform sampler2D contact;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 rim=abs(footprint-.5);
   outgoingLight*=1.-texture2D(contact,footprint).r*(1.-smoothstep(.46,.5,max(rim.x,rim.y)));
   #include <opaque_fragment>
  `)
 }
 soil.addEventListener('dispose',()=>shade.dispose())
 return (x,z,radius,opacity)=>{
  const u=(x+80)*3.2,v=(z+160)*3.2,r=max(1.4,radius*3.2)
  for(let j=max(0,floor(v-r));j<=min(height-1,v+r);j++){
   for(let i=max(0,floor(u-r));i<=min(width-1,u+r);i++){
    const d=((i+.5-u)**2+(j+.5-v)**2)/(r*r)
    if(d<1)data[j*width+i]=max(data[j*width+i],opacity*(1-d)**2)
   }
  }
  shade.needsUpdate=true
 }
}

// A single GLB request per family. Reuse the same transforms and materials
// for the fallback and the detailed instances, leaving distant ranks cheap.
export function habitat(scene,meadow,ground,name,mobile,{stream,road,coast}){
 const stamp=meadow?groundShade(meadow.material):()=>{}
 // Sample the displayed triangle, not just the analytic hill. This matters
 // for steep scree and for the laterally shifted rows along a winding coast.
 function surfaceY(x,z){
  const {widthSegments:n,heightSegments:m}=meadow.geometry.parameters
  const p=meadow.geometry.attributes.position,stride=n+1
  const y=(z-p.getZ(0))*m/(p.getZ(m*stride)-p.getZ(0))
  if(y<0||y>=m)return ground(x,z)
  const row=floor(y)*stride,v=y-floor(y)
  const xx=k=>p.getX(k)*(1-v)+p.getX(k+stride)*v
  let a=row,b=row+n
  if(x<xx(a)||x>xx(b))return ground(x,z)
  while(b-a>1){
   const mid=(a+b)>>1
   if(xx(mid)<x)a=mid
   else b=mid
  }
  const u=(x-xx(a))/(xx(b)-xx(a))
  if(u+v<=1)return p.getY(a)*(1-v-u)+p.getY(a+stride)*v+p.getY(b)*u
  return p.getY(b+stride)*(u+v-1)+p.getY(b)*(1-v)+p.getY(a+stride)*(1-u)
 }
 const swaps={spruce:[],shingle:[]}
 const cap={Spruce:mobile?54:121,Shingle:mobile?170:395}
 // Thin, tilted bands are evaluated in object space so they stay glued to each rock.
 function stoneSurface(material){
  const mat=material.clone()
  mat.vertexColors=true
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 chip;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nchip=position;')
   shader.fragmentShader='varying vec3 chip;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float band=chip.y+.25*chip.x+.078*sin(4.*chip.z+chip.x*2.);
    float strata=.064*sin(49.*band)+.043*sin(21.*band+.8*chip.z);
    float base=.48+.58*smoothstep(-.34,.32,chip.y);
    diffuseColor.rgb*=base+strata;
   `)
  }
  return mat
 }
 const up=new T.Vector3(0,1,0),slope=new T.Vector3(),rotation=new T.Quaternion()
 function decorate(g,rows,shadow,mat,batch){
  const kind=g.userData.family
  const trees=kind==='Spruce',variants=trees?3:4
  const buckets=Array.from({length:variants+1},()=>[])
  for(const row of rows){
   const [x,,z,w,h]=row
   stamp(x,z,trees?min(h*.25,3):w*1.93,trees?157:214)
   const near=abs(z)<113&&(trees?abs(x)<37:abs(x)<30)
   const close=name==='forest'?z>14&&z<81:name==='glacier'?abs(x)<17:near
   const detail=near&&cap[kind]>0&&(trees?h>3.2:w>(close?.26:.56))
   if(detail)cap[kind]--
   const variant=detail?floor(abs(sin(x*8+z*17))*928)%variants:variants
   buckets[variant].push(row)
  }
  buckets.forEach((list,j)=>{
   if(!list.length)return
   const mesh=batch(g,list,shadow,mat)
   if(j!==variants)swaps[trees?'spruce':'shingle'].push([mesh,kind+'_'+(j+(trees||g.userData.rapids?0:4))])
  })
 }
 function settle(temp,x,z,w,rapids){
  if(!rapids)temp.position.y+=surfaceY(x,z)-ground(x,z)
  const step=max(.18,.57*w)
  slope.set(surfaceY(x-step,z)-surfaceY(x+step,z),2*step,surfaceY(x,z-step)-surfaceY(x,z+step)).normalize()
  rotation.setFromUnitVectors(up,slope)
  temp.quaternion.premultiply(rotation)
  temp.position.y-=w*.085
 }
 async function upgrade(key){
  const {scene:models}=await loadModel(key)
  const slots=swaps[key]
  if(!scene.userData.disposed){
   const replaced=new Set(),surfaces=new Map()
   for(const [instance,id] of slots){
    const model=models.getObjectByName(id)
    if(!model)continue
    const g=model.geometry
    if(key==='shingle'&&!g.userData.adjusted){
     // Blender stones have a flatter profile and authored linear vertex tints.
     g.scale(1,1.41,1)
     const pigment=g.attributes.color
     for(let i=0;i<pigment.count;i++){
      const tone=min(1,pigment.getY(i)*3.55)
      pigment.setXYZ(i,tone,tone,tone)
     }
     g.userData.adjusted=true
    }
    replaced.add(instance.geometry)
    if(key==='shingle'){
     const original=instance.material
     if(!surfaces.has(original))surfaces.set(original,stoneSurface(original))
     instance.material=surfaces.get(original)
    }
    instance.geometry=g
    instance.boundingSphere=null
   }
   scene.traverse(m=>{replaced.delete(m.geometry);surfaces.delete(m.material)})
   surfaces.forEach((_,mat)=>mat.dispose())
   replaced.forEach(g=>g.dispose())
   if(key==='spruce'&&['forest','glacier','lake'].includes(name)){
    const shrubMat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.87,envMapIntensity:.42})
    const temp=new T.Object3D()
    for(let j=0;j<2;j++){
     const geometry=models.getObjectByName('Shrub_'+j).geometry
     const count=mobile?29:57
     const patch=new T.InstancedMesh(geometry,shrubMat,count)
     patch.name='Shrub_'+j
     let used=0
     for(let i=0;i<count;i++){
      const z=name==='lake'?-113+66*i/count:96-190*i/count
      const x=name==='forest'?stream(z)+(i%2?-1:1)*(4.3+j+sin(z)*.79):
       name==='lake'?coast(z)+2.4+j: (i%2?1:-1)*(15+3*cos(z*.29)+j)
      if(name==='lake'&&x>road(z)-4.6)continue
      if(name==='forest'&&abs(x-road(z)-7)<2.1)continue
      // Keep the low bank clear of the camera that follows the creek.
      const closeBank=name==='forest'&&x<stream(z)&&z>49&&z<86
      const size=(.77+.51*sin(13*z+5*j))*(closeBank?.36:name==='forest'?1.39:1.04)
      temp.position.set(x,surfaceY(x,z)-.08*size,z);temp.rotation.y=z
      temp.scale.set(size*1.39,size,size);temp.updateMatrix()
      patch.setMatrixAt(used++,temp.matrix)
      stamp(x,z,size,115)
     }
     patch.count=used;patch.castShadow=patch.receiveShadow=true
     scene.add(patch)
    }
   }
  }
  models.traverse(m=>{if(m.isMesh)m.material.dispose()})
 }
 function load(invalidate){
  const ready=()=>{if(!scene.userData.disposed){scene.userData.dirty=true;invalidate()}}
  const warn=error=>console.warn('保留程序化近景',error)
  for(const key of Object.keys(swaps))if(swaps[key].length)upgrade(key).then(ready,warn)
  const range={glacier:'massif',lake:'sayram',forest:'forest',pass:'pass',kalajun:'kalajun'}[name]
  if(range)loadModel(range).then(({scene:source})=>{
   const {geometry,material,userData}=source.children[0]
   material.dispose()
   if(scene.userData.disposed)return geometry.dispose()
   mountainFace(scene,geometry,userData.relief)
   ready()
  }).catch(warn)
 }
 return {decorate,settle,load,surfaceY,stamp}
}
