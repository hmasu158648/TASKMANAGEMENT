import type { Column } from './types'

/** 「完了」の列の ID。列の追加・名前変更は未実装のため、いちばん右(position が最大)の列とする。列がなければ null。 */
export function doneColumnId(columns: Column[]): number | null {
  if (columns.length === 0) return null
  return columns.reduce((last, column) => (column.position > last.position ? column : last)).id
}

/** 列の見出しの色の線。左端は灰、完了は緑、その間は青。 */
export type ColumnAccent = 'start' | 'middle' | 'done'

export function columnAccent(columns: Column[], columnId: number): ColumnAccent {
  if (columnId === doneColumnId(columns)) return 'done'
  const first = Math.min(...columns.map((c) => c.position))
  return columns.find((c) => c.id === columnId)?.position === first ? 'start' : 'middle'
}
