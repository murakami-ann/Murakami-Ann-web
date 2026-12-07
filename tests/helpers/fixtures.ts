import { getPayload, type Payload } from 'payload'

import config from '@/payload.config'

export type Actor = Record<string, unknown> & { id: number; collection: 'users' | 'members' }

let cached: Payload | null = null
export const getTestPayload = async () => {
  if (!cached) cached = await getPayload({ config: await config })
  return cached
}

const emptyRichText = (text: string) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: [
      {
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr' as const,
        textFormat: 0,
        children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }],
      },
    ],
  },
})

let seq = 0
const uniq = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

export const createStaff = async (payload: Payload, role: 'owner' | 'admin' | 'moderator' | 'writer') => {
  const author =
    role === 'writer'
      ? await payload.create({ collection: 'authors', data: { penName: `筆名${uniq()}`, slug: `pen-${uniq()}` }, overrideAccess: true })
      : null
  const doc = await payload.create({
    collection: 'users',
    data: {
      email: `${role}-${uniq()}@staff.example.com`,
      password: 'correct-horse-battery',
      label: role,
      role,
      author: author?.id,
    },
    overrideAccess: true,
  })
  return { ...doc, collection: 'users' } as unknown as Actor
}

export const createMember = async (
  payload: Payload,
  tier: 'bronze' | 'platinum' | 'diamond',
  status: 'active' | 'suspended' = 'active',
  /** コメントの条件（Discordサーバー参加の確認日時）。既定は確認済み */
  discordVerifiedAt: string | null = new Date().toISOString(),
) => {
  const doc = await payload.create({
    collection: 'members',
    data: {
      email: `m-${uniq()}@example.com`,
      password: 'member-password-123',
      displayName: `会員${uniq().slice(-4)}`,
      tier,
      status,
      discordVerifiedAt,
      _verified: true,
    } as never,
    overrideAccess: true,
    disableVerificationEmail: true,
  })
  return { ...doc, collection: 'members' } as unknown as Actor
}

export const refreshActor = async (payload: Payload, actor: Actor): Promise<Actor> => {
  const doc = await payload.findByID({ collection: actor.collection, id: actor.id, overrideAccess: true, depth: 0 })
  return { ...doc, collection: actor.collection } as unknown as Actor
}

export const createCategory = (payload: Payload) =>
  payload.create({ collection: 'categories', data: { name: `カテゴリ${uniq()}`, slug: `cat-${uniq()}` }, overrideAccess: true })

export const createPost = async (
  payload: Payload,
  opts: { category: number; author: number; visibility?: 'public' | 'members'; status?: 'draft' | 'published' },
) =>
  payload.create({
    collection: 'posts',
    data: {
      title: `記事${uniq()}`,
      slug: `post-${uniq()}`,
      category: opts.category,
      author: opts.author,
      language: 'ja',
      visibility: opts.visibility ?? 'public',
      checkedAt: '2026-12-07T00:00:00.000Z',
      content: emptyRichText('本文') as never,
      _status: opts.status ?? 'published',
    },
    draft: opts.status === 'draft',
    overrideAccess: true,
  })

export { emptyRichText }
