package com.supersearch;

public class TemplateReducerTest {
    public static void main(String[] args) {
        for (int width : new int[]{143, 211, 309, 413}) {
            int w=1920,h=2560,height=Math.round((float)width*h/w);
            int[] src=new int[w],dest=new int[width];
            TemplateReducer reducer=new TemplateReducer(width);
            int rules=0;
            for (int y=0;y<h;y++) {
                java.util.Arrays.fill(src,y%111==61?0xffcccccc:0x00000000);
                src[439]=0xffbcbcbc;
                reducer.accept(src);
                if ((y+1)*height/h!=y*height/h) {
                    reducer.finish(dest);
                    if ((dest[439*width/w]&255)>220) throw new AssertionError("Lost vertical margin");
                    if ((dest[0]&255)<255) rules++;
                    if(dest[0]!=dest[width-1])throw new AssertionError("Truncated rule");
                }
            }
            if (rules!=23) throw new AssertionError("Incorrect rule count "+rules);
        }
        System.out.println("All template widths preserved 23 rules and a vertical margin");
    }
}
