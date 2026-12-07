import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

test('offline prayer/reciter/tafsir fallbacks keep the local Quran usable', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.goto('/#/prayer');
  await expect(page.getByText('حساب تقريبي')).toBeVisible();
  await expect(page.locator('.schedule-item strong').first()).not.toHaveText('—');
  await page.goto('/#/listen');
  await expect(page.getByText('تعذّر تحميل القائمة الكاملة الآن؛', { exact: false })).toBeVisible();
  await expect(page.locator('.reciter-card')).toHaveCount(6);
  await page.goto('/#/quran/1');
  await expect(page.locator('.ayah-card')).toHaveCount(7);
  await page.getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(page.getByText('تعذّر تحميل التفسير.', { exact: false })).toBeVisible();
  await page.route('https://api.alquran.cloud/v1/ayah/**', (route) => route.fulfill({ json: {
    code: 200, data: { text: 'تفسير بعد إعادة المحاولة', numberInSurah: 1, surah: { number: 1 }, edition: { identifier: 'ar.muyassar' } },
  } }));
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(page.getByText('تفسير بعد إعادة المحاولة')).toBeVisible();
});

test('incomplete live prayer data falls back to a complete local calculation', async ({ page }) => {
  await mockApis(page);
  await page.route('https://api.aladhan.com/**', (route) => route.fulfill({ json: {
    code: 200, data: { timings: { Fajr: '05:05', Dhuhr: 'invalid' }, meta: { timezone: 'Africa/Cairo' } },
  } }));
  await page.goto('/#/prayer');
  await expect(page.getByText('حساب تقريبي')).toBeVisible();
  await expect(page.locator('.schedule-item strong')).toHaveCount(5);
  for (const time of await page.locator('.schedule-item strong').allTextContents()) expect(time).not.toBe('—');
});

test('a failed recitation shows a usable error instead of pretending to play', async ({ page }) => {
  await mockApis(page);
  await page.route('https://cdn.mp3quran.net/audio/**', (route) => route.abort());
  await page.goto('/#/listen');
  await expect(page.getByLabel('اختر القارئ').locator('option')).toHaveCount(3);
  await page.getByRole('button', { name: 'تشغيل التلاوة' }).click();
  await expect(page.locator('.inline-alert')).toContainText('تعذّر تشغيل التلاوة');
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الرئيسية' }).click();
  await expect(page.locator('.mini-player')).toContainText('تعذّر تشغيل التلاوة');
});

test('a superseded audio play rejection cannot overwrite the newer track', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play;
    let calls = 0;
    HTMLMediaElement.prototype.play = function () {
      calls += 1;
      if (calls === 1) return new Promise((_, reject) => window.setTimeout(() => reject(new DOMException('Interrupted', 'AbortError')), 1000));
      return original.call(this);
    };
  });
  await mockApis(page);
  await page.goto('/#/listen');
  await expect(page.getByLabel('اختر القارئ').locator('option')).toHaveCount(3);
  await page.getByRole('button', { name: 'تشغيل التلاوة' }).click();
  await page.getByLabel('اختر السورة').selectOption('2');
  await page.getByRole('button', { name: 'تشغيل التلاوة' }).click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', false);
  await expect(page.locator('audio')).toHaveAttribute('src', /002\.mp3$/);
  await page.waitForTimeout(1200);
  await expect(page.locator('.inline-alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'إيقاف مؤقت', exact: true })).toBeVisible();
});

test('missing local Quran is reported in mushaf and can be retried', async ({ page }) => {
  await mockApis(page, { offline: true });
  const pattern = '**/data/quran-uthmani.txt';
  await page.route(pattern, (route) => route.fulfill({ status: 404, body: 'not found' }));
  await page.goto('/#/mushaf/1');
  await expect(page.getByText('تعذّر تحميل المصحف')).toBeVisible();
  await page.unroute(pattern);
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.locator('.mushaf-verse-mark')).toHaveCount(7);
});

test('individual surah has an online fallback if local Quran is unavailable', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.route('**/data/quran-uthmani.txt', (route) => route.fulfill({ status: 404, body: 'not found' }));
  await page.route('https://api.alquran.cloud/v1/surah/1', (route) => route.fulfill({ json: {
    code: 200, data: { ayahs: Array.from({ length: 7 }, (_, index) => ({ numberInSurah: index + 1, text: `اختبار ${index + 1}` })) },
  } }));
  await page.goto('/#/quran/1');
  await expect(page.locator('.ayah-card')).toHaveCount(7);
  await expect(page.locator('.ayah-card').first()).toContainText('اختبار 1');
});

test('editorial artwork and the supplied brand load while reduced motion stays quiet', async ({ page }) => {
  await mockApis(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/');
  const hero = page.locator('.hero-banner');
  const artwork = hero.locator('.hero-art-board img');
  const mark = page.locator('.topbar .brand-symbol img');
  await expect(hero).toBeVisible();
  await expect(artwork).toHaveAttribute('src', '/images/editorial-hero.webp');
  await expect(mark).toHaveAttribute('src', '/images/mr1-mark.webp');
  await expect.poll(() => artwork.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => mark.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.hero-water-canvas, .nav-water-ripple')).toHaveCount(0);
  await page.locator('.quick-card').first().hover();
  await expect(page.locator('.quick-card').first()).toHaveCSS('transform', 'none');
  const instagram = page.locator('.footer-social');
  await expect(instagram).toHaveAttribute('href', 'https://www.instagram.com/iammuhannd/');
  await instagram.scrollIntoViewIfNeeded();
  await expect.poll(() => instagram.locator('img').evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  expect((await instagram.locator('img').boundingBox()).width).toBeGreaterThanOrEqual(160);
});

test('the hero and navigation remain usable without the illustration or WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl' ? null : original.call(this, kind, ...args);
    };
  });
  await mockApis(page);
  await page.route('**/images/editorial-hero.webp', (route) => route.abort());
  await page.goto('/#/');
  await expect(page.getByRole('navigation', { name: 'التنقل السفلي' })).toBeVisible();
  await page.locator('.hero-banner').getByRole('link', { name: /ابدأ القراءة/ }).click();
  await expect(page.locator('.mushaf-paper')).toBeVisible();
});

test('all main routes fit widths from 320 to 1440 without uncaught errors', async ({ page }) => {
  test.setTimeout(120_000);
  await mockApis(page, { offline: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const routes = [
    ['/', '.hero-banner'], ['/quran', '.surah-grid'], ['/quran/1', '.ayah-card'],
    ['/mushaf/1', '.mushaf-paper'], ['/mushaf/604', '.mushaf-paper'],
    ['/adhkar', '.category-grid'], ['/adhkar/1', '.dhikr-card'], ['/prayer', '.schedule-grid'],
    ['/qibla', '.qibla-layout'], ['/tasbih', '.tasbih-layout'], ['/listen', '.audio-studio'], ['/favorites', '.favorites-empty'],
    ['/memorize', '.practice-settings'], ['/calendar', '.calendar-card'], ['/library', '.library-grid'],
  ];
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [route, selector] of routes) {
      await page.goto(`/#${route}`);
      await expect(page.locator(selector).first()).toBeVisible();
      const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
      expect(dimensions.scroll, `${route} at ${width}px`).toBeLessThanOrEqual(dimensions.width);
      if (route.startsWith('/mushaf')) {
        await expect(page.locator('.bottom-nav-wrap')).toHaveCount(0);
        const paper = await page.locator('.mushaf-paper').boundingBox();
        expect(paper.x, `${route} reading surface at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(paper.x + paper.width, `${route} reading surface at ${width}px`).toBeLessThanOrEqual(width + 1);
        await expect(page.locator('.mushaf-pagination, .mushaf-topbar, #page-number')).toHaveCount(0);
      } else {
        const dock = await page.locator('.bottom-nav-wrap').boundingBox();
        expect(dock.x, `${route} dock at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(dock.x + dock.width, `${route} dock at ${width}px`).toBeLessThanOrEqual(width + 1);
      }
    }
  }
  expect(errors).toEqual([]);
});
