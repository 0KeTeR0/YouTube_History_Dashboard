/**
 * Mon année YouTube (docs/05-CATALOGUE.md §8, P6): one page per calendar year, read as a story in six chapters
 * (the sixth, themes and languages, by the Data API, P7).
 * The year is the period of the side bar (D-74): when the period is a calendar year of the history, the page
 * tells it; otherwise it shows the hub, one card per year. Choosing a year (arrows, the years of the bar, a card)
 * sets the period, for every page; « Toutes » sets it back to everything. Every figure follows every filter and
 * equals the other pages' for that year; only the comparison reads the previous year, on the same days (D-75).
 */
import { useMemo, useRef } from 'preact/hooks';
import {
  type ChannelBadges,
  crushWall,
  historyYears,
  labelDistribution,
  sameDays,
  selectViewings,
  viewingsWithin,
  yearFacts,
  yearSpan,
  yearSummaries,
} from '../../core/query/index.ts';
import {
  ChannelsChapter,
  ComparisonChapter,
  DiscoveriesChapter,
  FiguresChapter,
  RecordChapter,
  ThemesChapter,
  YearBar,
  YearCard,
  type YearThemes,
} from '../figures/Year.tsx';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

/** Sets the period to a year (null: everything) and brings the page back to its top. */
function useChooseYear(content: { current: HTMLDivElement | null }) {
  const state = useAppState();
  return (year: number | null) => {
    state.setFilters({ period: year === null ? { kind: 'all' } : { kind: 'year', year } });
    content.current?.scrollTo?.({ top: 0 });
  };
}

function YearsHub(props: { missing: number | null; onYear: (year: number) => void }) {
  const state = useAppState();
  const { prepared } = useData();
  const filters = state.filters.value;
  const watched = state.watched.value;
  const today = state.today.value;
  const selection = state.selection.value;
  // Every year, with the other filters: the selection itself when the period is already everything.
  const indices = useMemo(
    () =>
      filters.period.kind === 'all'
        ? selection
        : selectViewings(prepared, watched, { ...filters, period: { kind: 'all' } }, today),
    [filters, selection, prepared, watched, today],
  );
  const summaries = useMemo(() => yearSummaries(prepared, indices, watched), [prepared, indices, watched]);
  const info = pageInfo('year');
  return (
    <>
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>
          Une rétrospective par année civile. Choisis une année : elle devient la période de la barre
          latérale, sur toutes les pages ; « Toutes » ou la pastille de la période ramène ici. Chaque carte
          suit les autres filtres et les réglages du temps regardé ; la flèche compare le temps regardé aux
          mêmes jours de l'année d'avant.
        </p>
      </div>
      {props.missing === null ? null : (
        <div class="banner" role="status">
          <span aria-hidden="true">ⓘ</span>
          <div>
            <b>Aucun jour de {props.missing} dans l'historique.</b>
            Choisis une des années ci-dessous.
          </div>
        </div>
      )}
      {summaries.length === 0 ? (
        <div class="empty-page">Aucune année dans l'historique.</div>
      ) : (
        <div class="retro-hub">
          {summaries.map((summary) => (
            <YearCard key={summary.span.year} summary={summary} onYear={props.onYear} />
          ))}
        </div>
      )}
    </>
  );
}

function YearStory(props: { year: number; years: readonly number[]; onYear: (year: number | null) => void }) {
  const state = useAppState();
  const { prepared } = useData();
  const { year } = props;
  const filters = state.filters.value;
  const selection = state.selection.value;
  const watched = state.watched.value;
  const today = state.today.value;
  const badges = state.badges.value as ChannelBadges;
  const { history } = prepared;
  const span = useMemo(() => yearSpan(history, year), [history, year]);
  const same = useMemo(() => sameDays(history, year), [history, year]);
  const facts = useMemo(
    () => (span === null ? null : yearFacts(prepared, selection, watched, span.range)),
    [prepared, selection, watched, span],
  );
  // The comparison: the previous year with the same filters (outside the period), on the same days (D-75).
  const compared = useMemo(() => {
    if (same === null || span === null || facts === null) return null;
    const before = selectViewings(
      prepared,
      watched,
      { ...filters, period: { kind: 'year', year: year - 1 } },
      today,
    );
    const sameAsYear = same.current.from === span.range.from && same.current.to === span.range.to;
    return {
      current: sameAsYear ? facts : yearFacts(prepared, selection, watched, same.current),
      previous: yearFacts(prepared, before, watched, same.previous),
      before,
    };
  }, [same, span, facts, prepared, watched, filters, year, today, selection]);
  // Chapter 6: categories and languages of the year, and of the two years on their same days (D-84).
  const themes = useMemo((): YearThemes | null => {
    if (span === null) return null;
    const of = (indices: Uint32Array) => ({
      categories: labelDistribution(prepared, indices, watched, 'category'),
      languages: labelDistribution(prepared, indices, watched, 'language'),
    });
    const whole = of(viewingsWithin(prepared, selection, span.range));
    return {
      ...whole,
      compared:
        compared === null || same === null
          ? null
          : {
              current: of(viewingsWithin(prepared, selection, same.current)),
              previous: of(viewingsWithin(prepared, compared.before, same.previous)),
            },
    };
  }, [span, same, compared, prepared, selection, watched]);
  const crushes = useMemo(
    () => (span === null || facts === null ? [] : crushWall(prepared, badges, facts.rows, span.range)),
    [prepared, badges, facts, span],
  );
  const crushCounts = useMemo(() => {
    if (compared === null) return null;
    const count = (f: typeof compared.current) => crushWall(prepared, badges, f.rows, f.range).length;
    return {
      current: compared.current === facts ? crushes.length : count(compared.current),
      previous: count(compared.previous),
    };
  }, [compared, facts, crushes, prepared, badges]);

  if (span === null || facts === null) return null;
  return (
    <>
      <YearBar span={span} years={props.years} same={same} onYear={props.onYear} />
      <FiguresChapter span={span} facts={facts} compared={compared} same={same} />
      <ChannelsChapter span={span} facts={facts} previous={compared?.previous ?? null} />
      <RecordChapter
        span={span}
        facts={facts}
        previous={compared?.previous ?? null}
        selection={selection}
        watched={watched}
      />
      <DiscoveriesChapter
        span={span}
        facts={facts}
        compared={compared}
        crushes={crushes}
        crushCounts={crushCounts}
      />
      {compared === null || same === null || crushCounts === null ? (
        <section class="chapter">
          <header>
            <span class="n">5</span>
            <h2>Pas d'année précédente</h2>
            <span class="sub">
              {year} est la première année de l'historique : la rétrospective de {year + 1} la comparera à
              celle-ci.
            </span>
          </header>
        </section>
      ) : (
        <ComparisonChapter
          year={year}
          same={same}
          current={compared.current}
          previous={compared.previous}
          crushCounts={crushCounts}
          onYear={props.onYear}
        />
      )}
      {themes === null ? null : <ThemesChapter span={span} same={same} themes={themes} />}
    </>
  );
}

export function YearPage() {
  const state = useAppState();
  const { prepared } = useData();
  const content = useRef<HTMLDivElement>(null);
  const choose = useChooseYear(content);
  const period = state.filters.value.period;
  const years = useMemo(() => historyYears(prepared.history), [prepared]);
  const year = period.kind === 'year' && years.includes(period.year) ? period.year : null;
  return (
    <div class="content retro" ref={content}>
      {year === null ? (
        <YearsHub missing={period.kind === 'year' ? period.year : null} onYear={choose} />
      ) : (
        <YearStory year={year} years={years} onYear={choose} />
      )}
    </div>
  );
}
