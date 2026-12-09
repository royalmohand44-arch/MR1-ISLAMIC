import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, HeartHandshake, RotateCcw, Search, Shield } from 'lucide-react';
import { normalizeArabic, toArabic } from '../lib';
import { useApp } from '../store';
import { EmptyState, PageHeading } from '../components/UI';

export default function DuasRuqyah() {
  const { copyText } = useApp();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [tab, setTab] = useState('quranic');
  const [query, setQuery] = useState('');
  const [ruqyahCounts, setRuqyahCounts] = useState({});

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}data/duas-ruqyah.json`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.json();
      })
      .then((body) => {
        if (!active) return;
        setData(body);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => { active = false; };
  }, []);

  const list = useMemo(() => {
    if (!data) return [];
    const raw = tab === 'quranic'
      ? (data.quranicDuas || [])
      : tab === 'prophetic'
        ? (data.propheticDuas || [])
        : (data.ruqyah || []);
    const q = normalizeArabic(query);
    if (!q) return raw;
    return raw.filter((item) => normalizeArabic(`${item.title} ${item.text} ${item.source}`).includes(q));
  }, [data, tab, query]);

  const tapRuqyah = (id, target) => {
    setRuqyahCounts((prev) => ({
      ...prev,
      [id]: Math.min(target, (prev[id] || 0) + 1),
    }));
  };

  return (
    <div className="inner-page duas-page">
      <PageHeading
        eyebrow="وَقَالَ رَبُّكُمُ ادْعُونِي أَسْتَجِبْ لَكُمْ"
        title="الأدعية والرقية الشرعية"
        description="أدعية قرآنية ونبوية صحيحة، مع متن الرقية الشرعية كاملة للتحصين والشفاء أوفلاين."
        icon={tab === 'ruqyah' ? Shield : HeartHandshake}
      />

      <div className="library-toolbar">
        <div className="library-filter" role="tablist" aria-label="أقسام الأدعية والرقية">
          <button type="button" role="tab" aria-selected={tab === 'quranic'} className={tab === 'quranic' ? 'active' : ''} onClick={() => setTab('quranic')}>
            أدعية قرآنية
          </button>
          <button type="button" role="tab" aria-selected={tab === 'prophetic'} className={tab === 'prophetic' ? 'active' : ''} onClick={() => setTab('prophetic')}>
            أدعية نبوية
          </button>
          <button type="button" role="tab" aria-selected={tab === 'ruqyah'} className={tab === 'ruqyah' ? 'active' : ''} onClick={() => setTab('ruqyah')}>
            الرقية الشرعية
          </button>
        </div>

        <label className="field-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في الأدعية أو الرقية..."
            aria-label="بحث في الأدعية والرقية"
          />
        </label>
      </div>

      {tab === 'ruqyah' && (
        <div className="dhikr-progress surface" style={{ marginBottom: 14 }}>
          <div>
            <strong>متابعة الرقية الشرعية</strong>
            <span>يمكنك قراءتها بنية التحصين والشفاء مع التوكل التام على الله.</span>
          </div>
          <button type="button" onClick={() => setRuqyahCounts({})}>
            <RotateCcw size={15} /> إعادة العدّ
          </button>
        </div>
      )}

      {status === 'loading' && <div className="surface hadith-loading" role="status">جارٍ تحميل الأدعية والرقية...</div>}
      {status === 'error' && <EmptyState title="تعذّر تحميل الأدعية" description="حاول إعادة فتح الصفحة." />}
      {status === 'ready' && (
        list.length ? (
          <div className="dhikr-list">
            {list.map((item, idx) => {
              const target = Number(item.count) || 1;
              const done = ruqyahCounts[item.id] || 0;
              const complete = tab === 'ruqyah' && done >= target;
              return (
                <article key={item.id} className={`dhikr-card surface ${complete ? 'dhikr-complete' : ''}`}>
                  <div className="dhikr-card-head">
                    <span className="dhikr-order">{toArabic(idx + 1)}</span>
                    <span>{item.title}</span>
                    <div>
                      <button
                        type="button"
                        className="copy-button"
                        aria-label={`نسخ ${item.title}`}
                        onClick={() => copyText(`${item.title}\n${item.text}\n(${item.source})`)}
                      >
                        <Copy size={16} />
                      </button>
                    </div>
                  </div>
                  <p className="dhikr-text">{item.text}</p>
                  <div className="dhikr-card-foot">
                    <span>{item.source}</span>
                    {tab === 'ruqyah' && (
                      <button
                        type="button"
                        className={`count-button ${complete ? 'completed' : ''}`}
                        disabled={complete}
                        onClick={() => tapRuqyah(item.id, target)}
                      >
                        {complete ? <><Check size={16} /> اكتمل</> : <>تسجيل قراءة <b>{toArabic(done)} / {toArabic(target)}</b></>}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState title="لا توجد نتائج مطابقة" description="جرّب كلمة بحث أخرى." />
        )
      )}
    </div>
  );
}
