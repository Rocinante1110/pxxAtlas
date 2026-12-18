import {departure} from './departure.js'
import {overlook} from './tekes.js'
import {prairieView} from './kalajun.js'
import {lightLandscape,supportsProbe} from './environment.js'
import {cinema} from './postprocessing.js'
import {placeShingle} from './assets.js'
import {orbit} from './observe.js'
import {lakeBasin} from './lakes.js'
import * as T from './three.js'
import {makeGrove} from './grove.js'
import {graphite} from './graphite.js'
import {mount} from './saddle.js'

const V=(...args)=>new T.Vector3(...args)
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)

export function landscape(r,name,invalidate=()=>{},standalone=false){
 const studio=supportsProbe(r)
 const {fieldAssets,trail,stream,breeze,pavement,understory,scene,cam,sun,sky,ground,road,level,coast,noise,van}=makeGrove(r,()=>graphite(true,studio),name)
 scene.name=name
 fieldAssets.load(invalidate)
 lightLandscape(r,scene,sun,name)
 const render=cinema(r)
 if(name==='lake')placeShingle(scene,{ground:fieldAssets.surfaceY,coast,noise,stamp:fieldAssets.stamp},invalidate)
  .catch(error=>console.warn('保留原有湖岸碎石',error))
 const riders=[],convoy=[]
 const inlet=name==='inlet',glacier=name==='glacier'
 const drive=inlet?overlook(scene,van):null
 const water=inlet||name==='lake'||name==='shore'?lakeBasin(scene,r,name,coast,noise):null
 if(name==='forest'){
  for(let i=0;i<8;i++){
   const horse=mount(i)
   scene.add(horse.base);riders.push(horse)
  }
 }
 if(name==='shore'){
  for(const side of [-1,1]){
   const car=graphite(false,studio)
   scene.add(car);convoy.push({car,side})
  }
 }
 const weather=name==='lake'?departure(scene,sky,sun,pavement):null
 let lastProgress=0,lastRain=0
 function draw(u,ride,blend,view,rain=0){
  lastRain=rain
  weather?.(rain)
  scene.userData.dirty=false
  lastProgress=u
  const mobile=innerWidth<=850,w=r.domElement.clientWidth,h=r.domElement.clientHeight
  const lift=(1-blend)**2
  if(breeze)breeze.value=performance.now()*.001
  water?.(u,rain)
  let z=name==='shore'?10:94-u*176
  if(name==='lake')z-=rain*21
  if(name==='forest')z=94-33*smooth(ride,-1,.12)-138*smooth(ride,1.45,4)
  const x=road(z)+(name==='lake'?.71:0),y=level(z)+(name==='shore'?0:.063)
  if(van&&!inlet){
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
   eye.set(road(z+13)+rise*13,y+4.4+rise*49,z+16+rise*21)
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
   eye.lerp(V(x+3,y+3.4,z+18),rain)
   target.lerp(V(x,y+2.72,z-9),rain)
   fov=mobile?58:43-3*meadow+rain*6
  }
  if(name==='kalajun'){
   prairieView(eye,target,u,ground)
   fov=mobile?54:38
  }
  if(glacier){
   const step=90-u*188,bank=trail(step)
   const leave=smooth(u,.4,.66)
   const frame=smooth(u,.13,.29)*(1-smooth(u,.32,.53))
   eye.set(bank,ground(bank,step)+2.4+1.7*(1-smooth(u,0,.29))+1.5*leave,step)
   target.set(T.MathUtils.lerp(-8,bank-5,frame),eye.y+8.4+6.7*leave-4*frame,step-86)
   fov=mobile?56:40-4*leave
  }
  if(inlet){
   drive(u,eye,target,focus)
   if(mobile)eye.y=focus.y+.66*(eye.y-focus.y)
   fov=mobile?62:44+4*smooth(u,.18,.74)
  }
  if(name==='shore'){
   const pull=smooth(u,.32,1)
   van.rotation.y=-1.3
   convoy.forEach(({car,side})=>{
    car.position.set(road(z+side*3.5),y,z+side*3.5);car.rotation.y=-1.3
   })
   target.set(x-.6,1,z)
   eye.set(x+17+pull*18,5+pull*43,z+8+pull*16)
  }
  const riding=smooth(ride,-.2,.22)*(1-smooth(ride,1.06,1.58))
  if(riders.length){
   // Follow the water before joining the moving party, then return to the road.
   const approach=1-smooth(ride,-.28,.18)
   const waterZ=74-20*smooth(ride,-1,.1)
   eye.lerp(V(stream(waterZ)-4.6,level(waterZ)+2.7,waterZ),approach)
   target.lerp(V(stream(waterZ-11)+.9,level(waterZ)+.52,waterZ-11),approach)
   focus.lerp(target,approach)
   fov=mobile?58:44+6*approach-4*smooth(ride,1.65,2.8)
   for(const piece of pavement)piece.visible=ride>1.39
   for(const patch of understory)patch.visible=ride<=1.39
   van.visible=ride>1.39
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
    focus.lerp(V(hx,hy+1.35,hz-6),riding)
    const high=smooth(ride,.51,1.04)
    eye.lerp(V(hx-14.8+high*3,hy+4.7+high*2.1,hz+7+high*4),riding)
    target.lerp(V(hx,hy+1.12,hz-6-high*3),riding)
    eye.y+=8*Math.sin(Math.PI*riding)**2
   }
  }
  if(mobile&&name!=='kalajun'){
   const height=eye.y
   eye.sub(target).multiplyScalar(glacier?1:1+.38*weight).add(target)
   if(glacier)eye.y=height
  }
  eye.y+=lift*(water?32:56);eye.z+=lift*18
  const pivot=focus?target.clone().lerp(focus,weight):target.clone()
  orbit(eye,target,pivot,view,smooth(blend,.5,1))
  if(glacier||riders.length||name==='kalajun')eye.y=Math.max(eye.y,ground(eye.x,eye.z)+1.5)
  cam.position.copy(eye);cam.lookAt(target);cam.fov=fov
  if(standalone&&mobile){
   cam.clearViewOffset();cam.aspect=w/h;cam.updateProjectionMatrix()
  }else if(mobile){
   // The photo strip begins at 40svh. Anchor the moving subject above it
   // even when the eye is high over the road or looking down a long file.
   let shift=name==='kalajun'?.261:glacier?.247:name==='lake'?.197:.252
   if(focus){
    cam.clearViewOffset()
    cam.aspect=w/h
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const goal=riders.length?.231:inlet?.255:.205+.066*rain
    const offset=(1-focus.project(cam).y)*.5-goal
    shift=T.MathUtils.lerp(shift,T.MathUtils.clamp(offset,.205,.37),weight)
   }
   cam.setViewOffset(w,h,0,(shift-.05*rain)*h,w,h)
  }else{
   let shift=inlet?.158:.233
   if(name==='lake'&&weight>0){
    // Let the framing slide left before the car exits for the meadow pan.
    cam.clearViewOffset();cam.aspect=w/h;cam.updateProjectionMatrix();cam.updateMatrixWorld()
    const subjectX=focus.clone().project(cam).x*.5+.5+shift
    shift-=Math.min(.23,Math.max(0,subjectX-.844))*smooth(weight,0,.22)
   }
   cam.setViewOffset(w,h,-shift*w,0,w,h)
  }
  sky.position.copy(eye)
  sun.position.copy(target).add(name==='forest'?V(-74,62,34):name==='lake'?V(45,51,-74):V(62,86,36));sun.target.position.copy(target)
  render(scene,cam)
 }
 function ripple(){
  if(breeze)breeze.value=performance.now()*.001
  weather?.(lastRain)
  water?.(lastProgress,lastRain)
  if(scene.userData.dirty||(scene.userData.shingle&&!scene.userData.shadowsReady)){
   scene.userData.dirty=false
   r.shadowMap.needsUpdate=true
   scene.userData.shadowsReady=true
  }
  const auto=r.shadowMap.autoUpdate
  r.shadowMap.autoUpdate=false
  try{render(scene,cam)}finally{r.shadowMap.autoUpdate=auto}
 }
 return {scene,name,draw,ripple:breeze||water?ripple:null}
}
