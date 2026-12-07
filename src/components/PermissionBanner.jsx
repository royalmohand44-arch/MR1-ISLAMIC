import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, MapPin, Volume2, VolumeX, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../store';

export function PermissionLaunchBanner() {
  const { settings, permissions, requestPermissionsFlow, updateSettings } = useApp();
  if (Capacitor.isNativePlatform() || settings.onboardingDone) return null;
  if (permissions.notifications === 'granted' && permissions.location === 'granted') return null;

  return <section className="permission-banner surface" aria-label="تفعيل الأذونات">
    <div className="permission-banner-copy">
      <span className="permission-banner-icon" aria-hidden="true"><Bell size={18}/></span>
      <div>
        <strong>فعّل الإشعارات وتحديد الموقع</strong>
        <p>لتلقي تنبيهات الأذان والأذكار اليومية وضبط مواقيت الصلاة واتجاه القبلة حسب موقعك.</p>
      </div>
    </div>
    <div className="permission-banner-actions">
      <button type="button" className="button button-primary" onClick={() => requestPermissionsFlow({ askLocation: true })}>
        <Bell size={16} aria-hidden="true"/> السماح الآن
      </button>
      <Link to="/settings" className="button button-secondary" onClick={() => updateSettings({ onboardingDone: true })}>
        <MapPin size={16} aria-hidden="true"/> ضبط من الإعدادات
      </Link>
      <button type="button" className="permission-dismiss" aria-label="إغلاق تذكير الأذونات" onClick={() => updateSettings({ onboardingDone: true })}>
        <X size={17}/>
      </button>
    </div>
  </section>;
}

export function ActiveAlertBanner() {
  const { activeAlert, adhanPlaying, stopAdhan, dismissAlert } = useApp();
  if (!activeAlert) return null;
  return <div className="active-alert-banner surface" role="alert">
    <div className="active-alert-copy">
      <span className="active-alert-icon" aria-hidden="true"><Volume2 size={18}/></span>
      <div>
        <strong>{activeAlert.title}</strong>
        <p>{activeAlert.body}</p>
      </div>
    </div>
    <div className="active-alert-actions">
      {adhanPlaying && <button type="button" className="button button-secondary" onClick={stopAdhan}><VolumeX size={16}/> إيقاف الأذان</button>}
      {activeAlert.route && <Link to={activeAlert.route} className="button button-primary" onClick={dismissAlert}>فتح</Link>}
      <button type="button" className="permission-dismiss" aria-label="إغلاق التنبيه" onClick={dismissAlert}><X size={17}/></button>
    </div>
  </div>;
}
