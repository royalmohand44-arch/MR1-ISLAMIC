import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockApis } from './mocks.js';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test('install flow supports Android APK direct download, PWA prompt, and iPhone Safari/IPA guide across home, settings, and /install', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mr1-settings', JSON.stringify({ onboardingDone: true }));
  });
  await mockApis(page, { offline: true });

  // Home page shows mobile install card with direct Android APK link and iOS switch
  await page.goto('/#/');
  const homeInstall = page.locator('.install-card-home');
  await expect(homeInstall).toBeVisible();
  const apkLink = homeInstall.getByRole('link', { name: 'تحميل تطبيق الأندرويد (APK)' });
  await expect(apkLink).toHaveAttribute('href', /\/releases\/download\/mobile-latest\/MR1-Islamic\.apk$/);
  await expect(apkLink).toHaveAttribute('download', 'MR1-Islamic.apk');

  // Switch to iPhone / iPad tab on home card
  await homeInstall.getByRole('tab', { name: 'آيفون وآيباد (iOS)' }).click();
  await expect(homeInstall).toContainText('إضافة إلى الصفحة الرئيسية');
  await expect(homeInstall.getByRole('link', { name: 'تحميل حزمة iOS (.ipa)' })).toHaveAttribute(
    'href',
    /\/releases\/download\/mobile-latest\/MR1-Islamic-iOS-unsigned\.ipa$/,
  );

  // Navigate to dedicated /install page via link in footer
  await page.locator('.footer').getByRole('link', { name: 'تطبيق الجوال' }).click();
  await expect(page).toHaveURL(/#\/install$/);
  await expect(page.getByRole('heading', { name: 'تثبيت MR1 Islamic' })).toBeVisible();

  // Trigger simulated beforeinstallprompt on /install
  await page.evaluate(() => {
    const evt = new Event('beforeinstallprompt');
    evt.preventDefault = () => {};
    evt.prompt = async () => { window.__mr1InstallPrompted = true; };
    evt.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(evt);
  });
  await page.getByRole('button', { name: 'تثبيت فوري كتطبيق ويب (PWA)' }).click();
  await expect.poll(() => page.evaluate(() => Boolean(window.__mr1InstallPrompted))).toBe(true);

  // Settings also surfaces the install section
  await page.goto('/#/settings');
  await expect(page.locator('#install-app .install-card')).toBeVisible();
});

for (const theme of ['dark', 'light']) {
  test(`/install page passes WCAG and fits 320px-1440px cleanly in ${theme} mode`, async ({ page }) => {
    await page.addInitScript((choice) => {
      localStorage.setItem('mr1-theme', choice);
      localStorage.setItem('mr1-settings', JSON.stringify({ onboardingDone: true }));
    }, theme);
    await mockApis(page, { offline: true });

    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/#/install');
      await expect(page.locator('.install-card')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `/install overflow at ${width}px (${theme})`).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })), `wcag ${theme} ${width}`).toEqual([]);
    }
  });
}
