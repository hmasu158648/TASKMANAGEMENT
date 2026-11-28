import type { Column, PriorityFilter, Task } from './types'

/**
 * API の呼び出しの失敗。
 * - network: サーバーに接続できない
 * - server: サーバーが、エラーを返した(200 以外)
 */
export class ApiError extends Error {
  readonly kind: 'network' | 'server'

  constructor(kind: 'network' | 'server', message: string) {
    super(message)
    this.kind = kind
  }
}

async function getJson<T>(url: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw new ApiError('network', 'サーバーに接続できません')
  }
  if (!response.ok) {
    throw new ApiError('server', `サーバーがエラーを返しました(${response.status})`)
  }
  return (await response.json()) as T
}

/** 列の一覧(並び順どおり)。 */
export function fetchColumns(): Promise<Column[]> {
  return getJson<Column[]>('/api/columns')
}

export interface TaskQuery {
  /** タイトルの検索語。空なら、絞り込まない(F-40)。 */
  q: string
  /** 優先度。ALL なら、絞り込まない(F-41)。 */
  priority: PriorityFilter
}

/** タスクの一覧(列の並び順 → 列の中の並び順)。 */
export function fetchTasks({ q, priority }: TaskQuery): Promise<Task[]> {
  const params = new URLSearchParams()
  if (q.trim() !== '') params.set('q', q.trim())
  if (priority !== 'ALL') params.set('priority', priority)
  const query = params.toString()
  return getJson<Task[]>(query === '' ? '/api/tasks' : `/api/tasks?${query}`)
}
