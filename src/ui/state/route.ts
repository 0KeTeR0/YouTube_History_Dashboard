/**
 * Routing in the URL's fragment, without dependency (docs/01-ARCHITECTURE.md §2.2, D-22): the current page and
 * the stack of the side panel (drill-down lists, search, cards), so that the browser's Back button and a reload
 * keep them (D-41). Tolerant: an unknown page gives the overview, an invalid panel entry is dropped.
 *
 *   #/channels?detail=year:2022,channel:UC…&video=…   page "channels", panel: detail of 2022 × a channel, then
 *                                                     the card of a video on top
 *   #/time?detail=days:2024-01-01..2024-01-10         page "time", panel: detail of a range of days
 *   #/time?detail=weekday:4,hour:1                    the Fridays (0 = Monday), from 1 h to 2 h
 *   #/time?detail=session:2024-01-01T20:00:00.000Z..2024-01-01T21:10:00.000Z
 *                                                     a session, by the first openings of its first and last
 *                                                     viewings
 *   #/videos?detail=duration:600..900,year:2024       videos of 10 to 15 min watched in 2024 (`..60`: 1 min or
 *                                                     less; `10800..`: more than 3 h); `age:3..7`, `age:..-1`;
 *                                                     `bar:..10`, `bar:10..20`
 *   #/channels?detail=discovered:2021-01-01..2021-12-31
 *                                                     the channels discovered in 2021
 *   #/relationship?detail=badge:crush                 the channels with the badge ⚡ (D-66)
 *   #/relationship?detail=lifespan:0..0               the relationships of a single day (`lifespan:1826..`: 5
 *                                                     years or more)
 *   #/relationship?detail=path:cascade,discovered:2021-01-01..2021-12-31
 *                                                     the channels discovered in a cascade in 2021 (D-69)
 *   #/topics?detail=category:20,year:2024             Data API (P7): a category, a topic (`topic:Humour`), a
 *                                                     language (`language:fr`), current views (`views:..999`),
 *                                                     subscribers (`subscribers:1000..9999`, `hidden:subscribers`)
 */
import { type Slice, SliceSchema } from '../../core/query/index.ts';

export const PAGES = ['overview', 'time', 'channels', 'relationship', 'videos', 'year', 'topics'] as const;
export type PageId = (typeof PAGES)[number];

export type PanelEntry =
  | { kind: 'detail'; slices: Slice[] }
  | { kind: 'search'; query: string }
  | { kind: 'channel'; channelId: string }
  | { kind: 'video'; videoId: string };

export type Route = { page: PageId; panel: PanelEntry[] };

export const HOME: Route = { page: 'overview', panel: [] };

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `min..max` of a range of values, an absent bound left empty. */
const encodeRange = (range: { min: number | null; max: number | null }) =>
  `${range.min ?? ''}..${range.max ?? ''}`;

const NUMBER = /^-?\d+(\.\d+)?$/;

/** The bounds of `min..max` (an empty bound: null); null when it is not two numbers or empties. */
function decodeRange(value: string): { min: number | null; max: number | null } | null {
  const [min, max, ...rest] = value.split('..');
  if (rest.length > 0 || min === undefined || max === undefined) return null;
  if ((min !== '' && !NUMBER.test(min)) || (max !== '' && !NUMBER.test(max))) return null;
  return { min: min === '' ? null : Number(min), max: max === '' ? null : Number(max) };
}

/** `kind:value` of a slice, as written in the URL. */
export function encodeSlice(slice: Slice): string {
  switch (slice.kind) {
    case 'day':
      return `day:${slice.day}`;
    case 'week':
      return `week:${slice.monday}`;
    case 'month':
      return `month:${slice.year}-${pad2(slice.month)}`;
    case 'year':
      return `year:${slice.year}`;
    case 'channel':
      return `channel:${slice.channelId}`;
    case 'video':
      return `video:${slice.videoId}`;
    case 'days':
      return `days:${slice.from}..${slice.to}`;
    case 'hour':
      return `hour:${slice.hour}`;
    case 'weekday':
      return `weekday:${slice.weekday}`;
    case 'session':
      return `session:${slice.from}..${slice.to}`;
    case 'duration':
    case 'age':
    case 'bar':
      return `${slice.kind}:${encodeRange(slice)}`;
    case 'discovered':
      return `discovered:${slice.from}..${slice.to}`;
    case 'badge':
      return `badge:${slice.badge}`;
    case 'lifespan':
      return `lifespan:${encodeRange(slice)}`;
    case 'path':
      return `path:${slice.how}`;
    case 'category':
      return `category:${slice.category}`;
    case 'topic':
      return `topic:${slice.topic}`;
    case 'language':
      return `language:${slice.language}`;
    case 'views':
    case 'subscribers':
      return `${slice.kind}:${encodeRange(slice)}`;
    case 'hidden':
      return `hidden:${slice.what}`;
  }
}

/** The slice of `kind:value`; null when invalid. */
export function decodeSlice(text: string): Slice | null {
  const colon = text.indexOf(':');
  if (colon < 0) return null;
  const kind = text.slice(0, colon);
  const value = text.slice(colon + 1);
  let candidate: unknown;
  switch (kind) {
    case 'day':
      candidate = { kind, day: value };
      break;
    case 'week':
      candidate = { kind, monday: value };
      break;
    case 'month': {
      const match = /^(\d{4})-(\d{2})$/.exec(value);
      candidate = match === null ? null : { kind, year: Number(match[1]), month: Number(match[2]) };
      break;
    }
    case 'year':
      candidate = /^\d{4}$/.test(value) ? { kind, year: Number(value) } : null;
      break;
    case 'channel':
      candidate = { kind, channelId: value };
      break;
    case 'video':
      candidate = { kind, videoId: value };
      break;
    case 'days':
    case 'session':
    case 'discovered': {
      const [from, to, ...rest] = value.split('..');
      candidate = rest.length === 0 && to !== undefined ? { kind, from, to } : null;
      break;
    }
    case 'hour':
      candidate = /^\d{1,2}$/.test(value) ? { kind, hour: Number(value) } : null;
      break;
    case 'weekday':
      candidate = /^\d$/.test(value) ? { kind, weekday: Number(value) } : null;
      break;
    case 'duration':
    case 'age':
    case 'bar':
    case 'lifespan':
    case 'views':
    case 'subscribers': {
      const range = decodeRange(value);
      candidate = range === null ? null : { kind, ...range };
      break;
    }
    case 'badge':
      candidate = { kind, badge: value };
      break;
    case 'path':
      candidate = { kind, how: value };
      break;
    case 'category':
      candidate = { kind, category: value };
      break;
    case 'topic':
      candidate = { kind, topic: value };
      break;
    case 'language':
      candidate = { kind, language: value };
      break;
    case 'hidden':
      candidate = { kind, what: value };
      break;
    default:
      return null;
  }
  const parsed = SliceSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

function entryParam(entry: PanelEntry): [string, string] {
  switch (entry.kind) {
    case 'detail':
      return ['detail', entry.slices.map(encodeSlice).join(',')];
    case 'search':
      return ['search', entry.query];
    case 'channel':
      return ['channel', entry.channelId];
    case 'video':
      return ['video', entry.videoId];
  }
}

function parseEntry(key: string, value: string): PanelEntry | null {
  switch (key) {
    case 'detail': {
      const slices = value.split(',').map(decodeSlice);
      if (slices.length === 0 || slices.some((slice) => slice === null)) return null;
      return { kind: 'detail', slices: slices as Slice[] };
    }
    case 'search':
      return value.trim() === '' ? null : { kind: 'search', query: value };
    case 'channel':
      return SliceSchema.safeParse({ kind: 'channel', channelId: value }).success
        ? { kind: 'channel', channelId: value }
        : null;
    case 'video':
      return SliceSchema.safeParse({ kind: 'video', videoId: value }).success
        ? { kind: 'video', videoId: value }
        : null;
    default:
      return null;
  }
}

/** The fragment of a route, `#/page` then the panel's entries in order. */
export function formatRoute(route: Route): string {
  const params = new URLSearchParams(route.panel.map(entryParam));
  const query = params.toString();
  return `#/${route.page}${query === '' ? '' : `?${query}`}`;
}

/** The route of a fragment (with or without its `#`). */
export function parseRoute(hash: string): Route {
  const text = hash.startsWith('#') ? hash.slice(1) : hash;
  const path = text.startsWith('/') ? text.slice(1) : text;
  const question = path.indexOf('?');
  const name = question < 0 ? path : path.slice(0, question);
  const page = (PAGES as readonly string[]).includes(name) ? (name as PageId) : 'overview';
  const panel: PanelEntry[] = [];
  if (question >= 0) {
    for (const [key, value] of new URLSearchParams(path.slice(question + 1))) {
      const entry = parseEntry(key, value);
      if (entry !== null) panel.push(entry);
    }
  }
  return { page, panel };
}
