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
    listPosts({}, 12),
  ])

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      {/* 導入: 何のサイトかを5秒で伝える。装飾的なヒーロー画像は置かない */}
      <section className="pt-12 pb-8 sm:pt-16">
        <p className="eyebrow">Flight sim notes</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">{SITE_NAME}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-stone-600">
          フライトシミュレーターについての個人の記録です。日本で飛ぶための公開情報のメモ、海外から来るパイロット向けの案内、X-Planeのリバリーやプラグインの作り方を扱います。
        </p>
      </section>

      <UnofficialNotice settings={settings} compact />

      {/* 主役: 新しい記事 */}
      <section aria-labelledby="latest" className="mt-12">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="latest" className="text-2xl font-semibold tracking-tight">
            新しい記事
          </h2>
        </div>
        <PostList posts={posts} />
      </section>

      {/* カテゴリから探す */}
      <section aria-labelledby="cats" className="mt-16">
        <h2 id="cats" className="mb-4 text-2xl font-semibold tracking-tight">
          カテゴリから探す
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {categories.docs.map((c, i) => (
            <li key={c.id}>
              <Link
                href={`/categories/${c.slug}`}
                lang={c.language === 'en' ? 'en' : undefined}
                className="card group flex h-full flex-col gap-2 p-5 transition-colors duration-150 hover:border-fuchsia-800/50"
              >
                <span className="font-mono text-xs tabular-nums text-stone-400">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-semibold text-stone-900 group-hover:text-fuchsia-900">{c.name}</span>
                {c.description ? <span className="text-sm leading-relaxed text-stone-500">{c.description}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
