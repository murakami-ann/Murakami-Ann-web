import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ActionForm } from '@/components/ActionForm'
import { AdSlot } from '@/components/AdSense'
import { ReadTracker } from '@/components/ReadTracker'
import { RichText } from '@/components/RichText'
import { UnofficialNotice } from '@/components/UnofficialNotice'
import { airacCycle, isStale } from '@/lib/airac'
import { getMembershipStage } from '@/lib/env'
import { formatDate } from '@/lib/posts'
import { lexicalToPlain } from '@/lib/richtext'
import { tierAtLeast } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import { deleteComment, postComment, submitBackgroundNote, submitReport } from '../../actions'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

/** 閲覧権限を確認して記事を取得する。読めない会員限定記事はタイトルだけ返す */
const loadPost = async (slug: string) => {
  const { payload, user } = await getViewer()
  const res = await payload.find({
    collection: 'posts',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
    depth: 1,
    user,
    overrideAccess: false,
  })
  if (res.docs[0]) return { post: res.docs[0], locked: false as const }
  if (getMembershipStage() < 1) return null
  const locked = await payload.find({
    collection: 'posts',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }, { visibility: { equals: 'members' } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { title: true, slug: true, language: true },
  })
  return locked.docs[0] ? { post: locked.docs[0], locked: true as const } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await loadPost((await params).slug)
  if (!loaded) return {}
  if (loaded.locked) return { title: loaded.post.title, robots: { index: false } }
  const p = loaded.post
  const description = p.meta?.description || p.excerpt || lexicalToPlain(p.content)
  return {
    title: p.meta?.title || p.title,
    description,
    alternates: { canonical: `/posts/${p.slug}` },
    // 会員限定記事は検索エンジンに載せない
    robots: p.visibility === 'members' ? { index: false, follow: false } : undefined,
  }
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params
  const loaded = await loadPost(slug)
  if (!loaded) notFound()

  const { payload, user, member, suspendedMember } = await getViewer()
  const stage = getMembershipStage()
  const lang = loaded.post.language === 'en' ? 'en' : 'ja'
  const settings = await payload.findGlobal({ slug: 'siteSettings', depth: 0 })

  if (loaded.locked) {
    return (
      <article className="wrap" lang={lang}>
        <h1>{loaded.post.title}</h1>
        <div className="gate">
          <p>
            <span className="badge">会員限定</span>
          </p>
          {suspendedMember ? (
            <p>このアカウントは利用停止中のため、会員限定記事を読めません。</p>
          ) : (
            <>
              <p>この記事はブロンズ会員以上が読めます。メールアドレスだけで登録できます。</p>
              <p>
                <Link className="button" href="/account/register">
                  会員登録
                </Link>{' '}
                <Link className="button secondary" href={`/account/login?next=/posts/${slug}`}>
                  ログイン
                </Link>
              </p>
            </>
          )}
        </div>
        <UnofficialNotice settings={settings} lang={lang} />
      </article>
    )
  }

  const post = loaded.post
  const author = typeof post.author === 'object' ? post.author : null
  const category = typeof post.category === 'object' ? post.category : null
  const checked = post.checkedAt ? new Date(post.checkedAt) : null
  const airac = checked ? airacCycle(checked) : null
  const path = `/posts/${post.slug}`

  const [notes, comments] = await Promise.all([
    payload.find({
      collection: 'backgroundNotes',
      where: { and: [{ post: { equals: post.id } }, { status: { equals: 'approved' } }] },
      sort: 'createdAt',
      limit: 50,
      depth: 0,
      user,
      overrideAccess: false,
    }),
    stage >= 3
      ? payload.find({
          collection: 'comments',
          where: { and: [{ post: { equals: post.id } }, { status: { equals: 'visible' } }] },
          sort: 'createdAt',
          limit: 200,
          depth: 0,
          user,
          overrideAccess: false,
        })
      : null,
  ])

  const t = lang === 'en'
    ? { checked: 'Checked', sources: 'Sources', noSources: 'No sources listed.', stale: 'This article was last checked over a year ago. Information may be out of date.' }
    : { checked: '確認日', sources: '出典', noSources: '出典の記載はありません。', stale: '確認日から1年以上たっています。情報が古い可能性があります。' }

  return (
    <article className="wrap" lang={lang}>
      <header className="article-head">
        {category ? (
          <p className="section-label">
            <Link href={`/categories/${category.slug}`}>{category.name}</Link>
          </p>
        ) : null}
        <h1>{post.title}</h1>
        <div className="meta">
          {post.publishedAt ? <time className="mono">{formatDate(post.publishedAt)}</time> : null}
          {author ? <span>{author.penName}</span> : null}
          {post.visibility === 'members' ? <span className="badge">会員限定</span> : null}
        </div>
      </header>

      <section className="source-panel" aria-label={t.sources}>
        <header>
          <dl style={{ display: 'contents' }}>
            <div>
              <dt>{t.checked}</dt>
              <dd>{checked ? formatDate(post.checkedAt) : '—'}</dd>
            </div>
            <div>
              <dt>AIRAC</dt>
              <dd>{airac?.ident ?? '—'}</dd>
            </div>
          </dl>
        </header>
        {post.sources?.length ? (
          <ol>
            {post.sources.map((s) => (
              <li key={s.id}>
                {s.url ? (
                  <a href={s.url} rel="noopener noreferrer nofollow" target="_blank">
                    {s.title}
                  </a>
                ) : (
                  s.title
                )}
                {s.checkedAt ? <span className="mono hint"> （{formatDate(s.checkedAt)}）</span> : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">{t.noSources}</p>
        )}
        {isStale(post.checkedAt) ? <p className="stale">{t.stale}</p> : null}
      </section>

      <RichText id="post-body" data={post.content as SerializedEditorState} />
      {member ? <ReadTracker postId={post.id} targetId="post-body" /> : null}

      {notes.docs.length > 0 ? (
        <section className="box" aria-label="背景情報">
          <h2>背景情報・出典の追加</h2>
          {notes.docs.map((n) => (
            <div key={n.id} className="note-item">
              <p className="comment-body">{n.body}</p>
              {n.sources?.length ? (
                <ul>
                  {n.sources.map((s) => (
                    <li key={s.id}>
                      {s.url ? (
                        <a href={s.url} rel="noopener noreferrer nofollow ugc" target="_blank">
                          {s.title}
                        </a>
                      ) : (
                        s.title
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="who">会員からの{n.kind === 'addition' ? '追加' : '提案'}（書き手が確認済み）</div>
            </div>
          ))}
        </section>
      ) : null}

      <UnofficialNotice settings={settings} lang={lang} />
      <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE} />

      {member && stage >= 1 ? (
        <section aria-label="会員の操作" lang="ja">
          <details className="panel">
            <summary>誤り報告・情報提供</summary>
            <div>
              <ActionForm action={submitReport} submitLabel="送信する">
                <input type="hidden" name="postId" value={post.id} />
                <label>
                  種類
                  <select name="type" defaultValue="errorReport">
                    <option value="errorReport">誤り報告</option>
                    <option value="infoProvision">情報提供</option>
                  </select>
                </label>
                <label>
                  内容
                  <textarea name="body" required maxLength={4000} />
                </label>
                <label>
                  根拠となる公開資料のURL <span className="hint">（任意）</span>
                  <input type="url" name="sourceUrl" />
                </label>
                <p className="hint">個人を特定できる情報、内部資料、非公開の運用は書かないでください。</p>
              </ActionForm>
            </div>
          </details>

          {stage >= 2 && tierAtLeast(member.tier, 'platinum') ? (
            <details className="panel">
              <summary>背景情報・出典を{member.tier === 'diamond' ? '追加する' : '提案する'}</summary>
              <div>
                <ActionForm action={submitBackgroundNote} submitLabel="送信する">
                  <input type="hidden" name="postId" value={post.id} />
                  <label>
                    内容
                    <textarea name="body" required maxLength={2000} />
                  </label>
                  <label>
                    出典の資料名
                    <input type="text" name="sourceTitle" maxLength={200} />
                  </label>
                  <label>
                    出典のURL
                    <input type="url" name="sourceUrl" />
                  </label>
                  <p className="hint">書き手が承認するまで公開されません。</p>
                </ActionForm>
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      {comments ? (
        <section className="box" aria-label="コメント" lang="ja">
          <h2>コメント</h2>
          {comments.docs.length === 0 ? <p className="hint">まだコメントはありません。</p> : null}
          {comments.docs.map((c) => {
            const mine = member && c.member != null && String(typeof c.member === 'object' ? c.member.id : c.member) === String(member.id)
            return (
              <div key={c.id} className="note-item">
                <div className="who">
                  {c.authorName} ・ <time className="mono">{formatDate(c.createdAt)}</time>
                </div>
                <p className="comment-body">{c.body}</p>
                {mine ? (
                  <ActionForm action={deleteComment} submitLabel="自分のコメントを削除" resetOnSuccess={false}>
                    <input type="hidden" name="commentId" value={c.id} />
                    <input type="hidden" name="path" value={path} />
                  </ActionForm>
                ) : null}
              </div>
            )
          })}
          {member?.tier === 'diamond' ? (
            <ActionForm action={postComment} submitLabel="コメントする">
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="path" value={path} />
              <label>
                コメント <span className="hint">（投稿と同時に公開されます。編集はできません）</span>
                <textarea name="body" required maxLength={1000} />
              </label>
            </ActionForm>
          ) : (
            <p className="hint">コメントできるのはダイヤモンド会員だけです。個別の相談には応じていません。</p>
          )}
        </section>
      ) : null}
    </article>
  )
}
