/** Options of the shell's figures: one bar series over categories, with a French tooltip. */
import type { ChartOption } from './Chart.tsx';
import type { Html } from './html.ts';

export function barOption(props: {
  categories: string[];
  values: number[];
  /** Tooltip of the item `index`. */
  tooltip: (index: number) => Html;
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
      formatter: (params: unknown) => props.tooltip((params as { dataIndex: number }).dataIndex).html,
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

/** Text of a rich label: the characters of the rich syntax are dropped, a long name is cut. */
export function richText(text: string, max = 30): string {
  const clean = text.replace(/[{}|]/g, ' ');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/**
 * Logos of channels as rich styles of ECharts labels (`{l<i>|}`), loaded from YouTube's image servers like the
 * logos of the page (D-48).
 */
export function logoStyles(logos: readonly (string | null)[], size = 16): Record<string, object> {
  const styles: Record<string, object> = {};
  logos.forEach((url, index) => {
    if (url !== null) {
      styles[`l${index}`] = {
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: { image: url },
      };
    }
  });
  return styles;
}

/** A ranking: one horizontal bar per item, the first on top, with its logo, its name and its value. */
export function rankingOption(props: {
  names: string[];
  logos: (string | null)[];
  values: number[];
  /** Label at the end of a bar and on the value axis. */
  valueLabel: (value: number) => string;
  tooltip: (index: number) => Html;
}): ChartOption {
  return {
    animationDuration: 300,
    grid: { left: 8, right: 64, top: 4, bottom: 4, outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
    tooltip: {
      trigger: 'item',
      formatter: (params: unknown) => props.tooltip((params as { dataIndex: number }).dataIndex).html,
    },
    xAxis: { type: 'value', show: false },
    yAxis: {
      type: 'category',
      inverse: true,
      // Positions, not names: two channels may share a name.
      data: props.names.map((_, index) => String(index)),
      axisLabel: {
        formatter: (value: string) => {
          const index = Number(value);
          const logo = props.logos[index] === null ? '' : `{l${index}|} `;
          return `${logo}${richText(props.names[index] ?? '')}`;
        },
        rich: logoStyles(props.logos),
      },
    },
    series: [
      {
        type: 'bar',
        data: props.values,
        barMaxWidth: 14,
        itemStyle: { borderRadius: [0, 4, 4, 0] },
        label: {
          show: true,
          position: 'right',
          formatter: (params: { value: number }) => props.valueLabel(params.value),
        },
        emphasis: { focus: 'none' },
        cursor: 'pointer',
      },
    ],
  };
}
