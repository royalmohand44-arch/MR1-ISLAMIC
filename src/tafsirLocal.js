let localTafsirPromise = null;

export function loadLocalTafsir() {
  if (!localTafsirPromise) {
    localTafsirPromise = fetch(`${import.meta.env.BASE_URL}data/tafsir-muyassar.json`)
      .then((response) => {
        if (!response.ok) throw new Error('Local tafsir unavailable');
        return response.json();
      })
      .then((data) => {
        if (!data || typeof data !== 'object') throw new Error('Invalid local tafsir');
        return data;
      })
      .catch((error) => {
        localTafsirPromise = null;
        throw error;
      });
  }
  return localTafsirPromise;
}

export async function getLocalTafsirAyah(surah, ayah) {
  const data = await loadLocalTafsir();
  const text = data?.[String(surah)]?.[Number(ayah) - 1];
  if (typeof text !== 'string' || !text.trim()) throw new Error('Tafsir entry missing');
  return text;
}
