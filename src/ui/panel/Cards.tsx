/**
 * Cards of a channel and of a video, backup part (docs/05-CATALOGUE.md §2; "part du catalogue" and "vues
 * globales" arrive with the Data API in P7). Like every figure, they follow the global filters (D-44).
 * Completion and progression: the bars of the viewings (D-42).
 */
import { useMemo } from 'preact/hooks';
import {
  applySlices,
  channelRows,
  completion,
  monthlySeries,
  type Slice,
  videoRows,
} from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { barOption } from '../charts/options.ts';
import { activePills } from '../components/pills.ts';
import {
  formatClock,
  formatDay,
  formatDayNum,
  formatMonth,
  formatNumber,
  formatPercent,
  formatWatched,
  plural,
} from '../format.ts';
import { VideoList } from '../lists/Lists.tsx';
import { Avatar, BarMeter, channelUrl, Thumb, videoUrl, YouTubeLink } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';

function FiltersNote() {
  const state = useAppState();
  const count = activePills(state.watchTime.value, state.filters.value).length;
  if (count === 0) return null;
  return <div class="hint">Selon les filtres actifs ({count}) de la barre latérale.</div>;
}

const KIND_LABELS = { video: 'Vidéo', live: 'Direct', music: 'Musique', unknown: 'Inconnue' } as const;

export function ChannelCard(props: { channelId: string }) {
  const state = useAppState();
  const data = useData();
  const { dataset, prepared } = data;
  const selection = state.selection.value;
  const watched = state.watched.value;
  const method = state.watchTime.value.method;
  const index = prepared.channelIndexById.get(props.channelId);
  const slices = useMemo<Slice[]>(() => [{ kind: 'channel', channelId: props.channelId }], [props.channelId]);
  const subset = useMemo(() => applySlices(prepared, selection, slices), [prepared, selection, slices]);
  const row = useMemo(() => channelRows(prepared, subset, watched)[0] ?? null, [prepared, subset, watched]);
  const monthly = useMemo(() => monthlySeries(prepared, subset, watched), [prepared, subset, watched]);
  const option = useMemo(
    () =>
      barOption({
        categories: monthly.months.map(({ year, month }) => `${String(month).padStart(2, '0')}/${year}`),
        values: monthly.viewings,
        axisLabel: (value) => formatNumber(value),
        tooltip: (position) => {
          const month = monthly.months[position];
          if (month === undefined) return '';
          return `<b>${formatMonth(month.year, month.month)}</b><br/>${plural(monthly.viewings[position] ?? 0, 'visionnage', 'visionnages')} · ${formatWatched(monthly.watchedS[position] ?? 0)}`;
        },
      }),
    [monthly],
  );

  if (index === undefined) return <p class="muted">Cette chaîne n'est pas dans le dataset.</p>;
  const channel = dataset.channels[index] as (typeof dataset.channels)[number];
  const videoLink = (video: number) => {
    const item = dataset.videos[video] as (typeof dataset.videos)[number];
    return (
      <button
        type="button"
        class="link-button"
        onClick={() => state.pushPanel({ kind: 'video', videoId: item.id })}
      >
        {item.title ?? 'Vidéo disparue'}
      </button>
    );
  };
  const mean = row === null ? null : completion(row);

  return (
    <>
      <div class="card-head">
        <Avatar channel={channel} large />
        <div>
          <h2>{channel.name ?? 'Chaîne sans nom'}</h2>
          <YouTubeLink href={channelUrl(channel.id)} label="Ouvrir la chaîne sur YouTube ↗" />
        </div>
      </div>
      <FiltersNote />
      {row === null ? (
        <p class="muted">Aucun visionnage de cette chaîne avec les filtres actifs.</p>
      ) : (
        <>
          <div class="mini-tiles">
            <div class="tile">
              <div class="k">Vidéos vues</div>
              <div class="v num">{formatNumber(row.videos)}</div>
              <div class="s">{plural(row.viewings, 'visionnage', 'visionnages')}</div>
            </div>
            <div class="tile">
              <div class="k">Temps regardé</div>
              <div class="v num">{formatWatched(row.watchedS)}</div>
              <div class="s">{method === 'bar' ? 'effectivement regardé' : 'durée des vidéos'}</div>
            </div>
            <div class="tile">
              <div class="k">Complétion moyenne</div>
              <div class="v num">{mean === null ? '—' : formatPercent(Math.round(mean))}</div>
              <div class="s">
                {row.bars === 0 ? 'aucune barre' : `sur ${plural(row.bars, 'barre', 'barres')}`}
              </div>
            </div>
          </div>
          <div class="card flush">
            <h3>Mes visionnages dans le temps</h3>
            <div class="sub">Visionnages par mois · clic : détailler le mois</div>
            <Chart
              option={option}
              height={130}
              label="Visionnages de la chaîne par mois"
              stack
              slicesAt={(position) => {
                const month = monthly.months[position];
                return month === undefined ? null : [...slices, { kind: 'month', ...month }];
              }}
            />
          </div>
          <dl class="kv">
            <dt>Première vidéo</dt>
            <dd>
              <span class="num">{formatDayNum(row.firstDayNum)}</span> · {videoLink(row.firstVideo)}
            </dd>
            <dt>Dernière vidéo</dt>
            <dd>
              <span class="num">{formatDayNum(row.lastDayNum)}</span> · {videoLink(row.lastVideo)}
            </dd>
            <dt>Part du catalogue</dt>
            <dd class="muted">arrive en P7 (YouTube Data API)</dd>
          </dl>
          <div class="tabs" role="tablist">
            <button type="button" role="tab" aria-selected="true">
              Ses vidéos vues ({formatNumber(row.videos)})
            </button>
          </div>
          <div class="card-list">
            <VideoList indices={subset} compact onOpen="push" />
          </div>
        </>
      )}
    </>
  );
}

export function VideoCard(props: { videoId: string }) {
  const state = useAppState();
  const data = useData();
  const { dataset, prepared } = data;
  const selection = state.selection.value;
  const watched = state.watched.value;
  const index = prepared.videoIndexById.get(props.videoId);
  const subset = useMemo(
    () => applySlices(prepared, selection, [{ kind: 'video', videoId: props.videoId }]),
    [prepared, selection, props.videoId],
  );
  const row = useMemo(() => videoRows(prepared, subset, watched)[0] ?? null, [prepared, subset, watched]);

  if (index === undefined) return <p class="muted">Cette vidéo n'est pas dans le dataset.</p>;
  const video = dataset.videos[index] as (typeof dataset.videos)[number];
  const channel = video.channel === null ? null : (dataset.channels[video.channel] ?? null);
  const viewings = [...subset].map((viewingIndex) => ({
    index: viewingIndex,
    viewing: dataset.viewings[viewingIndex] as (typeof dataset.viewings)[number],
  }));

  return (
    <>
      {video.gone ? null : <Thumb videoId={video.id} large />}
      <div>
        <h2 class={video.title === null ? 'gone' : undefined} style={{ margin: '0 0 4px', fontSize: '18px' }}>
          {video.title ?? 'Vidéo disparue (supprimée ou privée avant son enrichissement)'}
        </h2>
        <div class="cell">
          {channel === null ? null : (
            <>
              <Avatar channel={channel} />
              <button
                type="button"
                class="link-button"
                onClick={() => state.pushPanel({ kind: 'channel', channelId: channel.id })}
              >
                {channel.name ?? 'Chaîne sans nom'}
              </button>
              <span class="muted">·</span>
            </>
          )}
          <YouTubeLink href={videoUrl(video.id)} label="Ouvrir sur YouTube ↗" />
        </div>
      </div>
      <FiltersNote />
      <dl class="kv">
        <dt>Publiée le</dt>
        <dd class="num">{video.publishedDay === null ? '—' : formatDay(video.publishedDay)}</dd>
        <dt>Durée</dt>
        <dd class="num">
          {video.durationS === null ? '—' : formatClock(video.durationS)}
          {video.kind === 'video' ? '' : ` · ${KIND_LABELS[video.kind]}`}
        </dd>
        <dt>Progression</dt>
        <dd>
          {row === null || row.bar === null ? (
            <span class="muted">sans barre</span>
          ) : (
            <>
              <div class="progress" aria-hidden="true">
                <i style={{ width: `${row.bar}%` }} />
              </div>
              <span class="num">{formatPercent(Math.round(row.bar))}</span>
              <span class="muted" title="Barre de YouTube : « 10 % » veut dire « entre 0 et 10 % »">
                {' '}
                · barre de mon dernier visionnage qui en a une
              </span>
            </>
          )}
        </dd>
        <dt>Vues globales</dt>
        <dd class="muted">arrive en P7 (YouTube Data API)</dd>
      </dl>
      <div class="card flush">
        <h3>Mes visionnages ({formatNumber(viewings.length)})</h3>
        {viewings.length === 0 ? (
          <p class="muted">Aucun visionnage de cette vidéo avec les filtres actifs.</p>
        ) : (
          <table class="figures num">
            <thead>
              <tr>
                <th>Jour</th>
                <th>Heure</th>
                <th>Barre</th>
                <th>Temps regardé</th>
              </tr>
            </thead>
            <tbody>
              {viewings.map(({ index: viewingIndex, viewing }) => (
                <tr key={viewingIndex}>
                  <td>{formatDay(viewing.day)}</td>
                  <td>
                    {viewing.hour === null || viewing.minute === null
                      ? 'heure inconnue'
                      : `${String(viewing.hour).padStart(2, '0')}:${String(viewing.minute).padStart(2, '0')}`}
                  </td>
                  <td>
                    <BarMeter bar={viewing.bar} />
                  </td>
                  <td>{formatWatched(watched[viewingIndex] ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div class="hint">
          La barre ne décrit que la dernière reprise d'une vidéo (D-17) : les visionnages plus anciens sont «
          sans barre ».
        </div>
      </div>
    </>
  );
}
