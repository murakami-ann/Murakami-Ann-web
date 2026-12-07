import Link from 'next/link'
import type { ReactNode } from 'react'

import { formatDate, type ListedPost } from '@/lib/posts'

/** 小さな付記（会員限定・English）。標識の黄の小さな四角で示す */
export const Badge = ({ children }: { children: ReactNode; tone?: 'accent' | 'muted' }) => (
  <span className="inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold whitespace-nowrap text-muted">
    <span aria-hidden className="size-2 bg-sign ring-1 ring-sign-ink/40" />
    {children}
  </span>
)

/** 空の状態。何が起きているかと、次にできることを示す */
export const EmptyState = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="border-y border-rule py-10">
    <p className="font-serif text-lg">{title}</p>
    {children ? <div className="mt-2 text-muted">{children}</div> : null}
  </div>
)

/**
 * 記事一覧。航法ログのように、左の欄に日付、右に題を置く。箱にはしない。
 */
export const PostList = ({ posts, empty }: { posts: ListedPost[]; empty?: ReactNode }) =>
  posts.length === 0 ? (
    <EmptyState title="まだ記事がありません">{empty ?? '記事は準備中です。'}</EmptyState>
  ) : (
    <ul className="border-t border-ink">
      {posts.map((p) => (
        <li key={p.id} lang={p.language === 'en' ? 'en' : undefined} className="border-b border-rule">
          <Link href={`/posts/${p.slug}`} className="group grid gap-1 py-5 sm:grid-cols-[8.5rem_1fr] sm:gap-6">
            <time className="figures pt-1 text-[0.9375rem] text-muted">{formatDate(p.publishedAt)}</time>
            <div className="min-w-0">
              <p className="font-serif text-[1.1875rem] leading-snug font-semibold underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors group-hover:decoration-sign">
                {p.title}
              </p>
              {p.excerpt && !p.locked ? <p className="mt-1.5 line-clamp-2 text-[0.9375rem] text-muted">{p.excerpt}</p> : null}
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
                {p.categoryName ? <span>{p.categoryName}</span> : null}
                {p.visibility === 'members' ? <Badge>会員限定</Badge> : null}
                {p.language === 'en' ? <Badge>English</Badge> : null}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
