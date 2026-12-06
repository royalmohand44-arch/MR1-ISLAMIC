import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpLeft, Bookmark, BookOpen, BookText, CalendarDays, Check, ChevronLeft, CircleDot,
  Clock3, Compass, Headphones, Home, LayoutGrid, LibraryBig, Pause, Play, Repeat2, Search, Sparkles,
} from 'lucide-react';
import { useApp } from '../store';
import { formatAudioTime, normalizeArabic, toArabic } from '../lib';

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
];

const routeLabel = (path) => [...mainLinks, ...toolLinks]
  .find((item) => item.to === '/' ? path === '/' : path === item.to || path.startsWith(`${item.to}/`))?.label || 'الرئيسية';

export function Brand({ compact = false }) {
  return <Link to="/" className={`brand ${compact ? 'brand-compact' : ''}`} aria-label={compact ? 'MR1 الرئيسية' : 'MR1 ISLAMIC نُورٌ لِكُلِّ يَوْم — الرئيسية'}>
    <span className="brand-symbol" aria-hidden="true">
      <svg viewBox="0 0 46 46" fill="none">
        <path d="M23 2.7 28.7 8.9 37 9l.1 8.3 6.2 5.7-6.2 5.7L37 37l-8.3.1L23 43.3l-5.7-6.2L9 37l-.1-8.3L2.7 23l6.2-5.7L9 9l8.3-.1L23 2.7Z" stroke="currentColor" strokeWidth="1.2"/>
        <path d="M26.3 12.7a11 11 0 1 0 7.1 19.1A10.1 10.1 0 0 1 26.3 12.7Z" fill="currentColor"/>
        <path d="m30.6 11 .65 2.15 2.2.66-2.2.65-.65 2.16-.65-2.16-2.2-.65 2.2-.66.65-2.15Z" fill="currentColor"/>
      </svg>
    </span>
    {!compact && <span className="brand-copy"><strong>MR1 <span>ISLAMIC</span></strong><small>نُورٌ لِكُلِّ يَوْم</small></span>}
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

function Topbar() {
  const { hijriDate } = useApp();
  const route = useLocation();
  const label = routeLabel(route.pathname);
  return <header className="topbar">
    <div className="topbar-inner">
      <div className="topbar-identity"><Brand/><div className="topbar-context"><span>مساحتك الإيمانية</span><strong>{route.pathname === '/' ? 'نور يومك يبدأ هنا' : label}</strong></div></div>
      <div className="topbar-actions">
        <GlobalSearch/>
        <Link to="/favorites" className="header-favorite" aria-label="المفضلة"><Bookmark size={19}/></Link>
        <div className="topbar-date" title="التاريخ الهجري تقريبي وقد يختلف حسب الرؤية"><CalendarDays size={17}/><span>{hijriDate}</span></div>
      </div>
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
  const [indicator, setIndicator] = useState(null);
  const [ripple, setRipple] = useState(null);
  const container = useRef(null);
  const nav = useRef(null);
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
  // One sliding pill moves between controls rather than animating six blurred
  // surfaces. This keeps the glass effect fluid and economical on mobile.
  useLayoutEffect(() => {
    const measure = () => {
      const active = open ? moreButton.current : nav.current?.querySelector('.bottom-link.active');
      if (!active) return;
      const next = { x: active.offsetLeft, y: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight };
      setIndicator((previous) => previous && Object.keys(next).every((key) => previous[key] === next[key]) ? previous : next);
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (observer && nav.current) observer.observe(nav.current);
    return () => { window.removeEventListener('resize', measure); observer?.disconnect(); };
  }, [route.pathname, open]);
  useEffect(() => {
    if (!ripple) return undefined;
    const timer = window.setTimeout(() => setRipple(null), 900);
    return () => window.clearTimeout(timer);
  }, [ripple]);
  const makeRipple = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    setRipple({ x: event.clientX - bounds.left, y: event.clientY - bounds.top, id: performance.now() });
  };
  const isMoreActive = open || toolLinks.some((item) => route.pathname.startsWith(item.to));
  return <div className="bottom-nav-wrap" ref={container}>
    <nav className="bottom-nav" ref={nav} aria-label="التنقل السفلي" onPointerDown={makeRipple}>
      {indicator && <span className="nav-liquid-indicator" aria-hidden="true" style={{ width: indicator.width, height: indicator.height, transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)` }}/>}
      {ripple && <span key={ripple.id} className="nav-water-ripple" aria-hidden="true" style={{ left: ripple.x, top: ripple.y }}/>}
      {bottomLinks.map(({ to, label, icon: Icon }) => {
        const isCurrent = to === '/' ? route.pathname === '/' : route.pathname.startsWith(to) || (to === '/mushaf' && route.pathname.startsWith('/quran'));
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
  const destination = track.kind === 'ayah' ? '/memorize' : '/listen';
  return <div className="mini-player" aria-label="مشغل التلاوة">
    <button className="mini-play" onClick={toggleAudio} aria-label={audioPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>{audioPlaying ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button>
    <Link to={destination} className="mini-info"><strong>سورة {surah?.name}{track.kind === 'ayah' ? ` · الآية ${toArabic(track.ayah)}` : ''}</strong><span>{audioError || track.reciter}</span></Link>
    <span className="mini-time" dir="ltr">{formatAudioTime(audioTime)}</span>
    <input className="audio-range mini-range" aria-label="موضع التلاوة" type="range" min="0" max={Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : 0} value={Math.min(audioTime, Number.isFinite(audioDuration) ? audioDuration : 0)} onChange={(event) => seekAudio(event.target.value)} dir="ltr"/>
    <span className="mini-time" dir="ltr">{formatAudioTime(audioDuration)}</span>
    <Link className="mini-open" to={destination} aria-label="فتح مشغل التلاوة"><ArrowUpLeft size={17}/></Link>
  </div>;
}

export function Layout() {
  const route = useLocation();
  const { track } = useApp();
  const showMiniPlayer = track && route.pathname !== '/listen' && !(route.pathname === '/memorize' && track.kind === 'ayah');
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = route.pathname === '/' ? 'MR1 Islamic | مساحتك الإيمانية' : `${routeLabel(route.pathname)} | MR1 Islamic`;
  }, [route.pathname]);
  return <div className={`app-shell ${showMiniPlayer ? 'has-mini-player' : ''}`}>
    <button className="skip-link" onClick={() => document.getElementById('main-content')?.focus()}>تخطَّ إلى المحتوى</button>
    <div className="app-main">
      <Topbar/>
      <main id="main-content" className="page-content" tabIndex={-1}><Suspense fallback={<div className="loading-panel">جارٍ تجهيز الصفحة...</div>}><Outlet/></Suspense></main>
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
  memorize: 'section-memorize', calendar: 'section-calendar', library: 'section-library',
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
