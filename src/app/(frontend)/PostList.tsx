import Link from 'next/link'

import { formatDate, type ListedPost } from '@/lib/posts'

export const PostList = ({ posts }: { posts: ListedPost[] }) =>
  posts.length === 0 ? (
    <p className="hint">まだ記事がありません。</p>
  ) : (
    <ul className="post-list">
      {posts.map((p) => (
        <li key={p.id} lang={p.language === 'en' ? 'en' : undefined}>
          <Link className="title" href={`/posts/${p.slug}`}>
            {p.title}
          </Link>
          <div className="meta">
            {p.publishedAt ? <time className="mono">{formatDate(p.publishedAt)}</time> : null}
            {p.categoryName ? <span>{p.categoryName}</span> : null}
            {p.visibility === 'members' ? <span className="badge">会員限定</span> : null}
            {p.language === 'en' ? <span className="badge muted">English</span> : null}
          </div>
          {p.excerpt && !p.locked ? <p className="excerpt">{p.excerpt}</p> : null}
        </li>
      ))}
    </ul>
  )
