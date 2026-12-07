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
    <div className="mx-auto max-w-6xl px-4 sm:px-8">
      {/* 導入: サイト名はヘッダーの標識が担うので、ここでは何のサイトかを一文で伝える */}
      <section className="max-w-[38em] pt-14 pb-10 sm:pt-20">
        <h1 className="sr-only">{SITE_NAME}</h1>
        <p className="font-serif text-[1.375rem] leading-[1.85] sm:text-[1.625rem]">
          フライトシミュレーターについての個人の記録です。日本で飛ぶための公開情報のメモ、海外から来るパイロット向けの案内、X-Planeのリバリーやプラグインの作り方を扱います。
        </p>
      </section>

      <UnofficialNotice settings={settings} compact />

      <div className="mt-16 grid gap-16 lg:grid-cols-[1fr_17rem] lg:gap-20">
        <section aria-labelledby="latest">
          <h2 id="latest" className="section-title mb-5">
            新しい記事
          </h2>
          <PostList posts={posts} />
        </section>

        <section aria-labelledby="cats">
          <h2 id="cats" className="section-title mb-5">
            カテゴリ
          </h2>
          <ul className="border-t border-ink">
            {categories.docs.map((c) => (
              <li key={c.id} className="border-b border-rule">
                <Link
                  href={`/categories/${c.slug}`}
                  lang={c.language === 'en' ? 'en' : undefined}
                  className="group block py-4"
                >
                  <span className="font-semibold underline decoration-transparent decoration-2 underline-offset-[5px] group-hover:decoration-sign">
                    {c.name}
                  </span>
                  {c.description ? <span className="mt-1 block text-sm leading-relaxed text-muted">{c.description}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
