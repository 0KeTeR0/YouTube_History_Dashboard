/**
 * ECharts themes, light and dark, matching the CSS tokens of styles.css: YouTube's red for a single series
 * (D-41), recessive axes and grid, system font. The colours the options need themselves (the calendar's
 * levels, the days outside the period, the ink of the marks drawn over a fill) are in CHART_COLORS.
 *
 * Calendar levels: one red hue, light to dark (dark to light on the dark theme), four steps checked by the
 * ordinal checks of the dataviz method (monotone lightness, visible gaps, the lightest step at 2:1 at least
 * against the surface) (D-53).
 */

const FONT = "system-ui, 'Segoe UI', sans-serif";

type Colors = {
  series: string;
  text: string;
  text3: string;
  border: string;
  grid: string;
  surface: string;
  ink: string;
  /** Calendar: a day without viewing, a day outside the period or the history, levels 1 to 4. */
  empty: string;
  outside: string;
  levels: readonly [string, string, string, string];
  /** Two hues apart from the red, for the categories of a figure that the red alone cannot tell (P5). */
  second: string;
  third: string;
  /** A mid grey between `text3` and `border`, for a residual category that must stay visible (P5). */
  muted: string;
};

export const CHART_COLORS: Record<'light' | 'dark', Colors> = {
  light: {
    series: '#e62117',
    text: '#5e6068',
    text3: '#7d7f87',
    border: '#e2e2e6',
    grid: '#ececf0',
    surface: '#ffffff',
    ink: '#191919',
    empty: '#e8e8ed',
    outside: '#f7f7f9',
    levels: ['#ff978e', '#f2554b', '#d41b11', '#8f0f09'],
    second: '#2f6db5',
    third: '#8a3fb0',
    muted: '#b3b5bc',
  },
  dark: {
    series: '#ff4e45',
    text: '#a0a0a8',
    text3: '#7c7c84',
    border: '#2d2d33',
    grid: '#26262b',
    surface: '#1a1a1d',
    ink: '#efefef',
    empty: '#2c2c32',
    outside: '#1f1f23',
    levels: ['#8f2b25', '#c4362d', '#f0493f', '#ff9a93'],
    second: '#6fa8e6',
    third: '#c08ae0',
    muted: '#4d4d55',
  },
};

function theme(colors: Colors) {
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
    timeAxis: {
      axisLine: { lineStyle: { color: colors.border } },
      axisTick: { lineStyle: { color: colors.border } },
      axisLabel: { color: colors.text3 },
      splitLine: { show: false },
    },
    // Value labels at the end of a bar: text ink, no outline.
    bar: { label: { color: colors.text, textBorderWidth: 0 } },
    tooltip: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      textStyle: { color: colors.ink, fontFamily: FONT },
    },
  };
}

export const CHART_THEMES = {
  'yohida-light': theme(CHART_COLORS.light),
  'yohida-dark': theme(CHART_COLORS.dark),
};
