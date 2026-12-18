import {habitat} from './habitat.js'
import {prairie,pasture,dressPrairie} from './kalajun.js'
import {flax,camp} from './flax.js'
import {earth,creek,scatter,canopy} from './groundcover.js'
import {passHeight,passTint,dressPass} from './pass.js'
import {makeSky} from './air.js'
import {addPeaks} from './peaks.js'
import {plantConifers} from './conifers.js'
import * as T from './three.js'
export function makeGrove(r,vehicle,name){
const grassland=name==='kalajun',cloudTime={value:0}
const glacier=name==='glacier',inlet=name==='inlet',lake=name==='lake'
const forest=name==='forest',water=name==='lake'||name==='shore',desert=name==='pass',rain=name==='rainbow'
const mobile=innerWidth<=850
let seed=410
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const {sin,abs,exp,PI,floor}=Math
const mix=(a,b,t)=>a+(b-a)*t,clip=t=>Math.min(1,Math.max(0,t)),smooth=t=>clip(t)**2*(3-2*clip(t))
const table=Float32Array.from({length:65536},rand)
function n(x,z){return table[(x&255)+((z&255)<<8)]}
function noise(x,z){
 const i=floor(x),j=floor(z),a=smooth(x-i),b=smooth(z-j)
 return mix(mix(n(i,j),n(i+1,j),a),mix(n(i,j+1),n(i+1,j+1),a),b)
}
const C=c=>new T.Color(c)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.15,2000)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
scene.background=C(0xffefd1);scene.fog=new T.FogExp2(glacier?0xc2d4df:0xb2cfed,glacier?.00285:.0034)
const sun=new T.DirectionalLight(lake?0xffe8c1:0xfff3df,lake?2.95:forest?2.86:2.56)
sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?768:1536)
const box=lake?29:57
Object.assign(sun.shadow.camera,{left:-box,right:box,top:box,bottom:-box,near:1,far:280})
sun.shadow.bias=-.00024;sun.shadow.normalBias=.045
scene.add(sun,sun.target,new T.HemisphereLight(0xd0e7ff,0xc0af91,lake?1.26:forest?1.31:1.43))
const sky=makeSky(rain,lake,grassland)
scene.add(sky)
const road=z=>desert?14*sin(z*.055)+6*sin(.091*z):8*sin(z*.042)+4.4*sin(z*.079+.5),stream=z=>road(z)+16+2.5*sin(z*.122)+.84*sin(z*.315)
const level=z=>lake?.89+.48*sin(z*.084+.23):water||rain?0:.35*sin(z*.052)+.006*(100-z)
// Shingle narrows along the carriageway, then opens out to a flower-covered spit.
const point=z=>12*exp(-(((z+53)/12)**2))+23*exp(-(((z+103)/16)**2))+27*exp(-(((z+147)/21)**2))
const coast=z=>road(z)-(lake?point(z)+8.9+1.6*sin(.115*z)+23*exp(-(((z-6)/19)**2))+1.3*noise(0,z*.15):8)
const river=z=>3.6*sin(z*.048)+1.6*sin(.115*z)
const spur=z=>9.3*sin(z*.049+.88)+2.8*sin(.131*z)
const moraine=(x,z)=>Math.min(abs(x-river(z)),abs(x-river(z)-spur(z))*1.85)
// The stream drops at two shallow rock sills before reaching the bridle path.
const brook=z=>level(z)-.48+.17*(1-smooth((z-55)/1.25))-.14*smooth((z-60)/1.2)
const trail=z=>4+21*exp(-(((z-26)/31)**2))+11*exp(-(((z+88)/20)**2))
function ground(x,z){
 if(grassland)return prairie(x,z,noise)
 if(desert)return passHeight(x,z,road,level,noise)
 if(glacier){
  const bank=abs(x+6*sin(z*.03))
  const bed=moraine(x,z)
  const channel=.24+.16*noise(x*.55,z*.68)-.63*smooth((2.55+.87*sin(.11*z)+noise(x*.24,z*.17)*1.64-bed)/1.98)
  const wall=smooth((bank-21)/49)
  const fold=abs(noise(x*.035+z*.064,z*.041)-.46)
  const shelf=smooth((abs(x)-13)/10)*(1.1+1.15*sin(.085*z)+1.5*noise(x*.056,z*.06))
  return channel+shelf+wall*(bank*(.37+.28*noise(x*.017,z*.032)-.37*fold)+2*noise(x*.12,z*.09))
 }
 if(rain)return 1.6*sin(x*.021+z*.03)+.2*noise(x*.2,z*.2)
 if(water && x<road(z)-3.9){
  const t=(x-coast(z))/(road(z)-3.9-coast(z))
  return -.78+(level(z)+.78)*smooth(t*1.12)+(lake?.15*point(z)*sin(PI*clip(t))**2:0)+Math.max(-2,Math.min(0,t*5))+
    (.38*noise(x*.36,z*.52)-.13)*smooth(1-t)*smooth(t*5)
 }
 if(lake) return level(z)+smooth((x-road(z)-3.98)/16)*(.8+noise(x*.1,z*.17)*1.12+Math.min(12,(x-road(z))*.15))
 if(water){
  const dunes=smooth((x-road(z)-5)/26)
  return level(z)+dunes*(.4+2.9*noise(x*.047+z*.021,z*.063)+.51*noise(x*.21,z*.098))
 }
 const d=abs(x-road(z)),k=abs(x-stream(z)),side=Math.max(0,abs(x)-29)
 const roll=(noise(x*.046,z*.04)-.34)*3.15+noise(.18*x,.18*z)*.36
 const rise=side*(.18+noise(x*.017,z*.014)*.47)+Math.max(0,-z-178)*(.045+.23*noise(x*.022,z*.013))
 return level(z)+smooth((d-4.15)/6)*mix(-1.1+.49*noise(x*.87,z*.58),(.18+.82*smooth((k-5)/6))*roll+rise,smooth((k-.43-.48*sin(z*.7)-1.22*noise(x*.69,z*.32))/3.8))
}
function surface(nx,nz,point,material){
 const g=new T.PlaneGeometry(1,1,nx,nz),p=g.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
  const [x,y,z,c]=point((i%(nx+1))/nx,floor(i/(nx+1))/nz)
  p.setXYZ(i,x,y,z);colors.push(c.r,c.g,c.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 const m=new T.Mesh(g,material||new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));m.receiveShadow=true;scene.add(m);return m
}
addPeaks(scene,name,mobile)
// Follow the waterline with a vertex column. The edge then tracks each
// bend instead of crossing the triangles of a broad, regular terrain grid.
const meadow=inlet?null:surface(grassland?420:water?160:desert?336:forest?320:298,water?512:desert?460:grassland?336:548,(u,v)=>{
 const z=grassland?mix(-321,148,v):mix(-254,209,v)
 const x=grassland?(u-.5)*710:water?coast(z)+Math.sinh((u-.0625)*4)*6:159*Math.sinh((u-.5)*4)/Math.sinh(2)
 const y=ground(x,z)
 if(grassland)return [x,y,z,pasture(x,z,noise)]
 if(desert)return [x,y,z,passTint(x,y,z,noise,road)]
 const t=.56*noise(.072*x,z*.065)+.32*noise(x*.32,z*.31)+.12*rand()
 const col=C(0x406936).lerp(C(forest?0xa8b64b:0xc9c35e),smooth((t-.18)/.73))
 col.lerp(C(0x294636),smooth((abs(x)-16)/37)*.89)
 if(forest)col.lerp(C(0x98896b),1-smooth((abs(x-stream(z))-2.25)/1.38))
 if(glacier){
  const bed=moraine(x,z)
  col.lerp(C(0x49663b),.38).lerp(C(0x464d57),smooth((y-19)/19))
  col.lerp(C(0x747165).lerp(C(0xbac0bd),t),1-smooth((abs(x-river(z))-10-3*noise(x*.12,z*.08))/6))
  col.multiplyScalar(.63+.39*smooth((bed-2)/2))
  col.lerp(C(0xa29067),.77*(1-smooth((abs(x-trail(z))-.63)/.95))*smooth((x-14)/3))
 }
 if(water){
  const sand=lake?smooth((coast(z)+3.2-x)/2.8):1
  col.lerp(C(0xb6ad7b),.23).lerp(C(0xdac494),sand*.95)
  if(!lake)col.lerp(C(0xb68954),.58*noise(x*.08,z*.05))
  if(lake){
   const sunlight=noise(x*.061+.87,z*.074)
   col.lerp(C(0x2e571f),.35+.33*noise(x*.09,z*.23))
   col.lerp(C(0xa5ab46),.39*sunlight).lerp(C(0xc1b493),.95*sand)
  }
 }
 if(rain)col.lerp(C(0xb7c94a),.56)
 if(forest){
  const path=abs(x-road(z)-7)
  col.lerp(C(0xa98764),1-smooth((path-.93-.4*t)/.54))
  col.multiplyScalar((.86+.31*noise(x*.12,z*.071))*(1-.36*smooth((abs(x-road(z))-9)/8)))
 }
 if(!rain&&!forest&&!glacier&&abs(x-road(z))<4.14)col.lerp(C(0xccac76),.74)
 return [x,y,z,col]
},new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.87,envMapIntensity:.48}))
// Fine gravel and meadow grain are tiled in world coordinates.
function grain(m,scale){
 const size=256,data=new Uint8Array(size*size*4)
 let state=6718
 for(let i=0;i<data.length;i+=4){
  state=Math.imul(16807,state)>>>0
  const value=state%24===0?139:196+state%60
  data.set([value,value,value,255],i)
 }
 const map=new T.DataTexture(data,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipMapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true
 const uv=m.geometry.attributes.uv,pos=m.geometry.attributes.position
 for(let k=0;k<pos.count;k++)uv.setXY(k,pos.getX(k)/scale,pos.getZ(k)/scale)
 m.material.map=map
}
if(meadow){
 grain(meadow,8)
 if(!desert)earth(meadow.material,glacier?1:0,grassland?cloudTime:null)
}
function strip(center,width,height,color,offset=0,sub=5){
 const m=surface(sub,720,(u,v)=>{
  const z=mix(-193,185,v),x=center(z)+(u-.5)*width+offset
  return [x,level(z)+height,z,C(color).multiplyScalar(.905+.12*rand())]
 })
 if(width>6)grain(m,4)
 if(width===7.3){
  const asphalt=new T.MeshStandardMaterial({vertexColors:true,map:m.material.map,roughness:.84,metalness:0})
  m.material.dispose()
  m.material=asphalt
 }
}
const lanes=scene.children.length
if(!grassland&&!rain&&!glacier&&!inlet&&name!=='shore'){
strip(road,8,.042,0xcdbb94);strip(road,7.3,.069,lake?0x515457:0x656464,0,16)
if(lake){
 strip(road,1.27,.093,0xb04639,2.76)
 strip(road,.075,.102,0xfaecdb,2.1,1)
 strip(road,.109,.096,0xf2bd51,-.55,1)
}
for(const s of [-1,1])strip(road,.082,.084,0xffedca,3.38*s,1)
}
const pavement=scene.children.slice(lanes)
if(forest||glacier)surface(glacier?80:42,860,(u,v)=>{
 const z=mix(-230,177,v),x=(glacier?river(z):stream(z))+(u-.5)*(glacier?30:10)
 const y=(glacier?.086:brook(z))+.036*(noise(x*.73,z*.93)-.5)
 return [x,y,z,new T.Color(clip((y-ground(x,z))*1.78),glacier?0:exp(-(((z-56.4)/.83)**2))+exp(-(((z-61.3)/.83)**2)),0)]
},creek(glacier,cloudTime))
const dummy=new T.Object3D()
const fieldAssets=habitat(scene,meadow,ground,name,mobile,{stream,road,coast})
function batch(g,rows,shadow=true,mat=new T.MeshLambertMaterial({side:T.DoubleSide})){
 if(rows.length>300){
  const groups=new Map()
  rows.forEach(row=>{const id=floor(row[0]/46)+100*floor(row[2]/46)
   if(!groups.has(id))groups.set(id,[])
   groups.get(id).push(row)
  })
  if(groups.size>1){groups.forEach(list=>batch(g,list,shadow,mat));return}
 }
 if(g.userData.family)return fieldAssets.decorate(g,rows,shadow,mat,instances)
 return instances(g,rows,shadow,mat)
}
function instances(g,rows,shadow,mat){
 const m=new T.InstancedMesh(g,mat,rows.length)
 rows.forEach(([x,y,z,w,h,d,rot,c],i)=>{
  dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.set(w,h,d)
  if(g.userData.family==="Shingle")fieldAssets.settle(dummy,x,z,w,g.userData.rapids)
  if(g.userData.family==="Spruce")dummy.position.y+=fieldAssets.surfaceY(x,z)-ground(x,z)
  dummy.updateMatrix()
  m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,C(c))
 })
 m.castShadow=shadow;m.receiveShadow=true;scene.add(m);return m
}
const rails=[],understory=[]
if(forest){
 // The fallen spruce in the crossing photograph spans the stream obliquely.
 const z=48,x=stream(z)
 const trunk=new T.CylinderGeometry(.15,.264,11,18,26)
 const p=trunk.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
  const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
  const bark=noise(a*23+b*.17,c*23)
  p.setXYZ(i,a*(.84+.38*bark)+.081*sin(.79*b),b,c+.053*sin(1.55*b))
  const col=C(0x392e25).lerp(C(0xc3b094),.6*bark+.31*noise(b*2,c*.8))
  colors.push(col.r,col.g,col.b)
 }
 trunk.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 trunk.computeVertexNormals()
 const log=new T.Mesh(trunk,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}))
 log.position.set(x,level(z)+.43,z);log.rotation.set(0,-.29,1.55)
 log.castShadow=log.receiveShadow=true;scene.add(log)
 const rapids=[]
 for(const sill of [55.4,60.5]){
  for(const a of [-2.2,-1.6,-1.05,.76,1.7,2.15]){
   const tz=sill+.84*sin(a*6+sill),tx=stream(tz)+a,w=.33+.62*noise(tx,tz)
   rapids.push([tx,brook(tz)-.124,tz,w,w*(.26+.4*noise(tx*6,tz)),w*.67,tz,C(0x414246).lerp(C(0x968b72),noise(tx,tz*3))])
  }
 }
 const stone=new T.DodecahedronGeometry(1,1),v=stone.attributes.position
 for(let i=0;i<v.count;i++){
  const a=v.getX(i),b=v.getY(i),c=v.getZ(i)
  v.setXYZ(i,a*(1-.33*b),Math.min(.59,b)+.22*a+.05*sin(c*8),c+.16*b)
 }
 stone.computeVertexNormals();stone.userData.family="Shingle";stone.userData.rapids=true
 batch(stone,rapids,true,new T.MeshStandardMaterial({roughness:.43,envMapIntensity:.57}))
}
if(desert)dressPass(meadow,{batch,ground,road,noise})
plantConifers({batch,name,mobile,road,stream,ground,noise,coast,trail})
if(name==='shore'){
 const posts=[]
 for(let j=-10;j<=9;j++){
  const z=10+3*j,x=road(z)-3.78
  for(let i=0;i<5;i++)posts.push([x,.089+i*.175,z,.081,.177,.081,0,i%2?0x242223:0xeab035])
 }
 batch(new T.CylinderGeometry(.98,1,1,9),posts)
}
if(grassland)dressPrairie({batch,ground,rand,mobile,noise,scene})
else if(!inlet)scatter({batch,name,ground,road,coast,river,stream,noise,rand,mobile,
 coverRoad(g,rows,mat){
  const start=scene.children.length
  batch(g,rows,false,mat)
  understory.push(...scene.children.slice(start))
 }
})
let breeze=grassland||forest||glacier?cloudTime:null
if(grassland)flax(batch,ground,coast,road,mobile,true,cloudTime)
if(lake){
 canopy(scene,ground)
 camp(scene,ground)
 breeze=flax(batch,ground,coast,road,mobile)
}
if(forest||desert)for(let j=0;j<101;j++){
 const z=144-j*2.9,x=road(z)-4.58,dx=road(z-2.9)-road(z)
 rails.push([x,level(z)+.49,z,.15,1.16,.15,0,0x805133])
 for(const y of [.45,.91])rails.push([x+dx/2,level(z)+y,z-1.45,.094,.105,Math.hypot(dx,2.9)+.09,-Math.atan(dx/2.9),0xac7848])
}
const fence=scene.children.length
if(forest||desert)batch(new T.BoxGeometry(),rails)
// Slender fence stakes leave the rainy steppe open to the horizon.
if(rain){
 const fence=[],wire=[]
 const fenceLine=i=>[i*5,-16-4*sin(i*.27)]
 for(let i=-21;i<22;i++){
  const [x,z]=fenceLine(i), [x1,z1]=fenceLine(i+1)
  const y=ground(x,z),dy=ground(x1,z1)-y
  fence.push([x,y+.49,z,.081,1.19,.081,0,0xc4c0a9])
  for(const off of [.33,.84]){
   wire.push(x,y+off,z,x1,y+dy+off,z1)
  }
 }
 batch(new T.BoxGeometry(),fence,false)
 const strands=new T.BufferGeometry()
 strands.setAttribute('position',new T.Float32BufferAttribute(wire,3))
 scene.add(new T.LineSegments(strands,new T.LineBasicMaterial({color:0x564e3b,transparent:true,opacity:.31})))
}
pavement.push(...scene.children.slice(fence))
const van=grassland||rain||glacier?null:vehicle()
if(van){
scene.add(van)
const canvas=document.createElement('canvas');canvas.width=canvas.height=128
const ctx=canvas.getContext('2d')
ctx.filter='blur(10px)';ctx.fillStyle=lake?'#040611fc':'#1f170ef2';ctx.fillRect(16,12,96,104)
const contact=new T.Mesh(new T.PlaneGeometry(3.6,5.8),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}))
if(lake)contact.material.map.colorSpace=T.SRGBColorSpace
contact.rotation.x=-PI/2;contact.position.y=.019;van.add(contact)
for(const x of [-.93,.93])for(const z of [-1.41,1.41]){
 const pad=contact.clone();pad.scale.set(.24,.19,1);pad.position.set(x,.022,z);van.add(pad)
}

}
return {fieldAssets,trail,stream,breeze,pavement,understory,ground,cam,r,scene,sky,sun,van,road,level,coast,noise}
}
