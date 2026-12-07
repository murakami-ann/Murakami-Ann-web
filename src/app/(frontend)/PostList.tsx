import Link from 'next/link'
import type { ReactNode } from 'react'

import { SkyArt } from '@/components/SkyArt'
import { DICTS, type Lang } from '@/lib/i18n'
import { formatDate, type ListedPost } from '@/lib/posts'

export const Badge = ({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'muted' }) => (
  <span className={`tag ${tone === 'accent' ? 'tag-accent' : ''}`}>{children}</span>
)

/** 空の状態。何が起きているかと、次にできることを示す */
export const EmptyState = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="card px-6 py-12 text-center">
    <p className="text-lg font-bold">{title}</p>
    {children ? <div className="mt-2 text-sub">{children}</div> : null}
  </div>
)

type Media = { url?: string | null; alt?: string | null; sizes?: { card?: { url?: string | null } | null } | null }

const cardImage = (img: ListedPost['heroImage']) => {
  if (!img || typeof img !== 'object') return null
  const m = img as Media
  const url = m.sizes?.card?.url || m.url
  return url ? { url, alt: m.alt ?? '' } : null
}

/** 記事カード。画像は見出し画像（card サイズ）。ない記事は空の図柄で代用する */
const PostCard = ({ p, lang }: { p: ListedPost; lang: Lang }) => {
  const img = cardImage(p.heroImage)
  const cat = lang === 'en' && p.categoryNameEn ? p.categoryNameEn : p.categoryName
  const catLangAttr = lang === 'en' && !p.categoryNameEn ? 'ja' : undefined
  return (
    <li lang={p.language === 'en' ? 'en' : undefined} className="h-full">
      <Link href={`/posts/${p.slug}`} className="card group flex h-full flex-col transition-shadow hover:shadow-[0_6px_24px_rgb(57_30_11/0.16)]">
        <div className="relative aspect-[16/9] overflow-hidden bg-linear-to-br from-cream to-cream-deep">
          {img ? (
            // R2 の公開URLを直接読むため next/image は使わない
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img.url} alt={img.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
          ) : (
            <>
              <SkyArt />
              {cat ? (
                <span aria-hidden lang={catLangAttr} className="absolute bottom-3 left-4 text-sm font-bold tracking-wide text-bark">
                  {cat}
                </span>
              ) : null}
            </>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-5">
          <p className="flex flex-wrap gap-1.5">
            {cat ? <span className="tag" lang={catLangAttr}>{cat}</span> : null}
            {p.visibility === 'members' ? <Badge>{DICTS[lang].membersOnly}</Badge> : null}
            {p.language === 'en' && lang === 'ja' ? <span className="tag bg-sub">English</span> : null}
            {p.language === 'ja' && lang === 'en' ? <span className="tag bg-sub" lang="ja">日本語</span> : null}
          </p>
          <time className="text-[0.8125rem] text-sub tabular-nums">{formatDate(p.publishedAt).replaceAll('-', '.')}</time>
          <p className="text-[1.0625rem] leading-snug font-bold group-hover:text-brown group-hover:underline">{p.title}</p>
          {p.excerpt && !p.locked ? <p className="line-clamp-2 text-sm text-sub">{p.excerpt}</p> : null}
        </div>
      </Link>
    </li>
  )
}

export const PostList = ({ posts, empty, lang = 'ja' }: { posts: ListedPost[]; empty?: ReactNode; lang?: Lang }) =>
  posts.length === 0 ? (
    <EmptyState title={DICTS[lang].noPosts}>{empty}</EmptyState>
  ) : (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => (
        <PostCard key={p.id} p={p} lang={lang} />
      ))}
    </ul>
  )
