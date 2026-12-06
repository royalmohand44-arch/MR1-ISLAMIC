// Network fixtures keep browser tests deterministic and independent of outside
// services. They are not evidence that the live providers or their audio work.
const complete = Array.from({ length: 114 }, (_, index) => index + 1).join(',');
export const reciters = [
  { id: 123, name: 'مشاري العفاسي', moshaf: [{ name: 'حفص عن عاصم - مرتل', rewaya_id: 1, server: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/', surah_total: 114, surah_list: complete }] },
  { id: 112, name: 'محمد صديق المنشاوي', moshaf: [{ name: 'حفص عن عاصم - مرتل', rewaya_id: 1, server: 'https://cdn.mp3quran.net/audio/minshawi/r1/', surah_total: 114, surah_list: complete }] },
  { id: 100, name: 'قارئ بسور محدودة', moshaf: [{ name: 'حفص عن عاصم - مرتل', rewaya_id: 1, server: 'https://cdn.mp3quran.net/audio/limited/r1/', surah_total: 2, surah_list: '1,3' }] },
];

// A small real PCM WAV lets the browser exercise playback and seeking without
// redistributing a recitation. The response is deliberately a mock, not MP3.
function silentWav(seconds = 60, rate = 8000) {
  const length = seconds * rate * 2;
  const data = Buffer.alloc(44 + length);
  data.write('RIFF', 0); data.writeUInt32LE(36 + length, 4); data.write('WAVE', 8);
  data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22); data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(length, 40);
  return data;
}
const wav = silentWav();
const verseWav = silentWav(0.4);

function monthlyFixture(url) {
  const [, year, month] = url.pathname.match(/\/calendar\/(\d{4})\/(\d{1,2})$/) || [];
  if (!year || !month) return null;
  const length = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  const zone = url.searchParams.get('timezonestring') || 'Africa/Cairo';
  const method = Number(url.searchParams.get('method')) || 5;
  return Array.from({ length }, (_, index) => ({
    timings: { Fajr: '05:05', Sunrise: '06:37', Dhuhr: '11:46', Asr: '14:36', Maghrib: '16:54', Isha: '18:17' },
    date: { gregorian: { date: `${String(index + 1).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}` },
      hijri: { day: String(index % 30 + 1), month: { number: index < 30 ? 9 : 10, ar: index < 30 ? 'رمضان' : 'شوال' }, year: '1448' } },
    meta: { timezone: zone, method: { id: method } },
  }));
}

function serveWav(route, audio) {
  const match = route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);
  const start = match ? Number(match[1]) : 0;
  const end = match && match[2] ? Math.min(Number(match[2]), audio.length - 1) : audio.length - 1;
  return route.fulfill({ status: match ? 206 : 200, contentType: 'audio/wav',
    headers: { 'accept-ranges': 'bytes', 'access-control-allow-origin': '*',
      ...(match ? { 'content-range': `bytes ${start}-${end}/${audio.length}` } : {}) },
    body: audio.subarray(start, end + 1),
  });
}

export async function mockApis(page, { offline = false, longVerse = false } = {}) {
  const prayerRequests = [];
  await page.route('https://api.aladhan.com/**', async (route) => {
    prayerRequests.push(route.request().url());
    if (offline) return route.abort();
    const url = new URL(route.request().url());
    if (url.pathname.includes('/calendar/')) return route.fulfill({ json: { code: 200, data: monthlyFixture(url) } });
    return route.fulfill({ json: {
      code: 200, data: {
        timings: { Fajr: '05:05', Sunrise: '06:37', Dhuhr: '11:46', Asr: '14:36', Maghrib: '16:54', Isha: '18:17' },
        meta: { timezone: url.searchParams.get('timezonestring') || 'Africa/Cairo' },
        date: { hijri: { day: '25', month: { ar: 'جمادى الآخرة' }, year: '1448' } },
      },
    } });
  });
  await page.route('https://www.mp3quran.net/api/v3/reciters**', async (route) =>
    offline ? route.abort() : route.fulfill({ json: { reciters } }));
  await page.route('https://api.alquran.cloud/v1/ayah/**', async (route) => {
    if (offline) return route.abort();
    const match = route.request().url().match(/\/ayah\/(\d+):(\d+)\/([^/?]+)/);
    return route.fulfill({ json: { code: 200, data: {
      text: 'تفسير تجريبي للاختبار', numberInSurah: Number(match?.[2]), surah: { number: Number(match?.[1]) },
      edition: { identifier: match?.[3] },
    } } });
  });
  await page.route('https://api.alquran.cloud/v1/surah/*/*', async (route) => {
    if (offline) return route.abort();
    const match = route.request().url().match(/\/surah\/(\d+)\/([^/?]+)/);
    const number = Number(match?.[1]);
    const count = { 1: 7, 2: 286, 114: 6 }[number] || 7;
    return route.fulfill({ json: { code: 200, data: { number, edition: { identifier: match?.[2] },
      ayahs: Array.from({ length: count }, (_, index) => ({ numberInSurah: index + 1, text: `Translation ${match?.[2]} ${index + 1}` })) } } });
  });
  await page.route('https://cdn.mp3quran.net/audio/**', (route) => offline ? route.abort() : serveWav(route, wav));
  await page.route('https://cdn.islamic.network/quran/audio/**', (route) => offline ? route.abort() : serveWav(route, longVerse ? wav : verseWav));
  return { prayerRequests };
}
