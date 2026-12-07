import Link from 'next/link'
import type { ReactNode } from 'react'

import { formatDate, type ListedPost } from '@/lib/posts'

export const Badge = ({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'muted' }) => (
  <span
    className={`inline-flex items-center rounded border px-1.5 font-mono text-[0.6875rem] leading-5 ${
      tone === 'accent' ? 'border-fuchsia-800/40 text-fuchsia-800' : 'border-stone-300 text-stone-500'
    }`}
  >
    {children}
  </span>
)

/** 空の状態。何が起きているかと、次にできることを示す */
export const EmptyState = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-stone-300 bg-white/50 px-6 py-10 text-center">
    <p className="font-semibold text-stone-700">{title}</p>
    {children ? <div className="mt-2 text-sm text-stone-500">{children}</div> : null}
  </div>
)

/**
 * 記事一覧。左に日付（等幅）、右にタイトル。ログブックの行のように縦に揃える。
 * 行全体をクリック範囲にする（Fittsの法則）。
 */
export const PostList = ({ posts, empty }: { posts: ListedPost[]; empty?: ReactNode }) =>
  posts.length === 0 ? (
    <EmptyState title="まだ記事がありません">{empty ?? '記事は準備中です。公開されるまでお待ちください。'}</EmptyState>
  ) : (
    <ul className="divide-y divide-stone-200 border-y border-stone-200">
      {posts.map((p) => (
        <li key={p.id} lang={p.language === 'en' ? 'en' : undefined}>
          <Link
            href={`/posts/${p.slug}`}
            className="group grid gap-1 py-4 transition-colors duration-150 hover:bg-white/60 sm:grid-cols-[7rem_1fr] sm:gap-6 sm:px-2"
          >
            <time className="font-mono text-sm tabular-nums text-stone-400 sm:pt-0.5">{formatDate(p.publishedAt)}</time>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold leading-snug text-stone-900 decoration-fuchsia-800 underline-offset-4 group-hover:underline">
                  {p.title}
                </span>
                {p.visibility === 'members' ? <Badge>会員限定</Badge> : null}
                {p.language === 'en' ? <Badge tone="muted">English</Badge> : null}
              </div>
              {p.excerpt && !p.locked ? <p className="mt-1 line-clamp-2 text-sm text-stone-500">{p.excerpt}</p> : null}
              {p.categoryName ? <p className="mt-1 text-xs text-stone-400">{p.categoryName}</p> : null}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
