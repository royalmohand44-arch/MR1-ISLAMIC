import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, BookOpenCheck, Calendar, Check, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useApp } from '../store';
import { localDayKey, toArabic } from '../lib';
import { mushafPages } from '../data';
import { PageHeading } from '../components/UI';

const PRESET_DAYS = [7, 15, 30, 60];

export default function Khatmah() {
  const { khatmah, startKhatmah, recordKhatmahProgress, stopKhatmah, lastRead, chapters } = useApp();
  const [daysInput, setDaysInput] = useState(khatmah.totalDays || 30);
  const [startPageInput, setStartPageInput] = useState(1);
  const todayKey = localDayKey();

  const stats = useMemo(() => {
    const startPage = Math.max(1, Math.min(604, Number(khatmah.startPage) || 1));
    const currentPage = Math.max(startPage, Math.min(604, Number(khatmah.currentPage) || startPage));
    const totalRemaining = Math.max(0, 604 - startPage + 1);
    const totalDays = Math.max(3, Number(khatmah.totalDays) || 30);
    const dailyPages = Math.max(1, Math.ceil(totalRemaining / totalDays));
    const perPrayer = Math.max(1, Math.ceil(dailyPages / 5));
    const pagesDone = Math.max(0, currentPage - startPage);
    const percent = Math.min(100, Math.round((currentPage / 604) * 100));
    const todayDonePages = khatmah.completedDays?.[todayKey] || 0;
    const todayTargetEnd = Math.min(604, currentPage + dailyPages - 1);
    const pageMeta = mushafPages[currentPage - 1];
    const currentSurah = chapters.find((c) => c.id === (pageMeta?.sura || 1));
    const remainingPages = Math.max(0, 604 - currentPage + 1);
    const estDaysLeft = Math.ceil(remainingPages / dailyPages);
    return {
      startPage, currentPage, totalDays, dailyPages, perPrayer, pagesDone,
      percent, todayDonePages, todayTargetEnd, currentSurah, remainingPages, estDaysLeft,
    };
  }, [khatmah, todayKey, chapters]);

  const resumePage = useMemo(() => {
    if (!lastRead?.surah) return 1;
    const found = mushafPages.findIndex((p) => p.sura > lastRead.surah || (p.sura === lastRead.surah && p.aya > lastRead.ayah));
    return found === -1 ? 604 : Math.max(1, found);
  }, [lastRead]);

  return (
    <div className="inner-page khatmah-page">
      <PageHeading
        eyebrow="وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا"
        title="الختمة والورد اليومي"
        description="حدّد مدة ختمتك، وتابع وردك اليومي بسهولة مع تذكير الصفحات المطلوبة يوميًا."
        icon={BookOpenCheck}
      />

      {khatmah.active ? (
        <div className="khatmah-active-grid">
          <section className="khatmah-hero surface">
            <div className="khatmah-hero-head">
              <div>
                <span className="detail-kicker"><Sparkles size={14} /> خطتك الجارية</span>
                <h2>الصفحة {toArabic(stats.currentPage)} من ٦٠٤</h2>
                <p>سورة {stats.currentSurah?.name || 'الفاتحة'} · {toArabic(stats.percent)}٪ من المصحف</p>
              </div>
              <button type="button" className="button button-secondary button-compact" onClick={stopKhatmah}>
                <RotateCcw size={14} /> خطة جديدة
              </button>
            </div>

            <div className="progress-track" role="progressbar" aria-label="تقدم الختمة" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent}>
              <span style={{ width: `${stats.percent}%` }} />
            </div>

            <div className="khatmah-stats-row">
              <div className="khatmah-stat-box">
                <small>الورد اليومي</small>
                <strong>{toArabic(stats.dailyPages)} صفحة</strong>
                <span>نحو {toArabic(stats.perPrayer)} صفحات بعد كل صلاة</span>
              </div>
              <div className="khatmah-stat-box">
                <small>نطاق ورد اليوم</small>
                <strong>ص {toArabic(stats.currentPage)} ← {toArabic(stats.todayTargetEnd)}</strong>
                <span>{stats.todayDonePages > 0 ? `أُنجز اليوم ${toArabic(stats.todayDonePages)} ص` : 'لم يُسجَّل إتمام اليوم بعد'}</span>
              </div>
              <div className="khatmah-stat-box">
                <small>المتبقي للختم</small>
                <strong>{toArabic(stats.remainingPages)} صفحة</strong>
                <span>نحو {toArabic(stats.estDaysLeft)} يومًا لإتمام الختمة</span>
              </div>
            </div>

            <div className="khatmah-actions">
              <Link className="button button-primary" to={`/mushaf/${stats.currentPage}`}>
                <BookOpen size={16} /> اقرأ ورد اليوم في المصحف
              </Link>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => recordKhatmahProgress(Math.min(604, stats.todayTargetEnd + 1), stats.dailyPages)}
              >
                <Check size={16} /> سجّل إتمام ورد اليوم
              </button>
            </div>
          </section>

          <section className="khatmah-adjust surface">
            <h3>تحديث الموضع يدويًا</h3>
            <p>أدخل رقم الصفحة التي توقفت عندها لحفظ تقدمك ومزامنته مع حسابك.</p>
            <div className="khatmah-manual-row">
              <input
                type="number"
                min={1}
                max={604}
                value={stats.currentPage}
                aria-label="رقم الصفحة الحالية في الختمة"
                onChange={(e) => {
                  const val = Math.min(604, Math.max(1, Number(e.target.value) || 1));
                  recordKhatmahProgress(val, stats.todayDonePages || 1);
                }}
              />
              <button type="button" className="button button-secondary button-compact" onClick={() => recordKhatmahProgress(resumePage, stats.todayDonePages || 1)}>
                استخدام آخر قراءة (ص {toArabic(resumePage)})
              </button>
            </div>
          </section>
        </div>
      ) : (
        <section className="khatmah-setup surface">
          <div className="khatmah-setup-head">
            <span className="settings-card-icon"><Calendar size={20} /></span>
            <div>
              <h2>ابدأ ختمة جديدة</h2>
              <p>اختر عدد الأيام المناسبة لك وسيُحسب وردك اليومي تلقائيًا.</p>
            </div>
          </div>

          <div className="khatmah-presets">
            {PRESET_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                className={`chip-toggle ${daysInput === d ? 'active' : ''}`}
                aria-pressed={daysInput === d}
                onClick={() => setDaysInput(d)}
              >
                ختمة في {toArabic(d)} يومًا ({toArabic(Math.ceil(604 / d))} ص/يوم)
              </button>
            ))}
          </div>

          <div className="khatmah-form-grid">
            <label className="settings-field">
              المدة بالأيام (من ٣ إلى ٣٦٥)
              <input
                type="number"
                min={3}
                max={365}
                value={daysInput}
                onChange={(e) => setDaysInput(Math.min(365, Math.max(3, Number(e.target.value) || 30)))}
              />
            </label>
            <label className="settings-field">
              البدء من صفحة
              <input
                type="number"
                min={1}
                max={604}
                value={startPageInput}
                onChange={(e) => setStartPageInput(Math.min(604, Math.max(1, Number(e.target.value) || 1)))}
              />
            </label>
          </div>

          <div className="khatmah-preview-note">
            المطلوب يوميًا: <strong>{toArabic(Math.ceil((604 - startPageInput + 1) / Math.max(3, daysInput)))} صفحة</strong> يوميًا تقريبًا.
          </div>

          <div className="khatmah-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => startKhatmah({ totalDays: daysInput, startPage: startPageInput })}
            >
              <Play size={16} /> ابدأ الخطة الآن
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setStartPageInput(resumePage)}
            >
              البدء من آخر صفحة قرأتها (ص {toArabic(resumePage)})
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
