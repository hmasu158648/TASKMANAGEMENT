import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { columns, tasks } from '../test/fixtures'
import { Board } from './Board'

describe('Board', () => {
  it('列を並び順どおりに表示し、カードを、それぞれの列に振り分ける', () => {
    render(
      <Board
        columns={columns}
        tasks={tasks}
        filtering={false}
        today="2026-11-28"
        onCreated={() => {}}
      />,
    )

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['未着手', '進行中', '完了'])

    const todo = screen.getByRole('region', { name: '未着手' })
    expect(within(todo).getByText('要件定義書のレビュー')).toBeInTheDocument()
    expect(within(todo).queryByText('レポートを提出する')).not.toBeInTheDocument()

    const doing = screen.getByRole('region', { name: '進行中' })
    expect(within(doing).getByText('レポートを提出する')).toBeInTheDocument()
  })

  it('列ごとのカード数を表示する', () => {
    render(
      <Board
        columns={columns}
        tasks={tasks}
        filtering={false}
        today="2026-11-28"
        onCreated={() => {}}
      />,
    )
    const todo = screen.getByRole('region', { name: '未着手' })
    expect(within(todo).getByLabelText('カード数')).toHaveTextContent('1')
  })

  it('カードのない列には、「カードがありません」と表示する', () => {
    render(<Board columns={columns} tasks={[]} filtering={false} onCreated={() => {}} />)
    expect(screen.getAllByText('カードがありません')).toHaveLength(3)
  })

  it('絞り込み中に 0 件なら、列は残して、「該当するカードはありません」と表示する', () => {
    render(<Board columns={columns} tasks={[]} filtering={true} onCreated={() => {}} />)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3)
    expect(screen.getAllByText('該当するカードはありません')).toHaveLength(3)
    expect(screen.queryByText('カードがありません')).not.toBeInTheDocument()
  })
})
