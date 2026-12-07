import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, Cloud, CloudOff, Eye, EyeOff,
  LogIn, LogOut, RefreshCw, Sparkles, User, UserCheck, UserPlus, WifiOff,
} from 'lucide-react';
import { useApp } from '../store';
import { toArabic } from '../lib';
import { PageHeading } from '../components/UI';

function syncStatusLabel(syncStatus, online) {
  if (!online || syncStatus === 'offline') return 'محفوظ محليًا (أوفلاين — ستُرفع التغييرات عند الاتصال)';
  if (syncStatus === 'syncing') return 'جارٍ المزامنة مع السحابة...';
  if (syncStatus === 'synced') return 'متزامن مع قاعدة البيانات';
  if (syncStatus === 'error') return 'تعذّرت المزامنة المؤقتة — البيانات محفوظة محليًا';
  return 'جاهز للمزامنة';
}

export default function Account() {
  const {
    online, user, profile, syncStatus, lastSyncedAt,
    signInWithEmail, signUpWithEmail, signOutAccount, updateDisplayName, syncNow,
    favorites, lastRead, chapters, tasbih, location,
  } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [editName, setEditName] = useState(profile?.displayName || '');
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    setEditName(profile?.displayName || '');
  }, [profile?.displayName]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfo('');
  };

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setInfo('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تتكون من ٦ أحرف على الأقل.');
      return;
    }
    if (!online) {
      setError('الاتصال بالإنترنت مطلوب لتسجيل الدخول أو إنشاء الحساب.');
      return;
    }
    setBusy(true);
    const result = mode === 'signup'
      ? await signUpWithEmail({ email: cleanEmail, password, displayName })
      : await signInWithEmail({ email: cleanEmail, password });
    setBusy(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.needsConfirmation) {
      setInfo('تم إنشاء الحساب! افحص بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.');
      setMode('signin');
    } else {
      setPassword('');
    }
  };

  const handleSaveName = async (event) => {
    event.preventDefault();
    if (!editName.trim()) {
      setError('يرجى كتابة الاسم المعروض.');
      return;
    }
    setError('');
    setSavingName(true);
    const result = await updateDisplayName(editName.trim());
    setSavingName(false);
    if (!result.ok) setError(result.error);
  };

  const lastChapter = chapters.find((c) => c.id === lastRead?.surah);

  return <div className="inner-page account-page">
    <PageHeading
      eyebrow="حِسَابُكَ وَمُزَامَنَتُكَ"
      title="الحساب والمزامنة"
      description={user ? 'حسابك نشط ومرتبط بقاعدة البيانات السحابية لحفظ رحلتك اليومية.' : 'سجّل دخولك أو أنشئ حسابًا خفيفًا لحفظ مفضلتك وتقدمك عبر جميع أجهزتك.'}
      icon={user ? UserCheck : User}
    />

    {!online && (
      <div className="account-offline-note surface" role="status">
        <WifiOff size={17} aria-hidden="true"/>
        <span>أنت في وضع عدم الاتصال حاليًا. يمكنك متابعة القراءة والأذكار والتسبيح كضيف، وسيُرفع تقدمك فور تسجيل الدخول والاتصال.</span>
      </div>
    )}

    {user ? (
      <div className="account-grid">
        <section className="account-card surface" aria-labelledby="account-profile-heading">
          <div className="account-card-head">
            <span className="account-avatar" aria-hidden="true">
              {(profile?.displayName || user.email || 'M').slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h2 id="account-profile-heading">{profile?.displayName || 'مستخدم MR1'}</h2>
              <p dir="ltr">{profile?.email || user.email}</p>
            </div>
          </div>

          <div className="account-sync-strip">
            {syncStatus === 'offline' || !online ? <CloudOff size={16} aria-hidden="true"/> : <Cloud size={16} aria-hidden="true"/>}
            <span>{syncStatusLabel(syncStatus, online)}</span>
          </div>
          {lastSyncedAt && (
            <small className="account-sync-time">
              آخر مزامنة: {new Date(lastSyncedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
            </small>
          )}

          <form className="account-name-form" onSubmit={handleSaveName}>
            <label htmlFor="account-display-name">الاسم المعروض</label>
            <div className="account-name-row">
              <input
                id="account-display-name"
                type="text"
                maxLength={60}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                placeholder="اكتب اسمك..."
              />
              <button type="submit" className="button button-secondary" disabled={savingName || !online}>
                {savingName ? 'جارٍ الحفظ...' : 'حفظ الاسم'}
              </button>
            </div>
          </form>

          {error && <div className="account-alert account-alert-error" role="alert">{error}</div>}

          <div className="account-actions-row">
            <button type="button" className="button button-primary" onClick={syncNow} disabled={syncStatus === 'syncing' || !online}>
              <RefreshCw size={16} aria-hidden="true"/> {syncStatus === 'syncing' ? 'جارٍ المزامنة...' : 'مزامنة الآن'}
            </button>
            <button type="button" className="button button-secondary" onClick={signOutAccount}>
              <LogOut size={16} aria-hidden="true"/> تسجيل الخروج
            </button>
            <Link to="/" className="button button-secondary">
              العودة للرئيسية <ArrowLeft size={16} aria-hidden="true"/>
            </Link>
          </div>
        </section>

        <section className="account-card surface" aria-labelledby="account-summary-heading">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Sparkles size={19}/></span>
            <div><h2 id="account-summary-heading">ملخص بياناتك المحفوظة</h2><p>تُحفظ محليًا وتُزامن تلقائيًا مع حسابك</p></div>
          </div>
          <ul className="account-summary-list">
            <li><span>العناصر المفضلة</span><strong>{toArabic(favorites.length)} عنصر</strong></li>
            <li><span>عداد المسبحة الحالي</span><strong>{toArabic(tasbih?.count || 0)} ({tasbih?.phrase || 'سُبْحَانَ اللَّهِ'})</strong></li>
            <li><span>آخر موضع قراءة</span><strong>{lastChapter ? `سورة ${lastChapter.name} · آية ${toArabic(lastRead.ayah)}` : 'لم يُحدّد بعد'}</strong></li>
            <li><span>المدينة الحالية</span><strong>{location?.label || 'القاهرة'}</strong></li>
          </ul>
        </section>
      </div>
    ) : (
      <div className="account-grid">
        <section className="account-card surface" aria-labelledby="auth-form-heading">
          <div className="account-tabs" role="tablist" aria-label="اختيار وضع الحساب">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={mode === 'signin' ? 'active' : ''}
              onClick={() => switchMode('signin')}
            >
              <LogIn size={16} aria-hidden="true"/> تسجيل الدخول
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => switchMode('signup')}
            >
              <UserPlus size={16} aria-hidden="true"/> إنشاء حساب جديد
            </button>
          </div>

          <h2 id="auth-form-heading" className="account-form-title">
            {mode === 'signin' ? 'أهلًا بعودتك إلى MR1' : 'أنشئ حسابك في خطوة واحدة'}
          </h2>
          <p className="account-form-sub">
            {mode === 'signin'
              ? 'أدخل بريدك الإلكتروني وكلمة المرور لاسترجاع مفضلتك وتقدمك.'
              : 'دخول فوري وسلس — يتم حفظ تفضيلاتك الحالية تلقائيًا مع حسابك.'}
          </p>

          <form className="account-form" onSubmit={handleAuthSubmit} noValidate>
            {mode === 'signup' && (
              <label className="account-field">
                <span>الاسم (اختياري)</span>
                <input
                  type="text"
                  maxLength={60}
                  autoComplete="name"
                  placeholder="مثال: مهند"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </label>
            )}

            <label className="account-field">
              <span>البريد الإلكتروني</span>
              <input
                type="email"
                dir="ltr"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <div className="account-field">
              <label htmlFor="account-password">كلمة المرور</label>
              <div className="account-password-wrap" dir="ltr">
                <input
                  id="account-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder="٦ أحرف على الأقل"
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="account-eye-btn"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}
                </button>
              </div>
            </div>

            {error && <div className="account-alert account-alert-error" role="alert">{error}</div>}
            {info && <div className="account-alert account-alert-info" role="status">{info}</div>}

            <div className="account-actions-row">
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy
                  ? 'جارٍ التنفيذ...'
                  : mode === 'signup'
                    ? <><UserPlus size={16} aria-hidden="true"/> إنشاء حسابي</>
                    : <><LogIn size={16} aria-hidden="true"/> دخول</>}
              </button>
              <button type="button" className="button button-secondary" onClick={() => navigate('/')}>
                المتابعة كضيف
              </button>
            </div>
          </form>
        </section>

        <section className="account-card surface account-benefits" aria-labelledby="account-benefits-heading">
          <div className="settings-card-head">
            <span className="settings-card-icon"><Cloud size={19}/></span>
            <div><h2 id="account-benefits-heading">لماذا تنشئ حسابًا؟</h2><p>تجربة خفيفة وآمنة دون تعقيد</p></div>
          </div>
          <ul className="account-benefits-list">
            <li><CheckCircle2 size={16} aria-hidden="true"/><span>حفظ المفضلة وآخر سورة قرأتها بين الويب والأندرويد والآيفون.</span></li>
            <li><CheckCircle2 size={16} aria-hidden="true"/><span>مزامنة عدّاد المسبحة وأذكار اليوم وإعدادات الأذان وحجم الخط.</span></li>
            <li><CheckCircle2 size={16} aria-hidden="true"/><span>متاح دائمًا كضيف بدون تسجيل؛ وكل بياناتك الحالية تُدمج بأمان عند الدخول.</span></li>
          </ul>
        </section>
      </div>
    )}
  </div>;
}
