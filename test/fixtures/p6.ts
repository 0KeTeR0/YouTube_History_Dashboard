/**
 * The synthetic history of "Mon année YouTube" (P6; D-24, D-25: invented ids and names). The history runs from
 * 2023-03-01 (a first year that starts late) to 2026-12-07, the day of the backup (a year in progress); 2024 is
 * a leap year. Videos of 10 min unless said otherwise.
 *
 * Channel 1: ⚡, 10 videos on 2023-03-01 (the discovery), then 1 in 2024.
 * Channel 2: 2 videos in 2023 (2023-06-01), 4 in 2024 (on 2024-02-29), 3 in 2025, 2 of 20 min in 2026.
 * Channel 3: discovered 2024-05-01, 3 videos; 1 in 2025.
 * Channel 4: 1 video in 2023 (2023-07-01), none in 2024, 5 on 2025-02-10 (back).
 * Channel 5: discovered 2026-02-01, 6 videos that day.
 * Channel 6: 1 video on 2025-12-20, after the 7 December: outside the same days of 2026.
 * Channel 7: discovered 2025-06-01, 2 videos.
 */
import { History } from './p5.ts';

export const P6_TODAY = '2026-12-07';

export function p6History(): History {
  const h = new History();
  h.watchNew(1, '2023-03-01', 10);
  h.watchNew(2, '2023-06-01', 2);
  h.watchNew(4, '2023-07-01', 1);
  h.watchNew(1, '2024-01-15', 1);
  h.watchNew(2, '2024-02-29', 4);
  h.watchNew(3, '2024-05-01', 3);
  h.watchNew(4, '2025-02-10', 5);
  h.watchNew(2, '2025-03-01', 3);
  h.watchNew(3, '2025-04-01', 1);
  h.watchNew(7, '2025-06-01', 2);
  h.watchNew(6, '2025-12-20', 1);
  h.watchNew(5, '2026-02-01', 6);
  h.watchNew(2, '2026-03-01', 2, { durationS: 1200 });
  return h;
}
