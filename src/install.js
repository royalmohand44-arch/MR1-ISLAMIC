import { Capacitor } from '@capacitor/core';

export const ANDROID_APK_URL = 'https://github.com/royalmohand44-arch/MR1-ISLAMIC/releases/download/mobile-latest/MR1-Islamic.apk';
export const ANDROID_DEBUG_APK_URL = 'https://github.com/royalmohand44-arch/MR1-ISLAMIC/releases/download/mobile-latest/MR1-Islamic-debug.apk';
export const IOS_IPA_URL = 'https://github.com/royalmohand44-arch/MR1-ISLAMIC/releases/download/mobile-latest/MR1-Islamic-iOS-unsigned.ipa';
export const MOBILE_RELEASES_URL = 'https://github.com/royalmohand44-arch/MR1-ISLAMIC/releases/tag/mobile-latest';

export function detectInstallPlatform({
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  platform = typeof navigator !== 'undefined' ? navigator.platform : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
} = {}) {
  const ua = String(userAgent || '');
  const plat = String(platform || '');
  if (/iPad|iPhone|iPod/i.test(ua)) return 'ios';
  if (plat === 'MacIntel' && Number(maxTouchPoints) > 1) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function isIosSafari({
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
} = {}) {
  const ua = String(userAgent || '');
  const isSafariEngine = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|WhatsApp/i.test(ua);
  return isSafariEngine;
}

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.matchMedia?.('(display-mode: standalone)')?.matches
      || window.navigator?.standalone === true,
    );
  } catch {
    return false;
  }
}

export function isNativeOrInstalledApp() {
  try {
    return Boolean(Capacitor.isNativePlatform() || isStandalonePwa());
  } catch {
    return false;
  }
}
