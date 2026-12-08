package com.mr1islamic.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.MediaPlayer;

public final class AdhanPlayerHolder {
    private static MediaPlayer player;

    private AdhanPlayerHolder() {}

    public static synchronized void start(Context context, float volume) {
        stop();
        try {
            Context appCtx = context.getApplicationContext();
            MediaPlayer mp = MediaPlayer.create(appCtx, R.raw.adhan_makkah);
            if (mp == null) return;
            float clamped = Math.max(0.1f, Math.min(1.0f, volume));
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            mp.setVolume(clamped, clamped);
            mp.setOnCompletionListener(mediaPlayer -> stop());
            mp.setOnErrorListener((mediaPlayer, what, extra) -> {
                stop();
                return true;
            });
            mp.start();
            player = mp;
        } catch (Exception ignored) {
            player = null;
        }
    }

    public static synchronized boolean isPlaying() {
        try {
            return player != null && player.isPlaying();
        } catch (Exception ignored) {
            return false;
        }
    }

    public static synchronized void stop() {
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
            } catch (Exception ignored) {}
            try {
                player.release();
            } catch (Exception ignored) {}
            player = null;
        }
    }
}
