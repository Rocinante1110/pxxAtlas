import * as T from './three.js'

// Individual bent leaves, cupped five-petal flowers and ochre stamens in
// the close strip of shore. One instanced draw per visible terrain cell.
export function flax(batch,ground,coast,road,mobile,prairie=false,time={value:0}){
 let seed=326
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const xyz=[],rgb=[]
 function tri(a,b,c,tint){
  for(const p of [a,b,c]){
   xyz.push(...p.slice(0,3))
   for(const k of tint)rgb.push(k*p[3])
  }
 }
 const olive=[.29,.64,.073],stalk=[.16,.44,.045]
 function leaf(a,y,len,w){
  const s=Math.sin(a),c=Math.cos(a)
  const base=[0,y,0,.4],tip=[c*len,y+.26,s*len,.95]
  const spine=[c*len*.54,y+.19,s*len*.54,.91]
  for(const sign of [-1,1]){
   const e=[c*len*.44-sign*w*s,y+.147,s*len*.44+sign*w*c,.71+.3*sign]
   tri(base,spine,e,olive);tri(tip,e,spine,olive)
  }
 }
 for(let i=0;i<2;i++){
  const a=[.011*i,0,.011*(1-i),.3],b=[-a[0],0,-a[2],.45]
  const c=[.062+a[0],1,a[2],.9],d=[.062+b[0],1,b[2],.74]
  tri(a,b,c,stalk);tri(c,d,b,stalk)
 }
 for(let i=0;i<6;i++)leaf(i*2.4,.086*i,.17+.1*rnd(),.047)
 const ring=(r,a,y,k)=>[.062+Math.cos(a)*r,y+.36*r*Math.sin(a),Math.sin(a)*r,k]
 for(let j=0;j<5;j++){
  const a=j*Math.PI*.4,y=1.09+.023*rnd()
  const inner=ring(.012,a,1,.58)
  const mid=ring(.097,a,1.024,1.17)
  for(const side of [-1,1]){
   const edge=ring(.107,a+side*.61,y-.04,1.21)
   const lip=ring(.159,a+side*.32,y,1.45)
   const nose=ring(.17,a,y-.012,1.62)
   for(const [p,q,r] of [[inner,mid,edge],[mid,lip,edge],[mid,nose,lip]])tri(p,q,r,[.94,1,1])
  }
  tri(ring(0,0,1.059,1),ring(.04,a,1.025,.9),ring(.04,a+1.257,1.025,1.2),[4,2,.14])
 }
 const flower=new T.BufferGeometry()
 flower.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 flower.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 flower.computeVertexNormals()
 // Smaller upright racemes and the low blue flowers have different scales.
 const spike=new T.BufferGeometry()
 const raceme=[],blooms=[]
 function point(x,y,z,r,g,b){raceme.push(x,y,z);blooms.push(r,g,b)}
 for(let i=0;i<21;i++){
  const az=i*2.4,cs=Math.cos(az),sn=Math.sin(az),u=i/21
  const y=.51+u*.51,w=.066*(1-.56*u)
  const lift=.62+u*.6
  for(const sign of [-1,1]){
   point(.06*u,y,0,.36,.4,.63)
   point(.06*u+w*cs-sign*.65*w*sn,y+.026,w*sn+sign*.65*w*cs,lift,lift,1.47)
   point(.06*u+1.36*w*cs,y+.081,1.36*w*sn,1.18,1.19,1.49)
  }
 }
 for(let i=0;i<5;i++){
  const a=i*1.89
  point(0,.04*i,0,.19,.41,.11)
  point(.16*Math.sin(a),.3+.072*i,.16*Math.cos(a),.49,.96,.19)
  point(.065*Math.cos(a),.09+.04*i,-.065*Math.sin(a),.32,.78,.16)
 }
 point(-.012,0,0,.14,.28,.013);point(.012,0,0,.14,.28,.013);point(0,.61,0,.28,.62,.081)
 spike.setAttribute('position',new T.Float32BufferAttribute(raceme,3))
 spike.setAttribute('color',new T.Float32BufferAttribute(blooms,3))
 spike.computeVertexNormals()
 const rows=[],spikes=[]
 for(let i=0;i<(mobile?330:720);i++){
  const x=prairie?rnd()*53-21:3-26*rnd(),z=prairie?rnd()*22+8:-7+28*rnd()
  const patch=Math.sin(.66*x+.32*z)+.65*Math.cos(.88*z-.43*x)+.56*rnd()
  const golden=patch>1.04
  const tint=new T.Color(golden?(rnd()<.4?0xffae26:0xffce48):rnd()<.16?0xffefc3:rnd()<.52?0x89a9fb:0x896fe3)
  const purple=patch<-.27
  for(let j=0;j<6;j++){
   const a=x+2*rnd()-1,b=z+2*rnd()-1
   if(!prairie&&(a<coast(b)+1.44||a>road(b)-4.45))continue
   const h=.34+.35*rnd(),size=h*(.53+.44*rnd())
   const y=ground(a,b)-.031
   if(purple&&j%2===0)spikes.push([a,y,b,h,h*1.52,h,rnd()*6.28,tint])
   else rows.push([a,y,b,size,h,size,rnd()*6.28,tint])
  }
 }
 const petals=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x100e09})
 petals.onBeforeCompile=shader=>{
  shader.uniforms.breeze=time
  shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 root=instanceMatrix[3].xyz;
   float gust=.071*sin(root.x*.64+root.z*.81+breeze*1.53)+.042*sin(root.z*2.27+breeze*.94);
   transformed+=mat3(instanceMatrix)[0].x*position.y*position.y*gust*vec3(1.,-.16,.53);
  `)
 }
 batch(flower,rows,false,petals)
 batch(spike,spikes,false,petals)
 return time
}

export function camp(scene,ground){
 const metal=new T.MeshStandardMaterial({color:0x252829,metalness:.42})
 const canvas=new T.MeshLambertMaterial({color:0xb7703d,side:T.DoubleSide})
 const wood=new T.MeshLambertMaterial({color:0x955e38})
 const box=new T.BoxGeometry()
 function part(group,material,x,y,z,w,h,d,tilt=0){
  const m=new T.Mesh(box,material)
  m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.x=tilt
  m.castShadow=m.receiveShadow=true
  group.add(m)
 }
 for(const s of [-1,1]){
  const chair=new T.Group()
  chair.position.set(-19.87,ground(-19.87,5+s*.92),5+s*.92)
  chair.rotation.y=s>0?-.32:Math.PI+.33
  for(const side of [-1,1]){
   for(const tilt of [-.69,.69])part(chair,metal,side*.3,.237,0,.032,.73,.032,tilt)
   part(chair,metal,side*.3,.65,.28,.028,.68,.028,.28)
   part(chair,wood,side*.31,.609,0,.065,.04,.61)
  }
  part(chair,canvas,0,.44,0,.61,.05,.5)
  part(chair,canvas,0,.788,.33,.61,.352,.047,.28)
  scene.add(chair)
 }
 const y=ground(-20,5)
 for(const s of [-1,1])for(const j of [-1,1])part(scene,metal,-20+j*.36,y+.19,5+.26*s,.04,.5,.04)
 for(let i=0;i<7;i++)part(scene,wood,-20+i*.136-.408,y+.44,5,.128,.047,.66)
 part(scene,metal,-20,y+.589,5,.21,.26,.21)
}
