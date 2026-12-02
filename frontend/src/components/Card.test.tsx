import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeTask } from '../test/fixtures'
import { Card } from './Card'

describe('Card', () => {
  it('タイトル・優先度・期限を表示する', () => {
    const task = makeTask({ id: 1, title: 'レビュー', priority: 'HIGH', dueDate: '2026-11-29' })
    render(<Card task={task} today="2026-11-28" />)
    expect(screen.getByText('レビュー')).toBeInTheDocument()
    expect(screen.getByText('優先度 高')).toBeInTheDocument()
    expect(screen.getByText('期限 11/29(日)・明日')).toBeInTheDocument()
  })

  it('期限が今日より前なら、「期限切れ」と赤で強調する', () => {
    const task = makeTask({ id: 1, title: '提出', dueDate: '2026-11-25' })
    render(<Card task={task} today="2026-11-28" />)
    const due = screen.getByText(/期限 11\/25/)
    expect(due).toHaveTextContent('3日超過(期限切れ)')
    expect(due).toHaveClass('text-red-700')
  })

  it('期限が今日なら、期限切れにしない', () => {
    const task = makeTask({ id: 1, title: '提出', dueDate: '2026-11-28' })
    render(<Card task={task} today="2026-11-28" />)
    expect(screen.getByText('期限 11/28(土)・今日')).not.toHaveClass('text-red-700')
    expect(screen.queryByText(/期限切れ/)).not.toBeInTheDocument()
  })

  it('クリックすると、そのタスクを渡して、onOpen を呼ぶ', async () => {
    const onOpen = vi.fn()
    const task = makeTask({ id: 7, title: '開くカード' })
    render(<Card task={task} today="2026-11-28" onOpen={onOpen} />)
    await userEvent.click(screen.getByRole('button', { name: /開くカード/ }))
    expect(onOpen).toHaveBeenCalledWith(task)
  })

  it('キーボード(Enter)でも、開ける', async () => {
    const onOpen = vi.fn()
    render(
      <Card task={makeTask({ id: 8, title: 'キーボード' })} today="2026-11-28" onOpen={onOpen} />,
    )
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('期限がないときは、期限を表示しない', () => {
    render(<Card task={makeTask({ id: 1, title: 'メモ', dueDate: null })} today="2026-11-28" />)
    expect(screen.queryByText(/期限/)).not.toBeInTheDocument()
  })

  it('完了のカードは、期限を過ぎていても、警告しない', () => {
    const task = makeTask({ id: 1, title: '済み', dueDate: '2026-11-25' })
    render(<Card task={task} today="2026-11-28" done />)
    expect(screen.getByText('期限 11/25(水)')).not.toHaveClass('text-red-700')
    expect(screen.queryByText(/期限切れ/)).not.toBeInTheDocument()
  })

  it('説明があるカードには、「説明あり」を表示する', () => {
    render(<Card task={makeTask({ id: 1, title: 'x', description: '詳しい内容' })} />)
    expect(screen.getByText('≡ 説明あり')).toBeInTheDocument()
  })

  describe('ドラッグ中の、入る場所の横線', () => {
    const task = makeTask({ id: 9, title: '線のカード' })

    it('marker がなければ、線を出さない', () => {
      render(
        <ul>
          <Card task={task} />
        </ul>,
      )
      expect(screen.queryByTestId('insertion-line')).not.toBeInTheDocument()
    })

    it('before なら、上の縁に、after なら、下の縁に、線を出す(読み上げには含めない)', () => {
      const { rerender } = render(
        <ul>
          <Card task={task} marker="before" />
        </ul>,
      )
      const top = screen.getByTestId('insertion-line')
      expect(top).toHaveClass('-top-[5.5px]')
      expect(top).toHaveAttribute('aria-hidden', 'true')

      rerender(
        <ul>
          <Card task={task} marker="after" />
        </ul>,
      )
      expect(screen.getByTestId('insertion-line')).toHaveClass('-bottom-[5.5px]')
    })
  })

  describe('削除ボタン(F-03)', () => {
    const task = makeTask({ id: 7, title: '買い物リスト' })

    it('onDelete があるときだけ、「×」(タスクを削除)を表示する', () => {
      const { rerender } = render(
        <ul>
          <Card task={task} />
        </ul>,
      )
      expect(screen.queryByRole('button', { name: 'タスクを削除' })).not.toBeInTheDocument()

      rerender(
        <ul>
          <Card task={task} onDelete={() => {}} />
        </ul>,
      )
      expect(screen.getByRole('button', { name: 'タスクを削除' })).toBeInTheDocument()
    })

    it('「×」を押すと、onDelete にタスクを渡す。カードを開く onOpen は、呼ばない', async () => {
      const onDelete = vi.fn()
      const onOpen = vi.fn()
      render(
        <ul>
          <Card task={task} onDelete={onDelete} onOpen={onOpen} />
        </ul>,
      )
      await userEvent.click(screen.getByRole('button', { name: 'タスクを削除' }))
      expect(onDelete).toHaveBeenCalledWith(task)
      expect(onOpen).not.toHaveBeenCalled()
    })

    it('「×」があっても、カード本体を押すと、onOpen を呼ぶ(今までどおり)', async () => {
      const onOpen = vi.fn()
      render(
        <ul>
          <Card task={task} onDelete={() => {}} onOpen={onOpen} />
        </ul>,
      )
      await userEvent.click(screen.getByRole('button', { name: /買い物リスト/ }))
      expect(onOpen).toHaveBeenCalledWith(task)
    })
  })
})
