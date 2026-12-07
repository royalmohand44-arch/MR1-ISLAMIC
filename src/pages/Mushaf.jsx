import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../store';
import { mushafPages } from '../data';
import { juzForPage, mushafPageForVerse } from '../mushaf';
import { toArabic } from '../lib';
import { EmptyState, ThemeToggle } from '../components/UI';
import layout from '../content/mushaf-lines.json';

const juzNames = [
  'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
  'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون',
];

// Font discovery can finish after a cold page mount. Explicitly load both the
// reading face and its two-word fallback before measuring the lines again.
function readyMushafFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all([
    document.fonts.load('400 16px "QMH Madina"', 'بِسْمِ ٱللَّهِ ۖ'),
    document.fonts.load('400 16px "Amiri Quran Text"', 'مَجْر۪ىٰهَا تَأْمَ۫نَّا'),
    document.fonts.load('700 12px "Cairo"', '١٢٣٤٥٦٧٨٩'),
  ]).then(() => document.fonts.ready);
}

function VerseMark({ chapter, verse }) {
  return <Link className="mushaf-verse-mark" to={`/quran/${chapter.id}?ayah=${verse}`}
    title={`تفاصيل الآية ${toArabic(verse)} من سورة ${chapter.name}`}
    aria-label={`افتح الآية ${toArabic(verse)} من سورة ${chapter.name}`}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.2 15.7 3.8 20.2 3.8 20.2 8.3 22.8 12 20.2 15.7 20.2 20.2 15.7 20.2 12 22.8 8.3 20.2 3.8 20.2 3.8 15.7 1.2 12 3.8 8.3 3.8 3.8 8.3 3.8Z"/><path d="M12 3.4 15 5.5 18.5 5.5 18.5 9 20.6 12 18.5 15 18.5 18.5 15 18.5 12 20.6 9 18.5 5.5 18.5 5.5 15 3.4 12 5.5 9 5.5 5.5 9 5.5Z"/></svg>
    <b aria-hidden="true" data-number={toArabic(verse)}/>
  </Link>;
}

// The two combining signs U+06EA and U+06EB are not in the Madina font. Use
// the complete Amiri Quran face for those whole words so the original marks
// stay attached to their letters. Keep spaces and all text nodes verbatim.
function QuranWords({ text, marker }) {
  const pieces = [];
  const pattern = /(\S+(?:[ \t]+[\u06d6-\u06dc]+)*)([ \t]*)/gu;
  const matches = Array.from(text.matchAll(pattern));
  let offset = 0;
  matches.forEach((match, index) => {
    if (match.index > offset) pieces.push(text.slice(offset, match.index));
    const wordClass = /[\u06ea\u06eb]/u.test(match[1]) ? 'mushaf-word mushaf-word-fallback' : 'mushaf-word';
    const isLast = index === matches.length - 1;
    if (marker && isLast) {
      pieces.push(<span className="mushaf-word-end" key={match.index}><span className={wordClass}>{match[1]}</span>{match[2]}{marker}</span>);
    } else {
      pieces.push(<React.Fragment key={match.index}><span className={wordClass}>{match[1]}</span>{match[2]}</React.Fragment>);
    }
    offset = match.index + match[0].length;
  });
  if (offset < text.length) pieces.push(text.slice(offset));
  if (marker && !matches.length) pieces.push(marker);
  return pieces;
}

function PageLine({ entries, width, quran, chapters, selectedSurah, repeatedHeading = false }) {
  const first = entries[0];
  if (first[0] === 'h') {
    const chapter = chapters[first[1] - 1];
    return <div className="mushaf-line mushaf-heading-line"><h2 id={`mushaf-surah-${chapter.id}`} data-repeated-heading={repeatedHeading || undefined} className={`mushaf-surah-heading ${selectedSurah === chapter.id ? 'mushaf-heading-selected' : ''}`}><span aria-hidden="true">۞</span><strong>سُورَةُ {chapter.name}</strong><span aria-hidden="true">۞</span></h2></div>;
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

function PageOrnament({ page }) {
  return <span className="mushaf-page-ornament" aria-hidden="true">
    <svg viewBox="0 0 64 28" aria-hidden="true"><path d="M8 14C8 7 18 3 32 3s24 4 24 11-10 11-24 11S8 21 8 14Z"/><path d="M12 14c0-5.2 8.2-8.5 20-8.5S52 8.8 52 14s-8.2 8.5-20 8.5S12 19.2 12 14Z"/><path d="M7 8 3 14l4 6m50-12 4 6-4 6M3 10 1 14l2 4m58-8 2 4-2 4"/></svg>
    <b aria-hidden="true">{toArabic(page)}</b>
  </span>;
}

export default function Mushaf() {
  const { page: pageParam } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { chapters, quran, quranError, ensureQuran, lastRead, setLastRead } = useApp();
  const page = pageParam === undefined ? mushafPageForVerse(lastRead?.surah || 1, lastRead?.ayah || 1) : Number(pageParam);
  const valid = Number.isInteger(page) && page >= 1 && page <= mushafPages.length && (pageParam === undefined || /^\d+$/.test(pageParam));
  const [retrying, setRetrying] = useState(false);
  const pointer = useRef(null);
  const suppressClick = useRef(false);
  const paperRef = useRef(null);
  const workspaceRef = useRef(null);
  const spacerRef = useRef(null);
  const requestedSurah = Number(searchParams.get('surah'));
  const requestedAyah = searchParams.has('ayah') ? Number(searchParams.get('ayah')) : 1;
  const selectedChapter = chapters.find((chapter) => chapter.id === requestedSurah);
  const selectedOnPage = !!(valid && selectedChapter && Number.isInteger(requestedAyah) && requestedAyah >= 1
    && requestedAyah <= selectedChapter.total_verses && mushafPageForVerse(requestedSurah, requestedAyah) === page);
  // The bare /mushaf route resumes the saved verse as well as its page.
  const resumeChapter = pageParam === undefined ? chapters.find((item) => item.id === lastRead?.surah) : null;
  const resumeAyah = Number(lastRead?.ayah);
  const canResume = !!(resumeChapter && Number.isInteger(resumeAyah) && resumeAyah >= 1
    && resumeAyah <= resumeChapter.total_verses && mushafPageForVerse(resumeChapter.id, resumeAyah) === page);
  const focusedSurah = selectedOnPage ? requestedSurah : canResume ? resumeChapter.id : null;
  const focusedAyah = selectedOnPage ? requestedAyah : canResume ? resumeAyah : null;
  const focusVerse = focusedAyah > 1;
  const lines = valid ? layout.pages[page - 1].map((entries, index) => ({ entries, width: layout.widths[page - 1][index] })).filter(({ entries }) => entries.length) : [];
  // In some printed pages a surah heading is the last line of the preceding
  // page, while its basmala and first verse are on this page. Repeat only that
  // heading on a focused entry; never move, duplicate or change Quran text.
  const repeatedHeading = !!(focusedSurah && focusedAyah === 1
    && !lines.some(({ entries }) => entries[0][0] === 'h' && entries[0][1] === focusedSurah)
    && layout.pages[page - 2]?.some((entries) => entries[0]?.[0] === 'h' && entries[0][1] === focusedSurah));

  useEffect(() => { ensureQuran().catch(() => {}); }, [ensureQuran]);
  useEffect(() => {
    if (!valid) return;
    const first = mushafPages[page - 1];
    setLastRead((previous) => {
      if (selectedOnPage) {
        if (previous?.surah === requestedSurah && previous?.ayah === requestedAyah) return previous;
        return { surah: requestedSurah, ayah: requestedAyah };
      }
      const oldChapter = chapters.find((item) => item.id === previous?.surah);
      if (oldChapter && Number.isInteger(previous?.ayah) && previous.ayah >= 1 && previous.ayah <= oldChapter.total_verses
        && mushafPageForVerse(previous.surah, previous.ayah) === page) return previous;
      return { surah: first.sura, ayah: first.aya };
    });
  }, [chapters, page, valid, requestedSurah, requestedAyah, selectedOnPage, setLastRead]);

  const turnPage = useCallback((direction) => {
    const target = page + direction;
    if (!valid || target < 1 || target > mushafPages.length) return;
    navigate(`/mushaf/${target}`);
  }, [page, valid, navigate]);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || /^(INPUT|SELECT|TEXTAREA)$/u.test(event.target?.tagName || '') || event.target?.isContentEditable) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); turnPage(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); turnPage(-1); }
      if (event.key === 'Escape') { event.preventDefault(); navigate('/quran'); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [turnPage, navigate]);

  // Each boundary is a real word boundary. Fit a line horizontally only when
  // needed; wrap rather than squeezing it so far that it becomes unreadable.
  useLayoutEffect(() => {
    const paper = paperRef.current;
    if (!paper || !quran || !valid) return undefined;
    let active = true;
    const fit = () => {
      if (!active) return;
      const lines = [...paper.querySelectorAll('.mushaf-text-line')];
      paper.style.setProperty('--page-font-fit', '1');
      lines.forEach((line) => {
        line.classList.remove('mushaf-wrap-line');
        line.querySelector('.mushaf-line-content')?.style.setProperty('--line-fit', '1');
      });
      // A few long printed lines need only a small page-wide reduction to fit.
      // Prefer that to an extra visual line, while keeping a legible minimum;
      // unusually large type still wraps and can be scrolled instead.
      const scaleFor = (line) => {
        const content = line.querySelector('.mushaf-line-content');
        return line.clientWidth && content?.scrollWidth ? Math.min(1, line.clientWidth / content.scrollWidth) : 1;
      };
      const tightest = Math.min(1, ...lines.map(scaleFor));
      const baseFont = lines.length ? parseFloat(getComputedStyle(lines[0]).fontSize) : 0;
      if (tightest < 0.72 && baseFont) {
        const pageFit = Math.min(1, Math.max(0.85, 18 / baseFont, tightest / 0.74));
        paper.style.setProperty('--page-font-fit', String(pageFit));
      }
      lines.forEach((line) => {
        const content = line.querySelector('.mushaf-line-content');
        if (!content) return;
        const scale = scaleFor(line);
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
  }, [page, quran, valid, repeatedHeading]);

  // A chosen surah can start halfway down a page that otherwise fits on the
  // screen. Give the scrollport just enough trailing space to align its heading
  // below the quiet sticky labels. Earlier lines remain available by scrolling
  // up. Reposition after font/viewport changes only until the user scrolls.
  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    const paper = paperRef.current;
    const spacer = spacerRef.current;
    if (!workspace || !paper || !spacer || !quran || !valid) return undefined;
    let active = true;
    let userMoved = false;
    let frame = 0;
    const position = () => {
      spacer.style.height = '0px';
      workspace.scrollTop = 0;
      if (focusedSurah) {
        const header = paper.querySelector('.mushaf-paper-header');
        const heading = paper.querySelector(`#mushaf-surah-${focusedSurah}`);
        const verse = paper.querySelector(`[data-verse="${focusedSurah}:${focusedAyah}"]`);
        const target = focusVerse ? verse : heading || verse;
        const line = target?.closest('.mushaf-line');
        if (header && line) {
          // Align a selected surah heading with the header edge so remnants of
          // the preceding line do not peek out above it. Verse text needs a
          // little breathing room for its taller Arabic glyphs.
          const inset = focusVerse || !heading ? 10 : 0;
          const distance = () => Math.max(0, line.getBoundingClientRect().top - header.getBoundingClientRect().bottom - inset);
          let extra = 0;
          // The body may release some of its flexible height as the spacer
          // grows, so recalculate the remaining scroll distance after layout.
          for (let attempt = 0; attempt < 4; attempt += 1) {
            const deficit = distance() - Math.max(0, workspace.scrollHeight - workspace.clientHeight);
            if (deficit <= 0) break;
            extra += Math.ceil(deficit) + 2;
            spacer.style.height = `${extra}px`;
          }
          workspace.scrollTop = distance();
        }
      }
    };
    // Font loading may itself clamp scrollTop as wrapped lines become shorter;
    // that is not a user scroll. Track input, not programmatic scroll events.
    const onUserInput = () => { userMoved = true; };
    const schedulePosition = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => { if (active && !userMoved) position(); });
    };
    position();
    const observer = focusedSurah && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedulePosition) : null;
    if (focusedSurah) {
      // Fitting may wrap a line above the target after the first layout.
      observer?.observe(paper.querySelector('.mushaf-page-body'));
      workspace.addEventListener('pointerdown', onUserInput, { passive: true });
      workspace.addEventListener('wheel', onUserInput, { passive: true });
      window.addEventListener('keydown', onUserInput);
      readyMushafFonts().then(schedulePosition, schedulePosition);
      window.addEventListener('resize', schedulePosition);
    }
    return () => {
      active = false;
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      workspace.removeEventListener('pointerdown', onUserInput);
      workspace.removeEventListener('wheel', onUserInput);
      window.removeEventListener('keydown', onUserInput);
      window.removeEventListener('resize', schedulePosition);
    };
  }, [page, quran, valid, focusedSurah, focusedAyah, focusVerse, repeatedHeading]);

  const onPointerDown = (event) => {
    // Mouse users can select/copy text normally and use the page edges or keys.
    if (!event.isPrimary || event.pointerType === 'mouse'
      || event.target.closest('button, input, select, textarea, summary')) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
    // Preserve a normal tap on a verse link, but allow a swipe that starts on it.
    // Touch pointers are implicitly captured by their original target.
    if (!event.target.closest('a')) {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture can be unavailable */ }
    }
  };
  const onPointerMove = (event) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25) start.horizontal = true;
  };
  const onPointerEnd = (event, cancelled = false) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    pointer.current = null;
    if (cancelled) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const threshold = Math.max(55, Math.min(90, event.currentTarget.clientWidth * 0.15));
    if (start.horizontal && Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.25) {
      event.preventDefault();
      suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 0);
      // In a right-to-left mushaf, a swipe to the right reveals the next page.
      turnPage(dx > 0 ? 1 : -1);
    }
  };
  const onClickCapture = (event) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const retry = async () => {
    setRetrying(true);
    try { await ensureQuran(); } catch { /* retry message remains visible */ } finally { setRetrying(false); }
  };

  if (!valid) return <div className="mushaf-invalid"><EmptyState icon={BookOpen} title="هذه الصفحة غير موجودة" description="اختر صفحة بين ١ و٦٠٤."><Link className="button button-primary" to="/mushaf/1">العودة لبداية المصحف</Link><Link className="button button-secondary" to="/quran">فهرس السور</Link></EmptyState></div>;
  const first = mushafPages[page - 1];
  const chapter = focusedSurah ? chapters[focusedSurah - 1] : chapters[first.sura - 1];
  return <div className="immersive-reader">
    <p className="sr-only" id="mushaf-instructions">اسحب يمينًا للصفحة التالية ويسارًا للسابقة، أو استخدم مفاتيح الأسهم. اضغط اسم السورة للعودة إلى الفهرس، ورقم الآية لتفاصيلها.</p>
    <nav className="mushaf-screen-navigation" aria-label="التنقل بين صفحات المصحف">
      <button type="button" className="mushaf-page-turn mushaf-page-previous" onClick={() => turnPage(-1)} disabled={page === 1} aria-label="الصفحة السابقة" title="الصفحة السابقة"><ChevronRight size={22} aria-hidden="true"/></button>
      <button type="button" className="mushaf-page-turn mushaf-page-next" onClick={() => turnPage(1)} disabled={page === mushafPages.length} aria-label="الصفحة التالية" title="الصفحة التالية"><ChevronLeft size={22} aria-hidden="true"/></button>
    </nav>
    <div className="mushaf-workspace" ref={workspaceRef}>
      {!quran && (quranError && !retrying ? <div className="mushaf-load-state"><EmptyState icon={BookOpen} title="تعذّر تحميل المصحف" description="حاول تحميل صفحات القرآن مرة أخرى."><button className="button button-primary" onClick={retry}>إعادة المحاولة</button><Link className="button button-secondary" to="/quran">فهرس السور</Link></EmptyState></div> : <div className="mushaf-loading" role="status">جارٍ تجهيز صفحة المصحف...</div>)}
      {quran && <article key={page} ref={paperRef} className={`mushaf-paper ${page <= 2 ? 'mushaf-opening' : ''} ${repeatedHeading ? 'mushaf-repeated-heading' : ''}`} style={{ '--line-count': lines.length + (repeatedHeading ? 1 : 0) }} data-page={page} aria-label={`صفحة المصحف ${toArabic(page)}`} aria-describedby="mushaf-instructions" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={(event) => onPointerEnd(event)} onPointerCancel={(event) => onPointerEnd(event, true)} onClickCapture={onClickCapture}>
        <header className="mushaf-paper-header"><span>الجزء {juzNames[juzForPage(page) - 1]}</span><Link to="/quran" className="mushaf-surah-label" aria-label="العودة إلى فهرس السور" title="العودة إلى فهرس السور">{chapter.name}</Link></header>
        <div className="mushaf-page-body">{repeatedHeading && <PageLine entries={[[ 'h', focusedSurah ]]} quran={quran} chapters={chapters} selectedSurah={focusedSurah} repeatedHeading/>}{lines.map(({ entries, width }, index) => <PageLine entries={entries} width={width} quran={quran} chapters={chapters} selectedSurah={focusedSurah} key={index}/>)}</div>
        <div className="mushaf-focus-spacer" ref={spacerRef} aria-hidden="true"/>
        <footer className="mushaf-paper-footer"><PageOrnament page={page}/><ThemeToggle inReader/></footer>
      </article>}
    </div>
    <div className="sr-only" role="status" aria-live="polite">صفحة {toArabic(page)} من ٦٠٤، سورة {chapter.name}</div>
  </div>;
}
