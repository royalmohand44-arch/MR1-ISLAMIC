import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Geolocation } from '@capacitor/geolocation';
import { ADHAN_VOICE_OPTIONS } from './settings';
export { ADHAN_VOICE_OPTIONS };
import { calculateTimings, cleanTime, PRAYERS, resolvedAdhkarSchedule, zonedParts } from './lib';

const BASE_URL = import.meta.env.BASE_URL || '/';
const NOTIFICATION_ICON = `${BASE_URL}icons/icon-192.png`;
const ADHAN_CHANNEL_ID = 'mr1-adhan-v2';
const ADHKAR_CHANNEL_ID = 'mr1-adhkar-v2';
const NOTIFIED_LOG_KEY = 'mr1-notified-log';
const PERIODIC_SLOT_KEY = 'mr1-periodic-dhikr-slot';

export const DHIKR_REMINDER_OPTIONS = [
  { id: 'salawat', label: 'الصلاة على النبي ﷺ', text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ', audio: 'audio/dhikr-salawat.mp3', rawSound: 'dhikr_salawat', channelId: 'mr1-dhikr-salawat' },
  { id: 'istighfar', label: 'الاستغفار', text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ', audio: 'audio/dhikr-istighfar.mp3', rawSound: 'dhikr_istighfar', channelId: 'mr1-dhikr-istighfar' },
  { id: 'tasbih', label: 'التسبيح', text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ', audio: 'audio/dhikr-tasbih.mp3', rawSound: 'dhikr_tasbih', channelId: 'mr1-dhikr-tasbih' },
  { id: 'hawqala', label: 'الحوقلة', text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ', audio: 'audio/dhikr-hawqala.mp3', rawSound: 'dhikr_hawqala', channelId: 'mr1-dhikr-hawqala' },
  { id: 'tahlil', label: 'التهليل', text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', audio: 'audio/dhikr-tahlil.mp3', rawSound: 'dhikr_tahlil', channelId: 'mr1-dhikr-tahlil' },
];

export const DHIKR_INTERVAL_OPTIONS = [
  { value: 15, label: 'كل ١٥ دقيقة' },
  { value: 30, label: 'كل ٣٠ دقيقة' },
  { value: 60, label: 'كل ساعة' },
  { value: 120, label: 'كل ساعتين' },
];

export function pickPeriodicDhikr(phraseSetting = 'rotate', slotIndex = 0) {
  if (phraseSetting && phraseSetting !== 'rotate') {
    const exact = DHIKR_REMINDER_OPTIONS.find((item) => item.id === phraseSetting);
    if (exact) return exact;
  }
  const index = Math.abs(Number(slotIndex) || 0) % DHIKR_REMINDER_OPTIONS.length;
  return DHIKR_REMINDER_OPTIONS[index];
}

export function resolveAdhanVoice(voiceId = 'makkah') {
  return ADHAN_VOICE_OPTIONS.find((v) => v.id === voiceId) || ADHAN_VOICE_OPTIONS[0];
}

let adhanPlayer = null;
let dhikrPlayer = null;
let channelsInitialized = false;

export function playAdhanSound(volume = 0.9, onEnd, voiceId = 'makkah') {
  if (typeof Audio === 'undefined') return Promise.resolve(false);
  const voice = resolveAdhanVoice(voiceId);
  if (!voice.file) {
    onEnd?.();
    return Promise.resolve(true);
  }
  stopAdhanSound();
  const src = `${BASE_URL}${voice.file}`;
  const player = new Audio(src);
  player.preload = 'none';
  player.volume = Math.min(1, Math.max(0.1, Number(volume) || 0.9));
  player.onended = () => onEnd?.();
  player.onerror = () => onEnd?.();
  adhanPlayer = player;
  return player.play().then(() => true).catch(() => false);
}

export function playReminderClip(relativeFile, volume = 0.9, onEnd) {
  if (typeof Audio === 'undefined' || !relativeFile) return Promise.resolve(false);
  const player = new Audio(`${BASE_URL}${relativeFile}`);
  player.volume = Math.min(1, Math.max(0.1, Number(volume) || 0.9));
  player.onended = () => onEnd?.();
  player.onerror = () => onEnd?.();
  return player.play().then(() => true).catch(() => false);
}

export function stopAdhanSound() {
  if (adhanPlayer) {
    adhanPlayer.pause();
    try { adhanPlayer.currentTime = 0; } catch { /* ignore */ }
  }
  try {
    window.Mr1Native?.stopNativeAdhan?.();
  } catch { /* ignore */ }
}

export function playDhikrSound(phraseId = 'salawat', volume = 0.85, onEnd) {
  if (typeof Audio === 'undefined') return Promise.resolve(false);
  stopDhikrSound();
  const item = pickPeriodicDhikr(phraseId, 0);
  const player = new Audio(`${BASE_URL}${item.audio}`);
  player.volume = Math.min(1, Math.max(0.1, Number(volume) || 0.85));
  player.onended = () => {
    dhikrPlayer = null;
    onEnd?.();
  };
  player.onerror = () => {
    dhikrPlayer = null;
    onEnd?.();
  };
  dhikrPlayer = player;
  return player.play().then(() => true).catch(() => {
    dhikrPlayer = null;
    return false;
  });
}

export function stopDhikrSound() {
  if (!dhikrPlayer) return;
  try {
    dhikrPlayer.pause();
    dhikrPlayer.currentTime = 0;
  } catch { /* ignore */ }
  dhikrPlayer = null;
}

export function hasNativeOverlayBridge() {
  return Capacitor.isNativePlatform()
    && Capacitor.getPlatform() === 'android'
    && typeof window !== 'undefined'
    && Boolean(window.Mr1Native);
}

export function requestOverlayPermission() {
  try {
    if (window.Mr1Native?.requestOverlayPermission) {
      window.Mr1Native.requestOverlayPermission();
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

export function requestExactAlarmPermission() {
  try {
    if (window.Mr1Native?.requestExactAlarmPermission) {
      window.Mr1Native.requestExactAlarmPermission();
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

export function requestBatteryOptimizationAccess() {
  try {
    if (window.Mr1Native?.requestBatteryOptimizationExemption) {
      window.Mr1Native.requestBatteryOptimizationExemption();
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

export function launchNativeAdhanPreview({ prayerLabel = 'الظهر', timeLabel = '', locationLabel = 'موقعك الحالي', voiceId = 'makkah', volume = 0.9 } = {}) {
  try {
    if (window.Mr1Native?.launchAdhanPreviewWithVoice) {
      window.Mr1Native.launchAdhanPreviewWithVoice(
        String(prayerLabel || 'الصلاة'),
        String(timeLabel || ''),
        String(locationLabel || 'موقعك الحالي'),
        String(voiceId || 'makkah'),
        Number(volume) || 0.9,
      );
      return true;
    }
    if (window.Mr1Native?.launchAdhanPreview) {
      window.Mr1Native.launchAdhanPreview(
        String(prayerLabel || 'الصلاة'),
        String(timeLabel || ''),
        String(locationLabel || 'موقعك الحالي'),
        Number(volume) || 0.9,
      );
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

export async function getPermissionStates() {
  let notifications = 'unsupported';
  let location = 'prompt';
  let overlay = 'unsupported';
  let exactAlarm = 'unsupported';
  let batteryOptimization = 'unsupported';
  if (Capacitor.isNativePlatform()) {
    try {
      const notif = await LocalNotifications.checkPermissions();
      notifications = notif.display || 'prompt';
    } catch { notifications = 'prompt'; }
    try {
      const geo = await Geolocation.checkPermissions();
      location = geo.location || 'prompt';
    } catch { location = 'prompt'; }
    if (hasNativeOverlayBridge()) {
      try {
        overlay = window.Mr1Native.canDrawOverlays() ? 'granted' : 'denied';
      } catch { overlay = 'prompt'; }
      try {
        exactAlarm = window.Mr1Native.canScheduleExactAlarms() ? 'granted' : 'denied';
      } catch { exactAlarm = 'prompt'; }
      try {
        batteryOptimization = window.Mr1Native.isIgnoringBatteryOptimizations?.() ? 'granted' : 'denied';
      } catch { batteryOptimization = 'prompt'; }
    }
    return { notifications, location, overlay, exactAlarm, batteryOptimization };
  }
  if (typeof Notification !== 'undefined') {
    notifications = Notification.permission === 'default' ? 'prompt' : Notification.permission;
  }
  if (navigator.permissions?.query) {
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      location = status.state;
    } catch { location = 'prompt'; }
  }
  return { notifications, location, overlay, exactAlarm, batteryOptimization };
}

export async function requestNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted' ? 'granted' : res.display || 'denied';
    } catch { return 'denied'; }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result === 'default' ? 'prompt' : result;
  } catch {
    return 'denied';
  }
}

export async function ensureNativeChannels() {
  if (!Capacitor.isNativePlatform() || channelsInitialized) return;
  channelsInitialized = true;
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    await LocalNotifications.createChannel({
      id: ADHAN_CHANNEL_ID,
      name: 'الأذان ومواقيت الصلاة',
      description: 'تنبيهات أوقات الصلوات الخمس بصوت الأذان',
      importance: 5,
      visibility: 1,
      sound: 'adhan_makkah',
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: ADHKAR_CHANNEL_ID,
      name: 'أذكار الصباح والمساء والنوم',
      description: 'تذكير يومي بمواعيد الأذكار المحددة',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
    for (const item of DHIKR_REMINDER_OPTIONS) {
      await LocalNotifications.createChannel({
        id: item.channelId,
        name: `ذكر دوري: ${item.label}`,
        description: item.text,
        importance: 4,
        visibility: 1,
        sound: item.rawSound,
        vibration: true,
      });
    }
  } catch { /* channel creation can fail on older Android versions */ }
}

function zonedDateForClock(baseDate, timeZone, timeStr, offsetDays = 0, subtractMinutes = 0) {
  const clean = cleanTime(timeStr);
  if (!clean) return null;
  const parts = zonedParts(baseDate, timeZone);
  const [hour, minute] = clean.split(':').map(Number);
  const target = Date.UTC(parts.year, parts.month - 1, parts.day + offsetDays, hour, minute - subtractMinutes);
  let instant = target;
  for (let i = 0; i < 4; i += 1) {
    const seen = zonedParts(new Date(instant), timeZone);
    const seenUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute, seen.second);
    const diff = target - seenUtc;
    if (!diff) break;
    instant += diff;
  }
  return new Date(instant);
}

export async function scheduleAppNotifications({ settings, location, methodId, timings }) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const nativeBridge = hasNativeOverlayBridge() ? window.Mr1Native : null;
    if (nativeBridge?.savePrayerConfig) {
      try {
        nativeBridge.savePrayerConfig(JSON.stringify({
          latitude: location?.latitude ?? 30.46083,
          longitude: location?.longitude ?? 31.1875,
          methodId: Number(methodId) || 5,
          timeZone: location?.timeZone || 'Africa/Cairo',
          locationLabel: location?.label || 'بنها، مصر',
          notificationsEnabled: Boolean(settings?.notificationsEnabled),
          adhanAudioEnabled: Boolean(settings?.adhanAudioEnabled),
          adhanVoice: settings?.adhanVoice || 'makkah',
          adhanVolume: Number(settings?.adhanVolume) || 0.9,
          prayerReminderOffset: Number(settings?.prayerReminderOffset) || 0,
          preAdhanAlertMinutes: Number(settings?.preAdhanAlertMinutes) || 0,
          iqamaAlertMinutes: Number(settings?.iqamaAlertMinutes) || 0,
          hijriOffsetDays: Number(settings?.hijriOffsetDays) || 0,
          prayerAlerts: settings?.prayerAlerts || {},
        }));
      } catch { /* ignore */ }
    }

    const pending = await LocalNotifications.getPending();
    if (pending.notifications?.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map((item) => ({ id: item.id })) });
    }
    if (!settings?.notificationsEnabled) {
      try { nativeBridge?.cancelAdhanAlarms?.(); } catch { /* ignore */ }
      return;
    }
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      try { nativeBridge?.cancelAdhanAlarms?.(); } catch { /* ignore */ }
      return;
    }
    await ensureNativeChannels();

    const notifications = [];
    const now = new Date();
    const offset = Number(settings.prayerReminderOffset) || 0;
    const voice = resolveAdhanVoice(settings.adhanVoice);
    let idCounter = 1000;

    // Schedule via LocalNotifications if offset != 0 or on non-Android native platforms
    if (!nativeBridge || offset !== 0) {
      for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
        const dayTimings = calculateTimings(location, now, methodId, dayOffset);
        for (const prayer of PRAYERS) {
          if (!settings.prayerAlerts?.[prayer.key]) continue;
          const at = zonedDateForClock(now, location.timeZone, dayTimings[prayer.key], dayOffset, offset);
          if (!at || at.getTime() <= Date.now() + 5000) continue;
          const playAdhan = Boolean(settings.adhanAudioEnabled && offset === 0 && voice.raw);
          notifications.push({
            id: idCounter++,
            title: offset ? `اقتربت صلاة ${prayer.label}` : `حان الآن موعد صلاة ${prayer.label}`,
            body: offset
              ? `متبقي ${offset} دقائق على أذان ${prayer.label} في ${location.label}`
              : `حيّ على الصلاة — موعد صلاة ${prayer.label} في ${location.label}`,
            schedule: { at, allowWhileIdle: true },
            channelId: playAdhan ? ADHAN_CHANNEL_ID : ADHKAR_CHANNEL_ID,
            smallIcon: 'ic_stat_mr1',
            iconColor: '#154734',
            sound: playAdhan ? `${voice.raw}.${voice.id === 'chime' ? 'wav' : 'mp3'}` : undefined,
            extra: {
              route: '/prayer',
              kind: playAdhan ? 'adhan' : 'prayer',
              prayer: prayer.key,
              prayerLabel: prayer.label,
              timeLabel: dayTimings[prayer.key],
            },
          });
        }
      }
    }

    // Daily repeating Adhkar notifications (synced with Fajr/Asr when enabled)
    const resolved = resolvedAdhkarSchedule(settings, timings);
    const adhkarSpecs = [
      { id: 2001, key: 'morning', title: 'أذكار الصباح', body: 'ابدأ يومك بحفظ الله وذكره.', route: '/adhkar/1' },
      { id: 2002, key: 'evening', title: 'أذكار المساء', body: 'حصّن مساءك بأذكار المساء.', route: '/adhkar/1' },
      { id: 2003, key: 'sleep', title: 'أذكار النوم', body: 'اختم يومك بسكينة أذكار النوم.', route: '/adhkar/2' },
    ];
    for (const spec of adhkarSpecs) {
      const item = resolved[spec.key];
      if (!item?.enabled) continue;
      const [hour, minute] = String(item.time || '06:00').split(':').map(Number);
      notifications.push({
        id: spec.id,
        title: spec.title,
        body: spec.body,
        schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
        channelId: ADHKAR_CHANNEL_ID,
        smallIcon: 'ic_stat_mr1',
        iconColor: '#154734',
        extra: { route: spec.route, kind: 'adhkar', period: spec.key },
      });
    }

    // Daily Khatmah reading reminder
    if (settings.khatmahReminderEnabled) {
      const [kHour, kMinute] = String(settings.khatmahReminderTime || '20:00').split(':').map(Number);
      if (Number.isInteger(kHour) && Number.isInteger(kMinute)) {
        notifications.push({
          id: 2050,
          title: 'وردك اليومي من القرآن',
          body: 'لا تنسَ وردك اليومي في الختمة ولو صفحات يسيرة.',
          schedule: { on: { hour: kHour, minute: kMinute }, repeats: true, allowWhileIdle: true },
          channelId: ADHKAR_CHANNEL_ID,
          smallIcon: 'ic_stat_mr1',
          iconColor: '#154734',
          extra: { route: '/khatmah', kind: 'khatmah' },
        });
      }
    }

    // Weekly Friday reminder (Surah Al-Kahf & Salawat)
    if (settings.fridayReminderEnabled) {
      notifications.push({
        id: 2055,
        title: 'نور الجمعة · سورة الكهف',
        body: 'جمعة مباركة — لا تنسَ قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ.',
        schedule: { on: { weekday: 6, hour: 9, minute: 0 }, repeats: true, allowWhileIdle: true },
        channelId: ADHKAR_CHANNEL_ID,
        smallIcon: 'ic_stat_mr1',
        iconColor: '#154734',
        extra: { route: '/quran/18', kind: 'friday' },
      });
    }

    // Periodic spoken Dhikr reminders for the next 24h
    if (settings.periodicDhikrEnabled) {
      const intervalMin = Math.max(15, Number(settings.periodicDhikrInterval) || 30);
      const intervalMs = intervalMin * 60000;
      const maxCount = Math.min(20, Math.floor((24 * 60) / intervalMin));
      let dhikrId = 3001;
      for (let step = 1; step <= maxCount; step += 1) {
        const at = new Date(now.getTime() + step * intervalMs);
        const phrase = pickPeriodicDhikr(settings.periodicDhikrPhrase, step - 1);
        const useVoice = settings.periodicDhikrSound !== false;
        notifications.push({
          id: dhikrId++,
          title: `تذكير بالذكر · ${phrase.label}`,
          body: phrase.text,
          schedule: { at, allowWhileIdle: true },
          channelId: useVoice ? phrase.channelId : ADHKAR_CHANNEL_ID,
          smallIcon: 'ic_stat_mr1',
          iconColor: '#154734',
          sound: useVoice ? `${phrase.rawSound}.mp3` : undefined,
          extra: { route: '/tasbih', kind: 'periodic-dhikr', phraseId: phrase.id },
        });
      }
    }

    if (notifications.length) {
      try {
        await LocalNotifications.schedule({ notifications });
      } catch {
        const relaxed = notifications.map((item) => ({
          ...item,
          schedule: item.schedule?.at ? { at: item.schedule.at } : { on: item.schedule?.on, repeats: item.schedule?.repeats },
        }));
        await LocalNotifications.schedule({ notifications: relaxed }).catch(() => {});
      }
    }
  } catch { /* native scheduling failure should not break app */ }
}

export async function showInstantNotification(title, body, route = '/', options = {}) {
  const cleanTitle = title || 'MR1 Islamic';
  const cleanBody = body || '';

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      await ensureNativeChannels();
      await LocalNotifications.schedule({
        notifications: [{
          id: 9001 + Math.floor(Math.random() * 900),
          title: cleanTitle,
          body: cleanBody,
          schedule: { at: new Date(Date.now() + 400) },
          channelId: options.channelId || ADHKAR_CHANNEL_ID,
          smallIcon: 'ic_stat_mr1',
          iconColor: '#154734',
          sound: options.sound || undefined,
          extra: { route, kind: options.kind || 'info' },
        }],
      });
      return true;
    } catch { return false; }
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      if (reg?.showNotification) {
        await reg.showNotification(cleanTitle, {
          body: cleanBody,
          icon: NOTIFICATION_ICON,
          badge: NOTIFICATION_ICON,
          tag: options.tag || `mr1-${Date.now()}`,
          dir: 'rtl',
          lang: 'ar',
          data: { route },
        });
        return true;
      }
      new Notification(cleanTitle, {
        body: cleanBody,
        dir: 'rtl',
        lang: 'ar',
        icon: NOTIFICATION_ICON,
        badge: NOTIFICATION_ICON,
      });
      return true;
    } catch { return false; }
  }
  return false;
}

export function checkDueWebTriggers({ settings, timings, now, timeZone }) {
  if (!settings?.notificationsEnabled || Capacitor.isNativePlatform()) return null;
  const parts = zonedParts(now, timeZone);
  const pad = (n) => String(n).padStart(2, '0');
  const dayTag = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  const nowMinutes = parts.hour * 60 + parts.minute;
  let log = {};
  try { log = JSON.parse(localStorage.getItem(NOTIFIED_LOG_KEY) || '{}'); } catch { log = {}; }
  if (log.day !== dayTag) log = { day: dayTag, fired: {} };

  const offset = Number(settings.prayerReminderOffset) || 0;
  const preMinutes = Number(settings.preAdhanAlertMinutes) || 0;
  const iqamaMinutes = Number(settings.iqamaAlertMinutes) || 0;

  for (const prayer of PRAYERS) {
    if (!settings.prayerAlerts?.[prayer.key]) continue;
    const clean = cleanTime(timings?.[prayer.key]);
    if (!clean) continue;
    const [h, m] = clean.split(':').map(Number);
    const prayerMinutes = h * 60 + m;

    const triggerMinutes = prayerMinutes - offset;
    const key = `prayer:${prayer.key}:${offset}`;
    if (nowMinutes === triggerMinutes && !log.fired[key]) {
      log.fired[key] = true;
      try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
      return {
        kind: 'prayer',
        prayer: prayer.key,
        prayerLabel: prayer.label,
        timeLabel: clean,
        title: offset ? `اقتربت صلاة ${prayer.label}` : `حان الآن موعد صلاة ${prayer.label}`,
        body: offset ? `متبقي ${offset} دقائق على أذان ${prayer.label}` : `حيّ على الصلاة — حان موعد صلاة ${prayer.label}`,
        route: '/prayer',
        playAdhan: Boolean(settings.adhanAudioEnabled && offset === 0 && settings.adhanVoice !== 'silent'),
      };
    }

    if (preMinutes > 0 && offset === 0) {
      const preKey = `pre:${prayer.key}:${preMinutes}`;
      if (nowMinutes === prayerMinutes - preMinutes && !log.fired[preKey]) {
        log.fired[preKey] = true;
        try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
        return {
          kind: 'pre-adhan',
          prayer: prayer.key,
          prayerLabel: prayer.label,
          title: `اقتربت صلاة ${prayer.label}`,
          body: `متبقي ${preMinutes} دقائق على أذان ${prayer.label}`,
          route: '/prayer',
          playAdhan: false,
          playClip: 'audio/pre-adhan-reminder.mp3',
        };
      }
    }

    if (iqamaMinutes > 0 && offset === 0) {
      const iqamaKey = `iqama:${prayer.key}:${iqamaMinutes}`;
      if (nowMinutes === prayerMinutes + iqamaMinutes && !log.fired[iqamaKey]) {
        log.fired[iqamaKey] = true;
        try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
        return {
          kind: 'iqama',
          prayer: prayer.key,
          prayerLabel: prayer.label,
          title: `إقامة صلاة ${prayer.label}`,
          body: `مضى ${iqamaMinutes} دقيقة على أذان ${prayer.label} — حان وقت الإقامة`,
          route: '/prayer',
          playAdhan: false,
          playClip: 'audio/iqama-reminder.mp3',
        };
      }
    }
  }

  const resolved = resolvedAdhkarSchedule(settings, timings);
  const adhkarList = [
    { key: 'morning', title: 'أذكار الصباح', body: 'حان موعد أذكار الصباح — ابدأ يومك بذكر الله.', route: '/adhkar/1' },
    { key: 'evening', title: 'أذكار المساء', body: 'حان موعد أذكار المساء — حصّن نفسك بذكر الله.', route: '/adhkar/1' },
    { key: 'sleep', title: 'أذكار النوم', body: 'حان موعد أذكار النوم — اختم يومك بسكينة.', route: '/adhkar/2' },
  ];
  for (const item of adhkarList) {
    const config = resolved[item.key];
    if (!config?.enabled) continue;
    const [h, m] = String(config.time || '').split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m)) continue;
    const key = `adhkar:${item.key}:${config.time}`;
    if (nowMinutes === h * 60 + m && !log.fired[key]) {
      log.fired[key] = true;
      try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
      return { kind: 'adhkar', ...item, playAdhan: false };
    }
  }

  if (settings.khatmahReminderEnabled) {
    const [kHour, kMin] = String(settings.khatmahReminderTime || '20:00').split(':').map(Number);
    if (Number.isInteger(kHour) && Number.isInteger(kMin)) {
      const kKey = `khatmah:${kHour}:${kMin}`;
      if (nowMinutes === kHour * 60 + kMin && !log.fired[kKey]) {
        log.fired[kKey] = true;
        try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
        return {
          kind: 'khatmah',
          title: 'وردك اليومي من القرآن',
          body: 'حان موعد ورد الختمة اليومي — افتح المصحف وتابع القراءة.',
          route: '/khatmah',
          playAdhan: false,
        };
      }
    }
  }

  if (settings.fridayReminderEnabled && now.getDay() === 5 && nowMinutes === 9 * 60) {
    const fKey = 'friday:kahf';
    if (!log.fired[fKey]) {
      log.fired[fKey] = true;
      try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
      return {
        kind: 'friday',
        title: 'نور الجمعة · سورة الكهف',
        body: 'جمعة مباركة — اقرأ سورة الكهف وأكثر من الصلاة على النبي ﷺ.',
        route: '/quran/18',
        playAdhan: false,
      };
    }
  }

  if (settings.periodicDhikrEnabled) {
    const intervalMin = Math.max(15, Number(settings.periodicDhikrInterval) || 30);
    if (nowMinutes % intervalMin === 0) {
      const slot = Math.floor(nowMinutes / intervalMin);
      const key = `periodic:${intervalMin}:${slot}`;
      if (!log.fired[key]) {
        log.fired[key] = true;
        try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
        let rotateIdx = slot;
        try {
          const prev = Number(localStorage.getItem(PERIODIC_SLOT_KEY) || 0);
          rotateIdx = prev;
          localStorage.setItem(PERIODIC_SLOT_KEY, String((prev + 1) % DHIKR_REMINDER_OPTIONS.length));
        } catch { /* ignore */ }
        const phrase = pickPeriodicDhikr(settings.periodicDhikrPhrase, rotateIdx);
        return {
          kind: 'periodic-dhikr',
          phraseId: phrase.id,
          title: `تذكير بالذكر · ${phrase.label}`,
          body: phrase.text,
          route: '/tasbih',
          playAdhan: false,
          playDhikrVoice: settings.periodicDhikrSound !== false,
        };
      }
    }
  }

  return null;
}
