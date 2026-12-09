/**
 * Lists of the videos and of the channels of a set of viewings (docs/05-CATALOGUE.md §2): sort by any column,
 * filter "exactly / at least / at most n" (videos: viewings; channels: videos watched, D-45), search by name,
 * links to YouTube; a click opens the card. The channels show their badges and filter on one (D-66). Used by the
 * pages "Les vidéos" and "Les chaînes", the drill-down panel and the cards.
 */
import { useCallback, useMemo, useState } from 'preact/hooks';
import type { DatasetChannel, DatasetVideo } from '../../core/dataset.ts';
import {
  type BadgeId,
  type ChannelRow,
  channelRows,
  completion,
  hasBadge,
  type VideoRow,
  videoRows,
} from '../../core/query/index.ts';
import { BadgeIcons, badgeOptions } from '../badges.tsx';
import {
  formatClock,
  formatCompact,
  formatDay,
  formatDayNum,
  formatNumber,
  formatWatched,
} from '../format.ts';
import { useAppState, useData } from '../state/context.ts';
import { Avatar, BarMeter, channelUrl, Thumb, videoUrl, YouTubeLink } from './media.tsx';
import { queryMatcher } from './search.ts';
import { COUNT_OP_LABELS, COUNT_OPS, type CountOp, countMatches, type Sort, sortRows } from './table.ts';
import { type Column, VirtualTable } from './VirtualTable.tsx';

type ListProps = {
  /** Viewings to list (a selection, possibly sliced). */
  indices: Uint32Array;
  /** Fewer columns (side panel). */
  compact?: boolean;
  initialQuery?: string;
  /** What a click on a row does; defaults to opening the card in the side panel. */
  onOpen?: 'open' | 'push';
  /** The count filter "exactly / at least / at most n", when the page drives it (a figure sets it). */
  countFilter?: CountFilter;
  onCountFilter?: (filter: CountFilter) => void;
};

export type CountFilter = { op: CountOp; n: number };

/** The count filter of a list: its own state, or the page's when given. */
function useCountFilter(props: ListProps): [CountFilter, (filter: CountFilter) => void] {
  const [own, setOwn] = useState<CountFilter>({ op: 'atLeast', n: 1 });
  if (props.countFilter !== undefined && props.onCountFilter !== undefined)
    return [props.countFilter, props.onCountFilter];
  return [own, setOwn];
}

function Toolbar(props: {
  query: string;
  onQuery: (query: string) => void;
  placeholder: string;
  countLabel: string;
  op: CountOp;
  onOp: (op: CountOp) => void;
  n: number;
  onN: (n: number) => void;
  shown: number;
  total: number;
  noun: [string, string];
  /** The filter "chaînes ayant tel badge" (channels only). */
  badge?: { value: BadgeId | null; onChange: (badge: BadgeId | null) => void };
}) {
  const badges = useAppState().badges.value;
  return (
    <div class="list-tools">
      <input
        type="search"
        aria-label={props.placeholder}
        placeholder={props.placeholder}
        value={props.query}
        onInput={(event) => props.onQuery(event.currentTarget.value)}
      />
      <span class="muted">{props.countLabel} :</span>
      <select
        aria-label={`${props.countLabel} : comparaison`}
        value={props.op}
        onChange={(event) => props.onOp(event.currentTarget.value as CountOp)}
      >
        {COUNT_OPS.map((op) => (
          <option key={op} value={op}>
            {COUNT_OP_LABELS[op]}
          </option>
        ))}
      </select>
      <input
        type="number"
        aria-label={`${props.countLabel} : nombre`}
        min={0}
        step={1}
        value={props.n}
        onInput={(event) => {
          const value = Number(event.currentTarget.value);
          if (Number.isInteger(value) && value >= 0) props.onN(value);
        }}
      />
      {props.badge === undefined ? null : (
        <select
          aria-label="Chaînes ayant tel badge"
          value={props.badge.value ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value;
            props.badge?.onChange(value === '' ? null : (value as BadgeId));
          }}
        >
          <option value="">Tous les badges</option>
          {badgeOptions(badges).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      <span class="count num">
        {props.shown === props.total
          ? `${formatNumber(props.total)} ${props.total > 1 ? props.noun[1] : props.noun[0]}`
          : `${formatNumber(props.shown)} sur ${formatNumber(props.total)} ${props.noun[1]}`}
      </span>
    </div>
  );
}

const videoCount = (row: VideoRow) => row.viewings;
const channelCount = (row: ChannelRow) => row.videos;

/** Current views of a video (Data API), null when unknown. */
const viewsOf = (video: DatasetVideo) => (video.api?.found === true ? video.api.views : null);
/** Current subscribers of a channel, null when unknown or hidden. */
const subscribersOf = (channel: DatasetChannel) =>
  channel.api?.found === true ? channel.api.subscribers : null;
/** Videos of its catalogue today, null when unknown or zero. */
const catalogueOf = (channel: DatasetChannel) => {
  const total = channel.api?.found === true ? channel.api.videoCount : null;
  return total === null || total <= 0 ? null : total;
};

/** "12 %", "100 %", "> 100 %" (more than its catalogue today, D-83). */
export function catalogueShareText(seen: number, total: number): string {
  if (seen > total) return '> 100 %';
  const share = (seen / total) * 100;
  return `${share < 1 && share > 0 ? '< 1' : formatNumber(Math.round(share))} %`;
}

/** Rows kept by the search and the count filter, then sorted. */
function useVisibleRows<R>(
  rows: readonly R[],
  name: (row: R) => string,
  count: (row: R) => number,
  columns: readonly Column<R>[],
  query: string,
  op: CountOp,
  n: number,
  sort: Sort,
): R[] {
  return useMemo(() => {
    const matches = queryMatcher(query);
    const kept = rows.filter(
      (row) => countMatches(count(row), op, n) && (matches === null || matches(name(row))),
    );
    const column = columns.find((candidate) => candidate.id === sort.column);
    return column?.sortKey === undefined ? kept : sortRows(kept, column.sortKey, sort.dir);
  }, [rows, query, op, n, sort, columns, name, count]);
}

export function VideoList(props: ListProps & { rows?: VideoRow[] }) {
  const state = useAppState();
  const data = useData();
  const watched = state.watched.value;
  const { dataset, search } = data;
  const given = props.rows;
  const rows = useMemo(
    () => given ?? videoRows(data.prepared, props.indices, watched),
    [given, data, props.indices, watched],
  );
  const [query, setQuery] = useState(props.initialQuery ?? '');
  const [{ op, n }, setFilter] = useCountFilter(props);
  const setOp = (next: CountOp) => setFilter({ op: next, n });
  const setN = (next: number) => setFilter({ op, n: next });
  const [sort, setSort] = useState<Sort>({ column: 'last', dir: 'desc' });

  const columns = useMemo(() => {
    const video = (row: VideoRow) => dataset.videos[row.video] as (typeof dataset.videos)[number];
    const channel = (row: VideoRow) => {
      const index = video(row).channel;
      return index === null ? null : (dataset.channels[index] ?? null);
    };
    const all: (Column<VideoRow> & { full?: true })[] = [
      {
        id: 'title',
        label: 'Vidéo',
        width: 'minmax(0, 1fr)',
        sortKey: (row) => search.videoTitles[row.video] || null,
        render: (row) => {
          const item = video(row);
          return (
            <span class="cell">
              <Thumb videoId={item.id} />
              <div>
                <button
                  type="button"
                  class={item.title === null ? 'title gone' : 'title'}
                  title={item.title ?? undefined}
                >
                  {item.title ?? 'Vidéo disparue'}
                </button>
                <div class="muted">
                  {props.compact ? `${channel(row)?.name ?? '—'} · ` : null}
                  <YouTubeLink href={videoUrl(item.id)} />
                </div>
              </div>
            </span>
          );
        },
      },
      {
        id: 'channel',
        label: 'Chaîne',
        width: 'minmax(0, 0.45fr)',
        full: true,
        sortKey: (row) => {
          const index = video(row).channel;
          return index === null ? null : search.channelNames[index] || null;
        },
        render: (row) => {
          const index = video(row).channel;
          return (
            <span class="muted cell-line">
              {channel(row)?.name ?? '—'}
              {index === null ? null : <BadgeIcons channel={index} max={3} />}
            </span>
          );
        },
      },
      {
        id: 'viewings',
        label: props.compact ? 'Vus' : 'Visionnages',
        width: props.compact ? '44px' : '90px',
        align: 'end',
        firstDir: 'desc',
        sortKey: (row) => row.viewings,
        render: (row) => <span class="num">{formatNumber(row.viewings)}</span>,
      },
      {
        id: 'watched',
        label: 'Temps',
        width: '72px',
        align: 'end',
        firstDir: 'desc',
        sortKey: (row) => row.watchedS,
        render: (row) => <span class="num">{formatWatched(row.watchedS)}</span>,
      },
      {
        id: 'duration',
        label: 'Durée',
        width: '70px',
        align: 'end',
        firstDir: 'desc',
        full: true,
        sortKey: (row) => video(row).durationS,
        render: (row) => {
          const duration = video(row).durationS;
          return <span class="num">{duration === null ? '—' : formatClock(duration)}</span>;
        },
      },
      {
        id: 'bar',
        label: 'Barre',
        width: '108px',
        firstDir: 'desc',
        sortKey: (row) => row.bar,
        render: (row) => <BarMeter bar={row.bar} />,
      },
      {
        id: 'last',
        label: 'Dernier',
        width: '88px',
        align: 'end',
        firstDir: 'desc',
        sortKey: (row) => row.lastDayNum,
        render: (row) => <span class="num">{formatDayNum(row.lastDayNum)}</span>,
      },
      {
        id: 'published',
        label: 'Publiée',
        width: '88px',
        align: 'end',
        firstDir: 'desc',
        full: true,
        sortKey: (row) => video(row).publishedDayNum,
        render: (row) => {
          const day = video(row).publishedDay;
          return <span class="num">{day === null ? '—' : formatDay(day)}</span>;
        },
      },
      {
        id: 'views',
        label: 'Vues',
        width: '64px',
        align: 'end',
        firstDir: 'desc',
        full: true,
        sortKey: (row) => viewsOf(video(row)),
        render: (row) => {
          const views = viewsOf(video(row));
          return (
            <span class="num" title="Vues sur YouTube aujourd'hui (Data API), pas à l'époque">
              {views === null ? '—' : formatCompact(views)}
            </span>
          );
        },
      },
    ];
    return props.compact ? all.filter((column) => column.full !== true) : all;
  }, [dataset, search, props.compact]);

  const name = useCallback((row: VideoRow) => search.videoTitles[row.video] ?? '', [search]);
  const visible = useVisibleRows(rows, name, videoCount, columns, query, op, n, sort);
  const open = (row: VideoRow) => {
    const entry = { kind: 'video', videoId: (dataset.videos[row.video] as { id: string }).id } as const;
    if (props.onOpen === 'push') state.pushPanel(entry);
    else state.openPanel(entry);
  };

  return (
    <div class="list-block">
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder="Chercher un titre"
        countLabel="Visionnages"
        op={op}
        onOp={setOp}
        n={n}
        onN={setN}
        shown={visible.length}
        total={rows.length}
        noun={['vidéo', 'vidéos']}
      />
      <VirtualTable
        label="Vidéos"
        rows={visible}
        columns={columns}
        rowKey={(row) => row.video}
        sort={sort}
        onSort={setSort}
        onOpen={open}
        emptyText="Aucune vidéo"
      />
    </div>
  );
}

export function ChannelList(props: ListProps & { rows?: ChannelRow[] }) {
  const state = useAppState();
  const data = useData();
  const watched = state.watched.value;
  const { dataset, search } = data;
  const given = props.rows;
  const rows = useMemo(
    () => given ?? channelRows(data.prepared, props.indices, watched),
    [given, data, props.indices, watched],
  );
  const [query, setQuery] = useState(props.initialQuery ?? '');
  const [{ op, n }, setFilter] = useCountFilter(props);
  const setOp = (next: CountOp) => setFilter({ op: next, n });
  const setN = (next: number) => setFilter({ op, n: next });
  const [sort, setSort] = useState<Sort>({ column: 'videos', dir: 'desc' });
  const [badge, setBadge] = useState<BadgeId | null>(null);
  const badges = state.badges.value;
  const badgeRows = useMemo(
    () =>
      badge === null || badges === null ? rows : rows.filter((row) => hasBadge(badges, row.channel, badge)),
    [rows, badge, badges],
  );

  const columns = useMemo(() => {
    const channel = (row: ChannelRow) => dataset.channels[row.channel] as (typeof dataset.channels)[number];
    const all: (Column<ChannelRow> & { full?: true })[] = [
      {
        id: 'name',
        label: 'Chaîne',
        width: 'minmax(0, 1fr)',
        sortKey: (row) => search.channelNames[row.channel] || null,
        render: (row) => {
          const item = channel(row);
          return (
            <span class="cell">
              <Avatar channel={item} />
              <div>
                <button type="button" class="title" title={item.name ?? undefined}>
                  {item.name ?? 'Chaîne sans nom'}
                </button>
                <div class="muted cell-line">
                  <BadgeIcons channel={row.channel} />
                  <YouTubeLink href={channelUrl(item.id)} />
                </div>
              </div>
            </span>
          );
        },
      },
      {
        id: 'videos',
        label: 'Vidéos',
        width: '64px',
        align: 'end',
        firstDir: 'desc',
        sortKey: (row) => row.videos,
        render: (row) => <span class="num">{formatNumber(row.videos)}</span>,
      },
      {
        id: 'viewings',
        label: 'Visionnages',
        width: '90px',
        align: 'end',
        firstDir: 'desc',
        full: true,
        sortKey: (row) => row.viewings,
        render: (row) => <span class="num">{formatNumber(row.viewings)}</span>,
      },
      {
        id: 'watched',
        label: 'Temps',
        width: '72px',
        align: 'end',
        firstDir: 'desc',
        sortKey: (row) => row.watchedS,
        render: (row) => <span class="num">{formatWatched(row.watchedS)}</span>,
      },
      {
        id: 'completion',
        label: 'Complétion',
        width: '108px',
        firstDir: 'desc',
        sortKey: (row) => completion(row),
        render: (row) => {
          const value = completion(row);
          return (
            <span title={value === null ? 'Aucune barre' : `Moyenne de ${formatNumber(row.bars)} barre(s)`}>
              <BarMeter bar={value} />
            </span>
          );
        },
      },
      {
        id: 'first',
        label: 'Première',
        width: '88px',
        align: 'end',
        firstDir: 'asc',
        full: true,
        sortKey: (row) => row.firstDayNum,
        render: (row) => <span class="num">{formatDayNum(row.firstDayNum)}</span>,
      },
      {
        id: 'last',
        label: 'Dernière',
        width: '88px',
        align: 'end',
        firstDir: 'desc',
        sortKey: (row) => row.lastDayNum,
        render: (row) => <span class="num">{formatDayNum(row.lastDayNum)}</span>,
      },
      {
        id: 'subscribers',
        label: 'Abonnés',
        width: '72px',
        align: 'end',
        firstDir: 'desc',
        full: true,
        sortKey: (row) => subscribersOf(channel(row)),
        render: (row) => {
          const api = channel(row).api;
          const subscribers = subscribersOf(channel(row));
          return (
            <span class="num" title="Abonnés aujourd'hui (Data API), pas à l'époque">
              {api?.found === true && api.hiddenSubscribers
                ? 'masqués'
                : subscribers === null
                  ? '—'
                  : formatCompact(subscribers)}
            </span>
          );
        },
      },
      {
        id: 'catalogue',
        label: 'Catalogue vu',
        width: '96px',
        align: 'end',
        firstDir: 'desc',
        full: true,
        sortKey: (row) => {
          const total = catalogueOf(channel(row));
          return total === null ? null : row.videos / total;
        },
        render: (row) => {
          const total = catalogueOf(channel(row));
          if (total === null) return <span class="muted">—</span>;
          return (
            <span
              class="num"
              title={`${formatNumber(row.videos)} vidéo(s) vue(s) sur ${formatNumber(total)} dans son catalogue d'aujourd'hui (Shorts compris)`}
            >
              {catalogueShareText(row.videos, total)}
            </span>
          );
        },
      },
    ];
    return props.compact ? all.filter((column) => column.full !== true) : all;
  }, [dataset, search, props.compact]);

  const name = useCallback((row: ChannelRow) => search.channelNames[row.channel] ?? '', [search]);
  const visible = useVisibleRows(badgeRows, name, channelCount, columns, query, op, n, sort);
  const open = (row: ChannelRow) => {
    const entry = {
      kind: 'channel',
      channelId: (dataset.channels[row.channel] as { id: string }).id,
    } as const;
    if (props.onOpen === 'push') state.pushPanel(entry);
    else state.openPanel(entry);
  };

  return (
    <div class="list-block">
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder="Chercher une chaîne"
        countLabel="Vidéos vues"
        op={op}
        onOp={setOp}
        n={n}
        onN={setN}
        shown={visible.length}
        total={rows.length}
        noun={['chaîne', 'chaînes']}
        badge={{ value: badge, onChange: setBadge }}
      />
      <VirtualTable
        label="Chaînes"
        rows={visible}
        columns={columns}
        rowKey={(row) => row.channel}
        sort={sort}
        onSort={setSort}
        onOpen={open}
        emptyText="Aucune chaîne"
      />
    </div>
  );
}
