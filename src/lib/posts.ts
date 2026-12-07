import 'server-only'

import type { Where } from 'payload'

import type { Post } from '../payload-types'
import { getMembershipStage } from './env'
import { getViewer } from './viewer'

export type ListedPost = Pick<Post, 'id' | 'title' | 'slug' | 'excerpt' | 'visibility' | 'language' | 'publishedAt' | 'checkedAt'> & {
  heroImage?: Post['heroImage']
  locked: boolean
  categoryName?: string
  /** 英語表示用のカテゴリ名（空なら categoryName を使う） */
  categoryNameEn?: string
}

/**
 * 記事一覧。本文を読めるかどうかはコレクションの権限で判定する。
 * ゲストには、会員限定記事のタイトルだけを「会員限定」として見せる（本文・抜粋は返さない）。
 * 会員制度が段階0のあいだは、会員限定記事を一覧に出さない。
 */
export const listPosts = async (where: Where = {}, limit = 30): Promise<ListedPost[]> => {
  const { payload, user, member, staff } = await getViewer()
  const readable = await payload.find({
    collection: 'posts',
    where: { and: [where, { _status: { equals: 'published' } }] },
    sort: '-publishedAt',
    limit,
    depth: 1,
    user,
    overrideAccess: false,
  })
  const items: ListedPost[] = readable.docs.map((p) => ({
    ...p,
    locked: false,
    categoryName: typeof p.category === 'object' ? p.category?.name : undefined,
    categoryNameEn: typeof p.category === 'object' ? p.category?.nameEn || undefined : undefined,
  }))

  if (!member && !staff && getMembershipStage() >= 1) {
    const locked = await payload.find({
      collection: 'posts',
      where: { and: [where, { _status: { equals: 'published' } }, { visibility: { equals: 'members' } }] },
      sort: '-publishedAt',
      limit,
      depth: 1,
      overrideAccess: true,
      select: { title: true, slug: true, visibility: true, language: true, publishedAt: true, category: true },
    })
    for (const p of locked.docs) {
      items.push({
        id: p.id,
        title: p.title,
        slug: p.slug,
        visibility: p.visibility,
        language: p.language,
        publishedAt: p.publishedAt,
        excerpt: null,
        checkedAt: null,
        heroImage: null,
        locked: true,
        categoryName: typeof p.category === 'object' ? p.category?.name : undefined,
        categoryNameEn: typeof p.category === 'object' ? p.category?.nameEn || undefined : undefined,
      })
    }
    items.sort((a, b) => String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? '')))
  }
  return items.slice(0, limit)
}

export const formatDate = (v?: string | null) => (v ? v.slice(0, 10) : '')
