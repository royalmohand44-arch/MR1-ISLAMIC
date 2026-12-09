import React, { Component, lazy } from 'react';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { BookOpen, Download, Settings as SettingsIcon, WifiOff, X } from 'lucide-react';
import { AppProvider, useApp } from './store';
import { toArabic } from './lib';
import { EmptyState, Layout } from './components/UI';
import AdhanOverlay from './components/AdhanOverlay';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Sections = lazy(() => import('./pages/Sections'));
const QuranHome = lazy(() => import('./pages/Quran').then((module) => ({ default: module.QuranHome })));
const QuranReader = lazy(() => import('./pages/Quran').then((module) => ({ default: module.QuranReader })));
const Mushaf = lazy(() => import('./pages/Mushaf'));
const AdhkarHome = lazy(() => import('./pages/Adhkar').then((module) => ({ default: module.AdhkarHome })));
const AdhkarCategory = lazy(() => import('./pages/Adhkar').then((module) => ({ default: module.AdhkarCategory })));
const Listening = lazy(() => import('./pages/Listening'));
const PrayerPage = lazy(() => import('./pages/Prayer').then((module) => ({ default: module.PrayerPage })));
const QiblaPage = lazy(() => import('./pages/Prayer').then((module) => ({ default: module.QiblaPage })));
const Tasbih = lazy(() => import('./pages/Tasbih'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Memorize = lazy(() => import('./pages/Memorize'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const Library = lazy(() => import('./pages/Library'));
const Khatmah = lazy(() => import('./pages/Khatmah'));
const Tracker = lazy(() => import('./pages/Tracker'));
const AsmaAlHusna = lazy(() => import('./pages/AsmaAlHusna'));
const DuasRuqyah = lazy(() => import('./pages/DuasRuqyah'));
const ZakatCalculator = lazy(() => import('./pages/ZakatCalculator'));
const Mosques = lazy(() => import('./pages/Mosques'));
const Settings = lazy(() => import('./pages/Settings'));
const Account = lazy(() => import('./pages/Account'));
const Install = lazy(() => import('./pages/Install'));

function MushafOfflineGate() {
  const { online, downloadMushaf, mushafDownloadProgress } = useApp();
  return <div className="mushaf-invalid">
    <Link to="/" className="mushaf-exit" aria-label="خروج من المصحف إلى الرئيسية" title="خروج من المصحف">
      <X size={16} aria-hidden="true"/><span>خروج</span>
    </Link>
    <EmptyState
      icon={WifiOff}
      title="المصحف الشريف يتطلب اتصالًا أو تحميلًا مسبقًا"
      description="اتصل بالإنترنت لتصفّح المصحف الشريف، أو حمّل حزمة المصحف مرة واحدة للعمل دون إنترنت."
    >
      <button
        type="button"
        className="button button-primary"
        disabled={!online || mushafDownloadProgress !== null}
        onClick={downloadMushaf}
      >
        <Download size={16}/> {mushafDownloadProgress !== null ? `جارٍ التحميل ${toArabic(mushafDownloadProgress)}٪` : 'تحميل المصحف أوفلاين'}
      </button>
      <Link className="button button-secondary" to="/quran"><BookOpen size={16}/> قراءة السور أوفلاين</Link>
      <Link className="button button-secondary" to="/settings"><SettingsIcon size={16}/> الإعدادات</Link>
    </EmptyState>
  </div>;
}

class MushafErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <MushafOfflineGate/>;
    return this.props.children;
  }
}

function MushafRoute() {
  const { online, mushafOffline } = useApp();
  if (!online && !mushafOffline) return <MushafOfflineGate/>;
  return <MushafErrorBoundary key={online ? 'on' : 'off'}><Mushaf/></MushafErrorBoundary>;
}

export default function App() {
  return <HashRouter>
    <AppProvider>
      <AdhanOverlay />
      <Routes>
        <Route element={<Layout/>}>
          <Route index element={<Dashboard/>}/>
          <Route path="sections" element={<Sections/>}/>
          <Route path="quran" element={<QuranHome/>}/>
          <Route path="quran/:id" element={<QuranReader/>}/>
          <Route path="mushaf" element={<MushafRoute/>}/>
          <Route path="mushaf/:page" element={<MushafRoute/>}/>
          <Route path="adhkar" element={<AdhkarHome/>}/>
          <Route path="adhkar/:id" element={<AdhkarCategory/>}/>
          <Route path="listen" element={<Listening/>}/>
          <Route path="prayer" element={<PrayerPage/>}/>
          <Route path="qibla" element={<QiblaPage/>}/>
          <Route path="tasbih" element={<Tasbih/>}/>
          <Route path="favorites" element={<Favorites/>}/>
          <Route path="memorize" element={<Memorize/>}/>
          <Route path="calendar" element={<CalendarPage/>}/>
          <Route path="library" element={<Library/>}/>
          <Route path="khatmah" element={<Khatmah/>}/>
          <Route path="tracker" element={<Tracker/>}/>
          <Route path="asma" element={<AsmaAlHusna/>}/>
          <Route path="duas" element={<DuasRuqyah/>}/>
          <Route path="zakat" element={<ZakatCalculator/>}/>
          <Route path="mosques" element={<Mosques/>}/>
          <Route path="settings" element={<Settings/>}/>
          <Route path="account" element={<Account/>}/>
          <Route path="install" element={<Install/>}/>
          <Route path="*" element={<Dashboard/>}/>
        </Route>
      </Routes>
    </AppProvider>
  </HashRouter>;
}
