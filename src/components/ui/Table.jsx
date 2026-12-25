import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from './Button.jsx';
import { cx } from './cx.js';
import { Icon } from './Icon.jsx';

/**
 * Data table that turns into stacked cards on phones. The first column names the row.
 * @param {{ caption: string, columns: { key: string, label: string, render?: (row: any) => any, hideLabel?: boolean, sortable?: boolean }[],
 *   rows: any[], rowKey?: (row: any) => string, sort?: { key: string, dir: 'asc' | 'desc' }, onSort?: (key: string) => void }} props
 */
export function Table({ caption, columns, rows, rowKey = (r) => r.id, sort, onSort }) {
  return (
    <table className="stack-table w-full border-collapse text-left">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-line">
          {columns.map((c) => {
            const sorted = sort?.key === c.key;
            return (
              <th
                key={c.key}
                scope="col"
                aria-sort={sorted ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                className="px-3 py-2 text-small font-medium text-slate-700 uppercase first:pl-0 last:pr-0"
              >
                {c.sortable ? (
                  <button
                    type="button"
                    onClick={() => onSort(c.key)}
                    className="inline-flex min-h-11 items-center gap-1 uppercase hover:text-navy-900"
                  >
                    {c.label}
                    {sorted && <Icon as={sort.dir === 'asc' ? ArrowUp : ArrowDown} size={14} />}
                  </button>
                ) : (
                  <span className={c.hideLabel ? 'sr-only' : undefined}>{c.label}</span>
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className="border-b border-line last:border-0 hover:bg-sand-50">
            {columns.map((c, i) => {
              const Cell = i === 0 ? 'th' : 'td';
              return (
                <Cell
                  key={c.key}
                  scope={i === 0 ? 'row' : undefined}
                  data-label={c.hideLabel ? '' : c.label}
                  className={cx(
                    'px-3 py-3 align-middle first:pl-0 last:pr-0',
                    i === 0 && 'font-medium',
                  )}
                >
                  {c.render ? c.render(row) : row[c.key]}
                </Cell>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Previous and next buttons. Hidden when everything fits on one page. */
export function Pager({ meta, onPage }) {
  const pages = Math.ceil(meta.total / meta.limit);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
      <Button small variant="quiet" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Previous
      </Button>
      <span className="text-small text-slate-700">
        Page {meta.page} of {pages}
      </span>
      <Button
        small
        variant="quiet"
        disabled={meta.page >= pages}
        onClick={() => onPage(meta.page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
