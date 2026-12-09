/**
 * The pages of the shell: the overview, time, the channels, the relationship with them, the videos, my year,
 * themes and languages; a page still to come would show its phase.
 */
import { useAppState } from '../state/context.ts';
import type { PageId } from '../state/route.ts';
import { ChannelsPage } from './Channels.tsx';
import { Overview } from './Overview.tsx';
import { pageInfo } from './pages.ts';
import { RelationshipPage } from './Relationship.tsx';
import { TimePage } from './Time.tsx';
import { TopicsPage } from './Topics.tsx';
import { VideosPage } from './Videos.tsx';
import { YearPage } from './Year.tsx';

function Head(props: { id: PageId }) {
  const info = pageInfo(props.id);
  return (
    <div class="page-head">
      <h1>{info.title}</h1>
      <p>{info.description}</p>
    </div>
  );
}

function ComingPage(props: { id: PageId }) {
  const info = pageInfo(props.id);
  return (
    <div class="content">
      <Head id={props.id} />
      <div class="empty-page">
        <b>Cette page arrive en {info.phase}.</b>
        <br />
        Les réglages et les filtres de la barre latérale s'y appliqueront comme partout.
      </div>
    </div>
  );
}

export function PageView() {
  const page = useAppState().route.value.page;
  switch (page) {
    case 'overview':
      return <Overview />;
    case 'time':
      return <TimePage />;
    case 'channels':
      return <ChannelsPage />;
    case 'relationship':
      return <RelationshipPage />;
    case 'videos':
      return <VideosPage />;
    case 'year':
      return <YearPage />;
    case 'topics':
      return <TopicsPage />;
    default:
      return <ComingPage id={page} />;
  }
}
