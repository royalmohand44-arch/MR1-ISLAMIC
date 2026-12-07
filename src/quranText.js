// Tanzil Uthmani 1.1, supplied as a verbatim text file including its notice.
// This parser only separates records; it never normalizes, trims, or edits the
// Quranic text. Reject incomplete or out-of-order data rather than displaying
// an incomplete mushaf.
export function parseTanzilText(source, chapters) {
  const quran = {};
  let chapterIndex = 0;
  let nextVerse = 1;
  let total = 0;
  for (const line of source.split(/\r?\n/u)) {
    if (!line || line.startsWith('#')) continue;
    const match = /^(\d+)\|(\d+)\|([^\r\n]+)$/u.exec(line);
    if (!match) throw new Error('Invalid Quran record');
    const chapter = chapters[chapterIndex];
    const surah = Number(match[1]);
    const verse = Number(match[2]);
    if (!chapter || chapter.id !== surah || verse !== nextVerse || match[3].includes('|')) {
      throw new Error('Incomplete or out-of-order Quran text');
    }
    (quran[String(surah)] ||= []).push({ chapter: surah, verse, text: match[3] });
    total += 1;
    if (verse === chapter.total_verses) { chapterIndex += 1; nextVerse = 1; }
    else nextVerse += 1;
  }
  if (chapterIndex !== chapters.length || total !== 6236) throw new Error('Incomplete Quran text');
  return quran;
}

export const TANZIL_TEXT_SHA256 = 'aa0bf9278a177a12e6d9bef621ce37a1d24fa35168b5ae9c13ebcbe01e3686cf';

// Validate the exact bytes when SubtleCrypto is available. Some non-secure
// contexts do not expose it; the strict parser still rejects missing records.
export async function verifyTanzilText(source) {
  if (!globalThis.crypto?.subtle || typeof TextEncoder === 'undefined') return;
  const bytes = new TextEncoder().encode(source);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== TANZIL_TEXT_SHA256) throw new Error('Quran text integrity check failed');
}

// The basmala is split for presentation only; concatenating the two fragments
// restores every original code point, including the separating space.
export function splitOpeningBasmala(surah, verse) {
  if (Number(surah) === 1 || Number(surah) === 9 || verse?.verse !== 1) return null;
  const match = verse.text.match(/^(?:بِسْمِ|بِّسْمِ) ٱللَّهِ ٱلرَّحْمَـ?ٰنِ ٱلرَّحِيمِ(?= )/u);
  return match ? { basmala: match[0], remainder: verse.text.slice(match[0].length) } : null;
}
