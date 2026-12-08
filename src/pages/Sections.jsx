import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark, BookOpen, BookText, CalendarDays, Clock3, Compass,
  Headphones, LibraryBig, Repeat2, Settings, Smartphone, Sparkles, User,
} from 'lucide-react';
import { GlobalSearch, ThemeToggle } from '../components/UI';

const sectionCards = [
  { to: '/quran', label: 'فهرس السور', icon: BookOpen, image: '/images/section-quran.webp' },
  { to: '/mushaf', label: 'المصحف الشريف', icon: BookText, image: '/images/reader-night-hero.webp' },
  { to: '/memorize', label: 'مساحة الحفظ', icon: Repeat2, image: '/images/section-memorize.webp' },
  { to: '/adhkar', label: 'الأذكار', icon: Sparkles, image: '/images/section-adhkar.webp' },
  { to: '/prayer', label: 'الصلاة', icon: Clock3, image: '/images/section-prayer.webp' },
  { to: '/qibla', label: 'القبلة', icon: Compass, image: '/images/section-qibla.webp' },
  { to: '/tasbih', label: 'المسبحة', icon: Sparkles, image: '/images/section-tasbih.webp' },
  { to: '/listen', label: 'الاستماع', icon: Headphones, image: '/images/section-listen.webp' },
  { to: '/calendar', label: 'التقويم الهجري', icon: CalendarDays, image: '/images/section-calendar.webp' },
  { to: '/library', label: 'مكتبة الحديث', icon: LibraryBig, image: '/images/section-library.webp' },
  { to: '/favorites', label: 'المفضلة', icon: Bookmark, image: '/images/section-favorites.webp' },
  { to: '/settings', label: 'الإعدادات', icon: Settings, image: '/images/editorial-mosque.webp' },
  { to: '/account', label: 'الحساب', icon: User, image: '/images/editorial-hero.webp' },
  { to: '/install', label: 'تثبيت التطبيق', icon: Smartphone, image: '/images/brand-hero.webp' },
];

export default function Sections() {
  return (
    <div className="inner-page sections-page">
      <div className="sections-toolbar">
        <GlobalSearch />
        <ThemeToggle />
      </div>

      <div className="sections-head-line">
        <h1>الأقسام</h1>
        <span>كل خدمات MR1 Islamic في مكان واحد</span>
      </div>

      <div className="sections-grid">
        {sectionCards.map(({ to, label, icon: Icon, image }) => (
          <Link key={to} to={to} className="section-tile">
            <img className="section-tile-bg" src={image} alt="" loading="lazy" aria-hidden="true" />
            <span className="section-tile-scrim" aria-hidden="true" />
            <span className="section-tile-icon" aria-hidden="true">
              <Icon size={17} strokeWidth={1.9} />
            </span>
            <strong className="section-tile-title">{label}</strong>
          </Link>
        ))}
      </div>
    </div>
  );
}
