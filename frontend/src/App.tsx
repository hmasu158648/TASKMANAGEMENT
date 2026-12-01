import { useEffect, useState } from 'react'
import { ApiError, fetchColumns, fetchTasks, moveTask, updateColumnSortMode } from './api'
import { Board } from './components/Board'
import { Header } from './components/Header'
import { TaskFormDialog } from './components/TaskFormDialog'
import { applyMove, type MoveTarget } from './dnd'
import type { Column, PriorityFilter, SortMode, Task } from './types'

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
  // 列を取得し直すための番号(並び順の選択の保存に失敗したとき、元の選択に戻すため)
  const [columnsKey, setColumnsKey] = useState(0)

  /**
   * 列の並び順のボタン(手動・優先度順・期限順)が押されたとき(F-42)。
   * まず、画面の選択を、すぐ切り替える(表示だけの並び替え。カードの手動の順番は、変わらない)。
   * そのあと、サーバーに、選択を保存する。失敗したら、列を取得し直して、元の選択に戻し、エラーを表示する。
   */
  function handleChangeSort(columnId: number, sortMode: SortMode) {
    setColumns((current) => current.map((c) => (c.id === columnId ? { ...c, sortMode } : c)))
    updateColumnSortMode(columnId, sortMode)
      .then(() => setError(null))
      .catch((e: unknown) => {
        setError(
          e instanceof ApiError && e.kind === 'network'
            ? 'サーバーに接続できません'
            : '保存できませんでした',
        )
        setColumnsKey((key) => key + 1)
      })
  }

  /**
   * カードを、ドラッグ&ドロップで動かしたとき(F-20, F-21, F-30)。
   * まず、画面の一覧を、すぐ入れ替える(サーバーの返事を待たずに、動いて見えるように)。
   * そのあと、サーバーに保存し、成功したら、最新の一覧を取得し直す。
   * 失敗したら、取得し直して、元の並びに戻し、エラーを表示する。
   */
  function handleMove(taskId: number, target: MoveTarget) {
    setTasks((current) => applyMove(columns, current, taskId, target))
    moveTask(taskId, target)
      .then(() => setError(null))
      .catch((e: unknown) => {
        setError(
          e instanceof ApiError && e.kind === 'network'
            ? 'サーバーに接続できません'
            : '保存できませんでした',
        )
      })
      .finally(reload)
  }

  // 入力が止まってから、検索語を確定する(1 文字ごとに API を呼ばないため)
  useEffect(() => {
    const timer = setTimeout(() => setSearchWord(query), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])

  // 列は、最初に取得する。並び順の選択の保存に失敗したときだけ、取得し直す(columnsKey が変わる)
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
  }, [columnsKey])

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
      {filtering && (
        <p className="mx-4 mt-2.5 text-xs text-gray-600">
          検索・絞り込み中は、カードを並べ替えできません(一部のカードしか見えないため)。
        </p>
      )}
      <main className="flex-1 overflow-x-auto p-4">
        <Board
          columns={columns}
          tasks={tasks}
          filtering={filtering}
          onCreated={reload}
          onOpenTask={setEditingTask}
          onMove={handleMove}
          onChangeSort={handleChangeSort}
        />
      </main>
      {/* カードをクリックすると、詳細ダイアログ(編集)を開く。保存すると、一覧を取得し直す */}
      {editingTask !== null && (
        <TaskFormDialog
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
