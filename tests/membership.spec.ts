import { generateKeyPairSync } from 'node:crypto'
import { createRemoteJWKSet, importSPKI, jwtVerify } from 'jose'
import type { PayloadRequest } from 'payload'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'

import { issueStaffSession } from '@/endpoints/discord'
import { memberEndpoints } from '@/endpoints/members'
import { airacCycle } from '@/lib/airac'
import { hashDiscordId } from '@/lib/discord'
import { jstDateString } from '@/lib/jst'
import { evaluatePlatinumPromotion, recordActiveDay } from '@/lib/membership'
import { stripImageMetadata } from '@/lib/stripImageMetadata'

import { type Actor, createCategory, createMember, createPost, createStaff, getTestPayload } from './helpers/fixtures'

// テストでは型の厳密さより、権限判定そのものの確認を優先する
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let payload: any
let writer: Actor
let posts: { id: number }[] = []

const as = (user?: Actor) => ({ overrideAccess: false, user: user as never })

const backdate = (id: number, days: number) =>
  payload.db.updateOne({
    collection: 'members',
    id,
    data: { createdAt: new Date(Date.now() - days * 86_400_000).toISOString() },
    returning: false,
  })

const addActivity = async (memberId: number, days: number, reads: number) => {
  for (let i = 0; i < days; i++) {
    await payload.create({
      collection: 'memberActiveDays',
      data: { member: memberId, day: `2026-01-${String(i + 1).padStart(2, '0')}` },
      overrideAccess: true,
    })
  }
  for (let i = 0; i < reads; i++) {
    await payload.create({ collection: 'articleReads', data: { member: memberId, post: posts[i].id }, overrideAccess: true })
  }
}

beforeAll(async () => {
  payload = await getTestPayload()
  writer = await createStaff(payload, 'writer')
  const cat = await createCategory(payload)
  posts = []
  for (let i = 0; i < 8; i++) posts.push(await createPost(payload, { category: cat.id, author: writer.author as number }))
})

describe('プラチナへの自動昇格', () => {
  it('4条件をすべて満たし、報告が採用された時点で昇格する', async () => {
    const m = await createMember(payload, 'bronze')
    await backdate(m.id, 31)
    await addActivity(m.id, 10, 7)
    expect(await evaluatePlatinumPromotion(payload, m.id)).toBe(false) // 採用された報告がまだ無い

    const s = await payload.create({ collection: 'submissions', data: { type: 'errorReport', targetPost: posts[0].id, body: '誤り' }, ...as(m) } as never)
    await payload.update({ collection: 'submissions', id: s.id, data: { status: 'accepted' }, ...as(writer) })

    const after = await payload.findByID({ collection: 'members', id: m.id, overrideAccess: true })
    expect(after.tier).toBe('platinum')
    const ev = await payload.find({ collection: 'tierEvents', where: { member: { equals: m.id } }, overrideAccess: true })
    expect(ev.docs[0]).toMatchObject({ fromTier: 'bronze', toTier: 'platinum', reason: 'auto' })
    // 何度判定しても結果は変わらない
    expect(await evaluatePlatinumPromotion(payload, m.id)).toBe(false)
  })

  it.each([
    ['登録29日', 29, 10, 7],
    ['ログイン9日', 31, 9, 7],
    ['読了6本', 31, 10, 6],
  ])('%s では昇格しない', async (_label, age, days, reads) => {
    const m = await createMember(payload, 'bronze')
    await backdate(m.id, age)
    await addActivity(m.id, days, reads)
    const s = await payload.create({ collection: 'submissions', data: { type: 'infoProvision', body: '情報' }, ...as(m) } as never)
    await payload.update({ collection: 'submissions', id: s.id, data: { status: 'accepted' }, ...as(writer) })
    const after = await payload.findByID({ collection: 'members', id: m.id, overrideAccess: true })
    expect(after.tier).toBe('bronze')
  })

  it('記事提案の採用は条件に数えない', async () => {
    const m = await createMember(payload, 'bronze')
    await backdate(m.id, 31)
    await addActivity(m.id, 10, 7)
    await payload.create({
      collection: 'submissions',
      data: { type: 'articleProposal', body: 'x', member: m.id, status: 'accepted' },
      overrideAccess: true,
    })
    expect(await evaluatePlatinumPromotion(payload, m.id)).toBe(false)
  })

  it('降格された会員は自動昇格が保留される', async () => {
    const m = await createMember(payload, 'bronze')
    await payload.update({ collection: 'members', id: m.id, data: { autoPromotionHold: true }, overrideAccess: true })
    await backdate(m.id, 31)
    await addActivity(m.id, 10, 7)
    await payload.create({ collection: 'submissions', data: { type: 'errorReport', body: 'x', member: m.id, status: 'accepted' }, overrideAccess: true })
    expect(await evaluatePlatinumPromotion(payload, m.id)).toBe(false)
  })

  it('段階1では自動昇格しない（記録だけ行う）', async () => {
    process.env.MEMBERSHIP_STAGE = '1'
    try {
      const m = await createMember(payload, 'bronze')
      await backdate(m.id, 31)
      await addActivity(m.id, 10, 7)
      await payload.create({ collection: 'submissions', data: { type: 'errorReport', body: 'x', member: m.id, status: 'accepted' }, overrideAccess: true })
      expect(await evaluatePlatinumPromotion(payload, m.id)).toBe(false)
    } finally {
      process.env.MEMBERSHIP_STAGE = '3'
    }
  })

  it('ログインした日はJSTの日付で1日1回だけ数える', async () => {
    const m = await createMember(payload, 'bronze')
    await recordActiveDay(payload, m as never)
    const again = await payload.findByID({ collection: 'members', id: m.id, overrideAccess: true })
    await recordActiveDay(payload, again)
    await recordActiveDay(payload, { id: m.id, lastActiveDay: null }) // キャッシュが古くても重複しない
    const c = await payload.count({ collection: 'memberActiveDays', where: { member: { equals: m.id } }, overrideAccess: true })
    expect(c.totalDocs).toBe(1)
    expect(again.lastActiveDay).toBe(jstDateString())
    // 2026-12-07 15:30 UTC は JST では 12-08
    expect(jstDateString(new Date('2026-12-07T15:30:00Z'))).toBe('2026-12-08')
  })
})

const callEndpoint = async (path: string, user: Actor | null, body: unknown) => {
  const ep = memberEndpoints.find((e) => e.path === path)!
  const req = {
    payload,
    user,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
    data: body,
  } as unknown as PayloadRequest
  return ep.handler(req)
}

describe('読了の記録', () => {
  it('同じ記事は1回だけ数え、ゲストは記録できない', async () => {
    const m = await createMember(payload, 'bronze')
    expect((await callEndpoint('/reads', m, { postId: posts[0].id })).status).toBe(200)
    expect((await callEndpoint('/reads', m, { postId: posts[0].id })).status).toBe(200)
    const c = await payload.count({ collection: 'articleReads', where: { member: { equals: m.id } }, overrideAccess: true })
    expect(c.totalDocs).toBe(1)
    expect((await callEndpoint('/reads', null, { postId: posts[0].id })).status).toBe(401)
  })
})

describe('退会', () => {
  it('個人情報を削除し、公開済みコメントは「退会した会員」として残す', async () => {
    const m = await createMember(payload, 'diamond')
    const c = await payload.create({ collection: 'comments', data: { post: posts[0].id, body: '残るコメント' }, ...as(m) } as never)
    await payload.create({ collection: 'submissions', data: { type: 'infoProvision', body: '情報' }, ...as(m) } as never)
    await payload.create({ collection: 'memberActiveDays', data: { member: m.id, day: '2026-02-01' }, overrideAccess: true })

    expect((await callEndpoint('/withdraw', m, { password: 'wrong-password' })).status).toBe(400)
    const res = await callEndpoint('/withdraw', m, { password: 'member-password-123' })
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0|expires=/i)

    const gone = await payload.find({ collection: 'members', where: { email: { equals: m.email } }, overrideAccess: true })
    expect(gone.totalDocs).toBe(0)

    const guestView = await payload.findByID({ collection: 'comments', id: c.id, ...as() })
    expect(guestView.body).toBe('残るコメント')
    expect(guestView.authorName).toBe('退会した会員')

    const days = await payload.count({ collection: 'memberActiveDays', where: { member: { equals: m.id } }, overrideAccess: true })
    expect(days.totalDocs).toBe(0)
  })
})

describe('FlyJP', () => {
  it('ダイヤモンド会員だけが短期トークンを受け取れる', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    process.env.FLYJP_URL = 'https://flyjp.example.com'
    process.env.FLYJP_TOKEN_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    process.env.FLYJP_TOKEN_PUBLIC_KEY = publicKey.export({ type: 'spki', format: 'pem' }).toString()
    try {
      for (const tier of ['bronze', 'platinum'] as const) {
        const m = await createMember(payload, tier)
        expect((await callEndpoint('/flyjp-token', m, {})).status).toBe(403)
      }
      expect((await callEndpoint('/flyjp-token', null, {})).status).toBe(403)
      const suspended = await createMember(payload, 'diamond', 'suspended')
      expect((await callEndpoint('/flyjp-token', suspended, {})).status).toBe(403)

      const d = await createMember(payload, 'diamond')
      const res = await callEndpoint('/flyjp-token', d, {})
      expect(res.status).toBe(200)
      const { token } = (await res.json()) as { token: string }
      const key = await importSPKI(process.env.FLYJP_TOKEN_PUBLIC_KEY, 'EdDSA')
      const { payload: claims } = await jwtVerify(token, key, { audience: 'flyjp', issuer: 'http://localhost:3000' })
      expect(claims.sub).toBe(`member:${d.id}`)
      expect(claims.tier).toBe('diamond')
      expect(JSON.stringify(claims)).not.toContain(String(d.email))
      expect((claims.exp as number) - (claims.iat as number)).toBeLessThanOrEqual(300)
      void createRemoteJWKSet
    } finally {
      delete process.env.FLYJP_URL
    }
  })
})

describe('画像のEXIF削除', () => {
  it('位置情報などのメタデータを消してWebPに変換する', async () => {
    const withExif = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#88aacc' } })
      .jpeg()
      .withExif({ IFD0: { Artist: 'Real Name', Copyright: 'secret' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 0/1 0/1' } })
      .toBuffer()
    expect((await sharp(withExif).metadata()).exif).toBeTruthy()

    const args = { req: { file: { data: withExif, mimetype: 'image/jpeg', name: 'shot.jpg', size: withExif.length } } }
    const out = (await stripImageMetadata({ args, operation: 'create' } as never)) as typeof args
    const meta = await sharp(out.req.file.data).metadata()
    expect(meta.format).toBe('webp')
    expect(meta.exif).toBeUndefined()
    expect(meta.xmp).toBeUndefined()
    expect(out.req.file.name).toBe('shot.webp')
    expect(out.req.file.data.includes(Buffer.from('Real Name'))).toBe(false)
  })

  it('書き手のアップロードで実際にフックが動き、会員はアップロードできない', async () => {
    const jpg = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#000' } })
      .jpeg()
      .withExif({ IFD0: { Artist: 'X' } })
      .toBuffer()
    const file = { data: jpg, mimetype: 'image/jpeg', name: 'a.jpg', size: jpg.length }
    const doc = await payload.create({ collection: 'media', data: { alt: 'テスト' }, file, ...as(writer) })
    expect(doc.mimeType).toBe('image/webp')
    const m = await createMember(payload, 'diamond')
    await expect(payload.create({ collection: 'media', data: { alt: 'x' }, file, ...as(m) } as never)).rejects.toBeTruthy()
    await payload.delete({ collection: 'media', id: doc.id, overrideAccess: true })
  })

  it('SVGなど許可していない形式は拒否する', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
    const args = { req: { file: { data: svg, mimetype: 'image/svg+xml', name: 'x.svg', size: svg.length } } }
    await expect(stripImageMetadata({ args, operation: 'create' } as never)).rejects.toBeTruthy()
  })
})

describe('Discordログイン', () => {
  it('IDはHMACで照合し、元のIDは保存しない', () => {
    const h = hashDiscordId('123456789012345678')
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(h).toBe(hashDiscordId('123456789012345678'))
    expect(h).not.toContain('123456789012345678')
    expect(() => hashDiscordId('not-a-number')).toThrow()
  })

  it('許可されたスタッフにPayload標準のセッションを発行できる', async () => {
    const cookie = await issueStaffSession({ payload } as PayloadRequest, writer.id)
    const token = /payload-token=([^;]+)/.exec(cookie)?.[1]
    expect(token).toBeTruthy()
    const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
    expect(user?.id).toBe(writer.id)
    expect(user?.collection).toBe('users')
  })
})

describe('AIRAC', () => {
  it('発効日からサイクル番号を計算する', () => {
    expect(airacCycle(new Date('2025-01-23T00:00:00Z')).ident).toBe('2501')
    expect(airacCycle(new Date('2026-01-22T00:00:00Z')).ident).toBe('2601')
    expect(airacCycle(new Date('2026-12-07T00:00:00Z')).ident).toBe('2612')
    expect(airacCycle(new Date('2026-12-24T00:00:00Z')).ident).toBe('2613')
  })
})
