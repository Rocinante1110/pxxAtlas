"""Read-only photo inventory and contact sheets for local editorial review."""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont
import hashlib, json, re
from collections import Counter, defaultdict

source = Path('F:/\u7167\u7247\u89c6\u9891/\u65b0\u7586/\u7167\u7247')
out = Path(__file__).resolve().parents[1] / 'assets/review/2026-10-06'
out.mkdir(parents=True, exist_ok=True)
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 14)
large = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 18)
records, thumbs = [], []
def degrees(v):
    return float(v[0]) + float(v[1])/60 + float(v[2])/3600
for i,p in enumerate(sorted(source.rglob('*'), key=lambda p:p.name.lower())):
    if not p.is_file(): continue
    record = {'id':len(records)+1,'file':p.name,'path':str(p),'bytes':p.stat().st_size}
    try:
        data = p.read_bytes()
        record['sha256'] = hashlib.sha256(data).hexdigest()
        with Image.open(p) as im:
            ex = im.getexif()
            sub = ex.get_ifd(34665) if 34665 in ex else {}
            gps = ex.get_ifd(34853) if 34853 in ex else {}
            record.update(size=list(im.size),make=ex.get(271),model=ex.get(272),
                captured=sub.get(36867),modified=ex.get(306),offset=sub.get(36881),gps=None)
            if gps.get(2) and gps.get(4):
                lat,lon=degrees(gps[2]),degrees(gps[4])
                if gps.get(1) in ('S',b'S'):lat=-lat
                if gps.get(3) in ('W',b'W'):lon=-lon
                record['gps']={'lat':lat,'lon':lon,'datum':str(gps.get(18,'')),'source':'EXIF'}
            record['gpsUsable'] = bool(record['gps'] and (lat,lon)!=(0,0) and abs(lat)<=90 and abs(lon)<=180 and gps.get(1) in ('N','S',b'N',b'S') and gps.get(3) in ('E','W',b'E',b'W'))
            record['gpsStatus'] = 'usable' if record['gpsUsable'] else ('zero-placeholder' if record['gps'] and (lat,lon)==(0,0) else 'missing-or-invalid')
            # Capture embedded XMP location hints without guessing from filenames.
            text = data.decode('latin1',errors='ignore')
            record['xmpLocation'] = {k:re.findall(k+r'=["\x27]([^"\x27]+)',text)[:2] for k in ['drone-dji:GpsLatitude','drone-dji:GpsLongitude','exif:GPSLatitude','exif:GPSLongitude'] if k in text}
            im = ImageOps.exif_transpose(im).convert('RGB')
            record['pixelHash'] = hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
            if record['id'] in [5,21,32,40,58,63,69,76,80,89,99,116,120,130,138]:
                preview=im.copy();preview.thumbnail((1400,1000));preview.save(out/f"preview-{record['id']:03d}.jpg",quality=90)
            small=im.resize((9,8)).convert('L')
            bits=[small.getpixel((x,y))>small.getpixel((x+1,y)) for y in range(8) for x in range(8)]
            record['dhash']=format(sum(int(b)<<j for j,b in enumerate(bits)),'016x')
            im.thumbnail((308,196))
            thumbs.append(im.copy())
    except Exception as e:
        record['error']=str(e);thumbs.append(Image.new('RGB',(300,190),'gray'))
    records.append(record)
for start in range(0,len(records),24):
    sheet=Image.new('RGB',(1280,1500),'#f5f3ed');draw=ImageDraw.Draw(sheet)
    for j,(r,im) in enumerate(zip(records[start:start+24],thumbs[start:start+24])):
        x=(j%4)*320;y=(j//4)*250
        sheet.paste(im,(x+(320-im.width)//2,y+8+(196-im.height)//2))
        label=f"#{r['id']:03d}  {'GPS VALID' if r.get('gpsUsable') else ('GPS ZERO' if r.get('gps') else 'NO GPS')}"
        draw.text((x+9,y+208),label,font=large,fill='#174536' if r.get('gpsUsable') else '#555555')
        draw.text((x+9,y+233),r['file'][:37],font=font,fill='#333333')
    sheet.save(out/f'contact-{start//24+1:02d}.jpg',quality=90)
groups=defaultdict(list)
for r in records:groups[r.get('sha256')].append(r['id'])
pixelgroups=defaultdict(list)
for r in records:pixelgroups[r.get('pixelHash')].append(r['id'])
summary={'count':len(records),'gpsFieldCount':sum(bool(r.get('gps')) for r in records),
 'usableGpsCount':sum(r.get('gpsUsable',False) for r in records),
 'zeroGpsCount':sum(r.get('gpsStatus')=='zero-placeholder' for r in records),
 'captureTimeCount':sum(bool(r.get('captured')) for r in records),
 'models':dict(Counter(r.get('model') or 'unknown' for r in records)),
 'exactDuplicates':[v for v in groups.values() if len(v)>1],
 'identicalDecodedImages':[v for v in pixelgroups.values() if len(v)>1],
 'errors':[r for r in records if r.get('error')]}
(out/'inventory.json').write_text(json.dumps({'summary':summary,'photos':records},ensure_ascii=False,indent=2,default=str),encoding='utf-8')
print(json.dumps(summary,ensure_ascii=True))
