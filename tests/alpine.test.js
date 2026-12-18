import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GLTFLoader } from '../world/addons/GLTFLoader.js'
import { mountainFace } from '../world/peaks.js'
import * as T from '../world/three.js'

async function model(file) {
 const buffer=readFileSync('public/models/'+file)
 const raw=buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength)
 return (await new GLTFLoader().parseAsync(raw,'')).scene
}

describe('alpine model contracts',()=>{
 it('resolves both stone detail levels and the UV mapped spruce crowns',async()=>{
  const alpine=await model('vegetation/alpine.glb')
  const stone=await model('rocks/sayram-shingle.glb')
  for(const id of ['Spruce_0','Spruce_1','Spruce_2','Shrub_0','Shrub_1']){
   const g=alpine.getObjectByName(id).geometry
   expect(g.attributes.uv.count).toBe(g.attributes.position.count)
   expect(g.attributes.color.count).toBe(g.attributes.normal.count)
  }
  for(let i=0;i<4;i++){
   const near=stone.getObjectByName('Shingle_'+i).geometry
   const mid=stone.getObjectByName('Shingle_'+(i+4)).geometry
   expect(mid.index.count).toBeLessThan(near.index.count)
   expect(mid.attributes.color.count).toBe(mid.attributes.position.count)
  }
 })
 it('drapes the common summit material over the Xiata mesh',async()=>{
  const scene=new T.Scene(),summit=new T.Mesh()
  summit.name='Summit';scene.add(summit)
  const g=(await model('terrain/xiata.glb')).getObjectByName('Muzart').geometry
  mountainFace(scene,g)
  expect(scene.getObjectByName('Muzart').material).toBe(summit.material)
  expect(g.attributes.shadow.count).toBe(g.attributes.position.count)
  expect(g.attributes.shadow.array.every(x=>Number.isFinite(x)&&x>=0&&x<=1)).toBe(true)
 })
})
