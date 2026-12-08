import { TAFSIR_EDITIONS, TRANSLATION_EDITIONS } from './editions';

export const SETTINGS_STORAGE_KEY = 'mr1-settings';

export const DEFAULT_SETTINGS = Object.freeze({
  notificationsEnabled: false,
  adhanAudioEnabled: true,
  adhanVolume: 0.9,
  prayerAlerts: {
    Fajr: true,
    Dhuhr: true,
    Asr: true,
    Maghrib: true,
    Isha: true,
  },
  prayerReminderOffset: 0,
  adhkarReminders: {
    morning: { enabled: true, time: '06:00' },
    evening: { enabled: true, time: '17:00' },
    sleep: { enabled: true, time: '22:00' },
  },
  periodicDhikrEnabled: true,
  periodicDhikrInterval: 30,
  periodicDhikrPhrase: 'rotate',
  periodicDhikrSound: true,
  periodicDhikrVolume: 0.85,
  autoCalculateOffline: false,
  quranFontSize: 30,
  defaultTafsir: 'ar.muyassar',
  defaultTranslation: '',
  onboardingDone: false,
});

const PRAYER_KEYS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const VALID_OFFSETS = new Set([0, 5, 10, 15]);
const VALID_DHIKR_INTERVALS = new Set([15, 30, 60, 120]);
const VALID_DHIKR_PHRASES = new Set(['rotate', 'salawat', 'istighfar', 'tasbih', 'hawqala', 'tahlil']);

export function validClockTime(value, fallback) {
  const match = String(value || '').trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) return fallback;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return fallback;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function normalizeSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return structuredClone(DEFAULT_SETTINGS);
  }
  const prayerAlerts = {};
  for (const key of PRAYER_KEYS) {
    prayerAlerts[key] = typeof raw.prayerAlerts?.[key] === 'boolean'
      ? raw.prayerAlerts[key]
      : DEFAULT_SETTINGS.prayerAlerts[key];
  }
  const adhkarReminders = {};
  for (const kind of ['morning', 'evening', 'sleep']) {
    const entry = raw.adhkarReminders?.[kind];
    const def = DEFAULT_SETTINGS.adhkarReminders[kind];
    adhkarReminders[kind] = {
      enabled: typeof entry?.enabled === 'boolean' ? entry.enabled : def.enabled,
      time: validClockTime(entry?.time, def.time),
    };
  }
  const fontSize = Number(raw.quranFontSize);
  const offset = Number(raw.prayerReminderOffset);
  const volume = Number(raw.adhanVolume);
  const periodicInterval = Number(raw.periodicDhikrInterval);
  const periodicVolume = Number(raw.periodicDhikrVolume);
  return {
    notificationsEnabled: typeof raw.notificationsEnabled === 'boolean' ? raw.notificationsEnabled : DEFAULT_SETTINGS.notificationsEnabled,
    adhanAudioEnabled: typeof raw.adhanAudioEnabled === 'boolean' ? raw.adhanAudioEnabled : DEFAULT_SETTINGS.adhanAudioEnabled,
    adhanVolume: Number.isFinite(volume) ? Math.min(1, Math.max(0.1, Math.round(volume * 10) / 10)) : DEFAULT_SETTINGS.adhanVolume,
    prayerAlerts,
    prayerReminderOffset: VALID_OFFSETS.has(offset) ? offset : DEFAULT_SETTINGS.prayerReminderOffset,
    adhkarReminders,
    periodicDhikrEnabled: typeof raw.periodicDhikrEnabled === 'boolean' ? raw.periodicDhikrEnabled : DEFAULT_SETTINGS.periodicDhikrEnabled,
    periodicDhikrInterval: VALID_DHIKR_INTERVALS.has(periodicInterval) ? periodicInterval : DEFAULT_SETTINGS.periodicDhikrInterval,
    periodicDhikrPhrase: VALID_DHIKR_PHRASES.has(raw.periodicDhikrPhrase) ? raw.periodicDhikrPhrase : DEFAULT_SETTINGS.periodicDhikrPhrase,
    periodicDhikrSound: typeof raw.periodicDhikrSound === 'boolean' ? raw.periodicDhikrSound : DEFAULT_SETTINGS.periodicDhikrSound,
    periodicDhikrVolume: Number.isFinite(periodicVolume) ? Math.min(1, Math.max(0.1, Math.round(periodicVolume * 10) / 10)) : DEFAULT_SETTINGS.periodicDhikrVolume,
    autoCalculateOffline: typeof raw.autoCalculateOffline === 'boolean' ? raw.autoCalculateOffline : DEFAULT_SETTINGS.autoCalculateOffline,
    quranFontSize: Number.isInteger(fontSize) && fontSize >= 24 && fontSize <= 46 ? fontSize : DEFAULT_SETTINGS.quranFontSize,
    defaultTafsir: TAFSIR_EDITIONS.some((item) => item.id === raw.defaultTafsir) ? raw.defaultTafsir : DEFAULT_SETTINGS.defaultTafsir,
    defaultTranslation: TRANSLATION_EDITIONS.some((item) => item.id === raw.defaultTranslation) ? raw.defaultTranslation : '',
    onboardingDone: typeof raw.onboardingDone === 'boolean' ? raw.onboardingDone : DEFAULT_SETTINGS.onboardingDone,
  };
}
