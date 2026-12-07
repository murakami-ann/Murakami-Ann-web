import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { listPosts } from '@/lib/posts'
import { getViewer } from '@/lib/viewer'

import { Breadcrumb } from '../../Breadcrumb'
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
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8" lang={category.language === 'en' ? 'en' : undefined}>
      <Breadcrumb items={[{ href: '/', label: 'ホーム' }]} />
      <header className="max-w-[40em] pt-6 pb-10">
        <h1 className="page-title">{category.name}</h1>
        {category.description ? <p className="lead mt-3">{category.description}</p> : null}
        <p className="mt-3 text-sm text-muted" lang="ja">
          記事 <span className="figures text-base text-ink">{posts.length}</span> 本
        </p>
      </header>
      <div className="max-w-[48rem]">
        <PostList
          posts={posts}
          empty={
            <>
              このカテゴリの記事は準備中です。
              <Link href="/" className="link">
                新しい記事
              </Link>
              をご覧ください。
            </>
          }
        />
      </div>
    </div>
  )
}
