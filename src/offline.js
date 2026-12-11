import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

export const MUSHAF_CACHE_NAME = 'mr1-mushaf-offline-v1';
export const AUDIO_CACHE_NAME = 'mr1-audio-offline-v1';
export const TAFSIR_CACHE_NAME = 'mr1-tafsir-offline-v1';
const MUSHAF_FLAG_KEY = 'mr1-mushaf-offline';
const TAFSIR_FLAG_KEY = 'mr1-tafsir-offline';
const AUDIO_INDEX_KEY = 'mr1-offline-audio-index';

let swRegistrationRef = null;
const swUpdateListeners = new Set();

export function onServiceWorkerUpdate(listener) {
  if (typeof listener !== 'function') return () => {};
  swUpdateListeners.add(listener);
  if (swRegistrationRef?.waiting) listener(swRegistrationRef);
  return () => swUpdateListeners.delete(listener);
}

export function applyServiceWorkerUpdate() {
  if (swRegistrationRef?.waiting) {
    swRegistrationRef.waiting.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
  return false;
}

export function registerServiceWorker(onUpdate) {
  if (onUpdate) swUpdateListeners.add(onUpdate);
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || Capacitor.isNativePlatform()) return;

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => {
        swRegistrationRef = reg;
        if (reg.waiting) {
          swUpdateListeners.forEach((cb) => cb(reg));
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              swUpdateListeners.forEach((cb) => cb(reg));
            }
          });
        });
      })
      .catch(() => {});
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
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    if (!url.endsWith('.html') && ct.includes('text/html')) {
      throw new Error(`Invalid HTML fallback received for ${url}`);
    }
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
  const requiredUrls = [
    `${base}data/tafsir-muyassar.json`,
    `${base}data/hadith-library.json`,
    `${base}data/asma-ul-husna.json`,
    `${base}data/duas-ruqyah.json`,
    `${base}data/asbab-nuzul.json`,
  ];
  const optionalUrls = [`${base}data/cities.json`];
  const allUrls = [...requiredUrls, ...optionalUrls];
  const cache = await caches.open(TAFSIR_CACHE_NAME);
  let done = 0;

  for (const url of requiredUrls) {
    onProgress?.(Math.max(10, Math.round((done / allUrls.length) * 100)));
    const response = await fetch(url, { cache: 'reload' });
    if (!response.ok) throw new Error(`Failed to fetch ${url}`);
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) throw new Error(`Invalid content for ${url}`);
    await cache.put(url, response);
    done += 1;
    onProgress?.(Math.round((done / allUrls.length) * 100));
  }

  for (const url of optionalUrls) {
    try {
      const response = await fetch(url, { cache: 'reload' });
      const ct = (response.headers.get('content-type') || '').toLowerCase();
      if (response.ok && !ct.includes('text/html')) await cache.put(url, response);
    } catch { /* optional cities dataset can fail without blocking core tafsir */ }
    done += 1;
    onProgress?.(Math.round((done / allUrls.length) * 100));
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

export async function getOfflineDiagnostics() {
  let quota = 0;
  let usage = 0;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quota = Number(est.quota) || 0;
      usage = Number(est.usage) || 0;
    } catch { /* ignore */ }
  }
  const cacheCounts = { core: 0, mushaf: 0, tafsir: 0, audio: 0 };
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      for (const name of keys) {
        const cache = await caches.open(name);
        const count = (await cache.keys()).length;
        if (name.startsWith('mr1-core-')) cacheCounts.core += count;
        else if (name === MUSHAF_CACHE_NAME) cacheCounts.mushaf = count;
        else if (name === TAFSIR_CACHE_NAME) cacheCounts.tafsir = count;
        else if (name === AUDIO_CACHE_NAME) cacheCounts.audio = count;
      }
    } catch { /* ignore */ }
  }
  const audioIndex = readOfflineAudioIndex();
  const audioBytes = Object.values(audioIndex).reduce((sum, item) => sum + (Number(item?.size) || 0), 0);
  return { usage, quota, cacheCounts, audioBytes, audioCount: Object.keys(audioIndex).length };
}

export async function clearRuntimeCoreCache() {
  if (typeof caches === 'undefined') return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('mr1-core-')).map((k) => caches.delete(k)));
}

export function formatBytesArabic(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} بايت`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} ك.ب`;
  return `${(num / (1024 * 1024)).toFixed(1)} م.ب`;
}
