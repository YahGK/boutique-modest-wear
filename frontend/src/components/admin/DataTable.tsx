import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  label: string
  render: (row: T) => ReactNode
}

interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  emptyText?: string
  keyExtractor: (row: T) => string | number
}

export function DataTable<T>({ columns, rows, emptyText = 'Aucun resultat.', keyExtractor }: Props<T>) {
  return (
    <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl overflow-hidden">
      {/* Mobile : cards empilees */}
      <div className="md:hidden">
        {rows.length === 0 && (
          <div className="text-center py-10 text-[#a79e94] text-sm px-4">{emptyText}</div>
        )}
        {rows.map((row) => (
          <div key={keyExtractor(row)} className="border-b border-[#f2eee9] last:border-0 p-4 space-y-1.5">
            {columns.map((c) => (
              <div key={c.key} className="flex justify-between gap-3 text-xs items-start">
                <span className="text-[10px] uppercase tracking-wider text-[#9a9085] font-bold shrink-0 pt-0.5">
                  {c.label}
                </span>
                <span className="text-[#71675e] text-right min-w-0 break-words">{c.render(row)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Desktop : table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-[#9a9085] border-b border-[#f0ebe5] bg-[#faf8f4]">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="text-left py-3 px-4 font-bold whitespace-nowrap">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="text-center py-10 text-[#a79e94] text-sm">
                  {emptyText}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr
                key={keyExtractor(row)}
                className="border-b border-[#f2eee9] hover:bg-[#fdfbf8] last:border-0"
              >
                {columns.map((c) => (
                  <td key={c.key} className="py-3 px-4 text-[#71675e]">
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}