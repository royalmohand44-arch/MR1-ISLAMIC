import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, BookOpenCheck, BookText, Bookmark, BookmarkCheck, ChevronDown, ChevronLeft, ChevronRight, Download, Headphones, Layers, Menu, Minus, Pause, Play, Plus, SlidersHorizontal, Square, StickyNote, X } from 'lucide-react';
import { useApp } from '../store';
import { mushafPages } from '../data';
import { getHizbIndexRows, getJuzIndexRows, getRubIndexRows, hizbInfoForPage, juzForPage, mushafPageForVerse, versesOnMushafPage } from '../mushaf';
import { TAFSIR_EDITIONS } from '../editions';
import { getLocalAsbabNuzul, getLocalTafsirAyah } from '../tafsirLocal';
import { toArabic } from '../lib';
import { EmptyState, ThemeToggle } from '../components/UI';
import layout from '../content/mushaf-lines.json';

const juzNames = [
  'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
  'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون',
];

function readyMushafFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all([
    document.fonts.load('400 16px "QMH Madina"', 'بِسْمِ ٱللَّهِ ۖ'),
    document.fonts.load('400 16px "Amiri Quran Text"', 'مَجْر۪ىٰهَا تَأْمَ۫نَّا'),
    document.fonts.load('700 12px "Cairo"', '١٢٣٤٥٦٧٨٩'),
  ]).then(() => document.fonts.ready);
}

function VerseMark({ chapter, verse, bookmarked = false }) {
  return <Link className={`mushaf-verse-mark ${bookmarked ? 'is-bookmarked' : ''}`} to={`/quran/${chapter.id}?ayah=${verse}`}
    title={`تفاصيل الآية ${toArabic(verse)} من سورة ${chapter.name}${bookmarked ? ' (محفوظة)' : ''}`}
    aria-label={`افتح الآية ${toArabic(verse)} من سورة ${chapter.name}${bookmarked ? ' — آية محفوظة' : ''}`}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.2 15.7 3.8 20.2 3.8 20.2 8.3 22.8 12 20.2 15.7 20.2 20.2 15.7 20.2 12 22.8 8.3 20.2 3.8 20.2 3.8 15.7 1.2 12 3.8 8.3 3.8 3.8 8.3 3.8Z"/><path d="M12 3.4 15 5.5 18.5 5.5 18.5 9 20.6 12 18.5 15 18.5 18.5 15 18.5 12 20.6 9 18.5 5.5 18.5 5.5 15 3.4 12 5.5 9 5.5 5.5 9 5.5Z"/></svg>
    <b aria-hidden="true" data-number={toArabic(verse)}/>
  </Link>;
}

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

function PageLine({ entries, width, quran, chapters, selectedSurah, activeAyahKey, bookmarkedSet, repeatedHeading = false }) {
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
    const verseKey = `${surah}:${ayah}`;
    const isBookmarked = bookmarkedSet.has(verseKey);
    const isActive = activeAyahKey === verseKey;
    const classes = [isActive && 'mushaf-verse-active', isBookmarked && 'mushaf-verse-bookmarked'].filter(Boolean).join(' ') || undefined;
    return <React.Fragment key={`${surah}-${ayah}-${start}-${index}`}><span data-verse={verseKey} data-bookmarked={isBookmarked ? 'true' : undefined} className={classes}><QuranWords text={verse.text.slice(start, end)} marker={marker === 1 ? <VerseMark chapter={chapter} verse={ayah} bookmarked={isBookmarked}/> : null}/></span></React.Fragment>;
  })}</span></div>;
}

function PageOrnament({ page }) {
  return <span className="mushaf-page-ornament" aria-hidden="true">
    <svg viewBox="0 0 64 28" aria-hidden="true"><path d="M8 14C8 7 18 3 32 3s24 4 24 11-10 11-24 11S8 21 8 14Z"/><path d="M12 14c0-5.2 8.2-8.5 20-8.5S52 8.8 52 14s-8.2 8.5-20 8.5S12 19.2 12 14Z"/><path d="M7 8 3 14l4 6m50-12 4 6-4 6M3 10 1 14l2 4m58-8 2 4-2 4"/></svg>
    <b aria-hidden="true">{toArabic(page)}</b>
  </span>;
}

function ExitMushaf() {
  return <Link to="/" className="mushaf-exit" aria-label="خروج من المصحف إلى الرئيسية" title="خروج من المصحف">
    <X size={16} aria-hidden="true"/><span>خروج</span>
  </Link>;
}

function AyahActionPopover({ selection, onClose }) {
  const {
    chapters, lastRead, setLastRead, isFavorite, toggleFavorite,
    playAyah, track, audioPlaying, toggleAudio, notify, settings,
    online, tafsirOffline, tafsirDownloadProgress, downloadTafsir,
    ayahNotes, saveAyahNote, deleteAyahNote,
  } = useApp();
  const [tafsirOpen, setTafsirOpen] = useState(false);
  const [asbabOpen, setAsbabOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [edition, setEdition] = useState(settings.defaultTafsir || 'ar.muyassar');
  const [tafsirState, setTafsirState] = useState({ status: 'idle', text: '' });
  const [asbabText, setAsbabText] = useState(null);

  useEffect(() => {
    setTafsirOpen(false);
    setAsbabOpen(false);
    setNoteOpen(false);
    const existing = ayahNotes?.[`${selection.surah}:${selection.ayah}`]?.text || '';
    setNoteText(existing);
    setTafsirState({ status: 'idle', text: '' });
    setAsbabText(null);
    getLocalAsbabNuzul(selection.surah, selection.ayah).then(setAsbabText).catch(() => {});
  }, [selection.surah, selection.ayah, ayahNotes]);

  useEffect(() => {
    if (!tafsirOpen) return undefined;
    let active = true;
    setTafsirState({ status: 'loading', text: '' });
    if (edition === 'ar.muyassar') {
      getLocalTafsirAyah(selection.surah, selection.ayah)
        .then((text) => {
          if (!active) return;
          setTafsirState(text ? { status: 'success', text } : { status: 'error', text: '' });
        })
        .catch(() => { if (active) setTafsirState({ status: 'error', text: '' }); });
      return () => { active = false; };
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    fetch(`https://api.alquran.cloud/v1/ayah/${selection.surah}:${selection.ayah}/${edition}`, { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((body) => {
        if (body.code === 200 && typeof body.data?.text === 'string' && body.data.text && active) {
          setTafsirState({ status: 'success', text: body.data.text });
        } else if (active) setTafsirState({ status: 'error', text: '' });
      })
      .catch(() => { if (active) setTafsirState({ status: 'error', text: '' }); })
      .finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [tafsirOpen, selection.surah, selection.ayah, edition]);

  const chapter = chapters[selection.surah - 1];
  const favKey = `ayah-${selection.surah}-${selection.ayah}`;
  const savedFavorite = isFavorite(favKey);
  const bookmarked = lastRead?.surah === selection.surah && lastRead?.ayah === selection.ayah;
  const playingThis = audioPlaying && track?.kind === 'ayah-single' && track?.surah === selection.surah && track?.ayah === selection.ayah;

  return <section className="mushaf-ayah-popover" role="dialog" aria-label={`خيارات سورة ${chapter?.name} الآية ${toArabic(selection.ayah)}`}>
    <header className="mushaf-popover-head">
      <strong>سورة {chapter?.name} · الآية {toArabic(selection.ayah)}</strong>
      <div className="mushaf-popover-links">
        <Link to={`/quran/${selection.surah}?ayah=${selection.ayah}`}>التفاصيل</Link>
        <button type="button" onClick={onClose} aria-label="إغلاق خيارات الآية"><X size={14}/></button>
      </div>
    </header>
    <div className="mushaf-popover-actions">
      <button type="button" className={tafsirOpen ? 'active' : ''} aria-expanded={tafsirOpen} onClick={() => { setTafsirOpen((v) => !v); setAsbabOpen(false); setNoteOpen(false); }}>
        <BookText size={15}/><span>تفسير</span>
      </button>
      {asbabText && (
        <button type="button" className={asbabOpen ? 'active' : ''} aria-expanded={asbabOpen} onClick={() => { setAsbabOpen((v) => !v); setTafsirOpen(false); setNoteOpen(false); }}>
          <Layers size={15}/><span>سبب النزول</span>
        </button>
      )}
      <button type="button" className={noteOpen || Boolean(ayahNotes?.[`${selection.surah}:${selection.ayah}`]?.text) ? 'active' : ''} aria-expanded={noteOpen} onClick={() => { setNoteOpen((v) => !v); setTafsirOpen(false); setAsbabOpen(false); }}>
        <StickyNote size={15}/><span>ملاحظة</span>
      </button>
      <button type="button" className={bookmarked ? 'active' : ''} onClick={() => {
        setLastRead({ surah: selection.surah, ayah: selection.ayah });
        notify('تمت إضافة علامة للرجوع');
      }}>
        <BookmarkCheck size={15}/><span>{bookmarked ? 'علامة ✓' : 'علامة رجوع'}</span>
      </button>
      <button type="button" className={playingThis ? 'active' : ''} onClick={() => {
        if (playingThis) toggleAudio();
        else playAyah(selection.surah, selection.ayah);
      }}>
        {playingThis ? <Pause size={15}/> : <Headphones size={15}/>}<span>{playingThis ? 'إيقاف' : 'استماع'}</span>
      </button>
      <button type="button" className={`mushaf-bookmark-btn ${savedFavorite ? 'is-bookmarked' : ''}`} onClick={() => {
        toggleFavorite({ key: favKey, type: 'ayah', surah: selection.surah, ayah: selection.ayah });
        notify(savedFavorite ? 'تمت الإزالة من المفضلة' : 'تم تحديد وحفظ الآية');
      }}>
        <Bookmark size={15} fill={savedFavorite ? 'currentColor' : 'none'}/><span>{savedFavorite ? 'محفوظة' : 'حفظ'}</span>
      </button>
    </div>
    {noteOpen && (
      <form className="mushaf-popover-tafsir" onSubmit={(e) => {
        e.preventDefault();
        saveAyahNote(selection.surah, selection.ayah, noteText);
        setNoteOpen(false);
      }}>
        <textarea
          rows={2}
          maxLength={800}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="اكتب ملاحظتك أو تدبّرك على هذه الآية..."
          style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--mr-line)', background: 'var(--mr-surface)', color: 'var(--mr-ink)' }}
        />
        <div className="ayah-note-actions" style={{ marginTop: 8 }}>
          <button type="submit" className="button button-primary button-compact">حفظ</button>
          {ayahNotes?.[`${selection.surah}:${selection.ayah}`]?.text && (
            <button type="button" className="button button-secondary button-compact" onClick={() => { deleteAyahNote(selection.surah, selection.ayah); setNoteOpen(false); }}>حذف</button>
          )}
        </div>
      </form>
    )}
    {asbabOpen && asbabText && (
      <div className="mushaf-popover-tafsir" aria-live="polite">
        <p className="mushaf-tafsir-text"><strong>سبب النزول:</strong> {asbabText}</p>
      </div>
    )}
    {tafsirOpen && <div className="mushaf-popover-tafsir" aria-live="polite">
      <div className="mushaf-tafsir-select-row">
        <label>التفسير
          <select aria-label="اختيار التفسير في المصحف" value={edition} onChange={(e) => setEdition(e.target.value)}>
            {TAFSIR_EDITIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        {!tafsirOffline && (
          <button type="button" className="mushaf-tafsir-dl" disabled={!online || tafsirDownloadProgress !== null} onClick={downloadTafsir}>
            <Download size={12}/> {tafsirDownloadProgress !== null ? `${toArabic(tafsirDownloadProgress)}٪` : 'حفظ التفسير أوفلاين'}
          </button>
        )}
      </div>
      {tafsirState.status === 'loading' && <p className="mushaf-tafsir-status">جارٍ تحميل التفسير...</p>}
      {tafsirState.status === 'error' && <p className="mushaf-tafsir-status">تعذّر تحميل التفسير المختار حاليًا.</p>}
      {tafsirState.status === 'success' && <p className="mushaf-tafsir-text">{tafsirState.text}</p>}
    </div>}
  </section>;
}

function MushafNavigatorSheet({ page, quran, onClose, onNavigatePage }) {
  const {
    chapters, settings, updateSettings, audioPlaying, track, playAyahQueue, stopPageRecitation,
    khatmah, recordKhatmahProgress, notify,
  } = useApp();
  const [navTab, setNavTab] = useState('surah');
  const [jumpPage, setJumpPage] = useState(String(page));

  const juzRows = useMemo(() => getJuzIndexRows(), []);
  const hizbRows = useMemo(() => getHizbIndexRows(), []);
  const rubRows = useMemo(() => getRubIndexRows(), []);
  const hizbInfo = useMemo(() => hizbInfoForPage(page), [page]);

  const pageReciting = audioPlaying && track?.kind === 'mushaf-page';
  const scale = Number(settings.mushafFontScale) || 1;

  const startPageAudio = () => {
    if (pageReciting) {
      stopPageRecitation();
      return;
    }
    const items = versesOnMushafPage(page, quran);
    if (!items.length) return;
    playAyahQueue(items, 'ar.alafasy');
    onClose();
  };

  return (
    <div className="mushaf-nav-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="mushaf-navigator-sheet surface" role="dialog" aria-label="فهرس المصحف وأدوات القراءة">
        <header className="mushaf-nav-head">
          <div>
            <strong>أدوات سريعة</strong>
            <small>صفحة {toArabic(page)} · الحزب {toArabic(hizbInfo.hizb)} · الربع {toArabic(hizbInfo.rub)}</small>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق أدوات القراءة"><X size={16} /></button>
        </header>

        <div className="mushaf-nav-tools">
          <div className="mushaf-nav-tool-row">
            <button type="button" className={`button button-compact ${pageReciting ? 'button-primary' : 'button-secondary'}`} onClick={startPageAudio}>
              {pageReciting ? <><Square size={14} /> إيقاف تلاوة الصفحة</> : <><Play size={14} /> تلاوة الصفحة مع التظليل</>}
            </button>
            <button
              type="button"
              className="button button-secondary button-compact"
              onClick={() => {
                recordKhatmahProgress(page, 1);
                notify(`تم تسجيل الصفحة ${toArabic(page)} في الختمة`);
              }}
            >
              <BookOpenCheck size={14} /> {khatmah.active ? 'تحديث الختمة هنا' : 'حفظ في الختمة'}
            </button>
            <Link to="/khatmah" className="button button-secondary button-compact">خطة الختمة</Link>
          </div>

          <div className="mushaf-nav-font-row">
            <span>حجم خط المصحف ({toArabic(Math.round(scale * 100))}٪)</span>
            <div className="mushaf-font-btns">
              <button
                type="button"
                aria-label="تصغير خط المصحف"
                onClick={() => updateSettings({ mushafFontScale: Math.max(0.85, Number((scale - 0.05).toFixed(2))) })}
              >
                <Minus size={14} />
              </button>
              <button
                type="button"
                aria-label="إعادة حجم خط المصحف للافتراضي"
                onClick={() => updateSettings({ mushafFontScale: 1 })}
              >
                افتراضي
              </button>
              <button
                type="button"
                aria-label="تكبير خط المصحف"
                onClick={() => updateSettings({ mushafFontScale: Math.min(1.35, Number((scale + 0.05).toFixed(2))) })}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

        </div>

        <div className="mushaf-nav-tabs" role="tablist" aria-label="التنقل في المصحف">
          <button type="button" role="tab" aria-selected={navTab === 'surah'} className={navTab === 'surah' ? 'active' : ''} onClick={() => setNavTab('surah')}>سورة</button>
          <button type="button" role="tab" aria-selected={navTab === 'page'} className={navTab === 'page' ? 'active' : ''} onClick={() => setNavTab('page')}>صفحة</button>
          <button type="button" role="tab" aria-selected={navTab === 'juz'} className={navTab === 'juz' ? 'active' : ''} onClick={() => setNavTab('juz')}>جزء</button>
          <button type="button" role="tab" aria-selected={navTab === 'hizb'} className={navTab === 'hizb' ? 'active' : ''} onClick={() => setNavTab('hizb')}>حزب</button>
          <button type="button" role="tab" aria-selected={navTab === 'rub'} className={navTab === 'rub' ? 'active' : ''} onClick={() => setNavTab('rub')}>ربع</button>
        </div>

        {navTab === 'page' && (
          <form className="mushaf-jump-form" onSubmit={(e) => {
            e.preventDefault();
            const target = Math.min(604, Math.max(1, Number(jumpPage) || 1));
            onNavigatePage(target);
            onClose();
          }}>
            <label>رقم الصفحة من ١ إلى ٦٠٤
              <input type="number" min={1} max={604} value={jumpPage} onChange={(e) => setJumpPage(e.target.value)} />
            </label>
            <button type="submit" className="button button-primary button-compact">انتقل</button>
          </form>
        )}

        <div className="mushaf-nav-list">
          {navTab === 'surah' && chapters.map((chapter) => (
            <button key={chapter.id} type="button" className="mushaf-nav-item" onClick={() => { onNavigatePage(mushafPageForVerse(chapter.id, 1)); onClose(); }}>
              <strong>{chapter.name}</strong>
              <small>{chapter.type === 'meccan' ? 'مكية' : 'مدنية'} · {toArabic(chapter.total_verses)} آية · صفحة {toArabic(mushafPageForVerse(chapter.id, 1))}</small>
            </button>
          ))}
          {navTab === 'juz' && juzRows.map((row) => (
            <button
              key={row.index}
              type="button"
              className="mushaf-nav-item"
              onClick={() => { onNavigatePage(row.page); onClose(); }}
            >
              <strong>الجزء {juzNames[row.index - 1] || toArabic(row.index)}</strong>
              <small>سورة {row.surahName} · ص {toArabic(row.page)}</small>
            </button>
          ))}
          {navTab === 'hizb' && hizbRows.map((row) => (
            <button
              key={row.index}
              type="button"
              className="mushaf-nav-item"
              onClick={() => { onNavigatePage(row.page); onClose(); }}
            >
              <strong>الحزب {toArabic(row.index)}</strong>
              <small>الجزء {toArabic(row.juz)} · {row.surahName} · ص {toArabic(row.page)}</small>
            </button>
          ))}
          {navTab === 'rub' && rubRows.map((row) => (
            <button
              key={row.index}
              type="button"
              className="mushaf-nav-item"
              onClick={() => { onNavigatePage(row.page); onClose(); }}
            >
              <strong>الربع {toArabic(row.index)} (حزب {toArabic(row.hizb)})</strong>
              <small>{row.surahName} ({toArabic(row.aya)}) · ص {toArabic(row.page)}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function Mushaf() {
  const { page: pageParam } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    chapters, quran, quranError, ensureQuran, lastRead, setLastRead, favorites,
    settings, track, audioPlaying, playAyahQueue, stopPageRecitation,
  } = useApp();
  const page = pageParam === undefined ? mushafPageForVerse(lastRead?.surah || 1, lastRead?.ayah || 1) : Number(pageParam);
  const valid = Number.isInteger(page) && page >= 1 && page <= mushafPages.length && (pageParam === undefined || /^\d+$/.test(pageParam));
  const [retrying, setRetrying] = useState(false);
  const [selectedAyah, setSelectedAyah] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [highlightRects, setHighlightRects] = useState([]);
  const pointer = useRef(null);
  const suppressClick = useRef(false);
  const paperRef = useRef(null);
  const bodyRef = useRef(null);
  const workspaceRef = useRef(null);
  const spacerRef = useRef(null);
  const requestedSurah = Number(searchParams.get('surah'));
  const requestedAyah = searchParams.has('ayah') ? Number(searchParams.get('ayah')) : 1;
  const selectedChapter = chapters.find((chapter) => chapter.id === requestedSurah);
  const selectedOnPage = !!(valid && selectedChapter && Number.isInteger(requestedAyah) && requestedAyah >= 1
    && requestedAyah <= selectedChapter.total_verses && mushafPageForVerse(requestedSurah, requestedAyah) === page);
  const resumeChapter = pageParam === undefined ? chapters.find((item) => item.id === lastRead?.surah) : null;
  const resumeAyah = Number(lastRead?.ayah);
  const canResume = !!(resumeChapter && Number.isInteger(resumeAyah) && resumeAyah >= 1
    && resumeAyah <= resumeChapter.total_verses && mushafPageForVerse(resumeChapter.id, resumeAyah) === page);
  const focusedSurah = selectedOnPage ? requestedSurah : canResume ? resumeChapter.id : null;
  const focusedAyah = selectedOnPage ? requestedAyah : canResume ? resumeAyah : null;
  const focusVerse = focusedAyah > 1;
  const lines = useMemo(() => (valid ? layout.pages[page - 1].map((entries, index) => ({ entries, width: layout.widths[page - 1][index] })).filter(({ entries }) => entries.length) : []), [page, valid]);
  const repeatedHeading = !!(focusedSurah && focusedAyah === 1
    && !lines.some(({ entries }) => entries[0][0] === 'h' && entries[0][1] === focusedSurah)
    && layout.pages[page - 2]?.some((entries) => entries[0]?.[0] === 'h' && entries[0][1] === focusedSurah));

  const bookmarkedSet = useMemo(() => {
    const next = new Set();
    for (const item of favorites) {
      if (item.type === 'ayah' && item.surah && item.ayah) next.add(`${item.surah}:${item.ayah}`);
    }
    return next;
  }, [favorites]);

  const recitingKey = (audioPlaying && (track?.kind === 'mushaf-page' || track?.kind === 'ayah-single') && track?.surah && track?.ayah)
    ? `${track.surah}:${track.ayah}`
    : '';
  const activeAyahKey = selectedAyah ? `${selectedAyah.surah}:${selectedAyah.ayah}` : recitingKey;

  useEffect(() => { setSelectedAyah(null); }, [page]);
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
      if (event.key === 'Escape') {
        event.preventDefault();
        if (navOpen) setNavOpen(false);
        else if (selectedAyah) setSelectedAyah(null);
        else navigate('/quran');
        return;
      }
      if (event.key === 'ArrowRight') { event.preventDefault(); turnPage(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); turnPage(-1); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [turnPage, navigate, selectedAyah, navOpen]);

  const measureHighlights = useCallback(() => {
    const body = bodyRef.current;
    if (!body || !quran || !valid) { setHighlightRects([]); return; }
    const nodes = body.querySelectorAll('.mushaf-verse-active, .mushaf-verse-bookmarked');
    if (!nodes.length) { setHighlightRects([]); return; }
    const bodyRect = body.getBoundingClientRect();
    const rects = [];
    nodes.forEach((node) => {
      const line = node.closest('.mushaf-line');
      if (!line) return;
      const lineRect = line.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      if (box.width < 1 || lineRect.height < 1) return;
      const isBookmarked = node.classList.contains('mushaf-verse-bookmarked');
      const isActive = node.classList.contains('mushaf-verse-active');
      rects.push({
        top: lineRect.top - bodyRect.top + 1,
        left: Math.max(0, box.left - bodyRect.left - 3),
        width: Math.min(bodyRect.width, box.width + 6),
        height: Math.max(14, lineRect.height - 2),
        kind: isBookmarked && isActive ? 'both' : isBookmarked ? 'saved' : 'active',
      });
    });
    setHighlightRects(rects);
  }, [quran, valid]);

  const userFontScale = Number(settings.mushafFontScale) || 1;

  useLayoutEffect(() => {
    const paper = paperRef.current;
    if (!paper || !quran || !valid) return undefined;
    let active = true;
    const fit = () => {
      if (!active) return;
      const pageLines = [...paper.querySelectorAll('.mushaf-text-line')];
      paper.style.setProperty('--page-font-fit', '1');
      pageLines.forEach((line) => {
        line.classList.remove('mushaf-wrap-line');
        line.querySelector('.mushaf-line-content')?.style.setProperty('--line-fit', '1');
      });
      const scaleFor = (line) => {
        const content = line.querySelector('.mushaf-line-content');
        return line.clientWidth && content?.scrollWidth ? Math.min(1, line.clientWidth / content.scrollWidth) : 1;
      };
      const tightest = Math.min(1, ...pageLines.map(scaleFor));
      const baseFont = pageLines.length ? parseFloat(getComputedStyle(pageLines[0]).fontSize) : 0;
      if (tightest < 0.72 && baseFont) {
        const pageFit = Math.min(1, Math.max(0.85, 18 / baseFont, tightest / 0.74));
        paper.style.setProperty('--page-font-fit', String(pageFit));
      }
      pageLines.forEach((line) => {
        const content = line.querySelector('.mushaf-line-content');
        if (!content) return;
        const scale = scaleFor(line);
        if (scale < 0.72) line.classList.add('mushaf-wrap-line');
        else content.style.setProperty('--line-fit', String(scale));
      });
      measureHighlights();
    };
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(paper);
    window.addEventListener('resize', fit);
    readyMushafFonts().then(fit, fit);
    return () => { active = false; observer?.disconnect(); window.removeEventListener('resize', fit); };
  }, [page, quran, valid, repeatedHeading, measureHighlights, userFontScale]);

  useLayoutEffect(() => {
    measureHighlights();
  }, [activeAyahKey, bookmarkedSet, measureHighlights]);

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
          const inset = focusVerse || !heading ? 10 : 0;
          const distance = () => Math.max(0, line.getBoundingClientRect().top - header.getBoundingClientRect().bottom - inset);
          let extra = 0;
          for (let attempt = 0; attempt < 4; attempt += 1) {
            const deficit = distance() - Math.max(0, workspace.scrollHeight - workspace.clientHeight);
            if (deficit <= 0) break;
            extra += Math.ceil(deficit) + 2;
            spacer.style.height = `${extra}px`;
          }
          workspace.scrollTop = distance();
        }
      }
      measureHighlights();
    };
    const onUserInput = () => { userMoved = true; };
    const schedulePosition = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => { if (active && !userMoved) position(); });
    };
    position();
    const observer = focusedSurah && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedulePosition) : null;
    if (focusedSurah) {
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
  }, [page, quran, valid, focusedSurah, focusedAyah, focusVerse, repeatedHeading, measureHighlights]);

  const onPointerDown = (event) => {
    if (!event.isPrimary || event.pointerType === 'mouse'
      || event.target.closest('button, input, select, textarea, summary')) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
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
      turnPage(dx > 0 ? 1 : -1);
    }
  };
  const onClickCapture = (event) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };
  const onPaperClick = (event) => {
    if (suppressClick.current || event.target.closest('a, button')) return;
    const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString() : '';
    if (selectedText) return;
    const verseEl = event.target.closest('[data-verse]');
    if (!verseEl) {
      if (selectedAyah) setSelectedAyah(null);
      return;
    }
    const [surahStr, ayahStr] = (verseEl.dataset.verse || '').split(':');
    const surah = Number(surahStr);
    const ayah = Number(ayahStr);
    if (!surah || !ayah) return;
    setSelectedAyah((prev) => (prev?.surah === surah && prev?.ayah === ayah ? null : { surah, ayah }));
  };

  const retry = async () => {
    setRetrying(true);
    try { await ensureQuran(); } catch { /* retry message remains visible */ } finally { setRetrying(false); }
  };

  const toggleCurrentPageAudio = () => {
    if (audioPlaying && track?.kind === 'mushaf-page') {
      stopPageRecitation();
      return;
    }
    const items = versesOnMushafPage(page, quran);
    if (items.length) playAyahQueue(items, 'ar.alafasy');
  };

  if (!valid) return <div className="mushaf-invalid"><ExitMushaf/><EmptyState icon={BookOpen} title="هذه الصفحة غير موجودة" description="اختر صفحة بين ١ و٦٠٤."><Link className="button button-primary" to="/mushaf/1">العودة لبداية المصحف</Link><Link className="button button-secondary" to="/quran">فهرس السور</Link></EmptyState></div>;
  const first = mushafPages[page - 1];
  const chapter = focusedSurah ? chapters[focusedSurah - 1] : chapters[first.sura - 1];
  const paperStyle = {
    '--line-count': lines.length + (repeatedHeading ? 1 : 0),
    ...(userFontScale !== 1 ? { '--mushaf-base-font': `calc(var(--mushaf-default-font) * ${userFontScale})` } : {}),
  };

  const pageReciting = audioPlaying && track?.kind === 'mushaf-page';

  return <div className="immersive-reader">
    <header className="mushaf-reader-topbar">
      <button type="button" onClick={() => setNavOpen(true)} aria-label="فتح فهرس السور"><Menu size={19}/></button>
      <div><small>القرآن الكريم</small><strong>{toArabic(page)} · سورة {chapter.name}</strong></div>
      <button type="button" onClick={() => setNavOpen(true)} aria-label="فتح أدوات القراءة"><SlidersHorizontal size={19}/></button>
    </header>
    <p className="sr-only" id="mushaf-instructions">اسحب يمينًا للصفحة التالية ويسارًا للسابقة، أو استخدم مفاتيح الأسهم. اضغط أي آية لعرض التفسير أو سبب النزول أو الحفظ أو الاستماع، أو اضغط اسم الجزء لفتح الفهرس وأدوات القراءة.</p>
    <nav className="mushaf-screen-navigation" aria-label="التنقل بين صفحات المصحف">
      <button type="button" className="mushaf-page-turn mushaf-page-previous" onClick={() => turnPage(-1)} disabled={page === 1} aria-label="الصفحة السابقة" title="الصفحة السابقة"><ChevronRight size={22} aria-hidden="true"/></button>
      <button type="button" className="mushaf-page-turn mushaf-page-next" onClick={() => turnPage(1)} disabled={page === mushafPages.length} aria-label="الصفحة التالية" title="الصفحة التالية"><ChevronLeft size={22} aria-hidden="true"/></button>
    </nav>
    <div className="mushaf-workspace" ref={workspaceRef}>
      {!quran && (quranError && !retrying ? <div className="mushaf-load-state"><EmptyState icon={BookOpen} title="تعذّر تحميل المصحف" description="حاول تحميل صفحات القرآن مرة أخرى."><button className="button button-primary" onClick={retry}>إعادة المحاولة</button><Link className="button button-secondary" to="/quran">فهرس السور</Link></EmptyState></div> : <div className="mushaf-loading" role="status">جارٍ تجهيز صفحة المصحف...</div>)}
      {quran && <article key={page} ref={paperRef} className={`mushaf-paper ${page <= 2 ? 'mushaf-opening' : ''} ${repeatedHeading ? 'mushaf-repeated-heading' : ''}`} style={paperStyle} data-page={page} aria-label={`صفحة المصحف ${toArabic(page)}`} aria-describedby="mushaf-instructions" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={(event) => onPointerEnd(event)} onPointerCancel={(event) => onPointerEnd(event, true)} onClickCapture={onClickCapture} onClick={onPaperClick}>
        <header className="mushaf-paper-header">
          <button
            type="button"
            className="mushaf-juz-trigger"
            onClick={() => setNavOpen(true)}
            aria-label={`فهرس الأجزاء والأحزاب — الجزء ${juzNames[juzForPage(page) - 1]}`}
            title="فهرس المصحف وأدوات القراءة"
          >
            الجزء {juzNames[juzForPage(page) - 1]} <ChevronDown size={12} aria-hidden="true"/>
          </button>
          <Link to="/quran" className="mushaf-surah-label" aria-label="العودة إلى فهرس السور" title="العودة إلى فهرس السور">{chapter.name}</Link>
        </header>
        <div className="mushaf-page-stage">
          <div className="mushaf-ayah-rects" aria-hidden="true">
            {highlightRects.map((rect, idx) => (
              <span
                key={idx}
                className={`mushaf-ayah-rect mushaf-ayah-rect-${rect.kind}`}
                style={{ top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, height: `${rect.height}px` }}
              />
            ))}
          </div>
          <div className="mushaf-page-body" ref={bodyRef}>
            {repeatedHeading && <PageLine entries={[['h', focusedSurah]]} quran={quran} chapters={chapters} selectedSurah={focusedSurah} activeAyahKey={activeAyahKey} bookmarkedSet={bookmarkedSet} repeatedHeading/>}
            {lines.map(({ entries, width }, index) => <PageLine entries={entries} width={width} quran={quran} chapters={chapters} selectedSurah={focusedSurah} activeAyahKey={activeAyahKey} bookmarkedSet={bookmarkedSet} key={index}/>)}
          </div>
        </div>
        <div className="mushaf-focus-spacer" ref={spacerRef} aria-hidden="true"/>
        <footer className="mushaf-paper-footer">
          <PageOrnament page={page}/>
          {audioPlaying && track?.kind === 'mushaf-page' && (
            <button type="button" className="mushaf-recite-stop" onClick={stopPageRecitation} aria-label="إيقاف تلاوة الصفحة">
              <Pause size={13}/> <span>إيقاف التلاوة</span>
            </button>
          )}
          <ThemeToggle inReader/>
        </footer>
      </article>}
    </div>
    {selectedAyah && <AyahActionPopover selection={selectedAyah} onClose={() => setSelectedAyah(null)}/>}
    {navOpen && quran && <MushafNavigatorSheet page={page} quran={quran} onClose={() => setNavOpen(false)} onNavigatePage={(p) => navigate(`/mushaf/${p}`)}/>}
    <nav className="mushaf-bottom-dock" aria-label="أدوات المصحف">
      <Link to="/quran" aria-label="العودة إلى فهرس السور"><BookOpen size={17}/><span>الفهرس</span></Link>
      <button type="button" onClick={() => setNavOpen(true)}><SlidersHorizontal size={17}/><span>أدوات سريعة</span></button>
      <button type="button" onClick={toggleCurrentPageAudio} disabled={!quran} aria-pressed={pageReciting}>
        {pageReciting ? <Pause size={17}/> : <Play size={17}/>}<span>{pageReciting ? 'إيقاف التلاوة' : 'تلاوة الصفحة'}</span>
      </button>
    </nav>
    <div className="sr-only" role="status" aria-live="polite">صفحة {toArabic(page)} من ٦٠٤، سورة {chapter.name}</div>
  </div>;
}
