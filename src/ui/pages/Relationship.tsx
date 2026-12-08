/**
 * "Ma relation avec les chaînes" (docs/05-CATALOGUE.md §6, P5). The rows of the channels of the selection are
 * computed once for the page and shared by the figures; the badges come from the application state, computed
 * once per dataset and settings (D-66). Badges, crushes, loyalty and lifespans tell the whole relationship, the
 * selection choosing the channels shown; the eras, the loves and the discoveries follow every filter (D-50).
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import {
  type ChannelMetric,
  type ChannelRow,
  channelRows,
  crushWall,
  discoveryFigure,
  eras,
  fidelity,
  lifespans,
  loves,
} from '../../core/query/index.ts';
import {
  BadgesCard,
  CrushWallCard,
  DiscoveryCard,
  ErasCard,
  FidelityCard,
  LifespanCard,
  LovesCard,
} from '../figures/Relationship.tsx';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

/**
 * The rows of the channels, the same array as before while the channels shown are the same and in the same
 * order: the figures of the whole relationship only use which channels are shown, and are then neither computed
 * nor drawn again (a filter that leaves the channels as they are, the gone videos for one).
 */
function useSameChannels(rows: readonly ChannelRow[]): readonly ChannelRow[] {
  const kept = useRef(rows);
  const last = kept.current;
  if (
    last !== rows &&
    (last.length !== rows.length || last.some((row, index) => row.channel !== rows[index]?.channel))
  )
    kept.current = rows;
  return kept.current;
}

export function RelationshipPage() {
  const state = useAppState();
  const { prepared } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const range = state.range.value;
  const badges = state.badges.value;
  const paths = state.paths.value;
  const [eraMetric, setEraMetric] = useState<ChannelMetric>('watched');
  const rows = useMemo(() => channelRows(prepared, selection, watched), [prepared, selection, watched]);
  const shown = useSameChannels(rows);
  const crushes = useMemo(
    () => (badges === null ? [] : crushWall(prepared, badges, shown, range)),
    [prepared, badges, shown, range],
  );
  const loyal = useMemo(() => (badges === null ? null : fidelity(badges, shown)), [badges, shown]);
  const quarters = useMemo(
    () => eras(prepared, selection, watched, eraMetric, range),
    [prepared, selection, watched, eraMetric, range],
  );
  const loved = useMemo(
    () => loves(prepared, selection, watched, range),
    [prepared, selection, watched, range],
  );
  const spans = useMemo(() => (badges === null ? null : lifespans(badges, shown)), [badges, shown]);
  const found = useMemo(
    () => (badges === null || paths === null ? null : discoveryFigure(paths, badges, rows, range)),
    [paths, badges, rows, range],
  );
  const info = pageInfo('relationship');
  return (
    <div class="content">
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      <div style={{ height: '16px' }} />
      {badges === null ? null : (
        <>
          <BadgesCard rows={shown} badges={badges} />
          <CrushWallCard entries={crushes} badges={badges} />
          {loyal === null ? null : (
            <FidelityCard points={loyal.points} hidden={loyal.hidden} badges={badges} />
          )}
        </>
      )}
      <ErasCard
        quarters={quarters.quarters}
        eras={quarters.eras}
        metric={eraMetric}
        onMetric={setEraMetric}
      />
      <LovesCard loves={loved} />
      {spans === null || badges === null ? null : <LifespanCard lifespans={spans} badges={badges} />}
      {found === null ? null : <DiscoveryCard figure={found} range={range} />}
    </div>
  );
}
