import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parseTanzilText } from '../../src/quranText.js';
import { mockApis } from './mocks.js';

// Check the actual rendered fragments too: line wrapping and interactive verse
// markers must not lose, duplicate or alter any part of the supplied text.
for (const theme of ['dark', 'light']) {
  test(`all 604 rendered pages preserve every verse and fit on a phone in ${theme} mode`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript((choice) => localStorage.setItem('mr1-theme', choice), theme);
    const chapters = JSON.parse(readFileSync('src/content/chapters.json', 'utf8')).chapters;
    const source = parseTanzilText(readFileSync('public/data/quran-uthmani.txt', 'utf8'), chapters);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApis(page, { offline: true });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#/mushaf/1');
    await expect(page.locator('.mushaf-paper')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const fragments = {};
    const markers = {};
    const overflow = [];
    const overlap = [];
    const scrolling = [];
    let headings = 0;
    let basmalas = 0;
    for (let number = 1; number <= 604; number += 1) {
      if (number > 1) await page.evaluate((n) => { window.location.hash = `#/mushaf/${n}`; }, number);
      await page.waitForFunction((n) => document.querySelector('.mushaf-paper')?.dataset.page === String(n), number);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const data = await page.evaluate(() => {
        const lines = [...document.querySelectorAll('.mushaf-line')];
        return {
          headings: document.querySelectorAll('.mushaf-surah-heading').length,
          basmalas: document.querySelectorAll('[data-basmala-surah]').length,
          fragments: [...document.querySelectorAll('[data-verse], [data-basmala-surah]')].map((element) => [
            element.dataset.verse || `${element.dataset.basmalaSurah}:1`, element.textContent,
          ]),
          markers: [...document.querySelectorAll('.mushaf-verse-mark')].map((element) => element.getAttribute('href')),
          needsScroll: document.querySelector('.mushaf-workspace').scrollHeight > document.querySelector('.mushaf-workspace').clientHeight + 1,
          lines: lines.map((line) => {
            const rect = line.getBoundingClientRect();
            const bad = [...line.querySelectorAll('.mushaf-word, .mushaf-verse-mark')].some((word) => {
              const box = word.getBoundingClientRect();
              return box.left < rect.left - 1 || box.right > rect.right + 1;
            });
            return { top: rect.top, bottom: rect.bottom, bad };
          }),
        };
      });
      headings += data.headings;
      basmalas += data.basmalas;
      if (data.needsScroll) scrolling.push(number);
      for (const [key, text] of data.fragments) fragments[key] = (fragments[key] || '') + text;
      for (const href of data.markers) {
        const match = href.match(/quran\/(\d+)\?ayah=(\d+)/);
        if (!match) { errors.push(`Unexpected verse link: ${href}`); continue; }
        const key = `${match[1]}:${match[2]}`;
        markers[key] = (markers[key] || 0) + 1;
      }
      data.lines.forEach((line, index) => {
        if (line.bad) overflow.push(`${number}:${index + 1}`);
        if (index && data.lines[index - 1].bottom > line.top + 1) overlap.push(`${number}:${index + 1}`);
      });
    }
    const mismatches = [];
    for (const chapter of chapters) for (const verse of source[String(chapter.id)]) {
      const key = `${chapter.id}:${verse.verse}`;
      if (fragments[key] !== verse.text || markers[key] !== 1) mismatches.push(key);
    }
    expect(Object.keys(fragments)).toHaveLength(6236);
    expect(Object.keys(markers)).toHaveLength(6236);
    expect(headings).toBe(114);
    expect(basmalas).toBe(112);
    expect(mismatches).toEqual([]);
    expect(overflow).toEqual([]);
    expect(overlap).toEqual([]);
    expect(scrolling).toEqual([]);
    expect(errors).toEqual([]);
  });
}
