import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bell, BookOpen, CheckCircle2, Clock3, Download, Globe, Headphones,
  LocateFixed, LogIn, LogOut, MapPin, Moon, Pause, Play, Settings as SettingsIcon, ShieldCheck,
  Sparkles, Sun, Trash2, User, UserCheck, Volume2, Wifi, WifiOff,
} from 'lucide-react';
import { useApp } from '../store';
import { useTheme } from '../theme';
import { CITIES, METHODS, PRAYERS, toArabic } from '../lib';
import { TAFSIR_EDITIONS, TRANSLATION_EDITIONS } from '../editions';
import { formatBytesArabic } from '../offline';
import { showInstantNotification } from '../notifications';
import { PageHeading } from '../components/UI';
import CitySearch from '../components/CitySearch';
import InstallAppCard from '../components/InstallAppCard';

const ADHKAR_SCHEDULES = [
  { key: 'morning', label: 'أذكار الصباح', hint: 'تنبيه يومي في بداية اليوم' },
  { key: 'evening', label: 'أذكار المساء', hint: 'تنبيه يومي في المساء' },
  { key: 'sleep', label: 'أذكار النوم', hint: 'تنبيه يومي قبل النوم' },
];

const OFFSET_OPTIONS = [
  { value: 0, label: 'عند دخول الوقت تمامًا' },
  { value: 5, label: 'قبل الأذان بـ ٥ دقائق' },
  { value: 10, label: 'قبل الأذان بـ ١٠ دقائق' },
  { value: 15, label: 'قبل الأذان بـ ١٥ دقيقة' },
];

const PERMISSION_LABELS = {
  granted: 'مُفعّل',
  denied: 'مرفوض',
  prompt: 'بانتظار الإذن',
  unsupported: 'غير متاح في هذا المتصفح',
};

export default function Settings() {
  const {
    online, settings, updateSettings, permissions, requestPermissionsFlow,
    location, setLocation, locate, locationBusy, methodId, setMethodId,
    mushafOffline, mushafDownloadProgress, downloadMushaf, deleteMushafOffline,
    offlineAudio, removeOfflineAudioItem, clearOfflineAudio,
    adhanPlaying, previewAdhan, notify,
    user, profile, syncStatus, signOutAccount,
  } = useApp();
  const { theme, toggleTheme } = useTheme();
  const offlineEntries = Object.values(offlineAudio || {}).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  const totalAudioBytes = offlineEntries.reduce((sum, item) => sum + (Number(item.size) || 0), 0);

  const toggleMasterNotifications = async () => {
    if (!settings.notificationsEnabled) {
      const state = await requestPermissionsFlow({ askLocation: false });
      updateSettings({ notificationsEnabled: true });
      if (state.notifications !== 'granted') {
        notify('تم تفعيل المنبّه داخل التطبيق — اسمح بإشعارات النظام للتنبيهات الخارجية');
      }
      return;
    }
    updateSettings({ notificationsEnabled: false });
    notify('تم إيقاف التنبيهات');
  };

  const testNotification = async () => {
    const ok = await showInstantNotification('تذكير MR1 Islamic', 'الأذان وتنبيهات الأذكار تعمل بنجاح.', '/settings');
    if (ok) notify('تم إرسال إشعار تجريبي');
    else notify('يرجى السماح بالإشعارات من المتصفح أو النظام لتجربة الإشعار الخارجي');
  };

  return <div className="inner-page settings-page">
    <PageHeading eyebrow="تَخْصِيصُ التَّجْرِبَةِ" title="الإعدادات" description="تحكّم في التنبيهات، صوت الأذان، مواعيد الأذكار، والتنزيلات دون إنترنت." icon={SettingsIcon}/>

    <div className="settings-status-strip surface">
      <span>{online ? <><Wifi size={16}/> متصل بالإنترنت</> : <><WifiOff size={16}/> وضع عدم الاتصال (الميزات الأساسية نشطة 100%)</>}</span>
      <Link to="/listen" className="subtle-link">إدارة تلاوات السور ←</Link>
    </div>

    <div className="settings-grid">
      {/* 0. Account & Cloud Sync */}
      <section className="settings-card surface settings-card-wide" aria-labelledby="set-account">
        <div className="settings-card-head">
          <span className="settings-card-icon">{user ? <UserCheck size={19}/> : <User size={19}/>}</span>
          <div>
            <h2 id="set-account">الحساب والمزامنة السحابية</h2>
            <p>{user ? `مسجّل باسم: ${profile?.displayName || user.email}` : 'سجّل دخولك أو أنشئ حسابًا خفيفًا لحفظ مفضلتك وتقدمك على كل أجهزتك'}</p>
          </div>
        </div>
        <div className="settings-row">
          <div>
            <strong>{user ? 'الحالة: حساب مفعّل' : 'الوضع الحالي: ضيف (محلي)'}</strong>
            <small>{user ? (syncStatus === 'synced' ? 'متزامن مع قاعدة البيانات' : syncStatus === 'syncing' ? 'جارٍ المزامنة...' : profile?.email || user.email) : 'البيانات محفوظة على هذا الجهاز ويمكن مزامنتها فور التسجيل'}</small>
          </div>
          <div className="settings-actions-inline">
            <Link to="/account" className="button button-primary">
              {user ? <><UserCheck size={16}/> إدارة الحساب</> : <><LogIn size={16}/> دخول / إنشاء حساب</>}
            </Link>
            {user && (
              <button type="button" className="button button-secondary" onClick={signOutAccount}>
                <LogOut size={16}/> تسجيل الخروج
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 1. Appearance & Reading */}
      <section className="settings-card surface" aria-labelledby="set-appearance">
        <div className="settings-card-head">
          <span className="settings-card-icon">{theme === 'dark' ? <Moon size={19}/> : <Sun size={19}/>}</span>
          <div><h2 id="set-appearance">المظهر والقراءة</h2><p>تخصيص الألوان وحجم خط الآيات والتفسير</p></div>
        </div>
        <div className="settings-row">
          <div><strong>مظهر التطبيق</strong><small>الوضع الداكن أو الوضع النهاري الدافئ</small></div>
          <button type="button" className="button button-secondary" onClick={toggleTheme}>
            {theme === 'dark' ? <><Sun size={16}/> التبديل للنهاري</> : <><Moon size={16}/> التبديل للداكن</>}
          </button>
        </div>
        <div className="settings-row">
          <div><strong>حجم خط القراءة</strong><small>الحالي: {toArabic(settings.quranFontSize)} نقطة</small></div>
          <div className="settings-range-wrap">
            <input type="range" min="24" max="46" step="2" value={settings.quranFontSize} aria-label="حجم خط القرآن"
              onChange={(event) => updateSettings({ quranFontSize: Number(event.target.value) })}/>
          </div>
        </div>
        <label className="settings-field">
          <span>التفسير الافتراضي</span>
          <select value={settings.defaultTafsir} onChange={(event) => {
            const val = event.target.value;
            updateSettings({ defaultTafsir: val });
            try { localStorage.setItem('mr1-tafsir-edition', val); } catch { /* ignore */ }
          }}>
            {TAFSIR_EDITIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}{item.id === 'ar.muyassar' ? ' (محلي بدون إنترنت)' : ' (أونلاين)'}
              </option>
            ))}
          </select>
        </label>
        <label className="settings-field">
          <span>ترجمة المعاني الافتراضية</span>
          <select value={settings.defaultTranslation} onChange={(event) => {
            const val = event.target.value;
            updateSettings({ defaultTranslation: val });
            try { localStorage.setItem('mr1-translation-edition', val); } catch { /* ignore */ }
          }}>
            <option value="">بدون ترجمة</option>
            {TRANSLATION_EDITIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </section>

      {/* 2. Adhan & Prayer Alerts */}
      <section className="settings-card surface" aria-labelledby="set-adhan">
        <div className="settings-card-head">
          <span className="settings-card-icon"><Bell size={19}/></span>
          <div><h2 id="set-adhan">الأذان وتنبيهات الصلاة</h2><p>تفعيل تنبيهات الصلوات الخمس وصوت الأذان</p></div>
        </div>
        <div className="settings-row">
          <div><strong>تفعيل تنبيهات الصلاة والأذكار</strong><small>جدولة التنبيهات اليومية تلقائيًا</small></div>
          <button type="button" role="switch" aria-checked={settings.notificationsEnabled} className={`switch-pill ${settings.notificationsEnabled ? 'on' : ''}`} onClick={toggleMasterNotifications}>
            {settings.notificationsEnabled ? 'مُفعّل' : 'متوقف'}
          </button>
        </div>
        <div className="settings-row">
          <div><strong>تشغيل صوت الأذان</strong><small>أذان مكة المكرمة (يعمل بدون إنترنت)</small></div>
          <button type="button" role="switch" aria-checked={settings.adhanAudioEnabled} className={`switch-pill ${settings.adhanAudioEnabled ? 'on' : ''}`} onClick={() => updateSettings({ adhanAudioEnabled: !settings.adhanAudioEnabled })}>
            {settings.adhanAudioEnabled ? 'مُفعّل' : 'صامت'}
          </button>
        </div>
        <div className="settings-row">
          <div><strong>مستوى صوت الأذان</strong><small>{toArabic(Math.round(settings.adhanVolume * 100))}٪</small></div>
          <div className="settings-range-wrap">
            <input type="range" min="0.1" max="1" step="0.1" value={settings.adhanVolume} aria-label="مستوى صوت الأذان"
              onChange={(event) => updateSettings({ adhanVolume: Number(event.target.value) })}/>
          </div>
        </div>
        <div className="settings-actions-inline">
          <button type="button" className="button button-primary" onClick={previewAdhan}>
            {adhanPlaying ? <><Pause size={16}/> إيقاف الأذان</> : <><Volume2 size={16}/> تجربة صوت الأذان</>}
          </button>
          <button type="button" className="button button-secondary" onClick={testNotification}>
            <Bell size={16}/> إشعار تجريبي
          </button>
        </div>
        <label className="settings-field">
          <span>موعد التنبيه</span>
          <select value={settings.prayerReminderOffset} onChange={(event) => updateSettings({ prayerReminderOffset: Number(event.target.value) })}>
            {OFFSET_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
        </label>
        <div className="settings-prayer-toggles" role="group" aria-label="الصلوات المُفعّل تنبيهها">
          {PRAYERS.map((prayer) => {
            const active = Boolean(settings.prayerAlerts?.[prayer.key]);
            return <button type="button" key={prayer.key} aria-pressed={active} className={`chip-toggle ${active ? 'active' : ''}`}
              onClick={() => updateSettings({ prayerAlerts: { ...settings.prayerAlerts, [prayer.key]: !active } })}>
              {prayer.label}
            </button>;
          })}
        </div>
      </section>

      {/* 3. Custom Adhkar Reminders */}
      <section className="settings-card surface" aria-labelledby="set-adhkar">
        <div className="settings-card-head">
          <span className="settings-card-icon"><Sparkles size={19}/></span>
          <div><h2 id="set-adhkar">تنبيهات الأذكار اليومية</h2><p>حدّد أوقات التذكير لأذكار الصباح والمساء والنوم</p></div>
        </div>
        <div className="adhkar-schedule-list">
          {ADHKAR_SCHEDULES.map(({ key, label, hint }) => {
            const item = settings.adhkarReminders?.[key] || { enabled: true, time: '06:00' };
            return <div className="adhkar-schedule-item" key={key}>
              <div><strong>{label}</strong><small>{hint}</small></div>
              <div className="adhkar-schedule-controls">
                <input type="time" aria-label={`وقت ${label}`} value={item.time}
                  onChange={(event) => updateSettings({
                    adhkarReminders: { ...settings.adhkarReminders, [key]: { ...item, time: event.target.value } },
                  })}/>
                <button type="button" role="switch" aria-checked={item.enabled} aria-label={`تفعيل ${label}`}
                  className={`switch-pill ${item.enabled ? 'on' : ''}`}
                  onClick={() => updateSettings({
                    adhkarReminders: { ...settings.adhkarReminders, [key]: { ...item, enabled: !item.enabled } },
                  })}>
                  {item.enabled ? 'مُفعّل' : 'متوقف'}
                </button>
              </div>
            </div>;
          })}
        </div>
      </section>

      {/* 4. Location & Prayer Calculation */}
      <section className="settings-card surface" aria-labelledby="set-location">
        <div className="settings-card-head">
          <span className="settings-card-icon"><MapPin size={19}/></span>
          <div><h2 id="set-location">الموقع ومواقيت الصلاة</h2><p>ضبط المدينة وطريقة الحساب أو العمل المحلي الدائم</p></div>
        </div>
        <label className="settings-field">
          <span>المدينة الحالية</span>
          <select value={location.id} onChange={(event) => {
            const city = CITIES.find((item) => item.id === event.target.value);
            if (city) setLocation(city);
          }}>
            {location.id === 'current' && <option value="current">موقعك الحالي</option>}
            {location.source === 'geonames' && <option value={location.id}>{location.label}</option>}
            {CITIES.map((city) => <option key={city.id} value={city.id}>{city.label}</option>)}
          </select>
        </label>
        <label className="settings-field">
          <span>طريقة الحساب</span>
          <select value={methodId} onChange={(event) => setMethodId(Number(event.target.value))}>
            {METHODS.map((method) => <option key={method.id} value={method.id}>{method.label}</option>)}
          </select>
        </label>
        <div className="settings-row">
          <div><strong>الحساب المحلي دائمًا دون اتصال</strong><small>اعتماد الحساب الرياضي الفوري للمواقيت والتقويم</small></div>
          <button type="button" role="switch" aria-checked={settings.autoCalculateOffline} aria-label="الحساب المحلي دائمًا دون اتصال" className={`switch-pill ${settings.autoCalculateOffline ? 'on' : ''}`}
            onClick={() => updateSettings({ autoCalculateOffline: !settings.autoCalculateOffline })}>
            {settings.autoCalculateOffline ? 'مُفعّل' : 'تلقائي'}
          </button>
        </div>
        <button type="button" className="button button-secondary" onClick={() => locate()} disabled={locationBusy}>
          <LocateFixed size={16}/> {locationBusy ? 'جارٍ تحديد الموقع...' : 'تحديث موقعي عبر GPS'}
        </button>
        <CitySearch/>
      </section>

      {/* 5. Offline Downloads Manager */}
      <section className="settings-card surface settings-card-wide" aria-labelledby="set-offline">
        <div className="settings-card-head">
          <span className="settings-card-icon"><Download size={19}/></span>
          <div><h2 id="set-offline">التنزيلات والعمل دون إنترنت</h2><p>إدارة حزمة المصحف والتلاوات الصوتية للعمل أوفلاين</p></div>
        </div>
        <div className="offline-capabilities">
          <span><CheckCircle2 size={15}/> الأذكار والتسبيح</span>
          <span><CheckCircle2 size={15}/> التفسير الميسّر</span>
          <span><CheckCircle2 size={15}/> مواقيت الصلاة والقبلة</span>
          <span><CheckCircle2 size={15}/> التقويم الهجري والمدن</span>
          <span><Globe size={15}/> مكتبة الحديث (أونلاين)</span>
        </div>
        <div className="offline-package-box">
          <div>
            <strong>حزمة المصحف الشريف (٦٠٤ صفحة)</strong>
            <small>{mushafOffline ? 'محمّلة ومتاحة للعمل دون إنترنت' : 'تعمل بالإنترنت حاليًا — يمكنك تنزيلها للعمل أوفلاين'}</small>
          </div>
          <div className="offline-package-actions">
            {mushafDownloadProgress !== null ? (
              <span className="download-progress-pill">جارٍ التحميل {toArabic(mushafDownloadProgress)}٪</span>
            ) : mushafOffline ? (
              <button type="button" className="button button-secondary" onClick={deleteMushafOffline}><Trash2 size={16}/> حذف النسخة</button>
            ) : (
              <button type="button" className="button button-primary" disabled={!online} onClick={downloadMushaf}><Download size={16}/> تحميل المصحف أوفلاين</button>
            )}
          </div>
        </div>
        <div className="offline-audio-section">
          <div className="offline-audio-head">
            <div>
              <strong>التلاوات المحمّلة ({toArabic(offlineEntries.length)})</strong>
              <small>الحجم الإجمالي: {formatBytesArabic(totalAudioBytes)}</small>
            </div>
            <div className="offline-package-actions">
              <Link to="/listen" className="button button-secondary"><Headphones size={16}/> تصفّح القرّاء</Link>
              {offlineEntries.length > 0 && (
                <button type="button" className="button button-secondary" onClick={clearOfflineAudio}><Trash2 size={16}/> حذف الكل</button>
              )}
            </div>
          </div>
          {offlineEntries.length > 0 ? (
            <ul className="offline-audio-list">
              {offlineEntries.map((item) => (
                <li key={item.key}>
                  <div><strong>{item.title}</strong><small>{item.subtitle} · {formatBytesArabic(item.size)}</small></div>
                  <button type="button" aria-label={`حذف ${item.title}`} onClick={() => removeOfflineAudioItem(item.key)}><Trash2 size={15}/></button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="offline-empty-note">لا توجد تلاوات محمّلة بعد. افتح صفحة «استمع للقرآن» لتحميل السور المفضلة.</p>
          )}
        </div>
      </section>

      {/* 6. Permissions */}
      <section className="settings-card surface settings-card-wide" aria-labelledby="set-permissions">
        <div className="settings-card-head">
          <span className="settings-card-icon"><ShieldCheck size={19}/></span>
          <div><h2 id="set-permissions">الأذونات</h2><p>تمنحك تجربة تنبيهات ومواقيت أدق</p></div>
        </div>
        <div className="permissions-list">
          <div className="permission-item">
            <div><strong>إذن الإشعارات</strong><small>الحالة: {PERMISSION_LABELS[permissions.notifications] || permissions.notifications}</small></div>
            <button type="button" className="button button-secondary" onClick={() => requestPermissionsFlow({ askLocation: false })}>
              <Bell size={16}/> طلب إذن الإشعارات
            </button>
          </div>
          <div className="permission-item">
            <div><strong>إذن الموقع الجغرافي</strong><small>الحالة: {PERMISSION_LABELS[permissions.location] || permissions.location}</small></div>
            <button type="button" className="button button-secondary" onClick={() => locate()}>
              <LocateFixed size={16}/> طلب إذن الموقع
            </button>
          </div>
        </div>
      </section>

      <div className="settings-card-wide" id="install-app">
        <InstallAppCard variant="settings" showPageLink/>
      </div>
    </div>
  </div>;
}
