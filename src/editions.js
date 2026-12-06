// IDs and labels checked against AlQuran Cloud's public editions endpoint.
export const TAFSIR_EDITIONS = [
  { id: 'ar.muyassar', label: 'التفسير الميسّر', author: 'مجمع الملك فهد' },
  { id: 'ar.jalalayn', label: 'تفسير الجلالين', author: 'المحلي والسيوطي' },
  { id: 'ar.waseet', label: 'التفسير الوسيط', author: 'محمد سيد طنطاوي' },
  { id: 'ar.qurtubi', label: 'تفسير القرطبي', author: 'الإمام القرطبي' },
  { id: 'ar.baghawi', label: 'تفسير البغوي', author: 'الإمام البغوي' },
];

export const TRANSLATION_EDITIONS = [
  { id: 'en.sahih', label: 'English · Saheeh International', lang: 'en', dir: 'ltr' },
  { id: 'fr.hamidullah', label: 'Français · Muhammad Hamidullah', lang: 'fr', dir: 'ltr' },
  { id: 'ur.jalandhry', label: 'اردو · فتح محمد جالندھری', lang: 'ur', dir: 'rtl' },
  { id: 'id.muntakhab', label: 'Bahasa Indonesia · Quraish Shihab et al. (tafsir)', lang: 'id', dir: 'ltr' },
];

export function readEditionPreference(key, options, fallback = '') {
  try {
    const value = localStorage.getItem(key);
    return options.some((option) => option.id === value) ? value : fallback;
  } catch { return fallback; }
}
