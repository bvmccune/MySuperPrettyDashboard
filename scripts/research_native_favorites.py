"""Read-only research of published SDK/firmware. Print identifiers, not proprietary code.
No device, account, credentials, private databases, or firmware installation.
"""
import argparse
import hashlib
import io
import os
from pathlib import Path
import re
import struct
import subprocess
import tarfile
import tempfile
import zipfile

MATCH = re.compile(r"favou?rit|collect(?:ion|ed|File|List)|bookmark|FileManagerMainActivity|source_type|folder_path|selectPath|收藏|お気に入り", re.I)
IDENT = re.compile(r"[A-Za-z_$][A-Za-z0-9_.$:/-]{2,180}")
MAX_LINES = 100
def report(label, values):
    found = sorted(set(v for v in values if MATCH.search(v) and IDENT.fullmatch(v)))
    print(f"{label}: {len(found)} matching identifiers")
    for v in found[:MAX_LINES]:
        print("  " + v)
    if len(found)>MAX_LINES: print("  (truncated)")

def sdk(path):
    with tarfile.open(path, "r:gz") as t:
        for m in t.getmembers():
            if not m.isfile() or m.size>4*1024*1024 or not m.name.endswith((".java",".kt",".ts",".js")):
                continue
            if not re.search(r"File|PluginManager|CommAPI|HostData|Native",m.name): continue
            f=t.extractfile(m)
            if f is None: continue
            data=f.read().decode("utf-8","replace")
            matches=[x for x in IDENT.findall(data) if MATCH.search(x)]
            if matches: report(m.name,matches)

def dex_strings(data):
    if len(data)<112 or data[:4]!=b"dex\n": return
    count,off=struct.unpack_from("<II",data,56)
    if count>2_000_000 or off+4*count>len(data): return
    for i in range(count):
        pos=struct.unpack_from("<I",data,off+4*i)[0]
        # Skip ULEB128 UTF-16 length; DEX stores modified UTF-8.
        if pos>=len(data): continue
        for _ in range(5):
            if pos>=len(data): break
            val=data[pos];pos+=1
            if val<128: break
        end=data.find(b"\0",pos,min(pos+1024,len(data)))
        if end<0: continue
        yield data[pos:end].decode("utf-8","replace")

def inspect_apk(path):
    try:
        with zipfile.ZipFile(path) as z:
            values=[]
            for n in z.namelist():
                if re.fullmatch(r"classes\d*\.dex",n) and z.getinfo(n).file_size<=120*1024*1024:
                    values.extend(dex_strings(z.read(n)))
            if any("FileManagerMainActivity" in v for v in values):
                print("File-manager APK identified: "+Path(path).name)
                report("DEX",values)
                if os.environ.get("FAVORITES_DEEP_AUDIT")=="1":
                    from trace_native_favorites import trace_apk
                    trace_apk(path)
                # Manifest evidence is essential: names alone do not prove a public interface.
                aapt = next(iter(sorted(Path(os.environ.get("ANDROID_HOME","/usr/local/lib/android/sdk")).glob("build-tools/*/aapt"),reverse=True)),None)
                if aapt:
                    result=subprocess.run([str(aapt),"dump","xmltree",str(path),"AndroidManifest.xml"],capture_output=True,text=True)
                    lines=result.stdout.splitlines()
                    for i,line in enumerate(lines):
                        if re.search(r"E: (activity|activity-alias|provider|service|receiver)\b",line):
                            indent=len(line)-len(line.lstrip()); attrs=[]
                            for l in lines[i+1:]:
                                if len(l)-len(l.lstrip())<=indent or l.lstrip().startswith("E:"):break
                                if re.search(r"android:(name|exported|permission|readPermission|authorities)\b",l):attrs.append(l.strip())
                            if any(MATCH.search(l) for l in attrs):print("Manifest component:", " | ".join(attrs))
                return True
    except (zipfile.BadZipFile,OSError): pass
    return False

def extract_entry(z,name,out):
    with z.open(name) as src,open(out,"wb") as dst:
        import shutil
        shutil.copyfileobj(src,dst,1024*1024)

def full_dat(transfer,dat,out):
    # The header's second line counts blocks transferred, not the largest
    # destination block address. Sparse ranges may extend beyond that count.
    # Derive the image extent from the validated destination ranges instead.
    lines=Path(transfer).read_text().splitlines()
    version=int(lines[0]);transferred=int(lines[1])
    limit=4_000_000
    if version not in (1,2,3,4) or not 0<transferred<=limit:
        raise ValueError("Unsupported transfer list")
    ops=[];extent=0;new_blocks=0
    for line in lines[4 if version>=2 else 2:]:
        fields=line.split()
        if not fields:continue
        cmd=fields[0]
        if cmd not in ("new","zero","erase"):
            raise ValueError("Incremental OTA: full partition required")
        if len(fields)!=2:raise ValueError("Unexpected transfer command")
        ranges=list(map(int,fields[1].split(",")))
        if ranges[0]!=len(ranges)-1 or ranges[0]%2:
            raise ValueError("Malformed ranges")
        for a,b in zip(ranges[1::2],ranges[2::2]):
            if not 0<=a<b<=limit:raise ValueError("Invalid block range")
            extent=max(extent,b)
            if cmd=="new":new_blocks+=b-a
            ops.append((cmd,a,b))
    if not new_blocks or Path(dat).stat().st_size!=new_blocks*4096:
        raise ValueError("new.dat length does not match new ranges")
    print(f"Transfer header={transferred}; new blocks={new_blocks}; image extent={extent}")
    with open(dat,"rb") as src,open(out,"wb") as dst:
        dst.truncate(extent*4096)
        for cmd,a,b in ops:
            if cmd!="new":continue
            dst.seek(a*4096)
            remaining=(b-a)*4096
            while remaining:
                chunk=src.read(min(remaining,1024*1024))
                if not chunk:raise ValueError("Truncated new.dat")
                dst.write(chunk);remaining-=len(chunk)


def firmware(path):
    print("Firmware sha256:",hashlib.file_digest(open(path,"rb"),"sha256").hexdigest())
    with zipfile.ZipFile(path) as z,tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);names=z.namelist()
        # List only relevant archive layout entries, never upload APKs.
        candidates=[n for n in names if re.search(r"(?i)(inbox|filemanager|explorer).*\.apk$|(?:^|/)(system|product|vendor|system_ext)\.(?:img|new\.dat(?:\.br)?|transfer\.list)$|payload\.bin$",n)]
        print("Relevant archive entries:",candidates[:50])
        for i,n in enumerate(candidates):
            if n.lower().endswith(".apk"):
                p=root/f"candidate{i}.apk";extract_entry(z,n,p)
                if inspect_apk(p):return
        # Common full block-based OTA (confirmed in earlier community firmware analysis).
        for partition in ("system","product","system_ext"):
            img=next((n for n in names if n.split("/")[-1]==partition+".img"),None)
            dat=next((n for n in names if n.split("/")[-1] in (partition+".new.dat.br",partition+".new.dat")),None)
            transfer=next((n for n in names if n.split("/")[-1]==partition+".transfer.list"),None)
            target=root/(partition+".img")
            if img:extract_entry(z,img,target)
            elif dat and transfer:
                extract_entry(z,transfer,root/"transfer.list")
                raw=root/"new.dat"
                if dat.endswith(".br"):
                    extract_entry(z,dat,root/"new.dat.br")
                    subprocess.run(["brotli","-d","-f",str(root/"new.dat.br"),"-o",str(raw)],check=True)
                else:extract_entry(z,dat,raw)
                full_dat(root/"transfer.list",raw,target)
                raw.unlink()
                (root/"new.dat.br").unlink(missing_ok=True)
            else:continue
            with target.open("rb") as fh:magic=fh.read(4)
            if magic==b"\x3a\xff\x26\xed":
                converted=root/"raw.img"
                subprocess.run(["simg2img",str(target),str(converted)],check=True)
                target.unlink();converted.rename(target)
            out=root/"fs";out.mkdir(exist_ok=True)
            for folder in ("/app","/priv-app","/system/app","/system/priv-app"):
                # Extract only app directories from a local image, never mount or execute them.
                subprocess.run(["debugfs","-R",f"rdump {folder} {out}",str(target)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            apks=sorted(out.rglob("*.apk"),key=lambda p: not bool(re.search(r"inbox|explorer|filemanager|file",str(p),re.I)))
            print(f"{partition}: {len(apks)} APKs recovered")
            for apk in apks:
                if inspect_apk(apk):return
            import shutil
            shutil.rmtree(out);target.unlink()
        print("No file-manager DEX recovered. Archive layout, incremental OTA, or filesystem format needs separate analysis; no route inferred.")
        raise SystemExit(2)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("kind",choices=["sdk","firmware"])
    p.add_argument("path")
    a=p.parse_args()
    {"sdk":sdk,"firmware":firmware}[a.kind](a.path)
