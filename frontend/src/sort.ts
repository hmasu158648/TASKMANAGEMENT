import type { Priority, SortMode, Task } from './types'

/** 優先度の順位(小さいほど先に表示)。高 → 中 → 低。 */
const PRIORITY_RANK: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }

/** 手動の並び順(position。同じなら id)。ほかの並び順で、同順位のときにも使う。 */
function byManual(a: Task, b: Task): number {
  return a.position - b.position || a.id - b.id
}

/** 優先度が高い順。同じなら 0。 */
function byPriority(a: Task, b: Task): number {
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
}

/** 期限が近い順。期限なし(null)は最後。同じなら 0。日付(2026-12-31 の形式)は、文字列の比較で、日付の順になる。 */
function byDueDate(a: Task, b: Task): number {
  if (a.dueDate === b.dueDate) return 0
  if (a.dueDate === null) return 1
  if (b.dueDate === null) return -1
  return a.dueDate < b.dueDate ? -1 : 1
}

/**
 * 列の中のカードを、列ごとの並び順の選択(F-42)に従って、並べ替えて返す。表示のためだけで、
 * 元の配列と、保存された手動の順番(position)は、変えない。バックエンド(TaskService)と同じ決まり。
 *
 * - MANUAL(手動): ドラッグで決めた順(position の順)。
 * - PRIORITY(優先度順): 高 → 中 → 低。同じ優先度の中は、期限が近い順(期限なしは最後)。
 * - DUE_DATE(期限順): 期限が近い順。期限なしは最後。同じ期限の中は、優先度が高い順。
 * - それでも同順位のときは、手動の順。
 */
export function sortTasks(tasks: Task[], mode: SortMode): Task[] {
  const copy = [...tasks]
  switch (mode) {
    case 'PRIORITY':
      return copy.sort((a, b) => byPriority(a, b) || byDueDate(a, b) || byManual(a, b))
    case 'DUE_DATE':
      return copy.sort((a, b) => byDueDate(a, b) || byPriority(a, b) || byManual(a, b))
    case 'MANUAL':
    default:
      return copy.sort(byManual)
  }
}
