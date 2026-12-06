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

export async function mockApis(page, { offline = false } = {}) {
  const prayerRequests = [];
  await page.route('https://api.aladhan.com/**', async (route) => {
    prayerRequests.push(route.request().url());
    if (offline) return route.abort();
    return route.fulfill({ json: {
      code: 200, data: {
        timings: { Fajr: '05:05', Sunrise: '06:37', Dhuhr: '11:46', Asr: '14:36', Maghrib: '16:54', Isha: '18:17' },
        meta: { timezone: 'Africa/Cairo' },
        date: { hijri: { day: '25', month: { ar: 'جمادى الآخرة' }, year: '1448' } },
      },
    } });
  });
  await page.route('https://www.mp3quran.net/api/v3/reciters**', async (route) =>
    offline ? route.abort() : route.fulfill({ json: { reciters } }));
  await page.route('https://api.alquran.cloud/v1/ayah/**', async (route) => {
    if (offline) return route.abort();
    const match = route.request().url().match(/\/ayah\/(\d+):(\d+)\//);
    return route.fulfill({ json: { code: 200, data: {
      text: 'تفسير تجريبي للاختبار', numberInSurah: Number(match?.[2]), surah: { number: Number(match?.[1]) },
    } } });
  });
  await page.route('https://cdn.mp3quran.net/audio/**', async (route) => {
    if (offline) return route.abort();
    const match = route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);
    const start = match ? Number(match[1]) : 0;
    const end = match && match[2] ? Math.min(Number(match[2]), wav.length - 1) : wav.length - 1;
    return route.fulfill({
      status: match ? 206 : 200,
      contentType: 'audio/wav',
      headers: {
        'accept-ranges': 'bytes',
        'access-control-allow-origin': '*',
        ...(match ? { 'content-range': `bytes ${start}-${end}/${wav.length}` } : {}),
      },
      body: wav.subarray(start, end + 1),
    });
  });
  return { prayerRequests };
}
