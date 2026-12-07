import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { Endpoint } from 'payload'
import { parseCookies } from 'payload/shared'

import { memberWithTier } from '../access'
import { discordMemberConfigured } from '../lib/commentGate'
import { hashMemberDiscordId } from '../lib/discord'
import { serverURL } from '../lib/env'
import { SYSTEM_CONTEXT } from '../lib/membership'

/**
 * 会員のDiscord連携（コメント機能の条件）。
 * - 要求する権限は identify と guilds.members.read だけ（指定サーバーでの自分の参加情報を読む）
 * - 保存するのは、DiscordユーザーIDの秘密鍵付きハッシュと、サーバー参加を確認した日時だけ
 *   （アクセストークン、ユーザー名、参加サーバーの一覧は保存しない）
 */
const STATE_COOKIE = 'mk_member_discord'
const COOKIE_PATH = '/api/members/discord'
const redirectUri = () => `${serverURL}/api/members/discord/callback`

/** 戻り先はサイト内のパスだけ */
const safeNext = (v: string | null | undefined) => {
  const s = v ?? ''
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s.slice(0, 300) : '/account'
}

const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

const stateCookie = (value: string, maxAge: number) =>
  `${STATE_COOKIE}=${value}; Path=${COOKIE_PATH}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
    process.env.NODE_ENV === 'production' ? '; Secure' : ''
  }`

const back = (next: string, result: string) => {
  const url = new URL(next, serverURL)
  url.searchParams.set('discord', result)
  return redirect(`${url.pathname}${url.search}#discord`, [stateCookie('', 0)])
}

const link: Endpoint = {
  path: '/discord/link',
  method: 'get',
  handler: async (req) => {
    const next = safeNext(new URL(req.url!, serverURL).searchParams.get('next'))
    if (!discordMemberConfigured()) return back(next, 'not_configured')
    if (!memberWithTier(req.user, 'platinum', 3)) return back(next, 'not_allowed')

    const state = randomBytes(24).toString('base64url')
    const url = new URL('https://discord.com/oauth2/authorize')
    url.searchParams.set('client_id', process.env.DISCORD_CLIENT_ID!)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('redirect_uri', redirectUri())
    url.searchParams.set('scope', 'identify guilds.members.read')
    url.searchParams.set('state', state)
    // 2回目以降（再確認）は、許可済みなら確認画面を出さずに戻ってくる
    url.searchParams.set('prompt', 'none')
    // Cookie には state と戻り先を入れる（戻り先は検証済みのサイト内パス）
    return redirect(url.toString(), [stateCookie(`${state}.${encodeURIComponent(next)}`, 600)])
  },
}

const callback: Endpoint = {
  path: '/discord/callback',
  method: 'get',
  handler: async (req) => {
    const url = new URL(req.url!, serverURL)
    const [expected = '', rawNext = ''] = (parseCookies(req.headers).get(STATE_COOKIE) ?? '').split('.')
    const next = safeNext(decodeURIComponent(rawNext))
    const state = url.searchParams.get('state') ?? ''
    const code = url.searchParams.get('code')
    if (!state || !expected || state.length !== expected.length || !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) {
      return back(next, 'invalid_state')
    }
    if (url.searchParams.get('error')) return back(next, 'cancelled')
    if (!code) return back(next, 'invalid_state')
    if (!discordMemberConfigured()) return back(next, 'not_configured')
    const m = memberWithTier(req.user, 'platinum', 3)
    if (!m) return back(next, 'not_allowed')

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
    }).catch(() => null)
    if (!tokenRes?.ok) return back(next, 'failed')
    const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string }
    if (!accessToken) return back(next, 'failed')
    const auth = { authorization: `Bearer ${accessToken}` }

    const meRes = await fetch('https://discord.com/api/users/@me', { headers: auth }).catch(() => null)
    if (!meRes?.ok) return back(next, 'failed')
    const { id: discordId } = (await meRes.json()) as { id?: string }
    if (!discordId || !/^\d{5,25}$/.test(discordId)) return back(next, 'failed')

    // 指定サーバーの参加情報。参加していなければ 404 が返る
    const guildRes = await fetch(`https://discord.com/api/users/@me/guilds/${process.env.DISCORD_GUILD_ID}/member`, {
      headers: auth,
    }).catch(() => null)
    if (!guildRes) return back(next, 'failed')
    if (guildRes.status === 404) return back(next, 'not_in_guild')
    if (!guildRes.ok) return back(next, 'failed')
    const guildMember = (await guildRes.json()) as { pending?: boolean }
    // サーバーのルール同意（メンバー審査）が済んでいない人はまだ参加扱いにしない
    if (guildMember.pending) return back(next, 'not_in_guild')

    // アクセストークンは使い終わったら取り消す（失敗しても続ける）
    await fetch('https://discord.com/api/oauth2/token/revoke', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!,
        client_secret: process.env.DISCORD_CLIENT_SECRET!,
        token: accessToken,
        token_type_hint: 'access_token',
      }),
    }).catch(() => null)

    // 1つのDiscordアカウントで連携できる会員は1人だけ
    const hash = hashMemberDiscordId(discordId)
    const taken = await req.payload.count({
      collection: 'members',
      where: { and: [{ discordIdHash: { equals: hash } }, { id: { not_equals: m.id } }] },
      overrideAccess: true,
    })
    if (taken.totalDocs > 0) return back(next, 'already_linked')

    await req.payload.update({
      collection: 'members',
      id: m.id,
      data: { discordIdHash: hash, discordVerifiedAt: new Date().toISOString() },
      overrideAccess: true,
      context: SYSTEM_CONTEXT,
    })
    return back(next, 'ok')
  },
}

export const memberDiscordEndpoints: Endpoint[] = [link, callback]
