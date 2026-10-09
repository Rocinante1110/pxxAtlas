"""Build a local, read-only photo review; never modify source photographs."""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont
import json, html

root=Path(__file__).resolve().parents[1]
out=root/'assets/review/2026-10-09'
rows=json.loads((out/'usb-inventory.json').read_text(encoding='utf-8'))['photos']
def span(a,b):return list(range(a,b+1))
groups=[
 ('A','伊宁机场｜到达',[135],'画面中的机场文字支持伊宁。无拍摄时间及 GPS。','这张是本次旅行抵达伊宁时拍的吗？',False),
 ('B','赛里木湖｜两天环湖',span(43,49)+span(51,67)+[145,3,6,38,136],'主要照片有湖区坐标，时间跨 6 月 13、14 日。无坐标的合影、栈道和湖边公路照片暂按画面归入候选。','整体是否都属于赛里木湖？如有例外，只报照片编号即可。',False),
 ('C','温泉方向｜6 月 13 日晚',[50],'这张有 GPS：44.928725, 81.298950，明显离开湖岸；时间 21:20。不能仅凭路书认定是在温泉县城或某酒店。','这张晚霞是在住宿地、服务区，还是路上拍的？记得地名吗？',True),
 ('D','赛里木湖之后｜公路与大桥',[9,10,11,137],'三张 DJI 照片时间为 6 月 14 日 13:39–15:33，无 GPS。大桥照片无日期，外观疑似果子沟一带；尚不能确认这些都是伊昭公路。','这几张分别属于果子沟、伊昭公路，还是其他路段？不必回忆精确停车点。',True),
 ('E','夏塔｜雪山徒步',span(69,88)+[5,41,4],'6 月 15 日雪山步行照片有连续坐标；按坐标、画面和路书提出夏塔候选。09:29 的公路照归为前往景区途中候选。无日期休息照和花卉照按相似画面暂放本组。','夏塔这一组是否正确？P004 花卉照、P005 休息照尤其请核对。',False),
 ('F','夏塔之后｜昭苏至特克斯沿途',span(12,15)+span(89,99)+[138,139,140],'彩虹主组有 6 月 15 日约 20:10 的 GPS（42.95,81.42 一带）。DJI 时间及画面接近；朋友版本无日期。P099 文件名写 6 月 16 日，但拍摄字段是 6 月 15 日 20:09:14。','是否都是从夏塔游玩后前往特克斯的路上？有不属于这一段的吗？',False),
 ('G','喀拉峻｜草原与人物',[1,2,8]+span(16,27)+[40,42]+span(100,114)+span(141,144),'主体有 6 月 16 日喀拉峻区域坐标，原有两张已由你确认。早晚 DJI、无时间草坡照仍是区域候选，不能认定同一个拍摄点。','整体是否属于喀拉峻及进出景区途中？P002、P008、P144 无精确位置，优先看一下。',False),
 ('H','6 月 17 日上午｜地名待确认',[28,115],'两张水面照片分别为 11:00:39、11:01:17，画面相近，但都没有 GPS。不会自动归入阔克苏。','这里是什么地方？如果记不起名字，说从哪里开往哪里也可以。',True),
 ('I','6 月 17 日下午至傍晚｜地名待确认',span(29,37)+span(116,124),'花海、森林、溪流、骑马及动物照缺 GPS。最后两张 21:25、21:31 公路照有坐标（43.25,82.85–82.91 一带），仅能说明晚间所在区域，不能倒推整天都在同一景区。你此前说没去库尔德宁，本组不预填景区名。','当天实际去了哪里？花海、森林溪流、骑马是在一个地方吗？如果分属不同地方，报分界照片编号即可。',True),
 ('J','独库公路｜6 月 18 日',span(125,131),'六张原图有沿途坐标和拍摄时间，另有一张同画面旧副本时间异常。按行程提出独库公路候选，尚未细分具体观景点。','这些都属于独库公路沿途吗？只需要确认大路段，不必逐个停车点定位。',False),
 ('K','库车附近｜粉色街巷',[132],'6 月 19 日 13:04，坐标 41.716494,82.927628。画面是粉色街巷。你之前说库车老城只经过，因此不能写成游览老城。','这是经过时拍的街巷、吃饭/住宿地点，还是其他地方？网站中应怎样描述这次停留？',True),
 ('L','库尔勒之后｜6 月 20 日公路',[133],'11:04 的公路照有 GPS：41.901403,87.179064。路书安排博斯腾湖周边，但目前不能把这一张道路照片直接标为某个湖边景点。','这是去博斯腾湖途中还是其他路段？',True),
 ('M','暂不归地点｜少量独立照片',[7,39,68,134],'人像和车内合影缺少可靠拍摄日期/坐标。两张蓝衣人像画面相近，不用重复回答。','能认出地点的报编号和地名；记不清的直接说“未知”，也可以以后选用时再处理。',True),
]
assigned=[n for g in groups for n in g[2]]
confirmations=json.loads((out/'location-confirmations.json').read_text(encoding='utf-8'))['groups'] if (out/'location-confirmations.json').exists() else {}
assert sorted(assigned)==list(range(1,len(rows)+1)), ('missing/duplicate',set(range(1,len(rows)+1))-set(assigned))
(out/'location-images').mkdir(exist_ok=True)
for n,r in enumerate(rows,1):
 if not (out/'location-images'/f'P{n:03d}.jpg').exists():
  with Image.open(r['path']) as im:
   im=ImageOps.exif_transpose(im).convert('RGB');im.thumbnail((1100,780))
   im.save(out/'location-images'/f'P{n:03d}.jpg',quality=84)
 r['reviewId']=f'P{n:03d}'

esc=html.escape
nav=[];sections=[];manifest=[]
for code,title,ids,reason,question,priority in groups:
 c=confirmations.get(code,{})
 title=c.get('title',title);reason=c.get('reason',reason);question=c.get('note',question)
 state=c.get('state','重点核对' if priority else '快速确认')
 nav.append(f'<a href="#{code}"><b>{code}</b> {esc(title)} <small>{len(ids)} 张</small></a>')
 cards=[]
 for n in ids:
  r=rows[n-1];gps=r.get('gps');date=r.get('time')
  status='有坐标 · 地名见组说明' if gps else ('此前已确认喀拉峻' if n in [1,40,142] else '无坐标 · 本组为候选')
  if c:status=('有坐标' if gps else '无坐标')+' · '+state
  if n in [125,7]:date='时间异常：不可用于行程排序'
  elif not date:date='拍摄时间缺失'
  else:date='拍摄字段：'+date
  link=f'<a class="map" target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/?mlat={gps[0]}&amp;mlon={gps[1]}#map=12/{gps[0]}/{gps[1]}">查看记录坐标 ↗</a>' if gps else ''
  cards.append(f'<article><a href="location-images/P{n:03d}.jpg" target="_blank"><img loading="lazy" src="location-images/P{n:03d}.jpg" alt="P{n:03d} {esc(r["file"])}"></a><div class="cardtext"><b>P{n:03d}</b><span class="badge {"yes" if gps else "no"}">{status}</span><div class="filename">{esc(r["file"])}</div><small>{esc(date)}</small>{link}</div></article>')
 sections.append(f'<section id="{code}"><header><span class="letter">{code}</span><div><h2>{esc(title)}</h2><p>{len(ids)} 张 · {state}</p></div></header><p class="reason">{esc(reason)}</p><div class="question"><b>{"使用说明" if c else "请核对"}：</b>{esc(question)}</div><div class="grid">{"".join(cards)}</div></section>')
 manifest.append({'group':code,'candidateTitle':title,'reason':reason,'question':question,'priority':priority and not c,'confirmed':state.startswith('已确认'),'confirmationState':state,'useRecommendation':c.get('useRecommendation','pending-selection'),'photos':[rows[n-1] for n in ids]})

page='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>新疆照片 · 地点集中核对</title><style>
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#f5f3ee;color:#24322e;font:16px/1.65 "Microsoft YaHei",sans-serif}aside{width:270px;position:fixed;inset:0 auto 0 0;padding:25px 18px;background:#e9e7df;overflow:auto}aside h2{font-size:19px}aside a{display:block;text-decoration:none;color:inherit;padding:10px 8px;border-bottom:1px solid #d6d6cb;font-size:13px}aside a:hover{background:#fff}aside small{color:#6e766e}main{margin-left:270px;padding:45px 40px;max-width:1600px}.eyebrow{font-size:12px;letter-spacing:2px;color:#6b7c70}h1{font-size:34px;margin:8px 0}h2{font-size:24px;margin:0}p{margin:8px 0}.intro{max-width:880px}.notice{background:#e4ebe4;padding:20px;margin:24px 0;border-left:4px solid #4e7560}.notice a{color:#315a43}.summary{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.summary span{background:white;border:1px solid #ddd;padding:10px 18px}section{margin:42px 0 65px;scroll-margin-top:20px}header{display:flex;gap:15px;align-items:center;border-top:1px solid #b9c2b7;padding-top:20px}header p{color:#687566;font-size:14px}.letter{font-size:32px;color:#607e66}.reason{max-width:950px;color:#637064;font-size:14px}.question{padding:14px 17px;background:#eee2c8;margin:15px 0 23px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}article{background:#fff;border:1px solid #e2e3dc;min-width:0}article img{width:100%;height:220px;object-fit:contain;background:#ebece7;display:block}.cardtext{padding:12px}.badge{display:inline-block;font-size:11px;margin-left:8px;padding:2px 6px;background:#eee}.yes{color:#285541;background:#e4efe6}.no{color:#826329;background:#f4ebd8}.filename{font-size:12px;overflow-wrap:anywhere;margin:6px 0;color:#626b61}.cardtext small{display:block;color:#778074;font-size:12px}.map{display:inline-block;margin-top:7px;color:#38604b;font-size:12px}footer{border-top:1px solid #ccc;padding:24px 0;color:#666}a{color:#385e46}@media(max-width:950px){aside{position:static;width:auto;max-height:230px}main{margin:0;padding:24px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:580px){.grid{grid-template-columns:1fr}}@media print{aside{display:none}main{margin:0}section{break-before:page}.grid{grid-template-columns:repeat(3,1fr)}article{break-inside:avoid}}
</style><aside><h2>新疆 · 地点核对</h2><p style="font-size:12px">本轮编号 P001–P145<br>与上次选片编号不同，以文件名为准。</p>__NAV__</aside><main><div class="eyebrow">PHOTO LOCATION REVIEW · 2026.10.09</div><h1>先把记忆放回正确的地方</h1><p class="intro">这是地点核对清单，不是最终选片，也不是已确认的旅行路线。按路书地名提出候选；没有依据的照片独立等待你确认。原图仍在 G 盘，未移动、改名或改写。</p><div class="summary"><span><b>145</b> 张全部收录</span><span><b>81</b> 张有坐标</span><span><b>64</b> 张无有效坐标</span></div><div class="notice"><b>怎样核对最省事</b><p>先看 <a href="#H">H：上午水面</a> 和 <a href="#I">I：森林骑马</a>，这是最需要你补充的 6 月 17 日。再看 <a href="#K">K：粉色街巷</a>。其余组可以简单回复“B、E、G 正确”，有例外只报照片编号。</p><p>直接在聊天里回复即可，例如：“H 是××；I 都在××；D 的 P137 是××；M 暂时未知”。不记得精确拍摄点没有关系。点击照片可放大查看。</p><p><small>有坐标 ≠ 地名已经确认；无坐标照片的候选归属不代表补出了真实 GPS。不同设备的时钟偏差尚未校准。</small></p></div>__SECTIONS__<footer>本轮只核对所属地点和路段。重复照片保留供对照；地名待你回复后再写入正式内容记录。地图链接显示原始坐标，不用于行车导航。</footer></main></html>'''
if confirmations:
 import re
 page=re.sub(r'<p class="intro">.*?</p>','<p class="intro">已根据你的回复更新地点归属。“基本确认”保留原确认程度，不等于逐张确认精确位置。此页仍不是最终选片；原图未改动。</p>',page)
 page=re.sub(r'<div class="notice">.*?</div>','<div class="notice"><b>本轮地点核对已记录</b><p>H：特克斯湖／恰甫其海；I：库尔德宁；K：库车花帽巷。A：赛里木湖景区门口，标记不建议选用。D、E、F、G、M 保留“基本确认”。</p><p>接下来可以据此选片与编排。无 GPS 照片只记录所属地点，不补造精确坐标；有例外随时按 P 编号纠正。</p></div>',page)
 page=page.replace('地名待你回复后再写入正式内容记录。','用户确认已同步到正式内容记录。')
(out/'location-review.html').write_text(page.replace('__NAV__',''.join(nav)).replace('__SECTIONS__',''.join(sections)),encoding='utf-8')
(out/'location-review.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
# Compact visual sheet for the three priority questions, using actual review IDs.
ids=[28,115,116,32,36,119,123,132]
sheet=Image.new('RGB',(1200,630),'#f5f3ee');d=ImageDraw.Draw(sheet)
font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',17)
for i,n in enumerate(ids):
 im=Image.open(out/'location-images'/f'P{n:03d}.jpg');im.thumbnail((288,255))
 x=i%4*300;y=i//4*315
 sheet.paste(im,(x+(300-im.width)//2,y+8+(255-im.height)//2))
 label=('H / 上午水面' if n in [28,115] else ('K / 粉色街巷' if n==132 else 'I / 下午至傍晚'))
 d.text((x+10,y+268),f'P{n:03d} · {label}',font=font,fill='#33493b')
sheet.save(out/'priority-review.jpg',quality=90)
print(json.dumps({'photos':len(rows),'groups':len(groups),'allOnce':len(set(assigned))==len(rows),'html':str(out/'location-review.html')},ensure_ascii=False))
