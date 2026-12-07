import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Geolocation } from '@capacitor/geolocation';
import { calculateTimings, cleanTime, PRAYERS, zonedParts } from './lib';

const ADHAN_AUDIO_SRC = `${import.meta.env.BASE_URL || '/'}audio/adhan-makkah.mp3`;
const ADHAN_CHANNEL_ID = 'mr1-adhan';
const ADHKAR_CHANNEL_ID = 'mr1-adhkar';
const NOTIFIED_LOG_KEY = 'mr1-notified-log';

let adhanPlayer = null;
let channelsInitialized = false;

export function getAdhanAudioElement() {
  if (typeof Audio === 'undefined') return null;
  if (!adhanPlayer) {
    adhanPlayer = new Audio(ADHAN_AUDIO_SRC);
    adhanPlayer.preload = 'none';
  }
  return adhanPlayer;
}

export function playAdhanSound(volume = 0.9, onEnd) {
  const player = getAdhanAudioElement();
  if (!player) return Promise.resolve(false);
  player.volume = Math.min(1, Math.max(0.1, Number(volume) || 0.9));
  player.currentTime = 0;
  player.onended = () => onEnd?.();
  return player.play().then(() => true).catch(() => false);
}

export function stopAdhanSound() {
  if (!adhanPlayer) return;
  adhanPlayer.pause();
  try { adhanPlayer.currentTime = 0; } catch { /* ignore */ }
}

export async function getPermissionStates() {
  let notifications = 'unsupported';
  let location = 'prompt';
  if (Capacitor.isNativePlatform()) {
    try {
      const notif = await LocalNotifications.checkPermissions();
      notifications = notif.display || 'prompt';
    } catch { notifications = 'prompt'; }
    try {
      const geo = await Geolocation.checkPermissions();
      location = geo.location || 'prompt';
    } catch { location = 'prompt'; }
    return { notifications, location };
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
  return { notifications, location };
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

export async function scheduleAppNotifications({ settings, location, methodId }) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications?.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
    if (!settings?.notificationsEnabled) return;
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    await ensureNativeChannels();

    const notifications = [];
    const now = new Date();
    const offset = Number(settings.prayerReminderOffset) || 0;
    let idCounter = 1000;

    // Schedule upcoming 3 days of prayers
    for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
      const timings = calculateTimings(location, now, methodId, dayOffset);
      for (const prayer of PRAYERS) {
        if (!settings.prayerAlerts?.[prayer.key]) continue;
        const at = zonedDateForClock(now, location.timeZone, timings[prayer.key], dayOffset, offset);
        if (!at || at.getTime() <= Date.now() + 5000) continue;
        notifications.push({
          id: idCounter++,
          title: offset ? `اقتربت صلاة ${prayer.label}` : `حان الآن موعد صلاة ${prayer.label}`,
          body: offset
            ? `متبقي ${offset} دقائق على أذان ${prayer.label} في ${location.label}`
            : `حيّ على الصلاة — موعد صلاة ${prayer.label} في ${location.label}`,
          schedule: { at, allowWhileIdle: true },
          channelId: ADHAN_CHANNEL_ID,
          sound: settings.adhanAudioEnabled ? 'adhan_makkah.mp3' : undefined,
          extra: { route: '/prayer', kind: 'prayer', prayer: prayer.key },
        });
      }
    }

    // Daily repeating Adhkar notifications
    const adhkarSpecs = [
      { id: 2001, key: 'morning', title: 'أذكار الصباح', body: 'ابدأ يومك بحفظ الله وذكره.', route: '/adhkar/1' },
      { id: 2002, key: 'evening', title: 'أذكار المساء', body: 'حصّن مساءك بأذكار المساء.', route: '/adhkar/1' },
      { id: 2003, key: 'sleep', title: 'أذكار النوم', body: 'اختم يومك بسكينة أذكار النوم.', route: '/adhkar/2' },
    ];
    for (const spec of adhkarSpecs) {
      const item = settings.adhkarReminders?.[spec.key];
      if (!item?.enabled) continue;
      const [hour, minute] = String(item.time || '06:00').split(':').map(Number);
      notifications.push({
        id: spec.id,
        title: spec.title,
        body: spec.body,
        schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
        channelId: ADHKAR_CHANNEL_ID,
        extra: { route: spec.route, kind: 'adhkar', period: spec.key },
      });
    }

    if (notifications.length) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch { /* native scheduling failure should not break app */ }
}

export async function showInstantNotification(title, body, route = '/') {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeChannels();
      await LocalNotifications.schedule({
        notifications: [{
          id: 9001,
          title,
          body,
          schedule: { at: new Date(Date.now() + 300) },
          channelId: ADHKAR_CHANNEL_ID,
          extra: { route },
        }],
      });
      return true;
    } catch { return false; }
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: `${import.meta.env.BASE_URL || '/'}icons/icon-192.png`,
          dir: 'rtl',
          lang: 'ar',
          data: { route },
        });
        return true;
      }
      new Notification(title, { body, dir: 'rtl', lang: 'ar', icon: `${import.meta.env.BASE_URL || '/'}icons/icon-192.png` });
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
  for (const prayer of PRAYERS) {
    if (!settings.prayerAlerts?.[prayer.key]) continue;
    const clean = cleanTime(timings?.[prayer.key]);
    if (!clean) continue;
    const [h, m] = clean.split(':').map(Number);
    const triggerMinutes = h * 60 + m - offset;
    const key = `prayer:${prayer.key}:${offset}`;
    if (nowMinutes === triggerMinutes && !log.fired[key]) {
      log.fired[key] = true;
      try { localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log)); } catch { /* ignore */ }
      return {
        kind: 'prayer',
        prayer: prayer.key,
        title: offset ? `اقتربت صلاة ${prayer.label}` : `حان الآن موعد صلاة ${prayer.label}`,
        body: offset ? `متبقي ${offset} دقائق على أذان ${prayer.label}` : `حيّ على الصلاة — حان موعد صلاة ${prayer.label}`,
        route: '/prayer',
        playAdhan: Boolean(settings.adhanAudioEnabled && offset === 0),
      };
    }
  }

  const adhkarList = [
    { key: 'morning', title: 'أذكار الصباح', body: 'حان موعد أذكار الصباح — ابدأ يومك بذكر الله.', route: '/adhkar/1' },
    { key: 'evening', title: 'أذكار المساء', body: 'حان موعد أذكار المساء — حصّن نفسك بذكر الله.', route: '/adhkar/1' },
    { key: 'sleep', title: 'أذكار النوم', body: 'حان موعد أذكار النوم — اختم يومك بسكينة.', route: '/adhkar/2' },
  ];
  for (const item of adhkarList) {
    const config = settings.adhkarReminders?.[item.key];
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
  return null;
}
