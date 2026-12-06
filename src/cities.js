import { normalizeArabic } from './lib';

let cityIndexPromise;
let regionNames;
try { regionNames = new Intl.DisplayNames(['ar'], { type: 'region' }); } catch { /* show ISO codes */ }

// The compact index is fetched only when someone searches; it contains public
// city centers, not the user's GPS position. Failed loads can be retried.
export function loadCityIndex() {
  if (!cityIndexPromise) {
    cityIndexPromise = fetch(`${import.meta.env.BASE_URL}data/cities.json`)
      .then((response) => { if (!response.ok) throw new Error('City index unavailable'); return response.json(); })
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error('Invalid city index');
        return rows.map((row) => ({ row, aliases: String(row[2] || '').split('|'), search: normalizeArabic(`${row[1]}|${row[2]}`) }));
      })
      .catch((error) => { cityIndexPromise = undefined; throw error; });
  }
  return cityIndexPromise;
}

export function searchCityIndex(index, query, limit = 10) {
  const normalized = normalizeArabic(query);
  if (normalized.length < 2) return [];
  const tiers = [[], [], []];
  for (const item of index) {
    if (!item.search.includes(normalized)) continue;
    const [id, name, , countryCode, region, latitude, longitude, timeZone] = item.row;
    const names = [name, ...item.aliases].map(normalizeArabic);
    const rank = names.some((value) => value === normalized) ? 0 : names.some((value) => value.startsWith(normalized)) ? 1 : 2;
    // Preserve population ordering within each rank without constructing an
    // unbounded result list for very short queries.
    if (tiers[rank].length >= limit) continue;
    const match = item.aliases.find((alias) => alias.toLowerCase() === query.trim().toLowerCase())
      || item.aliases.find((alias) => normalizeArabic(alias) === normalized)
      || item.aliases.find((alias) => normalizeArabic(alias).includes(normalized));
    // Alternatives are not language-labelled. Prefer an exact spelling for an
    // Arabic query (دبي before دبئی), retaining the original name alongside.
    const displayName = /[\u0600-\u06ff]/.test(query) && match ? match : name;
    let country = countryCode;
    try { country = regionNames?.of(countryCode) || countryCode; } catch { /* unknown code */ }
    const city = { id: `geo-${id}`, label: `${displayName}، ${country}`, latitude, longitude, timeZone, source: 'geonames' };
    if (!validStoredCity(city, city.id)) continue;
    tiers[rank].push({ city, name, country, region });
    if (tiers[0].length >= limit) break;
  }
  return tiers.flat().slice(0, limit);
}

export function validStoredCity(city, id) {
  if (!city || city.id !== id || !/^geo-\d+$/.test(String(id)) || city.source !== 'geonames'
    || typeof city.label !== 'string' || !city.label || city.label.length > 200
    || !Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90
    || !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180 || typeof city.timeZone !== 'string') return false;
  try { new Intl.DateTimeFormat('en', { timeZone: city.timeZone }).format(); return true; } catch { return false; }
}
