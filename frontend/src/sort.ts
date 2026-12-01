import type { Priority, SortMode, Task } from './types'

/** 優先度の順位(小さいほど先に表示)。高 → 中 → 低。 */
const PRIORITY_RANK: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }

/** 手動の並び順(position。同じなら id)。ほかの並び順で、同順位のときにも使う。 */
function byManual(a: Task, b: Task): number {
  return a.position - b.position || a.id - b.id
}

/**
 * 列の中のカードを、列ごとの並び順の選択(F-42)に従って、並べ替えて返す。表示のためだけで、
 * 元の配列と、保存された手動の順番(position)は、変えない。バックエンド(TaskService)と同じ決まり。
 *
 * - MANUAL(手動): ドラッグで決めた順(position の順)。
 * - PRIORITY(優先度順): 高 → 中 → 低。
 * - DUE_DATE(期限順): 期限が近い順。期限なしは最後。
 * - 優先度順・期限順で、同順位のときは、手動の順。
 */
export function sortTasks(tasks: Task[], mode: SortMode): Task[] {
  const copy = [...tasks]
  switch (mode) {
    case 'PRIORITY':
      return copy.sort(
        (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byManual(a, b),
      )
    case 'DUE_DATE':
      return copy.sort((a, b) => {
        // 期限なし(null)は、最後。日付(2026-12-31 の形式)は、文字列の比較で、日付の順になる
        if (a.dueDate === b.dueDate) return byManual(a, b)
        if (a.dueDate === null) return 1
        if (b.dueDate === null) return -1
        return a.dueDate < b.dueDate ? -1 : 1
      })
    case 'MANUAL':
    default:
      return copy.sort(byManual)
  }
}
