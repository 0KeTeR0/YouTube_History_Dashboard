/** Pages of the dashboard (docs/01-ARCHITECTURE.md §1), with the phase that fills each one. */
import type { PageId } from '../state/route.ts';

export type PageInfo = {
  id: PageId;
  /** Tab of the navigation. */
  tab: string;
  title: string;
  description: string;
  /** Phase(s) still to come for this page; null when the shell already shows its content. */
  phase: string | null;
};

export const PAGE_INFO: readonly PageInfo[] = [
  {
    id: 'overview',
    tab: "Vue d'ensemble",
    title: "Vue d'ensemble",
    description:
      'Ce que je regarde, en gros : chiffres clés, moyennes, jours les plus actifs et les chaînes les plus regardées.',
    phase: null,
  },
  {
    id: 'time',
    tab: 'Le temps',
    title: 'Le temps',
    description:
      'Au fil des jours et des heures : calendrier, timeline, séries, course des chaînes, heures et jours de la semaine, séances.',
    phase: null,
  },
  {
    id: 'channels',
    tab: 'Les chaînes',
    title: 'Les chaînes',
    description:
      'Combien de chaînes, la plus regardée de chaque année, découvertes, fidélité, rétention, concentration, petites et grandes chaînes, les plus explorées, et la liste complète.',
    phase: null,
  },
  {
    id: 'relationship',
    tab: 'Ma relation',
    title: 'Ma relation avec les chaînes',
    description:
      'Les badges des chaînes, le mur des coups de foudre, fidélité ou passade, les ères, anciennes et nouvelles amours, la durée de vie des relations, comment je découvre. L’histoire de chaque chaîne est en tête de sa fiche.',
    phase: null,
  },
  {
    id: 'videos',
    tab: 'Les vidéos',
    title: 'Les vidéos',
    description:
      'Les plus revues, les extrêmes, la durée et l’âge des vidéos regardées, la complétion, les plus et les moins vues sur YouTube, les pépites, et la liste complète.',
    phase: null,
  },
  {
    id: 'year',
    tab: 'Mon année',
    title: 'Mon année YouTube',
    description:
      'Une rétrospective par année civile : chiffres clés, top chaînes, jour record, mois par mois, découvertes et coups de foudre, thèmes et langues, comparés à l’année d’avant.',
    phase: null,
  },
  {
    id: 'topics',
    tab: 'Thèmes et langues',
    title: 'Thèmes et langues',
    description:
      'Catégories, sujets et langues des vidéos regardées, par la YouTube Data API : ce que YouTube en dit aujourd’hui.',
    phase: null,
  },
];

export function pageInfo(id: PageId): PageInfo {
  return PAGE_INFO.find((page) => page.id === id) ?? (PAGE_INFO[0] as PageInfo);
}
