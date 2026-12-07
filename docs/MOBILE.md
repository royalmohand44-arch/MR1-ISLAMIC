# تطبيقات Android وiOS (Capacitor) والعمل دون إنترنت

المشروع مُجهّز الآن بمجلدي `android/` و`ios/` بالكامل عبر Capacitor v8 مع الأذونات وأيقونات التطبيق وشاشات البدء وملف صوت الأذان المدمج ومزامنة حزمة الويب، بالإضافة إلى ملف سير العمل الآلي `.github/workflows/build-mobile.yml`.

## ما تم إعداده في المشروعين الأصليين

- **إضافات Capacitor v8 المدمجة:**
  - `@capacitor/local-notifications` لإشعارات مواقيت الصلاة (3 أيام للأمام تلقائيًا) وأذكار الصباح والمساء والنوم بصوت أذان مكة المكرمة.
  - `@capacitor/geolocation` لتحديد الموقع الدقيق لمواقيت الصلاة واتجاه القبلة.
  - `@capacitor/network` و`@capacitor/app` لمراقبة حالة الاتصال وإعادة جدولة التنبيهات عند استئناف التطبيق.
- **Android (`android/`):**
  - الأذونات في `android/app/src/main/AndroidManifest.xml`: الموقع الدقيق والتقريبي، `POST_NOTIFICATIONS`، `SCHEDULE_EXACT_ALARM`، `USE_EXACT_ALARM`، `RECEIVE_BOOT_COMPLETED`، و`WAKE_LOCK`.
  - ملف صوت الأذان: `android/app/src/main/res/raw/adhan_makkah.mp3`.
  - الأيقونات التكيفية لجميع الكثافات (`mipmap-*`) وشاشات البداية (`drawable*`) بالهوية الدافئة (`#F3EEE6`) وشعار `MR1`.
- **iOS (`ios/`):**
  - الإعدادات في `ios/App/App/Info.plist`: وصف استخدام الموقع (`NSLocationWhenInUseUsageDescription`)، وضع تشغيل الصوت في الخلفية (`UIBackgroundModes: audio`)، و`ITSAppUsesNonExemptEncryption: false`.
  - ملف صوت الأذان المخصّص لإشعارات iOS (`ios/App/App/adhan_makkah.mp3` مقتطع بدقة عند 27.47 ثانية وفق حد iOS البالغ 30 ثانية) ومربوط في `ios/App/App.xcodeproj/project.pbxproj`.
  - أيقونة التطبيق `1024x1024` وشاشة البداية في `Assets.xcassets`.

## بناء ملف Android APK تلقائيًا أو محليًا

### 1. البناء التلقائي والنشر المباشر عبر GitHub Actions
عند الدفع إلى الفرع أو تشغيل الـ workflow يدويًا من تبويب **Actions -> Build Mobile Apps (Android APK & iOS)**:
1. **Android (`android-apk` على Ubuntu):** يبني الويب (`npm run build`)، يزامن Capacitor (`npx cap sync android`)، ثم يبني حزمة **Release** غير تصحيحية (`./gradlew assembleRelease`, `targetSdk 35`)، ويُجري محاذاة `zipalign -p 4` وتوقيع `apksigner` بمخططات `v1 + v2 + v3` والتحقق منه عبر `zipalign -c`, `apksigner verify`, و`aapt2 dump badging` لإخراج `MR1-Islamic.apk` (باستخدام أسرار `ANDROID_KEYSTORE_*` إن وُجدت، أو مفتاح Release موقّع باسم MR1 Islamic).
2. **iOS (`ios-build` على macOS):** يبني الويب ويزامن `ios/` عبر Swift Package Manager (`CapApp-SPM`) ويُخرج حزمة `MR1-Islamic-iOS-unsigned.ipa`.
3. **النشر المباشر للتحميل من الموقع (`publish-release`):** يحدّث إصدار GitHub Release العام `mobile-latest` بالملفين المباشرين:
   - `MR1-Islamic.apk` (رابط مباشر للتحميل على أندرويد دون الحاجة لحساب GitHub)
   - `MR1-Islamic-iOS-unsigned.ipa`

## التثبيت مباشرة من الموقع (`/#/install`)

يوفر الموقع بطاقة تثبيت في **الرئيسية** و**الإعدادات** وصفحة مخصصة على `/#/install`:
- **أندرويد:** تحميل ملف `MR1-Islamic.apk` مباشرة بنقرة واحدة، مع دعم التثبيت الفوري كتطبيق ويب (PWA) عبر `beforeinstallprompt`.
- **آيفون وآيباد (iOS):** شرح فوري للتثبيت الرسمي عبر **Safari ← مشاركة ← إضافة إلى الصفحة الرئيسية** مع زر نسخ الرابط، بالإضافة إلى خيار تحميل حزمة `.ipa` للتثبيت الجانبي (Xcode / AltStore / Sideloadly).

### 2. البناء محليًا على Android Studio
```bash
npm ci
npm run mobile:sync
npm run mobile:android
```
ومن Android Studio: **Build > Build Bundle(s) / APK(s) > Build APK(s)** (أو **Generate Signed Bundle / APK** للنشر على Google Play).

## بناء ملف iOS (.ipa) على macOS عبر Xcode

تتطلب قوانين Apple وجود جهاز macOS مع **Xcode** لتجميع وتوقيع ملفات `.ipa`:
```bash
npm ci
npm run mobile:sync
npm run mobile:ios
```
1. داخل **Xcode** اختر مشروع `App` ثم التبويب **Signing & Capabilities**.
2. فعّل **Automatically manage signing** واختر حساب المطوّر (**Team**) وعدّل `Bundle Identifier` إلى معرّفك الخاص.
3. تأكد من تفعيل قدرات **Background Modes -> Audio, AirPlay, and Picture in Picture**.
4. للاختبار على جهازك مباشرةً: وصل الـ iPhone واضغط **Run (⌘R)**.
5. لتصدير ملف `.ipa` (للتوزيع أو App Store / TestFlight): اختر هدف البناء **Any iOS Device (arm64)**، ثم من القائمة **Product > Archive**، ومن نافذة Organizer اضغط **Distribute App**.

## الوضع دون إنترنت (Offline-First)

- **يعمل 100% بدون إنترنت:** القرآن الكريم نصًا وتلاوة وبحثًا، **التفسير الميسّر** مدمج بالكامل محليًا (`public/data/tafsir-muyassar.json`)، الأذكار، المسبحة، مواقيت الصلاة الحسابية المحلية، اتجاه القبلة، التقويم الهجري، المفضلة، مساحة الحفظ (الآيات)، والإعدادات، عبر `public/sw.js`.
- **أونلاين افتراضيًا مع خيار التنزيل أوفلاين:**
  - **المصحف الشريف (604 صفحة):** يعمل أونلاين افتراضيًا، ويمكن تنزيله من صفحة **الإعدادات** عبر زر «تحميل المصحف أوفلاين».
  - **التلاوات الصوتية:** تعمل أونلاين افتراضيًا، مع زر «تحميل أوفلاين» لكل سورة في صفحة **استمع للقرآن** ومدير التنزيلات في **الإعدادات**.
- **أونلاين:** مكتبة الحديث والتفاسير الإضافية وترجمات المعاني.
