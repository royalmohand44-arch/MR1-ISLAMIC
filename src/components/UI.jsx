import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpLeft, Bookmark, BookOpen, BookText, CalendarDays, Check, ChevronLeft, CircleDot,
  Clock3, Compass, Headphones, Heart, Home, Menu, MoreHorizontal, Pause, Play, Search, Sparkles, X,
} from 'lucide-react';
import { useApp } from '../store';
import { formatAudioTime, formatGregorian, formatHijri, normalizeArabic, toArabic } from '../lib';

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
];

export function Brand({ compact = false }) {
  return <Link to="/" className={`brand ${compact ? 'brand-compact' : ''}`} aria-label="MR1 الرئيسية">
    <span className="brand-symbol" aria-hidden="true">
      <svg viewBox="0 0 46 46" fill="none">
        <path d="M23 2.7 28.7 8.9 37 9l.1 8.3 6.2 5.7-6.2 5.7L37 37l-8.3.1L23 43.3l-5.7-6.2L9 37l-.1-8.3L2.7 23l6.2-5.7L9 9l8.3-.1L23 2.7Z" stroke="currentColor" strokeWidth="1.2"/>
        <path d="M26.3 12.7a11 11 0 1 0 7.1 19.1A10.1 10.1 0 0 1 26.3 12.7Z" fill="currentColor"/>
        <path d="m30.6 11 .65 2.15 2.2.66-2.2.65-.65 2.16-.65-2.16-2.2-.65 2.2-.66.65-2.15Z" fill="currentColor"/>
      </svg>
    </span>
    {!compact && <span className="brand-copy"><strong>MR1 <span>ISLAMIC</span></strong><small>مَسَاحَتُكَ الإِيمَانِيَّة</small></span>}
  </Link>;
}

function Sidebar({ open, onClose }) {
  const renderLinks = (items) => items.map(({ to, label, icon: Icon, end }) =>
    <NavLink key={to} to={to} end={end} onClick={onClose} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
      <Icon size={18} strokeWidth={1.7}/><span>{label}</span><span className="active-dot" />
    </NavLink>,
  );
  return <>
    {open && <button className="sidebar-backdrop" onClick={onClose} aria-label="إغلاق القائمة"/>}
    <aside id="site-sidebar" className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><Brand/><button className="icon-button sidebar-close" onClick={onClose} aria-label="إغلاق القائمة"><X size={20}/></button></div>
      <div className="sidebar-rule"/>
      <nav aria-label="التنقل الرئيسي">
        <p className="side-caption">القائمة الرئيسية</p>
        <div className="side-links">{renderLinks(mainLinks)}</div>
        <p className="side-caption side-caption-tools">مساحتك الخاصة</p>
        <div className="side-links">{renderLinks(toolLinks)}</div>
      </nav>
      <div className="sidebar-bottom">
        <div className="side-card">
          <span className="side-card-spark"><Sparkles size={16}/></span>
          <p>وَاذْكُر رَّبَّكَ كَثِيرًا</p>
          <span>ففي ذكره طمأنينة القلوب</span>
        </div>
        <div className="sidebar-foot"><span>صُنع بكل <Heart size={12} fill="currentColor"/> للخير</span><span>MR1 ©</span></div>
      </div>
    </aside>
  </>;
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
      .map((item) => ({ key: `s-${item.id}`, title: `سورة ${item.name}`, subtitle: `${toArabic(item.total_verses)} آية`, link: `/quran/${item.id}`, icon: BookOpen }));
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
  return <div className="global-search-wrap">
    <form className="global-search" onSubmit={(event) => { event.preventDefault(); if (results[0]) choose(results[0].link); }} role="search">
      <Search size={17} aria-hidden="true"/>
      <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 150)} placeholder="ابحث عن سورة أو ذكر..." aria-label="ابحث عن سورة أو ذكر" autoComplete="off"/>
      <span className="search-shortcut" aria-hidden="true">/</span>
    </form>
    {focused && normalized && <div className="search-results" role="listbox">
      {results.length ? results.map(({ key, title, subtitle, link, icon: Icon }) => <button type="button" key={key} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(link)}>
        <span className="search-result-icon"><Icon size={16}/></span><span><strong>{title}</strong><small>{subtitle}</small></span><ChevronLeft size={15}/>
      </button>) : <div className="search-no-results">لا توجد نتائج مطابقة</div>}
    </div>}
  </div>;
}

function Topbar({ onMenu, menuOpen }) {
  const { hijriDate } = useApp();
  const route = useLocation();
  const label = [...mainLinks, ...toolLinks].find((item) => item.to === '/' ? route.pathname === '/' : route.pathname.startsWith(item.to))?.label || 'الرئيسية';
  return <header className="topbar">
    <div className="topbar-title">
      <button type="button" className="mobile-menu icon-button" onClick={onMenu} aria-label="فتح القائمة" aria-controls="site-sidebar" aria-expanded={menuOpen}><Menu size={22}/></button>
      <div className="mobile-brand"><Brand compact/></div>
      <span className="topbar-root">الرئيسية</span><ChevronLeft size={14} className="breadcrumb-arrow"/><strong>{route.pathname === '/' ? 'نظرة عامة' : label}</strong>
    </div>
    <div className="topbar-actions">
      <GlobalSearch/>
      <Link to="/favorites" className="header-favorite" aria-label="المفضلة"><Bookmark size={18}/></Link>
      <div className="topbar-date" title="التاريخ الهجري تقريبي وقد يختلف حسب الرؤية"><CalendarDays size={18}/><span>{hijriDate}</span></div>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="footer">
    <span>© {new Date().getFullYear()} <b dir="ltr">MR1 ISLAMIC</b> <span className="footer-dot">✦</span> صُنع ليكون الخير أقرب إليك</span>
    <div className="footer-legal">النص القرآني © 2007–2021 <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil Project</a> · <a href="https://tanzil.net/docs/text_license" target="_blank" rel="noreferrer">CC BY 3.0</a> · <a href="https://github.com/risan/quran-json" target="_blank" rel="noreferrer">Quran JSON</a> · <a href="/licenses/Quran-JSON-CC-BY-SA-4.0.txt" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></div>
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
  useEffect(() => { setOpen(false); }, [route.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event) => { if (!container.current?.contains(event.target)) setOpen(false); };
    const handleKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => { document.removeEventListener('pointerdown', handlePointer); window.removeEventListener('keydown', handleKey); };
  }, [open]);
  return <div className="bottom-nav-wrap" ref={container}>
    {open && <div className="bottom-more" id="bottom-more-menu"><span>اكتشف المزيد</span>{toolLinks.map(({ to, label, icon: Icon }) => <Link to={to} key={to} onClick={() => setOpen(false)}><Icon size={18}/>{label}<ChevronLeft size={15}/></Link>)}<Link to="/quran" onClick={() => setOpen(false)}><BookText size={18}/>فهرس السور<ChevronLeft size={15}/></Link></div>}
    <nav className="bottom-nav" aria-label="التنقل السفلي">
      {bottomLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottom-link ${(isActive || (to === '/mushaf' && route.pathname.startsWith('/quran'))) ? 'active' : ''}`}><Icon size={19} strokeWidth={1.8}/><span>{label}</span></NavLink>)}
      <button type="button" className={`bottom-link bottom-more-toggle ${open || toolLinks.some((item) => route.pathname.startsWith(item.to)) ? 'active' : ''}`} aria-expanded={open} aria-controls="bottom-more-menu" onClick={() => setOpen((value) => !value)}><MoreHorizontal size={20}/><span>المزيد</span></button>
    </nav>
  </div>;
}

function MiniPlayer() {
  const { track, chapters, audioPlaying, toggleAudio, audioTime, audioDuration, seekAudio, audioError } = useApp();
  const page = useLocation();
  if (!track || page.pathname === '/listen') return null;
  const surah = chapters.find((item) => item.id === track.surah);
  return <div className="mini-player" aria-label="مشغل التلاوة">
    <button className="mini-play" onClick={toggleAudio} aria-label={audioPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>{audioPlaying ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button>
    <Link to="/listen" className="mini-info"><strong>سورة {surah?.name}</strong><span>{audioError || track.reciter}</span></Link>
    <span className="mini-time" dir="ltr">{formatAudioTime(audioTime)}</span>
    <input className="audio-range mini-range" aria-label="موضع التلاوة" type="range" min="0" max={Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : 0} value={Math.min(audioTime, Number.isFinite(audioDuration) ? audioDuration : 0)} onChange={(event) => seekAudio(event.target.value)} dir="ltr"/>
    <span className="mini-time" dir="ltr">{formatAudioTime(audioDuration)}</span>
    <Link className="mini-open" to="/listen" aria-label="فتح مشغل التلاوة"><ArrowUpLeft size={17}/></Link>
  </div>;
}

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const route = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); setMenuOpen(false); }, [route.pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);
  return <div className="app-shell">
    <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)}/>
    <div className="app-main">
      <Topbar onMenu={() => setMenuOpen(true)} menuOpen={menuOpen}/>
      <main className="page-content"><Suspense fallback={<div className="loading-panel">جارٍ تجهيز الصفحة...</div>}><Outlet/></Suspense></main>
      <Footer/>
    </div>
    <MiniPlayer/>
    <BottomNav/>
  </div>;
}

export function SectionHeading({ eyebrow, title, subtitle, to, action = 'عرض الكل', children }) {
  return <div className="section-heading">
    <div>{eyebrow && <span className="section-eyebrow">{eyebrow}</span>}<h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
    {to && <Link className="section-link" to={to}>{action}<ChevronLeft size={16}/></Link>}
    {children}
  </div>;
}

const sectionArtwork = {
  quran: 'section-quran', mushaf: 'section-quran', adhkar: 'section-adhkar', listen: 'section-listen',
  prayer: 'section-prayer', qibla: 'section-qibla', tasbih: 'section-tasbih', favorites: 'section-favorites',
};

export function PageHeading({ eyebrow, title, description, icon: Icon, children }) {
  const route = useLocation();
  const art = sectionArtwork[route.pathname.split('/')[1]];
  return <div className="page-heading">
    <div className="page-heading-copy"><span className="page-eyebrow">{Icon && <Icon size={15}/>} {eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
    {art && <div className="page-heading-visual"><img src={`/images/${art}.webp`} alt="" aria-hidden="true"/></div>}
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
