/**
 * Netlify の定期実行（Scheduled Functions）。1日1回、確認されないまま30日たった会員登録を消す。
 * 本体の処理はアプリ側の API（/api/members/cleanup-unconfirmed）にあり、ここはそれを呼ぶだけ。
 * 定期実行は本番（Published）のデプロイでだけ動く。合言葉は PAYLOAD_SECRET から作る（src/lib/memberCleanup.ts）。
 */
import { cleanupToken } from '../../src/lib/memberCleanup'

const cleanupUnconfirmedMembers = async () => {
  const base = process.env.NEXT_PUBLIC_SERVER_URL || process.env.URL
  const token = cleanupToken()
  if (!base || !token) {
    console.error('[cleanup-unconfirmed-members] NEXT_PUBLIC_SERVER_URL か PAYLOAD_SECRET が設定されていません。')
    return new Response('not configured', { status: 500 })
  }
  const res = await fetch(new URL('/api/members/cleanup-unconfirmed', base), {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(25_000),
  })
  const body = await res.text()
  console.log(`[cleanup-unconfirmed-members] ${res.status} ${body}`)
  return new Response(null, { status: res.ok ? 200 : 502 })
}

export default cleanupUnconfirmedMembers

export const config = { schedule: '@daily' }
