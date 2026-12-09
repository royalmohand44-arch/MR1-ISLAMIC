package com.mr1islamic.app;

import android.icu.util.IslamicCalendar;
import android.os.Build;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;

public final class PrayerTimeCalculator {
    public static final String[] PRAYER_KEYS = { "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha" };
    public static final String[] PRAYER_LABELS = { "الفجر", "الظهر", "العصر", "المغرب", "العشاء" };

    public static final class DayTimings {
        public final long fajrMs;
        public final long sunriseMs;
        public final long dhuhrMs;
        public final long asrMs;
        public final long maghribMs;
        public final long ishaMs;

        public final String fajrStr;
        public final String sunriseStr;
        public final String dhuhrStr;
        public final String asrStr;
        public final String maghribStr;
        public final String ishaStr;

        public DayTimings(long fajrMs, long sunriseMs, long dhuhrMs, long asrMs, long maghribMs, long ishaMs, TimeZone tz) {
            this.fajrMs = fajrMs;
            this.sunriseMs = sunriseMs;
            this.dhuhrMs = dhuhrMs;
            this.asrMs = asrMs;
            this.maghribMs = maghribMs;
            this.ishaMs = ishaMs;
            this.fajrStr = format24(fajrMs, tz);
            this.sunriseStr = format24(sunriseMs, tz);
            this.dhuhrStr = format24(dhuhrMs, tz);
            this.asrStr = format24(asrMs, tz);
            this.maghribStr = format24(maghribMs, tz);
            this.ishaStr = format24(ishaMs, tz);
        }

        public long getMillis(int index) {
            switch (index) {
                case 0: return fajrMs;
                case 1: return dhuhrMs;
                case 2: return asrMs;
                case 3: return maghribMs;
                case 4: return ishaMs;
                default: return dhuhrMs;
            }
        }

        public String getTime24(int index) {
            switch (index) {
                case 0: return fajrStr;
                case 1: return dhuhrStr;
                case 2: return asrStr;
                case 3: return maghribStr;
                case 4: return ishaStr;
                default: return dhuhrStr;
            }
        }
    }

    private PrayerTimeCalculator() {}

    public static DayTimings calculate(double latitude, double longitude, int methodId, String timeZoneId, int dayOffset) {
        TimeZone tz;
        try {
            tz = (timeZoneId != null && !timeZoneId.isEmpty()) ? TimeZone.getTimeZone(timeZoneId) : TimeZone.getDefault();
        } catch (Exception ignored) {
            tz = TimeZone.getDefault();
        }

        Calendar cal = Calendar.getInstance(tz);
        cal.add(Calendar.DAY_OF_MONTH, dayOffset);
        int year = cal.get(Calendar.YEAR);
        int month = cal.get(Calendar.MONTH) + 1;
        int day = cal.get(Calendar.DAY_OF_MONTH);

        double jd = julianDate(year, month, day) - longitude / (15.0 * 24.0);
        double d = jd - 2451545.0;

        double g = fixAngle(357.529 + 0.98560028 * d);
        double q = fixAngle(280.459 + 0.98564736 * d);
        double L = fixAngle(q + 1.915 * sinDeg(g) + 0.020 * sinDeg(2.0 * g));
        double e = 23.439 - 0.00000036 * d;

        double ra = Math.toDegrees(Math.atan2(cosDeg(e) * sinDeg(L), cosDeg(L))) / 15.0;
        ra = fixHour(ra);
        double decl = Math.toDegrees(Math.asin(sinDeg(e) * sinDeg(L)));
        double eqt = (q / 15.0) - ra;

        Calendar noonCal = Calendar.getInstance(tz);
        noonCal.set(year, month - 1, day, 12, 0, 0);
        noonCal.set(Calendar.MILLISECOND, 0);
        double tzHours = tz.getOffset(noonCal.getTimeInMillis()) / 3600000.0;

        double dhuhrHour = fixHour(12.0 + tzHours - (longitude / 15.0) - eqt);
        double sunriseHour = dhuhrHour - sunAngleTime(0.833, latitude, decl);
        double maghribHour = dhuhrHour + sunAngleTime(0.833, latitude, decl);
        double asrHour = dhuhrHour + asrTime(1.0, latitude, decl);

        double fajrAngle;
        double ishaAngle = 17.5;
        boolean ishaInterval90 = false;
        switch (methodId) {
            case 3: // Muslim World League
                fajrAngle = 18.0;
                ishaAngle = 17.0;
                break;
            case 4: // Umm Al-Qura
                fajrAngle = 18.5;
                ishaInterval90 = true;
                break;
            case 2: // North America (ISNA)
                fajrAngle = 15.0;
                ishaAngle = 15.0;
                break;
            case 1: // Karachi
                fajrAngle = 18.0;
                ishaAngle = 18.0;
                break;
            case 5: // Egyptian General Authority
            default:
                fajrAngle = 19.5;
                ishaAngle = 17.5;
                break;
        }

        double fajrHour = dhuhrHour - sunAngleTime(fajrAngle, latitude, decl);
        double ishaHour = ishaInterval90 ? (maghribHour + 1.5) : (dhuhrHour + sunAngleTime(ishaAngle, latitude, decl));

        long dayStartMs = startOfDayMillis(year, month, day, tz);
        return new DayTimings(
            dayStartMs + Math.round(fajrHour * 3600000.0),
            dayStartMs + Math.round(sunriseHour * 3600000.0),
            dayStartMs + Math.round(dhuhrHour * 3600000.0),
            dayStartMs + Math.round(asrHour * 3600000.0),
            dayStartMs + Math.round(maghribHour * 3600000.0),
            dayStartMs + Math.round(ishaHour * 3600000.0),
            tz
        );
    }

    private static long startOfDayMillis(int year, int month, int day, TimeZone tz) {
        Calendar c = Calendar.getInstance(tz);
        c.set(year, month - 1, day, 0, 0, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    private static double sunAngleTime(double angle, double lat, double decl) {
        double num = -sinDeg(angle) - sinDeg(lat) * sinDeg(decl);
        double den = cosDeg(lat) * cosDeg(decl);
        if (Math.abs(den) < 1e-9) return 6.0;
        double cosT = Math.max(-1.0, Math.min(1.0, num / den));
        return Math.toDegrees(Math.acos(cosT)) / 15.0;
    }

    private static double asrTime(double factor, double lat, double decl) {
        double angle = -Math.toDegrees(Math.atan(1.0 / (factor + Math.tan(Math.toRadians(Math.abs(lat - decl))))));
        return sunAngleTime(angle, lat, decl);
    }

    private static double julianDate(int year, int month, int day) {
        if (month <= 2) {
            year -= 1;
            month += 12;
        }
        int A = year / 100;
        int B = 2 - A + (A / 4);
        return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
    }

    private static double fixAngle(double a) {
        double r = a % 360.0;
        return r < 0 ? r + 360.0 : r;
    }

    private static double fixHour(double h) {
        double r = h % 24.0;
        return r < 0 ? r + 24.0 : r;
    }

    private static double sinDeg(double d) { return Math.sin(Math.toRadians(d)); }
    private static double cosDeg(double d) { return Math.cos(Math.toRadians(d)); }

    public static String format24(long millis, TimeZone tz) {
        Calendar c = Calendar.getInstance(tz);
        c.setTimeInMillis(millis);
        return String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }

    public static String format12Arabic(long millis, TimeZone tz) {
        Calendar c = Calendar.getInstance(tz);
        c.setTimeInMillis(millis);
        int h24 = c.get(Calendar.HOUR_OF_DAY);
        int h12 = h24 % 12;
        if (h12 == 0) h12 = 12;
        int m = c.get(Calendar.MINUTE);
        String raw = String.format(Locale.US, "%d:%02d", h12, m) + (h24 < 12 ? " ص" : " م");
        return toArabicDigits(raw);
    }

    public static String formatHijriArabic(long nowMs, String timeZoneId, int hijriOffsetDays) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                android.icu.util.TimeZone icuTz = (timeZoneId != null && !timeZoneId.isEmpty())
                    ? android.icu.util.TimeZone.getTimeZone(timeZoneId)
                    : android.icu.util.TimeZone.getDefault();
                IslamicCalendar ic = new IslamicCalendar(icuTz);
                ic.setTimeInMillis(nowMs + ((long) hijriOffsetDays) * 86400000L);
                String[] months = {
                    "محرم", "صفر", "ربيع الأول", "ربيع الآخر",
                    "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان",
                    "رمضان", "شوال", "ذو القعدة", "ذو الحجة"
                };
                int d = ic.get(IslamicCalendar.DAY_OF_MONTH);
                int m = ic.get(IslamicCalendar.MONTH);
                int y = ic.get(IslamicCalendar.YEAR);
                String mName = (m >= 0 && m < months.length) ? months[m] : "";
                return toArabicDigits(d + " " + mName + " " + y + " هـ");
            }
        } catch (Exception ignored) {}
        return "";
    }

    public static String toArabicDigits(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length());
        char[] ar = { '٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩' };
        for (int i = 0; i < input.length(); i++) {
            char ch = input.charAt(i);
            if (ch >= '0' && ch <= '9') sb.append(ar[ch - '0']);
            else sb.append(ch);
        }
        return sb.toString();
    }
}
