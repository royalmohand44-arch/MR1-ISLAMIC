import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, BookOpenCheck, Calendar, Check, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '../store';
import { localDayKey, toArabic } from '../lib';
import { mushafPages } from '../data';
import { ConfirmDialog, PageHeading } from '../components/UI';

const PLAN_PRESETS = [
  { days: 7, title: 'ختمة السبع', subtitle: 'نحو ٤ أجزاء يوميًا' },
  { days: 15, title: 'ختمة نصف شهر', subtitle: 'جزءان يوميًا' },
  { days: 30, title: 'الختمة الشهرية', subtitle: 'جزء واحد يوميًا' },
  { days: 60, title: 'الختمة الميسّرة', subtitle: 'نصف جزء يوميًا' },
];

export default function Khatmah() {
  const {
    khatmah, startKhatmah, recordKhatmahProgress,
    stopKhatmah, archiveKhatmah, lastRead, chapters,
  } = useApp();
  const [daysInput, setDaysInput] = useState(khatmah.totalDays || 30);
  const [startPageInput, setStartPageInput] = useState(1);
  const [confirmAction, setConfirmAction] = useState(null);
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

  const historyList = Array.isArray(khatmah?.history) ? khatmah.history : [];

  return (
    <div className="inner-page khatmah-page">
      <PageHeading
        eyebrow="وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا"
        title="الختمة والورد اليومي"
        description="اختر خطة تناسب وقتك، تابع وردك اليومي بسهولة، واحتفظ بسجل ختماتك المباركة."
        icon={BookOpenCheck}
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction === 'archive' ? 'إتمام وأرشفة هذه الختمة' : 'بدء خطة ختمة جديدة'}
        description={
          confirmAction === 'archive'
            ? 'سيتم حفظ هذه الختمة في سجل ختماتك السابقة وإغلاق الخطة الحالية. هل تريد المتابعة؟'
            : 'سيتم إغلاق خطتك الحالية لتبدأ خطة جديدة. هل أنت متأكد؟'
        }
        confirmLabel={confirmAction === 'archive' ? 'تأكيد الأرشفة' : 'نعم، خطة جديدة'}
        danger={confirmAction !== 'archive'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === 'archive') archiveKhatmah();
          else stopKhatmah();
          setConfirmAction(null);
        }}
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
              <div className="settings-actions-inline">
                <button type="button" className="button button-secondary button-compact" onClick={() => setConfirmAction('archive')}>
                  <Trophy size={14} /> أرشفة الختمة
                </button>
                <button type="button" className="button button-secondary button-compact" onClick={() => setConfirmAction('reset')}>
                  <RotateCcw size={14} /> خطة جديدة
                </button>
              </div>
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
              {stats.currentPage >= 604 && (
                <button
                  type="button"
                  className="button button-gold"
                  onClick={() => archiveKhatmah()}
                >
                  <Award size={16} /> ختمت بحمد الله — حفظ في السجل
                </button>
              )}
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
              <h2>اختر خطة ختمتك</h2>
              <p>قوالب جاهزة أو مدة مخصصة وسيُحسب وردك اليومي وتوزيع الصفحات بعد كل صلاة تلقائيًا.</p>
            </div>
          </div>

          <div className="khatmah-presets">
            {PLAN_PRESETS.map((p) => (
              <button
                key={p.days}
                type="button"
                className={`chip-toggle ${daysInput === p.days ? 'active' : ''}`}
                aria-pressed={daysInput === p.days}
                onClick={() => setDaysInput(p.days)}
              >
                {p.title} · {toArabic(p.days)} يوم ({p.subtitle})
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
            المطلوب يوميًا: <strong>{toArabic(Math.ceil((604 - startPageInput + 1) / Math.max(3, daysInput)))} صفحة</strong> يوميًا تقريبًا (نحو {toArabic(Math.max(1, Math.ceil(Math.ceil((604 - startPageInput + 1) / Math.max(3, daysInput)) / 5)))} صفحات بعد كل صلاة).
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

      {historyList.length > 0 && (
        <section className="khatmah-history surface" aria-label="سجل الختمات السابقة">
          <div className="khatmah-history-head">
            <h3><Trophy size={18} /> سجل ختماتك السابقة ({toArabic(historyList.length)})</h3>
          </div>
          <ul className="khatmah-history-list">
            {historyList.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>ختمة {toArabic(entry.totalDays)} يومًا</strong>
                  <small>
                    من ص {toArabic(entry.startPage || 1)} إلى ص {toArabic(entry.endPage || 604)} ·
                    بدأت {entry.startedAt ? new Date(entry.startedAt).toLocaleDateString('ar-EG') : '—'}
                  </small>
                </div>
                <span className="hadith-badge">أُنجزت {entry.completedAt ? new Date(entry.completedAt).toLocaleDateString('ar-EG') : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
