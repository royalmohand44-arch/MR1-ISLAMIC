// Local storage may contain truncated data, older shapes, or values manually
// changed outside the app. Normalize only on read, retaining valid entries.
export const DEFAULT_TASBIH = Object.freeze({ phrase: 'سُبْحَانَ اللَّهِ', target: 33, count: 0 });
export const DEFAULT_KHATMAH = Object.freeze({
  active: false,
  totalDays: 30,
  startDate: '',
  startPage: 1,
  currentPage: 1,
  completedDays: {},
});
export const DEFAULT_TRACKER = Object.freeze({ days: {} });

const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonNegativeInteger = (value) => {
  if ((typeof value !== 'number' && typeof value !== 'string') || value === '') return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
};

export function normalizeFavorites(value, chapters, categories) {
  if (!Array.isArray(value)) return [];
  const favorites = [];
  const keys = new Set();
  for (const item of value) {
    if (!record(item) || typeof item.key !== 'string') continue;
    let normalized;
    if (item.type === 'surah' || item.type === 'ayah') {
      const surah = nonNegativeInteger(item.surah);
      const chapter = chapters.find((entry) => entry.id === surah);
      if (!chapter) continue;
      if (item.type === 'surah') {
        normalized = { ...item, surah };
        if (item.key !== `surah-${surah}`) continue;
      } else {
        const ayah = nonNegativeInteger(item.ayah);
        if (!ayah || ayah > chapter.total_verses || item.key !== `ayah-${surah}-${ayah}`) continue;
        normalized = { ...item, surah, ayah };
      }
    } else if (item.type === 'dhikr') {
      const category = nonNegativeInteger(item.category);
      const id = nonNegativeInteger(item.item);
      const found = categories.find((entry) => entry.id === category)?.array.some((entry) => entry.id === id);
      if (!found || item.key !== `dhikr-${category}-${id}`) continue;
      normalized = { ...item, category, item: id };
    } else if (item.type === 'hadith') {
      if (typeof item.hadithId !== 'string' || !item.hadithId.trim() || item.key !== `hadith-${item.hadithId}`) continue;
      normalized = {
        key: item.key,
        type: 'hadith',
        hadithId: item.hadithId,
        book: item.book === 'riyad' ? 'riyad' : 'nawawi',
        title: typeof item.title === 'string' ? item.title : '',
      };
    } else continue;
    if (!keys.has(item.key)) {
      keys.add(item.key);
      favorites.push(normalized);
    }
  }
  return favorites;
}

export function normalizeTasbih(value) {
  if (!record(value)) return { ...DEFAULT_TASBIH };
  const count = nonNegativeInteger(value.count);
  const target = nonNegativeInteger(value.target);
  return {
    phrase: typeof value.phrase === 'string' && value.phrase.trim() ? value.phrase : DEFAULT_TASBIH.phrase,
    target: target && target > 0 ? target : DEFAULT_TASBIH.target,
    count: count ?? DEFAULT_TASBIH.count,
  };
}

export function normalizeLastRead(value, chapters) {
  if (!record(value)) return null;
  const surah = nonNegativeInteger(value.surah);
  const ayah = nonNegativeInteger(value.ayah);
  const chapter = chapters.find((item) => item.id === surah);
  return chapter && ayah >= 1 && ayah <= chapter.total_verses ? { surah, ayah } : null;
}

export function normalizeDhikrProgress(value, today) {
  if (!record(value) || typeof value.date !== 'string' || !record(value.values)) return { date: today, values: {} };
  const values = {};
  for (const [key, count] of Object.entries(value.values)) {
    const normalized = nonNegativeInteger(count);
    if (normalized !== null) values[key] = normalized;
  }
  return { date: value.date, values };
}

export function normalizePrayerMethod(value, methods, fallback = 5) {
  const id = nonNegativeInteger(value);
  return methods.some((method) => method.id === id) ? id : fallback;
}

const VALID_PRAYER_STATUS = new Set(['', 'jamaah', 'ontime', 'late', 'missed']);

export function normalizeTracker(value) {
  if (!record(value) || !record(value.days)) return { days: {} };
  const days = {};
  for (const [dayKey, entry] of Object.entries(value.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey) || !record(entry)) continue;
    const prayers = {};
    for (const p of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
      const val = entry.prayers?.[p];
      prayers[p] = VALID_PRAYER_STATUS.has(val) ? val : '';
    }
    days[dayKey] = {
      prayers,
      sunan: Boolean(entry.sunan),
      duha: Boolean(entry.duha),
      witr: Boolean(entry.witr),
      morningAdhkar: Boolean(entry.morningAdhkar),
      eveningAdhkar: Boolean(entry.eveningAdhkar),
      quranWird: Boolean(entry.quranWird),
    };
  }
  return { days };
}

export function normalizeKhatmah(value) {
  if (!record(value)) return { ...DEFAULT_KHATMAH, completedDays: {} };
  const totalDays = nonNegativeInteger(value.totalDays);
  const startPage = nonNegativeInteger(value.startPage);
  const currentPage = nonNegativeInteger(value.currentPage);
  const completedDays = {};
  if (record(value.completedDays)) {
    for (const [dayKey, pagesRead] of Object.entries(value.completedDays)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) continue;
      const num = nonNegativeInteger(pagesRead);
      if (num !== null) completedDays[dayKey] = Math.min(604, num);
    }
  }
  return {
    active: Boolean(value.active),
    totalDays: totalDays && totalDays >= 3 && totalDays <= 365 ? totalDays : 30,
    startDate: typeof value.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.startDate) ? value.startDate : '',
    startPage: startPage && startPage >= 1 && startPage <= 604 ? startPage : 1,
    currentPage: currentPage && currentPage >= 1 && currentPage <= 604 ? currentPage : 1,
    completedDays,
  };
}
