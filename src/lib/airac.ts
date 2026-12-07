/**
 * AIRACサイクル（28日周期）の番号を計算する。
 * 基準: AIRAC 2001 の発効日は 2020-01-02（UTC）。
 */
const EPOCH = Date.UTC(2020, 0, 2)
const CYCLE_MS = 28 * 24 * 60 * 60 * 1000

export const airacCycle = (date: Date): { ident: string; effective: Date } => {
  const n = Math.floor((date.getTime() - EPOCH) / CYCLE_MS)
  const effective = new Date(EPOCH + n * CYCLE_MS)
  const year = effective.getUTCFullYear()
  const startOfYear = Date.UTC(year, 0, 1)
  // その年の最初のサイクルの発効日
  const firstN = Math.ceil((startOfYear - EPOCH) / CYCLE_MS)
  const index = n - firstN + 1
  const ident = `${String(year % 100).padStart(2, '0')}${String(index).padStart(2, '0')}`
  return { ident, effective }
}

/** 確認日から一定期間が過ぎたか */
export const isStale = (checkedAt: string | Date | null | undefined, days = 365): boolean => {
  if (!checkedAt) return false
  const t = new Date(checkedAt).getTime()
  return Date.now() - t > days * 24 * 60 * 60 * 1000
}
