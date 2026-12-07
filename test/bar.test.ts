import { describe, expect, it } from 'vitest';
import { attributeBars, observationValue, type Reading } from '../src/ingest/bar.ts';
import {
  type BackupTables,
  channel,
  observation,
  type Row,
  video,
  videoId,
  watch,
} from './fixtures/backup.ts';
import { normalizedFrom } from './fixtures/dataset.ts';

/** Video 1 watched on 10 January (exact, 19:00 local) and 10 March (exact, 19:00 local); its readings. */
function twoViewings(observations: Row[], extra: Partial<BackupTables> = {}) {
  const data = normalizedFrom({
    channels: [channel(1)],
    videos: [video(1, 1), ...(extra.videos ?? [])],
    watchEvents: [
      watch(1, '2025-01-10T18:00:00.000Z'),
      watch(1, '2025-03-10T18:00:00.000Z'),
      ...(extra.watchEvents ?? []),
    ],
    progressObservations: observations,
  });
  const index = data.videos.findIndex((row) => row.id === videoId(1));
  return {
    bars: data.viewings.filter((viewing) => viewing.video === index).map((viewing) => viewing.bar),
    lastBar: data.videos[index]?.lastBar,
    report: data.report,
  };
}

describe('bar of a viewing (D-17, D-33)', () => {
  it('a reading belongs to the last viewing before it; the older viewings are without bar', () => {
    expect(twoViewings([observation(1, '2025-03-11T10:00:00.000Z', 40)])).toMatchObject({
      bars: [null, 40],
      lastBar: 40,
    });
  });

  it('a reading between two viewings belongs to the first; the second without reading is without bar', () => {
    expect(twoViewings([observation(1, '2025-02-01T10:00:00.000Z', 100)]).bars).toEqual([100, null]);
  });

  it('several readings between two viewings: the most recent wins', () => {
    const result = twoViewings([
      observation(1, '2025-02-05T10:00:00.000Z', 80),
      observation(1, '2025-02-01T10:00:00.000Z', 30),
    ]);
    expect(result.bars).toEqual([80, null]);
  });

  it('a reading on the day of a viewing belongs to it, after its first opening or before it', () => {
    expect(twoViewings([observation(1, '2025-03-10T20:00:00.000Z', 60)]).bars).toEqual([null, 60]);
    // 08:00 UTC, before the first exact opening (18:00 UTC) of the same local day.
    expect(twoViewings([observation(1, '2025-03-10T08:00:00.000Z', 60)]).bars).toEqual([null, 60]);
  });

  it('a reading on the day of a viewing without hour belongs to it', () => {
    const data = normalizedFrom({
      channels: [channel(1)],
      videos: [video(1, 1)],
      watchEvents: [watch(1, '2025-01-10T18:00:00.000Z'), watch(1, '2025-03-10')],
      progressObservations: [observation(1, '2025-03-10T07:00:00.000Z', 20)],
    });
    expect(data.viewings.map((viewing) => [viewing.hour, viewing.bar])).toEqual([
      [19, null],
      [null, 20],
    ]);
  });

  it('the local day of the reading counts: 00:30 local is the next day', () => {
    // 23:30 UTC on 9 March is 00:30 local on 10 March: after the second viewing's day began.
    expect(twoViewings([observation(1, '2025-03-09T23:30:00.000Z', 70)]).bars).toEqual([null, 70]);
    // 22:30 UTC on 9 March is 23:30 local on 9 March: before it.
    expect(twoViewings([observation(1, '2025-03-09T22:30:00.000Z', 70)]).bars).toEqual([70, null]);
  });

  it('a null reading (no bar shown) makes the viewing without bar, even after a value', () => {
    const result = twoViewings([
      observation(1, '2025-03-11T10:00:00.000Z', 50),
      observation(1, '2025-03-12T10:00:00.000Z', null),
    ]);
    expect(result).toMatchObject({ bars: [null, null], lastBar: null });
    expect(result.report.viewingsWithBar).toBe(0);
  });

  it('a value after a null reading wins', () => {
    const result = twoViewings([
      observation(1, '2025-03-11T10:00:00.000Z', null),
      observation(1, '2025-03-12T10:00:00.000Z', 50),
    ]);
    expect(result).toMatchObject({ bars: [null, 50], lastBar: 50 });
  });

  it('the value confirmed again after a later viewing describes that viewing too', () => {
    // Seen at 100 % after the first viewing, then the same value seen again after the second one.
    const result = twoViewings([
      observation(1, '2025-02-01T10:00:00.000Z', 100, { confirmedAt: '2025-03-12T10:00:00.000Z' }),
    ]);
    expect(result.bars).toEqual([100, 100]);
  });

  it("a tracker's position without percent: position / duration, the row's duration first", () => {
    const tracker = (positionS: number, durationS: number | null) =>
      observation(1, '2025-03-11T10:00:00.000Z', null, { source: 'watch_tracker', positionS, durationS });
    expect(twoViewings([tracker(300, 1200)]).bars).toEqual([null, 25]);
    // The video's duration (600 s) when the row has none.
    expect(twoViewings([tracker(300, null)]).bars).toEqual([null, 50]);
    // Never above 100.
    expect(twoViewings([tracker(900, null)]).bars).toEqual([null, 100]);
  });

  it('a position without any duration gives no value: ignored and counted', () => {
    const data = normalizedFrom({
      channels: [channel(1)],
      videos: [video(1, 1), video(2, null)],
      watchEvents: [watch(2, '2025-03-10')],
      progressObservations: [
        observation(2, '2025-03-11T10:00:00.000Z', null, { source: 'watch_tracker', positionS: 120 }),
      ],
    });
    expect(data.viewings[0]?.bar).toBeNull();
    expect(data.report.orphans.observationsWithoutValue).toBe(1);
  });

  it('a reading older than the first viewing describes nothing: counted', () => {
    const result = twoViewings([observation(1, '2024-12-01T10:00:00.000Z', 90)]);
    expect(result.bars).toEqual([null, null]);
    // observedAt and confirmedAt: two readings.
    expect(result.report.orphans.readingsBeforeViewing).toBe(2);
    expect(result.lastBar).toBe(90);
  });
});

describe('attributeBars', () => {
  const reading = (dayNum: number, ms: number, id: number, value: number | null): Reading => ({
    dayNum,
    ms,
    id,
    value,
  });

  it('breaks a tie of instants by the higher row id', () => {
    const { bars } = attributeBars([10, 20], [reading(12, 1000, 7, 30), reading(12, 1000, 5, 60)]);
    expect(bars).toEqual([30, null]);
  });

  it('leaves every viewing without bar when there is no reading', () => {
    expect(attributeBars([1, 2, 3], [])).toEqual({
      bars: [null, null, null],
      lastBar: null,
      unattributed: 0,
    });
  });
});

describe('observationValue', () => {
  it('takes the percent, else the position over the duration, else nothing', () => {
    expect(observationValue({ percent: 10, positionS: 500, durationS: 600 }, 600)).toBe(10);
    expect(observationValue({ percent: null, positionS: null, durationS: null }, 600)).toBeNull();
    expect(observationValue({ percent: null, positionS: 150, durationS: null }, 600)).toBe(25);
    expect(observationValue({ percent: null, positionS: 150, durationS: 0 }, null)).toBeUndefined();
  });
});
