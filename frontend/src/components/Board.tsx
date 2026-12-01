import type { Column as ColumnData, Task } from '../types'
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
}

/** ボード。列を左から右に並べ、タスクを、それぞれの列(columnId)に振り分ける。 */
export function Board({ columns, tasks, filtering, today, onCreated, onOpenTask }: Props) {
  return (
    <div className="flex items-start gap-3">
      {columns.map((column) => (
        <Column
          key={column.id}
          column={column}
          tasks={tasks.filter((task) => task.columnId === column.id)}
          filtering={filtering}
          today={today}
          onCreated={onCreated}
          onOpenTask={onOpenTask}
        />
      ))}
    </div>
  )
}
