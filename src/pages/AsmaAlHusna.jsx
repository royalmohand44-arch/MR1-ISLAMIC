import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Search, Sparkles } from 'lucide-react';
import { normalizeArabic, toArabic } from '../lib';
import { useApp } from '../store';
import { EmptyState, PageHeading } from '../components/UI';

export default function AsmaAlHusna() {
  const { copyText } = useApp();
  const [names, setNames] = useState([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}data/asma-ul-husna.json`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setNames(Array.isArray(data) ? data : []);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return names;
    return names.filter((n) => normalizeArabic(`${n.name} ${n.meaning}`).includes(q));
  }, [names, query]);

  return (
    <div className="inner-page asma-page">
      <PageHeading
        eyebrow="وَلِلَّهِ الْأَسْمَاءُ الْحُسْنَىٰ فَادْعُوهُ بِهَا"
        title="أسماء الله الحسنى"
        description="تعرّف على أسماء الله الحسنى التسعة والتسعين ومعانيها وتدبّر عظمتها."
        icon={Sparkles}
      />

      <div className="list-caption">
        <div>
          <h2>الأسماء التسعة والتسعون</h2>
          <p>عرض {toArabic(filtered.length)} من ٩٩ اسمًا</p>
        </div>
        <label className="field-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو المعنى..."
            aria-label="بحث في أسماء الله الحسنى"
          />
        </label>
      </div>

      {status === 'loading' && <div className="surface hadith-loading" role="status">جارٍ تحميل أسماء الله الحسنى...</div>}
      {status === 'error' && <EmptyState title="تعذّر تحميل البيانات" description="حاول إعادة فتح الصفحة." />}
      {status === 'ready' && (
        filtered.length ? (
          <div className="asma-grid">
            {filtered.map((item) => (
              <article key={item.id} className="asma-card surface">
                <div className="asma-card-top">
                  <span className="asma-index">{toArabic(item.id)}</span>
                  <button
                    type="button"
                    className="copy-button"
                    aria-label={`نسخ ${item.name}`}
                    onClick={() => copyText(`${item.name} — ${item.meaning}`)}
                  >
                    <Copy size={14} />
                  </button>
                </div>
                <h3>{item.name}</h3>
                <p>{item.meaning}</p>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="لم نعثر على نتيجة" description="جرّب كلمة بحث أخرى." />
        )
      )}
    </div>
  );
}
