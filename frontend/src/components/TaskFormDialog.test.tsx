import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { columns, makeTask } from '../test/fixtures'
import { TaskFormDialog } from './TaskFormDialog'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** fetch の呼び出しのうち、body を JSON として読んだもの。 */
function sentBody(fetchMock: ReturnType<typeof vi.fn>): unknown {
  const init = fetchMock.mock.calls[0][1] as RequestInit
  return JSON.parse(init.body as string)
}

describe('TaskFormDialog(追加)', () => {
  const fetchMock = vi.fn()
  const onClose = vi.fn()
  const onSaved = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    render(
      <TaskFormDialog
        mode="create"
        columnId={2}
        columnTitle="進行中"
        onClose={onClose}
        onSaved={onSaved}
      />,
    )
  })

  afterEach(() => {
    fetchMock.mockReset()
    onClose.mockReset()
    onSaved.mockReset()
    vi.unstubAllGlobals()
  })

  it('入力欄と、追加先の列を表示する(優先度の初期値は、中)', () => {
    expect(screen.getByRole('dialog', { name: 'タスクを追加(進行中)' })).toBeInTheDocument()
    expect(screen.getByLabelText(/タイトル/)).toHaveValue('')
    expect(screen.getByLabelText('説明')).toHaveValue('')
    expect(screen.getByLabelText('優先度')).toHaveValue('MEDIUM')
    expect(screen.getByLabelText('期限')).toHaveValue('')
    // 追加のときは、ステータスの選択欄を出さない(追加先の列は、決まっている)
    expect(screen.queryByLabelText(/ステータス/)).not.toBeInTheDocument()
  })

  it('タイトルが空のときは、エラーを表示して、サーバーに送らない', async () => {
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '保存' }))
    expect(await screen.findByText('タイトルを入力してください')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('タイトルが空白だけでも、サーバーに送らない', async () => {
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), '   ')
    await user.click(screen.getByRole('button', { name: '保存' }))
    expect(await screen.findByText('タイトルを入力してください')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('保存すると、入力した内容を POST で送り、成功したら通知して閉じる', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makeTask({ id: 200, title: '資料を作る' }), 201))
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), '資料を作る')
    await user.type(screen.getByLabelText('説明'), '3 ページ')
    await user.selectOptions(screen.getByLabelText('優先度'), 'HIGH')
    await user.type(screen.getByLabelText('期限'), '2030-01-31')
    await user.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/tasks')
    expect(init.method).toBe('POST')
    expect(sentBody(fetchMock)).toEqual({
      title: '資料を作る',
      description: '3 ページ',
      priority: 'HIGH',
      dueDate: '2030-01-31',
      columnId: 2,
    })
  })

  it('説明と期限が未入力のときは、送らない', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makeTask({ id: 201, title: 'メモ' }), 201))
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), 'メモ')
    await user.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(sentBody(fetchMock)).toEqual({ title: 'メモ', priority: 'MEDIUM', columnId: 2 })
  })

  it('サーバーが入力エラー(400)を返したときは、その理由を表示して、入力を残す', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          message: '入力内容に誤りがあります',
          errors: [{ field: 'description', message: '説明は 2000 文字以内で入力してください' }],
        },
        400,
      ),
    )
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), '残る入力')
    await user.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByText('説明は 2000 文字以内で入力してください')).toBeInTheDocument()
    expect(screen.getByLabelText(/タイトル/)).toHaveValue('残る入力')
    expect(onSaved).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('保存に失敗したときは、「保存できませんでした」を表示して、入力を残す', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500))
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), '失敗する登録')
    await user.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByText('保存できませんでした')).toBeInTheDocument()
    expect(screen.getByLabelText(/タイトル/)).toHaveValue('失敗する登録')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('サーバーに接続できないときは、そのことを表示して、入力を残す', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), '接続できない')
    await user.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByText('サーバーに接続できません')).toBeInTheDocument()
    expect(screen.getByLabelText(/タイトル/)).toHaveValue('接続できない')
  })

  it('キャンセルで、送らずに閉じる', async () => {
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/タイトル/), 'やめる')
    await user.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('TaskFormDialog(編集)', () => {
  const fetchMock = vi.fn()
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const task = makeTask({
    id: 168,
    title: '要件定義書のレビュー',
    description: '機能要件を確認する',
    priority: 'HIGH',
    columnId: 1,
    columnTitle: '未着手',
    dueDate: '2026-11-29',
  })

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    render(
      <TaskFormDialog
        mode="edit"
        task={task}
        columns={columns}
        onClose={onClose}
        onSaved={onSaved}
      />,
    )
  })

  afterEach(() => {
    fetchMock.mockReset()
    onClose.mockReset()
    onSaved.mockReset()
    vi.unstubAllGlobals()
  })

  it('現在の内容を、入力欄に表示する', () => {
    expect(screen.getByRole('dialog', { name: 'タスクを編集' })).toBeInTheDocument()
    expect(screen.getByLabelText(/タイトル/)).toHaveValue('要件定義書のレビュー')
    expect(screen.getByLabelText('説明')).toHaveValue('機能要件を確認する')
    expect(screen.getByLabelText('優先度')).toHaveValue('HIGH')
    expect(screen.getByLabelText('期限')).toHaveValue('2026-11-29')
    expect(screen.getByLabelText(/ステータス/)).toHaveValue('1')
  })

  it('ステータスの選択肢は、すべての列で、作成・更新の日時も表示する', () => {
    const options = screen.getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(expect.arrayContaining(['未着手', '進行中', '完了']))
    expect(screen.getByText(/作成日時/)).toBeInTheDocument()
    expect(screen.getByText(/更新日時/)).toBeInTheDocument()
  })

  it('保存すると、全項目を PUT で送り、成功したら通知して閉じる', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...task, priority: 'LOW' }))
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText('優先度'), 'LOW')
    await user.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/tasks/168')
    expect(init.method).toBe('PUT')
    expect(sentBody(fetchMock)).toEqual({
      title: '要件定義書のレビュー',
      description: '機能要件を確認する',
      priority: 'LOW',
      dueDate: '2026-11-29',
      columnId: 1,
    })
  })

  it('ステータスを変えて保存すると、新しい列の ID を送る', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...task, columnId: 2 }))
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText(/ステータス/), '2')
    expect(screen.getByText('変更すると、移動先の列の末尾に入ります')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(sentBody(fetchMock)).toMatchObject({ columnId: 2 })
  })

  it('説明と期限を消して保存すると、null を送って、空にする', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...task, description: null, dueDate: null }))
    const user = userEvent.setup()
    await user.clear(screen.getByLabelText('説明'))
    await user.clear(screen.getByLabelText('期限'))
    await user.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(sentBody(fetchMock)).toMatchObject({ description: null, dueDate: null })
  })

  it('タイトルを空にすると、送らずに、エラーを表示する', async () => {
    const user = userEvent.setup()
    await user.clear(screen.getByLabelText(/タイトル/))
    await user.click(screen.getByRole('button', { name: '保存' }))
    expect(await screen.findByText('タイトルを入力してください')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('保存に失敗したときは、「保存できませんでした」を表示して、入力を残す', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 404))
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('説明'), '(追記)')
    await user.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByText('保存できませんでした')).toBeInTheDocument()
    expect(screen.getByLabelText('説明')).toHaveValue('機能要件を確認する(追記)')
    expect(onClose).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
