import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, Download, Eye, EyeOff, Headphones, Pause, Play, Repeat2, RotateCcw, Sparkles, Square } from 'lucide-react';
import { PRACTICE_RECITERS, createPracticeSession } from '../practice';
import { audioOfflineKey } from '../offline';
import { toArabic } from '../lib';
import { useApp } from '../store';
import { EmptyState, PageHeading } from '../components/UI';

const DEFAULTS = { surah: 1, from: 1, to: 7, reciterId: 'ar.husary', repeats: 3, cycles: 1 };
const STORAGE_KEY = 'mr1-practice-settings';

function initialSettings(params, chapters) {
  let saved = DEFAULTS;
  try {
    const candidate = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (candidate && createPracticeSession(candidate)) saved = candidate;
  } catch { /* use defaults */ }
  if (!params.has('surah')) return saved;
  const surah = Number(params.get('surah'));
  const chapter = chapters.find((item) => item.id === surah);
  if (!chapter) return saved;
  const requestedFrom = Number(params.get('from')) || 1;
  const from = Number.isInteger(requestedFrom) && requestedFrom >= 1 && requestedFrom <= chapter.total_verses ? requestedFrom : 1;
  const requestedTo = Number(params.get('to')) || from;
  const to = Number.isInteger(requestedTo) && requestedTo >= from && requestedTo <= chapter.total_verses ? requestedTo : from;
  return { ...saved, surah, from, to };
}

export default function Memorize() {
  const [params] = useSearchParams();
  const {
    chapters, getSurah, practice, startPractice, stopPractice, audioPlaying, audioError, toggleAudio,
    online, offlineAudio, downloadAyahAudio, notify,
  } = useApp();
  const [settings, setSettings] = useState(() => initialSettings(params, chapters));
  const [showText, setShowText] = useState(true);
  const [verses, setVerses] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [rangeDownloading, setRangeDownloading] = useState(null);
  const chapter = chapters.find((item) => item.id === Number(settings.surah)) || chapters[0];
  const selectedVerses = useMemo(() => (verses || []).filter((verse) => verse.verse >= settings.from && verse.verse <= settings.to), [verses, settings.from, settings.to]);
  const unchangedSession = practice && ['surah', 'from', 'to', 'reciterId', 'repeats', 'cycles'].every((key) => practice[key] === settings[key]);
  const activeChapter = chapters.find((item) => item.id === practice?.surah);
  const allRangeCached = useMemo(() => {
    const count = settings.to - settings.from + 1;
    if (count <= 0) return false;
    for (let v = settings.from; v <= settings.to; v += 1) {
      if (!offlineAudio?.[audioOfflineKey(settings.reciterId, settings.surah, v)]) return false;
    }
    return true;
  }, [offlineAudio, settings.reciterId, settings.surah, settings.from, settings.to]);

  const downloadRangeOffline = async () => {
    if (rangeDownloading !== null) return;
    const total = settings.to - settings.from + 1;
    setRangeDownloading(0);
    let okCount = 0;
    for (let v = settings.from; v <= settings.to; v += 1) {
      const ok = await downloadAyahAudio(settings.reciterId, settings.surah, v);
      if (ok) okCount += 1;
      setRangeDownloading(Math.round(((v - settings.from + 1) / total) * 100));
    }
    setRangeDownloading(null);
    if (okCount === total) notify('تم تحميل مقطع الحفظ للعمل دون إنترنت');
    else notify(`تم تحميل ${toArabic(okCount)} من ${toArabic(total)} آيات`);
  };

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* storage can be unavailable */ }
  }, [settings]);
  useEffect(() => {
    let active = true;
    setVerses(null); setLoadError(false);
    getSurah(chapter.id).then((data) => { if (active) setVerses(data); }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [chapter.id, getSurah, retry]);

  const setSurah = (number) => {
    const selected = chapters.find((item) => item.id === number);
    if (selected) setSettings((old) => ({ ...old, surah: number, from: 1, to: Math.min(7, selected.total_verses) }));
  };
  const setStart = (value) => setSettings((old) => ({ ...old, from: value, to: Math.max(old.to, value) }));
  const setEnd = (value) => setSettings((old) => ({ ...old, to: value, from: Math.min(old.from, value) }));
  const verseOptions = Array.from({ length: chapter.total_verses }, (_, index) => index + 1);

  return <div className="inner-page memorize-page">
    <PageHeading eyebrow="وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْر" title="مساحة الحفظ" description="اختر مقطعًا، واستمع إليه آيةً آية، وكرّره بالوتيرة التي تناسبك." icon={Repeat2}/>
    <div className="practice-layout">
      <section className="practice-settings surface" aria-labelledby="practice-settings-title"><div className="feature-section-heading"><span><Repeat2 size={20}/></span><div><h2 id="practice-settings-title">هيّئ جلسة الحفظ</h2><p>كل خطوة صغيرة تُقرّبك</p></div></div>
        <div className="practice-fields"><label className="practice-field-wide">السورة<select aria-label="سورة الحفظ" value={settings.surah} onChange={(event) => setSurah(Number(event.target.value))}>{chapters.map((item) => <option key={item.id} value={item.id}>{toArabic(item.id)} · سورة {item.name}</option>)}</select></label>
          <label>من الآية<select aria-label="من الآية" value={settings.from} onChange={(event) => setStart(Number(event.target.value))}>{verseOptions.map((number) => <option key={number} value={number}>{toArabic(number)}</option>)}</select></label>
          <label>إلى الآية<select aria-label="إلى الآية" value={settings.to} onChange={(event) => setEnd(Number(event.target.value))}>{verseOptions.map((number) => <option key={number} value={number}>{toArabic(number)}</option>)}</select></label>
          <label className="practice-field-wide">القارئ<select aria-label="قارئ الحفظ" value={settings.reciterId} onChange={(event) => setSettings((old) => ({ ...old, reciterId: event.target.value }))}>{PRACTICE_RECITERS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>تكرار كل آية<select aria-label="تكرار كل آية" value={settings.repeats} onChange={(event) => setSettings((old) => ({ ...old, repeats: Number(event.target.value) }))}>{[1, 2, 3, 5, 7, 10].map((number) => <option key={number} value={number}>{toArabic(number)} {number === 1 ? 'مرة' : 'مرات'}</option>)}</select></label>
          <label>تكرار المقطع<select aria-label="تكرار المقطع" value={settings.cycles} onChange={(event) => setSettings((old) => ({ ...old, cycles: Number(event.target.value) }))}>{[1, 2, 3, 5, 10].map((number) => <option key={number} value={number}>{toArabic(number)} {number === 1 ? 'مرة' : 'مرات'}</option>)}</select></label>
        </div>
        <div className="practice-actions-row">
          <button className="button button-primary practice-start" onClick={() => startPractice(settings)}><Play size={16} fill="currentColor"/> {practice?.status === 'active' || practice?.status === 'error' ? 'بدء جلسة جديدة' : 'ابدأ التكرار'}</button>
          {allRangeCached ? (
            <span className="offline-pill is-saved"><Check size={14}/> المقطع جاهز أوفلاين</span>
          ) : (
            <button type="button" className="button button-secondary" disabled={!online || rangeDownloading !== null} onClick={downloadRangeOffline}>
              <Download size={15}/> {rangeDownloading !== null ? `جارٍ التحميل ${toArabic(rangeDownloading)}٪` : 'تحميل المقطع أوفلاين'}
            </button>
          )}
        </div>
        <p className="practice-source">تُحفظ إعدادات الحفظ على جهازك تلقائيًا.</p>
      </section>
      <section className="practice-session surface" aria-labelledby="practice-session-title"><div className="practice-session-top"><span className="detail-kicker"><Sparkles size={14}/> خُطْوَةً بَعْدَ خُطْوَة</span><span className="practice-orbit"><Headphones size={26}/></span><h2 id="practice-session-title">وقتٌ مع القرآن</h2><p>استمع، ثم ردّد، وامنح حفظك الوقت الذي يستحقّه.</p></div>
        <div className="practice-live" role="status" aria-live="polite">
          {!practice ? <><strong>جاهز لبدء جلستك</strong><span>اختر الآيات والقارئ ثم اضغط «ابدأ التكرار».</span></> : practice.status === 'completed' ? <><strong>اكتملت الجلسة ✦</strong><span>أتممت تكرار المقطع من سورة {activeChapter?.name}.</span></> : <><strong>{practice.status === 'error' ? 'توقّف تشغيل الآية' : audioPlaying ? 'الآية التي تستمع إليها' : 'الجلسة متوقفة مؤقتًا'}</strong><span>سورة {activeChapter?.name} · الآية {toArabic(practice.ayah)}</span><small>تكرار الآية {toArabic(practice.iteration)} من {toArabic(practice.repeats)} · المقطع {toArabic(practice.cycle)} من {toArabic(practice.cycles)}</small></>}
        </div>
        {practice && practice.status !== 'completed' && <div className="practice-session-actions"><button className="button button-primary" onClick={toggleAudio}>{audioPlaying ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}{practice.status === 'error' ? 'إعادة المحاولة' : audioPlaying ? 'إيقاف مؤقت' : 'متابعة التكرار'}</button><button className="button button-secondary" onClick={stopPractice}><Square size={16}/> إنهاء الجلسة</button></div>}
        {practice && practice.status !== 'completed' && !unchangedSession && <p className="practice-changed"><RotateCcw size={15}/> الإعدادات تغيّرت؛ ابدأ جلسة جديدة لتطبيقها.</p>}
        {audioError && practice?.status === 'error' && <p className="practice-error" role="alert">{audioError}</p>}
      </section>
    </div>
    <section className="practice-reading" aria-labelledby="practice-reading-title"><div className="practice-reading-heading"><div><span className="detail-kicker">مَقْطَعُكَ الْمُخْتَار</span><h2 id="practice-reading-title">سورة {chapter.name} <small>· الآيات {toArabic(settings.from)}–{toArabic(settings.to)}</small></h2><p>تُميّز الآية الحالية أثناء تشغيل مقاطع الآيات.</p></div><button className="button button-secondary" aria-pressed={!showText} onClick={() => setShowText((old) => !old)}>{showText ? <EyeOff size={17}/> : <Eye size={17}/>} {showText ? 'إخفاء النص للمراجعة' : 'إظهار النص'}</button></div>
      {loadError ? <EmptyState icon={BookOpen} title="تعذّر تحميل الآيات" description="تحقق من اتصالك ثم حاول مرة أخرى."><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>إعادة المحاولة</button></EmptyState> : !verses ? <div className="loading-panel">جارٍ تجهيز الآيات...</div> : <div className="practice-verses">{selectedVerses.map((verse) => {
        const current = practice?.status !== 'completed' && practice?.surah === chapter.id && practice?.ayah === verse.verse;
        return <article className={`practice-verse surface ${current ? 'current' : ''}`} key={verse.verse} aria-current={current ? 'true' : undefined}><div><span>الآية {toArabic(verse.verse)}</span><Link to={`/quran/${chapter.id}?ayah=${verse.verse}`}>تفاصيل الآية</Link></div>{showText ? <p className="quran-text">{verse.text}</p> : <p className="practice-hidden">النص مخفي للمراجعة</p>}</article>;
      })}</div>}
      <p className="practice-reading-note">يعمل التمييز مع جلسة الحفظ المبنية على ملفات منفصلة لكل آية، وليس مع تسجيل السورة الكاملة.</p>
    </section>
  </div>;
}
