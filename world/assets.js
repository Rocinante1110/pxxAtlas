import * as T from './three.js'

// Only registered files are fetched. Loading is local to the active/prepared
// scene; cache bytes, not scene objects, so each owns its GPU resources.
const models={
 shingle:'rocks/sayram-shingle.glb',
 spruce:'vegetation/alpine.glb',
 massif:'terrain/xiata.glb',
 sayram:'terrain/sayram.glb',
 kalajun:'terrain/kalajun.glb',
 forest:'terrain/forest.glb',
 pass:'terrain/pass.glb',
 traveller:null
}
const bytes=new Map()
export async function loadModel(key){
 const file=models[key]
 if(!file)return null
 const url=new URL(import.meta.env.BASE_URL+'models/'+file,document.baseURI)
 if(!bytes.has(file)){
  bytes.set(file,fetch(url).then(response=>{
   if(!response.ok)throw Error('GLB '+response.status)
   return response.arrayBuffer()
  }).catch(error=>{bytes.delete(file);throw error}))
 }
 const [{GLTFLoader},data]=await Promise.all([import('./addons/GLTFLoader.js'),bytes.get(file)])
 return new GLTFLoader().parseAsync(data,new URL('.',url).href)
}

export async function placeShingle(scene,{ground,coast,noise,stamp},invalidate){
 const {scene:source}=await loadModel('shingle')
 const meshes=[]
 source.traverse(node=>{if(node.isMesh)meshes.push(node)})
 if(scene.userData.disposed){
  for(const m of meshes){m.geometry.dispose();m.material.dispose()}
  return
 }
 const temp=new T.Object3D()
 const count=innerWidth<=850?13:27
 meshes.forEach(({geometry,material},j)=>{
  material.side=T.FrontSide;material.envMapIntensity=.52
  const stones=new T.InstancedMesh(geometry,material,count)
  stones.name='Shingle '+j
  stones.castShadow=stones.receiveShadow=true
  for(let i=0;i<count;i++){
   const t=i/count,z=-104+t*192+noise(j*6,i)*4
   const x=coast(z)+1.85+noise(i+1,j)*1.9
   const radius=.13+.52*noise(i*.94,j+5)**2
   temp.position.set(x,ground(x,z)-.14*radius,z)
   stamp(x,z,1.67*radius,172)
   temp.rotation.set(.22*noise(z,2),z*.72,.16*Math.sin(z))
   temp.scale.setScalar(radius);temp.updateMatrix()
   stones.setMatrixAt(i,temp.matrix)
  }
  scene.add(stones)
 })
 scene.userData.shingle=true
 invalidate()
}
