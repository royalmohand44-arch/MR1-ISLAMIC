import React, { Component, lazy } from 'react';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { BookOpen, Settings as SettingsIcon, WifiOff, X } from 'lucide-react';
import { AppProvider, useApp } from './store';
import { EmptyState, Layout } from './components/UI';

const Dashboard = lazy(() => import('./pages/Dashboard'));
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
const Settings = lazy(() => import('./pages/Settings'));
const Account = lazy(() => import('./pages/Account'));
const Install = lazy(() => import('./pages/Install'));

function MushafOfflineGate() {
  return <div className="mushaf-invalid">
    <Link to="/" className="mushaf-exit" aria-label="خروج من المصحف إلى الرئيسية" title="خروج من المصحف">
      <X size={16} aria-hidden="true"/><span>خروج</span>
    </Link>
    <EmptyState
      icon={WifiOff}
      title="المصحف الشريف يتطلب اتصالًا أو تحميلًا مسبقًا"
      description="اتصل بالإنترنت لتصفّح المصحف الشريف، أو حمّل حزمة المصحف مرة واحدة من الإعدادات للعمل دون إنترنت."
    >
      <Link className="button button-primary" to="/quran"><BookOpen size={17}/> قراءة السور أوفلاين</Link>
      <Link className="button button-secondary" to="/settings"><SettingsIcon size={17}/> الإعدادات والتنزيلات</Link>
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
  return <HashRouter><AppProvider><Routes><Route element={<Layout/>}>
    <Route index element={<Dashboard/>}/>
    <Route path="quran" element={<QuranHome/>}/><Route path="quran/:id" element={<QuranReader/>}/>
    <Route path="mushaf" element={<MushafRoute/>}/><Route path="mushaf/:page" element={<MushafRoute/>}/>
    <Route path="adhkar" element={<AdhkarHome/>}/><Route path="adhkar/:id" element={<AdhkarCategory/>}/>
    <Route path="listen" element={<Listening/>}/><Route path="prayer" element={<PrayerPage/>}/>
    <Route path="qibla" element={<QiblaPage/>}/><Route path="tasbih" element={<Tasbih/>}/>
    <Route path="favorites" element={<Favorites/>}/>
    <Route path="memorize" element={<Memorize/>}/><Route path="calendar" element={<CalendarPage/>}/>
    <Route path="library" element={<Library/>}/>
    <Route path="settings" element={<Settings/>}/>
    <Route path="account" element={<Account/>}/>
    <Route path="install" element={<Install/>}/>
    <Route path="*" element={<Dashboard/>}/>
  </Route></Routes></AppProvider></HashRouter>;
}
