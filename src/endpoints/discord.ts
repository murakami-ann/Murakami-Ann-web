import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { Endpoint, PayloadRequest } from 'payload'
import { getFieldsToSign, jwtSign } from 'payload'
import { generatePayloadCookie, parseCookies } from 'payload/shared'

import { serverURL } from '../lib/env'
import { hashDiscordId } from '../lib/discord'

const STATE_COOKIE = 'mk_discord_state'
const redirectUri = () => `${serverURL}/api/users/discord/callback`

const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

const stateCookie = (value: string, maxAge: number) =>
  `${STATE_COOKIE}=${value}; Path=/api/users/discord; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
    process.env.NODE_ENV === 'production' ? '; Secure' : ''
  }`

const fail = (reason: string) => redirect(`/admin/login?discord=${encodeURIComponent(reason)}`, [stateCookie('', 0)])

/**
 * Payload標準のセッションを発行する（ログイン処理と同じ形式のJWTとセッション）。
 * Discordのアクセストークンやプロフィールは保存しない。
 */
export const issueStaffSession = async (req: PayloadRequest, userId: number | string) => {
  const collection = req.payload.collections.users
  const collectionConfig = collection.config
  const user = (await req.payload.db.findOne({
    collection: 'users',
    where: { id: { equals: userId } },
    req,
  })) as Record<string, unknown> & { id: number | string; email: string; sessions?: unknown[] }

  let sid: string | undefined
  if (collectionConfig.auth.useSessions) {
    sid = crypto.randomUUID()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + collectionConfig.auth.tokenExpiration * 1000)
    const sessions = ((user.sessions ?? []) as { expiresAt: string | Date }[]).filter(
      (s) => new Date(s.expiresAt) > now,
    )
    sessions.push({ id: sid, createdAt: now, expiresAt } as never)
    await req.payload.db.updateOne({
      id: user.id,
      collection: 'users',
      data: { sessions, updatedAt: null } as never,
      req,
      returning: false,
    })
  }
  const fieldsToSign = getFieldsToSign({ collectionConfig, email: user.email, sid, user: user as never })
  const { token } = await jwtSign({
    fieldsToSign,
    secret: req.payload.secret,
    tokenExpiration: collectionConfig.auth.tokenExpiration,
  })
  return generatePayloadCookie({
    collectionAuthConfig: collectionConfig.auth,
    cookiePrefix: req.payload.config.cookiePrefix,
    token,
  }) as string
}

export const discordEndpoints: Endpoint[] = [
  {
    path: '/discord/login',
    method: 'get',
    handler: async () => {
      const clientId = process.env.DISCORD_CLIENT_ID
      if (!clientId || !process.env.DISCORD_CLIENT_SECRET || !process.env.DISCORD_ID_HMAC_SECRET) {
        return fail('not_configured')
      }
      const state = randomBytes(24).toString('base64url')
      const url = new URL('https://discord.com/oauth2/authorize')
      url.searchParams.set('client_id', clientId)
      url.searchParams.set('response_type', 'code')
      url.searchParams.set('redirect_uri', redirectUri())
      // identify だけを要求する。メールアドレスやサーバー一覧は取得しない
      url.searchParams.set('scope', 'identify')
      url.searchParams.set('state', state)
      url.searchParams.set('prompt', 'none')
      return redirect(url.toString(), [stateCookie(state, 600)])
    },
  },
  {
    path: '/discord/callback',
    method: 'get',
    handler: async (req) => {
      const url = new URL(req.url!, serverURL)
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state') ?? ''
      const expected = parseCookies(req.headers).get(STATE_COOKIE) ?? ''
      if (
        !code ||
        !state ||
        state.length !== expected.length ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(expected))
      ) {
        return fail('invalid_state')
      }

      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.DISCORD_CLIENT_ID!,
          client_secret: process.env.DISCORD_CLIENT_SECRET!,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri(),
        }),
      })
      if (!tokenRes.ok) return fail('token_exchange')
      const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string }
      if (!accessToken) return fail('token_exchange')

      const meRes = await fetch('https://discord.com/api/users/@me', {
        headers: { authorization: `Bearer ${accessToken}` },
      })
      if (!meRes.ok) return fail('profile')
      const { id: discordId } = (await meRes.json()) as { id?: string }
      if (!discordId) return fail('profile')

      // 許可リスト（スタッフに登録済みのハッシュ）と照合する
      const hash = hashDiscordId(discordId)
      const found = await req.payload.find({
        collection: 'users',
        where: { discordIdHash: { equals: hash } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        req,
      })
      const staff = found.docs[0]
      if (!staff) {
        req.payload.logger.warn({ msg: 'Discordログイン: 許可されていないアカウント' })
        return fail('not_allowed')
      }
      if (staff.lockUntil && new Date(staff.lockUntil) > new Date()) return fail('locked')

      const cookie = await issueStaffSession(req, staff.id)
      return redirect(`${serverURL}/admin`, [cookie, stateCookie('', 0)])
    },
  },
]
