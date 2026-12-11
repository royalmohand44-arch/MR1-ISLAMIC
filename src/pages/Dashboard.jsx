import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowUpLeft, BookOpen, Bookmark, CalendarDays, ChevronLeft, CircleDot,
  Clock3, Compass, Headphones, LibraryBig, MoonStar, Play, Repeat2, Sparkles, Sun, Sunrise, X,
} from 'lucide-react';
import { useApp } from '../store';
import { useTheme } from '../theme';
import { featuredReciterIds } from '../data';
import { formatGregorian, toArabic } from '../lib';
import { calmHearts, pickDailyInspiration, pickDailyVerse } from '../quotes';
import { FavoriteButton, SectionHeading } from '../components/UI';
import { PrayerTimesCard } from '../components/PrayerWidgets';
import InstallAppCard from '../components/InstallAppCard';

const quickLinks = [
  { title: 'القرآن الكريم', description: 'تلاوة وتدبّر', to: '/quran', art: 'quran', icon: BookOpen },
  { title: 'مساحة الحفظ', description: 'آيةً آية، وبوتيرتك', to: '/memorize', art: 'memorize', icon: Repeat2 },
  { title: 'الأذكار والأدعية', description: 'حصنك في كل حين', to: '/adhkar', art: 'adhkar', icon: Sparkles },
  { title: 'مواقيت الصلاة', description: 'صلاتك في وقتها', to: '/prayer', art: 'prayer', icon: Clock3 },
  { title: 'التقويم الهجري', description: 'أيامك ومواقيتك', to: '/calendar', art: 'calendar', icon: CalendarDays },
  { title: 'استمع للقرآن', description: 'تلاوات تلامس الروح', to: '/listen', art: 'listen', icon: Headphones },
  { title: 'اتجاه القبلة', description: 'وجهتك إلى البيت العتيق', to: '/qibla', art: 'qibla', icon: Compass },
  { title: 'المسبحة الإلكترونية', description: 'ذكرٌ لا ينقطع', to: '/tasbih', art: 'tasbih', icon: CircleDot },
  { title: 'مكتبة الحديث', description: 'بوابتك إلى المراجع', to: '/library', art: 'library', icon: LibraryBig },
  { title: 'المفضلة', description: 'محفوظاتك القريبة لقلبك', to: '/favorites', art: 'favorites', icon: Bookmark },
];
const dailyCategories = [
  { id: 1, icon: Sunrise, subtitle: 'ابدأ يومك وأنهه بذكر الله', tone: 'morning' },
  { id: 27, icon: Sparkles, subtitle: 'طمأنينة بعد كل صلاة', tone: 'after' },
  { id: 2, icon: MoonStar, subtitle: 'اختتم يومك بسكينة', tone: 'night' },
];

export default function Dashboard() {
  const { now, location, lastRead, chapters, adhkar, reciters, playSurah, user, profile } = useApp();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const lastChapter = chapters.find((chapter) => chapter.id === lastRead?.surah) || chapters[0];
  const featured = featuredReciterIds.map((id) => reciters.find((reciter) => reciter.id === id)).filter(Boolean).slice(0, 4);
  const dailyVerse = pickDailyVerse(now);
  const dailyNote = pickDailyInspiration(now);
  const displayName = user ? (profile?.displayName || '').trim() : '';
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try { return localStorage.getItem('mr1-onboarding-dismissed') !== '1'; }
    catch { return false; }
  });
  const dismissOnboarding = () => {
    setShowOnboarding(false);
    try { localStorage.setItem('mr1-onboarding-dismissed', '1'); } catch {}
  };

  return <div className="dashboard">
    <div className="welcome-row">
      <div><div className="welcome-eyebrow"><span className="little-star">✳</span> {displayName ? `أَهْلًا بِكَ يَا ${displayName}` : 'أَهْلًا بِكَ فِي MR1'}</div><h1>السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ</h1><p>كل يوم فرصة جديدة لتقترب أكثر.</p></div>
      <div className="welcome-date"><span className="date-icon"><Sun size={19}/></span><div><small>اليوم</small><strong>{formatGregorian(now, location.timeZone)}</strong></div></div>
    </div>

    <section className="hero-banner" aria-labelledby="hero-title">
      <div className="hero-content">
        <div className="hero-label"><span className="hero-label-dot"/> مَسَاحَةٌ لِكُلِّ يَوْم <span className="hero-label-rule"/> MR1 ISLAMIC</div>
        <h2 id="hero-title">قلبٌ أقرب، <em>ويومٌ أنوَر.</em></h2>
        <p>قرآنك، أذكارك، وصلاتك في مكان واحد.</p>
        <div className="hero-actions"><Link to="/mushaf" className="button button-primary"><BookOpen size={15}/> ابدأ القراءة <ArrowLeft size={14}/></Link><Link to="/adhkar" className="button button-secondary">الأذكار <ChevronLeft size={14}/></Link></div>
        <div className="hero-verse"><span>﴿ {calmHearts} ﴾</span><small>الرعد · ٢٨</small></div>
      </div>
      <div className="hero-visual" aria-hidden="true">
        <div className="hero-art-board"><img src={theme === 'dark' ? '/images/reader-night-hero.webp' : '/images/editorial-hero.webp'} alt=""/></div>
        <span className="hero-art-number">01 <small>/ MR1</small></span>
        <span className="hero-art-seal">✳<small>نُورٌ<br/>لِكُلِّ يَوْم</small></span>
        <span className="hero-art-tape"/>
      </div>
      <div className="hero-bottomline" aria-hidden="true"><span>قُرْآنٌ · ذِكْرٌ · صَلَاةٌ</span><span>{dailyNote}</span></div>
    </section>

    {showOnboarding && (
      <section className="onboarding-card surface" aria-label="دليل البداية السريعة">
        <div className="onboarding-head">
          <div>
            <span className="detail-kicker"><Sparkles size={13}/> أهلاً بك — ٣ خطوات للبداية</span>
            <h3>اجعل تطبيقك جاهزًا ليومك في دقيقة واحدة</h3>
          </div>
          <button type="button" className="icon-button" onClick={dismissOnboarding} aria-label="إخفاء دليل البداية">
            <X size={17}/>
          </button>
        </div>
        <div className="onboarding-steps">
          <Link to="/settings" className="onboarding-step">
            <strong>١. اضبط مدينتك والأذان</strong>
            <small>فعّل الإشعارات وصوت الأذان وتذكير الأذكار والختمة.</small>
          </Link>
          <Link to="/mushaf" className="onboarding-step">
            <strong>٢. افتح المصحف أو الختمة</strong>
            <small>اقرأ بالرسم العثماني وأضف علاماتك وملاحظاتك أوفلاين.</small>
          </Link>
          <Link to="/account" className="onboarding-step">
            <strong>٣. احفظ تقدمك سحابيًا</strong>
            <small>سجّل دخولك أو صدّر نسخة احتياطية من الإعدادات.</small>
          </Link>
        </div>
      </section>
    )}

    <section className="quick-section" aria-labelledby="spaces-heading">
      <div className="quick-top"><div><span>دَلِيلُ مَسَاحَاتِكَ <b> / 01</b></span><h2 id="spaces-heading">كل ما يُنير يومك <i>✳</i></h2></div><span className="quick-top-note">اختر وجهتك، وابدأ من هنا <span>↙</span></span></div>
      <div className="quick-grid">
        {quickLinks.map(({ title, description, to, art, icon: Icon }, index) => <Link key={title} to={to} className={`quick-card quick-card-${art}`}>
          <span className="quick-card-top" aria-hidden="true"><span className="quick-icon"><Icon size={17} strokeWidth={1.75}/></span><span className="quick-arrow"><ArrowUpLeft size={13}/></span></span>
          <span className="quick-copy"><span className="quick-card-index" aria-hidden="true">{String(index + 1).padStart(2, '0')} / MR1</span><strong>{title}</strong><small>{description}</small></span>
        </Link>)}
      </div>
    </section>

    <div className="dashboard-main-grid">
      <PrayerTimesCard/>
      <section className="reading-card">
        <div className="reading-content"><span className="reading-kicker"><Sparkles size={14}/> وَرْدُكَ الْيَوْمِيّ</span><h3>وللقرآن في القلب<br/>حياة أخرى</h3><p>اجعل لك مع القرآن موعدًا لا يغيب.</p><div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}><Link to="/mushaf">{lastRead ? 'تابع القراءة' : 'ابدأ القراءة'} <ArrowLeft size={15}/></Link><Link to="/khatmah" style={{ opacity: 0.92 }}>خطة الختمة</Link><Link to="/tracker" style={{ opacity: 0.92 }}>متتبع العبادات</Link></div><div className="reading-last">{lastRead ? 'آخر قراءة' : 'ابدأ رحلتك'} · سورة {lastChapter.name}</div></div>
      </section>
    </div>

    <div className="dashboard-lower-grid">
      <section className="daily-section">
        <SectionHeading eyebrow="وَذَكِّرْ / 02" title="أذكار ترافق يومك" subtitle="حصّن قلبك بذكر الله في كل وقت" to="/adhkar"/>
        <div className="daily-grid">{dailyCategories.map(({ id, icon: Icon, subtitle, tone }) => {
          const category = adhkar.find((item) => item.id === id);
          if (!category) return null;
          return <Link to={`/adhkar/${id}`} className={`daily-card ${tone}`} key={id}>
            <span className="daily-icon"><Icon size={21}/></span><span className="daily-arrow"><ArrowUpLeft size={15}/></span>
            <strong>{category.category}</strong><p>{subtitle}</p><small>{toArabic(category.array.length)} ذكر <ChevronLeft size={13}/></small>
          </Link>;
        })}</div>
      </section>
      <section className="verse-card">
        <div className="verse-card-top"><span><Sparkles size={15}/> آيَةُ الْيَوْمِ</span><FavoriteButton favorite={{ key: `ayah-${dailyVerse.surah}-${dailyVerse.ayah}`, type: 'ayah', surah: dailyVerse.surah, ayah: dailyVerse.ayah }}/></div>
        <div className="verse-ornament" aria-hidden="true"><Sparkles size={20}/></div>
        <p>{dailyVerse.text}</p><small>سورة {dailyVerse.surahName} · الآية {toArabic(dailyVerse.ayah)}</small>
        <Link to={`/quran/${dailyVerse.surah}?ayah=${dailyVerse.ayah}`}>اقرأ السورة <ArrowLeft size={15}/></Link>
      </section>
    </div>

    <section className="reciters-section">
      <SectionHeading eyebrow="أَنْصِتْ لِقَلْبِكَ / 03" title="تلاوات تلامس الروح" subtitle="اختر قارئك المفضل واستمع إلى آيات الله" to="/listen" action="جميع القرّاء"/>
      <div className="reciters-row">{featured.map((reciter, index) => <button type="button" className="featured-reciter" key={reciter.id} onClick={() => { playSurah(reciter, 1); navigate('/listen'); }}>
        <span className={`reciter-avatar avatar-${index}`}><Headphones size={21}/></span><span className="reciter-copy"><strong>{reciter.name}</strong><small>سورة الفاتحة · تلاوة مرتلة</small></span><span className="reciter-play"><Play size={14} fill="currentColor"/></span>
      </button>)}</div>
    </section>

    <InstallAppCard variant="home" showPageLink/>

    <div className="dashboard-bottom-note"><span>✳</span> {dailyNote} <span>✳</span></div>
  </div>;
}
