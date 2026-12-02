import type { CSSProperties, HTMLAttributes, Ref } from 'react'
import { dueStatus, formatDue, todayString, type DueStatus } from '../date'
import { PRIORITY_LABEL, type Priority, type Task } from '../types'

const BADGE_STYLE: Record<Priority, string> = {
  HIGH: 'bg-purple-100 text-purple-900',
  MEDIUM: 'bg-blue-100 text-blue-900',
  LOW: 'bg-slate-100 text-slate-700',
}

/** カード左端の、優先度の色の帯。赤と橙は、期限の警告だけに使う。 */
const BAR_STYLE: Record<Priority, string> = {
  HIGH: 'border-l-purple-700',
  MEDIUM: 'border-l-blue-500',
  LOW: 'border-l-slate-400',
}

const DUE_STYLE: Record<DueStatus, string> = {
  overdue: 'font-bold text-red-700',
  soon: 'rounded bg-orange-100 px-1 font-bold text-orange-900',
  later: 'text-gray-600',
  none: '',
}

interface Props {
  task: Task
  /** 今日の日付(2026-11-28 の形式)。テストで、日付を固定するために指定できる。 */
  today?: string
  /** 完了の列のカードか。薄く表示し、期限の警告を出さない。 */
  done?: boolean
  /** カードを開く(クリックされた)とき。詳細ダイアログを開くために使う。 */
  onOpen?: (task: Task) => void
  /** ドラッグ中の、「ここに入ります」の横線。before: このカードの上の縁、after: 下の縁に、線を引く。 */
  marker?: 'before' | 'after' | null
  /** 削除ボタン(×)が押されたとき。確認ダイアログを開くために使う。指定しないと、ボタンを表示しない。 */
  onDelete?: (task: Task) => void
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
 * 右上の「×」で、削除する(F-03)。押すと、確認ダイアログが開く。「×」は、カードを開く・つかむ操作とは、別のボタン。
 */
export function Card({
  task,
  today = todayString(),
  done = false,
  onOpen,
  onDelete,
  marker = null,
  innerRef,
  style,
  dragging = false,
  handleProps,
}: Props) {
  return (
    <li
      ref={innerRef}
      style={style}
      className={`group relative rounded-md border-l-4 shadow transition-shadow hover:shadow-md ${BAR_STYLE[task.priority]} ${done ? 'bg-slate-50 text-gray-600' : 'bg-white'} ${dragging ? 'opacity-40' : ''}`}
    >
      <button
        type="button"
        onClick={() => onOpen?.(task)}
        className={`block w-full cursor-pointer rounded-md p-3 text-left ${onDelete ? 'pr-8' : ''}`}
        {...handleProps}
      >
        <span className="block break-words font-medium">{task.title}</span>
        <span className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded px-1.5 py-0.5 font-bold ${BADGE_STYLE[task.priority]}`}>
            優先度 {PRIORITY_LABEL[task.priority]}
          </span>
          {task.dueDate !== null && (
            <span className={DUE_STYLE[dueStatus(task.dueDate, today, done)]}>
              期限 {formatDue(task.dueDate, today, done)}
            </span>
          )}
          {task.description !== null && task.description !== '' && (
            <span className="text-gray-600">≡ 説明あり</span>
          )}
        </span>
      </button>
      {/* 入る場所の横線。カードとカードの間(すき間 8px)の、まん中に、重ねて描く(レイアウトは、動かさない) */}
      {marker !== null && (
        <span
          aria-hidden="true"
          data-testid="insertion-line"
          className={`pointer-events-none absolute inset-x-0 h-[3px] rounded-full bg-[#2f4a7a] ${
            marker === 'before' ? '-top-[5.5px]' : '-bottom-[5.5px]'
          }`}
        />
      )}
      {onDelete && (
        <button
          type="button"
          aria-label="タスクを削除"
          title="削除"
          onClick={() => onDelete(task)}
          className="absolute right-1.5 top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded text-base leading-none text-gray-400 hover:bg-red-50 hover:text-red-700"
        >
          ×
        </button>
      )}
    </li>
  )
}
