import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronLeft, ChevronRight, Info, Minus, MoveHorizontal, Pause, Play, Plus } from 'lucide-react';
import { useApp } from '../store';
import { mushafPages } from '../data';
import { juzForPage, mushafPageForVerse, mushafSurahLink } from '../mushaf';
import { toArabic } from '../lib';
import { EmptyState } from '../components/UI';
import layout from '../content/mushaf-lines.json';

// A cold production load can resolve document.fonts.ready before the browser
// has discovered a newly mounted page's fonts. Explicitly request both faces
// used in line measurement, then wait for the rest of the used fonts too.
function readyMushafFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all([
    document.fonts.load('400 16px "Amiri Quran Text"', 'بِسْمِ ٱللَّهِ ۖ'),
    document.fonts.load('700 12px "Cairo"', '١٢٣٤٥٦٧٨٩'),
  ]).then(() => document.fonts.ready);
}

function VerseMark({ chapter, verse }) {
  return <Link className="mushaf-verse-mark" to={`/quran/${chapter.id}?ayah=${verse}`}
    title={`تفاصيل الآية ${toArabic(verse)} من سورة ${chapter.name}`}
    aria-label={`افتح الآية ${toArabic(verse)} من سورة ${chapter.name}`}><b aria-hidden="true" data-number={toArabic(verse)}/></Link>;
}

// Keep a separated pause sign with its preceding word when an enlarged or
// unusually long line needs to wrap. The text nodes concatenate verbatim.
function QuranWords({ text, marker }) {
  const pieces = [];
  const pattern = /(\S+(?:[ \t]+[\u06d6-\u06dc]+)*)([ \t]*)/gu;
  const matches = Array.from(text.matchAll(pattern));
  let offset = 0;
  matches.forEach((match, index) => {
    if (match.index > offset) pieces.push(text.slice(offset, match.index));
    const isLast = index === matches.length - 1;
    if (marker && isLast) {
      pieces.push(<span className="mushaf-word-end" key={match.index}><span className="mushaf-word">{match[1]}</span>{match[2]}{marker}</span>);
    } else {
      pieces.push(<React.Fragment key={match.index}><span className="mushaf-word">{match[1]}</span>{match[2]}</React.Fragment>);
    }
    offset = match.index + match[0].length;
  });
  if (offset < text.length) pieces.push(text.slice(offset));
  if (marker && !matches.length) pieces.push(marker);
  return pieces;
}

function PageLine({ entries, width, quran, chapters, selectedSurah }) {
  const first = entries[0];
  if (first[0] === 'h') {
    const chapter = chapters[first[1] - 1];
    return <div className="mushaf-line mushaf-heading-line"><h2 id={`mushaf-surah-${chapter.id}`} className={`mushaf-surah-heading ${selectedSurah === chapter.id ? 'mushaf-heading-selected' : ''}`}><span aria-hidden="true">۞</span><strong>سُورَةُ {chapter.name}</strong><span aria-hidden="true">۞</span></h2></div>;
  }
  if (first[0] === 'b') {
    const verse = quran[String(first[1])][0];
    return <div className="mushaf-line mushaf-basmala quran-text"><span data-basmala-surah={first[1]}>{verse.text.slice(0, first[2])}</span></div>;
  }
  return <div className="mushaf-line mushaf-text-line quran-text" style={{ '--line-width': `${width / 10}%` }}><span className="mushaf-line-content">{entries.map((entry, index) => {
    const [, surah, ayah, start, end, marker] = entry;
    const verse = quran[String(surah)][ayah - 1];
    const chapter = chapters[surah - 1];
    return <React.Fragment key={`${surah}-${ayah}-${start}-${index}`}><span data-verse={`${surah}:${ayah}`}><QuranWords text={verse.text.slice(start, end)} marker={marker === 1 ? <VerseMark chapter={chapter} verse={ayah}/> : null}/></span></React.Fragment>;
  })}</span></div>;
}

export default function Mushaf() {
  const { page: pageParam } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { chapters, quran, quranError, ensureQuran, lastRead, setLastRead, track, audioPlaying, toggleAudio } = useApp();
  const page = pageParam === undefined ? mushafPageForVerse(lastRead?.surah || 1, lastRead?.ayah || 1) : Number(pageParam);
  const valid = Number.isInteger(page) && page >= 1 && page <= mushafPages.length && (pageParam === undefined || /^\d+$/.test(pageParam));
  const [pageInput, setPageInput] = useState(String(valid ? page : 1));
  const [zoom, setZoom] = useState(1);
  const [inputError, setInputError] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [turnDirection, setTurnDirection] = useState('next');
  const pointer = useRef(null);
  const paperRef = useRef(null);
  const workspaceRef = useRef(null);
  const requestedSurah = Number(searchParams.get('surah'));
  const hasRequestedAyah = searchParams.has('ayah');
  const requestedAyah = hasRequestedAyah ? Number(searchParams.get('ayah')) : 1;
  const selectedChapter = chapters.find((chapter) => chapter.id === requestedSurah);
  const selectedOnPage = valid && selectedChapter && Number.isInteger(requestedAyah) && requestedAyah >= 1
    && requestedAyah <= selectedChapter.total_verses && mushafPageForVerse(requestedSurah, requestedAyah) === page;
  // The bare /mushaf route resumes the saved verse as well as its page.
  const resumeChapter = pageParam === undefined ? chapters.find((item) => item.id === lastRead?.surah) : null;
  const resumeAyah = Number(lastRead?.ayah);
  const canResume = resumeChapter && Number.isInteger(resumeAyah) && resumeAyah >= 1
    && resumeAyah <= resumeChapter.total_verses && mushafPageForVerse(resumeChapter.id, resumeAyah) === page;
  const focusedSurah = selectedOnPage ? requestedSurah : canResume ? resumeChapter.id : null;
  const focusedAyah = selectedOnPage ? requestedAyah : canResume ? resumeAyah : null;
  const focusVerse = focusedAyah > 1 && (hasRequestedAyah || canResume);

  useEffect(() => { ensureQuran().catch(() => {}); }, [ensureQuran]);
  useEffect(() => { if (valid) { setPageInput(String(page)); setInputError(false); } }, [page, valid]);
  useEffect(() => {
    if (!valid) return;
    const first = mushafPages[page - 1];
    setLastRead((previous) => {
      if (selectedOnPage) {
        if (previous?.surah === requestedSurah && previous?.ayah === requestedAyah) return previous;
        return { surah: requestedSurah, ayah: requestedAyah };
      }
      if (previous && mushafPageForVerse(previous.surah, previous.ayah) === page) return previous;
      return { surah: first.sura, ayah: first.aya };
    });
  }, [page, valid, requestedSurah, requestedAyah, selectedOnPage, setLastRead]);

  const turnPage = useCallback((direction) => {
    const target = page + direction;
    if (!valid || target < 1 || target > mushafPages.length) return;
    setTurnDirection(direction > 0 ? 'next' : 'previous');
    navigate(`/mushaf/${target}`);
  }, [page, valid, navigate]);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || /^(INPUT|SELECT|TEXTAREA)$/u.test(event.target?.tagName || '') || event.target?.isContentEditable) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); turnPage(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); turnPage(-1); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [turnPage]);

  // Each stored boundary is a real word boundary. Fit a line horizontally only
  // when the screen/font needs it; never clip, hide or rewrite Quranic text.
  useLayoutEffect(() => {
    const paper = paperRef.current;
    if (!paper || !quran || !valid) return undefined;
    let active = true;
    const fit = () => {
      if (!active) return;
      paper.querySelectorAll('.mushaf-text-line').forEach((line) => {
        const content = line.querySelector('.mushaf-line-content');
        if (!content) return;
        line.classList.remove('mushaf-wrap-line');
        content.style.setProperty('--line-fit', '1');
        if (zoom > 1) return; // enlarged type reflows instead of being squeezed smaller
        const width = line.clientWidth;
        const natural = content.scrollWidth;
        const scale = width && natural ? Math.min(1, width / natural) : 1;
        if (scale < 0.72) line.classList.add('mushaf-wrap-line');
        else content.style.setProperty('--line-fit', String(scale));
      });
    };
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(paper);
    window.addEventListener('resize', fit);
    readyMushafFonts().then(fit, fit);
    return () => { active = false; observer?.disconnect(); window.removeEventListener('resize', fit); };
  }, [page, quran, valid, zoom]);

  // Page turns start at the top. A selected or resumed verse, however, should
  // remain visible even when the paper needs to scroll on a small screen.
  // Recheck once after the font is ready, without overriding a user's scroll.
  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    const paper = paperRef.current;
    if (!workspace || !paper || !quran || !valid) return undefined;
    const position = () => {
      workspace.scrollTop = 0;
      if (!focusedSurah || workspace.scrollHeight <= workspace.clientHeight) return;
      const heading = paper.querySelector(`#mushaf-surah-${focusedSurah}`);
      const verse = paper.querySelector(`[data-verse="${focusedSurah}:${focusedAyah}"]`);
      const target = focusVerse ? verse : heading || verse;
      if (target) {
        const distance = target.getBoundingClientRect().top - workspace.getBoundingClientRect().top - 18;
        workspace.scrollTop = Math.max(0, distance);
      }
    };
    position();
    const initialScroll = workspace.scrollTop;
    let active = true;
    if (focusedSurah) {
      const reposition = () => { if (active && workspace.scrollTop === initialScroll) position(); };
      readyMushafFonts().then(reposition, reposition);
    }
    return () => { active = false; };
  }, [page, quran, valid, focusedSurah, focusedAyah, focusVerse]);

  const onPointerDown = (event) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)
      || event.target.closest('a, button, input, select, textarea, summary')) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture can be unavailable */ }
  };
  const onPointerMove = (event) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      start.horizontal = true;
      event.currentTarget.style.setProperty('--page-drag', `${Math.max(-18, Math.min(18, dx * 0.08))}px`);
      event.currentTarget.classList.add('mushaf-dragging');
    }
  };
  const onPointerEnd = (event, cancelled = false) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    pointer.current = null;
    event.currentTarget.style.removeProperty('--page-drag');
    event.currentTarget.classList.remove('mushaf-dragging');
    if (cancelled) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const threshold = Math.max(55, Math.min(90, event.currentTarget.clientWidth * 0.15));
    if (start.horizontal && Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.25) {
      event.preventDefault();
      // In a right-to-left mushaf, a swipe to the right reveals the next page.
      turnPage(dx > 0 ? 1 : -1);
    }
  };

  const goToPage = (event) => {
    event.preventDefault();
    const digits = pageInput.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
      .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
    const value = Number(digits);
    if (!Number.isInteger(value) || value < 1 || value > mushafPages.length || !/^\d+$/.test(digits)) {
      setInputError(true);
      return;
    }
    setTurnDirection(value >= page ? 'next' : 'previous');
    navigate(`/mushaf/${value}`);
  };
  const retry = async () => {
    setRetrying(true);
    try { await ensureQuran(); } catch { /* retry message remains visible */ } finally { setRetrying(false); }
  };

  if (!valid) return <div className="mushaf-invalid"><EmptyState icon={BookOpen} title="هذه الصفحة غير موجودة" description="اختر صفحة بين ١ و٦٠٤."><Link className="button button-primary" to="/mushaf/1">العودة لبداية المصحف</Link><Link className="button button-secondary" to="/quran">فهرس السور</Link></EmptyState></div>;
  const first = mushafPages[page - 1];
  const chapter = selectedOnPage ? selectedChapter : canResume ? resumeChapter : chapters[first.sura - 1];
  const lines = layout.pages[page - 1].map((entries, index) => ({ entries, width: layout.widths[page - 1][index] })).filter(({ entries }) => entries.length);
  return <div className="immersive-reader">
    <header className="mushaf-topbar">
      <Link className="mushaf-exit" to="/quran" aria-label="العودة إلى فهرس السور"><ChevronRight size={20}/><span>فهرس السور</span></Link>
      <div className="mushaf-current"><span>الْمُصْحَفُ الشَّرِيف</span><label><span className="sr-only">الانتقال إلى سورة في المصحف</span><select aria-label="الانتقال إلى سورة في المصحف" value={chapter.id} onChange={(event) => {
        const surah = Number(event.target.value);
        setTurnDirection(mushafPageForVerse(surah, 1) >= page ? 'next' : 'previous');
        navigate(mushafSurahLink(surah));
      }}>{chapters.map((item) => <option key={item.id} value={item.id}>سورة {item.name}</option>)}</select></label></div>
      <div className="mushaf-top-actions">
        {track && <button type="button" onClick={toggleAudio} aria-label={audioPlaying ? 'إيقاف التلاوة مؤقتًا' : 'تشغيل التلاوة'} title={audioPlaying ? 'إيقاف التلاوة مؤقتًا' : 'تشغيل التلاوة'}>{audioPlaying ? <Pause size={17}/> : <Play size={17}/>}</button>}
        <div className="mushaf-size-control" aria-label="حجم خط المصحف"><button type="button" onClick={() => setZoom((size) => Math.max(0.85, Math.round((size - 0.1) * 100) / 100))} disabled={zoom <= 0.85} aria-label="تصغير خط المصحف" title="تصغير الخط"><Minus size={16}/></button><span aria-hidden="true">ع</span><button type="button" onClick={() => setZoom((size) => Math.min(1.35, Math.round((size + 0.1) * 100) / 100))} disabled={zoom >= 1.35} aria-label="تكبير خط المصحف" title="تكبير الخط"><Plus size={16}/></button></div>
        <details className="mushaf-about"><summary aria-label="معلومات المصحف" title="معلومات المصحف"><Info size={18}/></summary><div className="mushaf-about-panel"><strong>قراءة هادئة، صفحةً صفحة</strong><p>اسحب إلى اليمين للصفحة التالية، وإلى اليسار للسابقة. ويمكنك استخدام الأسهم أو أزرار التنقل.</p><p>اضغط رقم أي آية لفتح التفسير والنسخ والحفظ. قد يتطلب تكبير الخط أو التفاف سطر طويل تمرير الصفحة.</p><p>النص العثماني من <a href="https://tanzil.net" target="_blank" rel="noreferrer">مشروع تنزيل</a>، وتوزيع الكلمات مستمد من إصدار المدينة ١٤٠٥هـ عبر <a href="https://github.com/tarekeldeeb/quran-madina-html" target="_blank" rel="noreferrer">Quran Madina HTML</a>. الخط والتنسيق ليسا صورة مطابقة للمصحف المطبوع.</p><a href="/licenses/MUSHAF-LAYOUT-SOURCE.txt" target="_blank" rel="noreferrer">المصادر والتراخيص</a></div></details>
      </div>
    </header>
    <div className="mushaf-progress" aria-hidden="true"><span style={{ width: `${page / mushafPages.length * 100}%` }}/></div>
    <div className="mushaf-workspace" ref={workspaceRef}>
      {!quran && (quranError && !retrying ? <div className="mushaf-load-state"><EmptyState icon={BookOpen} title="تعذّر تحميل المصحف" description="حاول تحميل صفحات القرآن مرة أخرى."><button className="button button-primary" onClick={retry}>إعادة المحاولة</button></EmptyState></div> : <div className="mushaf-loading" role="status">جارٍ تجهيز صفحة المصحف...</div>)}
      {quran && <article key={page} ref={paperRef} className={`mushaf-paper ${page <= 2 ? 'mushaf-opening' : ''} ${zoom > 1 ? 'mushaf-enlarged' : ''} mushaf-turn-${turnDirection}`} style={{ '--mushaf-zoom': zoom }} data-page={page} aria-label={`صفحة المصحف ${toArabic(page)}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={(event) => onPointerEnd(event)} onPointerCancel={(event) => onPointerEnd(event, true)}>
        <div className="mushaf-frame">
          <div className="mushaf-paper-header"><span>الجزء {toArabic(juzForPage(page))}</span><span className="mushaf-paper-symbol" aria-hidden="true">✦</span><span>سورة {chapters[first.sura - 1].name}</span></div>
          <div className="mushaf-page-body">{lines.map(({ entries, width }, index) => <PageLine entries={entries} width={width} quran={quran} chapters={chapters} selectedSurah={focusedSurah} key={index}/>)}</div>
          <div className="mushaf-paper-footer"><span aria-hidden="true">✧</span><strong>{toArabic(page)}</strong><span aria-hidden="true">✧</span></div>
        </div>
      </article>}
    </div>
    <div className="mushaf-bottom">
      <p className="mushaf-swipe-hint"><MoveHorizontal size={15} aria-hidden="true"/> اسحب لتقليب الصفحات</p>
      <nav className="mushaf-pagination" aria-label="التنقل بين صفحات المصحف">
        <button type="button" onClick={() => turnPage(-1)} disabled={page === 1} aria-label="الصفحة السابقة"><ChevronRight size={18}/><span>السابقة</span></button>
        <form onSubmit={goToPage}><label htmlFor="page-number">صفحة</label><input id="page-number" type="text" inputMode="numeric" value={pageInput} aria-invalid={inputError} aria-describedby={inputError ? 'page-input-error' : undefined} onChange={(event) => { setPageInput(event.target.value); setInputError(false); }}/><span>من ٦٠٤</span><button type="submit">انتقل</button></form>
        <button type="button" onClick={() => turnPage(1)} disabled={page === mushafPages.length} aria-label="الصفحة التالية"><span>التالية</span><ChevronLeft size={18}/></button>
      </nav>
      {inputError && <p className="mushaf-input-error" id="page-input-error" role="alert">أدخل رقم صفحة صحيحًا من ١ إلى ٦٠٤.</p>}
    </div>
    <div className="sr-only" role="status" aria-live="polite">صفحة {toArabic(page)} من ٦٠٤، سورة {chapter.name}</div>
  </div>;
}
