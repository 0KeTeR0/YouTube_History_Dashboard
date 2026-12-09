/**
 * The `api` fields of the dataset (docs/01-ARCHITECTURE.md §6.2, P7, D-81, D-82), read from the cache of the
 * Data API: views, likes, category, topics and language of the videos; subscribers, catalogue, views, topics and
 * country of the channels; the tables of the categories and topics they refer to; the counts of the report.
 * The fields of the backup are never changed (D-81). Pure.
 */
import type {
  DatasetCategory,
  DatasetChannel,
  DatasetChannelApi,
  DatasetReport,
  DatasetTopic,
  DatasetVideo,
  DatasetVideoApi,
} from '../core/dataset.ts';
import { localDay } from '../core/time.ts';
import type { ApiCache } from './api-cache.ts';
import type { ApiChannel, ApiVideo } from './data-api.ts';

/**
 * The seven broad themes of YouTube's topics and the precise topics it uses, by the name of their Wikipedia
 * article (`topicDetails.topicCategories`), with a French label (D-82). Any other article keeps its own name.
 */
const BROAD_TOPICS: Record<string, string> = {
  Music: 'Musique',
  Video_game_culture: 'Jeux vidéo',
  Sport: 'Sport',
  Entertainment: 'Divertissement',
  'Lifestyle_(sociology)': 'Mode de vie',
  Society: 'Société',
  Knowledge: 'Savoir',
};

const TOPIC_LABELS: Record<string, string> = {
  // Music
  Christian_music: 'Musique chrétienne',
  Classical_music: 'Musique classique',
  Country_music: 'Country',
  Electronic_music: 'Musique électronique',
  Hip_hop_music: 'Hip-hop',
  Independent_music: 'Musique indépendante',
  Jazz: 'Jazz',
  Music_of_Asia: "Musique d'Asie",
  Music_of_Latin_America: "Musique d'Amérique latine",
  Pop_music: 'Pop',
  Reggae: 'Reggae',
  Rhythm_and_blues: 'R&B',
  Rock_music: 'Rock',
  Soul_music: 'Soul',
  // Gaming
  Action_game: "Jeux d'action",
  'Action-adventure_game': "Jeux d'action-aventure",
  Casual_game: 'Jeux occasionnels',
  Music_video_game: 'Jeux musicaux',
  Puzzle_video_game: 'Jeux de réflexion',
  Racing_video_game: 'Jeux de course',
  'Role-playing_video_game': 'Jeux de rôle',
  Simulation_video_game: 'Jeux de simulation',
  Sports_game: 'Jeux de sport',
  Strategy_video_game: 'Jeux de stratégie',
  // Sports
  American_football: 'Football américain',
  Association_football: 'Football',
  Baseball: 'Baseball',
  Basketball: 'Basket-ball',
  Boxing: 'Boxe',
  Cricket: 'Cricket',
  Golf: 'Golf',
  Ice_hockey: 'Hockey sur glace',
  Mixed_martial_arts: 'Arts martiaux mixtes',
  Motorsport: 'Sport automobile',
  Physical_fitness: 'Forme physique',
  Professional_wrestling: 'Catch',
  Tennis: 'Tennis',
  Volleyball: 'Volley-ball',
  // Entertainment
  Film: 'Cinéma',
  Humour: 'Humour',
  Performing_arts: 'Arts du spectacle',
  Television_program: 'Télévision',
  // Lifestyle
  Fashion: 'Mode',
  Food: 'Cuisine',
  Hobby: 'Loisirs',
  Pet: 'Animaux de compagnie',
  Physical_attractiveness: 'Beauté',
  Technology: 'Technologie',
  Tourism: 'Tourisme',
  Vehicle: 'Véhicules',
  // Society
  Business: 'Économie',
  Health: 'Santé',
  Military: 'Armée',
  Politics: 'Politique',
  Religion: 'Religion',
};

/** The id of a topic from its Wikipedia address: the article's name, decoded, its commas encoded. */
export function topicId(url: string): string | null {
  const marker = '/wiki/';
  const at = url.indexOf(marker);
  if (at < 0) return null;
  let name = url.slice(at + marker.length);
  try {
    name = decodeURIComponent(name);
  } catch {
    // Keep the raw name.
  }
  const id = name.replaceAll(',', '%2C').trim();
  return id === '' || /\s/.test(id) ? null : id;
}

export function topicLabel(id: string): { label: string; broad: boolean } {
  const broad = BROAD_TOPICS[id];
  if (broad !== undefined) return { label: broad, broad: true };
  return { label: TOPIC_LABELS[id] ?? id.replaceAll('%2C', ',').replaceAll('_', ' '), broad: false };
}

/**
 * The main subtag of a language tag ('fr-CA' → 'fr'); null for an undetermined or malformed one. 'zxx' (no
 * linguistic content) is kept: "sans paroles" (D-82).
 */
export function mainLanguage(tag: string | undefined): string | null {
  if (tag === undefined) return null;
  const main = tag.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  if (!/^[a-z]{2,3}$/.test(main) || main === 'und' || main === 'mul' || main === 'mis') return null;
  return main;
}

/** The language of a video: the spoken one, else the one of its title (D-82). */
export function videoLanguage(item: ApiVideo): string | null {
  return mainLanguage(item.snippet?.defaultAudioLanguage) ?? mainLanguage(item.snippet?.defaultLanguage);
}

const count = (value: string | undefined): number | null => (value === undefined ? null : Number(value));

const topicUrls = (item: ApiVideo | ApiChannel): string[] => item.topicDetails?.topicCategories ?? [];

type BaseVideo = Omit<DatasetVideo, 'api'>;
type BaseChannel = Omit<DatasetChannel, 'api'>;

export type ApiFields = {
  videos: DatasetVideo[];
  channels: DatasetChannel[];
  categories: DatasetCategory[];
  topics: DatasetTopic[];
  report: DatasetReport['api'];
};

/**
 * The videos and channels with their `api` field, from what the cache holds; gone videos are never asked
 * (D-80): their field stays null unless the cache knows them anyway.
 */
export function apiFields(
  videos: readonly BaseVideo[],
  channels: readonly BaseChannel[],
  cache: ApiCache,
  timeZone: string,
): ApiFields {
  // Tables first: the categories and topics in use, in the order of their ids.
  const categoryIds = new Set<string>();
  const topicIds = new Set<string>();
  const addTopics = (item: ApiVideo | ApiChannel) => {
    for (const url of topicUrls(item)) {
      const id = topicId(url);
      if (id !== null) topicIds.add(id);
    }
  };
  for (const video of videos) {
    const entry = cache.videos.get(video.id);
    if (entry?.found !== true) continue;
    const category = entry.item.snippet?.categoryId;
    if (category !== undefined && /^\d+$/.test(category)) categoryIds.add(category);
    addTopics(entry.item);
  }
  for (const channel of channels) {
    const entry = cache.channels.get(channel.id);
    if (entry?.found === true) addTopics(entry.item);
  }
  const categoryCounts = { found: 0, missing: 0, pending: 0 };
  const categories: DatasetCategory[] = [...categoryIds]
    .sort((a, b) => Number(a) - Number(b))
    .map((id) => {
      const entry = cache.categories.get(id);
      if (entry === undefined) categoryCounts.pending++;
      else if (entry.found) categoryCounts.found++;
      else categoryCounts.missing++;
      return { id, name: entry?.found === true ? (entry.item.snippet?.title ?? null) : null };
    });
  const topics: DatasetTopic[] = [...topicIds].sort().map((id) => ({ id, ...topicLabel(id) }));
  const categoryIndex = new Map(categories.map((category, index) => [category.id, index]));
  const topicIndex = new Map(topics.map((topic, index) => [topic.id, index]));
  const topicsOf = (item: ApiVideo | ApiChannel) =>
    [
      ...new Set(
        topicUrls(item)
          .map((url) => topicIndex.get(topicId(url) ?? ''))
          .filter((index): index is number => index !== undefined),
      ),
    ].sort((a, b) => a - b);

  let fetchedFrom: string | null = null;
  let fetchedTo: string | null = null;
  const dayOf = (fetchedAt: string) => {
    const day = localDay(fetchedAt, timeZone);
    if (fetchedFrom === null || day < fetchedFrom) fetchedFrom = day;
    if (fetchedTo === null || day > fetchedTo) fetchedTo = day;
    return day;
  };

  const videoCounts = { found: 0, missing: 0, pending: 0 };
  const withApiVideos = videos.map((video): DatasetVideo => {
    const entry = cache.videos.get(video.id);
    let api: DatasetVideoApi | null = null;
    if (entry === undefined) {
      if (!video.gone) videoCounts.pending++;
    } else if (!entry.found) {
      videoCounts.missing++;
      api = { found: false, fetchedDay: dayOf(entry.fetchedAt) };
    } else {
      videoCounts.found++;
      const { item } = entry;
      const category = item.snippet?.categoryId;
      api = {
        found: true,
        fetchedDay: dayOf(entry.fetchedAt),
        views: count(item.statistics?.viewCount),
        likes: count(item.statistics?.likeCount),
        category: category === undefined ? null : (categoryIndex.get(category) ?? null),
        topics: topicsOf(item),
        language: videoLanguage(item),
      };
    }
    return { ...video, api };
  });

  const channelCounts = { found: 0, missing: 0, pending: 0 };
  const withApiChannels = channels.map((channel): DatasetChannel => {
    const entry = cache.channels.get(channel.id);
    let api: DatasetChannelApi | null = null;
    if (entry === undefined) channelCounts.pending++;
    else if (!entry.found) {
      channelCounts.missing++;
      api = { found: false, fetchedDay: dayOf(entry.fetchedAt) };
    } else {
      channelCounts.found++;
      const { item } = entry;
      const hidden = item.statistics?.hiddenSubscriberCount === true;
      const country = item.snippet?.country?.toUpperCase();
      api = {
        found: true,
        fetchedDay: dayOf(entry.fetchedAt),
        subscribers: hidden ? null : count(item.statistics?.subscriberCount),
        hiddenSubscribers: hidden,
        videoCount: count(item.statistics?.videoCount),
        views: count(item.statistics?.viewCount),
        topics: topicsOf(item),
        country: country !== undefined && /^[A-Z]{2}$/.test(country) ? country : null,
      };
    }
    return { ...channel, api };
  });

  return {
    videos: withApiVideos,
    channels: withApiChannels,
    categories,
    topics,
    report: {
      videos: videoCounts,
      channels: channelCounts,
      categories: categoryCounts,
      fetchedFrom,
      fetchedTo,
    },
  };
}
