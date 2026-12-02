import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board } from './components/Board'
import { columns, makeTask, tasks } from './test/fixtures'

/** Board に渡された、最新の props(ドラッグの代わりに、onMove を呼ぶために使う)。 */
let boardProps: ComponentProps<typeof Board>

vi.mock('./components/Board', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./components/Board')>()
  return {
    Board: (props: ComponentProps<typeof actual.Board>) => {
      boardProps = props
      return <actual.Board {...props} />
    },
  }
})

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

    // 最初の 1 回、検索の 1 回、期限の件数のための条件なしの 1 回。1 文字ごとには、呼ばない
    await waitFor(() => expect(taskUrls(fetchMock)).toHaveLength(3))
    const searchUrls = taskUrls(fetchMock).filter((u) => u.includes('?'))
    expect(searchUrls).toHaveLength(1)
    expect(new URL(searchUrls[0], 'http://localhost').searchParams.get('q')).toBe('レポート')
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

  describe('列ごとの並び替え(F-42)', () => {
    // 「未着手」の手動の並び: A低 → B高 → C中
    const a = makeTask({ id: 1, title: 'A低', position: 0, priority: 'LOW' })
    const b = makeTask({ id: 2, title: 'B高', position: 1, priority: 'HIGH' })
    const c = makeTask({ id: 3, title: 'C中', position: 2, priority: 'MEDIUM' })

    /** 「未着手」の列の、カードのタイトル(先頭の 2 文字)を、表示の順に返す。 */
    function todoTitles(): string[] {
      return within(screen.getByRole('region', { name: '未着手' }))
        .getAllByRole('listitem')
        .map((li) => (li.textContent ?? '').slice(0, 2))
    }

    /** 列の一覧に sortMode を付けて返す(保存された選択)。 */
    function columnsWith(todoSort: string) {
      return columns.map((col) => (col.id === 1 ? { ...col, sortMode: todoSort } : col))
    }

    it('保存されている選択のとおりに、起動したときから、並べて表示する(再読み込み後も残る)', async () => {
      fetchMock.mockImplementation((input: RequestInfo | URL) => {
        const url = String(input)
        if (url === '/api/columns') return Promise.resolve(jsonResponse(columnsWith('PRIORITY')))
        if (url === '/api/tasks') return Promise.resolve(jsonResponse([a, b, c]))
        return Promise.resolve(jsonResponse({}, 404))
      })
      render(<App />)
      await screen.findByText('B高')
      expect(todoTitles()).toEqual(['B高', 'C中', 'A低'])
      const todo = screen.getByRole('region', { name: '未着手' })
      expect(within(todo).getByRole('button', { name: '優先度順' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })

    it('ボタンを押すと、すぐ並び替わり、選択を PATCH で保存する。「手動」に戻すと、元の順番に戻る', async () => {
      fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url === '/api/columns') return Promise.resolve(jsonResponse(columnsWith('MANUAL')))
        if (url === '/api/tasks') return Promise.resolve(jsonResponse([a, b, c]))
        if (url === '/api/columns/1' && init?.method === 'PATCH') {
          const { sortMode } = JSON.parse(init.body as string) as { sortMode: string }
          return Promise.resolve(jsonResponse(columnsWith(sortMode)[0]))
        }
        return Promise.resolve(jsonResponse({}, 404))
      })
      const user = userEvent.setup()
      render(<App />)
      await screen.findByText('A低')
      expect(todoTitles()).toEqual(['A低', 'B高', 'C中'])

      const todo = screen.getByRole('region', { name: '未着手' })
      await user.click(within(todo).getByRole('button', { name: '優先度順' }))
      expect(todoTitles()).toEqual(['B高', 'C中', 'A低'])

      await user.click(within(todo).getByRole('button', { name: '手動' }))
      expect(todoTitles()).toEqual(['A低', 'B高', 'C中'])

      // 保存の呼び出し: 列 1 に、PATCH で、選んだ並び順を送った(2 回)
      const patches = fetchMock.mock.calls
        .filter((call) => (call[1] as RequestInit | undefined)?.method === 'PATCH')
        .map((call) => [String(call[0]), JSON.parse((call[1] as RequestInit).body as string)])
      expect(patches).toEqual([
        ['/api/columns/1', { sortMode: 'PRIORITY' }],
        ['/api/columns/1', { sortMode: 'MANUAL' }],
      ])
      // タスクの手動の順番(position)を変える呼び出し(移動 API や更新 API)は、していない
      expect(fetchMock.mock.calls.some((call) => String(call[0]).startsWith('/api/tasks/'))).toBe(
        false,
      )
    })

    it('保存に失敗したときは、エラーを表示して、列を取得し直し、元の選択に戻す', async () => {
      let patchFails = true
      fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url === '/api/columns') return Promise.resolve(jsonResponse(columnsWith('MANUAL')))
        if (url === '/api/tasks') return Promise.resolve(jsonResponse([a, b, c]))
        if (url === '/api/columns/1' && init?.method === 'PATCH') {
          return Promise.resolve(jsonResponse({}, patchFails ? 500 : 200))
        }
        return Promise.resolve(jsonResponse({}, 404))
      })
      const user = userEvent.setup()
      render(<App />)
      await screen.findByText('A低')

      const todo = screen.getByRole('region', { name: '未着手' })
      await user.click(within(todo).getByRole('button', { name: '期限順' }))
      patchFails = false

      expect(await screen.findByRole('alert')).toHaveTextContent('保存できませんでした')
      // 列を取得し直したので、保存されている選択(手動)に戻る
      await waitFor(() =>
        expect(within(todo).getByRole('button', { name: '手動' })).toHaveAttribute(
          'aria-pressed',
          'true',
        ),
      )
      expect(todoTitles()).toEqual(['A低', 'B高', 'C中'])
    })
  })

  describe('画面の改善(F-07 ほか)', () => {
    it('取得できるまでは「読み込み中…」を表示する', async () => {
      render(<App />)
      expect(screen.getByText('読み込み中…')).toBeInTheDocument()
      expect(await screen.findByText('要件定義書のレビュー')).toBeInTheDocument()
      expect(screen.queryByText('読み込み中…')).not.toBeInTheDocument()
    })

    it('期限切れの件数を押すと、そのカードだけを表示し、もう一度押すと戻る', async () => {
      const late = makeTask({ id: 1, title: '遅れている', dueDate: '2000-01-01' })
      const done = makeTask({ id: 2, title: '終わった', dueDate: '2000-01-01', columnId: 3 })
      const other = makeTask({ id: 3, title: '予定なし', position: 1 })
      fetchMock.mockImplementation((input: RequestInfo | URL) =>
        Promise.resolve(
          jsonResponse(String(input) === '/api/columns' ? columns : [late, other, done]),
        ),
      )
      const user = userEvent.setup()
      render(<App />)
      const button = await screen.findByRole('button', { name: '期限切れ 1件' })

      await user.click(button)
      expect(screen.getByText('遅れている')).toBeInTheDocument()
      expect(screen.queryByText('予定なし')).not.toBeInTheDocument()
      expect(screen.queryByText('終わった')).not.toBeInTheDocument()
      expect(screen.getByText(/全 3 件中 1 件を表示/)).toBeInTheDocument()

      await user.click(button)
      expect(screen.getByText('予定なし')).toBeInTheDocument()
    })

    it('「絞り込みを解除」で、絞り込みをまとめて解除する', async () => {
      const user = userEvent.setup()
      render(<App />)
      await screen.findByText('要件定義書のレビュー')
      await user.selectOptions(screen.getByLabelText('優先度'), 'HIGH')

      await user.click(screen.getByRole('button', { name: '絞り込みを解除' }))

      expect(screen.getByLabelText('優先度')).toHaveValue('ALL')
      expect(screen.queryByText(/並べ替えできません/)).not.toBeInTheDocument()
    })

    it('検索の「×」で、検索語を消せる', async () => {
      const user = userEvent.setup()
      render(<App />)
      await user.type(screen.getByLabelText('タイトルで検索'), 'レポート')
      await user.click(screen.getByRole('button', { name: '検索をクリア' }))
      expect(screen.getByLabelText('タイトルで検索')).toHaveValue('')
    })

    it('削除に成功すると、メッセージを表示する', async () => {
      fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }))
        return Promise.resolve(jsonResponse(String(input) === '/api/columns' ? columns : tasks))
      })
      const user = userEvent.setup()
      render(<App />)
      const card = (await screen.findByText('要件定義書のレビュー')).closest('li')!
      await user.click(within(card).getByRole('button', { name: 'タスクを削除' }))
      await user.click(screen.getByRole('button', { name: '削除する' }))
      expect(await screen.findByText('タスクを削除しました')).toBeInTheDocument()
    })
  })

  describe('カードの移動の保存(F-30)', () => {
    it('保存に失敗したときのエラーは、一覧を取得し直したあとも、消えない', async () => {
      fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url === '/api/columns') return Promise.resolve(jsonResponse(columns))
        if (init?.method === 'PATCH') return Promise.resolve(jsonResponse({}, 500))
        if (url === '/api/tasks') return Promise.resolve(jsonResponse(tasks))
        return Promise.resolve(jsonResponse({}, 404))
      })
      render(<App />)
      await screen.findByText('要件定義書のレビュー')

      // ドラッグは、テスト環境(jsdom)で再現できないため、Board の onMove を、直接呼ぶ
      act(() => boardProps.onMove!(tasks[0].id, { columnId: 3, position: 0 }))

      await waitFor(() =>
        expect(taskUrls(fetchMock).filter((u) => u === '/api/tasks')).toHaveLength(2),
      )
      // 取得し直した結果が、画面に反映されるのを待つ
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
      expect(screen.getByRole('alert')).toHaveTextContent('保存できませんでした')
    })
  })

  describe('タスクの削除(F-03)', () => {
    const target = tasks[0] // 「要件定義書のレビュー」(id 168)

    /** DELETE の応答を、指定して、モックを作る。成功(204)のあとは、一覧から、そのタスクを外して返す。 */
    function mockDelete(deleteStatus: number) {
      let deleted = false
      fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url === '/api/columns') return Promise.resolve(jsonResponse(columns))
        if (url === `/api/tasks/${target.id}` && init?.method === 'DELETE') {
          if (deleteStatus === 204) deleted = true
          return Promise.resolve(new Response(null, { status: deleteStatus }))
        }
        if (url === '/api/tasks') {
          return Promise.resolve(jsonResponse(deleted ? tasks.slice(1) : tasks))
        }
        return Promise.resolve(jsonResponse({}, 404))
      })
    }

    const deleteCalls = () =>
      fetchMock.mock.calls.filter((c) => (c[1] as RequestInit | undefined)?.method === 'DELETE')

    /** 「要件定義書のレビュー」のカードの「×」を押す。 */
    async function clickCardDelete(user: ReturnType<typeof userEvent.setup>) {
      const card = (await screen.findByText('要件定義書のレビュー')).closest('li')!
      await user.click(within(card).getByRole('button', { name: 'タスクを削除' }))
    }

    it('カードの「×」を押すと、確認が出て、「キャンセル」では、何も削除されない', async () => {
      mockDelete(204)
      const user = userEvent.setup()
      render(<App />)
      await clickCardDelete(user)

      const confirm = screen.getByRole('alertdialog', { name: 'タスクの削除の確認' })
      expect(confirm).toHaveTextContent('要件定義書のレビュー')
      await user.click(within(confirm).getByRole('button', { name: 'キャンセル' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.getByText('要件定義書のレビュー')).toBeInTheDocument()
      expect(deleteCalls()).toHaveLength(0)
    })

    it('「削除する」を押すと、DELETE を送り、カードが消えて、一覧を取得し直す', async () => {
      mockDelete(204)
      const user = userEvent.setup()
      render(<App />)
      await clickCardDelete(user)
      await user.click(screen.getByRole('button', { name: '削除する' }))

      await waitFor(() =>
        expect(screen.queryByText('要件定義書のレビュー')).not.toBeInTheDocument(),
      )
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(deleteCalls()).toHaveLength(1)
      expect(String(deleteCalls()[0][0])).toBe('/api/tasks/168')
      // 最初の取得のあと、削除のあとに、もう一度、取得している
      expect(taskUrls(fetchMock).filter((u) => u === '/api/tasks')).toHaveLength(2)
      // ほかのカードは、残っている
      expect(screen.getByText('レポートを提出する')).toBeInTheDocument()
    })

    it('カードの「×」は、詳細ダイアログを開かない', async () => {
      mockDelete(204)
      const user = userEvent.setup()
      render(<App />)
      await clickCardDelete(user)
      expect(screen.queryByRole('dialog', { name: 'タスクを編集' })).not.toBeInTheDocument()
    })

    it('詳細ダイアログの「削除」から削除すると、確認のあとに、両方のダイアログが閉じる', async () => {
      mockDelete(204)
      const user = userEvent.setup()
      render(<App />)
      await user.click(await screen.findByRole('button', { name: /要件定義書のレビュー/ }))
      const edit = screen.getByRole('dialog', { name: 'タスクを編集' })
      await user.click(within(edit).getByRole('button', { name: '削除' }))

      // 確認が、詳細ダイアログの上に出る。「キャンセル」では、詳細ダイアログに戻る
      await user.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'キャンセル' }),
      )
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.getByRole('dialog', { name: 'タスクを編集' })).toBeInTheDocument()
      expect(deleteCalls()).toHaveLength(0)

      await user.click(within(edit).getByRole('button', { name: '削除' }))
      await user.click(screen.getByRole('button', { name: '削除する' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      await waitFor(() =>
        expect(screen.queryByText('要件定義書のレビュー')).not.toBeInTheDocument(),
      )
      expect(deleteCalls()).toHaveLength(1)
    })

    it('削除に失敗したときは、確認ダイアログにエラーを出し、カードは残る', async () => {
      mockDelete(500)
      const user = userEvent.setup()
      render(<App />)
      await clickCardDelete(user)
      await user.click(screen.getByRole('button', { name: '削除する' }))

      const confirm = await screen.findByRole('alertdialog')
      expect(await within(confirm).findByRole('alert')).toHaveTextContent('削除できませんでした')
      expect(screen.getByText('要件定義書のレビュー')).toBeInTheDocument()
    })

    it('すでに削除されていた(404)ときは、確認を閉じて、一覧を取得し直す', async () => {
      mockDelete(404)
      const user = userEvent.setup()
      render(<App />)
      await clickCardDelete(user)
      await user.click(screen.getByRole('button', { name: '削除する' }))

      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      await waitFor(() =>
        expect(taskUrls(fetchMock).filter((u) => u === '/api/tasks')).toHaveLength(2),
      )
    })

    it('サーバーに接続できないときは、そのように表示する', async () => {
      fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url === '/api/columns') return Promise.resolve(jsonResponse(columns))
        if (init?.method === 'DELETE') return Promise.reject(new TypeError('Failed to fetch'))
        if (url === '/api/tasks') return Promise.resolve(jsonResponse(tasks))
        return Promise.resolve(jsonResponse({}, 404))
      })
      const user = userEvent.setup()
      render(<App />)
      await clickCardDelete(user)
      await user.click(screen.getByRole('button', { name: '削除する' }))

      const confirm = await screen.findByRole('alertdialog')
      expect(await within(confirm).findByRole('alert')).toHaveTextContent(
        'サーバーに接続できません',
      )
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
