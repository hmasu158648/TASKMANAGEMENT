import { SOON_DAYS } from '../date'
import type { DueFilter, PriorityFilter } from '../types'

interface Props {
  query: string
  priority: PriorityFilter
  onQueryChange: (value: string) => void
  onPriorityChange: (value: PriorityFilter) => void
  /** 期限切れ・期限が近いタスクの件数(完了の列は除く。F-07)。 */
  dueCounts: Record<DueFilter, number>
  dueFilter: DueFilter | null
  onDueFilterChange: (value: DueFilter | null) => void
}

const DUE_BUTTONS: { value: DueFilter; label: string; style: string }[] = [
  { value: 'overdue', label: '期限切れ', style: 'bg-red-100 text-red-800' },
  { value: 'soon', label: `${SOON_DAYS}日以内`, style: 'bg-orange-100 text-orange-900' },
]

/** ヘッダー。期限の件数と絞り込み(F-07)、タイトル検索(F-40)、優先度の絞り込み(F-41)。 */
export function Header({
  query,
  priority,
  onQueryChange,
  onPriorityChange,
  dueCounts,
  dueFilter,
  onDueFilterChange,
}: Props) {
  return (
    <header className="flex flex-wrap items-center gap-3 bg-[#2f4a7a] px-4 py-2.5 text-white">
      <h1 className="m-0 mr-auto text-lg font-bold">タスク管理</h1>
      {DUE_BUTTONS.map(({ value, label, style }) => (
        <button
          key={value}
          type="button"
          aria-pressed={dueFilter === value}
          title={dueFilter === value ? '絞り込みを解除' : `${label}のタスクだけを表示`}
          onClick={() => onDueFilterChange(dueFilter === value ? null : value)}
          className={`cursor-pointer rounded px-2.5 py-1.5 font-bold ${style} ${dueFilter === value ? 'ring-4 ring-yellow-300' : ''}`}
        >
          {label} {dueCounts[value]}件
        </button>
      ))}
      <div className="relative">
        <input
          type="text"
          aria-label="タイトルで検索"
          placeholder="タイトルで検索"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className="w-60 rounded bg-white py-1.5 pl-2.5 pr-8 text-gray-900"
        />
        {query !== '' && (
          <button
            type="button"
            aria-label="検索をクリア"
            onClick={() => onQueryChange('')}
            className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 cursor-pointer rounded text-gray-500 hover:bg-gray-100"
          >
            ×
          </button>
        )}
      </div>
      <select
        aria-label="優先度"
        value={priority}
        onChange={(e) => onPriorityChange(e.target.value as PriorityFilter)}
        className="rounded bg-white px-2.5 py-1.5 text-gray-900"
      >
        <option value="ALL">優先度: すべて</option>
        <option value="HIGH">優先度: 高</option>
        <option value="MEDIUM">優先度: 中</option>
        <option value="LOW">優先度: 低</option>
      </select>
    </header>
  )
}
