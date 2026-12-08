/**
 * The side panel (docs/05-CATALOGUE.md §2, D-41): the drill-down list of a slice, the search results and the
 * cards, stacked; the stack lives in the URL's fragment (Back button, reload). Over the page, without blocking
 * it: the filters of the side bar still apply. Échap closes it.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { applySlices, keyFigures } from '../../core/query/index.ts';
import { activePills } from '../components/pills.ts';
import { formatNumber, formatWatched, plural } from '../format.ts';
import { entryLabel, sliceLabel } from '../labels.ts';
import { ChannelList, VideoList } from '../lists/Lists.tsx';
import { useAppState, useData } from '../state/context.ts';
import { formatRoute, type PanelEntry } from '../state/route.ts';
import { ChannelCard, VideoCard } from './Cards.tsx';

function Tabs(props: {
  tab: 'videos' | 'channels';
  onTab: (tab: 'videos' | 'channels') => void;
  videos: string;
  channels: string;
}) {
  return (
    <div class="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={props.tab === 'videos'}
        onClick={() => props.onTab('videos')}
      >
        {props.videos}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={props.tab === 'channels'}
        onClick={() => props.onTab('channels')}
      >
        {props.channels}
      </button>
    </div>
  );
}

function DetailPanel(props: { entry: Extract<PanelEntry, { kind: 'detail' }> }) {
  const state = useAppState();
  const data = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const filterCount = activePills(state.watchTime.value, state.filters.value).length;
  const badges = state.badges.value;
  // The discovery paths are computed only for a slice that needs them (lazy signal).
  const paths = props.entry.slices.some((slice) => slice.kind === 'path') ? state.paths.value : null;
  const subset = useMemo(
    () => applySlices(data.prepared, selection, props.entry.slices, { badges, paths }),
    [data, selection, props.entry, badges, paths],
  );
  const figures = useMemo(() => keyFigures(data.prepared, subset, watched), [data, subset, watched]);
  const [tab, setTab] = useState<'videos' | 'channels'>('videos');
  return (
    <>
      <div class="chips">
        {props.entry.slices.map((slice) => (
          <span class="chip" key={JSON.stringify(slice)}>
            {sliceLabel(slice, data.dataset)}
          </span>
        ))}
        {filterCount > 0 ? <span class="chip">+ filtres actifs ({filterCount})</span> : null}
      </div>
      <div class="summary num">
        {plural(figures.viewings, 'visionnage', 'visionnages')} · {plural(figures.videos, 'vidéo', 'vidéos')}{' '}
        · {formatWatched(figures.watchedS)} · {plural(figures.channels, 'chaîne', 'chaînes')}
      </div>
      <Tabs
        tab={tab}
        onTab={setTab}
        videos={`Vidéos (${formatNumber(figures.videos)})`}
        channels={`Chaînes (${formatNumber(figures.channels)})`}
      />
      {tab === 'videos' ? (
        <VideoList indices={subset} compact onOpen="push" />
      ) : (
        <ChannelList indices={subset} compact onOpen="push" />
      )}
    </>
  );
}

function SearchPanel(props: { query: string }) {
  const state = useAppState();
  const selection = state.selection.value;
  const filterCount = activePills(state.watchTime.value, state.filters.value).length;
  const [tab, setTab] = useState<'videos' | 'channels'>('videos');
  return (
    <>
      {filterCount > 0 ? (
        <div class="hint">
          Recherche parmi les visionnages retenus par les filtres actifs ({filterCount}).
        </div>
      ) : null}
      <Tabs tab={tab} onTab={setTab} videos="Vidéos" channels="Chaînes" />
      {tab === 'videos' ? (
        <VideoList indices={selection} compact onOpen="push" initialQuery={props.query} />
      ) : (
        <ChannelList indices={selection} compact onOpen="push" initialQuery={props.query} />
      )}
    </>
  );
}

const KIND_TITLES = {
  detail: 'Détailler',
  search: 'Recherche',
  channel: 'Fiche chaîne',
  video: 'Fiche vidéo',
} as const;

function heading(entry: PanelEntry, label: string): string {
  switch (entry.kind) {
    case 'detail':
      return label;
    case 'search':
      return `Recherche ${label}`;
    default:
      return KIND_TITLES[entry.kind];
  }
}

export function Panel() {
  const state = useAppState();
  const { dataset } = useData();
  const stack = state.route.value.panel;
  const entry = stack.at(-1);

  useEffect(() => {
    if (entry === undefined) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') state.closePanel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [entry === undefined, state]);

  if (entry === undefined) return null;
  const crumbs = stack
    .slice(0, -1)
    .map((previous) =>
      previous.kind === 'detail'
        ? `${KIND_TITLES.detail} : ${entryLabel(previous, dataset)}`
        : entryLabel(previous, dataset),
    );
  const fill = entry.kind === 'detail' || entry.kind === 'search';

  return (
    <section class="panel" aria-label="Panneau de détail">
      <header>
        {stack.length > 1 ? (
          <button
            type="button"
            class="icon-btn"
            title="Retour"
            aria-label="Retour"
            onClick={() => state.popPanel()}
          >
            ←
          </button>
        ) : null}
        <div>
          <div class="crumbs">
            {crumbs.length === 0 ? KIND_TITLES[entry.kind] : `${crumbs.join(' › ')} ›`}
          </div>
          <h2>{heading(entry, entryLabel(entry, dataset))}</h2>
        </div>
        <button
          type="button"
          class="icon-btn close"
          title="Fermer (Échap)"
          aria-label="Fermer"
          onClick={() => state.closePanel()}
        >
          ✕
        </button>
      </header>
      <div class={fill ? 'pbody fill' : 'pbody'} key={formatRoute({ page: 'overview', panel: stack })}>
        {entry.kind === 'detail' ? <DetailPanel entry={entry} /> : null}
        {entry.kind === 'search' ? <SearchPanel query={entry.query} /> : null}
        {entry.kind === 'channel' ? <ChannelCard channelId={entry.channelId} /> : null}
        {entry.kind === 'video' ? <VideoCard videoId={entry.videoId} /> : null}
      </div>
    </section>
  );
}
