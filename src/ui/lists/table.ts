/**
 * Sorting and filtering of the lists (docs/05-CATALOGUE.md §2): sort by any column (empty values always last),
 * filter "exactly / at least / at most n" on a count. Pure; text keys are already normalised (search.ts), so
 * a sort compares plain strings.
 */

export type SortDir = 'asc' | 'desc';
export type SortKey = number | string | null;
export type Sort = { column: string; dir: SortDir };

/** Rows sorted by `key` in `dir`; null keys last whatever the direction; ties keep their order. */
export function sortRows<R>(rows: readonly R[], key: (row: R) => SortKey, dir: SortDir): R[] {
  const keys = rows.map(key);
  const order = rows.map((_, index) => index);
  const sign = dir === 'asc' ? 1 : -1;
  order.sort((a, b) => {
    const ka = keys[a] as SortKey;
    const kb = keys[b] as SortKey;
    if (ka === null || kb === null) {
      if (ka === kb) return a - b;
      return ka === null ? 1 : -1;
    }
    if (ka < kb) return -sign;
    if (ka > kb) return sign;
    return a - b;
  });
  return order.map((index) => rows[index] as R);
}

export const COUNT_OPS = ['exactly', 'atLeast', 'atMost'] as const;
export type CountOp = (typeof COUNT_OPS)[number];

export const COUNT_OP_LABELS: Record<CountOp, string> = {
  exactly: 'exactement',
  atLeast: 'au moins',
  atMost: 'au plus',
};

/** Whether `count` passes "exactly / at least / at most n". */
export function countMatches(count: number, op: CountOp, n: number): boolean {
  switch (op) {
    case 'exactly':
      return count === n;
    case 'atLeast':
      return count >= n;
    case 'atMost':
      return count <= n;
  }
}
