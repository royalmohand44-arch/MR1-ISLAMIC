import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, BookOpenCheck, ChevronLeft, ChevronRight, Minus, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../store';
import { mushafPages } from '../data';
import { juzForPage, mushafPageForVerse, mushafPageGroups, splitOpeningBasmala } from '../mushaf';
import { toArabic } from '../lib';
import { EmptyState, PageHeading } from '../components/UI';

export default function Mushaf() {
  const { page: pageParam } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { chapters, quran, quranError, ensureQuran, lastRead, setLastRead } = useApp();
  const page = pageParam === undefined ? mushafPageForVerse(lastRead?.surah || 1, lastRead?.ayah || 1) : Number(pageParam);
  const valid = Number.isInteger(page) && page >= 1 && page <= mushafPages.length && (pageParam === undefined || /^\d+$/.test(pageParam));
  const [pageInput, setPageInput] = useState(String(valid ? page : 1));
  const [fontSize, setFontSize] = useState(30);
  const [inputError, setInputError] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const requestedSurah = Number(searchParams.get('surah'));
  const chapterStartsOnPage = valid && chapters.some((chapter) => chapter.id === requestedSurah && mushafPageForVerse(chapter.id, 1) === page);

  useEffect(() => { ensureQuran().catch(() => {}); }, [ensureQuran]);
  useEffect(() => { if (valid) { setPageInput(String(page)); setInputError(false); } }, [page, valid]);
  useEffect(() => {
    if (!valid) return;
    const first = mushafPages[page - 1];
    setLastRead((previous) => {
      // An explicit surah jump is a precise bookmark; otherwise preserve an
      // existing verse bookmark if it already falls on this page.
      if (chapterStartsOnPage) {
        if (previous?.surah === requestedSurah && previous?.ayah === 1) return previous;
        return { surah: requestedSurah, ayah: 1 };
      }
      if (previous && mushafPageForVerse(previous.surah, previous.ayah) === page) return previous;
      return { surah: first.sura, ayah: first.aya };
    });
  }, [page, valid, requestedSurah, chapterStartsOnPage, setLastRead]);

  useEffect(() => {
    if (!quran || !chapterStartsOnPage) return undefined;
    const timer = window.setTimeout(() => document.getElementById(`mushaf-surah-${requestedSurah}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    return () => window.clearTimeout(timer);
  }, [quran, page, requestedSurah, chapterStartsOnPage]);

  const goToPage = (event) => {
    event.preventDefault();
    const digits = pageInput.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
    const value = Number(digits);
    if (!Number.isInteger(value) || value < 1 || value > mushafPages.length || !/^\d+$/.test(digits)) {
      setInputError(true);
      return;
    }
    navigate(`/mushaf/${value}`);
  };
  if (!valid) return <EmptyState icon={BookOpen} title="هذه الصفحة غير موجودة" description="اختر صفحة بين ١ و٦٠٤."><Link className="button button-primary" to="/mushaf/1">العودة لبداية المصحف</Link></EmptyState>;

  const groups = mushafPageGroups(page, quran);
  const first = mushafPages[page - 1];
  const last = groups.at(-1);
  const chapterName = chapters.find((chapter) => chapter.id === first.sura)?.name;
  const retry = async () => { setRetrying(true); try { await ensureQuran(); } catch { /* retry message remains visible */ } finally { setRetrying(false); } };
  return <div className="inner-page mushaf-reader">
    <PageHeading eyebrow="وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا" title="المصحف الشريف" description="صفحات للقراءة الهادئة، بالنص العثماني بين يديك." icon={BookOpen}>
      <Link className="button button-secondary" to="/quran"><BookOpen size={17}/> فهرس السور</Link>
    </PageHeading>
    <div className="mushaf-controls surface">
      <div className="mushaf-controls-label"><span className="mushaf-control-icon"><BookOpenCheck size={19}/></span><div><strong>وردك من القرآن</strong><small>يُحفظ موضع القراءة على جهازك</small></div></div>
      <div className="mushaf-controls-actions">
        <label className="mushaf-surah-select"><span className="sr-only">الانتقال إلى سورة</span><select aria-label="الانتقال إلى سورة في المصحف" value={chapterStartsOnPage ? requestedSurah : first.sura} onChange={(event) => { const surah = Number(event.target.value); navigate(`/mushaf/${mushafPageForVerse(surah, 1)}?surah=${surah}`); }}>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>سورة {chapter.name}</option>)}</select></label>
        <div className="mushaf-font-controls"><button onClick={() => setFontSize((size) => Math.max(23, size - 2))} aria-label="تصغير خط المصحف"><Minus size={16}/></button><span>حجم الخط</span><button onClick={() => setFontSize((size) => Math.min(42, size + 2))} aria-label="تكبير خط المصحف"><Plus size={16}/></button></div>
      </div>
    </div>
    <div className="mushaf-navigation" aria-label="التنقل بين صفحات المصحف">
      {page > 1 ? <Link to={`/mushaf/${page - 1}`} aria-label="الصفحة السابقة"><ChevronRight size={18}/> <span>السابقة</span></Link> : <button disabled aria-label="الصفحة السابقة"><ChevronRight size={18}/> <span>السابقة</span></button>}
      <form onSubmit={goToPage}><label htmlFor="page-number">صفحة</label><input id="page-number" type="text" inputMode="numeric" value={pageInput} aria-invalid={inputError} aria-describedby={inputError ? 'page-input-error' : undefined} onChange={(event) => { setPageInput(event.target.value); setInputError(false); }}/><span>من ٦٠٤</span><button type="submit">انتقل</button></form>
      {page < mushafPages.length ? <Link to={`/mushaf/${page + 1}`} aria-label="الصفحة التالية"><span>التالية</span> <ChevronLeft size={18}/></Link> : <button disabled aria-label="الصفحة التالية"><span>التالية</span> <ChevronLeft size={18}/></button>}
    </div>
    {inputError && <p className="mushaf-input-error" id="page-input-error" role="alert">أدخل رقم صفحة صحيحًا من ١ إلى ٦٠٤.</p>}
    {!quran && (quranError && !retrying ? <EmptyState icon={BookOpen} title="تعذّر تحميل المصحف" description="حاول تحميل صفحات القرآن مرة أخرى."><button className="button button-primary" onClick={retry}>إعادة المحاولة</button></EmptyState> : <div className="loading-panel">جارٍ تجهيز صفحة المصحف...</div>)}
    {quran && <article className={`mushaf-paper ${page <= 2 ? 'mushaf-opening' : ''}`} aria-label={`صفحة المصحف ${toArabic(page)}`}>
      <div className="mushaf-frame">
        <div className="mushaf-paper-header"><span>الجزء {toArabic(juzForPage(page))}</span><span className="mushaf-paper-symbol">✦</span><span>سورة {chapterName}</span></div>
        <div className="mushaf-page-body" style={{ '--mushaf-size': `${fontSize}px` }}>
          {groups.map(({ chapter, verses }) => {
            // Split the exact, unchanged prefix for presentation only; the stored text
            // remains untouched and the first verse's two fragments concatenate verbatim.
            const opening = splitOpeningBasmala(chapter.id, verses[0]);
            return <section className="mushaf-surah" id={`mushaf-surah-${chapter.id}`} key={chapter.id} aria-label={`سورة ${chapter.name}`}>
              {verses[0].verse === 1 && <h2 className="mushaf-surah-heading"><span>✦</span> سُورَةُ {chapter.name} <span>✦</span></h2>}
              {opening && <p className="mushaf-basmala quran-text">{opening.basmala}</p>}
              <p className="mushaf-verses quran-text">{verses.map((verse) => <React.Fragment key={verse.verse}><span data-verse={`${chapter.id}:${verse.verse}`}>{opening && verse.verse === 1 ? opening.remainder : verse.text}</span>{' '}<Link className="mushaf-verse-mark" to={`/quran/${chapter.id}?ayah=${verse.verse}`} title={`تفاصيل الآية ${toArabic(verse.verse)} من سورة ${chapter.name}`} aria-label={`افتح الآية ${toArabic(verse.verse)} من سورة ${chapter.name}`}><b>{toArabic(verse.verse)}</b></Link>{' '}</React.Fragment>)}</p>
            </section>;
          })}
        </div>
        <div className="mushaf-paper-footer"><span>✧</span><strong>{toArabic(page)}</strong><span>✧</span></div>
      </div>
    </article>}
    <div className="mushaf-below"><p><Sparkles size={15}/> اضغط رقم الآية لنسخها أو حفظها أو الاطلاع على تفسيرها.</p>{last && <Link to={`/quran/${last.chapter.id}?ayah=${last.verses.at(-1).verse}`}>فتح عرض الآيات <ChevronLeft size={16}/></Link>}</div>
    <p className="mushaf-edition-note">تقسيم الصفحات وفق فهرس هذه النسخة؛ قد يختلف عن بعض طبعات المصحف، وتوزيع الأسطر هنا مرن وليس صورة مطابقة للنسخة الورقية.</p>
  </div>;
}
