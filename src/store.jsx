import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { adhkar, chapters, fallbackReciters, juzs } from './data';
import {
  audioUrl, calculateTimings, CITIES, cleanTime, dateKey, findNextPrayer,
  formatHijri, getMoshaf, localDayKey, METHODS, resolvedAdhkarSchedule, toArabic,
} from './lib';
import { validStoredCity } from './cities';
import { createPracticeSession, nextPracticeStep, practiceAudioUrl } from './practice';
import { parseTanzilText, verifyTanzilText } from './quranText';
import {
  buildBackupPayload,
  DEFAULT_KHATMAH, DEFAULT_TASBIH, DEFAULT_TRACKER,
  normalizeAudioResumeMap, normalizeAyahNotes, normalizeDeletedFavorites,
  normalizeDhikrProgress, normalizeFavorites, normalizeKhatmah, normalizeLastRead,
  normalizePrayerMethod, normalizeTasbih, normalizeTracker, parseBackupPayload,
} from './persistedState';
import { DEFAULT_SETTINGS, normalizeSettings, PLAYBACK_SPEED_OPTIONS, SETTINGS_STORAGE_KEY } from './settings';
import { useTheme } from './theme';
import { supabase } from './supabase';
import {
  fetchCloudSnapshot, mergeUserState, pushCloudSnapshot,
  saveProfileDisplayName, translateAuthError,
} from './cloudSync';
import {
  applyServiceWorkerUpdate, audioOfflineKey, clearAllOfflineAudio, downloadAudioOffline, downloadMushafOffline,
  downloadTafsirOffline, isAudioOffline, isMushafOfflineReady, isTafsirOfflineReady, onServiceWorkerUpdate,
  readMushafOfflineFlag, readOfflineAudioIndex, readTafsirOfflineFlag,
  removeAudioOffline, removeMushafOffline, removeTafsirOffline, resolvePlayableAudioSrc, useOnlineStatus,
} from './offline';
import {
  checkDueWebTriggers, getPermissionStates, hasNativeOverlayBridge, launchNativeAdhanPreview,
  pickPeriodicDhikr, playAdhanSound, playDhikrSound, playReminderClip,
  requestBatteryOptimizationAccess, requestExactAlarmPermission, requestNotificationPermission,
  requestOverlayPermission, scheduleAppNotifications, showInstantNotification, stopAdhanSound, stopDhikrSound,
} from './notifications';
import { isNativeOrInstalledApp } from './install';

const AppContext = createContext(null);

function useStoredState(key, initial, normalize = (value) => value) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? (typeof initial === 'function' ? initial() : initial) : normalize(JSON.parse(saved));
    } catch {
      return typeof initial === 'function' ? initial() : initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage can be unavailable */ }
  }, [key, value]);
  return [value, setValue];
}

function initialCachedReciters() {
  try {
    const cached = JSON.parse(localStorage.getItem('mr1-reciters-cache') || 'null');
    if (Array.isArray(cached) && cached.length) return cached;
  } catch { /* ignore */ }
  return fallbackReciters;
}

export function AppProvider({ children }) {
  const online = useOnlineStatus();
  const { theme, setTheme: setRawTheme } = useTheme();
  const [now, setNow] = useState(() => new Date());
  const [syncMeta, setSyncMeta] = useStoredState('mr1-sync-meta', () => ({ settingsUpdatedAt: 0, preferencesUpdatedAt: 0 }));
  const [settings, setSettings] = useStoredState(SETTINGS_STORAGE_KEY, () => structuredClone(DEFAULT_SETTINGS), normalizeSettings);
  const updateSettings = useCallback((patch) => {
    setSyncMeta((meta) => ({ ...(meta || {}), settingsUpdatedAt: Date.now() }));
    setSettings((old) => normalizeSettings(typeof patch === 'function' ? patch(old) : { ...old, ...patch }));
  }, [setSettings, setSyncMeta]);

  const setTheme = useCallback((nextTheme) => {
    setSyncMeta((meta) => ({ ...(meta || {}), preferencesUpdatedAt: Date.now() }));
    setRawTheme(nextTheme);
  }, [setRawTheme, setSyncMeta]);

  const [permissions, setPermissions] = useState({
    notifications: 'prompt',
    location: 'prompt',
    overlay: 'unsupported',
    exactAlarm: 'unsupported',
    batteryOptimization: 'unsupported',
  });

  // Save a built-in city ID or a public GeoNames city center, never device GPS.
  const [location, setLocationState] = useState(() => {
    try {
      const id = localStorage.getItem('mr1-prayer-city');
      const predefined = CITIES.find((city) => city.id === id);
      if (predefined) return predefined;
      const city = JSON.parse(localStorage.getItem('mr1-prayer-city-data') || 'null');
      return validStoredCity(city, id) ? city : CITIES[0];
    } catch { return CITIES[0]; }
  });
  const [locationBusy, setLocationBusy] = useState(false);
  const locationRequest = useRef(0);
  const setLocation = useCallback((city) => {
    locationRequest.current += 1;
    setLocationBusy(false);
    setSyncMeta((meta) => ({ ...(meta || {}), preferencesUpdatedAt: Date.now() }));
    setLocationState(city);
  }, [setSyncMeta]);

  const [methodId, setMethodIdRaw] = useStoredState('mr1-prayer-method', 5, (value) => normalizePrayerMethod(value, METHODS));
  const setMethodId = useCallback((nextId) => {
    setSyncMeta((meta) => ({ ...(meta || {}), preferencesUpdatedAt: Date.now() }));
    setMethodIdRaw(nextId);
  }, [setMethodIdRaw, setSyncMeta]);

  const [apiPrayer, setApiPrayer] = useState({ status: 'loading' });
  const [favorites, setFavorites] = useStoredState('mr1-favorites', [], (value) => normalizeFavorites(value, chapters, adhkar));
  const [deletedFavorites, setDeletedFavorites] = useStoredState('mr1-deleted-favorites', {}, normalizeDeletedFavorites);
  const [ayahNotes, setAyahNotes] = useStoredState('mr1-ayah-notes', {}, (value) => normalizeAyahNotes(value, chapters));
  const [lastRead, setLastReadRaw] = useStoredState('mr1-last-read', null, (value) => normalizeLastRead(value, chapters));
  const setLastRead = useCallback((valueOrUpdater) => {
    setLastReadRaw((prev) => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
      if (!next) return null;
      if (prev && prev.surah === next.surah && prev.ayah === next.ayah && prev.updatedAt) return prev;
      return { surah: next.surah, ayah: next.ayah, updatedAt: next.updatedAt || Date.now() };
    });
  }, [setLastReadRaw]);
  const [dhikrProgress, setDhikrProgress] = useStoredState('mr1-dhikr-progress', () => ({ date: localDayKey(), values: {} }), (value) => normalizeDhikrProgress(value, localDayKey()));
  const [tasbih, setTasbihRaw] = useStoredState('mr1-tasbih', DEFAULT_TASBIH, normalizeTasbih);
  const setTasbih = useCallback((valueOrUpdater) => {
    setTasbihRaw((prev) => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
      const clean = normalizeTasbih(next);
      return { ...clean, updatedAt: Date.now() };
    });
  }, [setTasbihRaw]);
  const [tracker, setTracker] = useStoredState('mr1-ibadah-tracker', () => structuredClone(DEFAULT_TRACKER), normalizeTracker);
  const [khatmah, setKhatmah] = useStoredState('mr1-khatmah-plan', () => structuredClone(DEFAULT_KHATMAH), normalizeKhatmah);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [quran, setQuran] = useState(null);
  const [quranError, setQuranError] = useState(false);
  const quranPromise = useRef(null);
  const [reciters, setReciters] = useState(() => initialCachedReciters());
  const [reciterStatus, setReciterStatus] = useState('loading');
  const [selectedReciterId, setSelectedReciterId] = useState(123);
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [track, setTrack] = useState(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioError, setAudioError] = useState('');
  const [audioQueue, setAudioQueue] = useStoredState('mr1-audio-queue', [], (val) => (Array.isArray(val) ? val.slice(0, 40) : []));
  const [audioResumeMap, setAudioResumeMap] = useStoredState('mr1-audio-resume', {}, normalizeAudioResumeMap);
  const [sleepTimerMode, setSleepTimerMode] = useState('off');
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const sleepTimerModeRef = useRef('off');
  sleepTimerModeRef.current = sleepTimerMode;
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const [practice, setPractice] = useState(null);
  const practiceRef = useRef(null);
  const pageRecitationQueueRef = useRef(null);
  const audioRef = useRef(null);
  const audioRequest = useRef(0);
  const activeObjectUrl = useRef(null);
  const lastAudioSecond = useRef(-1);
  const pendingResumeTimeRef = useRef(0);

  const [mushafOffline, setMushafOffline] = useState(() => Capacitor.isNativePlatform() || readMushafOfflineFlag());
  const [mushafDownloadProgress, setMushafDownloadProgress] = useState(null);
  const [tafsirOffline, setTafsirOffline] = useState(() => Capacitor.isNativePlatform() || readTafsirOfflineFlag());
  const [tafsirDownloadProgress, setTafsirDownloadProgress] = useState(null);
  const [offlineAudio, setOfflineAudio] = useState(() => readOfflineAudioIndex());
  const [audioDownloading, setAudioDownloading] = useState({});
  const [adhanPlaying, setAdhanPlaying] = useState(false);
  const [adhanOverlay, setAdhanOverlay] = useState(null);
  const [activeAlert, setActiveAlert] = useState(null);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [appInstalled, setAppInstalled] = useState(() => isNativeOrInstalledApp());

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const hydratedUserRef = useRef(null);
  const suppressNextPushRef = useRef(false);
  const pendingSignupRef = useRef(false);
  const syncTimerRef = useRef(null);
  const syncRetryCountRef = useRef(0);
  const syncRetryTimerRef = useRef(null);
  const wasOnlineRef = useRef(online);
  const stateRef = useRef(null);
  stateRef.current = {
    favorites, deletedFavorites, ayahNotes, lastRead, tasbih, dhikrProgress,
    tracker, khatmah, settings, location, methodId, theme, syncMeta,
  };

  useEffect(() => {
    const unsub = onServiceWorkerUpdate(() => {
      setSwUpdateAvailable(true);
    });
    return unsub;
  }, []);

  const applyAppUpdate = useCallback(() => {
    applyServiceWorkerUpdate();
  }, []);

  // Defer offline readiness probes slightly so first paint is never delayed
  useEffect(() => {
    const t = window.setTimeout(() => {
      isMushafOfflineReady().then((ready) => setMushafOffline(ready)).catch(() => {});
      isTafsirOfflineReady().then((ready) => setTafsirOffline(ready)).catch(() => {});
    }, 180);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const refreshPermissions = () => {
      getPermissionStates().then(setPermissions).catch(() => {});
    };
    const t = window.setTimeout(refreshPermissions, 220);
    if (typeof window === 'undefined') return () => window.clearTimeout(t);
    window.addEventListener('focus', refreshPermissions);
    let appListener = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) refreshPermissions();
      }).then((handle) => { appListener = handle; }).catch(() => {});
    }
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('focus', refreshPermissions);
      appListener?.remove?.().catch?.(() => {});
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPromptEvent(event);
    };
    const onAppInstalled = () => {
      setInstallPromptEvent(null);
      setAppInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return undefined;
    let listener = null;
    CapApp.addListener('backButton', ({ canGoBack }) => {
      const hash = window.location.hash || '#/';
      const atHome = hash === '' || hash === '#' || hash === '#/';
      if (canGoBack && !atHome) {
        window.history.back();
        return;
      }
      if (!atHome) {
        window.location.hash = '#/';
        return;
      }
      CapApp.exitApp().catch(() => {});
    }).then((handle) => { listener = handle; }).catch(() => {});
    return () => {
      listener?.remove?.().catch?.(() => {});
    };
  }, []);

  useEffect(() => {
    if (location.id === 'current') return;
    try {
      localStorage.setItem('mr1-prayer-city', location.id);
      if (validStoredCity(location, location.id)) localStorage.setItem('mr1-prayer-city-data', JSON.stringify(location));
      else localStorage.removeItem('mr1-prayer-city-data');
    } catch { /* storage can be unavailable */ }
  }, [location]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3000);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const dayKey = dateKey(now, location.timeZone);
  const tomorrowKey = dateKey(now, location.timeZone, 1);
  const prayerRequestKey = `${location.latitude},${location.longitude},${methodId},${dayKey}`;

  useEffect(() => {
    if (!online || settings.autoCalculateOffline) {
      setApiPrayer({ status: 'offline', key: prayerRequestKey });
      return undefined;
    }
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 7000);
    setApiPrayer({ status: 'loading', key: prayerRequestKey });
    const getDay = async (date) => {
      const params = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), method: String(methodId) });
      if (location.id !== 'current') params.set('timezonestring', location.timeZone);
      const response = await fetch(`https://api.aladhan.com/v1/timings/${date}?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error('Prayer times unavailable');
      const body = await response.json();
      const timings = body.data?.timings;
      const required = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      const meta = body.data?.meta;
      const returnedDate = body.data?.date?.gregorian?.date;
      if (body.code !== 200 || required.some((name) => !cleanTime(timings?.[name]))
        || (returnedDate && returnedDate !== date)
        || (meta?.method?.id != null && Number(meta.method.id) !== Number(methodId))
        || (location.id !== 'current' && meta?.timezone && meta.timezone !== location.timeZone)) throw new Error('Invalid prayer times');
      return body.data;
    };
    Promise.all([getDay(dayKey), getDay(tomorrowKey)])
      .then(([today, tomorrow]) => {
        if (!active) return;
        setApiPrayer({ status: 'live', key: prayerRequestKey, today: today.timings, tomorrow: tomorrow.timings, hijri: today.date?.hijri });
        const apiZone = today.meta?.timezone;
        if (location.id === 'current' && apiZone && apiZone !== location.timeZone) {
          try {
            new Intl.DateTimeFormat('en', { timeZone: apiZone }).format();
            setLocationState((old) => old.id === 'current' && old.latitude === location.latitude && old.longitude === location.longitude
              ? { ...old, timeZone: apiZone } : old);
          } catch { /* keep the device time zone */ }
        }
      })
      .catch(() => {
        if (active) setApiPrayer((current) => current.key === prayerRequestKey ? { status: 'offline', key: prayerRequestKey } : current);
      })
      .finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [prayerRequestKey, dayKey, tomorrowKey, location.latitude, location.longitude, location.id, location.timeZone, methodId, online, settings.autoCalculateOffline]);

  const fallbackToday = useMemo(() => calculateTimings(location, now, methodId), [location, dayKey, methodId]); // eslint-disable-line react-hooks/exhaustive-deps
  const fallbackTomorrow = useMemo(() => calculateTimings(location, now, methodId, 1), [location, dayKey, methodId]); // eslint-disable-line react-hooks/exhaustive-deps
  const isLivePrayer = apiPrayer.status === 'live' && apiPrayer.key === prayerRequestKey;
  const timings = isLivePrayer ? apiPrayer.today : fallbackToday;
  const tomorrowTimings = isLivePrayer ? apiPrayer.tomorrow : fallbackTomorrow;
  const nextPrayer = findNextPrayer(timings, tomorrowTimings, now, location.timeZone);
  const adhkarSchedule = useMemo(() => resolvedAdhkarSchedule(settings, timings), [settings, timings]);

  useEffect(() => {
    if (!nextPrayer) return undefined;
    const delay = Math.max(0, nextPrayer.remaining * 1000 - now.getMilliseconds() + 200);
    const timer = window.setTimeout(() => setNow(new Date()), delay);
    return () => window.clearTimeout(timer);
  }, [nextPrayer?.key, nextPrayer?.remaining, nextPrayer?.tomorrow, now]);

  const hijriOffset = Number(settings.hijriOffsetDays) || 0;
  const hijri = isLivePrayer && hijriOffset === 0 ? apiPrayer.hijri : null;
  const hijriDate = hijri?.day && hijri?.month?.ar && hijri?.year
    ? `${toArabic(Number(hijri.day))} ${hijri.month.ar} ${toArabic(Number(hijri.year))} هـ`
    : formatHijri(now, location.timeZone, hijriOffset);
  const currentMethod = METHODS.find((item) => item.id === Number(methodId)) || METHODS[0];

  const locate = useCallback(async ({ silent = false } = {}) => {
    const request = ++locationRequest.current;
    setLocationBusy(true);
    if (Capacitor.isNativePlatform()) {
      try {
        const perm = await Geolocation.requestPermissions();
        setPermissions((old) => ({ ...old, location: perm.location || 'prompt' }));
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
        if (request !== locationRequest.current) return;
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
        setLocationState({ id: 'current', label: 'موقعك الحالي', latitude: pos.coords.latitude, longitude: pos.coords.longitude, timeZone });
        setLocationBusy(false);
        if (!silent) notify('تم تحديث موقعك بنجاح');
      } catch {
        if (request !== locationRequest.current) return;
        setLocationBusy(false);
        if (!silent) notify('تعذّر تحديد الموقع. تأكد من السماح به أو اختر مدينة يدويًا.');
      }
      return;
    }
    if (!navigator.geolocation) {
      setLocationBusy(false);
      if (!silent) notify('المتصفح لا يدعم تحديد الموقع. يمكنك اختيار مدينة من مواقيت الصلاة.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return;
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
        setLocationState({ id: 'current', label: 'موقعك الحالي', latitude: coords.latitude, longitude: coords.longitude, timeZone });
        setLocationBusy(false);
        getPermissionStates().then(setPermissions).catch(() => {});
        if (!silent) notify('تم تحديث موقعك بنجاح');
      },
      () => {
        if (request !== locationRequest.current) return;
        setLocationBusy(false);
        getPermissionStates().then(setPermissions).catch(() => {});
        if (!silent) notify('تعذّر تحديد الموقع. تأكد من السماح به أو اختر مدينة يدويًا.');
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }, [notify]);

  // Native launch permissions + notification tap routing & live adhan overlay (deferred cleanly so startup stays instant)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let actionHandle = null;
    let recvHandle = null;
    LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const extra = event?.notification?.extra;
      if (extra?.kind === 'adhan') {
        setAdhanOverlay({
          prayerKey: extra.prayer || extra.prayerKey || '',
          prayerLabel: extra.prayerLabel || '',
          timeLabel: extra.timeLabel || '',
        });
      }
      if (extra?.route) window.location.hash = `#${extra.route.startsWith('/') ? extra.route : `/${extra.route}`}`;
    }).then((listener) => { actionHandle = listener; }).catch(() => {});
    LocalNotifications.addListener('localNotificationReceived', (notification) => {
      const extra = notification?.extra;
      if (extra?.kind === 'adhan') {
        setAdhanOverlay({
          prayerKey: extra.prayer || extra.prayerKey || '',
          prayerLabel: extra.prayerLabel || '',
          timeLabel: extra.timeLabel || '',
        });
        setAdhanPlaying(true);
        playAdhanSound(settings.adhanVolume, () => setAdhanPlaying(false), settings.adhanVoice);
      } else if (extra?.kind === 'periodic-dhikr') {
        setActiveAlert({
          kind: 'periodic-dhikr',
          title: notification.title,
          body: notification.body,
          route: extra.route || '/tasbih',
          phraseId: extra.phraseId || 'salawat',
        });
      }
    }).then((listener) => { recvHandle = listener; }).catch(() => {});

    let initTimer = null;
    if (!settings.onboardingDone) {
      initTimer = window.setTimeout(async () => {
        const notifStatus = await requestNotificationPermission();
        updateSettings({
          onboardingDone: true,
          notificationsEnabled: notifStatus === 'granted',
        });
        setPermissions(await getPermissionStates());
      }, 650);
    }
    return () => {
      if (initTimer) window.clearTimeout(initTimer);
      actionHandle?.remove?.().catch?.(() => {});
      recvHandle?.remove?.().catch?.(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Service worker notification click routing on Web
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
    const handler = (event) => {
      if (event.data?.type === 'mr1-navigate' && event.data.route) {
        window.location.hash = `#${event.data.route.startsWith('/') ? event.data.route : `/${event.data.route}`}`;
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, []);

  // Sync native scheduled notifications in the background without blocking startup render
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    const timer = window.setTimeout(() => {
      scheduleAppNotifications({ settings, location, methodId, timings });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [settings, location, methodId, timings]);

  // Web foreground prayer & adhkar trigger watcher
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return undefined;
    const check = () => {
      const due = checkDueWebTriggers({ settings, timings, now: new Date(), timeZone: location.timeZone });
      if (!due) return;
      setActiveAlert(due);
      showInstantNotification(due.title, due.body, due.route);
      if (due.playAdhan) {
        setAdhanOverlay({
          prayerKey: due.prayer || '',
          prayerLabel: due.prayerLabel || '',
          timeLabel: due.timeLabel || '',
        });
        setAdhanPlaying(true);
        playAdhanSound(settings.adhanVolume, () => setAdhanPlaying(false), settings.adhanVoice);
      } else if (due.playClip) {
        playReminderClip(due.playClip, settings.adhanVolume);
      } else if (due.playDhikrVoice) {
        playDhikrSound(due.phraseId || 'salawat', settings.periodicDhikrVolume);
      }
    };
    const startTimer = window.setTimeout(check, 500);
    const interval = window.setInterval(check, 15000);
    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(interval);
    };
  }, [settings, timings, location.timeZone]);

  const requestPermissionsFlow = useCallback(async ({ askLocation = true } = {}) => {
    const notif = await requestNotificationPermission();
    const enabled = notif === 'granted';
    updateSettings({ onboardingDone: true, notificationsEnabled: enabled || settings.notificationsEnabled });
    if (askLocation) await locate({ silent: true });
    const nextPerm = await getPermissionStates();
    setPermissions(nextPerm);
    if (enabled) notify('تم تفعيل التنبيهات بنجاح');
    else notify('تم حفظ التفضيل — يمكنك تفعيل التنبيهات لاحقًا من الإعدادات');
    return nextPerm;
  }, [locate, notify, settings.notificationsEnabled, updateSettings]);

  const previewAdhan = useCallback((options = {}) => {
    const showOverlay = options?.fullscreen !== false;
    const voiceId = options?.voiceId || settings.adhanVoice;
    const prayerKey = options?.prayerKey || nextPrayer?.key || 'Dhuhr';
    const prayerLabel = options?.prayerLabel || nextPrayer?.label || 'الظهر';
    if (adhanPlaying && !showOverlay) {
      stopAdhanSound();
      setAdhanPlaying(false);
      setAdhanOverlay(null);
      return;
    }
    if (showOverlay) {
      setAdhanOverlay({
        prayerKey,
        prayerLabel,
        timeLabel: timings?.[prayerKey] || '',
      });
    }
    setAdhanPlaying(true);
    playAdhanSound(settings.adhanVolume, () => setAdhanPlaying(false), voiceId).then((ok) => {
      if (!ok) {
        setAdhanPlaying(false);
        if (!showOverlay) notify('اضغط مرة أخرى لتشغيل صوت الأذان');
      }
    });
  }, [adhanPlaying, nextPrayer, notify, settings.adhanVoice, settings.adhanVolume, timings]);

  const stopAdhan = useCallback(() => {
    stopAdhanSound();
    setAdhanPlaying(false);
  }, []);

  const dismissAdhanOverlay = useCallback(() => {
    stopAdhan();
    setAdhanOverlay(null);
  }, [stopAdhan]);

  const previewPeriodicDhikr = useCallback((phraseId) => {
    const chosen = pickPeriodicDhikr(phraseId || settings.periodicDhikrPhrase, 0);
    playDhikrSound(chosen.id, settings.periodicDhikrVolume).then((ok) => {
      if (ok) notify(`تذكير صوتي: ${chosen.label}`);
      else notify('تعذّر تشغيل الصوت الآن');
    });
  }, [notify, settings.periodicDhikrPhrase, settings.periodicDhikrVolume]);

  const dismissAlert = useCallback(() => {
    stopAdhan();
    stopDhikrSound();
    setActiveAlert(null);
  }, [stopAdhan]);

  const requestOverlayAccess = useCallback(() => {
    const ok = requestOverlayPermission();
    if (!ok) notify('ميزة العرض فوق التطبيقات مخصصة لتطبيق الأندرويد');
    else notify('فعّل «السماح بالعرض فوق التطبيقات الأخرى» ثم ارجع للتطبيق');
    return ok;
  }, [notify]);

  const requestExactAlarmAccess = useCallback(() => {
    const ok = requestExactAlarmPermission();
    if (ok) notify('فعّل إذن المنبهات الدقيقة لضبط وقت الأذان بدقة');
    return ok;
  }, [notify]);

  const requestBatteryAccess = useCallback(() => {
    const ok = requestBatteryOptimizationAccess();
    if (ok) notify('اختر «غير مقيد / السماح» لتعمل تنبيهات الأذان دومًا في الخلفية');
    return ok;
  }, [notify]);

  const previewNativeAdhan = useCallback(() => {
    const key = nextPrayer?.key || 'Dhuhr';
    const label = nextPrayer?.label || 'الظهر';
    const timeLabel = cleanTime(timings?.[key]) || '';
    const launched = launchNativeAdhanPreview({
      prayerLabel: label,
      timeLabel,
      locationLabel: location?.label || 'موقعك الحالي',
      voiceId: settings.adhanVoice,
      volume: settings.adhanVolume,
    });
    if (!launched) {
      previewAdhan({ fullscreen: true });
    }
  }, [location?.label, nextPrayer, previewAdhan, settings.adhanVoice, settings.adhanVolume, timings]);

  const ensureQuran = useCallback(() => {
    if (!quranPromise.current) {
      quranPromise.current = fetch(`${import.meta.env.BASE_URL}data/quran-uthmani.txt`)
        .then((response) => {
          if (!response.ok) throw new Error('Local Quran unavailable');
          return response.text();
        })
        .then(async (source) => {
          await verifyTanzilText(source);
          return parseTanzilText(source, chapters);
        })
        .then((data) => { setQuran(data); setQuranError(false); return data; })
        .catch((error) => { quranPromise.current = null; setQuranError(true); throw error; });
    }
    return quranPromise.current;
  }, []);

  const getSurah = useCallback(async (id) => {
    try {
      const text = await ensureQuran();
      if (text[String(id)]) return text[String(id)];
    } catch { /* try the online fallback */ }
    const response = await fetch(`https://api.alquran.cloud/v1/surah/${id}`);
    if (!response.ok) throw new Error('Surah unavailable');
    const body = await response.json();
    if (!body.data?.ayahs) throw new Error('Surah unavailable');
    return body.data.ayahs.map((ayah) => ({ chapter: Number(id), verse: ayah.numberInSurah, text: ayah.text.trim() }));
  }, [ensureQuran]);

  // Delay external reciter catalogue fetch slightly so initial boot is instant
  useEffect(() => {
    const controller = new AbortController();
    let timeout = null;
    const kickTimer = window.setTimeout(() => {
      timeout = window.setTimeout(() => controller.abort(), 8000);
      fetch('https://www.mp3quran.net/api/v3/reciters?language=ar', { signal: controller.signal })
        .then((response) => { if (!response.ok) throw new Error('Reciters unavailable'); return response.json(); })
        .then((data) => {
          if (!Array.isArray(data.reciters) || !data.reciters.length) throw new Error('Invalid reciters');
          const valid = data.reciters.filter((reciter) => reciter.id && reciter.name && reciter.moshaf?.some((moshaf) => /^https:\/\//.test(moshaf.server || '')));
          if (!valid.length) throw new Error('Invalid reciters');
          setReciters(valid);
          setReciterStatus('live');
          try { localStorage.setItem('mr1-reciters-cache', JSON.stringify(valid.slice(0, 60))); } catch { /* ignore */ }
        })
        .catch(() => setReciterStatus('fallback'))
        .finally(() => { if (timeout) window.clearTimeout(timeout); });
    }, 450);
    return () => {
      window.clearTimeout(kickTimer);
      if (timeout) window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  const downloadMushaf = useCallback(async () => {
    if (mushafDownloadProgress !== null) return false;
    setMushafDownloadProgress(5);
    try {
      await downloadMushafOffline((pct) => setMushafDownloadProgress(pct));
      setMushafOffline(true);
      setMushafDownloadProgress(null);
      notify('تم تحميل المصحف الشريف للعمل دون إنترنت');
      return true;
    } catch {
      setMushafDownloadProgress(null);
      notify('تعذّر تحميل المصحف؛ تحقق من الاتصال وأعد المحاولة');
      return false;
    }
  }, [mushafDownloadProgress, notify]);

  const deleteMushafOffline = useCallback(async () => {
    await removeMushafOffline();
    setMushafOffline(Capacitor.isNativePlatform());
    notify('تم حذف نسخة المصحف المحفوظة');
  }, [notify]);

  const downloadTafsir = useCallback(async () => {
    if (tafsirDownloadProgress !== null) return false;
    setTafsirDownloadProgress(10);
    try {
      await downloadTafsirOffline((pct) => setTafsirDownloadProgress(pct));
      setTafsirOffline(true);
      setTafsirDownloadProgress(null);
      notify('تم تحميل التفسير والمكتبة وبيانات المدن للعمل دون إنترنت');
      return true;
    } catch {
      setTafsirDownloadProgress(null);
      notify('تعذّر تحميل حزمة الأوفلاين؛ تحقق من الاتصال وأعد المحاولة');
      return false;
    }
  }, [tafsirDownloadProgress, notify]);

  const deleteTafsirOffline = useCallback(async () => {
    await removeTafsirOffline();
    setTafsirOffline(Capacitor.isNativePlatform());
    notify('تم حذف حزمة التفسير والمكتبة المحفوظة');
  }, [notify]);

  const downloadAyahAudio = useCallback(async (reciterId, surah, ayah) => {
    const url = practiceAudioUrl(reciterId, surah, ayah);
    if (!url) return false;
    const chapter = chapters.find((item) => item.id === Number(surah));
    const key = audioOfflineKey(reciterId, Number(surah), Number(ayah));
    setAudioDownloading((old) => ({ ...old, [key]: 1 }));
    try {
      await downloadAudioOffline(
        { key, url, title: `سورة ${chapter?.name || surah} · الآية ${toArabic(ayah)}`, subtitle: 'مقطع حفظ' },
        (pct) => setAudioDownloading((old) => ({ ...old, [key]: pct })),
      );
      setOfflineAudio(readOfflineAudioIndex());
      return true;
    } catch {
      return false;
    } finally {
      setAudioDownloading((old) => {
        const next = { ...old };
        delete next[key];
        return next;
      });
    }
  }, []);

  const downloadSurahAudio = useCallback(async (reciter, surah) => {
    const moshaf = getMoshaf(reciter);
    const url = audioUrl(moshaf, surah);
    if (!url) { notify('هذه السورة غير متاحة للتحميل'); return false; }
    const chapter = chapters.find((item) => item.id === Number(surah));
    const key = audioOfflineKey(reciter.id, Number(surah));
    setAudioDownloading((old) => ({ ...old, [key]: 1 }));
    try {
      await downloadAudioOffline(
        { key, url, title: `سورة ${chapter?.name || surah}`, subtitle: reciter.name },
        (pct) => setAudioDownloading((old) => ({ ...old, [key]: pct })),
      );
      setOfflineAudio(readOfflineAudioIndex());
      notify(`تم تحميل سورة ${chapter?.name || ''} للاستماع دون إنترنت`);
      return true;
    } catch {
      notify('تعذّر تحميل التلاوة؛ تحقق من الاتصال وأعد المحاولة');
      return false;
    } finally {
      setAudioDownloading((old) => {
        const next = { ...old };
        delete next[key];
        return next;
      });
    }
  }, [notify]);

  const removeOfflineAudioItem = useCallback(async (key) => {
    await removeAudioOffline(key);
    setOfflineAudio(readOfflineAudioIndex());
    notify('تم حذف التلاوة المحفوظة');
  }, [notify]);

  const clearOfflineAudio = useCallback(async () => {
    await clearAllOfflineAudio();
    setOfflineAudio({});
    notify('تم حذف جميع التلاوات المحفوظة');
  }, [notify]);

  const toggleFavorite = useCallback((favorite) => {
    const nowTs = Date.now();
    const exists = stateRef.current.favorites.some((item) => item.key === favorite.key);
    if (exists) {
      setFavorites((previous) => previous.filter((item) => item.key !== favorite.key));
      setDeletedFavorites((prev) => ({ ...prev, [favorite.key]: nowTs }));
    } else {
      setDeletedFavorites((prev) => {
        if (!prev[favorite.key]) return prev;
        const copy = { ...prev };
        delete copy[favorite.key];
        return copy;
      });
      setFavorites((previous) => [...previous.filter((item) => item.key !== favorite.key), { ...favorite, addedAt: nowTs }]);
    }
  }, [setDeletedFavorites, setFavorites]);
  const isFavorite = useCallback((key) => favorites.some((item) => item.key === key), [favorites]);

  const saveAyahNote = useCallback((surah, ayah, text) => {
    const key = `${Number(surah)}:${Number(ayah)}`;
    const clean = String(text || '').trim().slice(0, 1500);
    setAyahNotes((old) => ({
      ...old,
      [key]: clean
        ? { text: clean, updatedAt: Date.now() }
        : { text: '', updatedAt: Date.now(), deleted: true },
    }));
    notify(clean ? 'تم حفظ ملاحظتك على الآية' : 'تم مسح الملاحظة');
  }, [notify, setAyahNotes]);

  const deleteAyahNote = useCallback((surah, ayah) => {
    const key = `${Number(surah)}:${Number(ayah)}`;
    setAyahNotes((old) => ({
      ...old,
      [key]: { text: '', updatedAt: Date.now(), deleted: true },
    }));
    notify('تم حذف الملاحظة');
  }, [notify, setAyahNotes]);

  const progressDay = localDayKey(now);
  const progress = dhikrProgress?.date === progressDay ? dhikrProgress.values || {} : {};
  const incrementDhikr = useCallback((key, target) => {
    setDhikrProgress((old) => {
      const values = old?.date === progressDay ? old.values || {} : {};
      return {
        date: progressDay,
        values: { ...values, [key]: Math.min((values[key] || 0) + 1, target) },
        updatedAt: Date.now(),
      };
    });
  }, [progressDay, setDhikrProgress]);
  const resetDhikr = useCallback((categoryId, period = 'morning') => {
    setDhikrProgress((old) => {
      const values = { ...(old?.date === progressDay ? old.values || {} : {}) };
      Object.keys(values).filter((key) => {
        if (Number(categoryId) !== 1) return key.startsWith(`${categoryId}-`);
        return period === 'evening' ? key.startsWith('1-evening-') : /^1-\d+$/.test(key);
      }).forEach((key) => { values[key] = 0; });
      return { date: progressDay, values, updatedAt: Date.now() };
    });
    notify('تمت إعادة عدّ أذكار هذه المجموعة');
  }, [progressDay, notify, setDhikrProgress]);

  const updateTrackerDay = useCallback((dayStr, updater) => {
    setTracker((old) => {
      const prev = old?.days?.[dayStr] || {
        prayers: { Fajr: '', Dhuhr: '', Asr: '', Maghrib: '', Isha: '' },
        sunan: false,
        duha: false,
        witr: false,
        morningAdhkar: false,
        eveningAdhkar: false,
        quranWird: false,
      };
      const nextDay = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      return normalizeTracker({ days: { ...(old?.days || {}), [dayStr]: { ...nextDay, updatedAt: Date.now() } } });
    });
  }, [setTracker]);

  const startKhatmah = useCallback(({ totalDays = 30, startPage = 1, title = 'ختمة القرآن الكريم' } = {}) => {
    const start = Math.min(604, Math.max(1, Number(startPage) || 1));
    const days = Math.min(365, Math.max(3, Number(totalDays) || 30));
    setKhatmah((old) => normalizeKhatmah({
      active: true,
      title: String(title || 'ختمة القرآن الكريم').trim().slice(0, 80),
      totalDays: days,
      startDate: localDayKey(),
      startPage: start,
      currentPage: start,
      completedDays: {},
      history: old?.history || [],
      updatedAt: Date.now(),
    }));
    notify('تم بدء خطة الختمة بنجاح');
  }, [notify, setKhatmah]);

  const recordKhatmahProgress = useCallback((pageNumber, pagesReadCount = 1) => {
    const today = localDayKey();
    setKhatmah((old) => {
      const clampedPage = Math.min(604, Math.max(1, Number(pageNumber) || old.currentPage || 1));
      const prevCount = old?.completedDays?.[today] || 0;
      return normalizeKhatmah({
        ...old,
        active: true,
        startDate: old.startDate || today,
        currentPage: clampedPage,
        completedDays: {
          ...(old.completedDays || {}),
          [today]: Math.max(prevCount, Number(pagesReadCount) || 1),
        },
        history: old.history || [],
        updatedAt: Date.now(),
      });
    });
  }, [setKhatmah]);

  const archiveKhatmah = useCallback((customTitle) => {
    const today = localDayKey();
    setKhatmah((old) => {
      const entry = {
        id: `kh-${Date.now()}`,
        title: String(customTitle || old.title || 'ختمة قرآنية').trim().slice(0, 80),
        startedAt: old.startDate || today,
        finishedAt: today,
        totalDays: old.totalDays || 30,
        finalPage: old.currentPage || 604,
      };
      return normalizeKhatmah({
        ...DEFAULT_KHATMAH,
        history: [entry, ...(old.history || [])].slice(0, 20),
        updatedAt: Date.now(),
      });
    });
    notify('تم حفظ الختمة في السجل التاريخي للختمات');
  }, [notify, setKhatmah]);

  const stopKhatmah = useCallback(() => {
    setKhatmah((old) => normalizeKhatmah({
      ...DEFAULT_KHATMAH,
      history: old?.history || [],
      updatedAt: Date.now(),
    }));
    notify('تم إيقاف خطة الختمة الحالية');
  }, [notify, setKhatmah]);

  const updatePractice = useCallback((session) => {
    practiceRef.current = session;
    setPractice(session);
  }, []);
  const failAudio = useCallback(() => {
    setAudioPlaying(false);
    setAudioError('تعذّر تشغيل التلاوة. تحقق من الاتصال بالإنترنت وحاول مرة أخرى.');
    pageRecitationQueueRef.current = null;
    if (practiceRef.current?.status === 'active') updatePractice({ ...practiceRef.current, status: 'error' });
  }, [updatePractice]);

  const revokeActiveObjectUrl = useCallback(() => {
    if (activeObjectUrl.current) {
      activeObjectUrl.current();
      activeObjectUrl.current = null;
    }
  }, []);

  const resumeKeyFor = (reciterId, surah) => `${reciterId}:${Number(surah)}`;

  const saveResumePosition = useCallback((reciterId, surah, position, duration) => {
    if (!reciterId || !surah || !Number.isFinite(position)) return;
    const key = resumeKeyFor(reciterId, surah);
    setAudioResumeMap((old) => {
      const next = { ...(old || {}) };
      if (position < 5 || (duration > 0 && duration - position < 8)) {
        delete next[key];
      } else {
        next[key] = { position: Math.floor(position), duration: Math.floor(duration || 0), updatedAt: Date.now() };
      }
      return next;
    });
  }, [setAudioResumeMap]);

  const clearResumePosition = useCallback((reciterId, surah) => {
    const key = resumeKeyFor(reciterId, surah);
    setAudioResumeMap((old) => {
      if (!old?.[key]) return old;
      const next = { ...old };
      delete next[key];
      return next;
    });
  }, [setAudioResumeMap]);

  const audioSpeed = PLAYBACK_SPEED_OPTIONS.includes(Number(settings.recitationSpeed))
    ? Number(settings.recitationSpeed)
    : 1;
  const audioVolume = Math.min(1, Math.max(0.1, Number(settings.recitationVolume) || 1));

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = audioSpeed;
      audioRef.current.volume = audioVolume;
    }
  }, [audioSpeed, audioVolume, track]);

  const setAudioSpeed = useCallback((speed) => {
    const val = PLAYBACK_SPEED_OPTIONS.includes(Number(speed)) ? Number(speed) : 1;
    updateSettings({ recitationSpeed: val });
  }, [updateSettings]);

  const setAudioVolume = useCallback((vol) => {
    const val = Math.min(1, Math.max(0.1, Math.round(Number(vol) * 10) / 10 || 1));
    updateSettings({ recitationVolume: val });
  }, [updateSettings]);

  const setSleepTimer = useCallback((mode) => {
    if (mode === 'off' || mode === 0 || !mode) {
      setSleepTimerMode('off');
      setSleepTimerEndsAt(null);
      setSleepRemainingSec(0);
      return;
    }
    if (mode === 'surah') {
      setSleepTimerMode('surah');
      setSleepTimerEndsAt(null);
      setSleepRemainingSec(0);
      notify('سيتم إيقاف التلاوة بعد انتهاء السورة الحالية');
      return;
    }
    const mins = Math.min(180, Math.max(1, Number(mode) || 15));
    setSleepTimerMode('minutes');
    setSleepTimerEndsAt(Date.now() + mins * 60000);
    setSleepRemainingSec(mins * 60);
    notify(`تم ضبط مؤقت النوم على ${toArabic(mins)} دقيقة`);
  }, [notify]);

  const playTrack = useCallback((nextTrack, { resumeSeconds = 0 } = {}) => {
    const audio = audioRef.current;
    if (!audio) return;
    // Prevent overlapping audio players (stop Adhan/Dhikr voice cleanly when starting recitation)
    stopAdhanSound();
    stopDhikrSound();
    setAdhanPlaying(false);

    setTrack(nextTrack);
    setAudioError('');
    setAudioTime(resumeSeconds > 0 ? resumeSeconds : 0);
    setAudioDuration(0);
    lastAudioSecond.current = -1;
    pendingResumeTimeRef.current = resumeSeconds > 0 ? resumeSeconds : 0;
    const request = ++audioRequest.current;
    const startPlayback = (targetSrc, revoke = null) => {
      if (request !== audioRequest.current) {
        revoke?.();
        return;
      }
      if (audio.getAttribute('src') !== targetSrc || audio.error) {
        revokeActiveObjectUrl();
        activeObjectUrl.current = revoke;
        audio.src = targetSrc;
      } else {
        revoke?.();
        try { audio.currentTime = resumeSeconds > 0 ? resumeSeconds : 0; } catch { audio.src = targetSrc; }
      }
      audio.playbackRate = audioSpeed;
      audio.volume = audioVolume;
      audio.play().catch(() => {
        if (request === audioRequest.current) failAudio();
      });
    };
    if (isAudioOffline(nextTrack.src)) {
      resolvePlayableAudioSrc(nextTrack.src)
        .then((resolved) => startPlayback(resolved.src, resolved.revoke))
        .catch(() => startPlayback(nextTrack.src));
      return;
    }
    startPlayback(nextTrack.src);
  }, [audioSpeed, audioVolume, failAudio, revokeActiveObjectUrl]);

  const playSurah = useCallback((reciter, surah, options = {}) => {
    const moshaf = getMoshaf(reciter);
    const surahId = Number(surah);
    const src = audioUrl(moshaf, surahId);
    if (!src || !audioRef.current) { setAudioError('هذه السورة غير متاحة في المصحف المختار.'); return; }
    pageRecitationQueueRef.current = null;
    updatePractice(null);
    setSelectedReciterId(reciter.id);
    setSelectedSurah(surahId);
    const savedPos = options.fromStart ? 0 : (audioResumeMap[resumeKeyFor(reciter.id, surahId)]?.position || 0);
    playTrack({ kind: 'surah', reciter: reciter.name, reciterId: reciter.id, surah: surahId, src }, { resumeSeconds: savedPos });
  }, [audioResumeMap, playTrack, updatePractice]);

  const addToAudioQueue = useCallback((reciter, surah) => {
    const moshaf = getMoshaf(reciter);
    const surahId = Number(surah);
    const src = audioUrl(moshaf, surahId);
    if (!src) {
      notify('هذه السورة غير متاحة لهذا القارئ');
      return false;
    }
    const chapter = chapters.find((c) => c.id === surahId);
    setAudioQueue((old) => {
      if (old.some((q) => String(q.reciterId) === String(reciter.id) && Number(q.surah) === surahId)) {
        return old;
      }
      return [...old, {
        id: `q-${reciter.id}-${surahId}-${Date.now()}`,
        reciterId: reciter.id,
        reciterName: reciter.name,
        surah: surahId,
        surahName: chapter?.name || String(surahId),
        src,
      }].slice(0, 40);
    });
    notify(`تمت إضافة سورة ${chapter?.name || surahId} إلى قائمة الانتظار`);
    return true;
  }, [notify, setAudioQueue]);

  const removeFromAudioQueue = useCallback((queueId) => {
    setAudioQueue((old) => old.filter((item) => item.id !== queueId));
  }, [setAudioQueue]);

  const clearAudioQueue = useCallback(() => {
    setAudioQueue([]);
  }, [setAudioQueue]);

  const playNextInQueue = useCallback(() => {
    if (!audioQueue.length) return false;
    const [nextItem, ...rest] = audioQueue;
    setAudioQueue(rest);
    const reciterObj = reciters.find((r) => String(r.id) === String(nextItem.reciterId))
      || { id: nextItem.reciterId, name: nextItem.reciterName, moshaf: [] };
    if (reciterObj.moshaf?.length) {
      playSurah(reciterObj, nextItem.surah, { fromStart: true });
    } else if (nextItem.src) {
      pageRecitationQueueRef.current = null;
      updatePractice(null);
      setSelectedReciterId(nextItem.reciterId);
      setSelectedSurah(nextItem.surah);
      playTrack({ kind: 'surah', reciter: nextItem.reciterName, reciterId: nextItem.reciterId, surah: nextItem.surah, src: nextItem.src });
    }
    return true;
  }, [audioQueue, playSurah, playTrack, reciters, setAudioQueue, updatePractice]);

  const playAyah = useCallback((surah, ayah, reciterId = 'ar.alafasy') => {
    const src = practiceAudioUrl(reciterId, surah, ayah);
    if (!src || !audioRef.current) { setAudioError('تعذّر تشغيل هذه الآية.'); return; }
    pageRecitationQueueRef.current = null;
    updatePractice(null);
    playTrack({ kind: 'ayah-single', reciter: 'تلاوة الآية', reciterId, surah: Number(surah), ayah: Number(ayah), src });
  }, [playTrack, updatePractice]);

  const playAyahQueue = useCallback((items, reciterId = 'ar.alafasy', onAdvance) => {
    if (!Array.isArray(items) || !items.length || !audioRef.current) return false;
    updatePractice(null);
    pageRecitationQueueRef.current = { items, index: 0, reciterId, onAdvance };
    const first = items[0];
    const src = practiceAudioUrl(reciterId, first.surah, first.ayah);
    onAdvance?.(first);
    playTrack({ kind: 'mushaf-page', reciter: 'تلاوة الصفحة', reciterId, surah: first.surah, ayah: first.ayah, src });
    return true;
  }, [playTrack, updatePractice]);

  const stopPageRecitation = useCallback(() => {
    pageRecitationQueueRef.current = null;
    ++audioRequest.current;
    revokeActiveObjectUrl();
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    setTrack(null);
    setAudioPlaying(false);
    setAudioTime(0);
    setAudioDuration(0);
  }, [revokeActiveObjectUrl]);

  const practiceTrack = (session) => ({
    kind: 'ayah',
    reciter: session.reciter,
    reciterId: session.reciterId,
    surah: session.surah,
    ayah: session.ayah,
    src: practiceAudioUrl(session.reciterId, session.surah, session.ayah),
  });

  const startPractice = useCallback((practiceSettings) => {
    pageRecitationQueueRef.current = null;
    const session = createPracticeSession(practiceSettings);
    if (!session || !audioRef.current) return false;
    updatePractice(session);
    playTrack(practiceTrack(session));
    return true;
  }, [playTrack, updatePractice]);

  const stopPractice = useCallback(() => {
    if (!practiceRef.current) return;
    ++audioRequest.current;
    updatePractice(null);
    revokeActiveObjectUrl();
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    setTrack(null); setAudioPlaying(false); setAudioTime(0); setAudioDuration(0); setAudioError('');
  }, [revokeActiveObjectUrl, updatePractice]);

  const finishAudio = useCallback(() => {
    if (track?.kind === 'surah' && track.reciterId && track.surah) {
      clearResumePosition(track.reciterId, track.surah);
    }

    const queue = pageRecitationQueueRef.current;
    if (queue) {
      const nextIdx = queue.index + 1;
      if (nextIdx < queue.items.length) {
        queue.index = nextIdx;
        const item = queue.items[nextIdx];
        queue.onAdvance?.(item);
        const src = practiceAudioUrl(queue.reciterId, item.surah, item.ayah);
        playTrack({ kind: 'mushaf-page', reciter: 'تلاوة الصفحة', reciterId: queue.reciterId, surah: item.surah, ayah: item.ayah, src });
        return;
      }
      pageRecitationQueueRef.current = null;
      queue.onAdvance?.(null);
      setAudioPlaying(false);
      setTrack(null);
      return;
    }

    const current = practiceRef.current;
    if (current && current.status === 'active') {
      const next = nextPracticeStep(current);
      if (!next) { setAudioPlaying(false); return; }
      updatePractice(next);
      if (next.status === 'completed') {
        ++audioRequest.current;
        revokeActiveObjectUrl();
        setAudioPlaying(false); setTrack(null); setAudioTime(0); setAudioDuration(0);
        audioRef.current?.removeAttribute('src');
        return;
      }
      playTrack(practiceTrack(next));
      return;
    }

    if (sleepTimerModeRef.current === 'surah') {
      setSleepTimerMode('off');
      setSleepTimerEndsAt(null);
      setSleepRemainingSec(0);
      setAudioPlaying(false);
      notify('توقّف التشغيل تلقائيًا بانتهاء السورة حسب مؤقت النوم');
      return;
    }

    if (track?.kind === 'surah' && playNextInQueue()) {
      return;
    }

    setAudioPlaying(false);
  }, [clearResumePosition, notify, playNextInQueue, playTrack, revokeActiveObjectUrl, track, updatePractice]);

  const toggleAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    const request = ++audioRequest.current;
    if (audio.paused) {
      stopAdhanSound();
      stopDhikrSound();
      setAdhanPlaying(false);
      const retrying = practiceRef.current?.status === 'error';
      if (retrying) updatePractice({ ...practiceRef.current, status: 'active' });
      if (retrying || audio.error) audio.load();
      audio.playbackRate = audioSpeed;
      audio.volume = audioVolume;
      audio.play().catch(() => { if (request === audioRequest.current) failAudio(); });
    } else audio.pause();
  }, [track, audioSpeed, audioVolume, failAudio, updatePractice]);

  const seekAudio = useCallback((seconds) => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
      const target = Math.min(audioRef.current.duration, Math.max(0, Number(seconds) || 0));
      audioRef.current.currentTime = target;
      setAudioTime(target);
    }
  }, []);

  const seekAudioBy = useCallback((delta) => {
    if (!audioRef.current || !Number.isFinite(audioRef.current.duration)) return;
    const next = Math.min(audioRef.current.duration, Math.max(0, (audioRef.current.currentTime || 0) + Number(delta)));
    audioRef.current.currentTime = next;
    setAudioTime(next);
  }, []);

  const stopAudio = useCallback(() => {
    pageRecitationQueueRef.current = null;
    updatePractice(null);
    ++audioRequest.current;
    revokeActiveObjectUrl();
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    setTrack(null);
    setAudioPlaying(false);
    setAudioTime(0);
    setAudioDuration(0);
    setAudioError('');
  }, [revokeActiveObjectUrl, updatePractice]);

  const retryAudio = useCallback(() => {
    if (!track) return;
    playTrack(track, { resumeSeconds: audioTime > 5 ? audioTime : 0 });
  }, [audioTime, playTrack, track]);

  // Sleep timer minute countdown
  useEffect(() => {
    if (sleepTimerMode !== 'minutes' || !sleepTimerEndsAt) return undefined;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem <= 0) {
        setSleepTimerMode('off');
        setSleepTimerEndsAt(null);
        const audio = audioRef.current;
        if (audio && !audio.paused) {
          audio.pause();
        }
        setAudioPlaying(false);
        notify('توقّفت التلاوة تلقائيًا بانتهاء مؤقت النوم');
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerMode, sleepTimerEndsAt, notify]);

  // Media Session API integration for lock screen & OS media controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return undefined;
    const chapter = chapters.find((c) => c.id === Number(track.surah));
    const title = track.ayah
      ? `سورة ${chapter?.name || track.surah} · الآية ${toArabic(track.ayah)}`
      : `سورة ${chapter?.name || track.surah}`;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: track.reciter || 'MR1 Islamic',
        album: 'القرآن الكريم — MR1 Islamic',
        artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
      });
      navigator.mediaSession.playbackState = audioPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        if (audioRef.current?.paused) toggleAudio();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (audioRef.current && !audioRef.current.paused) toggleAudio();
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => seekAudioBy(-15));
      navigator.mediaSession.setActionHandler('seekforward', () => seekAudioBy(15));
      navigator.mediaSession.setActionHandler('nexttrack', () => { playNextInQueue(); });
    } catch { /* MediaSession not supported in this context */ }
    return undefined;
  }, [track, audioPlaying, toggleAudio, seekAudioBy, playNextInQueue]);

  const copyText = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('تم نسخ النص');
    } catch {
      notify('تعذّر النسخ في هذا المتصفح');
    }
  }, [notify]);

  const hydrateAccount = useCallback(async (sessionUser, { preferLocal = false } = {}) => {
    if (!sessionUser) {
      hydratedUserRef.current = null;
      setUser(null);
      setProfile(null);
      setSyncStatus('idle');
      setLastSyncedAt(null);
      return;
    }
    setUser(sessionUser);
    const fallbackName = String(sessionUser.user_metadata?.display_name || sessionUser.email?.split('@')[0] || '').trim();
    setProfile((prev) => prev?.id === sessionUser.id ? prev : {
      id: sessionUser.id,
      displayName: fallbackName,
      email: sessionUser.email || '',
    });
    if (hydratedUserRef.current === sessionUser.id) return;
    const isNewSignup = preferLocal || pendingSignupRef.current;
    pendingSignupRef.current = false;
    if (!online) {
      setSyncStatus('offline');
      return;
    }
    hydratedUserRef.current = sessionUser.id;
    setSyncStatus('syncing');
    try {
      if (isNewSignup) {
        const pushed = await pushCloudSnapshot(sessionUser.id, stateRef.current);
        setLastSyncedAt(pushed?.updated_at || new Date().toISOString());
        setSyncStatus('synced');
        return;
      }
      const { profile: remoteProfile, state: remoteState } = await fetchCloudSnapshot(sessionUser.id);
      if (remoteProfile) {
        setProfile({
          id: sessionUser.id,
          displayName: remoteProfile.display_name || fallbackName,
          email: remoteProfile.email || sessionUser.email || '',
        });
      }
      if (remoteState) {
        const merged = mergeUserState({
          local: stateRef.current,
          remote: remoteState,
          chapters,
          categories: adhkar,
        });
        suppressNextPushRef.current = true;
        setFavorites(merged.favorites);
        setDeletedFavorites(merged.deletedFavorites || {});
        setAyahNotes(merged.ayahNotes || {});
        setLastReadRaw(merged.lastRead);
        setTasbihRaw(merged.tasbih);
        setDhikrProgress(merged.dhikrProgress);
        setTracker(merged.tracker);
        setKhatmah(merged.khatmah);
        setSettings(merged.settings);
        if (merged.location) setLocationState(merged.location);
        setMethodIdRaw(merged.methodId);
        setRawTheme(merged.theme);
        if (merged.syncMeta) setSyncMeta(merged.syncMeta);
        const pushed = await pushCloudSnapshot(sessionUser.id, merged);
        setLastSyncedAt(pushed?.updated_at || new Date().toISOString());
      } else {
        const pushed = await pushCloudSnapshot(sessionUser.id, stateRef.current);
        setLastSyncedAt(pushed?.updated_at || new Date().toISOString());
      }
      setSyncStatus('synced');
    } catch {
      hydratedUserRef.current = null;
      setSyncStatus(online ? 'error' : 'offline');
    }
  }, [online, setAyahNotes, setDeletedFavorites, setFavorites, setLastReadRaw, setTasbihRaw, setDhikrProgress, setTracker, setKhatmah, setSettings, setMethodIdRaw, setRawTheme, setSyncMeta]);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setAuthReady(true);
        if (data?.session?.user) hydrateAccount(data.session.user);
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setAuthReady(true);
      hydrateAccount(session?.user || null);
    });
    return () => {
      mounted = false;
      subscription?.subscription?.unsubscribe?.();
    };
  }, [hydrateAccount]);

  useEffect(() => {
    if (!user?.id || hydratedUserRef.current !== user.id) return undefined;
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return undefined;
    }
    if (!online) {
      setSyncStatus('offline');
      return undefined;
    }
    window.clearTimeout(syncTimerRef.current);
    window.clearTimeout(syncRetryTimerRef.current);

    const attemptSync = async () => {
      setSyncStatus('syncing');
      try {
        const pushed = await pushCloudSnapshot(user.id, stateRef.current);
        syncRetryCountRef.current = 0;
        setLastSyncedAt(pushed?.updated_at || new Date().toISOString());
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
        if (syncRetryCountRef.current < 3 && navigator.onLine) {
          const backoffMs = [4000, 12000, 30000][syncRetryCountRef.current] || 30000;
          syncRetryCountRef.current += 1;
          syncRetryTimerRef.current = window.setTimeout(attemptSync, backoffMs);
        }
      }
    };

    syncTimerRef.current = window.setTimeout(attemptSync, 1200);
    return () => {
      window.clearTimeout(syncTimerRef.current);
      window.clearTimeout(syncRetryTimerRef.current);
    };
  }, [user?.id, online, favorites, deletedFavorites, ayahNotes, lastRead, tasbih, dhikrProgress, tracker, khatmah, settings, location, methodId, theme, syncMeta]);

  // Flush queued local changes cleanly whenever network comes back online
  useEffect(() => {
    const cameOnline = !wasOnlineRef.current && online;
    wasOnlineRef.current = online;
    if (!cameOnline || !user?.id) return;
    if (hydratedUserRef.current !== user.id) {
      hydrateAccount(user);
    } else {
      syncRetryCountRef.current = 0;
      setSyncStatus('syncing');
      pushCloudSnapshot(user.id, stateRef.current)
        .then((pushed) => {
          setLastSyncedAt(pushed?.updated_at || new Date().toISOString());
          setSyncStatus('synced');
        })
        .catch(() => setSyncStatus('error'));
    }
  }, [online, user, hydrateAccount]);

  const signInWithEmail = useCallback(async ({ email, password }) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: String(email || '').trim(),
        password: String(password || ''),
      });
      if (error) return { ok: false, error: translateAuthError(error) };
      if (data?.user) await hydrateAccount(data.user);
      notify('مرحبًا بعودتك! تمت مزامنة بياناتك.');
      return { ok: true };
    } catch (error) {
      return { ok: false, error: translateAuthError(error) };
    }
  }, [hydrateAccount, notify]);

  const signUpWithEmail = useCallback(async ({ email, password, displayName }) => {
    const cleanEmail = String(email || '').trim();
    const cleanName = String(displayName || '').trim();
    pendingSignupRef.current = true;
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: String(password || ''),
        options: {
          data: {
            display_name: cleanName || cleanEmail.split('@')[0],
          },
        },
      });
      if (error) {
        pendingSignupRef.current = false;
        return { ok: false, error: translateAuthError(error) };
      }
      if (data?.session?.user) {
        await hydrateAccount(data.session.user, { preferLocal: true });
        notify('تم إنشاء حسابك وحفظ بياناتك بنجاح');
        return { ok: true, needsConfirmation: false };
      }
      pendingSignupRef.current = false;
      return { ok: true, needsConfirmation: true };
    } catch (error) {
      pendingSignupRef.current = false;
      return { ok: false, error: translateAuthError(error) };
    }
  }, [hydrateAccount, notify]);

  const signOutAccount = useCallback(async () => {
    window.clearTimeout(syncTimerRef.current);
    try {
      await supabase.auth.signOut();
    } catch { /* ignore */ }
    hydratedUserRef.current = null;
    setUser(null);
    setProfile(null);
    setSyncStatus('idle');
    setLastSyncedAt(null);
    notify('تم تسجيل الخروج. بياناتك لا تزال محفوظة محليًا على جهازك.');
  }, [notify]);

  const updateDisplayName = useCallback(async (displayName) => {
    if (!user?.id) return { ok: false, error: 'يلزم تسجيل الدخول أولاً.' };
    try {
      const updated = await saveProfileDisplayName(user.id, displayName, user.email || '');
      setProfile({
        id: user.id,
        displayName: updated?.display_name || String(displayName || '').trim(),
        email: updated?.email || user.email || '',
      });
      notify('تم تحديث الاسم بنجاح');
      return { ok: true };
    } catch (error) {
      return { ok: false, error: translateAuthError(error) };
    }
  }, [user, notify]);

  const syncNow = useCallback(async () => {
    if (!user?.id) return false;
    if (!online) {
      setSyncStatus('offline');
      notify('أنت غير متصل بالإنترنت حاليًا');
      return false;
    }
    setSyncStatus('syncing');
    try {
      const pushed = await pushCloudSnapshot(user.id, stateRef.current);
      setLastSyncedAt(pushed?.updated_at || new Date().toISOString());
      setSyncStatus('synced');
      notify('تمت مزامنة حسابك بنجاح');
      return true;
    } catch {
      setSyncStatus('error');
      notify('تعذّر إتمام المزامنة الآن');
      return false;
    }
  }, [user?.id, online, notify]);

  const exportUserBackup = useCallback(() => {
    return buildBackupPayload({
      favorites,
      deletedFavorites,
      ayahNotes,
      lastRead,
      tasbih,
      dhikrProgress,
      tracker,
      khatmah,
      settings,
      location,
      methodId,
      theme,
    });
  }, [favorites, deletedFavorites, ayahNotes, lastRead, tasbih, dhikrProgress, tracker, khatmah, settings, location, methodId, theme]);

  const importUserBackup = useCallback((rawText) => {
    const parsed = parseBackupPayload(rawText, {
      chapters,
      categories: adhkar,
      methods: METHODS,
      normalizeSettings,
      today: localDayKey(),
    });
    if (!parsed.ok) return parsed;
    const d = parsed.data;
    setFavorites(d.favorites);
    setDeletedFavorites(d.deletedFavorites || {});
    setAyahNotes(d.ayahNotes || {});
    if (d.lastRead) setLastReadRaw(d.lastRead);
    setTasbihRaw(d.tasbih);
    if (d.dhikrProgress) setDhikrProgress(d.dhikrProgress);
    setTracker(d.tracker);
    setKhatmah(d.khatmah);
    if (d.settings) setSettings(d.settings);
    if (d.location) setLocationState(d.location);
    setMethodIdRaw(d.methodId);
    setRawTheme(d.theme);
    setSyncMeta({ settingsUpdatedAt: Date.now(), preferencesUpdatedAt: Date.now() });
    notify('تم استيراد النسخة الاحتياطية واستعادة بياناتك بنجاح');
    return { ok: true };
  }, [notify, setAyahNotes, setDeletedFavorites, setDhikrProgress, setFavorites, setKhatmah, setLastReadRaw, setMethodIdRaw, setRawTheme, setSettings, setSyncMeta, setTasbihRaw, setTracker]);

  const promptPwaInstall = useCallback(async () => {
    if (!installPromptEvent) return 'unavailable';
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstallPromptEvent(null);
        setAppInstalled(true);
        notify('تم تثبيت MR1 Islamic على جهازك');
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [installPromptEvent, notify]);

  const value = {
    online, now, hijriDate, location, setLocation, locationBusy, locate, methodId, setMethodId, currentMethod,
    timings, tomorrowTimings, nextPrayer, adhkarSchedule, prayerSource: isLivePrayer ? 'live' : apiPrayer.status === 'loading' ? 'loading' : 'offline',
    favorites, toggleFavorite, isFavorite, ayahNotes, saveAyahNote, deleteAyahNote, lastRead, setLastRead,
    dhikrProgress: progress, incrementDhikr, resetDhikr, tasbih, setTasbih,
    tracker, updateTrackerDay, khatmah, startKhatmah, recordKhatmahProgress, archiveKhatmah, stopKhatmah,
    chapters, juzs, adhkar, quran, quranError, ensureQuran, getSurah,
    reciters, reciterStatus, selectedReciterId, setSelectedReciterId, selectedSurah, setSelectedSurah,
    track, audioPlaying, audioTime, audioDuration, audioError,
    audioSpeed, setAudioSpeed, audioVolume, setAudioVolume,
    sleepTimerMode, sleepRemainingSec, setSleepTimer,
    audioQueue, addToAudioQueue, removeFromAudioQueue, clearAudioQueue, playNextInQueue,
    audioResumeMap, clearResumePosition,
    playSurah, playAyah, playAyahQueue, stopPageRecitation, toggleAudio, seekAudio, seekAudioBy, stopAudio, retryAudio,
    practice, startPractice, stopPractice,
    settings, updateSettings, permissions, requestPermissionsFlow, requestOverlayAccess, requestExactAlarmAccess,
    requestBatteryAccess, requestBatteryOptimizationAccess: requestBatteryAccess,
    hasNativeOverlay: hasNativeOverlayBridge(),
    mushafOffline, mushafDownloadProgress, downloadMushaf, deleteMushafOffline,
    tafsirOffline, tafsirDownloadProgress, downloadTafsir, deleteTafsirOffline,
    offlineAudio, audioDownloading, downloadSurahAudio, downloadAyahAudio, removeOfflineAudioItem, clearOfflineAudio,
    adhanPlaying, adhanOverlay, previewAdhan, previewNativeAdhan, stopAdhan, dismissAdhanOverlay, previewPeriodicDhikr, activeAlert, dismissAlert,
    canPromptPwaInstall: Boolean(installPromptEvent), appInstalled, promptPwaInstall,
    swUpdateAvailable, applyAppUpdate,
    user, profile, authReady, syncStatus, lastSyncedAt,
    signInWithEmail, signUpWithEmail, signOutAccount, updateDisplayName, syncNow,
    exportUserBackup, importUserBackup,
    notify, copyText,
  };

  return <AppContext.Provider value={value}>
    {children}
    <audio
      ref={audioRef}
      preload="none"
      onLoadedMetadata={(event) => {
        const audio = event.currentTarget;
        audio.playbackRate = audioSpeed;
        audio.volume = audioVolume;
        const dur = audio.duration || 0;
        setAudioDuration(dur);
        if (pendingResumeTimeRef.current > 0 && Number.isFinite(dur) && pendingResumeTimeRef.current < dur - 8) {
          try {
            audio.currentTime = pendingResumeTimeRef.current;
            setAudioTime(pendingResumeTimeRef.current);
          } catch { /* ignore */ }
        }
        pendingResumeTimeRef.current = 0;
      }}
      onPlay={() => { setAudioPlaying(true); setAudioError(''); }}
      onPause={(event) => {
        setAudioPlaying(false);
        if (track?.kind === 'surah' && track.reciterId && track.surah) {
          saveResumePosition(track.reciterId, track.surah, event.currentTarget.currentTime, event.currentTarget.duration);
        }
      }}
      onEnded={finishAudio}
      onTimeUpdate={(event) => {
        const audio = event.currentTarget;
        const time = audio.currentTime;
        const second = Math.floor(time);
        if (second !== lastAudioSecond.current) {
          lastAudioSecond.current = second;
          setAudioTime(time);
          if (second > 0 && second % 5 === 0 && track?.kind === 'surah' && track.reciterId && track.surah) {
            saveResumePosition(track.reciterId, track.surah, time, audio.duration);
          }
        }
      }}
      onDurationChange={(event) => setAudioDuration(event.currentTarget.duration || 0)}
      onError={() => { if (audioRef.current?.getAttribute('src')) failAudio(); }}
    />
    <span className="sr-only" role="status">{locationBusy ? 'جارٍ تحديد الموقع...' : ''}</span>
    {toast && <div className="toast" role="status">{toast}</div>}
  </AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
