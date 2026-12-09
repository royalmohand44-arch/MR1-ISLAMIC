import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookOpen, ChevronLeft, Heart, LibraryBig, Sparkles } from 'lucide-react';
import { useApp } from '../store';
import { displayDhikrText, toArabic } from '../lib';
import { mushafSurahLink } from '../mushaf';
import { EmptyState, FavoriteButton, PageHeading } from '../components/UI';

export default function Favorites() {
  const { favorites, chapters, adhkar, quran, ensureQuran } = useApp();
  useEffect(() => { if (favorites.some((item) => item.type === 'ayah') && !quran) ensureQuran().catch(() => {}); }, [favorites, quran, ensureQuran]);
  const details = (favorite) => {
    if (favorite.type === 'surah') {
      const surah = chapters.find((item) => item.id === favorite.surah);
      return surah && { title: `سورة ${surah.name}`, subtitle: `${toArabic(surah.total_verses)} آية · سورة ${surah.type === 'meccan' ? 'مكية' : 'مدنية'}`, to: mushafSurahLink(surah.id), icon: BookOpen };
    }
    if (favorite.type === 'ayah') {
      const surah = chapters.find((item) => item.id === favorite.surah);
      const verse = quran?.[String(favorite.surah)]?.find((item) => item.verse === favorite.ayah);
      return surah && { title: `سورة ${surah.name} · الآية ${toArabic(favorite.ayah)}`, subtitle: verse?.text || 'آية من القرآن الكريم', to: `/quran/${surah.id}?ayah=${favorite.ayah}`, icon: BookOpen, verse: true };
    }
    if (favorite.type === 'dhikr') {
      const category = adhkar.find((item) => item.id === favorite.category);
      const item = category?.array.find((entry) => entry.id === favorite.item);
      return item && { title: category.category, subtitle: displayDhikrText(category.id, item), to: `/adhkar/${category.id}?item=${item.id}`, icon: Sparkles, verse: true };
    }
    if (favorite.type === 'hadith') {
      return {
        title: favorite.title || 'حديث شريف',
        subtitle: favorite.book === 'riyad' ? 'مختارات رياض الصالحين' : 'الأربعون النووية',
        to: '/library',
        icon: LibraryBig,
      };
    }
    return null;
  };
  return <div className="inner-page favorites-page"><PageHeading eyebrow="مَا أَحْبَبْتَ حِفْظَهُ" title="المفضلة" description="آيات وأذكار وسور قريبة إلى قلبك، تجدها هنا دائمًا." icon={Bookmark}/>
    {!favorites.length ? <div className="favorites-empty surface"><EmptyState icon={Heart} title="مساحتك تنتظر ما تحب" description="احفظ الآيات والأذكار والسور المفضلة لديك لتعود إليها بسهولة."><Link to="/quran" className="button button-primary"><BookOpen size={17}/> تصفّح القرآن</Link><Link to="/adhkar" className="button button-secondary">اكتشف الأذكار</Link></EmptyState></div> : <><div className="list-caption"><div><h2>محفوظاتك</h2><p>تُحفظ على جهازك فقط</p></div><span>{toArabic(favorites.length)} محفوظات</span></div><div className="favorites-list">{favorites.map((favorite) => {
      const detail = details(favorite); if (!detail) return null;
      const Icon = detail.icon;
      return <div className="favorite-card surface" key={favorite.key}><Link to={detail.to}><span className="favorite-icon"><Icon size={20}/></span><span className="favorite-card-copy"><strong>{detail.title}</strong><small className={detail.verse ? 'favorite-verse' : ''}>{detail.subtitle}</small></span><ChevronLeft size={17}/></Link><FavoriteButton favorite={favorite}/></div>;
    })}</div></>}
  </div>;
}
