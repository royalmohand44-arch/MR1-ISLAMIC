import React, { useEffect, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { loadCityIndex, searchCityIndex } from '../cities';
import { toArabic } from '../lib';
import { useApp } from '../store';

export default function CitySearch() {
  const { setLocation, notify } = useApp();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState({ status: 'idle', items: [] });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) { setResult({ status: 'idle', items: [] }); return undefined; }
    let active = true;
    setResult({ status: 'loading', items: [] });
    const timer = window.setTimeout(() => {
      loadCityIndex().then((index) => {
        if (active) setResult({ status: 'ready', items: searchCityIndex(index, term) });
      }).catch(() => { if (active) setResult({ status: 'error', items: [] }); });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, retry]);

  return <div className="city-search">
    <label htmlFor="world-city-search">ابحث عن مدينة أخرى</label>
    <div className="city-search-input"><Search size={17} aria-hidden="true"/><input id="world-city-search" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} placeholder="مثال: الإسكندرية أو London" autoComplete="off"/></div>
    <small>يُحمَّل دليل المدن من الموقع عند أول بحث، ثم يُبحث على جهازك. يشمل مدنًا كبيرة وعواصم، وقد لا يشمل المدن الصغيرة.</small>
    <div role="status" aria-live="polite" className="city-search-status">
      {result.status === 'loading' && 'جارٍ البحث عن المدن...'}
      {result.status === 'error' && <>تعذّر تحميل قائمة المدن. تحقق من اتصالك، أو اختر مدينة من القائمة أعلاه. <button type="button" onClick={() => setRetry((value) => value + 1)}>إعادة المحاولة</button></>}
      {result.status === 'ready' && !result.items.length && 'لم نجد هذه المدينة؛ جرّب اسمًا آخر أو استخدم موقعك الحالي.'}
      {result.status === 'ready' && result.items.length > 0 && `تظهر ${toArabic(result.items.length)} نتائج، اختر مدينتك.`}
    </div>
    {result.status === 'ready' && result.items.length > 0 && <ul className="city-results" aria-label="نتائج البحث عن المدن">{result.items.map(({ city, name, country, region }) => <li key={city.id}><button type="button" onClick={() => {
      setLocation(city); setQuery(''); setResult({ status: 'idle', items: [] }); notify(`تم اختيار ${city.label}`);
    }}><MapPin size={16}/><span><strong>{city.label}</strong><small dir="auto">{name} · {country}{region ? ` · ${region}` : ''}</small></span></button></li>)}</ul>}
    <small className="city-credit">المدن: <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · <a href="/licenses/GEONAMES-SOURCE.txt" target="_blank" rel="noreferrer">المصدر والتعديلات</a></small>
  </div>;
}
