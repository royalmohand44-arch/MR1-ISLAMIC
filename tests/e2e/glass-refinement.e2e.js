import { test, expect } from '@playwright/test';
import { mockApis } from './mocks.js';

for (const theme of ['dark', 'light']) {
  test(`the ${theme} frosted dock slides its highlight, stays aligned, and respects reduced motion`, async ({ page }) => {
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    await mockApis(page, { offline: true });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');
    const dock = page.getByRole('navigation', { name: 'التنقل السفلي' });
    const indicator = dock.locator('.bottom-nav-indicator');
    const glass = await dock.evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, blur: style.backdropFilter, radius: style.borderRadius, sheen: getComputedStyle(element, '::before').animationName };
    });
    expect(glass.background).toBe(theme === 'dark' ? 'rgba(37, 36, 38, 0.88)' : 'rgba(17, 42, 57, 0.72)');
    expect(glass.blur).toContain('blur(');
    expect(glass.radius).toBe('999px');
    expect(glass.sheen).toBe('dock-sheen');
    await indicator.evaluate((element) => {
      element.dataset.transitions = '0';
      element.addEventListener('transitionrun', (event) => {
        if (event.propertyName === 'transform') element.dataset.transitions = String(Number(element.dataset.transitions) + 1);
      });
    });
    await dock.getByRole('link', { name: 'الصلاة', exact: true }).click();
    await expect(page).toHaveURL(/#\/prayer$/);
    await expect.poll(() => indicator.getAttribute('data-transitions')).not.toBe('0');
    const alignment = async () => {
      const active = await dock.locator('.bottom-link.active').boundingBox();
      const highlight = await indicator.boundingBox();
      return Math.abs(active.x - highlight.x) + Math.abs(active.width - highlight.width);
    };
    await expect.poll(alignment).toBeLessThan(1);
    await dock.getByRole('button', { name: 'المزيد' }).click();
    await expect.poll(alignment).toBeLessThan(1);
    await expect(page.locator('.bottom-more')).toBeVisible();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await dock.evaluate((element) => getComputedStyle(element, '::before').animationName)).toBe('none');
    expect(await dock.locator('.bottom-link.active svg').evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
    expect(parseFloat(await indicator.evaluate((element) => getComputedStyle(element).transitionDuration))).toBeLessThan(0.02);
  });

  test(`the ${theme} dock uses a solid fallback for less transparency and higher contrast`, async ({ page }) => {
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    await mockApis(page, { offline: true });
    await page.goto('/#/');
    const dock = page.getByRole('navigation', { name: 'التنقل السفلي' });
    const cdp = await page.context().newCDPSession(page);
    for (const [name, value] of [['prefers-reduced-transparency', 'reduce'], ['prefers-contrast', 'more']]) {
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
      expect(await page.evaluate(([feature, setting]) => matchMedia(`(${feature}: ${setting})`).matches, [name, value])).toBe(true);
      await expect(dock).toHaveCSS('backdrop-filter', 'none');
      await expect(dock).toHaveCSS('background-color', theme === 'dark' ? 'rgb(41, 40, 43)' : 'rgb(24, 52, 72)');
    }
    await cdp.detach();
  });
}

test('rounded surfaces and larger Cairo headings remain legible at narrow and wide sizes', async ({ page }) => {
  await mockApis(page, { offline: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [route, surface, heading, minFont] of [
      ['/', '.hero-banner', '.hero-content h2', 40],
      ['/quran', '.surah-card', '.page-heading h1', width < 356 ? 27 : 30],
      ['/adhkar/1', '.dhikr-card', '.dhikr-detail-hero h1', 24],
      ['/calendar', '.calendar-day', '.page-heading h1', width < 356 ? 27 : 30],
      ['/prayer', '.location-settings', '.page-heading h1', width < 356 ? 27 : 30],
    ]) {
      await page.goto(`/#${route}`);
      const card = page.locator(surface).first();
      const title = page.locator(heading).first();
      await expect(card).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const cardRadius = await card.evaluate((element) => parseFloat(getComputedStyle(element).borderTopLeftRadius));
      expect(cardRadius, `${surface} at ${width}px`).toBeGreaterThanOrEqual(12);
      const titleStyle = await title.evaluate((element) => {
        const style = getComputedStyle(element);
        return { family: style.fontFamily, size: parseFloat(style.fontSize), scroll: element.scrollWidth, width: element.clientWidth };
      });
      expect(titleStyle.family).toContain('Cairo');
      expect(titleStyle.size, `${heading} at ${width}px`).toBeGreaterThanOrEqual(minFont);
      expect(titleStyle.scroll, `${heading} at ${width}px`).toBeLessThanOrEqual(titleStyle.width + 1);
      const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
      expect(dimensions.scroll, `${route} at ${width}px`).toBeLessThanOrEqual(dimensions.width);
      const active = await page.locator('.bottom-link.active').boundingBox();
      const highlight = await page.locator('.bottom-nav-indicator').boundingBox();
      expect(Math.abs(active.x - highlight.x), `${route} dock at ${width}px`).toBeLessThan(1);
    }
  }
});
