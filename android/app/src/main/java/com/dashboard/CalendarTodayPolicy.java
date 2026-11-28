package com.dashboard;

import java.util.List;

/** Pure policy used by the Android navigator and dependency-free JVM tests. */
final class CalendarTodayPolicy {
    static final String PREFIX = "com.ratta.supernote.calendar:id/";

    static final class Node {
        final String id;
        final int parent;
        final boolean owned, visible, enabled, clickable, todayLabel;

        Node(String id, int parent, boolean owned, boolean visible,
             boolean enabled, boolean clickable, boolean todayLabel) {
            this.id = id;
            this.parent = parent;
            this.owned = owned;
            this.visible = visible;
            this.enabled = enabled;
            this.clickable = clickable;
            this.todayLabel = todayLabel;
        }
    }

    static final class Selection {
        final int target;
        final String mode;
        final boolean blocked;

        private Selection(int target, String mode, boolean blocked) {
            this.target = target;
            this.mode = mode;
            this.blocked = blocked;
        }

        static Selection waitForWindow() { return new Selection(-1, "", false); }
        static Selection blocked() { return new Selection(-1, "", true); }
        static Selection target(int index, String mode) {
            return new Selection(index, mode, false);
        }
    }

    static Selection select(List<Node> nodes) {
        if (nodes.isEmpty() || !nodes.get(0).owned) return Selection.waitForWindow();
        // These can sit over otherwise accessible calendar controls. In particular,
        // Manta does not hide its main toolbar when displaying DayFragment.
        for (Node n : nodes) {
            if (n.owned && n.visible && (is(n, "event_title") || is(n, "event_confirm")
                    || is(n, "event_cancel") || is(n, "day_details_view")
                    || is(n, "day_details_list_view"))) return Selection.blocked();
        }
        int container = uniqueVisible(nodes, "view_container", -1);
        if (container == -2) return Selection.blocked();
        if (container < 0) return Selection.waitForWindow();
        int visibleChildren = 0;
        for (Node n : nodes) {
            if (n.parent == container && n.owned && n.visible) visibleChildren++;
        }
        if (visibleChildren > 0) {
            // Only the exact day-view structure is supported inside this overlay.
            // Settings, editors, detail sheets and unknown overlays remain intact.
            if (visibleChildren != 1
                    || uniqueVisible(nodes, "day_calendar_view", container) < 0) {
                return Selection.blocked();
            }
            return candidate(nodes, "right_one", container, "day");
        }
        int bar = uniqueVisible(nodes, "top_bar_view", -1);
        if (bar < 0) return bar == -2 ? Selection.blocked() : Selection.waitForWindow();
        return candidate(nodes, "today", bar, "month_or_week");
    }

    private static Selection candidate(List<Node> nodes, String id, int ancestor, String mode) {
        int index = uniqueVisible(nodes, id, ancestor);
        if (index < 0) return index == -2 ? Selection.blocked() : Selection.waitForWindow();
        Node n = nodes.get(index);
        if (!n.enabled || !n.clickable || !n.todayLabel) return Selection.blocked();
        return Selection.target(index, mode);
    }

    private static int uniqueVisible(List<Node> nodes, String id, int ancestor) {
        int match = -1;
        for (int i = 0; i < nodes.size(); i++) {
            Node n = nodes.get(i);
            if (n.owned && n.visible && is(n, id)
                    && (ancestor < 0 || descendsFrom(nodes, i, ancestor))) {
                if (match >= 0) return -2;
                match = i;
            }
        }
        return match;
    }

    private static boolean descendsFrom(List<Node> nodes, int index, int ancestor) {
        for (int remaining = nodes.size(); remaining > 0; remaining--) {
            int parent = nodes.get(index).parent;
            if (parent == ancestor) return true;
            if (parent < 0 || parent >= nodes.size() || parent == index) return false;
            index = parent;
        }
        return false;
    }

    private static boolean is(Node node, String id) { return (PREFIX + id).equals(node.id); }

    /** Reservation expires before navigation; a running session can only end in finally. */
    static final class Gate {
        private final long ttl;
        private String request;
        private long reservedAt;
        private int state; // 0 idle, 1 preparing, 2 prepared, 3 running

        Gate(long ttl) { this.ttl = ttl; }

        synchronized boolean reserve(String id, long now) {
            if (state != 0 && !(state != 3 && now - reservedAt >= ttl)) return false;
            request = id;
            reservedAt = now;
            state = 1;
            return true;
        }

        synchronized boolean ready(String id, long now) {
            if (!matches(id) || state != 1 || now - reservedAt >= ttl) return false;
            state = 2;
            return true;
        }

        synchronized boolean begin(String id, long now) {
            if (!matches(id) || state != 2 || now - reservedAt >= ttl) return false;
            state = 3;
            return true;
        }

        synchronized void cancel(String id) {
            if (matches(id) && state != 3) clear();
        }

        synchronized void finish(String id) { if (matches(id)) clear(); }
        private boolean matches(String id) { return id != null && id.equals(request); }
        private void clear() { state = 0; request = null; }
    }

    interface CleanupStep { boolean run() throws Exception; }

    /** Runs on the session owner thread, after connect has returned or thrown. */
    static boolean cleanup(CleanupStep normalDisconnect, CleanupStep connectionDisconnect,
                           CleanupStep unregisterOwnedClient, CleanupStep stopInternal,
                           CleanupStep stopExternal) {
        boolean detached = attempt(normalDisconnect);
        if (!detached) detached = attempt(connectionDisconnect);
        if (!detached) detached = attempt(unregisterOwnedClient);
        // Never short-circuit one owned thread's release because another step failed.
        boolean internalStopped = attempt(stopInternal);
        boolean externalStopped = attempt(stopExternal);
        return detached && internalStopped && externalStopped;
    }

    private static boolean attempt(CleanupStep step) {
        try { return step.run(); } catch (Throwable ignored) { return false; }
    }
}
