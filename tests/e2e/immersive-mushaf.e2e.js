import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parseTanzilText } from '../../src/quranText.js';
import { mockApis } from './mocks.js';

const chapters = JSON.parse(readFileSync('src/content/chapters.json', 'utf8')).chapters;
const layout = JSON.parse(readFileSync('src/content/mushaf-lines.json', 'utf8'));
const quran = parseTanzilText(readFileSync('public/data/quran-uthmani.txt', 'utf8'), chapters);
const position = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mr1-last-read')));
const firstVersePage = (surah) => layout.pages.findIndex((lines) => lines.some((line) => line.some((entry) => entry[0] === 'v' && entry[1] === surah && entry[2] === 1))) + 1;
const afterLayout = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

test.beforeEach(async ({ page }) => { await mockApis(page); });

test('the dark full-screen page matches the quiet reading layout without toolbars', async ({ page }) => {
  await page.setViewportSize({ width: 431, height: 960 });
  await page.goto('/#/mushaf/33');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await afterLayout(page);
  const metrics = await page.evaluate(() => {
    const reader = document.querySelector('.immersive-reader');
    const paper = document.querySelector('.mushaf-paper');
    const header = document.querySelector('.mushaf-paper-header').getBoundingClientRect();
    const body = document.querySelector('.mushaf-page-body').getBoundingClientRect();
    const footer = document.querySelector('.mushaf-page-ornament').getBoundingClientRect();
    return {
      background: getComputedStyle(reader).backgroundColor,
      border: getComputedStyle(paper).borderTopWidth,
      animation: getComputedStyle(paper).animationName,
      transform: getComputedStyle(paper).transform,
      lines: document.querySelectorAll('.mushaf-line').length,
      header: { top: header.top, bottom: header.bottom },
      body: { top: body.top, bottom: body.bottom, width: body.width },
      footer: { top: footer.top, right: footer.right },
      scroll: document.querySelector('.mushaf-workspace').scrollHeight,
    };
  });
  expect(metrics.background).toBe('rgb(21, 21, 23)');
  expect(metrics.border).toBe('0px');
  expect(metrics.animation).toBe('none');
  expect(metrics.transform).toBe('none');
  expect(metrics.lines).toBe(15);
  expect(metrics.body.width).toBeGreaterThan(400);
  expect(metrics.body.top).toBeGreaterThanOrEqual(metrics.header.bottom);
  expect(metrics.body.bottom).toBeGreaterThan(850);
  expect(metrics.footer.top).toBeGreaterThan(860);
  expect(metrics.footer.right).toBeGreaterThan(400);
  expect(metrics.scroll).toBe(960);
  await expect(page.locator('.mushaf-paper-header')).toContainText('الجزء الثاني');
  await expect(page.locator('.mushaf-surah-label')).toHaveText('البقرة');
  await expect(page.locator('.mushaf-topbar, .mushaf-bottom, .mushaf-pagination, #page-number, .bottom-nav-wrap, .footer')).toHaveCount(0);
  await expect(page.locator('.mushaf-page-turn').first()).toHaveCSS('opacity', '0');
  await page.setViewportSize({ width: 320, height: 568 });
  await afterLayout(page);
  await expect(page.locator('.mushaf-page-ornament')).toBeInViewport();
  expect(await page.locator('.mushaf-workspace').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test('a surah card opens its beginning, while verse details and the way back remain available', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/quran');
  await page.getByLabel('بحث عن سورة', { exact: true }).fill('يس');
  await page.locator('.surah-card-link').click();
  await expect(page).toHaveURL(/#\/mushaf\/440\?surah=36$/);
  await expect(page.locator('.mushaf-paper')).toHaveCount(1);
  const heading = page.locator('#mushaf-surah-36');
  await expect(heading).toHaveClass(/mushaf-heading-selected/);
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-verse="36:1"]').first()).toBeInViewport({ ratio: 0.99 });
  await expect.poll(async () => {
    const [head, labels] = await Promise.all([heading.boundingBox(), page.locator('.mushaf-paper-header').boundingBox()]);
    return Math.round(head.y - (labels.y + labels.height));
  }).toBeLessThan(40);
  await expect.poll(() => position(page)).toEqual({ surah: 36, ayah: 1 });
  const priorLineBottom = await heading.evaluate((el) => el.closest('.mushaf-line').previousElementSibling.getBoundingClientRect().bottom);
  const labelBox = await page.locator('.mushaf-paper-header').boundingBox();
  expect(priorLineBottom).toBeLessThanOrEqual(labelBox.y + labelBox.height + 1);
  const opening = await page.locator('[data-basmala-surah="36"]').textContent();
  const rest = (await page.locator('[data-verse="36:1"]').allTextContents()).join('');
  expect(opening + rest).toBe(quran['36'][0].text);
  await page.getByRole('link', { name: 'افتح الآية ١ من سورة يس' }).click();
  await expect(page).toHaveURL(/#\/quran\/36\?ayah=1$/);
  await expect(page.locator('.ayah-card')).toHaveCount(83);
  await page.locator('.ayah-card').first().getByRole('button', { name: 'تفسير الآية ١' }).click();
  await expect(page.locator('.ayah-card').first()).toContainText('الحروف المقطَّعة');
  await page.getByRole('link', { name: 'قراءة في المصحف' }).click();
  await expect(page).toHaveURL(/#\/mushaf\/440\?surah=36&ayah=1$/);
  await page.getByRole('link', { name: 'العودة إلى فهرس السور' }).click();
  await expect(page).toHaveURL(/#\/quran$/);
  await expect(page.getByRole('navigation', { name: 'التنقل السفلي' })).toBeVisible();
});

for (const theme of ['dark', 'light']) {
  test(`all 114 surah choices open correctly in ${theme} mode, including split-page headings`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/mushaf/1');
    await expect(page.locator('.mushaf-paper')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const problems = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      let repeated = 0;
      for (const chapter of chapters) {
        const targetPage = firstVersePage(chapter.id);
        expect(targetPage).toBeGreaterThan(0);
        await page.evaluate(({ targetPage: p, id }) => { window.location.hash = `#/mushaf/${p}?surah=${id}`; }, { targetPage, id: chapter.id });
        await page.waitForFunction(({ p, id }) => document.querySelector('.mushaf-paper')?.dataset.page === String(p)
          && document.querySelector(`#mushaf-surah-${id}.mushaf-heading-selected`), { p: targetPage, id: chapter.id });
        await afterLayout(page);
        const result = await page.evaluate(({ id }) => {
          const header = document.querySelector('.mushaf-paper-header').getBoundingClientRect();
          const heading = document.querySelector(`#mushaf-surah-${id}`);
          const verse = document.querySelector(`[data-verse="${id}:1"]`);
          const h = heading?.getBoundingClientRect();
          const v = verse?.getBoundingClientRect();
          const previous = heading?.closest('.mushaf-line')?.previousElementSibling?.getBoundingClientRect();
          return { headerBottom: header.bottom, headingTop: h?.top, headingBottom: h?.bottom, previousBottom: previous?.bottom, verseTop: v?.top, verseBottom: v?.bottom, repeated: heading?.dataset.repeatedHeading === 'true' };
        }, { id: chapter.id });
        if (result.repeated) repeated += 1;
        if (result.headingTop < result.headerBottom - 1 || result.headingTop > result.headerBottom + 55
          || (result.previousBottom != null && result.previousBottom > result.headerBottom + 1)
          || result.verseTop < result.headerBottom || result.verseBottom > viewport.height || result.verseTop == null) problems.push({ viewport, chapter: chapter.id, targetPage, ...result });
      }
      expect(repeated).toBe(21);
    }
    expect(problems).toEqual([]);
    await page.goto('/#/mushaf/208?surah=10');
    await expect(page.locator('#mushaf-surah-10')).toHaveAttribute('data-repeated-heading', 'true');
    await expect(page.locator('[data-basmala-surah="10"]')).toBeInViewport();
    await expect(page.locator('[data-verse="10:1"]').first()).toBeInViewport();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '207');
    await expect(page.locator('#mushaf-surah-10')).not.toHaveAttribute('data-repeated-heading');
  });
}

test.describe('touch reading', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('horizontal swipes turn in both directions; vertical moves do not', async ({ page, context }) => {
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
    await page.goto('/#/mushaf/1');
    await expect(page.getByLabel('الصفحة السابقة')).toBeDisabled();
    await swipe(280, 460, 100, 460);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '1');
    await page.goto('/#/mushaf/604');
    await expect(page.getByLabel('الصفحة التالية')).toBeDisabled();
    await swipe(100, 460, 280, 460);
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '604');
  });

  test('a swipe can start on a verse marker without breaking an ordinary tap', async ({ page, context }) => {
    await page.goto('/#/mushaf/3');
    await expect(page.locator('.mushaf-verse-mark').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await afterLayout(page);
    const marker = page.locator('.mushaf-verse-mark').first();
    const box = await marker.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const session = await context.newCDPSession(page);
    const dx = x > 240 ? -120 : 120; // keep the simulated finger inside the screen
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i += 1) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', dx > 0 ? '4' : '2');
    await page.goto('/#/mushaf/3');
    await expect(page.locator('.mushaf-verse-mark').first()).toBeVisible();
    // Chromium's touch emulation suppresses the next synthetic click briefly
    // after a gesture; allow that native gesture interval to pass.
    await page.waitForTimeout(350);
    const href = await page.locator('.mushaf-verse-mark').first().getAttribute('href');
    await page.locator('.mushaf-verse-mark').first().tap();
    await expect(page).toHaveURL(new RegExp(`${href.replace(/[?]/g, '\\?')}$`));
  });

  test('long lines fit the screen and enlarged text reflows without changing the source', async ({ page }) => {
    await page.goto('/#/mushaf/570');
    await expect(page.locator('.mushaf-paper')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await afterLayout(page);
    await expect.poll(() => page.locator('.mushaf-paper').evaluate((el) => Number(el.style.getPropertyValue('--page-font-fit')))).toBeLessThan(1);
    expect(await page.locator('.mushaf-workspace').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect((await page.locator('[data-verse="70:40"]').allTextContents()).join('')).toBe(quran['70'][39].text);
    // Simulate unusually enlarged browser text: preserve every word by wrapping
    // and allowing vertical scrolling rather than shrinking it excessively.
    await page.locator('.mushaf-paper').evaluate((el) => el.style.setProperty('--mushaf-base-font', '36px'));
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await expect(page.locator('.mushaf-wrap-line').first()).toBeVisible();
    const metrics = await page.locator('.mushaf-workspace').evaluate((el) => ({ scroll: el.scrollHeight, height: el.clientHeight }));
    expect(metrics.scroll).toBeGreaterThan(metrics.height);
    const overflow = await page.locator('.mushaf-text-line').evaluateAll((lines) => lines.some((line) => {
      const text = line.querySelector('.mushaf-line-content');
      return text.getBoundingClientRect().left < line.getBoundingClientRect().left - 1;
    }));
    expect(overflow).toBe(false);
    await page.locator('.mushaf-workspace').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '571');
    await expect.poll(() => page.locator('.mushaf-workspace').evaluate((el) => el.scrollTop)).toBe(0);
  });
});

for (const theme of ['dark', 'light']) {
  test(`the ${theme} reader reflows at a narrow zoom-equivalent viewport without horizontal scrolling`, async ({ page }) => {
    // 160 CSS pixels is the effective width of a 320px window at 200% zoom.
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    await page.setViewportSize({ width: 160, height: 284 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/mushaf/570');
    await expect(page.locator('.mushaf-paper')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await afterLayout(page);
    await expect(page.locator('.mushaf-wrap-line').first()).toBeVisible();
    const geometry = await page.evaluate(() => {
      const workspace = document.querySelector('.mushaf-workspace');
      const bounds = workspace.getBoundingClientRect();
      const overflowing = [...document.querySelectorAll('.mushaf-word, .mushaf-verse-mark, .mushaf-paper-header > *')].some((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
      });
      const documentWidth = document.documentElement.scrollWidth;
      workspace.scrollTop = workspace.scrollHeight;
      const footer = document.querySelector('.mushaf-page-ornament').getBoundingClientRect();
      const toggle = document.querySelector('.theme-toggle-reader').getBoundingClientRect();
      const exit = document.querySelector('.mushaf-exit').getBoundingClientRect();
      const exitOverlapsHeader = [...document.querySelectorAll('.mushaf-paper-header > *')].some((el) => {
        const r = el.getBoundingClientRect();
        return exit.left < r.right && exit.right > r.left && exit.top < r.bottom && exit.bottom > r.top;
      });
      return { overflowing, documentWidth, viewportWidth: innerWidth, footerVisible: footer.bottom <= bounds.bottom + 1,
        toggleVisible: toggle.left >= bounds.left && toggle.right <= bounds.right && toggle.bottom <= bounds.bottom + 1,
        toggleWidth: toggle.width, toggleHeight: toggle.height,
        exitVisible: exit.left >= bounds.left && exit.right <= bounds.right && exit.top >= 0 && exit.width >= 44 && exit.height >= 44,
        exitOverlapsHeader };
    });
    expect(geometry.overflowing).toBe(false);
    expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewportWidth);
    expect(geometry.footerVisible).toBe(true);
    expect(geometry.toggleVisible).toBe(true);
    expect(geometry.toggleWidth).toBeGreaterThanOrEqual(44);
    expect(geometry.toggleHeight).toBeGreaterThanOrEqual(44);
    expect(geometry.exitVisible).toBe(true);
    expect(geometry.exitOverlapsHeader).toBe(false);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '571');
  });
}

test('two rare Quranic combining marks use the complete fallback without altering the text', async ({ page }) => {
  for (const [targetPage, surah, ayah, sign] of [[226, 11, 41, '\u06ea'], [236, 12, 11, '\u06eb']]) {
    await page.goto(`/#/mushaf/${targetPage}`);
    await expect(page.locator('.mushaf-paper')).toBeVisible();
    const verse = (await page.locator(`[data-verse="${surah}:${ayah}"]`).allTextContents()).join('');
    expect(verse).toBe(quran[String(surah)][ayah - 1].text);
    const fallback = page.locator('.mushaf-word-fallback');
    await expect(fallback).toHaveCount(1);
    expect(await fallback.textContent()).toContain(sign);
    await expect(fallback).toHaveCSS('font-family', /Amiri Quran Text/);
  }
  await expect(page.locator('.mushaf-text-line').first()).toHaveCSS('font-family', /QMH Madina/);
});

test('line fitting is recalculated when the Quranic font arrives after the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let allowFont;
  let fontRequested;
  const fontGate = new Promise((resolve) => { allowFont = resolve; });
  const requested = new Promise((resolve) => { fontRequested = resolve; });
  await page.route('**/fonts/qmh-madina.woff2*', async (route) => {
    fontRequested();
    await fontGate;
    await route.continue();
  });
  await page.goto('/#/mushaf/33', { waitUntil: 'domcontentloaded' });
  await page.locator('.mushaf-paper').waitFor();
  await requested;
  allowFont();
  await page.evaluate(() => document.fonts.ready);
  const firstLine = page.locator('.mushaf-text-line').first();
  await expect.poll(() => firstLine.evaluate((el) => Number(el.firstElementChild.style.getPropertyValue('--line-fit')))).toBeLessThan(0.98);
  await firstLine.evaluate((el) => el.classList.add('mushaf-wrap-line'));
  await afterLayout(page);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect.poll(() => firstLine.evaluate((el) => Number(el.firstElementChild.style.getPropertyValue('--line-fit')))).toBeLessThan(0.98);
  const edges = await firstLine.evaluate((el) => {
    const line = el.getBoundingClientRect();
    const text = el.firstElementChild.getBoundingClientRect();
    return { lineLeft: line.left, lineRight: line.right, textLeft: text.left, textRight: text.right };
  });
  expect(edges.textLeft).toBeGreaterThanOrEqual(edges.lineLeft - 1);
  expect(edges.textRight).toBeLessThanOrEqual(edges.lineRight + 1);
});

test('adaptive fitting stays stable when reduced motion affects inherited font sizes', async ({ page }) => {
  await page.setViewportSize({ width: 431, height: 960 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/mushaf/575');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await afterLayout(page);
    const fit = await page.locator('.mushaf-paper').evaluate((el) => Number(el.style.getPropertyValue('--page-font-fit')));
    expect(fit).toBeLessThan(1);
    const overflow = await page.locator('.mushaf-text-line').evaluateAll((lines) => lines.flatMap((line, index) => {
      const box = line.getBoundingClientRect();
      return [...line.querySelectorAll('.mushaf-word, .mushaf-verse-mark')].some((word) => {
        const rect = word.getBoundingClientRect();
        return rect.left < box.left - 1 || rect.right > box.right + 1;
      }) ? [index + 1] : [];
    }));
    expect(overflow).toEqual([]);
  }
});

test('a shared-page surah is repositioned after a delayed font arrives', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseFont;
  let fontRequested;
  const gate = new Promise((resolve) => { releaseFont = resolve; });
  const requested = new Promise((resolve) => { fontRequested = resolve; });
  await page.route('**/fonts/qmh-madina.woff2*', async (route) => {
    fontRequested();
    await gate;
    await route.continue();
  });
  await page.goto('/#/mushaf/440?surah=36', { waitUntil: 'domcontentloaded' });
  await page.locator('.mushaf-paper').waitFor();
  await requested;
  releaseFont();
  await page.evaluate(() => document.fonts.ready);
  const heading = page.locator('#mushaf-surah-36');
  await expect.poll(async () => {
    const [h, labels] = await Promise.all([heading.boundingBox(), page.locator('.mushaf-paper-header').boundingBox()]);
    return h.y - (labels.y + labels.height);
  }).toBeLessThan(40);
  await expect(page.locator('[data-verse="36:1"]').first()).toBeInViewport();
});

test('a selected page never pulls the reader back after a deliberate scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/mushaf/604?surah=114');
  await expect(page.locator('#mushaf-surah-114')).toBeInViewport();
  await page.evaluate(() => document.fonts.ready);
  await afterLayout(page);
  await page.locator('.mushaf-workspace').hover();
  await page.mouse.wheel(0, -1200);
  await expect.poll(() => page.locator('.mushaf-workspace').evaluate((el) => el.scrollTop)).toBe(0);
  await page.setViewportSize({ width: 320, height: 568 });
  await afterLayout(page);
  expect(await page.locator('.mushaf-workspace').evaluate((el) => el.scrollTop)).toBe(0);
});

test('a saved or selected verse stays visible below the header, including after a resize', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/mushaf/604?surah=114&ayah=6');
  const verse = page.locator('[data-verse="114:6"]').first();
  const checkVisibleBelowHeader = async () => {
    await expect(verse).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => {
      const [v, h] = await Promise.all([verse.boundingBox(), page.locator('.mushaf-paper-header').boundingBox()]);
      return v.y - (h.y + h.height);
    }).toBeGreaterThanOrEqual(0);
  };
  await checkVisibleBelowHeader();
  await expect.poll(() => position(page)).toEqual({ surah: 114, ayah: 6 });
  await page.setViewportSize({ width: 320, height: 568 });
  await checkVisibleBelowHeader();
  await page.reload();
  await checkVisibleBelowHeader();
  await page.goto('/#/');
  await page.goto('/#/mushaf');
  await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '604');
  await expect(page.locator('.mushaf-surah-label')).toHaveText('الناس');
  await checkVisibleBelowHeader();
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

test('keyboard controls appear only on focus, and required attribution remains in the legal footer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/mushaf/3');
  await expect(page.locator('.mushaf-paper')).toBeVisible();
  const next = page.getByLabel('الصفحة التالية');
  await next.focus();
  await expect(next).toHaveCSS('opacity', '1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.mushaf-paper')).toHaveAttribute('data-page', '4');
  await expect(page.locator('.mushaf-paper')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.mushaf-about, .mushaf-bottom, #page-number')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#\/quran$/);
  await expect(page.locator('.footer-legal')).toHaveCount(0);
  const notices = await page.request.get('/licenses/PROJECT-NOTICES.txt');
  const noticeText = await notices.text();
  expect(noticeText).toContain('Tanzil Project');
  expect(noticeText).toContain('AlQuran Cloud');
});

for (const theme of ['dark', 'light']) {
  test(`the reader exit control stays visible, non-overlapping and exits cleanly in ${theme} mode`, async ({ page }) => {
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await page.goto('/#/mushaf/402');
      await expect(page.locator('.mushaf-paper')).toBeVisible();
      const exit = page.getByRole('link', { name: 'خروج من المصحف إلى الرئيسية' });
      await expect(exit).toBeVisible();
      const box = await exit.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      const overlapsHeader = await page.evaluate(() => {
        const e = document.querySelector('.mushaf-exit').getBoundingClientRect();
        return [...document.querySelectorAll('.mushaf-paper-header > *')].some((el) => {
          const r = el.getBoundingClientRect();
          return e.left < r.right && e.right > r.left && e.top < r.bottom && e.bottom > r.top;
        });
      });
      expect(overlapsHeader).toBe(false);
    }
    await page.getByRole('link', { name: 'خروج من المصحف إلى الرئيسية' }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('navigation', { name: 'التنقل السفلي' })).toBeVisible();
  });
}

test('the reader exit control remains available while loading, on load errors, and on invalid pages', async ({ page }) => {
  let allowQuran;
  let requestedQuran;
  const gate = new Promise((resolve) => { allowQuran = resolve; });
  const requested = new Promise((resolve) => { requestedQuran = resolve; });
  await page.route('**/data/quran-uthmani.txt', async (route) => {
    requestedQuran();
    await gate;
    await route.fulfill({ status: 404, body: 'missing' });
  });
  await page.goto('/#/mushaf/1');
  await requested;
  await expect(page.getByRole('status').filter({ hasText: 'جارٍ تجهيز صفحة المصحف' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'خروج من المصحف إلى الرئيسية' })).toBeVisible();
  allowQuran();
  await expect(page.getByText('تعذّر تحميل المصحف')).toBeVisible();
  await expect(page.getByRole('link', { name: 'خروج من المصحف إلى الرئيسية' })).toBeVisible();
  await page.goto('/#/mushaf/0');
  await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
  await page.getByRole('link', { name: 'خروج من المصحف إلى الرئيسية' }).click();
  await expect(page).toHaveURL(/#\/$/);
});
