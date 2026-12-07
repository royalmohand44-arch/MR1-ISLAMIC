import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

test('settings persist across reloads, launch permissions can be dismissed, and no UI attribution bloat exists', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/');

  // Launch permission prompt appears cleanly on first launch and dismisses cleanly
  const banner = page.getByRole('region', { name: 'تفعيل الأذونات' });
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'إغلاق تذكير الأذونات' }).click();
  await expect(banner).toHaveCount(0);

  // Visible footer and city search have no external license/methodology/source links
  await expect(page.locator('.footer-legal')).toHaveCount(0);
  await expect(page.locator('.footer')).not.toContainText('Tanzil');
  await expect(page.locator('.footer')).not.toContainText('A LITTLE CLOSER');
  await page.goto('/#/prayer');
  await expect(page.locator('.city-credit')).toHaveCount(0);

  // Unified light mode uses warm charcoal-olive instead of old cobalt blue
  await page.getByRole('button', { name: 'تفعيل الوضع النهاري' }).click();
  const primaryBg = await page.locator('.button-primary, .header-settings').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(primaryBg).not.toBe('rgb(22, 59, 121)');

  // Open Settings from header icon
  await page.locator('.header-settings').click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.getByRole('heading', { name: 'المظهر والقراءة' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'الأذان وتنبيهات الصلاة' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'تنبيهات الأذكار اليومية' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'التنزيلات والعمل دون إنترنت' })).toBeVisible();

  // Customize settings & verify persistence after reload
  await page.getByLabel('موعد التنبيه').selectOption('10');
  await page.getByLabel('وقت أذكار الصباح').fill('05:45');
  await page.getByRole('switch', { name: 'تفعيل أذكار النوم' }).click();
  await page.getByRole('switch', { name: 'الحساب المحلي دائمًا دون اتصال' }).click();

  await page.reload();
  await expect(page.getByLabel('موعد التنبيه')).toHaveValue('10');
  await expect(page.getByLabel('وقت أذكار الصباح')).toHaveValue('05:45');
  await expect(page.getByRole('switch', { name: 'تفعيل أذكار النوم' })).toHaveAttribute('aria-checked', 'false');
});

test('mushaf ayah tap opens 4-action popover with local instant Tafsir Muyassar, bookmark, listen, and favorite', async ({ page }) => {
  await mockApis(page);
  await page.goto('/#/mushaf/1');
  await expect(page.locator('.mushaf-paper')).toBeVisible();

  // Tap verse text [data-verse="1:2"] opens popover without navigating away
  await page.locator('[data-verse="1:2"]').click();
  const dialog = page.getByRole('dialog', { name: /خيارات سورة الفاتحة الآية ٢/ });
  await expect(dialog).toBeVisible();

  // 1. Local instant Tafsir Muyassar works without calling api.alquran.cloud
  await dialog.getByRole('button', { name: 'عرض التفسير' }).click();
  await expect(dialog.locator('.mushaf-tafsir-text')).toContainText('الثناء على الله');

  // 2. Bookmark reading position
  await dialog.getByRole('button', { name: 'إضافة علامة للرجوع' }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-last-read')))).toEqual({ surah: 1, ayah: 2 });

  // 3. Favorite ayah
  await dialog.getByRole('button', { name: 'حفظ', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-favorites') || '[]'))).toContainEqual({
    key: 'ayah-1-2', type: 'ayah', surah: 1, ayah: 2,
  });

  // 4. Listen to this single ayah directly
  await dialog.getByRole('button', { name: 'استماع' }).click();
  await expect(page.locator('audio')).toHaveAttribute('src', 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/2.mp3');

  await dialog.getByRole('button', { name: 'إغلاق خيارات الآية' }).click();
  await expect(dialog).toHaveCount(0);
});

test('offline mode gates Mushaf until downloaded, caches audio on demand, and keeps core features working', async ({ page, context }) => {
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

  // Verify Settings shows the downloaded surah and allows downloading Mushaf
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

  // Reconnect, download Mushaf offline from Settings, then open Mushaf offline successfully
  await context.setOffline(false);
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'تحميل المصحف أوفلاين' }).click();
  await expect(page.getByRole('button', { name: 'حذف النسخة' })).toBeVisible({ timeout: 20_000 });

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
