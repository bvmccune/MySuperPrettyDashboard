package com.dashboard;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Local DIP coordinates retained independently of React renders. */
public final class InkStrokeBuffer {
    public static final class Point {
        public final float x;
        public final float y;
        public Point(float x, float y) { this.x = x; this.y = y; }
    }

    private final List<List<Point>> strokes = new ArrayList<>();
    private List<Point> active;

    public boolean isDrawing() { return active != null; }
    public List<List<Point>> strokes() { return Collections.unmodifiableList(strokes); }

    public void begin(float x, float y) {
        cancel();
        if (!Float.isFinite(x) || !Float.isFinite(y)) return;
        active = new ArrayList<>();
        active.add(new Point(x, y));
        strokes.add(active);
    }

    public void append(float x, float y) {
        if (active == null || !Float.isFinite(x) || !Float.isFinite(y)) return;
        Point last = active.get(active.size() - 1);
        if (last.x != x || last.y != y) active.add(new Point(x, y));
    }

    public void finish(float x, float y) {
        append(x, y);
        active = null;
    }

    /** A cancelled pointer must not erase previously completed strokes. */
    public void cancel() {
        if (active != null) strokes.remove(active);
        active = null;
    }

    public void clear() { active = null; strokes.clear(); }

    public void restore(List<List<Point>> saved) {
        clear();
        for (List<Point> stroke : saved) {
            List<Point> copy = new ArrayList<>();
            for (Point point : stroke) {
                if (Float.isFinite(point.x) && Float.isFinite(point.y)) {
                    copy.add(new Point(point.x, point.y));
                }
            }
            if (!copy.isEmpty()) strokes.add(copy);
        }
    }
}
