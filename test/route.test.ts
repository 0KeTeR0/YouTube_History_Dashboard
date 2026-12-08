// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import { createAppState } from '../src/ui/state/app-state.ts';
import { connectBrowser } from '../src/ui/state/browser.ts';
import { decodeSlice, encodeSlice, formatRoute, parseRoute, type Route } from '../src/ui/state/route.ts';
import { channelId, videoId } from './fixtures/backup.ts';

/** Routing in the URL's fragment (D-22, D-41): page and stack of the side panel. */
describe('slices in the URL', () => {
  const slices: Slice[] = [
    { kind: 'day', day: '2024-03-12' },
    { kind: 'week', monday: '2024-03-11' },
    { kind: 'month', year: 2024, month: 3 },
    { kind: 'year', year: 2024 },
    { kind: 'channel', channelId: channelId(7) },
    { kind: 'video', videoId: videoId(9) },
    { kind: 'days', from: '2024-01-01', to: '2024-01-10' },
    { kind: 'days', from: '2024-01-01', to: '2024-01-01' },
    { kind: 'hour', hour: 0 },
    { kind: 'hour', hour: 23 },
    { kind: 'weekday', weekday: 0 },
    { kind: 'weekday', weekday: 6 },
    { kind: 'session', from: '2024-01-01T20:00:00.000Z', to: '2024-01-01T21:10:00.000Z' },
    { kind: 'session', from: '2024-01-01T20:00:00.000Z', to: '2024-01-01T20:00:00.000Z' },
    { kind: 'duration', min: null, max: 60 },
    { kind: 'duration', min: 600, max: 900 },
    { kind: 'duration', min: 10_800, max: null },
    { kind: 'age', min: null, max: -1 },
    { kind: 'age', min: 0, max: 0 },
    { kind: 'age', min: 1827, max: null },
    { kind: 'bar', min: null, max: 10 },
    { kind: 'bar', min: 90, max: 100 },
    { kind: 'bar', min: 12.5, max: 37.5 },
    { kind: 'discovered', from: '2021-01-01', to: '2021-12-31' },
    { kind: 'badge', badge: 'crush' },
    { kind: 'badge', badge: 'catchUp' },
    { kind: 'lifespan', min: 0, max: 0 },
    { kind: 'lifespan', min: 30, max: 89 },
    { kind: 'lifespan', min: 1826, max: null },
    { kind: 'path', how: 'cascade' },
    { kind: 'path', how: 'noHour' },
  ];

  it.each(slices)('round-trips %o', (slice) => {
    expect(decodeSlice(encodeSlice(slice))).toEqual(slice);
  });

  it('writes months with two digits, ranges of days with two dots', () => {
    expect(encodeSlice({ kind: 'month', year: 2024, month: 3 })).toBe('month:2024-03');
    expect(encodeSlice({ kind: 'days', from: '2024-01-01', to: '2024-01-10' })).toBe(
      'days:2024-01-01..2024-01-10',
    );
  });

  it('writes ranges of values with an empty side for a missing bound (P4)', () => {
    expect(encodeSlice({ kind: 'duration', min: 600, max: 900 })).toBe('duration:600..900');
    expect(encodeSlice({ kind: 'duration', min: 10_800, max: null })).toBe('duration:10800..');
    expect(encodeSlice({ kind: 'age', min: null, max: -1 })).toBe('age:..-1');
    expect(encodeSlice({ kind: 'bar', min: null, max: 10 })).toBe('bar:..10');
    expect(encodeSlice({ kind: 'discovered', from: '2021-01-01', to: '2021-12-31' })).toBe(
      'discovered:2021-01-01..2021-12-31',
    );
  });

  it('writes badges and discovery paths by their id, lifespans as a range of days (P5)', () => {
    expect(encodeSlice({ kind: 'badge', badge: 'heart' })).toBe('badge:heart');
    expect(encodeSlice({ kind: 'lifespan', min: 1826, max: null })).toBe('lifespan:1826..');
    expect(encodeSlice({ kind: 'path', how: 'known' })).toBe('path:known');
  });

  it('writes hours and days of the week as numbers, sessions as two instants', () => {
    expect(encodeSlice({ kind: 'hour', hour: 1 })).toBe('hour:1');
    expect(encodeSlice({ kind: 'weekday', weekday: 4 })).toBe('weekday:4');
    expect(
      encodeSlice({ kind: 'session', from: '2024-01-01T20:00:00.000Z', to: '2024-01-01T21:10:00.000Z' }),
    ).toBe('session:2024-01-01T20:00:00.000Z..2024-01-01T21:10:00.000Z');
  });

  it.each([
    'hour:24',
    'hour:-1',
    'hour:1.5',
    'hour:',
    'weekday:7',
    'weekday:lundi',
    'session:2024-01-01T21:10:00.000Z..2024-01-01T20:00:00.000Z',
    'session:2024-01-01T20:00:00.000Z',
    'session:2024-01-01..2024-01-02',
    'session:a..b',
    'day:2024-13-40',
    'month:2024-13',
    'year:24',
    'channel:not-a-channel',
    'video:short',
    'badge:x',
    'days:2024-01-10..2024-01-01',
    'days:2024-01-01',
    'days:2024-01-01..2024-01-02..2024-01-03',
    'days:a..b',
    'duration:..',
    'duration:900..600',
    'duration:600..600',
    'duration:-5..60',
    'duration:1e3..',
    'duration:60',
    'duration:1..2..3',
    'age:7..3',
    'age:1.5..3',
    'bar:..120',
    'bar:abc..10',
    'discovered:2021-12-31..2021-01-01',
    'discovered:2021',
    'badge:',
    'badge:Coup de foudre',
    'lifespan:..',
    'lifespan:-1..3',
    'lifespan:7..3',
    'lifespan:1.5..3',
    'path:',
    'path:somewhere',
    'nocolon',
  ])('refuses %s', (text) => {
    expect(decodeSlice(text)).toBeNull();
  });
});

describe('routes', () => {
  it('reads an empty fragment as the overview', () => {
    expect(parseRoute('')).toEqual({ page: 'overview', panel: [] });
    expect(parseRoute('#')).toEqual({ page: 'overview', panel: [] });
    expect(parseRoute('#/nowhere')).toEqual({ page: 'overview', panel: [] });
  });

  it('round-trips a page and a stacked panel', () => {
    const route: Route = {
      page: 'channels',
      panel: [
        {
          kind: 'detail',
          slices: [
            { kind: 'year', year: 2022 },
            { kind: 'channel', channelId: channelId(1) },
          ],
        },
        { kind: 'search', query: 'café & thé ?' },
        {
          kind: 'detail',
          slices: [
            { kind: 'channel', channelId: channelId(4) },
            { kind: 'days', from: '2024-01-01', to: '2024-03-31' },
          ],
        },
        { kind: 'channel', channelId: channelId(2) },
        { kind: 'video', videoId: videoId(3) },
      ],
    };
    const hash = formatRoute(route);
    expect(hash.startsWith('#/channels?detail=')).toBe(true);
    expect(parseRoute(hash)).toEqual(route);
  });

  it('formats a page without panel without query', () => {
    expect(formatRoute({ page: 'videos', panel: [] })).toBe('#/videos');
  });

  it('round-trips the slices of hours: a cell of the map, a session', () => {
    const route: Route = {
      page: 'time',
      panel: [
        {
          kind: 'detail',
          slices: [
            { kind: 'weekday', weekday: 5 },
            { kind: 'hour', hour: 1 },
          ],
        },
        {
          kind: 'detail',
          slices: [{ kind: 'session', from: '2024-01-01T23:50:00.000Z', to: '2024-01-02T00:40:00.000Z' }],
        },
      ],
    };
    const hash = formatRoute(route);
    expect(hash).toContain('detail=weekday%3A5%2Chour%3A1');
    expect(parseRoute(hash)).toEqual(route);
    // Written by hand, unencoded, it reads the same.
    expect(parseRoute('#/time?detail=weekday:5,hour:1').panel).toEqual([route.panel[0]]);
  });

  it('drops invalid entries and keeps the valid ones in order', () => {
    const route = parseRoute(
      `#/videos?video=bad&channel=${channelId(1)}&detail=year:20&search=&detail=year:2021`,
    );
    expect(route).toEqual({
      page: 'videos',
      panel: [
        { kind: 'channel', channelId: channelId(1) },
        { kind: 'detail', slices: [{ kind: 'year', year: 2021 }] },
      ],
    });
  });
});

describe('panel navigation', () => {
  it('opens, stacks, pops and closes', () => {
    const state = createAppState({ storage: null, hash: '#/videos' });
    state.openPanel({ kind: 'detail', slices: [{ kind: 'year', year: 2024 }] });
    state.pushPanel({ kind: 'video', videoId: videoId(1) });
    expect(state.route.value.panel.map((entry) => entry.kind)).toEqual(['detail', 'video']);
    state.popPanel();
    expect(state.route.value.panel.map((entry) => entry.kind)).toEqual(['detail']);
    state.openPanel({ kind: 'channel', channelId: channelId(1) });
    expect(state.route.value.panel.map((entry) => entry.kind)).toEqual(['channel']);
    state.closePanel();
    expect(state.route.value).toEqual({ page: 'videos', panel: [] });
    state.openPanel({ kind: 'search', query: 'x' });
    state.goTo('channels');
    expect(state.route.value).toEqual({ page: 'channels', panel: [] });
  });
});

describe('the route follows the fragment both ways', () => {
  let disconnect = () => {};
  afterEach(() => disconnect());

  it('writes the route to the fragment and reads it back on hashchange', async () => {
    window.location.hash = '';
    const state = createAppState({ storage: null, hash: window.location.hash });
    disconnect = connectBrowser(state, window);
    expect(window.location.hash).toBe('#/overview');
    state.goTo('channels');
    expect(window.location.hash).toBe('#/channels');
    window.location.hash = `#/videos?video=${videoId(4)}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(state.route.value).toEqual({ page: 'videos', panel: [{ kind: 'video', videoId: videoId(4) }] });
  });

  it('puts the theme on <html>', () => {
    const state = createAppState({ storage: null });
    disconnect = connectBrowser(state, window);
    state.setTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    state.setTheme('system');
    expect(document.documentElement.dataset.theme).toBe('system');
  });
});
