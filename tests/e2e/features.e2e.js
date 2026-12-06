import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

test('adhkar completion, saved favorites and daily progress survive reload', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/adhkar/1');
  const notice = page.getByRole('link', { name: 'المصدر وحقوق الاستخدام' });
  await expect(notice).toHaveAttribute('href', '/licenses/ADHKAR-SOURCE.txt');
  const response = await page.request.get('/licenses/ADHKAR-SOURCE.txt');
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain('لا يعلن مستودع البيانات ترخيصًا صريحًا');
  const cards = page.locator('.dhikr-card');
  await expect(cards).toHaveCount(23);
  await cards.first().getByRole('button', { name: /تسجيل إتمام/ }).click();
  await expect(cards.first().getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await cards.nth(1).getByRole('button', { name: 'إضافة إلى المفضلة' }).click();
  await page.reload();
  await expect(cards.first().getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await page.getByRole('button', { name: 'إعادة العدّ' }).click();
  await expect(cards.first().getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
  await page.goto('/#/favorites');
  const saved = page.locator('.favorite-card').filter({ hasText: 'أذكار الصباح والمساء' });
  await expect(saved).toBeVisible();
  await expect(saved.locator('a')).toHaveAttribute('href', /item=2/);
  await saved.locator('a').click();
  await expect(page.locator('#dhikr-2')).toBeVisible();
});

test('the documented vocalization correction is consistent in reading, copying and favorites', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockApis(page);
  await page.goto('/#/adhkar/1?item=24');
  const card = page.locator('#dhikr-24');
  await expect(card.locator('.dhikr-text')).toContainText('نَبِيِّنَا');
  await expect(card.locator('.dhikr-text')).not.toContainText('نَبَيِّنَا');
  await card.getByRole('button', { name: 'نسخ الذكر' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('نَبِيِّنَا');
  await card.getByRole('button', { name: 'إضافة إلى المفضلة' }).click();
  await page.goto('/#/favorites');
  await expect(page.locator('.favorite-card')).toContainText('نَبِيِّنَا');
  await expect(page.locator('.favorite-card')).not.toContainText('نَبَيِّنَا');
});

test('sick-visit counter follows the seven repetitions written in the source', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/adhkar/49');
  const card = page.locator('#dhikr-2');
  await expect(card).toContainText('سبع مرات');
  await expect(card).toContainText('هدف العداد ٧');
  for (let i = 0; i < 6; i += 1) await card.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await expect(card.getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
  await card.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await expect(card.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await page.reload();
  await expect(card.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await page.goto('/#/adhkar/33');
  await expect(page.locator('#dhikr-1')).toContainText('هدف العداد ٣');
});

test('compound and hundred-repetition adhkar match the written instructions', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/adhkar/18');
  const compound = page.locator('#dhikr-5');
  await expect(compound).toContainText('ذكر مركّب');
  await compound.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await expect(compound.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await page.goto('/#/adhkar/84');
  const hundred = page.locator('#dhikr-1');
  await expect(hundred).toContainText('هدف العداد ١٠٠');
  await hundred.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await expect(hundred.getByRole('button', { name: /تسجيل إتمام/ })).toContainText('١ / ١٠٠');
  await page.reload();
  await expect(hundred.getByRole('button', { name: /تسجيل إتمام/ })).toContainText('١ / ١٠٠');
});

test('morning and evening progress and resets are independent, preserving previous progress', async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date();
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    if (!localStorage.getItem('mr1-dhikr-progress')) localStorage.setItem('mr1-dhikr-progress', JSON.stringify({ date: day, values: { '1-1': 1 } }));
  });
  await mockApis(page);
  await page.goto('/#/adhkar/1');
  const morning = page.getByRole('button', { name: 'الصباح', exact: true });
  const evening = page.getByRole('button', { name: 'المساء', exact: true });
  const first = page.locator('#dhikr-1');
  await expect(morning).toHaveAttribute('aria-pressed', 'true');
  await expect(first.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await expect(page.locator('.dhikr-card')).toHaveCount(23);
  await expect(page.locator('#dhikr-19')).toBeVisible();
  await expect(page.locator('#dhikr-23')).toHaveCount(0);
  await evening.click();
  await expect(page.locator('.dhikr-card')).toHaveCount(21);
  await expect(page.locator('#dhikr-19')).toHaveCount(0);
  await expect(page.locator('#dhikr-23')).toBeVisible();
  await expect(first.getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
  await first.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await morning.click();
  await page.getByRole('button', { name: 'إعادة العدّ' }).click();
  await expect(first.getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
  await evening.click();
  await expect(first.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await page.reload();
  await expect(evening).toHaveAttribute('aria-pressed', 'true');
  await expect(first.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await morning.click();
  await expect(first.getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
  await page.goto('/#/adhkar/1?item=23');
  await expect(evening).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#dhikr-23')).toBeVisible();
  await page.goto('/#/adhkar/1?item=19');
  await expect(morning).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#dhikr-19')).toBeVisible();
});

test('daily adhkar counters reset after the device date changes', async ({ page }) => {
  // Egypt is UTC+2 on this date. Start one minute before local midnight.
  await page.clock.install({ time: new Date('2026-12-05T21:59:00Z') });
  await mockApis(page);
  await page.goto('/#/adhkar/1');
  const first = page.locator('#dhikr-1');
  await first.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await page.getByRole('button', { name: 'المساء', exact: true }).click();
  await first.getByRole('button', { name: /تسجيل إتمام/ }).click();
  await expect(first.getByRole('button', { name: 'اكتمل' })).toBeDisabled();
  await page.clock.fastForward('00:01:15');
  await expect(first.getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
  await page.getByRole('button', { name: 'الصباح', exact: true }).click();
  await expect(first.getByRole('button', { name: /تسجيل إتمام/ })).toBeEnabled();
});

test('tasbih count, undo, goal and phrase selection are accessible and saved', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/tasbih');
  const count = page.getByRole('button', { name: 'اضغط للتسبيح' });
  await count.click(); await count.click(); await count.click();
  await expect(page.locator('.tasbih-circle strong')).toHaveText('3');
  await expect(page.locator('output')).toContainText('٣');
  await page.reload();
  await expect(page.locator('.tasbih-circle strong')).toHaveText('3');
  await page.getByRole('button', { name: 'تراجع عن آخر تسبيحة' }).click();
  await expect(page.locator('.tasbih-circle strong')).toHaveText('2');
  await page.getByRole('button', { name: '٩٩', exact: true }).click();
  await expect(page.getByRole('button', { name: '٩٩', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const phrase = page.locator('.phrase-list button').nth(1);
  await phrase.click();
  await expect(phrase).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tasbih-circle strong')).toHaveText('0');
  await page.reload();
  await expect(page.getByRole('button', { name: '٩٩', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.phrase-list button').nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('prayer API, city/method and opt-in geolocation update qibla', async ({ page, context }) => {
  const { prayerRequests } = await mockApis(page);
  await page.goto('/#/prayer');
  await expect(page.getByText('مواقيت محدّثة')).toBeVisible();
  await expect(page.locator('.topbar-date')).toContainText('٢٥');
  await page.locator('.location-settings select').first().selectOption('makkah');
  await page.locator('.location-settings select').nth(1).selectOption('4');
  await expect.poll(() => prayerRequests.some((url) => url.includes('latitude=21.3891') && url.includes('method=4'))).toBe(true);
  await page.reload();
  await expect(page.locator('.location-settings select').first()).toHaveValue('makkah');
  await expect(page.locator('.location-settings select').nth(1)).toHaveValue('4');
  await page.getByRole('link', { name: /هل تريد معرفة اتجاه القبلة/ }).click();
  await expect(page.getByText('مكة المكرمة، السعودية').first()).toBeVisible();
  await expect(page.locator('.bearing-number strong')).toContainText('°');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357 });
  await page.getByRole('button', { name: 'تحديد موقعي بدقة' }).click();
  await expect(page.getByText('موقعك الحالي').first()).toBeVisible();
  await expect.poll(() => prayerRequests.some((url) => url.includes('latitude=30.0444') && url.includes('longitude=31.2357'))).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('mr1-prayer-city'))).toBe('makkah');
  await page.reload();
  await expect(page.getByText('مكة المكرمة، السعودية').first()).toBeVisible();
});

test('choosing a city wins over a pending geolocation result', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (resolve) => { window.resolveGeolocation = resolve; } },
    });
  });
  const { prayerRequests } = await mockApis(page);
  await page.goto('/#/qibla');
  await page.getByRole('button', { name: 'تحديد موقعي بدقة' }).click();
  await expect(page.locator('.qibla-info-card button')).toBeDisabled();
  await page.getByRole('link', { name: 'تغيير المدينة' }).click();
  const city = page.locator('.location-settings select').first();
  await city.selectOption('makkah');
  await expect(city).toHaveValue('makkah');
  await expect(page.getByRole('button', { name: 'استخدام موقعي الحالي' })).toBeEnabled();
  await page.evaluate(() => window.resolveGeolocation({ coords: { latitude: 30.0444, longitude: 31.2357 } }));
  await expect(city).toHaveValue('makkah');
  await expect(page.locator('.next-banner-copy')).toContainText('مكة المكرمة، السعودية');
  expect(prayerRequests.some((url) => url.includes('latitude=30.0444'))).toBe(false);
});

test('recitation controls play a test audio fixture and continue across routes', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/listen');
  const reciter = page.getByLabel('اختر القارئ');
  const surah = page.getByLabel('اختر السورة');
  await expect(reciter.locator('option')).toHaveCount(3);
  await reciter.selectOption('123');
  await surah.selectOption('2');
  await page.getByRole('button', { name: 'تشغيل التلاوة' }).click();
  await expect(page.locator('audio')).toHaveAttribute('src', 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/002.mp3');
  await expect(page.getByRole('button', { name: 'إيقاف مؤقت', exact: true })).toBeVisible();
  await expect.poll(() => page.locator('audio').evaluate((audio) => audio.currentTime)).toBeGreaterThan(0);
  const seek = page.locator('.audio-player .audio-range');
  await expect.poll(async () => Number(await seek.getAttribute('max'))).toBeGreaterThan(50);
  await seek.focus();
  await seek.press('ArrowRight'); await seek.press('ArrowRight'); await seek.press('ArrowRight');
  await expect.poll(() => page.locator('audio').evaluate((audio) => audio.currentTime)).toBeGreaterThan(2);
  const reciterCard = page.getByRole('button', { name: 'إيقاف مؤقت لتلاوة مشاري العفاسي' });
  await reciterCard.click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await expect(page.locator('.playing-info small')).toHaveText('التلاوة المختارة');
  await page.getByRole('button', { name: 'تشغيل تلاوة مشاري العفاسي' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  // Changing the selector does not change the active track: its card should
  // still pause that track rather than silently restarting it.
  await reciter.selectOption('112');
  await reciterCard.click();
  await expect(reciter).toHaveValue('123');
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await page.getByRole('button', { name: 'تشغيل تلاوة مشاري العفاسي' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الرئيسية' }).click();
  const mini = page.locator('.mini-player');
  await expect(mini).toBeVisible();
  await expect(mini.getByText('سورة البقرة')).toBeVisible();
  await mini.getByRole('button', { name: 'إيقاف مؤقت' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await mini.getByRole('button', { name: 'تشغيل', exact: true }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await mini.getByRole('link', { name: 'فتح مشغل التلاوة' }).click();
  await reciter.selectOption('100');
  await expect(surah.locator('option')).toHaveCount(2);
  await expect(surah).toHaveValue('1');
  await expect(page.getByRole('button', { name: 'السورة السابقة' })).toBeDisabled();
  await page.getByRole('button', { name: 'السورة التالية' }).click();
  await expect(surah).toHaveValue('3');
  await expect(page.getByRole('button', { name: 'السورة التالية' })).toBeDisabled();
});
