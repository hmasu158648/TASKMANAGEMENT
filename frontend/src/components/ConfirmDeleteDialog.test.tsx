import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog'

describe('ConfirmDeleteDialog(削除の確認。F-03)', () => {
  it('タスクのタイトルと、元に戻せないことを表示する', () => {
    render(<ConfirmDeleteDialog title="買い物リスト" onConfirm={() => {}} onCancel={() => {}} />)
    const dialog = screen.getByRole('alertdialog', { name: 'タスクの削除の確認' })
    expect(dialog).toHaveTextContent('「買い物リスト」を削除します')
    expect(dialog).toHaveTextContent('元に戻せません')
  })

  it('「削除する」で onConfirm、「キャンセル」で onCancel を呼ぶ', async () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<ConfirmDeleteDialog title="A" onConfirm={onConfirm} onCancel={onCancel} />)

    await user.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '削除する' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('Esc キーで、キャンセルになる(最初に、「キャンセル」にフォーカスがある)', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<ConfirmDeleteDialog title="A" onConfirm={() => {}} onCancel={onCancel} />)
    expect(screen.getByRole('button', { name: 'キャンセル' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('処理中は「削除する」を押せない。エラーがあれば、表示する', () => {
    render(
      <ConfirmDeleteDialog
        title="A"
        deleting
        error="削除できませんでした"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: '削除する' })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('削除できませんでした')
  })
})
