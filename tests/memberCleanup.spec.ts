import type { PayloadRequest } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { memberEndpoints } from '@/endpoints/members'
import { cleanupToken, deleteUnconfirmedMembers, isValidCleanupToken } from '@/lib/memberCleanup'

import { getTestPayload } from './helpers/fixtures'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let payload: any

const DAY = 86_400_000
let seq = 0

/** 会員を作り、確認済みかどうかと作成日を直接書き換える */
const member = async (opts: { verified: boolean | null; daysAgo: number }) => {
  const doc = await payload.create({
    collection: 'members',
    data: {
      email: `cleanup-${Date.now().toString(36)}-${seq++}@example.com`,
      password: 'correct-horse-battery',
      displayName: `掃除${seq}`,
      tier: 'bronze',
      status: 'active',
    },
    overrideAccess: true,
    disableVerificationEmail: true,
  })
  await payload.db.updateOne({
    collection: 'members',
    id: doc.id,
    data: { _verified: opts.verified, createdAt: new Date(Date.now() - opts.daysAgo * DAY).toISOString() },
    returning: false,
  })
  return doc.id as number
}

const exists = async (id: number) => (await payload.count({ collection: 'members', where: { id: { equals: id } }, overrideAccess: true })).totalDocs === 1

describe('確認されないまま残った会員登録の削除', () => {
  beforeAll(async () => {
    payload = await getTestPayload()
  })

  it('確認していない登録だけを、30日たってから消す', async () => {
    const oldUnconfirmed = await member({ verified: false, daysAgo: 31 })
    const oldNull = await member({ verified: null, daysAgo: 45 })
    const newUnconfirmed = await member({ verified: false, daysAgo: 29 })
    const oldConfirmed = await member({ verified: true, daysAgo: 400 })

    const deleted = await deleteUnconfirmedMembers(payload)

    expect(deleted).toBeGreaterThanOrEqual(2)
    expect(await exists(oldUnconfirmed)).toBe(false)
    expect(await exists(oldNull)).toBe(false)
    expect(await exists(newUnconfirmed)).toBe(true)
    expect(await exists(oldConfirmed)).toBe(true)
  })

  it('合言葉は PAYLOAD_SECRET から作り、違う値や形式を断る', () => {
    const token = cleanupToken()!
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    expect(token).not.toContain(process.env.PAYLOAD_SECRET)
    expect(isValidCleanupToken(`Bearer ${token}`)).toBe(true)
    expect(isValidCleanupToken(null)).toBe(false)
    expect(isValidCleanupToken(token)).toBe(false)
    expect(isValidCleanupToken(`Bearer ${'0'.repeat(64)}`)).toBe(false)
    expect(isValidCleanupToken(`Bearer ${process.env.PAYLOAD_SECRET}`)).toBe(false)
  })

  it('API は合言葉がないと断り、あれば削除する', async () => {
    const endpoint = memberEndpoints.find((e) => e.path === '/cleanup-unconfirmed')!
    const call = (auth?: string) =>
      endpoint.handler({ payload, headers: new Headers(auth ? { authorization: auth } : {}) } as unknown as PayloadRequest)

    const target = await member({ verified: false, daysAgo: 60 })
    expect((await call()).status).toBe(403)
    expect((await call('Bearer nope')).status).toBe(403)
    expect(await exists(target)).toBe(true)

    const res = await call(`Bearer ${cleanupToken()}`)
    expect(res.status).toBe(200)
    expect((await res.json()).deleted).toBeGreaterThanOrEqual(1)
    expect(await exists(target)).toBe(false)
  })
})
