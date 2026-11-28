import type { PriorityFilter } from '../types'

interface Props {
  query: string
  priority: PriorityFilter
  onQueryChange: (value: string) => void
  onPriorityChange: (value: PriorityFilter) => void
}

/** ヘッダー。タイトル検索(F-40)と、優先度の絞り込み(F-41)。 */
export function Header({ query, priority, onQueryChange, onPriorityChange }: Props) {
  return (
    <header className="flex items-center gap-3 bg-[#2f4a7a] px-4 py-2.5 text-white">
      <h1 className="m-0 mr-auto text-lg font-bold">タスク管理</h1>
      <input
        type="text"
        aria-label="タイトルで検索"
        placeholder="タイトルで検索"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        className="w-60 rounded bg-white px-2.5 py-1.5 text-gray-900"
      />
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
