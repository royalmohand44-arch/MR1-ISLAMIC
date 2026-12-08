package com.mr1islamic.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_ADHAN_ALARM = "com.mr1islamic.app.ACTION_ADHAN_ALARM";
    public static final String ACTION_DISMISS_ADHAN = "com.mr1islamic.app.ACTION_DISMISS_ADHAN";
    public static final String FULLSCREEN_CHANNEL_ID = "mr1-adhan-fullscreen-v1";
    private static final String PREFS_NAME = "mr1_adhan_alarms";
    private static final String KEY_SCHEDULE_JSON = "schedule_json";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();

        if (ACTION_DISMISS_ADHAN.equals(action)) {
            AdhanPlayerHolder.stop();
            int notifId = intent.getIntExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, 8100);
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(notifId);
            return;
        }

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            rescheduleStoredAlarms(context);
            return;
        }

        if (!ACTION_ADHAN_ALARM.equals(action)) return;

        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = null;
        if (pm != null) {
            try {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mr1islamic:AdhanWakeLock");
                wakeLock.acquire(10000L);
            } catch (Exception ignored) {}
        }

        try {
            String prayerLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL);
            if (prayerLabel == null || prayerLabel.isEmpty()) prayerLabel = "الصلاة";
            String timeLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL);
            if (timeLabel == null) timeLabel = "";
            String locationLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL);
            if (locationLabel == null || locationLabel.isEmpty()) locationLabel = "موقعك الحالي";
            float volume = intent.getFloatExtra(AdhanOverlayActivity.EXTRA_VOLUME, 0.9f);
            boolean playAdhan = intent.getBooleanExtra("playAdhan", true);
            int notifId = intent.getIntExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, 8100);

            if (playAdhan) {
                AdhanPlayerHolder.start(context, volume);
            }

            ensureSilentFullscreenChannel(context);

            Intent overlayIntent = new Intent(context, AdhanOverlayActivity.class);
            overlayIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
            );
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL, prayerLabel);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL, timeLabel);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL, locationLabel);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_VOLUME, volume);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_AUTOPLAY, false);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, notifId);

            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent fullScreenPi = PendingIntent.getActivity(context, notifId, overlayIntent, pendingFlags);

            Intent dismissIntent = new Intent(context, AdhanAlarmReceiver.class);
            dismissIntent.setAction(ACTION_DISMISS_ADHAN);
            dismissIntent.putExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, notifId);
            PendingIntent dismissPi = PendingIntent.getBroadcast(context, notifId + 500, dismissIntent, pendingFlags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, FULLSCREEN_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_mr1)
                .setColor(0xFF2F4B3E)
                .setContentTitle("حان الآن موعد صلاة " + prayerLabel)
                .setContentText("حيّ على الصلاة — " + locationLabel + (timeLabel.isEmpty() ? "" : " (" + timeLabel + ")"))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setOngoing(playAdhan)
                .setContentIntent(fullScreenPi)
                .setFullScreenIntent(fullScreenPi, true)
                .addAction(0, "إيقاف الأذان", dismissPi);

            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(notifId, builder.build());
            }

            boolean canOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context);
            if (canOverlay) {
                context.startActivity(overlayIntent);
            }
        } catch (Exception ignored) {
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try { wakeLock.release(); } catch (Exception ignored) {}
            }
        }
    }

    private static void ensureSilentFullscreenChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel existing = nm.getNotificationChannel(FULLSCREEN_CHANNEL_ID);
        if (existing != null) return;
        NotificationChannel channel = new NotificationChannel(
            FULLSCREEN_CHANNEL_ID,
            "شاشة الأذان الكاملة",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("عرض شاشة المسجد والأذان عند دخول وقت الصلاة");
        channel.setSound(null, null);
        channel.enableVibration(true);
        channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(channel);
    }

    public static void saveAndSchedule(Context context, String jsonStr) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        cancelAllAlarmsInternal(context, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
        prefs.edit().putString(KEY_SCHEDULE_JSON, jsonStr == null ? "[]" : jsonStr).apply();
        scheduleFromJson(context, jsonStr);
    }

    public static void cancelAll(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        cancelAllAlarmsInternal(context, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
        prefs.edit().putString(KEY_SCHEDULE_JSON, "[]").apply();
    }

    private static void rescheduleStoredAlarms(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        scheduleFromJson(context, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
    }

    private static void cancelAllAlarmsInternal(Context context, String jsonStr) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null || jsonStr == null) return;
        try {
            JSONArray arr = new JSONArray(jsonStr);
            int flags = PendingIntent.FLAG_NO_CREATE
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                int id = item.optInt("id", 8100 + i);
                Intent intent = new Intent(context, AdhanAlarmReceiver.class);
                intent.setAction(ACTION_ADHAN_ALARM);
                PendingIntent pi = PendingIntent.getBroadcast(context, id, intent, flags);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        } catch (Exception ignored) {}
    }

    private static void scheduleFromJson(Context context, String jsonStr) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null || jsonStr == null || jsonStr.trim().isEmpty()) return;
        try {
            JSONArray arr = new JSONArray(jsonStr);
            long now = System.currentTimeMillis();
            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                long triggerAt = item.optLong("at", 0L);
                if (triggerAt <= now + 3000L) continue;
                int id = item.optInt("id", 8100 + i);

                Intent intent = new Intent(context, AdhanAlarmReceiver.class);
                intent.setAction(ACTION_ADHAN_ALARM);
                intent.putExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, id);
                intent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL, item.optString("prayerLabel", "الصلاة"));
                intent.putExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL, item.optString("timeLabel", ""));
                intent.putExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL, item.optString("locationLabel", "موقعك الحالي"));
                intent.putExtra(AdhanOverlayActivity.EXTRA_VOLUME, (float) item.optDouble("volume", 0.9));
                intent.putExtra("playAdhan", item.optBoolean("playAdhan", true));

                PendingIntent pi = PendingIntent.getBroadcast(context, id, intent, pendingFlags);
                boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
                if (canExact) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                    } else {
                        am.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                    }
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
                }
            }
        } catch (Exception ignored) {}
    }
}
