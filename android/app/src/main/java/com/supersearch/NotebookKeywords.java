package com.supersearch;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Read inline labels and length-prefixed keyword text referenced by KEYWORDSITE. */
final class NotebookKeywords {
    interface Sink { void add(int page, String text); }
    private static final Pattern ENTRY = Pattern.compile("<KEYWORD_([^:>]*):([0-9]{1,18})>");
    private static final Pattern PAGE = Pattern.compile("<KEYWORDPAGE:([0-9]{1,8})>");
    private static final Pattern INLINE = Pattern.compile("<KEYWORD:([^>]*)>");
    private static final Pattern SITE = Pattern.compile("<KEYWORDSITE:([0-9]{1,18})>");

    private static String read(RandomAccessFile file, long length, long pos) throws IOException {
        if (pos <= 0 || pos > length - 4) return "";
        file.seek(pos);
        int n = Integer.reverseBytes(file.readInt());
        if (n <= 0 || n > 65536 || n > length - pos - 4) return "";
        byte[] buf = new byte[n];
        file.readFully(buf);
        String text = new String(buf, StandardCharsets.UTF_8).trim();
        return text.indexOf('\0') >= 0 || text.indexOf('\ufffd') >= 0 ? "" : text;
    }

    static void scan(RandomAccessFile file, long len, String footer, Sink sink) throws IOException {
        Matcher entry = ENTRY.matcher(footer);
        while (entry.find()) {
            String block = read(file, len, Long.parseLong(entry.group(2)));
            Matcher page = PAGE.matcher(block), inline = INLINE.matcher(block), site = SITE.matcher(block);
            if (!page.find()) continue;
            int raw = Integer.parseInt(page.group(1));
            String label = inline.find() ? inline.group(1).trim() : "";
            if (label.isEmpty() && site.find()) label = read(file, len, Long.parseLong(site.group(1)));
            if (label.isEmpty()) continue;
            // Footer PPPP is one-based. SDK-created metadata may store PPPP-1.
            String key = entry.group(1);
            int number = raw;
            if (key.matches("[0-9]{8}")) {
                int listed = Integer.parseInt(key.substring(0,4));
                if (listed == raw + 1) number = listed;
            }
            sink.add(Math.max(1, number), label);
        }
    }
}
