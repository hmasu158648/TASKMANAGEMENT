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
