import { useState } from 'react'
import type { Column as ColumnData, Task } from '../types'
import { Card } from './Card'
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
}

/** 列 1 つ。列名・カード数・カードの一覧と、「＋タスク追加」を表示する。 */
export function Column({ column, tasks, filtering, today, onCreated, onOpenTask }: Props) {
  const [adding, setAdding] = useState(false)

  return (
    <section aria-label={column.title} className="w-72 shrink-0 rounded-md bg-slate-200 p-2">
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
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {tasks.map((task) => (
            <Card key={task.id} task={task} today={today} onOpen={onOpenTask} />
          ))}
        </ul>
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
