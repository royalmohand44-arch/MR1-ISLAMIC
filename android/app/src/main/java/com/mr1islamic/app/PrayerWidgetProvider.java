package com.mr1islamic.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.util.TimeZone;

public class PrayerWidgetProvider extends AppWidgetProvider {
    private static final String CONFIG_PREFS = "mr1_adhan_config";
    private static final String KEY_CONFIG_JSON = "config_json";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            if (manager == null) return;
            ComponentName thisWidget = new ComponentName(context, PrayerWidgetProvider.class);
            int[] ids = manager.getAppWidgetIds(thisWidget);
            if (ids != null && ids.length > 0) {
                for (int id : ids) {
                    updateSingleWidget(context, manager, id);
                }
            }
        } catch (Exception ignored) {}
    }

    private static void updateSingleWidget(Context context, AppWidgetManager manager, int widgetId) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(CONFIG_PREFS, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_CONFIG_JSON, "{}");
            JSONObject cfg = new JSONObject(raw);

            double lat = cfg.optDouble("latitude", 30.46083);
            double lng = cfg.optDouble("longitude", 31.1875);
            int methodId = cfg.optInt("methodId", 5);
            String tzId = cfg.optString("timeZone", "Africa/Cairo");
            String locationLabel = cfg.optString("locationLabel", "بنها، مصر");
            int hijriOffset = cfg.optInt("hijriOffsetDays", 0);

            TimeZone tz;
            try {
                tz = (tzId != null && !tzId.isEmpty()) ? TimeZone.getTimeZone(tzId) : TimeZone.getDefault();
            } catch (Exception ignored) {
                tz = TimeZone.getDefault();
            }

            long now = System.currentTimeMillis();
            PrayerTimeCalculator.DayTimings today = PrayerTimeCalculator.calculate(lat, lng, methodId, tzId, 0);
            PrayerTimeCalculator.DayTimings tomorrow = PrayerTimeCalculator.calculate(lat, lng, methodId, tzId, 1);

            String nextLabel = PrayerTimeCalculator.PRAYER_LABELS[0];
            long nextMillis = tomorrow.fajrMs;
            boolean isTomorrow = true;
            for (int i = 0; i < PrayerTimeCalculator.PRAYER_KEYS.length; i++) {
                long ms = today.getMillis(i);
                if (ms > now) {
                    nextLabel = PrayerTimeCalculator.PRAYER_LABELS[i];
                    nextMillis = ms;
                    isTomorrow = false;
                    break;
                }
            }

            String nextTimeText = PrayerTimeCalculator.format12Arabic(nextMillis, tz) + (isTomorrow ? " (غدًا)" : "");
            String hijriText = PrayerTimeCalculator.formatHijriArabic(now, tzId, hijriOffset);

            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.prayer_widget);
            views.setTextViewText(R.id.widget_location, locationLabel);
            views.setTextViewText(R.id.widget_hijri, hijriText);
            views.setTextViewText(R.id.widget_next_label, "الصلاة القادمة: " + nextLabel);
            views.setTextViewText(R.id.widget_next_time, nextTimeText);

            views.setTextViewText(R.id.widget_fajr, "الفجر\n" + PrayerTimeCalculator.format12Arabic(today.fajrMs, tz));
            views.setTextViewText(R.id.widget_dhuhr, "الظهر\n" + PrayerTimeCalculator.format12Arabic(today.dhuhrMs, tz));
            views.setTextViewText(R.id.widget_asr, "العصر\n" + PrayerTimeCalculator.format12Arabic(today.asrMs, tz));
            views.setTextViewText(R.id.widget_maghrib, "المغرب\n" + PrayerTimeCalculator.format12Arabic(today.maghribMs, tz));
            views.setTextViewText(R.id.widget_isha, "العشاء\n" + PrayerTimeCalculator.format12Arabic(today.ishaMs, tz));

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.putExtra("openRoute", "/prayer");
            openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getActivity(context, widgetId + 9000, openIntent, flags);
            views.setOnClickPendingIntent(R.id.widget_root, pi);

            manager.updateAppWidget(widgetId, views);
        } catch (Exception ignored) {}
    }
}
