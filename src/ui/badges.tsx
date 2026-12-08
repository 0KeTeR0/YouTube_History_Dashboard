/**
 * Badges of the channels in the interface (docs/05-CATALOGUE.md §6.1, D-66 to D-69): their emoji and name, the
 * sentence that says why a channel has one (its tooltip), and the icons shown wherever a channel appears. The
 * badges themselves are computed once by the application state (`state.badges`), never per row.
 */
import type { Dataset } from '../core/dataset.ts';
import {
  BADGE_IDS,
  type BadgeId,
  badgesOf,
  type ChannelBadges,
  type ChannelFacts,
  monthOf,
} from '../core/query/index.ts';
import type { BadgeSettings, RetentionSettings } from '../core/settings.ts';
import {
  formatDayNum,
  formatMonth,
  formatNumber,
  formatPercent,
  formatSpan,
  formatThreshold,
  plural,
} from './format.ts';
import { useAppState } from './state/context.ts';

export const BADGE_INFO: Record<BadgeId, { emoji: string; name: string }> = {
  heart: { emoji: '❤️', name: 'De cœur' },
  crush: { emoji: '⚡', name: 'Coup de foudre' },
  lasting: { emoji: '⚡❤️', name: 'Coup de foudre durable' },
  loyal: { emoji: '🏛️', name: 'Fidèle' },
  marathon: { emoji: '🔥', name: 'Marathon' },
  comeback: { emoji: '🔁', name: 'Retour de flamme' },
  neglected: { emoji: '💔', name: 'Délaissée' },
  fresh: { emoji: '📅', name: 'Dès la sortie' },
  catchUp: { emoji: '🗄️', name: 'Rattrapage' },
  finisher: { emoji: '🎯', name: 'Je finis tout' },
  skipper: { emoji: '👋', name: 'Zappée' },
};

/** "⚡ Coup de foudre". */
export const badgeLabel = (id: BadgeId) => `${BADGE_INFO[id].emoji} ${BADGE_INFO[id].name}`;

const share = (part: number, whole: number) =>
  formatPercent(whole === 0 ? 0 : Math.round((part / whole) * 100));

const yearsText = (years: readonly number[]) =>
  years.length === 1 ? `${years[0]}` : `${years.slice(0, -1).join(', ')} et ${years.at(-1)}`;

/** Why a channel has this badge, from the facts of its whole relationship. */
export function badgeReason(id: BadgeId, facts: ChannelFacts, badges: ChannelBadges): string {
  const settings = badges.settings;
  const channel = facts.row.channel;
  const window = `les ${plural(settings.windowDays, 'jour', 'jours')} après la découverte (${formatDayNum(facts.discovery)})`;
  switch (id) {
    case 'heart': {
      const rank = badges.heartRank[channel] as number;
      const by = settings.heartMetric === 'watched' ? 'temps regardé' : 'vidéos vues';
      const parts: string[] = [];
      if (rank > 0) parts.push(`n° ${rank} de tout l'historique par ${by}`);
      const years = badges.heartYears.get(channel) ?? [];
      if (years.length > 0) parts.push(`n° 1 de ${yearsText(years)} par ${by}`);
      return parts.join(' ; ');
    }
    case 'crush':
      return `${plural(facts.startVideos, 'vidéo', 'vidéos')} dans ${window}, ${share(facts.startVideos, facts.row.videos)} de tout ce que j'en ai vu`;
    case 'lasting':
      return `${plural(facts.startVideos, 'vidéo', 'vidéos')} dans ${window}, puis vue sur ${plural(facts.years, 'année', 'années')}`;
    case 'loyal':
      return `vue sur ${plural(facts.years, 'année civile différente', 'années civiles différentes')}`;
    case 'marathon':
      return `${plural(facts.maxDayVideos, 'vidéo', 'vidéos')} le ${formatDayNum(facts.maxDay)}`;
    case 'comeback': {
      const back = facts.comeback;
      if (back === null) return '';
      return `${plural(back.before, 'vidéo', 'vidéos')} vues, puis ${formatSpan(back.gapDays)} sans rien, puis ${plural(back.after, 'vidéo', 'vidéos')} dans les ${settings.windowDays} jours à partir du ${formatDayNum(back.day)}`;
    }
    case 'neglected':
      return `${plural(facts.row.videos, 'vidéo vue', 'vidéos vues')}, aucune depuis le ${formatDayNum(facts.last)} (${formatSpan(badges.endDay - facts.last)} avant la sauvegarde)`;
    case 'fresh':
      return `${share(facts.fresh, facts.freshKnown)} de ${plural(facts.freshKnown, 'visionnage', 'visionnages')} à ${plural(settings.freshDays, 'jour', 'jours')} ou moins de la publication`;
    case 'catchUp':
      return `${share(facts.startOld, facts.startKnown)} des ${plural(facts.startKnown, 'vidéo', 'vidéos')} de son départ avaient plus de ${formatThreshold(settings.catchUpAgeDays)} quand je les ai vues`;
    case 'finisher':
    case 'skipper':
      return `complétion moyenne ${formatPercent(Math.round(facts.row.barSum / facts.row.bars))} sur ${plural(facts.row.bars, 'barre', 'barres')}`;
  }
}

/** "⚡ Coup de foudre : 14 vidéos dans les 30 jours…". */
export function badgeSentence(id: BadgeId, facts: ChannelFacts, badges: ChannelBadges): string {
  return `${badgeLabel(id)} : ${badgeReason(id, facts, badges)}`;
}

/** Where the badges are judged: every viewing, up to the backup (D-66). */
export const badgesBasis = (badges: ChannelBadges) =>
  `Sur tout l'historique, quels que soient les filtres, jusqu'à la sauvegarde du ${formatDayNum(badges.endDay)}.`;

/** The emoji of the badges of a channel, as text (labels of the charts); '' without badge. */
export function badgeEmojis(badges: ChannelBadges | null, channel: number): string {
  if (badges === null) return '';
  return badgesOf(badges, channel)
    .map((id) => BADGE_INFO[id].emoji)
    .join('');
}

/** The names of the badges of a channel ("Coup de foudre, Fidèle"), '' without badge. */
export function badgeNames(badges: ChannelBadges | null, channel: number): string {
  if (badges === null) return '';
  return badgesOf(badges, channel)
    .map((id) => BADGE_INFO[id].name)
    .join(', ');
}

/** The badges of a channel as icons, each with its tooltip; nothing without badge. */
export function BadgeIcons(props: { channel: number; max?: number }) {
  const badges = useAppState().badges.value;
  if (badges === null) return null;
  const facts = badges.facts[props.channel];
  if (facts == null) return null;
  const ids = badgesOf(badges, props.channel);
  if (ids.length === 0) return null;
  const shown = props.max === undefined ? ids : ids.slice(0, props.max);
  return (
    <span class="badges">
      {shown.map((id) => {
        const sentence = badgeSentence(id, facts, badges);
        return (
          <span
            class="badge"
            key={id}
            role="img"
            aria-label={sentence}
            title={`${sentence}\n${badgesBasis(badges)}`}
          >
            {BADGE_INFO[id].emoji}
          </span>
        );
      })}
      {shown.length < ids.length ? (
        <span
          class="badge more"
          title={ids
            .slice(shown.length)
            .map((id) => badgeSentence(id, facts, badges))
            .join('\n')}
        >
          +{ids.length - shown.length}
        </span>
      ) : null}
    </span>
  );
}

/** Options of a filter "chaînes ayant tel badge", with the count of channels of each badge. */
export function badgeOptions(badges: ChannelBadges | null): { value: string; label: string }[] {
  return BADGE_IDS.map((id) => ({
    value: id,
    label: `${badgeLabel(id)}${badges === null ? '' : ` (${formatNumber(badges.counts[id])})`}`,
  }));
}

/** Month name of a month number of the facts (year × 12 + month − 1): "avril 2020". */
export const factMonth = (month: number) => {
  const { year, month: value } = monthOf(month);
  return formatMonth(year, value);
};

/** Name of a channel by index. */
export const channelNameOf = (dataset: Dataset, channel: number) =>
  dataset.channels[channel]?.name ?? 'Chaîne sans nom';

/** The rule of a badge with the current thresholds (the badge counts of the relationship page). */
export function badgeDefinition(id: BadgeId, settings: BadgeSettings, retention: RetentionSettings): string {
  const window = `${settings.windowDays} jours`;
  switch (id) {
    case 'heart':
      return `les ${settings.heartTop} premières par ${settings.heartMetric === 'watched' ? 'temps regardé' : 'vidéos vues'}, et la n° 1 de chaque année`;
    case 'crush':
      return `≥ ${settings.crushVideos} vidéos dans les ${window} après la découverte, ≥ ${settings.crushShare} % de tout ce que j'en ai vu`;
    case 'lasting':
      return `≥ ${settings.crushVideos} vidéos dans les ${window} après la découverte, puis vue sur ≥ ${settings.lastingYears} années`;
    case 'loyal':
      return `vue sur ≥ ${settings.loyalYears} années civiles`;
    case 'marathon':
      return `≥ ${settings.marathonVideos} vidéos de la chaîne le même jour`;
    case 'comeback':
      return `≥ ${settings.comebackBefore} vidéos, puis ≥ ${formatThreshold(settings.comebackGapDays)} sans rien, puis ≥ ${settings.comebackVideos} vidéos en ${window}`;
    case 'neglected':
      return `≥ ${settings.neglectedVideos} vidéos vues, aucune depuis ≥ ${formatThreshold(settings.neglectedDays)} au jour de la sauvegarde`;
    case 'fresh':
      return `≥ ${settings.freshViewings} visionnages, dont ≥ ${settings.freshShare} % à ${settings.freshDays} jours ou moins de la publication`;
    case 'catchUp':
      return `⚡ sur des vidéos de plus de ${formatThreshold(settings.catchUpAgeDays)} (≥ ${settings.catchUpShare} % de son départ)`;
    case 'finisher':
      return `complétion moyenne ≥ ${retention.finishedMin} % (au moins ${retention.minBars} barres), la rétention`;
    case 'skipper':
      return `complétion moyenne ≤ ${retention.abandonedMax} % (au moins ${retention.minBars} barres), la rétention`;
  }
}
