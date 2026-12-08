/**
 * A stand-in for `echarts/core` in the component tests (happy-dom draws no canvas): it records the charts
 * created, their theme, options and click handler. Use: vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts')).
 */
type Handler = (params: { dataIndex?: number; seriesIndex?: number }) => void;

export type FakeChart = {
  /** The element the chart was created in. */
  element: unknown;
  theme: string;
  options: unknown[];
  /** Options of setOption, with whether each replaced the previous one (notMerge). */
  merges: boolean[];
  handlers: Map<string, Handler>;
  disposed: boolean;
  /** Simulates a click on the data item `dataIndex` of series `seriesIndex` (0 by default). */
  click: (dataIndex: number, seriesIndex?: number) => void;
};

export const instances: FakeChart[] = [];

export function use() {}
export function registerTheme() {}
export function registerLocale() {}

export function init(element: unknown, theme: string) {
  const chart: FakeChart = {
    element,
    theme,
    options: [],
    merges: [],
    handlers: new Map(),
    disposed: false,
    click: (dataIndex, seriesIndex = 0) => chart.handlers.get('click')?.({ dataIndex, seriesIndex }),
  };
  instances.push(chart);
  return {
    on: (event: string, handler: Handler) => chart.handlers.set(event, handler),
    setOption: (option: unknown, settings?: { notMerge?: boolean }) => {
      chart.options.push(option);
      chart.merges.push(settings?.notMerge === false);
    },
    resize: () => {},
    dispose: () => {
      chart.disposed = true;
    },
  };
}
