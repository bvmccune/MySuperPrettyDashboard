package com.dashboard;

import java.util.Arrays;

public final class InkStrokeBufferTest {
    private static int assertions;
    private static void check(boolean value, String message) {
        assertions++;
        if (!value) throw new AssertionError(message);
    }
    public static void main(String[] args) {
        InkStrokeBuffer b = new InkStrokeBuffer();
        b.begin(3, 4); b.finish(3, 4);
        check(b.strokes().size() == 1 && b.strokes().get(0).size() == 1, "A tap is a valid dot");
        b.begin(2, 3); b.append(4, 5); b.finish(8, 9);
        check(b.strokes().get(1).get(2).x == 8, "Pen-up coordinate is retained");
        check(!b.isDrawing(), "Completed stroke is saveable");
        for (int i = 0; i < 200; i++) { b.begin(i, i); b.finish(i + 1, i + 1); }
        check(b.strokes().size() == 202, "No five-stroke or replacement count limit");
        b.begin(10, 10); b.append(11, 11); b.cancel();
        check(b.strokes().size() == 202 && !b.isDrawing(), "Interrupted input preserves completed work");
        b.begin(Float.NaN, 0);
        check(!b.isDrawing(), "Non-finite input cannot corrupt the drawing");
        b.clear();
        check(b.strokes().isEmpty(), "Clear removes retained strokes");
        b.restore(Arrays.asList(Arrays.asList(new InkStrokeBuffer.Point(7, 8))));
        b.begin(1, 1); b.cancel();
        check(b.strokes().size() == 1 && b.strokes().get(0).get(0).y == 8, "Restored sample survives cancelled input");
        System.out.println("Ink input contract: " + assertions + " assertions passed");
    }
}
