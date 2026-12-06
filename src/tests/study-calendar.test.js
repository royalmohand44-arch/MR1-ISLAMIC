import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calendarOccasions, civilNoon, fallbackMonth, parseApiMonth, shiftMonth } from '../calendar';
import { searchCityIndex, validStoredCity } from '../cities';
import { CITIES, cleanTime, normalizeArabic, zonedParts } from '../lib';
import { createPracticeSession, globalAyahNumber, nextPracticeStep, practiceAudioUrl } from '../practice';

const settings = { surah: 1, from: 2, to: 3, reciterId: 'ar.husary', repeats: 2, cycles: 2 };

describe('verse-by-verse memorization', () => {
  it('maps the first, chapter boundary and last ayahs to the provider global numbers', () => {
    expect(globalAyahNumber(1, 1)).toBe(1);
    expect(globalAyahNumber(2, 1)).toBe(8);
    expect(globalAyahNumber(114, 6)).toBe(6236);
    expect(globalAyahNumber(114, 7)).toBeNull();
    expect(globalAyahNumber(2, 0)).toBeNull();
    expect(practiceAudioUrl('ar.aymanswoaid', 114, 6)).toBe('https://cdn.islamic.network/quran/audio/64/ar.aymanswoaid/6236.mp3');
    expect(practiceAudioUrl('invalid', 1, 1)).toBeNull();
  });
  it('validates ranges and repeats each verse, then the whole segment, with no extra clip', () => {
    expect(createPracticeSession(null)).toBeNull();
    for (const overrides of [{ from: 0 }, { from: 4, to: 3 }, { to: 8 }, { repeats: 0 }, { cycles: 11 }, { surah: 115 }, { reciterId: 'bad' }]) {
      expect(createPracticeSession({ ...settings, ...overrides })).toBeNull();
    }
    let session = createPracticeSession(settings);
    const clips = [];
    while (session.status === 'active') {
      clips.push([session.ayah, session.iteration, session.cycle]);
      session = nextPracticeStep(session);
    }
    expect(clips).toEqual([[2,1,1],[2,2,1],[3,1,1],[3,2,1],[2,1,2],[2,2,2],[3,1,2],[3,2,2]]);
    expect(session.status).toBe('completed');
    expect(nextPracticeStep(session)).toBeNull();
  });
});

describe('monthly calendar', () => {
  const location = CITIES[0];
  it('uses the selected city civil date at noon across year and daylight-saving boundaries', () => {
    for (const [year, month, day, zone] of [[2026, 3, 8, 'America/New_York'], [2026, 12, 31, 'Pacific/Kiritimati'], [2026, 1, 1, 'Pacific/Honolulu'], [2026, 4, 24, 'Africa/Cairo']]) {
      const actual = zonedParts(civilNoon(year, month, day, zone), zone);
      expect([actual.year, actual.month, actual.day, actual.hour]).toEqual([year, month, day, 12]);
    }
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
  it('builds leap months and realistic local fallback times with absent polar times represented safely', () => {
    expect(fallbackMonth(2028, 2, location, 5)).toHaveLength(29);
    const december = fallbackMonth(2026, 12, location, 5);
    expect(december).toHaveLength(31);
    const dec5 = december[4];
    // AlAdhan's published Egyptian-method result for Benha on this date is 05:05 / 11:46 / 16:54.
    const minutes = (time) => { const [hours, mins] = cleanTime(time).split(':').map(Number); return hours * 60 + mins; };
    for (const [name, expected] of [['Fajr', '05:05'], ['Dhuhr', '11:46'], ['Maghrib', '16:54']]) {
      expect(Math.abs(minutes(dec5.timings[name]) - minutes(expected))).toBeLessThanOrEqual(2);
    }
    const polar = fallbackMonth(2026, 6, { latitude: 78.22, longitude: 15.65, timeZone: 'Arctic/Longyearbyen' }, 3);
    expect(polar).toHaveLength(30);
    expect(polar[0].timings).toBeDefined();
  });
  it('rejects wrong months, duplicate dates, time zones, methods, and incomplete timings', () => {
    const timings = { Fajr: '05:05 (EET)', Sunrise: '06:37 (EET)', Dhuhr: '11:46 (EET)', Asr: '14:36 (EET)', Maghrib: '16:54 (EET)', Isha: '18:17 (EET)' };
    const body = { code: 200, data: Array.from({ length: 28 }, (_, index) => ({ timings: { ...timings },
      date: { gregorian: { date: `${String(index + 1).padStart(2, '0')}-02-2026` }, hijri: { day: String(index + 1), month: { number: 9, ar: 'رمضان' }, year: '1447' } },
      meta: { timezone: 'Africa/Cairo', method: { id: 5 } },
    })) };
    expect(parseApiMonth(body, 2026, 2, location, 5)).toHaveLength(28);
    expect(calendarOccasions(parseApiMonth(body, 2026, 2, location, 5))[0].name).toBe('بداية رمضان');
    for (const mutate of [
      (copy) => { copy.data[1].date.gregorian.date = copy.data[0].date.gregorian.date; },
      (copy) => { copy.data[1].date.gregorian.date = '02-03-2026'; },
      (copy) => { copy.data[1].meta.timezone = 'Europe/London'; },
      (copy) => { copy.data[1].meta.method.id = 3; },
      (copy) => { copy.data[1].timings.Fajr = ''; },
      (copy) => { copy.data[1].date.hijri.month.number = 13; },
      (copy) => { copy.data.pop(); },
    ]) {
      const copy = structuredClone(body); mutate(copy);
      expect(parseApiMonth(copy, 2026, 2, location, 5)).toBeNull();
    }
  });
});

describe('local GeoNames city index', () => {
  const rows = JSON.parse(readFileSync(new URL('../../public/data/cities.json', import.meta.url), 'utf8'));
  const index = rows.map((row) => ({ row, aliases: String(row[2] || '').split('|'), search: normalizeArabic(`${row[1]}|${row[2]}`) }));
  it('has a real, population-ordered dataset and finds Arabic and Latin spellings', () => {
    expect(rows).toHaveLength(30072);
    expect(rows[0][8]).toBeGreaterThan(rows.at(-1)[8]);
    expect(searchCityIndex(index, 'بَنْهَا')[0].city).toMatchObject({ label: 'بنها، مصر', latitude: 30.45977, timeZone: 'Africa/Cairo' });
    expect(searchCityIndex(index, 'Dubai')[0].city.timeZone).toBe('Asia/Dubai');
    expect(searchCityIndex(index, 'دبي')[0].city.label).toBe('دبي، الإمارات العربية المتحدة');
    expect(searchCityIndex(index, 'London')[0].city.label).toContain('المملكة المتحدة');
    expect(searchCityIndex(index, 'x')).toEqual([]);
  });
  it('rejects invalid persisted places and time zones', () => {
    const city = searchCityIndex(index, 'بنها')[0].city;
    expect(validStoredCity(city, city.id)).toBe(true);
    expect(validStoredCity({ ...city, latitude: 100 }, city.id)).toBe(false);
    expect(validStoredCity({ ...city, timeZone: 'Not/AZone' }, city.id)).toBe(false);
    expect(validStoredCity(city, 'geo-0')).toBe(false);
    expect(validStoredCity({ ...city, source: 'current' }, city.id)).toBe(false);
  });
});
