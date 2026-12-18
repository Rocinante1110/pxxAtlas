import {belt} from './kalajun.js'
import * as T from './three.js'

const {abs, sin, cos, PI, floor, min, max} = Math
const {smoothstep, lerp} = T.MathUtils

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Paint small sprays once, with dark needles underneath the fresh growth.
// The same cutout controls both the visible foliage and the sun's shadow map.
function needles() {
  const rand = random(703), size = 256
  const pixels = new Uint8Array(size * size * 8)
  const neutral = [166, 193, 188, 0]
  for (let i = 0; i < pixels.length; i += 4) pixels.set(neutral, i)
  let row = 0

  function stroke(x, y, dx, dy, width, shade) {
    const steps = Math.ceil(Math.hypot(dx, dy) / max(1, .35*width))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, r = width * (1 - .79 * t)
      const cx = x + dx * t, cy = y + dy * t
      const light = min(1, shade + t * .16), red = 255 * light ** 1.4
      for (let b = max(0, floor(cy-r)); b <= min(255, cy+r); b++) {
        for (let a = max(0, floor(cx-r)); a <= min(255, cx+r); a++) {
          if ((a-cx)**2 + (b-cy)**2 > r*r) continue
          const p = ((row+b) * size + a) * 4
          pixels[p] = red
          pixels[p+1] = 255 * light
          pixels[p+2] = 177 * light + 43
          pixels[p+3] = 255
        }
      }
    }
  }

  function spray(x, y, dx, dy, width, count, light = 1) {
    stroke(x, y, dx, dy, width, .49*light)
    for (let i = 0; i < count; i++) {
      const t = i / count, side = i % 2 ? -1 : 1
      const bend = side * width * (1.3 + rand()) * (1 - t * .63) / Math.hypot(dx, dy)
      const reach = (.24 + .18 * rand()) * (1 - t * .69)
      stroke(x + dx*t, y + dy*t, dx*reach - dy*bend, dy*reach + dx*bend,
        width * (.24 + .27*rand()), light * (.51 + .24*rand() + t*.11))
    }
  }

  // Lower half of the atlas. A single bough with hanging sprays.
  stroke(0, 128, 255, 0, 8, .58)
  for (let i = 0; i < 23; i++) {
    const t = i / 23
    const breadth = (.58 + rand()*.42) * (1 - t**2)**.75
    spray(3 + 228*t, 128, 13 + 42*breadth, (i % 2 ? -1 : 1)*107*breadth, 7, 18)
  }
  // A small solid patch at the root for the bark UVs.
  stroke(0, 128, 25, 0, 20, 1)

  // Upper half. One side of the inner crown, also used on wooded ridges.
  row = size
  stroke(0, 0, 255, 0, 17, .56)
  for (let i = 0; i < 34; i++) {
    const t = i / 34
    const breadth = (1 - t**1.5)**.74 * (.49 + rand()*.51)
    spray(40 + 211*t, 0, -24*breadth + 8*rand(), 226*breadth, 8 - 6*t, 24, .64 + .62*rand())
  }
  // Match the long, narrow crown aspect so mip filtering keeps distinct boughs.
  const stride = size * 4
  for (let y = 0; y < 64; y++) {
    const out = (row + y)*stride, src = (row + y*4)*stride
    for (let i = 0; i < stride; i++) {
      const p = src + i
      pixels[out+i] = (pixels[p] + pixels[p+stride] + pixels[p+2*stride] + pixels[p+3*stride]) / 4
    }
  }
  pixels.fill(0, (row+64)*stride)
  const map = new T.DataTexture(pixels, size, size * 2)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 2
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

function spruce(detail) {
  const rand = random(142 + detail), pos = [], uv = [], colors = [], indices = []
  function vertex(x, y, z, u, v, color, crown = false) {
    pos.push(x, y, z)
    uv.push(u, (crown ? .5 : 0) + (v*(crown ? 63 : 255) + .5)/512)
    colors.push(color.r, color.g, color.b)
    return pos.length / 3 - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }

  const inner = new T.Color(0x254942), outer = new T.Color(0x9eb760)
  const sides = [4,5,7][detail]
  for (let j = 0; j < sides; j++) {
    const a = j * PI * 2 / sides
    // Fold the sprays around a dark central axis. No camera-facing planes.
    const start = pos.length / 3
    const width = [.129,.097,.083][detail] * (.86 + .28*rand())
    const base = .043*rand(), shoulder = .65 + .06*rand()
    for (const h of [0, shoulder]) {
      for (const r of [0, .53, 1]) {
        const angle = a + .36*sin(PI*r), radius = width*r
        const tint = inner.clone().lerp(outer, (.68*r + .27*h) * (detail ? .48 : 1))
        vertex(cos(angle)*radius, lerp(base,1,h), sin(angle)*radius, h, r, tint, true)
      }
    }
    // Keep the silhouette pointed even once the fine needles disappear in mipmaps.
    const tip = vertex(0, 1, 0, 1, 0, inner.clone().lerp(outer, .5), true)
    for (const p of [start, start+1]) {
      quad(p, p+1, p+4, p+3)
      indices.push(p+3, p+4, tip)
    }
    if (detail === 2) {
      const b = (j+1)*PI*2 / sides
      const bark = new T.Color(0x83634d).multiplyScalar(.59 + .58*rand())
      const start = pos.length / 3
      for (const [y, r, light] of [[0,.015,.5],[.17,.011,1],[1,.001,.42]]) {
        for (const angle of [a,b]) {
          vertex(cos(angle)*r, y, sin(angle)*r, .022, .5, bark.clone().multiplyScalar(light))
        }
      }
      for (const p of [start,start+2]) quad(p, p+2, p+3, p+1)
    }
  }

  // Schrenk's spruce has a narrow spire with heavy, drooping side shoots.
  // Each whorl is staggered, with a raised spine and two hanging flanks per bough.
  const rings = [3, 10, 17][detail], steps = detail === 2 ? 2 : 1
  for (let i = 0; i < rings; i++) {
    const phase = i * 2.4 + .7*rand()
    const count = [3,5,7][detail] - floor((i/rings)**2 * 3)
    for (let j = 0; j < count; j++) {
      const t = (i + rand())/rings
      const a = phase + (j + .37*rand()) * PI * 2 / count
      const y = .188 + .799*t
      const length = (.085 + .052*rand()) * (1 - .96*t**1.72)**.68
      const width = length * (detail === 2 ? .59 : .82)
      const slope = .21*t - .15 - .27*rand()
      const start = pos.length / 3, light = (.66 + .56*rand()) * (.7 + .45*t)
      for (let k = 0; k <= steps; k++) {
        const u = k / steps, reach = length * u
        const spine = y + reach*slope + .013*sin(PI*u) * (1-t)
        for (const edge of [-1,0,1]) {
          const offset = width*edge, drop = abs(offset) * (.62 + .55*rand())
          const tint = inner.clone().lerp(outer, .84*u + .13*t)
          tint.multiplyScalar(light * (edge ? .84 : 1.24))
          vertex(reach*cos(a) - offset*sin(a), spine-drop, reach*sin(a) + offset*cos(a),
            u, .5 + edge*.5, tint)
        }
      }
      for (let k = 0; k < steps; k++) {
        for (const p of [start + k*3, start + k*3+1]) quad(p, p+1, p+4, p+3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function plantConifers({batch, name, mobile, road, stream, ground, noise, coast, trail}) {
  const forest = name === 'forest'
  if (name === 'kalajun') {
    const rows=[],rnd=random(711)
    for(let i=0;i<(mobile?3550:6100);i++){
      const x=rnd()*420-210
      const z=belt(x)+(rnd()-.5)*21+(i%4===0?-64:0)
      const stand=noise(.021*x,.037*z)
      if(stand<.24||abs(x-2)<13&&z>-109)continue
      const h=2.1+stand*5+2*rnd()
      rows.push([x,ground(x,z)-.37,z,h*1.65,h,h*1.65,rnd()*PI*2,0x899c82])
    }
    batch(spruce(0),rows,false,new T.MeshLambertMaterial({
      vertexColors:true,side:T.DoubleSide,map:needles(),alphaTest:.4
    }))
    return
  }
  if (name === 'lake') {
    // Leave the open flower spit clear. Two low wooded points frame the
    // S-bend from the opposite bank as the reader follows the shore.
    const rows = [], rnd = random(789)
    for (const [centre,length] of [[-53,14],[-103,24],[-147,22]]) {
      for (let i=0; i<(mobile?38:70); i++){
        const z = centre + (rnd()-.5)*length
        const x = coast(z) + 1.6 + rnd()*9
        if(x>road(z)-5.6)continue
        const h = 1.1+4.5*rnd()**2
        const c = new T.Color(.62+rnd()*.38,.87+rnd()*.29,.86+rnd()*.24)
        rows.push([x,ground(x,z)-.25,z,h,h,h,rnd()*PI*2,c])
      }
    }
    const near=spruce(1);near.userData.family="Spruce"
    batch(near,rows,true,new T.MeshLambertMaterial({
      vertexColors:true, side:T.DoubleSide, map:needles(), alphaTest:.41
    }))
    return
  }
  if (!forest && name !== 'glacier') return
  const rand = random(forest ? 1516 : 3001)
  const groups = [new Map(), new Map(), new Map()]
  const occupied = new Set()
  const count = mobile ? 4550 : 8000
  for (let i = 0; i < count; i++) {
    const x = 276*rand() - 138, z = 384*rand() - 230
    const cell = floor(x/2.6) + 200*floor(z/2.6)
    if (occupied.has(cell)) continue
    const across = x - road(z), gap = abs(across)
    const moisture = noise(x*.023 + 8, z*.026)
    const stand = .67*noise(x*.061 + 42, z*.057) + .33*moisture
    let chance, exposure = 1
    if (forest) {
      if (abs(x-stream(z)) < (z>47?4.1:5.5) || gap < (across > 0 ? 11.9 : 7.6)) continue
      // Leave space behind the car and beside the riding trail, including bends.
      if (across > 0 && x < road(z - (mobile ? 19.65 : 12)) + (mobile ? 11.7 : 8.5)) continue
      chance = z>48&&z<80&&across>19?.92:(.12 + .88*smoothstep(stand, .24, .62)) * (.8 + .2*smoothstep(gap, 12, 36))*(1-.84*smoothstep(-z,30,112)*(1-smoothstep(gap,20,55)))
    } else {
      const bank = abs(x + 6*sin(z*.03))
      if(abs(x-trail(z))<4.4||abs(x)<15)continue
      const pineGate=x>0&&((z>5&&z<50)||z< -68)
      const edge = pineGate?16:19 + 9*noise(z*.022 + 44, x < 0 ? 10 : 93)
      if (bank < edge) continue
      exposure = smoothstep(bank, edge, edge + 11)
      chance = pineGate?.84:smoothstep(stand, x < 0 ? .31 : .19, .63) * (.22 + .78*exposure)
    }
    const y = ground(x,z)
    if (!forest) chance *= 1 - smoothstep(y, 26 + 14*moisture, 48 + 14*moisture)
    if (rand() > chance) continue
    occupied.add(cell)
    const young = rand() < (stand < .45 ? .39 : .15)
    const height = young ? 2.1 + rand()*4.6 : (5 + rand()*9.5 + 5*stand) * (.68 + .32*exposure)
    const span = height * ((young ? 1.09 : .72) + rand()*.34)
    const warmth = .59*rand() + .41*noise(13 + .116*x, .12*z)
    const tint = new T.Color(lerp(.52,1.41,warmth), lerp(.82,1.19,warmth), lerp(1.21,.8,warmth))
    if (young) tint.multiplyScalar(1.23)
    // Interleave levels of detail around the travel corridor, including at its ends.
    const end = max(0, z - 100, -86 - z)
    const distance = Math.hypot(forest ? gap : x, end) * (.78 + .42*rand()) * (young ? 1.42 : 1)
    const detail = distance < (mobile ? 20 : 26) ? 2 : distance < (mobile ? 41 : 56) ? 1 : 0
    // Cull whole stands behind the camera or outside the moving sun frustum.
    const tile = floor(x/71) + 100*floor(z/53)
    const group = groups[detail]
    if (!group.has(tile)) group.set(tile, [])
    group.get(tile).push([x, y - min(.45, height*.048), z, span, height, span, rand()*PI*2, tint])
  }
  const foliage = new T.MeshLambertMaterial({
    vertexColors:true, side:T.DoubleSide, map:needles(), alphaTest:.39
  })
  groups.forEach((group, detail) => {
    if (!group.size) return
    const geometry = spruce(detail)
    if(detail===2)geometry.userData.family="Spruce"
    for (const rows of group.values()) batch(geometry, rows, detail > 0, foliage)
  })
}
