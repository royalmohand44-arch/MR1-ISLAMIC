import { describe, expect, it } from 'vitest';
import {
  ANDROID_APK_URL, ANDROID_DEBUG_APK_URL, detectInstallPlatform, IOS_IPA_URL, isIosSafari, MOBILE_RELEASES_URL,
} from '../install';

describe('mobile install helpers', () => {
  it('detects Android, iPhone, iPadOS desktop UA, and desktop platforms accurately', () => {
    expect(detectInstallPlatform({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' })).toBe('android');
    expect(detectInstallPlatform({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe('ios');
    expect(detectInstallPlatform({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    })).toBe('ios');
    expect(detectInstallPlatform({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      platform: 'Win32',
      maxTouchPoints: 0,
    })).toBe('desktop');
  });

  it('distinguishes iOS Safari from embedded or alternative iOS browsers', () => {
    expect(isIosSafari({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })).toBe(true);
    expect(isIosSafari({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1',
    })).toBe(false);
    expect(isIosSafari({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Instagram 350.0',
    })).toBe(false);
  });

  it('exposes direct public HTTPS release URLs for Android APK and iOS IPA', () => {
    expect(ANDROID_APK_URL).toMatch(/^https:\/\/github\.com\/.*\/releases\/download\/mobile-latest\/MR1-Islamic\.apk$/);
    expect(ANDROID_DEBUG_APK_URL).toMatch(/^https:\/\/github\.com\/.*\/releases\/download\/mobile-latest\/MR1-Islamic-debug\.apk$/);
    expect(IOS_IPA_URL).toMatch(/^https:\/\/github\.com\/.*\/releases\/download\/mobile-latest\/MR1-Islamic-iOS-unsigned\.ipa$/);
    expect(MOBILE_RELEASES_URL).toMatch(/^https:\/\/github\.com\/.*\/releases/);
  });
});
