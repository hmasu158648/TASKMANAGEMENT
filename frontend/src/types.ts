/** 優先度(API の値)。 */
export type Priority = 'HIGH' | 'MEDIUM' | 'LOW'

/** 優先度の絞り込み。ALL は、絞り込まない。 */
export type PriorityFilter = Priority | 'ALL'

/** 期限の絞り込み(F-07)。overdue: 期限切れ、soon: 期限が近い。 */
export type DueFilter = 'overdue' | 'soon'

/** 列ごとの並び順の選択(F-42)。手動 / 優先度順 / 期限順。表示の並び替えだけで、保存された手動の順番は、変えない。 */
export type SortMode = 'MANUAL' | 'PRIORITY' | 'DUE_DATE'

/** ボードの列(GET /api/columns)。 */
export interface Column {
  id: number
  title: string
  position: number
  /** この列の、並び順の選択。 */
  sortMode: SortMode
}

/** タスク(GET /api/tasks)。description と dueDate は、未設定のとき null。 */
export interface Task {
  id: number
  title: string
  description: string | null
  priority: Priority
  columnId: number
  columnTitle: string
  position: number
  dueDate: string | null
  createdAt: string
  updatedAt: string
}

/** 登録の入力(POST /api/tasks に送る内容のもと)。説明と期限は、未入力のとき空の文字列。 */
export interface NewTask {
  title: string
  description: string
  priority: Priority
  /** 2026-12-31 の形式。未入力なら空の文字列。 */
  dueDate: string
  columnId: number
}

/** 優先度の表示名。 */
export const PRIORITY_LABEL: Record<Priority, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低',
}
