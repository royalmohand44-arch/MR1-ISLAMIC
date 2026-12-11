package com.mr1islamic.app;

import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setupSafeAreaInsets();
        applySystemBars(true);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new SystemBarBridge(), "Mr1SystemBars");
            this.bridge.getWebView().addJavascriptInterface(new NativeBridge(), "Mr1Native");
        }
        handleOpenRoute(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleOpenRoute(intent);
    }

    private void handleOpenRoute(Intent intent) {
        if (intent == null || this.bridge == null || this.bridge.getWebView() == null) return;
        String route = intent.getStringExtra("openRoute");
        if (route == null || route.isEmpty()) return;
        final String targetHash = route.startsWith("/") ? "#" + route : "#/" + route;
        this.bridge.getWebView().post(() ->
            this.bridge.getWebView().evaluateJavascript(
                "window.location.hash=" + org.json.JSONObject.quote(targetHash) + ";",
                null
            )
        );
    }

    private void setupSafeAreaInsets() {
        View contentView = findViewById(android.R.id.content);
        if (contentView == null) return;
        ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, insets) -> {
            Insets bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(contentView);
    }

    private void applySystemBars(boolean isDark) {
        Window window = getWindow();
        if (window == null) return;
        int bgColor = isDark ? Color.parseColor("#0E1412") : Color.parseColor("#F6F4EC");
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        window.getDecorView().setBackgroundColor(bgColor);
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(bgColor);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    private class SystemBarBridge {
        @JavascriptInterface
        public void setTheme(final boolean isDark) {
            runOnUiThread(() -> applySystemBars(isDark));
        }
    }

    private class NativeBridge {
        @JavascriptInterface
        public boolean canDrawOverlays() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
            return Settings.canDrawOverlays(MainActivity.this);
        }

        @JavascriptInterface
        public void requestOverlayPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
                try {
                    Intent intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName())
                    );
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                    try {
                        Intent fallback = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
                        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(fallback);
                    } catch (Exception ignored2) {}
                }
            });
        }

        @JavascriptInterface
        public boolean canScheduleExactAlarms() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            return am == null || am.canScheduleExactAlarms();
        }

        @JavascriptInterface
        public void requestExactAlarmPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
                try {
                    Intent intent = new Intent(
                        Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:" + getPackageName())
                    );
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public boolean isIgnoringBatteryOptimizations() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
        }

        @JavascriptInterface
        public void requestBatteryOptimizationExemption() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
                try {
                    Intent intent = new Intent(
                        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                        Uri.parse("package:" + getPackageName())
                    );
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                    try {
                        Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(fallback);
                    } catch (Exception ignored2) {}
                }
            });
        }

        @JavascriptInterface
        public void savePrayerConfig(final String configJson) {
            AdhanAlarmReceiver.saveConfigAndReschedule(MainActivity.this, configJson);
        }

        @JavascriptInterface
        public void updatePrayerWidget() {
            PrayerWidgetProvider.updateAllWidgets(MainActivity.this);
        }

        @JavascriptInterface
        public void scheduleAdhanAlarms(final String alarmsJson) {
            AdhanAlarmReceiver.saveAndSchedule(MainActivity.this, alarmsJson);
        }

        @JavascriptInterface
        public void cancelAdhanAlarms() {
            AdhanAlarmReceiver.cancelAll(MainActivity.this);
        }

        @JavascriptInterface
        public void launchAdhanPreview(final String prayerLabel, final String timeLabel, final String locationLabel, final float volume) {
            launchAdhanPreviewWithVoice(prayerLabel, timeLabel, locationLabel, "makkah", volume);
        }

        @JavascriptInterface
        public void launchAdhanPreviewWithVoice(final String prayerLabel, final String timeLabel, final String locationLabel, final String voiceId, final float volume) {
            runOnUiThread(() -> {
                Intent intent = new Intent(MainActivity.this, AdhanOverlayActivity.class);
                String inferredKey = (prayerLabel != null && (prayerLabel.contains("الظهر") || prayerLabel.contains("العصر")))
                    ? "Dhuhr"
                    : "Maghrib";
                intent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_KEY, inferredKey);
                intent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL, prayerLabel);
                intent.putExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL, timeLabel);
                intent.putExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL, locationLabel);
                intent.putExtra(AdhanOverlayActivity.EXTRA_ADHAN_VOICE, voiceId);
                intent.putExtra(AdhanOverlayActivity.EXTRA_VOLUME, volume);
                intent.putExtra(AdhanOverlayActivity.EXTRA_AUTOPLAY, true);
                startActivity(intent);
            });
        }

        @JavascriptInterface
        public void stopNativeAdhan() {
            AdhanPlayerHolder.stop();
        }
    }
}
