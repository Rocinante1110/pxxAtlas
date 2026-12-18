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
 it.each(['xiata','sayram','forest','kalajun','pass'])('loads %s with snow and ice fields',async key=>{
  const scene=new T.Scene(),summit=new T.Mesh()
  summit.name='Summit';scene.add(summit)
  scene.name=key==='xiata'?'glacier':key==='sayram'?'lake':key
  const {geometry:g,userData}=(await model('terrain/'+key+'.glb')).children[0]
  expect(userData.relief).toBeGreaterThan(0)
  mountainFace(scene,g,userData.relief)
  const field=g.attributes.iceField
  expect(field.count).toBe(g.attributes.position.count)
  expect(field.array.every(Number.isFinite)).toBe(true)
  for(const k of [0,1]){
   expect(field.array.some((v,i)=>i%4===k&&v>.8)).toBe(true)
   expect(field.array.some((v,i)=>i%4===k&&v<.01)).toBe(true)
  }
  expect(!!scene.userData.refreshSummits).toBe(key==='sayram')
  expect(scene.getObjectByName(key==='xiata'?'Muzart':'IceRange').material).toBe(summit.material)
  expect(g.attributes.shadow.count).toBe(g.attributes.position.count)
  expect(g.attributes.shadow.array.every(x=>Number.isFinite(x)&&x>=0&&x<=1)).toBe(true)
 })
})
