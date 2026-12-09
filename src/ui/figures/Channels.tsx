/**
 * Figures of the channels page (docs/05-CATALOGUE.md §5, P4): how many channels with at least n videos, the most
 * watched channel year by year, discoveries, the channels followed the longest, retention, concentration. Every
 * figure follows every global filter, the period included (D-50); the discovery of a channel is a fact of the
 * whole history (D-61); retention follows its thresholds of the advanced settings (D-62); ties follow the common
 * rule (D-63). A click details what it designates.
 */
import { useMemo } from 'preact/hooks';
import type { DatasetChannel } from '../../core/dataset.ts';
import {
  type ChannelRow,
  type ConcentrationPoint,
  channelsWithAtLeast,
  completion,
  type Discoveries,
  dayString,
  type Followed,
  type Retention,
  type RetentionRow,
  retentionClass,
  type Slice,
  type Top,
  VIDEO_THRESHOLDS,
  type YearTop,
} from '../../core/query/index.ts';
import { BadgeIcons } from '../badges.tsx';
import { Chart } from '../charts/Chart.tsx';
import { type RetentionPoint, retentionOption } from '../charts/channel-options.ts';
import { categoryBarsOption } from '../charts/hour-options.ts';
import { html, NO_HTML } from '../charts/html.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import {
  formatDayNum,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatSpan,
  formatWatched,
  plural,
} from '../format.ts';
import { Avatar } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';

const percent = (part: number, whole: number) =>
  whole === 0 ? '—' : formatPercent(Math.round((part / whole) * 100));

/** Opens the drill-down list of these slices. */
function useDetail(): (slices: Slice[]) => void {
  const state = useAppState();
  return (slices) => state.openPanel({ kind: 'detail', slices });
}

function useChannel(): (row: ChannelRow) => DatasetChannel {
  const { dataset } = useData();
  return (row) => dataset.channels[row.channel] as DatasetChannel;
}

const channelSlice = (channel: DatasetChannel): Slice => ({ kind: 'channel', channelId: channel.id });

/**
 * A channel as a button: its logo, its name, its badges and a note; a click details its slices, or opens its card
 * when there are none (a channel with no viewing in them).
 */
export function ChannelButton(props: { channel: DatasetChannel; note: string; slices: Slice[] | null }) {
  const state = useAppState();
  const detail = useDetail();
  const { prepared } = useData();
  const index = prepared.channelIndexById.get(props.channel.id);
  return (
    <button
      type="button"
      class="channel-button"
      onClick={() =>
        props.slices === null
          ? state.openPanel({ kind: 'channel', channelId: props.channel.id })
          : detail(props.slices)
      }
    >
      <Avatar channel={props.channel} />
      <span class="name">{props.channel.name ?? 'Chaîne sans nom'}</span>
      {index === undefined ? null : <BadgeIcons channel={index} max={4} />}
      <span class="note num">{props.note}</span>
    </button>
  );
}

/** "+ 3 autres à égalité (12 vidéos)": rows left out by the cut of a top, of the same value as the last kept. */
export function TiedOut(props: { count: number; value: string }) {
  if (props.count === 0) return null;
  return (
    <div class="tied-out">
      + {plural(props.count, 'autre', 'autres')} à égalité ({props.value})
    </div>
  );
}

/** How many channels with at least / more than n videos; a click sets the filter of the full list. */
export function CountsCard(props: { rows: readonly ChannelRow[]; onCount: (n: number) => void }) {
  const { rows } = props;
  const atLeast = useMemo(() => channelsWithAtLeast(rows), [rows]);
  const moreThan = useMemo(
    () =>
      channelsWithAtLeast(
        rows,
        VIDEO_THRESHOLDS.map((n) => n + 1),
      ),
    [rows],
  );
  return (
    <div class="card">
      <h3>Combien de chaînes ?</h3>
      <div class="sub">
        Chaînes dont j'ai vu au moins (ou plus de) n vidéos distinctes · selon tous les filtres · clic sur une
        ligne : la liste complète, plus bas, filtrée sur « au moins n »
      </div>
      <table class="figures num counts">
        <thead>
          <tr>
            <th>n</th>
            <th>au moins n vidéos</th>
            <th>part</th>
            <th>plus de n vidéos</th>
          </tr>
        </thead>
        <tbody>
          {atLeast.map(({ n, channels }, index) => (
            <tr key={n} class="clickable" onClick={() => props.onCount(n)}>
              <td>{formatNumber(n)}</td>
              <td>{formatNumber(channels)}</td>
              <td>{percent(channels, rows.length)}</td>
              <td>{formatNumber(moreThan[index]?.channels ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The most watched channel of each year, by watched time and by videos. */
export function YearTopCard(props: { tops: readonly YearTop[] }) {
  const channelOf = useChannel();
  return (
    <div class="card">
      <h3>Chaîne la plus regardée, année par année</h3>
      <div class="sub">
        Par temps regardé et par vidéos distinctes · à égalité, l'autre mesure départage, puis la première vue
        · années de la période, selon tous les filtres · clic : la chaîne sur l'année
      </div>
      {props.tops.length === 0 ? (
        <div class="empty-page">Aucune chaîne dans la période.</div>
      ) : (
        <table class="figures year-tops">
          <thead>
            <tr>
              <th>Année</th>
              <th>Par temps regardé</th>
              <th>Par vidéos</th>
            </tr>
          </thead>
          <tbody>
            {props.tops.map((top) => (
              <tr key={top.year}>
                <td class="num">{top.year}</td>
                <td>
                  {top.byWatched === null ? (
                    '—'
                  ) : (
                    <ChannelButton
                      channel={channelOf(top.byWatched)}
                      note={formatWatched(top.byWatched.watchedS)}
                      slices={[channelSlice(channelOf(top.byWatched)), { kind: 'year', year: top.year }]}
                    />
                  )}
                </td>
                <td>
                  {top.byVideos === null ? (
                    '—'
                  ) : (
                    <ChannelButton
                      channel={channelOf(top.byVideos)}
                      note={plural(top.byVideos.videos, 'vidéo', 'vidéos')}
                      slices={[channelSlice(channelOf(top.byVideos)), { kind: 'year', year: top.year }]}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** Channels discovered by year, and on average over the period (D-50, D-61). */
export function DiscoveriesCard(props: { discoveries: Discoveries | null }) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const { discoveries } = props;
  const option = useMemo(() => {
    const years = discoveries?.byYear ?? [];
    return categoryBarsOption({
      categories: years.map((entry) => String(entry.year)),
      values: years.map((entry) => entry.channels),
      name: 'Chaînes découvertes',
      valueLabel: (value) => formatNumber(value),
      colors,
      tooltip: (index) => {
        const entry = years[index];
        if (entry === undefined) return NO_HTML;
        const whole = entry.range.to - entry.range.from >= 364;
        return html`<b>${entry.year}</b><br/>${plural(entry.channels, 'chaîne découverte', 'chaînes découvertes')}${
          whole
            ? ''
            : html`<br/>du ${formatDayNum(entry.range.from)} au ${formatDayNum(entry.range.to)} (dans la période)`
        }`;
      },
    });
  }, [discoveries, colors]);
  return (
    <div class="card">
      <h3>Chaînes découvertes</h3>
      <div class="sub">
        Découverte : le premier visionnage de la chaîne dans tout l'historique, quels que soient les filtres ·
        comptées : les chaînes qui ont au moins un visionnage retenu et dont la découverte tombe dans la
        période · moyennes : sur les jours de la période · clic sur une année : ses chaînes découvertes
      </div>
      {discoveries === null ? (
        <div class="empty-page">Aucun jour de la période dans l'historique.</div>
      ) : (
        <div class="split">
          <Chart
            option={option}
            height={200}
            label="Chaînes découvertes par année"
            slicesAt={(index) => {
              const entry = discoveries.byYear[index];
              return entry === undefined || entry.channels === 0
                ? null
                : [
                    {
                      kind: 'discovered',
                      from: dayString(entry.range.from),
                      to: dayString(entry.range.to),
                    },
                  ];
            }}
          />
          <div class="tiles stacked">
            <div class="tile">
              <div class="k">Découvertes dans la période</div>
              <div class="v num">{formatNumber(discoveries.total)}</div>
            </div>
            <div class="tile">
              <div class="k">En moyenne</div>
              <div class="v num">{formatDecimal(discoveries.perMonth)}</div>
              <div class="s">par mois · {formatDecimal(discoveries.perYear)} par an</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The channels followed the longest: from their discovery to their last view in the period (D-61). */
export function FollowedCard(props: { top: Top<Followed> }) {
  const channelOf = useChannel();
  const detail = useDetail();
  const { rows, tiedOut } = props.top;
  const describe = (entry: Followed) =>
    `découverte le ${formatDayNum(entry.discovery)}, vue jusqu'au ${formatDayNum(entry.row.lastDayNum)} · ${plural(entry.row.videos, 'vidéo', 'vidéos')}`;
  const [first, ...rest] = rows;
  return (
    <div class="card">
      <h3>Suivies depuis le plus longtemps</h3>
      <div class="sub">
        De la découverte (tout l'historique) à la dernière vue retenue dans la période, pour les chaînes vues
        dans la période · à égalité, les vidéos vues départagent · clic : la chaîne
      </div>
      {first === undefined ? (
        <div class="empty-page">Aucune chaîne dans la période.</div>
      ) : (
        <div class="runs">
          <button type="button" class="best" onClick={() => detail([channelSlice(channelOf(first.row))])}>
            <span class="v num">{formatSpan(first.spanDays)}</span>
            <span class="s">
              <b>{channelOf(first.row).name ?? 'Chaîne sans nom'}</b> · {describe(first)}
            </span>
          </button>
          {rest.length === 0 ? null : (
            <ol start={2}>
              {rest.map((entry) => (
                <li key={entry.row.channel}>
                  <button
                    type="button"
                    class="link-button"
                    onClick={() => detail([channelSlice(channelOf(entry.row))])}
                  >
                    <span class="num">{formatSpan(entry.spanDays)}</span> ·{' '}
                    {channelOf(entry.row).name ?? 'Chaîne sans nom'}
                  </button>
                  <span class="note">{describe(entry)}</span>
                </li>
              ))}
            </ol>
          )}
          <TiedOut count={tiedOut} value={formatSpan(rows.at(-1)?.spanDays ?? 0)} />
        </div>
      )}
    </div>
  );
}

function RetentionList(props: { title: string; entries: readonly RetentionRow[]; count: number }) {
  const channelOf = useChannel();
  const shown = props.entries.slice(0, props.count);
  return (
    <div class="runs">
      <div class="k">
        {props.title} ({formatNumber(props.entries.length)})
      </div>
      {shown.length === 0 ? (
        <div class="muted small">Aucune.</div>
      ) : (
        <ol>
          {shown.map((entry) => (
            <li key={entry.row.channel}>
              <ChannelButton
                channel={channelOf(entry.row)}
                note={`${formatPercent(Math.round(entry.completion))} sur ${plural(entry.row.bars, 'barre', 'barres')}`}
                slices={[channelSlice(channelOf(entry.row))]}
              />
            </li>
          ))}
        </ol>
      )}
      {props.entries.length > shown.length ? (
        <div class="tied-out">+ {formatNumber(props.entries.length - shown.length)} de plus</div>
      ) : null}
    </div>
  );
}

/** Retention (D-42, D-62): mean completion, the channels I finish or abandon, at the thresholds of the settings. */
export function RetentionCard(props: { rows: readonly ChannelRow[]; retention: Retention }) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const settings = state.retention.value;
  const channelOf = useChannel();
  const { retention } = props;
  const points = useMemo(() => {
    const counted: ChannelRow[] = [];
    const few: ChannelRow[] = [];
    for (const row of props.rows) {
      if (row.bars === 0) continue;
      if (retentionClass(row, settings) === 'few') few.push(row);
      else counted.push(row);
    }
    return { counted, few };
  }, [props.rows, settings]);
  const option = useMemo(() => {
    const point = (row: ChannelRow): RetentionPoint => [row.bars, Math.round(completion(row) as number)];
    return retentionOption({
      counted: points.counted.map(point),
      few: points.few.map(point),
      ...settings,
      colors,
      tooltip: (seriesIndex, dataIndex) => {
        const row = (seriesIndex === 1 ? points.counted : points.few)[dataIndex];
        if (row === undefined) return NO_HTML;
        const value = Math.round(completion(row) as number);
        return html`<b>${channelOf(row).name ?? 'Chaîne sans nom'}</b><br/>complétion ${formatPercent(value)} sur ${plural(row.bars, 'barre', 'barres')}${
          seriesIndex === 1 ? '' : html`<br/>moins de ${settings.minBars} barres : ne compte pas`
        }`;
      },
    });
  }, [points, settings, colors, channelOf]);
  return (
    <div class="card">
      <h3>Rétention</h3>
      <div class="sub">
        Complétion d'une chaîne : moyenne des barres de ses visionnages retenus (« 10 % » veut dire « de 0 à
        10 % »), arrondie au pour cent · finie à {settings.finishedMin} % ou plus, abandonnée à{' '}
        {settings.abandonedMax} % ou moins, comptée à partir de {plural(settings.minBars, 'barre', 'barres')}{' '}
        (réglages avancés de la barre latérale) · selon tous les filtres · clic : la chaîne
      </div>
      <div class="tiles">
        <div class="tile">
          <div class="k">Complétion moyenne</div>
          <div class="v num">{retention.mean === null ? '—' : formatPercent(Math.round(retention.mean))}</div>
          <div class="s">sur {plural(retention.bars, 'barre', 'barres')} des visionnages retenus</div>
        </div>
        <div class="tile">
          <div class="k">Chaînes comptées</div>
          <div class="v num">{formatNumber(retention.qualified)}</div>
          <div class="s">
            au moins {plural(settings.minBars, 'barre', 'barres')}, sur {formatNumber(retention.withBar)} avec
            une barre
          </div>
        </div>
        <div class="tile">
          <div class="k">Je finis</div>
          <div class="v num">{formatNumber(retention.finished.length)}</div>
          <div class="s">{percent(retention.finished.length, retention.qualified)} des chaînes comptées</div>
        </div>
        <div class="tile">
          <div class="k">J'abandonne</div>
          <div class="v num">{formatNumber(retention.abandoned.length)}</div>
          <div class="s">{percent(retention.abandoned.length, retention.qualified)} des chaînes comptées</div>
        </div>
      </div>
      {retention.withBar === 0 ? (
        <div class="empty-page">Aucune barre dans la période.</div>
      ) : (
        <>
          {retention.qualified === 0 ? (
            <div class="banner compact" role="note">
              <span>
                <b>Aucune chaîne n'a {plural(settings.minBars, 'barre', 'barres')} dans la période.</b>
                Sa complétion moyenne ne compte qu'à partir de ce nombre : le seuil se règle dans les réglages
                avancés.
              </span>
            </div>
          ) : null}
          <Chart
            option={option}
            height={260}
            label="Rétention : complétion de chaque chaîne selon son nombre de barres"
            slicesAt={(dataIndex, seriesIndex) => {
              const row = (seriesIndex === 1 ? points.counted : points.few)[dataIndex];
              return row === undefined ? null : [channelSlice(channelOf(row))];
            }}
          />
          <div class="split even">
            <RetentionList title="Je finis" entries={retention.finished} count={10} />
            <RetentionList title="J'abandonne" entries={retention.abandoned} count={10} />
          </div>
        </>
      )}
    </div>
  );
}

/** Concentration: the share of the watched time that goes to the 10 first channels, by year. */
export function ConcentrationCard(props: {
  total: ConcentrationPoint;
  byYear: readonly (ConcentrationPoint & { year: number })[];
}) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const { total, byYear } = props;
  const option = useMemo(
    () =>
      categoryBarsOption({
        categories: byYear.map((entry) => String(entry.year)),
        values: byYear.map((entry) => (entry.share === null ? 0 : Math.round(entry.share * 1000) / 10)),
        name: '% du temps regardé',
        valueLabel: (value) => `${formatNumber(value)} %`,
        colors,
        tooltip: (index) => {
          const entry = byYear[index];
          if (entry === undefined) return NO_HTML;
          return html`<b>${entry.year}</b><br/>${
            entry.share === null ? '—' : formatPercent(Math.round(entry.share * 100))
          } du temps regardé va aux 10 premières chaînes<br/>${formatWatched(entry.topWatchedS)} sur ${formatWatched(entry.watchedS)} · ${plural(entry.channels, 'chaîne', 'chaînes')} cette année-là`;
        },
      }),
    [byYear, colors],
  );
  return (
    <div class="card">
      <h3>Concentration</h3>
      <div class="sub">
        Part du temps regardé qui va aux 10 chaînes les plus regardées (de la période, ou de chaque année) ·
        selon tous les filtres et les réglages du temps regardé · clic sur une année : la détailler
      </div>
      {byYear.length === 0 ? (
        <div class="empty-page">Aucune chaîne dans la période.</div>
      ) : (
        <div class="split">
          <Chart
            option={option}
            height={200}
            label="Concentration : part des 10 premières chaînes, par année"
            slicesAt={(index) => {
              const entry = byYear[index];
              return entry === undefined || entry.channels === 0
                ? null
                : [{ kind: 'year', year: entry.year }];
            }}
          />
          <div class="tiles stacked">
            <div class="tile">
              <div class="k">Sur la période</div>
              <div class="v num">
                {total.share === null ? '—' : formatPercent(Math.round(total.share * 100))}
              </div>
              <div class="s">
                du temps regardé pour les 10 premières, sur {plural(total.channels, 'chaîne', 'chaînes')}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
