import { chapters, juzs, mushafPages } from './data';

// Page starts use the Tanzil 604-page index. This is one edition's verse-level
// pagination; reflowing text is intentionally not an exact printed line layout.
const compare = (a, b) => a.sura - b.sura || a.aya - b.aya;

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

export function juzForPage(page) {
  const start = mushafPages[Number(page) - 1];
  if (!start) return 1;
  const current = [...juzs].reverse().find((juz) => compare(juz, start) <= 0);
  return current?.index || 1;
}

// Preserve every code point: some surahs have a different vocalization in the
// source basmala. Return exact fragments solely to render them on separate lines.
export function splitOpeningBasmala(surah, verse) {
  if (Number(surah) === 1 || Number(surah) === 9 || verse?.verse !== 1) return null;
  const match = verse.text.match(/^(?:بِسْمِ|بِّسْمِ) ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ(?= )/u);
  return match ? { basmala: match[0], remainder: verse.text.slice(match[0].length) } : null;
}
