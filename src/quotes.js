// Short excerpts displayed outside the reader are copied verbatim from the
// bundled Tanzil Uthmani text. Keep them in sync with the source data.
export const calmHearts = 'أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ'; // Ar-Ra'd 13:28 (excerpt)
export const easeAfterHardship = 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا'; // Ash-Sharh 94:5

export const DAILY_VERSES = [
  { surah: 94, ayah: 5, surahName: 'الشرح', text: easeAfterHardship },
  { surah: 13, ayah: 28, surahName: 'الرعد', text: calmHearts },
  { surah: 2, ayah: 152, surahName: 'البقرة', text: 'فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ' },
  { surah: 11, ayah: 115, surahName: 'هود', text: 'وَٱصْبِرْ فَإِنَّ ٱللَّهَ لَا يُضِيعُ أَجْرَ ٱلْمُحْسِنِينَ' },
  { surah: 65, ayah: 3, surahName: 'الطلاق', text: 'وَمَن يَتَوَكَّلْ عَلَى ٱللَّهِ فَهُوَ حَسْبُهُۥٓ' },
  { surah: 3, ayah: 173, surahName: 'آل عمران', text: 'حَسْبُنَا ٱللَّهُ وَنِعْمَ ٱلْوَكِيلُ' },
  { surah: 11, ayah: 88, surahName: 'هود', text: 'وَمَا تَوْفِيقِىٓ إِلَّا بِٱللَّهِ ۚ عَلَيْهِ تَوَكَّلْتُ وَإِلَيْهِ أُنِيبُ' },
  { surah: 20, ayah: 114, surahName: 'طه', text: 'وَقُل رَّبِّ زِدْنِى عِلْمًۭا' },
];

export const INSPIRATIONAL_PHRASES = [
  'بِذِكْرِ اللَّهِ تَطِيبُ السَّاعَاتُ وَيَنْشَرِحُ الصَّدْرُ.',
  'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ.',
  'مَنْ أَحْيَا قَلْبَهُ بِالْقُرْآنِ وَالذِّكْرِ وَجَدَ الطُّمَأْنِينَةَ أَيْنَمَا كَانَ.',
  'اجْعَلْ لِقَلْبِكَ خَلْوَةً مَعَ كِتَابِ اللَّهِ تَرُدُّ إِلَيْهِ السَّكِينَةَ.',
  'اللَّهُمَّ أَعِنَّا عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
];

export function pickDailyVerse(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return DAILY_VERSES[Math.abs(day) % DAILY_VERSES.length];
}

export function pickDailyInspiration(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return INSPIRATIONAL_PHRASES[Math.abs(day) % INSPIRATIONAL_PHRASES.length];
}
