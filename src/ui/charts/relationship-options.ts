/**
 * Options of the figures of "Ma relation avec les chaînes" (P5): the frise of the story of a channel, loyal or
 * passing (scatter), old and new loves (stacked areas), the lifespans and the ways of discovery (bars).
 */
import type { ChartOption } from './Chart.tsx';
import type { Html } from './html.ts';
import { CHART_COLORS } from './themes.ts';

type Theme = 'light' | 'dark';

const grid = {
  left: 8,
  right: 12,
  top: 12,
  bottom: 4,
  outerBoundsMode: 'same',
  outerBoundsContain: 'axisLabel',
};

const itemTooltip = (tooltip: (index: number, series: number) => Html) => ({
  trigger: 'item',
  formatter: (params: unknown) => {
    const { dataIndex, seriesIndex } = params as { dataIndex: number; seriesIndex: number };
    return tooltip(dataIndex, seriesIndex ?? 0).html;
  },
});

/**
 * The frise of a story: viewings month by month over the whole relationship; the months outside the period in
 * the colour of the days outside the period (D-50, like the calendar).
 */
export function storyOption(props: {
  theme: Theme;
  categories: string[];
  values: number[];
  inPeriod: boolean[];
  tooltip: (index: number) => Html;
}): ChartOption {
  const colors = CHART_COLORS[props.theme];
  return {
    animationDuration: 300,
    grid: { ...grid, top: 8 },
    tooltip: itemTooltip((index) => props.tooltip(index)),
    xAxis: { type: 'category', data: props.categories },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        type: 'bar',
        barMaxWidth: 18,
        barMinHeight: 0,
        cursor: 'pointer',
        emphasis: { focus: 'none' },
        data: props.values.map((value, index) => ({
          value,
          itemStyle: {
            color: props.inPeriod[index] ? colors.series : colors.empty,
            borderRadius: [2, 2, 0, 0],
          },
        })),
      },
    ],
  };
}

/**
 * Loyal or passing: one point per channel, the years it was watched (spread a little around the integer, by a
 * hue of its id, so that the points of one year do not all fall on one line) and its viewings (logarithmic).
 */
/** Groups of loyal or passing, in the order they are drawn (the badges over the others). */
export const FIDELITY_GROUPS = ['other', 'loyal', 'crush', 'both'] as const;
export type FidelityGroup = (typeof FIDELITY_GROUPS)[number];
/** Sizes of the points (px) by class of watched time, the largest drawn first and the smallest over them. */
export const FIDELITY_SIZES = [26, 19, 13, 8, 5] as const;
export type FidelityPoint = { x: number; y: number; size: number; group: FidelityGroup };
export type FidelitySeries = { group: FidelityGroup; size: number; points: number[] };

/**
 * The series of loyal or passing: one per group and class of size, always all of them (the options of a figure
 * keep the same shape, D-54), each with the indices of its points into `points`.
 */
export function fidelitySeries(points: readonly FidelityPoint[]): FidelitySeries[] {
  const series = FIDELITY_GROUPS.flatMap((group) =>
    FIDELITY_SIZES.map((size): FidelitySeries => ({ group, size, points: [] })),
  );
  points.forEach((point, index) => {
    let nearest = 0;
    FIDELITY_SIZES.forEach((size, position) => {
      if (Math.abs(size - point.size) < Math.abs((FIDELITY_SIZES[nearest] as number) - point.size))
        nearest = position;
    });
    series[FIDELITY_GROUPS.indexOf(point.group) * FIDELITY_SIZES.length + nearest]?.points.push(index);
  });
  return series;
}

/**
 * Loyal or passing: some thousand points, each series drawn in one path (the "large" mode of ECharts: one size
 * per series, hence the classes of size) and without animation, within the margin of a change of filter. An
 * empty series stays in the usual mode (`largeThreshold`: ECharts 6 breaks on an empty large series) (D-72).
 */
export function fidelityOption(props: {
  theme: Theme;
  points: readonly FidelityPoint[];
  series: readonly FidelitySeries[];
  maxYears: number;
  /** Tooltip of a point, by its index into `points`. */
  tooltip: (index: number) => Html;
}): ChartOption {
  const colors = CHART_COLORS[props.theme];
  const fill: Record<FidelityGroup, string> = {
    crush: colors.series,
    loyal: colors.second,
    both: colors.third,
    other: colors.text3,
  };
  return {
    animation: false,
    grid: { ...grid, left: 12, top: 28, bottom: 30 },
    tooltip: itemTooltip((index, series) => props.tooltip(props.series[series]?.points[index] ?? -1)),
    xAxis: {
      type: 'value',
      name: 'années où je l’ai regardée',
      nameLocation: 'middle',
      nameGap: 24,
      min: 0,
      max: props.maxYears + 1,
      interval: 1,
      axisLabel: {
        formatter: (value: number) => (value === 0 || value > props.maxYears ? '' : String(value)),
      },
      splitLine: { show: false },
    },
    yAxis: { type: 'log', name: 'visionnages', min: 1, logBase: 10 },
    series: props.series.map(({ group, size, points }) => ({
      type: 'scatter',
      cursor: 'pointer',
      large: true,
      largeThreshold: 1,
      symbolSize: size,
      itemStyle: { color: fill[group], opacity: group === 'other' ? 0.35 : 0.85 },
      data: points.map((index) => {
        const point = props.points[index] as FidelityPoint;
        return [point.x, point.y];
      }),
    })),
  };
}

/** Hex of an sRGB colour at `t` (0–1) between two hex colours. */
function mix(from: string, to: string, t: number): string {
  const channel = (hex: string, offset: number) => Number.parseInt(hex.slice(1 + offset, 3 + offset), 16);
  return `#${[0, 2, 4]
    .map((offset) =>
      Math.round(channel(from, offset) + (channel(to, offset) - channel(from, offset)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/**
 * An ordinal ramp of one red for `count` classes, from faint (the first: the oldest) to strong (the last: the
 * newest), strong meaning the most contrast against the surface: dark on the light theme, light on the dark
 * theme (the order of the calendar's levels, D-53).
 */
export function ordinalRamp(theme: Theme, count: number): string[] {
  const [faint, strong] = theme === 'light' ? ['#ffc9c4', '#7a0d07'] : ['#5c1612', '#ffb3ad'];
  return Array.from({ length: count }, (_, index) =>
    mix(faint, strong, count === 1 ? 1 : index / (count - 1)),
  );
}

/** Old and new loves: one stacked area per year of discovery, over the years of the period. */
export function lovesOption(props: {
  theme: Theme;
  years: number[];
  discoveryYears: number[];
  values: number[][];
  valueLabel: (value: number) => string;
  tooltip: (yearIndex: number, discoveryIndex: number) => Html;
}): ChartOption {
  const colors = ordinalRamp(props.theme, props.discoveryYears.length);
  const surface = CHART_COLORS[props.theme].surface;
  return {
    animationDuration: 300,
    grid: { ...grid, right: 16, top: 36 },
    legend: { top: 0, type: 'scroll', textStyle: { color: CHART_COLORS[props.theme].text } },
    tooltip: itemTooltip((index, series) => props.tooltip(index, series)),
    xAxis: { type: 'category', data: props.years.map(String), boundaryGap: false },
    yAxis: { type: 'value', axisLabel: { formatter: props.valueLabel } },
    series: props.discoveryYears.map((year, column) => ({
      type: 'line',
      name: `découvertes en ${year}`,
      stack: 'loves',
      symbol: 'circle',
      symbolSize: 6,
      showSymbol: props.years.length <= 2,
      cursor: 'pointer',
      color: colors[column],
      lineStyle: { width: 1, color: surface },
      areaStyle: { color: colors[column], opacity: 1 },
      emphasis: { focus: 'series' },
      data: props.values.map((row) => row[column] ?? 0),
    })),
  };
}

/** Bars over classes or years, stacked by kind when there are several series. */
export function stackedBarsOption(props: {
  theme: Theme;
  categories: string[];
  series: { name: string; values: number[]; color: string }[];
  valueLabel: (value: number) => string;
  tooltip: (index: number, series: number) => Html;
  legend?: boolean;
  /** Top of the value axis (shares: 100). */
  max?: number;
}): ChartOption {
  return {
    animationDuration: 300,
    grid: { ...grid, top: props.legend ? 56 : 12 },
    legend: props.legend
      ? { top: 0, textStyle: { color: CHART_COLORS[props.theme].text }, itemWidth: 12, itemHeight: 10 }
      : { show: false },
    tooltip: itemTooltip(props.tooltip),
    xAxis: { type: 'category', data: props.categories },
    yAxis: { type: 'value', max: props.max ?? null, axisLabel: { formatter: props.valueLabel } },
    series: props.series.map((entry) => ({
      type: 'bar',
      name: entry.name,
      stack: 'kinds',
      barMaxWidth: 48,
      cursor: 'pointer',
      color: entry.color,
      emphasis: { focus: 'series' },
      data: entry.values,
    })),
  };
}
