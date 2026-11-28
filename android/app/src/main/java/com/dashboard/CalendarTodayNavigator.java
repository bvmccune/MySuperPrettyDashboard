package com.dashboard;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.UiAutomation;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Resources;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Selects Today through the native Calendar's own control, without replacing its task,
 * changing its database, granting permissions, or changing hidden-API policy.
 *
 * Verified against Calendar 1.00.532 from official Chauvet 3.31.45 and the user's APK:
 * SHA256 91ab63691585af2a3f90dd5f9d4850e6d87afbb346a759068bd601aff670b0e0.
 * MainActivity ignores date intents; its process-static date survives task recreation.
 * Month/week use id/today; DayFragment overlays that toolbar and uses id/right_one.
 *
 * The existing Supernote PluginHost has android.uid.system. This narrowly scoped
 * Android 11 integration checks that existing identity/permission and resolves ALL
 * connection/cleanup access before opening a session. Ordinary APKs fail preflight.
 */
@SuppressWarnings("deprecation") // Android 11 still pools AccessibilityNodeInfo; recycle every owned node.
public final class CalendarTodayNavigator {
    private static final String PACKAGE = "com.ratta.supernote.calendar";
    private static final String HOST_PACKAGE = "com.ratta.supernote.pluginhost";
    private static final String ACTIVITY = PACKAGE + ".MainActivity";
    private static final String WINDOW_PERMISSION = "android.permission.RETRIEVE_WINDOW_CONTENT";
    private static final long PREPARED_TTL_MS = 15000;
    private static final long UI_TIMEOUT_MS = 6000;
    private static final int MAX_NODES = 1200;
    private static final Object LOCK = new Object();
    private static final CalendarTodayPolicy.Gate GATE = new CalendarTodayPolicy.Gate(PREPARED_TTL_MS);
    private static Prepared prepared;
    private static volatile boolean cleanupFailed;

    private CalendarTodayNavigator() {}

    public interface Callback {
        void onSuccess(String requestId, String viewMode);
        void onFailure(String code, String message);
    }

    /** Checks capability and reserves one request. No UI automation is connected here. */
    public static void prepare(Context suppliedContext, Callback callback) {
        final Context context = suppliedContext.getApplicationContext();
        final String id = UUID.randomUUID().toString();
        synchronized (LOCK) {
            if (!GATE.reserve(id, SystemClock.uptimeMillis())) {
                callback.onFailure("CALENDAR_BUSY", "Calendar navigation is already in progress.");
                return;
            }
            prepared = null;
        }
        Thread worker = new Thread(() -> {
            try {
                Prepared value = preflight(context, id);
                synchronized (LOCK) {
                    if (!GATE.ready(id, SystemClock.uptimeMillis())) {
                        throw failure("CALENDAR_REQUEST_EXPIRED", "Please tap Calendar again.");
                    }
                    prepared = value;
                }
                callback.onSuccess(id, "prepared");
            } catch (Throwable error) {
                release(id);
                report(callback, error, "CALENDAR_UNAVAILABLE",
                        "This device could not prepare Calendar navigation.");
            }
        }, "SmartyNoteCalendarPreflight");
        try {
            worker.start();
        } catch (Throwable error) {
            release(id);
            report(callback, error, "CALENDAR_UNAVAILABLE", "Calendar navigation could not start.");
        }
    }

    /** Call only AFTER PluginManager.closePluginView() has accepted dismissal. */
    public static void navigate(Context suppliedContext, String requestId, Callback callback) {
        final Context context = suppliedContext.getApplicationContext();
        final Prepared value;
        synchronized (LOCK) {
            if (prepared == null || !prepared.id.equals(requestId)
                    || !GATE.begin(requestId, SystemClock.uptimeMillis())) {
                callback.onFailure("CALENDAR_REQUEST_EXPIRED", "Please tap Calendar again.");
                return;
            }
            value = prepared;
            prepared = null;
        }
        try {
            new Thread(() -> run(context, value, callback), "SmartyNoteCalendarToday").start();
        } catch (Throwable error) {
            release(requestId);
            report(callback, error, "CALENDAR_UNAVAILABLE", "Calendar navigation could not start.");
        }
    }

    public static void cancelPrepared(String requestId) {
        synchronized (LOCK) {
            GATE.cancel(requestId);
            if (prepared != null && prepared.id.equals(requestId)) prepared = null;
        }
    }

    private static Prepared preflight(Context context, String id) throws Exception {
        if (cleanupFailed) {
            throw failure("CALENDAR_CLEANUP_FAILED",
                    "Restart your Supernote before trying Calendar navigation again.");
        }
        if (Build.VERSION.SDK_INT != 30 || Process.myUid() != 1000
                || context.checkPermission(WINDOW_PERMISSION, Process.myPid(), Process.myUid())
                != PackageManager.PERMISSION_GRANTED) {
            throw failure("CALENDAR_HOST_UNSUPPORTED",
                    "Opening Calendar to Today requires the supported Supernote plugin host.");
        }
        PackageManager pm = context.getPackageManager();
        ApplicationInfo host = pm.getApplicationInfo(HOST_PACKAGE, 0);
        if (host.uid != Process.myUid()
                || (host.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) == 0
                || pm.checkSignatures("android", HOST_PACKAGE) != PackageManager.SIGNATURE_MATCH) {
            throw failure("CALENDAR_HOST_UNSUPPORTED",
                    "Opening Calendar to Today requires the supported Supernote plugin host.");
        }
        PackageInfo pkg = pm.getPackageInfo(PACKAGE, 0);
        if (pkg.getLongVersionCode() != 100532 || pkg.applicationInfo == null
                || pkg.applicationInfo.uid != Process.myUid()) {
            throw failure("CALENDAR_VERSION_UNSUPPORTED",
                    "This native Calendar version has not been verified for Today navigation.");
        }
        ActivityInfo activity = pm.getActivityInfo(new ComponentName(PACKAGE, ACTIVITY), 0);
        if (!activity.exported || !activity.enabled || !pkg.applicationInfo.enabled) {
            throw failure("CALENDAR_UNAVAILABLE", "The native Calendar is not available.");
        }
        Resources resources = pm.getResourcesForApplication(PACKAGE);
        int todayId = resources.getIdentifier("today", "string", PACKAGE);
        if (todayId == 0) throw failure("CALENDAR_UNAVAILABLE", "Calendar's Today control is unavailable.");
        String today = resources.getString(todayId).trim();
        if (today.isEmpty()) throw failure("CALENDAR_UNAVAILABLE", "Calendar's Today control is unavailable.");
        return new Prepared(id, today, Access.resolve());
    }

    private static void run(Context context, Prepared value, Callback callback) {
        Session session = new Session(value.access);
        Throwable error = null;
        String mode = null;
        boolean clean;
        try {
            session.connect();
            launch(context);
            mode = clickToday(session.automation, value.today);
        } catch (Throwable caught) {
            error = caught;
        } finally {
            // No timer or another thread attempts cleanup while connect is still running.
            clean = session.close();
            if (!clean) cleanupFailed = true;
            release(value.id);
        }
        if (!clean) {
            callback.onFailure("CALENDAR_CLEANUP_FAILED",
                    "Calendar navigation could not finish cleanly. Restart your Supernote before trying again.");
        } else if (error != null) {
            report(callback, error, "CALENDAR_TODAY_FAILED",
                    "Calendar opened, but selecting Today could not be confirmed.");
        } else {
            // This means the exact native handler accepted ACTION_CLICK. The month/week
            // canvas does not expose its selected date for independent visual verification.
            callback.onSuccess(value.id, mode);
        }
    }

    private static void launch(Context context) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicBoolean pending = new AtomicBoolean(true);
        AtomicReference<Throwable> error = new AtomicReference<>();
        boolean posted = new Handler(Looper.getMainLooper()).post(() -> {
            if (!pending.compareAndSet(true, false)) return;
            try {
                Intent intent = new Intent(Intent.ACTION_MAIN);
                intent.addCategory(Intent.CATEGORY_LAUNCHER);
                intent.setComponent(new ComponentName(PACKAGE, ACTIVITY));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(intent);
            } catch (Throwable caught) {
                error.set(caught);
            } finally {
                done.countDown();
            }
        });
        if (!posted || !done.await(2500, TimeUnit.MILLISECONDS)) {
            pending.set(false); // A delayed main-queue callback must not launch later.
            throw failure("CALENDAR_LAUNCH_FAILED", "The native Calendar did not open in time.");
        }
        if (error.get() != null) throw failure("CALENDAR_LAUNCH_FAILED", "The native Calendar could not open.");
    }

    private static String clickToday(UiAutomation automation, String today) throws Exception {
        long deadline = SystemClock.uptimeMillis() + UI_TIMEOUT_MS;
        String previous = "";
        int stableWindow = -1;
        boolean sawCalendar = false;
        while (SystemClock.uptimeMillis() < deadline) {
            AccessibilityNodeInfo root = automation.getRootInActiveWindow();
            if (root == null) {
                previous = "";
                pause();
                continue;
            }
            if (!PACKAGE.contentEquals(safe(root.getPackageName()))) {
                root.recycle();
                if (sawCalendar) throw failure("CALENDAR_WINDOW_CHANGED", "Calendar navigation was interrupted.");
                previous = "";
                pause();
                continue;
            }
            sawCalendar = true;
            try (Snapshot snapshot = Snapshot.read(root, today, deadline)) {
                CalendarTodayPolicy.Selection selection = CalendarTodayPolicy.select(snapshot.policy);
                if (selection.blocked) {
                    throw failure("CALENDAR_VIEW_BLOCKED",
                            "Finish or close the open Calendar editor or dialog, then tap Calendar again.");
                }
                if (selection.target >= 0) {
                    AccessibilityNodeInfo target = snapshot.nodes.get(selection.target);
                    String identity = selection.mode + ":" + target.getViewIdResourceName();
                    int window = target.getWindowId();
                    if (identity.equals(previous) && window == stableWindow) {
                        if (!target.refresh() || !validTarget(target, today)) {
                            throw failure("CALENDAR_WINDOW_CHANGED", "Calendar navigation was interrupted.");
                        }
                        AccessibilityNodeInfo currentRoot = automation.getRootInActiveWindow();
                        boolean stillActive = currentRoot != null
                                && currentRoot.getWindowId() == window
                                && PACKAGE.contentEquals(safe(currentRoot.getPackageName()));
                        if (currentRoot != null) currentRoot.recycle();
                        if (!stillActive) throw failure("CALENDAR_WINDOW_CHANGED", "Calendar navigation was interrupted.");
                        // One action attempt only. Never guess another control or coordinates.
                        if (!target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                            throw failure("CALENDAR_CLICK_REJECTED", "Calendar did not accept its Today action.");
                        }
                        return selection.mode;
                    }
                    previous = identity;
                    stableWindow = window;
                } else {
                    previous = "";
                }
            }
            pause();
        }
        throw failure("CALENDAR_TODAY_TIMEOUT", "Calendar's Today control did not become available in time.");
    }

    private static boolean validTarget(AccessibilityNodeInfo node, String today) {
        String id = node.getViewIdResourceName();
        return PACKAGE.contentEquals(safe(node.getPackageName()))
                && (idEquals(id, "today") || idEquals(id, "right_one"))
                && node.isVisibleToUser() && node.isEnabled() && node.isClickable()
                && today.equals(safe(node.getText()).trim());
    }

    private static boolean idEquals(String id, String leaf) {
        return (CalendarTodayPolicy.PREFIX + leaf).equals(id);
    }
    private static String safe(CharSequence value) { return value == null ? "" : value.toString(); }
    private static void pause() throws InterruptedException { Thread.sleep(120); }

    private static void release(String id) {
        synchronized (LOCK) {
            GATE.finish(id);
            if (prepared != null && prepared.id.equals(id)) prepared = null;
        }
    }

    private static NavigationFailure failure(String code, String message) {
        return new NavigationFailure(code, message);
    }

    private static void report(Callback callback, Throwable error, String code, String message) {
        Throwable cause = unwrap(error);
        if (cause instanceof NavigationFailure) {
            NavigationFailure failure = (NavigationFailure) cause;
            callback.onFailure(failure.code, failure.getMessage());
        } else {
            // Never include a UI tree, event text or arbitrary framework exception in diagnostics.
            callback.onFailure(code, message);
        }
    }

    private static Throwable unwrap(Throwable error) {
        while (error instanceof InvocationTargetException && error.getCause() != null) error = error.getCause();
        return error;
    }

    private static final class NavigationFailure extends Exception {
        private static final long serialVersionUID = 1L;
        final String code;
        NavigationFailure(String code, String message) { super(message); this.code = code; }
    }

    private static final class Prepared {
        final String id, today;
        final Access access;
        Prepared(String id, String today, Access access) { this.id = id; this.today = today; this.access = access; }
    }

    /** Keeps only control metadata in the pure policy; event/title text is never copied. */
    private static final class Snapshot implements AutoCloseable {
        final List<AccessibilityNodeInfo> nodes = new ArrayList<>();
        final List<CalendarTodayPolicy.Node> policy = new ArrayList<>();
        final List<Integer> parents = new ArrayList<>();

        static Snapshot read(AccessibilityNodeInfo root, String today, long deadline) throws Exception {
            Snapshot result = new Snapshot();
            result.nodes.add(root);
            result.parents.add(-1);
            try {
                for (int i = 0; i < result.nodes.size(); i++) {
                    if (SystemClock.uptimeMillis() >= deadline || result.nodes.size() > MAX_NODES) {
                        throw failure("CALENDAR_TODAY_TIMEOUT", "Calendar's view could not be inspected in time.");
                    }
                    AccessibilityNodeInfo node = result.nodes.get(i);
                    String id = node.getViewIdResourceName();
                    boolean owned = PACKAGE.contentEquals(safe(node.getPackageName()));
                    boolean visible = node.isVisibleToUser();
                    boolean candidate = idEquals(id, "today") || idEquals(id, "right_one");
                    result.policy.add(new CalendarTodayPolicy.Node(id, result.parents.get(i), owned,
                            visible, node.isEnabled(), node.isClickable(),
                            owned && candidate && today.equals(safe(node.getText()).trim())));
                    if (!owned || !visible) continue;
                    int childCount = node.getChildCount();
                    for (int c = 0; c < childCount; c++) {
                        if (SystemClock.uptimeMillis() >= deadline || result.nodes.size() >= MAX_NODES) {
                            throw failure("CALENDAR_TODAY_TIMEOUT", "Calendar's view could not be inspected in time.");
                        }
                        AccessibilityNodeInfo child = node.getChild(c);
                        if (child != null) {
                            result.nodes.add(child);
                            result.parents.add(i);
                        }
                    }
                }
                return result;
            } catch (Throwable error) {
                result.close();
                throw error;
            }
        }

        @Override public void close() { for (AccessibilityNodeInfo node : nodes) node.recycle(); }
    }

    private static final class Access {
        Constructor<?> connectionConstructor, automationConstructor;
        Method connect, disconnect, connectionDisconnect, unregister;
        Field remoteThread, client;
        Object manager;

        static Access resolve() throws Exception {
            Access access = new Access();
            Class<?> connectionType = Class.forName("android.app.UiAutomationConnection");
            Class<?> connectionInterface = Class.forName("android.app.IUiAutomationConnection");
            Class<?> clientType = Class.forName("android.accessibilityservice.IAccessibilityServiceClient");
            Class<?> managerType = Class.forName("android.view.accessibility.IAccessibilityManager");
            access.connectionConstructor = connectionType.getConstructor();
            access.automationConstructor = UiAutomation.class.getConstructor(Looper.class, connectionInterface);
            access.connect = UiAutomation.class.getMethod("connect", int.class);
            access.disconnect = UiAutomation.class.getMethod("disconnect");
            access.connectionDisconnect = connectionType.getMethod("disconnect");
            access.remoteThread = UiAutomation.class.getDeclaredField("mRemoteCallbackThread");
            access.client = UiAutomation.class.getDeclaredField("mClient");
            access.remoteThread.setAccessible(true);
            access.client.setAccessible(true);
            access.unregister = managerType.getMethod("unregisterUiTestAutomationService", clientType);
            Object binder = Class.forName("android.os.ServiceManager")
                    .getMethod("getService", String.class).invoke(null, Context.ACCESSIBILITY_SERVICE);
            access.manager = Class.forName("android.view.accessibility.IAccessibilityManager$Stub")
                    .getMethod("asInterface", IBinder.class).invoke(null, binder);
            if (access.manager == null) throw failure("CALENDAR_UNAVAILABLE", "Calendar navigation is unavailable.");
            return access;
        }
    }

    private static final class Session {
        final Access access;
        final HandlerThread callbackThread = new HandlerThread("SmartyNoteCalendarCallbacks");
        Object connection;
        UiAutomation automation;

        Session(Access access) { this.access = access; }

        void connect() throws Exception {
            callbackThread.start();
            connection = access.connectionConstructor.newInstance();
            automation = (UiAutomation) access.automationConstructor.newInstance(callbackThread.getLooper(), connection);
            access.connect.invoke(automation, UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
            AccessibilityServiceInfo info = automation.getServiceInfo();
            if (info == null) throw failure("CALENDAR_UNAVAILABLE", "Calendar navigation could not connect.");
            info.packageNames = new String[]{PACKAGE};
            info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
                    | AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED | AccessibilityEvent.TYPE_VIEW_CLICKED;
            info.flags |= AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS
                    | AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
            automation.setServiceInfo(info);
        }

        boolean close() {
            HandlerThread capturedInternal = null;
            Object capturedClient = null;
            boolean captured = true;
            try {
                capturedInternal = automation == null ? null : (HandlerThread) access.remoteThread.get(automation);
                capturedClient = automation == null ? null : access.client.get(automation);
            } catch (Exception error) {
                // Do not skip normal disconnection if unexpectedly unable to inspect a field.
                captured = false;
            }
            final HandlerThread internal = capturedInternal;
            final Object ownClient = capturedClient;
            final boolean capturedOwnership = captured;
            boolean clean = CalendarTodayPolicy.cleanup(
                    () -> { if (automation != null) access.disconnect.invoke(automation); return true; },
                    () -> { if (connection != null) access.connectionDisconnect.invoke(connection); return true; },
                    () -> {
                        if (ownClient == null) return capturedOwnership;
                        try {
                            access.unregister.invoke(access.manager, ownClient);
                            return true;
                        } catch (InvocationTargetException error) {
                            Throwable cause = unwrap(error);
                            // Android 11 checks exact client Binder identity before unregistering.
                            // "not registered" confirms OUR client is absent, including when an
                            // unrelated existing automation caused our registration to fail.
                            return cause instanceof IllegalStateException && cause.getMessage() != null
                                    && cause.getMessage().startsWith("UiAutomationService ")
                                    && cause.getMessage().endsWith(" not registered!");
                        }
                    },
                    () -> stop(internal),
                    () -> stop(callbackThread));
            return clean && capturedOwnership;
        }

        private static boolean stop(HandlerThread thread) {
            if (thread == null || !thread.isAlive()) return true;
            thread.quit(); // Mirrors Android 11's own UiAutomation.disconnect cleanup.
            try { thread.join(600); } catch (InterruptedException error) { Thread.currentThread().interrupt(); }
            return !thread.isAlive();
        }
    }
}
