import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, MoonStar, RotateCcw, Search, Sparkles, Sunrise, Sun } from 'lucide-react';
import { useApp } from '../store';
import { dhikrItemPeriod, dhikrProgressKey, dhikrTracking, displayDhikrText, normalizeArabic, toArabic } from '../lib';
import { ConfirmDialog, EmptyState, FavoriteButton, PageHeading } from '../components/UI';

const special = [
  { id: 1, title: 'أذكار الصباح والمساء', description: 'نور يرافقك في بداية يومك ونهايته', icon: Sunrise, color: 'morning' },
  { id: 27, title: 'أذكار بعد الصلاة', description: 'اجعل قلبك عامرًا بعد كل صلاة', icon: Sun, color: 'after' },
  { id: 2, title: 'أذكار النوم', description: 'اختم يومك بذكر الله وطمأنينته', icon: MoonStar, color: 'night' },
];

export function AdhkarHome() {
  const { adhkar } = useApp();
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => adhkar.filter((category) => normalizeArabic(category.category).includes(normalizeArabic(query))), [query, adhkar]);
  return <div className="inner-page adhkar-page">
    <PageHeading eyebrow="أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ" title="الأذكار والأدعية" description="كلمات يسيرة، وأثر عظيم.. حصّن بها يومك وقلبك." icon={Sparkles}/>
    <div className="adhkar-feature-grid">{special.map(({ id, title, description, icon: Icon, color }) => {
      const category = adhkar.find((item) => item.id === id);
      return <Link className={`adhkar-feature ${color}`} key={id} to={`/adhkar/${id}`}><span className="adhkar-feature-icon"><Icon size={24}/></span><span className="feature-arrow"><ArrowLeft size={17}/></span><div><small>مِنْ أَذْكَارِكَ الْيَوْمِيَّة</small><h2>{title}</h2><p>{description}</p><b>{toArabic(category?.array.length || 0)} ذكر <ChevronLeft size={14}/></b></div></Link>;
    })}</div>
    <div className="list-caption adhkar-list-header"><div><h2>مجموعات الأذكار</h2><p>أذكار وأدعية لمواقف يومك المختلفة</p></div><label className="field-search"><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن ذكر أو دعاء..." aria-label="بحث في مجموعات الأذكار"/></label></div>
    {filtered.length ? <div className="category-grid">{filtered.map((category, index) => <Link to={`/adhkar/${category.id}`} className="category-card surface" key={category.id}><span className={`category-icon category-tone-${index % 4}`}><Sparkles size={19}/></span><span><strong>{category.category}</strong><small>{toArabic(category.array.length)} ذكر ودعاء</small></span><ChevronLeft size={17}/></Link>)}</div> : <EmptyState title="لم نجد أذكارًا مطابقة" description="جرّب البحث بكلمة أخرى."/>}
  </div>;
}

export function AdhkarCategory() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { adhkar, dhikrProgress, incrementDhikr, resetDhikr, copyText } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const [period, setPeriod] = useState(() => {
    try { return localStorage.getItem('mr1-adhkar-period') === 'evening' ? 'evening' : 'morning'; }
    catch { return 'morning'; }
  });
  const choosePeriod = useCallback((next) => {
    setPeriod(next);
    try { localStorage.setItem('mr1-adhkar-period', next); } catch { /* storage can be unavailable */ }
  }, []);
  const category = adhkar.find((item) => item.id === Number(id));
  const requestedItem = Number(searchParams.get('item'));
  useEffect(() => {
    // A favorite of a period-specific item must open a view that contains it.
    const itemPeriod = dhikrItemPeriod(id, requestedItem);
    if (itemPeriod) choosePeriod(itemPeriod);
  }, [id, requestedItem, choosePeriod]);
  useEffect(() => {
    if (!requestedItem) return;
    const timer = window.setTimeout(() => document.getElementById(`dhikr-${requestedItem}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
    return () => window.clearTimeout(timer);
  }, [id, requestedItem]);
  if (!category) return <EmptyState title="المجموعة غير موجودة" description="اختر مجموعة من فهرس الأذكار."><Link to="/adhkar" className="button button-primary">العودة للأذكار</Link></EmptyState>;
  const visibleItems = category.array.filter((item) => !dhikrItemPeriod(category.id, item.id) || dhikrItemPeriod(category.id, item.id) === period);
  const completed = visibleItems.filter((item) => (dhikrProgress[dhikrProgressKey(category.id, item.id, period)] || 0) >= dhikrTracking(category.id, item).target).length;
  const percentage = visibleItems.length ? Math.round((completed / visibleItems.length) * 100) : 0;
  return <div className="inner-page dhikr-detail-page">
    <ConfirmDialog
      open={confirmReset}
      title="إعادة عدّ أذكار هذه المجموعة"
      description={`هل تريد تصفير عدّاد «${category.category}» لهذه الفترة؟`}
      confirmLabel="نعم، إعادة العدّ"
      onCancel={() => setConfirmReset(false)}
      onConfirm={() => { resetDhikr(category.id, period); setConfirmReset(false); }}
    />
    <div className="backline"><Link to="/adhkar"><ChevronRight size={17}/> كل الأذكار</Link><span>الأذكار والأدعية / {category.category}</span></div>
    <div className="dhikr-detail-hero"><span className="dhikr-hero-icon"><Sparkles size={25}/></span><div><span>الأَذْكَارُ وَالأَدْعِيَةُ</span><h1>{category.category}</h1><p>خذ وقتك، وردّد بقلب حاضر.</p></div><div className="dhikr-hero-count"><strong>{toArabic(visibleItems.length)}</strong><span>ذكر ودعاء</span></div></div>
    {category.id === 1 && <div className="dhikr-period surface"><div><strong>ورد الصباح والمساء</strong><small>لكل فترة عدّاد مستقل. تُخفى الأذكار التي يخصّ نصها الفترة الأخرى؛ اتبع الصيغة الواردة.</small></div><div className="dhikr-period-options" role="group" aria-label="فترة الأذكار"><button type="button" aria-pressed={period === 'morning'} onClick={() => choosePeriod('morning')}><Sunrise size={16}/> الصباح</button><button type="button" aria-pressed={period === 'evening'} onClick={() => choosePeriod('evening')}><MoonStar size={16}/> المساء</button></div></div>}
    <div className="dhikr-progress surface"><div><strong>إنجازك اليوم</strong><span>{toArabic(completed)} من {toArabic(visibleItems.length)} أذكار مكتملة</span></div><div className="progress-track" role="progressbar" aria-label="إنجاز الأذكار" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}><span style={{ width: `${percentage}%` }}/></div><button type="button" onClick={() => setConfirmReset(true)}><RotateCcw size={15}/> إعادة العدّ</button></div>
    <p className="dhikr-hint">العداد للمساعدة في المتابعة؛ اتبع التكرارات الواردة في النص، خصوصًا الأذكار المركبة. يُحفظ تقدمك على هذا الجهاز ويتجدد يوميًا.{category.id === 1 && ' يظهر التقدم المحفوظ من الإصدار السابق تحت الصباح.'}</p>
    <div className="dhikr-list">{visibleItems.map((item, index) => {
      const key = dhikrProgressKey(category.id, item.id, period);
      const { target, composite } = dhikrTracking(category.id, item);
      const text = displayDhikrText(category.id, item);
      const done = Math.min(dhikrProgress[key] || 0, target);
      const complete = done >= target;
      return <article id={`dhikr-${item.id}`} className={`dhikr-card surface ${complete ? 'dhikr-complete' : ''}`} key={item.id}>
        <div className="dhikr-card-head"><span className="dhikr-order">{toArabic(index + 1)}</span><span>الذِّكْرُ {toArabic(index + 1)}</span><div><button className="copy-button" aria-label="نسخ الذكر" title="نسخ الذكر" onClick={() => copyText(text)}><Copy size={16}/></button><FavoriteButton favorite={{ key: `dhikr-${category.id}-${item.id}`, type: 'dhikr', category: category.id, item: item.id }}/></div></div>
        <p className="dhikr-text">{text}</p>
        <div className="dhikr-card-foot"><span>{composite ? 'ذكر مركّب · اتبع التكرارات في النص' : <>هدف العداد <strong>{toArabic(target)}</strong></>}</span><button className={`count-button ${complete ? 'completed' : ''}`} disabled={complete} onClick={() => incrementDhikr(key, target)}>{complete ? <><Check size={16}/> اكتمل</> : <>تسجيل إتمام <b>{toArabic(done)} / {toArabic(target)}</b></>}</button></div>
      </article>;
    })}</div>
  </div>;
}
