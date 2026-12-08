import React, { useState } from 'react';
import { Bell, CheckCircle2, Layers, Volume2, VolumeX, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../store';

const OVERLAY_BANNER_KEY = 'mr1-overlay-banner-dismissed';

export function PermissionLaunchBanner() {
  const {
    settings, permissions, requestPermissionsFlow, requestOverlayAccess,
    hasNativeOverlay, updateSettings,
  } = useApp();
  const [busy, setBusy] = useState(false);
  const [overlayDismissed, setOverlayDismissed] = useState(() => {
    try { return localStorage.getItem(OVERLAY_BANNER_KEY) === '1'; } catch { return false; }
  });

  if (Capacitor.isNativePlatform()) {
    if (!hasNativeOverlay || permissions.overlay === 'granted' || overlayDismissed) return null;
    const dismissOverlay = () => {
      setOverlayDismissed(true);
      try { localStorage.setItem(OVERLAY_BANNER_KEY, '1'); } catch { /* ignore */ }
    };
    return (
      <div className="permission-banner surface" role="region" aria-label="تفعيل العرض فوق التطبيقات">
        <div className="permission-banner-copy">
          <span className="permission-banner-icon" aria-hidden="true"><Layers size={18} /></span>
          <div>
            <strong>عرض شاشة الأذان فوق التطبيقات</strong>
            <p>اسمح بالظهور فوق التطبيقات الأخرى لتظهر شاشة المسجد وصوت الأذان تلقائيًا عند دخول وقت الصلاة.</p>
          </div>
        </div>
        <div className="permission-banner-actions">
          <button type="button" className="button button-primary" onClick={requestOverlayAccess}>
            <CheckCircle2 size={15} /> تفعيل الإذن
          </button>
          <button type="button" className="button button-secondary" onClick={dismissOverlay}>لاحقًا</button>
        </div>
      </div>
    );
  }

  if (settings.onboardingDone) return null;
  if (permissions.notifications === 'granted') return null;

  const activate = async () => {
    setBusy(true);
    await requestPermissionsFlow({ askLocation: true });
    setBusy(false);
  };

  const dismiss = () => {
    updateSettings({ onboardingDone: true });
  };

  return (
    <div className="permission-banner surface" role="region" aria-label="تفعيل التنبيهات والموقع">
      <div className="permission-banner-copy">
        <span className="permission-banner-icon" aria-hidden="true"><Bell size={18} /></span>
        <div>
          <strong>تفعيل تنبيهات الصلاة والأذكار الدورية</strong>
          <p>اسمح بالإشعارات والموقع لتنبيهك بمواعيد الصلاة والأذكار بالصوت تلقائيًا.</p>
        </div>
      </div>
      <div className="permission-banner-actions">
        <button type="button" className="button button-primary" onClick={activate} disabled={busy}>
          <CheckCircle2 size={15} /> {busy ? 'جارٍ التفعيل...' : 'تفعيل التنبيهات'}
        </button>
        <button type="button" className="button button-secondary" onClick={dismiss}>لاحقًا</button>
      </div>
    </div>
  );
}

export function ActiveAlertBanner() {
  const { activeAlert, dismissAlert, adhanPlaying, previewPeriodicDhikr } = useApp();
  if (!activeAlert) return null;
  return (
    <div className="active-alert-banner surface" role="status" aria-live="polite">
      <div className="active-alert-copy">
        <span className="active-alert-icon" aria-hidden="true">
          {adhanPlaying ? <Volume2 size={18} /> : <Bell size={18} />}
        </span>
        <div>
          <strong>{activeAlert.title}</strong>
          <p>{activeAlert.body}</p>
        </div>
      </div>
      <div className="active-alert-actions">
        {activeAlert.kind === 'periodic-dhikr' && (
          <button type="button" className="button button-secondary" onClick={() => previewPeriodicDhikr(activeAlert.phraseId)}>
            <Volume2 size={15} /> استماع
          </button>
        )}
        {adhanPlaying && (
          <button type="button" className="button button-secondary" onClick={dismissAlert}>
            <VolumeX size={15} /> إيقاف الأذان
          </button>
        )}
        <button type="button" className="permission-dismiss" onClick={dismissAlert} aria-label="إغلاق التنبيه">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
