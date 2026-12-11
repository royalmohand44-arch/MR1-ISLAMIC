import React, { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging, Bell, BookOpen, Check, Database, Download, HardDrive, LocateFixed,
  MapPin, Moon, Play, RefreshCw, Settings as SettingsIcon, ShieldCheck, Sparkles, Square,
  Sun, Trash2, Upload, Volume2, Wifi, WifiOff,
} from 'lucide-react';
import { useApp } from '../store';
import { useTheme } from '../theme';
import { CITIES, METHODS, PRAYERS, toArabic } from '../lib';
import { TAFSIR_EDITIONS, TRANSLATION_EDITIONS } from '../editions';
import { ADHAN_VOICE_OPTIONS, DHIKR_INTERVAL_OPTIONS, DHIKR_REMINDER_OPTIONS } from '../notifications';
import { formatBytesArabic } from '../offline';
import { ConfirmDialog, PageHeading } from '../components/UI';
import InstallAppCard from '../components/InstallAppCard';

const ADHKAR_SCHEDULES = [
  { key: 'morning', label: 'أذكار الصباح' },
  { key: 'evening', label: 'أذكار المساء' },
  { key: 'sleep', label: 'أذكار النوم' },
];

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const {
    online, location, setLocation, locate, locationBusy,
    methodId, setMethodId,
    settings, updateSettings, adhkarSchedule, permissions, requestPermissionsFlow, requestOverlayAccess, requestExactAlarmAccess, requestBatteryOptimizationAccess,
    hasNativeOverlay, adhanPlaying, previewAdhan, previewNativeAdhan, stopAdhan, previewPeriodicDhikr,
    mushafOffline, mushafDownloadProgress, downloadMushaf, deleteMushafOffline,
    tafsirOffline, tafsirDownloadProgress, downloadTafsir, deleteTafsirOffline,
    offlineAudio, removeOfflineAudioItem, clearOfflineAudio,
    exportUserBackup, importUserBackup, swUpdateAvailable, applyAppUpdate, notify,
  } = useApp();

  const savedAudioEntries = Object.values(offlineAudio || {});
  const fileInputRef = useRef(null);
  const [confirmState, setConfirmState] = useState(null);
  const [pendingImportData, setPendingImportData] = useState(null);
  const [storageInfo, setStorageInfo] = useState(null);
  const [swActive, setSwActive] = useState(false);

  useEffect(() => {
    let alive = true;
    if (typeof navigator !== 'undefined') {
      if (navigator.storage?.estimate) {
        navigator.storage.estimate()
          .then((est) => { if (alive) setStorageInfo({ usage: est.usage || 0, quota: est.quota || 0 }); })
          .catch(() => {});
      }
      if (navigator.serviceWorker?.getRegistration) {
        navigator.serviceWorker.getRegistration()
          .then((reg) => { if (alive) setSwActive(Boolean(reg?.active)); })
          .catch(() => {});
      }
    }
    return () => { alive = false; };
  }, [mushafOffline, tafsirOffline, savedAudioEntries.length]);

  const togglePrayerAlert = (key) => {
    updateSettings({
      prayerAlerts: {
        ...settings.prayerAlerts,
        [key]: !settings.prayerAlerts?.[key],
      },
    });
  };

  const updateAdhkarReminder = (key, patch) => {
    updateSettings({
      adhkarReminders: {
        ...settings.adhkarReminders,
        [key]: {
          ...settings.adhkarReminders?.[key],
          ...patch,
        },
      },
    });
  };

  const permissionLabel = (state) => {
    if (state === 'granted') return 'مسموح';
    if (state === 'denied') return 'مرفوض';
    if (state === 'unsupported') return 'غير مدعوم';
    return 'قيد الطلب';
  };

  const handleExportBackup = () => {
    const payload = exportUserBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mr1-islamic-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('تم تصدير النسخة الاحتياطية بنجاح');
  };

  const handlePickImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
      setPendingImportData(parsed);
      setConfirmState({
        type: 'import',
        title: 'استعادة نسخة احتياطية',
        description: 'سيؤدي استيراد هذا الملف إلى تحديث المفضلة والملاحظات والختمة ومتتبع العبادات والإعدادات الحالية. هل تريد المتابعة؟',
        confirmLabel: 'استعادة البيانات',
        danger: false,
      });
    } catch {
      notify('ملف النسخة الاحتياطية غير صالح');
    }
  };

  const executeConfirm = () => {
    if (!confirmState) return;
    if (confirmState.type === 'delete-mushaf') deleteMushafOffline();
    else if (confirmState.type === 'delete-tafsir') deleteTafsirOffline();
    else if (confirmState.type === 'clear-audio') clearOfflineAudio();
    else if (confirmState.type === 'import' && pendingImportData) {
      const res = importUserBackup(pendingImportData);
      if (!res?.ok) notify(res?.error || 'تعذّر استيراد النسخة الاحتياطية');
      setPendingImportData(null);
    }
    setConfirmState(null);
  };

  return (
    <div className="inner-page settings-page">
      <PageHeading
        eyebrow="تخصيص التطبيق"
        title="الإعدادات"
        description="الصلاة، التنبيهات، الذكر الصوتي، القراءة، النسخ الاحتياطي، والأوفلاين."
        icon={SettingsIcon}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger !== false}
        onCancel={() => { setConfirmState(null); setPendingImportData(null); }}
        onConfirm={executeConfirm}
      />

      <div className="settings-status-strip surface">
        <span>{online ? <Wifi size={15} /> : <WifiOff size={15} />} {online ? 'متصل بالإنترنت' : 'وضع عدم الاتصال'}</span>
        <span><MapPin size={15} /> {location.label}</span>
        <span><Bell size={15} /> {settings.notificationsEnabled ? 'التنبيهات مفعّلة' : 'التنبيهات متوقفة'}</span>
      </div>

      <div className="settings-grid">
        {/* 1. Prayer & Location */}
        <section className="settings-card surface" aria-labelledby="settings-prayer">
          <div className="settings-card-head">
            <span className="settings-card-icon"><MapPin size={17} /></span>
            <div>
              <h2 id="settings-prayer">المواقيت والموقع</h2>
            </div>
          </div>

          <label className="settings-field">
            المدينة
            <select value={location.id} onChange={(e) => {
              const city = CITIES.find((c) => c.id === e.target.value);
              if (city) setLocation(city);
            }}>
              {location.id === 'current' && <option value="current">موقعك الحالي</option>}
              {location.source === 'geonames' && <option value={location.id}>{location.label}</option>}
              {CITIES.map((city) => <option key={city.id} value={city.id}>{city.label}</option>)}
            </select>
          </label>

          <label className="settings-field">
            طريقة الحساب
            <select value={methodId} onChange={(e) => setMethodId(Number(e.target.value))}>
              {METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>

          <div className="settings-row">
            <div>
              <strong>الحساب الفلكي المحلي أوفلاين</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="الحساب المحلي دائمًا دون اتصال"
              aria-checked={settings.autoCalculateOffline}
              className={`switch-pill ${settings.autoCalculateOffline ? 'on' : ''}`}
              onClick={() => updateSettings({ autoCalculateOffline: !settings.autoCalculateOffline })}
            >
              {settings.autoCalculateOffline ? 'مفعّل' : 'متوقف'}
            </button>
          </div>

          <label className="settings-field">
            تعديل التاريخ الهجري
            <select
              value={settings.hijriOffsetDays || 0}
              onChange={(e) => updateSettings({ hijriOffsetDays: Number(e.target.value) })}
            >
              <option value={-2}>تأخير يومين (-٢)</option>
              <option value={-1}>تأخير يوم (-١)</option>
              <option value={0}>تلقائي حسب التقويم (٠)</option>
              <option value={1}>تقديم يوم (+١)</option>
              <option value={2}>تقديم يومين (+٢)</option>
            </select>
          </label>

          <button type="button" className="button button-secondary button-compact" onClick={() => locate()} disabled={locationBusy}>
            <LocateFixed size={15} /> {locationBusy ? 'جارٍ التحديد...' : 'تحديث موقعي الحالي'}
          </button>
        </section>

        {/* 2. Adhan & Prayer Notifications */}
        <section className="settings-card surface" aria-labelledby="settings-adhan">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Bell size={17} /></span>
            <div>
              <h2 id="settings-adhan">الأذان وتنبيهات الصلاة</h2>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>تفعيل الإشعارات</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="تفعيل الإشعارات"
              aria-checked={settings.notificationsEnabled}
              className={`switch-pill ${settings.notificationsEnabled ? 'on' : ''}`}
              onClick={async () => {
                if (!settings.notificationsEnabled) {
                  await requestPermissionsFlow({ askLocation: false });
                } else {
                  updateSettings({ notificationsEnabled: false });
                }
              }}
            >
              {settings.notificationsEnabled ? 'مفعّل' : 'متوقف'}
            </button>
          </div>

          <div className="settings-row">
            <div>
              <strong>تشغيل صوت الأذان</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="تشغيل صوت الأذان"
              aria-checked={settings.adhanAudioEnabled}
              className={`switch-pill ${settings.adhanAudioEnabled ? 'on' : ''}`}
              onClick={() => updateSettings({ adhanAudioEnabled: !settings.adhanAudioEnabled })}
            >
              {settings.adhanAudioEnabled ? 'مفعّل' : 'صامت'}
            </button>
          </div>

          <div className="settings-row">
            <div>
              <strong>مستوى صوت الأذان</strong>
            </div>
            <div className="settings-range-wrap">
              <input
                type="range"
                aria-label="مستوى صوت الأذان"
                min="0.1"
                max="1"
                step="0.1"
                value={settings.adhanVolume}
                onChange={(e) => updateSettings({ adhanVolume: Number(e.target.value) })}
              />
            </div>
          </div>

          <label className="settings-field">
            صوت المؤذن / نغمة الأذان
            <select
              value={settings.adhanVoice || 'makkah'}
              onChange={(e) => updateSettings({ adhanVoice: e.target.value })}
            >
              {ADHAN_VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>{v.label}</option>
              ))}
            </select>
          </label>

          <label className="settings-field">
            موعد التنبيه الأساسي
            <select
              value={settings.prayerReminderOffset}
              onChange={(e) => updateSettings({ prayerReminderOffset: Number(e.target.value) })}
            >
              <option value={0}>عند دخول الوقت</option>
              <option value={5}>قبل الأذان بـ ٥ دقائق</option>
              <option value={10}>قبل الأذان بـ ١٠ دقائق</option>
              <option value={15}>قبل الأذان بـ ١٥ دقيقة</option>
            </select>
          </label>

          <div className="zakat-two-col">
            <label className="settings-field">
              تنبيه تمهيدي قبل الأذان
              <select
                value={settings.preAdhanAlertMinutes || 0}
                onChange={(e) => updateSettings({ preAdhanAlertMinutes: Number(e.target.value) })}
              >
                <option value={0}>متوقف</option>
                <option value={5}>قبل بـ ٥ دقائق</option>
                <option value={10}>قبل بـ ١٠ دقائق</option>
                <option value={15}>قبل بـ ١٥ دقيقة</option>
              </select>
            </label>
            <label className="settings-field">
              تذكير الإقامة بعد الأذان
              <select
                value={settings.iqamaAlertMinutes || 0}
                onChange={(e) => updateSettings({ iqamaAlertMinutes: Number(e.target.value) })}
              >
                <option value={0}>متوقف</option>
                <option value={10}>بعد ١٠ دقائق</option>
                <option value={15}>بعد ١٥ دقيقة</option>
                <option value={20}>بعد ٢٠ دقيقة</option>
              </select>
            </label>
          </div>

          <div className="settings-prayer-toggles" role="group" aria-label="تنبيهات الصلوات">
            {PRAYERS.map((prayer) => {
              const active = Boolean(settings.prayerAlerts?.[prayer.key]);
              return (
                <button
                  key={prayer.key}
                  type="button"
                  aria-pressed={active}
                  className={`chip-toggle ${active ? 'active' : ''}`}
                  onClick={() => togglePrayerAlert(prayer.key)}
                >
                  {prayer.label}
                </button>
              );
            })}
          </div>

          <div className="settings-actions-inline">
            <button
              type="button"
              className="button button-primary button-compact"
              onClick={() => adhanPlaying ? stopAdhan() : previewAdhan({ fullscreen: true })}
            >
              {adhanPlaying ? <><Square size={14} /> إيقاف الأذان</> : <><Play size={14} /> تجربة شاشة وصوت الأذان</>}
            </button>
            <button
              type="button"
              className="button button-secondary button-compact"
              onClick={() => previewAdhan({ fullscreen: true, prayerKey: 'Dhuhr', prayerLabel: 'الظهر' })}
            >
              أذان النهار
            </button>
            <button
              type="button"
              className="button button-secondary button-compact"
              onClick={() => previewAdhan({ fullscreen: true, prayerKey: 'Maghrib', prayerLabel: 'المغرب' })}
            >
              أذان الليل
            </button>
            {hasNativeOverlay && (
              <button
                type="button"
                className="button button-secondary button-compact"
                onClick={() => previewNativeAdhan()}
              >
                <Play size={14} /> الظهور فوق التطبيقات
              </button>
            )}
          </div>
        </section>

        {/* 3. Periodic Spoken Dhikr Reminders */}
        <section className="settings-card surface" aria-labelledby="settings-periodic-dhikr">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Volume2 size={17} /></span>
            <div>
              <h2 id="settings-periodic-dhikr">التذكير الدوري بالذكر بالصوت</h2>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>تذكير تلقائي بالذكر</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="تفعيل التذكير الدوري بالذكر"
              aria-checked={settings.periodicDhikrEnabled}
              className={`switch-pill ${settings.periodicDhikrEnabled ? 'on' : ''}`}
              onClick={() => updateSettings({ periodicDhikrEnabled: !settings.periodicDhikrEnabled })}
            >
              {settings.periodicDhikrEnabled ? 'مفعّل' : 'متوقف'}
            </button>
          </div>

          <label className="settings-field">
            التكرار كل
            <select
              value={settings.periodicDhikrInterval}
              onChange={(e) => updateSettings({ periodicDhikrInterval: Number(e.target.value) })}
            >
              {DHIKR_INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>

          <label className="settings-field">
            الذكر المختار
            <select
              value={settings.periodicDhikrPhrase}
              onChange={(e) => updateSettings({ periodicDhikrPhrase: e.target.value })}
            >
              <option value="rotate">متنوّع (صلاة على النبي، استغفار، تسبيح...)</option>
              {DHIKR_REMINDER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>

          <div className="settings-row">
            <div>
              <strong>نطق الذكر بالصوت</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="نطق الذكر الدوري بالصوت"
              aria-checked={settings.periodicDhikrSound}
              className={`switch-pill ${settings.periodicDhikrSound ? 'on' : ''}`}
              onClick={() => updateSettings({ periodicDhikrSound: !settings.periodicDhikrSound })}
            >
              {settings.periodicDhikrSound ? 'مفعّل' : 'صامت'}
            </button>
          </div>

          <div className="settings-actions-inline">
            <button
              type="button"
              className="button button-secondary button-compact"
              onClick={() => previewPeriodicDhikr()}
            >
              <Play size={14} /> تجربة صوت الذكر
            </button>
          </div>
        </section>

        {/* 4. Daily Adhkar, Khatmah & Friday Reminders */}
        <section className="settings-card surface" aria-labelledby="settings-adhkar">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Sparkles size={17} /></span>
            <div>
              <h2 id="settings-adhkar">مواعيد الأذكار والختمة والجمعة</h2>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>ربط الصباح والمساء بمواقيت الصلاة</strong>
              <small style={{ display: 'block', color: 'var(--mr-ink-soft)', fontSize: '0.8rem' }}>
                {settings.adhkarSyncWithPrayer
                  ? `تلقائي: الصباح ${adhkarSchedule?.morning?.time || '05:30'} · المساء ${adhkarSchedule?.evening?.time || '16:15'}`
                  : 'مواعيد ثابتة حسب اختيارك'}
              </small>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="ربط مواعيد الأذكار بمواقيت الصلاة"
              aria-checked={Boolean(settings.adhkarSyncWithPrayer)}
              className={`switch-pill ${settings.adhkarSyncWithPrayer ? 'on' : ''}`}
              onClick={() => updateSettings({ adhkarSyncWithPrayer: !settings.adhkarSyncWithPrayer })}
            >
              {settings.adhkarSyncWithPrayer ? 'تلقائي' : 'يدوي'}
            </button>
          </div>

          <div className="adhkar-schedule-list">
            {ADHKAR_SCHEDULES.map((item) => {
              const cfg = settings.adhkarReminders?.[item.key] || { enabled: false, time: '06:00' };
              return (
                <div key={item.key} className="adhkar-schedule-item">
                  <strong>{item.label}</strong>
                  <div className="adhkar-schedule-controls">
                    <input
                      type="time"
                      aria-label={`وقت ${item.label}`}
                      value={cfg.time}
                      onChange={(e) => updateAdhkarReminder(item.key, { time: e.target.value })}
                    />
                    <button
                      type="button"
                      role="switch"
                      aria-label={`تفعيل ${item.label}`}
                      aria-checked={cfg.enabled}
                      className={`switch-pill ${cfg.enabled ? 'on' : ''}`}
                      onClick={() => updateAdhkarReminder(item.key, { enabled: !cfg.enabled })}
                    >
                      {cfg.enabled ? 'مفعّل' : 'متوقف'}
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="adhkar-schedule-item">
              <strong>تذكير ورد الختمة اليومي</strong>
              <div className="adhkar-schedule-controls">
                <input
                  type="time"
                  aria-label="وقت تذكير الختمة"
                  value={settings.khatmahReminder?.time || '20:30'}
                  onChange={(e) => updateSettings({
                    khatmahReminder: { ...settings.khatmahReminder, time: e.target.value },
                  })}
                />
                <button
                  type="button"
                  role="switch"
                  aria-label="تفعيل تذكير الختمة اليومي"
                  aria-checked={Boolean(settings.khatmahReminder?.enabled)}
                  className={`switch-pill ${settings.khatmahReminder?.enabled ? 'on' : ''}`}
                  onClick={() => updateSettings({
                    khatmahReminder: { ...settings.khatmahReminder, enabled: !settings.khatmahReminder?.enabled },
                  })}
                >
                  {settings.khatmahReminder?.enabled ? 'مفعّل' : 'متوقف'}
                </button>
              </div>
            </div>

            <div className="adhkar-schedule-item">
              <strong>تذكير سورة الكهف يوم الجمعة</strong>
              <div className="adhkar-schedule-controls">
                <input
                  type="time"
                  aria-label="وقت تذكير الجمعة"
                  value={settings.fridayReminder?.time || '10:00'}
                  onChange={(e) => updateSettings({
                    fridayReminder: { ...settings.fridayReminder, time: e.target.value },
                  })}
                />
                <button
                  type="button"
                  role="switch"
                  aria-label="تفعيل تذكير سورة الكهف"
                  aria-checked={Boolean(settings.fridayReminder?.enabled)}
                  className={`switch-pill ${settings.fridayReminder?.enabled ? 'on' : ''}`}
                  onClick={() => updateSettings({
                    fridayReminder: { ...settings.fridayReminder, enabled: !settings.fridayReminder?.enabled },
                  })}
                >
                  {settings.fridayReminder?.enabled ? 'مفعّل' : 'متوقف'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Reading & Appearance */}
        <section className="settings-card surface" aria-labelledby="settings-reading">
          <div className="settings-card-head">
            <span className="settings-card-icon"><BookOpen size={17} /></span>
            <div>
              <h2 id="settings-reading">القراءة والمظهر</h2>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>مظهر التطبيق</strong>
            </div>
            <div className="settings-actions-inline">
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                className={`chip-toggle ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                <Moon size={13} /> داكن
              </button>
              <button
                type="button"
                aria-pressed={theme === 'light'}
                className={`chip-toggle ${theme === 'light' ? 'active' : ''}`}
                onClick={() => setTheme('light')}
              >
                <Sun size={13} /> نهاري
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>حجم خط القراءة ({toArabic(settings.quranFontSize)})</strong>
            </div>
            <div className="settings-range-wrap">
              <input
                type="range"
                aria-label="حجم خط القرآن"
                min="24"
                max="46"
                step="2"
                value={settings.quranFontSize}
                onChange={(e) => updateSettings({ quranFontSize: Number(e.target.value) })}
              />
            </div>
          </div>

          <label className="settings-field">
            التفسير الافتراضي
            <select
              value={settings.defaultTafsir}
              onChange={(e) => updateSettings({ defaultTafsir: e.target.value })}
            >
              {TAFSIR_EDITIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="settings-field">
            الترجمة الافتراضية
            <select
              value={settings.defaultTranslation}
              onChange={(e) => updateSettings({ defaultTranslation: e.target.value })}
            >
              <option value="">بدون ترجمة</option>
              {TRANSLATION_EDITIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
        </section>

        {/* 6. Offline Downloads */}
        <section className="settings-card surface" aria-labelledby="settings-offline">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Download size={17} /></span>
            <div>
              <h2 id="settings-offline">التحميل والعمل دون إنترنت</h2>
            </div>
          </div>

          <div className="offline-package-box">
            <div>
              <strong>المصحف الشريف</strong>
              <small>{mushafOffline ? 'محمّل وجاهز أوفلاين' : 'متاح للتحميل'}</small>
            </div>
            <div className="offline-package-actions">
              {mushafDownloadProgress !== null ? (
                <span className="download-progress-pill">{toArabic(mushafDownloadProgress)}٪</span>
              ) : mushafOffline ? (
                <>
                  <span className="offline-pill is-saved"><Check size={13} /> جاهز</span>
                  <button
                    type="button"
                    aria-label="حذف نسخة المصحف"
                    className="button button-secondary button-compact"
                    onClick={() => setConfirmState({
                      type: 'delete-mushaf',
                      title: 'حذف نسخة المصحف المحفوظة',
                      description: 'لن يعمل المصحف دون إنترنت حتى تعيد تحميله لاحقًا.',
                      confirmLabel: 'حذف النسخة',
                    })}
                  >
                    <Trash2 size={14} /> حذف
                  </button>
                </>
              ) : (
                <button type="button" aria-label="تحميل المصحف أوفلاين" className="button button-primary button-compact" disabled={!online} onClick={downloadMushaf}>
                  <Download size={14} /> تحميل المصحف
                </button>
              )}
            </div>
          </div>

          <div className="offline-package-box">
            <div>
              <strong>التفسير الميسّر والمدن</strong>
              <small>{tafsirOffline ? 'محمّل وجاهز أوفلاين' : 'متاح للتحميل'}</small>
            </div>
            <div className="offline-package-actions">
              {tafsirDownloadProgress !== null ? (
                <span className="download-progress-pill">{toArabic(tafsirDownloadProgress)}٪</span>
              ) : tafsirOffline ? (
                <>
                  <span className="offline-pill is-saved"><Check size={13} /> جاهز</span>
                  <button
                    type="button"
                    aria-label="حذف نسخة التفسير"
                    className="button button-secondary button-compact"
                    onClick={() => setConfirmState({
                      type: 'delete-tafsir',
                      title: 'حذف نسخة التفسير المحفوظة',
                      description: 'سيُحذف التفسير الميسّر وأسباب النزول من ذاكرة أوفلاين.',
                      confirmLabel: 'حذف النسخة',
                    })}
                  >
                    <Trash2 size={14} /> حذف
                  </button>
                </>
              ) : (
                <button type="button" aria-label="تحميل التفسير أوفلاين" className="button button-primary button-compact" disabled={!online} onClick={downloadTafsir}>
                  <Download size={14} /> تحميل التفسير
                </button>
              )}
            </div>
          </div>

          <div className="offline-audio-section">
            <div className="offline-audio-head">
              <strong>التلاوات المحفوظة ({toArabic(savedAudioEntries.length)})</strong>
              {savedAudioEntries.length > 0 && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setConfirmState({
                    type: 'clear-audio',
                    title: 'حذف جميع التلاوات المحفوظة',
                    description: 'سيتم حذف جميع السور الصوتية المخزّنة محليًا لتفريغ المساحة.',
                    confirmLabel: 'حذف الكل',
                  })}
                >
                  حذف الكل
                </button>
              )}
            </div>
            {savedAudioEntries.length > 0 && (
              <ul className="offline-audio-list">
                {savedAudioEntries.map((item) => (
                  <li key={item.key}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.subtitle} · {formatBytesArabic(item.size)}</small>
                    </div>
                    <button type="button" onClick={() => removeOfflineAudioItem(item.key)} aria-label={`حذف ${item.title}`}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 7. Backup & Diagnostics */}
        <section className="settings-card surface" aria-labelledby="settings-backup">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Database size={17} /></span>
            <div>
              <h2 id="settings-backup">النسخ الاحتياطي والتشخيصات</h2>
            </div>
          </div>

          <p className="settings-subnote">
            احفظ نسخة كاملة من مفضلتك، ملاحظاتك على الآيات، الختمة، متتبع العبادات، وإعداداتك في ملف JSON، أو استعدها على أي جهاز.
          </p>

          <div className="settings-actions-inline">
            <button type="button" className="button button-primary button-compact" onClick={handleExportBackup}>
              <Download size={14} /> تصدير نسخة احتياطية
            </button>
            <button type="button" className="button button-secondary button-compact" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} /> استعادة من ملف
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="اختيار ملف نسخة احتياطية"
              onChange={handlePickImportFile}
            />
          </div>

          <div className="offline-capabilities">
            <span>
              <HardDrive size={14} /> المساحة المستخدمة: {storageInfo ? `${formatBytesArabic(storageInfo.usage)} من ${formatBytesArabic(storageInfo.quota)}` : 'غير متاحة في المتصفح'}
            </span>
            <span>
              <RefreshCw size={14} /> وضع العمل الخلفي (PWA): {swActive ? 'نشط ومثبّت' : 'غير مسجّل بعد'}
            </span>
          </div>

          {swUpdateAvailable && (
            <button type="button" className="button button-primary button-compact" onClick={applyAppUpdate}>
              <RefreshCw size={14} /> يتوفر تحديث جديد — تطبيق التحديث الآن
            </button>
          )}
        </section>

        {/* 8. Permissions */}
        <section className="settings-card surface" aria-labelledby="settings-permissions">
          <div className="settings-card-head">
            <span className="settings-card-icon"><ShieldCheck size={17} /></span>
            <div>
              <h2 id="settings-permissions">الأذونات</h2>
            </div>
          </div>

          <div className="permissions-list">
            <div className="permission-item">
              <div>
                <strong>الإشعارات</strong>
                <small>{permissionLabel(permissions.notifications)}</small>
              </div>
              <button type="button" className="button button-secondary button-compact" onClick={() => requestPermissionsFlow({ askLocation: false })}>
                تفعيل
              </button>
            </div>
            <div className="permission-item">
              <div>
                <strong>الموقع</strong>
                <small>{permissionLabel(permissions.location)}</small>
              </div>
              <button type="button" className="button button-secondary button-compact" onClick={() => locate()} disabled={locationBusy}>
                تحديث
              </button>
            </div>
            {hasNativeOverlay && (
              <div className="permission-item">
                <div>
                  <strong>العرض فوق التطبيقات (شاشة الأذان)</strong>
                  <small>{permissionLabel(permissions.overlay)}</small>
                </div>
                <button type="button" className="button button-secondary button-compact" onClick={requestOverlayAccess}>
                  {permissions.overlay === 'granted' ? 'الإعدادات' : 'تفعيل'}
                </button>
              </div>
            )}
            {hasNativeOverlay && permissions.exactAlarm !== 'unsupported' && (
              <div className="permission-item">
                <div>
                  <strong>منبّهات الأذان الدقيقة</strong>
                  <small>{permissionLabel(permissions.exactAlarm)}</small>
                </div>
                <button type="button" className="button button-secondary button-compact" onClick={requestExactAlarmAccess}>
                  {permissions.exactAlarm === 'granted' ? 'الإعدادات' : 'تفعيل'}
                </button>
              </div>
            )}
            {hasNativeOverlay && (
              <div className="permission-item">
                <div>
                  <strong><BatteryCharging size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> العمل في الخلفية (تجاوز البطارية)</strong>
                  <small>{permissions.batteryOptimization === 'granted' ? 'مستثنى — يعمل الأذان حتى مع غلق الشاشة' : 'موصى بتفعيله لأجهزة شاومي وسامسونج وأوبو'}</small>
                </div>
                <button type="button" className="button button-secondary button-compact" onClick={requestBatteryOptimizationAccess}>
                  {permissions.batteryOptimization === 'granted' ? 'مسموح' : 'السماح الآن'}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 9. App Install */}
        <div id="install-app" className="settings-card-wide">
          <InstallAppCard compact />
        </div>
      </div>
    </div>
  );
}
