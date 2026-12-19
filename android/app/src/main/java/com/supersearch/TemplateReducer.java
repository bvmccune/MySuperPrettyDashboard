package com.supersearch;

import java.util.Arrays;

/** Reduce each source footprint once. Preserve faint one-pixel rules on e-ink. */
final class TemplateReducer {
    private final int width;
    private final int[] darkest, sum, count;
    TemplateReducer(int width) {
        this.width = width;
        darkest = new int[width];
        sum = new int[width];
        count = new int[width];
        Arrays.fill(darkest, 255);
    }
    void accept(int[] row) {
        for (int x = 0; x < row.length; x++) {
            int p = row[x], a = p >>> 24;
            int gray = (77*((p>>>16)&255) + 150*((p>>>8)&255) + 29*(p&255)) >>> 8;
            int value = 255 - ((255-gray)*a+127)/255;
            int i = x*width/row.length;
            darkest[i] = Math.min(darkest[i], value);
            sum[i] += value;
            count[i]++;
        }
    }
    void finish(int[] row) {
        for (int i = 0; i < width; i++) {
            int mean = sum[i]/count[i];
            int value = (mean + 2*darkest[i])/3;
            row[i] = 0xff000000 | (value*0x010101);
        }
        Arrays.fill(darkest, 255);
        Arrays.fill(sum, 0);
        Arrays.fill(count, 0);
    }
}
