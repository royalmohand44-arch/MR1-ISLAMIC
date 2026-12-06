import { chapters } from './data';

// AlQuran Cloud documents one audio file per global ayah number. These edition
// IDs and bitrates were checked against its public ayah API on 2026-12-05.
export const PRACTICE_RECITERS = [
  { id: 'ar.husary', name: 'محمود خليل الحصري', bitrate: 128 },
  { id: 'ar.alafasy', name: 'مشاري راشد العفاسي', bitrate: 128 },
  { id: 'ar.minshawi', name: 'محمد صديق المنشاوي', bitrate: 128 },
  { id: 'ar.mahermuaiqly', name: 'ماهر المعيقلي', bitrate: 128 },
  { id: 'ar.aymanswoaid', name: 'أيمن سويد', bitrate: 64 },
];

export function globalAyahNumber(surah, ayah) {
  const number = Number(surah);
  const verse = Number(ayah);
  const chapter = chapters[number - 1];
  if (!Number.isInteger(number) || chapter?.id !== number || !Number.isInteger(verse) || verse < 1 || verse > chapter.total_verses) return null;
  return chapters.slice(0, number - 1).reduce((sum, item) => sum + item.total_verses, 0) + verse;
}

export function practiceAudioUrl(reciterId, surah, ayah) {
  const reciter = PRACTICE_RECITERS.find((item) => item.id === reciterId);
  const global = globalAyahNumber(surah, ayah);
  if (!reciter || !global) return null;
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.id}/${global}.mp3`;
}

export function createPracticeSession(settings) {
  if (!settings || typeof settings !== 'object') return null;
  const { surah, from, to, reciterId, repeats, cycles } = settings;
  const chapter = chapters[Number(surah) - 1];
  const start = Number(from); const end = Number(to);
  const times = Number(repeats); const rounds = Number(cycles);
  const reciter = PRACTICE_RECITERS.find((item) => item.id === reciterId);
  if (!chapter || chapter.id !== Number(surah) || !reciter || !Number.isInteger(start) || !Number.isInteger(end)
      || start < 1 || end < start || end > chapter.total_verses
      || !Number.isInteger(times) || times < 1 || times > 10
      || !Number.isInteger(rounds) || rounds < 1 || rounds > 10) return null;
  return { surah: chapter.id, from: start, to: end, ayah: start, reciterId, reciter: reciter.name,
    repeats: times, iteration: 1, cycles: rounds, cycle: 1, status: 'active' };
}

// Repeat the current ayah first, then advance; after the last ayah, optionally
// repeat the whole range. A completed session never starts an extra clip.
export function nextPracticeStep(session) {
  if (!session || session.status !== 'active') return null;
  if (session.iteration < session.repeats) return { ...session, iteration: session.iteration + 1 };
  if (session.ayah < session.to) return { ...session, ayah: session.ayah + 1, iteration: 1 };
  if (session.cycle < session.cycles) return { ...session, ayah: session.from, iteration: 1, cycle: session.cycle + 1 };
  return { ...session, status: 'completed' };
}
