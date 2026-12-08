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

  it.each([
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
