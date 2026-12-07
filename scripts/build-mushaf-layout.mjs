// Build numeric line boundaries for the supplied verbatim Tanzil text.
// Input layout: quran-madina-html 2.2.2, Madina-1405H shards by Tarek Eldeeb,
// Waqf General Public License 2.0: https://github.com/tarekeldeeb/quran-madina-html
// The derived layout is also under Waqf 2.0; see public/licenses/MUSHAF-LAYOUT-SOURCE.txt.
// Run: node scripts/build-mushaf-layout.mjs <unpacked-package>/assets/db/v2/Madina-1405H
// Only positions and references are output, never transformed Quran text.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTanzilText, splitOpeningBasmala, TANZIL_TEXT_SHA256 } from '../src/quranText.js';

const directory = process.argv[2];
if (!directory) throw new Error('Pass the extracted Madina-1405H shard directory');
const data = JSON.parse(readFileSync('src/content/chapters.json', 'utf8'));
const sourceBytes = readFileSync('public/data/quran-uthmani.txt');
if (createHash('sha256').update(sourceBytes).digest('hex') !== TANZIL_TEXT_SHA256) throw new Error('Unexpected Tanzil source');
const quran = parseTanzilText(sourceBytes.toString('utf8'), data.chapters);
const filenames = ['manifest.json', ...Array.from({ length: 30 }, (_, i) => `juz-${String(i + 1).padStart(2, '0')}.json`)];
const checksum = createHash('sha256');
const files = filenames.map((name) => {
  const bytes = readFileSync(join(directory, name));
  checksum.update(`${name}\n`).update(bytes);
  return JSON.parse(bytes.toString('utf8'));
});
if (checksum.digest('hex') !== '28242141b6294806be577a0a5ad88338ea362b43f28846486bb3f7dd946cf32e') {
  throw new Error('Unexpected upstream layout shards');
}
const [manifest, ...shards] = files;
if (manifest.layout !== '1405H' || manifest.n_pages !== 604) throw new Error('Wrong mushaf layout');
const pages = Array.from({ length: 604 }, () => Array.from({ length: 15 }, () => []));
const widths = Array.from({ length: 604 }, () => null);
const seen = new Set();
let headings = 0;
let basmalas = 0;

// Normalization is exclusively for comparing two independently encoded sources.
// It never changes, stores, or outputs the supplied Quranic text.
function comparisonKey(word) {
  return word.normalize('NFKD').replace(/[^\p{L}]/gu, '').replace(/[ـۥۦۧۨ]/gu, '')
    .replace(/[ٱإأآ]/gu, 'ا').replace(/ى/gu, 'ي').replace(/ئ/gu, 'ي').replace(/ؤ/gu, 'و');
}
function words(text) {
  return Array.from(text.matchAll(/\S+/gu), (match) => ({ value: match[0], index: match.index }))
    .filter((word) => comparisonKey(word.value));
}
function add(page, line, entry) {
  if (!pages[page - 1]?.[line - 1]) throw new Error(`Bad page or line ${page}:${line}`);
  pages[page - 1][line - 1].push(entry);
}
function indexedPage(surah, ayah) {
  for (let i = data.indexes.pages.length - 1; i >= 0; i -= 1) {
    const boundary = data.indexes.pages[i];
    if (surah > boundary.sura || (surah === boundary.sura && ayah >= boundary.aya)) return boundary.index;
  }
  throw new Error(`No page for ${surah}:${ayah}`);
}

for (const shard of shards) {
  for (const [number, lines] of Object.entries(shard.L)) {
    const relative = lines.map((line) => Math.round(line.w / manifest.line_width * 1000));
    if (widths[Number(number) - 1] && JSON.stringify(widths[Number(number) - 1]) !== JSON.stringify(relative)) throw new Error(`Conflicting line widths on page ${number}`);
    widths[Number(number) - 1] = relative;
  }
  for (const [zeroSurah, item, page, parts] of shard.d) {
    const surah = zeroSurah + 1;
    const first = quran[String(surah)]?.[0];
    if (!first) throw new Error(`Unknown surah ${surah}`);
    // The first surah has a blank placeholder at item 0 and its title at item 1.
    const isHeading = surah === 1 ? item === 1 : item === 0;
    if (isHeading) {
      if (parts.length !== 1) throw new Error(`Bad heading ${surah}`);
      add(page, parts[0].l, ['h', surah]);
      headings += 1;
      continue;
    }
    if (item < 2) {
      if (surah !== 1 && surah !== 9 && item === 1) {
        const opening = splitOpeningBasmala(surah, first);
        if (!opening || parts.length !== 1 || words(opening.basmala).map((w) => comparisonKey(w.value)).join('|') !== words(parts[0].t).map((w) => comparisonKey(w.value)).join('|')) {
          throw new Error(`Basmala mismatch in surah ${surah}`);
        }
        add(page, parts[0].l, ['b', surah, opening.basmala.length]);
        basmalas += 1;
      }
      continue;
    }
    const ayah = item - 1;
    const verse = quran[String(surah)]?.[ayah - 1];
    const key = `${surah}:${ayah}`;
    if (!verse || seen.has(key) || page !== indexedPage(surah, ayah)) throw new Error(`Verse/page mismatch ${key}`);
    seen.add(key);
    const start = (ayah === 1 && surah !== 1 && surah !== 9) ? splitOpeningBasmala(surah, verse)?.basmala.length : 0;
    if (start === undefined) throw new Error(`Missing basmala ${key}`);
    const sourceWords = words(verse.text.slice(start)).map((word) => ({ ...word, index: word.index + start }));
    const layoutWords = parts.flatMap((part) => words(part.t));
    if (sourceWords.length !== layoutWords.length || sourceWords.some((word, i) => comparisonKey(word.value) !== comparisonKey(layoutWords[i].value))) {
      throw new Error(`Word alignment mismatch ${key}`);
    }
    let wordIndex = 0;
    let offset = start;
    let markerCount = 0;
    for (const part of parts) {
      wordIndex += words(part.t).length;
      const end = wordIndex === sourceWords.length ? verse.text.length : sourceWords[wordIndex].index;
      const marker = /۝[٠-٩0-9]+/u.test(part.t) ? 1 : 0;
      markerCount += marker;
      add(page, part.l, ['v', surah, ayah, offset, end, marker]);
      offset = end;
    }
    if (offset !== verse.text.length || markerCount !== 1) throw new Error(`Incomplete verse ${key}`);
  }
}
if (seen.size !== 6236 || headings !== 114 || basmalas !== 112 || pages.some((lines, i) => lines.filter((line) => line.length).length !== (i < 2 ? 8 : 15) || !widths[i] || widths[i].length !== (i < 2 ? 8 : 15) || widths[i].some((width) => width < 1 || width > 1000))) {
  throw new Error(`Unexpected layout coverage: ${seen.size} verses, ${headings} titles, ${basmalas} basmalas`);
}
const output = {
  notice: 'Line and word boundaries derived from quran-madina-html 2.2.2 by Tarek Eldeeb (Waqf General Public License 2.0); see public/licenses/MUSHAF-LAYOUT-SOURCE.txt. This file contains positions only, not Quran text.',
  textSha256: TANZIL_TEXT_SHA256,
  layout: 'Madina-1405H',
  widths,
  pages,
};
writeFileSync('src/content/mushaf-lines.json', `${JSON.stringify(output)}\n`);
console.log(`Validated ${seen.size} verses, ${headings} headings, and ${basmalas} basmalas across ${pages.length} pages.`);
