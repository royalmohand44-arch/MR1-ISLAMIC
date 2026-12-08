import { calculateTimings, cleanTime, formatHijri, shiftDateForHijri, toArabic, zonedParts } from './lib';

export const CALENDAR_PRAYERS = [
  { key: 'Fajr', label: 'الفجر' }, { key: 'Sunrise', label: 'الشروق' },
  { key: 'Dhuhr', label: 'الظهر' }, { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' }, { key: 'Isha', label: 'العشاء' },
];

// Dates represent civil days at the selected city's noon, not the browser's
// local midnight. This keeps dates correct across time zones and DST changes.
export function civilNoon(year, month, day, timeZone) {
  const target = Date.UTC(year, month - 1, day, 12);
  let instant = target;
  for (let i = 0; i < 4; i += 1) {
    const parts = zonedParts(new Date(instant), timeZone);
    const seen = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const difference = target - seen;
    if (!difference) break;
    instant += difference;
  }
  return new Date(instant);
}

export function hijriParts(date, timeZone, offsetDays = 0) {
  const adjusted = shiftDateForHijri(date, offsetDays);
  const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-nu-latn', { timeZone, day: 'numeric', month: 'numeric', year: 'numeric' });
  const parts = Object.fromEntries(formatter.formatToParts(adjusted).filter((part) => ['day', 'month', 'year'].includes(part.type)).map((part) => [part.type, Number(part.value)]));
  return { ...parts, label: formatHijri(date, timeZone, offsetDays) };
}

export function fallbackMonth(year, month, location, methodId, hijriOffsetDays = 0) {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length }, (_, index) => {
    const day = index + 1;
    const date = civilNoon(year, month, day, location.timeZone);
    return { day, date, hijri: hijriParts(date, location.timeZone, hijriOffsetDays), timings: calculateTimings(location, date, methodId) };
  });
}

// Reject incomplete, duplicated, wrong-month or wrong-time-zone responses;
// the local calculation remains available if the provider is unavailable.
export function parseApiMonth(body, year, month, location, methodId, hijriOffsetDays = 0) {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (body?.code !== 200 || !Array.isArray(body.data) || body.data.length !== length) return null;
  const rows = [];
  const offset = Number(hijriOffsetDays) || 0;
  for (const item of body.data) {
    const match = String(item?.date?.gregorian?.date || '').match(/^(\d{2})-(\d{2})-(\d{4})$/);
    const day = Number(match?.[1]);
    if (!match || Number(match[2]) !== month || Number(match[3]) !== year || day < 1 || day > length
      || rows.some((row) => row.day === day) || (item.meta?.timezone && item.meta.timezone !== location.timeZone)
      || (methodId != null && item.meta?.method?.id != null && Number(item.meta.method.id) !== Number(methodId))
      || CALENDAR_PRAYERS.some(({ key }) => !cleanTime(item.timings?.[key]))) return null;
    const rawHijri = item.date?.hijri;
    const hDay = Number(rawHijri?.day); const hMonth = Number(rawHijri?.month?.number); const hYear = Number(rawHijri?.year);
    if (!Number.isInteger(hDay) || hDay < 1 || hDay > 30 || !Number.isInteger(hMonth) || hMonth < 1 || hMonth > 12
      || !Number.isInteger(hYear) || !rawHijri.month?.ar) return null;
    const date = civilNoon(year, month, day, location.timeZone);
    const hijri = offset !== 0
      ? hijriParts(date, location.timeZone, offset)
      : { day: hDay, month: hMonth, year: hYear, label: `${toArabic(hDay)} ${rawHijri.month.ar} ${toArabic(hYear)} هـ` };
    rows.push({
      day, date, timings: item.timings, hijri,
    });
  }
  return rows.sort((a, b) => a.day - b.day);
}

// Civil-calendar estimates, not announcements of moon sighting or official dates.
const OCCASIONS = {
  '1-1': 'بداية العام الهجري', '1-10': 'يوم عاشوراء', '9-1': 'بداية رمضان',
  '10-1': 'عيد الفطر', '12-9': 'يوم عرفة', '12-10': 'عيد الأضحى',
};
export function calendarOccasions(rows) {
  return rows.flatMap((row) => {
    const name = OCCASIONS[`${row.hijri.month}-${row.hijri.day}`];
    return name ? [{ ...row, name }] : [];
  });
}

export function shiftMonth(year, month, amount) {
  const date = new Date(Date.UTC(year, month - 1 + amount, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}
