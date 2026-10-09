from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

out=Path(__file__).resolve().parents[1]/'assets/review/2026-10-06'
data=json.loads((out/'inventory.json').read_text(encoding='utf-8'))
ids=[58,76,99,40,80,69,63,89,120,21,32,116]
sheet=Image.new('RGB',(1440,1240),'#f5f3ed')
draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',14)
for j,n in enumerate(ids):
    r=data['photos'][n-1]
    im=Image.open(out/f'preview-{n:03d}.jpg');im.thumbnail((460,250))
    x=j%3*480;y=j//3*310
    sheet.paste(im,(x+(480-im.width)//2,y+8+(250-im.height)//2))
    draw.text((x+12,y+266),f'#{n:03d}',font=font,fill='#242b28')
    draw.text((x+12,y+291),r['file'],font=small,fill='#555555')
sheet.save(out/'shortlist.jpg',quality=92)
print('Created shortlist.jpg')
