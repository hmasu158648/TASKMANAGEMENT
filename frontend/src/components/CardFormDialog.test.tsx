import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CardFormDialog } from './CardFormDialog'
import { makeTask } from '../test/fixtures'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('CardFormDialog', () => {
  const fetchMock = vi.fn()
  const onClose = vi.fn()
  const onCreated = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    render(
      <CardFormDialog columnId={2} columnTitle="進行中" onClose={onClose} onCreated={onCreated} />,
    )
  })

  afterEach(() => {
    fetchMock.mockReset()
    onClose.mockReset()
    onCreated.mockReset()
    vi.unstubAllGlobals()
  })

  it('入力欄と、追加先の列を表示する(優先度の初期値は、中)', () => {
    expect(screen.getByRole('dialog', { name: 'タスクを追加(進行中)' })).toBeInTheDocument()
    expect(screen.getByLabelText(/タイトル/)).toHaveValue('')
    expect(screen.getByLabelText('説明')).toHaveValue('')
    expect(screen.getByLabelText('優先度')).toHaveValue('MEDIUM')
    expect(screen.getByLabelText('期限')).toHaveValue('')
  })

  it('タイトルが空のときは、エラーを表示して、サーバーに送らない', async () => {
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '保存' }))
    expect(await screen.findByText('タイトルを入力してください')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onCreated).not.toHaveBeenCalled()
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

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/tasks')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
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

    await waitFor(() => expect(onCreated).toHaveBeenCalled())
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(JSON.parse(init.body as string)).toEqual({
      title: 'メモ',
      priority: 'MEDIUM',
      columnId: 2,
    })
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
    expect(onCreated).not.toHaveBeenCalled()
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
