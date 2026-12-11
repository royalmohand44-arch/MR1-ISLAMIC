# تطبيقات Android وiOS (Capacitor) والعمل دون إنترنت

المشروع مُجهّز الآن بمجلدي `android/` و`ios/` عبر Capacitor v8 مع الأذونات وأيقونات التطبيق وشاشات البدء وملفات صوت الأذان المدمجة، بالإضافة إلى سير العمل الآلي `.github/workflows/build-mobile.yml`.

## ما تم إعداده في المشروعين الأصليين

- **إضافات Capacitor v8 المدمجة:**
  - `@capacitor/local-notifications` لإشعارات مواقيت الصلاة والأذكار الدورية واليومية.
  - `@capacitor/geolocation` لتحديد الموقع الدقيق لمواقيت الصلاة واتجاه القبلة.
  - `@capacitor/network` و`@capacitor/app` لمراقبة حالة الاتصال وإعادة جدولة التنبيهات عند استئناف التطبيق.
- **Android (`android/`):**
  - الأذونات في `android/app/src/main/AndroidManifest.xml`: الموقع الدقيق والتقريبي، `POST_NOTIFICATIONS`، `SCHEDULE_EXACT_ALARM`، `USE_EXACT_ALARM`، `SYSTEM_ALERT_WINDOW`، `RECEIVE_BOOT_COMPLETED`، و`WAKE_LOCK`.
  - شاشة أذان نهارية وليلية (`AdhanOverlayActivity.java`)، مستقبل منبّهات دقيق (`AdhanAlarmReceiver.java`)، وودجت الشاشة الرئيسية (`PrayerWidgetProvider.java`).
  - ملفات صوت الأذان والذكر في `android/app/src/main/res/raw/`.
- **iOS (`ios/`):**
  - الإعدادات في `ios/App/App/Info.plist`: وصف استخدام الموقع (`NSLocationWhenInUseUsageDescription`)، وضع تشغيل الصوت في الخلفية (`UIBackgroundModes: audio`)، و`ITSAppUsesNonExemptEncryption: false`.
  - ملف صوت الأذان المخصّص لإشعارات iOS (`ios/App/App/adhan_makkah.mp3` مقتطع بدقة وفق حد iOS البالغ 30 ثانية) ومربوط في `ios/App/App.xcodeproj/project.pbxproj`.
  - ملاحظة مهمة: نظام iOS لا يدعم إنشاء نافذة فوق التطبيقات (Overlay) مثل أندرويد دون الترقية عبر Xcode وتفعيل قدرات Apple الخاصة، لذا نوصي لمستخدمي آيفون بالتثبيت الرسمي عبر **Safari ← مشاركة ← إضافة إلى الشاشة الرئيسية** أو التوقيع عبر حساب مطوّر Apple.

## بناء Android APK (فصل Debug عن Production Release)

### 1. الحفاظ على توافق التحديثات (Persistent Keystore)
في Android، يجب أن تُوقَّع جميع إصدارات الإنتاج بنفس شهادة التوقيع (`Keystore`) حتى يتمكن المستخدمون الحاليون من الترقية فوق التطبيق المثبت لديهم دون فشل أو مسح بياناتهم.
- **لا يُستخدم مفتاح مؤقت أو كلمة مرور مكتوبة داخل المستودع إطلاقًا.**
- في حال عدم إعداد أسرار التوقيع في المستودع، يقوم سير العمل ببناء حزمة **`MR1-Islamic-debug.apk`** فقط لأغراض الاختبار، ويتخطّى توقيع Production Release مع تحذير واضح حتى لا يتم كسر توافق التحديث للمستخدمين.

#### خطوات إعداد توقيع الإنتاج الدائم عبر GitHub Secrets:
1. أنشئ Keystore واحدًا واحتفظ بنسخة احتياطية آمنة منه خارج المستودع:
   ```bash
   keytool -genkeypair -v -keystore mr1-release.keystore -alias mr1islamic \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. حوّل الملف إلى Base64:
   ```bash
   base64 -w 0 mr1-release.keystore > keystore.b64.txt
   ```
3. أضف الأسرار الأربعة التالية في **GitHub Repository Settings → Secrets and variables → Actions**:
   - `ANDROID_KEYSTORE_BASE64`: محتوى `keystore.b64.txt`
   - `ANDROID_KEYSTORE_PASSWORD`: كلمة مرور الـ keystore
   - `ANDROID_KEY_ALIAS`: اسم الـ alias (مثل `mr1islamic`)
   - `ANDROID_KEY_PASSWORD`: كلمة مرور المفتاح

عند توفر الأسرار الأربعة، يبني سير العمل `android-release` ملف **`MR1-Islamic.apk`** موقّعًا بمخططات `v1 + v2 + v3` ومفحوصًا بـ `zipalign -c` و`apksigner verify` و`aapt2 dump badging` ثم ينشره في `mobile-latest`.

### 2. البناء محليًا على Android Studio
```bash
npm ci
npm run mobile:sync
npm run mobile:android
```

## توقيع وتوزيع iOS (.ipa)

يُنتج سير العمل `ios-build` على macOS ملفًا غير موقّع **`MR1-Islamic-iOS-unsigned.ipa`** (`CODE_SIGNING_ALLOWED=NO`).
**ملاحظة مهمة لمستخدمي iOS:** لا يمكن تثبيت ملف `.ipa` غير الموقّع مباشرة من Safari على الآيفون كما في Android APK؛ يتطلّب التثبيت إما:
1. **التثبيت المباشر الموصى به (PWA):** عبر **Safari ← مشاركة ← إضافة إلى الصفحة الرئيسية**.
2. **التثبيت الجانبي الشخصي:** عبر أداة موثوقة مثل AltStore / Sideloadly أو Xcode.
3. **التوزيع الرسمي (TestFlight / App Store):** يتطلب وجود شهادة توزيع Apple Developer + ملف `Provisioning Profile` + ملف `ExportOptions.plist` في macOS أو GitHub Secrets (`APPLE_CERTIFICATE_BASE64`, `APPLE_PROVISIONING_PROFILE_BASE64`).
   ```bash
   npm ci
   npm run mobile:sync
   npm run mobile:ios
   ```
   ثم داخل **Xcode**: اختر `App` ← **Signing & Capabilities** ← اختر الـ **Team** و`Bundle Identifier` ثم **Product > Archive > Distribute App**.

## الوضع دون إنترنت (Offline-First)

- **يعمل 100% بدون إنترنت:** القرآن الكريم نصًا وبحثًا، **التفسير الميسّر** (`public/data/tafsir-muyassar.json`)، الأذكار، المسبحة، مواقيت الصلاة الحسابية المحلية، اتجاه القبلة، التقويم الهجري، المفضلة، ملاحظات الآيات، متتبع العبادات، الختمة، أسماء الله الحسنى، الأدعية والرقية، وحاسبة الزكاة.
- **حزم التنزيل أوفلاين (تُدار من الإعدادات):** حزمة المصحف (٦٠٤ صفحة مع الخط)، حزمة التفسير والمكتبة والمدن، وحفظ التلاوات الصوتية سورةً بسورة أو آيةً بآية.
