package com.mr1islamic.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

public class AdhanOverlayActivity extends AppCompatActivity {
    public static final String EXTRA_PRAYER_KEY = "prayerKey";
    public static final String EXTRA_PRAYER_LABEL = "prayerLabel";
    public static final String EXTRA_TIME_LABEL = "timeLabel";
    public static final String EXTRA_LOCATION_LABEL = "locationLabel";
    public static final String EXTRA_VOLUME = "volume";
    public static final String EXTRA_ADHAN_VOICE = "adhanVoice";
    public static final String EXTRA_AUTOPLAY = "autoPlay";
    public static final String EXTRA_NOTIF_ID = "notifId";

    private int notifId = 8100;

    private static boolean isDayPrayer(String prayerKey, String prayerLabel) {
        if ("Dhuhr".equalsIgnoreCase(prayerKey) || "Asr".equalsIgnoreCase(prayerKey)) return true;
        return prayerLabel != null && (prayerLabel.contains("الظهر") || prayerLabel.contains("العصر"));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        getWindow().addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        );

        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        WindowInsetsControllerCompat insetsController = WindowCompat.getInsetsController(window, window.getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(false);
            insetsController.setAppearanceLightNavigationBars(false);
        }

        Intent intent = getIntent();
        String prayerKey = intent.getStringExtra(EXTRA_PRAYER_KEY);
        if (prayerKey == null) prayerKey = "";
        String prayerLabel = intent.getStringExtra(EXTRA_PRAYER_LABEL);
        if (prayerLabel == null || prayerLabel.trim().isEmpty()) prayerLabel = "الصلاة";
        String timeLabel = intent.getStringExtra(EXTRA_TIME_LABEL);
        if (timeLabel == null) timeLabel = "";
        String locationLabel = intent.getStringExtra(EXTRA_LOCATION_LABEL);
        if (locationLabel == null || locationLabel.trim().isEmpty()) locationLabel = "موقعك الحالي";
        float volume = intent.getFloatExtra(EXTRA_VOLUME, 0.9f);
        String voiceId = intent.getStringExtra(EXTRA_ADHAN_VOICE);
        if (voiceId == null || voiceId.trim().isEmpty()) voiceId = "makkah";
        boolean autoPlay = intent.getBooleanExtra(EXTRA_AUTOPLAY, true);
        notifId = intent.getIntExtra(EXTRA_NOTIF_ID, 8100);
        boolean dayModePrayer = isDayPrayer(prayerKey, prayerLabel);

        if (autoPlay && !AdhanPlayerHolder.isPlaying()) {
            AdhanPlayerHolder.start(this, voiceId, volume);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0E1412"));

        // Fullscreen sacred mosque photography (Madinah day for Dhuhr/Asr, Makkah night for Maghrib/Isha/Fajr)
        ImageView mosqueImage = new ImageView(this);
        mosqueImage.setImageResource(dayModePrayer ? R.drawable.adhan_day : R.drawable.adhan_night);
        mosqueImage.setScaleType(ImageView.ScaleType.CENTER_CROP);
        root.addView(mosqueImage, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Atmospheric scrim preserving the dome/Kaaba clarity while ensuring crisp card contrast
        View scrim = new View(this);
        GradientDrawable scrimGradient = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            dayModePrayer
                ? new int[] {
                    Color.parseColor("#330E1412"),
                    Color.parseColor("#180E1412"),
                    Color.parseColor("#BD0E1412"),
                    Color.parseColor("#F50E1412")
                }
                : new int[] {
                    Color.parseColor("#440D1110"),
                    Color.parseColor("#1F0D1110"),
                    Color.parseColor("#C70D1110"),
                    Color.parseColor("#F60D1110")
                }
        );
        scrim.setBackground(scrimGradient);
        root.addView(scrim, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        root.addView(content, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Top bar with brand badge & close button
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams topRowParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        topRow.setLayoutParams(topRowParams);

        TextView badge = new TextView(this);
        badge.setText("MR1 ISLAMIC · نداء الصلاة");
        badge.setTextColor(Color.parseColor("#F5DFB5"));
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        badge.setPadding(dp(14), dp(8), dp(14), dp(8));
        GradientDrawable badgeBg = new GradientDrawable();
        badgeBg.setColor(Color.parseColor("#B318171A"));
        badgeBg.setCornerRadius(dp(999));
        badgeBg.setStroke(dp(1), Color.parseColor("#80E4C48D"));
        badge.setBackground(badgeBg);

        View spacerTop = new View(this);
        LinearLayout.LayoutParams spacerTopParams = new LinearLayout.LayoutParams(0, 1, 1f);

        Button closeBtn = new Button(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.parseColor("#FAF6EB"));
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        closeBtn.setMinWidth(dp(44));
        closeBtn.setMinHeight(dp(44));
        closeBtn.setPadding(0, 0, 0, 0);
        GradientDrawable closeBg = new GradientDrawable();
        closeBg.setColor(Color.parseColor("#B318171A"));
        closeBg.setCornerRadius(dp(999));
        closeBg.setStroke(dp(1), Color.parseColor("#66FAF6EB"));
        closeBtn.setBackground(closeBg);
        closeBtn.setOnClickListener(v -> stopAndFinish());

        topRow.addView(badge);
        topRow.addView(spacerTop, spacerTopParams);
        topRow.addView(closeBtn, new LinearLayout.LayoutParams(dp(44), dp(44)));
        content.addView(topRow);

        // Push main card details cleanly to the lower scenic area
        View midSpacer = new View(this);
        content.addView(midSpacer, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout bottomCard = new LinearLayout(this);
        bottomCard.setOrientation(LinearLayout.VERTICAL);
        bottomCard.setGravity(Gravity.CENTER_HORIZONTAL);
        bottomCard.setPadding(dp(20), dp(22), dp(20), dp(20));
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.parseColor("#D918171A"));
        cardBg.setCornerRadius(dp(24));
        cardBg.setStroke(dp(1), Color.parseColor("#73E4C48D"));
        bottomCard.setBackground(cardBg);

        TextView kicker = new TextView(this);
        kicker.setText("حَيَّ عَلَى الصَّلَاةِ · حَيَّ عَلَى الْفَلَاحِ");
        kicker.setTextColor(Color.parseColor("#E4C48D"));
        kicker.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        kicker.setTypeface(Typeface.DEFAULT_BOLD);
        kicker.setGravity(Gravity.CENTER);
        bottomCard.addView(kicker);

        TextView title = new TextView(this);
        title.setText("حان وقت صلاة " + prayerLabel);
        title.setTextColor(Color.parseColor("#FFFFFF"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(8), 0, dp(4));
        bottomCard.addView(title);

        TextView meta = new TextView(this);
        String metaText = timeLabel.isEmpty() ? locationLabel : (timeLabel + "  ·  " + locationLabel);
        meta.setText(metaText);
        meta.setTextColor(Color.parseColor("#F0DFBD"));
        meta.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        meta.setTypeface(Typeface.DEFAULT_BOLD);
        meta.setGravity(Gravity.CENTER);
        bottomCard.addView(meta);

        TextView dua = new TextView(this);
        dua.setText("اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ");
        dua.setTextColor(Color.parseColor("#DED8CC"));
        dua.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        dua.setGravity(Gravity.CENTER);
        dua.setLineSpacing(dp(4), 1.15f);
        dua.setPadding(0, dp(10), 0, dp(16));
        bottomCard.addView(dua);

        Button stopBtn = new Button(this);
        stopBtn.setText("إيقاف الأذان وإغلاق");
        stopBtn.setTextColor(Color.parseColor("#1D1914"));
        stopBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        stopBtn.setTypeface(Typeface.DEFAULT_BOLD);
        stopBtn.setAllCaps(false);
        GradientDrawable stopBg = new GradientDrawable();
        stopBg.setColor(Color.parseColor("#E4C48D"));
        stopBg.setCornerRadius(dp(14));
        stopBtn.setBackground(stopBg);
        LinearLayout.LayoutParams stopParams = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(50)
        );
        stopParams.bottomMargin = dp(10);
        stopBtn.setOnClickListener(v -> stopAndFinish());
        bottomCard.addView(stopBtn, stopParams);

        Button openAppBtn = new Button(this);
        openAppBtn.setText("فتح مواقيت الصلاة في التطبيق");
        openAppBtn.setTextColor(Color.parseColor("#FAF6EB"));
        openAppBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        openAppBtn.setTypeface(Typeface.DEFAULT_BOLD);
        openAppBtn.setAllCaps(false);
        GradientDrawable openBg = new GradientDrawable();
        openBg.setColor(Color.parseColor("#33FFFFFF"));
        openBg.setCornerRadius(dp(14));
        openBg.setStroke(dp(1), Color.parseColor("#80E4C48D"));
        openAppBtn.setBackground(openBg);
        openAppBtn.setOnClickListener(v -> openMainApp());
        bottomCard.addView(openAppBtn, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(46)
        ));

        content.addView(bottomCard);

        ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            v.setPadding(
                bars.left + dp(16),
                bars.top + dp(14),
                bars.right + dp(16),
                bars.bottom + dp(18)
            );
            return insets;
        });

        setContentView(root);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                stopAndFinish();
            }
        });
    }

    private void clearNotification() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(notifId);
        } catch (Exception ignored) {}
    }

    private void stopAndFinish() {
        AdhanPlayerHolder.stop();
        clearNotification();
        finish();
    }

    private void openMainApp() {
        AdhanPlayerHolder.stop();
        clearNotification();
        Intent launch = new Intent(this, MainActivity.class);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        launch.putExtra("openRoute", "/prayer");
        startActivity(launch);
        finish();
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }
}
