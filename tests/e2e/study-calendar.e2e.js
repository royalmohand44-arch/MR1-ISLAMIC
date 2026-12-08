import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

test('a real silent audio fixture advances through verse and passage repetitions across navigation', async ({ page }) => {
  await page.addInitScript(() => {
    window.testAudioPlays = [];
    document.addEventListener('play', (event) => {
      if (event.target instanceof HTMLMediaElement) window.testAudioPlays.push(event.target.getAttribute('src'));
    }, true);
  });
  await mockApis(page);
  await page.goto('/#/memorize?surah=1&from=2&to=3');
  await expect(page.locator('.practice-verse')).toHaveCount(2);
  await page.getByLabel('تكرار كل آية').selectOption('2');
  await page.getByLabel('تكرار المقطع').selectOption('2');
  await page.getByRole('button', { name: 'ابدأ التكرار' }).click();
  await expect(page.locator('.practice-live')).toContainText('سورة الفاتحة');
  await expect(page.locator('.practice-verse.current')).toBeVisible();
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الرئيسية' }).click();
  await expect(page.locator('.mini-player')).toContainText('الآية');
  await page.locator('.mini-player .mini-info').click();
  await expect(page).toHaveURL(/#\/memorize$/);
  await expect(page.getByText('اكتملت الجلسة ✦')).toBeVisible({ timeout: 15000 });
  const plays = await page.evaluate(() => window.testAudioPlays.map((url) => Number(url.match(/\/(\d+)\.mp3$/)?.[1])));
  expect(plays).toEqual([2, 2, 3, 3, 2, 2, 3, 3]);
  await expect(page.locator('.practice-verse.current')).toHaveCount(0);
  await page.getByRole('button', { name: 'إخفاء النص للمراجعة' }).click();
  await expect(page.locator('.practice-hidden')).toHaveCount(2);
  await page.reload();
  await expect(page.getByLabel('من الآية')).toHaveValue('2');
  await expect(page.getByLabel('إلى الآية')).toHaveValue('3');
  await expect(page.getByLabel('تكرار كل آية')).toHaveValue('2');
  await expect(page.getByLabel('تكرار المقطع')).toHaveValue('2');
});

test('pause, changed settings and playing a full surah do not leave a stale practice session', async ({ page }) => {
  await mockApis(page, { longVerse: true });
  await page.goto('/#/memorize');
  await page.getByRole('button', { name: 'ابدأ التكرار' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await page.getByRole('button', { name: 'إيقاف مؤقت', exact: true }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await expect(page.locator('.practice-live')).toContainText('متوقفة مؤقتًا');
  await page.getByLabel('تكرار كل آية').selectOption('5');
  await expect(page.getByText('الإعدادات تغيّرت؛', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'متابعة التكرار' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الاستماع' }).click();
  await expect(page.getByText('تعمل الآن جلسة تكرار آية بآية.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'تشغيل التلاوة' }).click();
  await expect(page.locator('audio')).toHaveAttribute('src', /001\.mp3$/);
  await expect(page.getByText('تعمل الآن جلسة تكرار آية بآية.', { exact: false })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الأقسام' }).click();
  await page.locator('.sections-grid').getByRole('link', { name: 'مساحة الحفظ' }).click();
  await expect(page.getByText('جاهز لبدء جلستك')).toBeVisible();
  await expect(page.locator('.mini-player')).toBeVisible();
});

test('failed verse audio reports an error and can retry or stop the session', async ({ page }) => {
  await mockApis(page, { longVerse: true });
  const pattern = 'https://cdn.islamic.network/quran/audio/**';
  const fail = (route) => route.abort();
  await page.route(pattern, fail);
  await page.goto('/#/memorize');
  await page.getByRole('button', { name: 'ابدأ التكرار' }).click();
  await expect(page.locator('.practice-error')).toContainText('تعذّر تشغيل التلاوة');
  await page.unroute(pattern, fail);
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await expect(page.locator('.practice-error')).toHaveCount(0);
  await page.getByRole('button', { name: 'إنهاء الجلسة' }).click();
  await expect(page.getByText('جاهز لبدء جلستك')).toBeVisible();
  await expect(page.locator('audio')).not.toHaveAttribute('src');
});

test('local city search selects a city, persists it and sends its zone to monthly prayer service', async ({ page }) => {
  const { prayerRequests } = await mockApis(page);
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00Z'));
  const cityFetches = [];
  page.on('request', (request) => { if (request.url().includes('/data/cities.json')) cityFetches.push(request.url()); });
  await page.goto('/#/prayer');
  await expect(page.getByText('مواقيت محدّثة')).toBeVisible();
  expect(cityFetches).toHaveLength(0);
  const input = page.getByLabel('ابحث عن مدينة أخرى');
  await input.fill('الزقازيق');
  await expect(page.locator('.city-results')).toContainText('الزقازيق، مصر');
  expect(cityFetches).toHaveLength(1);
  expect(cityFetches[0]).not.toContain('الزقازيق');
  await page.locator('.city-results').getByRole('button', { name: /الزقازيق، مصر/ }).first().click();
  await expect(page.locator('.location-settings select').first()).toHaveValue(/geo-\d+/);
  await expect(page.locator('.next-prayer-banner')).toContainText('الزقازيق، مصر');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mr1-prayer-city-data')));
  expect(stored).toMatchObject({ label: 'الزقازيق، مصر', timeZone: 'Africa/Cairo', source: 'geonames' });
  await expect.poll(() => prayerRequests.some((url) => url.includes(`latitude=${stored.latitude}`) && url.includes('timezonestring=Africa%2FCairo'))).toBe(true);
  await page.reload();
  await expect(page.locator('.location-settings select').first()).toHaveValue(stored.id);
  await page.getByRole('link', { name: /خطّط لشهرك/ }).click();
  await expect(page.getByRole('heading', { name: 'التقويم الهجري' })).toBeVisible();
  await expect(page.locator('.calendar-card-top')).toContainText('الزقازيق، مصر');
  await expect(page.locator('.monthly-source')).toHaveText('مواقيت محدّثة');
  await expect.poll(() => prayerRequests.some((url) => url.includes('/calendar/2026/12') && url.includes(`latitude=${stored.latitude}`) && url.includes('timezonestring=Africa%2FCairo'))).toBe(true);
});

test('a failed city index can be retried without discarding the search term', async ({ page, context }) => {
  await mockApis(page);
  const pattern = '**/data/cities.json';
  const fail = (route) => route.fulfill({ status: 503, body: 'unavailable' });
  await context.route(pattern, fail);
  await page.goto('/#/prayer');
  await page.getByLabel('ابحث عن مدينة أخرى').fill('دبي');
  await expect(page.locator('.city-search-status')).toContainText('تعذّر تحميل قائمة المدن');
  await context.unroute(pattern, fail);
  await page.locator('.city-search-status').getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(page.locator('.city-results')).toContainText('دبي، الإمارات العربية المتحدة');
  await expect(page.getByLabel('ابحث عن مدينة أخرى')).toHaveValue('دبي');
});

test('calendar switches months and selected days; incomplete service data uses a marked local fallback', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00Z'));
  await mockApis(page);
  await page.goto('/#/calendar');
  await expect(page.locator('.calendar-day')).toHaveCount(31);
  await expect(page.locator('.monthly-table-scroll tbody tr')).toHaveCount(31);
  await expect(page.locator('.monthly-source')).toHaveText('مواقيت محدّثة');
  await expect(page.locator('.calendar-occasions')).toContainText('بداية رمضان');
  await page.locator('.calendar-day').nth(9).click();
  await expect(page.locator('.calendar-day').nth(9)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#selected-day-heading')).toContainText('١٠');
  await page.getByRole('button', { name: 'الشهر السابق' }).click();
  await expect(page.locator('.calendar-day')).toHaveCount(30);
  await expect(page.locator('.calendar-card-top')).toContainText('نوفمبر');
  await page.getByRole('button', { name: 'اليوم', exact: true }).click();
  await expect(page.locator('.calendar-day')).toHaveCount(31);
  await expect(page.locator('.calendar-day').nth(4)).toHaveAttribute('aria-pressed', 'true');
  // A short or malformed response cannot silently be displayed as a live month.
  await page.route('https://api.aladhan.com/v1/calendar/**', (route) => route.fulfill({ json: { code: 200, data: [] } }));
  await page.getByRole('button', { name: 'الشهر التالي' }).click();
  await expect(page.locator('.monthly-source')).toHaveText('حساب تقريبي محلي');
  await expect(page.locator('.monthly-table-scroll tbody tr')).toHaveCount(31);
  await expect(page.locator('.calendar-disclaimer')).toContainText('تقريبية');
});

test('tafsir and translation editions validate, retry and persist independently', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/quran/1');
  const first = page.locator('#ayah-1');
  await first.getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(first.locator('.tafsir-body')).toContainText('الفاتحة');
  await first.getByLabel('اختر التفسير').selectOption('ar.jalalayn');
  await expect(first.locator('.tafsir-heading')).toContainText('تفسير الجلالين');
  await expect(first.locator('.tafsir-body')).toContainText('تفسير تجريبي للاختبار');
  await page.getByLabel('ترجمة المعاني').selectOption('en.sahih');
  await expect(first.locator('.ayah-translation')).toHaveText('Translation en.sahih 1');
  await expect(first.locator('.ayah-translation')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.ayah-translation')).toHaveCount(7);
  await page.getByLabel('ترجمة المعاني').selectOption('ur.jalandhry');
  await expect(first.locator('.ayah-translation')).toHaveAttribute('dir', 'rtl');
  await expect(first.locator('.ayah-translation')).toHaveText('Translation ur.jalandhry 1');
  await page.reload();
  await expect(page.getByLabel('ترجمة المعاني')).toHaveValue('ur.jalandhry');
  await first.getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(first.getByLabel('اختر التفسير')).toHaveValue('ar.jalalayn');

  const translationPattern = 'https://api.alquran.cloud/v1/surah/*/*';
  const badTranslation = (route) => route.fulfill({ json: { code: 200, data: { number: 1, edition: { identifier: 'en.sahih' }, ayahs: [] } } });
  await page.route(translationPattern, badTranslation);
  await page.getByLabel('ترجمة المعاني').selectOption('fr.hamidullah');
  await expect(page.locator('.translation-status')).toContainText('تعذّر تحميل الترجمة');
  await expect(page.locator('.ayah-translation')).toHaveCount(0);
  await page.unroute(translationPattern, badTranslation);
  await page.locator('.translation-status').getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(first.locator('.ayah-translation')).toHaveText('Translation fr.hamidullah 1');

  const pattern = 'https://api.alquran.cloud/v1/ayah/**';
  const wrongEdition = (route) => route.fulfill({ json: { code: 200, data: { text: 'wrong edition', numberInSurah: 1, surah: { number: 1 }, edition: { identifier: 'ar.muyassar' } } } });
  await page.route(pattern, wrongEdition);
  await first.getByLabel('اختر التفسير').selectOption('ar.qurtubi');
  await expect(first.locator('.tafsir-body')).toContainText('تعذّر تحميل التفسير');
  await expect(first.locator('.tafsir-body')).not.toContainText('wrong edition');
  await page.unroute(pattern, wrongEdition);
  await first.getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(first.locator('.tafsir-body')).toContainText('تفسير تجريبي للاختبار');
  await first.getByRole('link', { name: 'تكرار الآية ١' }).click();
  await expect(page).toHaveURL(/#\/memorize\?surah=1&from=1&to=1/);
  await expect(page.locator('.practice-verse')).toHaveCount(1);
});

test('hadith directory searches and filters outbound links without hosting hadith text', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/library');
  await expect(page.locator('.library-book')).toHaveCount(8);
  await expect(page.locator('.library-intro')).toContainText('روابط خارجية');
  await page.getByRole('button', { name: 'مختارات', exact: true }).click();
  await expect(page.locator('.library-book')).toHaveCount(2);
  await page.getByLabel('بحث في كتب الحديث').fill('النووي');
  await expect(page.locator('.library-book')).toHaveCount(2);
  const link = page.getByRole('link', { name: /الأربعون النووية/ });
  await expect(link).toHaveAttribute('href', 'https://sunnah.com/nawawi40');
  await expect(link).toHaveAttribute('target', '_blank');
  await page.getByLabel('بحث في كتب الحديث').fill('كتاب غير موجود');
  await expect(page.getByText('لم نجد هذا الكتاب')).toBeVisible();
});
