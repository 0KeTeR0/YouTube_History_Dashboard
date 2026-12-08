/**
 * The common ECharts component (docs/01-ARCHITECTURE.md §2.2, D-23): ECharts imported by modules, canvas
 * rendering, one place for the theme (light and dark), the French dates of the time axes, the resizing, the
 * disposal, the reduced motion, and the click that opens the drill-down list of a slice (§2.3). Each new option
 * of a figure is merged into the previous one: a figure's options always carry the same keys (D-54).
 */
import { BarChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts';
import {
  CalendarComponent,
  DataZoomSliderComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapPiecewiseComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Slice } from '../../core/query/index.ts';
import { useAppState } from '../state/context.ts';
import { CHART_THEMES } from './themes.ts';

echarts.use([
  BarChart,
  HeatmapChart,
  LineChart,
  ScatterChart,
  CalendarComponent,
  DataZoomSliderComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapPiecewiseComponent,
  CanvasRenderer,
]);
for (const [name, theme] of Object.entries(CHART_THEMES)) echarts.registerTheme(name, theme);

/** French names of the time axes (the other texts of ECharts are not shown); the rest falls back to English. */
const MONTHS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(
  ' ',
);
const DAYS = 'dimanche lundi mardi mercredi jeudi vendredi samedi'.split(' ');
echarts.registerLocale('FR', {
  time: {
    month: MONTHS,
    monthAbbr: 'janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'.split(' '),
    dayOfWeek: DAYS,
    dayOfWeekAbbr: 'dim. lun. mar. mer. jeu. ven. sam.'.split(' '),
  },
} as Parameters<typeof echarts.registerLocale>[1]);

export type ChartOption = echarts.EChartsCoreOption;

/** Whether the system asks to reduce motion: the animations of the figures are then off. */
export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Chart(props: {
  option: ChartOption;
  height: number;
  /** Accessible description of the figure. */
  label: string;
  /** Slices designated by a click on the data item `dataIndex` of series `seriesIndex`; null: nothing to detail. */
  slicesAt?: (dataIndex: number, seriesIndex: number) => Slice[] | null;
  /** The drill-down list stacks on the side panel (figure inside the panel) rather than replacing it. */
  stack?: boolean;
}) {
  const state = useAppState();
  const theme = state.theme.value;
  const element = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const onSlices = useRef<(slices: Slice[]) => void>(() => {});
  const slicesAt = useRef(props.slicesAt);
  slicesAt.current = props.slicesAt;
  onSlices.current = (slices) => {
    const entry = { kind: 'detail', slices } as const;
    if (props.stack) state.pushPanel(entry);
    else state.openPanel(entry);
  };

  // Created per theme (ECharts takes its theme at creation); disposed with the component. Layout effects: the
  // figures are updated in the same task as the page, never one frame late (and the 200 ms measure counts them).
  useLayoutEffect(() => {
    const host = element.current;
    if (host === null) return;
    const instance = echarts.init(host, `yohida-${theme}`, { renderer: 'canvas', locale: 'FR' });
    chart.current = instance;
    instance.on('click', (params) => {
      const slices = slicesAt.current?.(params.dataIndex ?? -1, params.seriesIndex ?? 0) ?? null;
      if (slices !== null) onSlices.current(slices);
    });
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(() => instance.resize()) : null;
    observer?.observe(host);
    return () => {
      observer?.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, [theme]);

  useLayoutEffect(() => {
    const option = reducedMotion() ? { ...props.option, animation: false } : props.option;
    // Merged into the previous option (the options of one figure keep the same shape): ECharts updates what
    // changed instead of rebuilding the figure, several times cheaper, and animates the change.
    chart.current?.setOption(option, { notMerge: false });
  }, [props.option, theme]);

  return (
    <div
      class="chart"
      ref={element}
      role="img"
      aria-label={props.label}
      style={{ height: `${props.height}px` }}
    />
  );
}
