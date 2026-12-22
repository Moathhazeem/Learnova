import { ArrowUpDown } from "lucide-react";
import { LoadingState, EmptyState } from "./UIStates";
import "./SharedUI.css";

/**
 * Responsive DataTable with custom renderers, loading/empty states, and sorting.
 * @param {{
 *   columns: Array<{ key: string, label: string, sortable?: boolean, render?: (row: any) => any }>,
 *   rows: Array<any>,
 *   rowKey?: string | ((row: any, idx: number) => string),
 *   loading?: boolean,
 *   emptyMessage?: string,
 *   onRowClick?: (row: any) => void,
 *   sortKey?: string,
 *   onSort?: (key: string) => void,
 * }} props
 */
function DataTable({
  columns = [],
  rows = [],
  rowKey = "_id",
  loading = false,
  emptyMessage = "No records found.",
  onRowClick,
  sortKey,
  onSort,
  className = "",
}) {
  if (loading) {
    return <LoadingState message="Loading table data..." />;
  }

  if (!rows.length) {
    return <EmptyState message={emptyMessage} />;
  }

  const getKey = (row, idx) =>
    typeof rowKey === "function" ? rowKey(row, idx) : row[rowKey] ?? row.id ?? idx;

  return (
    <div className={`ln-table-wrap ${className}`.trim()}>
      <table className="ln-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>
                {col.sortable && onSort ? (
                  <button
                    type="button"
                    className="ln-table__sort-btn"
                    onClick={() => onSort(col.key)}
                    aria-pressed={sortKey === col.key}
                  >
                    <span>{col.label}</span>
                    <ArrowUpDown size={13} />
                  </button>
                ) : (
                  col.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={getKey(row, idx)}
              className={onRowClick ? "ln-table__row--clickable" : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((col) => (
                <td key={col.key}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
