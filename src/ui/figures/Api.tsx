/**
 * Cards of the Data API on the pages of P4 (P7, docs/05-CATALOGUE.md §5, §7, D-83): the videos with the most and
 * the fewest views today, the gems, the channels whose catalogue I explored the most. Every figure follows every
 * global filter, the period included (D-50); its numbers are today's, not the ones of the time (ApiNote). A click
 * on a video opens its card, on a channel its viewings.
 */
import {
  type ApiCoverage,
  type ChannelRow,
  EXPLORED_MIN_CATALOGUE,
  GEM_FINISHED_BAR,
  GEM_MAX_VIEWS,
  type Top,
  type VideoRow,
} from '../../core/query/index.ts';
import { ApiNote } from '../components/ApiNote.tsx';
import { formatCompact, formatNumber, plural } from '../format.ts';
import { catalogueShareText } from '../lists/Lists.tsx';
import { useData } from '../state/context.ts';
import { ChannelButton, TiedOut as ChannelTiedOut } from './Channels.tsx';
import { ExtremeList, VideoButton } from './Videos.tsx';

/** "1,2 M vues", "1 vue". */
export const viewsText = (views: number) => `${formatCompact(views)} ${views > 1 ? 'vues' : 'vue'}`;

/** The 10 videos with the most and the fewest views on YouTube today. */
export function ViewsCard(props: { most: Top<VideoRow>; least: Top<VideoRow>; coverage: ApiCoverage }) {
  const { prepared } = useData();
  const views = (row: VideoRow) => viewsText(prepared.videoViews[row.video] as number);
  return (
    <div class="card">
      <h3>Les plus vues et les moins vues sur YouTube</h3>
      <div class="sub">
        Vues des vidéos regardées dans la période, aujourd'hui · à égalité, les visionnages puis le temps
        regardé départagent · clic : la fiche
      </div>
      <ApiNote coverage={props.coverage} what="Vues connues" />
      <div class="split even">
        <ExtremeList title="Les plus vues" top={props.most} value={views} />
        <ExtremeList title="Les moins vues" top={props.least} value={views} />
      </div>
    </div>
  );
}

/** The gems (D-83): few views, and watched again or to the end. */
export function GemsCard(props: {
  gems: Top<VideoRow> & { total: number };
  finished: Uint8Array;
  coverage: ApiCoverage;
}) {
  const { prepared, dataset } = useData();
  const { rows, tiedOut, total } = props.gems;
  const note = (row: VideoRow) => {
    const how = [
      row.viewings >= 2 ? `vue ${formatNumber(row.viewings)} jours` : null,
      props.finished[row.video] === 1 ? 'finie' : null,
    ].filter((part) => part !== null);
    return `${viewsText(prepared.videoViews[row.video] as number)} · ${how.join(', ')}`;
  };
  return (
    <div class="card">
      <h3>Pépites</h3>
      <div class="sub">
        Vidéos de moins de {formatNumber(GEM_MAX_VIEWS)} vues aujourd'hui que j'ai revues (vues au moins deux
        jours) ou finies (une barre d'au moins {GEM_FINISHED_BAR} %), les moins vues d'abord · selon tous les
        filtres · clic : la fiche
      </div>
      <ApiNote coverage={props.coverage} what="Vues connues" />
      {rows.length === 0 ? (
        <div class="empty-page">Aucune pépite dans la période.</div>
      ) : (
        <div class="runs">
          <ol class="videos gems">
            {rows.map((row) => (
              <li key={row.video}>
                <VideoButton
                  video={dataset.videos[row.video] as (typeof dataset.videos)[number]}
                  note={note(row)}
                />
              </li>
            ))}
          </ol>
          {total > rows.length && tiedOut === 0 ? (
            <div class="tied-out">+ {formatNumber(total - rows.length)} de plus</div>
          ) : null}
          <TiedOut count={tiedOut} />
        </div>
      )}
    </div>
  );
}

function TiedOut(props: { count: number }) {
  if (props.count === 0) return null;
  return <div class="tied-out">+ {plural(props.count, 'autre', 'autres')} à égalité de vues</div>;
}

/** The channels whose catalogue I explored the most (D-83): « n sur N vidéos ». */
export function ExploredCard(props: { top: Top<ChannelRow>; coverage: ApiCoverage }) {
  const { prepared, dataset } = useData();
  const { rows, tiedOut } = props.top;
  const total = (row: ChannelRow) => prepared.channelVideoCount[row.channel] as number;
  const note = (row: ChannelRow) =>
    `${formatNumber(row.videos)} sur ${formatNumber(total(row))} (${catalogueShareText(row.videos, total(row))})`;
  return (
    <div class="card">
      <h3>Les chaînes les plus explorées</h3>
      <div class="sub">
        Part de son catalogue d'aujourd'hui que j'ai vue dans la période (Shorts et directs compris : la part
        des chaînes à Shorts est sous-estimée), parmi les chaînes d'au moins {EXPLORED_MIN_CATALOGUE} vidéos ;
        au-delà de 100 %, j'ai vu plus que ce qu'elle garde aujourd'hui · à égalité, les vidéos vues
        départagent · clic : la chaîne
      </div>
      <ApiNote coverage={props.coverage} what="Catalogue connu" />
      {rows.length === 0 ? (
        <div class="empty-page">Aucune chaîne au catalogue connu dans la période.</div>
      ) : (
        <div class="runs">
          <ol>
            {rows.map((row) => {
              const channel = dataset.channels[row.channel] as (typeof dataset.channels)[number];
              return (
                <li key={row.channel}>
                  <ChannelButton
                    channel={channel}
                    note={note(row)}
                    slices={[{ kind: 'channel', channelId: channel.id }]}
                  />
                </li>
              );
            })}
          </ol>
          <ChannelTiedOut
            count={tiedOut}
            value={
              rows.length === 0
                ? ''
                : catalogueShareText(rows.at(-1)?.videos ?? 0, total(rows.at(-1) as ChannelRow))
            }
          />
        </div>
      )}
    </div>
  );
}
