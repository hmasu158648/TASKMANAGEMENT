import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type Announcements,
  type Active,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Over,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useState } from 'react'
import { columnAccent, doneColumnId } from '../columns'
import {
  insertionMarker,
  parseDragId,
  resolveDrop,
  type DropOver,
  type InsertionMarker,
  type MoveTarget,
} from '../dnd'
import type { Column as ColumnData, SortMode, Task } from '../types'
import { Card } from './Card'
import { Column } from './Column'

interface Props {
  columns: ColumnData[]
  tasks: Task[]
  filtering: boolean
  today?: string
  /** カードを登録できたとき(一覧を取得し直すため)。 */
  onCreated: () => void
  /** カードがクリックされたとき(詳細ダイアログを開くため)。 */
  onOpenTask?: (task: Task) => void
  /** カードの削除ボタン(×)が押されたとき(確認ダイアログを開くため)。 */
  onDeleteTask?: (task: Task) => void
  /** カードを、ドラッグ&ドロップで動かしたとき。タスクの ID と、移動先(列と位置)。 */
  onMove?: (taskId: number, target: MoveTarget) => void
  /** 列の並び順のボタンが押されたとき(選択を保存するため)。 */
  onChangeSort?: (columnId: number, mode: SortMode) => void
}

/**
 * ドロップ先の探し方。ポインター(マウスの矢印)が重なっているカードを、優先する。
 * カードがなければ、重なっている列(空の列や、列の空いている部分)。どれも重ならなければ、いちばん近いもの。
 */
const collisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args)
  const taskHits = pointerHits.filter((hit) => parseDragId(hit.id)?.type === 'task')
  if (taskHits.length > 0) return taskHits
  if (pointerHits.length > 0) return pointerHits
  return closestCorners(args)
}

/** 画面の読み上げ(スクリーンリーダー)用の案内。dnd-kit の標準は英語なので、日本語にする。 */
function makeAnnouncements(tasks: Task[], columns: ColumnData[]): Announcements {
  const taskTitle = (id: string | number) => {
    const parsed = parseDragId(id)
    return tasks.find((t) => parsed?.type === 'task' && t.id === parsed.id)?.title ?? 'カード'
  }
  const placeName = (id: string | number) => {
    const parsed = parseDragId(id)
    if (parsed?.type === 'column') return columns.find((c) => c.id === parsed.id)?.title ?? '列'
    return tasks.find((t) => t.id === parsed?.id)?.columnTitle ?? '列'
  }
  return {
    onDragStart: ({ active }) => `「${taskTitle(active.id)}」をつかみました`,
    onDragOver: ({ active, over }) =>
      over ? `「${taskTitle(active.id)}」は、「${placeName(over.id)}」の上にあります` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `「${taskTitle(active.id)}」を、「${placeName(over.id)}」に置きました`
        : `「${taskTitle(active.id)}」を、元の場所に戻しました`,
    onDragCancel: ({ active }) => `「${taskTitle(active.id)}」の移動を、取り消しました`,
  }
}

/**
 * ボード。列を左から右に並べ、タスクを、それぞれの列(columnId)に振り分ける。
 * カードは、ドラッグ&ドロップで、別の列へ移したり、同じ列の中で並べ替えたりできる(F-20, F-21)。
 * 検索・絞り込み中(filtering)は、一覧の一部しか見えず、位置を決められないため、ドラッグできない。
 */
export function Board({
  columns,
  tasks,
  filtering,
  today,
  onCreated,
  onOpenTask,
  onDeleteTask,
  onMove,
  onChangeSort,
}: Props) {
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [overColumnId, setOverColumnId] = useState<number | null>(null)
  // ドラッグ中の、「ここに入ります」の横線の位置(入る場所がない・線を出さないときは、null)
  const [marker, setMarker] = useState<InsertionMarker | null>(null)
  // 優先度順・期限順の列は、列の中での並び替えを無視し、ドロップしたカードは、手動の並びの末尾に入る(F-42)
  const sortedColumnIds = new Set(columns.filter((c) => c.sortMode !== 'MANUAL').map((c) => c.id))

  const sensors = useSensors(
    // マウス: 5px 動かしたときに、ドラッグが始まる(クリックと区別するため)
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // キーボード: Space でつかむ(Enter は、カードを開く操作に使うので、つかむ操作には使わない)
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  /** ドロップした場所(dnd-kit の over)を、resolveDrop に渡す形にする。 */
  function toDropOver(active: Active, over: Over | null): DropOver | null {
    if (!over) return null
    const parsed = parseDragId(over.id)
    if (!parsed) return null
    if (parsed.type === 'column') return { type: 'column', id: parsed.id }
    // カードの上: ドラッグ中のカードの中心が、重なったカードの下半分にあるか(別の列へのドロップで使う)
    const dragged = active.rect.current.translated
    const below = dragged
      ? dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2
      : false
    return { type: 'task', id: parsed.id, below }
  }

  function handleDragStart(event: DragStartEvent) {
    const parsed = parseDragId(event.active.id)
    setActiveTask(tasks.find((t) => parsed?.type === 'task' && t.id === parsed.id) ?? null)
  }

  function handleDragOver(event: DragOverEvent) {
    const parsed = event.over ? parseDragId(event.over.id) : null
    if (!parsed) return setOverColumnId(null)
    setOverColumnId(
      parsed.type === 'column'
        ? parsed.id
        : (tasks.find((t) => t.id === parsed.id)?.columnId ?? null),
    )
  }

  /**
   * ドラッグ中、動くたびに、横線の位置を更新する。位置は、ドロップしたときの結果(resolveDrop)と、同じ計算で求める。
   * (onDragOver は、重なるカードが変わったときしか呼ばれず、カードの上半分・下半分の切り替わりを、拾えないため)
   */
  function handleDragMove(event: DragMoveEvent) {
    const dropOver = toDropOver(event.active, event.over)
    const active = parseDragId(event.active.id)
    setMarker(
      dropOver && active?.type === 'task'
        ? insertionMarker(tasks, active.id, dropOver, sortedColumnIds)
        : null,
    )
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null)
    setOverColumnId(null)
    setMarker(null)
    const dropOver = toDropOver(event.active, event.over)
    const active = parseDragId(event.active.id)
    if (!dropOver || active?.type !== 'task') return
    const target = resolveDrop(tasks, active.id, dropOver, sortedColumnIds)
    if (target) onMove?.(active.id, target)
  }

  function handleDragCancel() {
    setActiveTask(null)
    setOverColumnId(null)
    setMarker(null)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      accessibility={{
        announcements: makeAnnouncements(tasks, columns),
        screenReaderInstructions: {
          draggable:
            'Space キーでカードをつかみ、矢印キーで動かし、Space キーまたは Enter キーで置きます。Esc キーで取り消します。',
        },
      }}
    >
      <div className="flex items-start gap-3">
        {columns.map((column) => (
          <Column
            key={column.id}
            column={column}
            accent={columnAccent(columns, column.id)}
            tasks={tasks.filter((task) => task.columnId === column.id)}
            filtering={filtering}
            today={today}
            onCreated={onCreated}
            onOpenTask={onOpenTask}
            onDeleteTask={onDeleteTask}
            onChangeSort={onChangeSort}
            dragDisabled={filtering}
            highlighted={activeTask !== null && overColumnId === column.id}
            marker={marker !== null && marker.columnId === column.id ? marker : null}
          />
        ))}
      </div>
      {/* ドラッグ中に、指に付いてくるカード */}
      <DragOverlay>
        {activeTask ? (
          <ul className="m-0 w-[17rem] list-none p-0">
            <Card
              task={activeTask}
              today={today}
              done={activeTask.columnId === doneColumnId(columns)}
              handleProps={{ tabIndex: -1 }}
            />
          </ul>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
