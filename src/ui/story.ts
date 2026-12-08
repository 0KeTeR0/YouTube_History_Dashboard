/**
 * The sentence of the story of a channel (docs/05-CATALOGUE.md §6.2, D-70): its whole relationship, told from
 * the same facts as its badges — « Découverte le 03/03/2020 · coup de foudre : 14 vidéos en 30 jours · pic en
 * avril 2020 · délaissée depuis 2023 ».
 */
import type { Dataset } from '../core/dataset.ts';
import { type ChannelBadges, type ChannelStory, civilOfDayNum, isCrush } from '../core/query/index.ts';
import { channelNameOf, factMonth } from './badges.tsx';
import { formatDayNum, formatSpan, plural } from './format.ts';

export function storyParts(story: ChannelStory, badges: ChannelBadges, dataset: Dataset): string[] {
  const { facts } = story;
  const settings = badges.settings;
  const parts: string[] = [];
  let discovered = `Découverte le ${formatDayNum(facts.discovery)}`;
  if (story.path !== null && (story.path.kind === 'known' || story.path.kind === 'cascade'))
    discovered += `, juste après « ${channelNameOf(dataset, story.path.from)} »${story.path.kind === 'cascade' ? ', elle-même découverte dans la séance' : ''}`;
  parts.push(discovered);
  if (facts.last === facts.discovery) {
    parts.push(`une seule journée (${plural(facts.row.videos, 'vidéo', 'vidéos')})`);
    if (story.badges.includes('neglected')) parts.push(`délaissée depuis ${civilOfDayNum(facts.last).year}`);
    return parts;
  }
  const start = `${plural(facts.startVideos, 'vidéo', 'vidéos')} en ${settings.windowDays} jours`;
  if (isCrush(facts, settings)) parts.push(`coup de foudre : ${start}`);
  else if (facts.startVideos >= settings.crushVideos) parts.push(`départ en trombe : ${start}`);
  if (facts.peakViewings >= 2)
    parts.push(
      `pic en ${factMonth(facts.peakMonth)} (${plural(facts.peakViewings, 'visionnage', 'visionnages')})`,
    );
  if (facts.comeback !== null)
    parts.push(
      `retour de flamme le ${formatDayNum(facts.comeback.day)}, après ${formatSpan(facts.comeback.gapDays)} sans rien`,
    );
  if (facts.years >= 2) parts.push(`vue sur ${plural(facts.years, 'année', 'années')}`);
  if (story.badges.includes('neglected')) parts.push(`délaissée depuis ${civilOfDayNum(facts.last).year}`);
  else if (story.ongoing) parts.push(`toujours là : dernière vue le ${formatDayNum(facts.last)}`);
  else parts.push(`dernière vue le ${formatDayNum(facts.last)}`);
  return parts;
}

/** The sentence: its parts joined by « · ». */
export function storySentence(story: ChannelStory, badges: ChannelBadges, dataset: Dataset): string {
  return storyParts(story, badges, dataset).join(' · ');
}
