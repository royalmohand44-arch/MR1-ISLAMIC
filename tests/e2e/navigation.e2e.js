import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

test.beforeEach(async ({ page }) => { await mockApis(page); });

test('the glass dock, minimal topbar, and Sections hub work cleanly', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.hero-banner')).toBeVisible();
  await expect(page.locator('.sidebar, .mobile-menu, .sidebar-backdrop, .bottom-more')).toHaveCount(0);
  await expect(page.locator('.topbar.topbar-minimal')).toBeVisible();

  const dock = page.getByRole('navigation', { name: 'التنقل السفلي' });
  const sectionsLink = dock.getByRole('link', { name: 'الأقسام' });
  await expect(dock.getByRole('link')).toHaveCount(6);
  await expect(dock.getByRole('link', { name: 'الرئيسية' })).toHaveAttribute('aria-current', 'page');
  await expect(dock.locator('.bottom-link.active')).toHaveCount(1);
  expect(await dock.evaluate((element) => getComputedStyle(element).backdropFilter)).toContain('blur(');

  await sectionsLink.click();
  await expect(page).toHaveURL(/#\/sections$/);
  await expect(sectionsLink).toHaveClass(/active/);
  await expect(page.locator('.sections-grid .section-tile')).toHaveCount(14);
  await page.locator('.sections-grid').getByRole('link', { name: 'المسبحة' }).click();
  await expect(page).toHaveURL(/#\/tasbih$/);
  await expect(page.getByRole('button', { name: 'اضغط للتسبيح' })).toBeVisible();
  await expect(sectionsLink).toHaveClass(/active/);

  await dock.getByRole('link', { name: 'المصحف' }).click();
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'التنقل السفلي' })).toHaveCount(0);
  await page.getByRole('link', { name: 'العودة إلى فهرس السور' }).click();
  await expect(page.getByRole('navigation', { name: 'التنقل السفلي' })).toBeVisible();
});

test('global search inside Sections supports keyboard suggestions, submit, no results and Escape', async ({ page }) => {
  await page.goto('/#/sections');
  await expect(page.locator('.sections-grid')).toBeVisible();
  await page.keyboard.press('/');
  const search = page.getByLabel('ابحث عن سورة أو ذكر');
  await expect(search).toBeFocused();
  await search.fill('البقرة');
  const result = page.locator('.search-results').getByRole('button', { name: /سورة البقرة/ });
  await expect(result).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(result).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/mushaf\/2\?surah=2$/);
  await expect(page.locator('#mushaf-surah-2')).toHaveClass(/mushaf-heading-selected/);
  await expect(page.locator('.mushaf-surah-label')).toHaveText('البقرة');

  await page.goto('/#/sections');
  await search.fill('كلمة غير موجودة');
  await expect(page.getByText('لا توجد نتائج مطابقة')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.search-results')).toHaveCount(0);
  await search.focus();
  await search.fill('الفاتحة');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/mushaf\/1\?surah=1$/);
});

test('search suggestions and Sections hub remain inside narrow phone screens', async ({ page }) => {
  for (const width of [320, 355, 356, 375, 390, 520, 521, 768]) {
    await page.setViewportSize({ width, height: 568 });
    await page.goto('/#/sections');
    await page.getByLabel('ابحث عن سورة أو ذكر').fill('الفاتحة');
    const results = page.locator('.search-results');
    await expect(results).toBeVisible();
    const box = await results.boundingBox();
    expect(box.x, `search at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `search at ${width}px`).toBeLessThanOrEqual(width);
    await page.keyboard.press('Escape');
    const tiles = await page.locator('.sections-grid').boundingBox();
    expect(tiles.x, `sections at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(tiles.x + tiles.width, `sections at ${width}px`).toBeLessThanOrEqual(width + 1);
  }
});

test('RTL Quran tabs follow the visual direction and support Home/End', async ({ page }) => {
  await page.goto('/#/quran');
  const surahs = page.getByRole('tab', { name: 'السور', exact: true });
  const juzs = page.getByRole('tab', { name: 'الأجزاء', exact: true });
  const verses = page.getByRole('tab', { name: 'البحث في الآيات' });
  await surahs.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(juzs).toBeFocused();
  await expect(juzs).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.juz-card')).toHaveCount(30);
  await page.keyboard.press('End');
  await expect(verses).toBeFocused();
  await expect(verses).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(surahs).toBeFocused();
  await expect(page.locator('.surah-card')).toHaveCount(114);
  await page.keyboard.press('ArrowRight');
  await expect(verses).toBeFocused();
});
