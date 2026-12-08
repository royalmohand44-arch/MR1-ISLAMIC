let localTafsirPromise = null;
let localAsbabPromise = null;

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

export function loadLocalAsbabNuzul() {
  if (!localAsbabPromise) {
    localAsbabPromise = fetch(`${import.meta.env.BASE_URL}data/asbab-nuzul.json`)
      .then((response) => {
        if (!response.ok) throw new Error('Asbab unavailable');
        return response.json();
      })
      .then((data) => (data && typeof data === 'object' ? data : {}))
      .catch(() => {
        localAsbabPromise = null;
        return {};
      });
  }
  return localAsbabPromise;
}

export async function getLocalAsbabNuzul(surah, ayah) {
  const data = await loadLocalAsbabNuzul();
  return data[`${Number(surah)}:${Number(ayah)}`] || data[`${Number(surah)}:1`] || null;
}
