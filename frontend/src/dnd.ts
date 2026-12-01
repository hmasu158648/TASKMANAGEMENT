import type { Column, Task } from './types'

/** 移動先。列と、その列の中で入る位置(0 が先頭)。位置は、動かすタスク自身を除いた並びの中での位置。 */
export interface MoveTarget {
  columnId: number
  position: number
}

/** ドロップした場所。タスクの上か、列(の空いている部分)の上か。 */
export type DropOver =
  | {
      type: 'task'
      id: number
      /** ドラッグ中のカードの中心が、重なったカードの下半分にあるか(別の列へのドロップで使う)。 */
      below: boolean
    }
  | { type: 'column'; id: number }

/** dnd-kit に渡す、ドラッグできるもの・置けるものの ID。タスクと列で、番号が重ならないよう、接頭辞を付ける。 */
export const taskDragId = (taskId: number): string => `task-${taskId}`
export const columnDragId = (columnId: number): string => `column-${columnId}`

/** dnd-kit の ID(`task-12`、`column-3`)から、種類と番号を取り出す。形が違えば、null。 */
export function parseDragId(id: string | number): { type: 'task' | 'column'; id: number } | null {
  const match = /^(task|column)-(\d+)$/.exec(String(id))
  return match ? { type: match[1] as 'task' | 'column', id: Number(match[2]) } : null
}

/** 列の中のタスクを、並び順(position)で返す。 */
function tasksOf(tasks: Task[], columnId: number): Task[] {
  return tasks.filter((t) => t.columnId === columnId).sort((a, b) => a.position - b.position)
}

/**
 * ドロップした場所から、移動先(列と位置)を求める。移動しないとき(同じ場所)は、null。
 *
 * - 列の空いている部分にドロップ: その列の末尾。
 * - 別の列のカードの上にドロップ: そのカードの前(カードの下半分なら、後ろ)。
 * - 同じ列のカードの上にドロップ: 動かしたカードが、そのカードの場所に入る
 *   (下へ動かすなら後ろ、上へ動かすなら前。一般的な並び替えと同じ)。
 *
 * - 優先度順・期限順の列(sortedColumnIds)へのドロップ: 同じ列の中なら、何もしない。別の列からなら、末尾。
 *
 * 位置は、「動かすタスク自身を除いた並びの中での位置」(バックエンドの `position` と同じ決まり)。
 */
export function resolveDrop(
  tasks: Task[],
  activeId: number,
  over: DropOver,
  sortedColumnIds: ReadonlySet<number> = new Set(),
): MoveTarget | null {
  const active = tasks.find((t) => t.id === activeId)
  if (!active) return null

  // 並び順が「優先度順」「期限順」の列(sortedColumnIds)は、表示の順が、並び順で決まる(F-42)。
  // その列の中での並び替えは、無視する。ほかの列から、ドロップしたときは、手動の並びの末尾に入る。
  const overTaskForColumn = over.type === 'task' ? tasks.find((t) => t.id === over.id) : undefined
  const targetColumnId = over.type === 'column' ? over.id : overTaskForColumn?.columnId
  if (targetColumnId !== undefined && sortedColumnIds.has(targetColumnId)) {
    if (targetColumnId === active.columnId) return null
    return {
      columnId: targetColumnId,
      position: tasksOf(tasks, targetColumnId).filter((t) => t.id !== activeId).length,
    }
  }

  let target: MoveTarget
  if (over.type === 'column') {
    // 列の末尾(自分を除いた件数が、末尾の位置)
    target = {
      columnId: over.id,
      position: tasksOf(tasks, over.id).filter((t) => t.id !== activeId).length,
    }
  } else {
    if (over.id === activeId) return null
    const overTask = tasks.find((t) => t.id === over.id)
    if (!overTask) return null
    const withoutActive = tasksOf(tasks, overTask.columnId).filter((t) => t.id !== activeId)
    const overIndex = withoutActive.findIndex((t) => t.id === overTask.id)
    if (overTask.columnId === active.columnId) {
      // 同じ列: 下へ動かすなら、重なったカードの後ろ。上へ動かすなら、前
      const all = tasksOf(tasks, active.columnId)
      const activeIndex = all.findIndex((t) => t.id === activeId)
      const overIndexInAll = all.findIndex((t) => t.id === overTask.id)
      target = {
        columnId: overTask.columnId,
        position: activeIndex < overIndexInAll ? overIndex + 1 : overIndex,
      }
    } else {
      // 別の列: 重なったカードの前。下半分なら、後ろ
      target = { columnId: overTask.columnId, position: overIndex + (over.below ? 1 : 0) }
    }
  }

  // 今と同じ場所なら、何もしない(API を呼ばない)
  const currentIndex = tasksOf(tasks, active.columnId).findIndex((t) => t.id === activeId)
  if (target.columnId === active.columnId && target.position === currentIndex) return null
  return target
}

/**
 * ドラッグ中に出す、「ここに入ります」の横線の位置。
 * - before / after: そのカード(beforeId / afterId)の、上 / 下の縁に、線を引く。
 * - end: 空の列(線を引くカードがない)。列の中に、線を出す。
 */
export type InsertionMarker =
  | { type: 'before'; columnId: number; taskId: number }
  | { type: 'after'; columnId: number; taskId: number }
  | { type: 'end'; columnId: number }

/**
 * ドラッグ中の、横線の位置を求める。ドロップしたときに、カードが入る場所(resolveDrop の結果)と、必ず同じになる。
 *
 * - 入る位置が k なら、「動かすカード自身を除いた並び」の k 番目のカードの上に、線を引く。
 *   k が末尾なら、最後のカードの下に引く。除いた並びが空の列は、`end`(列の中に出す)。
 * - 今と同じ場所に置くとき(resolveDrop が null)は、線を出さない(null)。
 * - 優先度順・期限順の列は、位置が、並び順で決まるので、線を出さない(null。F-42)。
 */
export function insertionMarker(
  tasks: Task[],
  activeId: number,
  over: DropOver,
  sortedColumnIds: ReadonlySet<number> = new Set(),
): InsertionMarker | null {
  const target = resolveDrop(tasks, activeId, over, sortedColumnIds)
  if (!target || sortedColumnIds.has(target.columnId)) return null

  const others = tasksOf(tasks, target.columnId).filter((t) => t.id !== activeId)
  if (others.length === 0) return { type: 'end', columnId: target.columnId }
  if (target.position < others.length) {
    return { type: 'before', columnId: target.columnId, taskId: others[target.position].id }
  }
  return { type: 'after', columnId: target.columnId, taskId: others[others.length - 1].id }
}

/**
 * 移動を、画面の一覧に反映する(API の結果を待たずに、すぐ表示するため)。
 * バックエンドと同じように、移動元・移動先の列の position を、0 から振り直す。
 * 返す配列は、列の並び順 → 列の中の並び順。
 */
export function applyMove(
  columns: Column[],
  tasks: Task[],
  activeId: number,
  target: MoveTarget,
): Task[] {
  const active = tasks.find((t) => t.id === activeId)
  const targetColumn = columns.find((c) => c.id === target.columnId)
  if (!active || !targetColumn) return tasks

  const lists = new Map<number, Task[]>()
  for (const column of columns) {
    lists.set(
      column.id,
      tasksOf(tasks, column.id).filter((t) => t.id !== activeId),
    )
  }
  const moved: Task = { ...active, columnId: targetColumn.id, columnTitle: targetColumn.title }
  const targetList = lists.get(targetColumn.id)!
  targetList.splice(Math.max(0, Math.min(target.position, targetList.length)), 0, moved)

  return columns.flatMap((column) =>
    lists.get(column.id)!.map((task, index) => ({ ...task, position: index })),
  )
}
