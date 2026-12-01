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
    expect(screen.getByText('期限 2026-11-29')).toBeInTheDocument()
  })

  it('期限が今日より前なら、「期限切れ」と赤で強調する', () => {
    const task = makeTask({ id: 1, title: '提出', dueDate: '2026-11-25' })
    render(<Card task={task} today="2026-11-28" />)
    const due = screen.getByText(/期限 2026-11-25/)
    expect(due).toHaveTextContent('(期限切れ)')
    expect(due).toHaveClass('text-red-700')
  })

  it('期限が今日なら、期限切れにしない', () => {
    const task = makeTask({ id: 1, title: '提出', dueDate: '2026-11-28' })
    render(<Card task={task} today="2026-11-28" />)
    expect(screen.getByText('期限 2026-11-28')).not.toHaveClass('text-red-700')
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
})
