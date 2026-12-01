import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, moveTask } from './api'
import { makeTask } from './test/fixtures'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('moveTask(PATCH /api/tasks/{id}/move)', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('移動先の列と位置を、PATCH で送り、移動後のタスクを受け取る', async () => {
    const moved = makeTask({ id: 168, title: '移動した', columnId: 2, position: 1 })
    fetchMock.mockResolvedValue(jsonResponse(moved))

    const result = await moveTask(168, { columnId: 2, position: 1 })

    expect(result).toEqual(moved)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/tasks/168/move')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ columnId: 2, position: 1 })
  })

  it('サーバーがエラー(404 など)を返したときは、server の ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 404))
    await expect(moveTask(999, { columnId: 1, position: 0 })).rejects.toMatchObject({
      kind: 'server',
    })
  })

  it('サーバーに接続できないときは、network の ApiError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const error = await moveTask(1, { columnId: 1, position: 0 }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).kind).toBe('network')
  })
})
