import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, BookOpenCheck, BookText, Check, ChevronLeft, ChevronRight, Copy, Download, Headphones, Minus, Pause, Plus, Repeat2, Search, Sparkles, StickyNote, Trash2 } from 'lucide-react';
import { TAFSIR_EDITIONS, TRANSLATION_EDITIONS, readEditionPreference } from '../editions';
import { getLocalAsbabNuzul, getLocalTafsirAyah } from '../tafsirLocal';
import { useApp } from '../store';
import { normalizeArabic, toArabic } from '../lib';
import { mushafPageForVerse, mushafSurahLink } from '../mushaf';
import { EmptyState, FavoriteButton, PageHeading } from '../components/UI';

function SurahNumber({ number }) {
  return <span className="surah-number"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M24 2.5 30 8.3l8.3.4.4 8.3 5.8 7-5.8 6-.4 8.3-8.3.4-6 5.8-6-5.8-8.3-.4-.4-8.3-5.8-6 5.8-7 .4-8.3 8.3-.4L24 2.5Z" stroke="currentColor" strokeWidth="1.2"/></svg><span>{toArabic(number)}</span></span>;
}

const quranTabs = [
  { id: 'surahs', label: 'السور' },
  { id: 'juzs', label: 'الأجزاء' },
  { id: 'verses', label: 'البحث في الآيات' },
];

export function QuranHome() {
  const {
    chapters, juzs, lastRead, quran, ensureQuran, quranError,
    online, mushafOffline, mushafDownloadProgress, downloadMushaf,
    tafsirOffline, tafsirDownloadProgress, downloadTafsir,
  } = useApp();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('surahs');
  const normalized = normalizeArabic(query);
  const lastChapter = chapters.find((chapter) => chapter.id === lastRead?.surah) || chapters[0];
  useEffect(() => { if (tab === 'verses' && !quran) ensureQuran().catch(() => {}); }, [tab, quran, ensureQuran]);
  const filtered = useMemo(() => chapters.filter((chapter) => normalizeArabic(`${chapter.id} ${chapter.name} ${chapter.transliteration}`).includes(normalized)), [chapters, normalized]);
  const filteredJuzs = useMemo(() => juzs.filter((juz) => {
    const chapter = chapters.find((item) => item.id === juz.sura);
    return normalizeArabic(`${juz.index} ${chapter?.name || ''}`).includes(normalized);
  }), [juzs, chapters, normalized]);
  const verseResults = useMemo(() => {
    if (tab !== 'verses' || !quran || normalized.length < 2) return [];
    const matches = [];
    for (const chapter of chapters) {
      for (const verse of quran[String(chapter.id)] || []) {
        if (normalizeArabic(verse.text).includes(normalized)) {
          matches.push({ ...verse, chapterName: chapter.name });
          if (matches.length >= 50) return matches;
        }
      }
    }
    return matches;
  }, [quran, tab, normalized, chapters]);
  const chooseTab = (id) => { setTab(id); setQuery(''); };
  const handleTabKey = (event, index) => {
    let next;
    if (event.key === 'ArrowLeft') next = (index + 1) % quranTabs.length;
    else if (event.key === 'ArrowRight') next = (index - 1 + quranTabs.length) % quranTabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = quranTabs.length - 1;
    else return;
    event.preventDefault();
    chooseTab(quranTabs[next].id);
    document.getElementById(`quran-tab-${quranTabs[next].id}`)?.focus();
  };

  return <div className="inner-page quran-page">
    <PageHeading eyebrow="كَلَامُ اللَّهِ" title="القرآن الكريم" description="اقرأ، تدبّر، واجعل لك من كتاب الله نصيبًا كل يوم." icon={BookOpen}/>
    <Link className="quran-last-read" to={`/quran/${lastChapter.id}?ayah=${lastRead?.ayah || 1}`}>
      <span className="quran-last-read-icon"><BookOpen size={18}/></span>
      <span className="quran-last-read-copy"><small>{lastRead ? 'آخر موضع قراءة' : 'ابدأ رحلتك مع القرآن'}</small><strong>{lastRead ? `سورة ${lastChapter.name} · الآية ${toArabic(lastRead.ayah || 1)}` : 'افتح المصحف وابدأ التلاوة'}</strong></span>
      <ChevronLeft size={18}/>
    </Link>
    <div className="quran-intro-card">
      <div className="quran-intro-text"><span><Sparkles size={14}/> رَتِّلْ وَارْتَقِ</span><h2>خيرُ جليسٍ في كل حين</h2><p>القرآن الكريم كاملًا بالرسم العثماني، مع التفسير الميسّر للعمل دون إنترنت.</p><div className="quran-intro-actions"><Link className="button button-gold" to="/mushaf"><BookOpen size={16}/> افتح المصحف <ArrowLeft size={14}/></Link><Link className="quran-continue-link" to={`/quran/${lastChapter.id}?ayah=${lastRead?.ayah || 1}`}>{lastRead ? 'تابع من الآية' : 'عرض الآيات'}</Link></div>
        <div className="quran-offline-pills">
          {mushafOffline ? (
            <span className="offline-pill is-saved"><Check size={14}/> المصحف أوفلاين</span>
          ) : (
            <button type="button" className="offline-pill" disabled={!online || mushafDownloadProgress !== null} onClick={downloadMushaf}>
              <Download size={14}/> {mushafDownloadProgress !== null ? `المصحف ${toArabic(mushafDownloadProgress)}٪` : 'تحميل المصحف أوفلاين'}
            </button>
          )}
          {tafsirOffline ? (
            <span className="offline-pill is-saved"><Check size={14}/> التفسير أوفلاين</span>
          ) : (
            <button type="button" className="offline-pill" disabled={!online || tafsirDownloadProgress !== null} onClick={downloadTafsir}>
              <Download size={14}/> {tafsirDownloadProgress !== null ? `التفسير ${toArabic(tafsirDownloadProgress)}٪` : 'تحميل التفسير أوفلاين'}
            </button>
          )}
        </div>
      </div>
      <div className="quran-intro-stats"><div><strong>١١٤</strong><span>سورة كريمة</span></div><i/><div><strong>٦٢٣٦</strong><span>آية مباركة</span></div></div>
    </div>
    <div className="quran-practice-row">
      <Link className="quran-practice-promo surface" to="/memorize"><span><Repeat2 size={21}/></span><div><strong>مساحة الحفظ والمراجعة</strong><small>حدّد الآيات، واختر قارئك، وكرّرها كما تحب</small></div><ChevronLeft size={18}/></Link>
      <Link className="quran-practice-promo surface" to="/khatmah"><span><BookOpenCheck size={21}/></span><div><strong>خطة الختمة والورد اليومي</strong><small>حدّد مدة ختمتك وتابع صفحاتك اليومية</small></div><ChevronLeft size={18}/></Link>
    </div>
    <div className="content-toolbar">
      <div className="segmented-control" role="tablist" aria-label="طريقة البحث في القرآن">{quranTabs.map((item, index) => <button type="button" key={item.id} id={`quran-tab-${item.id}`} className={tab === item.id ? 'selected' : ''} role="tab" aria-selected={tab === item.id} aria-controls="quran-tabpanel" tabIndex={tab === item.id ? 0 : -1} onClick={() => chooseTab(item.id)} onKeyDown={(event) => handleTabKey(event, index)}>{item.label}</button>)}</div>
      <label className="field-search"><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tab === 'surahs' ? 'ابحث عن سورة بالاسم أو الرقم...' : tab === 'juzs' ? 'ابحث برقم الجزء أو اسم السورة...' : 'اكتب كلمة للبحث في الآيات...'} aria-label={tab === 'surahs' ? 'بحث عن سورة' : tab === 'juzs' ? 'بحث عن جزء' : 'بحث في الآيات'}/></label>
    </div>
    <div id="quran-tabpanel" role="tabpanel" aria-labelledby={`quran-tab-${tab}`}>
    {tab === 'surahs' ? <>
      <div className="list-caption"><div><h2>سور القرآن الكريم</h2><p>تصفّح السور واختر ما يطمئن قلبك</p></div><span>{toArabic(filtered.length)} سورة</span></div>
      {filtered.length ? <div className="surah-grid">{filtered.map((chapter) => <article className="surah-card surface" key={chapter.id}>
        <Link className="surah-card-link" to={mushafSurahLink(chapter.id)}><SurahNumber number={chapter.id}/><span className="surah-card-name"><strong>{chapter.transliteration || `سورة ${chapter.name}`}</strong><small>{chapter.type === 'meccan' ? 'مكية' : 'مدنية'} <i/> {toArabic(chapter.total_verses)} آية</small></span><span className="surah-card-arabic" lang="ar">{chapter.name}</span></Link><span className="surah-card-end"><FavoriteButton favorite={{ key: `surah-${chapter.id}`, type: 'surah', surah: chapter.id }}/><Link to={mushafSurahLink(chapter.id)} aria-label={`قراءة سورة ${chapter.name}`}><ChevronLeft size={16}/></Link></span>
      </article>)}</div> : <EmptyState title="لم نجد هذه السورة" description="جرّب كتابة اسم السورة بطريقة أخرى."/>}
    </> : tab === 'juzs' ? <>
      <div className="list-caption"><div><h2>أجزاء القرآن الكريم</h2><p>اختر جزءًا لتبدأ القراءة من أول آياته</p></div><span>{toArabic(filteredJuzs.length)} جزءًا</span></div>
      {filteredJuzs.length ? <div className="juz-grid">{filteredJuzs.map((juz) => {
        const chapter = chapters.find((item) => item.id === juz.sura);
        return <Link className="juz-card surface" to={`/quran/${juz.sura}?ayah=${juz.aya}`} key={juz.index}><SurahNumber number={juz.index}/><span><strong>الجزء {toArabic(juz.index)}</strong><small>يبدأ من سورة {chapter?.name} · الآية {toArabic(juz.aya)}</small></span><ChevronLeft size={17}/></Link>;
      })}</div> : <EmptyState title="لم نجد هذا الجزء" description="جرّب البحث برقم الجزء أو اسم السورة."/>}
    </> : <>
      <div className="list-caption"><div><h2>البحث في آيات القرآن</h2><p>ابحث بكلمة أو جزء من آية دون الحاجة للتشكيل</p></div>{normalized.length >= 2 && <span>{toArabic(verseResults.length)} نتيجة{verseResults.length === 50 ? ' كحد أقصى' : ''}</span>}</div>
      {!quran && !quranError ? <EmptyState icon={BookOpen} title="جارٍ تجهيز البحث" description="لحظات ونجهّز لك آيات القرآن الكريم."/> : quranError && !quran ? <EmptyState title="تعذّر تحميل النص" description="حاول إعادة تحميل الصفحة للبحث في الآيات."/> : normalized.length < 2 ? <EmptyState icon={Search} title="ابحث في القرآن الكريم" description="اكتب حرفين على الأقل لتظهر الآيات المطابقة."/> : verseResults.length ? <div className="verse-search-list">{verseResults.map((verse) => <Link to={`/quran/${verse.chapter}?ayah=${verse.verse}`} className="verse-result surface" key={`${verse.chapter}-${verse.verse}`}><span>سورة {verse.chapterName} · الآية {toArabic(verse.verse)}</span><p className="quran-text">{verse.text}</p><ChevronLeft size={16}/></Link>)}</div> : <EmptyState title="لا توجد آيات مطابقة" description="جرّب كلمة أخرى أو تأكد من طريقة الكتابة."/>}
    </>}
    </div>
  </div>;
}

export function QuranReader() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    chapters, getSurah, lastRead, setLastRead, copyText, notify, reciters,
    selectedReciterId, playSurah, playAyah, track, audioPlaying, toggleAudio, settings, updateSettings,
    online, tafsirOffline, tafsirDownloadProgress, downloadTafsir,
    ayahNotes, saveAyahNote, deleteAyahNote,
  } = useApp();
  const number = Number(id);
  const chapter = chapters.find((item) => item.id === number);
  const rawAyah = Number(searchParams.get('ayah'));
  const hasExplicitAyah = searchParams.has('ayah');
  const requestedAyah = Number.isInteger(rawAyah) && rawAyah > 0 && rawAyah <= (chapter?.total_verses || 0) ? rawAyah : 1;
  const [verses, setVerses] = useState(null);
  const [error, setError] = useState(false);
  const [fontSize, setFontSize] = useState(() => settings.quranFontSize || 30);
  const [openTafsir, setOpenTafsir] = useState(null);
  const [openNoteAyah, setOpenNoteAyah] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [tafsirEdition, setTafsirEdition] = useState(() => readEditionPreference('mr1-tafsir-edition', TAFSIR_EDITIONS, settings.defaultTafsir || 'ar.muyassar'));
  const [translationEdition, setTranslationEdition] = useState(() => readEditionPreference('mr1-translation-edition', TRANSLATION_EDITIONS, settings.defaultTranslation || ''));
  const [tafsirCache, setTafsirCache] = useState({});
  const [asbabCache, setAsbabCache] = useState({});
  const [translationCache, setTranslationCache] = useState({});
  const [tafsirRetry, setTafsirRetry] = useState(0);
  const [translationRetry, setTranslationRetry] = useState(0);
  const tafsirKey = `${number}:${openTafsir}:${tafsirEdition}`;
  const asbabKey = `${number}:${openTafsir}`;
  const translationKey = `${number}:${translationEdition}`;
  const tafsir = TAFSIR_EDITIONS.find((item) => item.id === tafsirEdition) || TAFSIR_EDITIONS[0];
  const translation = TRANSLATION_EDITIONS.find((item) => item.id === translationEdition);

  useEffect(() => { setOpenTafsir(null); setOpenNoteAyah(null); }, [number]);
  useEffect(() => {
    if (!chapter || openTafsir === null || asbabCache[asbabKey] !== undefined) return undefined;
    let active = true;
    getLocalAsbabNuzul(number, openTafsir)
      .then((text) => { if (active) setAsbabCache((old) => ({ ...old, [asbabKey]: text || '' })); })
      .catch(() => { if (active) setAsbabCache((old) => ({ ...old, [asbabKey]: '' })); });
    return () => { active = false; };
  }, [chapter, number, openTafsir, asbabKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    try { localStorage.setItem('mr1-tafsir-edition', tafsirEdition); } catch { /* storage unavailable */ }
  }, [tafsirEdition]);
  useEffect(() => {
    try { localStorage.setItem('mr1-translation-edition', translationEdition); } catch { /* storage unavailable */ }
  }, [translationEdition]);

  const changeFontSize = (delta) => {
    setFontSize((prev) => {
      const next = Math.min(46, Math.max(24, prev + delta));
      updateSettings({ quranFontSize: next });
      return next;
    });
  };

  useEffect(() => {
    if (!chapter || openTafsir === null || tafsirCache[tafsirKey]?.status === 'success') return undefined;
    let active = true;

    if (tafsirEdition === 'ar.muyassar') {
      setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'loading' } }));
      getLocalTafsirAyah(number, openTafsir)
        .then((text) => {
          if (!active) return;
          if (typeof text === 'string' && text.length) {
            setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'success', text, local: true } }));
          } else {
            setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'error' } }));
          }
        })
        .catch(() => { if (active) setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'error' } })); });
      return () => { active = false; };
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'loading' } }));
    fetch(`https://api.alquran.cloud/v1/ayah/${number}:${openTafsir}/${tafsirEdition}`, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('Tafsir unavailable'); return response.json(); })
      .then((body) => {
        if (body.code !== 200 || typeof body.data?.text !== 'string' || !body.data.text
          || body.data.numberInSurah !== openTafsir || body.data.surah?.number !== number
          || body.data.edition?.identifier !== tafsirEdition) throw new Error('Invalid tafsir');
        if (active) setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'success', text: body.data.text } }));
      }).catch(() => { if (active) setTafsirCache((old) => ({ ...old, [tafsirKey]: { status: 'error' } })); })
      .finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [number, chapter, openTafsir, tafsirEdition, tafsirRetry]);

  useEffect(() => {
    if (!chapter || !translation || translationCache[translationKey]?.status === 'success') return undefined;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 10000);
    setTranslationCache((old) => ({ ...old, [translationKey]: { status: 'loading' } }));
    fetch(`https://api.alquran.cloud/v1/surah/${number}/${translationEdition}`, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('Translation unavailable'); return response.json(); })
      .then((body) => {
        const data = body.data;
        if (body.code !== 200 || data?.number !== number || data.edition?.identifier !== translationEdition
          || !Array.isArray(data.ayahs) || data.ayahs.length !== chapter.total_verses
          || data.ayahs.some((item, index) => item.numberInSurah !== index + 1 || typeof item.text !== 'string' || !item.text)) throw new Error('Invalid translation');
        if (active) setTranslationCache((old) => ({ ...old, [translationKey]: { status: 'success', verses: data.ayahs.map((item) => item.text) } }));
      }).catch(() => { if (active) setTranslationCache((old) => ({ ...old, [translationKey]: { status: 'error' } })); })
      .finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [number, chapter, translationEdition, translationRetry]);

  const showTafsir = (ayah) => setOpenTafsir((old) => old === ayah ? null : ayah);

  useEffect(() => {
    if (!chapter) return;
    let alive = true;
    setVerses(null); setError(false);
    getSurah(number).then((data) => { if (alive) setVerses(data); }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [number, chapter, getSurah]);

  useEffect(() => {
    if (!chapter) return;
    setLastRead((old) => {
      if (!hasExplicitAyah && old?.surah === number) return old;
      if (old?.surah === number && old?.ayah === requestedAyah) return old;
      return { surah: number, ayah: requestedAyah };
    });
  }, [chapter, number, requestedAyah, hasExplicitAyah, setLastRead]);

  useEffect(() => {
    if (!verses || requestedAyah <= 1) return;
    const frame = window.setTimeout(() => document.getElementById(`ayah-${requestedAyah}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
    return () => window.clearTimeout(frame);
  }, [verses, requestedAyah]);

  if (!chapter) return <EmptyState icon={BookOpen} title="السورة غير موجودة" description="اختر سورة من قائمة القرآن الكريم."><Link className="button button-primary" to="/quran">العودة إلى السور</Link></EmptyState>;
  const reciter = reciters.find((item) => item.id === selectedReciterId) || reciters[0];
  return <div className="inner-page reader-page">
    <div className="backline"><Link to="/quran"><ChevronRight size={17}/> كل السور</Link><span>القرآن الكريم / سورة {chapter.name}</span></div>
    <div className="reader-hero"><div className="reader-hero-ornament" aria-hidden="true"><Sparkles size={23}/></div><span>الْقُرْآنُ الْكَرِيمُ</span><h1>سورة {chapter.name}</h1><p>{chapter.type === 'meccan' ? 'مكية' : 'مدنية'} <i/> {toArabic(chapter.total_verses)} آية <i/> السورة {toArabic(chapter.id)}</p></div>
    <div className="reader-toolbar surface"><div><button onClick={() => changeFontSize(-2)} aria-label="تصغير الخط"><Minus size={17}/></button><span>حجم الخط</span><button onClick={() => changeFontSize(2)} aria-label="تكبير الخط"><Plus size={17}/></button></div><div><FavoriteButton favorite={{ key: `surah-${chapter.id}`, type: 'surah', surah: chapter.id }}/><button className="reader-listen" onClick={() => { if (reciter) playSurah(reciter, number); navigate('/listen'); }}><Headphones size={17}/> استمع للسورة</button></div></div>
    <div className="reader-learning-options surface"><Link to={`/mushaf/${mushafPageForVerse(number, requestedAyah)}?surah=${number}&ayah=${requestedAyah}`}><BookOpen size={17}/> قراءة في المصحف</Link><label>ترجمة المعاني<select aria-label="ترجمة المعاني" value={translationEdition} onChange={(event) => { const val = event.target.value; setTranslationEdition(val); updateSettings({ defaultTranslation: val }); }}><option value="">بدون ترجمة</option>{TRANSLATION_EDITIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><Link to={`/memorize?surah=${number}&from=${requestedAyah}&to=${requestedAyah}`}><Repeat2 size={17}/> الحفظ والتكرار</Link></div>
    {translation && <div className="translation-status" role="status">{translationCache[translationKey]?.status === 'success' ? <>ترجمة المعاني: {translation.label}</> : translationCache[translationKey]?.status === 'error' ? <>تعذّر تحميل الترجمة. <button onClick={() => setTranslationRetry((value) => value + 1)}>إعادة المحاولة</button></> : 'جارٍ تحميل ترجمة المعاني...'}</div>}
    <div className="reader-hint">
      <Sparkles size={15}/> التفسير الميسّر متاح محليًا، وتستطيع تحميله أوفلاين بضغطة واحدة.
      {!tafsirOffline && (
        <button type="button" className="offline-pill" disabled={!online || tafsirDownloadProgress !== null} onClick={downloadTafsir}>
          <Download size={13}/> {tafsirDownloadProgress !== null ? `${toArabic(tafsirDownloadProgress)}٪` : 'تحميل التفسير أوفلاين'}
        </button>
      )}
    </div>
    {error ? <EmptyState icon={BookOpen} title="تعذّر تحميل السورة" description="تحقق من اتصالك وأعد المحاولة."/> : !verses ? <div className="loading-panel">جارٍ تحميل آيات السورة...</div> : <div className="verse-list">{verses.map((verse) => {
      const marked = lastRead?.surah === number && lastRead?.ayah === verse.verse;
      const isPlayingAyah = audioPlaying && track?.kind === 'ayah-single' && track?.surah === number && track?.ayah === verse.verse;
      const noteKey = `${number}:${verse.verse}`;
      const existingNote = ayahNotes?.[noteKey]?.text || '';
      const editingNote = openNoteAyah === verse.verse;
      return <article className={`ayah-card surface ${marked ? 'ayah-marked' : ''}`} id={`ayah-${verse.verse}`} key={verse.verse}>
        <div className="ayah-meta"><SurahNumber number={verse.verse}/><div className="ayah-actions"><button aria-label={`استماع للآية ${toArabic(verse.verse)}`} title="استماع للآية" onClick={() => isPlayingAyah ? toggleAudio() : playAyah(number, verse.verse)}>{isPlayingAyah ? <Pause size={16}/> : <Headphones size={16}/>}</button><button aria-label={`تفسير الآية ${toArabic(verse.verse)}`} aria-expanded={openTafsir === verse.verse} title="تفسير الآية" onClick={() => showTafsir(verse.verse)}><BookText size={17}/></button><button className={existingNote || editingNote ? 'marked' : ''} aria-label={`ملاحظة وتدبّر على الآية ${toArabic(verse.verse)}`} aria-expanded={editingNote} title="ملاحظة وتدبّر" onClick={() => {
          if (editingNote) setOpenNoteAyah(null);
          else { setOpenNoteAyah(verse.verse); setNoteDraft(existingNote); }
        }}><StickyNote size={16}/></button><Link to={`/memorize?surah=${number}&from=${verse.verse}&to=${verse.verse}`} aria-label={`تكرار الآية ${toArabic(verse.verse)}`} title="تكرار الآية"><Repeat2 size={17}/></Link><button aria-label={`نسخ الآية ${toArabic(verse.verse)}`} title="نسخ الآية" onClick={() => copyText(`${verse.text} ۝ ${toArabic(verse.verse)} — سورة ${chapter.name}`)}><Copy size={16}/></button><button className={marked ? 'marked' : ''} aria-label="حفظ موضع القراءة" title="حفظ موضع القراءة" onClick={() => { setLastRead({ surah: number, ayah: verse.verse }); notify('تم حفظ موضع قراءتك'); }}>{marked ? <Check size={17}/> : <BookOpenCheck size={17}/>}</button><FavoriteButton favorite={{ key: `ayah-${number}-${verse.verse}`, type: 'ayah', surah: number, ayah: verse.verse }}/></div></div>
        <p className="ayah-text quran-text" style={{ fontSize: `${fontSize}px` }}>{verse.text} <span className="ayah-end">﴿{toArabic(verse.verse)}﴾</span></p>
        {translation && translationCache[translationKey]?.status === 'success' && <p className="ayah-translation" lang={translation.lang} dir={translation.dir}>{translationCache[translationKey].verses[verse.verse - 1]}</p>}
        {existingNote && !editingNote && (
          <div className="ayah-note-box">
            <div><StickyNote size={14}/> <strong>تدبّرك على الآية</strong></div>
            <p>{existingNote}</p>
            <button type="button" className="text-button" onClick={() => { setOpenNoteAyah(verse.verse); setNoteDraft(existingNote); }}>تعديل الملاحظة</button>
          </div>
        )}
        {editingNote && (
          <form className="ayah-note-editor" onSubmit={(e) => {
            e.preventDefault();
            saveAyahNote(number, verse.verse, noteDraft);
            setOpenNoteAyah(null);
          }}>
            <label>
              <span>أضف ملاحظة أو تدبّرًا على الآية {toArabic(verse.verse)}</span>
              <textarea
                rows={3}
                maxLength={800}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="اكتب خاطرة أو معنى استوقفك..."
              />
            </label>
            <div className="ayah-note-actions">
              <button type="submit" className="button button-primary button-compact">حفظ الملاحظة</button>
              <button type="button" className="button button-secondary button-compact" onClick={() => setOpenNoteAyah(null)}>إلغاء</button>
              {existingNote && (
                <button type="button" className="button button-secondary button-compact" onClick={() => { deleteAyahNote(number, verse.verse); setOpenNoteAyah(null); }}>
                  <Trash2 size={13}/> حذف
                </button>
              )}
            </div>
          </form>
        )}
        {openTafsir === verse.verse && <div className="tafsir-panel"><div className="tafsir-heading"><BookText size={16}/><strong>{tafsir.label}</strong><span>{tafsir.id === 'ar.muyassar' ? 'محلي · يعمل بدون إنترنت' : tafsir.author}</span></div><label className="tafsir-select">اختر التفسير<select aria-label="اختر التفسير" value={tafsirEdition} onChange={(event) => { const val = event.target.value; setTafsirEdition(val); updateSettings({ defaultTafsir: val }); }}>{TAFSIR_EDITIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><div className="tafsir-body" aria-live="polite">{tafsirCache[tafsirKey]?.status === 'success' ? <p>{tafsirCache[tafsirKey].text}</p> : tafsirCache[tafsirKey]?.status === 'error' ? <p>تعذّر تحميل التفسير. تحقق من اتصالك بالإنترنت. <button onClick={() => setTafsirRetry((value) => value + 1)}>إعادة المحاولة</button></p> : <p>جارٍ تحميل التفسير...</p>}{asbabCache[asbabKey] && <p className="asbab-box"><strong>سبب النزول:</strong> {asbabCache[asbabKey]}</p>}</div></div>}
      </article>;
    })}</div>}
    <div className="reader-pagination"><span>{chapter.id > 1 && <Link to={`/quran/${chapter.id - 1}`}><ChevronRight size={16}/> السورة السابقة</Link>}</span><Link to="/quran">فهرس السور</Link><span>{chapter.id < 114 && <Link to={`/quran/${chapter.id + 1}`}>السورة التالية <ChevronLeft size={16}/></Link>}</span></div>
  </div>;
}
