import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { adhkar, chapters, fallbackReciters, juzs } from './data';
import { audioUrl, calculateTimings, CITIES, cleanTime, dateKey, findNextPrayer, formatHijri, getMoshaf, localDayKey, METHODS, toArabic } from './lib';
import { validStoredCity } from './cities';
import { createPracticeSession, nextPracticeStep, practiceAudioUrl } from './practice';
import { parseTanzilText, verifyTanzilText } from './quranText';
import { DEFAULT_TASBIH, normalizeDhikrProgress, normalizeFavorites, normalizeLastRead, normalizePrayerMethod, normalizeTasbih } from './persistedState';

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

export function AppProvider({ children }) {
  const [now, setNow] = useState(() => new Date());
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
  // Selecting a city supersedes any still-pending device position request.
  const setLocation = useCallback((city) => {
    locationRequest.current += 1;
    setLocationBusy(false);
    setLocationState(city);
  }, []);
  const [methodId, setMethodId] = useStoredState('mr1-prayer-method', 5, (value) => normalizePrayerMethod(value, METHODS));
  const [apiPrayer, setApiPrayer] = useState({ status: 'loading' });
  const [favorites, setFavorites] = useStoredState('mr1-favorites', [], (value) => normalizeFavorites(value, chapters, adhkar));
  const [lastRead, setLastRead] = useStoredState('mr1-last-read', null, (value) => normalizeLastRead(value, chapters));
  const [dhikrProgress, setDhikrProgress] = useStoredState('mr1-dhikr-progress', () => ({ date: localDayKey(), values: {} }), (value) => normalizeDhikrProgress(value, localDayKey()));
  const [tasbih, setTasbih] = useStoredState('mr1-tasbih', DEFAULT_TASBIH, normalizeTasbih);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [quran, setQuran] = useState(null);
  const [quranError, setQuranError] = useState(false);
  const quranPromise = useRef(null);
  const [reciters, setReciters] = useState(fallbackReciters);
  const [reciterStatus, setReciterStatus] = useState('loading');
  const [selectedReciterId, setSelectedReciterId] = useState(123);
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [track, setTrack] = useState(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioError, setAudioError] = useState('');
  const [practice, setPractice] = useState(null);
  const practiceRef = useRef(null);
  const audioRef = useRef(null);
  const audioRequest = useRef(0);
  const lastAudioSecond = useRef(-1);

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
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 7000);
    setApiPrayer({ status: 'loading', key: prayerRequestKey });
    const getDay = async (date) => {
      const params = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), method: String(methodId) });
      // Known city zones are explicit. For GPS, let the service infer the zone
      // before updating the session, since the browser may be set elsewhere.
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
            // Validate the service's time zone and never apply a stale result to a newer location.
            new Intl.DateTimeFormat('en', { timeZone: apiZone }).format();
            setLocationState((old) => old.id === 'current' && old.latitude === location.latitude && old.longitude === location.longitude
              ? { ...old, timeZone: apiZone } : old);
          } catch { /* keep the device time zone */ }
        }
      })
      .catch(() => {
        // A timeout is an offline fallback; a cancelled, superseded request is ignored.
        if (active) setApiPrayer((current) => current.key === prayerRequestKey ? { status: 'offline', key: prayerRequestKey } : current);
      })
      .finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [prayerRequestKey, dayKey, tomorrowKey, location.latitude, location.longitude, location.id, location.timeZone, methodId]);

  const fallbackToday = useMemo(() => calculateTimings(location, now, methodId), [location, dayKey, methodId]); // eslint-disable-line react-hooks/exhaustive-deps
  const fallbackTomorrow = useMemo(() => calculateTimings(location, now, methodId, 1), [location, dayKey, methodId]); // eslint-disable-line react-hooks/exhaustive-deps
  const isLivePrayer = apiPrayer.status === 'live' && apiPrayer.key === prayerRequestKey;
  const timings = isLivePrayer ? apiPrayer.today : fallbackToday;
  const tomorrowTimings = isLivePrayer ? apiPrayer.tomorrow : fallbackTomorrow;
  const nextPrayer = findNextPrayer(timings, tomorrowTimings, now, location.timeZone);
  // Refresh exactly at the next prayer, rather than re-rendering every page every second.
  useEffect(() => {
    if (!nextPrayer) return undefined;
    const delay = Math.max(0, nextPrayer.remaining * 1000 - now.getMilliseconds() + 200);
    const timer = window.setTimeout(() => setNow(new Date()), delay);
    return () => window.clearTimeout(timer);
  }, [nextPrayer?.key, nextPrayer?.remaining, nextPrayer?.tomorrow, now]);
  const hijri = isLivePrayer ? apiPrayer.hijri : null;
  const hijriDate = hijri?.day && hijri?.month?.ar && hijri?.year
    ? `${toArabic(Number(hijri.day))} ${hijri.month.ar} ${toArabic(Number(hijri.year))} هـ`
    : formatHijri(now, location.timeZone);
  const currentMethod = METHODS.find((item) => item.id === Number(methodId)) || METHODS[0];

  const locate = useCallback(() => {
    if (!navigator.geolocation) { notify('المتصفح لا يدعم تحديد الموقع. يمكنك اختيار مدينة من مواقيت الصلاة.'); return; }
    const request = ++locationRequest.current;
    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return;
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
        setLocationState({ id: 'current', label: 'موقعك الحالي', latitude: coords.latitude, longitude: coords.longitude, timeZone });
        setLocationBusy(false);
        notify('تم تحديث موقعك بنجاح');
      },
      () => {
        if (request !== locationRequest.current) return;
        setLocationBusy(false);
        notify('تعذّر تحديد الموقع. تأكد من السماح به أو اختر مدينة يدويًا.');
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }, [notify]);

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

  // The complete local text works without a network. AlQuran Cloud is a fallback for an individual surah.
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

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    fetch('https://www.mp3quran.net/api/v3/reciters?language=ar', { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('Reciters unavailable'); return response.json(); })
      .then((data) => {
        if (!Array.isArray(data.reciters) || !data.reciters.length) throw new Error('Invalid reciters');
        const valid = data.reciters.filter((reciter) => reciter.id && reciter.name && reciter.moshaf?.some((moshaf) => /^https:\/\//.test(moshaf.server || '')));
        if (!valid.length) throw new Error('Invalid reciters');
        setReciters(valid);
        setReciterStatus('live');
      })
      .catch(() => setReciterStatus('fallback'))
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, []);

  const toggleFavorite = useCallback((favorite) => {
    setFavorites((previous) => previous.some((item) => item.key === favorite.key)
      ? previous.filter((item) => item.key !== favorite.key)
      : [...previous, favorite]);
  }, [setFavorites]);
  const isFavorite = useCallback((key) => favorites.some((item) => item.key === key), [favorites]);

  const progressDay = localDayKey(now);
  const progress = dhikrProgress?.date === progressDay ? dhikrProgress.values || {} : {};
  const incrementDhikr = useCallback((key, target) => {
    setDhikrProgress((old) => {
      const values = old?.date === progressDay ? old.values || {} : {};
      return { date: progressDay, values: { ...values, [key]: Math.min((values[key] || 0) + 1, target) } };
    });
  }, [progressDay, setDhikrProgress]);
  const resetDhikr = useCallback((categoryId, period = 'morning') => {
    setDhikrProgress((old) => {
      const values = { ...(old?.date === progressDay ? old.values || {} : {}) };
      Object.keys(values).filter((key) => {
        if (Number(categoryId) !== 1) return key.startsWith(`${categoryId}-`);
        return period === 'evening' ? key.startsWith('1-evening-') : /^1-\d+$/.test(key);
      }).forEach((key) => delete values[key]);
      return { date: progressDay, values };
    });
    notify('تمت إعادة عدّ أذكار هذه المجموعة');
  }, [progressDay, notify, setDhikrProgress]);

  const updatePractice = useCallback((session) => {
    practiceRef.current = session;
    setPractice(session);
  }, []);
  const failAudio = useCallback(() => {
    setAudioPlaying(false);
    setAudioError('تعذّر تشغيل التلاوة. تحقق من الاتصال بالإنترنت وحاول مرة أخرى.');
    if (practiceRef.current?.status === 'active') updatePractice({ ...practiceRef.current, status: 'error' });
  }, [updatePractice]);
  const playTrack = useCallback((nextTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    setTrack(nextTrack);
    setAudioError('');
    setAudioTime(0);
    setAudioDuration(0);
    lastAudioSecond.current = -1;
    const request = ++audioRequest.current;
    if (audio.getAttribute('src') !== nextTrack.src || audio.error) audio.src = nextTrack.src;
    else {
      // Repeating the same ayah reuses the loaded clip rather than fetching it again.
      try { audio.currentTime = 0; } catch { audio.src = nextTrack.src; }
    }
    audio.play().catch(() => {
      // A new track or pause can abort an older play() promise; only the most
      // recent action is allowed to report an error for the current track.
      if (request === audioRequest.current) failAudio();
    });
  }, [failAudio]);
  const playSurah = useCallback((reciter, surah) => {
    const moshaf = getMoshaf(reciter);
    const src = audioUrl(moshaf, surah);
    if (!src || !audioRef.current) { setAudioError('هذه السورة غير متاحة في المصحف المختار.'); return; }
    updatePractice(null);
    setSelectedReciterId(reciter.id);
    setSelectedSurah(Number(surah));
    playTrack({ kind: 'surah', reciter: reciter.name, reciterId: reciter.id, surah: Number(surah), src });
  }, [playTrack, updatePractice]);
  const practiceTrack = (session) => ({ kind: 'ayah', reciter: session.reciter, reciterId: session.reciterId,
    surah: session.surah, ayah: session.ayah, src: practiceAudioUrl(session.reciterId, session.surah, session.ayah) });
  const startPractice = useCallback((settings) => {
    const session = createPracticeSession(settings);
    if (!session || !audioRef.current) return false;
    updatePractice(session);
    playTrack(practiceTrack(session));
    return true;
  }, [playTrack, updatePractice]);
  const stopPractice = useCallback(() => {
    if (!practiceRef.current) return;
    ++audioRequest.current;
    updatePractice(null);
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    setTrack(null); setAudioPlaying(false); setAudioTime(0); setAudioDuration(0); setAudioError('');
  }, [updatePractice]);
  const finishAudio = useCallback(() => {
    const current = practiceRef.current;
    if (!current || current.status !== 'active') { setAudioPlaying(false); return; }
    const next = nextPracticeStep(current);
    if (!next) { setAudioPlaying(false); return; }
    updatePractice(next);
    if (next.status === 'completed') {
      ++audioRequest.current;
      setAudioPlaying(false); setTrack(null); setAudioTime(0); setAudioDuration(0);
      audioRef.current?.removeAttribute('src');
      return;
    }
    playTrack(practiceTrack(next));
  }, [playTrack, updatePractice]);
  const toggleAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    const request = ++audioRequest.current;
    if (audio.paused) {
      const retrying = practiceRef.current?.status === 'error';
      if (retrying) updatePractice({ ...practiceRef.current, status: 'active' });
      if (retrying || audio.error) audio.load();
      audio.play().catch(() => { if (request === audioRequest.current) failAudio(); });
    } else audio.pause();
  }, [track, failAudio, updatePractice]);
  const seekAudio = useCallback((seconds) => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration)) audioRef.current.currentTime = Number(seconds);
  }, []);

  const copyText = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('تم نسخ النص');
    } catch {
      notify('تعذّر النسخ في هذا المتصفح');
    }
  }, [notify]);

  const value = {
    now, hijriDate, location, setLocation, locationBusy, locate, methodId, setMethodId, currentMethod,
    timings, tomorrowTimings, nextPrayer, prayerSource: isLivePrayer ? 'live' : apiPrayer.status === 'loading' ? 'loading' : 'offline',
    favorites, toggleFavorite, isFavorite, lastRead, setLastRead,
    dhikrProgress: progress, incrementDhikr, resetDhikr, tasbih, setTasbih,
    chapters, juzs, adhkar, quran, quranError, ensureQuran, getSurah,
    reciters, reciterStatus, selectedReciterId, setSelectedReciterId, selectedSurah, setSelectedSurah,
    track, audioPlaying, audioTime, audioDuration, audioError, playSurah, toggleAudio, seekAudio,
    practice, startPractice, stopPractice,
    notify, copyText,
  };

  return <AppContext.Provider value={value}>
    {children}
    <audio
      ref={audioRef}
      preload="none"
      onPlay={() => { setAudioPlaying(true); setAudioError(''); }}
      onPause={() => setAudioPlaying(false)}
      onEnded={finishAudio}
      onTimeUpdate={(event) => {
        const time = event.currentTarget.currentTime;
        const second = Math.floor(time);
        if (second !== lastAudioSecond.current) { lastAudioSecond.current = second; setAudioTime(time); }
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
