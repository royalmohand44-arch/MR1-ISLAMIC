import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

const destinations = [
  ['/quran', '.surah-grid'], ['/memorize', '.practice-settings'], ['/adhkar', '.category-grid'],
  ['/prayer', '.schedule-grid'], ['/calendar', '.calendar-card'], ['/listen', '.audio-studio'],
  ['/qibla', '.qibla-layout'], ['/tasbih', '.tasbih-layout'], ['/library', '.library-grid'],
  ['/favorites', '.favorites-empty'],
];

test('the responsive shortcut grid keeps all ten destinations readable and navigable', async ({ page }) => {
  test.setTimeout(90_000);
  await mockApis(page, { offline: true });
  for (const theme of ['dark', 'light']) {
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/#/');
      const cards = page.locator('.quick-card');
      await expect(cards).toHaveCount(destinations.length);
      const metrics = await cards.evaluateAll((elements) => elements.map((element) => {
        const rect = element.getBoundingClientRect();
        const beforeDisplay = getComputedStyle(element, '::before').display;
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, beforeDisplay };
      }));
      for (let index = 0; index < metrics.length; index += 1) {
        const rect = metrics[index];
        expect(rect.beforeDisplay, `card ${index + 1} has no folder tab`).toBe('none');
        expect(rect.left, `card ${index + 1} (${theme}) at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(rect.right, `card ${index + 1} (${theme}) at ${width}px`).toBeLessThanOrEqual(width);
        for (const next of metrics.slice(index + 1)) {
          const overlapX = Math.min(rect.right, next.right) - Math.max(rect.left, next.left);
          const overlapY = Math.min(rect.bottom, next.bottom) - Math.max(rect.top, next.top);
          expect(overlapX > 0 && overlapY > 0, `cards overlap (${theme}) at ${width}px`).toBe(false);
        }
      }
    }
  }
  for (const [index, [route, selector]] of destinations.entries()) {
    await page.goto('/#/');
    await page.locator('.quick-card').nth(index).click();
    await expect(page).toHaveURL(new RegExp(`#${route}$`));
    await expect(page.locator(selector).first()).toBeVisible();
  }
});
