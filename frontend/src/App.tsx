import { useEffect, useState } from 'react'
import {
  ApiError,
  deleteTask,
  fetchColumns,
  fetchTasks,
  moveTask,
  updateColumnSortMode,
} from './api'
import { doneColumnId } from './columns'
import { Board } from './components/Board'
import { ConfirmDeleteDialog } from './components/ConfirmDeleteDialog'
import { Header } from './components/Header'
import { TaskFormDialog } from './components/TaskFormDialog'
import { dueStatus, todayString } from './date'
import { applyMove, type MoveTarget } from './dnd'
import type { Column, DueFilter, PriorityFilter, SortMode, Task } from './types'

/** 入力が止まってから、この時間(ミリ秒)がたつと、検索を始める。 */
const SEARCH_DELAY_MS = 300
/** 成功のメッセージを出しておく時間(ミリ秒)。 */
const NOTICE_MS = 3000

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
  // 検索・優先度の絞り込み中の、条件なしの一覧(期限の件数と「全 N 件」のため)
  const [allTasks, setAllTasks] = useState<Task[]>([])
  const [tasksLoaded, setTasksLoaded] = useState(false)
  const [dueFilter, setDueFilter] = useState<DueFilter | null>(null)
  // 追加・保存・削除が成功したときの、短いメッセージ
  const [notice, setNotice] = useState<string | null>(null)
  // 読み込みのエラーと、保存のエラーは、分けて持つ。保存に失敗したあとの取得し直しが成功しても、保存のエラーを消さないため
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  // カードを登録するたびに、1 ずつ増やす。変わると、タスクを取得し直す(最新の内容を表示するため)
  const [reloadKey, setReloadKey] = useState(0)
  // 詳細ダイアログで編集中のタスク。null なら、ダイアログは、閉じている
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const reload = () => setReloadKey((key) => key + 1)
  // 削除の確認ダイアログで、確認中のタスク。null なら、確認ダイアログは、閉じている
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  // 列を取得し直すための番号(並び順の選択の保存に失敗したとき、元の選択に戻すため)
  const [columnsKey, setColumnsKey] = useState(0)

  /** タスクの登録・編集が、保存できたとき。前の保存エラーを消して、一覧を取得し直す。 */
  function handleSaved(message: string) {
    setNotice(message)
    setSaveError(null)
    reload()
  }

  /**
   * 列の並び順のボタン(手動・優先度順・期限順)が押されたとき(F-42)。
   * まず、画面の選択を、すぐ切り替える(表示だけの並び替え。カードの手動の順番は、変わらない)。
   * そのあと、サーバーに、選択を保存する。失敗したら、列を取得し直して、元の選択に戻し、エラーを表示する。
   */
  function handleChangeSort(columnId: number, sortMode: SortMode) {
    setColumns((current) => current.map((c) => (c.id === columnId ? { ...c, sortMode } : c)))
    updateColumnSortMode(columnId, sortMode)
      .then(() => setSaveError(null))
      .catch((e: unknown) => {
        setSaveError(
          e instanceof ApiError && e.kind === 'network'
            ? 'サーバーに接続できません'
            : '保存できませんでした',
        )
        setColumnsKey((key) => key + 1)
      })
  }

  /** 削除ボタン(カードの「×」、詳細ダイアログの「削除」)が押されたとき。確認ダイアログを開く(F-03)。 */
  function handleRequestDelete(task: Task) {
    setDeleteError(null)
    setDeletingTask(task)
  }

  /**
   * 確認ダイアログで、「削除する」が押されたとき(F-03)。サーバーに、削除を頼む(物理削除。元に戻せない)。
   * 成功したら、画面の一覧から外し、ダイアログを閉じ、最新の一覧を取得し直す(同じ列の位置は、サーバーが詰め直す)。
   * すでに削除されていた(404)ときも、一覧を取得し直して、閉じる。ほかの失敗では、確認ダイアログに、エラーを出す。
   */
  function handleConfirmDelete() {
    if (deletingTask === null) return
    const id = deletingTask.id
    setDeleting(true)
    setDeleteError(null)
    deleteTask(id)
      .then(() => {
        setTasks((current) => current.filter((t) => t.id !== id))
        setAllTasks((current) => current.filter((t) => t.id !== id))
        setNotice('タスクを削除しました')
        setSaveError(null)
        closeDeleteDialogs()
        reload()
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.kind === 'notFound') {
          closeDeleteDialogs()
          reload()
          return
        }
        setDeleteError(
          e instanceof ApiError && e.kind === 'network'
            ? 'サーバーに接続できません'
            : '削除できませんでした',
        )
      })
      .finally(() => setDeleting(false))
  }

  /** 確認ダイアログと、(詳細ダイアログから開いていた場合の)詳細ダイアログを、閉じる。 */
  function closeDeleteDialogs() {
    setDeletingTask(null)
    setEditingTask(null)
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
      .then(() => setSaveError(null))
      .catch((e: unknown) => {
        setSaveError(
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

  // 成功のメッセージは、しばらくしたら消す
  useEffect(() => {
    if (notice === null) return
    const timer = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  const serverFiltering = searchWord.trim() !== '' || priority !== 'ALL'

  // 検索・優先度の絞り込み中は、条件なしの一覧も取得する
  useEffect(() => {
    if (!serverFiltering) return
    let cancelled = false
    fetchTasks({ q: '', priority: 'ALL' })
      .then((result) => {
        if (!cancelled) setAllTasks(result)
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [serverFiltering, reloadKey])

  // 列は、最初に取得する。並び順の選択の保存に失敗したときだけ、取得し直す(columnsKey が変わる)
  useEffect(() => {
    let cancelled = false
    fetchColumns()
      .then((result) => {
        if (!cancelled) setColumns(result)
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(errorMessage(e))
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
        if (searchWord.trim() === '' && priority === 'ALL') setAllTasks(result)
        setTasksLoaded(true)
        setLoadError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [searchWord, priority, reloadKey])

  const error = saveError ?? loadError
  const filtering = serverFiltering || dueFilter !== null
  const loading = (!tasksLoaded || columns.length === 0) && error === null
  const today = todayString()
  const doneId = doneColumnId(columns)
  const statusOf = (task: Task) => dueStatus(task.dueDate, today, task.columnId === doneId)
  const everyTask = serverFiltering ? allTasks : tasks
  const dueCounts = {
    overdue: everyTask.filter((t) => statusOf(t) === 'overdue').length,
    soon: everyTask.filter((t) => statusOf(t) === 'soon').length,
  }
  const shownTasks = dueFilter === null ? tasks : tasks.filter((t) => statusOf(t) === dueFilter)

  /** 検索・優先度・期限の絞り込みを、まとめて解除する。 */
  function clearFilters() {
    setQuery('')
    setSearchWord('')
    setPriority('ALL')
    setDueFilter(null)
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#eef1f5] text-sm text-gray-900">
      <Header
        query={query}
        priority={priority}
        onQueryChange={setQuery}
        onPriorityChange={setPriority}
        dueCounts={dueCounts}
        dueFilter={dueFilter}
        onDueFilterChange={setDueFilter}
      />
      {error !== null && (
        <p
          role="alert"
          className="mx-4 mt-2.5 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
        >
          {error}
        </p>
      )}
      {/* 絞り込み中であることに、気づきやすくする帯。赤と橙は期限の色なので、黄色にする */}
      {filtering && (
        <div className="mx-4 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-l-8 border-yellow-500 bg-yellow-100 px-4 py-3 shadow-sm">
          <span aria-hidden="true" className="text-2xl leading-none">
            🔍
          </span>
          <p className="m-0 mr-auto">
            <strong className="block text-lg text-gray-900">
              全 {everyTask.length} 件中 {shownTasks.length} 件を表示中
            </strong>
            <span className="text-sm text-gray-800">
              検索・絞り込み中は、カードを並べ替えできません(一部のカードしか見えないため)。
            </span>
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="cursor-pointer rounded bg-[#2f4a7a] px-4 py-2 font-bold text-white hover:bg-[#274068]"
          >
            絞り込みを解除
          </button>
        </div>
      )}
      <main className="flex-1 overflow-x-auto p-4">
        {loading ? (
          <p className="m-0 text-gray-600">読み込み中…</p>
        ) : (
          <Board
            columns={columns}
            tasks={shownTasks}
            today={today}
            filtering={filtering}
            onCreated={() => handleSaved('タスクを追加しました')}
            onOpenTask={setEditingTask}
            onDeleteTask={handleRequestDelete}
            onMove={handleMove}
            onChangeSort={handleChangeSort}
          />
        )}
      </main>
      {/* カードをクリックすると、詳細ダイアログ(編集)を開く。保存すると、一覧を取得し直す */}
      {editingTask !== null && (
        <TaskFormDialog
          mode="edit"
          task={editingTask}
          columns={columns}
          onClose={() => setEditingTask(null)}
          onSaved={() => handleSaved('変更を保存しました')}
          onRequestDelete={handleRequestDelete}
        />
      )}
      {/* 成功のメッセージ。読み上げに伝わるよう、入れ物は、いつも置いておく */}
      <output aria-label="お知らせ" className="fixed bottom-4 right-4 z-30">
        {notice !== null && (
          <p className="m-0 rounded bg-gray-900 px-4 py-2 text-white shadow-lg">{notice}</p>
        )}
      </output>
      {/* 削除の確認。詳細ダイアログから開いたときは、その上に重ねて出す(キャンセルすると、詳細ダイアログに戻る) */}
      {deletingTask !== null && (
        <ConfirmDeleteDialog
          title={deletingTask.title}
          deleting={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingTask(null)}
        />
      )}
    </div>
  )
}
