import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpLeft, BookOpen, BookText, ExternalLink, LibraryBig, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { normalizeArabic, toArabic } from '../lib';
import { EmptyState, PageHeading } from '../components/UI';

// Links only: the books and hadith remain on the provider's own website.
const collections = [
  { id: 'bukhari', title: 'صحيح البخاري', author: 'الإمام البخاري', latin: 'Sahih al-Bukhari', category: 'الكتب الستة' },
  { id: 'muslim', title: 'صحيح مسلم', author: 'الإمام مسلم', latin: 'Sahih Muslim', category: 'الكتب الستة' },
  { id: 'abudawud', title: 'سنن أبي داود', author: 'الإمام أبو داود', latin: 'Sunan Abi Dawud', category: 'الكتب الستة' },
  { id: 'tirmidhi', title: 'جامع الترمذي', author: 'الإمام الترمذي', latin: 'Jami at-Tirmidhi', category: 'الكتب الستة' },
  { id: 'nasai', title: 'سنن النسائي', author: 'الإمام النسائي', latin: 'Sunan an-Nasai', category: 'الكتب الستة' },
  { id: 'ibnmajah', title: 'سنن ابن ماجه', author: 'الإمام ابن ماجه', latin: 'Sunan Ibn Majah', category: 'الكتب الستة' },
  { id: 'riyadussalihin', title: 'رياض الصالحين', author: 'الإمام النووي', latin: 'Riyad as-Salihin', category: 'مختارات' },
  { id: 'nawawi40', title: 'الأربعون النووية', author: 'الإمام النووي', latin: 'Forty Hadith an-Nawawi', category: 'مختارات' },
];

export default function Library() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('الكل');
  const filtered = useMemo(() => collections.filter((book) => (filter === 'الكل' || book.category === filter)
    && normalizeArabic(`${book.title} ${book.author} ${book.latin}`).includes(normalizeArabic(query))), [query, filter]);
  return <div className="inner-page library-page">
    <PageHeading eyebrow="وَقُل رَّبِّ زِدْنِي عِلْمًا" title="مكتبة الحديث" description="بوابتك إلى أمهات كتب الحديث ومختاراتها، من مصادرها مباشرة." icon={LibraryBig}/>
    <div className="library-intro"><span className="library-intro-icon"><BookText size={25}/></span><div><span>مَرَاجِعُ تَصِلُكَ بِالْعِلْم</span><h2>اقرأ من المصدر</h2><p>تصفّح فهارس الكتب على Sunnah.com؛ الروابط تفتح موقعًا خارجيًا، ولا ننسخ نصوص الأحاديث إلى موقعنا.</p></div><ArrowUpLeft size={26} aria-hidden="true"/></div>
    <div className="library-toolbar"><div className="library-filter" aria-label="تصفية الكتب">{['الكل', 'الكتب الستة', 'مختارات'].map((item) => <button type="button" key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div><label className="field-search"><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن كتاب أو مؤلف..." aria-label="بحث في كتب الحديث"/></label></div>
    <div className="list-caption"><div><h2>الكتب والمجموعات</h2><p>اختر كتابًا للانتقال إلى فهرسه في المصدر</p></div><span>{toArabic(filtered.length)} كتب</span></div>
    {filtered.length ? <div className="library-grid">{filtered.map((book, index) => <a key={book.id} className="library-book surface" href={`https://sunnah.com/${book.id}`} target="_blank" rel="noreferrer"><span className="library-book-icon"><BookOpen size={24}/></span><span className="library-book-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><span className="library-book-copy"><small>{book.category}</small><strong>{book.title}</strong><span>{book.author}</span><em dir="ltr">{book.latin}</em></span><span className="library-book-link">تصفّح الكتاب <ExternalLink size={15}/><span className="sr-only">على Sunnah.com، يفتح في نافذة جديدة</span></span></a>)}</div> : <EmptyState title="لم نجد هذا الكتاب" description="جرّب البحث باسم الكتاب أو المؤلف، أو غيّر التصنيف."/>}
    <div className="library-notice"><ShieldCheck size={19}/><p>تختلف درجة الأحاديث، فارجع إلى المصدر والحكم على كل حديث. هذه روابط للمراجع وليست مكتبة نصية مستضافة لدينا.</p></div>
    <Link className="library-quran-link surface" to="/quran"><span><Sparkles size={20}/></span><div><strong>تريد تدبّر آية؟</strong><small>افتح القرآن واختر من التفاسير المتاحة لكل آية.</small></div><ArrowUpLeft size={19}/></Link>
  </div>;
}
