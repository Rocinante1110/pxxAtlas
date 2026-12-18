import * as T from './three.js'

// The car faces -Z. Dimensions follow the proportions in the two trip photos.
export function graphite(white=false,studio=false){
 const car=new T.Group(),wheels=[]
 const material=(color,metalness=.15,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const paint=white?material(0xecece6,.31,.28):material(0x273039,.56,.25), rubber=material(0x11141a,.05,.78),
 trim=material(0x151b22,.22,.42), glass=material(0x182631,.53,.11), alloy=material(0xbcc5c8,.72,.23),
 black=material(0x080b0e),led=new T.MeshBasicMaterial({color:0xfff4da}),
 red=material(0x8b1821),light=new T.MeshBasicMaterial({color:0xff4937})
 if(studio){
  paint.envMapIntensity=.84;paint.roughness=.235
  glass.envMapIntensity=1.21;glass.roughness=.095
  trim.envMapIntensity=.38;rubber.envMapIntensity=.24
 }else{
  // A strip of bright sky and a broken treeline reflected in the clear coat.
  const c=document.createElement('canvas');c.width=512;c.height=256
  const ctx=c.getContext('2d'),sky=ctx.createLinearGradient(0,0,0,256)
  ;['#568ecb','#8dbdea','#fefcf2','#445854','#b8b19e','#584e43'].forEach((s,i)=>sky.addColorStop([0,.29,.475,.501,.61,1][i],s))
  ctx.fillStyle=sky;ctx.fillRect(0,0,512,256)
  for(let j=0;j<512;j++){
   const h=12+9*Math.cos(j/6)+7*Math.sin(j/2)+7*Math.sin(j*.9)
   ctx.fillStyle='#253e38';ctx.fillRect(j,128-h,1,h)
  }
  const env=new T.CanvasTexture(c);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace
  for(const m of [paint,glass,alloy,trim]){m.envMap=env;m.envMapIntensity=m===trim?.38:m===glass?1.14:.91}
 }
 glass.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
   vec3 eyeRay = normalize(vViewPosition);
   vec3 skyRay = inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
   float skyWeight = smoothstep(0.08,0.43,skyRay.y);
   outgoingLight += vec3(0.064,0.104,0.149) * skyWeight;
   #include <opaque_fragment>
  `)
 }
 function mesh(geo,mat,x=0,y=0,z=0,parent=car){
  const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;parent.add(obj);return obj
 }
 const cache=new Map()
 function box(mat,x,y,z,w,h,d,rad=.012,parent=car){
  const id=[w,h,d,rad].join()
  if(!cache.has(id)){
   const g=new T.BoxGeometry(w,h,d,6,6,6),a=g.attributes.position
   const r=Math.min(w*.499,h*.499,d*.499,rad),max=new T.Vector3(w/2-r,h/2-r,d/2-r),min=max.clone().negate()
   for(let i=0;i<a.count;i++){
    const v=new T.Vector3().fromBufferAttribute(a,i),q=v.clone().clamp(min,max)
    v.sub(q).normalize().multiplyScalar(r).add(q);a.setXYZ(i,v.x,v.y,v.z)
   }
   g.computeVertexNormals();cache.set(id,g)
  }
  return mesh(cache.get(id),mat,x,y,z,parent)
 }
 function bar(mat,start,end,r){
  const a=new T.Vector3(...start),b=new T.Vector3(...end),v=b.clone().sub(a)
  const m=mesh(new T.CylinderGeometry(r,r,v.length(),8),mat,...a.lerp(b,.5).toArray())
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
 }
 // Horizontal sections: height, half width, nose, tail, corner radius.
 function loft(mat,sections){
  const vertices=[],indices=[],count=36
  sections.forEach(([y,w,f,b,r],i)=>{
   for(let j=0;j<4;j++){
    const x=(j===0||j===3?1:-1)*(w-r),z=j<2?b-r:f+r
    for(let k=0;k<=8;k++){
     const a=(j+k/8)*Math.PI/2,n=vertices.length/3
     vertices.push(x+r*Math.cos(a),y,z+r*Math.sin(a))
     if(i){
      const q=n%count===count-1?n+1-count:n+1
      indices.push(n-count,n,q,q,q-count,n-count)
     }
    }
   }
  })
  const last=(sections.length-1)*count
  for(let i=1;i<count-1;i++)indices.push(last,last+i+1,last+i,0,i,i+1)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();mesh(g,mat)
 }
 box(trim,0,.48,0,1.63,.43,4.54,.15)
 box(paint,0,.76,.04,1.91,.69,1.98,.08)
 loft(paint,[[.875,.936,-2.38,2.37,.23],[.97,.989,-2.4,2.39,.19],[1.12,.982,-2.37,2.4,.18],[1.18,.947,-2.29,2.36,.16],[1.214,.916,-2.17,2.31,.18]])
 loft(glass,[[1.202,.92,-1.35,2.325,.166],[1.27,.914,-1.275,2.32,.16],[1.707,.845,-.85,2.184,.17],[1.758,.833,-.764,2.15,.18]])
 loft(paint,[[1.745,.848,-.818,2.17,.16],[1.79,.85,-.775,2.14,.19],[1.828,.793,-.693,2.08,.23],[1.839,.66,-.61,1.98,.24]])
 const tireGeo=new T.CylinderGeometry(.399,.399,.267,40)
 for(const s of [-1,1]){
  box(paint,s*.887,.65,1.99,.16,.52,.66,.066)
  box(paint,s*.887,.65,-2,.16,.52,.64,.066)
  box(trim,s*.965,.389,0,.099,.139,2.12,.04)
  box(alloy,s*.998,.367,0,.078,.027,2.03)
  for(const z of [-1.43,1.43]){
   const group=new T.Group();group.position.set(s*.89,.399,z);car.add(group);wheels.push(group)
   // Recessed wheel wells screen out the far side of the body.
   box(black,.784*s,.647,z,.086,.497,1.04,.03)
   mesh(tireGeo,rubber,0,0,0,group).rotation.z=Math.PI/2
   function disk(r,x,m){mesh(new T.CylinderGeometry(r,r,.017,40),m,s*x,0,0,group).rotation.z=Math.PI/2}
   disk(.297,.133,trim);disk(.27,.144,white?trim:alloy);disk(.248,.151,black);disk(.119,.162,paint);disk(.071,.179,alloy)
   for(let i=0;i<6;i++){
    const angle=i*Math.PI/3
    for(const j of [-1,1]){
     const a=angle+j*.16
     box(white?trim:alloy,s*.17,.17*Math.cos(a),.17*Math.sin(a),.023,.176,.03,.006,group).rotation.x=a+j*.18
    }
    box(black,s*.183,.083*Math.cos(angle),.083*Math.sin(angle),.012,.021,.021,.004,group)
   }
   // Squared, radiused wheel flares.
   const o=new T.Shape()
   o.moveTo(-.55,.38);o.lineTo(-.53,.74);o.quadraticCurveTo(-.49,.952,-.34,.952);o.lineTo(.34,.952)
   o.quadraticCurveTo(.49,.952,.53,.74);o.lineTo(.55,.38);o.lineTo(.44,.38);o.lineTo(.43,.626)
   o.quadraticCurveTo(.4,.826,.29,.83);o.lineTo(-.29,.83);o.quadraticCurveTo(-.4,.826,-.43,.626);o.lineTo(-.44,.38)
   const flare=mesh(new T.ExtrudeGeometry(o,{depth:.176,bevelSize:.014,bevelThickness:.018,bevelSegments:3}),trim,s*.836,0,z)
   flare.rotation.y=s*Math.PI/2
  }
  // Window pillars, door cuts, rails and mirrors.
  for(const [a,b,w,m] of [[-1.28,-.765,.084,paint],[-.18,-.14,.10,trim],[.96,1.07,.105,trim],[2.11,1.99,.16,paint]]){
   const post=box(m,s*.883,1.483,(a+b)/2,.055,Math.hypot(.55,b-a),w,.018)
   post.rotation.order='ZXY';post.rotation.z=s*.151;post.rotation.x=Math.atan2(b-a,.55)
  }
  bar(trim,[s*.925,1.22,-1.27],[s*.925,1.22,2.16],.021)
  for(const z of [-.21,.95]){
   bar(black,[s*.988,1.12,z],[s*.962,.49,z],.007)
   box(trim,s*.995,1.078,z-.116,.046,.048,.214,.02)
  }
  box(trim,s*.671,1.916,.687,.07,.069,2.879,.034)
  for(const z of [-.61,.67,1.966])box(trim,s*.671,1.863,z,.084,.111,.2,.029)
  bar(trim,[s*.915,1.223,-1.081],[s*1.085,1.337,-1.036],.035)
  box(paint,s*1.083,1.35,-1.07,.222,.153,.161,.065)
  box(alloy,s*1.087,1.35,-.991,.173,.108,.017)
  bar(paint,[s*.631,1.206,-2.187],[s*.648,1.227,-1.31],.019)
  box(trim,s*.907,.88,2.299,.185,.425,.229,.052)
  box(red,s*.906,.904,2.421,.137,.342,.037)
  for(let j=0;j<4;j++)box(light,s*.908,.798+j*.074,2.442,.108,.036,.012)
  box(red,s*.812,.427,2.404,.135,.075,.022)
 }
 box(trim,0,.442,2.282,1.962,.235,.242,.085)
 box(alloy,0,.322,2.353,1.27,.064,.139,.024)
 box(paint,0,.735,2.294,1.655,.408,.19,.04)
 box(trim,0,1.05,2.405,1.65,.152,.075,.022)
 box(trim,0,1.754,2.154,1.719,.085,.323,.037)
 box(light,0,1.711,2.292,.684,.035,.022)
 box(black,0,.865,2.399,.65,.216,.044)
 box(material(0x1d4380),0,.87,2.424,.455,.138,.015)
 for(let j=0;j<7;j++)box(alloy,.063*j-.19,.871,2.436,.024,.06,.009)
 bar(black,[.22,1.25,2.345],[-.51,1.295,2.339],.013)
 box(trim,0,.566,-2.422,.65,.188,.032)
 box(material(0x234677),0,.565,-2.443,.451,.144,.021)
 for(let j=0;j<7;j++)box(alloy,.063*j-.19,.564,-2.457,.023,.057,.008)
 box(trim,0,.538,-2.27,1.982,.313,.294,.091)
 box(alloy,0,.378,-2.355,1.326,.086,.13,.035)
 box(black,0,.86,-2.364,1.793,.45,.119,.058)
 for(let j=-2;j<=2;j++)for(const y of [.79,.962])box(white?trim:paint,j*.24,y,-2.427,.19,.119,.04)
 for(const s of [-1,1]){
  if(white){box(led,s*.71,.99,-2.434,.295,.032,.02);box(led,s*.84,.88,-2.434,.033,.23,.02);continue}
  mesh(new T.TorusGeometry(.121,.018,8,36),led,s*.722,.872,-2.433)
  box(led,s*.612,.872,-2.446,.188,.032,.01)
 }
 if(white){
  box(glass,0,1.84,.29,1.26,.016,1.51)
  box(trim,0,1.018,2.519,1.116,.916,.352,.17)
  box(paint,0,1.018,2.64,1.03,.838,.218,.106)
  box(trim,0,1.018,2.743,.915,.7,.051,.025)
  box(paint,0,1.018,2.766,.861,.643,.045,.022)
  box(trim,0,1.018,2.796,.436,.071,.028)
  box(trim,0,.487,2.415,.57,.147,.034)
  box(material(0x215286),0,.49,2.435,.45,.12,.022)
  for(const sign of [-1,1])box(trim,sign*.99,.5,0,.024,.051,1.78)
 }
 car.userData.wheels=wheels
 return car
}
