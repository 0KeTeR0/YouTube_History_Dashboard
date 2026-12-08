/**
 * The synthetic dataset of the channels and videos pages (P4; D-24, D-25: invented ids and names). Backup of
 * 2026-12-07: the history runs from 2021-12-31 to that day. Watches at noon UTC (the same local day).
 *
 * Channel 1: video 1 (10 min) on 2022-05-10, 2023-06-01 and 2023-06-02 (bar 90 on the last one); video 2 (10 min)
 *   on 2023-06-01 and 2024-02-02 (bar 89 on the last one); video 3 (30 s) on 2022-05-11.
 * Channel 2: video 4 (20 min) on 2022-05-10 (bar 20); video 5 (4 h, over the cap) on 2024-02-01; video 6 (10 min,
 *   published 2023-03-05) watched on 2023-03-03, before its publication (bar 30).
 * Channel 3: video 7 (5 min, published 2010-05-05) on 2024-01-10 (bar 60).
 * Channel 4: video 9 (30 s) on 2021-12-31, its discovery; video 10 (10 min) on 2022-01-02.
 * Video 8: gone, on 2024-01-10 (bar 10).
 * Videos are published on 2020-01-15 unless said otherwise.
 */
import type { Dataset } from '../../src/core/dataset.ts';
import { channel, observation, video, watch } from './backup.ts';
import { datasetFrom } from './dataset.ts';

const noon = (day: string) => `${day}T12:00:00.000Z`;
const later = (day: string) => `${day}T13:00:00.000Z`;

export function p4Dataset(): Dataset {
  return datasetFrom({
    channels: [channel(1), channel(2), channel(3), channel(4)],
    videos: [
      video(1, 1),
      video(2, 1),
      video(3, 1, { durationS: 30 }),
      video(4, 2, { durationS: 1200 }),
      video(5, 2, { durationS: 4 * 3600 }),
      video(6, 2, { publishedAt: '2023-03-05T10:00:00.000Z' }),
      video(7, 3, { durationS: 300, publishedAt: '2010-05-05T10:00:00.000Z' }),
      video(8, null),
      video(9, 4, { durationS: 30 }),
      video(10, 4),
    ],
    watchEvents: [
      watch(9, noon('2021-12-31')),
      watch(10, noon('2022-01-02')),
      watch(1, noon('2022-05-10')),
      watch(4, noon('2022-05-10')),
      watch(3, noon('2022-05-11')),
      watch(6, noon('2023-03-03')),
      watch(1, noon('2023-06-01')),
      watch(2, noon('2023-06-01')),
      watch(1, noon('2023-06-02')),
      watch(7, noon('2024-01-10')),
      watch(8, noon('2024-01-10')),
      watch(5, noon('2024-02-01')),
      watch(2, noon('2024-02-02')),
    ],
    progressObservations: [
      observation(4, later('2022-05-10'), 20),
      observation(6, later('2023-03-03'), 30),
      observation(1, later('2023-06-02'), 90),
      observation(7, later('2024-01-10'), 60),
      observation(8, later('2024-01-10'), 10),
      observation(2, later('2024-02-02'), 89),
    ],
  });
}
