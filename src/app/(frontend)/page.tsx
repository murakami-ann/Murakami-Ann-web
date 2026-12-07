import Image from 'next/image'
import type React from 'react'
import Link from 'next/link'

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
  const [settings, { roots }, posts, news] = await Promise.all([
    payload.findGlobal({ slug: 'siteSettings', depth: 0 }),
    getCategoryTree(payload),
    listPosts({ language: { equals: lang } }, 12),
    payload
      .find({ collection: 'announcements', where: { status: { equals: 'published' } }, sort: '-date', limit: 3, depth: 0 })
      .then((r) => r.docs)
      .catch(() => []),
  ])

  return (
    <>
      {/*
        メインビジュアル: X-Plane のコックピット。ライトモードは昼、ナイトモードは夜の写真。
        文字の側（左、スマホでは全体）に地色を重ねて、写真の上でも読めるようにする。
      */}
      <section className="page-band">
        <Image src="/brand/hero-day.webp" alt="" fill priority sizes="100vw" className="hero-drift object-cover object-[60%_center] dark:hidden" />
        <Image src="/brand/hero-night.webp" alt="" fill sizes="100vw" className="hero-drift hidden object-cover object-[60%_center] dark:block" />
        <div aria-hidden className="hero-veil absolute inset-0" />
        <div className="container-wide relative flex min-h-[26rem] flex-col justify-center py-16 sm:min-h-[34rem]">
          <Image src="/brand/mark-brown.png" alt="" width={320} height={223} priority className="float mb-6 h-20 w-auto self-start sm:h-28 dark:hidden" />
          <Image src="/brand/mark-cream.png" alt="" width={320} height={223} className="float mb-6 hidden h-20 w-auto self-start sm:h-28 dark:block" />
          <h1 lang="ja" style={{ "--d": ".12s" } as React.CSSProperties} className="rise text-[3.25rem] leading-none font-bold tracking-[0.12em] text-bark sm:text-[5.5rem]">
            {SITE_NAME}
          </h1>
          <p style={{ "--d": ".24s" } as React.CSSProperties} className="rise mt-6 max-w-[34em] text-[1.0625rem] leading-[1.9] text-ink sm:text-lg">{t.intro}</p>
          <div style={{ "--d": ".36s" } as React.CSSProperties} className="rise mt-9 flex flex-wrap gap-4">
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
        <div style={{ "--d": ".48s" } as React.CSSProperties} className="rise container-wide relative z-10 -translate-y-8">
          {lang === 'en' ? (
            <UnofficialNotice settings={settings} lang="en" label={t.noticeLabel} />
          ) : (
            <UnofficialNotice settings={settings} compact />
          )}
        </div>
      </div>

      {news.length ? (
        <section aria-labelledby="news-h" className="section-paper">
          <div className="container-wide reveal pb-4">
            <div className="card px-5 py-6 sm:px-8">
              <h2 id="news-h" className="mb-3 flex items-center gap-2 text-lg font-bold">
                <span aria-hidden className="inline-block size-2 rounded-full bg-caramel" />
                {t.newsH}
              </h2>
              <ul>
                {news.map((n) => {
                  const en = lang === 'en' && n.titleEn
                  const title = en ? n.titleEn : n.title
                  const body = en ? n.bodyEn : n.body
                  const external = n.link?.startsWith('https://')
                  return (
                    <li key={n.id} lang={lang === 'en' && !en ? 'ja' : undefined} className="grid gap-x-6 gap-y-1 border-t border-line py-3 first:border-t-0 sm:grid-cols-[7rem_1fr]">
                      <time dateTime={n.date} className="text-sm text-sub tabular-nums sm:pt-0.5">
                        {new Date(n.date).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' })}
                      </time>
                      <div>
                        {n.link ? (
                          external ? (
                            <a href={n.link} target="_blank" rel="noopener noreferrer" className="link font-bold">
                              {title}
                            </a>
                          ) : (
                            <Link href={n.link} className="link font-bold">
                              {title}
                            </Link>
                          )
                        ) : (
                          <p className="font-bold">{title}</p>
                        )}
                        {body ? <p className="mt-0.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-sub">{body}</p> : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="latest-h" id="latest" className="section section-paper pt-8 sm:pt-12">
        <div className="container-wide">
          <div className="section-head reveal">
            <h2 id="latest-h">{t.latestH}</h2>
            <p>{t.latestP}</p>
          </div>
          <PostList posts={posts} lang={lang} empty={lang === 'en' ? t.seeLatest : undefined} />
        </div>
      </section>

      <section aria-labelledby="cats-h" id="cats" className="section">
        <div className="container-wide">
          <div className="section-head reveal">
            <h2 id="cats-h">{t.catsH}</h2>
            <p>{t.catsP}</p>
          </div>
          <div className="reveal rounded-xl bg-bark p-2 sm:p-3">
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
