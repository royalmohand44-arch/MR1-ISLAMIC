import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, MoonStar, Sparkles } from 'lucide-react';
import { CALENDAR_PRAYERS, calendarOccasions, civilNoon, fallbackMonth, parseApiMonth, shiftMonth } from '../calendar';
import { formatGregorian, formatTime, toArabic, zonedParts } from '../lib';
import { useApp } from '../store';
import { PageHeading } from '../components/UI';

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export default function CalendarPage() {
  const { now, location, methodId, currentMethod, settings, updateSettings } = useApp();
  const hijriOffset = Number(settings.hijriOffsetDays) || 0;
  const today = zonedParts(now, location.timeZone);
  const [view, setView] = useState(() => ({ year: today.year, month: today.month }));
  const [selectedDay, setSelectedDay] = useState(() => today.day);
  const [remote, setRemote] = useState({ status: 'loading', key: '' });
  const { year, month } = view;
  const currentMonth = today.year === year && today.month === month;
  const key = `${year}-${month}-${location.latitude}-${location.longitude}-${location.timeZone}-${methodId}-${hijriOffset}`;
  const fallback = useMemo(() => fallbackMonth(year, month, location, methodId, hijriOffset), [year, month, location, methodId, hijriOffset]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    setRemote({ status: 'loading', key });
    const params = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), method: String(methodId), timezonestring: location.timeZone });
    fetch(`https://api.aladhan.com/v1/calendar/${year}/${month}?${params}`, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('Calendar unavailable'); return response.json(); })
      .then((body) => {
        const rows = parseApiMonth(body, year, month, location, methodId, hijriOffset);
        if (!rows) throw new Error('Invalid calendar');
        if (active) setRemote({ status: 'live', key, rows });
      })
      .catch(() => { if (active) setRemote({ status: 'offline', key }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [key, year, month, location, methodId, hijriOffset]);

  const status = remote.key === key ? remote.status : 'loading';
  const rows = status === 'live' ? remote.rows : fallback;
  const selected = rows.find((row) => row.day === selectedDay) || rows[0];
  const occasions = useMemo(() => calendarOccasions(rows), [rows]);
  const monthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric', timeZone: location.timeZone })
    .format(civilNoon(year, month, 1, location.timeZone));
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const changeMonth = (amount) => { setView((old) => shiftMonth(old.year, old.month, amount)); setSelectedDay(1); };
  const goToday = () => { setView({ year: today.year, month: today.month }); setSelectedDay(today.day); };

  return <div className="inner-page calendar-page">
    <PageHeading eyebrow="لِكُلِّ يَوْمٍ مَوْعِد" title="التقويم الهجري" description="تصفّح أيام شهرك، وتعرّف على مواقيت الصلاة والمناسبات التقريبية." icon={CalendarDays}/>
    <div className="calendar-layout">
      <section className="calendar-card surface" aria-labelledby="calendar-title">
        <div className="calendar-card-top"><div><span className="detail-kicker"><CalendarDays size={15}/> تَقْوِيمُ شَهْرِكَ</span><h2 id="calendar-title">{monthName}</h2><p><MapPin size={15}/> {location.label}</p></div>
          <div className="calendar-nav"><button type="button" onClick={() => changeMonth(-1)} aria-label="الشهر السابق"><ChevronRight size={19}/></button><button type="button" className="calendar-today" onClick={goToday}>اليوم</button><button type="button" onClick={() => changeMonth(1)} aria-label="الشهر التالي"><ChevronLeft size={19}/></button></div></div>
        <div className="calendar-week" aria-hidden="true">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-days" aria-label={`أيام ${monthName}`}>
          {Array.from({ length: firstWeekday }, (_, index) => <span className="calendar-blank" aria-hidden="true" key={`blank-${index}`}/>)}
          {rows.map((row) => {
            const isToday = currentMonth && row.day === today.day;
            const occasion = occasions.find((event) => event.day === row.day);
            return <button type="button" key={row.day} className={`calendar-day ${selected?.day === row.day ? 'selected' : ''} ${isToday ? 'is-today' : ''}`} aria-pressed={selected?.day === row.day}
              aria-label={`${toArabic(row.day)} ${toArabic(row.hijri.day)} — ${formatGregorian(row.date, location.timeZone)}، ${row.hijri.label}${isToday ? '، اليوم' : ''}${occasion ? `، ${occasion.name}` : ''}`} onClick={() => setSelectedDay(row.day)}>
              <strong>{toArabic(row.day)}</strong> <small>{toArabic(row.hijri.day)}</small>{occasion && <i aria-hidden="true"/>}
            </button>;
          })}
        </div>
        <div className="calendar-legend"><span><i className="legend-selected"/> اليوم المحدّد</span><span><i className="legend-event"/> مناسبة تقريبية</span><small>الرقم الصغير هجري</small></div>
      </section>
      <div className="calendar-side">
        <section className="calendar-selected surface" aria-labelledby="selected-day-heading"><span className="detail-kicker"><Clock3 size={15}/> مَوَاعِيدُ يَوْمِكَ</span><h2 id="selected-day-heading">{formatGregorian(selected.date, location.timeZone)}</h2><p>{selected.hijri.label}</p>
          <div className="hijri-offset-row" role="group" aria-label="تعديل رؤية الهلال">
            <span>تصحيح الهجري:</span>
            {[-2, -1, 0, 1, 2].map((delta) => (
              <button
                key={delta}
                type="button"
                className={`chip-toggle ${hijriOffset === delta ? 'active' : ''}`}
                aria-pressed={hijriOffset === delta}
                onClick={() => updateSettings({ hijriOffsetDays: delta })}
              >
                {delta === 0 ? 'تلقائي' : delta > 0 ? `+${toArabic(delta)}` : `${toArabic(delta)}`}
              </button>
            ))}
          </div>
          <div className="calendar-day-times">{CALENDAR_PRAYERS.map(({ key: prayer, label }) => <div key={prayer}><span>{label}</span><strong dir="ltr">{formatTime(selected.timings?.[prayer])}</strong></div>)}</div><Link to="/prayer">تغيير المدينة أو طريقة الحساب <ChevronLeft size={15}/></Link></section>
        <section className="calendar-occasions surface"><div className="calendar-occasions-title"><MoonStar size={20}/><h2>مناسبات هذا الشهر</h2></div>{occasions.length ? <ul>{occasions.map((event) => <li key={event.name}><span><strong>{event.name}</strong><small>{event.hijri.label}</small></span><b>{toArabic(event.day)}</b></li>)}</ul> : <p>لا توجد مناسبة من القائمة المختصرة في هذا الشهر.</p>}<small>التواريخ تقديرية وتُحسم بالإعلان الرسمي ورؤية الهلال.</small></section>
      </div>
    </div>
    <section className="monthly-table-card surface" aria-labelledby="monthly-table-title"><div className="monthly-table-head"><div><span className="detail-kicker"><Sparkles size={14}/> تَقْوِيمُ الصَّلَاة</span><h2 id="monthly-table-title">مواقيت الشهر</h2><p>{location.label} · {currentMethod.label}</p></div><span className="monthly-source" role="status">{status === 'live' ? 'مواقيت محدّثة' : status === 'loading' ? 'حساب محلي · جارٍ التحديث' : 'حساب تقريبي محلي'}</span></div>
      <p className="monthly-scroll-hint">مرّر الجدول أفقيًا لعرض جميع المواقيت.</p>
      <div className="monthly-table-scroll" role="region" aria-label="جدول مواقيت الصلاة للشهر" tabIndex={0}><table><caption className="sr-only">مواقيت الصلاة في {monthName}، {location.label}</caption><thead><tr><th scope="col">اليوم</th><th scope="col">التاريخ الهجري</th>{CALENDAR_PRAYERS.map(({ key: prayer, label }) => <th key={prayer} scope="col">{label}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.day} className={currentMonth && row.day === today.day ? 'monthly-today' : ''}><th scope="row">{toArabic(row.day)}</th><td>{row.hijri.label}</td>{CALENDAR_PRAYERS.map(({ key: prayer }) => <td key={prayer} dir="ltr">{formatTime(row.timings?.[prayer])}</td>)}</tr>)}</tbody></table></div>
      <p className="calendar-disclaimer">المواقيت تقديرية وقد تختلف عن تقويم المسجد، وقد لا تتوفر بعض المواقيت في المناطق القطبية. التاريخ الهجري والمناسبات تقريبية وقد تختلف بحسب الرؤية والجهة المحلية.</p>
    </section>
  </div>;
}
