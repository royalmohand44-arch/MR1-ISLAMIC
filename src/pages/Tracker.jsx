import React, { useMemo, useState } from 'react';
import { Award, CalendarDays, Check, CheckCircle2, Flame, Moon, Sparkles, Sun } from 'lucide-react';
import { useApp } from '../store';
import { localDayKey, PRAYERS, toArabic } from '../lib';
import { PageHeading } from '../components/UI';

const STATUS_OPTIONS = [
  { id: 'jamaah', label: 'جماعة' },
  { id: 'ontime', label: 'في وقتها' },
  { id: 'late', label: 'قضاء' },
];

const EXTRA_HABITS = [
  { key: 'sunan', label: 'السنن الرواتب', icon: Sun },
  { key: 'duha', label: 'صلاة الضحى', icon: Sun },
  { key: 'witr', label: 'قيام الليل والوتر', icon: Moon },
  { key: 'morningAdhkar', label: 'أذكار الصباح', icon: Sparkles },
  { key: 'eveningAdhkar', label: 'أذكار المساء', icon: Sparkles },
  { key: 'quranWird', label: 'الورد القرآني', icon: CheckCircle2 },
];

function pastDayKey(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return localDayKey(d);
}

function dayShortLabel(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12);
  return new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(dt);
}

export default function Tracker() {
  const { tracker, updateTrackerDay } = useApp();
  const todayKey = localDayKey();
  const [selectedDay, setSelectedDay] = useState(todayKey);

  const dayEntry = tracker?.days?.[selectedDay] || {
    prayers: { Fajr: '', Dhuhr: '', Asr: '', Maghrib: '', Isha: '' },
    sunan: false,
    duha: false,
    witr: false,
    morningAdhkar: false,
    eveningAdhkar: false,
    quranWird: false,
  };

  const recent7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const k = pastDayKey(6 - i);
      const entry = tracker?.days?.[k];
      const prayersDone = PRAYERS.filter((p) => Boolean(entry?.prayers?.[p.key])).length;
      const habitsDone = EXTRA_HABITS.filter((h) => Boolean(entry?.[h.key])).length;
      return {
        key: k,
        short: dayShortLabel(k),
        prayersDone,
        habitsDone,
        percent: Math.round(((prayersDone * 2 + habitsDone) / (5 * 2 + EXTRA_HABITS.length)) * 100),
      };
    });
  }, [tracker]);

  const monthStats = useMemo(() => {
    let prayersTotal = 0;
    let jamaahTotal = 0;
    let ontimeTotal = 0;
    let lateTotal = 0;
    let fullDays = 0;
    let habitsTotal = 0;
    let streak = 0;
    let streakBroken = false;
    for (let i = 0; i < 30; i += 1) {
      const k = pastDayKey(i);
      const entry = tracker?.days?.[k];
      const doneCount = PRAYERS.filter((p) => Boolean(entry?.prayers?.[p.key])).length;
      const jamaahCount = PRAYERS.filter((p) => entry?.prayers?.[p.key] === 'jamaah').length;
      const ontimeCount = PRAYERS.filter((p) => entry?.prayers?.[p.key] === 'ontime').length;
      const lateCount = PRAYERS.filter((p) => entry?.prayers?.[p.key] === 'late').length;
      const habCount = EXTRA_HABITS.filter((h) => Boolean(entry?.[h.key])).length;
      prayersTotal += doneCount;
      jamaahTotal += jamaahCount;
      ontimeTotal += ontimeCount;
      lateTotal += lateCount;
      if (doneCount === 5) fullDays += 1;
      habitsTotal += habCount;
      if (!streakBroken) {
        if (doneCount === 5) streak += 1;
        else if (i > 0) streakBroken = true;
      }
    }
    const adherence = Math.round((prayersTotal / (30 * 5)) * 100);
    const habitsAdherence = Math.round((habitsTotal / (30 * EXTRA_HABITS.length)) * 100);
    return { prayersTotal, jamaahTotal, ontimeTotal, lateTotal, fullDays, habitsTotal, habitsAdherence, streak, adherence };
  }, [tracker]);

  const setPrayerStatus = (prayerKey, statusId) => {
    updateTrackerDay(selectedDay, (prev) => ({
      ...prev,
      prayers: {
        ...prev.prayers,
        [prayerKey]: prev.prayers?.[prayerKey] === statusId ? '' : statusId,
      },
    }));
  };

  const toggleHabit = (habitKey) => {
    updateTrackerDay(selectedDay, (prev) => ({
      ...prev,
      [habitKey]: !prev[habitKey],
    }));
  };

  const dayPrayersCompleted = PRAYERS.filter((p) => Boolean(dayEntry.prayers?.[p.key])).length;

  return (
    <div className="inner-page tracker-page">
      <PageHeading
        eyebrow="حَاسِبُوا أَنفُسَكُمْ"
        title="متتبع الصلوات والعبادات"
        description="تابع التزامك اليومي بالصلوات الخمس والنوافل والأذكار، مع إحصائيات أسبوعية وشهرية."
        icon={CalendarDays}
      />

      <div className="tracker-summary-grid">
        <div className="tracker-kpi surface">
          <Flame size={20} />
          <div>
            <small>سلسلة الالتزام</small>
            <strong>{toArabic(monthStats.streak)} {monthStats.streak === 1 ? 'يوم' : 'أيام'}</strong>
          </div>
        </div>
        <div className="tracker-kpi surface">
          <CheckCircle2 size={20} />
          <div>
            <small>التزام آخر ٣٠ يومًا</small>
            <strong>{toArabic(monthStats.adherence)}٪ ({toArabic(monthStats.prayersTotal)}/{toArabic(150)})</strong>
          </div>
        </div>
        <div className="tracker-kpi surface">
          <Award size={20} />
          <div>
            <small>صلوات في جماعة</small>
            <strong>{toArabic(monthStats.jamaahTotal)} صلاة</strong>
          </div>
        </div>
      </div>

      <div className="tracker-days-bar surface" role="group" aria-label="اختر يومًا للتسجيل">
        {recent7.map((d) => (
          <button
            key={d.key}
            type="button"
            className={`tracker-day-pill ${selectedDay === d.key ? 'active' : ''}`}
            aria-pressed={selectedDay === d.key}
            onClick={() => setSelectedDay(d.key)}
          >
            <span>{d.key === todayKey ? 'اليوم' : d.short}</span>
            <strong>{toArabic(d.prayersDone)}/٥</strong>
          </button>
        ))}
      </div>

      <div className="tracker-main-grid">
        <section className="tracker-card surface">
          <div className="tracker-card-head">
            <h2>الصلوات الخمس المكتوبة</h2>
            <span>{toArabic(dayPrayersCompleted)} / ٥</span>
          </div>
          <div className="tracker-prayers-list">
            {PRAYERS.map((prayer) => {
              const current = dayEntry.prayers?.[prayer.key] || '';
              return (
                <div key={prayer.key} className="tracker-prayer-row">
                  <strong>{prayer.label}</strong>
                  <div className="tracker-status-group" role="group" aria-label={`حالة صلاة ${prayer.label}`}>
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={current === opt.id}
                        className={`chip-toggle ${current === opt.id ? 'active' : ''}`}
                        onClick={() => setPrayerStatus(prayer.key, opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="tracker-card surface">
          <div className="tracker-card-head">
            <h2>النوافل والأذكار والورد</h2>
            <span>{toArabic(EXTRA_HABITS.filter((h) => dayEntry[h.key]).length)} / {toArabic(EXTRA_HABITS.length)}</span>
          </div>
          <div className="tracker-habits-list">
            {EXTRA_HABITS.map(({ key, label, icon: Icon }) => {
              const done = Boolean(dayEntry[key]);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={done}
                  className={`tracker-habit-btn ${done ? 'done' : ''}`}
                  onClick={() => toggleHabit(key)}
                >
                  <span className="tracker-habit-label"><Icon size={17} /> {label}</span>
                  <span className="tracker-habit-check">{done ? <Check size={16} /> : '+'}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <section className="tracker-chart-card surface">
        <h3>مستوى الالتزام خلال الأسبوع</h3>
        <div className="tracker-bars">
          {recent7.map((d) => (
            <div key={d.key} className="tracker-bar-col">
              <div className="tracker-bar-track" title={`${toArabic(d.percent)}٪`}>
                <div className="tracker-bar-fill" style={{ height: `${Math.max(8, d.percent)}%` }} />
              </div>
              <small>{d.key === todayKey ? 'اليوم' : d.short}</small>
            </div>
          ))}
        </div>
        <div className="tracker-month-breakdown">
          <span>أيام الإتمام الكامل (٥/٥): <strong>{toArabic(monthStats.fullDays)} يومًا</strong></span>
          <span>جماعة: <strong>{toArabic(monthStats.jamaahTotal)}</strong> · في وقتها: <strong>{toArabic(monthStats.ontimeTotal)}</strong> · قضاء: <strong>{toArabic(monthStats.lateTotal)}</strong></span>
          <span>النوافل والأذكار (٣٠ يومًا): <strong>{toArabic(monthStats.habitsAdherence)}٪</strong></span>
        </div>
      </section>
    </div>
  );
}
