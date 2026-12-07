import type { MetadataRoute } from 'next'

import { serverURL } from '@/lib/env'
import { getPayloadClient } from '@/lib/viewer'

export const dynamic = 'force-dynamic'

/** 公開記事だけを載せる（会員限定記事・下書きは載せない） */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayloadClient()
  const [posts, categories] = await Promise.all([
    payload.find({
      collection: 'posts',
      where: { and: [{ _status: { equals: 'published' } }, { visibility: { equals: 'public' } }] },
      limit: 1000,
      depth: 0,
      overrideAccess: false,
      select: { slug: true, updatedAt: true },
    }),
    payload.find({ collection: 'categories', limit: 100, depth: 0, select: { slug: true } }),
  ])
  return [
    { url: serverURL },
    { url: `${serverURL}/about` },
    { url: `${serverURL}/contact` },
    { url: `${serverURL}/privacy` },
    { url: `${serverURL}/terms` },
    ...categories.docs.map((c) => ({ url: `${serverURL}/categories/${c.slug}` })),
    ...posts.docs.map((p) => ({ url: `${serverURL}/posts/${p.slug}`, lastModified: p.updatedAt })),
  ]
}
