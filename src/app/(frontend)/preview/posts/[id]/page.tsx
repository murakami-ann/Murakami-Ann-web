import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { getViewer } from '@/lib/viewer'

import { PostBodyTop, PostHead } from '../../../posts/PostArticle'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'プレビュー', robots: { index: false, follow: false } }

type Props = { params: Promise<{ id: string }> }

/**
 * 記事のプレビュー（管理画面の「プレビュー」ボタンから開く）。
 * スタッフだけが開ける。保存した最新の下書きを、公開ページと同じ見た目で表示する。
 * コメント・会員の操作・広告・既読の記録は出さない。
 */
export default async function PostPreviewPage({ params }: Props) {
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()

  const { payload, staff } = await getViewer()
  if (!staff) redirect(`/admin/login?redirect=${encodeURIComponent(`/preview/posts/${id}`)}`)

  const post = await payload
    .findByID({ collection: 'posts', id: Number(id), draft: true, depth: 1, user: staff, overrideAccess: false })
    .catch(() => null)
  if (!post) notFound()

  const lang = post.language === 'en' ? 'en' : 'ja'
  const published = post._status === 'published'

  return (
    <article lang={lang}>
      <PostHead
        post={post}
        lang={lang}
        notice={
          <p role="note" lang="ja" className="caution mt-4">
            プレビューです（{published ? '公開中の記事。保存した最新の内容を表示' : '未公開の下書き'}）。このページはスタッフにしか見えません。
            内容を変えたら、管理画面で保存してからこのページを再読み込みしてください。{' '}
            <Link className="link" href={`/admin/collections/posts/${post.id}`}>
              編集画面に戻る
            </Link>
          </p>
        }
      />
      <div className="section section-paper pt-10 sm:pt-14">
        <div className="mx-auto max-w-[860px] px-5">
          <div className="card px-5 py-8 sm:px-12 sm:py-12">
            <PostBodyTop post={post} lang={lang} />
          </div>
        </div>
      </div>
    </article>
  )
}
