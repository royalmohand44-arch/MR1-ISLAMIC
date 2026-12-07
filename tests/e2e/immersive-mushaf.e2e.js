import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parseTanzilText } from '../../src/quranText.js';
import { mockApis } from './mocks.js';

const chapters = JSON.parse(readFileSync('src/content/chapters.json', 'utf8')).chapters;
const quran = parseTanzilText(readFileSync('public/data/quran-uthmani.txt', 'utf8'), chapters);
const position = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-last-read')));

test.beforeEach(async ({ page }) => { await mockApis(page); });

test('a surah card opens its page in the immersive reader and verse tools remain available', async ({ page }) => {
  await page.goto('/#/quran');
  await page.getByLabel('بحث عن سورة', { exact: true }).fill('يس');
  await page.locator('.surah-card-link').click();
  await expect(page).toHaveURL(/#\/mushaf\/440\?surah=36$/);
  await expect(page.locator('.mushaf-paper')).toHaveCount(1);
  await expect(page.getByLabel('الانتقال إلى سورة في المصحف')).toHaveValue('36');
  await expect(page.locator('#mushaf-surah-36')).toHaveClass(/mushaf-heading-selected/);
  await expect.poll(() => position(page)).toEqual({ surah: 36, ayah: 1 });
  await expect(page.locator('.topbar, .footer, .bottom-nav-wrap')).toHaveCount(0);
  const opening = await page.locator('[data-basmala-surah="36"]').textContent();
  const rest = (await page.locator('[data-verse="36:1"]').allTextContents()).join('');
  expect(opening + rest).toBe(quran['36'][0].text);
  await page.getByRole('link', { name: 'افتح الآية ١ من سورة يس' }).click();
  await expect(page).toHaveURL(/#\/quran\/36\?ayah=1$/);
  await expect(page.locator('.ayah-card')).toHaveCount(83);
  await page.locator('.ayah-card').first().getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(page.locator('.ayah-card').first()).toContainText('تفسير تجريبي للاختبار');
  await page.getByRole('link', { name: 'قراءة في المصحف' }).click();
  await expect(page).toHaveURL(/#\/mushaf\/440\?surah=36&ayah=1$/);
  await expect(page.locator('.mushaf-paper')).toBeVisible();
});

test.describe('touch reading', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('horizontal swipes turn in both directions; vertical moves and editable controls do not', async ({ page, context }) => {
    await page.goto('/#/mushaf/3');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '3');
    const session = await context.newCDPSession(page);
    const swipe = async (x1, y1, x2, y2) => {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
      for (let i = 1; i <= 8; i += 1) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 8, y: y1 + (y2 - y1) * i / 8 }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(100, 460, 280, 462);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '4');
    await swipe(280, 460, 100, 462);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '3');
    await swipe(180, 400, 188, 580);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '3');
    await swipe(150, 460, 172, 460);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '3');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '4');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '3');
    await page.locator('#page-number').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '3');
    await page.goto('/#/mushaf/1');
    await expect(page.getByLabel('الصفحة السابقة')).toBeDisabled();
    await swipe(280, 460, 100, 460);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '1');
    await page.goto('/#/mushaf/604');
    await expect(page.getByLabel('الصفحة التالية')).toBeDisabled();
    await swipe(100, 460, 280, 460);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '604');
  });

  test('long lines and larger type reflow without clipping or changing the source text', async ({ page }) => {
    await page.goto('/#/mushaf/570');
    await expect(page.locator('.mushaf-paper')).toBeVisible();
    await expect(page.locator('.mushaf-wrap-line').first()).toBeVisible();
    const fullVerse = (await page.locator('[data-verse="70:40"]').allTextContents()).join('');
    expect(fullVerse).toBe(quran['70'][39].text);
    const firstLine = page.locator('.mushaf-text-line').first();
    const before = await firstLine.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    await page.getByLabel('تكبير خط المصحف').click();
    await expect(page.locator('.mushaf-paper')).toHaveClass(/mushaf-enlarged/);
    const after = await firstLine.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(after).toBeGreaterThan(before);
    expect((await page.locator('[data-verse="70:40"]').allTextContents()).join('')).toBe(fullVerse);
    const metrics = await page.locator('.mushaf-workspace').evaluate((el) => ({ scroll: el.scrollHeight, height: el.clientHeight }));
    expect(metrics.scroll).toBeGreaterThan(metrics.height);
    const overflow = await page.locator('.mushaf-text-line').evaluateAll((lines) => lines.some((line) => {
      const text = line.querySelector('.mushaf-line-content');
      return text.scrollWidth > line.clientWidth + 1;
    }));
    expect(overflow).toBe(false);
    await page.locator('.mushaf-workspace').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.getByLabel('الصفحة التالية').click();
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '571');
    await expect.poll(() => page.locator('.mushaf-workspace').evaluate((el) => el.scrollTop)).toBe(0);
  });
});

test('small screens can scroll to a selected surah, and pause-sign text uses the correct font face', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/#/mushaf/604?surah=114');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.getByLabel('الانتقال إلى سورة في المصحف')).toHaveValue('114');
  await expect.poll(() => page.locator('.mushaf-workspace').evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect.poll(() => position(page)).toEqual({ surah: 114, ayah: 1 });
  await page.goto('/#/mushaf/3');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  const verse = (await page.locator('[data-verse="2:7"]').allTextContents()).join('');
  expect(verse).toBe(quran['2'][6].text);
  await expect(page.locator('.mushaf-text-line').first()).toHaveCSS('font-family', /Amiri Quran Text/);
  expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('20px "Amiri Quran Text"', ' ۖ '); })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('line fitting is recalculated when the Quranic font arrives after the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let allowFont;
  let fontRequested;
  const fontGate = new Promise((resolve) => { allowFont = resolve; });
  const requested = new Promise((resolve) => { fontRequested = resolve; });
  await page.route('**/amiri-quran-arabic-400-normal*.woff2*', async (route) => {
    fontRequested();
    await fontGate;
    await route.continue();
  });
  await page.goto('/#/mushaf/1', { waitUntil: 'domcontentloaded' });
  await page.locator('.mushaf-paper').waitFor();
  await requested;
  allowFont();
  await page.evaluate(() => document.fonts.ready);
  const firstLine = page.locator('.mushaf-text-line').first();
  await expect.poll(() => firstLine.evaluate((el) => Number(el.firstElementChild.style.getPropertyValue('--line-fit')))).toBeLessThan(0.95);
  // Recreate a wrap-to-measure transition while reduced motion is enabled.
  await firstLine.evaluate((el) => el.classList.add('mushaf-wrap-line'));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect.poll(() => firstLine.evaluate((el) => Number(el.firstElementChild.style.getPropertyValue('--line-fit')))).toBeLessThan(0.95);
  const edges = await firstLine.evaluate((el) => {
    const line = el.getBoundingClientRect();
    const text = el.firstElementChild.getBoundingClientRect();
    return { lineLeft: line.left, lineRight: line.right, textLeft: text.left, textRight: text.right };
  });
  expect(edges.textLeft).toBeGreaterThanOrEqual(edges.lineLeft - 1);
  expect(edges.textRight).toBeLessThanOrEqual(edges.lineRight + 1);
});

test('a saved or explicitly selected verse is brought into view on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/#/mushaf/604?surah=114&ayah=6');
  const verse = page.locator('[data-verse="114:6"]').first();
  await expect(verse).toBeInViewport({ ratio: 1 });
  await expect.poll(() => position(page)).toEqual({ surah: 114, ayah: 6 });
  await page.reload();
  await expect(verse).toBeInViewport({ ratio: 1 });
  await page.goto('/#/');
  await page.goto('/#/mushaf');
  await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '604');
  await expect(page.getByLabel('الانتقال إلى سورة في المصحف')).toHaveValue('114');
  await expect(verse).toBeInViewport({ ratio: 1 });
  await expect.poll(() => position(page)).toEqual({ surah: 114, ayah: 6 });
});

test('corrupt local text is rejected and retry reloads the exact source', async ({ page }) => {
  const pattern = '**/data/quran-uthmani.txt';
  await page.route(pattern, (route) => route.fulfill({ status: 200, contentType: 'text/plain', body: '1|1|نص غير مكتمل\n' }));
  await page.goto('/#/mushaf/1');
  await expect(page.getByText('تعذّر تحميل المصحف')).toBeVisible();
  await expect(page.locator('.mushaf-paper')).toHaveCount(0);
  await page.unroute(pattern);
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.locator('[data-verse="1:1"]')).toHaveText(quran['1'][0].text);
});

test('page-turn motion respects reduced-motion and the source is credited in the reader', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/mushaf/1');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await page.getByLabel('الصفحة التالية').click();
  await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '2');
  await expect(page.locator('.mushaf-paper')).toHaveCSS('animation-name', 'none');
  await page.getByLabel('معلومات المصحف').click();
  await expect(page.getByRole('link', { name: 'مشروع تنزيل' })).toHaveAttribute('href', 'https://tanzil.net');
  await expect(page.getByRole('link', { name: 'المصادر والتراخيص' })).toBeVisible();
});
