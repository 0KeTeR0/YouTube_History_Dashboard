/** Options of the shell's figures: one bar series over categories, with a French tooltip. */
import type { ChartOption } from './Chart.tsx';

export function barOption(props: {
  categories: string[];
  values: number[];
  /** Tooltip of the item `index`. */
  tooltip: (index: number) => string;
  /** Labels of the value axis. */
  axisLabel: (value: number) => string;
  /** Show one category label out of `interval + 1` (null: automatic). */
  labelInterval?: number | null;
}): ChartOption {
  return {
    animationDuration: 300,
    // Axis labels inside the box (ECharts 6: what `containLabel` did).
    grid: { left: 8, right: 8, top: 12, bottom: 4, outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    tooltip: {
      trigger: 'item',
      formatter: (params: unknown) => props.tooltip((params as { dataIndex: number }).dataIndex),
    },
    xAxis: {
      type: 'category',
      data: props.categories,
      axisLabel: props.labelInterval == null ? {} : { interval: props.labelInterval },
    },
    yAxis: { type: 'value', axisLabel: { formatter: props.axisLabel } },
    series: [
      {
        type: 'bar',
        data: props.values,
        barMaxWidth: 48,
        itemStyle: { borderRadius: [4, 4, 0, 0] },
        emphasis: { focus: 'none' },
        cursor: 'pointer',
      },
    ],
  };
}
