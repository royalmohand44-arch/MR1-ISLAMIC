import { supabase } from './supabase';
import {
  DEFAULT_TASBIH,
  normalizeAyahNotes,
  normalizeDeletedFavorites,
  normalizeDhikrProgress,
  normalizeFavorites,
  normalizeKhatmah,
  normalizeLastRead,
  normalizePrayerMethod,
  normalizeTasbih,
  normalizeTimestamp,
  normalizeTracker,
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

export function mergeTombstones(localDeleted, remoteDeleted) {
  const local = normalizeDeletedFavorites(localDeleted);
  const remote = normalizeDeletedFavorites(remoteDeleted);
  const merged = { ...remote };
  for (const [key, ts] of Object.entries(local)) {
    merged[key] = Math.max(merged[key] || 0, ts);
  }
  const entries = Object.entries(merged).sort((a, b) => b[1] - a[1]).slice(0, 250);
  return Object.fromEntries(entries);
}

export function mergeFavorites(localList, remoteList, chapters, categories, tombstones = {}) {
  const safeRemote = normalizeFavorites(remoteList, chapters, categories);
  const safeLocal = normalizeFavorites(localList, chapters, categories);
  const cleanTombstones = normalizeDeletedFavorites(tombstones);
  const byKey = new Map();

  for (const item of [...safeRemote, ...safeLocal]) {
    const existing = byKey.get(item.key);
    const deletedAt = cleanTombstones[item.key] || 0;
    const itemTs = normalizeTimestamp(item.addedAt);
    if (deletedAt && (!itemTs || deletedAt >= itemTs)) {
      byKey.delete(item.key);
      continue;
    }
    if (!existing) {
      byKey.set(item.key, item);
    } else {
      const prevTs = normalizeTimestamp(existing.addedAt);
      if (itemTs >= prevTs) byKey.set(item.key, item);
    }
  }
  return Array.from(byKey.values());
}

export function mergeAyahNotes(localNotes, remoteNotes, chapters) {
  const local = normalizeAyahNotes(localNotes, chapters);
  const remote = normalizeAyahNotes(remoteNotes, chapters);
  const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
  const merged = {};
  for (const key of keys) {
    const l = local[key];
    const r = remote[key];
    if (!l) merged[key] = r;
    else if (!r) merged[key] = l;
    else merged[key] = (l.updatedAt || 0) >= (r.updatedAt || 0) ? l : r;
  }
  return merged;
}

export function mergeTasbih(localValue, remoteValue) {
  const local = normalizeTasbih(localValue);
  const remote = normalizeTasbih(remoteValue);
  const localTs = normalizeTimestamp(local.updatedAt);
  const remoteTs = normalizeTimestamp(remote.updatedAt);

  if (localTs && remoteTs) {
    return remoteTs > localTs ? remote : local;
  }
  if (localTs && !remoteTs) {
    if (remote.count === 0) return local;
    return local.count >= remote.count ? local : remote;
  }
  if (remoteTs && !localTs) {
    if (local.count === 0) return remote;
    return remote.count >= local.count ? remote : local;
  }

  if (remote.count === 0 && local.count > 0) return local;
  if (local.count > remote.count && local.phrase === remote.phrase) return local;
  return remote;
}

export function mergeLastRead(localLastRead, remoteLastRead, chapters) {
  const cleanLocal = normalizeLastRead(localLastRead, chapters);
  const cleanRemote = normalizeLastRead(remoteLastRead, chapters);
  if (!cleanLocal) return cleanRemote;
  if (!cleanRemote) return cleanLocal;
  const localTs = normalizeTimestamp(cleanLocal.updatedAt);
  const remoteTs = normalizeTimestamp(cleanRemote.updatedAt);
  if (localTs || remoteTs) {
    return localTs > remoteTs ? cleanLocal : cleanRemote;
  }
  return cleanRemote;
}

export function mergeDhikrProgress(localValue, remoteValue, today = localDayKey()) {
  const local = normalizeDhikrProgress(localValue, today);
  const remote = normalizeDhikrProgress(remoteValue, today);
  if (local.date !== today && remote.date !== today) return { date: today, values: {} };
  if (local.date !== today) return remote;
  if (remote.date !== today) return local;
  const keys = new Set([...Object.keys(local.values), ...Object.keys(remote.values)]);
  const merged = {};
  const localTs = normalizeTimestamp(local.updatedAt);
  const remoteTs = normalizeTimestamp(remote.updatedAt);

  for (const key of keys) {
    const lVal = local.values[key];
    const rVal = remote.values[key];
    if (lVal === undefined) merged[key] = rVal;
    else if (rVal === undefined) merged[key] = lVal;
    else if (localTs && remoteTs && localTs !== remoteTs) {
      if (localTs > remoteTs && lVal === 0 && rVal > 0) merged[key] = 0;
      else if (remoteTs > localTs && rVal === 0 && lVal > 0) merged[key] = 0;
      else merged[key] = Math.max(lVal, rVal);
    } else {
      merged[key] = Math.max(lVal, rVal);
    }
  }
  const latestTs = Math.max(localTs, remoteTs);
  return latestTs ? { date: today, values: merged, updatedAt: latestTs } : { date: today, values: merged };
}

export function mergeTracker(localValue, remoteValue) {
  const local = normalizeTracker(localValue);
  const remote = normalizeTracker(remoteValue);
  const days = new Set([...Object.keys(local.days), ...Object.keys(remote.days)]);
  const mergedDays = {};
  for (const dayKey of days) {
    const l = local.days[dayKey];
    const r = remote.days[dayKey];
    if (!l) {
      mergedDays[dayKey] = r;
      continue;
    }
    if (!r) {
      mergedDays[dayKey] = l;
      continue;
    }
    const lTs = normalizeTimestamp(l.updatedAt);
    const rTs = normalizeTimestamp(r.updatedAt);
    if (lTs && rTs) {
      mergedDays[dayKey] = lTs >= rTs ? l : r;
    } else {
      const prayers = {};
      for (const p of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
        prayers[p] = l.prayers?.[p] || r.prayers?.[p] || '';
      }
      const ts = Math.max(lTs, rTs);
      mergedDays[dayKey] = {
        prayers,
        sunan: Boolean(l.sunan || r.sunan),
        duha: Boolean(l.duha || r.duha),
        witr: Boolean(l.witr || r.witr),
        morningAdhkar: Boolean(l.morningAdhkar || r.morningAdhkar),
        eveningAdhkar: Boolean(l.eveningAdhkar || r.eveningAdhkar),
        quranWird: Boolean(l.quranWird || r.quranWird),
        ...(ts ? { updatedAt: ts } : {}),
      };
    }
  }
  return { days: mergedDays };
}

export function mergeKhatmah(localValue, remoteValue) {
  const local = normalizeKhatmah(localValue);
  const remote = normalizeKhatmah(remoteValue);
  const localTs = normalizeTimestamp(local.updatedAt);
  const remoteTs = normalizeTimestamp(remote.updatedAt);

  const completedDays = { ...local.completedDays };
  for (const [k, v] of Object.entries(remote.completedDays || {})) {
    completedDays[k] = Math.max(completedDays[k] || 0, Number(v) || 0);
  }
  const historyMap = new Map();
  for (const item of [...(remote.history || []), ...(local.history || [])]) {
    historyMap.set(item.id, item);
  }
  const history = Array.from(historyMap.values()).slice(0, 20);

  if (localTs && remoteTs) {
    const winner = localTs >= remoteTs ? local : remote;
    return { ...winner, completedDays, history, updatedAt: Math.max(localTs, remoteTs) };
  }
  if (!local.active && !remote.active) return { ...local, completedDays, history };
  if (local.active && !remote.active) return { ...local, completedDays, history };
  if (!local.active && remote.active) return { ...remote, completedDays, history };

  return {
    ...remote,
    currentPage: Math.max(local.currentPage || 1, remote.currentPage || 1),
    completedDays,
    history,
    ...(Math.max(localTs, remoteTs) ? { updatedAt: Math.max(localTs, remoteTs) } : {}),
  };
}

export function mergeUserState({ local, remote, chapters, categories, today = localDayKey() }) {
  const r = remote && typeof remote === 'object' ? remote : {};
  const remoteSettingsRaw = r.settings && typeof r.settings === 'object' ? { ...r.settings } : {};
  const remoteExtras = remoteSettingsRaw._extras || {};
  delete remoteSettingsRaw._extras;
  const localSyncMeta = local.syncMeta || {};

  const deletedFavorites = mergeTombstones(local.deletedFavorites, remoteExtras.deletedFavorites);
  const favorites = mergeFavorites(local.favorites, r.favorites, chapters, categories, deletedFavorites);
  const ayahNotes = mergeAyahNotes(local.ayahNotes, remoteExtras.ayahNotes, chapters);
  const lastRead = mergeLastRead(local.lastRead, r.last_read, chapters);
  const tasbih = mergeTasbih(local.tasbih, r.tasbih);
  const dhikrProgress = mergeDhikrProgress(local.dhikrProgress, r.dhikr_progress, today);
  const tracker = mergeTracker(local.tracker, remoteExtras.tracker);
  const khatmah = mergeKhatmah(local.khatmah, remoteExtras.khatmah);

  const localSettingsTs = normalizeTimestamp(localSyncMeta.settingsUpdatedAt);
  const remoteSettingsTs = normalizeTimestamp(remoteExtras.settingsUpdatedAt);
  const settings = normalizeSettings(
    localSettingsTs && remoteSettingsTs && localSettingsTs > remoteSettingsTs
      ? { ...DEFAULT_SETTINGS, ...remoteSettingsRaw, ...(local.settings || {}) }
      : { ...DEFAULT_SETTINGS, ...(local.settings || {}), ...remoteSettingsRaw },
  );

  const localPrefTs = normalizeTimestamp(localSyncMeta.preferencesUpdatedAt);
  const remotePrefTs = normalizeTimestamp(remoteExtras.preferencesUpdatedAt);
  const preferLocalPrefs = localPrefTs > remotePrefTs;

  let location = local.location;
  if (!preferLocalPrefs && r.prayer_city && typeof r.prayer_city === 'object') {
    const predefined = CITIES.find((city) => city.id === r.prayer_city.id);
    if (predefined) location = predefined;
    else if (validStoredCity(r.prayer_city, r.prayer_city.id)) location = r.prayer_city;
  }

  const methodId = preferLocalPrefs
    ? normalizePrayerMethod(local.methodId, METHODS)
    : r.prayer_method != null
      ? normalizePrayerMethod(r.prayer_method, METHODS)
      : local.methodId;

  const theme = preferLocalPrefs
    ? (local.theme === 'light' || local.theme === 'dark' ? local.theme : 'dark')
    : (r.theme === 'light' || r.theme === 'dark' ? r.theme : local.theme);

  const syncMeta = {
    settingsUpdatedAt: Math.max(localSettingsTs, remoteSettingsTs),
    preferencesUpdatedAt: Math.max(localPrefTs, remotePrefTs),
  };

  return {
    favorites, deletedFavorites, ayahNotes, lastRead, tasbih, dhikrProgress,
    tracker, khatmah, settings, location, methodId, theme, syncMeta,
  };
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
      deletedFavorites: snapshot.deletedFavorites || {},
      ayahNotes: snapshot.ayahNotes || {},
      settingsUpdatedAt: snapshot.syncMeta?.settingsUpdatedAt || Date.now(),
      preferencesUpdatedAt: snapshot.syncMeta?.preferencesUpdatedAt || Date.now(),
    },
  };
  const payload = {
    user_id: userId,
    favorites: snapshot.favorites || [],
    last_read: snapshot.lastRead || null,
    tasbih: snapshot.tasbih || DEFAULT_TASBIH,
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
