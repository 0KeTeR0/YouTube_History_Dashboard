/**
 * The synthetic dataset of the Data API's figures (P7; D-24, D-25: invented ids, names and numbers), with a cache
 * of the API already filled. Backup of 2026-12-07; watches at noon UTC; videos of 10 min.
 *
 * Channel 1 (10 000 subscribers, 4 videos today): video 1 (500 views, "Jeux vidéo", topics Video_game_culture +
 *   Action_game, spoken French) on 2024-03-10 and 2024-03-11; video 2 (50 000 views, "Divertissement", topics
 *   Entertainment + Humour, title in English) on 2025-01-05, bar 95; video 8, unknown to the API, on 2025-05-01.
 * Channel 2 (subscribers hidden, 100 videos today): video 3 (2 million views, "Jeux vidéo", no language) on
 *   2025-02-01.
 * Channel 3 (2 million subscribers, 1 video today): video 4 (8 000 views, "Musique", topics Music + Pop_music,
 *   without speech) on 2025-03-01, bar 95; video 5 (150 million views, "Musique", topic Music, spoken English)
 *   on 2025-03-02.
 * Channel 4: not asked yet; video 6 on 2025-04-01.
 * Channel 5: unknown to the API; video 9 (3 000 views, "Divertissement", no language) on 2025-06-01, no bar.
 * Video 7: gone, on 2025-04-02.
 */
import type { Dataset } from '../../src/core/dataset.ts';
import { channel, channelId, observation, video, videoId, watch } from './backup.ts';
import { apiCategory, apiChannel, apiVideo, cacheOf } from './data-api.ts';
import { datasetFrom } from './dataset.ts';

const noon = (day: string) => `${day}T12:00:00.000Z`;
const later = (day: string) => `${day}T13:00:00.000Z`;

export const P7_FETCHED = '2026-12-07T18:00:00.000Z';

export function p7Dataset(): Dataset {
  return datasetFrom(
    {
      channels: [channel(1), channel(2), channel(3), channel(4), channel(5)],
      videos: [
        video(1, 1),
        video(2, 1),
        video(3, 2),
        video(4, 3),
        video(5, 3),
        video(6, 4),
        video(7, null),
        video(8, 1),
        video(9, 5),
      ],
      watchEvents: [
        watch(1, noon('2024-03-10')),
        watch(1, noon('2024-03-11')),
        watch(2, noon('2025-01-05')),
        watch(3, noon('2025-02-01')),
        watch(4, noon('2025-03-01')),
        watch(5, noon('2025-03-02')),
        watch(6, noon('2025-04-01')),
        watch(7, noon('2025-04-02')),
        watch(8, noon('2025-05-01')),
        watch(9, noon('2025-06-01')),
      ],
      progressObservations: [
        observation(2, later('2025-01-05'), 95),
        observation(4, later('2025-03-01'), 95),
      ],
    },
    cacheOf(
      {
        videos: [
          apiVideo(1, {
            views: 500,
            category: '20',
            topics: ['Video_game_culture', 'Action_game'],
            audio: 'fr-FR',
          }),
          apiVideo(2, { views: 50_000, category: '24', topics: ['Entertainment', 'Humour'], language: 'en' }),
          apiVideo(3, { channel: 2, views: 2_000_000, category: '20', topics: ['Video_game_culture'] }),
          apiVideo(4, {
            channel: 3,
            views: 8000,
            category: '10',
            topics: ['Music', 'Pop_music'],
            audio: 'zxx',
          }),
          apiVideo(5, { channel: 3, views: 150_000_000, category: '10', topics: ['Music'], audio: 'en-US' }),
          apiVideo(9, { channel: 5, views: 3000, category: '24', topics: [] }),
        ],
        channels: [
          apiChannel(1, { subscribers: 10_000, videoCount: 4, country: 'FR' }),
          apiChannel(2, { subscribers: null, videoCount: 100 }),
          apiChannel(3, { subscribers: 2_000_000, videoCount: 1 }),
        ],
        categories: [
          apiCategory('10', 'Musique'),
          apiCategory('20', 'Jeux vidéo'),
          apiCategory('24', 'Divertissement'),
        ],
        missingVideos: [videoId(8)],
        missingChannels: [channelId(5)],
      },
      P7_FETCHED,
    ),
  );
}
