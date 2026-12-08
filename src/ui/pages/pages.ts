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
      'Au fil des jours : calendrier, timeline, séries et course des chaînes. Heures, jours de la semaine et séances arrivent en P3.',
    phase: 'P3',
  },
  {
    id: 'channels',
    tab: 'Les chaînes',
    title: 'Les chaînes',
    description:
      'Toutes les chaînes vues, selon les filtres. Classements, découvertes, rétention et concentration arrivent en P4.',
    phase: null,
  },
  {
    id: 'relationship',
    tab: 'Ma relation',
    title: 'Ma relation avec les chaînes',
    description: 'Badges, histoires, fidélité, ères, durée de vie, chemins de découverte.',
    phase: 'P5',
  },
  {
    id: 'videos',
    tab: 'Les vidéos',
    title: 'Les vidéos',
    description:
      'Toutes les vidéos vues, selon les filtres. Plus revues, extrêmes, durées, âge au visionnage et complétion arrivent en P4.',
    phase: null,
  },
  {
    id: 'year',
    tab: 'Mon année',
    title: 'Mon année YouTube',
    description: 'Une rétrospective par année : chiffres clés, top chaînes, jour record, découvertes.',
    phase: 'P6',
  },
  {
    id: 'topics',
    tab: 'Thèmes et langues',
    title: 'Thèmes et langues',
    description: 'Catégories, sujets et langues des vidéos, par la YouTube Data API.',
    phase: 'P7',
  },
];

export function pageInfo(id: PageId): PageInfo {
  return PAGE_INFO.find((page) => page.id === id) ?? (PAGE_INFO[0] as PageInfo);
}
