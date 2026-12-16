import * as T from './three.js'

const {sin,cos,PI}=Math
const {lerp,smoothstep,clamp}=T.MathUtils
const V=(...values)=>new T.Vector3(...values)
const colours=new Map()
function rgb(hex){
 if(!colours.has(hex))colours.set(hex,new T.Color(hex))
 return colours.get(hex)
}

// All rigid details on one moving part share one vertex-coloured draw call.
// Loft profiles run from top to bottom (or nose to tail for the horse).
function carving(fine){
 const points=[],colours=[],faces=[]
 function rings(n,steps,point,colour){
  const base=points.length/3
  for(let j=0;j<=steps;j++)for(let i=0;i<n;i++){
   const t=j/steps,a=i*PI*2/n
   const [x,y,z,shade=1]=point(t,a)
   const c=rgb(typeof colour==='function'?colour(t,a):colour)
   points.push(x,y,z)
   colours.push(c.r*shade,c.g*shade,c.b*shade)
   if(j){
    const u=base+j*n+i,v=base+j*n+(i+1)%n
    faces.push(u-n,v-n,u,u,v-n,v)
   }
  }
 }
 // Uniform cubic interpolation keeps all dimensions on one station in sync.
 function loft(colour,profile,n=fine?18:10,shape=null,sub=fine?3:2){
  let row,previous
  rings(n,(profile.length-1)*sub,(t,a)=>{
   if(previous!==t){
    const k=t*(profile.length-1),i=Math.min(Math.floor(k),profile.length-2),u=k-i
    const p=profile[i-1]||profile[i],q=profile[i],r=profile[i+1],s=profile[i+2]||r
    row=q.map((v,j)=>v+.5*u*((r[j]-p[j])+u*(2*p[j]-5*v+4*r[j]-s[j]+u*(3*(v-r[j])+s[j]-p[j]))))
    previous=t
   }
   if(shape)return shape(row,a,t)
   const [x,y,z,w,d,b=1]=row
   return [x+cos(a)*w,y,z+sin(a)*d,b]
  },colour)
 }
 function oval(c,x,y,z,w,h,d,tilt=0,n=fine?12:8){
  rings(n,Math.ceil(n*.625),(t,a)=>{
   const r=sin(PI*t),v=h*cos(PI*t),u=d*sin(a)*r
   return [x+w*cos(a)*r,y+v*cos(tilt)-u*sin(tilt),z+u*cos(tilt)+v*sin(tilt)]
  },c)
 }
 function strand(c,r,...path){
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(x,y,z)))
  const steps=(path.length-1)*(fine?4:2)
  const {normals,binormals}=curve.computeFrenetFrames(steps,false)
  const centres=curve.getSpacedPoints(steps)
  rings(fine?7:5,steps,(t,a)=>{
   const j=Math.round(t*steps),w=typeof r==='function'?r(t):r
   const p=centres[j].clone().addScaledVector(normals[j],cos(a)*w).addScaledVector(binormals[j],sin(a)*w)
   return [p.x,p.y,p.z]
  },c)
 }
 function mesh(parent,material,x=0,y=0,z=0){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  g.setIndex(faces);g.computeVertexNormals()
  g.translate(-x,-y,-z)
  const m=new T.Mesh(g,material)
  m.position.set(x,y,z)
  m.castShadow=m.receiveShadow=true
  parent.add(m)
  return m
 }
 return {rings,loft,oval,strand,mesh}
}

// H1 and H3 are the same rider. The pink jacket belongs on the chestnut #9.
const party=[
 // coat, mane, halter, saddle pad, jacket, trousers, hat, height
 [0x83422b,0x201c21,0x327ad1,0x254589,0x644b40,0x292e38,0x714c45,1],
 [0xb06136,0x632f20,0x704333,0x383135,0xe8929a,0x70565a,0,.95],
 [0xb6723f,0x783d27,0x4a8785,0x813f33,0xff8615,0x312b31,0x416f98,.94],
 [0x493129,0x231e21,0x649cd7,0x942f34,0xfff8ee,0xffdf89,0xf7d293,1.04],
 [0x34282a,0x18171d,0xba4b40,0x7b4134,0x24395c,0x24283b,0,1.02],
 [0xaf5f32,0x8c4324,0x624238,0x224f98,0x9ed7ec,0x202d43,0,1.02],
 [0x44302b,0x231c21,0x2985ab,0x94383c,0xfff9eb,0xdfc493,0xebbf81,.97],
 [0x995738,0x3e2721,0x314c75,0x344e8b,0xc4c5c9,0x383943,0xbfbdaf,1]
]
const leather=0x432721,edge=0x2a1c1b,brass=0xdeac62,steel=0xd1d4d4,red=0xcd2632
const skin=0xe4a47a,ink=0x1b1a20,ivory=0xfff5dc

function horse(back,face,tail,index){
 const [coat,mane,web]=party[index],fine=index<2
 // Paired dorsal and ventral landmarks form a single surface from the poll
 // down the crest of the neck and over the scapula, ribs, flank and croup.
 back.loft(coat,[
  [1.77,-1.33,1.53,-1.36,.062,.73],[1.80,-1.23,1.46,-1.16,.133,.94],
  [1.773,-1.05,1.32,-.955,.16,1],[1.71,-.834,1.116,-.83,.206,.98],
  [1.646,-.616,.95,-.748,.278,1.1],[1.596,-.48,.878,-.533,.318,1.03],
  [1.516,-.255,.835,-.275,.337,.85],[1.48,.039,.844,.024,.342,.92],
  [1.505,.23,.906,.281,.309,1.01],[1.5,.446,.886,.447,.34,1.07],
  [1.449,.61,.843,.622,.336,1.11],[1.346,.748,.891,.739,.241,1.04],
  [1.22,.823,.998,.819,.139,.92],[1.13,.85,1.122,.85,.004,.86]
 ],fine?32:16,([top,z1,low,z2,w,b],a)=>{
  const v=sin(a),t=(v+1)/2
  return [w*cos(a)*(1-.08*v),lerp(low,top,t),lerp(z2,z1,t),b*(1+.29*v)]
 })
 // Swept dark crest and pointed locks, draping over the camera-facing side.
 back.strand(mane,t=>.012+.048*sin(t*PI),[0,1.602,-.493],[0,1.692,-.81],[0,1.79,-1.126],[0,1.795,-1.313])
 const locks=fine?17:9
 for(let j=0;j<locks;j++){
  const t=j/(locks-1),z=-.564-.72*t,y=1.634+.18*t+.022*sin(PI*t)
  const length=.098+.16*sin(PI*t)+.046*sin(j*3.9),w=fine?.059:.085
  const width=.211-.068*t
  back.loft(mane,[
   [.015,y-.012,z,.016,w*.25,.74],[-.036,y+.022,z+.023,.057,w,1.34],
   [-.105,y-.021,z+.037,.059,w,.96],[-width*.9,y-length*.69,z+.059,.043,w*.75,.84],
   [-width,y-length,z+.077+.032*sin(j*1.8),.002,.004,.64]
  ],fine?9:6,null,2)
 }
 // Horse's face from poll to chin. Sections run across the sloping bridge.
 face.loft(t=>t>.70?0x593c31:coat,[
  [1.802,-1.276,1.753,-1.205,.053,.84],[1.8,-1.357,1.586,-1.118,.14,.96],
  [1.707,-1.416,1.405,-1.163,.157,1.09],[1.583,-1.463,1.348,-1.255,.127,1.14],
  [1.442,-1.514,1.269,-1.323,.106,1.16],[1.337,-1.552,1.177,-1.369,.113,1.06],
  [1.236,-1.567,1.14,-1.441,.095,.76],[1.154,-1.528,1.146,-1.51,.01,.59]
 ],fine?24:12,([y1,z1,y2,z2,w,b],a)=>{
  const t=(1-sin(a))/2
  return [w*cos(a),lerp(y2,y1,t),lerp(z2,z1,t),b*(.8+t*.39)]
 })
 for(const s of [-1,1]){
  const x=s*.084
  face.loft(coat,[
   [x*1.51,1.933,-1.338,.003,.003,.6],[x*1.42,1.889,-1.315,.036,.031,.8],
   [x*1.18,1.813,-1.293,.046,.051,.84],[x,1.737,-1.266,.032,.038,.75]
  ],fine?12:8)
  face.oval(mane,x*1.31,1.863,-1.345,.024,.065,.015,-.33)
  face.oval(0x42271e,s*.137,1.626,-1.367,.024,.035,.046,.19)
  face.oval(0x120f12,s*.149,1.625,-1.377,.021,.024,.033,.19)
  face.oval(0x241b1c,s*.092,1.248,-1.515,.019,.034,.024,-.33)
  if(fine){
   face.oval(ivory,s*.167,1.632,-1.387,.004,.006,.006)
   face.strand(edge,.004,[s*.106,1.197,-1.432],[s*.087,1.186,-1.506],[s*.013,1.183,-1.556])
  }
  // The throatlash, cheekpiece and bit sit clear of the eyes and nostrils.
  face.strand(web,.016,[s*.074,1.793,-1.222],[s*.157,1.64,-1.262],[s*.143,1.478,-1.33],[s*.12,1.283,-1.367])
  face.strand(web,.014,[s*.153,1.592,-1.286],[s*.162,1.493,-1.212],[s*.091,1.424,-1.161],[0,1.448,-1.158])
  face.strand(web,.017,[s*.118,1.325,-1.353],[s*.119,1.34,-1.448],[s*.077,1.371,-1.506],[0,1.382,-1.541])
  face.strand(web,.014,[s*.159,1.695,-1.252],[s*.12,1.731,-1.346],[0,1.749,-1.4])
  if(fine){
   face.oval(brass,s*.17,1.586,-1.284,.007,.015,.016)
   face.strand(steel,.007,...Array.from({length:11},(_,i)=>[s*.123,1.292+.031*sin(i*PI/5),-1.37+.031*cos(i*PI/5)]))
  }
 }
 face.strand(mane,t=>.053*(1-t)+.004,[0,1.795,-1.276],[0,1.81,-1.345],[-.052,1.742,-1.39],[-.067,1.684,-1.423])
 if(index===3||index===5||index===7)face.strand(ivory,t=>.039-.027*t,[0,1.711,-1.408],[0,1.6,-1.46],[.012,1.471,-1.501],[0,1.376,-1.536])
 // Tail: smooth central volume with loose tapered locks, pivoted at the dock.
 tail.loft(mane,[
  [0,1.321,.706,.032,.039],[0,1.285,.825,.089,.078],[0,1.155,.955,.112,.088],
  [0,.93,1.033,.112,.099],[.027,.63,1.081,.119,.102],[.004,.315,1.167,.101,.082],
  [-.018,.168,1.244,.017,.012]
 ])
 for(let j=0;j<(fine?8:4);j++){
  const dx=sin(j*2.4)*.104,dz=cos(j*2.4)*.09
  tail.strand(j%3===0?0x211b1c:mane,t=>.002+.038*(1-t**4),
   [0,1.269,.788],[dx,1.093,.945+dz],[dx+.04,.632,1.076+dz],[dx-.008,.374,1.152+dz],[dx*.67,.153+.048*sin(j),1.225+dz*.73])
 }
}

function tack(back,index){
 const [, ,web,cloth]=party[index],fine=index<2
 // Rolled blanket with a square hem around the barrel, a raised seat and cantle.
 back.loft(cloth,[
  [0,1.582,-.076,.122,.398,.84],[0,1.515,-.075,.263,.432,1.17],
  [0,1.342,-.078,.356,.441,1.06],[0,1.178,-.079,.379,.421,1],
  [0,1.112,-.094,.377,.354,.87],[0,1.102,-.096,.339,.339,.7]
 ],fine?36:20,([x,y,z,w,d,b],a)=>{
  const round=u=>Math.sign(u)*Math.abs(u)**.38
  return [x+w*round(cos(a)),y,z+d*round(sin(a)),b]
 })
 back.loft(leather,[
  [0,1.625,-.063,.145,.279,1.15],[0,1.584,-.073,.243,.348,1.12],
  [0,1.46,-.092,.307,.36,.95],[0,1.36,-.141,.356,.312,.8],
  [0,1.326,-.15,.33,.262,.86]
 ])
 back.oval(edge,0,1.597,.161,.243,.072,.105,-.36)
 for(const s of [-1,1]){
  back.strand(edge,.022,[s*.174,1.117,.242],[s*.334,1.112,.221],[s*.371,1.115,.09],[s*.375,1.117,-.248],[s*.315,1.115,-.438])
  back.strand(leather,.029,[s*.337,1.38,-.368],[s*.351,1.134,-.274],[s*.287,.958,-.224],[s*.17,.854,-.216],[0,.824,-.216])
  back.strand(0xb59365,.022,[s*.352,1.383,-.365],[s*.373,1.135,-.272],[s*.304,.94,-.226],[s*.17,.846,-.222],[0,.819,-.222])
  back.strand(edge,.018,[s*.216,1.48,-.41],[s*.282,1.372,-.603],[s*.242,1.273,-.741],[s*.136,1.168,-.793],[0,1.128,-.827])
  if(fine){
   back.strand(0xb69064,.009,[s*.338,1.281,.264],[s*.356,1.151,.229],[s*.377,1.14,.087],[s*.386,1.141,-.214],[s*.337,1.147,-.406])
   back.strand(leather,.014,[s*.318,1.401,.073],[s*.293,1.393,.379],[s*.277,1.359,.564],[s*.184,1.297,.753],[0,1.27,.81])
   back.strand(0xc34243,.019,[s*.127,1.641,.186],[s*.254,1.535,.13],[s*.33,1.391,-.089])
   for(let i=0;i<10;i++){
    const t=i/9,u=1-t
    const x=.154+.184*t-.04*t*t,y=1.641-.173*t,z=.201-.163*t
    back.strand(i%2?web:red,.009,[s*x,y,z],[s*(x+.031),y-.085,z+.026*u])
   }
   // Enamel number plates. Vector numerals stay sharp at grazing angles.
   const badge=index?0xb5233e:0x255ea8
   back.oval(badge,s*.379,1.237,.136,.019,.11,.11,0,20)
   const loop=(x,y,z,r,count=17)=>Array.from({length:count},(_,i)=>{
    const a=2*PI*i/(count-1)
    return [s*x,y+r*sin(a),z+r*cos(a)]
   })
   back.strand(ivory,.007,...loop(.391,1.237,.136,.1))
   back.strand(ivory,.011,...loop(.398,1.264,.136,.031,10))
   if(index)back.strand(ivory,.011,[s*.398,1.269,.136-s*.031],[s*.398,1.212,.136-s*.026],[s*.398,1.176,.136+s*.017])
   else back.strand(ivory,.011,...loop(.398,1.202,.136,.034,10))
  }
 }
 back.strand(index?leather:red,.021,[-.169,1.575,-.298],[-.146,1.776,-.306],[0,1.82,-.311],[.146,1.776,-.306],[.169,1.575,-.298])
}

function person(back,torso,head,index){
 const [,,,,coat,pants,hat]=party[index],fine=index<2
 const hair=index===1?0x5a2f31:0x271f21
 const sleeve=index===1?0xf6f1ec:coat
 const shoe=index===1?0xffe5aa:index===4?ink:0xd6c8b5
 const sideBag=index===3||index===5||index===6
 // The thighs remain seated as the upper body rocks around the hips.
 back.oval(pants,0,1.664,-.012,.211,.139,.195)
 for(const s of [-1,1]){
  const leg=[
   [s*.115,1.746,-.022,.058,.071,.8],[s*.172,1.68,-.068,.119,.166,.96],
   [s*.27,1.585,-.159,.126,.179,1.08],[s*.36,1.46,-.278,.105,.132,.99],
   [s*.406,1.373,-.33,.085,.111,1.13],[s*.41,1.287,-.298,.074,.092,.85],
   [s*.42,1.218,-.269,.081,.092,1.03],[s*.422,1.052,-.236,.061,.065,.91],
   [s*.424,1.003,-.228,.071,.074,1],[s*.424,.986,-.227,.052,.06,.7]
  ]
  back.loft(t=>index===3&&t>.4?skin:pants,leg,fine?14:8)
  back.oval(ink,s*.423,.969,-.24,.058,.072,.06)
  back.loft(shoe,[
   [s*.427,.984,-.235,.056,.067,.83],[s*.43,.928,-.269,.077,.11,.99],
   [s*.434,.904,-.313,.08,.156,1.14],[s*.434,.871,-.315,.08,.157,.9]
  ],fine?14:8)
  back.oval(ivory,s*.432,.868,-.312,.082,.028,.163)
  // Deep metal stirrups with a cross strap and a closed foot plate.
  back.strand(leather,.018,[s*.318,1.442,-.097],[s*.391,1.148,-.224],[s*.451,1.012,-.308])
  back.strand(steel,.011,[s*.355,.848,-.333],[s*.36,.931,-.333],[s*.437,1.009,-.333],[s*.515,.931,-.333],[s*.519,.848,-.333],[s*.355,.848,-.333])
  if(fine){
   back.strand(steel,.007,[s*.442,1.011,-.33],[s*.507,.967,-.372],[s*.511,.857,-.391],[s*.353,.857,-.391])
   back.strand(0x448c87,.011,[s*.499,.901,-.211],[s*.509,.917,-.263],[s*.513,.89,-.335])
  }
 }
 torso.loft(coat,[
  [0,2.248,-.077,.089,.083,1.16],[0,2.201,-.066,.218,.124,1.19],
  [0,2.104,-.065,.222,.149,1.04],[0,1.952,-.044,.196,.144,.94],
  [0,1.812,-.021,.193,.153,.92],[0,1.755,-.013,.208,.157,1],
  [0,1.718,-.01,.175,.133,.74],[0,1.711,-.01,.136,.122,.62]
 ])
 torso.oval(skin,0,2.257,-.086,.087,.117,.091)
 torso.oval(index===1?coat:ink,0,2.22,-.084,.116,.054,.113)
 torso.strand(coat,.035,[-.131,2.221,-.111],[-.105,2.237,-.002],[0,2.245,.025],[.105,2.237,-.002],[.131,2.221,-.111])
 for(const s of [-1,1]){
  const rests=(index===0&&s===1)||(index===1&&s===-1)||(index===4&&s===-1)
  const arm=[
   [s*.166,2.201,-.058,.026,.046,1.2],[s*.201,2.141,-.051,.088,.098,1.12],
   [s*.231,2.022,-.041,.085,.091,1],[s*.252,1.926,-.027,.079,.083,.89],
   [s*.255,1.882,-.034,.087,.086,1.08]
  ]
  if(rests){
   torso.loft(sleeve,[...arm,[s*.263,1.771,-.003,.076,.074,1],[s*.264,1.674,.015,.064,.063,.88],[s*.264,1.647,.018,.05,.047,.7]],fine?14:8)
   torso.oval(skin,s*.264,1.602,.017,.047,.075,.052)
  }else{
   torso.loft(sleeve,[...arm,[s*.236,1.842,-.103,.078,.127,1],[s*.22,1.788,-.14,.068,.109,.91],[s*.216,1.757,-.125,.038,.064,.71]],fine?14:8)
   torso.strand(sleeve,t=>.074-.018*t,[s*.236,1.833,-.116],[s*.21,1.826,-.21],[s*.18,1.817,-.272])
   torso.oval(skin,s*.139,1.801,-.312,.056,.055,.066,-.16)
   if(fine)torso.oval(skin,s*.105,1.826,-.338,.04,.028,.029)
  }
  // Lapels and jacket front. The pale over-shirt is open on the pink rider.
  if(index===0||index===1||index===6){
   const facing=index===0?0x816150:sleeve
   torso.strand(facing,t=>.008+.035*(1-t*t),[s*.066,2.222,.009],[s*.129,2.21,-.1],[s*.088,2.138,-.197],[s*.031,2,-.195])
   torso.strand(index===0?leather:sleeve,index===0?.009:.024,[s*.083,2.15,-.191],[s*.029,1.988,-.194],[s*.026,1.758,-.17])
  }
 }
 if(sideBag){
  torso.strand(ink,.021,[.19,1.828,.045],[.113,1.928,.087],[-.132,2.185,.036],[-.15,2.217,-.086],[.119,1.903,-.182])
  torso.oval(ink,.135,1.859,-.118,.115,.084,.107)
 }
 // Small carved features with a jawline, hair, nose, ears and eyewear.
 head.loft(skin,[
  [0,2.52,-.1,.044,.046,1],[0,2.486,-.104,.104,.114,1],
  [0,2.399,-.111,.12,.123,1.09],[0,2.32,-.12,.103,.105,.98],
  [0,2.278,-.133,.074,.082,.93],[0,2.26,-.138,.044,.05,.89],[0,2.262,-.135,.004,.004,.86]
 ],fine?20:10)
 head.oval(hair,0,2.458,-.09,.13,.119,.132)
 head.oval(hair,0,2.401,-.037,.117,.105,.082)
 head.oval(skin,0,2.359,-.226,.022,.032,.026,-.35)
 if(fine)head.strand(0x9a523f,.005,[-.036,2.319,-.22],[0,2.313,-.228],[.036,2.319,-.22])
 for(const s of [-1,1]){
  head.oval(skin,s*.111,2.367,-.083,.023,.037,.023)
  if(index===0||index===2||index===4){
   head.oval(ink,s*.056,2.404,-.219,.066,.05,.026)
   head.oval(index===0?0x667889:0x334050,s*.056,2.401,-.23,.06,.041,.02)
   if(fine)head.strand(0xf1ddbb,.006,[s*.02,2.412,-.247],[s*.069,2.417,-.249],[s*.091,2.422,-.244])
   head.strand(ink,.009,[s*.104,2.416,-.218],[s*.119,2.422,-.173],[s*.122,2.401,-.075])
  }else head.oval(ink,s*.048,2.4,-.226,.01,.013,.007)
 }
 if(index===1||index===2||index===6){
  head.loft(hair,[
   [0,2.528,-.081,.091,.076],[0,2.43,-.02,.134,.081],[0,2.307,.005,.134,.077],
   [0,2.186,.082,.131,.078],[0,2.05,.129,.101,.052],[0,1.983,.152,.014,.008]
  ],fine?15:9)
  for(const s of [-1,1])head.strand(hair,t=>.009+.027*(1-t),[s*.074,2.508,-.137],[s*.122,2.405,-.129],[s*.123,2.239,-.115],[s*.15,2.117,-.144])
 }
 if(hat){
  // Broad, undulating sun-hat brim with a turned edge and a darker ribbon.
  const brim=index===2?.176:index===7?.215:.251
  head.rings(fine?40:20,6,(t,a)=>{
   const r=[.114,brim*.81,brim*.98,brim,brim*.98,brim*.81,.11][Math.round(t*6)]
   const ripple=.027*cos(2*a+.6)+.014*sin(3*a)-.02
   const y=2.48+ripple*(r/brim)**3+.009*cos(t*PI)
   return [r*cos(a),y,-.105+1.055*r*sin(a),t<.5?1.08:.68]
  },hat)
  head.loft(hat,[
   [0,2.602,-.092,0,0,1.09],[0,2.598,-.091,.074,.081,1.08],[0,2.587,-.101,.12,.119,1.12],
   [0,2.548,-.102,.136,.145,.96],[0,2.478,-.103,.141,.147,1.02]
  ],fine?22:12)
  head.loft(index===0?leather:0xb87b50,[[0,2.528,-.102,.141,.148],[0,2.497,-.103,.145,.15]],fine?22:12)
 }
}

// One soft contact patch and four hoof prints, fading as each hoof lifts.
function contact(base){
 const n=14,xy=[],rgba=[],faces=[]
 for(let j=0;j<5;j++)for(let i=0;i<n;i++){
  const a=i*2*PI/n,k=(j*n+i)*2,next=(j*n+(i+1)%n)*2
  xy.push(.24*cos(a),.24*sin(a),cos(a),sin(a))
  rgba.push(1,1,1,0,1,1,1,0)
  faces.push(k,next,k+1,k+1,next,next+1)
  if(i>0&&i<n-1)faces.push(j*n*2,next,k)
 }
 const geo=new T.BufferGeometry()
 const pos=new T.Float32BufferAttribute(new Float32Array(xy.length*1.5),3)
 const colour=new T.Float32BufferAttribute(rgba,4)
 geo.setAttribute('position',pos);geo.setAttribute('color',colour);geo.setIndex(faces)
 geo.boundingSphere=new T.Sphere(V(),1.6)
 base.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:0x24150e,vertexColors:true,transparent:true,depthWrite:false})))
 return (j,terrain,x,z,opacity)=>{
  for(let i=j*n*2;i<(j+1)*n*2;i++){
   const a=x+xy[2*i]*(j?.134:.53),b=z+xy[2*i+1]*(j?.163:1.04)
   pos.setXYZ(i,a,terrain(a,b)+.017,b)
   colour.setW(i,i%2?0:opacity)
  }
  pos.needsUpdate=colour.needsUpdate=true
 }
}

// Each limb is one deforming surface. Blend through the shoulder/stifle,
// carpus/hock and fetlock instead of hinging rigid tubes at the joints.
function legs(base,material,index,pace){
 const fine=index<2,n=fine?16:8,limbs=carving(fine)
 const coat=party[index][0],dark=index===1||index===2?0x66331f:0x32211f
 const gait=[],shade=contact(base)
 let cursor=0
 for(const fore of [true,false])for(const s of [-1,1]){
  const sock=(index===1||index===5)&&s<0&&!fore||index===6&&fore
  const shape=fore?[
   [1.446,-.501,.064,.083,.97],[1.356,-.562,.144,.165,1.13],[1.226,-.59,.158,.206,1.17],
   [1.114,-.593,.153,.193,1.08],[1.012,-.57,.131,.16,.93],[.926,-.53,.112,.128,.86],
   [.813,-.551,.091,.105,.97],[.71,-.572,.066,.085,.87],[.604,-.594,.05,.066,.86],
   [.546,-.605,.053,.076,.84],[.497,-.598,.052,.068,.72],[.413,-.596,.04,.053,.84]
  ]:[
   [1.418,.454,.076,.103,1.2],[1.346,.515,.164,.177,1.23],[1.235,.55,.202,.216,1.2],
   [1.092,.558,.202,.238,1.07],[.966,.542,.185,.245,.95],[.866,.534,.149,.222,.92],
   [.773,.569,.111,.168,.97],[.676,.635,.083,.126,.91],[.617,.681,.072,.097,.86],
   [.551,.729,.058,.078,.9],[.488,.721,.048,.064,.76],[.415,.713,.043,.055,.84]
  ]
  const anchor=fore?-.61:.655
  shape.push([.281,anchor+.042,.039,.049,.94],[.219,anchor+.046,.05,.063,.89],
   [.179,anchor+.046,.055,.065,.84],[.126,anchor+.024,.045,.055,.96],
   [.095,anchor+.011,.054,.063,.94],[.08,anchor+.006,.064,.075,1.17],
   [.022,anchor-.009,.073,.095,.93],[.002,anchor-.011,.073,.096,.64],
   [.001,anchor-.011,.001,.001,.6])
  const start=cursor
  limbs.rings(n,shape.length-1,(t,a)=>{
   const [y,z,w,d,b]=shape[Math.round(t*(shape.length-1))]
   return [w*cos(a),y,z+d*sin(a),b]
  },t=>t>=.85?0x433835:t>.59&&sock?0xe7d5b9:t>=.46?dark:coat)
  cursor+=n*shape.length
  const offset=fore?.25:0,pad=gait.length+1
  const centres=shape.map(()=>V())
  gait.push((pos,phase,terrain,lift,pitch)=>{
   const u=(phase+offset+(s>0?.5:0))%1,stance=.635,t=Math.max(0,(u-stance)/(1-stance))
   const swing=sin(t*PI),stride=pace*stance
   const reach=stride*(t?.5*cos(t*PI):u/stance-.5)
   const x=s*.177,z=anchor+reach
   const height=terrain(x,z)+.008
   const foot=height+swing*(fore?.174:.139),roll=swing*(.48+.54*cos(PI*t))
   shade(pad,terrain,x,z,.48*(1-swing)**2)
   for(let i=0;i<shape.length;i++){
    const [y0,z0]=shape[i],upper=smoothstep(y0,.49,1.29)
    const footWeight=1-smoothstep(y0,.128,.614)
    const along=clamp((1.27-y0)/1.124,0,1)
    const knee=(1-upper)*(1-footWeight)
    const shoulder=lift-z0*pitch
    const bend=swing*(fore?-.161:-.064)
    const tuck=swing*(fore?.062:.042)*sin(2*PI*t)
    const dz=along*reach+knee*bend+footWeight*tuck
    const dy=lerp(shoulder,height+.069*swing,knee)+footWeight*(foot-shoulder)
    centres[i].set(x-s*.029*upper,y0+dy,z0+dz)
   }
   // Orient the small rings along the cannon and pastern, so a bent knee
   // keeps its cross-section. The sole stays flat through the stance phase.
   for(let i=0;i<shape.length;i++){
    const c=centres[i],p=centres[i-1]||c,q=centres[i+1]||c
    const slope=i<5?0:Math.atan2(q.z-p.z,p.y-q.y)
    const angle=lerp(slope*.8,roll,smoothstep(i,12,16))
    const u=sin(angle),v=cos(angle)
    for(let k=0;k<n;k++){
     const j=(start+i*n+k)*3
     const dz=rest[j+2]-shape[i][1]
     pos[j]=rest[j]+c.x
     pos[j+1]=c.y+u*dz
     pos[j+2]=c.z+v*dz
    }
   }
  })
 }
 // Blend the ends of the slack reins between the moving bit and fixed pommel.
 const bit=V(),p=V()
 for(const s of [-1,1])limbs.strand(party[index][2],.012,[s*.12,1.295,-1.37],[s*.208,1.358,-1.009],[s*.232,1.506,-.653],[s*.131,1.783,-.313])
 const m=limbs.mesh(base,material)
 const position=m.geometry.attributes.position,rest=position.array.slice()
 position.setUsage(T.DynamicDrawUsage)
 m.geometry.boundingSphere=new T.Sphere(V(0,.74,0),1.65)
 return (phase,terrain,body,muzzle)=>{
  const theta=phase*2*PI
  const front=terrain(0,-.6),rear=terrain(0,.65)
  const pitch=clamp((front-rear)/1.25,-.22,.22)+.009*sin(2*theta)
  const lift=(front+rear)*.5+.017*sin(2*theta+.42)
  body.position.y=lift
  body.rotation.x=pitch
  body.position.z=-1.22*sin(pitch)
  shade(0,terrain,0,0,.24)
  for(const step of gait)step(position.array,phase,terrain,lift,pitch)
  for(let j=3*cursor;j<rest.length;j+=3){
   p.fromArray(rest,j)
   bit.copy(p).sub(muzzle.position).applyQuaternion(muzzle.quaternion).add(muzzle.position)
   p.lerp(bit,1-smoothstep(p.z,-1.37,-.313)).applyQuaternion(body.quaternion).add(body.position).toArray(position.array,j)
  }
  position.needsUpdate=true
  m.geometry.computeVertexNormals()
 }
}

// Local -Z points down the trail. Pivots stay at the hips, poll and dock.
export function mount(index){
 const fine=index<2,base=new T.Group(),body=new T.Group()
 base.add(body)
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.7})
 const [back,face,tail,torso,head]=Array.from({length:5},()=>carving(fine))
 horse(back,face,tail,index)
 tack(back,index)
 person(back,torso,head,index)
 back.mesh(body,material)
 const muzzle=face.mesh(body,material,0,1.61,-1.208)
 const plume=tail.mesh(body,material,0,1.29,.777)
 const rider=torso.mesh(body,material,0,1.664,-.024)
 const look=head.mesh(rider,material,0,2.248,-.084)
 look.position.sub(rider.position)
 rider.scale.y=party[index][7]
 const pace=1.18+.137*sin(3.71*index+.92),step=legs(base,material,index,pace)
 function walk(distance,terrain){
  const phase=distance/pace,theta=phase*2*PI
  muzzle.rotation.x=.054*sin(2*theta-1.1)+.041*sin(index*1.67)
  muzzle.rotation.y=.042*sin(theta-.43)
  step(phase,terrain,body,muzzle)
  rider.rotation.x=-.4*body.rotation.x+.021*sin(2*theta+.93)
  rider.rotation.z=.024*sin(theta+.43)
  look.rotation.y=[.64,.3,-.15,.11,-.23,.18,.22,-.1][index]+.094*sin(theta*.39)
  look.rotation.x=.036*sin(theta+.29)
  plume.rotation.z=.12*sin(theta+.45)+.085*sin(theta*.54)
  plume.rotation.x=-.026+.04*cos(theta)
 }
 walk(0,()=>0)
 return {base,walk}
}
