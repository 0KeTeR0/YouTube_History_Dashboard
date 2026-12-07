import { describe, expect, it } from 'vitest';
import { DEFAULT_WATCH_TIME, type WatchTimeSettings, WatchTimeSettingsSchema } from '../src/core/settings.ts';
import { watchedSeconds } from '../src/core/watch-time.ts';

const settings = (overrides: Partial<WatchTimeSettings>): WatchTimeSettings => ({
  ...DEFAULT_WATCH_TIME,
  ...overrides,
});

describe('watched time of a viewing (D-04, D-09, D-18)', () => {
  it('defaults: duration method, a viewing without bar counted whole, cap of 3 h', () => {
    expect(DEFAULT_WATCH_TIME).toEqual({ method: 'duration', noBar: 'full', capS: 10_800 });
  });

  it('duration method: the duration, capped; the bar is ignored', () => {
    const duration = settings({ method: 'duration' });
    expect(watchedSeconds(600, 20, duration)).toBe(600);
    expect(watchedSeconds(600, null, settings({ method: 'duration', noBar: 'none' }))).toBe(600);
    expect(watchedSeconds(4 * 3600, null, duration)).toBe(10_800);
  });

  it('bar method: duration × bar / 100, capped after the product', () => {
    const bar = settings({ method: 'bar' });
    expect(watchedSeconds(600, 50, bar)).toBe(300);
    expect(watchedSeconds(600, 100, bar)).toBe(600);
    // 8 h at 50 %: 4 h, capped to 3 h.
    expect(watchedSeconds(8 * 3600, 50, bar)).toBe(10_800);
    // 10 h at 20 %: 2 h, under the cap.
    expect(watchedSeconds(10 * 3600, 20, bar)).toBe(7200);
  });

  it('bar method without bar: whole duration (default) or nothing', () => {
    expect(watchedSeconds(600, null, settings({ method: 'bar', noBar: 'full' }))).toBe(600);
    expect(watchedSeconds(600, null, settings({ method: 'bar', noBar: 'none' }))).toBe(0);
    expect(watchedSeconds(5 * 3600, null, settings({ method: 'bar', noBar: 'full' }))).toBe(10_800);
  });

  it('unknown duration (gone video): nothing, whatever the settings', () => {
    for (const method of ['duration', 'bar'] as const) {
      expect(watchedSeconds(null, 80, settings({ method }))).toBe(0);
      expect(watchedSeconds(null, null, settings({ method }))).toBe(0);
    }
  });

  it('rounds to whole seconds (D-36) and follows a custom cap', () => {
    expect(watchedSeconds(601, 33, settings({ method: 'bar' }))).toBe(198);
    expect(watchedSeconds(1000, 33.3333, settings({ method: 'bar' }))).toBe(333);
    expect(watchedSeconds(3600, null, settings({ capS: 1800 }))).toBe(1800);
  });

  it('validates the settings', () => {
    expect(WatchTimeSettingsSchema.safeParse({ capS: 30 }).success).toBe(false);
    expect(WatchTimeSettingsSchema.safeParse({ method: 'other' }).success).toBe(false);
    expect(WatchTimeSettingsSchema.parse({ method: 'bar' })).toEqual({
      method: 'bar',
      noBar: 'full',
      capS: 10_800,
    });
  });
});
