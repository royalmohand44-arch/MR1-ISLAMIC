import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApis } from './mocks.js';
import { parseTanzilText } from '../../src/quranText.js';

const chapters = JSON.parse(readFileSync('src/content/chapters.json', 'utf8')).chapters;
const quran = parseTanzilText(readFileSync('public/data/quran-uthmani.txt', 'utf8'), chapters);
const lastRead = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-last-read')));

test.beforeEach(async ({ page }) => { await mockApis(page); });

test('surah, juz and unvocalized verse searches, plus favorites', async ({ page }) => {
  await page.goto('/#/quran');
  await expect(page.locator('.surah-card')).toHaveCount(114);
  await page.getByLabel('بحث عن سورة', { exact: true }).fill('البقرة');
  await expect(page.locator('.surah-card')).toHaveCount(1);
  await page.locator('.surah-card').getByRole('button', { name: 'إضافة إلى المفضلة' }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-favorites') || '[]'))).toContainEqual({ key: 'surah-2', type: 'surah', surah: 2 });
  await page.goto('/#/favorites');
  await expect(page.getByText('سورة البقرة')).toBeVisible();
  await page.reload();
  await expect(page.getByText('سورة البقرة')).toBeVisible();

  await page.goto('/#/quran');
  await page.getByRole('tab', { name: 'الأجزاء' }).click();
  await expect(page.locator('.juz-card')).toHaveCount(30);
  await expect(page.locator('.juz-card').nth(1)).toHaveAttribute('href', /\/quran\/2\?ayah=142/);
  await page.getByRole('tab', { name: 'البحث في الآيات' }).click();
  await page.getByRole('textbox', { name: 'بحث في الآيات', exact: true }).fill('الرحمن');
  await expect(page.locator('.verse-result').first()).toBeVisible();
  await expect(page.locator('.verse-result')).not.toHaveCount(0);
  await page.getByRole('textbox', { name: 'بحث في الآيات', exact: true }).fill('كلمة غير موجودة');
  await expect(page.getByText('لا توجد آيات مطابقة')).toBeVisible();
});

test('mushaf page navigation, exact Uthmani text, bookmarks and number validation', async ({ page }) => {
  await page.goto('/#/mushaf/1');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.locator('.mushaf-verse-mark')).toHaveCount(7);
  await expect(page.locator('[data-verse="1:1"]')).toHaveText(quran['1'][0].text);
  await expect(page.getByLabel('الصفحة السابقة')).toBeDisabled();
  await page.getByLabel('الصفحة التالية').click();
  await expect(page.locator('[data-verse="2:1"]')).toBeVisible();
  const basmala = await page.locator('.mushaf-basmala').first().textContent();
  const rest = await page.locator('[data-verse="2:1"]').textContent();
  expect(basmala + rest).toBe(quran['2'][0].text);
  const before = await page.locator('.mushaf-text-line').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await page.getByLabel('تكبير خط المصحف').click();
  const after = await page.locator('.mushaf-text-line').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(after).toBeGreaterThan(before);

  await page.locator('#page-number').fill('٦٠٤');
  await page.getByRole('button', { name: 'انتقل', exact: true }).click();
  await expect(page.locator('[data-verse="114:6"]')).toBeVisible();
  await expect(page.locator('.mushaf-surah-heading')).toHaveCount(3);
  await expect(page.getByLabel('الصفحة التالية')).toBeDisabled();
  await page.locator('#page-number').fill('۶۰۵');
  await page.getByRole('button', { name: 'انتقل', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('#page-number')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('الانتقال إلى سورة في المصحف').selectOption('114');
  await expect.poll(() => lastRead(page)).toEqual({ surah: 114, ayah: 1 });
  await page.reload();
  await expect(page.locator('[data-verse="114:1"]')).toBeVisible();
  await expect(page.getByLabel('الانتقال إلى سورة في المصحف')).toHaveValue('114');
  await page.getByRole('link', { name: 'افتح الآية ١ من سورة الناس' }).click();
  await expect(page.locator('.ayah-card')).toHaveCount(6);
  await page.goto('/#/mushaf/0');
  await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
});

test('verse tafsir, copy, favorite and last-read position persist', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/quran/1');
  await expect(page.locator('.ayah-card')).toHaveCount(7);
  const first = page.locator('.ayah-card').first();
  await first.getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(first.getByText('تفسير تجريبي للاختبار')).toBeVisible();
  await expect(first.getByRole('button', { name: 'تفسير الآية ١' })).toHaveAttribute('aria-expanded', 'true');
  await first.getByRole('button', { name: 'نسخ الآية ١' }).click();
  await expect(page.locator('.toast[role="status"]')).toContainText('تم نسخ النص');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(quran['1'][0].text);

  const third = page.locator('.ayah-card').nth(2);
  await third.getByRole('button', { name: 'حفظ موضع القراءة' }).click();
  await third.getByRole('button', { name: 'إضافة إلى المفضلة' }).click();
  await expect.poll(() => lastRead(page)).toEqual({ surah: 1, ayah: 3 });
  await page.reload();
  await expect(page.locator('#ayah-3')).toHaveClass(/ayah-marked/);
  await expect(page.locator('#ayah-3').getByRole('button', { name: 'إزالة من المفضلة' })).toBeVisible();
  await page.evaluate(() => { window.location.hash = '#/quran/1?ayah=5'; });
  await expect.poll(() => lastRead(page)).toEqual({ surah: 1, ayah: 5 });
});
