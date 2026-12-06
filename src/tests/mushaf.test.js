import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { chapters, mushafPages } from '../data';
import { juzForPage, mushafPageForVerse, mushafPageGroups, splitOpeningBasmala } from '../mushaf';
import { calmHearts, easeAfterHardship } from '../quotes';

const quran = JSON.parse(readFileSync('public/data/quran-uthmani.json', 'utf8'));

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
    const original = chapters.flatMap((chapter) => quran[String(chapter.id)]);
    expect(all).toEqual(original);
    expect(all).toHaveLength(6236);
    expect(mushafPageGroups(0, quran)).toEqual([]);
    expect(mushafPageGroups(605, quran)).toEqual([]);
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
