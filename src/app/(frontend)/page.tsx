import Link from 'next/link'

import { UnofficialNotice } from '@/components/UnofficialNotice'
import { SITE_NAME } from '@/lib/env'
import { listPosts } from '@/lib/posts'
import { getViewer } from '@/lib/viewer'

import { PostList } from './PostList'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const { payload } = await getViewer()
  const [settings, categories, posts] = await Promise.all([
    payload.findGlobal({ slug: 'siteSettings', depth: 0 }),
    payload.find({ collection: 'categories', sort: 'order', limit: 50, depth: 0 }),
    listPosts({}, 15),
  ])

  return (
    <div className="wrap">
      <p className="section-label">Flight sim notes</p>
      <h1>{SITE_NAME}</h1>
      <p>
        フライトシミュレーターについての個人の記録です。公開情報をもとにした日本で飛ぶためのメモ、海外から来るパイロット向けの案内、X-Planeのリバリーやプラグインの作り方などを扱います。
      </p>
      <UnofficialNotice settings={settings} />

      <h2>カテゴリ</h2>
      <div className="cat-grid">
        {categories.docs.map((c) => (
          <Link key={c.id} className="cat-card" href={`/categories/${c.slug}`} lang={c.language === 'en' ? 'en' : undefined}>
            <strong>{c.name}</strong>
            {c.description ? <span>{c.description}</span> : null}
          </Link>
        ))}
      </div>

      <h2>新しい記事</h2>
      <PostList posts={posts} />
    </div>
  )
}
