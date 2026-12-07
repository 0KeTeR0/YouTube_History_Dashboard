/**
 * `npm run verify [-- --backup <file>] [--details]`: the key figures recomputed from the RAW backup with plain
 * loops, and compared with those of the query layer on data/dataset.json (docs/01-ARCHITECTURE.md §2,
 * docs/02-PHASES.md P0, D-40). The gap must be nil.
 *
 * Method of `independentStats` in YT-Historian's `tools/backup-report.ts` (commit fc9ade9): a second route to
 * the same numbers. The recomputation imports nothing of src/core nor src/ingest: it reads the gzip with
 * node:zlib, finds the local day with its own formatter, rebuilds the viewings (video × local day), the bar of
 * each viewing (D-17, D-33) and the watched time (D-18, D-36) itself. Only the comparison side uses the query
 * layer.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { decodeDataset } from '../src/core/dataset.ts';
import { type KeyFigures, prepareDataset, select, selectionKeyFigures } from '../src/core/query/index.ts';
import {
  DEFAULT_FILTERS,
  DEFAULT_WATCH_TIME,
  type Filters,
  type WatchTimeSettings,
} from '../src/core/settings.ts';

// ---------------------------------------------------------------------------------------------------------
// Independent recomputation: plain loops on the raw rows

export type Variant = {
  label: string;
  method: 'duration' | 'bar';
  noBar: 'full' | 'none';
  capS: number;
  includeGone: boolean;
};

/** The default cap (3 h, D-09), written again here on purpose. */
const CAP_S = 3 * 3600;

/** The variants checked: both methods × both "without bar" rules, default cap; and gone videos left out. */
export const VARIANTS: readonly Variant[] = [
  {
    label: 'durée des vidéos, sans barre en entier',
    method: 'duration',
    noBar: 'full',
    capS: CAP_S,
    includeGone: true,
  },
  {
    label: 'durée des vidéos, sans barre à zéro',
    method: 'duration',
    noBar: 'none',
    capS: CAP_S,
    includeGone: true,
  },
  {
    label: 'effectivement regardé, sans barre en entier',
    method: 'bar',
    noBar: 'full',
    capS: CAP_S,
    includeGone: true,
  },
  {
    label: 'effectivement regardé, sans barre à zéro',
    method: 'bar',
    noBar: 'none',
    capS: CAP_S,
    includeGone: true,
  },
  {
    label: 'durée des vidéos, sans les vidéos disparues',
    method: 'duration',
    noBar: 'full',
    capS: CAP_S,
    includeGone: false,
  },
];

type Row = Record<string, unknown>;

export type PlainFigures = {
  videos: number;
  viewings: number;
  watchedS: number;
  channels: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  activeDays: number;
};

/** Viewings of the raw backup with their bar: the part shared by every variant. */
export type PlainViewing = { videoId: string; day: string; bar: number | null };

export function plainViewings(raw: unknown): { viewings: PlainViewing[]; videos: Map<string, Row> } {
  const data = (raw as { data: Record<string, Row[]> }).data;
  const parisDay = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  // fr-FR writes 07/12/2026.
  const dayOf = (iso: string) => {
    const [d, m, y] = parisDay.format(new Date(iso)).split('/');
    return `${y}-${m}-${d}`;
  };
  const videos = new Map<string, Row>();
  for (const video of data.videos ?? []) videos.set(video.videoId as string, video);

  // Days of each video (a viewing = a video × a local day).
  const daysOf = new Map<string, string[]>();
  for (const event of data.watchEvents ?? []) {
    const videoId = event.videoId as string;
    const at = event.watchedAt as string;
    const day = event.precision === 'day' ? at : dayOf(at);
    const days = daysOf.get(videoId) ?? [];
    if (!days.includes(day)) days.push(day);
    daysOf.set(videoId, days);
  }
  for (const days of daysOf.values()) days.sort();

  // Bar: the most recent reading (observedAt or confirmedAt of a row) after the viewing's day began, before
  // the next viewing's day.
  const best = new Map<string, { t: number; id: number; value: number | null }>();
  for (const row of data.progressObservations ?? []) {
    const videoId = row.videoId as string;
    const days = daysOf.get(videoId);
    if (days === undefined) continue;
    let value: number | null;
    if (row.percent !== null) value = row.percent as number;
    else if (row.positionS === null) value = null;
    else {
      const duration = (row.durationS as number | null) ?? (videos.get(videoId)?.durationS as number | null);
      if (duration === null || duration === undefined || duration <= 0) continue;
      value = Math.min(100, ((row.positionS as number) / duration) * 100);
    }
    for (const instant of [row.observedAt as string, row.confirmedAt as string]) {
      const readingDay = dayOf(instant);
      let viewingDay: string | null = null;
      for (const day of days) if (day <= readingDay) viewingDay = day;
      if (viewingDay === null) continue;
      const key = `${videoId} ${viewingDay}`;
      const t = Date.parse(instant);
      const id = row.id as number;
      const current = best.get(key);
      if (current === undefined || t > current.t || (t === current.t && id > current.id)) {
        best.set(key, { t, id, value });
      }
    }
  }

  const viewings: PlainViewing[] = [];
  for (const [videoId, days] of daysOf) {
    for (const day of days)
      viewings.push({ videoId, day, bar: best.get(`${videoId} ${day}`)?.value ?? null });
  }
  return { viewings, videos };
}

/** Key figures of one variant, in total and by year, from the plain viewings. */
export function plainKeyFigures(
  input: ReturnType<typeof plainViewings>,
  variant: Variant,
): { total: PlainFigures; byYear: Map<number, PlainFigures> } {
  type Bucket = {
    videos: Set<string>;
    channels: Set<string>;
    days: Set<string>;
    viewings: number;
    watchedS: number;
  };
  const newBucket = (): Bucket => ({
    videos: new Set(),
    channels: new Set(),
    days: new Set(),
    viewings: 0,
    watchedS: 0,
  });
  const total = newBucket();
  const years = new Map<number, Bucket>();
  for (const viewing of input.viewings) {
    const video = input.videos.get(viewing.videoId) as Row;
    const duration = video.durationS as number | null;
    const channel = video.channelId as string | null;
    if (!variant.includeGone && duration === null && channel === null) continue;
    let seconds = 0;
    if (duration !== null) {
      let full = duration;
      if (variant.method === 'bar') {
        if (viewing.bar !== null) full = (duration * viewing.bar) / 100;
        else if (variant.noBar === 'none') full = 0;
      }
      seconds = Math.round(Math.min(full, variant.capS));
    }
    const year = Number(viewing.day.slice(0, 4));
    if (!years.has(year)) years.set(year, newBucket());
    for (const bucket of [total, years.get(year) as Bucket]) {
      bucket.videos.add(viewing.videoId);
      if (channel !== null) bucket.channels.add(channel);
      bucket.days.add(viewing.day);
      bucket.viewings += 1;
      bucket.watchedS += seconds;
    }
  }
  const figures = (bucket: Bucket): PlainFigures => {
    const days = [...bucket.days].sort();
    const first = days[0] ?? null;
    const last = days.at(-1) ?? null;
    return {
      videos: bucket.videos.size,
      viewings: bucket.viewings,
      watchedS: bucket.watchedS,
      channels: bucket.channels.size,
      firstDay: first,
      lastDay: last,
      spanDays: first === null || last === null ? 0 : (Date.parse(last) - Date.parse(first)) / 86_400_000 + 1,
      activeDays: days.length,
    };
  };
  return {
    total: figures(total),
    byYear: new Map([...years].map(([year, bucket]) => [year, figures(bucket)])),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Comparison with the query layer

const FIELDS = [
  'videos',
  'viewings',
  'watchedS',
  'channels',
  'firstDay',
  'lastDay',
  'spanDays',
  'activeDays',
] as const satisfies readonly (keyof KeyFigures & keyof PlainFigures)[];

function differencesOf(
  where: string,
  query: KeyFigures | undefined,
  plain: PlainFigures | undefined,
): string[] {
  if (query === undefined || plain === undefined) {
    return [`${where} : ${query === undefined ? 'absente de la couche de requêtes' : 'absente du recalcul'}`];
  }
  return FIELDS.filter((field) => query[field] !== plain[field]).map(
    (field) => `${where}, ${field} : ${query[field]} (couche de requêtes) ≠ ${plain[field]} (recalcul)`,
  );
}

export type VariantResult = {
  variant: Variant;
  query: { total: KeyFigures; byYear: { year: number; figures: KeyFigures }[] };
  differences: string[];
};

export type VerifyResult = {
  variants: VariantResult[];
  /** Median durations of the query layer on the dataset (default settings), in ms. */
  timings: { prepareMs: number; selectMs: number; keyFiguresMs: number };
};

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] as number;

/** Compares the query layer on `datasetText` with the recomputation from the raw backup `raw`. */
export function verify(raw: unknown, datasetText: string): VerifyResult {
  const dataset = decodeDataset(datasetText);
  const prepareStart = performance.now();
  const prepared = prepareDataset(dataset);
  const prepareMs = performance.now() - prepareStart;
  const plain = plainViewings(raw);
  // The period filter is "all": `today` does not matter.
  const today = '2000-01-01';
  const variants = VARIANTS.map((variant): VariantResult => {
    const watchTime: WatchTimeSettings = { method: variant.method, noBar: variant.noBar, capS: variant.capS };
    const filters: Filters = { ...DEFAULT_FILTERS, includeGone: variant.includeGone };
    const query = selectionKeyFigures(prepared, select(prepared, watchTime, filters, today));
    const other = plainKeyFigures(plain, variant);
    const differences = differencesOf('total', query.total, other.total);
    const years = new Set([...query.byYear.map((row) => row.year), ...other.byYear.keys()]);
    for (const year of [...years].sort((a, b) => a - b)) {
      differences.push(
        ...differencesOf(
          `année ${year}`,
          query.byYear.find((row) => row.year === year)?.figures,
          other.byYear.get(year),
        ),
      );
    }
    return { variant, query, differences };
  });

  // Durations of the query layer, default settings (01 §2.3: 200 ms for a whole redraw).
  const selectTimes: number[] = [];
  const figureTimes: number[] = [];
  for (let run = 0; run < 15; run++) {
    const t0 = performance.now();
    const selection = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, today);
    const t1 = performance.now();
    selectionKeyFigures(prepared, selection);
    const t2 = performance.now();
    selectTimes.push(t1 - t0);
    figureTimes.push(t2 - t1);
  }
  return {
    variants,
    timings: { prepareMs, selectMs: median(selectTimes), keyFiguresMs: median(figureTimes) },
  };
}

// ---------------------------------------------------------------------------------------------------------
// Command line

const ROOT = join(import.meta.dirname, '..');
const DATASET_PATH = join(ROOT, 'data', 'dataset.json');

const USAGE = `Usage : npm run verify [-- --backup <fichier>] [--details]
  --backup <fichier>  sauvegarde à relire (par défaut : celle du dataset, dans Téléchargements\\YT-Historian)
  --details           affiche aussi les chiffres clés, au total et par année`;

const ms = (value: number) => `${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ms`;
const n = (value: number) => value.toLocaleString('fr-FR');

function figuresLine(figures: KeyFigures): string {
  return `${n(figures.videos)} vidéos, ${n(figures.viewings)} visionnages, ${n(Math.round(figures.watchedS / 3600))} h, ${n(figures.channels)} chaînes, du ${figures.firstDay ?? '–'} au ${figures.lastDay ?? '–'} (${n(figures.activeDays)} jours actifs sur ${n(figures.spanDays)})`;
}

function main() {
  const { values } = parseArgs({
    options: {
      backup: { type: 'string' },
      details: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  if (!existsSync(DATASET_PATH)) {
    console.error('Pas de dataset (data/dataset.json) : lancer npm run ingest.');
    process.exitCode = 1;
    return;
  }
  const datasetText = readFileSync(DATASET_PATH, 'utf8');
  const sources = (JSON.parse(datasetText) as { sources: { backup: { file: string; sha256: string } } })
    .sources;
  const backupPath = values.backup ?? join(homedir(), 'Downloads', 'YT-Historian', sources.backup.file);
  if (!existsSync(backupPath)) {
    console.error(`Sauvegarde introuvable : ${backupPath}. La désigner avec --backup <fichier>.`);
    process.exitCode = 1;
    return;
  }
  const bytes = readFileSync(backupPath);
  if (createHash('sha256').update(bytes).digest('hex') !== sources.backup.sha256) {
    console.error(
      `Le dataset ne vient pas de ${backupPath} (empreinte différente) : relancer npm run ingest, ou désigner la bonne sauvegarde avec --backup.`,
    );
    process.exitCode = 1;
    return;
  }
  const raw: unknown = JSON.parse(gunzipSync(bytes).toString('utf8'));
  const result = verify(raw, datasetText);
  console.log(`Sauvegarde relue : ${backupPath}`);
  console.log(
    'Chiffres clés, au total et par année : couche de requêtes sur le dataset ↔ recalcul indépendant',
  );
  let gaps = 0;
  for (const { variant, query, differences } of result.variants) {
    gaps += differences.length;
    console.log(
      `  ${variant.label} : ${differences.length === 0 ? 'écart nul' : `${differences.length} écart(s)`}`,
    );
    for (const difference of differences.slice(0, 20)) console.log(`    ${difference}`);
    if (values.details) {
      console.log(`    total : ${figuresLine(query.total)}`);
      for (const row of query.byYear) console.log(`    ${row.year} : ${figuresLine(row.figures)}`);
    }
  }
  const { prepareMs, selectMs, keyFiguresMs } = result.timings;
  console.log(
    `Couche de requêtes (réglages par défaut, médiane) : préparation ${ms(prepareMs)} (une fois), sélection ${ms(selectMs)}, chiffres clés ${ms(keyFiguresMs)}`,
  );
  console.log(gaps === 0 ? 'Résultat : écart nul.' : `Résultat : ${gaps} écart(s).`);
  if (gaps > 0) process.exitCode = 1;
}

if (import.meta.main) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
