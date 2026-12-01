import { describe, expect, it } from 'vitest'
import { applyMove, columnDragId, parseDragId, resolveDrop, taskDragId } from './dnd'
import { columns, makeTask } from './test/fixtures'

// 未着手(1): A0, A1, A2 / 進行中(2): B0, B1 / 完了(3): (空)
const A0 = makeTask({ id: 10, title: 'A0', columnId: 1, columnTitle: '未着手', position: 0 })
const A1 = makeTask({ id: 11, title: 'A1', columnId: 1, columnTitle: '未着手', position: 1 })
const A2 = makeTask({ id: 12, title: 'A2', columnId: 1, columnTitle: '未着手', position: 2 })
const B0 = makeTask({ id: 20, title: 'B0', columnId: 2, columnTitle: '進行中', position: 0 })
const B1 = makeTask({ id: 21, title: 'B1', columnId: 2, columnTitle: '進行中', position: 1 })
const tasks = [A0, A1, A2, B0, B1]

/** 列ごとのタイトルの並び(位置の順)。 */
function titles(list: ReturnType<typeof applyMove>, columnId: number): string[] {
  return list
    .filter((t) => t.columnId === columnId)
    .sort((a, b) => a.position - b.position)
    .map((t) => t.title)
}

describe('ドラッグの ID', () => {
  it('タスクと列の ID を作り、元の種類と番号に戻せる', () => {
    expect(taskDragId(12)).toBe('task-12')
    expect(columnDragId(3)).toBe('column-3')
    expect(parseDragId('task-12')).toEqual({ type: 'task', id: 12 })
    expect(parseDragId(columnDragId(3))).toEqual({ type: 'column', id: 3 })
  })

  it('タスクと列で、同じ番号でも、ID が重ならない', () => {
    expect(taskDragId(1)).not.toBe(columnDragId(1))
  })

  it('形が違う ID は、null', () => {
    expect(parseDragId('card-1')).toBeNull()
    expect(parseDragId('task-')).toBeNull()
    expect(parseDragId('task-1x')).toBeNull()
    expect(parseDragId(5)).toBeNull()
  })
})

describe('resolveDrop(ドロップ先から、移動先を求める)', () => {
  it('列の空いている部分へドロップすると、その列の末尾', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'column', id: 2 })).toEqual({
      columnId: 2,
      position: 2,
    })
  })

  it('空の列へドロップすると、先頭(位置 0)', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'column', id: 3 })).toEqual({
      columnId: 3,
      position: 0,
    })
  })

  it('同じ列の空いている部分へドロップすると、その列の末尾に動く', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'column', id: 1 })).toEqual({
      columnId: 1,
      position: 2,
    })
  })

  it('同じ列の、すでに末尾のカードを、空いている部分へドロップしても、何もしない', () => {
    expect(resolveDrop(tasks, A2.id, { type: 'column', id: 1 })).toBeNull()
  })

  it('別の列のカードの上半分へドロップすると、そのカードの前', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: B1.id, below: false })).toEqual({
      columnId: 2,
      position: 1,
    })
  })

  it('別の列のカードの下半分へドロップすると、そのカードの後ろ', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: B1.id, below: true })).toEqual({
      columnId: 2,
      position: 2,
    })
  })

  it('同じ列で、下のカードの上へドロップすると、そのカードの後ろに入る', () => {
    // A0 を A2 の上へ: [A1, A2, A0]
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: A2.id, below: false })).toEqual({
      columnId: 1,
      position: 2,
    })
    // A0 を A1 の上へ: [A1, A0, A2]
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: A1.id, below: false })).toEqual({
      columnId: 1,
      position: 1,
    })
  })

  it('同じ列で、上のカードの上へドロップすると、そのカードの前に入る', () => {
    // A2 を A0 の上へ: [A2, A0, A1]
    expect(resolveDrop(tasks, A2.id, { type: 'task', id: A0.id, below: true })).toEqual({
      columnId: 1,
      position: 0,
    })
  })

  it('自分自身の上や、今と同じ場所へのドロップは、何もしない', () => {
    expect(resolveDrop(tasks, A1.id, { type: 'task', id: A1.id, below: false })).toBeNull()
    // A0 を A1 の上へ、は、位置 1。A0 を上に動かす(同じ場所)ことは、ない。A1 を A0 の上へ → A1 が先頭
    expect(resolveDrop(tasks, A1.id, { type: 'task', id: A0.id, below: false })).toEqual({
      columnId: 1,
      position: 0,
    })
  })

  it('存在しないタスクや、移動するタスクが存在しないときは、null', () => {
    expect(resolveDrop(tasks, 999, { type: 'column', id: 2 })).toBeNull()
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: 999, below: false })).toBeNull()
  })
})

describe('resolveDrop(優先度順・期限順の列。F-42)', () => {
  // 進行中(2)が、優先度順(並び替えの列)
  const sorted = new Set([2])

  it('並び替えの列の中での、カードの上へのドロップは、何もしない', () => {
    expect(resolveDrop(tasks, B0.id, { type: 'task', id: B1.id, below: true }, sorted)).toBeNull()
    expect(resolveDrop(tasks, B1.id, { type: 'task', id: B0.id, below: false }, sorted)).toBeNull()
  })

  it('並び替えの列の中での、列の空いている部分へのドロップも、何もしない', () => {
    expect(resolveDrop(tasks, B0.id, { type: 'column', id: 2 }, sorted)).toBeNull()
  })

  it('別の列から、並び替えの列のカードの上へドロップすると、手動の並びの末尾に入る', () => {
    // どのカードの上でも、上半分でも、末尾(位置は、自分を除いた件数 = 2)
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: B0.id, below: false }, sorted)).toEqual({
      columnId: 2,
      position: 2,
    })
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: B1.id, below: true }, sorted)).toEqual({
      columnId: 2,
      position: 2,
    })
  })

  it('別の列から、並び替えの列の空いている部分へドロップしても、末尾', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'column', id: 2 }, sorted)).toEqual({
      columnId: 2,
      position: 2,
    })
  })

  it('並び替えの列から、ほかの列へ移すのは、できる', () => {
    // 進行中(並び替え)の B0 を、未着手(手動)の A1 の上へ: 前に入る
    expect(resolveDrop(tasks, B0.id, { type: 'task', id: A1.id, below: false }, sorted)).toEqual({
      columnId: 1,
      position: 1,
    })
  })

  it('手動の列は、これまでどおり。並び替えの列を指定しなければ、すべて手動として扱う', () => {
    expect(resolveDrop(tasks, A0.id, { type: 'task', id: A2.id, below: false }, sorted)).toEqual({
      columnId: 1,
      position: 2,
    })
    expect(resolveDrop(tasks, B0.id, { type: 'task', id: B1.id, below: true })).toEqual({
      columnId: 2,
      position: 1,
    })
  })
})

describe('applyMove(移動を、画面の一覧に反映する)', () => {
  it('別の列の途中へ移すと、移動先に入り、元の列は詰まる(位置は 0 から連続)', () => {
    const result = applyMove(columns, tasks, A1.id, { columnId: 2, position: 1 })
    expect(titles(result, 1)).toEqual(['A0', 'A2'])
    expect(titles(result, 2)).toEqual(['B0', 'A1', 'B1'])
    const moved = result.find((t) => t.id === A1.id)!
    expect(moved.columnId).toBe(2)
    expect(moved.columnTitle).toBe('進行中') // 列の名前も、移動先のものになる
    expect(result.filter((t) => t.columnId === 1).map((t) => t.position)).toEqual([0, 1])
    expect(result.filter((t) => t.columnId === 2).map((t) => t.position)).toEqual([0, 1, 2])
  })

  it('同じ列の中で並び替えると、順番が変わる', () => {
    expect(titles(applyMove(columns, tasks, A0.id, { columnId: 1, position: 2 }), 1)).toEqual([
      'A1',
      'A2',
      'A0',
    ])
    expect(titles(applyMove(columns, tasks, A2.id, { columnId: 1, position: 0 }), 1)).toEqual([
      'A2',
      'A0',
      'A1',
    ])
  })

  it('空の列へ移せる', () => {
    const result = applyMove(columns, tasks, B0.id, { columnId: 3, position: 0 })
    expect(titles(result, 3)).toEqual(['B0'])
    expect(titles(result, 2)).toEqual(['B1'])
  })

  it('範囲外の位置は、末尾になる(バックエンドと同じ)', () => {
    expect(titles(applyMove(columns, tasks, A0.id, { columnId: 2, position: 99 }), 2)).toEqual([
      'B0',
      'B1',
      'A0',
    ])
  })

  it('元の配列は、変えない。返す配列は、列の順 → 位置の順', () => {
    const before = JSON.stringify(tasks)
    const result = applyMove(columns, tasks, A0.id, { columnId: 2, position: 0 })
    expect(JSON.stringify(tasks)).toBe(before)
    expect(result.map((t) => t.title)).toEqual(['A1', 'A2', 'A0', 'B0', 'B1'])
  })

  it('存在しないタスクや列を指定したときは、そのまま返す', () => {
    expect(applyMove(columns, tasks, 999, { columnId: 2, position: 0 })).toBe(tasks)
    expect(applyMove(columns, tasks, A0.id, { columnId: 99, position: 0 })).toBe(tasks)
  })
})
