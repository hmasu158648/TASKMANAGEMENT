import { useEffect, useState } from 'react'
import { ApiError, fetchColumns, fetchTasks } from './api'
import { Board } from './components/Board'
import { CardFormDialog } from './components/CardFormDialog'
import { Header } from './components/Header'
import type { Column, PriorityFilter, Task } from './types'

/** 入力が止まってから、この時間(ミリ秒)がたつと、検索を始める。 */
const SEARCH_DELAY_MS = 300

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.kind === 'network') {
    return 'サーバーに接続できません'
  }
  return 'データを取得できませんでした'
}

export default function App() {
  const [query, setQuery] = useState('')
  const [searchWord, setSearchWord] = useState('')
  const [priority, setPriority] = useState<PriorityFilter>('ALL')
  const [columns, setColumns] = useState<Column[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState<string | null>(null)
  // カードを登録するたびに、1 ずつ増やす。変わると、タスクを取得し直す(最新の内容を表示するため)
  const [reloadKey, setReloadKey] = useState(0)
  // 詳細ダイアログで編集中のタスク。null なら、ダイアログは、閉じている
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const reload = () => setReloadKey((key) => key + 1)

  // 入力が止まってから、検索語を確定する(1 文字ごとに API を呼ばないため)
  useEffect(() => {
    const timer = setTimeout(() => setSearchWord(query), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])

  // 列は、最初に 1 回だけ取得する
  useEffect(() => {
    let cancelled = false
    fetchColumns()
      .then((result) => {
        if (!cancelled) setColumns(result)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 検索語・優先度が変わるたび、または、カードを登録したあとに、タスクを取得し直す(古い結果は、捨てる)
  useEffect(() => {
    let cancelled = false
    fetchTasks({ q: searchWord, priority })
      .then((result) => {
        if (cancelled) return
        setTasks(result)
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [searchWord, priority, reloadKey])

  const filtering = searchWord.trim() !== '' || priority !== 'ALL'

  return (
    <div className="flex min-h-screen flex-col bg-[#eef1f5] text-sm text-gray-900">
      <Header
        query={query}
        priority={priority}
        onQueryChange={setQuery}
        onPriorityChange={setPriority}
      />
      {error !== null && (
        <p
          role="alert"
          className="mx-4 mt-2.5 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
        >
          {error}
        </p>
      )}
      <main className="flex-1 overflow-x-auto p-4">
        <Board
          columns={columns}
          tasks={tasks}
          filtering={filtering}
          onCreated={reload}
          onOpenTask={setEditingTask}
        />
      </main>
      {/* カードをクリックすると、詳細ダイアログ(編集)を開く。保存すると、一覧を取得し直す */}
      {editingTask !== null && (
        <CardFormDialog
          mode="edit"
          task={editingTask}
          columns={columns}
          onClose={() => setEditingTask(null)}
          onSaved={reload}
        />
      )}
    </div>
  )
}
