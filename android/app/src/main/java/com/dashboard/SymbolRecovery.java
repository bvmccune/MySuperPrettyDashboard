package com.dashboard;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Environment;
import android.system.Os;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Local-only recovery and closed-notebook staging. Fail closed on unknown metadata. */
final class SymbolRecovery {
    private static final long MAX_FILE=64L*1024*1024, MAX_TOTAL=256L*1024*1024;
    private final Context context;
    private final File dir;
    private final SharedPreferences prefs;
    SymbolRecovery(Context ctx) throws IOException {
        context=ctx;
        dir=new File(ctx.getFilesDir(),"smartynote-symbol-recovery-v1");
        if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Recovery storage unavailable");
        prefs=ctx.getSharedPreferences("smartynote_symbol_recovery_v1",Context.MODE_PRIVATE);
    }
    private static String stamp(File f){return f.isFile()?f.lastModified()+":"+f.length():"";}
    private static String hex(byte[] b){StringBuilder s=new StringBuilder(b.length*2);for(byte v:b)s.append(String.format(Locale.ROOT,"%02x",v&255));return s.toString();}
    private static String digest(File f)throws Exception{
        MessageDigest md=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new BufferedInputStream(new FileInputStream(f))){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)md.update(b,0,n);}
        return hex(md.digest());
    }
    private static File note(String path)throws Exception{
        File f=new File(path).getCanonicalFile();String root=Environment.getExternalStorageDirectory().getCanonicalPath(),p=f.getPath();
        if(!(p.startsWith(root+"/Note/")||p.startsWith(root+"/Document/"))||!p.toLowerCase(Locale.ROOT).endsWith(".note")||!f.isFile()||!f.canRead())throw new IOException("Unsupported notebook");
        for(String part:p.substring(root.length()+1).split("/"))if(part.startsWith("."))throw new IOException("Unsupported notebook");
        if(f.length()<=0||f.length()>MAX_FILE)throw new IOException("Notebook too large for verified recovery");
        return f;
    }
    private File backup(String token)throws Exception{
        if(token==null||!token.matches("[a-f0-9]{32}"))throw new IOException("Unknown recovery copy");
        File f=new File(dir,token+".note").getCanonicalFile();if(!dir.getCanonicalFile().equals(f.getParentFile()))throw new IOException("Invalid recovery path");return f;
    }
    private JSONObject record(String token)throws Exception{
        backup(token);String raw=prefs.getString(token,null);if(raw==null)throw new IOException("Unknown recovery copy");return new JSONObject(raw);
    }
    private void put(String token,JSONObject r)throws Exception{
        if(!prefs.edit().putString(token,r.toString()).commit())throw new IOException("Recovery state not saved");
    }
    private File stage(String token,JSONObject r)throws Exception{
        backup(token);File src=new File(r.getString("path")).getCanonicalFile();
        File f=new File(src.getParentFile(),".smartynote-stage-"+token+".note");
        if(!f.getCanonicalFile().equals(f.getAbsoluteFile()))throw new IOException("Invalid staging path");return f;
    }
    private static void copy(File from,File to)throws Exception{
        if(to.exists()||!to.createNewFile())throw new IOException("Destination already exists");
        boolean ok=false;
        try{
            try(InputStream in=new BufferedInputStream(new FileInputStream(from));FileOutputStream out=new FileOutputStream(to)){
                byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);out.getFD().sync();
            }
            if(from.length()!=to.length()||!digest(from).equals(digest(to)))throw new IOException("Recovery copy verification failed");
            ok=true;
        }finally{if(!ok)to.delete();}
    }
    private void removeVerifiedIfNeeded(long additional)throws Exception{
        long total=0;File[] all=dir.listFiles();if(all==null)throw new IOException("Recovery storage unreadable");
        for(File f:all)if(f.isFile())total+=f.length();
        List<String> verified=new ArrayList<>();
        for(String token:prefs.getAll().keySet()){
            JSONObject r=record(token);
            if(!r.optBoolean("verified")&&!r.optBoolean("exported"))throw new IOException("Unresolved recovery copy");
            if(r.optBoolean("verified"))verified.add(token);
        }
        verified.sort(Comparator.comparingLong(t->{try{return record(t).optLong("created");}catch(Exception e){return Long.MAX_VALUE;}}));
        // Keep at least the newest two verified recovery copies; never purge an uncertain write.
        int retained=verified.size();
        for(String token:verified){
            if(total+additional<=MAX_TOTAL)break;
            if(retained<=2)break;
            File f=backup(token);long len=f.length();if(f.isFile()&&f.delete()){total-=len;retained--;prefs.edit().remove(token).commit();}
        }
        if(total+additional>MAX_TOTAL)throw new IOException("Recovery storage limit reached");
    }
    synchronized String create(String path,String expected,boolean staging)throws Exception{
        File src=note(path);if(!stamp(src).equals(expected))throw new IOException("Notebook changed");
        removeVerifiedIfNeeded(src.length());
        String token=UUID.randomUUID().toString().replace("-","");File dst=backup(token);
        JSONObject r=new JSONObject();r.put("path",src.getPath());r.put("stamp",expected);r.put("created",System.currentTimeMillis());r.put("verified",false);r.put("staged",staging);
        boolean ok=false;
        try{
            copy(src,dst);String hash=digest(dst);
            if(!stamp(src).equals(expected)||!digest(src).equals(hash))throw new IOException("Notebook changed");
            r.put("hash",hash);r.put("size",dst.length());put(token,r);
            if(staging)copy(dst,stage(token,r));
            ok=true;return token;
        }finally{if(!ok){try{stage(token,r).delete();}catch(Exception ignored){}dst.delete();prefs.edit().remove(token).commit();}}
    }
    synchronized JSONObject prepare(String path,String expected)throws Exception{
        String token=create(path,expected,true);JSONObject r=record(token);
        return new JSONObject().put("token",token).put("path",stage(token,r).getPath());
    }
    synchronized boolean discard(String token)throws Exception{
        JSONObject r=record(token);File src=note(r.getString("path")),b=backup(token);
        // Discard only if the source is proven byte-identical to the original backup.
        if(r.optBoolean("verified")||!stamp(src).equals(r.getString("stamp"))||!digest(src).equals(r.getString("hash")))return false;
        if(r.optBoolean("staged")){File f=stage(token,r);if(f.exists()&&!f.delete())return false;}
        if(b.exists()&&!b.delete())return false;
        return prefs.edit().remove(token).commit();
    }
    synchronized boolean markVerified(String token)throws Exception{
        JSONObject r=record(token);if(!backup(token).isFile()||!digest(backup(token)).equals(r.getString("hash")))return false;
        r.put("verified",true);put(token,r);return true;
    }
    /** Read the length-prefixed note format conservatively. */
    private static final class NoteReader implements Closeable {
        final RandomAccessFile in;final long size;final Map<String,String> footer;
        NoteReader(File f)throws Exception{
            in=new RandomAccessFile(f,"r");size=in.length();
            try{
                byte[] magic=new byte[6];in.readFully(magic);if(!Arrays.equals(magic,"noteSN".getBytes(StandardCharsets.US_ASCII))||size<32)throw new IOException("Unsupported note");
                in.seek(size-4);footer=tags(block(u32()));
            }catch(Exception e){in.close();throw e;}
        }
        long u32()throws IOException{return Integer.toUnsignedLong(Integer.reverseBytes(in.readInt()));}
        byte[] block(long pos)throws Exception{
            if(pos<=0||pos>size-8)throw new IOException("Invalid block");
            in.seek(pos);long len=u32();if(len<0||len>MAX_FILE||len>size-pos-4)throw new IOException("Invalid block size");
            byte[] data=new byte[(int)len];in.readFully(data);return data;
        }
        static Map<String,String> tags(byte[] b)throws Exception{
            String s=new String(b,StandardCharsets.ISO_8859_1);
            Matcher m=Pattern.compile("<([^:<>]+):([^>]*)>").matcher(s);Map<String,String> out=new TreeMap<>();
            while(m.find())if(out.put(m.group(1),m.group(2))!=null)throw new IOException("Duplicate note metadata");
            if(out.isEmpty())throw new IOException("Missing note metadata");return out;
        }
        String hash(byte[] b)throws Exception{return hex(MessageDigest.getInstance("SHA-256").digest(b));}
        String reference(String value)throws Exception{
            if("0".equals(value)||value.isEmpty())return value;
            if(!value.matches("[0-9]+"))throw new IOException("Unsupported reference");
            return hash(block(Long.parseLong(value)));
        }
        String layer(String value,boolean targetMain)throws Exception{
            if("0".equals(value)||value.isEmpty())return value;
            Map<String,String> fields=tags(block(Long.parseLong(value)));
            for(String key:new ArrayList<>(fields.keySet())){
                if(key.equals("LAYERBITMAP"))fields.put(key,targetMain?"<changed-ink>":reference(fields.get(key)));
                else if(key.matches(".*(BITMAP|PATH|DATA|IMAGE)$")&&fields.get(key).matches("[0-9]+"))fields.put(key,reference(fields.get(key)));
            }
            return fields.toString();
        }
        Map<String,String> page(int i,boolean target)throws Exception{
            String ptr=footer.get("PAGE"+(i+1));if(ptr==null)throw new IOException("Missing page");
            Map<String,String> fields=tags(block(Long.parseLong(ptr)));
            for(String k:new ArrayList<>(fields.keySet())){
                if(target&&Arrays.asList("TOTALPATH","RECOGNTEXT","RECOGNFILE","RECOGNSTATUS","RECOGNFILESTATUS","IDTABLE","THUMBNAILTYPE").contains(k)){fields.remove(k);continue;}
                if(k.matches("MAINLAYER|LAYER[123]|BGLAYER"))fields.put(k,layer(fields.get(k),target&&k.equals("MAINLAYER")));
                else if(Arrays.asList("TOTALPATH","RECOGNTEXT","RECOGNFILE","IDTABLE","EXTERNALLINKINFO","PAGETEXTBOX").contains(k))fields.put(k,reference(fields.get(k)));
            }
            if(!fields.containsKey("PAGEID"))throw new IOException("No stable page identity");
            return fields;
        }
        int pages()throws IOException{int count=0;for(String k:footer.keySet())if(k.matches("PAGE[0-9]+"))count++;for(int i=1;i<=count;i++)if(!footer.containsKey("PAGE"+i))throw new IOException("Invalid page order");return count;}
        Map<String,String> global()throws Exception{
            Map<String,String> result=new TreeMap<>();
            for(Map.Entry<String,String> e:footer.entrySet()){
                String k=e.getKey(),v=e.getValue();
                if(k.matches("PAGE[0-9]+")||k.equals("DIRTY")||k.matches("COVER_[0-9]+"))continue;
                result.put(k,v.matches("[0-9]+")?reference(v):v);
            }
            return result;
        }
        public void close()throws IOException{in.close();}
    }
    private static boolean preserved(File original,File modified,int target)throws Exception{
        try(NoteReader a=new NoteReader(original);NoteReader b=new NoteReader(modified)){
            if(a.pages()!=b.pages()||target<0||target>=a.pages()||!a.global().equals(b.global()))return false;
            for(int i=0;i<a.pages();i++)if(!a.page(i,i==target).equals(b.page(i,i==target)))return false;
            return true;
        }
    }
    synchronized boolean verifyStage(String token,int page)throws Exception{
        JSONObject r=record(token);if(!r.optBoolean("staged"))return false;File b=backup(token),s=stage(token,r);
        if(!digest(b).equals(r.getString("hash"))||!preserved(b,s,page))return false;
        r.put("stageHash",digest(s));put(token,r);return true;
    }
    synchronized boolean verifyLive(String token,int page)throws Exception{
        JSONObject r=record(token);if(r.optBoolean("staged"))return false;
        return digest(backup(token)).equals(r.getString("hash"))&&preserved(backup(token),note(r.getString("path")),page);
    }
    synchronized boolean commitStage(String token,String expected)throws Exception{
        JSONObject r=record(token);if(!r.optBoolean("staged")||!r.getString("stamp").equals(expected)||!r.has("stageHash"))return false;
        File src=note(r.getString("path")),s=stage(token,r),b=backup(token);
        if(!stamp(src).equals(expected)||!digest(src).equals(r.getString("hash"))||!digest(b).equals(r.getString("hash"))||!digest(s).equals(r.getString("stageHash")))return false;
        // Same-directory atomic rename; if the filesystem refuses it, retain the recovery copy.
        Os.rename(s.getPath(),src.getPath());
        if(!digest(src).equals(r.getString("stageHash")))return false;
        return markVerified(token);
    }
    synchronized String list()throws Exception{
        JSONArray rows=new JSONArray();
        for(String token:prefs.getAll().keySet()){
            JSONObject r=record(token);if(!backup(token).isFile())continue;
            rows.put(new JSONObject().put("token",token).put("name",new File(r.getString("path")).getName()).put("created",r.optLong("created")).put("size",r.optLong("size")).put("verified",r.optBoolean("verified")).put("exported",r.optBoolean("exported")));
        }
        return rows.toString();
    }
    synchronized String export(String token)throws Exception{
        JSONObject r=record(token);File b=backup(token);
        if(!digest(b).equals(r.getString("hash")))throw new IOException("Recovery copy not verified");
        File root=Environment.getExternalStorageDirectory().getCanonicalFile(),outDir=new File(root,"EXPORT/SmartyNote Recovery");
        if(!outDir.getCanonicalFile().equals(outDir.getAbsoluteFile())||(!outDir.isDirectory()&&!outDir.mkdirs()))throw new IOException("Recovery export unavailable");
        String name=new File(r.getString("path")).getName();File out=new File(outDir,name.substring(0,name.length()-5)+"-recovery-"+token.substring(0,8)+".note");
        if(!out.getCanonicalFile().equals(out.getAbsoluteFile()))throw new IOException("Invalid export path");
        if(out.exists()){if(!digest(out).equals(r.getString("hash")))throw new IOException("Export already exists");}else copy(b,out);
        r.put("exported",true);put(token,r);return out.getPath();
    }
}
