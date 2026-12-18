import {sceneSections} from './sections.js'
import {observe,orbit} from './observe.js'
import {firCrown,reliefMaterial} from './sandtable.js'
import * as T from './three.js'
import {graphite} from './graphite.js'


const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const V=(...args)=>new T.Vector3(...args)
function resize(r,root){
 const w=root.clientWidth,h=root.clientHeight
 if(r.domElement.width!==Math.floor(w*r.getPixelRatio())||r.domElement.height!==Math.floor(h*r.getPixelRatio()))r.setSize(w,h)
}
function renderer(root){
 const r=new T.WebGLRenderer({antialias:true})
 r.setPixelRatio(Math.min(devicePixelRatio,innerWidth<851?1.1:1.35))
 root.append(r.domElement);r.setSize(root.clientWidth,root.clientHeight)
 return r
}
function dispose(scene){
 scene.userData.disposed=true
 const assets=new Set()
 scene.traverse(node=>{
  if(node.isInstancedMesh)node.dispose()
  if(node.shadow)node.shadow.dispose()
  for(const item of [node.geometry,node.material,node.material?.map,node.material?.envMap])if(item)assets.add(item)
 })
 assets.forEach(a=>a.dispose())
}
export async function createWorld(host,stages,ids,invalidate){
 const layer=()=>host.appendChild(document.createElement('div'))
 const area=layer(),local=layer()
 const [texture,raw]=await Promise.all([
  new T.TextureLoader().loadAsync(new URL('relief.webp',import.meta.url).href),
  fetch(new URL('relief.bin',import.meta.url)).then(response=>response.arrayBuffer())
 ])
 const heights=new Int16Array(raw)
 if(heights.length!==598**2)throw Error('Invalid terrain')
 const r=renderer(area),scene=new T.Scene(),front=new T.Scene(),camera=new T.PerspectiveCamera(38,1,1,2200)
 r.autoClear=false
 texture.anisotropy=Math.min(4,r.capabilities.getMaxAnisotropy())
 scene.background=new T.Color(0xc2d6df)
 const distance={value:240},paperSize={value:new T.Vector2()}
 const time={value:0}
 scene.fog=new T.Fog(0xc2d6df,180,310)
 const key=new T.DirectionalLight(0xffe2bd,3.1)
 key.position.set(-149,103,49)
 scene.add(key,new T.HemisphereLight(0xc0daff,0xc5a283,1.32))
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
 key.castShadow=true;key.shadow.mapSize.setScalar(innerWidth<851?2048:4096)
 key.target.position.set(60,0,110);scene.add(key.target)
 key.position.multiplyScalar(5).add(key.target.position)
 Object.assign(key.shadow.camera,{left:-510,right:510,top:430,bottom:-430,near:1,far:1650})
 key.shadow.normalBias=.36;key.shadow.bias=-.00023
 const g=new T.PlaneGeometry(1200,1080,800,720)
 g.rotateX(-Math.PI/2)
 // Soften isolated DEM spikes while retaining the lake boundary and summit chains.
 const relief=new Float32Array(heights.length)
 for(let i=0;i<heights.length;i++){
  const y=heights[i], inside=i>=598&&i<heights.length-598&&i%598>0&&i%598<597
  const rim=inside?(heights[i-1]+heights[i+1]+heights[i-598]+heights[i+598])*.25:y
  relief[i]=(.24*y+.76*rim-1300)*.0113
 }
 // Round short isolated spikes into broader shoulders. Preserve the
 // ridgeline and the overall valley floor, and drape the route on this mesh.
 const sculpted=relief.slice()
 for(let i=1196;i<relief.length-1196;i++){
  const y=relief[i]
  const ridge=(relief[i-2]+relief[i+2]+relief[i-1196]+relief[i+1196])*.25
  const high=smooth((y-8)/21)
  sculpted[i]=(.58*y+.42*ridge)*(.86+.21*high)+high*2.2
 }
 // Subdivide the travelled corridor, keeping the DEM and water in one projection.
 const {sin,cos,abs,exp,floor}=Math
 const positions=g.attributes.position,uv=g.attributes.uv
 const colors=new Float32Array(positions.count*3)
 const mix=T.MathUtils.lerp
 function sample(x,z,stride,get){
  const u=floor(x),v=floor(z),i=v*stride+u
  return mix(mix(get(i),get(i+1),x-u),mix(get(i+stride),get(i+stride+1),x-u),z-v)
 }
 const source=i=>sculpted[i]
 const height=i=>positions.getY(i)
 function elevation(x,z){return sample((x+540)/1.5,(z+430)/1.5,801,height)}
 const arid=(x,z)=>smooth((z-196-78*smooth((-x-58)/100)+17*sin(x*.027)+Math.max(0,x-125)*.15)/67)
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i)+60,z=positions.getZ(i)+110
  const u=(x+895.5)/1791,v=(z+895.5)/1791
  uv.setXY(i,u,1-v)
  const base=sample(u*597,v*597,598,source)
  const dry=arid(x,z),broad=.49+.21*sin(x*.087+sin(z*.08))+.19*cos(z*.14+x*.044)
  const ridge=abs(sin(.23*x+.113*z+sin(z*.154)+.46*cos(x*.38)))
  const ribs=(.58-ridge)*smooth((base-5)/16)
  const foothills=exp(-(((z-268-17*sin(x*.047))/17)**2))*dry
  const h=base*(.89+.16*smooth((base-7)/20))+ribs*6.4+foothills*(4+5*broad-3*ridge)
  positions.setXYZ(i,x,h,z)
  colors.set([dry,broad,1],3*i)
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals()
 const land=new T.Mesh(g,reliefMaterial(texture,time))
 land.castShadow=land.receiveShadow=true;scene.add(land)
 function project([lon,lat]){
  const x=(lon/360+.5)*32768-90*256-896
  const z=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*16384-43*256-896
  return V(x,elevation(x,z),z)
 }
 const points=stages.map(s=>project(s.center))
 // Lake chapter coordinates refer to the water. Anchor the driving path on shore.
 const lakeIndex=stages.findIndex(s=>s.id==='sayram')
 if(lakeIndex>=0)points[lakeIndex].set(-157,elevation(-157,-80),-80)
 // Enamel stop markers are drawn in the same perspective as the road.
 const stopDisc=new T.CircleGeometry(1,24)
 const markers=points.map(()=>{
  const outer=new T.Mesh(stopDisc,new T.MeshBasicMaterial({color:0xfff4cd,depthTest:false}))
  const core=new T.Mesh(stopDisc,new T.MeshBasicMaterial({color:0xe5572c,depthTest:false}))
  outer.renderOrder=-2;core.renderOrder=-1;core.scale.setScalar(.62)
  outer.add(core);front.add(outer)
  return outer
 })
 const bosten=stages.findIndex(s=>s.id==='bosten-area')
 if(bosten>=0)points[bosten].set(337,elevation(337,264),264)
 const westBank=new T.CatmullRomCurve3([[-157,-80],[-166,-85],[-180,-82],[-191,-68],[-190,-49],[-182,-25]].map(([x,z])=>V(x,0,z)))
 const curve=new T.CatmullRomCurve3(points)
 const samples=curve.getPoints(800)
 // Keep every recorded stop fixed and give the illustrative road gentle bends.
 for(let i=0;i<samples.length;i++){
  const p=samples[i],t=i/800,d=curve.getTangent(t)
  const bend=Math.sin(Math.PI*t*(points.length-1))**2*(3.5*Math.sin(i*.162)+1.06*Math.sin(i*.287))
  p.x+=bend*d.z;p.z-=bend*d.x
  if(lakeIndex>0){
   const leg=t*(points.length-1)-lakeIndex
   if(leg<0&&leg>-.55)p.x=mix(p.x,-138,smooth(-leg/.19)*smooth((leg+.55)/.22))
   if(leg>0&&leg<.29){
    const bank=westBank.getPoint(leg/.29),join=smooth((leg-.21)/.08)
    p.x=mix(bank.x,p.x,join);p.z=mix(bank.z,p.z,join)
   }
  }
  p.y=elevation(p.x,p.z)
 }
 // Cluster trees along the itinerary. Read the water mask once to exclude lakes.
 const mask=document.createElement('canvas')
 mask.width=mask.height=1024
 const ctx=mask.getContext('2d')
 ctx.drawImage(texture.image,0,0,1024,1024)
 const pixels=ctx.getImageData(0,0,1024,1024).data
 const crown=firCrown(),needles=new T.MeshLambertMaterial({vertexColors:true})
 let seed=821
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const cells=new Map(),roadCells=new Set(),cell=(x,z)=>floor(x/4)+1000*floor(z/4)
 for(const p of samples)roadCells.add(cell(p.x,p.z))
 const temp=new T.Object3D()
 for(let i=0;i<2300;i++){
  const anchor=samples[floor(rnd()*801)],cx=anchor.x+220*rnd()-110,cz=anchor.z+190*rnd()-95
  if(arid(cx,cz)>.52||elevation(cx,cz)>19)continue
  for(let j=0;j<14;j++){
   const x=cx+20*rnd()-10,z=cz+11*rnd()-5,y=elevation(x,z)
   if(y>17||y< -6||roadCells.has(cell(x,z)))continue
   const offset=floor((x+895.5)*1024/1791)+1024*floor((z+895.5)*1024/1791)
   if(pixels[4*offset+2]>36)continue
   const id=floor(x/80)+100*floor(z/80)
   if(!cells.has(id))cells.set(id,[])
   cells.get(id).push([x,y,z])
  }
 }
 for(const group of cells.values()){
  const trees=new T.InstancedMesh(crown,needles,group.length)
  group.forEach(([x,y,z],i)=>{
   const h=1.65+3.65*rnd(),w=h*(.78+.36*rnd())
   temp.position.set(x,y-h*.11,z);temp.rotation.y=rnd()*6
   temp.scale.set(w,h,w);temp.updateMatrix()
   trees.setMatrixAt(i,temp.matrix)
   trees.setColorAt(i,new T.Color(0x174439).lerp(new T.Color(0x819343),rnd()**2*.8))
  })
  trees.castShadow=trees.receiveShadow=true;scene.add(trees)
 }
 const path=new T.CatmullRomCurve3(samples.map((p,i)=>{
  const point=p.clone()
  point.y=0
  for(let j=-5;j<=5;j++)point.y+=samples[Math.min(800,Math.max(0,i+j))].y/11
  return point
 }))
 path.arcLengthDivisions=800
 function road(color,width,order){
  const mesh=new T.Mesh(new T.TubeGeometry(path,800,width,6,false),new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false}))
  // Fade the route under the photo column and at the horizon.
  mesh.material.onBeforeCompile=shader=>{
   shader.uniforms.eyeRange=distance
   shader.uniforms.paperSize=paperSize
   shader.fragmentShader='uniform vec2 paperSize;uniform float eyeRange;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(paperSize.x>paperSize.y)diffuseColor.a*=smoothstep(.26,.60,gl_FragCoord.x/paperSize.x);
    diffuseColor.a*=1.-smoothstep(1.29,1.98,1./(gl_FragCoord.w*eyeRange));
    #include <opaque_fragment>`)
  }
  mesh.material.transparent=true;mesh.renderOrder=order;scene.add(mesh);return mesh
 }
 road(0x956235,1.18,1)
 road(0xe1b56d,1.01,2)
 const active=road(0xff941a,.88,3),glow=road(0xfff098,.29,4),lengths=path.getLengths(800)
 const car=graphite(true),sun=new T.DirectionalLight(0xfff3de,2)
 sun.position.set(2,5,4);front.add(car,sun,new T.HemisphereLight(0xffffff,0xc9d7bb,1.6))
 const plane=new T.Group()
 for(const [x,z,w,l] of [[0,0,.24,2],[0,-.15,2,.29],[0,.72,.85,.17]]){
  const part=new T.Mesh(new T.BoxGeometry(w,.16,l),new T.MeshStandardMaterial({color:0xfff7e2}))
  part.position.set(x,.1,z);plane.add(part)
 }
 front.add(plane)
 const labels=[]
 function label(p,title,stop){
  const el=document.createElement('span')
  el.className=stop?'place':'landmark';el.textContent=title;area.append(el)
  labels.push({el,p,title,stop})
 }
 stages.forEach((s,i)=>label(points[i],s.title,true))
 for(const [x,y,title] of [[82.9,42.51,'天 山'],[82.85,43.73,'伊犁河谷'],[83.38,43.515,'巩乃斯河'],[82.225,43.48,'巩留'],[84.001,43.327,'那拉提'],[81.42,44.48,'果子沟'],[83.6,41.36,'塔里木盆地']])label(project([x,y]),title,false)
 const observeScene=observe(host,invalidate)
 function atlas(t,zoom,view){
  resize(r,host)
  r.getDrawingBufferSize(paperSize.value)
  const mobile=innerWidth<=850,aspect=host.clientWidth/host.clientHeight
  // Preserve stop anchors while driving at even arc speed through switchbacks.
  const leg=Math.min(points.length-2,floor(t*(points.length-1)))
  const at=i=>lengths[Math.round(800*i/(points.length-1))]
  const metres=mix(at(leg),at(leg+1),t*(points.length-1)-leg)
  const fraction=metres/lengths[800]
  const p=path.getPointAt(fraction)
  const ahead=delta=>path.getPointAt(clamp(fraction+delta/lengths[800]))
  const d=ahead(1.35).sub(ahead(-1.35)).normalize()
  const nearTekes=Math.max(0,1-Math.abs(t*8-4)*4)
  const w=host.clientWidth,h=host.clientHeight
  const fov=35
  const width=(mobile?108:Math.min(304,177*aspect))*(1-.25*zoom-.16*nearTekes)
  const range=width/(2*aspect*Math.tan(fov*Math.PI/360))
  const tilt=(mobile?1.04:.91)+.08*zoom+.045*sin(t*12)
  const now=performance.now()
  pan+=(pointer-pan)*(1-exp(-Math.min(100,now-lastPan)*.005));lastPan=now
  const bearing=.18*sin(t*5-1.2)+(mobile?0:pan*.012)
  const lead=ahead(width*.12).sub(p)
  const center=p.clone().addScaledVector(lead,.31)
  center.y=mix(center.y,(ahead(-11).y+ahead(11).y)/2,.6)
  distance.value=range
  scene.fog.near=range*.98;scene.fog.far=range*1.62
  time.value=performance.now()*.001
  camera.fov=fov
  camera.setViewOffset(w,h,mobile?0:-.235*w,mobile?.26*h:-.075*h,w,h)
  camera.rotation.set(-tilt,bearing,0,'YXZ')
  camera.position.set(0,0,range).applyQuaternion(camera.quaternion).add(center)
  orbit(camera.position,center,p,view,1-zoom)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  car.position.copy(p);car.position.y+=.4;car.rotation.y=Math.atan2(-d.x,-d.z)
  car.scale.setScalar(width*(mobile?.015:.0083))
  for(const wheel of car.userData.wheels)wheel.rotation.x=-metres/(.399*car.scale.x)
  plane.visible=t===0
  plane.position.copy(p);plane.scale.setScalar(width*(mobile?.058:.027));plane.rotation.y=.7
  car.visible=!plane.visible&&zoom<.36
  active.geometry.setDrawRange(0,Math.round(800*fraction)*36)
  glow.geometry.setDrawRange(0,active.geometry.drawRange.count)
  markers.forEach((m,i)=>{
   m.position.copy(points[i])
   m.quaternion.copy(camera.quaternion)
   m.scale.setScalar(width*.0046)
   m.visible=zoom<.32&&(mobile||points[i].clone().project(camera).x>.02)&&p.distanceTo(points[i])<range*.83 && p.distanceTo(points[i])>width*.035
  })
  const subject=p.clone().project(camera)
  const subjectX=(subject.x+1)*w/2,subjectY=(1-subject.y)*h/2
  const busy=[]
  for(const item of [...labels].sort((a,b)=>Number(b.stop)-Number(a.stop)||a.p.distanceTo(p)-b.p.distanceTo(p))){
   const {p:v,el,title,stop}=item,ndc=v.clone().project(camera)
   const here=v.distanceTo(p)<width*.06
   const x=(1+ndc.x)*host.clientWidth/2
   let y=(1-ndc.y)*host.clientHeight/2-(stop?here?39:16:0)
   const w=title.length*(mobile?12:17)+20
   const gap=mobile?31:Math.max(38,host.clientWidth*.031)
   if(abs(x-subjectX)<w/2+gap&&abs(y-subjectY)<gap)y=subjectY-gap
   const show=zoom<.32&&ndc.z<1&&ndc.z>0&&v.distanceTo(p)<range*1.23&&(mobile||y>host.clientHeight*.24||here)&&(mobile||x>host.clientWidth*.46)&&x>w/2&&x<host.clientWidth-w/2&&y>22&&y<host.clientHeight*(mobile?.42:.91)&&!busy.some(b=>Math.abs(b.y-y)<32&&Math.abs(b.x-x)<(b.w+w)/2)
   el.hidden=!show
   if(show){busy.push({x,y,w});el.style.left=x+'px';el.style.top=y+'px';el.classList.toggle('here',here&&stop)}
  }
  r.clear();r.render(scene,camera);r.clearDepth();r.render(front,camera)
 }
 const sections=sceneSections(ids)
 let atlasTimer=0
 let pointer=0,pan=0,lastPan=0
 window.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse')pointer=e.clientX/innerWidth*2-1
 })
 let surfTimer=0,current,localRenderer,landscape,loading,prepared,pending
 function prepare(next){
  if(!landscape||pending||prepared||!next)return
  pending=true
  const work=()=>{
   pending=false
   if(current||prepared||!host.isConnected)return
   try{
    localRenderer??=renderer(local)
    prepared=landscape(localRenderer,next.name,invalidate)
    prepared.draw(0,-10,0)
   }catch(error){console.warn('预载近景失败',error)}
  }
  if(window.requestIdleCallback)window.requestIdleCallback(work,{timeout:850})
  else setTimeout(work,50)
 }
 function loadScenes(){
  loading??=import('./landscape.js').then(module=>{
   landscape=module.landscape
   invalidate()
  }).catch(error=>console.warn('近景加载失败，保留地形图',error))
 }
 return (position,progress)=>{
  const section=sections.find(s=>position>=s.start&&position<s.end)
  const edge=section?Math.min(position-section.start,section.end-position):0
  if(sections.some(s=>position>=s.start-2&&position<s.end+2))loadScenes()
  const entering=section&&position<section.start+1
  const fade=entering?({lake:.8,glacier:.21,forest:.25}[section.name]??.39):.39
  const blend=landscape?smooth(edge/fade):0
  const view=observeScene(blend>.5?section.name:'atlas')
  area.style.visibility=blend===1?'hidden':'visible'
  local.style.opacity=blend
  if(blend<1){
   atlas(progress,blend,view)
   if(blend===0&&!atlasTimer)atlasTimer=setTimeout(()=>{atlasTimer=0;invalidate()},innerWidth<=850?125:75)
  }
  if(section?.name!=='pass'&&blend===1&&!surfTimer){
   surfTimer=setTimeout(()=>{surfTimer=0;if(current?.ripple)invalidate()},section.name==='kalajun'?120:innerWidth<=850?83:54)
  }
  if(!view.changed && current && !current.scene.userData.dirty && current.name===section?.name && blend===1 && current.position===position &&
     current.width===host.clientWidth && current.height===host.clientHeight){current.ripple?.();return}
  if(current&&current.name!==section?.name){
   dispose(current.scene);localRenderer.renderLists.dispose();current=null
  }
  if(!section){
   const next=sections.find(s=>position<s.start&&position>s.start-2)
   if(prepared&&prepared.name!==next?.name){dispose(prepared.scene);prepared=null}
   prepare(next)
  }
  if(section&&blend>0){
   if(prepared){
    if(prepared.name===section.name)current=prepared
    else dispose(prepared.scene)
    prepared=null
   }
   localRenderer??=renderer(local)
   resize(localRenderer,host)
   current??=landscape(localRenderer,section.name,invalidate)
   current.position=position
   current.width=host.clientWidth
   current.height=host.clientHeight
   const span=section.end-section.start
   const phase=(position-section.start)/span
   const rain=section.name==='lake'?smooth((position-ids.indexOf('sayram-rain')+.18)/.62):0
   // Preserve the timing of the existing shore photos while extending the drive.
   const u=section.name==='lake'?Math.min(1,(position-section.start)/(span-1)):phase
   current.draw(u,position-ids.indexOf('P036'),blend,view,rain)
  }
 }
}
