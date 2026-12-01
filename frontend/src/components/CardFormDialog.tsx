import { useState, type FormEvent } from 'react'
import { ApiError, createTask } from '../api'
import { PRIORITY_LABEL, type Priority } from '../types'

interface Props {
  /** タスクを追加する列。 */
  columnId: number
  columnTitle: string
  /** 閉じる(キャンセル、または、登録の成功のあと)。 */
  onClose: () => void
  /** 登録に成功したとき。ボードの一覧を、取得し直すために使う。 */
  onCreated: () => void
}

const PRIORITIES: Priority[] = ['HIGH', 'MEDIUM', 'LOW']
const TITLE_MAX = 100
const DESCRIPTION_MAX = 2000

/** カード入力ダイアログ(追加)。タイトル・説明・優先度・期限を入力して、保存する(F-01, F-04)。 */
export function CardFormDialog({ columnId, columnTitle, onClose, onCreated }: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>('MEDIUM')
  const [dueDate, setDueDate] = useState('')
  const [titleError, setTitleError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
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
      await createTask({ title, description, priority, dueDate, columnId })
      onCreated()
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
        aria-label={`タスクを追加(${columnTitle})`}
        onSubmit={handleSubmit}
        noValidate
        className="flex w-full max-w-md flex-col gap-3 rounded-md bg-white p-4 shadow-lg"
      >
        <h2 className="m-0 text-base font-bold">タスクを追加</h2>
        <p className="m-0 text-xs text-gray-600">追加先の列: {columnTitle}</p>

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

        {formError !== null && (
          <p
            role="alert"
            className="m-0 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
          >
            {formError}
          </p>
        )}

        <div className="flex justify-end gap-2">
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
