import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, BookOpen, Cloud, Smartphone, WifiOff } from 'lucide-react';
import InstallAppCard from '../components/InstallAppCard';
import { PageHeading } from '../components/UI';
import { MOBILE_RELEASES_URL } from '../install';

export default function Install() {
  return (
    <div className="inner-page install-page">
      <PageHeading
        eyebrow="تَطْبِيقُ الْهَاتِفِ"
        title="تثبيت MR1 Islamic"
        description="ثبّت التطبيق على أندرويد بصيغة APK أو عبر الويب (PWA)، أو على الآيفون والآيباد عبر Safari، مع حزمة iOS غير موقّعة للتثبيت الجانبي."
        icon={Smartphone}
      />

      <InstallAppCard variant="page"/>

      <section className="install-features-grid" aria-label="مميزات التطبيق على الجوال">
        <article className="install-feature-box surface">
          <span className="install-feature-icon"><WifiOff size={19} aria-hidden="true"/></span>
          <h3>عمل كامل دون إنترنت</h3>
          <p>المصحف ٦٠٤ صفحة، التفسير الميسّر، الأذكار، المسبحة، مواقيت الصلاة، واتجاه القبلة في متناولك في كل وقت.</p>
        </article>
        <article className="install-feature-box surface">
          <span className="install-feature-icon"><Bell size={19} aria-hidden="true"/></span>
          <h3>تنبيهات الأذان والأذكار</h3>
          <p>جدولة تنبيهات الصلوات الخمس بصوت أذان مكة المكرمة وأذكار الصباح والمساء والنوم حسب مدينتك.</p>
        </article>
        <article className="install-feature-box surface">
          <span className="install-feature-icon"><Cloud size={19} aria-hidden="true"/></span>
          <h3>مزامنة سحابية بين أجهزتك</h3>
          <p>سجّل دخولك مرة واحدة لتحفظ مفضلتك وآخر موضع قراءة وعداد التسبيح بين الويب والأندرويد والآيفون.</p>
        </article>
      </section>

      <div className="install-footer-links surface">
        <Link to="/settings" className="button button-secondary"><BookOpen size={16} aria-hidden="true"/> إدارة التنزيلات والأذونات</Link>
        <a href={MOBILE_RELEASES_URL} target="_blank" rel="noopener noreferrer" className="subtle-link">
          صفحة إصدارات الجوال على GitHub ←
        </a>
      </div>
    </div>
  );
}
