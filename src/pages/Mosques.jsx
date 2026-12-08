import React, { useEffect, useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, Navigation, RefreshCw, WifiOff } from 'lucide-react';
import { useApp } from '../store';
import { toArabic } from '../lib';
import { PageHeading } from '../components/UI';

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatDistance(km) {
  if (km < 1) return `${toArabic(Math.round(km * 1000))} متر`;
  return `${new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 }).format(km)} كم`;
}

export default function Mosques() {
  const { online, location, locate, locationBusy } = useApp();
  const [mosques, setMosques] = useState([]);
  const [status, setStatus] = useState('idle');
  const [radiusMeters, setRadiusMeters] = useState(3000);

  const loadMosques = async (radius = radiusMeters) => {
    if (!online) {
      setStatus('offline');
      return;
    }
    setStatus('loading');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 11000);
    const query = `[out:json][timeout:10];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${location.latitude},${location.longitude});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${location.latitude},${location.longitude}););out center 25;`;
    try {
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('Overpass error');
      const data = await res.json();
      const rows = (data?.elements || [])
        .map((el) => {
          const lat = el.lat ?? el.center?.lat;
          const lon = el.lon ?? el.center?.lon;
          if (!lat || !lon) return null;
          const name = el.tags?.['name:ar'] || el.tags?.name || 'مسجد';
          const address = el.tags?.['addr:street'] || el.tags?.['addr:city'] || '';
          return {
            id: `${el.type}-${el.id}`,
            name,
            address,
            lat,
            lon,
            distanceKm: haversineKm(location.latitude, location.longitude, lat, lon),
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 20);
      setMosques(rows);
      setStatus('ready');
    } catch {
      setStatus('error');
    } finally {
      window.clearTimeout(timer);
    }
  };

  useEffect(() => {
    loadMosques(radiusMeters);
  }, [location.latitude, location.longitude, radiusMeters, online]); // eslint-disable-line react-hooks/exhaustive-deps

  const googleMapsSearchUrl = `https://www.google.com/maps/search/mosque/@${location.latitude},${location.longitude},15z`;
  const osmSearchUrl = `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=15/${location.latitude}/${location.longitude}`;

  return (
    <div className="inner-page mosques-page">
      <PageHeading
        eyebrow="فِي بُيُوتٍ أَذِنَ اللَّهُ أَن تُرْفَعَ"
        title="أقرب المساجد"
        description={`استعرض المساجد القريبة من ${location.label} مع المسافة ورابط الاتجاه المباشر.`}
        icon={MapPin}
      >
        <button type="button" className="button button-secondary" onClick={() => locate()} disabled={locationBusy}>
          <LocateFixed size={16} /> {locationBusy ? 'جارٍ تحديد الموقع...' : 'تحديد موقعي'}
        </button>
      </PageHeading>

      <div className="mosques-toolbar surface">
        <div className="mosques-location-meta">
          <MapPin size={17} />
          <div>
            <strong>{location.label}</strong>
            <small dir="ltr">{location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}</small>
          </div>
        </div>
        <div className="mosques-controls">
          <label className="mosques-radius-label">
            النطاق
            <select value={radiusMeters} onChange={(e) => setRadiusMeters(Number(e.target.value))}>
              <option value={1500}>١٫٥ كم</option>
              <option value={3000}>٣ كم</option>
              <option value={6000}>٦ كم</option>
            </select>
          </label>
          <button type="button" className="button button-secondary button-compact" onClick={() => loadMosques(radiusMeters)} disabled={status === 'loading'}>
            <RefreshCw size={14} /> تحديث
          </button>
          <a className="button button-primary button-compact" href={googleMapsSearchUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> فتح على الخرائط
          </a>
        </div>
      </div>

      {!online || status === 'offline' ? (
        <div className="surface mosques-fallback">
          <WifiOff size={28} />
          <h3>عرض المساجد يتطلب اتصالًا بالإنترنت</h3>
          <p>يمكنك فتح تطبيق الخرائط للبحث الفوري حول موقعك بمجرد عودة الاتصال.</p>
          <a className="button button-primary" href={googleMapsSearchUrl} target="_blank" rel="noreferrer">
            فتح بحث المساجد في Google Maps
          </a>
        </div>
      ) : status === 'loading' ? (
        <div className="surface hadith-loading" role="status">جارٍ البحث عن المساجد القريبة منك...</div>
      ) : status === 'error' ? (
        <div className="surface mosques-fallback">
          <h3>تعذّر جلب قائمة المساجد حاليًا</h3>
          <p>قد يكون مزوّد الخرائط مزدحمًا مؤقتًا — يمكنك إعادة المحاولة أو فتح البحث مباشرة على الخرائط.</p>
          <div className="mosques-fallback-actions">
            <button type="button" className="button button-primary" onClick={() => loadMosques(radiusMeters)}>إعادة المحاولة</button>
            <a className="button button-secondary" href={googleMapsSearchUrl} target="_blank" rel="noreferrer">Google Maps</a>
            <a className="button button-secondary" href={osmSearchUrl} target="_blank" rel="noreferrer">OpenStreetMap</a>
          </div>
        </div>
      ) : mosques.length ? (
        <div className="mosques-grid">
          {mosques.map((m) => (
            <article key={m.id} className="mosque-card surface">
              <div className="mosque-card-head">
                <span className="mosque-distance">{formatDistance(m.distanceKm)}</span>
                <h3>{m.name}</h3>
                {m.address && <p>{m.address}</p>}
              </div>
              <a
                className="button button-secondary button-compact"
                href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lon}`}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={14} /> الاتجاه للمسجد
              </a>
            </article>
          ))}
        </div>
      ) : (
        <div className="surface mosques-fallback">
          <h3>لم يُسجّل مسجد في هذا النطاق</h3>
          <p>جرّب توسيع النطاق إلى ٦ كم أو البحث عبر خرائط Google.</p>
          <a className="button button-primary" href={googleMapsSearchUrl} target="_blank" rel="noreferrer">
            بحث في Google Maps
          </a>
        </div>
      )}
    </div>
  );
}
