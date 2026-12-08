import { createHmac, timingSafeEqual } from 'node:crypto'

import type { Payload, Where } from 'payload'

/**
 * メールアドレスの確認をしないまま残った会員登録の削除。
 * 確認していない登録はログインできず、メールも届かないので、30日たったら消す（プライバシーポリシー「保存期間と削除」）。
 * Netlify の定期実行（netlify/functions/cleanup-unconfirmed-members.mts）から1日1回呼ばれる。
 */

export const UNCONFIRMED_RETENTION_DAYS = 30

/** 1回の実行で消す上限。多すぎるときは翌日に続きを消す */
const BATCH = 200

const DAY_MS = 86_400_000

export const unconfirmedWhere = (now: Date, days = UNCONFIRMED_RETENTION_DAYS): Where => ({
  and: [
    { or: [{ _verified: { equals: false } }, { _verified: { exists: false } }] },
    { createdAt: { less_than: new Date(now.getTime() - days * DAY_MS).toISOString() } },
  ],
})

export const deleteUnconfirmedMembers = async (payload: Payload, now = new Date()): Promise<number> => {
  const found = await payload.find({
    collection: 'members',
    where: unconfirmedWhere(now),
    limit: BATCH,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: {},
  })
  let deleted = 0
  for (const doc of found.docs) {
    // 1件ずつ消す（beforeDelete フックで関連データも片付く）。失敗しても残りは続ける
    try {
      await payload.delete({ collection: 'members', id: doc.id, overrideAccess: true })
      deleted++
    } catch (err) {
      payload.logger.error({ msg: '確認されていない会員登録の削除に失敗しました', id: doc.id, err: (err as Error)?.message })
    }
  }
  return deleted
}

/**
 * 定期実行から呼ぶときの合言葉。PAYLOAD_SECRET から作るので、新しい環境変数は要らない。
 * PAYLOAD_SECRET そのものは送らない。
 */
export const cleanupToken = (secret = process.env.PAYLOAD_SECRET): string | null =>
  secret ? createHmac('sha256', secret).update('cron:cleanup-unconfirmed-members').digest('hex') : null

export const isValidCleanupToken = (header: string | null): boolean => {
  const expected = cleanupToken()
  const given = header?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
  if (!expected || !given) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}
