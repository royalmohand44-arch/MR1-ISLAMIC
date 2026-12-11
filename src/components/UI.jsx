import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowUpLeft, Bookmark, BookOpen, BookText, CalendarDays, Check, ChevronLeft, CircleDot,
  Clock3, Compass, Headphones, HeartHandshake, Home, Instagram, LayoutGrid, LibraryBig, Moon, Pause, Play,
  RefreshCw, Repeat2, RotateCcw, RotateCw, Search, Settings, Sparkles, StickyNote, Sun, User, X,
} from 'lucide-react';
import { useApp } from '../store';
import { useTheme } from '../theme';
import { formatAudioTime, normalizeArabic, toArabic } from '../lib';
import { mushafSurahLink } from '../mushaf';
import { ActiveAlertBanner, PermissionLaunchBanner } from './PermissionBanner';

const mainLinks = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/quran', label: 'القرآن الكريم', icon: BookOpen },
  { to: '/mushaf', label: 'المصحف الشريف', icon: BookText },
  { to: '/listen', label: 'استمع للقرآن', icon: Headphones },
  { to: '/adhkar', label: 'الأذكار والأدعية', icon: Sparkles },
  { to: '/prayer', label: 'مواقيت الصلاة', icon: Clock3 },
];
const toolLinks = [
  { to: '/sections', label: 'الأقسام', icon: LayoutGrid },
  { to: '/khatmah', label: 'الختمة والورد', icon: BookOpen },
  { to: '/tracker', label: 'متتبع العبادات', icon: CalendarDays },
  { to: '/qibla', label: 'اتجاه القبلة', icon: Compass },
  { to: '/tasbih', label: 'المسبحة الإلكترونية', icon: CircleDot },
  { to: '/favorites', label: 'المفضلة', icon: Bookmark },
  { to: '/memorize', label: 'مساحة الحفظ', icon: Repeat2 },
  { to: '/calendar', label: 'التقويم الهجري', icon: CalendarDays },
  { to: '/library', label: 'مكتبة الحديث', icon: LibraryBig },
  { to: '/asma', label: 'أسماء الله الحسنى', icon: Sparkles },
  { to: '/duas', label: 'الأدعية والرقية', icon: HeartHandshake },
  { to: '/zakat', label: 'حاسبة الزكاة', icon: LayoutGrid },
  { to: '/mosques', label: 'أقرب المساجد', icon: Compass },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
  { to: '/account', label: 'الحساب والمزامنة', icon: User },
];

const SEARCH_DESTINATIONS = [
  { to: '/mushaf', title: 'المصحف الشريف', keywords: 'المصحف القراءة الصفحات السور', icon: BookText },
  { to: '/khatmah', title: 'الختمة والورد اليومي', keywords: 'ختمة ورد يومي خطة القرآن', icon: BookOpen },
  { to: '/tracker', title: 'متتبع الصلوات والعبادات', keywords: 'تتبع صلاة جماعة التزام نوافل', icon: CalendarDays },
  { to: '/memorize', title: 'مساحة الحفظ والتكرار', keywords: 'حفظ تكرار مراجعة تسميع', icon: Repeat2 },
  { to: '/prayer', title: 'مواقيت الصلاة والأذان', keywords: 'صلاة مواقيت أذان فجر ظهر عصر مغرب عشاء', icon: Clock3 },
  { to: '/qibla', title: 'اتجاه القبلة', keywords: 'قبلة بوصلة الكعبة', icon: Compass },
  { to: '/tasbih', title: 'المسبحة الإلكترونية', keywords: 'تسبيح سبحة استغفار ذكر', icon: CircleDot },
  { to: '/listen', title: 'استمع للقرآن', keywords: 'استماع تلاوة قارئ مشاري الحصري المنشاوي', icon: Headphones },
  { to: '/duas', title: 'الأدعية والرقية الشرعية', keywords: 'دعاء ادعية رقية شفاء تحصين', icon: HeartHandshake },
  { to: '/asma', title: 'أسماء الله الحسنى', keywords: 'اسماء الله الحسنى 99', icon: Sparkles },
  { to: '/library', title: 'مكتبة الحديث والأربعين النووية', keywords: 'حديث صحيح رياض الصالحين الأربعون النووية', icon: LibraryBig },
  { to: '/zakat', title: 'حاسبة الزكاة', keywords: 'زكاة مال ذهب نصاب', icon: LayoutGrid },
  { to: '/mosques', title: 'أقرب المساجد', keywords: 'مسجد مساجد قريب خريطة', icon: Compass },
  { to: '/calendar', title: 'التقويم الهجري', keywords: 'هجري تقويم رمضان شعبان مناسبات', icon: CalendarDays },
  { to: '/settings', title: 'الإعدادات والتنزيلات', keywords: 'اعدادات اوفلاين نسخ احتياطي اشعارات', icon: Settings },
  { to: '/account', title: 'الحساب والمزامنة', keywords: 'حساب مزامنة دخول', icon: User },
];

const routeLabel = (path) => {
  if (path === '/install') return 'تثبيت التطبيق';
  return [...mainLinks, ...toolLinks]
    .find((item) => item.to === '/' ? path === '/' : path === item.to || path.startsWith(`${item.to}/`))?.label || 'الرئيسية';
};

export function Brand({ compact = false }) {
  return <Link to="/" className={`brand ${compact ? 'brand-compact' : ''}`} aria-label="MR1 ISLAMIC — الرئيسية">
    <span className="brand-symbol" aria-hidden="true"><img src="/images/mr1-mark.webp" alt="" width="986" height="424"/></span>
    {!compact && <span className="brand-copy"><strong>ISLAMIC</strong><small>نُورٌ لِكُلِّ يَوْم</small></span>}
  </Link>;
}

let cachedExtraSearchData = null;
let extraSearchPromise = null;

function loadExtraSearchData() {
  if (cachedExtraSearchData) return Promise.resolve(cachedExtraSearchData);
  if (extraSearchPromise) return extraSearchPromise;
  const base = import.meta.env.BASE_URL || '/';
  extraSearchPromise = Promise.all([
    fetch(`${base}data/asma-ul-husna.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    fetch(`${base}data/duas-ruqyah.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]).then(([asma, duas]) => {
    const duaItems = duas ? [
      ...(duas.quranicDuas || []),
      ...(duas.propheticDuas || []),
      ...(duas.ruqyah || []),
    ] : [];
    cachedExtraSearchData = {
      asma: Array.isArray(asma) ? asma : [],
      duas: duaItems,
    };
    return cachedExtraSearchData;
  });
  return extraSearchPromise;
}

export function GlobalSearch() {
  const { chapters, adhkar, quran, ensureQuran, ayahNotes } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [extraData, setExtraData] = useState(() => cachedExtraSearchData || { asma: [], duas: [] });
  const inputRef = useRef(null);
  const normalized = normalizeArabic(query);

  useEffect(() => {
    if (!focused || !normalized) return;
    if (!cachedExtraSearchData) {
      loadExtraSearchData().then((d) => setExtraData(d)).catch(() => {});
    }
    if (normalized.length >= 3 && !quran) {
      ensureQuran().catch(() => {});
    }
  }, [focused, normalized, quran, ensureQuran]);

  const results = useMemo(() => {
    if (!normalized) return [];
    const items = [];

    // 1. Surahs (max 3)
    const surahs = chapters
      .filter((item) => normalizeArabic(`${item.name} ${item.transliteration} ${item.id}`).includes(normalized))
      .slice(0, 3)
      .map((item) => ({
        key: `s-${item.id}`,
        title: `سورة ${item.name}`,
        subtitle: `سورة · ${toArabic(item.total_verses)} آية`,
        link: mushafSurahLink(item.id),
        icon: BookOpen,
      }));
    items.push(...surahs);

    // 2. Personal ayah notes (max 2)
    const notesEntries = Object.entries(ayahNotes || {});
    for (const [k, noteObj] of notesEntries) {
      if (items.length >= 10) break;
      const text = typeof noteObj === 'string' ? noteObj : noteObj?.text || '';
      if (normalizeArabic(text).includes(normalized)) {
        const [sId, aId] = k.split(':').map(Number);
        const ch = chapters.find((c) => c.id === sId);
        if (ch) {
          items.push({
            key: `n-${k}`,
            title: `ملاحظة على سورة ${ch.name} · آية ${toArabic(aId)}`,
            subtitle: text.slice(0, 56),
            link: `/quran/${sId}?ayah=${aId}`,
            icon: StickyNote,
          });
        }
      }
    }

    // 3. Adhkar categories & dhikr texts (max 2)
    const categories = adhkar
      .filter((item) => normalizeArabic(item.category).includes(normalized))
      .slice(0, 2)
      .map((item) => ({
        key: `dc-${item.id}`,
        title: item.category,
        subtitle: 'قسم أذكار',
        link: `/adhkar/${item.id}`,
        icon: Sparkles,
      }));
    items.push(...categories);

    if (normalized.length >= 3 && categories.length < 2) {
      let dhikrCount = 0;
      for (const cat of adhkar) {
        for (const entry of cat.array || []) {
          if (normalizeArabic(entry.text || '').includes(normalized)) {
            items.push({
              key: `di-${cat.id}-${entry.id}`,
              title: cat.category,
              subtitle: (entry.text || '').slice(0, 56),
              link: `/adhkar/${cat.id}?item=${entry.id}`,
              icon: Sparkles,
            });
            dhikrCount += 1;
            if (dhikrCount >= 2) break;
          }
        }
        if (dhikrCount >= 2) break;
      }
    }

    // 4. Duas & Asma al-Husna (max 2)
    if (extraData.asma.length) {
      const asmaMatches = extraData.asma
        .filter((a) => normalizeArabic(`${a.name} ${a.meaning}`).includes(normalized))
        .slice(0, 2)
        .map((a) => ({
          key: `asma-${a.id}`,
          title: `اسم الله: ${a.name}`,
          subtitle: a.meaning?.slice(0, 56) || 'أسماء الله الحسنى',
          link: '/asma',
          icon: Sparkles,
        }));
      items.push(...asmaMatches);
    }

    if (extraData.duas.length) {
      const duaMatches = extraData.duas
        .filter((d) => normalizeArabic(`${d.title} ${d.text}`).includes(normalized))
        .slice(0, 2)
        .map((d) => ({
          key: `dua-${d.id}`,
          title: d.title,
          subtitle: 'الأدعية والرقية الشرعية',
          link: '/duas',
          icon: HeartHandshake,
        }));
      items.push(...duaMatches);
    }

    // 5. Quran verse text search (when >= 3 chars & loaded, max 2)
    if (quran && normalized.length >= 3) {
      let verseMatches = 0;
      for (const ch of chapters) {
        for (const v of quran[String(ch.id)] || []) {
          if (normalizeArabic(v.text).includes(normalized)) {
            items.push({
              key: `v-${ch.id}-${v.verse}`,
              title: `سورة ${ch.name} · الآية ${toArabic(v.verse)}`,
              subtitle: v.text.slice(0, 58),
              link: `/quran/${ch.id}?ayah=${v.verse}`,
              icon: BookText,
            });
            verseMatches += 1;
            if (verseMatches >= 2) break;
          }
        }
        if (verseMatches >= 2) break;
      }
    }

    // 6. Quick destinations (max 2)
    const destMatches = SEARCH_DESTINATIONS
      .filter((d) => normalizeArabic(`${d.title} ${d.keywords}`).includes(normalized))
      .slice(0, 2)
      .map((d) => ({
        key: `dest-${d.to}`,
        title: d.title,
        subtitle: 'قسم من التطبيق',
        link: d.to,
        icon: d.icon,
      }));
    items.push(...destMatches);

    return items.slice(0, 9);
  }, [normalized, chapters, adhkar, quran, extraData, ayahNotes]);

  const choose = (link) => { setQuery(''); setFocused(false); navigate(link); inputRef.current?.blur(); };
  useEffect(() => {
    const handler = (event) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { event.preventDefault(); inputRef.current?.focus(); }
      if (event.key === 'Escape') { setFocused(false); inputRef.current?.blur(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return <div className="global-search-wrap" onBlur={(event) => {
    const wrapper = event.currentTarget;
    window.setTimeout(() => { if (!wrapper.contains(document.activeElement)) setFocused(false); }, 150);
  }}>
    <form className="global-search" onSubmit={(event) => { event.preventDefault(); if (results[0]) choose(results[0].link); }} role="search">
      <Search size={16} aria-hidden="true"/>
      <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} onFocus={() => setFocused(true)} placeholder="ابحث في القرآن والأذكار والأقسام..." aria-label="ابحث في القرآن والأذكار والأقسام" autoComplete="off"/>
      <span className="search-shortcut" aria-hidden="true">/</span>
    </form>
    {focused && normalized && <div className="search-results" role="region" aria-label="نتائج البحث السريع">
      {results.length ? results.map(({ key, title, subtitle, link, icon: Icon }) => <button type="button" key={key} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(link)}>
        <span className="search-result-icon"><Icon size={15}/></span><span><strong>{title}</strong><small>{subtitle}</small></span><ChevronLeft size={14}/>
      </button>) : <div className="search-no-results">لا توجد نتائج مطابقة</div>}
    </div>}
  </div>;
}

export function ThemeToggle({ inReader = false }) {
  const { theme, toggleTheme } = useTheme();
  const themeAction = theme === 'dark' ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الداكن';
  return <button type="button" className={`theme-toggle ${inReader ? 'theme-toggle-reader' : ''}`} onClick={toggleTheme} aria-label={themeAction} title={themeAction}>
    {theme === 'dark' ? <Sun size={17} aria-hidden="true"/> : <Moon size={17} aria-hidden="true"/>}<span>{theme === 'dark' ? 'نهاري' : 'داكن'}</span>
  </button>;
}

export function ConfirmDialog({
  open,
  title = 'تأكيد الإجراء',
  description = '',
  confirmLabel = 'نعم، تنفيذ',
  cancelLabel = 'إلغاء',
  danger = true,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="confirm-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onCancel?.(); }}>
      <div className="confirm-dialog surface" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-desc">
        <div className={`confirm-dialog-icon ${danger ? 'is-danger' : ''}`}>
          <AlertTriangle size={22} aria-hidden="true"/>
        </div>
        <h3 id="confirm-dialog-title">{title}</h3>
        {description && <p id="confirm-dialog-desc">{description}</p>}
        <div className="confirm-dialog-actions">
          <button type="button" ref={cancelRef} className="button button-secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`button ${danger ? 'button-danger' : 'button-primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function SwUpdateBanner() {
  const { swUpdateAvailable, applyAppUpdate } = useApp();
  const [dismissed, setDismissed] = useState(false);
  if (!swUpdateAvailable || dismissed) return null;
  return (
    <div className="sw-update-banner surface" role="status" aria-live="polite">
      <div className="sw-update-copy">
        <RefreshCw size={17} aria-hidden="true"/>
        <span>يتوفر تحديث جديد للتطبيق مع تحسينات الأداء والعمل دون إنترنت.</span>
      </div>
      <div className="sw-update-actions">
        <button type="button" className="button button-primary button-compact" onClick={applyAppUpdate}>
          تحديث الآن
        </button>
        <button type="button" className="icon-button" aria-label="تجاهل إشعار التحديث" onClick={() => setDismissed(true)}>
          <X size={16}/>
        </button>
      </div>
    </div>
  );
}

function Topbar() {
  const { favorites } = useApp();
  return <header className="topbar">
    <div className="topbar-inner">
      <div className="topbar-identity">
        <Brand compact/>
        <div className="topbar-context">
          <span>MR1 ISLAMIC</span>
          <strong>مساحتك الإيمانية</strong>
        </div>
      </div>
      <div className="topbar-actions">
        <GlobalSearch/>
        <Link to="/favorites" className="header-favorite" aria-label={`المفضلة (${toArabic(favorites.length)})`} title="المفضلة">
          <Bookmark size={17} aria-hidden="true"/>
        </Link>
        <ThemeToggle/>
      </div>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="footer footer-compact">
    <div className="footer-compact-row">
      <Brand compact/>
      <div className="footer-compact-links">
        <Link to="/quran">القرآن</Link>
        <Link to="/adhkar">الأذكار</Link>
        <Link to="/prayer">الصلاة</Link>
        <Link to="/sections">الأقسام</Link>
        <Link to="/settings">الإعدادات</Link>
        <Link to="/install">تطبيق الجوال</Link>
      </div>
      <div className="footer-compact-meta">
        <span>© {new Date().getFullYear()} <b dir="ltr">MR1 ISLAMIC</b></span>
        <a className="footer-social" href="https://www.instagram.com/iammuhannd/" target="_blank" rel="noopener noreferrer" aria-label="حسابنا على إنستغرام (يفتح في نافذة جديدة)" title="حسابنا على إنستغرام">
          <Instagram size={16} aria-hidden="true"/>
        </a>
      </div>
    </div>
  </footer>;
}

const bottomLinks = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/mushaf', label: 'المصحف', icon: BookOpen },
  { to: '/adhkar', label: 'الأذكار', icon: Sparkles },
  { to: '/listen', label: 'الاستماع', icon: Headphones },
  { to: '/prayer', label: 'الصلاة', icon: Clock3 },
];

function BottomNav() {
  const route = useLocation();
  const isSectionsActive = route.pathname === '/sections'
    || toolLinks.some((item) => item.to !== '/sections' && route.pathname.startsWith(item.to))
    || route.pathname === '/install';
  const isCurrentLink = (to) => to === '/' ? route.pathname === '/' : route.pathname.startsWith(to) || (to === '/mushaf' && route.pathname.startsWith('/quran'));
  const activeIndex = isSectionsActive ? bottomLinks.length : bottomLinks.findIndex(({ to }) => isCurrentLink(to));
  const indicatorShift = `translateX(calc(${-100 * Math.max(activeIndex, 0)}% - ${2 * Math.max(activeIndex, 0)}px))`;
  return <div className="bottom-nav-wrap">
    <nav className="bottom-nav" aria-label="التنقل السفلي">
      <span className="bottom-nav-indicator" aria-hidden="true" style={{ transform: indicatorShift, opacity: activeIndex < 0 ? 0 : 1 }}/>
      {bottomLinks.map(({ to, label, icon: Icon }) => {
        const isCurrent = isCurrentLink(to);
        return <Link key={to} to={to} aria-current={isCurrent ? (route.pathname === to ? 'page' : 'location') : undefined} className={`bottom-link ${isCurrent && !isSectionsActive ? 'active' : ''}`}><Icon size={20} strokeWidth={1.8}/><span>{label}</span></Link>;
      })}
      <Link to="/sections" aria-current={route.pathname === '/sections' ? 'page' : undefined} className={`bottom-link bottom-sections-link ${isSectionsActive ? 'active' : ''}`}>
        <LayoutGrid size={19}/><span>الأقسام</span>
      </Link>
    </nav>
  </div>;
}

function MiniPlayer() {
  const {
    track, chapters, audioPlaying, toggleAudio, audioTime, audioDuration,
    seekAudio, seekAudioBy, audioSpeed, sleepTimerMode, sleepRemainingSec, audioError, retryAudio, stopAudio,
  } = useApp();
  const page = useLocation();
  if (!track || page.pathname === '/listen' || (page.pathname === '/memorize' && track.kind === 'ayah')) return null;
  const surah = chapters.find((item) => item.id === track.surah);
  const destination = track.kind === 'ayah' ? '/memorize' : track.kind === 'ayah-single' ? `/quran/${track.surah}?ayah=${track.ayah}` : '/listen';
  return <div className="mini-player" aria-label="مشغل التلاوة">
    <button type="button" className="mini-play" onClick={toggleAudio} aria-label={audioPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>
      {audioPlaying ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}
    </button>
    <div className="mini-seek-group">
      <button type="button" className="mini-step-btn" onClick={() => seekAudioBy(-15)} aria-label="رجوع ١٥ ثانية" title="-١٥ ث"><RotateCcw size={13}/></button>
      <button type="button" className="mini-step-btn" onClick={() => seekAudioBy(15)} aria-label="تقديم ١٥ ثانية" title="+١٥ ث"><RotateCw size={13}/></button>
    </div>
    <Link to={destination} className="mini-info">
      <strong>
        سورة {surah?.name}{(track.kind === 'ayah' || track.kind === 'ayah-single') ? ` · الآية ${toArabic(track.ayah)}` : ''}
        {audioSpeed && audioSpeed !== 1 ? <em className="mini-badge" dir="ltr"> {audioSpeed}×</em> : null}
        {sleepTimerMode && sleepTimerMode !== 'off' ? <em className="mini-badge"> ⏲ {sleepTimerMode === 'minutes' && sleepRemainingSec > 0 ? formatAudioTime(sleepRemainingSec) : 'سورة'}</em> : null}
      </strong>
      <span>{audioError || track.reciter}</span>
    </Link>
    {audioError ? (
      <button type="button" className="button button-secondary button-compact" onClick={retryAudio}>
        <RefreshCw size={13}/> إعادة
      </button>
    ) : (
      <>
        <span className="mini-time" dir="ltr">{formatAudioTime(audioTime)}</span>
        <input className="audio-range mini-range" aria-label="موضع التلاوة" type="range" min="0" max={Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : 0} value={Math.min(audioTime, Number.isFinite(audioDuration) ? audioDuration : 0)} onChange={(event) => seekAudio(event.target.value)} dir="ltr"/>
        <span className="mini-time" dir="ltr">{formatAudioTime(audioDuration)}</span>
      </>
    )}
    <Link className="mini-open" to={destination} aria-label="فتح مشغل التلاوة"><ArrowUpLeft size={17}/></Link>
    <button type="button" className="mini-close" onClick={stopAudio} aria-label="إغلاق المشغل" title="إغلاق"><X size={15}/></button>
  </div>;
}

export function Layout() {
  const route = useLocation();
  const { track } = useApp();
  const immersive = route.pathname === '/mushaf' || route.pathname.startsWith('/mushaf/');
  const showMiniPlayer = track && route.pathname !== '/listen' && !(route.pathname === '/memorize' && track.kind === 'ayah');
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = route.pathname === '/' ? 'MR1 Islamic | مساحتك الإيمانية' : `${routeLabel(route.pathname)} | MR1 Islamic`;
  }, [route.pathname]);
  return <div className={`app-shell ${showMiniPlayer ? 'has-mini-player' : ''} ${immersive ? 'immersive-layout' : ''}`}>
    <button className="skip-link" onClick={() => document.getElementById('main-content')?.focus()}>تخطَّ إلى المحتوى</button>
    <div className="app-main">
      {!immersive && <Topbar/>}
      <main id="main-content" className="page-content" tabIndex={-1}>
        {!immersive && <><SwUpdateBanner/><ActiveAlertBanner/><PermissionLaunchBanner/></>}
        <Suspense fallback={<div className="loading-panel">جارٍ تجهيز الصفحة...</div>}><Outlet/></Suspense>
      </main>
      {!immersive && <Footer/>}
    </div>
    {!immersive && <><MiniPlayer/><BottomNav/></>}
  </div>;
}

export function SectionHeading({ eyebrow, title, subtitle, to, action = 'عرض الكل', children }) {
  return <div className="section-heading">
    <div>{eyebrow && <span className="section-eyebrow">{eyebrow}</span>}<h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
    {to && <Link className="section-link" to={to}>{action}<ChevronLeft size={16}/></Link>}
    {children}
  </div>;
}

const sectionNumbers = {
  quran: '01', mushaf: '01', memorize: '02', adhkar: '03', prayer: '04',
  calendar: '05', listen: '06', qibla: '07', tasbih: '08', library: '09', favorites: '10', settings: '11', account: '12', install: '13', sections: '14',
  khatmah: '15', tracker: '16', asma: '17', duas: '18', zakat: '19', mosques: '20',
};

export function PageHeading({ eyebrow, title, description, icon: Icon, children }) {
  const route = useLocation();
  const section = route.pathname.split('/')[1];
  return <div className={`page-heading page-heading-${section}`}>
    <div className="page-heading-copy"><span className="page-eyebrow">{Icon && <Icon size={13}/>} {eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
    <div className="page-heading-visual" aria-hidden="true"><span className="page-visual-number">{sectionNumbers[section]}</span><span className="page-visual-icon">{Icon && <Icon size={22} strokeWidth={1.6}/>}</span></div>
    {children && <div className="page-heading-actions">{children}</div>}
  </div>;
}

export function EmptyState({ icon: Icon = Search, title, description, children }) {
  return <div className="empty-state"><span><Icon size={25}/></span><h3>{title}</h3><p>{description}</p>{children}</div>;
}

export function FavoriteButton({ favorite, className = '' }) {
  const { isFavorite, toggleFavorite, notify } = useApp();
  const saved = isFavorite(favorite.key);
  return <button type="button" className={`favorite-button ${saved ? 'is-saved' : ''} ${className}`} aria-label={saved ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'} title={saved ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'} onClick={(event) => {
    event.stopPropagation(); event.preventDefault(); toggleFavorite(favorite); notify(saved ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة إلى المفضلة');
  }}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'}/></button>;
}

export function StatusDot({ children }) {
  return <span className="status-dot"><i/>{children}</span>;
}

export function SuccessIcon() { return <Check size={16}/>; }
