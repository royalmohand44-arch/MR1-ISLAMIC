import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { audioUrl, calculateTimings, CITIES, cleanTime, dateKey, dhikrItemPeriod, dhikrProgressKey, dhikrTracking, displayDhikrText, findNextPrayer, formatTime, getMoshaf, normalizeArabic, qiblaBearing, surahAvailable } from '../lib';
import { fallbackReciters } from '../data';
import { parseTanzilText } from '../quranText';

describe('Islamic content and search', () => {
  it('contains the complete Quran and all supplied adhkar categories', () => {
    const chapters = JSON.parse(readFileSync('src/content/chapters.json', 'utf8')).chapters;
    const quran = parseTanzilText(readFileSync('public/data/quran-uthmani.txt', 'utf8'), chapters);
    const adhkar = JSON.parse(readFileSync('src/content/adhkar.json', 'utf8'));
    expect(chapters).toHaveLength(114);
    expect(Object.values(quran).reduce((sum, verses) => sum + verses.length, 0)).toBe(6236);
    expect(quran['1']).toHaveLength(7);
    expect(quran['114']).toHaveLength(6);
    expect(adhkar).toHaveLength(132);
    expect(adhkar.reduce((sum, category) => sum + category.array.length, 0)).toBe(267);
  });
  it('preserves the downloaded source files verbatim', () => {
    const files = {
      'public/data/quran-uthmani.txt': 'aa0bf9278a177a12e6d9bef621ce37a1d24fa35168b5ae9c13ebcbe01e3686cf',
      'src/content/chapters.json': '5b18adae945fcb6f9fbb865dd7dc596f89a63607a4e6617ca9e37f7f10d3386b',
      'src/content/adhkar.json': 'ee0df147cc9fdcbc8bed542703ba2d43f70329baa4d8ee7a99adf7929112a65f',
    };
    for (const [file, expected] of Object.entries(files)) {
      expect(createHash('sha256').update(readFileSync(file)).digest('hex')).toBe(expected);
    }
  });
  it('corrects the documented vocalization in display without changing the source', () => {
    const data = JSON.parse(readFileSync('src/content/adhkar.json', 'utf8'));
    const item = data.find((category) => category.id === 1).array.find((entry) => entry.id === 24);
    expect(item.text).toContain('نَبَيِّنَا');
    expect(displayDhikrText(1, item)).toBe(item.text.replace('نَبَيِّنَا', 'نَبِيِّنَا'));
    expect(displayDhikrText(2, item)).toBe(item.text);
  });
  it('keeps the counter consistent with explicit and composite adhkar instructions', () => {
    expect(dhikrTracking(1, { id: 9, count: 1 }).target).toBe(7);
    // The source says one, but the accompanying text explicitly says seven.
    const sickVisit = JSON.parse(readFileSync('src/content/adhkar.json', 'utf8'))
      .find((category) => category.id === 49).array.find((item) => item.id === 2);
    expect(sickVisit.count).toBe(1);
    expect(sickVisit.text).toContain('سبع مرات');
    expect(dhikrTracking(49, sickVisit)).toEqual({ target: 7, composite: false });
    expect(dhikrTracking(27, { id: 4, count: 33 })).toEqual({ target: 1, composite: true });
    expect(dhikrTracking(27, { id: 1, count: 1 })).toEqual({ target: 1, composite: true });
    const data = JSON.parse(readFileSync('src/content/adhkar.json', 'utf8'));
    const item = (category, id) => data.find((entry) => entry.id === category).array.find((entry) => entry.id === id);
    // One phrase, four times, with the evening wording in the source text.
    expect(dhikrTracking(1, item(1, 6))).toEqual({ target: 4, composite: false });
    // One phrase three times, the third with an additional instruction.
    expect(dhikrTracking(33, item(33, 1))).toEqual({ target: 3, composite: false });
    // Different passages and actions need to be completed as a set.
    expect(dhikrTracking(18, item(18, 5))).toEqual({ target: 1, composite: true });
    // A hundred repetitions are explicit in each of these narrations.
    expect(dhikrTracking(84, item(84, 1))).toEqual({ target: 100, composite: false });
    expect(dhikrTracking(130, item(130, 5))).toEqual({ target: 100, composite: false });
  });
  it('keeps morning and evening progress separate without losing old morning keys', () => {
    expect(dhikrProgressKey(1, 6, 'morning')).toBe('1-6');
    expect(dhikrProgressKey(1, 6, 'evening')).toBe('1-evening-6');
    expect(dhikrProgressKey(49, 2, 'evening')).toBe('49-2');
    expect([19, 20, 21].map((id) => dhikrItemPeriod(1, id))).toEqual(['morning', 'morning', 'morning']);
    expect(dhikrItemPeriod(1, 23)).toBe('evening');
    expect(dhikrItemPeriod(1, 6)).toBeNull();
    expect(dhikrItemPeriod(2, 23)).toBeNull();
  });
  it('matches Arabic words without tashkeel or alternative alef forms', () => {
    expect(normalizeArabic('الْإِسْرَاء')).toBe(normalizeArabic('الاسراء'));
    expect(normalizeArabic('سُورَةُ ٱلْفَاتِحَةِ')).toContain(normalizeArabic('الفاتحة'));
    expect(normalizeArabic('١١٤')).toBe('114');
  });
});

describe('prayer times', () => {
  it('uses the location calendar day even when UTC is on another day', () => {
    expect(dateKey(new Date('2026-12-05T23:30:00Z'), 'Africa/Cairo')).toBe('06-12-2026');
    expect(dateKey(new Date('2026-12-05T23:30:00Z'), 'Africa/Cairo', 1)).toBe('07-12-2026');
  });
  it('calculates Benha with Egyptian method close to AlAdhan reference', () => {
    // City-center coordinates, rather than a point 12 km south of the city.
    expect(CITIES[0]).toMatchObject({ id: 'benha', latitude: 30.46083, longitude: 31.1875, timeZone: 'Africa/Cairo' });
    const timings = calculateTimings(CITIES[0], new Date('2026-12-05T12:00:00Z'), 5);
    expect(timings.Fajr).toBe('05:05');
    expect(timings.Sunrise).toBe('06:37');
    expect(timings.Maghrib).toBe('16:54');
    expect(timings.Isha).toBe('18:17');
  });
  it('uses tomorrow’s fajr after isha for the next prayer', () => {
    const today = { Fajr: '05:05', Dhuhr: '11:46', Asr: '14:36', Maghrib: '16:54', Isha: '18:17' };
    const next = findNextPrayer(today, { Fajr: '05:06' }, new Date('2026-12-05T20:00:00Z'), 'Africa/Cairo');
    expect(next.key).toBe('Fajr');
    expect(next.tomorrow).toBe(true);
    expect(next.time).toBe('05:06');
    expect(next.remaining).toBe((7 * 60 + 6) * 60);
  });
  it('accounts for a daylight-saving change overnight', () => {
    const today = { Fajr: '05:00', Dhuhr: '12:00', Asr: '15:00', Maghrib: '18:00', Isha: '19:00' };
    const next = findNextPrayer(today, { Fajr: '05:00' }, new Date('2026-04-23T21:30:00Z'), 'Africa/Cairo');
    expect(next.tomorrow).toBe(true);
    expect(next.remaining).toBe(4.5 * 3600);
  });
  it('validates and formats times', () => {
    expect(cleanTime('23:05 (EET)')).toBe('23:05');
    expect(cleanTime('25:99')).toBeNull();
    expect(formatTime('13:07')).toBe('١:٠٧ م');
  });
  it('calculates qibla from Benha clockwise from north', () => {
    expect(qiblaBearing(CITIES[0])).toBeGreaterThan(136);
    expect(qiblaBearing(CITIES[0])).toBeLessThan(138);
  });
});

describe('recitations', () => {
  it('offers HTTPS fallback metadata for six complete Hafs editions', () => {
    expect(fallbackReciters).toHaveLength(6);
    for (const reciter of fallbackReciters) {
      const moshaf = getMoshaf(reciter);
      expect(moshaf.rewaya_id).toBe(1);
      expect(audioUrl(moshaf, 1)).toMatch(/^https:\/\/cdn\.mp3quran\.net\/audio\/.+\/001\.mp3$/);
      expect(audioUrl(moshaf, 114)).toMatch(/\/114\.mp3$/);
    }
  });
  it('prefers a complete Hafs recitation and only links available surahs', () => {
    const reciter = { moshaf: [
      { rewaya_id: 12, server: 'https://example.com/warsh/', surah_total: 1, surah_list: '1' },
      { rewaya_id: 1, name: 'حفص عن عاصم - مرتل', server: 'https://example.com/hafs/', surah_total: 114 },
    ] };
    const moshaf = getMoshaf(reciter);
    expect(audioUrl(moshaf, 1)).toBe('https://example.com/hafs/001.mp3');
    expect(audioUrl(moshaf, '01')).toBe('https://example.com/hafs/001.mp3');
    expect(audioUrl(moshaf, 0)).toBeNull();
    expect(audioUrl(moshaf, 115)).toBeNull();
    expect(audioUrl(moshaf, 2.5)).toBeNull();
    expect(surahAvailable({ surah_total: 2, surah_list: '1,3' }, 2)).toBe(false);
    expect(audioUrl({ server: 'http://example.com/', surah_total: 114 }, 1)).toBeNull();
    const mixed = { moshaf: [
      { rewaya_id: 1, name: 'مرتل', server: 'http://example.com/insecure/', surah_total: 114 },
      { rewaya_id: '1', server: 'https://example.com/secure/', surah_total: '114' },
    ] };
    expect(audioUrl(getMoshaf(mixed), 1)).toBe('https://example.com/secure/001.mp3');
    expect(getMoshaf({ moshaf: [{ server: 'http://example.com/' }] })).toBeNull();
  });
});
