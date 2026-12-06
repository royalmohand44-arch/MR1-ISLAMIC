import React, { lazy } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './store';
import { Layout } from './components/UI';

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

export default function App() {
  return <HashRouter><AppProvider><Routes><Route element={<Layout/>}>
    <Route index element={<Dashboard/>}/>
    <Route path="quran" element={<QuranHome/>}/><Route path="quran/:id" element={<QuranReader/>}/>
    <Route path="mushaf" element={<Mushaf/>}/><Route path="mushaf/:page" element={<Mushaf/>}/>
    <Route path="adhkar" element={<AdhkarHome/>}/><Route path="adhkar/:id" element={<AdhkarCategory/>}/>
    <Route path="listen" element={<Listening/>}/><Route path="prayer" element={<PrayerPage/>}/>
    <Route path="qibla" element={<QiblaPage/>}/><Route path="tasbih" element={<Tasbih/>}/>
    <Route path="favorites" element={<Favorites/>}/>
    <Route path="memorize" element={<Memorize/>}/><Route path="calendar" element={<CalendarPage/>}/><Route path="library" element={<Library/>}/>
    <Route path="*" element={<Dashboard/>}/>
  </Route></Routes></AppProvider></HashRouter>;
}
