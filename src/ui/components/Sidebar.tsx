/**
 * Side bar (docs/05-CATALOGUE.md §1, D-41): the backup read, the pills of the active filters, every global
 * filter and watched-time setting, the advanced settings (thresholds of the retention, D-62, and of the badges,
 * D-66 to D-69), the theme. Every change applies to every page at once.
 */
import type { BadgeSettings, Filters, Period } from '../../core/settings.ts';
import { BADGE_INFO } from '../badges.tsx';
import { formatInstant, formatStep, formatThreshold } from '../format.ts';
import { useAppState, useData } from '../state/context.ts';
import { DualStepSlider, Segmented, StepSlider } from './controls.tsx';
import { activePills } from './pills.ts';

export const MIN_WATCHED_STEPS = [0, 10, 30, 60, 120, 180, 300, 600, 900, 1200, 1800] as const;
/** The last step of the high handle means "no maximum". */
export const DURATION_STEPS = [
  0, 30, 60, 120, 180, 300, 600, 900, 1200, 1800, 2700, 3600, 5400, 7200, 10_800, 14_400,
] as const;
export const CAP_STEPS = [1800, 3600, 5400, 7200, 10_800, 14_400, 21_600, 43_200, 86_400, 604_800] as const;
/** Retention (D-62): the two ranges never meet, so that "abandoned" stays below "finished". */
export const FINISHED_STEPS = [55, 60, 65, 70, 75, 80, 85, 90, 95, 100] as const;
export const ABANDONED_STEPS = [10, 15, 20, 25, 30, 35, 40, 45, 50] as const;
export const MIN_BARS_STEPS = [1, 2, 3, 5, 10, 15, 20, 30, 50] as const;
/** Steps of the badge thresholds (D-66 to D-69): the defaults are among them. */
export const BADGE_STEPS: Record<Exclude<keyof BadgeSettings, 'heartMetric'>, readonly number[]> = {
  heartTop: [3, 5, 10, 15, 20, 30, 50],
  crushVideos: [3, 5, 8, 10, 15, 20, 30],
  crushShare: [20, 30, 40, 50, 60, 70, 80],
  windowDays: [7, 14, 30, 60, 90],
  lastingYears: [2, 3, 4, 5, 6],
  loyalYears: [2, 3, 4, 5, 6, 7, 8],
  marathonVideos: [5, 8, 10, 15, 20, 30],
  comebackBefore: [1, 2, 3, 5, 10, 20],
  comebackGapDays: [90, 180, 365, 548, 730],
  comebackVideos: [2, 3, 5, 8, 10],
  neglectedVideos: [5, 10, 20, 30, 50, 100],
  neglectedDays: [90, 180, 365, 548, 730, 1095],
  freshViewings: [5, 10, 20, 30, 50],
  freshShare: [30, 40, 50, 60, 70, 80],
  freshDays: [0, 1, 2, 3, 7, 14],
  catchUpShare: [40, 50, 60, 70, 80, 90],
  catchUpAgeDays: [90, 180, 365, 730, 1095],
};

const PERIOD_KINDS = [
  { value: 'all', label: 'Tout' },
  { value: 'year', label: 'Année' },
  { value: 'last12', label: '12 mois' },
  { value: 'range', label: 'Plage' },
] as const;

/** Of two 'YYYY-MM-DD' days, the later and the earlier (they sort as text). */
const laterDay = (a: string, b: string) => [a, b].sort()[1] as string;
const earlierDay = (a: string, b: string) => [a, b].sort()[0] as string;

function durationText(min: number | null, max: number | null): string {
  if (min === null && max === null) return 'toutes';
  if (max === null) return `≥ ${formatStep(min as number)}`;
  if (min === null) return `≤ ${formatStep(max)}`;
  return `${formatStep(min)} – ${formatStep(max)}`;
}

function Source() {
  const { dataset } = useData();
  const { backup } = dataset.sources;
  return (
    <div class="source">
      Sauvegarde lue : <code>{backup.file}</code>
      <br />
      créée le <b>{formatInstant(backup.createdAt)}</b>
      <br />
      dataset préparé le {formatInstant(dataset.createdAt)}
    </div>
  );
}

function Pills() {
  const state = useAppState();
  const pills = activePills(
    state.watchTime.value,
    state.filters.value,
    state.retention.value,
    state.badgeSettings.value,
  );
  return (
    <section>
      <h2 class="section">
        <span>Filtres actifs</span>
        <span>{pills.length === 0 ? '' : pills.length}</span>
      </h2>
      {pills.length === 0 ? (
        <div class="no-filter">Aucun : tout l'historique, réglages par défaut.</div>
      ) : (
        <div class="pills">
          {pills.map((pill) => (
            <button
              type="button"
              class="pill"
              key={pill.id}
              title="Retirer"
              onClick={() => {
                const { reset } = pill;
                if ('filters' in reset) state.setFilters(reset.filters);
                else if ('watchTime' in reset) state.setWatchTime(reset.watchTime);
                else if ('retention' in reset) state.setRetention(reset.retention);
                else state.setBadges(reset.badges);
              }}
            >
              {pill.label} <span class="x">✕</span>
            </button>
          ))}
          {pills.length > 1 ? (
            <button type="button" class="pill reset" onClick={() => state.resetAll()}>
              Tout retirer
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}

function PeriodField() {
  const state = useAppState();
  const { dataset } = useData();
  const period = state.filters.value.period;
  const firstDay = dataset.viewings[0]?.day ?? state.today.value;
  const lastDay = dataset.viewings.at(-1)?.day ?? state.today.value;
  const firstYear = Number(firstDay.slice(0, 4));
  const lastYear = Math.max(Number(lastDay.slice(0, 4)), firstYear);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, offset) => lastYear - offset);
  const setPeriod = (next: Period) => state.setFilters({ period: next } satisfies Partial<Filters>);
  const choose = (kind: Period['kind']) => {
    if (kind === period.kind) return;
    if (kind === 'year') setPeriod({ kind, year: lastYear });
    else if (kind === 'range') setPeriod({ kind, from: firstDay, to: lastDay });
    else setPeriod({ kind });
  };
  return (
    <div class="field">
      <div class="label">Période</div>
      <Segmented label="Période" options={PERIOD_KINDS} value={period.kind} onChange={choose} />
      {period.kind === 'year' ? (
        <div class="row">
          <select
            aria-label="Année"
            value={String(period.year)}
            onChange={(event) => setPeriod({ kind: 'year', year: Number(event.currentTarget.value) })}
          >
            {years.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {period.kind === 'range' ? (
        <div class="row">
          <input
            type="date"
            aria-label="Du"
            value={period.from}
            min={firstDay}
            max={lastDay}
            onChange={(event) => {
              const from = event.currentTarget.value;
              if (from !== '') setPeriod({ kind: 'range', from, to: laterDay(from, period.to) });
            }}
          />
          <span class="muted">au</span>
          <input
            type="date"
            aria-label="Au"
            value={period.to}
            min={firstDay}
            max={lastDay}
            onChange={(event) => {
              const to = event.currentTarget.value;
              if (to !== '') setPeriod({ kind: 'range', from: earlierDay(to, period.from), to });
            }}
          />
        </div>
      ) : null}
      <div class="hint">
        {period.kind === 'last12'
          ? 'Du même jour un an plus tôt (exclu) à aujourd’hui'
          : period.kind === 'range'
            ? 'Bornes incluses'
            : 'Sur le jour des visionnages'}
      </div>
    </div>
  );
}

function FilterFields() {
  const state = useAppState();
  const filters = state.filters.value;
  return (
    <section>
      <h2 class="section">Filtres</h2>
      <PeriodField />
      <StepSlider
        label="Temps regardé minimal"
        steps={MIN_WATCHED_STEPS}
        value={filters.minWatchedS}
        format={(value) => (value === 0 ? 'aucun' : formatStep(value))}
        onChange={(minWatchedS) => state.setFilters({ minWatchedS })}
        hint="Par visionnage ; en dessous, il est ignoré"
      />
      <DualStepSlider
        label="Durée des vidéos"
        steps={DURATION_STEPS}
        min={filters.durationS?.min ?? null}
        max={filters.durationS?.max ?? null}
        format={durationText}
        onChange={(min, max) =>
          state.setFilters({ durationS: min === null && max === null ? null : { min, max } })
        }
        hint="Une borne active écarte les vidéos de durée inconnue"
      />
      <div class="field">
        <label class="check">
          <input
            type="checkbox"
            checked={filters.includeGone}
            onChange={(event) => state.setFilters({ includeGone: event.currentTarget.checked })}
          />
          Inclure les vidéos disparues
        </label>
      </div>
    </section>
  );
}

function WatchTime() {
  const state = useAppState();
  const settings = state.watchTime.value;
  const noBarApplies = settings.method === 'bar';
  return (
    <section>
      <h2 class="section">Temps regardé</h2>
      <div class="field">
        <div class="label">Méthode</div>
        <div class="radio">
          <label>
            <input
              type="radio"
              name="method"
              checked={settings.method === 'duration'}
              onChange={() => state.setWatchTime({ method: 'duration' })}
            />
            Durée des vidéos
          </label>
          <label>
            <input
              type="radio"
              name="method"
              checked={settings.method === 'bar'}
              onChange={() => state.setWatchTime({ method: 'bar' })}
            />
            Effectivement regardé (barre rouge)
          </label>
        </div>
      </div>
      <div class={`field${noBarApplies ? '' : ' disabled'}`}>
        <div class="label">Visionnage sans barre</div>
        <Segmented
          label="Visionnage sans barre"
          options={[
            { value: 'full', label: 'Vu en entier' },
            { value: 'none', label: 'Non regardé' },
          ]}
          value={settings.noBar}
          disabled={!noBarApplies}
          onChange={(noBar) => state.setWatchTime({ noBar })}
        />
        <div class="hint">
          {noBarApplies
            ? 'Aucune barre pour les vues anciennes'
            : 'Avec la méthode « effectivement regardé »'}
        </div>
      </div>
      <StepSlider
        label="Plafond par visionnage"
        steps={CAP_STEPS}
        value={settings.capS}
        format={formatStep}
        onChange={(capS) => state.setWatchTime({ capS })}
        hint="Neutralise les directs aux durées absurdes"
      />
    </section>
  );
}

/** Advanced settings, folded: the thresholds of the retention of the channels (D-62). */
function Advanced() {
  const state = useAppState();
  const retention = state.retention.value;
  return (
    <details class="advanced">
      <summary>Réglages avancés</summary>
      <h2 class="section">Rétention des chaînes</h2>
      <StepSlider
        label="Finie à partir de"
        steps={FINISHED_STEPS}
        value={retention.finishedMin}
        format={(value) => `${value} %`}
        onChange={(finishedMin) => state.setRetention({ finishedMin })}
      />
      <StepSlider
        label="Abandonnée jusqu'à"
        steps={ABANDONED_STEPS}
        value={retention.abandonedMax}
        format={(value) => `${value} %`}
        onChange={(abandonedMax) => state.setRetention({ abandonedMax })}
      />
      <StepSlider
        label="Barres minimales"
        steps={MIN_BARS_STEPS}
        value={retention.minBars}
        format={(value) => String(value)}
        onChange={(minBars) => state.setRetention({ minBars })}
        hint="Complétion moyenne d'une chaîne, arrondie au pour cent ; en dessous de ce nombre de barres, elle ne compte pas. Ce sont aussi les badges 🎯 et 👋"
      />
      <BadgeFields />
    </details>
  );
}

const videos = (value: number) => `${value} vidéo${value > 1 ? 's' : ''}`;
const percentText = (value: number) => `${value} %`;
const daysText = (value: number) => (value < 31 ? `${value} j` : formatThreshold(value));
const yearsText = (value: number) => `${value} ans`;

/** Thresholds of the badges (D-66 to D-69), by badge; 🎯 and 👋 are those of the retention, above. */
function BadgeFields() {
  const state = useAppState();
  const settings = state.badgeSettings.value;
  const slider = (
    key: Exclude<keyof BadgeSettings, 'heartMetric'>,
    label: string,
    format: (value: number) => string,
    hint?: string,
  ) => (
    <StepSlider
      key={key}
      label={label}
      steps={BADGE_STEPS[key]}
      value={settings[key]}
      format={format}
      onChange={(value) => state.setBadges({ [key]: value })}
      hint={hint}
    />
  );
  const title = (id: keyof typeof BADGE_INFO) => `${BADGE_INFO[id].emoji} ${BADGE_INFO[id].name}`;
  return (
    <>
      <h2 class="section">Badges des chaînes</h2>
      <div class="hint">Jugés sur tout l'historique, quels que soient les filtres (D-66).</div>
      <div class="field">
        <div class="label">{title('heart')} : classées par</div>
        <Segmented
          label="De cœur : classées par"
          options={[
            { value: 'watched', label: 'Temps regardé' },
            { value: 'videos', label: 'Vidéos' },
          ]}
          value={settings.heartMetric}
          onChange={(heartMetric) => state.setBadges({ heartMetric })}
        />
      </div>
      {slider('heartTop', `${title('heart')} : les premières`, String, 'Et la première de chaque année')}
      {slider(
        'windowDays',
        'Départ et retour : fenêtre',
        daysText,
        'Jours comptés à partir de la découverte (⚡) ou du retour (🔁)',
      )}
      {slider(
        'crushVideos',
        `${title('crush')} : au moins`,
        videos,
        'Dans la fenêtre du départ ; aussi le départ de ⚡❤️',
      )}
      {slider('crushShare', `${title('crush')} : part du total`, percentText)}
      {slider('lastingYears', `${title('lasting')} : vue sur`, yearsText)}
      {slider('loyalYears', `${title('loyal')} : vue sur`, yearsText)}
      {slider('marathonVideos', `${title('marathon')} : le même jour`, videos)}
      {slider('comebackBefore', `${title('comeback')} : vues avant`, videos)}
      {slider('comebackGapDays', `${title('comeback')} : pause d'au moins`, daysText)}
      {slider('comebackVideos', `${title('comeback')} : au retour`, videos)}
      {slider('neglectedVideos', `${title('neglected')} : au moins`, videos)}
      {slider('neglectedDays', `${title('neglected')} : rien depuis`, daysText, 'Au jour de la sauvegarde')}
      {slider('freshViewings', `${title('fresh')} : au moins`, (value) => `${value} visionnages`)}
      {slider('freshShare', `${title('fresh')} : part`, percentText)}
      {slider('freshDays', `${title('fresh')} : après la publication`, (value) => `${value} j ou moins`)}
      {slider('catchUpShare', `${title('catchUp')} : part`, percentText, 'Des vidéos du départ d’un ⚡')}
      {slider(
        'catchUpAgeDays',
        `${title('catchUp')} : âge au visionnage`,
        (value) => `plus de ${daysText(value)}`,
      )}
    </>
  );
}

export function Sidebar() {
  const state = useAppState();
  return (
    <aside class="sidebar" aria-label="Réglages et filtres">
      <div class="brand">
        <div class="mark" aria-hidden="true">
          ▶
        </div>
        <div>
          <b>YoHiDa</b>
          <small>YouTube History Dashboard</small>
        </div>
      </div>
      <Source />
      <Pills />
      <FilterFields />
      <WatchTime />
      <Advanced />
      <footer>
        <h2 class="section">Thème</h2>
        <Segmented
          label="Thème"
          options={[
            { value: 'system', label: 'Système' },
            { value: 'light', label: 'Clair' },
            { value: 'dark', label: 'Sombre' },
          ]}
          value={state.ui.value.theme}
          onChange={(theme) => state.setTheme(theme)}
        />
      </footer>
    </aside>
  );
}
