import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, Headphones, Music2, Pause, Play, Search, SkipBack, SkipForward, Sparkles, Trash2, Volume2, WifiOff } from 'lucide-react';
import { useApp } from '../store';
import { featuredReciterIds } from '../data';
import { audioUrl, formatAudioTime, getMoshaf, normalizeArabic, surahAvailable, toArabic } from '../lib';
import { audioOfflineKey, formatBytesArabic } from '../offline';
import { EmptyState, PageHeading } from '../components/UI';

export default function Listening() {
  const {
    online, chapters, reciters, reciterStatus, selectedReciterId, setSelectedReciterId,
    selectedSurah, setSelectedSurah, track, audioPlaying, audioTime, audioDuration,
    audioError, playSurah, toggleAudio, seekAudio,
    offlineAudio, audioDownloading, downloadSurahAudio, removeOfflineAudioItem,
  } = useApp();
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(12);
  const reciter = reciters.find((item) => item.id === Number(selectedReciterId)) || reciters[0];
  const moshaf = getMoshaf(reciter);
  const available = useMemo(() => chapters.filter((chapter) => surahAvailable(moshaf, chapter.id)), [chapters, moshaf]);
  const currentChapter = chapters.find((chapter) => chapter.id === Number(selectedSurah));
  const trackChapter = chapters.find((chapter) => chapter.id === track?.surah);
  const currentIsTrack = track?.reciterId === reciter?.id && track?.surah === Number(selectedSurah);
  const selectedIndex = available.findIndex((chapter) => chapter.id === Number(selectedSurah));
  const selectedSrc = moshaf && currentChapter ? audioUrl(moshaf, currentChapter.id) : '';
  const selectedKey = reciter && currentChapter ? audioOfflineKey(reciter.id, currentChapter.id) : '';
  const selectedCached = selectedKey ? offlineAudio[selectedKey] : null;
  const selectedDownloading = selectedKey && audioDownloading[selectedKey] != null;

  useEffect(() => {
    if (available.length && !available.some((chapter) => chapter.id === Number(selectedSurah))) setSelectedSurah(available[0].id);
  }, [available, selectedSurah, setSelectedSurah]);
  const sorted = useMemo(() => [...reciters].sort((a, b) => {
    const ai = featuredReciterIds.indexOf(a.id); const bi = featuredReciterIds.indexOf(b.id);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  }), [reciters]);
  const filtered = useMemo(() => sorted.filter((item) => normalizeArabic(item.name).includes(normalizeArabic(query))), [sorted, query]);
  const doPlay = () => { if (!reciter) return; if (currentIsTrack) toggleAudio(); else playSurah(reciter, selectedSurah); };
  const step = (amount) => {
    if (!reciter || !available.length) return;
    const index = available.findIndex((chapter) => chapter.id === Number(selectedSurah));
    const newIndex = Math.max(0, Math.min(available.length - 1, index + amount));
    const next = available[newIndex];
    setSelectedSurah(next.id); playSurah(reciter, next.id);
  };
  return <div className="inner-page listen-page">
    <PageHeading eyebrow="وَإِذَا قُرِئَ الْقُرْآنُ فَاسْتَمِعُوا لَهُ" title="استمع للقرآن" description="تلاوات عذبة، تأخذك إلى مساحة من السكينة." icon={Headphones}/>
    {!online && <div className="inline-note offline-listen-note"><WifiOff size={16}/> أنت غير متصل بالإنترنت — السور المحمّلة مسبقًا متاحة للتشغيل أوفلاين.</div>}
    <div className="audio-studio">
      <div className="audio-art"><div className="audio-art-ring ring-one"/><div className="audio-art-ring ring-two"/><span><Headphones size={37} strokeWidth={1.3}/></span><small>MR1 · QURAN</small></div>
      <div className="audio-studio-content"><span className="audio-kicker"><Sparkles size={14}/> تِلَاوَاتٌ تَطْمَئِنُّ بِهَا الرُّوح</span><h2>أنصت بقلبك</h2><p>اختر قارئك وسورتك، ويمكنك تحميل أي سورة للاستماع إليها دون إنترنت.</p>
        <div className="audio-selects"><label>القارئ<select aria-label="اختر القارئ" value={reciter?.id || ''} onChange={(event) => setSelectedReciterId(Number(event.target.value))}>{reciters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>السورة<select aria-label="اختر السورة" value={available.some((item) => item.id === Number(selectedSurah)) ? selectedSurah : (available[0]?.id || '')} onChange={(event) => setSelectedSurah(Number(event.target.value))}>{available.map((item) => <option key={item.id} value={item.id}>سورة {item.name}</option>)}</select></label></div>
        <div className="moshaf-offline-bar">
          <p className="moshaf-label">{moshaf?.name || 'اختر القارئ'} {available.length > 0 && `· ${toArabic(available.length)} سورة متاحة`}</p>
          {currentChapter && moshaf && (selectedDownloading ? (
            <span className="download-progress-pill">جارٍ التحميل {toArabic(audioDownloading[selectedKey])}٪</span>
          ) : selectedCached ? (
            <button type="button" className="offline-pill is-saved" onClick={() => removeOfflineAudioItem(selectedKey)}>
              <Check size={15}/> محمّلة أوفلاين ({formatBytesArabic(selectedCached.size)}) · <Trash2 size={14}/>
            </button>
          ) : (
            <button type="button" className="offline-pill" disabled={!online} onClick={() => downloadSurahAudio(reciter, currentChapter.id)}>
              <Download size={15}/> تحميل أوفلاين
            </button>
          ))}
        </div>
      </div>
    </div>
    <div className="audio-player surface">
      <div className="playing-info"><span className="playing-icon"><Music2 size={19}/></span><div><small>{track ? (audioPlaying ? 'تستمع الآن' : 'التلاوة المختارة') : 'جاهز للاستماع'}</small><strong>{track ? `سورة ${trackChapter?.name || ''}${track.kind === 'ayah' ? ` · الآية ${toArabic(track.ayah)}` : ''}` : `سورة ${currentChapter?.name || ''}`}</strong><span>{track?.reciter || reciter?.name}</span></div></div>
      <div className="audio-player-center"><div className="player-controls"><button onClick={() => step(-1)} disabled={selectedIndex <= 0} aria-label="السورة السابقة"><SkipForward size={19}/></button><button className="main-play" onClick={doPlay} disabled={!available.length} aria-label={currentIsTrack && audioPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}>{currentIsTrack && audioPlaying ? <Pause size={20} fill="currentColor"/> : <Play size={20} fill="currentColor"/>}</button><button onClick={() => step(1)} disabled={selectedIndex < 0 || selectedIndex >= available.length - 1} aria-label="السورة التالية"><SkipBack size={19}/></button></div><div className="audio-progress" dir="ltr"><span>{formatAudioTime(audioTime)}</span><input className="audio-range" type="range" min="0" max={Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : 0} value={Math.min(audioTime, Number.isFinite(audioDuration) ? audioDuration : 0)} onChange={(event) => seekAudio(event.target.value)} aria-label="موضع التلاوة"/><span>{formatAudioTime(audioDuration)}</span></div></div>
      <div className="audio-player-side"><Volume2 size={18}/><span>القرآن الكريم</span></div>
    </div>
    {track?.kind === 'ayah' && <div className="inline-note">تعمل الآن جلسة تكرار آية بآية. <Link className="inline-link" to="/memorize">العودة إلى مساحة الحفظ</Link> · تشغيل سورة هنا ينهي الجلسة.</div>}
    {audioError && <div className="inline-alert" role="status">{audioError}</div>}
    {reciterStatus === 'fallback' && <div className="inline-note">تظهر قائمة القرّاء المدمجة؛ يمكنك تحميل أي سورة للاستماع دون إنترنت أو الاتصال لعرض المزيد.</div>}
    {reciterStatus === 'loading' && <div className="inline-note">جارٍ تحديث قائمة القرّاء...</div>}
    <div className="list-caption listen-list-heading"><div><h2>اكتشف القرّاء</h2><p>أصوات تحبها، وآيات لا تُملّ</p></div><label className="field-search"><Search size={18}/><input value={query} onChange={(event) => { setQuery(event.target.value); setVisible(12); }} placeholder="ابحث عن قارئ..." aria-label="بحث عن قارئ"/></label></div>
    {filtered.length ? <><div className="reciter-grid">{filtered.slice(0, visible).map((item, index) => {
      const selected = item.id === reciter?.id;
      const itemMoshaf = getMoshaf(item);
      const itemIsTrack = track?.reciterId === item.id && track?.surah === Number(selectedSurah);
      const playingThis = audioPlaying && itemIsTrack;
      return <button className={`reciter-card surface ${selected ? 'selected' : ''}`} key={item.id} aria-label={`${playingThis ? 'إيقاف مؤقت لتلاوة' : 'تشغيل تلاوة'} ${item.name}`} onClick={() => {
        setSelectedReciterId(item.id);
        if (itemIsTrack) { toggleAudio(); return; }
        const playable = surahAvailable(itemMoshaf, selectedSurah) ? Number(selectedSurah) : chapters.find((chapter) => surahAvailable(itemMoshaf, chapter.id))?.id;
        if (playable) playSurah(item, playable);
      }}><span className={`reciter-avatar avatar-${index % 4}`}><Headphones size={21}/></span><span className="reciter-card-copy"><strong>{item.name}</strong><small>{itemMoshaf?.name || 'تلاوة قرآنية'}</small></span><span className="reciter-card-play">{playingThis ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}</span></button>;
    })}</div>{visible < filtered.length && <div className="load-more"><button className="button button-secondary" onClick={() => setVisible((count) => count + 12)}>عرض المزيد من القرّاء</button></div>}</> : <EmptyState title="لم نجد هذا القارئ" description="جرّب البحث باسم آخر."/>}
    <p className="source-note">التلاوات متاحة للاستماع الفوري عبر الإنترنت، أو بالتحميل المسبق للعمل أوفلاين من <Link to="/settings">الإعدادات</Link>.</p>
  </div>;
}
