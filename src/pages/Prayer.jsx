import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, Clock3, Compass, LocateFixed, MapPin, Moon, Navigation, Sparkles, Sunrise } from 'lucide-react';
import { useApp } from '../store';
import { CITIES, formatCountdown, formatGregorian, formatHijri, formatTime, METHODS, PRAYERS, qiblaBearing, toArabic } from '../lib';
import { PageHeading } from '../components/UI';
import { LiveCountdown, PrayerIcon } from '../components/PrayerWidgets';
import CitySearch from '../components/CitySearch';

export function PrayerPage() {
  const { now, hijriDate, location, setLocation, locate, locationBusy, methodId, setMethodId, timings, nextPrayer, prayerSource, currentMethod } = useApp();
  return <div className="inner-page prayer-page">
    <PageHeading eyebrow="الصَّلَاةُ نُورٌ" title="مواقيت الصلاة" description="رتّب يومك حول صلاتك، فكل صلاة موعد مع الطمأنينة." icon={Clock3}>
      <button className="button button-secondary" onClick={locate} disabled={locationBusy} aria-busy={locationBusy}><LocateFixed size={17}/>{locationBusy ? 'جارٍ تحديد الموقع...' : 'تحديد موقعي'}</button>
    </PageHeading>
    <div className="prayer-page-grid">
      <section className="next-prayer-banner"><div className="next-banner-icon"><Moon size={27}/></div><div className="next-banner-copy"><span><i/> الصَّلَاةُ الْقَادِمَة</span><h2>{nextPrayer ? `صلاة ${nextPrayer.label}` : 'مواقيت الصلاة'}</h2><p><MapPin size={15}/> {location.label}{nextPrayer?.tomorrow && ' · غدًا'}</p></div><div className="next-countdown"><small>الوقت المتبقي</small><strong dir="ltr">{nextPrayer ? <LiveCountdown remaining={nextPrayer.remaining} capturedAt={now.getTime()}/> : '—'}</strong><span>ساعة <i/> دقيقة <i/> ثانية</span></div><div className="next-banner-pattern" aria-hidden="true">✧</div></section>
      <section className="location-settings surface"><div className="settings-heading"><span><MapPin size={19}/></span><div><h2>الموقع وطريقة الحساب</h2><p>اضبط المواقيت حسب مكانك</p></div></div><label>المدينة<select value={location.id} onChange={(event) => { const city = CITIES.find((item) => item.id === event.target.value); if (city) setLocation(city); }}>{location.id === 'current' && <option value="current">موقعك الحالي</option>}{location.source === 'geonames' && <option value={location.id}>{location.label}</option>}{CITIES.map((city) => <option key={city.id} value={city.id}>{city.label}</option>)}</select></label><label>طريقة حساب الصلاة<select value={methodId} onChange={(event) => setMethodId(Number(event.target.value))}>{METHODS.map((method) => <option key={method.id} value={method.id}>{method.label}</option>)}</select></label><button className="text-button" onClick={locate} disabled={locationBusy} aria-busy={locationBusy}><LocateFixed size={16}/> {locationBusy ? 'جارٍ تحديد الموقع...' : 'استخدام موقعي الحالي'}</button><Link className="text-button" to="/settings"><Sparkles size={16}/> ضبط تنبيهات الأذان من الإعدادات</Link><CitySearch/></section>
    </div>
    <section className="schedule-section surface">
      <div className="schedule-heading"><div><span>مَوَاعِيدُ الْيَوْم</span><h2>صلاتك، في وقتها</h2><p><CalendarDays size={15}/> {formatGregorian(now, location.timeZone)} <i/> {hijriDate}</p></div><span className="schedule-source"><i/>{prayerSource === 'live' ? 'مواقيت محدّثة' : prayerSource === 'loading' ? 'جارٍ تحديث المواقيت' : 'حساب تقريبي'}</span></div>
      <div className="schedule-grid">{PRAYERS.map((prayer) => <div className={`schedule-item ${nextPrayer?.key === prayer.key ? 'current' : ''}`} key={prayer.key}><span className="schedule-icon"><PrayerIcon type={prayer.icon} size={24}/></span><span>{prayer.label}</span><strong dir="ltr">{formatTime(nextPrayer?.key === prayer.key && nextPrayer?.tomorrow ? nextPrayer.time : timings?.[prayer.key])}</strong>{nextPrayer?.key === prayer.key && <small>الصلاة القادمة{nextPrayer.tomorrow ? ' غدًا' : ''}</small>}</div>)}</div>
      <div className="schedule-foot"><span><Sunrise size={17}/> الشروق <b dir="ltr">{formatTime(timings?.Sunrise)}</b></span><span>طريقة الحساب: {currentMethod.label}</span></div>
    </section>
    <div className="prayer-note"><Sparkles size={18}/><p>المواقيت تقديرية وقد تختلف دقائق عن المساجد المحلية. يُفضّل الرجوع إلى تقويم بلدك، والتاريخ الهجري المعروض تقريبي وقد يختلف بحسب الرؤية.</p></div>
    <div className="prayer-promo-grid"><Link to="/calendar" className="qibla-promo surface"><span><CalendarDays size={22}/></span><div><strong>خطّط لشهرك</strong><small>التقويم الهجري ومواقيت الشهر كاملة</small></div><span className="qibla-promo-link">افتح التقويم ←</span></Link>
    <Link to="/qibla" className="qibla-promo surface"><span><Compass size={22}/></span><div><strong>هل تريد معرفة اتجاه القبلة؟</strong><small>اعرف اتجاه القبلة من موقعك بخطوة واحدة</small></div><span className="qibla-promo-link">اكتشف الآن ←</span></Link>
    <Link to="/mosques" className="qibla-promo surface"><span><MapPin size={22}/></span><div><strong>أقرب المساجد حولك</strong><small>استعرض المساجد القريبة من موقعك ومسافاتها</small></div><span className="qibla-promo-link">ابحث الآن ←</span></Link></div>
  </div>;
}

export function QiblaPage() {
  const { location, locate, locationBusy } = useApp();
  const bearing = qiblaBearing(location);
  const rounded = Math.round(bearing);
  return <div className="inner-page qibla-page">
    <PageHeading eyebrow="وَحَيْثُ مَا كُنْتُمْ فَوَلُّوا وُجُوهَكُمْ شَطْرَهُ" title="اتجاه القبلة" description="أينما كنت، اعرف اتجاه بيت الله الحرام من موقعك." icon={Compass}/>
    <div className="qibla-layout"><div className="compass-card surface"><div className="compass-card-heading"><span>اتجاه القبلة من <b>{location.label}</b></span><Compass size={18}/></div><div className="compass-face" aria-label={`اتجاه القبلة ${toArabic(rounded)} درجة من الشمال الحقيقي`}>
      <span className="compass-cardinal north">شمال</span><span className="compass-cardinal east">شرق</span><span className="compass-cardinal south">جنوب</span><span className="compass-cardinal west">غرب</span><div className="compass-ticks"/><div className="compass-inner"/><div className="compass-needle" style={{ transform: `translate(-50%, -50%) rotate(${bearing}deg)` }}><span className="needle-tip"/><span className="needle-tail"/></div><span className="compass-center"><Navigation size={21} fill="currentColor"/></span>
    </div><div className="bearing-number"><strong>{toArabic(rounded)}°</strong><span>من الشمال الحقيقي باتجاه عقارب الساعة</span></div></div>
      <div className="qibla-info"><div className="qibla-info-card"><span className="qibla-info-icon"><Navigation size={23}/></span><span>وَجْهَتُكَ الْمُبَارَكَة</span><h2>وجهتك نحو<br/>البيت العتيق</h2><p>الاتجاه محسوب من موقعك إلى الكعبة المشرفة. استخدم بوصلة جهازك لمعرفة الشمال الحقيقي، ثم اتجه بالزاوية المعروضة.</p><button className="button button-gold" onClick={locate} disabled={locationBusy} aria-busy={locationBusy}><LocateFixed size={17}/> {locationBusy ? 'جارٍ تحديد الموقع...' : 'تحديد موقعي بدقة'}</button></div><div className="qibla-location surface"><MapPin size={19}/><div><small>الموقع المستخدم</small><strong>{location.label}</strong></div><Link to="/prayer">تغيير المدينة</Link></div><p className="qibla-disclaimer">اتجه بالزاوية المعروضة من الشمال الحقيقي وفق موقعك المحدّد.</p></div>
    </div>
  </div>;
}
