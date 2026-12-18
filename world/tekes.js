import * as T from './three.js'

// Illustrative ridge road. The shore is OSM-derived, the drive is not a GPS track.
const {sin,cos,atan2}=Math
const {smoothstep}=T.MathUtils
const V=(...a)=>new T.Vector3(...a)
export const roadZ=x=>87-.32*x+5*sin(.057*x+.62)
export const roadY=x=>7.4+1.85*sin(x*.027+.51)+.87*cos(.058*x)
export function overlook(scene,van){
 const strip=(offset,width,dy,color,roughness)=>{
  const g=new T.PlaneGeometry(1,1,1,360)
  for(let i=0;i<=360;i++){
   const x=-170+i*.93
   for(let j=0;j<2;j++)g.attributes.position.setXYZ(i*2+j,x,roadY(x)+dy,roadZ(x)+offset+(j-.5)*width)
  }
  g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide}))
  m.receiveShadow=true;scene.add(m)
 }
 strip(0,9.4,.018,0xbfa582,.99)
 strip(0,7.65,.048,0x484b50,.82)
 for(const side of [-1,1])strip(3.54*side,.118,.068,0xe6e4d8,.85)
 strip(0,.121,.067,0xead070,.85)
 const posts=new T.InstancedMesh(new T.BoxGeometry(.16,.83,.17),new T.MeshStandardMaterial({color:0xf1efe2}),60)
 const cap=new T.InstancedMesh(new T.BoxGeometry(.176,.21,.19),new T.MeshStandardMaterial({color:0x272728}),60)
 for(let i=0;i<60;i++){
  const x=i*4.5-134,y=roadY(x),z=roadZ(x)-4.18
  posts.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.4,z))
  cap.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.66,z))
 }
 posts.castShadow=true;scene.add(posts,cap)
 return (u,eye,aim,focus)=>{
  const x=-72+131*u,z=roadZ(x)+1.65,y=roadY(x)+.067
  const dz=roadZ(x+.5)-roadZ(x-.5)
  van.position.set(x,y,z)
  van.rotation.set(atan2(roadY(x+.5)-roadY(x-.5),Math.hypot(1,dz)),atan2(-1,-dz),0,'YXZ')
  van.userData.wheels.forEach(w=>w.rotation.x=-x/.399)
  focus.set(x,y+1,z)
  const open=smoothstep(u,.08,.72),out=smoothstep(u,.65,1)
  eye.set(x-13-6*open+15*out,y+5+8*open+28*out,z+9+14*open+22*out)
  aim.copy(focus).add(V(2,1.35,-4-open*8-out*20))
 }
}
