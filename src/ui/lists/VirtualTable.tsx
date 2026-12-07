/**
 * A long list as a table whose rows are rendered only when visible (D-23: without dependency). Rows have a
 * fixed height and are positioned in the scrolling body; headers sort. A click on a row opens it; from the
 * keyboard, the button of its first cell does.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Sort, SortDir, SortKey } from './table.ts';

export const ROW_HEIGHT = 44;
const OVERSCAN = 8;
/** Height assumed while the body is not laid out yet (and in tests). */
const FALLBACK_HEIGHT = 600;

export type Column<R> = {
  id: string;
  label: string;
  /** CSS grid track. */
  width: string;
  align?: 'end';
  sortKey?: (row: R) => SortKey;
  /** Direction of a first click on the header (numbers: descending). */
  firstDir?: SortDir;
  render: (row: R) => ComponentChildren;
};

/** First and last (excluded) rows to render for a scroll position. */
export function visibleRange(count: number, scrollTop: number, height: number): [number, number] {
  const viewport = height > 0 ? height : FALLBACK_HEIGHT;
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(count, Math.ceil((scrollTop + viewport) / ROW_HEIGHT) + OVERSCAN);
  return [first, Math.max(first, last)];
}

export function VirtualTable<R>(props: {
  label: string;
  rows: readonly R[];
  columns: readonly Column<R>[];
  rowKey: (row: R) => string | number;
  sort: Sort;
  onSort: (sort: Sort) => void;
  onOpen?: (row: R) => void;
  emptyText: string;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(0);
  const template = props.columns.map((column) => column.width).join(' ');

  useLayoutEffect(() => {
    const element = body.current;
    if (element === null) return;
    setHeight(element.clientHeight);
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(() => setHeight(element.clientHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // New rows (filter, sort): back to the top.
  useEffect(() => {
    if (body.current !== null) body.current.scrollTop = 0;
    setScrollTop(0);
  }, [props.rows]);

  const [first, last] = visibleRange(props.rows.length, scrollTop, height);
  const visible: R[] = [];
  for (let index = first; index < last; index++) visible.push(props.rows[index] as R);

  const headerClick = (column: Column<R>) => {
    if (column.sortKey === undefined) return;
    if (props.sort.column === column.id) {
      props.onSort({ column: column.id, dir: props.sort.dir === 'asc' ? 'desc' : 'asc' });
    } else props.onSort({ column: column.id, dir: column.firstDir ?? 'asc' });
  };
  const align = (column: Column<R>) => (column.align === 'end' ? 'end' : undefined);

  return (
    <table class="vtable" aria-label={props.label} aria-rowcount={props.rows.length + 1}>
      <thead>
        <tr class="head" style={{ gridTemplateColumns: template }}>
          {props.columns.map((column) => {
            const sorted = props.sort.column === column.id;
            return (
              <th
                key={column.id}
                scope="col"
                class={align(column)}
                aria-sort={sorted ? (props.sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                {column.sortKey === undefined ? (
                  column.label
                ) : (
                  <button type="button" onClick={() => headerClick(column)}>
                    {column.label}
                    {sorted ? (props.sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                  </button>
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody
        class="body"
        ref={body}
        // The height of every row, rendered or not, for the scroll bar (styles.css: .body::after).
        style={{ '--rows-height': `${props.rows.length * ROW_HEIGHT}px` }}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        {props.rows.length === 0 ? (
          <tr>
            <td class="empty">{props.emptyText}</td>
          </tr>
        ) : (
          visible.map((row, offset) => {
            const index = first + offset;
            return (
              <tr
                key={props.rowKey(row)}
                class="r"
                aria-rowindex={index + 2}
                style={{ top: `${index * ROW_HEIGHT}px`, gridTemplateColumns: template }}
                onClick={props.onOpen === undefined ? undefined : () => props.onOpen?.(row)}
              >
                {props.columns.map((column) => (
                  <td key={column.id} class={align(column)}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}
