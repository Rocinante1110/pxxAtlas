import * as T from './three.js'

// A single indexed mesh. Follow the actual bank at the root and let the
// snapped leader settle into the stream. No change to the grove's random seed.
export function windfall({stream,brook,surfaceY,noise}){
 const V=(...xyz)=>new T.Vector3(...xyz)
 const {sin,cos,PI}=Math
 const {lerp,smoothstep}=T.MathUtils
 const pos=[],colors=[],indices=[]
 const rootZ=49.6,rootX=stream(rootZ)+4.35
 const base=Math.max(brook(rootZ)+.33,surfaceY(rootX,rootZ)+.17)
 const tipZ=46.65,tipX=stream(tipZ)-2.48
 function axis(t){
  const z=lerp(rootZ,tipZ,t)+.24*sin(PI*t)-.11*sin(3*PI*t)
  return V(lerp(rootX,tipX,t),lerp(base,brook(tipZ)+.012,t)+.095*sin(2*PI*t)+.042*sin(5*PI*t),z)
 }
 const girth=t=>.26-.14*t+.13*Math.exp(-24*t)
 const bark=new T.Color(0x37261f),silver=new T.Color(0x998572)
 const sap=new T.Color(0xc99b65),moss=new T.Color(0x64652e)
 function vertex(p,c){
  const wet=1-smoothstep(p.y-brook(p.z),.02,.19)
  pos.push(p.x,p.y,p.z)
  colors.push(c.r*(1-.62*wet),c.g*(1-.53*wet),c.b*(1-.41*wet))
 }
 function limb(path,radius,n,s,seed){
  const first=pos.length/3
  let side=V(0,0,1)
  for(let i=0;i<=n;i++){
   const t=i/n,center=path(t),r=radius(t)
   const tangent=path(Math.min(1,t+.002)).sub(path(Math.max(0,t-.002))).normalize()
   const up=side.clone().cross(tangent).normalize()
   side=tangent.clone().cross(up)
   for(let j=0;j<s;j++){
    const a=2*PI*j/s+.19*sin(t*4+seed)
    const radial=side.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a))
    const grain=noise(j*1.71+seed,t*4+.38*sin(a*3+t*8))
    const flake=noise(3*cos(a)+seed+t*6,3*sin(a)+t*1.8)
    const scar=smoothstep(flake+.14*grain,.69,.85)
    const rough=.91+.15*grain+.068*cos(5*a+seed+t*3)+.04*sin(9*a+t*8)-.068*scar
    const p=center.clone().addScaledVector(radial,r*rough)
    if(i===n)p.addScaledVector(tangent,r*(1.7*noise(j*7,seed)-.65))
    const c=bark.clone().lerp(silver,.07+.62*grain).lerp(sap,.77*scar)
    c.lerp(moss,smoothstep(radial.y,.4,1)*(1-smoothstep(t,0,.45))*.84)
    vertex(p,c.multiplyScalar(.61+.62*grain))
    const k=first+i*s+j,next=k-j+(j+1)%s
    if(i)indices.push(k-s,next-s,k,k,next-s,next)
   }
  }
  for(const end of [0,1]){
   const cap=pos.length/3,start=first+end*n*s
   vertex(path(end),sap.clone().multiplyScalar(.68))
   for(let j=0;j<s;j++){
    const a=start+j
    const edge=V().fromArray(pos,a*3)
    vertex(edge,sap.clone().multiplyScalar(.59+.55*noise(seed,j)))
    const k=cap+1+j,l=cap+1+(j+1)%s
    if(end)indices.push(cap,k,l)
    else indices.push(cap,l,k)
   }
  }
 }
 limb(axis,girth,104,36,0)
 // Torn root fan, then alternating branch collars and broken lateral twigs.
 const branches=[
  [0,.49,.56,.24,.145],[.014,.85,.16,-.4,.14],[.025,.34,-.53,.58,.16],
  [.035,.19,.31,-.81,.13],[.04,.54,-.4,-.31,.17],[0,-.17,.75,-.21,.099],
  [.14,-.24,.48,.27,.085],[.23,-.28,-.33,.54,.082],[.31,-.23,.39,-.33,.076],
  [.46,-.51,.68,.19,.092],[.49,-.34,-.59,.26,.064],[.61,-.28,.23,.27,.061],
  [.71,-.54,.32,-.66,.066],[.81,-.28,.46,.12,.057],[.89,-.42,.04,.41,.051]
 ]
 branches.forEach(([t,x,y,z,r],i)=>{
  const start=axis(t),delta=V(x,y,z)
  const elbow=V(.074*sin(i*6),.076*cos(i*4),.09*sin(i*3.5))
  const path=u=>start.clone().addScaledVector(delta,u).addScaledVector(elbow,sin(PI*u))
  limb(path,u=>r*(1.48-1.1*u),10,10,i+1)
  if(i<6||i===9||i===12){
   const fork=path(.62)
   limb(u=>fork.clone().addScaledVector(delta,.38*u).addScaledVector(elbow,-2.6*u),
    u=>r*(.54-.43*u),5,7,i+31)
  }
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 const log=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.89}))
 log.name='FallenSpruce'
 log.castShadow=log.receiveShadow=true
 // Project the taper onto the creek grid for localized shade and foam.
 function contact(x,z){
  if(z<tipZ-1||z>rootZ+1)return 0
  const t=T.MathUtils.clamp((x-rootX)/(tipX-rootX),0,1)
  const p=axis(t)
  const gap=Math.max(0,p.y-brook(p.z)-girth(t))
  return Math.exp(-((x-p.x)**2+(z-p.z)**2)/.26-gap*4)
 }
 return {log,contact}
}
