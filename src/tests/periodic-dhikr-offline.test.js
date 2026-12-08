import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../settings';
import { DHIKR_INTERVAL_OPTIONS, DHIKR_REMINDER_OPTIONS, pickPeriodicDhikr } from '../notifications';
import { TAFSIR_CACHE_NAME } from '../offline';

describe('periodic dhikr settings & notification helpers', () => {
  it('provides safe defaults and validates periodic dhikr settings', () => {
    expect(DEFAULT_SETTINGS.periodicDhikrEnabled).toBe(true);
    expect(DEFAULT_SETTINGS.periodicDhikrInterval).toBe(30);
    expect(DEFAULT_SETTINGS.periodicDhikrPhrase).toBe('rotate');
    expect(DEFAULT_SETTINGS.periodicDhikrSound).toBe(true);

    const normalized = normalizeSettings({
      periodicDhikrEnabled: false,
      periodicDhikrInterval: 999,
      periodicDhikrPhrase: 'unknown',
      periodicDhikrVolume: 5,
    });
    expect(normalized.periodicDhikrEnabled).toBe(false);
    expect(normalized.periodicDhikrInterval).toBe(30);
    expect(normalized.periodicDhikrPhrase).toBe('rotate');
    expect(normalized.periodicDhikrVolume).toBe(1);

    const valid = normalizeSettings({
      periodicDhikrInterval: 60,
      periodicDhikrPhrase: 'istighfar',
      periodicDhikrVolume: 0.4,
    });
    expect(valid.periodicDhikrInterval).toBe(60);
    expect(valid.periodicDhikrPhrase).toBe('istighfar');
    expect(valid.periodicDhikrVolume).toBe(0.4);
  });

  it('picks periodic dhikr tracks cleanly for fixed and rotating modes', () => {
    expect(DHIKR_INTERVAL_OPTIONS.map((o) => o.value)).toEqual([15, 30, 60, 120]);
    expect(DHIKR_REMINDER_OPTIONS.length).toBe(5);

    const fixed = pickPeriodicDhikr('hawqala', 0);
    expect(fixed.id).toBe('hawqala');
    expect(fixed.audio).toBe('audio/dhikr-hawqala.mp3');
    expect(fixed.rawSound).toBe('dhikr_hawqala');
    expect(fixed.channelId).toBe('mr1-dhikr-hawqala');

    const slot0 = pickPeriodicDhikr('rotate', 0);
    const slot1 = pickPeriodicDhikr('rotate', 1);
    expect(slot0.id).not.toBe(slot1.id);
    expect(slot0.audio).toMatch(/^audio\/dhikr-[a-z]+\.mp3$/);
  });

  it('uses an isolated cache name for offline tafsir & cities bundle', () => {
    expect(TAFSIR_CACHE_NAME).toBe('mr1-tafsir-offline-v1');
  });
});
