import type { Endpoint, PayloadRequest } from 'payload'
import { addDataAndFileToRequest } from 'payload'
import { generateExpiredPayloadCookie } from 'payload/shared'

import { activeMember, memberWithTier } from '../access'
import { getMembershipStage } from '../lib/env'
import { flyjpConfigured, signFlyjpToken } from '../lib/flyjp'
import { deleteUnconfirmedMembers, isValidCleanupToken } from '../lib/memberCleanup'
import { recordRead } from '../lib/membership'
import { clientIp, verifyTurnstile } from '../lib/turnstile'
import { memberDiscordEndpoints } from './memberDiscord'

const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

const readBody = async (req: PayloadRequest): Promise<Record<string, unknown>> => {
  await addDataAndFileToRequest(req)
  return (req.data ?? {}) as Record<string, unknown>
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 会員登録。ボット対策（Turnstile）と、規約・プライバシーポリシーへの同意を確認する */
const register: Endpoint = {
  path: '/register',
  method: 'post',
  handler: async (req) => {
    if (getMembershipStage() < 1) return json({ error: '現在、会員登録は受け付けていません。' }, 403)
    const body = await readBody(req)
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const displayName = String(body.displayName ?? '').trim()

    if (!(await verifyTurnstile(body.turnstileToken, { action: 'signup', ip: clientIp(req.headers) }))) return json({ error: 'ボット対策の確認に失敗しました。' }, 400)
    if (body.agree !== true) return json({ error: '利用規約とプライバシーポリシーへの同意が必要です。' }, 400)
    if (!EMAIL_RE.test(email) || email.length > 254) return json({ error: 'メールアドレスの形式が正しくありません。' }, 400)
    if (password.length < 10 || password.length > 128) return json({ error: 'パスワードは10文字以上にしてください。' }, 400)
    if (displayName.length < 2 || displayName.length > 20) return json({ error: '表示名は2〜20文字にしてください。' }, 400)
    if (body.ageConfirmed !== true) return json({ error: '年齢に関する確認が必要です。' }, 400)

    const existing = await req.payload.count({ collection: 'members', where: { email: { equals: email } }, overrideAccess: true })
    // 登録済みかどうかを外部に知らせない（アカウントの列挙を防ぐ）
    if (existing.totalDocs === 0) {
      await req.payload.create({
        collection: 'members',
        data: {
          email,
          password,
          displayName,
          tier: 'bronze',
          status: 'active',
          agreedTermsAt: new Date().toISOString(),
        },
        overrideAccess: true,
      })
    }
    return json({ ok: true, message: '確認メールを送りました。メール内のリンクを開いて登録を完了してください。' })
  },
}

/** 退会。パスワードの再入力を求め、個人情報を削除する */
const withdraw: Endpoint = {
  path: '/withdraw',
  method: 'post',
  handler: async (req) => {
    if (req.user?.collection !== 'members') return json({ error: 'ログインが必要です。' }, 401)
    const body = await readBody(req)
    const member = await req.payload.findByID({ collection: 'members', id: req.user.id, overrideAccess: true, depth: 0 })
    try {
      await req.payload.login({
        collection: 'members',
        data: { email: member.email, password: String(body.password ?? '') },
        overrideAccess: true,
      })
    } catch {
      return json({ error: 'パスワードが正しくありません。' }, 400)
    }
    // beforeDelete フックで、コメントの匿名化と関連データの削除を行う
    await req.payload.delete({ collection: 'members', id: member.id, overrideAccess: true })
    const cookie = generateExpiredPayloadCookie({
      collectionAuthConfig: req.payload.collections.members.config.auth,
      cookiePrefix: req.payload.config.cookiePrefix,
    }) as string
    return json({ ok: true }, 200, { 'Set-Cookie': cookie })
  },
}

/** 読了の記録（記事を10秒以上開く、または本文の半分までスクロール） */
const read: Endpoint = {
  path: '/reads',
  method: 'post',
  handler: async (req) => {
    const m = activeMember(req.user)
    if (!m) return json({ error: 'ログインが必要です。' }, 401)
    const body = await readBody(req)
    const postId = Number(body.postId)
    if (!Number.isInteger(postId)) return json({ error: 'invalid' }, 400)
    // 会員が読める公開済み記事だけを数える
    const post = await req.payload
      .findByID({ collection: 'posts', id: postId, overrideAccess: false, user: req.user, depth: 0 })
      .catch(() => null)
    if (!post || post._status !== 'published') return json({ error: 'not found' }, 404)
    await recordRead(req.payload, m.id, postId)
    return json({ ok: true })
  },
}

/** FlyJP用の短期トークン。ダイヤモンド会員だけ */
const flyjpToken: Endpoint = {
  path: '/flyjp-token',
  method: 'post',
  handler: async (req) => {
    const m = memberWithTier(req.user, 'diamond', 3)
    if (!m) return json({ error: 'FlyJPはダイヤモンド会員だけが利用できます。' }, 403)
    if (!flyjpConfigured()) return json({ error: 'FlyJPはまだ接続されていません。' }, 503)
    const { token, expiresAt } = await signFlyjpToken(m)
    return json({ token, expiresAt, url: process.env.FLYJP_URL })
  },
}

/** 確認されないまま30日たった会員登録の削除。Netlify の定期実行から呼ぶ（合言葉が必要） */
const cleanupUnconfirmed: Endpoint = {
  path: '/cleanup-unconfirmed',
  method: 'post',
  handler: async (req) => {
    if (!isValidCleanupToken(req.headers.get('authorization'))) return json({ error: 'forbidden' }, 403)
    const deleted = await deleteUnconfirmedMembers(req.payload)
    if (deleted) req.payload.logger.info({ msg: '確認されていない会員登録を削除しました', deleted })
    return json({ ok: true, deleted })
  },
}

export const memberEndpoints: Endpoint[] = [register, withdraw, read, flyjpToken, cleanupUnconfirmed, ...memberDiscordEndpoints]
