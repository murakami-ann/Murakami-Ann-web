import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { listPosts } from '@/lib/posts'
import { getViewer } from '@/lib/viewer'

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
    <div className="mx-auto max-w-3xl px-4 sm:px-6" lang={category.language === 'en' ? 'en' : undefined}>
      <nav aria-label="パンくず" className="pt-8 text-sm text-stone-500" lang="ja">
        <Link href="/" className="link">
          ホーム
        </Link>
        <span aria-hidden className="mx-2 text-stone-300">/</span>
        <span aria-current="page">{category.name}</span>
      </nav>
      <header className="pt-6 pb-8">
        <p className="eyebrow">Category</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{category.name}</h1>
        {category.description ? <p className="mt-3 text-lg text-stone-600">{category.description}</p> : null}
        <p className="mt-2 font-mono text-sm tabular-nums text-stone-400">{posts.length} 本</p>
      </header>
      <PostList
        posts={posts}
        empty={
          <>
            このカテゴリの記事は準備中です。<Link href="/" className="link">新しい記事</Link>をご覧ください。
          </>
        }
      />
    </div>
  )
}
