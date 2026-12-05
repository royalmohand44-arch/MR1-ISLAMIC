import chapterData from './content/chapters.json';
import adhkarData from './content/adhkar.json';

export const chapters = chapterData.chapters;
export const juzs = chapterData.indexes.juzs;
export const mushafPages = chapterData.indexes.pages;
export const adhkar = adhkarData;

// These links are a small fallback catalogue from the MP3Quran snapshot in quran-json.
// Audio remains hosted by MP3Quran; files are never redistributed here.
const completeMoshaf = (server) => [{ name: 'حفص عن عاصم - مرتل', rewaya_id: 1, server, surah_total: 114 }];
export const fallbackReciters = [
  { id: 123, name: 'مشاري راشد العفاسي', moshaf: completeMoshaf('https://server8.mp3quran.net/afs/') },
  { id: 112, name: 'محمد صديق المنشاوي', moshaf: completeMoshaf('https://server10.mp3quran.net/minsh/') },
  { id: 118, name: 'محمود خليل الحصري', moshaf: completeMoshaf('https://server13.mp3quran.net/husr/') },
  { id: 51, name: 'عبد الباسط عبد الصمد', moshaf: completeMoshaf('https://server7.mp3quran.net/basit/') },
  { id: 102, name: 'ماهر المعيقلي', moshaf: completeMoshaf('https://server12.mp3quran.net/maher/') },
  { id: 106, name: 'محمد الطبلاوي', moshaf: completeMoshaf('https://server12.mp3quran.net/tblawi/') },
];

export const featuredReciterIds = [123, 112, 118, 51, 102, 106];
