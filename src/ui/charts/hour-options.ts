/**
 * Options of the figures of hours (docs/05-CATALOGUE.md §4, P3): bars by hour or by day of the week, and the
 * hour × day map, whose colour levels are those of the activity calendar (D-53).
 */
import type { ChartOption } from './Chart.tsx';
import type { Html } from './html.ts';
import type { CHART_COLORS } from './themes.ts';

type Colors = (typeof CHART_COLORS)['light'];

/** Bars on a category axis: one value per category, a tooltip per bar. */
export function categoryBarsOption(props: {
  categories: string[];
  values: number[];
  /** Name of the value axis. */
  name: string;
  valueLabel: (value: number) => string;
  tooltip: (index: number) => Html;
  colors: Colors;
  /** Category labels slanted by this angle, all shown (long labels, e.g. classes). */
  labelRotate?: number;
}): ChartOption {
  const rotate = props.labelRotate ?? 0;
  return {
    animationDuration: 300,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const first = (Array.isArray(params) ? params[0] : params) as { dataIndex: number } | undefined;
        return first === undefined ? '' : props.tooltip(first.dataIndex).html;
      },
    },
    grid: { left: 52, right: 12, top: 30, bottom: rotate === 0 ? 26 : 52 },
    xAxis: {
      type: 'category',
      data: props.categories,
      axisLabel: rotate === 0 ? { hideOverlap: true } : { interval: 0, rotate },
    },
    yAxis: {
      type: 'value',
      name: props.name,
      nameTextStyle: { align: 'left', color: props.colors.text3 },
      axisLabel: { formatter: props.valueLabel },
      splitNumber: 3,
    },
    series: [
      {
        type: 'bar',
        data: props.values,
        barMaxWidth: 34,
        itemStyle: { borderRadius: [2, 2, 0, 0] },
        emphasis: { focus: 'none' },
        cursor: 'pointer',
      },
    ],
  };
}

/**
 * The hour × day map: rows the days of the week (Monday on top), columns the hours of the journée. Also the map of
 * the years × classes of the videos page (P4): rows the years, columns the classes.
 */
export function hourMapOption(props: {
  hours: string[];
  days: string[];
  /** Level of each cell (0 none, 1 to 4), row-major: row × hours + column. */
  levels: number[];
  tooltip: (index: number) => Html;
  colors: Colors;
  /** Column labels slanted by this angle, all shown (long labels, e.g. classes). */
  labelRotate?: number;
}): ChartOption {
  const { colors } = props;
  const columns = props.hours.length;
  const rotate = props.labelRotate ?? 0;
  return {
    animationDuration: 300,
    tooltip: {
      trigger: 'item',
      formatter: (params: unknown) => props.tooltip((params as { dataIndex: number }).dataIndex).html,
    },
    grid: { left: 82, right: 12, top: 6, bottom: rotate === 0 ? 26 : 52 },
    xAxis: {
      type: 'category',
      data: props.hours,
      splitArea: { show: false },
      axisLine: { show: false },
      axisLabel: rotate === 0 ? { hideOverlap: true } : { interval: 0, rotate },
    },
    yAxis: { type: 'category', data: props.days, inverse: true, axisLine: { show: false } },
    visualMap: {
      type: 'piecewise',
      show: false,
      seriesIndex: 0,
      dimension: 2,
      pieces: [
        { value: 0, color: colors.empty },
        ...colors.levels.map((color, index) => ({ value: index + 1, color })),
      ],
    },
    series: [
      {
        type: 'heatmap',
        data: props.levels.map((level, index) => [index % columns, Math.floor(index / columns), level]),
        itemStyle: { borderColor: colors.surface, borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { borderColor: colors.ink, borderWidth: 1 } },
        cursor: 'pointer',
      },
    ],
  };
}
