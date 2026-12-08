import chapterData from './content/chapters.json';
import { chapters, juzs, mushafPages } from './data';

// Page starts use the existing 604-page index. The reader separately maps
// Madina-1405H line boundaries; fonts and responsive wrapping can differ.
const compare = (a, b) => a.sura - b.sura || a.aya - b.aya;
const hizbQuarters = chapterData.indexes?.hizbs || [];

export function mushafPageForVerse(surah, ayah) {
  const number = Number(surah);
  const verse = Number(ayah);
  const chapter = chapters.find((item) => item.id === number);
  if (!Number.isInteger(verse) || !chapter || verse < 1 || verse > chapter.total_verses) return 1;
  const reference = { sura: number, aya: verse };
  for (let i = mushafPages.length - 1; i >= 0; i -= 1) {
    if (compare(reference, mushafPages[i]) >= 0) return mushafPages[i].index;
  }
  return 1;
}

export function mushafPageGroups(page, quran) {
  const index = Number(page) - 1;
  if (!Number.isInteger(index) || index < 0 || index >= mushafPages.length || !quran) return [];
  const start = mushafPages[index];
  const end = mushafPages[index + 1];
  const groups = [];
  for (let sura = start.sura; sura <= (end?.sura || 114); sura += 1) {
    const chapter = chapters.find((item) => item.id === sura);
    const verses = (quran[String(sura)] || []).filter((verse) => {
      const reference = { sura, aya: verse.verse };
      return compare(reference, start) >= 0 && (!end || compare(reference, end) < 0);
    });
    if (verses.length) groups.push({ chapter, verses });
  }
  return groups;
}

export function versesOnMushafPage(page, quran) {
  return mushafPageGroups(page, quran).flatMap((group) =>
    group.verses.map((verse) => ({ surah: group.chapter.id, ayah: verse.verse })),
  );
}

export function juzForPage(page) {
  const start = mushafPages[Number(page) - 1];
  if (!start) return 1;
  const current = [...juzs].reverse().find((juz) => compare(juz, start) <= 0);
  return current?.index || 1;
}

export function hizbInfoForPage(page) {
  const start = mushafPages[Number(page) - 1];
  if (!start || !hizbQuarters.length) return { rub: 1, hizb: 1, quarterInHizb: 1 };
  let active = hizbQuarters[0];
  for (let i = hizbQuarters.length - 1; i >= 0; i -= 1) {
    if (compare(hizbQuarters[i], start) <= 0) {
      active = hizbQuarters[i];
      break;
    }
  }
  const rub = active.index;
  const hizb = Math.floor((rub - 1) / 4) + 1;
  const quarterInHizb = ((rub - 1) % 4) + 1;
  return { rub, hizb, quarterInHizb };
}

export function getJuzIndexRows() {
  return juzs.map((entry) => {
    const chapter = chapters.find((c) => c.id === entry.sura);
    return {
      index: entry.index,
      sura: entry.sura,
      aya: entry.aya,
      page: mushafPageForVerse(entry.sura, entry.aya),
      surahName: chapter?.name || '',
    };
  });
}

export function getHizbIndexRows() {
  const rows = [];
  for (let hizb = 1; hizb <= 60; hizb += 1) {
    const entry = hizbQuarters[(hizb - 1) * 4];
    if (!entry) continue;
    const chapter = chapters.find((c) => c.id === entry.sura);
    rows.push({
      index: hizb,
      juz: Math.ceil(hizb / 2),
      sura: entry.sura,
      aya: entry.aya,
      page: mushafPageForVerse(entry.sura, entry.aya),
      surahName: chapter?.name || '',
    });
  }
  return rows;
}

export function getRubIndexRows() {
  return hizbQuarters.map((entry) => {
    const chapter = chapters.find((c) => c.id === entry.sura);
    const hizb = Math.floor((entry.index - 1) / 4) + 1;
    const quarterInHizb = ((entry.index - 1) % 4) + 1;
    return {
      index: entry.index,
      hizb,
      quarterInHizb,
      sura: entry.sura,
      aya: entry.aya,
      page: mushafPageForVerse(entry.sura, entry.aya),
      surahName: chapter?.name || '',
    };
  });
}

export { splitOpeningBasmala } from './quranText';

export const mushafSurahLink = (surah) => `/mushaf/${mushafPageForVerse(surah, 1)}?surah=${Number(surah)}`;
