import {lakeBasin} from './lakes.js'
import * as T from './three.js'
import {makeGrove} from './grove.js'
import {graphite} from './graphite.js'
import {mount} from './saddle.js'

const V=(...args)=>new T.Vector3(...args)
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)

function arc(radius,secondary){
 const group=new T.Group()
 const colors=[0xf35c47,0xf89a42,0xffef78,0x85cd7c,0x55aedf,0x8362c8]
 for(let i=0;i<colors.length;i++){
  const size=radius-i*.52
  group.add(new T.Mesh(new T.RingGeometry(size-.62,size,120,1,0,Math.PI),
    new T.MeshBasicMaterial({color:colors[secondary?5-i:i],transparent:true,depthWrite:false,fog:false})))
 }
 return group
}
export function landscape(r,name){
 const {breeze,pavement,understory,scene,cam,sun,sky,ground,road,level,coast,noise,van}=makeGrove(r,()=>graphite(true),name)
 const riders=[],bows=[],convoy=[]
 const inlet=name==='inlet',glacier=name==='glacier'
 const water=inlet||name==='lake'||name==='shore'?lakeBasin(scene,r,name,coast,noise):null
 if(name==='forest'){
  for(let i=0;i<8;i++){
   const horse=mount(i)
   scene.add(horse.base);riders.push(horse)
  }
 }
 if(name==='rainbow'){
  for(const radius of [72,84]){
   const band=arc(radius,radius===84)
   band.position.set(0,-7,-174)
   scene.add(band);bows.push(band)
  }
 }
 if(name==='shore'){
  for(const side of [-1,1]){
   const car=graphite()
   scene.add(car);convoy.push({car,side})
  }
 }
 function draw(u,ride,blend){
  const mobile=innerWidth<=850,w=r.domElement.clientWidth,h=r.domElement.clientHeight
  const lift=(1-blend)**2
  if(breeze)breeze.value=performance.now()*.001
  water?.(u)
  let z=name==='shore'?10:94-u*176
  if(name==='forest')z=94-33*smooth(ride,-1,.12)-138*smooth(ride,1.45,4)
  const x=road(z)+(name==='lake'?.71:0),y=level(z)+(name==='shore'?0:.063)
  if(van){
   van.position.set(x,y,z)
   van.rotation.set(-Math.atan(level(z+.5)-level(z-.5)),Math.atan(road(z+.5)-road(z-.5)),0)
   van.userData.wheels.forEach(wheel=>wheel.rotation.x=z/.399)
  }
  const target=V(x,y+2,z-5)
  const eye=V(x+4.8,y+3,z+12)
  let fov=mobile?56:40
  const focus=van?V(x,y+1,z):null
  let weight=1
  if(name==='pass'){
   const rise=smooth(u,.19,.39)*(1-smooth(u,.39,.58))
   eye.set(road(z+13)+rise*13,y+2.65+rise*66,z+13+rise*20)
   target.set(x,y+1.9,z-2-rise*10)
  }
  if(name==='lake'){
   const drop=1-smooth(u,.005,.222)
   const look=smooth(u,.18,.41)*(1-smooth(u,.51,.81))
   eye.set(x+7+drop*8+look*4,y+3.25+drop*(mobile?7:11)+look*1.92,z+14)
   target.set(x-(mobile?1:2.65)-look*(mobile?1.5:3.1),y+2.24+look*.21+drop*.81,z-4)
   // Pass the awning at walking height, just as the flower field enters the reader.
   const meadow=smooth(u,.332,.455)*(1-smooth(u,.515,.675))
   // Keep a car length of clearance even when looking away from the road.
   const setback=13-19*(u-.4)
   weight=1-meadow
   const gap=z+14-setback
   const follow=setback+.5*(gap+Math.sqrt(gap*gap+10))*(1-smooth(u,.346,.458))
   eye.lerp(V(2.2-6*(u-.4),3.44,follow),meadow)
   target.lerp(V(-21,1.95,5.4),meadow)
   fov=mobile?59:46-4*meadow
  }
  if(glacier){
   eye.set(4+5*Math.sin(u*5),2.35+9*(1-smooth(u,0,.38)),72-u*118)
   target.set(-3,9.2,eye.z-73)
   fov=mobile?55:38
  }
  if(inlet){
   eye.set(7+u*64,32+38*(1-smooth(u,.12,.71)),106-u*32)
   target.set(68+u*21,5,-10)
   fov=mobile?62:51
  }
  if(name==='shore'){
   const pull=smooth(u,.32,1)
   van.rotation.y=-1.3
   convoy.forEach(({car,side})=>{
    car.position.set(road(z+side*3.5),y,z+side*3.5);car.rotation.y=-1.3
   })
   target.set(x-.6,1,z)
   eye.set(x+15+pull*18,3+pull*48,z+8+pull*16)
  }
  if(name==='rainbow'){
   eye.set(0,3,15);target.set(0,28,-154)
   fov=mobile?96:53
   bows.forEach((arc,i)=>arc.children.forEach(m=>m.material.opacity=(i?.16:.41)*smooth(u,i?.34:.06,i?.64:.32)))
  }
  const riding=smooth(ride,-.2,.22)*(1-smooth(ride,1.06,1.58))
  if(riders.length){
   for(const piece of pavement)piece.visible=riding<.48
   for(const patch of understory)patch.visible=riding>=.48
   van.visible=riding<.48
  }
  for(let i=0;i<riders.length;i++){
   const horse=riders[i]
   horse.base.visible=riding>0
   if(!riding)continue
   const distance=6.5*(ride+.2)
   const hz=39-distance-(i-2)*3.48-.46*Math.sin(i*4.82),hx=road(hz)+7+.62*Math.sin(i*4+.41*distance)
   const yaw=Math.atan(road(hz+.5)-road(hz-.5)),hy=ground(hx,hz)
   horse.base.position.set(hx,hy,hz);horse.base.rotation.y=yaw
   horse.walk(distance+i*.37,(a,b)=>ground(hx+a*Math.cos(yaw)+b*Math.sin(yaw),hz+b*Math.cos(yaw)-a*Math.sin(yaw))-hy)
   if(i===0){
    focus.lerp(V(hx,hy+1.35,hz),riding)
    const high=smooth(ride,.51,1.04)
    eye.lerp(V(hx-8.5+high*6.5,hy+1.83+high*3.1,hz+3.3+high*6.5),riding)
    target.lerp(V(hx,hy+1.24,hz-.42-high*5),riding)
    eye.y+=8*Math.sin(Math.PI*riding)**2
   }
  }
  if(mobile&&name!=='rainbow'){
   const height=eye.y
   eye.sub(target).multiplyScalar(glacier?1.13:1.38).add(target)
   if(glacier)eye.y=height
  }
  eye.y+=lift*(water?32:56);eye.z+=lift*18
  cam.position.copy(eye);cam.lookAt(target);cam.fov=fov
  if(mobile){
   // The photo strip begins at 40svh. Anchor the moving subject above it
   // even when the eye is high over the road or looking down a long file.
   let shift=glacier?.218:name==='rainbow'?.302:name==='lake'?.197:.252
   if(focus){
    cam.clearViewOffset()
    cam.aspect=w/h
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const goal=riders.length?.231:.205
    const offset=(1-focus.project(cam).y)*.5-goal
    shift=T.MathUtils.lerp(shift,T.MathUtils.clamp(offset,.205,.37),weight)
   }
   cam.setViewOffset(w,h,0,shift*h,w,h)
  }else cam.setViewOffset(w,h,-.233*w,0,w,h)
  sky.position.copy(eye)
  sun.position.copy(target).add(name==='forest'?V(-61,85,43):name==='lake'?V(38,62,-68):V(62,86,36));sun.target.position.copy(target)
  r.render(scene,cam)
 }
 function ripple(){
  breeze.value=performance.now()*.001
  water(0)
  const auto=r.shadowMap.autoUpdate
  r.shadowMap.autoUpdate=false
  try{r.render(scene,cam)}finally{r.shadowMap.autoUpdate=auto}
 }
 return {scene,name,draw,ripple:name==='lake'?ripple:null}
}
