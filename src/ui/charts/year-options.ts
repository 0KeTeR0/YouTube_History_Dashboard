/**
 * Options of "Mon année YouTube" (P6): the year month by month, its bars next to those of the same days of the
 * previous year (pale, not clickable: they are outside the period, D-74).
 */
import type { ChartOption } from './Chart.tsx';
import type { Html } from './html.ts';
import { CHART_COLORS } from './themes.ts';

type Theme = 'light' | 'dark';

/** Initials of the months, the categories of the axis. */
export const MONTH_INITIALS = ['j', 'f', 'm', 'a', 'm', 'j', 'j', 'a', 's', 'o', 'n', 'd'] as const;

export function monthsOption(props: {
  theme: Theme;
  /** Per month 1–12 (index 0–11): the value of the year, null outside the history. */
  values: (number | null)[];
  /** The same of the previous year on the same days; null without previous year. */
  previous: (number | null)[] | null;
  valueLabel: (value: number) => string;
  tooltip: (month: number) => Html;
}): ChartOption {
  const colors = CHART_COLORS[props.theme];
  const bar = { type: 'bar', barMaxWidth: 22, barGap: '10%', emphasis: { focus: 'none' } };
  return {
    animationDuration: 300,
    grid: { left: 8, right: 8, top: 12, bottom: 4, outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const first = (Array.isArray(params) ? params[0] : params) as { dataIndex: number } | undefined;
        return first === undefined ? '' : props.tooltip(first.dataIndex).html;
      },
    },
    xAxis: { type: 'category', data: [...MONTH_INITIALS] },
    yAxis: { type: 'value', axisLabel: { formatter: props.valueLabel } },
    // Always two series, the previous one empty without previous year: the options keep their shape (D-54).
    series: [
      {
        ...bar,
        name: 'previous',
        silent: true,
        color: colors.levels[0],
        data: props.previous ?? props.values.map(() => null),
      },
      {
        ...bar,
        name: 'year',
        cursor: 'pointer',
        color: colors.series,
        itemStyle: { borderRadius: [3, 3, 0, 0] },
        data: props.values,
      },
    ],
  };
}
