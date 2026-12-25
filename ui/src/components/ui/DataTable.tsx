import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cx } from '../../lib';
import { Empty } from './feedback';

export interface Column<Row> {
  header: string;
  /** Share of the table's width, for example "20%". */
  width: string;
  cell: (row: Row) => ReactNode;
  /** Makes the column sortable by this value. */
  sort?: (row: Row) => string | number;
  /** For ids, plates and other values that should line up. */
  mono?: boolean;
}

interface Props<Row> {
  label: string;
  rows: Row[];
  rowKey: (row: Row) => string | number;
  columns: Column<Row>[];
  onRowClick?: (row: Row) => void;
  /** Rows this returns false for cannot be clicked. */
  canClick?: (row: Row) => boolean;
  empty: string;
}

const PAGE = 80;

export function DataTable<Row>({ label, rows, rowKey, columns, onRowClick, canClick = () => true, empty }: Props<Row>) {
  const [sorting, setSorting] = useState<{ header: string; down: boolean } | null>(null);
  const [shown, setShown] = useState(PAGE); // long lists are drawn a page at a time while scrolling

  const sortBy = columns.find((column) => column.header === sorting?.header)?.sort;
  const sorted = sortBy
    ? [...rows].sort((a, b) => {
        const [left, right] = [sortBy(a), sortBy(b)];
        const order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true });
        return sorting?.down ? -order : order;
      })
    : rows;

  if (rows.length === 0) return <Empty title={empty} />;

  return (
    <div
      className="min-h-0 flex-1 overflow-auto rounded-xl border border-line bg-card"
      onScroll={({ currentTarget: box }) => {
        if (shown < rows.length && box.scrollHeight - box.scrollTop - box.clientHeight < 400) setShown(shown + PAGE);
      }}
    >
      <table aria-label={label} className="w-full min-w-[38rem] table-fixed border-separate border-spacing-0 text-left">
        <colgroup>
          {columns.map((column) => (
            <col key={column.header} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sorting?.header === column.header;
              const Icon = !active ? ChevronsUpDown : sorting.down ? ArrowDown : ArrowUp;
              return (
                <th
                  key={column.header}
                  scope="col"
                  aria-sort={active ? (sorting.down ? 'descending' : 'ascending') : undefined}
                  className="sticky top-0 z-10 h-9 border-b border-line bg-card px-4 text-label font-medium text-mute"
                >
                  {column.sort ? (
                    <button
                      type="button"
                      className={cx('-mx-1 inline-flex items-center gap-1 rounded px-1 transition-colors hover:text-ink', active && 'text-ink')}
                      onClick={() => setSorting({ header: column.header, down: active ? !sorting.down : false })}
                    >
                      {column.header}
                      <Icon className={cx('h-3 w-3', active && 'text-accent-ink')} aria-hidden />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, shown).map((row) => {
            const open = onRowClick && canClick(row) ? () => onRowClick(row) : undefined;
            return (
              <tr
                key={rowKey(row)}
                tabIndex={open ? 0 : undefined}
                onClick={open}
                onKeyDown={(event) => {
                  if (open && event.key === 'Enter' && event.target === event.currentTarget) open();
                }}
                className={cx('group transition-colors hover:bg-raised focus-visible:bg-raised focus-visible:ring-inset', open && 'cursor-pointer')}
              >
                {columns.map((column, index) => (
                  <td
                    key={column.header}
                    className={cx(
                      'h-12 truncate border-b border-line px-4 group-last:border-0',
                      column.mono && 'font-mono text-soft',
                      index === 0 && open && 'shadow-[inset_0_0_0_0_rgb(var(--accent))] transition-shadow group-hover:shadow-[inset_2px_0_0_0_rgb(var(--accent))]',
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
