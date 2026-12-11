import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolveAdhanImage } from '../components/AdhanOverlay';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../settings';
import { formatHijri, resolvedAdhkarSchedule, shiftDateForHijri } from '../lib';
import { ADHAN_VOICE_OPTIONS } from '../notifications';
import { getHizbIndexRows, getJuzIndexRows, getRubIndexRows, hizbInfoForPage } from '../mushaf';
import { normalizeKhatmah, normalizeTracker } from '../persistedState';

describe('features #2–#7 unit verification', () => {
  it('validates new settings fields safely', () => {
    const clean = normalizeSettings({
      adhanVoice: 'takbir',
      preAdhanAlertMinutes: 10,
      iqamaAlertMinutes: 15,
      adhkarSyncWithPrayer: true,
      hijriOffsetDays: -2,
      mushafFontScale: 1.25,
    });
    expect(clean.adhanVoice).toBe('takbir');
    expect(clean.preAdhanAlertMinutes).toBe(10);
    expect(clean.iqamaAlertMinutes).toBe(15);
    expect(clean.adhkarSyncWithPrayer).toBe(true);
    expect(clean.hijriOffsetDays).toBe(-2);
    expect(clean.mushafFontScale).toBe(1.25);

    const invalid = normalizeSettings({
      adhanVoice: 'invalid',
      preAdhanAlertMinutes: 99,
      iqamaAlertMinutes: -5,
      hijriOffsetDays: 5,
      mushafFontScale: 4,
    });
    expect(invalid.adhanVoice).toBe(DEFAULT_SETTINGS.adhanVoice);
    expect(invalid.preAdhanAlertMinutes).toBe(DEFAULT_SETTINGS.preAdhanAlertMinutes);
    expect(invalid.iqamaAlertMinutes).toBe(DEFAULT_SETTINGS.iqamaAlertMinutes);
    expect(invalid.hijriOffsetDays).toBe(0);
    expect(invalid.mushafFontScale).toBe(1.35);
    expect(ADHAN_VOICE_OPTIONS.map((v) => v.id)).toEqual(['makkah', 'takbir', 'voice', 'chime', 'silent']);
  });

  it('computes Hijri offset shifts and synced morning/evening Adhkar schedule', () => {
    const base = new Date('2026-12-05T12:00:00Z');
    const shiftedPlus = shiftDateForHijri(base, 1);
    expect(shiftedPlus.getTime() - base.getTime()).toBe(86400000);

    const formatted = formatHijri(base, 'Africa/Cairo', 1);
    expect(formatted.length).toBeGreaterThan(5);

    const synced = resolvedAdhkarSchedule(
      {
        adhkarSyncWithPrayer: true,
        adhkarReminders: {
          morning: { enabled: true, time: '06:00' },
          evening: { enabled: true, time: '17:00' },
          sleep: { enabled: true, time: '22:00' },
        },
      },
      { Fajr: '05:00', Sunrise: '06:30', Asr: '15:00', Maghrib: '17:10' },
    );
    expect(synced.morning.time).toBe('05:15');
    expect(synced.evening.time).toBe('15:15');
    expect(synced.sleep.time).toBe('22:00');
  });

  it('indexes all 30 Juzs, 60 Hizbs, and 240 Rub quarters across 604 pages', () => {
    const juzs = getJuzIndexRows();
    const hizbs = getHizbIndexRows();
    const rubs = getRubIndexRows();
    expect(juzs).toHaveLength(30);
    expect(hizbs).toHaveLength(60);
    expect(rubs).toHaveLength(240);
    expect(juzs[0].page).toBe(1);
    expect(hizbInfoForPage(1)).toEqual({ hizb: 1, rub: 1, quarterInHizb: 1 });
  });

  it('normalizes tracker and khatmah state defensively', () => {
    const t = normalizeTracker({
      days: {
        '2026-12-05': { prayers: { Fajr: 'jamaah', Fake: 'yes' }, sunan: true },
        badkey: { prayers: {} },
      },
    });
    expect(Object.keys(t.days)).toEqual(['2026-12-05']);
    expect(t.days['2026-12-05'].prayers.Fajr).toBe('jamaah');
    expect(t.days['2026-12-05'].sunan).toBe(true);

    const k = normalizeKhatmah({ active: true, totalDays: 1, currentPage: 700, startPage: 0 });
    expect(k.active).toBe(true);
    expect(k.totalDays).toBe(30);
    expect(k.currentPage).toBe(1);
    expect(k.startPage).toBe(1);
    const k2 = normalizeKhatmah({ active: true, totalDays: 15, currentPage: 150, startPage: 10 });
    expect(k2.totalDays).toBe(15);
    expect(k2.currentPage).toBe(150);
    expect(k2.startPage).toBe(10);
  });

  it('includes bundled audio clips and lazy offline datasets', () => {
    const audioFiles = [
      'public/audio/adhan-takbir.mp3',
      'public/audio/adhan-chime.wav',
      'public/audio/adhan-voice.mp3',
      'public/audio/pre-adhan-reminder.mp3',
      'public/audio/iqama-reminder.mp3',
      'android/app/src/main/res/raw/adhan_takbir.mp3',
      'android/app/src/main/res/raw/adhan_chime.wav',
      'android/app/src/main/res/raw/adhan_voice.mp3',
      'android/app/src/main/res/raw/pre_adhan_reminder.mp3',
      'android/app/src/main/res/raw/iqama_reminder.mp3',
    ];
    for (const f of audioFiles) {
      expect(existsSync(f), `missing ${f}`).toBe(true);
      expect(statSync(f).size).toBeGreaterThan(500);
    }

    const asma = JSON.parse(readFileSync('public/data/asma-ul-husna.json', 'utf8'));
    expect(asma).toHaveLength(99);

    const duas = JSON.parse(readFileSync('public/data/duas-ruqyah.json', 'utf8'));
    expect(duas.quranicDuas.length).toBeGreaterThanOrEqual(8);
    expect(duas.propheticDuas.length).toBeGreaterThanOrEqual(10);
    expect(duas.ruqyah.length).toBeGreaterThanOrEqual(6);

    const hadith = JSON.parse(readFileSync('public/data/hadith-library.json', 'utf8'));
    expect(hadith.nawawi).toHaveLength(42);
    expect(hadith.riyad.length).toBeGreaterThanOrEqual(10);

    const asbab = JSON.parse(readFileSync('public/data/asbab-nuzul.json', 'utf8'));
    expect(Object.keys(asbab).length).toBeGreaterThanOrEqual(20);
  });

  it('maps daytime vs nighttime adhan artwork and keeps mushaf box artwork assets', () => {
    expect(resolveAdhanImage('Dhuhr', 'الظهر')).toBe('/images/adhan-day.webp');
    expect(resolveAdhanImage('Asr', 'العصر')).toBe('/images/adhan-day.webp');
    expect(resolveAdhanImage('', 'صلاة العصر')).toBe('/images/adhan-day.webp');
    expect(resolveAdhanImage('Maghrib', 'المغرب')).toBe('/images/adhan-night.webp');
    expect(resolveAdhanImage('Isha', 'العشاء')).toBe('/images/adhan-night.webp');
    expect(resolveAdhanImage('Fajr', 'الفجر')).toBe('/images/adhan-night.webp');

    const imgAssets = [
      'public/images/adhan-day.webp',
      'public/images/adhan-night.webp',
      'public/images/quran-mushaf-box.webp',
      'android/app/src/main/res/drawable-nodpi/adhan_day.webp',
      'android/app/src/main/res/drawable-nodpi/adhan_night.webp',
    ];
    for (const img of imgAssets) {
      expect(existsSync(img), `missing ${img}`).toBe(true);
      expect(statSync(img).size).toBeGreaterThan(10000);
    }

    const overlayJava = readFileSync('android/app/src/main/java/com/mr1islamic/app/AdhanOverlayActivity.java', 'utf8');
    expect(overlayJava).toContain('R.drawable.adhan_day');
    expect(overlayJava).toContain('R.drawable.adhan_night');
    expect(overlayJava).toContain('EXTRA_PRAYER_KEY');

    const alarmReceiverJava = readFileSync('android/app/src/main/java/com/mr1islamic/app/AdhanAlarmReceiver.java', 'utf8');
    expect(alarmReceiverJava).toContain('EXTRA_PRAYER_KEY');
  });
});
