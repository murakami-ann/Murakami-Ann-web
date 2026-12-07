import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { listPosts } from '@/lib/posts'
import { getViewer } from '@/lib/viewer'

import { Breadcrumb } from '../../Breadcrumb'
import { PageBand } from '../../PageBand'
import { PostList } from '../../PostList'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

const getCategory = async (slug: string) => {
  const { payload } = await getViewer()
  const res = await payload.find({ collection: 'categories', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
  return res.docs[0] ?? null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCategory((await params).slug)
  return c ? { title: c.name, description: c.description ?? undefined } : {}
}

export default async function CategoryPage({ params }: Props) {
  const category = await getCategory((await params).slug)
  if (!category) notFound()
  const posts = await listPosts({ category: { equals: category.id } }, 100)
  const lang = category.language === 'en' ? 'en' : undefined
  return (
    <>
      <PageBand lang={lang}>
        <Breadcrumb items={[{ href: '/', label: 'ホーム' }]} />
        <h1 className="page-title mt-4">{category.name}</h1>
        {category.description ? <p className="mt-3 max-w-[40em] text-white/90">{category.description}</p> : null}
      </PageBand>
      <section className="section section-mist" lang={lang}>
        <div className="container-wide">
          <p className="mb-6 text-sm text-sub" lang="ja">
            {posts.length} 件の記事
          </p>
          <PostList
            posts={posts}
            empty={
              <>
                このカテゴリの記事は準備中です。
                <Link href="/" className="link">
                  トップページ
                </Link>
                から新しい記事をご覧ください。
              </>
            }
          />
        </div>
      </section>
    </>
  )
}
