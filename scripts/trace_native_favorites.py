"""Targeted static inspection of the published file-manager APK.
No device data, code execution, private app database access or permission bypass.
Emit only interface evidence and bounded identifier/operand summaries.
"""
import re
from androguard.core.apk import APK
from androguard.core.dex import DEX
from loguru import logger

logger.remove()
ANDROID="{http://schemas.android.com/apk/res/android}"
TARGET=re.compile(r"FavoritesFragment|FavoritesAdapter|FileManagerMainActivity|CollectFileInfo(?:DB|Dao|Utils)?(?:_Impl)?(?:;|\$)|favoritesRoom",re.I)
FAV=re.compile(r"favou?rit|collectFileInfo|getCollectList|collect_list|collect_file|favorites_room",re.I)
NAV=re.compile(r"getIntent|getExtras|(?:get|put)(?:String|Int|Boolean|Long|Parcelable|Serializable)?Extra|hasExtra|getAction|onNewIntent|source_type|folder_path|fragment_key|showFragment|switchFragment|selectFragment|setCurrentItem|navigate",re.I)
DATA=re.compile(r"content://|ContentResolver|ContentProvider|Room;|RoomDatabase|databaseBuilder|openDatabase|getDatabasePath|query|Cursor|CollectFileInfo|favorites_room",re.I)
SAFE=re.compile(r"^[\w.$:/;<>(),\[\] =+\-\"'@#]+$",re.ASCII)
MAX_METHODS=240
MAX_EVENTS=160

def attr(node,name):
    return node.get(ANDROID+name)

def manifest(apk):
    root=apk.get_android_manifest_xml()
    app=root.find("application")
    if app is None:
        raise ValueError("No application manifest")
    print("Manifest package:",root.get("package"))
    print("Application permission:",attr(app,"permission") or "(none declared)")
    for node in app:
        if node.tag not in ("activity","activity-alias","provider","receiver","service"):continue
        name=attr(node,"name") or ""
        # All providers, plus file-manager and favorites-related components.
        if node.tag!="provider" and not (TARGET.search(name) or FAV.search(name) or "explorer" in name.lower()):continue
        filters=[]
        for f in node.findall("intent-filter"):
            filters.append({"actions":[attr(x,"name") for x in f.findall("action")],"categories":[attr(x,"name") for x in f.findall("category")],"schemes":[attr(x,"scheme") for x in f.findall("data")]})
        fields={k:attr(node,k) for k in ("name","targetActivity","exported","enabled","permission","readPermission","writePermission","authorities","grantUriPermissions") if attr(node,k) is not None}
        print("Manifest",node.tag,fields,"filters",filters)
        if node.tag=="provider":
            for child in node.findall("path-permission"):
                print("  path permission:",{k:attr(child,k) for k in ("path","pathPrefix","pathPattern","permission","readPermission") if attr(child,k) is not None})
    for node in root.findall("permission"):
        print("Declared permission:",attr(node,"name"),"protection",attr(node,"protectionLevel"))

def trace_apk(path):
    apk=APK(str(path))
    manifest(apk)
    count=0
    for data in apk.get_all_dex():
        vm=DEX(data)
        for cl in sorted(vm.get_classes(), key=lambda x: (0 if "FileManageProvider" in x.get_name() else 1 if "FileManagerMainActivity;" in x.get_name() else 2 if "CollectFileInfoUtils" in x.get_name() else 3, x.get_name())):
            name=cl.get_name()
            provider="FileManageProvider" in name
            own=bool(TARGET.search(name)) or provider
            for field in cl.get_fields():
                if own and FAV.search(field.get_name()):
                    print("Field:",name,field.get_name(),field.get_descriptor())
                    # A static constant's encoded value may reveal a navigation key.
                    try:
                        v=field.get_init_value()
                        value=v.get_value() if v is not None else None
                        if isinstance(value,(str,int)) and len(str(value))<180:
                            print("  constant:",repr(value))
                    except (AttributeError,TypeError,ValueError):pass
            for method in cl.get_methods():
                code=method.get_code()
                if code is None:continue
                mn=method.get_name()
                ins=[]
                off=0
                for i in code.get_bc().get_instructions():
                    op=i.get_name(); val=i.get_output()
                    ins.append((off,op,val));off+=i.get_length()
                if not own and not any(FAV.search(v) for _,_,v in ins):continue
                hits=[]
                for j,(off,op,val) in enumerate(ins):
                    if provider or (name.endswith("FileManagerMainActivity;") and mn in ("initData","onNewIntent","onCreate","showFavorites")) or FAV.search(val) or (own and NAV.search(val)) or (own and DATA.search(val) and re.search(r"CollectFileInfo|FavoritesFragment",name,re.I)):
                        hits.append(j)
                if not hits and not (own and (FAV.search(mn) or NAV.search(mn))):continue
                if not hits:continue
                if count>=MAX_METHODS:
                    print("Trace method limit reached");return
                count+=1
                print("Method:",name,mn,method.get_descriptor())
                # Report relevant operands plus adjacent literals/branch operations,
                # not a full decompilation or proprietary source dump.
                events=set()
                for j in hits:
                    events.add(j)
                    for k in range(max(0,j-4),min(len(ins),j+5)):
                        if re.match(r"const|if-|goto|move-result|sget|iget|invoke",ins[k][1]):
                            events.add(k)
                for j in sorted(events)[:MAX_EVENTS]:
                    off,op,val=ins[j]
                    if len(val)<=220 and SAFE.fullmatch(val):
                        print(" ",hex(off),op,val)
                if len(events)>MAX_EVENTS:print("  (events truncated)")
    print("Targeted methods:",count)
