/**
 * The common ECharts component (docs/01-ARCHITECTURE.md §2.2, D-23): ECharts imported by modules, canvas
 * rendering, one place for the theme (light and dark), the resizing, the disposal, and the click that opens the
 * drill-down list of a slice (§2.3).
 */
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'preact/hooks';
import type { Slice } from '../../core/query/index.ts';
import { useAppState } from '../state/context.ts';
import { CHART_THEMES } from './themes.ts';

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer]);
for (const [name, theme] of Object.entries(CHART_THEMES)) echarts.registerTheme(name, theme);

export type ChartOption = echarts.EChartsCoreOption;

export function Chart(props: {
  option: ChartOption;
  height: number;
  /** Accessible description of the figure. */
  label: string;
  /** Slices designated by a click on the data item `dataIndex`; null: nothing to detail. */
  slicesAt?: (dataIndex: number) => Slice[] | null;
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

  // Created per theme (ECharts takes its theme at creation); disposed with the component.
  useEffect(() => {
    const host = element.current;
    if (host === null) return;
    const instance = echarts.init(host, `yohida-${theme}`, { renderer: 'canvas' });
    chart.current = instance;
    instance.on('click', (params) => {
      const slices = slicesAt.current?.(params.dataIndex ?? -1) ?? null;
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

  useEffect(() => {
    chart.current?.setOption(props.option, { notMerge: true });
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
