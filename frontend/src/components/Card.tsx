import { isOverdue, todayString } from '../date'
import { PRIORITY_LABEL, type Priority, type Task } from '../types'

const BADGE_STYLE: Record<Priority, string> = {
  HIGH: 'bg-red-100 text-red-800',
  MEDIUM: 'bg-amber-100 text-amber-800',
  LOW: 'bg-green-100 text-green-800',
}

interface Props {
  task: Task
  /** 今日の日付(2026-11-28 の形式)。テストで、日付を固定するために指定できる。 */
  today?: string
}

/** カード 1 枚。タイトル・優先度・期限を表示する。期限切れの期限は、赤で強調する(F-05)。 */
export function Card({ task, today = todayString() }: Props) {
  const overdue = isOverdue(task.dueDate, today)
  return (
    <li className="rounded-md bg-white p-2.5 shadow-sm">
      <p className="m-0 break-words font-medium">{task.title}</p>
      <div className="mt-1.5 flex items-center gap-2 text-xs">
        <span className={`rounded px-1.5 py-0.5 font-bold ${BADGE_STYLE[task.priority]}`}>
          優先度 {PRIORITY_LABEL[task.priority]}
        </span>
        {task.dueDate !== null && (
          <span className={overdue ? 'font-bold text-red-700' : 'text-gray-600'}>
            期限 {task.dueDate}
            {overdue && '(期限切れ)'}
          </span>
        )}
      </div>
    </li>
  )
}
