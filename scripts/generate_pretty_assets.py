#!/usr/bin/env python3
"""Render only artwork from the ratified SVG manifest; verify exact source bytes."""
from pathlib import Path
import hashlib, json, re, shutil
import cairosvg

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets'/'icons'
OUT=ROOT/'assets'/'pretty'
manifest=json.loads((SOURCE/'manifest.json').read_text(encoding='utf-8'))
entries=manifest['icons']
expected={f'A{i:02}' for i in range(1,7)}|{f'B{i:02}' for i in range(1,79)}
assert manifest['approved_count']==len(entries)==84
assert {e['id'] for e in entries}==expected
assert len({e['file'] for e in entries})==84
assert {p.name for p in SOURCE.glob('*.svg')}=={e['file'] for e in entries}
art={}
for entry in entries:
    name=entry['file']
    assert Path(name).name==name and name.endswith('.svg')
    raw=(SOURCE/name).read_bytes()
    digest=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
    assert digest==entry['git_blob_sha'], f'Approved artwork changed: {name}'
    art[entry['id']]=raw.decode('utf-8')

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

def render(svg,dest,width=240,height=240):
    cairosvg.svg2png(bytestring=svg.encode('utf-8'),write_to=str(dest),output_width=width,output_height=height)

# The stable-ID rasters serve the approved icon picker and explicit UI assignments.
for icon,svg in art.items():
    render(svg,OUT/(icon+'.png'),272 if icon=='B01' else 240,176 if icon=='B01' else 240)

# Transitional compatibility names for existing components. No legacy artwork
# is read or transformed into new shapes. Remove aliases after source migration.
aliases={
 'task-notebook':'B15','check-circle':'B11','new-note':'B12','file':'B70',
 'files':'B02','calendar':'B13','recent':'B07','search':'B16','stars':'B05',
 'stars-filled':'B69','settings':'B17','charging':'B03','notebook':'B15',
 'plus':'B23','refresh':'B06','back':'B21','lizard':'A06','plants':'A04',
 'rocks':'A05','coffee':'A03','wifi':'B20','wifi-off':'B67','keywords':'B09',
 'calendar-dot':'B10','open-notebook':'B18','auto-refresh':'B14','page':'B26',
}
for name,icon in aliases.items():
    shutil.copyfile(OUT/(icon+'.png'),OUT/(name+'.png'))
# The existing battery status draws the charge level dynamically over the frame.
empty,n=re.subn(r'(id="charge-fill"[^>]*?width=")[^"]+(")',r'\g<1>0\2',art['B01'])
assert n==1,'Battery fill marker missing'
render(empty,OUT/'battery.png',272,176)
launcher=art['A02']
render(launcher,ROOT/'assets'/'icon.png')
for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    path=ROOT/'android'/'app'/'src'/'main'/'res'/('mipmap-'+density)
    path.mkdir(parents=True,exist_ok=True)
    for name in ('ic_launcher.png','ic_launcher_round.png'):
        render(launcher,path/name,size,size)
assert {p.stem for p in OUT.glob('*.png')}==expected|set(aliases)|{'battery'}
print('Verified',len(art),'ratified SVGs; rendered approved artwork and transitional compatibility aliases')
