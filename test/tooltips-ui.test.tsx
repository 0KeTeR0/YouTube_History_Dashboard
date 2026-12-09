// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/ui/App.tsx';
import { escapeHtml, html, NO_HTML } from '../src/ui/charts/html.ts';
import { channelId } from './fixtures/backup.ts';
import { type FakeChart, instances } from './fixtures/echarts-fake.ts';
import { p4Dataset } from './fixtures/p4.ts';
import { loadedState } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

describe('the html template of the tooltips', () => {
  it('escapes the characters of HTML', () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;',
    );
    expect(escapeHtml('Chaîne 1 · 2 vidéos')).toBe('Chaîne 1 · 2 vidéos');
  });

  it('escapes the texts it inserts, keeps its own markup and the html values it inserts', () => {
    const name = '<img src=x onerror=alert(1)>';
    const line = html`<br/>${2} vidéos`;
    expect(html`<b>${name}</b>${line}${''}`.html).toBe(
      '<b>&lt;img src=x onerror=alert(1)&gt;</b><br/>2 vidéos',
    );
    expect(html``.html).toBe('');
    expect(NO_HTML.html).toBe('');
  });
});

/** A channel name made of HTML: shown as written, never as markup. */
const NAME = '<i>Chaîne</i> & "1"';
const ESCAPED = '&lt;i&gt;Chaîne&lt;/i&gt; &amp; &quot;1&quot;';

const base = p4Dataset();
const dataset = {
  ...base,
  channels: base.channels.map((channel) =>
    channel.id === channelId(1) ? { ...channel, name: NAME } : channel,
  ),
};

function chart(label: RegExp): FakeChart {
  const found = instances.filter(
    (entry) => !entry.disposed && label.test((entry.element as HTMLElement).getAttribute('aria-label') ?? ''),
  );
  const last = found.at(-1);
  if (last === undefined) throw new Error(`No chart ${label}`);
  return last;
}

/** Every tooltip of a chart: its formatter on each item of each series. */
function tooltips(entry: FakeChart): string {
  const option = entry.options.at(-1) as {
    tooltip: { formatter: (params: unknown) => string };
    series: { data: unknown[] }[];
  };
  const out: string[] = [];
  option.series.forEach((series, seriesIndex) => {
    series.data.forEach((_, dataIndex) => {
      out.push(option.tooltip.formatter({ seriesIndex, dataIndex }));
    });
  });
  return out.join('\n');
}

describe('tooltips with the name of a channel', () => {
  it('escape it in the ranking of the logo cloud', () => {
    render(<App state={loadedState({ dataset, hash: '#/overview', today: '2026-12-07' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Histogramme' }));
    const text = tooltips(chart(/^Classement des chaînes/));
    expect(text).toContain(`<b>`);
    expect(text).toContain(ESCAPED);
    expect(text).not.toContain('<i>');
  });

  it('escape it in the scatter of the retention', () => {
    const state = loadedState({ dataset, hash: '#/channels', today: '2026-12-07' });
    state.setRetention({ minBars: 2 });
    render(<App state={state} />);
    const text = tooltips(chart(/^Rétention/));
    expect(text).toContain(ESCAPED);
    expect(text).not.toContain('<i>');
  });

  it('escape it in loyal or passing', () => {
    render(<App state={loadedState({ dataset, hash: '#/relationship', today: '2026-12-07' })} />);
    const text = tooltips(chart(/^Fidélité ou passade/));
    expect(text).toContain(ESCAPED);
    expect(text).not.toContain('<i>');
  });
});
