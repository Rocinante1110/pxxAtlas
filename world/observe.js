import * as T from './three.js'

// Rotate eye and aim together so the subject keeps its off-centre composition.
export function orbit(eye,aim,pivot,view,weight=1){
 if(!view||(!view.yaw&&!view.pitch))return
 const offset=eye.clone().sub(pivot)
 const right=aim.clone().sub(eye).cross(new T.Vector3(0,1,0)).normalize()
 const up=new T.Vector3(0,1,0)
 const elevation=Math.asin(offset.y/offset.length())
 const pitch=T.MathUtils.clamp(view.pitch*weight,Math.min(0,elevation-1.38),Math.max(0,elevation-.055))
 for(const point of [eye,aim])point.sub(pivot).applyAxisAngle(right,pitch).applyAxisAngle(up,view.yaw*weight).add(pivot)
}

export function observe(host,invalidate){
 const pad=document.createElement('i')
 pad.className='orbit-pad'
 pad.title='拖动观察，双击复位'
 host.append(pad)
 let drag,scene,last=0,dx=0,dy=0,vx=0,vy=0
 const view={yaw:0,pitch:0,changed:false}
 function reset(){
  dx=dy=vx=vy=0
  invalidate()
 }
 pad.ondblclick=reset
 pad.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag=e;vx=vy=0
  pad.setPointerCapture(e.pointerId)
 }
 pad.onpointermove=e=>{
  if(e.pointerId!==drag?.pointerId)return
  const dt=Math.max(.004,(e.timeStamp-drag.timeStamp)*.001)
  const k=1-Math.exp(-21*dt)
  const x=(e.clientX-drag.clientX)*1.45/pad.clientWidth
  const y=(e.clientY-drag.clientY)*.66/pad.clientHeight
  dx+=x;dy+=y
  vx+=(T.MathUtils.clamp(x/dt,-2,2)-vx)*k
  vy+=(T.MathUtils.clamp(y/dt,-.75,.75)-vy)*k
  drag=e;invalidate()
 }
 pad.onpointerup=e=>{
  if(e.pointerId!==drag?.pointerId)return
  const stop=Math.exp(-.026*Math.max(0,e.timeStamp-drag.timeStamp))
  vx*=stop;vy*=stop;drag=null;invalidate()
 }
 pad.onlostpointercapture=()=>{if(drag){vx=vy=0;drag=null}}
 return name=>{
  if(name!==scene){
   scene=name;dx=dy=vx=vy=view.yaw=view.pitch=0
  }
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000)
  last=now
  if(!drag){
   const decay=Math.exp(-6*dt)
   dx+=vx*(1-decay)/6;dy+=vy*(1-decay)/6
   vx*=decay;vy*=decay
  }
  const limit=({kalajun:.43,atlas:1.15,lake:.72,forest:.54,pass:.48,glacier:.46,shore:.75,inlet:.62})[name]
  dx=T.MathUtils.clamp(dx,-limit,limit)
  dy=T.MathUtils.clamp(dy,-.34,.15)
  const k=1-Math.exp(-(drag?21:13)*dt)
  view.changed=dx!==view.yaw||dy!==view.pitch
  view.yaw+=k*(dx-view.yaw);view.pitch+=k*(dy-view.pitch)
  if(Math.abs(view.yaw-dx)+Math.abs(view.pitch-dy)+Math.abs(vx)+Math.abs(vy)>.0003){
   if(!drag||view.changed)invalidate()
  }else{view.yaw=dx;view.pitch=dy;vx=vy=0}
  return view
 }
}
