import * as T from './three.js'
import {field} from './air.js'

const {sin,cos,abs,PI} = Math
const color=c=>new T.Color(c)

// Break up the large vertex colours with channels of runoff and fine gravel.
// The ripples, scree and vegetation all use local coordinates and stay put
// when the reader scrolls back up.
export function earth(material,stony,cloudTime=null){
 material.customProgramCacheKey=()=>cloudTime?"pasture":"terrain"
 material.onBeforeCompile=shader=>{
  shader.uniforms.stony={value:stony}
  shader.vertexShader='varying vec3 place;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nplace=position;')
  shader.fragmentShader=field+'varying vec3 place; uniform float stony;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 point=place.xz+place.y*vec2(.39,.7);
   float large=valueNoise(point*.22);
   float flecks=valueNoise(point*.73+large*1.4);
   float sand=valueNoise(point*5.54+flecks);
   float grass=valueNoise(point*vec2(15.6,8.7)+sand);
   float gravel=stony*(1.-smoothstep(.5,3.,abs(place.y)));
   float nearFade=1.-smoothstep(.035,.25,length(fwidth(point)));
   float patchy=(.36*large+.41*flecks+.23*sand)-.5;
   diffuseColor.rgb*=vec3(.97,1.,1.03)+patchy*.74+(sand-.5)*.18;
   diffuseColor.rgb*=1.+nearFade*((grass-.5)*(.23+.48*gravel)+
     (.32+.35*gravel)*(smoothstep(.71,.91,sand)-smoothstep(.64,.86,1.-sand)));
   float stones=gravel*nearFade*smoothstep(.09,.47,abs(flecks-.51));
   diffuseColor.rgb*=1.+stones*(.39*sin(67.*sand)+.16*sin(84.*flecks));
   diffuseColor.rgb*=1.-.27*(1.-smoothstep(.1,.55,valueNoise(point*.034+6.)));
  `)
  if(cloudTime){
   shader.uniforms.cloudTime=cloudTime
   shader.fragmentShader='uniform float cloudTime;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    vec2 skyUV=place.xz*vec2(.016,.024)+vec2(cloudTime*.009,0.);
    float shadow=.74*valueNoise(skyUV)+.26*valueNoise(2.8*skyUV);
    diffuseColor.rgb*=mix(vec3(.21,.29,.43),vec3(1.1,1.04,.88),smoothstep(.38,.59,shadow));
    #include <roughnessmap_fragment>
   `)
  }
  if(material.isMeshStandardMaterial){
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float dampShore=1.-smoothstep(-.68,.12,place.y);
    roughnessFactor=clamp(.86+.19*patchy-.37*dampShore,.36,.98);
   `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 grit=vec2(sand-.5,grass-.5)*nearFade;
    normal=normalize(normal+mat3(viewMatrix)*vec3(grit.x,.0,grit.y)*.26);
   `)
  }
 }
}

// Cross-stream coordinate and depth are sampled on the same bed as the banks.
// Foam follows shallow shelves. Light comes from the scene probe and shadow map.
export function creek(ice,time){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.18,
  envMapIntensity:ice?.42:.52,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.ice={value:ice?1:0}
  shader.uniforms.flowTime=time
  shader.vertexShader='varying vec4 flow; varying float wood;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nflow=vec4(position.x,position.z,color.rg);wood=color.b;')
  shader.fragmentShader=field+'varying vec4 flow; varying float wood; uniform float ice,flowTime;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    float t=-flowTime*mix(.71,.44,ice);
    vec2 p=flow.xy;
    float depth=clamp(flow.z,0.,1.);
    float turbulence=valueNoise(p*vec2(.83,.49));
    float rapid=(1.-smoothstep(.13,.72,depth))*.56+.44*turbulence;
    float fade=1.-smoothstep(.05,.66,length(fwidth(p)));
    vec2 q=vec2(p.x+.22*sin(p.y*1.8)+.29*turbulence,p.y+t+.24*sin(p.x*2.6));
    float swell=valueNoise(q*vec2(2.4,3.6)+turbulence);
    float ripple=valueNoise(vec2(4.9*q.x,11.*q.y-4.8*t)+swell*1.4);
    float crest=valueNoise(q*vec2(15.,23.)+.72*ripple);
    float wave=.61*swell+.27*ripple+.12*crest;
    float foam=smoothstep(.68,.91,wave*.72+rapid*.41+.1*crest)*fade;
    foam=max(foam,flow.w*smoothstep(.18,.72,swell*.62+crest*.38));
    foam=max(foam,wood*.79*smoothstep(.42,.77,wave+.19*crest));
    vec3 gravel=mix(vec3(.092,.076,.044),vec3(.33,.32,.233),valueNoise(p*9.));
    vec3 deep=mix(vec3(.007,.049,.038),vec3(.048,.154,.185),ice);
    vec3 edge=mix(gravel,vec3(.15,.32,.29),.29+.35*ice);
    diffuseColor.rgb=mix(edge,deep,smoothstep(.02,.77,depth))*(1.-.61*wood);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.865,.84),foam*(.94-.26*ice));
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=.12+.12*rapid+.34*foam;
   `)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 tilt=vec2(swell-.5,ripple-.5)*(.13+.45*rapid)*fade;
    tilt.x+=.052*(turbulence-.5);
    normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y));
   `)
   .replace('#include <opaque_fragment>',`
    float fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
    outgoingLight+=vec3(.24,.39,.53)*fresnel*(.05+.09*ice);
    outgoingLight*=mix(vec3(.62,.79,.82),vec3(1.),max(foam,ice));
    outgoingLight+=vec3(1.4,1.32,1.19)*smoothstep(.73,.93,crest*.57+ripple*.43)*fade;
    #include <opaque_fragment>
   `)
 }
 return mat
}

export function tuft(rand,flower){
 const verts=[],rgb=[]
 function add(a,b,c,shade,tint){
  verts.push(...a,...b,...c)
  for(const w of shade)rgb.push(...tint.map(k=>w*k))
 }
 if(!flower){
  for(let i=0;i<10;i++){
   const a=i*2.4,r=.53*rand(),x=cos(a)*r,z=sin(a)*r
   const w=.022+rand()*.039,h=.48+rand()*.61
   add([x-w,-.11,z-w*.35],[x+w,-.11,z+w*.35],[x*1.46+.11,h,z*1.39],[.32,.43,1.29],[1,1,1])
  }
 }else{
  add([-.023,0,0],[.023,0,0],[.06,.94,0],[.4,.48,.66],[.29,.48,.1])
  for(let j=0;j<5;j++){
   const a=j*2*PI/5,b=a+.97
   const tip=.974+.038*sin(j*2.87)
   add([.06,.915,0],[.06+.135*cos(a),tip,.135*sin(a)],[.06+.135*cos(b),tip+.02,.135*sin(b)],
       [.31,.99,1.05],[1,1,1])
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.computeVertexNormals()
 return geometry
}

export function scatter({batch,coverRoad,name,ground,road,coast,river,stream,noise,rand,mobile}){
 const lake=name==='lake',forest=name==='forest',ice=name==='glacier',south=name==='shore'
 const stones=[],boulders=[],grass=[],hiddenGrass=[],flowers=[]
 const pewter=color(0x565866),dust=color(ice?0xc6c8cc:0xcbbb95)
 const probability=mobile?.54:1
 // Silt bars have coarse stones at their edge. Cluster the smallest stones
 // around the largest so that the riverbed isn't a uniformly dotted plane.
 if(ice||forest||lake||south){
  for(let i=0;i<(ice?1260:forest?785:lake?280:150)*probability;i++){
   const z=rand()*262-130
   const x=ice?(rand()-.5)*38:forest?stream(z)+(rand()-.5)*10:coast(z)+rand()*2
   const big=rand()**5
   const size=ice?.08+.59*big:forest?.25+big*1.36:.07+big*.29
   for(let j=0;j<9;j++){
    const w=j===0?size:.024+rand()**2*size*.41
    const tx=x+3*(rand()-.5),tz=z+3*(rand()-.5)
    if(!ice&&abs(tx-road(tz))<4.3)continue
    const c=pewter.clone().lerp(dust,rand())
    const y=ground(tx,tz)
    if(forest&&w>.3&&abs(tx-stream(tz))<2.6)c.multiplyScalar(.62)
    if(ice&&abs(tx-river(tz))<3.4)c.multiplyScalar(.47)
    const group=w>.21?boulders:stones
    group.push([tx,y-w*(forest?.24:.11),tz,w,w*(.43+.56*rand()),w*(.47+rand()*.56),rand()*6,c])
   }
  }
  const rock=new T.DodecahedronGeometry(1,1)
  const p=rock.attributes.position
  for(let i=0;i<p.count;i++){
   const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)]
   p.setXYZ(i,x*(1-.27*y),Math.min(.64,y)+x*.17,z+.28*x*y)
  }
  rock.computeVertexNormals()
  rock.userData.family="Shingle"
  if(ice||forest)batch(rock,boulders,true,new T.MeshStandardMaterial({roughness:.84,envMapIntensity:.43}))
  else batch(rock,boulders)
  batch(new T.IcosahedronGeometry(1),stones,false)
 }
 if(south)return
 const jade=color(forest?0x346122:0x526e26),lime=color(forest?0xbdce51:0xe2ce67)
 const count=(lake?9800:forest?5900:ice?1350:2800)*probability
 for(let i=0;i<count;i++){
  let z=(rand()-.5)*264
  if(forest&&i%3===0)z=4+rand()*50
  if(lake&&i%4===0)z=rand()*27-6
  const x=ice?(rand()-.5)*64:lake&&i%4!==1?
   T.MathUtils.lerp(coast(z)+2,road(z)-4.13,rand()):
   i%2?road(z)+(rand()<.31?-1:1)*(4.42+rand()*9):rand()*68-34
  const shade=noise(.26*x,.18*z)
  for(let j=0;j<5;j++){
   const a=x+(rand()-.5)*2.3,b=z+(rand()-.5)*2.3,offset=a-road(b)
   if(ice&&abs(a)<15||forest&&abs(offset-7)<1.07+.34*shade||
      lake&&a<coast(b)+1.8||name==='pass'&&b<10||abs(offset)<4.16&&
      !(forest&&b<54&&b>-2)||forest&&abs(a-stream(b))<5.3)continue
   const y=ground(a,b)-.055,h=.15+(.14+shade*.31)*rand()
   const c=jade.clone().lerp(lime,.48*rand()+.51*shade)
   if(lake)c.multiplyScalar(.51+.32*noise(a*.27,b*.33))
   if(forest&&abs(offset)>12)c.multiplyScalar(.62)
   const clump=forest&&abs(offset)<4.16?hiddenGrass:grass
   clump.push([a,y,b,h*1.21,h,h*1.21,rand()*6,c])
   if(clump===hiddenGrass||lake&&b>-5&&b<19&&a>-21)continue
   const bloom=lake?.22+.66*shade:forest?.071:.038
   if(rand()<bloom){
    const shade=lake&&rand()<.91?(rand()<.39?0xadbdf8:0x8586ee):rand()<.6?0xffedbd:0xffb530
    flowers.push([a,y,b,h,h*1.26,h,rand()*6,color(shade).multiplyScalar(.48+.46*rand())])
   }
  }
 }
 const green=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const blades=tuft(rand,false)
 batch(blades,grass,false,green)
 if(forest)coverRoad(blades,hiddenGrass,green)
 batch(tuft(rand,true),flowers,false,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
}

// Canvas flysheet and the open steel frame in the lakeside photograph P061.
export function canopy(scene,ground){
 const cloth=new T.PlaneGeometry(1,1,14,14)
 const p=cloth.attributes.position
 const pt=(u,v)=>{
  const x=-20+(v-.5)*3.8,z=5+(u-.5)*4.9
  const eave=Math.abs(u-.5)*2
  const y=1.97+.58*eave**2+.45*v+.19*sin(v*PI)+.58*(1-u)*(1-v)+.033*sin(23*v)*eave+.065*sin(11*u)*v
  return new T.Vector3(x,y,z)
 }
 for(let i=0;i<p.count;i++){
  const point=pt((i%15)/14,Math.floor(i/15)/14)
  p.setXYZ(i,point.x,point.y,point.z)
 }
 cloth.computeVertexNormals()
 const sheet=new T.Mesh(cloth,new T.MeshLambertMaterial({color:0xf6ead9,side:T.DoubleSide}))
 sheet.castShadow=true;scene.add(sheet)
 const dark=new T.MeshLambertMaterial({color:0x3d3227})
 for(const u of [0,1])for(const v of [0,1]){
  const top=pt(u,v)
  const bottom=top.clone();bottom.y=ground(top.x,top.z)-.12
  const rod=new T.Mesh(new T.CylinderGeometry(.029,.034,Math.max(.1,top.y-bottom.y),6),dark)
  rod.position.copy(top).lerp(bottom,.5)
  rod.castShadow=true
  scene.add(rod)
  const peg=bottom.clone()
  peg.x+=v?1:-1;peg.z+=u?1.45:-1.45;peg.y=ground(peg.x,peg.z)
  const cord=new T.Mesh(new T.CylinderGeometry(.011,.011,peg.distanceTo(top),4),dark)
  cord.position.lerpVectors(top,peg,.5)
  cord.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),top.clone().sub(peg).normalize())
  scene.add(cord)
 }
}
