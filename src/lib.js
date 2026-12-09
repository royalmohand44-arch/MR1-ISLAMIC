import { CalculationMethod, Coordinates, PrayerTimes, Qibla } from 'adhan';

export const CITIES = [
  { id: 'benha', label: 'بنها، مصر', latitude: 30.46083, longitude: 31.1875, timeZone: 'Africa/Cairo' },
  { id: 'cairo', label: 'القاهرة، مصر', latitude: 30.0444, longitude: 31.2357, timeZone: 'Africa/Cairo' },
  { id: 'alexandria', label: 'الإسكندرية، مصر', latitude: 31.2001, longitude: 29.9187, timeZone: 'Africa/Cairo' },
  { id: 'makkah', label: 'مكة المكرمة، السعودية', latitude: 21.3891, longitude: 39.8579, timeZone: 'Asia/Riyadh' },
  { id: 'madinah', label: 'المدينة المنورة، السعودية', latitude: 24.4672, longitude: 39.6111, timeZone: 'Asia/Riyadh' },
  { id: 'riyadh', label: 'الرياض، السعودية', latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' },
];

export const METHODS = [
  { id: 5, label: 'الهيئة المصرية العامة للمساحة', calculate: CalculationMethod.Egyptian },
  { id: 3, label: 'رابطة العالم الإسلامي', calculate: CalculationMethod.MuslimWorldLeague },
  { id: 4, label: 'جامعة أم القرى، مكة المكرمة', calculate: CalculationMethod.UmmAlQura },
  { id: 2, label: 'الجمعية الإسلامية لأمريكا الشمالية', calculate: CalculationMethod.NorthAmerica },
  { id: 1, label: 'جامعة العلوم الإسلامية، كراتشي', calculate: CalculationMethod.Karachi },
];

export const PRAYERS = [
  { key: 'Fajr', label: 'الفجر', icon: 'sunrise' },
  { key: 'Dhuhr', label: 'الظهر', icon: 'sun' },
  { key: 'Asr', label: 'العصر', icon: 'sun' },
  { key: 'Maghrib', label: 'المغرب', icon: 'sunset' },
  { key: 'Isha', label: 'العشاء', icon: 'moon' },
];

export const toArabic = (number) => new Intl.NumberFormat('ar-EG').format(number);

export function normalizeArabic(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u0300-\u036f]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .trim();
}

export function zonedParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
  return parts;
}

export function dateKey(date, timeZone, offsetDays = 0) {
  const { year, month, day } = zonedParts(date, timeZone);
  const shifted = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return `${String(shifted.getUTCDate()).padStart(2, '0')}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${shifted.getUTCFullYear()}`;
}

export function localDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateForHijri(date, offsetDays = 0) {
  const days = Number(offsetDays) || 0;
  if (!days || !(date instanceof Date) || Number.isNaN(date.getTime())) return date;
  return new Date(date.getTime() + days * 86400000);
}

export function formatHijri(date, timeZone, offsetDays = 0) {
  try {
    return new Intl.DateTimeFormat('ar-EG-u-ca-islamic', { timeZone, day: 'numeric', month: 'long', year: 'numeric' }).format(shiftDateForHijri(date, offsetDays));
  } catch {
    return '';
  }
}

export function addMinutesToClock(timeStr, deltaMinutes = 0) {
  const clean = cleanTime(timeStr);
  if (!clean) return null;
  const [h, m] = clean.split(':').map(Number);
  const total = ((h * 60 + m + (Number(deltaMinutes) || 0)) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function resolvedAdhkarSchedule(settings, timings) {
  const base = settings?.adhkarReminders || {};
  const sync = Boolean(settings?.adhkarSyncWithPrayer);
  const morningBase = base.morning || { enabled: true, time: '06:00' };
  const eveningBase = base.evening || { enabled: true, time: '17:00' };
  const sleepBase = base.sleep || { enabled: true, time: '22:00' };
  const morningTime = (sync && addMinutesToClock(timings?.Fajr, 15)) || morningBase.time;
  const eveningTime = (sync && addMinutesToClock(timings?.Asr, 15)) || eveningBase.time;
  return {
    morning: { ...morningBase, time: morningTime, synced: sync && Boolean(timings?.Fajr) },
    evening: { ...eveningBase, time: eveningTime, synced: sync && Boolean(timings?.Asr) },
    sleep: { ...sleepBase, synced: false },
  };
}

export function formatGregorian(date, timeZone) {
  return new Intl.DateTimeFormat('ar-EG', { timeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function clockInZone(date, timeZone) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  const parts = zonedParts(date, timeZone);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

export function calculateTimings(location, date, methodId = 5, offsetDays = 0) {
  try {
    const { year, month, day } = zonedParts(date, location.timeZone);
    // Adhan reads the civil date with getFullYear/getMonth/getDate; noon avoids DST boundaries.
    const civilDate = new Date(year, month - 1, day + offsetDays, 12);
    const method = METHODS.find((entry) => entry.id === Number(methodId)) || METHODS[0];
    const result = new PrayerTimes(new Coordinates(location.latitude, location.longitude), civilDate, method.calculate());
    return {
      Fajr: clockInZone(result.fajr, location.timeZone),
      Sunrise: clockInZone(result.sunrise, location.timeZone),
      Dhuhr: clockInZone(result.dhuhr, location.timeZone),
      Asr: clockInZone(result.asr, location.timeZone),
      Maghrib: clockInZone(result.maghrib, location.timeZone),
      Isha: clockInZone(result.isha, location.timeZone),
    };
  } catch {
    return {};
  }
}

export function cleanTime(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatTime(value) {
  const clean = cleanTime(value);
  if (!clean) return '—';
  const [hours, minutes] = clean.split(':').map(Number);
  const hour = hours % 12 || 12;
  return `${toArabic(hour)}:${String(minutes).padStart(2, '0').replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)])} ${hours < 12 ? 'ص' : 'م'}`;
}

// Convert a civil time in an IANA time zone into an instant. Iteration uses
// Intl's actual offset for the target date, including daylight-saving changes.
function zonedTimeTimestamp(civilDate, time, timeZone, offsetDays = 0) {
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(civilDate.year, civilDate.month - 1, civilDate.day + offsetDays, hour, minute);
  let instant = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const seen = zonedParts(new Date(instant), timeZone);
    const seenAsUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute, seen.second);
    const difference = target - seenAsUtc;
    if (!difference) break;
    instant += difference;
  }
  return instant;
}

export function findNextPrayer(timings, tomorrowTimings, now, timeZone) {
  const civilDate = zonedParts(now, timeZone);
  const times = PRAYERS.map((prayer) => {
    const time = cleanTime(timings?.[prayer.key]);
    if (!time) return null;
    return { ...prayer, time, timestamp: zonedTimeTimestamp(civilDate, time, timeZone) };
  }).filter(Boolean);
  const upcoming = times.find((prayer) => prayer.timestamp > now.getTime());
  if (upcoming) return { ...upcoming, remaining: Math.ceil((upcoming.timestamp - now.getTime()) / 1000), tomorrow: false };
  const fajr = cleanTime(tomorrowTimings?.Fajr);
  if (!fajr) return null;
  const timestamp = zonedTimeTimestamp(civilDate, fajr, timeZone, 1);
  return { ...PRAYERS[0], time: fajr, timestamp, remaining: Math.max(0, Math.ceil((timestamp - now.getTime()) / 1000)), tomorrow: true };
}

export function formatCountdown(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const total = Math.max(0, Math.floor(seconds));
  const hours = String(Math.floor(total / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const secs = String(total % 60).padStart(2, '0');
  return `${hours}:${minutes}:${secs}`.replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
}

export function qiblaBearing(location) {
  return Qibla(new Coordinates(location.latitude, location.longitude));
}

export function formatAudioTime(value) {
  if (!Number.isFinite(value)) return '0:00';
  const minute = Math.floor(value / 60);
  const second = Math.floor(value % 60);
  return `${minute}:${String(second).padStart(2, '0')}`;
}

export function getMoshaf(reciter) {
  // Never prefer an insecure stream just because its edition is otherwise a
  // better match; the reciter catalogue may contain more than one edition.
  const choices = (reciter?.moshaf || []).filter((item) => /^https:\/\//i.test(item.server || ''));
  return choices.find((item) => Number(item.rewaya_id) === 1 && Number(item.surah_total) === 114 && item.name?.includes('مرتل'))
    || choices.find((item) => Number(item.rewaya_id) === 1 && Number(item.surah_total) === 114)
    || choices.find((item) => Number(item.rewaya_id) === 1)
    || choices[0] || null;
}

export function surahAvailable(moshaf, surah) {
  const number = Number(surah);
  if (!moshaf || !Number.isInteger(number) || number < 1 || number > 114) return false;
  if (!moshaf.surah_list) return Number(moshaf.surah_total) === 114;
  return String(moshaf.surah_list).split(',').map(Number).includes(number);
}

export function audioUrl(moshaf, surah) {
  if (!moshaf?.server || !surahAvailable(moshaf, surah)) return null;
  const server = moshaf.server.endsWith('/') ? moshaf.server : `${moshaf.server}/`;
  if (!/^https:\/\//i.test(server)) return null;
  return `${server}${String(Number(surah)).padStart(3, '0')}.mp3`;
}

// Correct one documented vocalization error in the display and copied text;
// the original dataset stays intact. Compare Hisn al-Muslim 98 on sunnah.com.
export function displayDhikrText(categoryId, item) {
  if (Number(categoryId) === 1 && Number(item.id) === 24) return item.text.replace('نَبَيِّنَا', 'نَبِيِّنَا');
  return item.text;
}

// The source has a few numeric counters that disagree with the repetition written
// explicitly in the same item. Keep the source dataset intact, but make the helper
// counter agree with those unambiguous instructions. A composite set is tracked
// as one completion rather than repeating the whole multi-part paragraph.
export function dhikrTracking(categoryId, item) {
  const key = `${categoryId}-${item.id}`;
  const textCountCorrections = { '1-9': 7, '33-1': 3, '37-2': 3, '49-2': 7, '84-1': 100 };
  // These entries have several parts or actions with different repetition counts.
  // One completion tracks the whole set; the written instructions take priority.
  const compositeItems = new Set(['2-8', '18-5', '27-1', '27-2', '27-4', '31-1', '42-1', '118-1', '124-1']);
  const composite = compositeItems.has(key);
  return { target: composite ? 1 : (textCountCorrections[key] || Math.max(1, Number(item.count) || 1)), composite };
}

// The former combined morning/evening counter used `1-<item>`; keep those
// existing values as morning progress and give evening its own storage keys.
export function dhikrProgressKey(categoryId, itemId, period = 'morning') {
  return Number(categoryId) === 1 && period === 'evening'
    ? `1-evening-${itemId}`
    : `${categoryId}-${itemId}`;
}

// Only hide entries whose source text explicitly limits them to one period;
// all other entries remain visible in both views without changing their text.
export function dhikrItemPeriod(categoryId, itemId) {
  if (Number(categoryId) !== 1) return null;
  if ([19, 20, 21].includes(Number(itemId))) return 'morning';
  if (Number(itemId) === 23) return 'evening';
  return null;
}
