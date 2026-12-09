/**
 * "Thèmes et langues" (P7, docs/05-CATALOGUE.md §9): the categories, the topics and the languages of the videos
 * watched, by the Data API (D-82). The distributions are computed once for the page on the selection; every
 * figure follows every global filter, the period included (D-50), and says that its labels are today's.
 */
import { useMemo } from 'preact/hooks';
import { apiCoverage, labelDistribution, topicDistribution } from '../../core/query/index.ts';
import { ApiNote, NoApi, useHasApi } from '../components/ApiNote.tsx';
import { LabelCard, TopicsCard } from '../figures/Topics.tsx';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

export function TopicsPage() {
  const state = useAppState();
  const { prepared } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const hasApi = useHasApi();
  const coverage = useMemo(() => apiCoverage(prepared, selection), [prepared, selection]);
  const categories = useMemo(
    () => labelDistribution(prepared, selection, watched, 'category'),
    [prepared, selection, watched],
  );
  const languages = useMemo(
    () => labelDistribution(prepared, selection, watched, 'language'),
    [prepared, selection, watched],
  );
  const topics = useMemo(
    () => topicDistribution(prepared, selection, watched),
    [prepared, selection, watched],
  );
  const info = pageInfo('topics');
  return (
    <div class="content">
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      {hasApi ? (
        <>
          <ApiNote coverage={coverage} />
          <LabelCard distribution={categories} />
          <TopicsCard distribution={topics} />
          <LabelCard distribution={languages} />
        </>
      ) : (
        <NoApi />
      )}
    </div>
  );
}
