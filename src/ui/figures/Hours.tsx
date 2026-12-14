/**
 * Hours, days of the week and sessions (docs/05-CATALOGUE.md §4, P3; D-56 to D-60): the distribution over the
 * hours and over the days of the week, the hour × day map, the watched time of a day as a share of 24 h and of
 * the activity range, and the sessions. Every figure follows every global filter, the period included (D-50).
 * What depends on the hour uses only the viewings whose hour is known and shows its coverage (D-13), with a
 * warning below 90 % (D-59); the days of the week take every viewing. A click on an hour, a day, a cell or a
 * session details it.
 */
import { useMemo, useState } from 'preact/hooks';
import type { DatasetViewing } from '../../core/dataset.ts';
import type { DayRange } from '../../core/query/index.ts';
import {
  type ActivityRanges,
  type Averages,
  type HourCoverage,
  type HourProfile,
  JOURNEE_HOURS,
  JOURNEE_START_HOUR,
  journeeClock,
  levelOf,
  levelThresholds,
  longestSessions,
  type Session,
  type SessionStats,
  type Slice,
  sessionDurationS,
  weekdayCounts,
} from '../../core/query/index.ts';
import { TIME_ZONE } from '../../core/time.ts';
import { Chart } from '../charts/Chart.tsx';
import { categoryBarsOption, hourMapOption } from '../charts/hour-options.ts';
import { html } from '../charts/html.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import { Segmented } from '../components/controls.tsx';
import {
  formatDecimal,
  formatHourRange,
  formatLongDay,
  formatNumber,
  formatPercent,
  formatTime,
  formatWatched,
  plural,
  weekdayLabel,
} from '../format.ts';
import { useAppState, useData } from '../state/context.ts';

type Metric = 'watched' | 'videos';

const METRICS = [
  { value: 'watched' as const, label: 'Temps regardé' },
  { value: 'videos' as const, label: 'Vidéos' },
];

const HOUR_LABELS = JOURNEE_HOURS.map((hour) => `${hour} h`);
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const capitalised = (text: string) => text.replace(/^./, (first) => first.toUpperCase());

/** Coverage of the hour in tenths of a percent, rounded down: 89,96 % shows 89,9 %, below the threshold. */
export const coveragePercent = (share: number) => Math.floor(share * 1000) / 10;

/** "Heure connue pour x % des visionnages de la période", and the warning below the threshold (D-13, D-59). */
export function CoverageLine(props: { coverage: HourCoverage }) {
  const { coverage } = props;
  if (coverage.share === null) {
    return <div class="coverage">Aucun visionnage dans la période.</div>;
  }
  return (
    <>
      <div class={coverage.low ? 'coverage low' : 'coverage'}>
        Heure connue pour <b class="num">{formatDecimal(coveragePercent(coverage.share))} %</b> des
        visionnages de la période ({formatNumber(coverage.known)} sur {formatNumber(coverage.viewings)}, selon
        tous les filtres)
      </div>
      {coverage.low ? (
        <div class="banner compact" role="note">
          <span>
            <b>Couverture faible : moins de 90 % des visionnages ont leur heure.</b>
            Ceux qui ne l'ont pas sont connus par la seule synchronisation de l'historique : « Mon activité »
            de Google ne les a pas datés (YT-Historian la lit après chaque synchro, et toute entière après une
            synchro complète). Ces figures les ignorent ; faits surtout hors de Chrome (téléphone,
            télévision), ils les font pencher vers les heures passées sur l'ordinateur.
          </span>
        </div>
      ) : null}
    </>
  );
}

const countOf = (
  counts: { viewings: Int32Array; watchedS: Float64Array },
  metric: Metric,
  position: number,
) => (metric === 'watched' ? (counts.watchedS[position] as number) : (counts.viewings[position] as number));

const amount = (metric: Metric, value: number) =>
  metric === 'watched' ? formatWatched(value) : plural(Math.round(value), 'vidéo', 'vidéos');

/** Distribution over the hours of the journée and over the days of the week. */
export function HoursCard(props: { profile: HourProfile; range: DayRange | null }) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const { profile, range } = props;
  const [metric, setMetric] = useState<Metric>('watched');
  const days = useMemo(() => weekdayCounts(range), [range]);

  const hourOption = useMemo(() => {
    let total = 0;
    for (let hour = 0; hour < 24; hour++) total += countOf(profile.byHour, metric, hour);
    const shares = JOURNEE_HOURS.map((hour) =>
      total === 0 ? 0 : Math.round((countOf(profile.byHour, metric, hour) / total) * 1000) / 10,
    );
    return categoryBarsOption({
      categories: HOUR_LABELS,
      values: shares,
      name: metric === 'watched' ? '% du temps regardé' : '% des vidéos',
      valueLabel: (value) => `${formatNumber(value)} %`,
      colors,
      tooltip: (position) => {
        const hour = JOURNEE_HOURS[position] as number;
        return html`<b>${capitalised(formatHourRange(hour))}</b><br/>${formatDecimal(shares[position] ?? 0)} % ${
          metric === 'watched' ? 'du temps regardé' : 'des vidéos'
        } à l'heure connue<br/>${plural(profile.byHour.viewings[hour] as number, 'visionnage', 'visionnages')} · ${formatWatched(profile.byHour.watchedS[hour] as number)}`;
      },
    });
  }, [profile, metric, colors]);

  const weekdayOption = useMemo(() => {
    const averages = WEEKDAYS.map((weekday) => {
      const count = days[weekday] as number;
      return count === 0 ? 0 : countOf(profile.byWeekday, metric, weekday) / count;
    });
    return categoryBarsOption({
      categories: WEEKDAYS.map((weekday) => capitalised(weekdayLabel(weekday).slice(0, 3))),
      values: averages.map((value) =>
        metric === 'watched' ? Math.round(value / 3.6) / 1000 : Math.round(value * 1000) / 1000,
      ),
      name: metric === 'watched' ? 'Heures par jour' : 'Vidéos par jour',
      valueLabel: (value) => (metric === 'watched' ? `${formatDecimal(value)} h` : formatDecimal(value)),
      colors,
      tooltip: (weekday) => {
        const name = weekdayLabel(weekday);
        const count = days[weekday] as number;
        const viewings = profile.byWeekday.viewings[weekday] as number;
        const watchedS = profile.byWeekday.watchedS[weekday] as number;
        return html`<b>Les ${name}s</b><br/>en moyenne par ${name} : ${
          count === 0 ? '—' : `${formatDecimal(viewings / count)} vidéos · ${formatWatched(watchedS / count)}`
        }<br/>${plural(viewings, 'visionnage', 'visionnages')} sur ${plural(count, name, `${name}s`)} de la période`;
      },
    });
  }, [profile, metric, days, colors]);

  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Sur la journée et sur la semaine</h3>
          <div class="sub">
            Par heure : part de ce qui a été vu à chaque heure (première ouverture du visionnage ; son temps
            regardé compte dans cette heure), journée de 5 h à 5 h · par jour de la semaine : moyenne par jour
            de ce type dans la période, avec tous les visionnages, heure connue ou non · selon tous les
            filtres · clic sur une barre : la détailler
          </div>
        </div>
        <div class="toolbar">
          <Segmented
            label="Mesure des heures et des jours"
            options={METRICS}
            value={metric}
            onChange={setMetric}
          />
        </div>
      </div>
      <CoverageLine coverage={profile.coverage} />
      <div class="split">
        {profile.coverage.known === 0 ? (
          <div class="empty-page">Aucun visionnage à l'heure connue.</div>
        ) : (
          <Chart
            option={hourOption}
            height={220}
            label={`Répartition par heure : ${metric === 'watched' ? 'temps regardé' : 'vidéos'}`}
            slicesAt={(position) => {
              const hour = JOURNEE_HOURS[position];
              return hour === undefined || (profile.byHour.viewings[hour] as number) === 0
                ? null
                : [{ kind: 'hour', hour }];
            }}
          />
        )}
        {range === null ? (
          <div class="empty-page">Aucun jour de la période dans l'historique.</div>
        ) : (
          <Chart
            option={weekdayOption}
            height={220}
            label={`Répartition par jour de la semaine : ${metric === 'watched' ? 'temps regardé' : 'vidéos'}`}
            slicesAt={(weekday) =>
              weekday < 0 || weekday > 6 || (profile.byWeekday.viewings[weekday] as number) === 0
                ? null
                : [{ kind: 'weekday', weekday }]
            }
          />
        )}
      </div>
    </div>
  );
}

/** Title of a cell of the map: "Vendredi, de 18 h à 19 h", "Nuit du vendredi au samedi, de 1 h à 2 h". */
function cellTitle(row: number, hour: number): string {
  if (hour >= JOURNEE_START_HOUR) return `${capitalised(weekdayLabel(row))}, ${formatHourRange(hour)}`;
  return `Nuit du ${weekdayLabel(row)} au ${weekdayLabel((row + 1) % 7)}, ${formatHourRange(hour)}`;
}

/** The slices of a cell: its calendar day of the week (the next one at night) and its hour. */
export function cellSlices(row: number, hour: number): Slice[] {
  const weekday = hour < JOURNEE_START_HOUR ? (row + 1) % 7 : row;
  return [
    { kind: 'weekday', weekday },
    { kind: 'hour', hour },
  ];
}

/** The hour × day map (catalogue §4): when I watch. */
export function HourMapCard(props: { profile: HourProfile; range: DayRange | null }) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const { profile, range } = props;
  const [metric, setMetric] = useState<Metric>('watched');
  const days = useMemo(() => weekdayCounts(range), [range]);
  // Per cell, row-major in the order of the journée: the average per day of its row's type in the period.
  const cells = useMemo(
    () =>
      WEEKDAYS.flatMap((row) =>
        JOURNEE_HOURS.map((hour) => {
          const count = days[row] as number;
          return count === 0 ? 0 : countOf(profile.grid, metric, row * 24 + hour) / count;
        }),
      ),
    [profile, metric, days],
  );
  const thresholds = useMemo(() => levelThresholds(cells), [cells]);
  const option = useMemo(
    () =>
      hourMapOption({
        hours: HOUR_LABELS,
        days: WEEKDAYS.map((row) => capitalised(weekdayLabel(row))),
        levels: cells.map((value) => levelOf(value, thresholds)),
        colors,
        tooltip: (index) => {
          const row = Math.floor(index / 24);
          const hour = JOURNEE_HOURS[index % 24] as number;
          const position = row * 24 + hour;
          const viewings = profile.grid.viewings[position] as number;
          const name = weekdayLabel(row);
          return html`<b>${cellTitle(row, hour)}</b><br/>${
            viewings === 0
              ? 'aucun visionnage'
              : html`${amount(metric, cells[index] ?? 0)} en moyenne par ${name}<br/>${plural(viewings, 'visionnage', 'visionnages')} · ${formatWatched(profile.grid.watchedS[position] as number)}`
          }`;
        },
      }),
    [cells, thresholds, profile, metric, colors],
  );
  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Heure × jour de la semaine</h3>
          <div class="sub">
            Quand je regarde : moyenne par jour de ce type dans la période · lignes : journées de 5 h à 5 h
            (la nuit du vendredi au samedi est sur la ligne du vendredi) · couleurs : quartiles des cases non
            vides, comme le calendrier · selon tous les filtres · clic sur une case : la détailler (jour du
            calendrier et heure)
          </div>
        </div>
        <div class="toolbar">
          <Segmented
            label="Couleur de la carte selon"
            options={METRICS}
            value={metric}
            onChange={setMetric}
          />
        </div>
      </div>
      <CoverageLine coverage={profile.coverage} />
      {profile.coverage.known === 0 || range === null ? (
        <div class="empty-page">Aucun visionnage à l'heure connue.</div>
      ) : (
        <>
          <Chart
            option={option}
            height={230}
            label={`Carte heure × jour de la semaine : ${metric === 'watched' ? 'temps regardé' : 'vidéos'}`}
            slicesAt={(index) => {
              const row = Math.floor(index / 24);
              const hour = JOURNEE_HOURS[index % 24];
              if (hour === undefined || row > 6 || (profile.grid.viewings[row * 24 + hour] as number) === 0)
                return null;
              return cellSlices(row, hour);
            }}
          />
          <div class="legend">
            <span>Moins</span>
            {[colors.empty, ...colors.levels].map((color) => (
              <i key={color} style={{ background: color }} />
            ))}
            <span>Plus</span>
          </div>
        </>
      )}
    </div>
  );
}

const percentOfDay = (seconds: number) => (seconds / 86_400) * 100;

/** Watched time of a day as a share of 24 h (D-50 averages) and of the activity range (D-58). */
export function DayShareCard(props: {
  averages: Averages | null;
  ranges: ActivityRanges;
  coverage: HourCoverage;
}) {
  const { averages, ranges } = props;
  const perJournee = ranges.journees === 0 ? 0 : ranges.watchedS / ranges.journees;
  const meanRange = ranges.journees === 0 ? 0 : ranges.rangeS / ranges.journees;
  const rangeShare = ranges.rangeS === 0 ? null : (ranges.watchedS / ranges.rangeS) * 100;
  return (
    <div class="card">
      <h3>Part de la journée</h3>
      <div class="sub">
        Temps regardé moyen par jour en part de 24 h (moyennes de l'accueil, tous les visionnages) et en part
        de la plage d'activité (visionnages à l'heure connue) · selon tous les filtres
      </div>
      <div class="tiles">
        <div class="tile">
          <div class="k">Part de 24 h</div>
          <div class="v num">
            {averages === null ? '—' : `${formatDecimal(percentOfDay(averages.watchedS.perDay))} %`}
          </div>
          <div class="s">
            {averages === null
              ? 'aucun jour de la période'
              : `${formatWatched(averages.watchedS.perDay)} par jour de la période${
                  averages.watchedS.perActiveDay === null
                    ? ''
                    : ` · ${formatDecimal(percentOfDay(averages.watchedS.perActiveDay))} % (${formatWatched(averages.watchedS.perActiveDay)}) par jour actif`
                }`}
          </div>
        </div>
        <div class="tile">
          <div class="k">Plage d'activité moyenne</div>
          <div class="v num">{ranges.journees === 0 ? '—' : formatWatched(meanRange)}</div>
          <div class="s">
            De la première vidéo ouverte à la fin estimée de la dernière (ouverture + temps regardé), sur{' '}
            {plural(ranges.journees, 'journée', 'journées')} de 5 h à 5 h avec une heure connue
          </div>
        </div>
        <div class="tile">
          <div class="k">Part de la plage regardée</div>
          <div class="v num">{rangeShare === null ? '—' : formatPercent(Math.round(rangeShare))}</div>
          <div class="s">
            {ranges.journees === 0
              ? 'aucune journée avec une heure connue'
              : `${formatWatched(perJournee)} regardées par journée en moyenne · ${formatPercent(
                  Math.round((ranges.overFull / ranges.journees) * 100),
                )} des journées dépassent 100 % : des vidéos qui se chevauchent, chacune comptée en entier`}
          </div>
        </div>
      </div>
      {ranges.journees === 0 ? null : (
        <>
          <div class="day-meter" role="img" aria-label="Une journée active moyenne sur 24 h">
            <span class="range" style={{ width: `${Math.min(100, percentOfDay(meanRange))}%` }}>
              <span class="watched" style={{ width: `${Math.min(100, rangeShare ?? 0)}%` }} />
            </span>
          </div>
          <div class="legend">
            <i class="swatch watched" /> temps regardé
            <span class="sep">
              <i class="swatch range" /> reste de la plage d'activité
            </span>
            <span class="sep">
              <i class="swatch day" /> reste des 24 h · une journée active moyenne
            </span>
          </div>
        </>
      )}
      <CoverageLine coverage={props.coverage} />
    </div>
  );
}

const clock = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' });

/** "22 h 07": the local clock time of an instant (display only, a few per render). */
function formatClockOf(ms: number): string {
  const parts: Record<string, string> = {};
  for (const part of clock.formatToParts(ms)) parts[part.type] = part.value;
  return formatTime(Number(parts.hour), Number(parts.minute));
}

/** The slice of a session: the first openings of its first and last viewings. */
export function sessionSlice(viewings: readonly DatasetViewing[], session: Session): Slice | null {
  const from = viewings[session.first]?.at;
  const to = viewings[session.last]?.at;
  return from == null || to == null ? null : { kind: 'session', from, to };
}

/** Sessions (D-57): how many, how long, when they start, the longest. */
export function SessionsCard(props: {
  sessions: readonly Session[];
  stats: SessionStats | null;
  coverage: HourCoverage;
}) {
  const state = useAppState();
  const { prepared, dataset } = useData();
  const { stats } = props;
  const longest = useMemo(() => longestSessions(props.sessions, 10), [props.sessions]);
  const open = (session: Session) => {
    const slice = sessionSlice(dataset.viewings, session);
    if (slice !== null) state.openPanel({ kind: 'detail', slices: [slice] });
  };
  const describe = (session: Session) => {
    const startHour = prepared.hour[session.first] as number;
    const startMinute = prepared.minute[session.first] as number;
    return `${formatLongDay(prepared.dayNum[session.first] as number)}, de ${formatTime(startHour, startMinute)} à ${formatClockOf(session.end)} · ${plural(session.viewings, 'vidéo', 'vidéos')}`;
  };
  const clockOf = (minutes: number) => {
    const { hour, minute } = journeeClock(minutes);
    return formatTime(hour, minute);
  };
  const [first, ...rest] = longest;
  return (
    <div class="card">
      <h3>Séances</h3>
      <div class="sub">
        Visionnages enchaînés : chacun ouvert moins de 30 min après la fin estimée de la séance (ouverture +
        temps regardé selon les réglages) · durée : de la première ouverture à la fin estimée la plus tardive
        · visionnages à l'heure connue · selon tous les filtres ; une séance coupée par une borne de la
        période ne compte que sa partie dedans · clic : ses vidéos
      </div>
      <CoverageLine coverage={props.coverage} />
      {stats === null ? (
        <div class="empty-page">Aucune séance : aucun visionnage à l'heure connue.</div>
      ) : (
        <div class="split even">
          <div class="tiles stacked">
            <div class="tile">
              <div class="k">Séances</div>
              <div class="v num">{formatNumber(stats.count)}</div>
              <div class="s">
                {formatPercent(Math.round((stats.single / stats.count) * 100))} d'un seul visionnage ·{' '}
                {formatDecimal(props.coverage.known / stats.count)} vidéos par séance en moyenne
              </div>
            </div>
            <div class="tile">
              <div class="k">Durée moyenne</div>
              <div class="v num">{formatWatched(stats.meanS)}</div>
              <div class="s">médiane {formatWatched(stats.medianS)}</div>
            </div>
            <div class="tile">
              <div class="k">Début typique</div>
              <div class="v num">{clockOf(stats.start.median)}</div>
              <div class="s">
                heure médiane des débuts (journée de 5 h à 5 h) · la moitié des séances commencent entre{' '}
                {clockOf(stats.start.q1)} et {clockOf(stats.start.q3)}
              </div>
            </div>
          </div>
          <div class="runs">
            <div class="k">Plus longues séances</div>
            {first === undefined ? null : (
              <>
                <button type="button" class="best" onClick={() => open(first)}>
                  <span class="v num">{formatWatched(sessionDurationS(first))}</span>
                  <span class="s">{describe(first)}</span>
                </button>
                {rest.length === 0 ? null : (
                  <ol start={2}>
                    {rest.map((session) => (
                      <li key={session.first}>
                        <button type="button" class="link-button" onClick={() => open(session)}>
                          <span class="num">{formatWatched(sessionDurationS(session))}</span> ·{' '}
                          {describe(session)}
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
