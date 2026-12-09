/**
 * What the Data API says of a video or a channel in its card (P7, docs/05-CATALOGUE.md §2, D-82, D-83): current
 * views and likes, category, language and topics of a video; current subscribers, share of the catalogue I
 * watched, topics and country of a channel. Every number is today's, not the one of the time, and says so.
 */
import type { DatasetChannel, DatasetVideo } from '../../core/dataset.ts';
import { formatCompact, formatDay, formatNumber, plural } from '../format.ts';
import { languageName } from '../labels.ts';
import { catalogueShareText } from '../lists/Lists.tsx';
import { useData } from '../state/context.ts';

const regionNames = new Intl.DisplayNames(['fr'], { type: 'region', fallback: 'code' });

function regionName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "aujourd'hui (relevé le 09/12/2026), pas à l'époque". */
function Today(props: { day: string }) {
  return (
    <span class="muted"> · chiffre actuel (relevé le {formatDay(props.day)}), pas celui de l'époque</span>
  );
}

function Topics(props: { topics: readonly number[] }) {
  const { dataset } = useData();
  if (props.topics.length === 0) return <span class="muted">aucun</span>;
  return <>{props.topics.map((topic) => dataset.topics[topic]?.label ?? '?').join(' · ')}</>;
}

/** The rows of the Data API in the facts (`dl.kv`) of a video's card. */
export function VideoApiFacts(props: { video: DatasetVideo }) {
  const { dataset } = useData();
  const { api, gone } = props.video;
  if (api === null) {
    return (
      <>
        <dt>Sur YouTube</dt>
        <dd class="muted">
          {gone
            ? 'vidéo disparue : jamais demandée à la Data API'
            : 'pas encore demandée à la Data API (clé dans .env, puis npm start)'}
        </dd>
      </>
    );
  }
  if (!api.found) {
    return (
      <>
        <dt>Sur YouTube</dt>
        <dd class="muted">
          inconnue de YouTube le {formatDay(api.fetchedDay)} : supprimée ou rendue privée depuis
        </dd>
      </>
    );
  }
  const category = api.category === null ? null : dataset.categories[api.category];
  return (
    <>
      <dt>Vues globales</dt>
      <dd>
        <span class="num">
          {api.views === null ? 'masquées' : `${formatCompact(api.views)} vues`}
          {api.likes === null ? '' : ` · ${formatCompact(api.likes)} j'aime`}
        </span>
        <Today day={api.fetchedDay} />
      </dd>
      <dt>Catégorie</dt>
      <dd>
        {category == null ? <span class="muted">inconnue</span> : (category.name ?? `n° ${category.id}`)}
      </dd>
      <dt>Langue</dt>
      <dd>{api.language === null ? <span class="muted">non déclarée</span> : languageName(api.language)}</dd>
      <dt>Sujets</dt>
      <dd>
        <Topics topics={api.topics} />
      </dd>
    </>
  );
}

/** The rows of the Data API in the facts of a channel's card; `seen`: its videos watched in the selection. */
export function ChannelApiFacts(props: { channel: DatasetChannel; seen: number }) {
  const { api } = props.channel;
  if (api === null) {
    return (
      <>
        <dt>Part du catalogue</dt>
        <dd class="muted">pas encore demandée à la Data API (clé dans .env, puis npm start)</dd>
      </>
    );
  }
  if (!api.found) {
    return (
      <>
        <dt>Sur YouTube</dt>
        <dd class="muted">inconnue de YouTube le {formatDay(api.fetchedDay)} : supprimée ou fermée depuis</dd>
      </>
    );
  }
  const total = api.videoCount;
  return (
    <>
      <dt>Part du catalogue</dt>
      <dd>
        {total === null || total <= 0 ? (
          <span class="muted">catalogue inconnu</span>
        ) : (
          <>
            <span class="num">
              {formatNumber(props.seen)} sur {plural(total, 'vidéo', 'vidéos')} (
              {catalogueShareText(props.seen, total)})
            </span>
            {props.seen > total ? <span class="muted"> · plus que son catalogue actuel</span> : null}
            <span class="muted">
              {' '}
              · catalogue d'aujourd'hui (relevé le {formatDay(api.fetchedDay)}), Shorts et directs compris
            </span>
          </>
        )}
      </dd>
      <dt>Abonnés</dt>
      <dd>
        {api.hiddenSubscribers ? (
          <span class="muted">masqués par la chaîne</span>
        ) : api.subscribers === null ? (
          <span class="muted">inconnus</span>
        ) : (
          <>
            <span class="num">{formatCompact(api.subscribers)}</span>
            <Today day={api.fetchedDay} />
          </>
        )}
      </dd>
      <dt>Sujets</dt>
      <dd>
        <Topics topics={api.topics} />
      </dd>
      {api.country === null ? null : (
        <>
          <dt>Pays</dt>
          <dd>{regionName(api.country)}</dd>
        </>
      )}
    </>
  );
}
