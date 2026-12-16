import {firCrown,reliefMaterial} from '../world/sandtable.js'
import {field} from '../world/air.js'
import * as T from '../world/three.js'
import {graphite} from '../world/graphite.js'
const {sin,cos,abs,exp,hypot,floor,min,max}=Math,{lerp,smoothstep:S}=T.MathUtils
const V=(...a)=>new T.Vector3(...a),C=x=>new T.Color(x)
const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,antialias:true})
r.setPixelRatio(min(1.5,devicePixelRatio))
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false
const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,1,600)
scene.add(new T.HemisphereLight(0xc0daff,0xc5a283,1.32))
const sun=new T.DirectionalLight(0xffe2bd,3.1)
sun.position.set(-149,103,49);sun.castShadow=true;sun.shadow.mapSize.setScalar(innerWidth<700?1536:3072)
Object.assign(sun.shadow.camera,{left:-121,right:121,bottom:-102,top:102,near:10,far:370})
scene.fog=new T.Fog(0xc2d6df,237,333)
sun.shadow.normalBias=.075;sun.shadow.bias=-.00016
scene.add(sun);r.shadowMap.needsUpdate=true
let seed=821
function rand(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
const samples=Float32Array.from({length:65536},rand)
const val=(i,j)=>samples[(i&255)+256*(j&255)]
function n(x,z){
 const i=floor(x),j=floor(z),a=S(x-i,0,1),b=S(z-j,0,1)
 return lerp(lerp(val(i,j),val(i+1,j),a),lerp(val(i,j+1),val(i+1,j+1),a),b)
}
const hill=a=>exp(-a*a)
const river=z=>-61+6*sin(z*.095)+3*sin(z*.183)
const lake=(x,z)=>min(hypot((x-23+.29*(z-24))/15,(z-24)/8),hypot((x-36)/5,(z-29)/4.4))+.28*(n(x*.169,z*.18)-.5)+.092*sin(z*.76+x*.13)
const pass=x=>1.3+8*hill((x+4)/17)+.38*sin(x*.16)
const path=new T.CatmullRomCurve3([[-136,-33],[-82,-24],[-70,-16],[-55,-15],[-42,-22],[-30,-20],[-33,-9],[-22,-7],[-14,3],[-5,3],[-8,-5],[-1,-9],[7,-2],[5,7],[13,10],[23,7],[35,10],[43,23],[58,21],[65,30],[79,35],[133,35]].map(([x,z])=>V(x,pass(x),z)))
const track=path.getSpacedPoints(970)
const bins=new Map()
for(const p of track){
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const k=floor(p.x/9)+i+100*(floor(p.z/9)+j)
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(p)
 }
}
function nearest(x,z){
 let d=100,y=0
 const list=bins.get(floor(x/9)+100*floor(z/9))
 if(list)for(const p of list){
  const f=(p.x-x)**2+(p.z-z)**2
  if(f<d){d=f;y=p.y}
 }
 return [Math.sqrt(d),y]
}
// A handful of deliberately exaggerated silhouettes in a compressed valley.
const peaks=[[-81,28,16,19,12],[-53,-49,12,25,17],[-43,39,14,16,18],[-22,29,20,15,16],[-8,43,26,13,21],[3,29,17,10,16],[-22,-39,24,19,20],[-9,-28,28,17,17],[5,-38,31,21,22],[17,-21,20,13,18],[29,-32,17,18,17],[48,-12,14,19,17],[58,3,13,19,10],[78,6,12,17,15],[51,43,15,14,14],[73,49,14,17,17]]
function terrain(x,z,original=false){
 const [d,bed]=nearest(x,z),dry=S(x+.19*z,12,59)
 const broad=n(x*.035,z*.035)
 const x1=x+3.6*(n(x*.09,z*.13)-.5),z1=z+4*(n(x*.13,z*.08)-.5)
 let crest=0
 for(const [a,b,high,w,l] of peaks){
  const u=(x1-a+(z1-b)*.33)/w,v=(z1-b)/l
  if(abs(u)>2||abs(v)>2)continue
  // Intersect tilted faces for a knife edge, then erode the shoulders.
  const q=max(abs(u*.85+v*.47),abs(v*.93-u*.49),abs(u*.94-v*.2))
  const shoulder=max(0,1-.69*q)
  const bluff=.39*(1-S(q,.2,1.44))+.61*(1-S(q,.35,.89))
  const peak=high*lerp(shoulder**1.53,bluff,S(a,32,49))
  // Soft union across adjacent saddles, preserving the summit profile.
  const join=original?0:5*min(1,peak*.3,crest*.3)
  crest=max(crest,peak)+(join?max(0,join-abs(crest-peak))**2/(4*join):0)
 }
 const u=x1*.112+z1*.061,v=z1*.054
 let ribs=0
 for(let i=1;i<=16;i*=2)ribs+=(.19-abs(.5-n(u*i,v*i)))/i**.86
 const flutes=abs(n(2.9*u,v*1.6)-.5)
 let h=.4+2.4*broad+1.3*n(x*.075,z*.087)+.13*n(x*.45,z*.42)
 if(!original){
  const spine=hill((z1+32-6*sin(x1*.093))/16)*hill(x1/43)
  const spur=hill((z1-35+5*sin(x1*.13))/13)*hill((x1+14)/32)
  crest+=6.2*spine+4*spur
  ribs=.69*ribs+.25*(.22-abs(.5-n(u*.66,v*.73)))
 }
 h+=crest*(.88+.93*ribs-.33*dry*flutes)+4.8*hill(x/17)
 h+=S(-z,41,83)*(5+22*n(x*.051,z*.035)+15*ribs)
 const bank=abs(x-river(z))-2.25-.77*sin(z*.31)-.43*n(x*.63,z*.38)
 const shore=min(bank,(lake(x,z)-1)*8)
 h=lerp(-1.3,h,S(shore,-1.42,3.4))
 if(bank>1.15||abs(z+15)>4)h=lerp(bed,h,S(d,1.65,7.9))
 return [h,d,dry,shore,broad]
}
const g=new T.PlaneGeometry(282,194,846,582).rotateX(-Math.PI/2)
const p=g.attributes.position,colors=[],waterData=[]
for(let i=0;i<p.count;i++){
 const extend=(v,start)=>v+Math.sign(v)*max(0,abs(v)-start)**2*.061
 const x=extend(p.getX(i),106),z=extend(p.getZ(i),64),[h,d,dry,shore,broad]=terrain(x,z)
 p.setXYZ(i,x,h,z)
 colors.push(dry,broad,min(1,d/6))
 waterData.push(shore)
}
g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
function mesh(g,m){const a=new T.Mesh(g,m);scene.add(a);return a}
const land=mesh(g,reliefMaterial())
land.receiveShadow=land.castShadow=true
// Short timber bridge over the northern river.
for(const q of track){
 if(abs(q.x-river(q.z))>4.4||abs(q.z+15)>4)continue
 for(const sign of [-1,1]){
  const rail=mesh(new T.BoxGeometry(.42,.46,.14),new T.MeshLambertMaterial({color:0x794729}))
  rail.position.set(q.x,q.y+.31,q.z+sign*1.03)
 }
}
// Interpolate the same signed shoreline across the water facets.
// Reuse terrain coordinates and submit only triangles near water.
const pool=new T.BufferGeometry(),wet=[],indices=g.index.array
for(let i=0;i<indices.length;i+=3){
 const a=indices[i],b=indices[i+1],c=indices[i+2]
 if(min(waterData[a],waterData[b],waterData[c])<1)wet.push(a,b,c)
}
pool.setAttribute('position',p);pool.setIndex(wet)
pool.setAttribute('shore',new T.Float32BufferAttribute(waterData,1))
const water=mesh(pool,new T.ShaderMaterial({
 uniforms:{seconds:{value:0}},
 vertexShader:`attribute float shore; varying float bank; varying vec2 p;
 void main(){bank=shore;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,0.,position.z,1.);}`,
 fragmentShader:field+`uniform float seconds; varying float bank; varying vec2 p;
 void main(){
 float wave=valueNoise(p*vec2(.73,4.)+vec2(.055,.17)*seconds+.71*valueNoise(p*.54));
 float edge=-bank+wave*.26;
 vec3 c=mix(vec3(.155,.411,.321),vec3(.007,.255,.278),smoothstep(.1,2.6,edge));
 c=mix(c,vec3(.012,.096,.207),smoothstep(2.,7.,edge));
 c+=.071*(wave-.45)+.167*smoothstep(.77,.96,wave);
 c+=vec3(.129,.125,.095)*(1.-smoothstep(.15,.68,edge))*(.4+.6*wave);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
water.position.y=.08
// One scalloped multi-tier crown per instance, 42 triangles as before.
const crown=firCrown()
const tree=new T.InstancedMesh(crown,new T.MeshLambertMaterial({vertexColors:true}),Math.ceil(25000/3))
const temp=new T.Object3D()
let count=0
for(let i=0;i<14100;i++){
 const x=rand()*213-120,z=rand()*124-62
 if(x>42||n(x*.083,z*.077)<.415+.21*rand()||rand()<S(x,-23,40))continue
 // Preserve placement mask and original random stream.
 const [old,d]=terrain(x,z,true)
 if(d<2.55||old<.86||old>10.6)continue
 const [y,,,,moist]=terrain(x,z)
 const h=(1.38+rand()*3.1)*(.83+.32*moist),tone=rand()
 const c=C(0x174439).lerp(C(0x819343),tone**2*.69+.21*moist)
 temp.position.set(x,y-.09*h,z);temp.rotation.y=rand()*6
 const w=h*(.78+.39*rand())
 temp.scale.set(w,h,w*(.84+.26*rand()));temp.updateMatrix()
 tree.setMatrixAt(count,temp.matrix);tree.setColorAt(count++,c)
}
tree.count=count;tree.castShadow=tree.receiveShadow=true;scene.add(tree)
const line=new T.CatmullRomCurve3(track)
function ribbon(width,height,color,alpha=1){
 const geo=new T.PlaneGeometry(1,1,1,970),pts=geo.attributes.position
 track.forEach((q,i)=>{
  const d=line.getTangent(i/970)
  for(const s of [-1,1])pts.setXYZ(i*2+(s+1)/2,q.x+s*d.z*width,q.y+height+.085,q.z-s*d.x*width)
 })
 return mesh(geo,new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,side:T.DoubleSide,depthWrite:false}))
}
ribbon(1.07,.065,0x956235).renderOrder=1
ribbon(.91,.081,0xe1b56d).renderOrder=2
const trail=[ribbon(.87,.12,0xff8a0c,.5),ribbon(.49,.14,0xff9913),ribbon(.22,.16,0xfff098)]
trail.forEach((m,i)=>m.renderOrder=i+3)
const car=graphite(true);scene.add(car);car.scale.setScalar(1.35)
const labels=[[-68,-22,'那拉提'],[-43,-23,'巴音布鲁克'],[-2,-7,'铁力买提达坂'],[25,25,'大小龙池'],[61,5,'库车大峡谷']]
.map(([x,z,title])=>{
 const el=document.createElement('span');el.textContent=title;document.querySelector('aside').append(el)
 return {el,v:V(x,terrain(x,z)[0]+1,z)}
})
const input=document.querySelector('input'),btn=document.querySelector('button')
const motion={follow:12,drag:23,friction:5.8,wheel:.00042,duration:17,look:.045,parallax:1.9}
const clamp=x=>max(0,min(1,x))
const damp=(rate,dt)=>1-exp(-rate*dt)
let target=clamp(Number(location.hash.slice(1)||.376)||0),t=target
let last=performance.now(),playing=false,drag=null,speed=0,clock=0
let mx=0,my=0,px=0,py=0
function draw(now){
 requestAnimationFrame(draw)
 const dt=min(.12,(now-last)*.001)
 if(dt<=0)return
 if(clock&&!playing&&!drag&&!speed&&abs(t-target)<.00001&&abs(px-mx)+abs(py-my)<.001&&dt<.049)return
 last=now;clock+=dt
 if(playing){
  target=clamp(target+dt/motion.duration)
  if(target===1)pause()
 }else if(!drag&&speed){
  const loss=damp(motion.friction,dt)
  target=clamp(target+speed*loss/motion.friction)
  speed*=1-loss
  if(abs(speed)<.0006||target===0||target===1)speed=0
 }
 t+=damp(drag?motion.drag:motion.follow,dt)*(target-t)
 if(abs(t-target)<.00001)t=target
 px+=(mx-px)*damp(4,dt);py+=(my-py)*damp(4,dt)
 water.material.uniforms.seconds.value=clock
 const w=innerWidth,h=innerHeight,a=w/h
 if(canvas.clientWidth!==w||canvas.clientHeight!==h)r.setSize(w,h)
 const k=.162+.681*t,q=line.getPoint(k),d=line.getTangent(k)
 const arc=hill((t-.5)/.26),depth=min(129,195/a,110+10*arc+max(0,1-a)*34)
 const distance=depth/(2*Math.tan(cam.fov*Math.PI/360))
 const center=q.clone().multiplyScalar(.45)
 for(const offset of [-2,-1,1,2])center.addScaledVector(line.getPoint(k+motion.look*offset),offset>0?.18:.095)
 center.multiplyScalar(max(.32,1-depth*a/269))
 center.y=3+arc*2
 const pitch=.85+.09*arc+.045*sin(t*6)+py*.009
 const yaw=.16*sin(t*3.14-1.3)+px*motion.parallax/distance
 cam.aspect=a
 cam.position.copy(center).add(V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(distance))
 scene.fog.near=distance*.97;scene.fog.far=distance+101
 cam.lookAt(center);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 car.position.copy(q);car.position.y+=.23;car.rotation.set(Math.asin(d.y),Math.atan2(-d.x,-d.z),0,'YXZ')
 trail.forEach(m=>m.geometry.setDrawRange(0,floor(k*970)*6))
 for(const {el,v} of labels){
  const u=v.clone().project(cam)
  el.hidden=abs(u.x)>min(.89,1-114/innerWidth)||abs(u.y)>.77
  el.style.left=(u.x+1)*50+'%';el.style.top='calc('+((1-u.y)*50)+'% - 41px)'
 }
 r.render(scene,cam)
 if(!scrubbing)input.value=Math.round(t*1000)
}
let scrubbing=false
function pause(){playing=false;btn.textContent='▶';btn.setAttribute('aria-label','播放行程')}
function move(f){pause();speed=0;target=clamp(f)}
input.onpointerdown=()=>{scrubbing=true;move(t)}
for(const event of ['pointerup','pointercancel','blur']){
 addEventListener(event,()=>{scrubbing=false})
}
input.oninput=()=>move(+input.value/1000)
btn.onclick=()=>{
 if(playing){pause();target=t;return}
 speed=0
 if(target>=1)target=t=0
 playing=true;btn.textContent='Ⅱ';btn.setAttribute('aria-label','暂停')
}
addEventListener('wheel',e=>{
 if(e.ctrlKey)return
 e.preventDefault()
 const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
 move(target+max(-240,min(240,pixels))*motion.wheel)
},{passive:false})
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 move(t);drag={id:e.pointerId,x:e.clientX,time:e.timeStamp}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!drag){
  if(e.pointerType==='mouse'){mx=2*e.clientX/innerWidth-1;my=2*e.clientY/innerHeight-1}
  return
 }
 if(e.pointerId!==drag.id)return
 const dx=(e.clientX-drag.x)/innerWidth,dt=max(.001,(e.timeStamp-drag.time)*.001)
 target=clamp(target+dx)
 speed+=(max(-1.25,min(1.25,dx/dt))-speed)*damp(19,dt)
 drag.x=e.clientX;drag.time=e.timeStamp
}
canvas.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 speed*=exp(-.021*max(0,e.timeStamp-drag.time));drag=null
}
canvas.onlostpointercapture=()=>{if(drag){drag=null;speed=0}}
canvas.onpointerleave=()=>{mx=my=0}
requestAnimationFrame(draw)
