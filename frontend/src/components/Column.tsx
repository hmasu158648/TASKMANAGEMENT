import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useState } from 'react'
import { columnDragId, taskDragId } from '../dnd'
import type { Column as ColumnData, Task } from '../types'
import { SortableCard } from './SortableCard'
import { TaskFormDialog } from './TaskFormDialog'

interface Props {
  column: ColumnData
  /** この列のカード(API が返した並び順のまま)。 */
  tasks: Task[]
  /** 検索・絞り込み中か(カードがないときの文言を変えるため)。 */
  filtering: boolean
  today?: string
  /** カードを登録できたとき(ボードの一覧を取得し直すため)。 */
  onCreated: () => void
  /** カードがクリックされたとき(詳細ダイアログを開くため)。 */
  onOpenTask?: (task: Task) => void
  /** true のとき、カードをドラッグできない(検索・絞り込み中)。 */
  dragDisabled?: boolean
  /** ドラッグ中のカードが、この列の上にあるとき、列を強調する。 */
  highlighted?: boolean
}

/**
 * 列 1 つ。列名・カード数・カードの一覧と、「＋タスク追加」を表示する。
 * カードのドロップ先でもある(空の列や、列の空いている部分にも、ドロップできる)。
 */
export function Column({
  column,
  tasks,
  filtering,
  today,
  onCreated,
  onOpenTask,
  dragDisabled = false,
  highlighted = false,
}: Props) {
  const [adding, setAdding] = useState(false)
  const { setNodeRef } = useDroppable({
    id: columnDragId(column.id),
    data: { type: 'column', columnId: column.id },
    disabled: dragDisabled,
  })

  return (
    <section
      ref={setNodeRef}
      aria-label={column.title}
      className={`w-72 shrink-0 rounded-md p-2 ${highlighted ? 'bg-slate-300 ring-2 ring-[#2f4a7a]' : 'bg-slate-200'}`}
    >
      <header className="mb-2 flex items-center gap-2">
        <h2 className="m-0 text-[15px] font-bold">{column.title}</h2>
        {/* タスク数。丸いバッジにして、列名の右隣に置く */}
        <span
          className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-500 px-1.5 text-xs font-bold text-white"
          aria-label="カード数"
        >
          {tasks.length}
        </span>
      </header>
      {tasks.length === 0 ? (
        <p className="m-0 py-3 text-center text-xs text-gray-500">
          {filtering ? '該当するカードはありません' : 'カードがありません'}
        </p>
      ) : (
        <SortableContext
          items={tasks.map((task) => taskDragId(task.id))}
          strategy={verticalListSortingStrategy}
        >
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {tasks.map((task) => (
              <SortableCard
                key={task.id}
                task={task}
                today={today}
                onOpen={onOpenTask}
                disabled={dragDisabled}
              />
            ))}
          </ul>
        </SortableContext>
      )}
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="mt-2 w-full rounded px-2 py-1.5 text-left text-gray-700 hover:bg-slate-300"
      >
        ＋タスク追加
      </button>
      {adding && (
        <TaskFormDialog
          mode="create"
          columnId={column.id}
          columnTitle={column.title}
          onClose={() => setAdding(false)}
          onSaved={onCreated}
        />
      )}
    </section>
  )
}
