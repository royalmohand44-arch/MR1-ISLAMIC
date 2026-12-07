import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockApis } from './mocks.js';

const routes = [
  ['/', '.hero-banner'], ['/quran', '.surah-grid'], ['/quran/1', '.ayah-card'],
  ['/mushaf/1', '.mushaf-paper'], ['/adhkar', '.category-grid'], ['/adhkar/1', '.dhikr-card'],
  ['/listen', '.audio-studio'], ['/prayer', '.schedule-grid'], ['/qibla', '.qibla-layout'],
  ['/tasbih', '.tasbih-layout'], ['/favorites', '.favorites-empty'],
  ['/memorize', '.practice-settings'], ['/calendar', '.calendar-card'], ['/library', '.library-grid'],
];
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const width of [390, 1440]) {
  for (const theme of ['dark', 'light']) {
    test(`automated WCAG checks in ${theme} mode at ${width}px including the open dock menu`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await mockApis(page, { offline: true });
      for (const [route, selector] of routes) {
        await page.goto(`/#${route}`);
        await expect(page.locator(selector).first()).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        // Wait for network fallback state and any focus/color transition to settle.
        await page.waitForTimeout(300);
        const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
        expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), route).toEqual([]);
      }
      await page.goto('/#/');
      await page.getByRole('button', { name: 'المزيد' }).click();
      const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
      expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), 'open more menu').toEqual([]);
    });
  }
}

test('the busy qibla location control remains legible and announces its state', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: () => {} }, // keep the permission request pending
    });
  });
  await mockApis(page, { offline: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/qibla');
  const button = page.locator('.qibla-info-card button');
  await button.click();
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('[role="status"].sr-only')).toHaveText('جارٍ تحديد الموقع...');
  const styles = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    return { color: style.color, background: style.backgroundColor, opacity: style.opacity };
  });
  expect(styles.opacity).toBe('1');
  const luminance = (cssColor) => {
    const channels = cssColor.match(/\d+/g).slice(0, 3).map(Number).map((channel) => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const [light, dark] = [luminance(styles.color), luminance(styles.background)].sort((a, b) => b - a);
  expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

test('skip link moves keyboard focus to main content and high contrast keeps a solid dock', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.goto('/#/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('button', { name: 'تخطَّ إلى المحتوى' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  await page.emulateMedia({ forcedColors: 'active' });
  const dock = page.locator('.bottom-nav');
  await expect(dock).toHaveCSS('backdrop-filter', 'none');
  await expect(dock).toBeVisible();
});
