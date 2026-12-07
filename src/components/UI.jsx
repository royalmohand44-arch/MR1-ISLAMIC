import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpLeft, Bookmark, BookOpen, BookText, CalendarDays, Check, ChevronLeft, CircleDot,
  Clock3, Compass, Headphones, Home, Instagram, LayoutGrid, LibraryBig, Moon, Pause, Play, Repeat2, Search, Settings, Sparkles, Sun, User, UserCheck,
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
  { to: '/qibla', label: 'اتجاه القبلة', icon: Compass },
  { to: '/tasbih', label: 'المسبحة الإلكترونية', icon: CircleDot },
  { to: '/favorites', label: 'المفضلة', icon: Bookmark },
  { to: '/memorize', label: 'مساحة الحفظ', icon: Repeat2 },
  { to: '/calendar', label: 'التقويم الهجري', icon: CalendarDays },
  { to: '/library', label: 'مكتبة الحديث', icon: LibraryBig },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
  { to: '/account', label: 'الحساب والمزامنة', icon: User },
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

function GlobalSearch() {
  const { chapters, adhkar } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const normalized = normalizeArabic(query);
  const results = useMemo(() => {
    if (!normalized) return [];
    const surahs = chapters.filter((item) => normalizeArabic(`${item.name} ${item.transliteration} ${item.id}`).includes(normalized)).slice(0, 4)
      .map((item) => ({ key: `s-${item.id}`, title: `سورة ${item.name}`, subtitle: `${toArabic(item.total_verses)} آية`, link: mushafSurahLink(item.id), icon: BookOpen }));
    const categories = adhkar.filter((item) => normalizeArabic(item.category).includes(normalized)).slice(0, 3)
      .map((item) => ({ key: `d-${item.id}`, title: item.category, subtitle: 'الأذكار والأدعية', link: `/adhkar/${item.id}`, icon: Sparkles }));
    return [...surahs, ...categories];
  }, [normalized, chapters, adhkar]);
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
      <Search size={17} aria-hidden="true"/>
      <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} onFocus={() => setFocused(true)} placeholder="ابحث عن سورة أو ذكر..." aria-label="ابحث عن سورة أو ذكر" autoComplete="off"/>
      <span className="search-shortcut" aria-hidden="true">/</span>
    </form>
    {focused && normalized && <div className="search-results">
      {results.length ? results.map(({ key, title, subtitle, link, icon: Icon }) => <button type="button" key={key} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(link)}>
        <span className="search-result-icon"><Icon size={16}/></span><span><strong>{title}</strong><small>{subtitle}</small></span><ChevronLeft size={15}/>
      </button>) : <div className="search-no-results">لا توجد نتائج مطابقة</div>}
    </div>}
  </div>;
}

export function ThemeToggle({ inReader = false }) {
  const { theme, toggleTheme } = useTheme();
  const themeAction = theme === 'dark' ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الداكن';
  return <button type="button" className={`theme-toggle ${inReader ? 'theme-toggle-reader' : ''}`} onClick={toggleTheme} aria-label={themeAction} title={themeAction}>
    {theme === 'dark' ? <Sun size={19} aria-hidden="true"/> : <Moon size={19} aria-hidden="true"/>}<span>{theme === 'dark' ? 'نهاري' : 'داكن'}</span>
  </button>;
}

function Topbar() {
  const { hijriDate, user, profile } = useApp();
  const route = useLocation();
  const label = routeLabel(route.pathname);
  const accountLabel = user
    ? `الحساب: ${profile?.displayName || user.email || 'مسجّل'}`
    : 'الحساب وتسجيل الدخول';
  return <header className="topbar">
    <div className="topbar-inner">
      <div className="topbar-identity"><Brand/><div className="topbar-context"><span>مساحتك الإيمانية</span><strong>{route.pathname === '/' ? 'طمأنينةٌ تُضيء يومك' : label}</strong></div></div>
      <div className="topbar-actions">
        <GlobalSearch/>
        <ThemeToggle/>
        <Link to="/favorites" className="header-favorite" aria-label="المفضلة" title="المفضلة"><Bookmark size={19}/></Link>
        <Link to="/settings" className="header-settings" aria-label="الإعدادات" title="الإعدادات"><Settings size={19}/></Link>
        <Link to="/account" className={`header-account ${user ? 'signed-in' : ''}`} aria-label={accountLabel} title={accountLabel}>
          {user ? <UserCheck size={19}/> : <User size={19}/>}
        </Link>
        <div className="topbar-date"><CalendarDays size={17}/><span>{hijriDate}</span></div>
      </div>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="footer">
    <div className="footer-top">
      <div className="footer-intro"><Brand/><p>رفيقُك اليوميُّ للقرآن والذكر والصلاة.</p></div>
      <div className="footer-explore"><strong>أقسام سريعة</strong><Link to="/quran">القرآن الكريم</Link><Link to="/adhkar">الأذكار والأدعية</Link><Link to="/prayer">مواقيت الصلاة</Link><Link to="/install">تطبيق الجوال</Link><Link to="/settings">الإعدادات</Link></div>
      <a className="footer-social" href="https://www.instagram.com/iammuhannd/" target="_blank" rel="noopener noreferrer" aria-label="حسابنا على إنستغرام (يفتح في نافذة جديدة)" title="حسابنا على إنستغرام">
        <Instagram size={22} aria-hidden="true"/>
      </a>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} <b dir="ltr">MR1 ISLAMIC</b></span></div>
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
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const moreButton = useRef(null);
  useEffect(() => { setOpen(false); }, [route.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event) => { if (!container.current?.contains(event.target)) setOpen(false); };
    const handleKey = (event) => { if (event.key === 'Escape') { setOpen(false); moreButton.current?.focus(); } };
    document.addEventListener('pointerdown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => { document.removeEventListener('pointerdown', handlePointer); window.removeEventListener('keydown', handleKey); };
  }, [open]);
  const isMoreActive = open || toolLinks.some((item) => route.pathname.startsWith(item.to));
  const isCurrentLink = (to) => to === '/' ? route.pathname === '/' : route.pathname.startsWith(to) || (to === '/mushaf' && route.pathname.startsWith('/quran'));
  const activeIndex = isMoreActive ? bottomLinks.length : bottomLinks.findIndex(({ to }) => isCurrentLink(to));
  const indicatorShift = `translateX(calc(${-100 * Math.max(activeIndex, 0)}% - ${2 * Math.max(activeIndex, 0)}px))`;
  return <div className="bottom-nav-wrap" ref={container}>
    <nav className="bottom-nav" aria-label="التنقل السفلي">
      <span className="bottom-nav-indicator" aria-hidden="true" style={{ transform: indicatorShift, opacity: activeIndex < 0 ? 0 : 1 }}/>
      {bottomLinks.map(({ to, label, icon: Icon }) => {
        const isCurrent = isCurrentLink(to);
        return <Link key={to} to={to} aria-current={isCurrent ? (route.pathname === to ? 'page' : 'location') : undefined} className={`bottom-link ${isCurrent && !open ? 'active' : ''}`}><Icon size={21} strokeWidth={1.8}/><span>{label}</span></Link>;
      })}
      <button ref={moreButton} type="button" className={`bottom-link bottom-more-toggle ${isMoreActive ? 'active' : ''}`} aria-expanded={open} aria-controls={open ? 'bottom-more-menu' : undefined} onClick={() => setOpen((value) => !value)}><LayoutGrid size={20}/><span>المزيد</span></button>
    </nav>
    {open && <div className="bottom-more" id="bottom-more-menu"><span>اكتشف المزيد</span>{toolLinks.map(({ to, label, icon: Icon }) => <Link to={to} key={to} aria-current={route.pathname === to ? 'page' : undefined} onClick={() => setOpen(false)}><Icon size={19}/>{label}<ChevronLeft size={16}/></Link>)}<Link to="/quran" aria-current={route.pathname === '/quran' ? 'page' : undefined} onClick={() => setOpen(false)}><BookText size={19}/>فهرس السور<ChevronLeft size={16}/></Link></div>}
  </div>;
}

function MiniPlayer() {
  const { track, chapters, audioPlaying, toggleAudio, audioTime, audioDuration, seekAudio, audioError } = useApp();
  const page = useLocation();
  if (!track || page.pathname === '/listen' || (page.pathname === '/memorize' && track.kind === 'ayah')) return null;
  const surah = chapters.find((item) => item.id === track.surah);
  const destination = track.kind === 'ayah' ? '/memorize' : track.kind === 'ayah-single' ? `/quran/${track.surah}?ayah=${track.ayah}` : '/listen';
  return <div className="mini-player" aria-label="مشغل التلاوة">
    <button className="mini-play" onClick={toggleAudio} aria-label={audioPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>{audioPlaying ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button>
    <Link to={destination} className="mini-info"><strong>سورة {surah?.name}{(track.kind === 'ayah' || track.kind === 'ayah-single') ? ` · الآية ${toArabic(track.ayah)}` : ''}</strong><span>{audioError || track.reciter}</span></Link>
    <span className="mini-time" dir="ltr">{formatAudioTime(audioTime)}</span>
    <input className="audio-range mini-range" aria-label="موضع التلاوة" type="range" min="0" max={Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : 0} value={Math.min(audioTime, Number.isFinite(audioDuration) ? audioDuration : 0)} onChange={(event) => seekAudio(event.target.value)} dir="ltr"/>
    <span className="mini-time" dir="ltr">{formatAudioTime(audioDuration)}</span>
    <Link className="mini-open" to={destination} aria-label="فتح مشغل التلاوة"><ArrowUpLeft size={17}/></Link>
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
        {!immersive && <><ActiveAlertBanner/><PermissionLaunchBanner/></>}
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
  calendar: '05', listen: '06', qibla: '07', tasbih: '08', library: '09', favorites: '10', settings: '11', account: '12', install: '13',
};

export function PageHeading({ eyebrow, title, description, icon: Icon, children }) {
  const route = useLocation();
  const section = route.pathname.split('/')[1];
  return <div className={`page-heading page-heading-${section}`}>
    <div className="page-heading-copy"><span className="page-eyebrow">{Icon && <Icon size={15}/>} {eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
    <div className="page-heading-visual" aria-hidden="true"><span className="page-visual-number">{sectionNumbers[section]}</span><span className="page-visual-icon">{Icon && <Icon size={34} strokeWidth={1.5}/>}</span><span className="page-visual-star">✳</span></div>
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
