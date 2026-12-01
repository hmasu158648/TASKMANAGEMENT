import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { columns, makeTask, tasks } from './test/fixtures'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** 呼ばれた URL のうち、タスクの API(/api/tasks)だけを、順に取り出す。 */
function taskUrls(fetchMock: ReturnType<typeof vi.fn>): string[] {
  return fetchMock.mock.calls
    .map((call) => String(call[0]))
    .filter((u) => u.startsWith('/api/tasks'))
}

describe('App', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/columns') return Promise.resolve(jsonResponse(columns))
      if (url === '/api/tasks') return Promise.resolve(jsonResponse(tasks))
      if (url.startsWith('/api/tasks?')) return Promise.resolve(jsonResponse([tasks[1]]))
      return Promise.resolve(jsonResponse({}, 404))
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('最初に、列とタスクを取得して、ボードに表示する', async () => {
    render(<App />)
    expect(await screen.findByRole('region', { name: '未着手' })).toBeInTheDocument()
    expect(await screen.findByText('要件定義書のレビュー')).toBeInTheDocument()
    expect(screen.getByText('レポートを提出する')).toBeInTheDocument()
    expect(taskUrls(fetchMock)).toEqual(['/api/tasks'])
  })

  it('検索・絞り込み中は、並べ替えできないことを案内する', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('要件定義書のレビュー')
    expect(screen.queryByText(/並べ替えできません/)).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('優先度'), 'HIGH')

    expect(await screen.findByText(/並べ替えできません/)).toBeInTheDocument()
  })

  it('検索語を入れると、入力が止まってから、q を付けて API を呼ぶ', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('要件定義書のレビュー')

    await user.type(screen.getByLabelText('タイトルで検索'), 'レポート')

    await waitFor(() => expect(taskUrls(fetchMock)).toHaveLength(2))
    // 1 文字ごとには、呼ばない(最初の 1 回と、検索の 1 回だけ)
    const [, searchUrl] = taskUrls(fetchMock)
    expect(new URL(searchUrl, 'http://localhost').searchParams.get('q')).toBe('レポート')
    expect(await screen.findByText('レポートを提出する')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('要件定義書のレビュー')).not.toBeInTheDocument())
  })

  it('優先度を選ぶと、priority を付けて API を呼ぶ', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('要件定義書のレビュー')

    await user.selectOptions(screen.getByLabelText('優先度'), 'HIGH')

    await waitFor(() => expect(taskUrls(fetchMock)).toContain('/api/tasks?priority=HIGH'))
  })

  it('列の「＋タスク追加」から登録すると、一覧を取得し直して、新しいカードを表示する', async () => {
    const created = makeTask({ id: 300, title: '新しく登録したカード', columnId: 2 })
    let registered = false
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/columns') return Promise.resolve(jsonResponse(columns))
      if (url === '/api/tasks' && init?.method === 'POST') {
        registered = true
        return Promise.resolve(jsonResponse(created, 201))
      }
      if (url === '/api/tasks') {
        return Promise.resolve(jsonResponse(registered ? [...tasks, created] : tasks))
      }
      return Promise.resolve(jsonResponse({}, 404))
    })
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('要件定義書のレビュー')
    expect(screen.queryByText('新しく登録したカード')).not.toBeInTheDocument()

    const column = screen.getByRole('region', { name: '進行中' })
    await user.click(within(column).getByRole('button', { name: '＋タスク追加' }))
    // 検索ボックス(タイトルで検索)と区別するため、ダイアログの中で探す
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/タイトル/), '新しく登録したカード')
    await user.click(within(dialog).getByRole('button', { name: '保存' }))

    // ダイアログが閉じ、一覧を取得し直して、新しいカードが、その列に出る
    expect(await within(column).findByText('新しく登録したカード')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const body = JSON.parse(
      (
        fetchMock.mock.calls.find(
          (c) => (c[1] as RequestInit | undefined)?.method === 'POST',
        )![1] as RequestInit
      ).body as string,
    )
    expect(body).toMatchObject({ title: '新しく登録したカード', columnId: 2 })
  })

  it('カードをクリックして、内容とステータスを変えて保存すると、ボードに反映される', async () => {
    const original = tasks[0] // 「要件定義書のレビュー」(未着手・優先度 高)
    let saved = false
    const updated = {
      ...original,
      title: '要件定義書のレビュー(済み)',
      columnId: 3,
      columnTitle: '完了',
    }
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/columns') return Promise.resolve(jsonResponse(columns))
      if (url === `/api/tasks/${original.id}` && init?.method === 'PUT') {
        saved = true
        return Promise.resolve(jsonResponse(updated))
      }
      if (url === '/api/tasks') {
        return Promise.resolve(jsonResponse(saved ? [updated, ...tasks.slice(1)] : tasks))
      }
      return Promise.resolve(jsonResponse({}, 404))
    })
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /要件定義書のレビュー/ }))

    // 詳細ダイアログが開き、現在の内容が入っている
    const dialog = screen.getByRole('dialog', { name: 'タスクを編集' })
    expect(within(dialog).getByLabelText(/タイトル/)).toHaveValue('要件定義書のレビュー')
    await user.clear(within(dialog).getByLabelText(/タイトル/))
    await user.type(within(dialog).getByLabelText(/タイトル/), '要件定義書のレビュー(済み)')
    await user.selectOptions(within(dialog).getByLabelText(/ステータス/), '3')
    await user.click(within(dialog).getByRole('button', { name: '保存' }))

    // ダイアログが閉じ、一覧を取得し直して、「完了」の列に、新しいタイトルで出る
    const done = screen.getByRole('region', { name: '完了' })
    expect(await within(done).findByText('要件定義書のレビュー(済み)')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const put = fetchMock.mock.calls.find(
      (c) => (c[1] as RequestInit | undefined)?.method === 'PUT',
    )!
    expect(JSON.parse((put[1] as RequestInit).body as string)).toMatchObject({
      title: '要件定義書のレビュー(済み)',
      columnId: 3,
      priority: 'HIGH',
    })
  })

  it('サーバーに接続できないときは、エラーを表示する', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')))
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('サーバーに接続できません')
  })

  it('サーバーがエラーを返したときは、エラーを表示する', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({}, 500)))
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('データを取得できませんでした')
  })
})
