import { useState } from 'react'
import { ApiError, createTask, updateTask } from '../api'
import { PRIORITY_LABEL, type Column, type Priority, type Task } from '../types'

/** 追加のとき: 追加先の列を指定する。 */
interface CreateProps {
  mode: 'create'
  columnId: number
  columnTitle: string
}

/** 編集のとき: 編集するタスクと、ステータス(列)の選択肢を指定する。 */
interface EditProps {
  mode: 'edit'
  task: Task
  columns: Column[]
  /** 「削除」が押されたとき(確認ダイアログを開くため)。 */
  onRequestDelete?: (task: Task) => void
}

type Props = (CreateProps | EditProps) & {
  /** 閉じる(キャンセル、または、保存の成功のあと)。 */
  onClose: () => void
  /** 保存に成功したとき。ボードの一覧を、取得し直すために使う。 */
  onSaved: () => void
}

const PRIORITIES: Priority[] = ['HIGH', 'MEDIUM', 'LOW']
const TITLE_MAX = 100
const DESCRIPTION_MAX = 2000

/** 日時(ISO 形式)を、画面用の表記にする。読み取り専用の表示に使う。 */
function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ja-JP')
}

/**
 * タスクの入力ダイアログ。追加(F-01)と編集(F-02)の、両方に使う。
 * タイトルが空(空白のみ)のときは、画面で止める(F-04)。
 * 編集のときは、ステータス(列)も、変えられる。
 */
export function TaskFormDialog(props: Props) {
  const { onClose, onSaved } = props
  const editing = props.mode === 'edit' ? props.task : null

  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [priority, setPriority] = useState<Priority>(editing?.priority ?? 'MEDIUM')
  const [dueDate, setDueDate] = useState(editing?.dueDate ?? '')
  const [columnId, setColumnId] = useState(
    props.mode === 'edit' ? props.task.columnId : props.columnId,
  )
  const [titleError, setTitleError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: { preventDefault: () => void }) {
    event.preventDefault()
    setFormError(null)
    // タイトルが空(空白だけを含む)なら、サーバーに送らずに止める(F-04)
    if (title.trim() === '') {
      setTitleError('タイトルを入力してください')
      return
    }
    setTitleError(null)
    setSaving(true)
    try {
      const input = { title, description, priority, dueDate, columnId }
      if (props.mode === 'edit') {
        await updateTask(props.task.id, input)
      } else {
        await createTask(input)
      }
      onSaved()
      onClose()
    } catch (e) {
      // 失敗したときは、閉じない(入力した内容を、残す)
      if (e instanceof ApiError && e.kind === 'validation') {
        const titleProblem = e.fieldErrors.find((f) => f.field === 'title')
        if (titleProblem) setTitleError(titleProblem.message)
        const others = e.fieldErrors.filter((f) => f.field !== 'title').map((f) => f.message)
        setFormError(others.length > 0 ? others.join(' / ') : titleProblem ? null : e.message)
      } else if (e instanceof ApiError && e.kind === 'network') {
        setFormError('サーバーに接続できません')
      } else {
        setFormError('保存できませんでした')
      }
    } finally {
      setSaving(false)
    }
  }

  const heading = props.mode === 'edit' ? 'タスクを編集' : 'タスクを追加'
  const dialogName = props.mode === 'edit' ? 'タスクを編集' : `タスクを追加(${props.columnTitle})`

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={dialogName}
        onSubmit={handleSubmit}
        noValidate
        className="flex w-full max-w-md flex-col gap-3 rounded-md bg-white p-4 shadow-lg"
      >
        <h2 className="m-0 text-base font-bold">{heading}</h2>
        {props.mode === 'create' && (
          <p className="m-0 text-xs text-gray-600">追加先の列: {props.columnTitle}</p>
        )}

        <label className="flex flex-col gap-1">
          <span className="font-medium">
            タイトル <span className="text-red-700">(必須)</span>
          </span>
          <input
            type="text"
            value={title}
            maxLength={TITLE_MAX}
            autoFocus
            aria-invalid={titleError !== null}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded border border-gray-300 px-2 py-1.5"
          />
          {titleError !== null && (
            <span role="alert" className="text-xs text-red-700">
              {titleError}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-medium">説明</span>
          <textarea
            value={description}
            maxLength={DESCRIPTION_MAX}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded border border-gray-300 px-2 py-1.5"
          />
        </label>

        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1">
            <span className="font-medium">優先度</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="rounded border border-gray-300 px-2 py-1.5"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="font-medium">期限</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded border border-gray-300 px-2 py-1.5"
            />
          </label>
        </div>

        {props.mode === 'edit' && (
          <>
            <label className="flex flex-col gap-1">
              <span className="font-medium">ステータス(列)</span>
              <select
                value={columnId}
                onChange={(e) => setColumnId(Number(e.target.value))}
                className="rounded border border-gray-300 px-2 py-1.5"
              >
                {props.columns.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.title}
                  </option>
                ))}
              </select>
              {columnId !== props.task.columnId && (
                <span className="text-xs text-gray-600">
                  変更すると、移動先の列の末尾に入ります
                </span>
              )}
            </label>
            <dl className="m-0 flex gap-4 text-xs text-gray-600">
              <div>
                <dt className="inline">作成日時: </dt>
                <dd className="m-0 inline">{formatDateTime(props.task.createdAt)}</dd>
              </div>
              <div>
                <dt className="inline">更新日時: </dt>
                <dd className="m-0 inline">{formatDateTime(props.task.updatedAt)}</dd>
              </div>
            </dl>
          </>
        )}

        {formError !== null && (
          <p
            role="alert"
            className="m-0 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
          >
            {formError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          {props.mode === 'edit' && props.onRequestDelete && (
            <button
              type="button"
              onClick={() => props.onRequestDelete?.(props.task)}
              className="mr-auto rounded border border-red-300 bg-white px-3 py-1.5 text-red-700 hover:bg-red-50"
            >
              削除
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50"
          >
            キャンセル
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded bg-[#2f4a7a] px-3 py-1.5 font-medium text-white hover:bg-[#274068] disabled:opacity-60"
          >
            保存
          </button>
        </div>
      </form>
    </div>
  )
}
