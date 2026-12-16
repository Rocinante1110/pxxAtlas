import * as T from './three.js'
import {field} from './air.js'

// The brush follows the terrain, so the pigment stays registered during camera moves.
export function printRelief(g,texture,eyeRange){
 g.computeVertexNormals()
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{eyeRange,wash:{value:texture},screen:{value:new T.Vector2()}},
  vertexShader:`varying vec2 st;varying vec3 face,place; varying float edgeWash;
   void main(){st=uv;face=normal;place=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    // Continue the wash at the outside edge of the surveyed sheet. The last
    // row of the terrain itself supplies sky colour above the visible ridges.
    edgeWash=0.;
    if(max(abs(position.x),abs(position.z))>895. && gl_Position.w>370.){
     edgeWash=1.;
     gl_Position.y=max(gl_Position.y,gl_Position.w*1.03);
    }
   }`,
  fragmentShader:field+`
   varying vec2 st; varying vec3 face,place; varying float edgeWash;
   uniform sampler2D wash; uniform float eyeRange;
   uniform vec2 screen;
   float washNoise(vec2 p){
    float a=valueNoise(p);
    p=mat2(1.63,1.27,-1.27,1.63)*p;
    return .55*a+.28*valueNoise(p+17.)+.17*valueNoise(p*2.24);
   }
   void main(){
    vec2 page=gl_FragCoord.xy/screen;
    float distanceRatio=1./(gl_FragCoord.w*eyeRange);
    vec2 p=place.xz;
    float paperGrain=hash21(gl_FragCoord.xy)-.5;
    float fiber=valueNoise(gl_FragCoord.xy*vec2(.22,.43))-.5;
    float stain=washNoise(page*7.);
    vec3 paper=vec3(.968,.929,.843)+.055*(stain-.5);
    // Wet-on-wet spreads colour through broad connected masses. The smaller
    // broken dry strokes stay on the rock faces and never trace altitude.
    float wet=washNoise(p*.048);
    float tip=washNoise(p*vec2(.77,.38)+wet*3.);
    vec2 bend=vec2(tip-.5,wet-.5);
    vec3 data=texture2D(wash,st+bend*.0012).rgb;
    float slope=1.-smoothstep(.38,.98,face.y);
    float height=place.y;
    float light=.54*data.r+.46*clamp(dot(normalize(face),vec3(.77,.62,-.15))*.53+.48,0.,1.);
    float stroke=washNoise(vec2(p.x+.49*p.y,p.y*.24)*.91+tip*.96+wet*2.);
    float ink=clamp(1.-light+.24*(data.g-.55)+.33*(wet-.5)+.25*(stroke-.5),0.,1.);
    float mineral=smoothstep(9.,26.,height+slope*7.+(wet-.5)*5.);
    vec3 dark=vec3(.084,.203,.213);
    vec3 fieldTint=mix(vec3(.658,.711,.496),vec3(.914,.799,.542),smoothstep(.24,.77,wet));
    vec3 pasture=mix(fieldTint,vec3(.225,.446,.408),smoothstep(.19,.58,ink));
    vec3 mountains=mix(vec3(.832,.789,.679),vec3(.263,.386,.417),smoothstep(.15,.57,ink));
    vec3 pigment=mix(pasture,mountains,mineral);
    float pooling=smoothstep(.48,.71,ink+.12*slope+.08*tip);
    pigment=mix(pigment,dark,.83*pooling);
    float reserve=smoothstep(22.,29.,height+6.*(stroke-.5)+6.*(data.r-.4)-8.*slope);
    pigment=mix(pigment,mix(paper,vec3(.486,.622,.674),smoothstep(.23,.67,ink)),reserve);
    float dry=smoothstep(.51,.69,stroke+.27*(tip-.55))*slope;
    pigment=mix(pigment,dark,dry*(.19+.32*ink)*(1.-reserve*.73));
    float pigmentEdge=1.-smoothstep(.0,.085,abs(ink-.51));
    pigment*=1.-.08*pigmentEdge*slope;
    float water=smoothstep(.21,.8,data.b);
    float bank=texture2D(wash,st+bend*.0005,1.85).b;
    pigment=mix(pigment,paper,smoothstep(.07,.36,bank)*.93);
    vec3 lake=mix(vec3(.098,.545,.567),vec3(.455,.801,.746),wet+.38*(1.-bank));
    pigment=mix(pigment,lake+.069*(tip-.5),water);
    // Ground fog gathers in the valleys, leaving a pale gap between peaks.
    float fog=washNoise(vec2(p.x*.026+p.y*.008,p.y*.055)+.19*tip);
    float low=1.-smoothstep(3.,21.,height+6.*(tip-.5));
    float veil=low*smoothstep(.33,.78,fog)*smoothstep(.91,1.5,distanceRatio);
    float air=smoothstep(1.08,2.89,distanceRatio);
    vec3 distant=mix(vec3(.639,.753,.767),paper,.43);
    pigment=mix(pigment,distant,.68*air);
    pigment=mix(pigment,paper,.78*veil);
    float cover=screen.x<screen.y?1.:smoothstep(.22,.64,page.x+.18*(stain-.5)+.12*(wet-.5));
    vec3 sky=mix(paper,vec3(.662,.797,.819),smoothstep(.81,1.07,page.y+.13*(stain-.5)));
    float fade=max(smoothstep(2.44,3.57,distanceRatio),smoothstep(0.,.25,edgeWash));
    vec3 col=mix(paper,mix(pigment,sky,fade),cover);
    gl_FragColor=vec4(col+.036*paperGrain+.037*fiber,1.);
   }`,
 })
 const mesh=new T.Mesh(g,material)
 mesh.onBeforeRender=r=>r.getDrawingBufferSize(material.uniforms.screen.value)
 return mesh
}

// Small, individually inked spruce silhouettes gathered into stands.
export function woodcuts(scene,terrain,eyeRange){
 let seed=7124
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const stems=[]
 for(let j=0;j<11700;j++){
  const x=rnd()*1520-760,z=rnd()*1180-590
  const h=terrain(x,z)
  if(h<4||h>20||Math.abs(terrain(x+3,z)-h)<.48)continue
  for(let i=0;i<52;i++){
   const a=x+(rnd()-.5)*16,b=z+(rnd()-.5)*7
   const y=terrain(a,b)
   if(Math.abs(h-y)>4.8)continue
   stems.push([a,y,b,.61+2.8*rnd()])
  }
 }
 const g=new T.PlaneGeometry(1,1)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{eyeRange},
  vertexShader:`uniform float eyeRange;varying vec2 q;varying float fade;
   void main(){
    q=uv;
    vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    c.xy+=vec2(position.x*.58,position.y+.31)*instanceMatrix[0][0];
    gl_Position=projectionMatrix*c;fade=projectionMatrix[0][0]>projectionMatrix[1][1]?1.:smoothstep(-.25,.21,gl_Position.x/gl_Position.w);
    fade*=.86*(1.-smoothstep(1.02,1.93,-c.z/eyeRange));
   }`,
  fragmentShader:`varying vec2 q;varying float fade;
   void main(){
    float b=q.x<.5?1.:-1.;
    float w=.43*pow(1.-q.y,.76)*(.37+.63*fract(9.1*(1.-q.y)+.21*sin(q.y*71.+b)));
    if(abs(q.x-.5)>max(.038,w))discard;
    gl_FragColor=vec4(mix(vec3(.05,.151,.156),vec3(.243,.414,.333),(1.-smoothstep(.2,.44,q.x))*.88+q.y*.16),fade);
   }`
 })
 const m=new T.InstancedMesh(g,mat,stems.length),matrix=new T.Matrix4()
 stems.forEach(([x,y,z,size],i)=>m.setMatrixAt(i,matrix.makeScale(size,size,size).setPosition(x,y,z)))
 m.renderOrder=-1
 scene.add(m)
}
