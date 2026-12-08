/** The pages of the shell: the overview, the full lists of channels and videos, and the pages still to come. */
import { ChannelList, VideoList } from '../lists/Lists.tsx';
import { useAppState } from '../state/context.ts';
import type { PageId } from '../state/route.ts';
import { Overview } from './Overview.tsx';
import { pageInfo } from './pages.ts';
import { TimePage } from './Time.tsx';

function Head(props: { id: PageId }) {
  const info = pageInfo(props.id);
  return (
    <div class="page-head">
      <h1>{info.title}</h1>
      <p>{info.description}</p>
    </div>
  );
}

function ListPage(props: { id: 'channels' | 'videos' }) {
  const selection = useAppState().selection.value;
  return (
    <div class="content fill">
      <Head id={props.id} />
      <div style={{ height: '16px', flex: 'none' }} />
      {props.id === 'channels' ? <ChannelList indices={selection} /> : <VideoList indices={selection} />}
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
    case 'videos':
      return <ListPage key={page} id={page} />;
    default:
      return <ComingPage id={page} />;
  }
}
