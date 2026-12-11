package com.dashboard;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewParent;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.ReactContext;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.uimanager.PixelUtil;
import com.facebook.react.uimanager.events.RCTEventEmitter;

import java.util.ArrayList;
import java.util.List;

/** Native pen surface: captures the pointer before a surrounding pane can scroll. */
public final class SmartyNoteInkView extends View {
    private final InkStrokeBuffer buffer = new InkStrokeBuffer();
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private int pointerId = MotionEvent.INVALID_POINTER_ID;
    private int clearToken = 0;

    public SmartyNoteInkView(ReactContext context) {
        super(context);
        setBackgroundColor(Color.TRANSPARENT);
        setFocusable(true);
        paint.setColor(Color.BLACK);
        paint.setStrokeWidth(PixelUtil.toPixelFromDIP(2.5f));
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
    }

    public void setInkColor(String color) {
        try { paint.setColor(color == null ? Color.BLACK : Color.parseColor(color)); }
        catch (IllegalArgumentException ignored) { paint.setColor(Color.BLACK); }
        invalidate();
    }

    public void setInitialStrokes(ReadableArray value) {
        if (buffer.isDrawing()) return;
        List<List<InkStrokeBuffer.Point>> strokes = new ArrayList<>();
        if (value != null) for (int i = 0; i < value.size(); i++) {
            ReadableMap stroke = value.getMap(i);
            if (stroke == null || !stroke.hasKey("points")) continue;
            ReadableArray points = stroke.getArray("points");
            List<InkStrokeBuffer.Point> copy = new ArrayList<>();
            if (points != null) for (int j = 0; j < points.size(); j++) {
                ReadableMap point = points.getMap(j);
                if (point != null && point.hasKey("x") && point.hasKey("y")) {
                    copy.add(new InkStrokeBuffer.Point((float) point.getDouble("x"), (float) point.getDouble("y")));
                }
            }
            strokes.add(copy);
        }
        buffer.restore(strokes);
        invalidate();
    }

    public void setClearToken(int token) {
        if (token == clearToken) return;
        clearToken = token;
        buffer.clear();
        releasePointer();
        invalidate();
        emitStrokes();
    }

    @Override public void setEnabled(boolean enabled) {
        super.setEnabled(enabled);
        if (!enabled && buffer != null && buffer.isDrawing()) {
            buffer.cancel();
            releasePointer();
            invalidate();
            emitStrokes();
        }
    }

    private float dipX(float value) { return PixelUtil.toDIPFromPixel(Math.max(0, Math.min(getWidth(), value))); }
    private float dipY(float value) { return PixelUtil.toDIPFromPixel(Math.max(0, Math.min(getHeight(), value))); }
    private void holdPointer() {
        ViewParent parent = getParent();
        if (parent != null) parent.requestDisallowInterceptTouchEvent(true);
    }
    private void releasePointer() {
        pointerId = MotionEvent.INVALID_POINTER_ID;
        ViewParent parent = getParent();
        if (parent != null) parent.requestDisallowInterceptTouchEvent(false);
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        if (!isEnabled()) return true;
        int action = event.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN) {
            pointerId = event.getPointerId(0);
            holdPointer();
            buffer.begin(dipX(event.getX(0)), dipY(event.getY(0)));
            invalidate();
            emitStrokes();
            return true;
        }
        if (pointerId == MotionEvent.INVALID_POINTER_ID) return true;
        holdPointer();
        int pointerIndex = event.findPointerIndex(pointerId);
        if (action == MotionEvent.ACTION_CANCEL || pointerIndex < 0) {
            buffer.cancel();
            releasePointer();
            invalidate();
            emitStrokes();
            return true;
        }
        if (action == MotionEvent.ACTION_MOVE || action == MotionEvent.ACTION_UP ||
                (action == MotionEvent.ACTION_POINTER_UP && event.getPointerId(event.getActionIndex()) == pointerId)) {
            for (int i = 0; i < event.getHistorySize(); i++) {
                buffer.append(dipX(event.getHistoricalX(pointerIndex, i)), dipY(event.getHistoricalY(pointerIndex, i)));
            }
            buffer.append(dipX(event.getX(pointerIndex)), dipY(event.getY(pointerIndex)));
            boolean finished = action != MotionEvent.ACTION_MOVE;
            if (finished) {
                buffer.finish(dipX(event.getX(pointerIndex)), dipY(event.getY(pointerIndex)));
                releasePointer();
                performClick();
            }
            invalidate();
            if (finished) emitStrokes();
        }
        // Additional fingers never replace the active pointer or turn a page.
        return true;
    }

    @Override public boolean performClick() { super.performClick(); return true; }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        for (List<InkStrokeBuffer.Point> stroke : buffer.strokes()) {
            if (stroke.isEmpty()) continue;
            InkStrokeBuffer.Point first = stroke.get(0);
            float x = PixelUtil.toPixelFromDIP(first.x), y = PixelUtil.toPixelFromDIP(first.y);
            if (stroke.size() == 1) {
                paint.setStyle(Paint.Style.FILL);
                canvas.drawCircle(x, y, paint.getStrokeWidth() / 2, paint);
            } else {
                paint.setStyle(Paint.Style.STROKE);
                Path path = new Path();
                path.moveTo(x, y);
                for (int i = 1; i < stroke.size(); i++) {
                    InkStrokeBuffer.Point point = stroke.get(i);
                    path.lineTo(PixelUtil.toPixelFromDIP(point.x), PixelUtil.toPixelFromDIP(point.y));
                }
                canvas.drawPath(path, paint);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void emitStrokes() {
        if (getId() == NO_ID) return;
        WritableArray strokes = Arguments.createArray();
        for (List<InkStrokeBuffer.Point> stroke : buffer.strokes()) {
            WritableArray points = Arguments.createArray();
            for (InkStrokeBuffer.Point point : stroke) {
                WritableMap p = Arguments.createMap();
                p.putDouble("x", point.x); p.putDouble("y", point.y);
                points.pushMap(p);
            }
            WritableMap s = Arguments.createMap(); s.putArray("points", points); strokes.pushMap(s);
        }
        WritableMap payload = Arguments.createMap();
        payload.putArray("strokes", strokes);
        payload.putBoolean("isDrawing", buffer.isDrawing());
        payload.putDouble("width", PixelUtil.toDIPFromPixel(getWidth()));
        payload.putDouble("height", PixelUtil.toDIPFromPixel(getHeight()));
        ((ReactContext) getContext()).getJSModule(RCTEventEmitter.class)
                .receiveEvent(getId(), "topStrokesChange", payload);
    }

    @Override protected void onDetachedFromWindow() {
        buffer.cancel();
        releasePointer();
        super.onDetachedFromWindow();
    }
}
