import type { Column, Task } from '../types'

export const columns: Column[] = [
  { id: 1, title: '未着手', position: 0, sortMode: 'MANUAL' },
  { id: 2, title: '進行中', position: 1, sortMode: 'MANUAL' },
  { id: 3, title: '完了', position: 2, sortMode: 'MANUAL' },
]

export function makeTask(overrides: Partial<Task> & Pick<Task, 'id' | 'title'>): Task {
  return {
    description: null,
    priority: 'MEDIUM',
    columnId: 1,
    columnTitle: '未着手',
    position: 0,
    dueDate: null,
    createdAt: '2026-11-27T07:09:20Z',
    updatedAt: '2026-11-27T07:09:20Z',
    ...overrides,
  }
}

export const tasks: Task[] = [
  makeTask({ id: 168, title: '要件定義書のレビュー', priority: 'HIGH', dueDate: '2026-11-29' }),
  makeTask({
    id: 169,
    title: 'レポートを提出する',
    priority: 'HIGH',
    columnId: 2,
    columnTitle: '進行中',
    dueDate: '2026-11-25',
  }),
  makeTask({
    id: 175,
    title: 'PostgreSQL を Docker で起動する',
    columnId: 3,
    columnTitle: '完了',
  }),
]
