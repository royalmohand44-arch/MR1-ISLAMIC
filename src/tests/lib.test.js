import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { audioUrl, calculateTimings, CITIES, cleanTime, dateKey, dhikrTracking, findNextPrayer, formatTime, getMoshaf, normalizeArabic, qiblaBearing, surahAvailable } from '../lib';

describe('Islamic content and search', () => {
  it('contains the complete Quran and all supplied adhkar categories', () => {
    const chapters = JSON.parse(readFileSync('src/content/chapters.json', 'utf8')).chapters;
    const quran = JSON.parse(readFileSync('public/data/quran-uthmani.json', 'utf8'));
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
      'public/data/quran-uthmani.json': 'adaebb377c60eba1bab6ef652959c7a0b4ccb4d0ca42145945c14ecdbeb4b761',
      'src/content/chapters.json': '5b18adae945fcb6f9fbb865dd7dc596f89a63607a4e6617ca9e37f7f10d3386b',
      'src/content/adhkar.json': 'ee0df147cc9fdcbc8bed542703ba2d43f70329baa4d8ee7a99adf7929112a65f',
    };
    for (const [file, expected] of Object.entries(files)) {
      expect(createHash('sha256').update(readFileSync(file)).digest('hex')).toBe(expected);
    }
  });
  it('keeps the counter consistent with explicit and composite adhkar instructions', () => {
    expect(dhikrTracking(1, { id: 9, count: 1 }).target).toBe(7);
    expect(dhikrTracking(27, { id: 4, count: 33 })).toEqual({ target: 1, composite: true });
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
  it('prefers a complete Hafs recitation and only links available surahs', () => {
    const reciter = { moshaf: [
      { rewaya_id: 12, server: 'https://example.com/warsh/', surah_total: 1, surah_list: '1' },
      { rewaya_id: 1, name: 'حفص عن عاصم - مرتل', server: 'https://example.com/hafs/', surah_total: 114 },
    ] };
    const moshaf = getMoshaf(reciter);
    expect(audioUrl(moshaf, 1)).toBe('https://example.com/hafs/001.mp3');
    expect(surahAvailable({ surah_total: 2, surah_list: '1,3' }, 2)).toBe(false);
    expect(audioUrl({ server: 'http://example.com/', surah_total: 114 }, 1)).toBeNull();
  });
});
