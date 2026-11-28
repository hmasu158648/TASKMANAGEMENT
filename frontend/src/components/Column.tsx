import type { Column as ColumnData, Task } from '../types'
import { Card } from './Card'

interface Props {
  column: ColumnData
  /** この列のカード(API が返した並び順のまま)。 */
  tasks: Task[]
  /** 検索・絞り込み中か(カードがないときの文言を変えるため)。 */
  filtering: boolean
  today?: string
}

/** 列 1 つ。列名・カード数・カードの一覧を表示する。 */
export function Column({ column, tasks, filtering, today }: Props) {
  return (
    <section aria-label={column.title} className="w-72 shrink-0 rounded-md bg-slate-200 p-2">
      <header className="mb-2 flex items-center gap-1">
        <h2 className="m-0 flex-1 text-[15px] font-bold">{column.title}</h2>
        <span className="text-xs text-gray-600" aria-label="カード数">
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
            <Card key={task.id} task={task} today={today} />
          ))}
        </ul>
      )}
    </section>
  )
}
