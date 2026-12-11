package com.mr1islamic.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_ADHAN_ALARM = "com.mr1islamic.app.ACTION_ADHAN_ALARM";
    public static final String ACTION_PRE_ADHAN_ALARM = "com.mr1islamic.app.ACTION_PRE_ADHAN_ALARM";
    public static final String ACTION_IQAMA_ALARM = "com.mr1islamic.app.ACTION_IQAMA_ALARM";
    public static final String ACTION_DAILY_RESCHEDULE = "com.mr1islamic.app.ACTION_DAILY_RESCHEDULE";
    public static final String ACTION_DISMISS_ADHAN = "com.mr1islamic.app.ACTION_DISMISS_ADHAN";

    public static final String FULLSCREEN_CHANNEL_ID = "mr1-adhan-fullscreen-v1";
    public static final String PRE_ADHAN_CHANNEL_ID = "mr1-pre-adhan-v1";
    public static final String IQAMA_CHANNEL_ID = "mr1-iqama-v1";

    private static final String PREFS_NAME = "mr1_adhan_alarms";
    private static final String KEY_SCHEDULE_JSON = "schedule_json";
    private static final String CONFIG_PREFS = "mr1_adhan_config";
    private static final String KEY_CONFIG_JSON = "config_json";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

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
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || ACTION_DAILY_RESCHEDULE.equals(action)) {
            final Context appCtx = context.getApplicationContext();
            EXECUTOR.execute(() -> {
                rescheduleFromStoredConfig(appCtx);
                PrayerWidgetProvider.updateAllWidgets(appCtx);
            });
            return;
        }

        if (ACTION_PRE_ADHAN_ALARM.equals(action) || ACTION_IQAMA_ALARM.equals(action)) {
            handleSubReminder(context, intent, ACTION_IQAMA_ALARM.equals(action));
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
            String prayerKey = intent.getStringExtra(AdhanOverlayActivity.EXTRA_PRAYER_KEY);
            if (prayerKey == null) prayerKey = "";
            String prayerLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL);
            if (prayerLabel == null || prayerLabel.isEmpty()) prayerLabel = "الصلاة";
            String timeLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL);
            if (timeLabel == null) timeLabel = "";
            String locationLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL);
            if (locationLabel == null || locationLabel.isEmpty()) locationLabel = "موقعك الحالي";
            float volume = intent.getFloatExtra(AdhanOverlayActivity.EXTRA_VOLUME, 0.9f);
            String voiceId = intent.getStringExtra(AdhanOverlayActivity.EXTRA_ADHAN_VOICE);
            if (voiceId == null || voiceId.isEmpty()) voiceId = "makkah";
            boolean playAdhan = intent.getBooleanExtra("playAdhan", true);
            int notifId = intent.getIntExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, 8100);

            if (playAdhan && !"silent".equals(voiceId)) {
                AdhanPlayerHolder.start(context, voiceId, volume);
            }

            ensureSilentFullscreenChannel(context);

            Intent overlayIntent = new Intent(context, AdhanOverlayActivity.class);
            overlayIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
            );
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_KEY, prayerKey);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL, prayerLabel);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL, timeLabel);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL, locationLabel);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_VOLUME, volume);
            overlayIntent.putExtra(AdhanOverlayActivity.EXTRA_ADHAN_VOICE, voiceId);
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
                .setColor(0xFF154734)
                .setContentTitle("حان الآن موعد صلاة " + prayerLabel)
                .setContentText("حيّ على الصلاة — " + locationLabel + (timeLabel.isEmpty() ? "" : " (" + timeLabel + ")"))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setOngoing(playAdhan && !"silent".equals(voiceId))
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

            final Context appCtx = context.getApplicationContext();
            EXECUTOR.execute(() -> PrayerWidgetProvider.updateAllWidgets(appCtx));
        } catch (Exception ignored) {
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try { wakeLock.release(); } catch (Exception ignored) {}
            }
        }
    }

    private void handleSubReminder(Context context, Intent intent, boolean isIqama) {
        try {
            String prayerLabel = intent.getStringExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL);
            if (prayerLabel == null || prayerLabel.isEmpty()) prayerLabel = "الصلاة";
            int minutes = intent.getIntExtra("minutes", isIqama ? 10 : 10);
            int notifId = intent.getIntExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, isIqama ? 8600 : 8400);

            String channelId = isIqama ? IQAMA_CHANNEL_ID : PRE_ADHAN_CHANNEL_ID;
            int rawSound = isIqama ? R.raw.iqama_reminder : R.raw.pre_adhan_reminder;
            ensureSoundChannel(
                context,
                channelId,
                isIqama ? "تنبيه الإقامة" : "تنبيه قبل الأذان",
                rawSound
            );

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.putExtra("openRoute", "/prayer");
            openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getActivity(context, notifId, openIntent, flags);

            String title = isIqama
                ? ("إقامة صلاة " + prayerLabel)
                : ("اقتربت صلاة " + prayerLabel);
            String body = isIqama
                ? ("مضى " + PrayerTimeCalculator.toArabicDigits(String.valueOf(minutes)) + " دقائق على أذان " + prayerLabel + " — حان وقت الإقامة")
                : ("متبقي " + PrayerTimeCalculator.toArabicDigits(String.valueOf(minutes)) + " دقائق على أذان " + prayerLabel);

            Uri soundUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + rawSound);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_stat_mr1)
                .setColor(0xFF2F4B3E)
                .setContentTitle(title)
                .setContentText(body)
                .setSound(soundUri)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi);

            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(notifId, builder.build());
            }
        } catch (Exception ignored) {}
    }

    private static void ensureSilentFullscreenChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(FULLSCREEN_CHANNEL_ID) != null) return;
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

    private static void ensureSoundChannel(Context context, String channelId, String name, int rawResId) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(channelId) != null) return;
        NotificationChannel channel = new NotificationChannel(channelId, name, NotificationManager.IMPORTANCE_HIGH);
        Uri soundUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + rawResId);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        channel.setSound(soundUri, attrs);
        channel.enableVibration(true);
        nm.createNotificationChannel(channel);
    }

    public static void saveConfigAndReschedule(final Context context, final String configJson) {
        final Context appCtx = context.getApplicationContext();
        EXECUTOR.execute(() -> {
            SharedPreferences prefs = appCtx.getSharedPreferences(CONFIG_PREFS, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_CONFIG_JSON, configJson == null ? "{}" : configJson).apply();
            rescheduleFromStoredConfig(appCtx);
            PrayerWidgetProvider.updateAllWidgets(appCtx);
        });
    }

    public static void saveAndSchedule(final Context context, final String jsonStr) {
        final Context appCtx = context.getApplicationContext();
        EXECUTOR.execute(() -> {
            SharedPreferences prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            cancelAllAlarmsInternal(appCtx, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
            prefs.edit().putString(KEY_SCHEDULE_JSON, jsonStr == null ? "[]" : jsonStr).apply();
            scheduleFromJson(appCtx, jsonStr);
        });
    }

    public static void cancelAll(final Context context) {
        final Context appCtx = context.getApplicationContext();
        EXECUTOR.execute(() -> {
            SharedPreferences prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            cancelAllAlarmsInternal(appCtx, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
            prefs.edit().putString(KEY_SCHEDULE_JSON, "[]").apply();
            cancelSubAlarmsRange(appCtx, 8400, 8800);
        });
    }

    private static void rescheduleFromStoredConfig(Context context) {
        try {
            SharedPreferences cfgPrefs = context.getSharedPreferences(CONFIG_PREFS, Context.MODE_PRIVATE);
            String rawCfg = cfgPrefs.getString(KEY_CONFIG_JSON, "");
            if (rawCfg == null || rawCfg.trim().isEmpty()) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                scheduleFromJson(context, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
                return;
            }
            JSONObject cfg = new JSONObject(rawCfg);
            if (!cfg.optBoolean("notificationsEnabled", false)) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                cancelAllAlarmsInternal(context, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
                cancelSubAlarmsRange(context, 8400, 8800);
                return;
            }

            double lat = cfg.optDouble("latitude", 30.46083);
            double lng = cfg.optDouble("longitude", 31.1875);
            int methodId = cfg.optInt("methodId", 5);
            String tzId = cfg.optString("timeZone", "Africa/Cairo");
            String locationLabel = cfg.optString("locationLabel", "بنها، مصر");
            String voiceId = cfg.optString("adhanVoice", "makkah");
            float volume = (float) cfg.optDouble("adhanVolume", 0.9);
            boolean adhanAudioEnabled = cfg.optBoolean("adhanAudioEnabled", true);
            int reminderOffset = cfg.optInt("prayerReminderOffset", 0);
            int preMinutes = cfg.optInt("preAdhanAlertMinutes", 0);
            int iqamaMinutes = cfg.optInt("iqamaAlertMinutes", 0);
            JSONObject prayerAlerts = cfg.optJSONObject("prayerAlerts");

            TimeZone tz;
            try {
                tz = (tzId != null && !tzId.isEmpty()) ? TimeZone.getTimeZone(tzId) : TimeZone.getDefault();
            } catch (Exception ignored) {
                tz = TimeZone.getDefault();
            }

            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            long now = System.currentTimeMillis();
            JSONArray generated = new JSONArray();
            int alarmId = 8100;
            int preId = 8400;
            int iqamaId = 8600;
            cancelSubAlarmsRange(context, 8400, 8800);

            if (reminderOffset == 0) {
                for (int dayOffset = 0; dayOffset < 7; dayOffset++) {
                    PrayerTimeCalculator.DayTimings dayTimings = PrayerTimeCalculator.calculate(lat, lng, methodId, tzId, dayOffset);
                    for (int p = 0; p < PrayerTimeCalculator.PRAYER_KEYS.length; p++) {
                        String key = PrayerTimeCalculator.PRAYER_KEYS[p];
                        String label = PrayerTimeCalculator.PRAYER_LABELS[p];
                        if (prayerAlerts != null && !prayerAlerts.optBoolean(key, true)) continue;

                        long prayerMs = dayTimings.getMillis(p);
                        String time24 = dayTimings.getTime24(p);

                        if (prayerMs > now + 3000L) {
                            JSONObject item = new JSONObject();
                            item.put("id", alarmId++);
                            item.put("at", prayerMs);
                            item.put("prayerKey", key);
                            item.put("prayerLabel", label);
                            item.put("timeLabel", time24);
                            item.put("locationLabel", locationLabel);
                            item.put("volume", volume);
                            item.put("adhanVoice", voiceId);
                            item.put("playAdhan", adhanAudioEnabled && !"silent".equals(voiceId));
                            generated.put(item);
                        }

                        if (preMinutes > 0) {
                            long preMs = prayerMs - preMinutes * 60000L;
                            if (preMs > now + 3000L) {
                                scheduleSubAlarm(context, am, preId++, ACTION_PRE_ADHAN_ALARM, preMs, label, preMinutes);
                            }
                        }

                        if (iqamaMinutes > 0) {
                            long iqamaMs = prayerMs + iqamaMinutes * 60000L;
                            if (iqamaMs > now + 3000L) {
                                scheduleSubAlarm(context, am, iqamaId++, ACTION_IQAMA_ALARM, iqamaMs, label, iqamaMinutes);
                            }
                        }
                    }
                }
            }

            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            cancelAllAlarmsInternal(context, prefs.getString(KEY_SCHEDULE_JSON, "[]"));
            String outJson = generated.toString();
            prefs.edit().putString(KEY_SCHEDULE_JSON, outJson).apply();
            if (generated.length() > 0) {
                scheduleFromJson(context, outJson);
            }

            // Daily background maintenance alarm at 00:08 next night
            Calendar nextRefresh = Calendar.getInstance(tz);
            nextRefresh.add(Calendar.DAY_OF_MONTH, 1);
            nextRefresh.set(Calendar.HOUR_OF_DAY, 0);
            nextRefresh.set(Calendar.MINUTE, 8);
            nextRefresh.set(Calendar.SECOND, 0);
            Intent dailyIntent = new Intent(context, AdhanAlarmReceiver.class);
            dailyIntent.setAction(ACTION_DAILY_RESCHEDULE);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent dailyPi = PendingIntent.getBroadcast(context, 8999, dailyIntent, flags);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, nextRefresh.getTimeInMillis(), dailyPi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, nextRefresh.getTimeInMillis(), dailyPi);
            }
        } catch (Exception ignored) {}
    }

    private static void scheduleSubAlarm(Context context, AlarmManager am, int id, String action, long triggerAt, String prayerLabel, int minutes) {
        Intent intent = new Intent(context, AdhanAlarmReceiver.class);
        intent.setAction(action);
        intent.putExtra(AdhanOverlayActivity.EXTRA_NOTIF_ID, id);
        intent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL, prayerLabel);
        intent.putExtra("minutes", minutes);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getBroadcast(context, id, intent, flags);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
        }
    }

    private static void cancelSubAlarmsRange(Context context, int startId, int endId) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        int flags = PendingIntent.FLAG_NO_CREATE
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        for (int id = startId; id < endId; id++) {
            for (String action : new String[] { ACTION_PRE_ADHAN_ALARM, ACTION_IQAMA_ALARM }) {
                Intent i = new Intent(context, AdhanAlarmReceiver.class);
                i.setAction(action);
                PendingIntent pi = PendingIntent.getBroadcast(context, id, i, flags);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        }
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
                intent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_KEY, item.optString("prayerKey", ""));
                intent.putExtra(AdhanOverlayActivity.EXTRA_PRAYER_LABEL, item.optString("prayerLabel", "الصلاة"));
                intent.putExtra(AdhanOverlayActivity.EXTRA_TIME_LABEL, item.optString("timeLabel", ""));
                intent.putExtra(AdhanOverlayActivity.EXTRA_LOCATION_LABEL, item.optString("locationLabel", "موقعك الحالي"));
                intent.putExtra(AdhanOverlayActivity.EXTRA_VOLUME, (float) item.optDouble("volume", 0.9));
                intent.putExtra(AdhanOverlayActivity.EXTRA_ADHAN_VOICE, item.optString("adhanVoice", "makkah"));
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
