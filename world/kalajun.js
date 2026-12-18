import * as T from './three.js'
import {tuft} from './groundcover.js'

const {sin,cos,abs,exp}=Math
const {smoothstep:S}=T.MathUtils
const hill=x=>exp(-x*x)
const belt=x=>-98+22*sin(.018*x)+9*cos(.057*x)

// Broad shelves separated by shallow folds, with tree belts in the hollows.
export function prairie(x,z,noise){
 const cross=z+15*sin(x*.023)+.17*x
 return 3.6*sin(cross*.068)+3.2*sin(x*.036+z*.021)
  +2.2*cos(z*.089-x*.028)+.069*z+3.4*sin(z*.056-x*.043)*hill((z+18)/69)
  +1.65*noise(x*.034,z*.041)+.24*noise(x*.17,z*.19)
  +S(-z,122,260)*(11+8*sin(x*.024+.3)+9*noise(x*.019,z*.021))
}

export function pasture(x,z,noise){
 const light=noise(.024*x,.036*z)
 const gold=noise(.058*x,.053*z)
 const c=new T.Color(0x20471e).lerp(new T.Color(0x8db635),.11+.46*light+.26*gold)

 c.multiplyScalar(1-.78*hill((z-belt(x))/14))
 return c.lerp(new T.Color(0x375a48),S(-z,128,260)*.85)
}

export function dressPrairie({batch,ground,rand,mobile,noise,scene}){
 const stems=[],flowers=[]
 const yellow=new T.Color(0xe7bb31),blue=new T.Color(0x929bef)
 for(let i=0;i<(mobile?2800:5900);i++){
  const x=rand()*114-54,z=rand()*54-9
  const density=noise(x*.22,z*.18)
  const color=rand()<.3?blue:rand()<.86?yellow:new T.Color(0xfff1c6)
  for(let j=0;j<4;j++){
   const a=x+rand(),b=z+rand(),y=ground(a,b)-.035
   const h=.13+rand()*.28
   const tint=new T.Color(0x587c23).lerp(new T.Color(0xc0bf44),rand()*.76)
   stems.push([a,y,b,h*1.48,h,h,rand()*6,tint])
   if(density>.47&&rand()<density*.65)flowers.push([a,y,b,h,h*1.4,h,rand()*6,color])
  }
 }
 batch(tuft(rand,false),stems,false,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 batch(tuft(rand,true),flowers,false,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 const trail=new T.PlaneGeometry(1,1,1,460)
 for(let i=0;i<=460;i++){
  const z=15-i*.37
  for(let side=0;side<2;side++){
   const x=-13+30*sin(z*.046+.2)+z*.35+side*.62
   trail.attributes.position.setXYZ(2*i+side,x,ground(x,z)+.065,z)
  }
 }
 scene.add(new T.Mesh(trail,new T.MeshStandardMaterial({color:0xb29b65,roughness:1,side:T.DoubleSide})))
 // The lone ochre hut from the last photograph gives the slopes scale.
 const hut=new T.Group()
 const part=(w,h,d,x,y,angle,color)=>{
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.96}))
  m.position.set(x,y,0);m.rotation.z=angle;m.castShadow=m.receiveShadow=true;hut.add(m)
 }
 part(4.8,3.1,3.6,0,.84,0,0xc69161)
 for(const side of [-1,1])part(2.9,.19,4.2,side*1.32,2.71,-side*.29,0x594d41)
 part(4.72,.49,3.58,0,2.49,0,0xba8457)
 part(1.02,1.92,.14,.86,.88,0,0x4f3529)
 hut.children.at(-1).position.z=1.81
 hut.position.set(76,ground(76,-22),-22);hut.rotation.y=-.46;hut.scale.setScalar(.77)
 for(const x of [-1.38,-.21]){
  part(.62,.74,.12,x,1.23,0,0x363936)
  hut.children.at(-1).position.z=1.84
 }
 scene.add(hut)
}

export function prairieView(eye,target,u,ground){
 const low=S(u,.27,.49)*(1-S(u,.61,.8))
 const x=-50+108*u,z=64-48*u-14*low
 const height=ground(x,z)
 eye.set(x,T.MathUtils.lerp(21+8*sin(u*4),height+1.98,low),z)
 const end=S(u,.67,.96)
 target.set(x+12-19*u,eye.y-10+low*7.7,z-78)
 target.lerp(new T.Vector3(76,ground(76,-22)+2,-22),end*.98)
}
export {belt}
