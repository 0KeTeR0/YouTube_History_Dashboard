/**
 * Options of the figures of the channels page (docs/05-CATALOGUE.md §5, P4): the retention cloud, one point per
 * channel (bars × completion), with the thresholds of the settings (D-62) as lines.
 */
import type { ChartOption } from './Chart.tsx';
import type { Html } from './html.ts';
import type { CHART_COLORS } from './themes.ts';

type Colors = (typeof CHART_COLORS)['light'];

/** A point of the cloud: number of bars, completion rounded to the percent (as the lists show it). */
export type RetentionPoint = [number, number];

export function retentionOption(props: {
  /** Channels with enough bars, and the others (drawn faint: their mean does not count). */
  counted: RetentionPoint[];
  few: RetentionPoint[];
  finishedMin: number;
  abandonedMax: number;
  minBars: number;
  /** Tooltip of point `dataIndex` of series `seriesIndex` (0: few, 1: counted). */
  tooltip: (seriesIndex: number, dataIndex: number) => Html;
  colors: Colors;
}): ChartOption {
  const { colors } = props;
  const line = { color: colors.text3, type: 'dashed', width: 1 };
  const label = (text: string) => ({ formatter: text, color: colors.text3, fontSize: 11 });
  return {
    animationDuration: 300,
    tooltip: {
      trigger: 'item',
      formatter: (params: unknown) => {
        const { seriesIndex, dataIndex } = params as { seriesIndex: number; dataIndex: number };
        return props.tooltip(seriesIndex, dataIndex).html;
      },
    },
    grid: { left: 46, right: 118, top: 14, bottom: 36 },
    xAxis: {
      type: 'log',
      min: 1,
      logBase: 10,
      name: 'barres',
      nameLocation: 'middle',
      nameGap: 24,
      nameTextStyle: { color: colors.text3 },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      interval: 25,
      axisLabel: { formatter: '{value} %' },
    },
    series: [
      {
        type: 'scatter',
        data: props.few,
        symbolSize: 5,
        itemStyle: { color: colors.text3, opacity: 0.3 },
        emphasis: { focus: 'none' },
        cursor: 'pointer',
        z: 1,
      },
      {
        type: 'scatter',
        data: props.counted,
        symbolSize: 8,
        itemStyle: { color: colors.series, opacity: 0.75, borderColor: colors.surface, borderWidth: 1 },
        emphasis: { focus: 'none' },
        cursor: 'pointer',
        z: 2,
        markLine: {
          silent: true,
          symbol: 'none',
          animation: false,
          lineStyle: line,
          data: [
            { yAxis: props.finishedMin, label: label(`finie ≥ ${props.finishedMin} %`) },
            { yAxis: props.abandonedMax, label: label(`abandonnée ≤ ${props.abandonedMax} %`) },
            { xAxis: props.minBars, label: label(`${props.minBars} barres`) },
          ],
        },
      },
    ],
  };
}
