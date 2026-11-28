import { isOverdue, todayString } from './date'

describe('date', () => {
  it('todayString は、2026-11-28 の形式で、月と日を 2 桁にそろえる', () => {
    expect(todayString(new Date(2026, 10, 28))).toBe('2026-11-28')
    expect(todayString(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('isOverdue は、期限が今日より前のときだけ true', () => {
    expect(isOverdue('2026-11-27', '2026-11-28')).toBe(true)
    expect(isOverdue('2026-11-28', '2026-11-28')).toBe(false)
    expect(isOverdue('2026-11-29', '2026-11-28')).toBe(false)
    expect(isOverdue(null, '2026-11-28')).toBe(false)
  })
})
