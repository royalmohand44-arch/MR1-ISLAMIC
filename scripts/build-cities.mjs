// Convert a pinned GeoNames cities15000 dump into a compact, search-only index.
// Input: the unmodified tab-separated dump, supplied as the first argument.
// See public/licenses/GEONAMES-SOURCE.txt for provenance, modifications and licence.
import { readFileSync, writeFileSync } from 'node:fs';

const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/build-cities.mjs path/to/cities15000.txt');
const arabic = /[\u0600-\u06ff]/;
const latin = /^[\p{Script=Latin}\p{M}\s.'’`-]+$/u;
const records = [];
for (const line of readFileSync(input, 'utf8').split('\n')) {
  const columns = line.split('\t');
  if (columns.length < 19 || columns[6] !== 'P' || !columns[17]) continue;
  const [id, name, ascii, alternate, lat, lon, , , country, , region, , , , population, , , zone] = columns;
  const aliases = [...new Set([ascii, ...alternate.split(',')])]
    .filter((value) => value && value !== name && value.length <= 80 && (arabic.test(value) || latin.test(value)))
    // Keep all Arabic-script names and a bounded number of Latin aliases.
    .filter((value, _, all) => arabic.test(value) || all.filter((earlier) => !arabic.test(earlier)).indexOf(value) < 18);
  const latitude = Number(lat); const longitude = Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !country) continue;
  records.push([Number(id), name, aliases.join('|'), country, region, latitude, longitude, zone, Number(population) || 0]);
}
records.sort((a, b) => b[8] - a[8] || a[0] - b[0]);
writeFileSync('public/data/cities.json', JSON.stringify(records));
console.log(`Wrote ${records.length} cities`);
