import type { CSSProperties, HTMLAttributes, Ref } from 'react'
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
  /** カードを開く(クリックされた)とき。詳細ダイアログを開くために使う。 */
  onOpen?: (task: Task) => void
  /** ドラッグ&ドロップ用(SortableCard が渡す)。カードの外側の要素への参照と、動きの見た目。 */
  innerRef?: Ref<HTMLLIElement>
  style?: CSSProperties
  /** ドラッグ中の元の場所のカードを、薄く表示する。 */
  dragging?: boolean
  /** ドラッグ&ドロップ用(SortableCard が渡す)。つかむ操作のための属性とイベント。ボタンに付ける。 */
  handleProps?: HTMLAttributes<HTMLButtonElement>
}

/**
 * カード 1 枚。タイトル・優先度・期限を表示する。期限切れの期限は、赤で強調する(F-05)。
 * クリック(キーボードの Enter・Space も)で、詳細ダイアログを開く(F-02)。
 * 全体を button にしているので、キーボードでも、操作できる。
 */
export function Card({
  task,
  today = todayString(),
  onOpen,
  innerRef,
  style,
  dragging = false,
  handleProps,
}: Props) {
  const overdue = isOverdue(task.dueDate, today)
  return (
    <li
      ref={innerRef}
      style={style}
      className={`rounded-md bg-white shadow-sm ${dragging ? 'opacity-40' : ''}`}
    >
      <button
        type="button"
        onClick={() => onOpen?.(task)}
        className="block w-full cursor-pointer rounded-md p-2.5 text-left hover:bg-gray-50"
        {...handleProps}
      >
        <span className="block break-words font-medium">{task.title}</span>
        <span className="mt-1.5 flex items-center gap-2 text-xs">
          <span className={`rounded px-1.5 py-0.5 font-bold ${BADGE_STYLE[task.priority]}`}>
            優先度 {PRIORITY_LABEL[task.priority]}
          </span>
          {task.dueDate !== null && (
            <span className={overdue ? 'font-bold text-red-700' : 'text-gray-600'}>
              期限 {task.dueDate}
              {overdue && '(期限切れ)'}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}
