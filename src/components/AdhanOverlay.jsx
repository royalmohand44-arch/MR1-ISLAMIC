import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../store';
import { formatTime } from '../lib';

export function resolveAdhanImage(prayerKey = '', prayerLabel = '') {
  const key = String(prayerKey || '').toLowerCase();
  const label = String(prayerLabel || '');
  if (key === 'dhuhr' || key === 'asr' || /الظهر|العصر/.test(label)) {
    return '/images/adhan-day.webp';
  }
  return '/images/adhan-night.webp';
}

export default function AdhanOverlay() {
  const { adhanOverlay, adhanPlaying, dismissAdhanOverlay, location, hijriDate, stopAdhan } = useApp();
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    if (!adhanOverlay) return undefined;
    setClock(new Date());
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    const onKey = (event) => {
      if (event.key === 'Escape') dismissAdhanOverlay();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [adhanOverlay, dismissAdhanOverlay]);

  if (!adhanOverlay) return null;

  const hhmm = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  const bgImage = resolveAdhanImage(adhanOverlay.prayerKey, adhanOverlay.prayerLabel);
  const isDay = bgImage.endsWith('adhan-day.webp');

  return (
    <div className={`adhan-overlay ${isDay ? 'is-day' : 'is-night'}`} role="dialog" aria-modal="true" aria-labelledby="adhan-overlay-title">
      <img className="adhan-overlay-photo" src={bgImage} alt="" aria-hidden="true" />
      <div className="adhan-overlay-scrim" aria-hidden="true" />
      <div className="adhan-overlay-inner">
        <header className="adhan-overlay-head">
          <div className="adhan-brand-chip">
            <img src="/images/mr1-mark.webp" alt="MR1 Islamic" width="70" height="30" />
            <span>نداء الصلاة</span>
          </div>
          <button type="button" className="adhan-close-btn" onClick={dismissAdhanOverlay} aria-label="إغلاق شاشة الأذان">
            <X size={20} />
          </button>
        </header>

        <div className="adhan-overlay-card">
          <span className="adhan-call-kicker">حَيَّ عَلَى الصَّلَاةِ · حَيَّ عَلَى الْفَلَاحِ</span>
          <h1 id="adhan-overlay-title">
            {adhanOverlay.prayerLabel ? `حان وقت صلاة ${adhanOverlay.prayerLabel}` : 'الأذان يرفع الآن'}
          </h1>
          <p className="adhan-overlay-meta">
            <span>{location?.label || 'موقعك'}</span>
            <span>·</span>
            <span dir="ltr">{formatTime(adhanOverlay.timeLabel || hhmm)}</span>
          </p>
          <small className="adhan-overlay-hijri">{hijriDate}</small>
          <p className="adhan-overlay-dua">
            اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ
          </p>

          <div className={`adhan-wave ${adhanPlaying ? 'is-playing' : ''}`} aria-hidden="true">
            <i /><i /><i /><i /><i /><i /><i />
          </div>

          <footer className="adhan-overlay-actions">
            {adhanPlaying && (
              <button type="button" className="button button-secondary adhan-mute-btn" onClick={stopAdhan}>
                <VolumeX size={17} /> كتم الصوت
              </button>
            )}
            <button type="button" className="button button-gold adhan-dismiss-btn" onClick={dismissAdhanOverlay}>
              <Volume2 size={17} /> {adhanPlaying ? 'إيقاف الأذان وإغلاق' : 'إغلاق شاشة الأذان'}
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
