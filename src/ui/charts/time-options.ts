/**
 * Options of the figures of time (docs/05-CATALOGUE.md §4): the activity calendar, the zoomable timeline and the
 * race of the channels. Day numbers become dates only here, by arithmetic (D-19); times are UTC midnights shown
 * in UTC, so that a day stays the day of the dataset whatever the machine's zone.
 */
import {
  type CalendarDay,
  type ChannelMetric,
  type ChannelRace,
  type DayRange,
  dayString,
  type Granularity,
  levelOf,
  type TimelineBucket,
} from '../../core/query/index.ts';
import { DAY_MS } from '../../core/time.ts';
import type { ChartOption } from './Chart.tsx';
import type { Html } from './html.ts';
import { logoStyles, richText } from './options.ts';
import type { CHART_COLORS } from './themes.ts';

type Colors = (typeof CHART_COLORS)['light'];

const DAY_LABELS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const MONTH_LABELS = 'janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'.split(' ');

/** Level shown by a calendar day: −1 outside the period or the history, 0 none, 1 to 4. */
export function calendarLevel(
  day: CalendarDay,
  metric: ChannelMetric,
  thresholds: readonly number[],
): number {
  if (day.state !== 'in') return -1;
  return levelOf(metric === 'watched' ? day.watchedS : day.viewings, thresholds);
}

export function calendarOption(props: {
  window: DayRange;
  days: CalendarDay[];
  metric: ChannelMetric;
  thresholds: readonly number[];
  /** Days marked by a dot (the channel of the band), animated one after the other. */
  marked: readonly number[];
  /** Diameter of the dots, below the width of a cell. */
  dotSize: number;
  colors: Colors;
  tooltip: (index: number) => Html;
}): ChartOption {
  const { colors } = props;
  const step = Math.min(40, 1200 / Math.max(1, props.marked.length));
  return {
    animationDuration: 300,
    tooltip: {
      trigger: 'item',
      formatter: (params: unknown) => {
        const { seriesIndex, dataIndex } = params as { seriesIndex: number; dataIndex: number };
        return seriesIndex === 0 ? props.tooltip(dataIndex).html : '';
      },
    },
    visualMap: {
      type: 'piecewise',
      show: false,
      seriesIndex: 0,
      dimension: 1,
      pieces: [
        { value: -1, color: colors.outside },
        { value: 0, color: colors.empty },
        ...colors.levels.map((color, index) => ({ value: index + 1, color })),
      ],
    },
    calendar: {
      range: [dayString(props.window.from), dayString(props.window.to)],
      top: 22,
      left: 30,
      right: 4,
      bottom: 2,
      cellSize: ['auto', 'auto'],
      orient: 'horizontal',
      splitLine: { show: false },
      itemStyle: { color: 'transparent', borderColor: colors.surface, borderWidth: 2 },
      dayLabel: { firstDay: 1, nameMap: DAY_LABELS, color: colors.text3, fontSize: 10, margin: 6 },
      monthLabel: { nameMap: MONTH_LABELS, color: colors.text3, fontSize: 11, margin: 6 },
      yearLabel: { show: false },
    },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data: props.days.map((day) => [
          dayString(day.dayNum),
          calendarLevel(day, props.metric, props.thresholds),
        ]),
        itemStyle: { borderColor: colors.surface, borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { borderColor: colors.ink, borderWidth: 1 } },
        cursor: 'pointer',
      },
      {
        type: 'scatter',
        coordinateSystem: 'calendar',
        silent: true,
        z: 3,
        data: props.marked.map((day) => [dayString(day), 1]),
        symbolSize: props.dotSize,
        itemStyle: { color: colors.ink, borderColor: colors.surface, borderWidth: props.dotSize > 4 ? 1 : 0 },
        animationDuration: 250,
        animationDelay: (index: number) => index * step,
      },
    ],
  };
}

/** Middle of a bucket, as the time of its bar. */
const middle = (bucket: TimelineBucket) => ((bucket.start + bucket.end + 1) / 2) * DAY_MS;

export function timelineOption(props: {
  buckets: TimelineBucket[];
  granularity: Granularity;
  colors: Colors;
  tooltip: (index: number) => Html;
  hoursLabel: (hours: number) => string;
  countLabel: (count: number) => string;
}): ChartOption {
  const { buckets, colors } = props;
  const bar = {
    type: 'bar',
    barMaxWidth: 26,
    barMinHeight: 0,
    itemStyle: { borderRadius: [2, 2, 0, 0] },
    emphasis: { focus: 'none' },
    cursor: 'pointer',
    large: buckets.length > 2000,
  };
  const grid = { left: 56, right: 16 };
  return {
    useUTC: true,
    animationDuration: 300,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const first = (Array.isArray(params) ? params[0] : params) as { dataIndex: number } | undefined;
        return first === undefined ? '' : props.tooltip(first.dataIndex).html;
      },
    },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    grid: [
      { ...grid, top: 28, height: '34%' },
      { ...grid, top: '56%', bottom: 64 },
    ],
    xAxis: [
      { type: 'time', gridIndex: 0, axisLabel: { show: false }, axisTick: { show: false } },
      { type: 'time', gridIndex: 1, axisLabel: { hideOverlap: true } },
    ],
    yAxis: [
      {
        type: 'value',
        gridIndex: 0,
        name: 'Temps regardé',
        nameTextStyle: { align: 'left', color: colors.text3 },
        axisLabel: { formatter: props.hoursLabel },
        splitNumber: 3,
      },
      {
        type: 'value',
        gridIndex: 1,
        name: 'Vidéos',
        nameTextStyle: { align: 'left', color: colors.text3 },
        minInterval: 1,
        axisLabel: { formatter: props.countLabel },
        splitNumber: 3,
      },
    ],
    // The slider only: an inside zoom of ECharts takes the wheel from the page, whatever its settings.
    dataZoom: [
      {
        type: 'slider',
        brushSelect: true,
        xAxisIndex: [0, 1],
        filterMode: 'weakFilter',
        bottom: 10,
        height: 22,
        borderColor: colors.border,
        fillerColor: 'rgba(128,128,128,0.12)',
        dataBackground: { lineStyle: { color: colors.text3 }, areaStyle: { color: colors.grid } },
        labelFormatter: '',
      },
    ],
    series: [
      {
        ...bar,
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: buckets.map((bucket) => [middle(bucket), Math.round(bucket.watchedS / 36) / 100]),
      },
      {
        ...bar,
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: buckets.map((bucket) => [middle(bucket), bucket.viewings]),
      },
    ],
  };
}

/** One frame of the race: the cumulative values of `frame` (a month), the first `count` channels shown. */
export function raceOption(props: {
  race: ChannelRace;
  frame: number;
  count: number;
  metric: ChannelMetric;
  names: string[];
  logos: (string | null)[];
  durationMs: number;
  colors: Colors;
  valueLabel: (value: number) => string;
}): ChartOption {
  const values = (props.race.values[props.frame] ?? []).map((value) =>
    props.metric === 'watched' ? Math.round(value / 36) / 100 : value,
  );
  return {
    animationDuration: 0,
    animationDurationUpdate: props.durationMs,
    animationEasing: 'linear',
    animationEasingUpdate: 'linear',
    grid: { left: 8, right: 80, top: 6, bottom: 6, outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    xAxis: { type: 'value', max: 'dataMax', show: false },
    yAxis: {
      type: 'category',
      inverse: true,
      max: props.count - 1,
      data: props.names.map((_, index) => String(index)),
      animationDuration: 300,
      animationDurationUpdate: 300,
      axisLabel: {
        formatter: (value: string) => {
          const index = Number(value);
          // A channel not reached yet (0) shows nothing: it is not among the first.
          if ((values[index] ?? 0) <= 0) return '';
          const logo = props.logos[index] === null ? '' : `{l${index}|} `;
          return `${logo}${richText(props.names[index] ?? '', 26)}`;
        },
        rich: logoStyles(props.logos, 18),
      },
    },
    series: [
      {
        type: 'bar',
        realtimeSort: true,
        data: values,
        barMaxWidth: 22,
        itemStyle: { borderRadius: [0, 4, 4, 0] },
        label: {
          show: true,
          position: 'right',
          valueAnimation: true,
          color: props.colors.text,
          textBorderWidth: 0,
          formatter: (params: { value: number }) => (params.value > 0 ? props.valueLabel(params.value) : ''),
        },
        emphasis: { focus: 'none' },
        cursor: 'pointer',
      },
    ],
  };
}
