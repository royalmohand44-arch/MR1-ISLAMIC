import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, Copy, Download, ExternalLink, PlusSquare, Share, Smartphone, Sparkles,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../store';
import {
  ANDROID_DEBUG_APK_URL, detectInstallPlatform, IOS_IPA_URL, isIosSafari, MOBILE_RELEASES_URL,
} from '../install';

export default function InstallAppCard({ variant = 'card', showPageLink = false }) {
  const { canPromptPwaInstall, appInstalled, promptPwaInstall, copyText, notify } = useApp();
  const detected = useMemo(() => detectInstallPlatform(), []);
  const iosSafari = useMemo(() => isIosSafari(), []);
  const [platform, setPlatform] = useState(() => (detected === 'ios' ? 'ios' : 'android'));
  const [showBrowserGuide, setShowBrowserGuide] = useState(false);

  const isNative = Capacitor.isNativePlatform();
  if (isNative || appInstalled) {
    if (variant !== 'page') return null;
    return (
      <section className={`install-card surface install-card-${variant}`} aria-labelledby="install-card-title">
        <div className="install-card-head">
          <div className="install-card-title-wrap">
            <span className="install-card-icon"><CheckCircle2 size={20} aria-hidden="true"/></span>
            <div>
              <h2 id="install-card-title">تطبيق MR1 Islamic مثبّت على جهازك</h2>
              <p>{isNative ? 'تعمل الآن بالنسخة الكاملة للتطبيق مع دعم الأذان والعمل دون إنترنت.' : 'التطبيق يعمل الآن بوضع الشاشة الكاملة كـ تطبيق مثبّت.'}</p>
            </div>
          </div>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => copyText(typeof window !== 'undefined' ? `${window.location.origin}/#/install` : 'https://mr1-islamic-portal.vercel.app/#/install')}
          >
            <Copy size={16} aria-hidden="true"/> مشاركة رابط التثبيت
          </button>
        </div>
      </section>
    );
  }

  const handlePwaInstall = async () => {
    const result = await promptPwaInstall();
    if (result === 'unavailable') {
      setShowBrowserGuide((prev) => !prev);
      notify('اضغط قائمة المتصفح ثم «تثبيت التطبيق» أو حمّل ملف APK');
    }
  };

  const handleCopyLink = () => {
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/#/` : 'https://mr1-islamic-portal.vercel.app';
    copyText(shareUrl);
  };

  return (
    <section className={`install-card surface install-card-${variant}`} aria-labelledby="install-card-title">
      <div className="install-card-head">
        <div className="install-card-title-wrap">
          <span className="install-card-icon"><Smartphone size={20} aria-hidden="true"/></span>
          <div>
            <span className="install-eyebrow"><Sparkles size={13} aria-hidden="true"/> التطبيق على جوالك</span>
            <h2 id="install-card-title">ثبّت MR1 Islamic للأندرويد والآيفون</h2>
            <p>استمتع بالمصحف، الأذكار، الأذان التلقائي، ومزامنة حسابك كتطبيق متكامل على هاتفك.</p>
          </div>
        </div>
        <div className="install-tabs" role="tablist" aria-label="اختر نظام هاتفك">
          <button
            type="button"
            role="tab"
            id="install-tab-android"
            aria-selected={platform === 'android'}
            className={platform === 'android' ? 'active' : ''}
            onClick={() => setPlatform('android')}
          >
            أندرويد (Android)
          </button>
          <button
            type="button"
            role="tab"
            id="install-tab-ios"
            aria-selected={platform === 'ios'}
            className={platform === 'ios' ? 'active' : ''}
            onClick={() => setPlatform('ios')}
          >
            آيفون وآيباد (iOS)
          </button>
        </div>
      </div>

      {platform === 'android' ? (
        <div className="install-panel" role="tabpanel" aria-labelledby="install-tab-android">
          <div className="install-highlights">
            <span><CheckCircle2 size={15} aria-hidden="true"/> حزمة APK تجريبية متاحة للتحميل المباشر أو عبر GitHub Releases</span>
            <span><CheckCircle2 size={15} aria-hidden="true"/> المصحف ٦٠٤ صفحة والأذكار والأذان أوفلاين</span>
            <span><CheckCircle2 size={15} aria-hidden="true"/> مزامنة تلقائية لحسابك عبر الويب والجوال</span>
          </div>

          <div className="install-actions">
            <a
              href={ANDROID_DEBUG_APK_URL}
              download="MR1-Islamic-debug.apk"
              className="button button-primary"
            >
              <Download size={17} aria-hidden="true"/> تحميل APK تجريبي (Android)
            </a>
            <button type="button" className="button button-secondary" onClick={handlePwaInstall}>
              <PlusSquare size={17} aria-hidden="true"/>
              {canPromptPwaInstall ? 'تثبيت فوري كتطبيق ويب (PWA)' : 'تثبيت عبر المتصفح (PWA)'}
            </button>
            <a
              href={MOBILE_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="subtle-link"
            >
              إصدارات التوقيع الرسمي (Releases) ←
            </a>
            {showPageLink && (
              <Link to="/install" className="subtle-link">تفاصيل التثبيت للجميع ←</Link>
            )}
          </div>

          {showBrowserGuide && !canPromptPwaInstall && (
            <ol className="install-steps">
              <li>من متصفح Chrome على أندرويد اضغط قائمة المتصفح (<strong>⋮</strong>).</li>
              <li>اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.</li>
              <li>أو اضغط زر <strong>«تحميل APK تجريبي»</strong> بالأعلى لتثبيت التطبيق الكامل مباشرة.</li>
            </ol>
          )}

          <p className="install-note">
            الحزمة المباشرة هي نسخة اختبار (<code>MR1-Islamic-debug.apk</code>) وتتوفر النسخة الموقّعة للمتجر عبر صفحة <strong>Releases</strong> فور توفر مفاتيح التوقيع. عند التثبيت خارج المتجر قد يعرض النظام تنبيهه المعتاد — احذف أي نسخة أقدم قبل التثبيت، أو ثبّته فورًا عبر زر <strong>PWA</strong> دون تنبيهات.
          </p>
        </div>
      ) : (
        <div className="install-panel" role="tabpanel" aria-labelledby="install-tab-ios">
          <div className="install-highlights">
            <span><CheckCircle2 size={15} aria-hidden="true"/> التثبيت عبر Safari (PWA) هو الخيار الرسمي والفوري لـ iPhone وiPad</span>
            <span><CheckCircle2 size={15} aria-hidden="true"/> شاشة كاملة وأيقونة مستقلة وعمل دون إنترنت</span>
            <span><CheckCircle2 size={15} aria-hidden="true"/> حزمة .ipa غير موقّعة (تحتاج AltStore/Sideloadly)</span>
          </div>

          <ol className="install-steps">
            <li>
              <span className="install-step-icon"><ExternalLink size={15} aria-hidden="true"/></span>
              <span>افتح الموقع في متصفح <strong>Safari</strong> على الآيفون أو الآيباد{!iosSafari && detected === 'ios' ? ' (يبدو أنك تفتحه من متصفح آخر — انسخ الرابط وافتحه في Safari)' : ''}.</span>
            </li>
            <li>
              <span className="install-step-icon"><Share size={15} aria-hidden="true"/></span>
              <span>اضغط أيقونة <strong>المشاركة (Share)</strong> في شريط Safari بالأسفل أو الأعلى.</span>
            </li>
            <li>
              <span className="install-step-icon"><PlusSquare size={15} aria-hidden="true"/></span>
              <span>اختر <strong>«إضافة إلى الصفحة الرئيسية»</strong> (Add to Home Screen) ثم اضغط <strong>إضافة</strong>.</span>
            </li>
          </ol>

          <div className="install-actions">
            <button type="button" className="button button-primary" onClick={handleCopyLink}>
              <Copy size={17} aria-hidden="true"/> نسخ رابط الموقع لفتحه في Safari
            </button>
            <a
              href={IOS_IPA_URL}
              download="MR1-Islamic-iOS-unsigned.ipa"
              className="button button-secondary"
            >
              <Download size={17} aria-hidden="true"/> تحميل حزمة iOS غير موقّعة (.ipa)
            </a>
            {showPageLink && (
              <Link to="/install" className="subtle-link">تفاصيل التثبيت للجميع ←</Link>
            )}
          </div>

          <p className="install-note">
            <strong>تنبيه مهم لمستخدمي الآيفون:</strong> التثبيت عبر Safari فوري ومجاني لجميع الأجهزة ولا يتطلب كمبيوتر؛ بينما ملف <code>.ipa</code> المرفق <strong>غير موقّع (Unsigned)</strong> ولا يُثبّت من Safari مباشرة بل عبر أدوات التوقيع الجانبي مثل Xcode أو AltStore أو Sideloadly.
          </p>
        </div>
      )}
    </section>
  );
}
