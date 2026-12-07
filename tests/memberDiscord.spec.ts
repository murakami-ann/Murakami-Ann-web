import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { memberDiscordEndpoints } from '@/endpoints/memberDiscord'

import { type Actor, createMember, getTestPayload } from './helpers/fixtures'

/**
 * 会員のDiscord連携（コメントの条件）。Discordとの通信は fetch を差し替えて確認する。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let payload: any
const [link, callback] = memberDiscordEndpoints
const BASE = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

beforeAll(async () => {
  payload = await getTestPayload()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const env = () => {
  process.env.DISCORD_CLIENT_ID = '1111111111'
  process.env.DISCORD_CLIENT_SECRET = 'test-secret'
  process.env.DISCORD_ID_HMAC_SECRET ||= 'test-hmac'
  process.env.DISCORD_GUILD_ID = '2222222222'
  process.env.MEMBERSHIP_STAGE = '3'
}

const req = (user: Actor | null, path: string, cookie = '') =>
  ({ payload, user, url: `${BASE}${path}`, headers: new Headers(cookie ? { cookie } : {}) }) as never

/** link → Discord（差し替え）→ callback の順に進め、戻り先を返す */
const flow = async (user: Actor, discord: { id: string; guildStatus: number; pending?: boolean }) => {
  const r1 = (await link.handler(req(user, '/api/members/discord/link?next=/posts/x'))) as Response
  expect(r1.status).toBe(302)
  const to = new URL(r1.headers.get('location')!)
  expect(to.host).toBe('discord.com')
  expect(to.searchParams.get('scope')).toBe('identify guilds.members.read')
  const state = to.searchParams.get('state')!
  const cookie = r1.headers.get('set-cookie')!.split(';')[0]

  vi.stubGlobal(
    'fetch',
    vi.fn(async (u: string) => {
      if (u.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok' })
      if (u.endsWith('/oauth2/token/revoke')) return new Response(null, { status: 200 })
      if (u.endsWith('/users/@me')) return Response.json({ id: discord.id })
      if (u.includes('/users/@me/guilds/2222222222/member'))
        return discord.guildStatus === 200 ? Response.json({ pending: Boolean(discord.pending) }) : new Response(null, { status: discord.guildStatus })
      return new Response(null, { status: 500 })
    }),
  )
  const r2 = (await callback.handler(req(user, `/api/members/discord/callback?code=c&state=${state}`, cookie))) as Response
  expect(r2.status).toBe(302)
  return new URL(r2.headers.get('location')!, BASE)
}

const reload = (m: Actor) => payload.findByID({ collection: 'members', id: m.id, overrideAccess: true, depth: 0 })

describe('会員のDiscord連携', () => {
  it('サーバーに参加していれば、ハッシュと確認日時だけを保存して戻る', async () => {
    env()
    const m = await createMember(payload, 'platinum', 'active', null)
    const back = await flow(m, { id: '123456789012', guildStatus: 200 })
    expect(back.pathname).toBe('/posts/x')
    expect(back.searchParams.get('discord')).toBe('ok')
    const after = await reload(m)
    expect(after.discordVerifiedAt).toBeTruthy()
    expect(after.discordIdHash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(after)).not.toContain('123456789012')
  })

  it('サーバーに参加していない、またはルール同意前なら連携しない', async () => {
    env()
    for (const d of [
      { id: '223456789012', guildStatus: 404 },
      { id: '323456789012', guildStatus: 200, pending: true },
    ]) {
      const m = await createMember(payload, 'platinum', 'active', null)
      const back = await flow(m, d)
      expect(back.searchParams.get('discord')).toBe('not_in_guild')
      expect((await reload(m)).discordVerifiedAt ?? null).toBeNull()
    }
  })

  it('同じDiscordアカウントで2人目の会員は連携できない', async () => {
    env()
    const a = await createMember(payload, 'platinum', 'active', null)
    const b = await createMember(payload, 'diamond', 'active', null)
    expect((await flow(a, { id: '423456789012', guildStatus: 200 })).searchParams.get('discord')).toBe('ok')
    expect((await flow(b, { id: '423456789012', guildStatus: 200 })).searchParams.get('discord')).toBe('already_linked')
  })

  it('ブロンズ会員・state の不一致・外部への戻り先は受け付けない', async () => {
    env()
    const bronze = await createMember(payload, 'bronze')
    const r = (await link.handler(req(bronze, '/api/members/discord/link'))) as Response
    expect(new URL(r.headers.get('location')!, BASE).searchParams.get('discord')).toBe('not_allowed')

    const m = await createMember(payload, 'platinum', 'active', null)
    const bad = (await callback.handler(
      req(m, '/api/members/discord/callback?code=c&state=wrong', 'mk_member_discord=other.%2Fx'),
    )) as Response
    expect(new URL(bad.headers.get('location')!, BASE).searchParams.get('discord')).toBe('invalid_state')

    const ext = (await link.handler(req(m, '/api/members/discord/link?next=//evil.example'))) as Response
    const cookie = decodeURIComponent(ext.headers.get('set-cookie')!.split(';')[0].split('.')[1])
    expect(cookie).toBe('/account')
  })
})
