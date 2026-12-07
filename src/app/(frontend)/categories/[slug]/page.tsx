import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { categoryHref, getCategoryTree } from '@/lib/categories'
import { catDescription, catLang, catName } from '@/lib/i18n'
import { getDict } from '@/lib/lang'
import { listPosts } from '@/lib/posts'
import { getViewer } from '@/lib/viewer'

import { Breadcrumb } from '../../Breadcrumb'
import { PageBand } from '../../PageBand'
import { PostList } from '../../PostList'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

const load = async (slug: string) => {
  const { payload } = await getViewer()
  const tree = await getCategoryTree(payload)
  const category = tree.all.find((c) => c.slug === slug)
  if (!category) return null
  return {
    category,
    parent: tree.parentOf(category),
    children: tree.all.filter((c) => (typeof c.parent === 'object' ? c.parent?.id : c.parent) === category.id),
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await load((await params).slug)
  if (!loaded) return {}
  const { lang } = await getDict()
  return { title: catName(loaded.category, lang), description: catDescription(loaded.category, lang) ?? undefined }
}

export default async function CategoryPage({ params }: Props) {
  const loaded = await load((await params).slug)
  if (!loaded) notFound()
  const { category, parent, children } = loaded
  const { lang, t } = await getDict()

  // 親カテゴリのページには、子カテゴリの記事もまとめて出す
  const ids = [category.id, ...children.map((c) => c.id)]
  const posts = await listPosts({ and: [{ category: { in: ids } }, { language: { equals: lang } }] }, 100)
  const desc = catDescription(category, lang)

  return (
    <>
      <PageBand>
        <Breadcrumb
          label={lang === 'en' ? 'Breadcrumb' : 'パンくず'}
          items={[
            { href: '/', label: t.home },
            ...(parent ? [{ href: categoryHref(parent), label: catName(parent, lang), lang: catLang(parent, lang) }] : []),
          ]}
        />
        <h1 className="page-title mt-4" lang={catLang(category, lang)}>
          {catName(category, lang)}
        </h1>
        {desc ? <p className="mt-3 max-w-[40em] text-brown">{desc}</p> : null}
        {children.length ? (
          <nav aria-label={t.subcats} className="mt-6">
            <ul className="flex flex-wrap gap-2">
              {children.map((k) => (
                <li key={k.id}>
                  <Link
                    href={categoryHref(k)}
                    lang={catLang(k, lang)}
                    className="inline-flex min-h-10 items-center rounded-full border border-bark/40 bg-paper px-4 text-sm font-bold hover:bg-white"
                  >
                    {catName(k, lang)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </PageBand>
      <section className="section section-paper">
        <div className="container-wide">
          <p className="mb-6 text-sm text-sub">{t.postCount(posts.length)}</p>
          <PostList
            posts={posts}
            lang={lang}
            empty={
              <>
                {t.noPostsHere}{' '}
                <Link href="/" className="link">
                  {t.backHome}
                </Link>
              </>
            }
          />
        </div>
      </section>
    </>
  )
}
