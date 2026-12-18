import * as T from './three.js'

const {abs, max, min, sqrt} = Math
const {lerp, smoothstep} = T.MathUtils

// Separate spurs, with gaps to the far range between them. Each row gives
// centre x/z, extent across/along the valley, relief and tilt in plan view.
const spurs = [
  [ 30, -56, 18, 24, 13,  .21],
  [-36, -59, 19, 20,  9, -.29],
  [-15, -94, 19, 29, 20,  .19],
  [-24, -81, 14, 19, 14, -.32],
  [ 41,-113, 28, 35, 27,  .17],
  [ 29,-129, 17, 15, 14,  .33],
  [-37,-134, 23, 24, 14, -.36],
  [ 61,-161, 41, 25, 21, -.52],
  [-54,-185, 37, 31, 25,  .47]
]

function aridity(x, z, noise) {
  return smoothstep(-z + .08*x + 17*(noise(x*.019, z*.017)-.5), 10, 53)
}

export function passHeight(x, z, road, level, noise) {
  const floor = level(z), d = abs(x-road(z))
  if (d < 5.3) return floor
  const dry = aridity(x,z,noise)
  const swell = noise(x*.015 + 3, z*.018)
  const roll = noise(x*.038 + .011*z, z*.034 - .009*x)
  const grit = noise(x*.19, z*.21) - .5
  const groove = abs(noise(x*.049 - .067*z, z*.026 + .043*x)-.46)

  // Leave a broad grass basin below the snowline. The right bank rises
  // earlier, leaving the left half of the opening shot clear to the peaks.
  const bank = max(0, abs(x) - (x > 0 ? 21 : 33) - 19*swell)
  const incline = x > 0 ? .32 : .115
  const folds = bank * incline * (.32 + .95*swell + .48*roll - .43*groove)
  const saddle = max(0,1-((x+21+.45*z)/64)**2-((z-17+7*roll)/25)**2)
  const pasture = folds + (roll-.39)*2.9 + (swell-.47)*2 + .16*grit
    + saddle*saddle*(4.7+2*roll)*smoothstep(d,6,19)
  let rock = 0
  if (dry > 0) {
    // Narrow transverse gullies interrupt the crest and broaden at the toe.
    const gully = abs(noise(.088*x + .051*z, .137*z - .029*x) - .5)
    const cut = .31*(roll-.5) - .42*groove - .33*(gully-.24) + .065*grit
    for (const [cx, cz, width, length, height, skew] of spurs) {
      const v = (z-cz)/length
      if (abs(v) > 1.7) continue
      const u = (x-cx - skew*(z-cz))/width
      if (abs(u) > 1.7) continue
      const crease = abs(.81*u+.55*v)
      const r = .66*sqrt(u*u + v*v)+.34*max(abs(u),abs(v),crease) - cut
      const talus = 1-smoothstep(r,.32,1.63)
      const spine = abs(.7*u - .38*v + .4*roll - .29)
      const bluff = 1-smoothstep(r,.29+.23*v,1.05)
      rock = max(rock, height*(.28*talus + .72*bluff*(1-.49*spine)))
    }
    rock *= 1.08 + .26*roll + .085*grit - .44*groove - .35*gully
    rock += bank*(.065 + .18*swell + .14*roll - .15*groove)
      + .54*grit + 1.7*(roll-.41) + .83*groove
  }
  const shoulder = smoothstep(d,5.3,10.5)
  return floor + shoulder*lerp(pasture,rock,dry)
}

const green = new T.Color(0x466547), gold = new T.Color(0xb3be69)
const shale = new T.Color(0x565963), gravel = new T.Color(0xafa083)
const rust = new T.Color(0xb35a3b), ochre = new T.Color(0xefa76f)
const sand = new T.Color(0xe6c495), clay = new T.Color(0xb88a66)

export function passTint(x, y, z, noise, road) {
  const dry = aridity(x,z,noise), d = abs(x-road(z))
  const patch = noise(x*.061,z*.052), grain = noise(x*.46,z*.39)
  const clouds = noise(x*.021+12, z*.026)
  const pasture = green.clone().lerp(gold, smoothstep(.68*patch+.32*grain,.16,.91))
  pasture.lerp(shale, smoothstep(y + 8*patch,10,24))
  pasture.multiplyScalar(.62 + .64*clouds)
  if (dry > 0) {
    const bedding = noise(x*.042 + z*.056, y*.093 + x*.044 - z*.032 + .33*patch)
    const stone = rust.clone().lerp(ochre, smoothstep(bedding,.17,.92))
    const patina = .55*clouds + .27*patch + .18*grain
    stone.lerp(sand, .57*smoothstep(patina,.43,.9) + .4*smoothstep(-z,100,188))
    stone.lerp(clay, .83*(1-smoothstep(y+.63*grain,1.35,4.3)))
    const seam = Math.sin(3.4*y + .51*x - .24*z + 2.3*patch)
    stone.multiplyScalar(1-.23*smoothstep(seam,.47,1)*smoothstep(y,2,8))
    pasture.lerp(stone,dry)
  }
  return pasture.lerp(gravel, 1-smoothstep(d,4.1,6.2+2*patch))
    .multiplyScalar(.83 + .27*grain + .12*patch)
}

// Reuse the repeating, mipmapped gravel as a noise field at several scales.
// Project into the slope as well as across the ground to avoid stretching
// the grain up steep faces. Erosion changes the lit normal and the albedo.
const erosion = `
 float passField(vec2 p) {
   return clamp((texture2D(map,p/256.).r-.886)*8.5,-1.,1.);
 }
`
const rockSurface = `
 vec3 p = passPoint;
 float dry = smoothstep(10.,53.,-p.z+.08*p.x);
 float cliff = 1.-smoothstep(.58,.97,abs(normalize(passSlope).y));
 float exposed = max(cliff,dry*smoothstep(1.3,5.8,p.y));
 vec2 q = vec2(p.z-.34*p.x+.16*p.y, p.y+.42*p.x+.09*p.z);
 float slab = passField(q*vec2(.27,.13));
 float wash = passField(vec2(.88*p.z+.56*p.x-.34*p.y,p.y*.27-.48*p.x)+slab*.61);
 float ribs = passField(vec2(.39*p.x+1.89*p.z-.21*p.y,.36*p.y+.12*p.x)+wash*.24);
 q += vec2(.54*slab+.14*wash,.23*wash);
 float joint = passField(q*vec2(1.63,.83));
 float fissure = 1.-smoothstep(.012,.068,abs(joint+.17*wash+.14*ribs));
 float chip = passField(q*vec2(5.3,4.1)+.33*wash);
 float grit = passField((p.xz+vec2(-.43,.56)*p.y)*17.);
 float cracks = fissure*smoothstep(-.33,.48,chip+.68*slab);
 float mass = .45-abs(slab+.24*wash);
 float fluting = .41-abs(.76*ribs-.41*joint);
 float detail = .31*mass+.11*wash+.10*fluting+.055*joint+.017*chip-.013*cracks+.003*grit;
 vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
 vec3 rx = cross(sy,normal), ry = cross(normal,sx);
 float det = dot(sx,rx);
 vec3 grad = (dFdx(detail)*rx + dFdy(detail)*ry)*sign(det)/max(abs(det),.0000001);
 normal = normalize(normal-(.09+.78*exposed)*grad);
 diffuseColor.rgb *= 1.+.083*grit+.07*chip
    + exposed*(.31*mass+.22*wash+.15*joint+.21*fluting-.29*cracks);
 diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.12,.125,.132),cliff*(1.-dry)*.49);
 float veil = dry*smoothstep(51.,163.,length(p-cameraPosition));
 diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.21,.30,.32),veil*.79);
`

export function dressPass(meadow, {batch, ground, road, noise}) {
  meadow.material.onBeforeCompile = shader => {
    const varyings = 'varying vec3 passPoint, passSlope;\n'
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npassPoint=position; passSlope=normal;')
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + erosion)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + rockSurface)
  }
  let seed = 7341
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const scree = [], blocks = []
  // Scattered groups of angular fragments at the foot of each cut.
  for (let i = 0; i < 315; i++) {
    const z0 = 115 - 270*rand(), side = rand() > .5 ? 1 : -1
    const d0 = 5 + 23*rand()**2
    const dry = aridity(road(z0)+side*d0,z0,noise)
    const size = .19 + .46*rand() + .54*dry
    for (let j = 0; j < 9; j++) {
      const z = z0 + 8*(rand()-.5), d = max(4.4,d0+5*(rand()-.5))
      const x = road(z)+side*d
      const w = min(.46*(d-4.05), .048 + size*rand()**4)
      const col = shale.clone().lerp(gravel,rand()).lerp(rand()>.38 ? clay : ochre, dry*.77)
      const pile = w>.28 ? blocks : scree
      if (abs(ground(x+.6,z)-ground(x-.6,z)) > 1.1 || abs(ground(x,z+.6)-ground(x,z-.6)) > 1.1) continue
      pile.push([x,ground(x,z)-w*.08,z,w,w*(.42+.49*rand()),w*(.56+.81*rand()),
        rand()*Math.PI*2,col.multiplyScalar(.58+.7*rand())])
    }
  }
  batch(new T.IcosahedronGeometry(1),scree,false)
  const g = new T.DodecahedronGeometry(1)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    pos.setXYZ(i,x+.18*y,min(.58,y)+.17*z,z-.22*x*y)
  }
  g.computeVertexNormals()
  g.userData.family="Shingle"
  batch(g,blocks,true,new T.MeshStandardMaterial({roughness:.93,envMapIntensity:.52}))
}
