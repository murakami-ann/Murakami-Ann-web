import type { Metadata } from 'next'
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
    <div className="wrap" lang={category.language === 'en' ? 'en' : undefined}>
      <p className="section-label">Category</p>
      <h1>{category.name}</h1>
      {category.description ? <p>{category.description}</p> : null}
      <PostList posts={posts} />
    </div>
  )
}
