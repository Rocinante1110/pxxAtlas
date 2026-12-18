import * as T from './three.js'

// Each panorama has its own skyline. Pairs are bearing in radians from the
// valley axis and crest height at the back of the range (in scene units).
const skylines = {
 kalajun: [-2.5,89,-.78,125,-.49,103,-.31,135,-.22,110,-.15,141,-.08,125,.02,158,.12,117,.17,143,.25,97,.42,119,.49,101,.74,148,2.5,115],
 lake: [-2.5,91,-2,98,-1.82,115,-1.68,93,-1.53,148,-1.47,116,
       -1.405,144,-1.358,138,-1.32,194,-1.28,169,-1.255,178,-1.183,119,
       -1.107,106,-1.045,146,-.98,137,-.86,99,-.743,119,-.692,162,
       -.65,151,-.589,190,-.54,149,-.523,156,-.461,123,-.38,91,-.27,137,
       -.13,99,.025,111,.18,146,.38,109,.61,147,1.4,86,2.5,131],
 glacier: [-2.5,180, -.85,222, -.47,176, -.36,244, -.288,162, -.227,174,
           -.157,201, -.119,187, -.063,228, -.022,201, .013,180, .057,205,
           .157,153, .231,185, .27,145, .45,228, 1.31,168, 2.5,218],
 pass: [-2.5,100, -1.33,180, -.83,153, -.43,199, -.27,139, -.19,175,
        -.11,159, -.065,198, .036,135, .15,168, .23,134, .51,213, 2.5,120],
 forest: [-2.5,80, -.9,185, -.38,155, -.285,182, -.107,118, .01,135,
          .12,151, .37,128, .7,175, 1.12,138, 1.34,186, 1.53,140, 2.5,135],
 inlet: [-2.5,51, -.79,51, -.6,35, -.21,53, -.088,49, .21,65,
         .38,57, .55,75, .685,65, .81,62, 1.2,44, 2.5,61],
 shore: [-2.5,46, -1.74,31, -1.44,45, -1.18,27, -.87,51, -.65,35, -.15,55, 2.5,48],
 rainbow: [-2.5,17, -.76,12, -.23,8, .04,21, .167,24, .33,14, .67,18, 2.5,11]
}

// Repeatable, seamless value noise and a compact, mipmapped erosion texture.
// Its red/green channels store the cross-slope and downslope derivatives.
const {floor,abs,sin,cos} = Math
const mix = T.MathUtils.lerp
let seed = 41
const values = Float32Array.from({length:65536}, () => {
 seed = (Math.imul(seed,1664525)+1013904223) >>> 0
 return seed / 2147483648 - 1
})
function field(x,z,mask=255){
 const a=floor(x), b=floor(z), i=a&mask, j=(a+1)&mask
 const k=(b&mask)<<8, l=((b+1)&mask)<<8
 let u=x-a,v=z-b
 u*=u*(3-2*u); v*=v*(3-2*v)
 return mix(mix(values[i+k],values[j+k],u),mix(values[i+l],values[j+l],u),v)
}
function erosion(){
 const height=new Float32Array(256*256), texels=new Uint8ClampedArray(256*256*4)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const u=x/16+field(x/32,y/32,7)*.57, v=y/16
  height[y*256+x]=1-abs(field(u,v,15))-.55*abs(field(u*2,v*2,31))
    -.27*abs(field(u*4,v*4,63))-.135*abs(field(u*8,v*8,127))
 }
 for(let k=0;k<height.length;k++){
  const x=k&255
  texels[4*k]=128+375*(height[x?k-1:k+255]-height[x===255?k-255:k+1])
  texels[4*k+1]=128+375*(height[(k-256)&65535]-height[(k+256)&65535])
  texels[4*k+2]=87+138*height[k]
  texels[4*k+3]=128+128*values[k]
 }
 return new Uint8Array(texels.buffer)
}
let scratches
function material(name){
 const dry=name==='inlet'||name==='shore', storm=name==='rainbow'
 const texture=new T.DataTexture(scratches??=erosion(),256,256)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.generateMipmaps=true;texture.needsUpdate=true
 const mat=new T.ShaderMaterial({
  uniforms:{
   detail:{value:texture},
   snowline:{value:({kalajun:107,lake:88,glacier:132,pass:139,forest:151})[name]??400},
   lakeside:{value:name==='lake'?1:0},
   glacier:{value:name==='glacier'?1:0},
   sediment:{value:dry||name==='pass'?1:0},
   shade:{value:new T.Color(storm?0x20364a:dry?0x67595b:0x172d47)},
   sunlight:{value:new T.Color(dry?0xdaa075:0x8d96a6)},
   mist:{value:new T.Color(storm?0x405869:dry?0xc3d0d5:0x9fc7eb)},
   pasture:{value:new T.Color(dry?0xc8a155:name==='lake'?0x697f65:0x92a458)}
  },
  vertexShader:`
   attribute float shadow;
   attribute vec4 iceField;
   varying vec3 world, slope;
   varying vec4 fields;
   varying float sunlightAccess;
   varying vec2 face;
   void main(){
    fields=iceField;
    world=position;
    slope=normal;
    face=uv;
    sunlightAccess=shadow;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D detail;
   uniform vec3 shade,sunlight,mist,pasture;
   uniform float snowline,lakeside,glacier,sediment;
   varying vec3 world,slope;
   varying vec2 face;
   varying vec4 fields;
   varying float sunlightAccess;
   void main(){
    float y=world.y;
    float range=face.y; // relative distance: 0 foothills, 1 summit range
    vec2 p=vec2(face.x, y*.72+length(world.xz)*.55);
    vec4 a=texture2D(detail,vec2(p.x+.24*p.y,p.y*.83)/88.);
    vec4 b=texture2D(detail,vec2(p.x-.39*p.y,p.y*.84)/32.);
    vec4 c=texture2D(detail,vec2(p.x+.83*p.y,p.y*1.13)/12.);
    vec3 stone=(a.xyz-.5)+.62*(b.xyz-.5)+.39*(c.xyz-.5);
    vec3 t=normalize(vec3(-world.z,0.,world.x));
    vec3 n=normalize(slope);
    float crag=1.25-smoothstep(.4,.96,n.y);
    float grit=stone.z+.16*(c.a-.5);
    vec3 normal=normalize(n+(.12+.44*crag)*(t*stone.x+vec3(0.,stone.y,0.)));
    vec3 light=normalize(t+vec3(.07,.57,.1));
    float exposure=dot(normal,light);
    float sun=(smoothstep(.1,.72,exposure)*.55+max(0.,exposure)*.45)*(.12+.88*sunlightAccess);
    float alpine=smoothstep(32.,96.,y+grit*32.);
    float grass=(1.-alpine)*smoothstep(.52,.91,normal.y+.19*grit)*(1.-.68*range);
    vec3 rock=mix(shade,sunlight,sun);
    vec3 turf=mix(shade*.67,pasture,sun);
    vec3 ground=mix(rock,turf,grass);
    float bedding=sin(.84*y+p.x*.4+grit*5.);
    ground*=.92+.56*grit+.09*bedding*crag;
    ground+=vec3(.03,.038,.047)*(stone.z+.23*stone.x+.27)*range;
    float strand=lakeside*(1.-smoothstep(-.4,.51,y+grit*2.43+a.z*.64));
    ground=mix(ground,vec3(.33,.32,.25),strand);
    // Steep faces shed the summer snow. Concave streaks and gentler
    // shoulders retain it down to the tongues between the rock buttresses.
    // A broad windward apron above dark buttresses, with narrow chutes
    // that keep snow below the equilibrium line.
    float catchment=texture2D(detail,vec2(face.x+.5*y+8.*stone.y,y*.22)/73.).b;
    float gully=smoothstep(.49,.78,catchment+.18*stone.y);
    float retention=y-snowline+100.*(normal.y-.57)-grit*49.+(a.a-.5)*10.-96.*(1.-range);
    retention+=(gully-.33)*41.+glacier*(28.+10.*sin(face.x*.045));
    retention-=32.*smoothstep(.46,.84,abs(stone.x)+.5*abs(stone.z));
    float snow=smoothstep(-9.,10.,retention);
    vec3 ice=mix(vec3(.167,.299,.531),vec3(1.29,1.23,1.09),sun);
    float talus=smoothstep(.0,.6,normal.y)*(1.-smoothstep(.67,.95,normal.y));
    float seam=sin(.35*y+.093*face.x+stone.z*3.+.91*sin(face.x*.19));
    ground*=1.+talus*(.24*(catchment-.5)+.16*grit+.14*sediment*seam);
    ground*=mix(.74,1.,sunlightAccess)*(.86+.14*sun+.07*range);
    ground=mix(ground,ground*vec3(.71,.91,1.14),glacier*(1.-sun)*range);
    // A++: height in the source sculpt, locally retained snow, and ice stream strength.
    if(fields.z==0. && range>.9 && snowline<200.){
     snow=max(snow,smoothstep(.36,.94,y/snowline+.25*grit+.14*gully)*smoothstep(.06,.61,normal.y+.18));
    }
    if(fields.z>0.){
     float h=y*fields.z;
     float drift=fields.x;
     snow=mix(snow,smoothstep(.23,.78,fields.w+grit*.37),.71);
     float bank=smoothstep(30.,100.,h+22.*drift+16.*gully);
     float cliff=smoothstep(.34,.79,1.-normal.y-.22*drift+.21*abs(stone.x));
     float runnel=smoothstep(.24,.73,catchment+.17*stone.z+.19*drift);
     float cover=bank*(.92+.29*runnel+.22*drift-.78*cliff)+.25*fields.w+.24*grit;
     snow=max(snow,smoothstep(.25,.82,cover)*smoothstep(22.,61.,h));
     vec3 shadeSnow=mix(vec3(.123,.215,.372),vec3(.29,.443,.638),clamp(normal.y*.65+.17*runnel,0.,1.));
     ice=mix(shadeSnow,vec3(1.18,1.12,1.02),sun)*(.91+.09*sunlightAccess+.054*grit);
     ground+=vec3(.042,.055,.079)*(.45+.55*drift)*(1.-sun);
     // Broken transverse crevasses with a bright lip, confined to the carved beds.
     float flow=smoothstep(.05,.82,fields.y)*smoothstep(22.,54.,h);
     float phase=-.67*world.z+2.*fields.y+3.*stone.x+.85*sin(.21*face.x);
     float width=max(.08,fwidth(phase));
     float fissure=smoothstep(.68,.99,cos(phase))*(1.-smoothstep(.8,3.,width));
     ice*=1.+flow*(vec3(-.11,-.04,.01)+.075*sin(phase)-vec3(.42,.34,.26)*fissure);
     snow=max(snow,flow);
    }
    vec3 color=mix(ground,ice*(1.+grit*.11),snow);
    float foot=1.-smoothstep(0.,98.,y+22.*grit+12.*catchment);
    float air=.031+.103*range+(.061+.22*range)*foot;
    air+=.115*exp(-abs(y-19.-10.*a.b)*.074)*range;
    color=mix(color,mist,air*(1.-.47*snow));
    if(lakeside>.5){
     float veil=.028+.094*range+.342*exp(-max(y,0.)*.03);
     // The main range is cut by narrow runnels. Lower spurs overlap it
     // obliquely, with broad grazing slopes and a pale strip of shingle.
     float ribX=face.x+.33*y+4.1*stone.z;
     vec4 gouge=texture2D(detail,vec2(ribX,y*.31)/61.);
     float cut=gouge.b-.5;
     float shoulder=smoothstep(.12,.79,exposure+cut*.47)*(.15+.85*sunlightAccess);
     if(range<.9){
      vec3 farHill=mix(vec3(.024,.066,.133),vec3(.263,.316,.335),shoulder);
      vec3 nearHill=mix(vec3(.016,.064,.078),vec3(.195,.294,.133),shoulder);
      color=mix(nearHill,farHill,range*1.6)*(.975+.19*cut+.2*grit);
      color=mix(color,vec3(.5,.448,.34),.71*(1.-smoothstep(-.3,1.24,y+cut)));
     }
     if(range>.9 && fields.z==0.){
      // Wind scours the exposed shoulder, leaving snow in the lateral couloirs.
      float ribs=texture2D(detail,vec2(face.x+.52*y,y*.38)/41.).b;
      float shelf=.48*grit+.32*(ribs-.45)+.20*(b.b-.42);
      float couloir=smoothstep(.12,.38,cut)*smoothstep(38.,111.,y);
      float snowPack=y-89.+(n.y-.54)*123.-shelf*86.+stone.y*16.+couloir*53.;
      snowPack-=28.*smoothstep(.42,.83,abs(gouge.r-.5)+abs(stone.x)*.54);
      float streak=texture2D(detail,vec2(face.x+.31*y+.17*grit,y*.22)/19.).b;
      float sheet=smoothstep(-11.,12.,snowPack+16.*(streak-.45));
      float side=smoothstep(-.18,.74,exposure+.17*grit+.2*cut)*(.07+.93*sunlightAccess);
      float occlusion=clamp(.87+.24*cut+.18*grit,.56,1.);
      float glow=pow(max(.0,side),3.);
      vec3 blueIce=mix(vec3(.134,.244,.442),vec3(1.32,1.207,1.046),side);
      vec3 slate=mix(vec3(.018,.036,.078),vec3(.28,.229,.199),side);
      color=mix(slate*occlusion,blueIce*(.935+.114*shelf),sheet);
      color+=vec3(.116,.073,.034)*glow*sheet;
      color*=.97+.19*cut+.065*bedding*crag;
      color=mix(color,ice,.68*snow*(1.-sheet));
      snow=max(snow,sheet);
     }
     vec3 blue=mix(vec3(.05,.176,.271),vec3(.322,.516,.742),range);
     color=mix(color,blue,veil*(1.-snow*.83));
     float fogStrip=exp(-abs(y-8.-a.z*6.)*.104);
     float cloudCover=texture2D(detail,vec2(face.x*.48,y)/415.).z;
     float veilBank=smoothstep(.28,.78,cloudCover);
     float passMist=exp(-abs(y-32.-17.*cloudCover)*.075)*veilBank;
     color=mix(color,vec3(.72,.818,.96),.36*passMist*range);
     color*=.91+.14*veilBank;
     if(range<.2){
      float woodland=smoothstep(.41,.68,a.b+.28*cut+.23*(1.-sun))*
                      (1.-smoothstep(9.,18.,y+12.*grit));
      color=mix(color,vec3(.018,.074,.099)+vec3(.036,.051,.029)*b.b,.74*woodland);
     }
     color+=vec3(.085,.109,.13)*fogStrip*range;
     color+=vec3(.119,.133,.122)*exp(-abs(y)*.52);
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 })
 // Use the same disposal path as all other scene textures.
 mat.map=texture
 return mat
}

// Allocate the exact grid once. All three passes fit 16-bit indices.
function grid(n,m){
 const g=new T.BufferGeometry(),count=(n+1)*(m+1)
 const indices=new Uint16Array(n*m*6)
 let t=0
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const a=j*(n+1)+i,b=a+n+1
  indices[t++]=a;indices[t++]=b;indices[t++]=a+1
  indices[t++]=b;indices[t++]=b+1;indices[t++]=a+1
 }
 g.setIndex(new T.BufferAttribute(indices,1))
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
 g.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2))
 return g
}

export function addPeaks(scene,name,mobile){
 const skyline=skylines[name]
 if(!skyline)return
 const mat=material(name)
 const steppe=name==='rainbow', plain=name==='shore', ice=name==='glacier',inlet=name==='inlet'
 const width=(mobile ? .58 : 1)*(inlet ? .74 : 1)
 const tiers=steppe||plain?1:3
 for(let layer=0;layer<tiers;layer++){
  const radius=[755,482,334][layer],depth=[224,148,102][layer]
  const n=name==='lake'&&layer===0?Math.floor(1990*width):floor((steppe||plain?600:[1580,816,506][layer])*width)
  const m=name==='lake'&&layer===0?Math.floor(31*width):floor((steppe||plain?9:[26,16,10][layer])*width)
  const g=grid(n,m),{position:p,uv}=g.attributes
  const shadow=new Float32Array(p.count)
  for(let i=0;i<=n;i++){
   // Concentrate Sayram vertices within the arc actually visible to the
   // drive, the lower meadow view, and the reflection camera.
   const angle=name==='lake' ? -2.42+3.63*i/n : 4.8*(i/n-.5),dx=sin(angle),dz=-cos(angle)
   const x=angle*radius, s=x/68+17*layer
   const drift=field(s*.53,4.1)*61+field(s*2.5,11.6)*12
   let summit
   if(layer>0){
    summit=(layer===1?62:23)*(1+.35*field(s*.69,16)+.51*sin(s*.68+layer*1.34))
    if(ice)summit*=.19+1.06*T.MathUtils.smoothstep(abs(angle+.115),.07,.52)
    if(name==='lake'){
     const shoulder=.5+.5*sin(4.3*angle-.55*layer)
     summit=layer===1 ? 14+shoulder*35+10*field(s*.54,22) : 5+13*(1-shoulder)+5*field(s*.51,11)
    }
    if(inlet)summit*=.43
    if(name==='kalajun')summit*=.45
   }
   // Offset the ribs as they descend. Successive ranges lean in opposite
   // directions so the spurs overlap instead of forming parallel walls.
   const lean=layer===0 ? -.19+.073*field(s*.57,12) : layer===1 ? .22 : -.15
   const spread=.61*field(s*.72,22)
   for(let k=0;k<=m;k++){
    const v=k/m, d=radius-depth*v+drift*(1-v)
    const a=angle+lean*v
    if(layer===0){
     let j=0
     while(j<skyline.length-4&&a>skyline[j+2])j+=2
     summit=mix(skyline[j+1],skyline[j+3],(a-skyline[j])/(skyline[j+2]-skyline[j]))
    }
    const relief=Math.min(summit*(inlet ? .32 : .39),layer===0 ? 54 : layer===1 ? 27 : 9)
    let u=s+lean*v*radius/68+spread*v+.3*field(s*1.3,v*3.1)
    if(name==='lake'&&layer===0)u+=v*(.62*field(s*.63,9.3)+.16*field(s*3.9,v*3.7))
    let ridge=0
    for(let f=1,h=1;f<=8;f*=2,h*=.56)
     ridge+=h*(.31-abs(field(u*f,16+v*f*2.8)))
    let crown=summit+relief*ridge
    if(ice&&layer===0){
     const cut=abs(field(u*4.6+.7*field(u,v*2),v*4.7))
     crown=crown*.95+summit*.071*Math.exp(-(((a+.12)/.135)**2))+relief*(.16-.49*cut)
    }
    if(name==='lake'&&layer===0){
     const flute=Math.abs(field(7*u+field(u*2,v*5),v*4.1))
     const groove=field(u*17+flute,v*9)
     const ribs=T.MathUtils.smoothstep(v,.026,.28)
     crown=summit+relief*(ridge*(.52+.25*ribs)+(.04+.22*ribs)*(.45-flute)+.051*groove)
    }
    if(name==='kalajun'&&layer===0)crown=.64*summit+.21*crown
    // Warp spurs along their fall line, leaving the authored skyline intact.
    const erosion=(.21-abs(field(5.3*u+v*field(s*.64,8),v*4.3)))
    const scars=(.2-abs(field(13*u+erosion*2,v*8.1)))
    crown+=relief*sin(Math.PI*v)*(.79*erosion+.34*scars)
    if(layer===0&&ice)crown*=1-.21*(1-T.MathUtils.smoothstep(abs(angle),.31,.6))
    const height=crown*(1-v)*(name==='lake'&&layer===0?.921:1)-v*18
    const index=i+k*(n+1)
    p.setXYZ(index,d*dx,height,d*dz)
    uv.setXY(index,x,1-layer*.5)
   }
  }
  // Trace a raking light from camera right across the ribs. Baking this
  // into the mesh keeps tiny distant shadows out of the road's shadow map.
  for(let k=0;k<=m;k++){
   const delta=(radius-depth*k/m)*(name==='lake'?3.63*.52:4.8*.57)/n
   let horizon=-Infinity
   for(let i=n;i>=0;i--){
    const index=i+k*(n+1),y=p.getY(index)
    horizon=Math.max(y,horizon-delta)
    shadow[index]=1-T.MathUtils.smoothstep(horizon-y,0,8)
   }
  }
  g.setAttribute('shadow',new T.BufferAttribute(shadow,1))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,mat)
  g.setAttribute('iceField',new T.BufferAttribute(new Float32Array(p.count*4),4))
  if(layer===0)mesh.name="Summit"
  mesh.layers.enable(1)
  scene.add(mesh)
 }
}

// The Blender massif sits between the sky range and the two valley flanks.
// Project the same rock and snow shader onto it so spurs meet the existing range.
export function mountainFace(scene,g,relief=1){
 const p=g.attributes.position,uv=new Float32Array(p.count*2)
 const shadow=new Float32Array(p.count)
 const fields=new Float32Array(p.count*4)
 const grid=new Float32Array(331*180).fill(-100)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const col=Math.round((x+330)/2),row=Math.round((-z-300)/2)
  if(row>=0&&row<180)grid[row*331+col]=Math.max(grid[row*331+col],y)
  fields[i*4]=g.attributes.uv.getX(i)
  fields[i*4+1]=g.attributes.uv.getY(i)
  fields[i*4+2]=1/relief
  fields[i*4+3]=g.attributes.color.getX(i)
  uv[i*2]=x;uv[i*2+1]=1
 }
 for(let i=0;i<p.count;i++){
  const col=Math.round((p.getX(i)+330)/2),row=Math.round((-p.getZ(i)-300)/2)
  let horizon=0
  for(let j=2;j<46&&col+j<=330;j++){
   const at=row*331+col+j
   for(const k of [-331,0,331])horizon=Math.max(horizon,(grid[at+k]??-100)-p.getY(i)-j*1.28)
  }
  shadow[i]=1-T.MathUtils.smoothstep(horizon,1,17)
 }
 g.setAttribute('uv',new T.BufferAttribute(uv,2))
 g.setAttribute('shadow',new T.BufferAttribute(shadow,1))
 g.setAttribute('iceField',new T.BufferAttribute(fields,4))
 const summit=scene.getObjectByName('Summit')
 const mesh=new T.Mesh(g,summit.material)
 if(scene.name==='lake'){
  mesh.rotation.y=.91
  scene.userData.refreshSummits=true
 }
 if(scene.name!=='glacier')summit.scale.y=.76
 mesh.name=scene.name&&scene.name!=='glacier'?'IceRange':'Muzart';mesh.layers.enable(1);scene.add(mesh)
}
