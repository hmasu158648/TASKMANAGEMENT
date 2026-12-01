import { describe, expect, it } from 'vitest'
import { sortTasks } from './sort'
import { makeTask } from './test/fixtures'

// 手動の並び(position): A, B, C, D, E
const A = makeTask({ id: 1, title: 'A', position: 0, priority: 'LOW', dueDate: '2026-12-20' })
const B = makeTask({ id: 2, title: 'B', position: 1, priority: 'HIGH', dueDate: null })
const C = makeTask({ id: 3, title: 'C', position: 2, priority: 'MEDIUM', dueDate: '2026-12-05' })
const D = makeTask({ id: 4, title: 'D', position: 3, priority: 'HIGH', dueDate: '2026-12-05' })
const E = makeTask({ id: 5, title: 'E', position: 4, priority: 'LOW', dueDate: null })

const titles = (tasks: { title: string }[]) => tasks.map((t) => t.title)

describe('sortTasks(列ごとの並び替え。表示だけ)', () => {
  it('手動: position の順(渡された順が違っても、position の順に直す)', () => {
    expect(titles(sortTasks([E, C, A, D, B], 'MANUAL'))).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('優先度順: 高 → 中 → 低。同じ優先度の中は、期限が近い順(期限なしは最後)', () => {
    // 高: D(12-05), B(なし)/ 中: C / 低: A(12-20), E(なし)
    expect(titles(sortTasks([A, B, C, D, E], 'PRIORITY'))).toEqual(['D', 'B', 'C', 'A', 'E'])
  })

  it('優先度も期限も同じなら、手動の順', () => {
    const x = makeTask({ id: 20, title: 'X', position: 1, priority: 'HIGH', dueDate: '2026-12-05' })
    const y = makeTask({ id: 21, title: 'Y', position: 0, priority: 'HIGH', dueDate: '2026-12-05' })
    expect(titles(sortTasks([x, y], 'PRIORITY'))).toEqual(['Y', 'X'])
  })

  it('期限順: 近い順。期限なしは最後。同じ期限の中は、優先度が高い順', () => {
    // 12-05: D(高), C(中)/ 12-20: A / なし: B(高), E(低)
    expect(titles(sortTasks([A, B, C, D, E], 'DUE_DATE'))).toEqual(['D', 'C', 'A', 'B', 'E'])
  })

  it('月や年をまたぐ期限も、日付の順になる', () => {
    const jan = makeTask({ id: 10, title: '1月', position: 0, dueDate: '2027-01-05' })
    const dec = makeTask({ id: 11, title: '12月', position: 1, dueDate: '2026-12-31' })
    const nov = makeTask({ id: 12, title: '11月', position: 2, dueDate: '2026-11-30' })
    expect(titles(sortTasks([jan, dec, nov], 'DUE_DATE'))).toEqual(['11月', '12月', '1月'])
  })

  it('元の配列と、各カードの position は、変えない(表示だけ)', () => {
    const input = [A, B, C, D, E]
    const before = JSON.stringify(input)
    const result = sortTasks(input, 'PRIORITY')
    expect(JSON.stringify(input)).toBe(before)
    expect(result).not.toBe(input)
    expect(result.map((t) => t.position)).toEqual([3, 1, 2, 0, 4]) // 手動の position が、そのまま
  })

  it('手動に戻すと、元の順番に戻る', () => {
    const sorted = sortTasks([A, B, C, D, E], 'PRIORITY')
    expect(titles(sortTasks(sorted, 'MANUAL'))).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('空の配列や、1 件だけでも、動く', () => {
    expect(sortTasks([], 'PRIORITY')).toEqual([])
    expect(titles(sortTasks([A], 'DUE_DATE'))).toEqual(['A'])
  })
})
