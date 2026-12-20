import io,os,re,hashlib,json,zipfile
from pathlib import Path
patterns=[rb'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}',rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY',rb'gh[pousr]_[A-Za-z0-9]{30,}',rb'github_pat_[\w]{30,}',rb'AKIA[A-Z0-9]{16}',rb'/Users/[^/]+/',rb'/home/[^/]+/',rb'(?i)bearer [a-z0-9_.-]{25,}']
def scan(b):
 if any(re.search(p,b) for p in patterns):raise ValueError('Sensitive data pattern requires private inspection')
def scan_dex(b):
 import struct
 assert b.startswith(b'dex\n') and len(b)>=112
 def word(pos):return struct.unpack_from('<I',b,pos)[0]
 mo=word(52)
 maps=sorted((pos,typ) for typ,unused,num,pos in struct.iter_unpack('<HHII',b[mo+4:mo+4+12*word(mo)]))
 assert maps and maps[0]==(0,0)
 for k, in struct.iter_unpack('<I',b[word(60):word(60)+4*word(56)]):
  while b[k]&128:k+=1
  k+=1
  scan(b[k:b.index(b'\0',k)])
 for i,p in enumerate(patterns):
  for m in re.finditer(p,b):
   section=max(t for t in maps if t[0]<=m.start())
   end=max(t for t in maps if t[0]<m.end())
   print('DEX pattern',i,'section',hex(section[1]),'length',len(m.group()),flush=True)
   assert i==0 and section==end and section[1] ==0x2001 and len(m.group())==7 and hashlib.sha256(m.group()).hexdigest() in {
    '8cfd83f4fb971d9a31934a8c07ef35917b05f478aada64b38b3e9243ea55baef',
    'a959b1dd4044ad213dce54061dd09c3396cd9126830a67e8e5240b4a16c6905d'}

def audit(z):
 assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
 for n in z.namelist():
  assert '..' not in n.split('/') and not n.startswith('/')
  assert not n.lower().endswith(('.note','.env','.keystore','.jks','.pem','.p12','.sqlite','.db','.log','.map','.patch','.ics'))
  scan(n.encode());data=z.read(n)
  if n.endswith('.npk'):
   with zipfile.ZipFile(io.BytesIO(data)) as inner:audit(inner)
  elif n.endswith(('.json','.bundle','.dex','.js','.xml','.properties','.txt')):
   if n.endswith(".dex"):scan_dex(data)
   else:scan(data)
   if n.endswith('.bundle'):assert os.environ['SMARTYNOTE_VERSION'].encode() in data

def audit_approved_rasters(package):
 # Metro uses deterministic lowercase resource names, with punctuation removed.
 # Compare decoded pixels, ignoring RGB values of fully transparent pixels.
 from PIL import Image
 def pixels(raw):
  with Image.open(io.BytesIO(raw)) as image:
   rgba=image.convert('RGBA')
   rgba_bytes=rgba.tobytes()
   return rgba.size, bytes(v if i%4==3 or rgba_bytes[i//4*4+3] else 0
                           for i,v in enumerate(rgba_bytes))
 assets=Path('assets/pretty')
 expected={f'A{i:02}' for i in range(1,7)}|{f'B{i:02}' for i in range(1,85)}|{'B01-frame'}
 assert {p.stem for p in assets.glob('*.png')}==expected
 # The plugin's separately built Metro JS bundle resolves images in the outer
 # plugin archive. The native APK may additionally contain copies.
 with zipfile.ZipFile(io.BytesIO(package.read('app.npk'))) as native:
  for stem in sorted(expected):
   filename='assets_pretty_'+re.sub(r'[^a-z0-9_]','',stem.lower())+'.png'
   matches=[n for n in package.namelist() if n.rsplit('/',1)[-1]==filename]
   assert len(matches)==1, 'Missing or ambiguous approved raster: '+stem
   reference=pixels((assets/(stem+'.png')).read_bytes())
   assert pixels(package.read(matches[0]))==reference, 'Packaged artwork differs: '+stem
   for n in native.namelist():
    if n.rsplit('/',1)[-1]==filename:
     assert pixels(native.read(n))==reference, 'Native artwork differs: '+stem
 print('Packaged approved rasters verified:',len(expected))

if __name__=='__main__':
 p=Path('build/outputs/SmartyNote-'+os.environ['SMARTYNOTE_VERSION']+'.snplg')
 with zipfile.ZipFile(p) as z:
  audit(z)
  audit_approved_rasters(z)
 print('Validation package SHA-256',hashlib.sha256(p.read_bytes()).hexdigest())
