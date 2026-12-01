import type { MoveTarget } from './dnd'
import type { Column, NewTask, PriorityFilter, SortMode, Task } from './types'

/** サーバーが返した、入力エラー 1 件(どの項目が、なぜ)。 */
export interface FieldError {
  field: string
  message: string
}

/**
 * API の呼び出しの失敗。
 * - network: サーバーに接続できない
 * - validation: 入力が正しくない(400)。fieldErrors に、項目ごとの理由が入る
 * - notFound: 対象が見つからない(404。すでに削除されていた、など)
 * - server: サーバーが、そのほかのエラーを返した
 */
export class ApiError extends Error {
  readonly kind: 'network' | 'validation' | 'notFound' | 'server'
  readonly fieldErrors: FieldError[]

  constructor(
    kind: 'network' | 'validation' | 'notFound' | 'server',
    message: string,
    fieldErrors: FieldError[] = [],
  ) {
    super(message)
    this.kind = kind
    this.fieldErrors = fieldErrors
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

/**
 * 本文つきのリクエスト(POST・PUT・PATCH)を送り、返ってきた JSON(T 型)を受け取る。
 * 登録・更新・移動・並び順の選択の更新で、共通の処理。
 * 入力が正しくないとき(400)は、kind が validation の ApiError を投げる。
 */
async function sendJson<T>(
  method: 'POST' | 'PUT' | 'PATCH',
  url: string,
  body: unknown,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError('network', 'サーバーに接続できません')
  }
  if (response.status === 400) {
    const data = (await response.json().catch(() => null)) as {
      message?: string
      errors?: FieldError[]
    } | null
    throw new ApiError(
      'validation',
      data?.message ?? '入力内容に誤りがあります',
      data?.errors ?? [],
    )
  }
  if (!response.ok) {
    throw new ApiError('server', `サーバーがエラーを返しました(${response.status})`)
  }
  return (await response.json()) as T
}

/**
 * タスクを登録する(POST /api/tasks)。成功すると、登録したタスクを返す。
 * 説明と期限は、未入力(空の文字列)のとき、送らない。
 */
export function createTask(input: NewTask): Promise<Task> {
  const body: Record<string, unknown> = {
    title: input.title,
    priority: input.priority,
    columnId: input.columnId,
  }
  if (input.description.trim() !== '') body.description = input.description
  if (input.dueDate !== '') body.dueDate = input.dueDate
  return sendJson<Task>('POST', '/api/tasks', body)
}

/**
 * タスクを移動する(PATCH /api/tasks/{id}/move)。ドラッグ&ドロップでの並べ替えに使う。
 * columnId の列の、position の位置(0 が先頭。動かすタスク自身を除いた並びの中での位置)に入れる。
 * サーバーが、影響する列の並び順を、0 から振り直して、保存する。
 */
export function moveTask(id: number, target: MoveTarget): Promise<Task> {
  return sendJson<Task>('PATCH', `/api/tasks/${id}/move`, target)
}

/**
 * 列ごとの並び順の選択を、保存する(PATCH /api/columns/{id}。F-42)。更新後の列を返す。
 * 選択は、表示の並び替えだけに使われる。カードの手動の並び順(position)は、変わらない。
 */
export function updateColumnSortMode(columnId: number, sortMode: SortMode): Promise<Column> {
  return sendJson<Column>('PATCH', `/api/columns/${columnId}`, { sortMode })
}

/**
 * タスクを削除する(DELETE /api/tasks/{id}。F-03)。物理削除で、元に戻せない。成功すると、204(本文なし)。
 * すでに削除されていたとき(404)は、kind が notFound の ApiError を投げる。
 */
export async function deleteTask(id: number): Promise<void> {
  let response: Response
  try {
    response = await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
  } catch {
    throw new ApiError('network', 'サーバーに接続できません')
  }
  if (response.status === 404) {
    throw new ApiError('notFound', 'タスクが見つかりません')
  }
  if (!response.ok) {
    throw new ApiError('server', `サーバーがエラーを返しました(${response.status})`)
  }
}

/**
 * タスクの内容を更新する(PUT /api/tasks/{id})。PUT は、丸ごと置き換える方式なので、全項目を送る。
 * 説明と期限は、未入力(空の文字列)のとき、null を送って、空にする。
 * columnId を変えると、ステータスの変更になる(移動先の列の末尾に入る)。
 */
export function updateTask(id: number, input: NewTask): Promise<Task> {
  return sendJson<Task>('PUT', `/api/tasks/${id}`, {
    title: input.title,
    description: input.description.trim() === '' ? null : input.description,
    priority: input.priority,
    dueDate: input.dueDate === '' ? null : input.dueDate,
    columnId: input.columnId,
  })
}
