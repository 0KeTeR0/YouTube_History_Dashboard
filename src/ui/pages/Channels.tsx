/**
 * "Les chaînes" (docs/05-CATALOGUE.md §5, P4): the figures of the channels over the full list of P1 (D-41). The
 * rows of the channels of the selection and of each year are computed once for the page and shared by the
 * figures and the list. Every figure follows every global filter, the period included (D-50).
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import {
  channelRows,
  channelRowsByYear,
  concentration,
  discoveries,
  followedLongest,
  periodRange,
  retention,
  topChannelByYear,
} from '../../core/query/index.ts';
import {
  ConcentrationCard,
  CountsCard,
  DiscoveriesCard,
  FollowedCard,
  RetentionCard,
  YearTopCard,
} from '../figures/Channels.tsx';
import { ChannelList, type CountFilter } from '../lists/Lists.tsx';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

export function ChannelsPage() {
  const state = useAppState();
  const { prepared } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const { period } = state.filters.value;
  const today = state.today.value;
  const settings = state.retention.value;
  const rows = useMemo(() => channelRows(prepared, selection, watched), [prepared, selection, watched]);
  const byYear = useMemo(
    () => channelRowsByYear(prepared, selection, watched),
    [prepared, selection, watched],
  );
  const range = useMemo(() => periodRange(prepared, period, today), [prepared, period, today]);
  const found = useMemo(() => discoveries(prepared, rows, range), [prepared, rows, range]);
  const followed = useMemo(() => followedLongest(prepared, rows, 10), [prepared, rows]);
  const kept = useMemo(() => retention(rows, settings), [rows, settings]);
  const shares = useMemo(() => concentration(rows, byYear), [rows, byYear]);
  const tops = useMemo(() => topChannelByYear(byYear), [byYear]);
  const [filter, setFilter] = useState<CountFilter>({ op: 'atLeast', n: 1 });
  const list = useRef<HTMLDivElement>(null);
  const info = pageInfo('channels');
  return (
    <div class="content">
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      <div style={{ height: '16px' }} />
      <div class="split even top">
        <CountsCard
          rows={rows}
          onCount={(n) => {
            setFilter({ op: 'atLeast', n });
            list.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
          }}
        />
        <FollowedCard top={followed} />
      </div>
      <YearTopCard tops={tops} />
      <DiscoveriesCard discoveries={found} />
      <RetentionCard rows={rows} retention={kept} />
      <ConcentrationCard total={shares.total} byYear={shares.byYear} />
      <div class="card list-card" ref={list}>
        <h3>Toutes les chaînes</h3>
        <div class="sub">
          Selon tous les filtres · tri par chaque colonne (à égalité, l'ordre de la première vue) · clic : la
          fiche
        </div>
        <ChannelList indices={selection} rows={rows} countFilter={filter} onCountFilter={setFilter} />
      </div>
    </div>
  );
}
