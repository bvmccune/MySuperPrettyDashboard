package com.dashboard;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.common.MapBuilder;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.annotations.ReactProp;
import java.util.Map;

public final class SmartyNoteInkViewManager extends SimpleViewManager<SmartyNoteInkView> {
    @NonNull @Override public String getName() { return "SmartyNoteInkView"; }
    @NonNull @Override protected SmartyNoteInkView createViewInstance(@NonNull ThemedReactContext context) {
        return new SmartyNoteInkView(context);
    }
    @ReactProp(name = "initialStrokes")
    public void initialStrokes(SmartyNoteInkView view, @Nullable ReadableArray strokes) { view.setInitialStrokes(strokes); }
    @ReactProp(name = "clearToken", defaultInt = 0)
    public void clearToken(SmartyNoteInkView view, int token) { view.setClearToken(token); }
    @ReactProp(name = "enabled", defaultBoolean = true)
    public void enabled(SmartyNoteInkView view, boolean enabled) { view.setEnabled(enabled); }
    @ReactProp(name = "inkColor")
    public void inkColor(SmartyNoteInkView view, @Nullable String color) { view.setInkColor(color); }
    @Override public Map<String, Object> getExportedCustomDirectEventTypeConstants() {
        return MapBuilder.of("topStrokesChange", MapBuilder.of("registrationName", "onStrokesChange"));
    }
}
