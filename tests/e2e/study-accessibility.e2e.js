import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockApis } from './mocks.js';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const theme of ['dark', 'light']) {
  test(`expanded study, city search and active practice states pass accessibility checks in ${theme} mode`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApis(page, { longVerse: true });
    const check = async (state) => {
      await page.evaluate(() => document.fonts.ready);
      const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
      expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), state).toEqual([]);
    };
    await page.goto('/#/quran/1');
    await page.getByRole('button', { name: 'تفسير الآية ١' }).click();
    await page.getByLabel('ترجمة المعاني').selectOption('en.sahih');
    await expect(page.locator('.ayah-translation')).toHaveCount(7);
    await expect(page.locator('.tafsir-body')).toContainText('الفاتحة');
    await check('opened tafsir and translation');
    await page.goto('/#/prayer');
    await page.getByLabel('ابحث عن مدينة أخرى').fill('دبي');
    await expect(page.locator('.city-results')).toContainText('دبي');
    await check('city results');
    await page.goto('/#/memorize?surah=1&from=1&to=2');
    await page.getByRole('button', { name: 'ابدأ التكرار' }).click();
    await expect(page.locator('audio')).toHaveJSProperty('paused', false);
    await check('playing practice');
    await page.getByRole('navigation', { name: 'التنقل السفلي' }).getByRole('link', { name: 'الأقسام' }).click();
    await check('sections hub with active session');
  });
}
