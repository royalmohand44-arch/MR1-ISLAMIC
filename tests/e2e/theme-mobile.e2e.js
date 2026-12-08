import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

const themeOf = (page) => page.locator('html').getAttribute('data-theme');

test('the default dark theme, saved day mode, reload and reader switch stay in sync', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/#/');
  await expect(page.locator('.dashboard')).toBeVisible();
  expect(await themeOf(page)).toBe('dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#151517');
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الأقسام' }).click();
  await expect(page).toHaveURL(/#\/sections$/);
  const switcher = page.getByRole('button', { name: 'تفعيل الوضع النهاري' });
  await switcher.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mr1-theme'))).toBe('light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#faf6eb');
  await expect(page.getByRole('button', { name: 'تفعيل الوضع الداكن' })).toBeFocused();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.goto('/#/mushaf/33');
  const paper = page.locator('.mushaf-paper');
  await expect(paper).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const textBefore = await paper.locator('[data-verse], [data-basmala-surah]').allTextContents();
  const lightColor = await page.locator('.immersive-reader').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(lightColor).toBe('rgb(242, 238, 230)');
  const readerSwitch = page.getByRole('button', { name: 'تفعيل الوضع الداكن' });
  const box = await readerSwitch.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await readerSwitch.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.immersive-reader')).toHaveCSS('background-color', 'rgb(21, 21, 23)');
  expect(await paper.locator('[data-verse], [data-basmala-surah]').allTextContents()).toEqual(textBefore);
  expect(await page.locator('.mushaf-workspace').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.keyboard.press('ArrowRight');
  await expect(paper).toHaveAttribute('data-page', '34');
  await page.getByRole('link', { name: 'العودة إلى فهرس السور' }).click();
  await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الأقسام' }).click();
  await expect(page.getByRole('button', { name: 'تفعيل الوضع النهاري' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mr1-theme'))).toBe('dark');
});

test('saved or invalid preferences are applied before React loads', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.goto('/#/');
  await page.evaluate(async () => {
    localStorage.setItem('mr1-theme', 'light');
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  });
  await page.route('**/*', (route) => route.request().resourceType() === 'script' ? route.abort() : route.continue());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#faf6eb');
  expect(await page.locator('#root').evaluate((root) => root.childElementCount)).toBe(0);
  await page.evaluate(() => localStorage.setItem('mr1-theme', 'unexpected'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#151517');
});

test('theme changes synchronize between a regular tab and the immersive reader', async ({ page, context }) => {
  await mockApis(page, { offline: true });
  const reader = await context.newPage();
  await mockApis(reader, { offline: true });
  await page.goto('/#/sections');
  await reader.goto('/#/mushaf/1');
  await expect(reader.locator('.mushaf-paper')).toBeVisible();
  await page.getByRole('button', { name: 'تفعيل الوضع النهاري' }).click();
  await expect(reader.locator('html')).toHaveAttribute('data-theme', 'light');
  await reader.getByRole('button', { name: 'تفعيل الوضع الداكن' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await reader.close();
});

test('the theme still switches during the session if local storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('Storage disabled', 'SecurityError'); },
    });
  });
  await mockApis(page, { offline: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#/sections');
  await expect(page.locator('.sections-grid')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'تفعيل الوضع النهاري' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.evaluate(() => { window.location.hash = '#/mushaf/1'; });
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.getByRole('button', { name: 'تفعيل الوضع الداكن' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('manifest and mobile icons resolve at the expected sizes', async ({ page, request }) => {
  await mockApis(page, { offline: true });
  await page.goto('/#/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.lang).toBe('ar');
  expect(manifest.dir).toBe('rtl');
  expect(manifest.start_url).toBe('/#/');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose.includes('maskable'))).toBe(true);
  for (const [src, expected] of [['/icons/icon-192.png', 192], ['/icons/icon-512.png', 512], ['/icons/apple-touch-icon.png', 180]]) {
    expect((await request.get(src)).ok(), src).toBe(true);
    const size = await page.evaluate((url) => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
      image.onerror = reject;
      image.src = url;
    }), src);
    expect(size, src).toEqual([expected, expected]);
  }
});

test('reader error states stay dark and offer a recovery route', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.route('**/data/quran-uthmani.txt', (route) => route.fulfill({ status: 404, body: 'missing' }));
  await page.goto('/#/mushaf/1');
  await expect(page.getByText('تعذّر تحميل المصحف')).toBeVisible();
  await expect(page.locator('.mushaf-load-state')).toHaveCSS('background-color', 'rgb(36, 36, 38)');
  await expect(page.getByRole('link', { name: 'فهرس السور' })).toBeVisible();
  await page.goto('/#/mushaf/0');
  await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
  await expect(page.locator('.mushaf-invalid .empty-state')).toHaveCSS('background-color', 'rgb(36, 36, 38)');
  await expect(page.getByRole('link', { name: 'العودة لبداية المصحف' })).toBeVisible();
});
