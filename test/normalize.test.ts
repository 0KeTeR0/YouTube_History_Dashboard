import { describe, expect, it } from 'vitest';
import { parseBackup } from '../src/core/backup/backup.ts';
import { TIME_ZONE } from '../src/core/time.ts';
import { normalizeBackup } from '../src/ingest/normalize.ts';
import {
  activity,
  backupDocument,
  channel,
  observation,
  SECRET_TOKEN,
  sampleTables,
  video,
  videoId,
  watch,
} from './fixtures/backup.ts';
import { normalizedFrom } from './fixtures/dataset.ts';

/** The viewings of one video, by day. */
const viewingsOf = (data: ReturnType<typeof normalizedFrom>, n: number) => {
  const index = data.videos.findIndex((row) => row.id === videoId(n));
  return data.viewings.filter((viewing) => viewing.video === index);
};

describe('viewings: a video × a local day (Europe/Paris)', () => {
  const base = { channels: [channel(1)], videos: [video(1, 1), video(2, 1)] };

  it('computes the local day, hour and minute across the changes of time', () => {
    const data = normalizedFrom({
      ...base,
      watchEvents: [
        watch(1, '2025-03-30T00:30:00.000Z'), // 01:30 winter time
        watch(2, '2025-03-30T01:30:00.000Z'), // 03:30 summer time (02:xx does not exist)
        watch(1, '2025-10-26T00:30:00.000Z'), // 02:30 summer time
        watch(2, '2025-10-26T01:30:00.000Z'), // 02:30 winter time, the second time
      ],
    });
    const hours = data.viewings.map((viewing) => [viewing.day, viewing.hour, viewing.minute]);
    expect(hours).toEqual([
      ['2025-03-30', 1, 30],
      ['2025-03-30', 3, 30],
      ['2025-10-26', 2, 30],
      ['2025-10-26', 2, 30],
    ]);
  });

  it('files a viewing between local and UTC midnight under its local day', () => {
    const data = normalizedFrom({
      ...base,
      watchEvents: [
        watch(1, '2025-01-10T23:30:00.000Z'), // 00:30 on the 11th (winter, UTC+1)
        watch(2, '2025-07-01T22:30:00.000Z'), // 00:30 on the 2nd (summer, UTC+2)
        watch(2, '2025-07-01T21:59:00.000Z'), // 23:59 on the 1st
      ],
    });
    expect(data.viewings.map((viewing) => [viewing.video, viewing.day, viewing.hour])).toEqual([
      [0, '2025-01-11', 0],
      [1, '2025-07-01', 23],
      [1, '2025-07-02', 0],
    ]);
  });

  it('precomputes day number, year, month and weekday (0 = Monday)', () => {
    const data = normalizedFrom({ ...base, watchEvents: [watch(1, '2026-12-07'), watch(2, '1970-01-01')] });
    expect(
      data.viewings.map(({ day, dayNum, year, month, weekday }) => ({ day, dayNum, year, month, weekday })),
    ).toEqual([
      { day: '1970-01-01', dayNum: 0, year: 1970, month: 1, weekday: 3 },
      { day: '2026-12-07', dayNum: 20_794, year: 2026, month: 12, weekday: 0 },
    ]);
  });

  it('makes one viewing of several openings the same day: first opening, number of openings', () => {
    const data = normalizedFrom({
      ...base,
      watchEvents: [
        watch(1, '2025-05-05T12:00:00.000Z'),
        watch(1, '2025-05-05T08:00:00.000Z'),
        watch(1, '2025-05-05T20:00:00.000Z'),
      ],
    });
    expect(data.viewings).toHaveLength(1);
    expect(data.viewings[0]).toMatchObject({ at: '2025-05-05T08:00:00.000Z', hour: 10, opens: 3 });
  });

  it('merges the day entry of the sync and an exact opening of the same day', () => {
    const data = normalizedFrom({
      ...base,
      watchEvents: [watch(1, '2025-05-06'), watch(1, '2025-05-06T10:00:00.000Z')],
    });
    expect(data.viewings).toHaveLength(1);
    expect(data.viewings[0]).toMatchObject({
      at: '2025-05-06T10:00:00.000Z',
      opens: 1,
      sources: ['history_scrape', 'takeout'],
    });
    expect(data.report.viewingsWithoutHour).toBe(0);
  });

  it('keeps a day-only viewing without hour', () => {
    const data = normalizedFrom({ ...base, watchEvents: [watch(1, '2025-05-06')] });
    expect(data.viewings[0]).toMatchObject({ at: null, hour: null, minute: null, opens: 0 });
    expect(data.report.viewingsWithoutHour).toBe(1);
  });

  it('counts once the same opening seen by two sources less than an hour apart (D-35)', () => {
    const data = normalizedFrom({
      ...base,
      watchEvents: [
        watch(1, '2025-05-07T10:00:00.000Z', 'takeout'),
        watch(1, '2025-05-07T10:30:00.000Z', 'watch_tracker'),
        watch(2, '2025-05-07T10:00:00.000Z', 'takeout'),
        watch(2, '2025-05-07T12:00:00.000Z', 'watch_tracker'),
      ],
    });
    expect(viewingsOf(data, 1)[0]?.opens).toBe(1);
    expect(viewingsOf(data, 2)[0]?.opens).toBe(2);
    expect(data.report.mergedOpenings).toBe(1);
  });

  it('sorts the viewings by day, then first opening', () => {
    const data = normalizedFrom({
      ...base,
      watchEvents: [
        watch(2, '2025-05-08T18:00:00.000Z'),
        watch(1, '2025-05-08T07:00:00.000Z'),
        watch(1, '2025-05-07'),
        watch(2, '2025-05-08'),
      ],
    });
    expect(data.viewings.map((viewing) => [viewing.day, viewing.video, viewing.hour])).toEqual([
      ['2025-05-07', 0, null],
      ['2025-05-08', 0, 9],
      ['2025-05-08', 1, 20],
    ]);
  });
});

describe('videos and channels', () => {
  it('marks a video without channel nor duration as gone, and counts it', () => {
    const data = normalizedFrom(sampleTables());
    const gone = data.videos.find((row) => row.id === videoId(4));
    expect(gone).toMatchObject({ gone: true, channel: null, durationS: null, title: null });
    expect(data.videos.filter((row) => row.gone)).toHaveLength(1);
    expect(data.report).toMatchObject({ goneVideos: 1, goneViewings: 1 });
  });

  it('leaves out videos without viewing and channels without a kept video, and counts them', () => {
    const tables = sampleTables();
    tables.videos?.push(video(9, 1));
    const data = normalizedFrom(tables);
    expect(data.videos.map((row) => row.id)).not.toContain(videoId(9));
    expect(data.channels.map((row) => row.name)).toEqual(['Chaîne 1', 'Chaîne 2']);
    expect(data.report.orphans).toMatchObject({ videosWithoutViewing: 1, channelsWithoutVideo: 1 });
  });

  it('refers to channels by index, sorted by id; takes the name of a video when the channel has none', () => {
    const data = normalizedFrom({
      channels: [channel(2, { name: null }), channel(1)],
      videos: [video(1, 2), video(2, 1)],
      watchEvents: [watch(1, '2025-01-01'), watch(2, '2025-01-02')],
    });
    expect(data.channels.map((row) => row.name)).toEqual(['Chaîne 1', 'Chaîne 2']);
    expect(data.videos.map((row) => row.channel)).toEqual([1, 0]);
  });

  it('precomputes the local day of publication', () => {
    const data = normalizedFrom({
      channels: [channel(1)],
      videos: [video(1, 1, { publishedAt: '2020-01-15T23:30:00.000Z' })],
      watchEvents: [watch(1, '2025-01-01')],
    });
    expect(data.videos[0]).toMatchObject({ publishedDay: '2020-01-16', publishedDayNum: 18_277 });
  });

  it('counts the viewings of a video longer than the default cap', () => {
    expect(normalizedFrom(sampleTables()).report.overCap).toBe(1);
  });
});

describe('duplicates (D-30): counted and reported, not removed', () => {
  it('counts a sync day that is the UTC day of a Takeout viewing', () => {
    const data = normalizedFrom({
      channels: [channel(1)],
      videos: [video(1, 1), video(2, 1)],
      watchEvents: [
        // Watched at 00:30 local on 2 July; the history filed it under 1 July (UTC day).
        watch(1, '2025-07-01T22:30:00.000Z', 'takeout'),
        watch(1, '2025-07-01'),
        // The tracker's viewings do not cover their UTC day: a real viewing the day before.
        watch(2, '2025-07-01T22:30:00.000Z', 'watch_tracker'),
        watch(2, '2025-07-01'),
      ],
    });
    expect(data.report.duplicates).toBe(1);
    expect(data.report.duplicateViewings).toBe(1);
    // Kept: both viewings of each video remain.
    expect(viewingsOf(data, 1).map((viewing) => viewing.day)).toEqual(['2025-07-01', '2025-07-02']);
    expect(data.viewings).toHaveLength(4);
  });

  it('reports none for a clean backup', () => {
    expect(normalizedFrom(sampleTables()).report).toMatchObject({ duplicates: 0, duplicateViewings: 0 });
  });
});

describe('what never leaves the backup', () => {
  it('copies no removal token and no setting of YT-Historian', () => {
    const tables = sampleTables();
    tables.watchEvents?.push(watch(1, '2025-08-01'));
    tables.progressObservations?.push(observation(1, '2025-08-02T10:00:00.000Z', 70));
    const text = JSON.stringify(normalizedFrom(tables));
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text).not.toContain('token');
    expect(text).not.toContain('minPercent');
  });
});

describe('hours dated by "My Activity" (format version 3, D-85)', () => {
  const base = { channels: [channel(1)], videos: [video(1, 1), video(2, 1)] };
  const fromV3 = (watchEvents: ReturnType<typeof watch>[]) =>
    normalizeBackup(parseBackup(backupDocument({ ...base, watchEvents }, { version: 3 })).data, TIME_ZONE);

  it('gives its hour to the viewing, as one exact opening, and counts it in the report', () => {
    const data = fromV3([activity(1, '2025-05-07T18:45:00.000Z', '2025-05-07'), watch(2, '2025-05-07')]);
    expect(viewingsOf(data, 1)).toMatchObject([
      {
        day: '2025-05-07',
        at: '2025-05-07T18:45:00.000Z',
        hour: 20,
        minute: 45,
        opens: 1,
        sources: ['my_activity'],
      },
    ]);
    expect(viewingsOf(data, 2)).toMatchObject([{ at: null, opens: 0 }]);
    expect(data.report).toMatchObject({ viewings: 2, viewingsWithoutHour: 1, hourFromActivity: 1 });
  });

  it('a late-evening viewing the history filed under its UTC day is one viewing of its local day', () => {
    // 01:30 on 8 May in Paris = 23:30 UTC on 7 May; YT-Historian removed the sync day of 7 May it dates.
    const data = fromV3([activity(1, '2025-05-07T23:30:00.000Z', '2025-05-07')]);
    expect(data.viewings).toMatchObject([{ day: '2025-05-08', hour: 1, minute: 30 }]);
    expect(data.report.duplicates).toBe(0);
  });

  it('seen in real use: four days in the history, three hours, four viewings', () => {
    const data = fromV3([
      watch(1, '2025-12-01'),
      activity(1, '2025-12-02T23:55:00.000Z', '2025-12-03'),
      activity(1, '2025-12-01T23:58:00.000Z', '2025-12-02'),
      activity(1, '2025-11-30T18:30:00.000Z', '2025-11-30'),
    ]);
    expect(viewingsOf(data, 1).map((viewing) => [viewing.day, viewing.hour])).toEqual([
      ['2025-11-30', 19],
      ['2025-12-01', null],
      ['2025-12-02', 0],
      ['2025-12-03', 0],
    ]);
    expect(data.report).toMatchObject({ viewings: 4, hourFromActivity: 3, duplicates: 0 });
  });

  it('the tracker and "My Activity" less than an hour apart are one opening (D-35)', () => {
    const data = fromV3([
      watch(1, '2025-05-07T10:00:00.000Z', 'watch_tracker'),
      activity(1, '2025-05-07T10:02:00.000Z', '2025-05-07'),
    ]);
    expect(viewingsOf(data, 1)).toMatchObject([{ opens: 1, sources: ['my_activity', 'watch_tracker'] }]);
    // The hour is the first opening's: the tracker's.
    expect(data.report.hourFromActivity).toBe(0);
  });
});
