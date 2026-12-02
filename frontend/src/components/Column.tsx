import { useDroppable } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import { useState } from 'react'
import type { ColumnAccent } from '../columns'
import { columnDragId, taskDragId, type InsertionMarker } from '../dnd'
import { sortTasks } from '../sort'
import type { Column as ColumnData, SortMode, Task } from '../types'
import { SortableCard } from './SortableCard'
import { TaskFormDialog } from './TaskFormDialog'

/** 並び順のボタン。左から、手動・優先度順・期限順(F-42)。title は、マウスを置いたときの説明。 */
const SORT_BUTTONS: { mode: SortMode; label: string; description: string }[] = [
  { mode: 'MANUAL', label: '手動', description: '手動の並び順(ドラッグで決めた順)' },
  { mode: 'PRIORITY', label: '優先度順', description: '優先度が高い順(高→中→低)' },
  { mode: 'DUE_DATE', label: '期限順', description: '期限が近い順(期限なしは最後)' },
]

const ACCENT_STYLE: Record<ColumnAccent, string> = {
  start: 'border-t-slate-500',
  middle: 'border-t-blue-600',
  done: 'border-t-green-600',
}

interface Props {
  /** 見出しの色の線の種類。done の列のカードは、完了として表示する。 */
  accent?: ColumnAccent
  column: ColumnData
  /** この列のカード(API が返した並び順 = 手動の並び順のまま)。表示の順は、並び順の選択に従って、この中で整える。 */
  tasks: Task[]
  /** 検索・絞り込み中か(カードがないときの文言を変えるため)。 */
  filtering: boolean
  today?: string
  /** カードを登録できたとき(ボードの一覧を取得し直すため)。 */
  onCreated: () => void
  /** カードがクリックされたとき(詳細ダイアログを開くため)。 */
  onOpenTask?: (task: Task) => void
  /** カードの削除ボタン(×)が押されたとき(確認ダイアログを開くため)。 */
  onDeleteTask?: (task: Task) => void
  /** 並び順のボタンが押されたとき(選択を保存するため)。 */
  onChangeSort?: (columnId: number, mode: SortMode) => void
  /** true のとき、カードをドラッグできない(検索・絞り込み中)。 */
  dragDisabled?: boolean
  /** ドラッグ中のカードが、この列の上にあるとき、列を強調する。 */
  highlighted?: boolean
  /** ドラッグ中の、「ここに入ります」の横線の位置(この列のもの。なければ、null)。 */
  marker?: InsertionMarker | null
}

/**
 * 列 1 つ。列名・カード数・並び順のボタン・カードの一覧と、「＋タスク追加」を表示する。
 * カードのドロップ先でもある(空の列や、列の空いている部分にも、ドロップできる)。
 *
 * 並び順のボタン(F-42)は、**表示だけ**を並び替える。保存された手動の順番(position)は、変えない。
 * 「優先度順」「期限順」の列では、列の中でのドラッグによる並び替えは、できない(位置は、並び順で決まるため)。
 */
export function Column({
  column,
  accent = 'middle',
  tasks,
  filtering,
  today,
  onCreated,
  onOpenTask,
  onDeleteTask,
  onChangeSort,
  dragDisabled = false,
  highlighted = false,
  marker = null,
}: Props) {
  const [adding, setAdding] = useState(false)
  const { setNodeRef } = useDroppable({
    id: columnDragId(column.id),
    data: { type: 'column', columnId: column.id },
    disabled: dragDisabled,
  })
  const shown = sortTasks(tasks, column.sortMode)
  /** カードの上か下の縁に、横線を引くとき、そのカードの、線の位置。 */
  const markerOf = (task: Task): 'before' | 'after' | null =>
    marker !== null && marker.type !== 'end' && marker.taskId === task.id ? marker.type : null

  return (
    <section
      ref={setNodeRef}
      aria-label={column.title}
      className={`w-80 shrink-0 rounded-md border-t-4 p-2 ${ACCENT_STYLE[accent]} ${highlighted ? 'bg-slate-300 ring-2 ring-[#2f4a7a]' : 'bg-slate-200'}`}
    >
      <header className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="m-0 text-[15px] font-bold">{column.title}</h2>
        {/* タスク数。丸いバッジにして、列名の右隣に置く */}
        <span
          className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-500 px-1.5 text-xs font-bold text-white"
          aria-label="カード数"
        >
          {tasks.length}
        </span>
        {/* 並び順のボタン。選んでいるものを強調する。表示だけを並び替える */}
        <div role="group" aria-label="並び順" className="ml-auto flex gap-1">
          {SORT_BUTTONS.map(({ mode, label, description }) => {
            const selected = column.sortMode === mode
            return (
              <button
                key={mode}
                type="button"
                title={description}
                aria-pressed={selected}
                onClick={() => onChangeSort?.(column.id, mode)}
                className={`rounded px-1.5 py-0.5 text-xs ${
                  selected
                    ? 'bg-[#2f4a7a] font-bold text-white'
                    : 'bg-slate-100 text-gray-600 hover:bg-white'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </header>
      {tasks.length === 0 ? (
        <>
          <p className="m-0 py-3 text-center text-xs text-gray-500">
            {filtering ? '該当するカードはありません' : 'カードがありません'}
          </p>
          {/* 空の列へドラッグ中は、入る場所を、横線で示す */}
          {marker?.type === 'end' && (
            <div
              aria-hidden="true"
              data-testid="insertion-line"
              className="mb-1 h-[3px] rounded-full bg-[#2f4a7a]"
            />
          )}
        </>
      ) : (
        <SortableContext
          items={shown.map((task) => taskDragId(task.id))}
          // ドラッグ中に、カードを、ずらさない。入る場所は、横線(marker)で示す(同じ列へも、別の列へも、同じ見た目)
          strategy={() => null}
        >
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {shown.map((task) => (
              <SortableCard
                key={task.id}
                task={task}
                today={today}
                done={accent === 'done'}
                onOpen={onOpenTask}
                onDelete={onDeleteTask}
                marker={markerOf(task)}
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
