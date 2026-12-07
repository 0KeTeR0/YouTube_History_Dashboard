/**
 * A stand-in for `echarts/core` in the component tests (happy-dom draws no canvas): it records the charts
 * created, their theme, options and click handler. Use: vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts')).
 */
type Handler = (params: { dataIndex?: number }) => void;

export type FakeChart = {
  theme: string;
  options: unknown[];
  handlers: Map<string, Handler>;
  disposed: boolean;
  /** Simulates a click on the data item `dataIndex`. */
  click: (dataIndex: number) => void;
};

export const instances: FakeChart[] = [];

export function use() {}
export function registerTheme() {}

export function init(_element: unknown, theme: string) {
  const chart: FakeChart = {
    theme,
    options: [],
    handlers: new Map(),
    disposed: false,
    click: (dataIndex) => chart.handlers.get('click')?.({ dataIndex }),
  };
  instances.push(chart);
  return {
    on: (event: string, handler: Handler) => chart.handlers.set(event, handler),
    setOption: (option: unknown) => chart.options.push(option),
    resize: () => {},
    dispose: () => {
      chart.disposed = true;
    },
  };
}
