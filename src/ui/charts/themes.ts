/**
 * ECharts themes, light and dark, matching the CSS tokens of styles.css: YouTube's red for a single series
 * (D-41), recessive axes and grid, system font. Figures with several series (from P2) add the categorical
 * palette of the validated reference (dataviz), in fixed order.
 */

const FONT = "system-ui, 'Segoe UI', sans-serif";

function theme(colors: {
  series: string;
  text: string;
  text3: string;
  border: string;
  grid: string;
  surface: string;
  ink: string;
}) {
  return {
    color: [colors.series],
    backgroundColor: 'transparent',
    textStyle: { fontFamily: FONT, color: colors.text },
    categoryAxis: {
      axisLine: { lineStyle: { color: colors.border } },
      axisTick: { show: false },
      axisLabel: { color: colors.text3 },
      splitLine: { show: false },
    },
    valueAxis: {
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: colors.text3 },
      splitLine: { lineStyle: { color: colors.grid, type: 'dashed' } },
    },
    tooltip: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      textStyle: { color: colors.ink, fontFamily: FONT },
    },
  };
}

export const CHART_THEMES = {
  'yohida-light': theme({
    series: '#e62117',
    text: '#5e6068',
    text3: '#7d7f87',
    border: '#e2e2e6',
    grid: '#ececf0',
    surface: '#ffffff',
    ink: '#191919',
  }),
  'yohida-dark': theme({
    series: '#ff4e45',
    text: '#a0a0a8',
    text3: '#7c7c84',
    border: '#2d2d33',
    grid: '#26262b',
    surface: '#1a1a1d',
    ink: '#efefef',
  }),
};
