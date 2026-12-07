import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { chapters, mushafPages } from '../data';
import { juzForPage, mushafPageForVerse, mushafPageGroups, mushafSurahLink, splitOpeningBasmala } from '../mushaf';
import { parseTanzilText, TANZIL_TEXT_SHA256, verifyTanzilText } from '../quranText';
import { calmHearts, easeAfterHardship } from '../quotes';
import layout from '../content/mushaf-lines.json';

const text = readFileSync('public/data/quran-uthmani.txt', 'utf8');
const quran = parseTanzilText(text, chapters);

describe('the Uthmani mushaf reader', () => {
  it('uses 604 ordered verse boundaries from the local edition', () => {
    expect(mushafPages).toHaveLength(604);
    expect(mushafPages[0]).toEqual({ index: 1, sura: 1, aya: 1 });
    expect(mushafPages[1]).toEqual({ index: 2, sura: 2, aya: 1 });
    expect(mushafPages[120]).toEqual({ index: 121, sura: 5, aya: 77 });
    expect(mushafPages[603]).toEqual({ index: 604, sura: 112, aya: 1 });
    expect(new Set(mushafPages.map((entry) => `${entry.sura}:${entry.aya}`)).size).toBe(604);
    expect(mushafPages.every((entry, i) => entry.index === i + 1 && mushafPageForVerse(entry.sura, entry.aya) === entry.index)).toBe(true);
    expect(juzForPage(1)).toBe(1);
    expect(juzForPage(604)).toBe(30);
  });

  it('renders every verse exactly once, in order and with identical original text', () => {
    const all = [];
    for (let page = 1; page <= 604; page += 1) {
      for (const { chapter, verses } of mushafPageGroups(page, quran)) {
        for (const verse of verses) {
          all.push({ chapter: chapter.id, verse: verse.verse, text: verse.text });
          expect(mushafPageForVerse(chapter.id, verse.verse)).toBe(page);
        }
      }
    }
    expect(all).toEqual(chapters.flatMap((chapter) => quran[String(chapter.id)]));
    expect(all).toHaveLength(6236);
    expect(mushafPageGroups(0, quran)).toEqual([]);
    expect(mushafPageGroups(605, quran)).toEqual([]);
  });

  it('reconstructs the exact supplied text from all 604 pages and their line fragments', () => {
    expect(layout.textSha256).toBe(TANZIL_TEXT_SHA256);
    expect(layout.layout).toBe('Madina-1405H');
    expect(layout.pages).toHaveLength(604);
    const reconstructed = new Map();
    const marks = new Map();
    const headings = [];
    let basmalas = 0;
    for (const [pageIndex, lines] of layout.pages.entries()) {
      const filled = lines.filter((line) => line.length);
      expect(filled).toHaveLength(pageIndex < 2 ? 8 : 15);
      expect(layout.widths[pageIndex]).toHaveLength(filled.length);
      expect(layout.widths[pageIndex].every((width) => width > 0 && width <= 1000)).toBe(true);
      for (const line of filled) {
        for (const entry of line) {
          const [type, surah] = entry;
          if (type === 'h') { headings.push(surah); continue; }
          if (type === 'b') {
            basmalas += 1;
            const [, , end] = entry;
            const source = quran[String(surah)][0].text;
            reconstructed.set(`${surah}:1`, source.slice(0, end));
            continue;
          }
          expect(type).toBe('v');
          const [, , ayah, start, end, marker] = entry;
          const source = quran[String(surah)][ayah - 1].text;
          const key = `${surah}:${ayah}`;
          const existing = reconstructed.get(key) || '';
          expect(start).toBe(existing.length);
          expect(end).toBeGreaterThanOrEqual(start);
          expect(end).toBeLessThanOrEqual(source.length);
          expect(mushafPageForVerse(surah, ayah)).toBe(pageIndex + 1);
          reconstructed.set(key, existing + source.slice(start, end));
          if (marker) marks.set(key, (marks.get(key) || 0) + 1);
        }
      }
    }
    expect(headings).toEqual(chapters.map((chapter) => chapter.id));
    expect(basmalas).toBe(112);
    expect(reconstructed.size).toBe(6236);
    expect(marks.size).toBe(6236);
    for (const chapter of chapters) for (const verse of quran[String(chapter.id)]) {
      const key = `${chapter.id}:${verse.verse}`;
      expect(reconstructed.get(key), key).toBe(verse.text);
      expect(marks.get(key), key).toBe(1);
    }
    // Some headings close a preceding page; the selected surah still opens
    // the page containing its first verse, not a different verse or page.
    expect(layout.pages[206].at(-1)).toEqual([['h', 10]]);
    expect(mushafPageForVerse(10, 1)).toBe(208);
  });

  it('links every surah to its first verse, even when the printed heading is on the preceding page', () => {
    let precedingHeadings = 0;
    for (const chapter of chapters) {
      const page = mushafPageForVerse(chapter.id, 1);
      expect(mushafSurahLink(chapter.id)).toBe(`/mushaf/${page}?surah=${chapter.id}`);
      const hasHeading = (index) => layout.pages[index]?.some((line) => line[0]?.[0] === 'h' && line[0][1] === chapter.id);
      if (!hasHeading(page - 1)) {
        precedingHeadings += 1;
        expect(hasHeading(page - 2), `surah ${chapter.id}`).toBe(true);
      }
      expect(layout.pages[page - 1].some((line) => line.some((entry) => entry[0] === 'v' && entry[1] === chapter.id && entry[2] === 1))).toBe(true);
    }
    expect(precedingHeadings).toBe(21);
  });

  it('preserves the supplied Tanzil source, detects corruption and rejects incomplete records', async () => {
    expect(text).toContain('Tanzil Quran Text (Uthmani, Version 1.1)');
    expect(text).toContain('Copyright (C) 2007-2026 Tanzil Project');
    expect(quran['1'][0].text).toBe('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ');
    expect(quran['2'][1].text).toContain(' ۛ ');
    await expect(verifyTanzilText(text)).resolves.toBeUndefined();
    if (globalThis.crypto?.subtle) await expect(verifyTanzilText(text.replace('1|1|', '1|1|x'))).rejects.toThrow('integrity');
    expect(() => parseTanzilText(text.replace(/^1\|2\|.*\n/mu, ''), chapters)).toThrow();
    expect(() => parseTanzilText(text.replace(/^1\|2\|/mu, '1|3|'), chapters)).toThrow();
  });

  it('keeps featured quotations consistent with the bundled Uthmani text', () => {
    expect(quran['13'][27].text.endsWith(calmHearts)).toBe(true);
    expect(easeAfterHardship).toBe(quran['94'][4].text);
  });

  it('separates opening basmala visually without changing a single character', () => {
    for (const chapter of chapters) {
      const verse = quran[String(chapter.id)][0];
      const parts = splitOpeningBasmala(chapter.id, verse);
      if (chapter.id === 1 || chapter.id === 9) expect(parts).toBeNull();
      else {
        expect(parts).not.toBeNull();
        expect(parts.basmala + parts.remainder).toBe(verse.text);
      }
    }
  });
});
