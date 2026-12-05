import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowUpLeft, BookOpen, ChevronLeft, CircleDot, Clock3, Headphones,
  MoonStar, Play, Sparkles, Sun, Sunrise,
} from 'lucide-react';
import { useApp } from '../store';
import { featuredReciterIds } from '../data';
import { formatGregorian, toArabic } from '../lib';
import { FavoriteButton, SectionHeading } from '../components/UI';
import { PrayerTimesCard } from '../components/PrayerWidgets';

const quickLinks = [
  { title: 'القرآن الكريم', description: 'تلاوة وتدبّر', to: '/quran', art: 'quran' },
  { title: 'الأذكار والأدعية', description: 'حصنك في كل حين', to: '/adhkar', art: 'adhkar' },
  { title: 'مواقيت الصلاة', description: 'صلاتك في وقتها', to: '/prayer', art: 'prayer' },
  { title: 'استمع للقرآن', description: 'تلاوات تلامس الروح', to: '/listen', art: 'listen' },
  { title: 'اتجاه القبلة', description: 'وجهتك إلى البيت العتيق', to: '/qibla', art: 'qibla' },
  { title: 'المسبحة الإلكترونية', description: 'ذكرٌ لا ينقطع', to: '/tasbih', art: 'tasbih' },
  { title: 'المفضلة', description: 'محفوظاتك القريبة لقلبك', to: '/favorites', art: 'favorites' },
];
const dailyCategories = [
  { id: 1, icon: Sunrise, subtitle: 'ابدأ يومك وأنهه بذكر الله', tone: 'morning' },
  { id: 27, icon: Sparkles, subtitle: 'طمأنينة بعد كل صلاة', tone: 'after' },
  { id: 2, icon: MoonStar, subtitle: 'اختتم يومك بسكينة', tone: 'night' },
];

export default function Dashboard() {
  const { now, location, lastRead, chapters, adhkar, reciters, playSurah } = useApp();
  const navigate = useNavigate();
  const lastChapter = chapters.find((chapter) => chapter.id === lastRead?.surah) || chapters[0];
  const featured = featuredReciterIds.map((id) => reciters.find((reciter) => reciter.id === id)).filter(Boolean).slice(0, 4);

  return <div className="dashboard">
    <div className="welcome-row">
      <div><div className="welcome-eyebrow"><span className="little-star">✦</span> أَهْلًا بِكَ فِي MR1</div><h1>السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ <span>✦</span></h1><p>مساحة هادئة لروحك، وخطوة أقرب إلى الله كل يوم.</p></div>
      <div className="welcome-date"><span className="date-icon"><Sun size={19}/></span><div><small>اليوم</small><strong>{formatGregorian(now, location.timeZone)}</strong></div></div>
    </div>

    <section className="hero-banner">
      <div className="hero-content">
        <div className="hero-label"><span>✦</span> رِحْلَتُكَ نَحْوَ السَّكِينَة</div>
        <h2>لقلبٍ يَبحث عن <em>الطمأنينة</em></h2>
        <p>قرآنك، أذكارك، وصلاتك... كل ما تحتاجه ليومٍ أقرب إلى الله، في مكان واحد.</p>
        <div className="hero-actions"><Link to="/mushaf" className="button button-gold"><BookOpen size={17}/> ابدأ القراءة <ArrowLeft size={16}/></Link><Link to="/adhkar" className="button button-outline-light">تصفّح الأذكار <ChevronLeft size={16}/></Link></div>
        <div className="hero-verse"><span>﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾</span><small>الرعد · ٢٨</small></div>
      </div>
      <div className="hero-corner" aria-hidden="true"><span>MR1</span><small>YOUR DAILY LIGHT</small></div>
    </section>

    <section className="quick-section">
      <div className="quick-top"><div><span>استكشف</span><h2>كل ما تحتاجه، أقرب إليك</h2></div><span className="quick-top-note">خطوات بسيطة، وأثر يبقى <span>✦</span></span></div>
      <div className="quick-grid">
        {quickLinks.map(({ title, description, to, art }) => <Link key={title} to={to} className="quick-card">
          <span className="quick-art"><img src={`/images/section-${art}.webp`} alt="" loading="lazy"/></span><span className="quick-copy"><strong>{title}</strong><small>{description}</small></span><span className="quick-arrow"><ArrowUpLeft size={16}/></span>
        </Link>)}
      </div>
    </section>

    <div className="dashboard-main-grid">
      <PrayerTimesCard/>
      <section className="reading-card">
        <div className="reading-content"><span className="reading-kicker"><Sparkles size={14}/> وَرْدُكَ الْيَوْمِيّ</span><h3>وللقرآن في القلب<br/>حياة أخرى</h3><p>اجعل لك مع القرآن موعدًا لا يغيب.</p><Link to="/mushaf">{lastRead ? 'تابع القراءة' : 'ابدأ القراءة'} <ArrowLeft size={15}/></Link><div className="reading-last">{lastRead ? 'آخر قراءة' : 'ابدأ رحلتك'} · سورة {lastChapter.name}</div></div>
      </section>
    </div>

    <div className="dashboard-lower-grid">
      <section className="daily-section">
        <SectionHeading eyebrow="وَذَكِّرْ" title="أذكار ترافق يومك" subtitle="حصّن قلبك بذكر الله في كل وقت" to="/adhkar"/>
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
        <div className="verse-card-top"><span><Sparkles size={15}/> آيَةٌ تَتَدَبَّرُهَا</span><FavoriteButton favorite={{ key: 'ayah-94-5', type: 'ayah', surah: 94, ayah: 5 }}/></div>
        <div className="verse-ornament" aria-hidden="true"><Sparkles size={20}/></div>
        <p>فَإِنَّ مَعَ الْعُسْرِ يُسْرًا</p><small>سورة الشرح · الآية ٥</small>
        <Link to="/quran/94?ayah=5">اقرأ السورة <ArrowLeft size={15}/></Link>
      </section>
    </div>

    <section className="reciters-section">
      <SectionHeading eyebrow="أَنْصِتْ لِقَلْبِكَ" title="تلاوات تلامس الروح" subtitle="اختر قارئك المفضل واستمع إلى آيات الله" to="/listen" action="جميع القرّاء"/>
      <div className="reciters-row">{featured.map((reciter, index) => <button type="button" className="featured-reciter" key={reciter.id} onClick={() => { playSurah(reciter, 1); navigate('/listen'); }}>
        <span className={`reciter-avatar avatar-${index}`}><Headphones size={21}/></span><span className="reciter-copy"><strong>{reciter.name}</strong><small>سورة الفاتحة · تلاوة مرتلة</small></span><span className="reciter-play"><Play size={14} fill="currentColor"/></span>
      </button>)}</div>
    </section>

    <div className="dashboard-bottom-note"><span>✦</span> وَاذْكُرْ رَبَّكَ إِذَا نَسِيتَ <span>✦</span></div>
  </div>;
}
