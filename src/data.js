import chapterData from './content/chapters.json';
import adhkarData from './content/adhkar.json';

export const chapters = chapterData.chapters;
export const juzs = chapterData.indexes.juzs;
export const mushafPages = chapterData.indexes.pages;
export const adhkar = adhkarData;

// Small fallback catalogue using the HTTPS Hafs URLs published by the MP3Quran
// v3 reciters API on 2026-12-05. Audio remains hosted by the provider; this
// snapshot is only metadata and playback still requires a network connection.
const completeMoshaf = (server) => [{ name: 'حفص عن عاصم - مرتل', rewaya_id: 1, server, surah_total: 114 }];
export const fallbackReciters = [
  { id: 123, name: 'مشاري راشد العفاسي', moshaf: completeMoshaf('https://cdn.mp3quran.net/audio/mishary-alafasy/r1/') },
  { id: 112, name: 'محمد صديق المنشاوي', moshaf: completeMoshaf('https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/') },
  { id: 118, name: 'محمود خليل الحصري', moshaf: completeMoshaf('https://cdn.mp3quran.net/audio/mahmoud-husary/r1/') },
  { id: 51, name: 'عبد الباسط عبد الصمد', moshaf: completeMoshaf('https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/') },
  { id: 102, name: 'ماهر المعيقلي', moshaf: completeMoshaf('https://cdn.mp3quran.net/audio/maher-muaiqly/r1/') },
  { id: 106, name: 'محمد الطبلاوي', moshaf: completeMoshaf('https://cdn.mp3quran.net/audio/muhammad-tablawi/r1/') },
];

export const featuredReciterIds = [123, 112, 118, 51, 102, 106];
