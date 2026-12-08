import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

test('settings persist across reloads, Adhan overlay works cleanly, and compact footer has no bloat', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/');

  // Launch permission prompt appears cleanly on first launch and dismisses cleanly
  const banner = page.getByRole('region', { name: 'تفعيل التنبيهات والموقع' });
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'لاحقًا' }).click();
  await expect(banner).toHaveCount(0);

  // Visible compact footer and city search have no external license/methodology/source links
  await expect(page.locator('.footer-legal')).toHaveCount(0);
  await expect(page.locator('.footer')).not.toContainText('Tanzil');
  await expect(page.locator('.footer')).not.toContainText('A LITTLE CLOSER');
  await page.goto('/#/prayer');
  await expect(page.locator('.city-credit')).toHaveCount(0);

  // Open Sections hub, toggle day mode, and open Settings
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الأقسام' }).click();
  await expect(page).toHaveURL(/#\/sections$/);
  await page.getByRole('button', { name: 'تفعيل الوضع النهاري' }).click();
  const primaryBg = await page.locator('.sections-grid .section-tile').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(primaryBg).not.toBe('rgb(22, 59, 121)');

  await page.locator('.sections-grid').getByRole('link', { name: 'الإعدادات' }).click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.getByRole('heading', { name: 'المواقيت والموقع' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'الأذان وتنبيهات الصلاة' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'التذكير الدوري بالذكر بالصوت' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'مواعيد الأذكار اليومية' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'القراءة والمظهر' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'التحميل والعمل دون إنترنت' })).toBeVisible();

  // Preview fullscreen Adhan overlay and dismiss it cleanly
  await page.getByRole('button', { name: /تجربة شاشة وصوت الأذان/ }).click();
  const overlay = page.locator('.adhan-overlay');
  await expect(overlay).toBeVisible();
  await overlay.getByRole('button', { name: /إيقاف الأذان/ }).click();
  await expect(overlay).toHaveCount(0);

  // Customize settings & verify persistence after reload
  await page.getByLabel('موعد التنبيه').selectOption('10');
  await page.getByLabel('التكرار كل').selectOption('60');
  await page.getByLabel('وقت أذكار الصباح').fill('05:45');
  await page.getByRole('switch', { name: 'تفعيل أذكار النوم' }).click();
  await page.getByRole('switch', { name: 'الحساب المحلي دائمًا دون اتصال' }).click();

  await page.reload();
  await expect(page.getByLabel('موعد التنبيه')).toHaveValue('10');
  await expect(page.getByLabel('التكرار كل')).toHaveValue('60');
  await expect(page.getByLabel('وقت أذكار الصباح')).toHaveValue('05:45');
  await expect(page.getByRole('switch', { name: 'تفعيل أذكار النوم' })).toHaveAttribute('aria-checked', 'false');
});

test('mushaf ayah tap opens compact popover, draws straight red border when saved without shifting text lines, and shows local Tafsir', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/mushaf/1');
  await expect(page.locator('.mushaf-paper')).toBeVisible();

  const lineSelector = '[data-verse="1:2"]';
  const lineLocator = page.locator('.mushaf-line', { has: page.locator(lineSelector) });
  const beforeBox = await lineLocator.boundingBox();

  // Tap verse text [data-verse="1:2"] opens popover without navigating away
  await page.locator(lineSelector).click();
  const dialog = page.getByRole('dialog', { name: /خيارات سورة الفاتحة الآية ٢/ });
  await expect(dialog).toBeVisible();
  await expect(page.locator('.mushaf-ayah-rect-active')).toHaveCount(1);

  // 1. Local instant Tafsir Muyassar works without calling api.alquran.cloud
  await dialog.getByRole('button', { name: /تفسير/ }).click();
  await expect(dialog.locator('.mushaf-tafsir-text')).toContainText('الثناء على الله');

  // 2. Bookmark reading position
  await dialog.getByRole('button', { name: /علامة رجوع/ }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-last-read')))).toEqual({ surah: 1, ayah: 2 });

  // 3. Favorite ayah -> adds straight red rect overlay & red verse mark without line height distortion
  await dialog.getByRole('button', { name: 'حفظ', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-favorites') || '[]'))).toContainEqual({
    key: 'ayah-1-2', type: 'ayah', surah: 1, ayah: 2,
  });
  await expect(page.locator('.mushaf-ayah-rect-both')).toHaveCount(1);
  await expect(page.locator('[data-verse="1:2"] .mushaf-verse-mark.is-bookmarked')).toHaveCount(1);
  const afterBox = await lineLocator.boundingBox();
  expect(Math.abs(afterBox.height - beforeBox.height)).toBeLessThan(1.5);

  // 4. Listen to this single ayah directly
  await dialog.getByRole('button', { name: 'استماع' }).click();
  await expect(page.locator('audio')).toHaveAttribute('src', 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/2.mp3');

  await dialog.getByRole('button', { name: 'إغلاق خيارات الآية' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.mushaf-ayah-rect-saved')).toHaveCount(1);
});

test('offline mode gates Mushaf until downloaded, caches audio & tafsir on demand, and keeps core features working', async ({ page, context }) => {
  await mockApis(page);
  await page.goto('/#/');

  // Wait for Service Worker registration & precaching to activate when supported
  await page.evaluate(async () => {
    if (navigator.serviceWorker) await navigator.serviceWorker.ready;
  });

  // Download a single surah offline on Listening page
  await page.goto('/#/listen');
  const downloadAudioBtn = page.getByRole('button', { name: 'تحميل أوفلاين' });
  await expect(downloadAudioBtn).toBeVisible();
  await downloadAudioBtn.click();
  await expect(page.getByRole('button', { name: /محمّلة أوفلاين/ })).toBeVisible();

  // Verify Settings shows the downloaded surah and allows downloading Mushaf & Tafsir
  await page.goto('/#/settings');
  await expect(page.locator('.offline-audio-list')).toContainText('سورة الفاتحة');

  // Toggle offline before downloading Mushaf -> Mushaf shows clean offline gate, core features work offline
  await context.setOffline(true);
  await page.goto('/#/mushaf/1');
  await expect(page.getByText('المصحف الشريف يتطلب اتصالًا أو تحميلًا مسبقًا')).toBeVisible();
  await expect(page.getByRole('link', { name: 'قراءة السور أوفلاين' })).toBeVisible();

  // Local Tafsir Muyassar still works offline in QuranReader
  await page.goto('/#/quran/1');
  await expect(page.locator('.ayah-card')).toHaveCount(7);
  await page.locator('#ayah-1').getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(page.locator('#ayah-1 .tafsir-body')).toContainText('الفاتحة');

  // Reconnect, download Mushaf & Tafsir offline from Settings, then open Mushaf offline successfully
  await context.setOffline(false);
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'تحميل المصحف أوفلاين' }).click();
  await expect(page.getByRole('button', { name: 'حذف نسخة المصحف' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'تحميل التفسير أوفلاين' }).click();
  await expect(page.getByRole('button', { name: 'حذف نسخة التفسير' })).toBeVisible({ timeout: 20_000 });

  await context.setOffline(true);
  await page.goto('/#/mushaf/1');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.locator('[data-verse="1:1"]')).toBeVisible();

  // Downloaded audio still plays offline cleanly
  await page.goto('/#/listen');
  await page.getByRole('button', { name: 'تشغيل التلاوة' }).click();
  await expect(page.getByRole('button', { name: 'إيقاف مؤقت', exact: true })).toBeVisible();

  await context.setOffline(false);
});
