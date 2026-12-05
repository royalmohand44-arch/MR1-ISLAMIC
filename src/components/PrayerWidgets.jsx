import React, { useEffect, useState } from 'react';
import { Clock3, LocateFixed, MapPin, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../store';
import { formatCountdown, formatTime, PRAYERS } from '../lib';

export function PrayerIcon({ type, size = 22 }) {
  const icons = { sunrise: Sunrise, sun: Sun, sunset: Sunset, moon: Moon };
  const Icon = icons[type] || Clock3;
  return <Icon size={size} strokeWidth={1.6}/>;
}

export function LiveCountdown({ remaining, capturedAt }) {
  const [current, setCurrent] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setCurrent(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const elapsed = Math.max(0, Math.floor((current - capturedAt) / 1000));
  return <>{formatCountdown(Math.max(0, remaining - elapsed))}</>;
}

export function PrayerTimesCard({ full = false }) {
  const { now, timings, nextPrayer, location, prayerSource } = useApp();
  return <section className={`prayer-card surface ${full ? 'prayer-card-full' : ''}`}>
    <div className="prayer-card-head">
      <div className="card-title-line"><span className="card-heading-icon gold-icon"><Clock3 size={18}/></span><div><h3>مواقيت الصلاة</h3><p><MapPin size={13}/> {location.label}</p></div></div>
      <Link className="subtle-link" to="/prayer">المواقيت كاملة <span>←</span></Link>
    </div>
    <div className="prayer-times-grid">
      {PRAYERS.map((prayer) => {
        const isNext = nextPrayer?.key === prayer.key;
        return <div className={`prayer-time ${isNext ? 'is-next' : ''}`} key={prayer.key}>
          <span className="prayer-icon"><PrayerIcon type={prayer.icon}/></span>
          <span className="prayer-label">{prayer.label}</span>
          <strong dir="ltr">{formatTime(isNext && nextPrayer?.tomorrow ? nextPrayer.time : timings?.[prayer.key])}</strong>
          {isNext && <span className="next-pill">القادمة{nextPrayer.tomorrow ? ' غدًا' : ''}</span>}
        </div>;
      })}
    </div>
    <div className="prayer-card-foot"><span>{prayerSource === 'live' ? 'مواقيت محدّثة' : prayerSource === 'loading' ? 'جارٍ تحديث المواقيت' : 'حساب تقريبي'}</span>{nextPrayer && <span>متبقي على {nextPrayer.label} <b dir="ltr"><LiveCountdown remaining={nextPrayer.remaining} capturedAt={now.getTime()}/></b></span>}</div>
  </section>;
}
