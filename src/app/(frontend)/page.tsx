import Image from 'next/image'
import Link from 'next/link'

import { SkyArt } from '@/components/SkyArt'
import { UnofficialNotice } from '@/components/UnofficialNotice'
import { categoryHref, getCategoryTree } from '@/lib/categories'
import { SITE_NAME } from '@/lib/env'
import { catDescription, catLang, catName } from '@/lib/i18n'
import { getDict } from '@/lib/lang'
import { listPosts } from '@/lib/posts'
import { getViewer } from '@/lib/viewer'

import { PostList } from './PostList'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const { payload } = await getViewer()
  const { lang, t } = await getDict()
  const [settings, { roots }, posts] = await Promise.all([
    payload.findGlobal({ slug: 'siteSettings', depth: 0 }),
    getCategoryTree(payload),
    listPosts({ language: { equals: lang } }, 12),
  ])

  return (
    <>
      {/* メインビジュアル: クリームの地に、ロゴと航路の図柄 */}
      <section className="page-band">
        <SkyArt />
        <div className="container-wide relative flex min-h-[26rem] flex-col justify-center py-16 sm:min-h-[32rem]">
          <Image src="/brand/mark-brown.png" alt="" width={320} height={223} priority className="mb-6 h-20 w-auto self-start sm:h-28" />
          <h1 lang="ja" className="text-[3.25rem] leading-none font-bold tracking-[0.12em] text-bark sm:text-[5.5rem]">
            {SITE_NAME}
          </h1>
          <p className="mt-6 max-w-[34em] text-[1.0625rem] leading-[1.9] text-ink sm:text-lg">{t.intro}</p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Link href="#latest" className="btn-primary">
              {t.readLatest}
            </Link>
            <Link href="#cats" className="btn-white">
              {t.browseCats}
            </Link>
          </div>
        </div>
      </section>

      <div className="section-paper">
        <div className="container-wide relative z-10 -translate-y-8">
          {lang === 'en' ? (
            <UnofficialNotice settings={settings} lang="en" label={t.noticeLabel} />
          ) : (
            <UnofficialNotice settings={settings} compact />
          )}
        </div>
      </div>

      <section aria-labelledby="latest-h" id="latest" className="section section-paper pt-8 sm:pt-12">
        <div className="container-wide">
          <div className="section-head">
            <h2 id="latest-h">{t.latestH}</h2>
            <p>{t.latestP}</p>
          </div>
          <PostList posts={posts} lang={lang} empty={lang === 'en' ? t.seeLatest : undefined} />
        </div>
      </section>

      <section aria-labelledby="cats-h" id="cats" className="section">
        <div className="container-wide">
          <div className="section-head">
            <h2 id="cats-h">{t.catsH}</h2>
            <p>{t.catsP}</p>
          </div>
          <div className="rounded-xl bg-bark p-2 sm:p-3">
            <ul className="grid gap-3 rounded-lg bg-white p-4 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
              {roots.map((c) => {
                const desc = catDescription(c, lang)
                return (
                  <li key={c.id} className="flex flex-col rounded-md bg-paper">
                    <Link
                      href={categoryHref(c)}
                      lang={catLang(c, lang)}
                      className="group flex flex-1 flex-col rounded-md px-5 py-4 transition-colors hover:bg-cream"
                    >
                      <span className="font-bold group-hover:underline">{catName(c, lang)}</span>
                      {desc ? <span className="mt-1 text-sm text-sub">{desc}</span> : null}
                    </Link>
                    {c.children.length ? (
                      <ul className="flex flex-wrap gap-2 px-5 pb-4">
                        {c.children.map((k) => (
                          <li key={k.id}>
                            <Link
                              href={categoryHref(k)}
                              lang={catLang(k, lang)}
                              className="inline-flex min-h-9 items-center rounded-full border border-tan bg-white px-3 text-sm font-medium hover:border-brown hover:bg-cream"
                            >
                              {catName(k, lang)}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
