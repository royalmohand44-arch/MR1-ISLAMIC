// Validation and recovery for persisted browser state. Stored values can come
// from earlier app versions or partial storage, so every field is checked before
// React components consume it.

export const DEFAULT_TASBIH = { phrase: 'سُبْحَانَ اللَّهِ', target: 33, count: 0 };
export const DEFAULT_TRACKER = Object.freeze({ days: {} });

export function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function normalizeTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value);
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function validInt(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return NaN;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : NaN;
}

export function normalizeFavorites(raw, chapters, categories) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const list = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || typeof item.key !== 'string' || !item.key || seen.has(item.key)) continue;
    const addedAt = normalizeTimestamp(item.addedAt ?? item.updatedAt);
    if (item.type === 'surah') {
      const surah = validInt(item.surah);
      if (item.key !== `surah-${surah}` || !chapters.some((chapter) => chapter.id === surah)) continue;
      seen.add(item.key);
      list.push(addedAt ? { key: item.key, type: 'surah', surah, addedAt } : { key: item.key, type: 'surah', surah });
    } else if (item.type === 'ayah') {
      const surah = validInt(item.surah);
      const ayah = validInt(item.ayah);
      const chapter = chapters.find((entry) => entry.id === surah);
      if (!chapter || ayah > chapter.total_verses || item.key !== `ayah-${surah}-${ayah}`) continue;
      seen.add(item.key);
      list.push(addedAt ? { key: item.key, type: 'ayah', surah, ayah, addedAt } : { key: item.key, type: 'ayah', surah, ayah });
    } else if (item.type === 'dhikr') {
      const category = validInt(item.category);
      const entry = validInt(item.item);
      const group = categories.find((groupItem) => groupItem.id === category);
      if (!group || !group.array.some((row) => row.id === entry) || item.key !== `dhikr-${category}-${entry}`) continue;
      seen.add(item.key);
      list.push(addedAt ? { key: item.key, type: 'dhikr', category, item: entry, addedAt } : { key: item.key, type: 'dhikr', category, item: entry });
    } else if (item.type === 'hadith') {
      const hadithId = typeof item.id === 'string' && item.id ? item.id : item.key.replace(/^hadith-/, '');
      if (!hadithId || item.key !== `hadith-${hadithId}`) continue;
      seen.add(item.key);
      const base = {
        key: item.key,
        type: 'hadith',
        id: hadithId,
        title: typeof item.title === 'string' ? item.title.slice(0, 120) : 'حديث شريف',
        book: typeof item.book === 'string' ? item.book.slice(0, 40) : '',
      };
      if (addedAt) base.addedAt = addedAt;
      list.push(base);
    } else if (item.type === 'recitation') {
      const surah = validInt(item.surah);
      const reciterId = String(item.reciterId || '').trim().slice(0, 64);
      if (!reciterId || !chapters.some((chapter) => chapter.id === surah) || item.key !== `recitation-${reciterId}-${surah}`) continue;
      seen.add(item.key);
      const base = {
        key: item.key,
        type: 'recitation',
        reciterId,
        surah,
        reciterName: typeof item.reciterName === 'string' ? item.reciterName.slice(0, 80) : '',
      };
      if (addedAt) base.addedAt = addedAt;
      list.push(base);
    }
  }
  return list;
}

export function normalizeDeletedFavorites(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, value] of Object.entries(raw)) {
    const ts = normalizeTimestamp(value);
    if (key && ts) clean[key] = ts;
  }
  return clean;
}

export function normalizeAyahNotes(raw, chapters) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const notes = {};
  for (const [key, entry] of Object.entries(raw)) {
    const match = key.match(/^(\d+):(\d+)$/);
    if (!match || !entry || typeof entry !== 'object') continue;
    const surah = Number(match[1]);
    const ayah = Number(match[2]);
    const chapter = Array.isArray(chapters) ? chapters.find((c) => c.id === surah) : null;
    if (Array.isArray(chapters) && (!chapter || ayah < 1 || ayah > chapter.total_verses)) continue;
    const text = typeof entry.text === 'string' ? entry.text.trim().slice(0, 1500) : '';
    const updatedAt = normalizeTimestamp(entry.updatedAt) || Date.now();
    const deleted = Boolean(entry.deleted) || !text;
    notes[key] = deleted
      ? { text: '', updatedAt, deleted: true }
      : { text, updatedAt };
  }
  return notes;
}

export function normalizeTasbih(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_TASBIH;
  const phrase = typeof raw.phrase === 'string' && raw.phrase.trim() ? raw.phrase : DEFAULT_TASBIH.phrase;
  const target = validInt(raw.target) || DEFAULT_TASBIH.target;
  const countNum = typeof raw.count === 'number' || typeof raw.count === 'string' ? Number(raw.count) : NaN;
  const count = Number.isInteger(countNum) && countNum >= 0 ? countNum : DEFAULT_TASBIH.count;
  const updatedAt = normalizeTimestamp(raw.updatedAt);
  return updatedAt ? { phrase, target, count, updatedAt } : { phrase, target, count };
}

export function normalizeLastRead(raw, chapters) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const surah = validInt(raw.surah);
  const ayah = validInt(raw.ayah);
  if (!Number.isInteger(surah) || !Number.isInteger(ayah)) return null;
  const chapter = chapters.find((item) => item.id === surah);
  if (!chapter || ayah > chapter.total_verses) return null;
  const updatedAt = normalizeTimestamp(raw.updatedAt);
  return updatedAt ? { surah, ayah, updatedAt } : { surah, ayah };
}

export function normalizeDhikrProgress(raw, today) {
  if (!raw || typeof raw !== 'object' || raw.date !== today || !raw.values || typeof raw.values !== 'object' || Array.isArray(raw.values)) {
    return { date: today, values: {} };
  }
  const values = {};
  for (const [key, count] of Object.entries(raw.values)) {
    if (typeof count !== 'number' && typeof count !== 'string') continue;
    const parsed = Number(count);
    if (Number.isInteger(parsed) && parsed >= 0) values[key] = parsed;
  }
  const updatedAt = normalizeTimestamp(raw.updatedAt);
  return updatedAt ? { date: today, values, updatedAt } : { date: today, values };
}

export function normalizePrayerMethod(raw, methods) {
  const id = validInt(raw);
  return methods.some((method) => method.id === id) ? id : 5;
}

const TRACKER_STATUS = new Set(['', 'jamaah', 'ontime', 'late']);
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeTracker(raw) {
  const clean = { days: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  const rawDays = raw.days && typeof raw.days === 'object' && !Array.isArray(raw.days) ? raw.days : {};
  for (const [dayKey, entry] of Object.entries(rawDays)) {
    if (!DAY_KEY_RE.test(dayKey) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const prayers = {};
    for (const p of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
      const val = entry.prayers?.[p];
      prayers[p] = TRACKER_STATUS.has(val) ? val : '';
    }
    const updatedAt = normalizeTimestamp(entry.updatedAt);
    clean.days[dayKey] = {
      prayers,
      sunan: Boolean(entry.sunan),
      duha: Boolean(entry.duha),
      witr: Boolean(entry.witr),
      morningAdhkar: Boolean(entry.morningAdhkar),
      eveningAdhkar: Boolean(entry.eveningAdhkar),
      quranWird: Boolean(entry.quranWird),
      ...(updatedAt ? { updatedAt } : {}),
    };
  }
  return clean;
}

export const DEFAULT_KHATMAH = Object.freeze({
  active: false,
  title: 'ختمة القرآن الكريم',
  startDate: '',
  totalDays: 30,
  startPage: 1,
  currentPage: 1,
  completedDays: {},
  history: [],
});

export function normalizeKhatmah(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_KHATMAH, completedDays: {}, history: [] };
  }
  const totalDaysNum = Number(raw.totalDays);
  const startPageNum = Number(raw.startPage);
  const currentPageNum = Number(raw.currentPage);
  const startPage = Number.isInteger(startPageNum) && startPageNum >= 1 && startPageNum <= 604 ? startPageNum : 1;
  const currentPage = Number.isInteger(currentPageNum) && currentPageNum >= startPage && currentPageNum <= 604
    ? currentPageNum
    : startPage;
  const completedDays = {};
  if (raw.completedDays && typeof raw.completedDays === 'object' && !Array.isArray(raw.completedDays)) {
    for (const [k, v] of Object.entries(raw.completedDays)) {
      const n = Number(v);
      if (DAY_KEY_RE.test(k) && Number.isInteger(n) && n >= 0) completedDays[k] = n;
    }
  }
  const history = Array.isArray(raw.history)
    ? raw.history
      .filter((h) => h && typeof h === 'object' && typeof h.id === 'string')
      .slice(0, 20)
      .map((h) => ({
        id: h.id.slice(0, 64),
        title: typeof h.title === 'string' && h.title.trim() ? h.title.trim().slice(0, 80) : 'ختمة قرآنية',
        startedAt: typeof h.startedAt === 'string' ? h.startedAt.slice(0, 20) : '',
        finishedAt: typeof h.finishedAt === 'string' ? h.finishedAt.slice(0, 20) : '',
        totalDays: Number.isInteger(Number(h.totalDays)) && Number(h.totalDays) >= 3 ? Number(h.totalDays) : 30,
        finalPage: Math.min(604, Math.max(1, Number(h.finalPage) || 604)),
      }))
    : [];
  const updatedAt = normalizeTimestamp(raw.updatedAt);
  const normalized = {
    active: Boolean(raw.active),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 80) : 'ختمة القرآن الكريم',
    startDate: typeof raw.startDate === 'string' && DAY_KEY_RE.test(raw.startDate) ? raw.startDate : '',
    totalDays: Number.isInteger(totalDaysNum) && totalDaysNum >= 3 && totalDaysNum <= 365 ? totalDaysNum : 30,
    startPage,
    currentPage,
    completedDays,
    history,
  };
  if (updatedAt) normalized.updatedAt = updatedAt;
  return normalized;
}

export function normalizeAudioResumeMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (!key || !entry || typeof entry !== 'object') continue;
    const position = Number(entry.position);
    const duration = Number(entry.duration);
    if (!Number.isFinite(position) || position < 0) continue;
    clean[key] = {
      position,
      duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
      updatedAt: normalizeTimestamp(entry.updatedAt) || Date.now(),
    };
  }
  return clean;
}

export function buildBackupPayload({
  favorites, deletedFavorites, ayahNotes, lastRead, tasbih, dhikrProgress,
  tracker, khatmah, settings, location, methodId, theme,
}) {
  return {
    app: 'MR1 Islamic',
    backupVersion: 2,
    exportedAt: new Date().toISOString(),
    data: {
      favorites: favorites || [],
      deletedFavorites: deletedFavorites || {},
      ayahNotes: ayahNotes || {},
      lastRead: lastRead || null,
      tasbih: tasbih || DEFAULT_TASBIH,
      dhikrProgress: dhikrProgress || null,
      tracker: tracker || { days: {} },
      khatmah: khatmah || DEFAULT_KHATMAH,
      settings: settings || {},
      location: location || null,
      methodId: Number(methodId) || 5,
      theme: theme === 'light' ? 'light' : 'dark',
    },
  };
}

export function parseBackupPayload(rawText, { chapters, categories, methods, normalizeSettings, today }) {
  let parsed;
  try {
    parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
  } catch {
    return { ok: false, error: 'ملف النسخة الاحتياطية غير صالح (صيغة JSON غير صحيحة).' };
  }
  const source = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return { ok: false, error: 'بنية ملف النسخة الاحتياطية غير معروفة.' };
  }
  const hasAnyField = ['favorites', 'tasbih', 'tracker', 'khatmah', 'ayahNotes', 'settings', 'lastRead']
    .some((k) => source[k] !== undefined);
  if (!hasAnyField) {
    return { ok: false, error: 'لم يتم العثور على بيانات صالحة داخل الملف.' };
  }
  return {
    ok: true,
    data: {
      favorites: normalizeFavorites(source.favorites, chapters, categories),
      deletedFavorites: normalizeDeletedFavorites(source.deletedFavorites),
      ayahNotes: normalizeAyahNotes(source.ayahNotes, chapters),
      lastRead: normalizeLastRead(source.lastRead, chapters),
      tasbih: normalizeTasbih(source.tasbih),
      dhikrProgress: source.dhikrProgress ? normalizeDhikrProgress(source.dhikrProgress, today) : null,
      tracker: normalizeTracker(source.tracker),
      khatmah: normalizeKhatmah(source.khatmah),
      settings: normalizeSettings ? normalizeSettings(source.settings) : source.settings,
      location: source.location && typeof source.location.latitude === 'number' && typeof source.location.longitude === 'number'
        ? source.location
        : null,
      methodId: normalizePrayerMethod(source.methodId, methods),
      theme: source.theme === 'light' ? 'light' : 'dark',
    },
  };
}
