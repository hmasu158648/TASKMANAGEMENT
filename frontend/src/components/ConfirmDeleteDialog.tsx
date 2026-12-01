interface Props {
  /** 削除するタスクのタイトル(確認の文に入れる)。 */
  title: string
  /** 「削除する」が押されたとき。 */
  onConfirm: () => void
  /** 「キャンセル」が押されたとき、または、Esc キーが押されたとき。 */
  onCancel: () => void
  /** 削除の処理中。true の間は、ボタンを押せない(二重に送らないため)。 */
  deleting?: boolean
  /** 削除に失敗したときの、エラーの文。 */
  error?: string | null
}

/**
 * タスクの削除の確認ダイアログ(F-03)。「削除する」で削除し、「キャンセル」で何も変えずに閉じる。
 * 削除は、データベースから行を消す物理削除で、元に戻せないことを、伝える。
 */
export function ConfirmDeleteDialog({
  title,
  onConfirm,
  onCancel,
  deleting = false,
  error = null,
}: Props) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="タスクの削除の確認"
        className="flex w-full max-w-sm flex-col gap-3 rounded-md bg-white p-4 shadow-lg"
      >
        <h2 className="m-0 text-base font-bold">タスクを削除しますか</h2>
        <p className="m-0 break-words">「{title}」を削除します。削除すると、元に戻せません。</p>
        {error !== null && (
          <p
            role="alert"
            className="m-0 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="rounded border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50"
          >
            キャンセル
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="rounded bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800 disabled:opacity-60"
          >
            削除する
          </button>
        </div>
      </div>
    </div>
  )
}
