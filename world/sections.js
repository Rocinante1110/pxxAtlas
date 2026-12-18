// Each continuous scene owns a half-open range in the photo reader.
export function sceneSections(ids){
 const sections=[
  ['lake','sayram-lakeside-road','sayram-rain'],
  ['glacier','xiata-distant-mountains','xiata-tree-group'],
  ['kalajun','kalajun-rolling-grassland','kalajun-roadside-house'],
  ['inlet','P115','P115'],
  ['forest','P032','kurdening-roadside-help'],
  ['pass','P127','duku-bare-mountains'],
  ['shore','south-bosten-fleet','bosten-final-group']
 ].flatMap(([name,first,last])=>{
  const start=ids.indexOf(first),end=ids.indexOf(last)+1
  if(start<0||end<=start)return []
  return [{name,start:start-(name==='lake'?.68:name==='inlet'?.28:0),end:end+(name==='inlet'?.26:0)}]
 })
 // Split overlapping handles at a single atlas frame in either direction.
 for(let i=1;i<sections.length;i++){
  const prev=sections[i-1],next=sections[i]
  if(prev.end>next.start)prev.end=next.start=(prev.end+next.start)/2
 }
 return sections
}
