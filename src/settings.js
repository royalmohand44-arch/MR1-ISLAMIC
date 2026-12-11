import { TAFSIR_EDITIONS, TRANSLATION_EDITIONS } from './editions';

export const SETTINGS_STORAGE_KEY = 'mr1-settings';

export const ADHAN_VOICE_OPTIONS = [
  { id: 'makkah', label: 'أذان الحرم المكي (كامل)', file: 'audio/adhan-makkah.mp3', raw: 'adhan_makkah' },
  { id: 'takbir', label: 'تكبيرات مكة المختصرة', file: 'audio/adhan-takbir.mp3', raw: 'adhan_takbir' },
  { id: 'voice', label: 'نداء صوتي بالعربية', file: 'audio/adhan-voice.mp3', raw: 'adhan_voice' },
  { id: 'chime', label: 'نغمة تنبيه هادئة', file: 'audio/adhan-chime.wav', raw: 'adhan_chime' },
  { id: 'silent', label: 'إشعار وشاشة فقط (صامت)', file: '', raw: '' },
];

export const PLAYBACK_SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export const DEFAULT_SETTINGS = Object.freeze({
  notificationsEnabled: false,
  adhanAudioEnabled: true,
  adhanVoice: 'makkah',
  adhanVolume: 0.9,
  prayerAlerts: {
    Fajr: true,
    Dhuhr: true,
    Asr: true,
    Maghrib: true,
    Isha: true,
  },
  prayerReminderOffset: 0,
  preAdhanAlertMinutes: 0,
  iqamaAlertMinutes: 0,
  adhkarReminders: {
    morning: { enabled: true, time: '06:00' },
    evening: { enabled: true, time: '17:00' },
    sleep: { enabled: true, time: '22:00' },
  },
  adhkarSyncWithPrayer: false,
  hijriOffsetDays: 0,
  periodicDhikrEnabled: true,
  periodicDhikrInterval: 30,
  periodicDhikrPhrase: 'rotate',
  periodicDhikrSound: true,
  periodicDhikrVolume: 0.85,
  autoCalculateOffline: false,
  quranFontSize: 30,
  mushafFontScale: 1,
  quranLineSpacing: 'normal',
  defaultTafsir: 'ar.muyassar',
  defaultTranslation: '',
  recitationSpeed: 1,
  recitationVolume: 1,
  khatmahReminderEnabled: false,
  khatmahReminderTime: '20:00',
  fridayReminderEnabled: false,
  guideSeen: false,
  onboardingDone: false,
});

const PRAYER_KEYS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const VALID_OFFSETS = new Set([0, 5, 10, 15]);
const VALID_IQAMA = new Set([0, 10, 15, 20]);
const VALID_HIJRI_OFFSETS = new Set([-2, -1, 0, 1, 2]);
const VALID_ADHAN_VOICES = new Set(ADHAN_VOICE_OPTIONS.map((v) => v.id));
const VALID_DHIKR_INTERVALS = new Set([15, 30, 60, 120]);
const VALID_DHIKR_PHRASES = new Set(['rotate', 'salawat', 'istighfar', 'tasbih', 'hawqala', 'tahlil']);
const VALID_SPEEDS = new Set(PLAYBACK_SPEED_OPTIONS);
const VALID_SPACINGS = new Set(['compact', 'normal', 'relaxed']);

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
  const preAdhan = Number(raw.preAdhanAlertMinutes);
  const iqama = Number(raw.iqamaAlertMinutes);
  const hijriOff = Number(raw.hijriOffsetDays);
  const mushafScale = Number(raw.mushafFontScale);
  const volume = Number(raw.adhanVolume);
  const periodicInterval = Number(raw.periodicDhikrInterval);
  const periodicVolume = Number(raw.periodicDhikrVolume);
  const recitationSpeed = Number(raw.recitationSpeed);
  const recitationVolume = Number(raw.recitationVolume);

  return {
    notificationsEnabled: typeof raw.notificationsEnabled === 'boolean' ? raw.notificationsEnabled : DEFAULT_SETTINGS.notificationsEnabled,
    adhanAudioEnabled: typeof raw.adhanAudioEnabled === 'boolean' ? raw.adhanAudioEnabled : DEFAULT_SETTINGS.adhanAudioEnabled,
    adhanVoice: VALID_ADHAN_VOICES.has(raw.adhanVoice) ? raw.adhanVoice : DEFAULT_SETTINGS.adhanVoice,
    adhanVolume: Number.isFinite(volume) ? Math.min(1, Math.max(0.1, Math.round(volume * 10) / 10)) : DEFAULT_SETTINGS.adhanVolume,
    prayerAlerts,
    prayerReminderOffset: VALID_OFFSETS.has(offset) ? offset : DEFAULT_SETTINGS.prayerReminderOffset,
    preAdhanAlertMinutes: VALID_OFFSETS.has(preAdhan) ? preAdhan : DEFAULT_SETTINGS.preAdhanAlertMinutes,
    iqamaAlertMinutes: VALID_IQAMA.has(iqama) ? iqama : DEFAULT_SETTINGS.iqamaAlertMinutes,
    adhkarReminders,
    adhkarSyncWithPrayer: typeof raw.adhkarSyncWithPrayer === 'boolean' ? raw.adhkarSyncWithPrayer : DEFAULT_SETTINGS.adhkarSyncWithPrayer,
    hijriOffsetDays: Number.isInteger(hijriOff) && VALID_HIJRI_OFFSETS.has(hijriOff) ? hijriOff : DEFAULT_SETTINGS.hijriOffsetDays,
    periodicDhikrEnabled: typeof raw.periodicDhikrEnabled === 'boolean' ? raw.periodicDhikrEnabled : DEFAULT_SETTINGS.periodicDhikrEnabled,
    periodicDhikrInterval: VALID_DHIKR_INTERVALS.has(periodicInterval) ? periodicInterval : DEFAULT_SETTINGS.periodicDhikrInterval,
    periodicDhikrPhrase: VALID_DHIKR_PHRASES.has(raw.periodicDhikrPhrase) ? raw.periodicDhikrPhrase : DEFAULT_SETTINGS.periodicDhikrPhrase,
    periodicDhikrSound: typeof raw.periodicDhikrSound === 'boolean' ? raw.periodicDhikrSound : DEFAULT_SETTINGS.periodicDhikrSound,
    periodicDhikrVolume: Number.isFinite(periodicVolume) ? Math.min(1, Math.max(0.1, Math.round(periodicVolume * 10) / 10)) : DEFAULT_SETTINGS.periodicDhikrVolume,
    autoCalculateOffline: typeof raw.autoCalculateOffline === 'boolean' ? raw.autoCalculateOffline : DEFAULT_SETTINGS.autoCalculateOffline,
    quranFontSize: Number.isInteger(fontSize) && fontSize >= 24 && fontSize <= 46 ? fontSize : DEFAULT_SETTINGS.quranFontSize,
    mushafFontScale: Number.isFinite(mushafScale) ? Math.min(1.35, Math.max(0.85, Math.round(mushafScale * 20) / 20)) : DEFAULT_SETTINGS.mushafFontScale,
    quranLineSpacing: VALID_SPACINGS.has(raw.quranLineSpacing) ? raw.quranLineSpacing : DEFAULT_SETTINGS.quranLineSpacing,
    defaultTafsir: TAFSIR_EDITIONS.some((item) => item.id === raw.defaultTafsir) ? raw.defaultTafsir : DEFAULT_SETTINGS.defaultTafsir,
    defaultTranslation: TRANSLATION_EDITIONS.some((item) => item.id === raw.defaultTranslation) ? raw.defaultTranslation : '',
    recitationSpeed: VALID_SPEEDS.has(recitationSpeed) ? recitationSpeed : DEFAULT_SETTINGS.recitationSpeed,
    recitationVolume: Number.isFinite(recitationVolume) ? Math.min(1, Math.max(0.1, Math.round(recitationVolume * 10) / 10)) : DEFAULT_SETTINGS.recitationVolume,
    khatmahReminderEnabled: typeof raw.khatmahReminderEnabled === 'boolean' ? raw.khatmahReminderEnabled : DEFAULT_SETTINGS.khatmahReminderEnabled,
    khatmahReminderTime: validClockTime(raw.khatmahReminderTime, DEFAULT_SETTINGS.khatmahReminderTime),
    fridayReminderEnabled: typeof raw.fridayReminderEnabled === 'boolean' ? raw.fridayReminderEnabled : DEFAULT_SETTINGS.fridayReminderEnabled,
    guideSeen: typeof raw.guideSeen === 'boolean' ? raw.guideSeen : DEFAULT_SETTINGS.guideSeen,
    onboardingDone: typeof raw.onboardingDone === 'boolean' ? raw.onboardingDone : DEFAULT_SETTINGS.onboardingDone,
  };
}
