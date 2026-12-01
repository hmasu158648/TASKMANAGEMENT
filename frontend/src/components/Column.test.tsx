import { DndContext } from '@dnd-kit/core'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { columns, makeTask } from '../test/fixtures'
import type { Column as ColumnData, SortMode } from '../types'
import type { InsertionMarker } from '../dnd'
import { Board } from './Board'
import { Column } from './Column'

// 「未着手」の列の、手動の並び(position): 低 → 高 → 中。期限は、2026-12-20 → なし → 2026-12-05
const a = makeTask({ id: 1, title: 'A低', position: 0, priority: 'LOW', dueDate: '2026-12-20' })
const b = makeTask({ id: 2, title: 'B高', position: 1, priority: 'HIGH', dueDate: null })
const c = makeTask({ id: 3, title: 'C中', position: 2, priority: 'MEDIUM', dueDate: '2026-12-05' })
const tasks = [a, b, c]

function withSort(mode: SortMode): ColumnData[] {
  return columns.map((col) => (col.id === 1 ? { ...col, sortMode: mode } : col))
}

/** 「未着手」の列の、カードのタイトルを、表示の順に返す。 */
function shownTitles(): string[] {
  const region = screen.getByRole('region', { name: '未着手' })
  return within(region)
    .getAllByRole('listitem')
    .map((li) => li.textContent ?? '')
}

describe('ドラッグ中の横線(挿入位置の目印)', () => {
  function renderTodo(marker: InsertionMarker | null, list = tasks) {
    const todo = columns[0]
    return render(
      <DndContext>
        <Column column={todo} tasks={list} filtering={false} onCreated={() => {}} marker={marker} />
      </DndContext>,
    )
  }

  it('marker がなければ、線を出さない', () => {
    renderTodo(null)
    expect(screen.queryByTestId('insertion-line')).not.toBeInTheDocument()
  })

  it('指定したカードの上に、線を 1 本だけ出す', () => {
    renderTodo({ type: 'before', columnId: 1, taskId: b.id })
    const lines = screen.getAllByTestId('insertion-line')
    expect(lines).toHaveLength(1)
    const li = lines[0].closest('li')!
    expect(li).toHaveTextContent('B高')
    expect(lines[0]).toHaveClass('-top-[5.5px]')
  })

  it('指定したカードの下に、線を出す(列の末尾)', () => {
    renderTodo({ type: 'after', columnId: 1, taskId: c.id })
    const line = screen.getByTestId('insertion-line')
    expect(line.closest('li')).toHaveTextContent('C中')
    expect(line).toHaveClass('-bottom-[5.5px]')
  })

  it('空の列には、列の中に、線を出す', () => {
    renderTodo({ type: 'end', columnId: 1 }, [])
    expect(screen.getByText('カードがありません')).toBeInTheDocument()
    expect(screen.getByTestId('insertion-line')).toBeInTheDocument()
  })

  it('線の指定がなければ、空の列にも、線を出さない', () => {
    renderTodo(null, [])
    expect(screen.queryByTestId('insertion-line')).not.toBeInTheDocument()
  })
})

describe('並び順のボタン(F-42)', () => {
  it('各列に、手動・優先度順・期限順の 3 つのボタンがあり、選択中のものが押された状態になる', () => {
    render(
      <Board columns={withSort('PRIORITY')} tasks={tasks} filtering={false} onCreated={() => {}} />,
    )
    const todo = screen.getByRole('region', { name: '未着手' })
    const buttons = within(within(todo).getByRole('group', { name: '並び順' })).getAllByRole(
      'button',
    )
    expect(buttons.map((button) => button.textContent)).toEqual(['手動', '優先度順', '期限順'])
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ])
    // ほかの列は、手動が選ばれている
    const doing = screen.getByRole('region', { name: '進行中' })
    expect(within(doing).getByRole('button', { name: '手動' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('マウスを置いたときの説明がある', () => {
    render(<Board columns={columns} tasks={tasks} filtering={false} onCreated={() => {}} />)
    const todo = screen.getByRole('region', { name: '未着手' })
    expect(within(todo).getByRole('button', { name: '優先度順' })).toHaveAttribute(
      'title',
      '優先度が高い順(高→中→低)',
    )
    expect(within(todo).getByRole('button', { name: '期限順' })).toHaveAttribute(
      'title',
      '期限が近い順(期限なしは最後)',
    )
  })

  it('手動: カードを、手動の並び順で表示する', () => {
    render(
      <Board columns={withSort('MANUAL')} tasks={tasks} filtering={false} onCreated={() => {}} />,
    )
    expect(shownTitles().map((t) => t.slice(0, 2))).toEqual(['A低', 'B高', 'C中'])
  })

  it('優先度順: 高 → 中 → 低の順に表示する', () => {
    render(
      <Board columns={withSort('PRIORITY')} tasks={tasks} filtering={false} onCreated={() => {}} />,
    )
    expect(shownTitles().map((t) => t.slice(0, 2))).toEqual(['B高', 'C中', 'A低'])
  })

  it('期限順: 近い順に、期限なしを最後にして、表示する', () => {
    render(
      <Board columns={withSort('DUE_DATE')} tasks={tasks} filtering={false} onCreated={() => {}} />,
    )
    expect(shownTitles().map((t) => t.slice(0, 2))).toEqual(['C中', 'A低', 'B高'])
  })

  it('ある列の並び順は、ほかの列に影響しない', () => {
    const other = makeTask({ id: 9, title: 'Z進', columnId: 2, columnTitle: '進行中', position: 0 })
    render(
      <Board
        columns={withSort('PRIORITY')}
        tasks={[...tasks, other]}
        filtering={false}
        onCreated={() => {}}
      />,
    )
    const doing = screen.getByRole('region', { name: '進行中' })
    expect(within(doing).getAllByRole('listitem')).toHaveLength(1)
  })

  it('ボタンを押すと、列の ID と、選んだ並び順を渡して、onChangeSort を呼ぶ', async () => {
    const onChangeSort = vi.fn()
    render(
      <Board
        columns={columns}
        tasks={tasks}
        filtering={false}
        onCreated={() => {}}
        onChangeSort={onChangeSort}
      />,
    )
    const doing = screen.getByRole('region', { name: '進行中' })
    await userEvent.click(within(doing).getByRole('button', { name: '期限順' }))
    expect(onChangeSort).toHaveBeenCalledWith(2, 'DUE_DATE')
  })
})
