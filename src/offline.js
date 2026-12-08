import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

export const MUSHAF_CACHE_NAME = 'mr1-mushaf-offline-v1';
export const AUDIO_CACHE_NAME = 'mr1-audio-offline-v1';
export const TAFSIR_CACHE_NAME = 'mr1-tafsir-offline-v1';
const MUSHAF_FLAG_KEY = 'mr1-mushaf-offline';
const TAFSIR_FLAG_KEY = 'mr1-tafsir-offline';
const AUDIO_INDEX_KEY = 'mr1-offline-audio-index';

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || Capacitor.isNativePlatform()) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const syncBrowser = () => setOnline(navigator.onLine);
    window.addEventListener('online', syncBrowser);
    window.addEventListener('offline', syncBrowser);
    let listener = null;
    if (Capacitor.isNativePlatform()) {
      Network.getStatus().then((status) => setOnline(Boolean(status.connected))).catch(() => {});
      Network.addListener('networkStatusChange', (status) => setOnline(Boolean(status.connected)))
        .then((handle) => { listener = handle; })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener('online', syncBrowser);
      window.removeEventListener('offline', syncBrowser);
      listener?.remove?.().catch?.(() => {});
    };
  }, []);
  return online;
}

export function readMushafOfflineFlag() {
  try {
    return localStorage.getItem(MUSHAF_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function readTafsirOfflineFlag() {
  try {
    return localStorage.getItem(TAFSIR_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export async function isMushafOfflineReady() {
  if (Capacitor.isNativePlatform()) return true;
  if (!readMushafOfflineFlag()) return false;
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(MUSHAF_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length >= 2;
  } catch {
    return false;
  }
}

export async function isTafsirOfflineReady() {
  if (Capacitor.isNativePlatform()) return true;
  if (!readTafsirOfflineFlag()) return false;
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(TAFSIR_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length >= 1;
  } catch {
    return false;
  }
}

async function resolveMushafAssetUrls() {
  const base = import.meta.env.BASE_URL || '/';
  const fallback = [
    `${base}fonts/qmh-madina.woff2`,
    `${base}data/quran-uthmani.txt`,
  ];
  try {
    const res = await fetch(`${base}sw-manifest.json`, { cache: 'no-store' });
    if (!res.ok) return fallback;
    const manifest = await res.json();
    const list = Array.isArray(manifest.mushaf) && manifest.mushaf.length ? manifest.mushaf : fallback;
    return [...new Set([...list, ...fallback])];
  } catch {
    return fallback;
  }
}

export async function downloadMushafOffline(onProgress) {
  if (typeof caches === 'undefined') throw new Error('Cache API unavailable');
  const urls = await resolveMushafAssetUrls();
  const cache = await caches.open(MUSHAF_CACHE_NAME);
  let done = 0;
  for (const url of urls) {
    const response = await fetch(url, { cache: 'reload' });
    if (!response.ok) throw new Error(`Failed to fetch ${url}`);
    await cache.put(url, response);
    done += 1;
    onProgress?.(Math.round((done / urls.length) * 100));
  }
  try { localStorage.setItem(MUSHAF_FLAG_KEY, 'true'); } catch { /* ignore */ }
  return true;
}

export async function removeMushafOffline() {
  try { localStorage.removeItem(MUSHAF_FLAG_KEY); } catch { /* ignore */ }
  if (typeof caches !== 'undefined') await caches.delete(MUSHAF_CACHE_NAME);
}

export async function downloadTafsirOffline(onProgress) {
  if (typeof caches === 'undefined') throw new Error('Cache API unavailable');
  const base = import.meta.env.BASE_URL || '/';
  const urls = [
    `${base}data/tafsir-muyassar.json`,
    `${base}data/cities.json`,
    `${base}data/hadith-library.json`,
    `${base}data/asma-ul-husna.json`,
    `${base}data/duas-ruqyah.json`,
    `${base}data/asbab-nuzul.json`,
  ];
  const cache = await caches.open(TAFSIR_CACHE_NAME);
  let done = 0;
  for (const url of urls) {
    onProgress?.(Math.max(10, Math.round((done / urls.length) * 100)));
    const response = await fetch(url, { cache: 'reload' });
    if (!response.ok) throw new Error(`Failed to fetch ${url}`);
    await cache.put(url, response);
    done += 1;
    onProgress?.(Math.round((done / urls.length) * 100));
  }
  try { localStorage.setItem(TAFSIR_FLAG_KEY, 'true'); } catch { /* ignore */ }
  return true;
}

export async function removeTafsirOffline() {
  try { localStorage.removeItem(TAFSIR_FLAG_KEY); } catch { /* ignore */ }
  if (typeof caches !== 'undefined') await caches.delete(TAFSIR_CACHE_NAME);
}

export function readOfflineAudioIndex() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_INDEX_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function writeOfflineAudioIndex(index) {
  try { localStorage.setItem(AUDIO_INDEX_KEY, JSON.stringify(index)); } catch { /* ignore */ }
}

export function audioOfflineKey(reciterId, surah, ayah = null) {
  return ayah ? `ayah:${reciterId}:${surah}:${ayah}` : `surah:${reciterId}:${surah}`;
}

export function isAudioOffline(url, key) {
  const index = readOfflineAudioIndex();
  if (key && index[key]) return true;
  if (url) return Object.values(index).some((item) => item?.url === url);
  return false;
}

export async function downloadAudioOffline({ key, url, title, subtitle }, onProgress) {
  if (!url || typeof caches === 'undefined') throw new Error('Audio download unavailable');
  const response = await fetch(url);
  if (!response.ok) throw new Error('Audio download failed');
  const total = Number(response.headers.get('content-length')) || 0;
  let finalResponse = response;
  if (response.body && total > 0) {
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onProgress?.(Math.min(99, Math.round((received / total) * 100)));
    }
    const blob = new Blob(chunks, { type: response.headers.get('content-type') || 'audio/mpeg' });
    finalResponse = new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'audio/mpeg',
        'Content-Length': String(blob.size),
      },
    });
  }
  const cache = await caches.open(AUDIO_CACHE_NAME);
  await cache.put(url, finalResponse.clone());
  const size = Number(finalResponse.headers.get('content-length')) || (await finalResponse.blob()).size;
  const index = readOfflineAudioIndex();
  index[key] = { key, url, title, subtitle, size, savedAt: Date.now() };
  writeOfflineAudioIndex(index);
  onProgress?.(100);
  return index[key];
}

export async function removeAudioOffline(key) {
  const index = readOfflineAudioIndex();
  const entry = index[key];
  delete index[key];
  writeOfflineAudioIndex(index);
  if (entry?.url && typeof caches !== 'undefined') {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    await cache.delete(entry.url);
  }
}

export async function clearAllOfflineAudio() {
  writeOfflineAudioIndex({});
  if (typeof caches !== 'undefined') await caches.delete(AUDIO_CACHE_NAME);
}

export async function resolvePlayableAudioSrc(url) {
  if (!url || typeof caches === 'undefined') return { src: url, revoke: null, offlineCached: false };
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const match = await cache.match(url);
    if (match) {
      const blob = await match.blob();
      const objectUrl = URL.createObjectURL(blob);
      return { src: objectUrl, revoke: () => URL.revokeObjectURL(objectUrl), offlineCached: true };
    }
  } catch { /* fall back to remote URL */ }
  return { src: url, revoke: null, offlineCached: false };
}

export function formatBytesArabic(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} بايت`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} ك.ب`;
  return `${(num / (1024 * 1024)).toFixed(1)} م.ب`;
}
