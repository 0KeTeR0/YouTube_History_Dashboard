/**
 * Streaks and pauses (docs/05-CATALOGUE.md §4; D-50): the longest runs of days with and without a viewing over
 * the period, a run cut by a bound of the period counted for its part inside, the pause that lasts until the
 * backup marked as ongoing. Follows every global filter. A click details the run (D-51): a streak its days; a
 * pause its days with the day before and the day after, so that the list shows what came around it.
 */
import { useMemo } from 'preact/hooks';
import { type DailySeries, dayString, type Run, type Slice, streaks } from '../../core/query/index.ts';
import { formatDayNum, plural } from '../format.ts';
import { useAppState, useData } from '../state/context.ts';

function runDates(run: Run): string {
  return run.days === 1
    ? `le ${formatDayNum(run.from)}`
    : `du ${formatDayNum(run.from)} au ${formatDayNum(run.to)}`;
}

function runNotes(run: Run): string[] {
  const notes: string[] = [];
  if (run.ongoing) notes.push('en cours');
  if (run.cutAtStart) notes.push('depuis le début de la période');
  if (run.cutAtEnd) notes.push("jusqu'à la fin de la période");
  return notes;
}

function RunList(props: { title: string; runs: Run[]; empty: string; slices: (run: Run) => Slice[] }) {
  const state = useAppState();
  const [first, ...rest] = props.runs;
  const open = (run: Run) => state.openPanel({ kind: 'detail', slices: props.slices(run) });
  return (
    <div class="runs">
      <div class="k">{props.title}</div>
      {first === undefined ? (
        <div class="muted">{props.empty}</div>
      ) : (
        <>
          <button type="button" class="best" onClick={() => open(first)}>
            <span class="v num">{plural(first.days, 'jour', 'jours')}</span>
            <span class="s">
              {runDates(first)}
              {runNotes(first).map((note) => (
                <span class="note" key={note}>
                  {note}
                </span>
              ))}
            </span>
          </button>
          {rest.length === 0 ? null : (
            <ol start={2}>
              {rest.map((run) => (
                <li key={run.from}>
                  <button type="button" class="link-button" onClick={() => open(run)}>
                    <span class="num">{plural(run.days, 'jour', 'jours')}</span> · {runDates(run)}
                  </button>
                  {runNotes(run).map((note) => (
                    <span class="note" key={note}>
                      {note}
                    </span>
                  ))}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}

export function StreaksCard(props: { daily: DailySeries | null }) {
  const { prepared } = useData();
  const { daily } = props;
  const result = useMemo(
    () => (daily === null || prepared.history === null ? null : streaks(daily, prepared.history, 5)),
    [daily, prepared],
  );
  const days = (from: number, to: number): Slice[] => [
    { kind: 'days', from: dayString(from), to: dayString(to) },
  ];
  return (
    <div class="card">
      <h3>Séries</h3>
      <div class="sub">
        Suites de jours avec au moins un visionnage retenu, et pauses sans aucun · selon tous les filtres ·
        une série coupée par la période ne compte que sa partie dans la période · clic : détailler (une pause
        avec le jour d'avant et celui d'après)
      </div>
      {result === null ? (
        <div class="empty-page">Aucun jour de la période dans l'historique.</div>
      ) : (
        <div class="split even">
          <RunList
            title="Plus longues suites"
            runs={result.streaks}
            empty="Aucun visionnage dans la période."
            slices={(run) => days(run.from, run.to)}
          />
          <RunList
            title="Plus longues pauses"
            runs={result.pauses}
            empty="Aucune pause : un visionnage chaque jour de la période."
            slices={(run) => days(run.from - 1, run.to + 1)}
          />
        </div>
      )}
    </div>
  );
}
