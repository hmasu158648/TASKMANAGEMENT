/** 今日の日付を、「2026-11-28」の形式で返す(この PC の時刻で)。 */
export function todayString(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** 期限切れか(期限が、今日より前)。同じ形式の文字列なので、文字の比較で足りる。 */
export function isOverdue(dueDate: string | null, today: string): boolean {
  return dueDate !== null && dueDate < today
}

/** 「期限が近い」とする日数。今日から、この日数後まで(F-06)。 */
export const SOON_DAYS = 3

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

/** 日付(2026-11-28 の形式)を、時差の影響を受けない形(UTC の 0 時)にする。 */
function toUtc(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

/** 今日から期限までの日数。過ぎていれば、負の数。 */
export function daysUntil(dueDate: string, today: string): number {
  return Math.round((toUtc(dueDate).getTime() - toUtc(today).getTime()) / 86_400_000)
}

/**
 * 期限の状態。overdue: 期限切れ(F-05)、soon: 期限が近い(F-06)、later: まだ先、none: 期限なし。
 * 完了したタスク(done)は、期限切れにも、近いにも、しない。
 */
export type DueStatus = 'overdue' | 'soon' | 'later' | 'none'

export function dueStatus(dueDate: string | null, today: string, done = false): DueStatus {
  if (dueDate === null) return 'none'
  if (done) return 'later'
  if (isOverdue(dueDate, today)) return 'overdue'
  return daysUntil(dueDate, today) <= SOON_DAYS ? 'soon' : 'later'
}

/** 期限の表示文。例: 「12/4(金)・あと2日」。年が今年と違うときは、年も表示する。 */
export function formatDue(dueDate: string, today: string, done = false): string {
  const date = toUtc(dueDate)
  const year = dueDate.slice(0, 4) === today.slice(0, 4) ? '' : `${date.getUTCFullYear()}/`
  const base = `${year}${date.getUTCMonth() + 1}/${date.getUTCDate()}(${WEEKDAYS[date.getUTCDay()]})`
  const status = dueStatus(dueDate, today, done)
  const days = daysUntil(dueDate, today)
  if (status === 'overdue') return `${base}・${-days}日超過(期限切れ)`
  if (status !== 'soon') return base
  if (days === 0) return `${base}・今日`
  return days === 1 ? `${base}・明日` : `${base}・あと${days}日`
}
