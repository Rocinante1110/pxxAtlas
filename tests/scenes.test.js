import {describe,it,expect} from 'vitest'
import {sceneSections} from '../world/sections.js'
import journey from '../public/data/journey.json'
const ids=journey.chapters.flatMap(c=>c.photos.map(p=>p.id))
const sections=sceneSections(ids)
function scene(photo){
 const n=ids.indexOf(photo)+.5
 return sections.find(s=>n>=s.start&&n<s.end)?.name
}

describe('photo-driven terrain',()=>{
 it('keeps the rainbow photo on the atlas and anchors the new prairie',()=>{
  expect(scene('xiata-tree-group')).toBe('glacier')
  expect(scene('xiata-double-rainbow')).toBeUndefined()
  for(const photo of journey.chapters.find(c=>c.id==='kalajun').photos)
   expect(scene(photo.id)).toBe('kalajun')
  expect(scene('P115')).toBe('inlet')
  expect(scene('P036')).toBe('forest')
 })
 it('keeps the rain inside Sayram and separates it from the glacier',()=>{
  expect(scene('sayram-rain')).toBe('lake')
  expect(scene('xiata-distant-mountains')).toBe('glacier')
  expect(sections[0].end).toBe(ids.indexOf('sayram-rain')+1)
 })
 it('uses non-overlapping camera ranges in either direction',()=>{
  expect(sections).toHaveLength(7)
  for(const [i,s] of sections.entries()){
   expect(s.end-s.start).toBeGreaterThan(.78)
   if(i)expect(sections[i-1].end).toBeLessThanOrEqual(s.start)
  }
  expect(sceneSections(['P036'])).toEqual([])
 })
})
