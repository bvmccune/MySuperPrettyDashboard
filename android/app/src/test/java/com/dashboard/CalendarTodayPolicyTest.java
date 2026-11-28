package com.dashboard;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Run with scripts/test-calendar-navigation.sh; no Android runtime or test library needed. */
public final class CalendarTodayPolicyTest {
    private static int checks;

    public static void main(String[] args) {
        monthSelection();
        dayOverlayTakesPriority();
        editorsAndDialogsBlockUnderlyingControls();
        controlIdentityIsStrict();
        requestReservations();
        cleanupPaths();
        System.out.println("Calendar navigation policy: " + checks + " assertions passed");
    }

    private static void monthSelection() {
        CalendarTodayPolicy.Selection result = CalendarTodayPolicy.select(month());
        equal(2, result.target, "normal month/week selects actual toolbar Today");
        equal("month_or_week", result.mode, "native view preserved");
    }

    private static void dayOverlayTakesPriority() {
        List<CalendarTodayPolicy.Node> nodes = day();
        CalendarTodayPolicy.Selection result = CalendarTodayPolicy.select(nodes);
        equal(6, result.target, "day button wins even though underlying Today is visible");
        equal("day", result.mode, "day mode is explicitly selected");
        nodes.set(6, node("right_one", 4, true, true, true, true, false));
        blocked(nodes, "wrong day label never falls through to underlying month Today");
        nodes = day();
        nodes.add(node("right_one", 4));
        blocked(nodes, "ambiguous duplicate day button rejected");
    }

    private static void editorsAndDialogsBlockUnderlyingControls() {
        for (String id : Arrays.asList("event_title", "event_confirm", "event_cancel",
                "day_details_view", "day_details_list_view")) {
            List<CalendarTodayPolicy.Node> nodes = day();
            nodes.add(node(id, 4));
            blocked(nodes, "visible " + id + " blocks action");
        }
        List<CalendarTodayPolicy.Node> nodes = month();
        nodes.add(node("unknown_overlay", 3));
        blocked(nodes, "unknown overlay is preserved");
        nodes = day();
        nodes.add(node("second_overlay", 3));
        blocked(nodes, "second overlay over day is preserved");
        nodes = day();
        nodes.add(node("day_details_view", 4, true, false, true, true, false));
        equal(6, CalendarTodayPolicy.select(nodes).target, "hidden day detail view does not block");
        List<CalendarTodayPolicy.Node> dialog = new ArrayList<>();
        dialog.add(node("dialog_root", -1));
        dialog.add(node("today", 0));
        equal(-1, CalendarTodayPolicy.select(dialog).target,
                "dialog with Today-like control is not a calendar screen");
    }

    private static void controlIdentityIsStrict() {
        List<CalendarTodayPolicy.Node> nodes = month();
        nodes.set(0, node("root", -1, false, true, true, false, false));
        equal(-1, CalendarTodayPolicy.select(nodes).target, "foreign active window ignored");
        nodes = month();
        nodes.set(2, node("today", 1, false, true, true, true, true));
        equal(-1, CalendarTodayPolicy.select(nodes).target, "foreign child cannot be clicked");
        nodes = month();
        nodes.set(2, node("today", 1, true, true, false, true, true));
        blocked(nodes, "disabled control rejected");
        nodes = month();
        nodes.set(2, node("today", 1, true, true, true, false, true));
        blocked(nodes, "nonclickable control rejected");
        nodes = month();
        nodes.set(2, node("today", 1, true, true, true, true, false));
        blocked(nodes, "localized label must match native string resource");
        nodes = month();
        nodes.set(2, node("today", 1, true, false, true, true, true));
        equal(-1, CalendarTodayPolicy.select(nodes).target, "hidden control rejected");
        nodes = month();
        nodes.set(2, node("other_button", 1));
        equal(-1, CalendarTodayPolicy.select(nodes).target, "text alone cannot select control");
        nodes = month();
        nodes.add(node("today", 1));
        blocked(nodes, "ambiguous toolbar candidates rejected");
        nodes = month();
        nodes.add(node("view_container", 0));
        blocked(nodes, "ambiguous overlay containers rejected");
    }

    private static void requestReservations() {
        CalendarTodayPolicy.Gate gate = new CalendarTodayPolicy.Gate(15000);
        check(gate.reserve("first", 100), "first request reserves");
        check(!gate.reserve("double", 101), "double tap rejected while preparing");
        check(!gate.begin("first", 102), "cannot run before preflight complete");
        check(gate.ready("first", 103), "preflight marks prepared");
        check(!gate.begin("wrong", 104), "wrong token rejected");
        check(gate.begin("first", 105), "prepared token starts once");
        check(!gate.begin("first", 106), "token cannot start twice");
        gate.cancel("first");
        check(!gate.reserve("second", 20000), "running session neither expires nor cancels concurrently");
        gate.finish("wrong");
        check(!gate.reserve("second", 20001), "stale completion cannot clear another request");
        gate.finish("first");
        check(gate.reserve("second", 20002), "finally releases finished request");
        gate.cancel("second");
        check(gate.reserve("third", 20003), "cancelled preflight releases reservation");
        check(!gate.ready("third", 35003), "expired reservation cannot become ready");
        check(gate.reserve("fourth", 35004), "stale reservation expires without live session");
        gate.finish("third");
        check(gate.ready("fourth", 35005), "late old completion preserves current request");
        check(!gate.begin("fourth", 50004), "expired prepared request never launches");
    }

    private static void cleanupPaths() {
        List<String> calls = new ArrayList<>();
        Thread owner = Thread.currentThread();
        check(CalendarTodayPolicy.cleanup(
                step(calls, "normal", true, owner), step(calls, "connection", true, owner),
                step(calls, "owned", true, owner), step(calls, "internal", true, owner),
                step(calls, "external", true, owner)), "normal session cleans up");
        equal(Arrays.asList("normal", "internal", "external"), calls, "normal disconnect order");

        calls.clear();
        check(CalendarTodayPolicy.cleanup(
                throwing(calls, "not-connected", owner), step(calls, "connection", true, owner),
                step(calls, "owned", true, owner), step(calls, "internal", true, owner),
                step(calls, "external", true, owner)), "connect timeout still unregisters via owned connection");
        equal(Arrays.asList("not-connected", "connection", "internal", "external"), calls,
                "timeout releases both threads after unlink");

        calls.clear();
        check(CalendarTodayPolicy.cleanup(
                throwing(calls, "not-connected", owner), throwing(calls, "already-disconnected", owner),
                step(calls, "owned-client-confirmed-absent", true, owner),
                step(calls, "internal", true, owner), step(calls, "external", true, owner)),
                "registration rejection safely confirms own client absent");
        equal(Arrays.asList("not-connected", "already-disconnected", "owned-client-confirmed-absent",
                "internal", "external"), calls, "registration failure fallback order");

        calls.clear();
        check(CalendarTodayPolicy.cleanup(
                throwing(calls, "normal-failed", owner), throwing(calls, "connection-failed", owner),
                step(calls, "owned-unregister", true, owner), step(calls, "internal", true, owner),
                step(calls, "external", true, owner)), "partial disconnect uses exact owned-client fallback");

        calls.clear();
        check(!CalendarTodayPolicy.cleanup(
                throwing(calls, "normal-failed", owner), throwing(calls, "connection-failed", owner),
                throwing(calls, "owned-failed", owner), throwing(calls, "internal-failed", owner),
                step(calls, "external", true, owner)), "unresolved cleanup never reports success");
        equal(Arrays.asList("normal-failed", "connection-failed", "owned-failed", "internal-failed",
                "external"), calls, "every cleanup attempted despite exceptions");
    }

    private static CalendarTodayPolicy.CleanupStep step(List<String> calls, String name, boolean result, Thread owner) {
        return () -> { equal(owner, Thread.currentThread(), "cleanup remains on session owner thread");
            calls.add(name); return result; };
    }
    private static CalendarTodayPolicy.CleanupStep throwing(List<String> calls, String name, Thread owner) {
        return () -> { equal(owner, Thread.currentThread(), "failure cleanup remains sequential");
            calls.add(name); throw new IllegalStateException(name); };
    }
    private static List<CalendarTodayPolicy.Node> month() {
        return new ArrayList<>(Arrays.asList(node("root", -1), node("top_bar_view", 0),
                node("today", 1), node("view_container", 0)));
    }
    private static List<CalendarTodayPolicy.Node> day() {
        List<CalendarTodayPolicy.Node> nodes = month();
        nodes.add(node("day_root", 3));
        nodes.add(node("day_calendar_view", 4));
        nodes.add(node("right_one", 4));
        return nodes;
    }
    private static CalendarTodayPolicy.Node node(String id, int parent) {
        return node(id, parent, true, true, true, true, true);
    }
    private static CalendarTodayPolicy.Node node(String id, int parent, boolean owned, boolean visible,
                                                  boolean enabled, boolean clickable, boolean label) {
        return new CalendarTodayPolicy.Node(CalendarTodayPolicy.PREFIX + id, parent,
                owned, visible, enabled, clickable, label);
    }
    private static void blocked(List<CalendarTodayPolicy.Node> nodes, String why) {
        CalendarTodayPolicy.Selection selection = CalendarTodayPolicy.select(nodes);
        check(selection.blocked && selection.target == -1, why);
    }
    private static void check(boolean condition, String why) {
        checks++;
        if (!condition) throw new AssertionError(why);
    }
    private static void equal(Object expected, Object actual, String why) {
        check(expected.equals(actual), why + " (expected " + expected + ", got " + actual + ")");
    }
}
