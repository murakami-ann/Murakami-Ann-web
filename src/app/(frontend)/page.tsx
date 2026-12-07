import Image from 'next/image'
import Link from 'next/link'

import { SkyArt } from '@/components/SkyArt'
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
    <>
      {/* メインビジュアル: 写真の代わりに空と航路の図柄 */}
      <section className="page-band">
        <SkyArt />
        <div className="container-wide relative flex min-h-[26rem] flex-col justify-center py-16 sm:min-h-[32rem]">
          <Image src="/brand/mark-white.png" alt="" width={320} height={223} priority className="mb-6 h-20 w-auto self-start sm:h-28" />
          <h1 className="text-[3.25rem] leading-none font-bold tracking-[0.12em] drop-shadow-sm sm:text-[5.5rem]">{SITE_NAME}</h1>
          <p className="mt-6 max-w-[34em] text-[1.0625rem] leading-[1.9] text-white/90 sm:text-lg">
            フライトシミュレーターについての個人の記録です。日本で飛ぶための公開情報のメモ、海外から来るパイロット向けの案内、X-Planeのリバリーやプラグインの作り方を扱います。
          </p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Link href="#latest" className="btn-white">
              新しい記事を読む
            </Link>
            <Link href="#cats" className="btn-amber">
              カテゴリから探す
            </Link>
          </div>
        </div>
      </section>

      <div className="section-mist">
        <div className="container-wide relative z-10 -translate-y-8">
          <UnofficialNotice settings={settings} compact />
        </div>
      </div>

      <section aria-labelledby="latest-h" id="latest" className="section section-mist pt-8 sm:pt-12">
        <div className="container-wide">
          <div className="section-head">
            <h2 id="latest-h">新しい記事</h2>
            <p>公開情報をもとにしたメモと、作り方の記録を新しい順に並べています。</p>
          </div>
          <PostList posts={posts} />
        </div>
      </section>

      <section aria-labelledby="cats-h" id="cats" className="section">
        <div className="container-wide">
          <div className="section-head">
            <h2 id="cats-h">カテゴリから探す</h2>
            <p>知りたいことに近いカテゴリを選んでください。</p>
          </div>
          <div className="rounded-xl bg-sky-deep p-2 sm:p-3">
            <ul className="grid gap-3 rounded-lg bg-white p-4 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
              {categories.docs.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/categories/${c.slug}`}
                    lang={c.language === 'en' ? 'en' : undefined}
                    className="group flex h-full flex-col rounded-md bg-mist px-5 py-4 transition-colors hover:bg-sky hover:text-white"
                  >
                    <span className="font-bold">{c.name}</span>
                    {c.description ? <span className="mt-1 text-sm text-sub group-hover:text-white/85">{c.description}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
