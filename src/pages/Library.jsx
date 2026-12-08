import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpLeft, Bookmark, BookOpen, BookText, Copy, ExternalLink, LibraryBig, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { normalizeArabic, toArabic } from '../lib';
import { useApp } from '../store';
import { EmptyState, PageHeading } from '../components/UI';

const externalCollections = [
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
  const { copyText, isFavorite, toggleFavorite, notify } = useApp();
  const [tab, setTab] = useState('nawawi');
  const [query, setQuery] = useState('');
  const [extFilter, setExtFilter] = useState('الكل');
  const [libraryData, setLibraryData] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}data/hadith-library.json`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setLibraryData(data);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => { active = false; };
  }, []);

  const items = useMemo(() => {
    if (!libraryData) return [];
    const list = tab === 'nawawi' ? (libraryData.nawawi || []) : (libraryData.riyad || []);
    const q = normalizeArabic(query);
    if (!q) return list;
    return list.filter((item) =>
      normalizeArabic(`${item.title} ${item.chapter || ''} ${item.narrator} ${item.text} ${item.benefit || ''}`).includes(q),
    );
  }, [libraryData, tab, query]);

  const filteredExternal = useMemo(() => externalCollections.filter((book) =>
    (extFilter === 'الكل' || book.category === extFilter)
    && normalizeArabic(`${book.title} ${book.author} ${book.latin}`).includes(normalizeArabic(query)),
  ), [query, extFilter]);

  return (
    <div className="inner-page library-page">
      <PageHeading
        eyebrow="وَقُل رَّبِّ زِدْنِي عِلْمًا"
        title="مكتبة الحديث"
        description="الأربعون النووية ومختارات رياض الصالحين للقراءة المباشرة أوفلاين، مع مصادر السنة الكاملة."
        icon={LibraryBig}
      />

      <div className="library-toolbar">
        <div className="library-filter" role="tablist" aria-label="أقسام مكتبة الحديث">
          <button type="button" role="tab" aria-selected={tab === 'nawawi'} className={tab === 'nawawi' ? 'active' : ''} onClick={() => setTab('nawawi')}>
            الأربعون النووية ({toArabic(libraryData?.nawawi?.length || 42)})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'riyad'} className={tab === 'riyad' ? 'active' : ''} onClick={() => setTab('riyad')}>
            رياض الصالحين ({toArabic(libraryData?.riyad?.length || 15)})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'external'} className={tab === 'external' ? 'active' : ''} onClick={() => setTab('external')}>
            الموسوعات الخارجية
          </button>
        </div>

        <label className="field-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === 'external' ? 'ابحث عن كتاب أو مؤلف...' : 'ابحث في نص الحديث أو موضوعه...'}
            aria-label="بحث في مكتبة الحديث"
          />
        </label>
      </div>

      {tab !== 'external' && (
        <>
          <div className="library-intro">
            <span className="library-intro-icon"><BookText size={25} /></span>
            <div>
              <span>قِرَاءَةٌ مَحَلِّيَّةٌ أُوفْلَايْن</span>
              <h2>{tab === 'nawawi' ? 'متن الأربعين النووية كاملًا' : 'مختارات من رياض الصالحين'}</h2>
              <p>متون صحيحة مضبوطة مع التخريج والفوائد المستنبطة — تُحفظ على جهازك للعمل دون إنترنت.</p>
            </div>
            <ArrowUpLeft size={26} aria-hidden="true" />
          </div>

          {status === 'loading' && (
            <div className="surface hadith-loading" role="status">جارٍ تحميل الأحاديث...</div>
          )}

          {status === 'error' && (
            <EmptyState
              title="تعذّر تحميل الأحاديث أوفلاين"
              description="تأكد من الاتصال أو انتقل إلى تبويب الموسوعات الخارجية."
            />
          )}

          {status === 'ready' && (
            items.length ? (
              <div className="hadith-list">
                {items.map((item, idx) => {
                  const favKey = `hadith-${item.id}`;
                  const saved = isFavorite(favKey);
                  return (
                    <article key={item.id} className="hadith-card surface">
                      <header className="hadith-card-head">
                        <span className="hadith-badge">
                          {item.number ? `الحديث ${toArabic(item.number)}` : (item.chapter || `حديث ${toArabic(idx + 1)}`)}
                        </span>
                        <h3>{item.title}</h3>
                        <div className="hadith-actions">
                          <button
                            type="button"
                            className="copy-button"
                            aria-label={`نسخ حديث ${item.title}`}
                            title="نسخ الحديث"
                            onClick={() => copyText(`${item.title}\nعن ${item.narrator}: ${item.text}\n(${item.source})`)}
                          >
                            <Copy size={15} />
                          </button>
                          <button
                            type="button"
                            className={`favorite-button ${saved ? 'saved' : ''}`}
                            aria-pressed={saved}
                            aria-label={saved ? 'إزالة الحديث من المفضلة' : 'حفظ الحديث في المفضلة'}
                            onClick={() => {
                              toggleFavorite({
                                key: favKey,
                                type: 'hadith',
                                hadithId: item.id,
                                book: tab,
                                title: item.title,
                              });
                              notify(saved ? 'تمت الإزالة من المفضلة' : 'تم حفظ الحديث في المفضلة');
                            }}
                          >
                            <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </header>
                      <p className="hadith-narrator">عن {item.narrator}:</p>
                      <p className="hadith-text">{item.text}</p>
                      <div className="hadith-meta">
                        <span className="hadith-source">{item.source}</span>
                        {item.benefit && <p className="hadith-benefit"><strong>من فوائد الحديث:</strong> {item.benefit}</p>}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="لم نعثر على حديث مطابق" description="جرّب كلمة بحث أخرى من نص الحديث أو عنوانه." />
            )
          )}
        </>
      )}

      {tab === 'external' && (
        <>
          <div className="library-toolbar" style={{ marginTop: 0 }}>
            <div className="library-filter" aria-label="تصفية الكتب">
              {['الكل', 'الكتب الستة', 'مختارات'].map((item) => (
                <button type="button" key={item} aria-pressed={extFilter === item} onClick={() => setExtFilter(item)}>{item}</button>
              ))}
            </div>
          </div>
          <div className="list-caption">
            <div><h2>الكتب والمجموعات</h2><p>اختر كتابًا لفتح فهرسه الكامل على sunnah.com</p></div>
            <span>{toArabic(filteredExternal.length)} كتب</span>
          </div>
          {filteredExternal.length ? (
            <div className="library-grid">
              {filteredExternal.map((book, index) => (
                <a key={book.id} className="library-book surface" href={`https://sunnah.com/${book.id}`} target="_blank" rel="noreferrer">
                  <span className="library-book-icon"><BookOpen size={24} /></span>
                  <span className="library-book-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="library-book-copy">
                    <small>{book.category}</small>
                    <strong>{book.title}</strong>
                    <span>{book.author}</span>
                    <em dir="ltr">{book.latin}</em>
                  </span>
                  <span className="library-book-link">تصفّح الكتاب <ExternalLink size={15} /><span className="sr-only">يفتح في نافذة جديدة</span></span>
                </a>
              ))}
            </div>
          ) : (
            <EmptyState title="لم نجد هذا الكتاب" description="جرّب البحث باسم الكتاب أو المؤلف، أو غيّر التصنيف." />
          )}
          <div className="library-notice"><ShieldCheck size={19} /><p>روابط الموسوعات الخارجية تفتح صفحة الكتاب عند توفر الاتصال بالإنترنت.</p></div>
        </>
      )}

      {tab === 'external' ? null : (
        <section className="library-external-section" aria-label="الموسوعات الكاملة">
          <div className="list-caption">
            <div><h2>الكتب والموسوعات الكاملة</h2><p>تصفّح الفهارس الكاملة على sunnah.com</p></div>
            <span>{toArabic(filteredExternal.length)} كتب</span>
          </div>
          <div className="library-grid">
            {filteredExternal.map((book, index) => (
              <a key={book.id} className="library-book surface" href={`https://sunnah.com/${book.id}`} target="_blank" rel="noreferrer">
                <span className="library-book-icon"><BookOpen size={24} /></span>
                <span className="library-book-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="library-book-copy">
                  <small>{book.category}</small>
                  <strong>{book.title}</strong>
                  <span>{book.author}</span>
                  <em dir="ltr">{book.latin}</em>
                </span>
                <span className="library-book-link">تصفّح الكتاب <ExternalLink size={15} /><span className="sr-only">يفتح في نافذة جديدة</span></span>
              </a>
            ))}
          </div>
        </section>
      )}

      <Link className="library-quran-link surface" to="/duas">
        <span><Sparkles size={20} /></span>
        <div><strong>الأدعية والرقية الشرعية</strong><small>تصفّح الأدعية المأثورة والرقية الشرعية كاملة أوفلاين.</small></div>
        <ArrowUpLeft size={19} />
      </Link>
    </div>
  );
}
