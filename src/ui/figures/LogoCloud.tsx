/**
 * The cloud of logos of the most watched channels (docs/05-CATALOGUE.md §3; D-52): 50 or 100 channels, the area
 * of a logo proportional to its watched time or its videos, the whole period or one of its years, or the same
 * as a ranking (histogram). Follows every global filter; its year only narrows the period (D-50). A click on a
 * logo or a bar details the channel (in that year). The badges of a channel (D-66) are in its tooltip, on its
 * logo when it is large enough and after its name in the histogram.
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { DatasetChannel } from '../../core/dataset.ts';
import {
  applySlices,
  type ChannelMetric,
  type ChannelRow,
  civilOfDayNum,
  cloudRadii,
  type DayRange,
  metricValue,
  packCircles,
  type Slice,
  topChannels,
} from '../../core/query/index.ts';
import { BadgeIcons, badgeEmojis, badgeNames } from '../badges.tsx';
import { Chart } from '../charts/Chart.tsx';
import { html, NO_HTML } from '../charts/html.ts';
import { rankingOption } from '../charts/options.ts';
import { Segmented } from '../components/controls.tsx';
import { formatNumber, formatWatched, plural } from '../format.ts';
import { hueOf, initials } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';
import { useWidth } from './use-width.ts';

const MIN_RADIUS = 0.14;
const GAP = 0.04;

/** Years of a range, most recent first. */
export function yearsOf(range: DayRange | null): number[] {
  if (range === null) return [];
  const years: number[] = [];
  for (let year = civilOfDayNum(range.to).year; year >= civilOfDayNum(range.from).year; year--)
    years.push(year);
  return years;
}

export const metricText = (metric: ChannelMetric, value: number) =>
  metric === 'watched' ? formatWatched(value) : plural(value, 'vidéo', 'vidéos');

function rowText(row: ChannelRow): string {
  return `${formatWatched(row.watchedS)} · ${plural(row.videos, 'vidéo', 'vidéos')} · ${plural(row.viewings, 'visionnage', 'visionnages')}`;
}

function Logo(props: { channel: DatasetChannel; size: number }) {
  if (props.channel.avatarUrl !== null) {
    return <img src={props.channel.avatarUrl} alt="" decoding="async" referrerPolicy="no-referrer" />;
  }
  return (
    <span
      style={{
        background: `oklch(0.6 0.13 ${hueOf(props.channel.id)})`,
        fontSize: `${Math.max(8, Math.round(props.size * 0.36))}px`,
      }}
    >
      {initials(props.channel.name)}
    </span>
  );
}

/** Logos at least this wide show their badges in a corner. */
const BADGED_LOGO = 56;

function Cloud(props: { rows: ChannelRow[]; metric: ChannelMetric; onOpen: (row: ChannelRow) => void }) {
  const { dataset } = useData();
  const badges = useAppState().badges.value;
  const host = useRef<HTMLDivElement>(null);
  const width = useWidth(host);
  const [hover, setHover] = useState<number | null>(null);
  const layout = useMemo(() => {
    const radii = cloudRadii(
      props.rows.map((row) => metricValue(row, props.metric)),
      MIN_RADIUS,
    );
    const centres = packCircles(radii, GAP);
    let halfWidth = 0;
    let halfHeight = 0;
    centres.forEach((centre, index) => {
      const r = (radii[index] as number) + GAP;
      halfWidth = Math.max(halfWidth, Math.abs(centre.x) + r);
      halfHeight = Math.max(halfHeight, Math.abs(centre.y) + r);
    });
    return { radii, centres, halfWidth, halfHeight };
  }, [props.rows, props.metric]);
  const height = Math.max(280, Math.min(560, Math.round(width * 0.58)));
  const scale =
    width === 0 || layout.halfWidth === 0
      ? 0
      : Math.min((width - 8) / (2 * layout.halfWidth), (height - 8) / (2 * layout.halfHeight));
  const place = (index: number) => {
    const r = (layout.radii[index] ?? 0) * scale;
    const centre = layout.centres[index] ?? { x: 0, y: 0 };
    return { r, x: width / 2 + centre.x * scale, y: height / 2 + centre.y * scale };
  };
  const hovered = hover === null ? null : (props.rows[hover] ?? null);
  const tip = hover === null ? null : place(hover);

  return (
    <div class="cloud" ref={host} style={{ height: `${height}px` }}>
      {props.rows.map((row, index) => {
        const channel = dataset.channels[row.channel] as DatasetChannel;
        const { r, x, y } = place(index);
        return (
          <button
            type="button"
            key={channel.id}
            class="logo"
            style={{
              width: `${2 * r}px`,
              height: `${2 * r}px`,
              transform: `translate(${x - r}px, ${y - r}px)`,
            }}
            aria-label={`${index + 1}. ${channel.name ?? 'Chaîne sans nom'} : ${rowText(row)}${
              badgeNames(badges, row.channel) === '' ? '' : ` · badges : ${badgeNames(badges, row.channel)}`
            }`}
            onClick={() => props.onOpen(row)}
            onMouseEnter={() => setHover(index)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(index)}
            onBlur={() => setHover(null)}
          >
            <Logo channel={channel} size={2 * r} />
            {2 * r >= BADGED_LOGO && badgeEmojis(badges, row.channel) !== '' ? (
              <span class="logo-badges" aria-hidden="true">
                {badgeEmojis(badges, row.channel)}
              </span>
            ) : null}
          </button>
        );
      })}
      {hovered === null || tip === null ? null : (
        <div
          class="cloud-tip"
          style={{
            left: `${Math.min(Math.max(tip.x, 110), width - 110)}px`,
            top: `${Math.max(tip.y - tip.r - 6, 0)}px`,
          }}
          role="tooltip"
        >
          <b>
            {(hover ?? 0) + 1}. {dataset.channels[hovered.channel]?.name ?? 'Chaîne sans nom'}
          </b>
          <br />
          {rowText(hovered)}
          {badgeNames(badges, hovered.channel) === '' ? null : (
            <div class="tip-badges">
              <BadgeIcons channel={hovered.channel} /> {badgeNames(badges, hovered.channel)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function LogoCloud(props: { range: DayRange | null }) {
  const state = useAppState();
  const { prepared, dataset } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const badges = state.badges.value;
  const [mode, setMode] = useState<'cloud' | 'bars'>('cloud');
  const [metric, setMetric] = useState<ChannelMetric>('watched');
  const [count, setCount] = useState<'50' | '100'>('50');
  const [year, setYear] = useState<number | null>(null);
  const years = useMemo(() => yearsOf(props.range), [props.range]);
  const target = year !== null && years.length > 1 && years.includes(year) ? year : null;
  const indices = useMemo(
    () => (target === null ? selection : applySlices(prepared, selection, [{ kind: 'year', year: target }])),
    [prepared, selection, target],
  );
  const rows = useMemo(
    () => topChannels(prepared, indices, watched, metric, Number(count)),
    [prepared, indices, watched, metric, count],
  );
  const slicesOf = (row: ChannelRow): Slice[] => {
    const channel: Slice = {
      kind: 'channel',
      channelId: (dataset.channels[row.channel] as DatasetChannel).id,
    };
    return target === null ? [channel] : [channel, { kind: 'year', year: target }];
  };
  const option = useMemo(
    () =>
      rankingOption({
        names: rows.map((row) => {
          const name = dataset.channels[row.channel]?.name ?? 'Chaîne sans nom';
          const emojis = badgeEmojis(badges, row.channel);
          return emojis === '' ? name : `${name} ${emojis}`;
        }),
        logos: rows.map((row) => dataset.channels[row.channel]?.avatarUrl ?? null),
        values: rows.map((row) => (metric === 'watched' ? Math.round(row.watchedS / 360) / 10 : row.videos)),
        valueLabel: (value) => (metric === 'watched' ? `${formatNumber(value)} h` : formatNumber(value)),
        tooltip: (index) => {
          const row = rows[index];
          if (row === undefined) return NO_HTML;
          const names = badgeNames(badges, row.channel);
          return html`<b>${index + 1}. ${dataset.channels[row.channel]?.name ?? 'Chaîne sans nom'}</b><br/>${rowText(row)}${
            names === '' ? '' : html`<br/>${badgeEmojis(badges, row.channel)} ${names}`
          }`;
        },
      }),
    [rows, metric, dataset, badges],
  );

  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Les chaînes les plus regardées</h3>
          <div class="sub">
            {metric === 'watched' ? 'Surface ∝ temps regardé' : 'Surface ∝ vidéos vues'}
            {target === null ? ' · toute la période' : ` · ${target}`} · selon tous les filtres · clic :
            détailler la chaîne
          </div>
        </div>
        <div class="toolbar">
          <Segmented
            label="Affichage"
            options={[
              { value: 'cloud', label: 'Nuage' },
              { value: 'bars', label: 'Histogramme' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Segmented
            label="Taille selon"
            options={[
              { value: 'watched', label: 'Temps regardé' },
              { value: 'videos', label: 'Vidéos' },
            ]}
            value={metric}
            onChange={setMetric}
          />
          <Segmented
            label="Nombre de chaînes"
            options={[
              { value: '50', label: '50' },
              { value: '100', label: '100' },
            ]}
            value={count}
            onChange={setCount}
          />
          {years.length > 1 ? (
            <select
              aria-label="Année du nuage"
              value={target === null ? '' : String(target)}
              onChange={(event) =>
                setYear(event.currentTarget.value === '' ? null : Number(event.currentTarget.value))
              }
            >
              <option value="">Toute la période</option>
              {years.map((entry) => (
                <option key={entry} value={String(entry)}>
                  {entry}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>
      {rows.length === 0 ? (
        <div class="empty-page">Aucune chaîne avec les filtres actifs.</div>
      ) : mode === 'cloud' ? (
        <Cloud
          rows={rows}
          metric={metric}
          onOpen={(row) => state.openPanel({ kind: 'detail', slices: slicesOf(row) })}
        />
      ) : (
        <div class="ranking">
          <Chart
            option={option}
            height={rows.length * 24 + 8}
            label="Classement des chaînes les plus regardées"
            slicesAt={(index) => {
              const row = rows[index];
              return row === undefined ? null : slicesOf(row);
            }}
          />
        </div>
      )}
    </div>
  );
}
