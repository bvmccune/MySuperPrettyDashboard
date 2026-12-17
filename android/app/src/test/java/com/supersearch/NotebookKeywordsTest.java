package com.supersearch;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class NotebookKeywordsTest {
    static long put(RandomAccessFile r, String text) throws IOException {
        long offset = r.getFilePointer();
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        r.writeInt(Integer.reverseBytes(bytes.length));
        r.write(bytes);
        return offset;
    }
    public static void main(String[] args) throws Exception {
        File f = File.createTempFile("keyword", ".bin");
        try (RandomAccessFile r = new RandomAccessFile(f, "rw")) {
            r.writeInt(0);
            long a = put(r,"Example 한글 [SS0031]");
            long b = put(r,"<KEYWORDPAGE:0><KEYWORDSITE:"+a+">");
            long c = put(r,"<KEYWORDPAGE:2><KEYWORD:Inline>");
            long d = put(r,"<KEYWORDPAGE:1><KEYWORDSITE:999999999>");
            long e = put(r,"<KEYWORDPAGE:2><KEYWORDSITE:"+a+">");
            String footer="<KEYWORD_00010000:"+b+"><KEYWORD_00020000:"+c+"><KEYWORD_00020001:"+d+"><KEYWORD_00030000:"+e+">";
            List<String> rows=new ArrayList<>();
            NotebookKeywords.scan(r,r.length(),footer,(page,text)->rows.add(page+" "+text));
            if (!rows.equals(Arrays.asList("1 Example 한글 [SS0031]","2 Inline","3 Example 한글 [SS0031]"))) throw new AssertionError(rows);
        } finally { f.delete(); }
    }
}
