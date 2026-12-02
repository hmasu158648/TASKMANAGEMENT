import { dueStatus, formatDue, isOverdue, todayString } from './date'

describe('date', () => {
  it('todayString は、2026-11-28 の形式で、月と日を 2 桁にそろえる', () => {
    expect(todayString(new Date(2026, 10, 28))).toBe('2026-11-28')
    expect(todayString(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('dueStatus は、3 日後までを「近い」とし、完了は警告しない', () => {
    expect(dueStatus('2026-11-27', '2026-11-28')).toBe('overdue')
    expect(dueStatus('2026-11-28', '2026-11-28')).toBe('soon')
    expect(dueStatus('2026-12-01', '2026-11-28')).toBe('soon')
    expect(dueStatus('2026-12-02', '2026-11-28')).toBe('later')
    expect(dueStatus('2026-11-27', '2026-11-28', true)).toBe('later')
    expect(dueStatus(null, '2026-11-28')).toBe('none')
  })

  it('formatDue は、曜日と残り日数を付け、年が違えば年も表示する', () => {
    expect(formatDue('2026-12-01', '2026-11-28')).toBe('12/1(火)・あと3日')
    expect(formatDue('2027-01-05', '2026-11-28')).toBe('2027/1/5(火)')
  })

  it('isOverdue は、期限が今日より前のときだけ true', () => {
    expect(isOverdue('2026-11-27', '2026-11-28')).toBe(true)
    expect(isOverdue('2026-11-28', '2026-11-28')).toBe(false)
    expect(isOverdue('2026-11-29', '2026-11-28')).toBe(false)
    expect(isOverdue(null, '2026-11-28')).toBe(false)
  })
})
