import { supabase } from './supabase';
import {
  normalizeDhikrProgress, normalizeFavorites, normalizeKhatmah, normalizeLastRead,
  normalizePrayerMethod, normalizeTasbih, normalizeTracker,
} from './persistedState';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';
import { validStoredCity } from './cities';
import { CITIES, METHODS, localDayKey } from './lib';

export function translateAuthError(error) {
  const raw = String(error?.message || error || '').toLowerCase();
  if (!raw) return 'حدث خطأ غير متوقع. حاول مرة أخرى.';
  if (raw.includes('invalid login credentials') || raw.includes('invalid_credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (raw.includes('already registered') || raw.includes('user_already_exists')) {
    return 'هذا البريد الإلكتروني مسجّل من قبل؛ يمكنك تسجيل الدخول مباشرة.';
  }
  if (raw.includes('password should be at least') || raw.includes('weak_password') || raw.includes('at least 6')) {
    return 'كلمة المرور يجب أن تتكون من ٦ أحرف على الأقل.';
  }
  if (raw.includes('unable to validate email') || raw.includes('invalid email') || raw.includes('email address')) {
    return 'يرجى إدخال بريد إلكتروني صحيح.';
  }
  if (raw.includes('rate limit') || raw.includes('too many requests')) {
    return 'محاولات كثيرة متتالية؛ انتظر قليلاً ثم أعد المحاولة.';
  }
  if (raw.includes('email not confirmed')) {
    return 'يرجى تأكيد البريد الإلكتروني أولاً من رسالتك الواردة.';
  }
  if (raw.includes('failed to fetch') || raw.includes('network') || raw.includes('timeout')) {
    return 'تعذّر الاتصال بالخادم؛ تحقق من الإنترنت أو واصل كضيف وسيُحفظ عملك محليًا.';
  }
  return 'تعذّر إتمام الطلب حاليًا؛ يمكنك المحاولة مرة أخرى أو المتابعة كضيف.';
}

export function mergeFavorites(localList, remoteList, chapters, categories) {
  const safeRemote = normalizeFavorites(remoteList, chapters, categories);
  const safeLocal = normalizeFavorites(localList, chapters, categories);
  return normalizeFavorites([...safeRemote, ...safeLocal], chapters, categories);
}

export function mergeTasbih(localValue, remoteValue) {
  const local = normalizeTasbih(localValue);
  const remote = normalizeTasbih(remoteValue);
  if (remote.count === 0 && local.count > 0) return local;
  if (local.count > remote.count && local.phrase === remote.phrase) return local;
  return remote;
}

export function mergeDhikrProgress(localValue, remoteValue, today = localDayKey()) {
  const local = normalizeDhikrProgress(localValue, today);
  const remote = normalizeDhikrProgress(remoteValue, today);
  if (local.date !== today && remote.date !== today) return { date: today, values: {} };
  if (local.date !== today) return remote;
  if (remote.date !== today) return local;
  const merged = { ...remote.values };
  for (const [key, count] of Object.entries(local.values)) {
    merged[key] = Math.max(merged[key] || 0, count);
  }
  return { date: today, values: merged };
}

export function mergeTracker(localValue, remoteValue) {
  const local = normalizeTracker(localValue);
  const remote = normalizeTracker(remoteValue);
  const days = { ...remote.days };
  for (const [dayKey, entry] of Object.entries(local.days)) {
    if (!days[dayKey]) {
      days[dayKey] = entry;
      continue;
    }
    const rEntry = days[dayKey];
    const prayers = {};
    for (const p of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
      prayers[p] = entry.prayers?.[p] || rEntry.prayers?.[p] || '';
    }
    days[dayKey] = {
      prayers,
      sunan: Boolean(entry.sunan || rEntry.sunan),
      duha: Boolean(entry.duha || rEntry.duha),
      witr: Boolean(entry.witr || rEntry.witr),
      morningAdhkar: Boolean(entry.morningAdhkar || rEntry.morningAdhkar),
      eveningAdhkar: Boolean(entry.eveningAdhkar || rEntry.eveningAdhkar),
      quranWird: Boolean(entry.quranWird || rEntry.quranWird),
    };
  }
  return { days };
}

export function mergeKhatmah(localValue, remoteValue) {
  const local = normalizeKhatmah(localValue);
  const remote = normalizeKhatmah(remoteValue);
  if (!remote.active && local.active) return local;
  if (!local.active && remote.active) return remote;
  const completedDays = { ...remote.completedDays };
  for (const [dayKey, val] of Object.entries(local.completedDays || {})) {
    completedDays[dayKey] = Math.max(completedDays[dayKey] || 0, val);
  }
  return {
    ...remote,
    currentPage: Math.max(local.currentPage || 1, remote.currentPage || 1),
    completedDays,
  };
}

export function mergeUserState({ local, remote, chapters, categories, today = localDayKey() }) {
  const r = remote && typeof remote === 'object' ? remote : {};
  const remoteSettingsRaw = r.settings && typeof r.settings === 'object' ? { ...r.settings } : {};
  const remoteExtras = remoteSettingsRaw._extras || {};
  delete remoteSettingsRaw._extras;

  const favorites = mergeFavorites(local.favorites, r.favorites, chapters, categories);
  const remoteLastRead = normalizeLastRead(r.last_read, chapters);
  const localLastRead = normalizeLastRead(local.lastRead, chapters);
  const lastRead = remoteLastRead || localLastRead;
  const tasbih = mergeTasbih(local.tasbih, r.tasbih);
  const dhikrProgress = mergeDhikrProgress(local.dhikrProgress, r.dhikr_progress, today);
  const tracker = mergeTracker(local.tracker, remoteExtras.tracker);
  const khatmah = mergeKhatmah(local.khatmah, remoteExtras.khatmah);
  const settings = normalizeSettings({
    ...DEFAULT_SETTINGS,
    ...(local.settings || {}),
    ...remoteSettingsRaw,
  });
  let location = local.location;
  if (r.prayer_city && typeof r.prayer_city === 'object') {
    const predefined = CITIES.find((city) => city.id === r.prayer_city.id);
    if (predefined) location = predefined;
    else if (validStoredCity(r.prayer_city, r.prayer_city.id)) location = r.prayer_city;
  }
  const methodId = r.prayer_method != null
    ? normalizePrayerMethod(r.prayer_method, METHODS, local.methodId)
    : local.methodId;
  const theme = r.theme === 'light' || r.theme === 'dark' ? r.theme : local.theme;
  return { favorites, lastRead, tasbih, dhikrProgress, tracker, khatmah, settings, location, methodId, theme };
}

export async function fetchCloudSnapshot(userId) {
  if (!userId) return { profile: null, state: null };
  const [{ data: profile, error: profileErr }, { data: state, error: stateErr }] = await Promise.all([
    supabase.from('profiles').select('id, display_name, email, theme, updated_at').eq('id', userId).maybeSingle(),
    supabase.from('user_state').select('*').eq('user_id', userId).maybeSingle(),
  ]);
  if (profileErr && stateErr) throw profileErr;
  return { profile: profile || null, state: state || null };
}

export async function pushCloudSnapshot(userId, snapshot) {
  if (!userId) return null;
  const cityToSave = snapshot.location && snapshot.location.id !== 'current' ? snapshot.location : null;
  const settingsPayload = {
    ...(snapshot.settings || {}),
    _extras: {
      tracker: snapshot.tracker || { days: {} },
      khatmah: snapshot.khatmah || {},
    },
  };
  const payload = {
    user_id: userId,
    favorites: snapshot.favorites || [],
    last_read: snapshot.lastRead || null,
    tasbih: snapshot.tasbih || {},
    dhikr_progress: snapshot.dhikrProgress || {},
    settings: settingsPayload,
    ...(cityToSave ? { prayer_city: cityToSave } : {}),
    prayer_method: Number(snapshot.methodId) || 5,
    theme: snapshot.theme === 'light' ? 'light' : 'dark',
  };
  const { data, error } = await supabase
    .from('user_state')
    .upsert(payload, { onConflict: 'user_id' })
    .select('updated_at')
    .single();
  if (error) throw error;
  return data;
}

export async function saveProfileDisplayName(userId, displayName, email = '') {
  if (!userId) return null;
  const cleanName = String(displayName || '').trim().slice(0, 60);
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: userId, display_name: cleanName, ...(email ? { email } : {}) }, { onConflict: 'id' })
    .select('id, display_name, email, theme, updated_at')
    .single();
  if (error) throw error;
  supabase.auth.updateUser({ data: { display_name: cleanName } }).catch(() => {});
  return data;
}
