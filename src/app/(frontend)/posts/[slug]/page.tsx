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
import { formatDate, listPosts } from '@/lib/posts'
import { lexicalToPlain } from '@/lib/richtext'
import { tierAtLeast } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import { Badge, PostList } from '../../PostList'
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
      <article className="mx-auto max-w-3xl px-4 sm:px-6" lang={lang}>
        <header className="pt-10 pb-6">
          <Badge>会員限定</Badge>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{loaded.post.title}</h1>
        </header>
        {/* ゲート: 何が読めないか・なぜか・次に何をすればよいかを1か所で示す */}
        <div className="card relative overflow-hidden p-6 sm:p-8" lang="ja">
          <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-fuchsia-800" />
          {suspendedMember ? (
            <p className="text-stone-700">このアカウントは利用停止中のため、会員限定記事を読めません。</p>
          ) : (
            <>
              <p className="text-lg font-semibold text-stone-900">この記事は会員（ブロンズ以上）が読めます</p>
              <p className="mt-2 text-stone-600">メールアドレスだけで登録できます。登録は無料です。</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link className="btn" href="/account/register">
                  会員登録
                </Link>
                <Link className="btn-secondary" href={`/account/login?next=/posts/${slug}`}>
                  ログイン
                </Link>
              </div>
            </>
          )}
        </div>
        <div className="mt-12">
          <UnofficialNotice settings={settings} lang={lang} />
        </div>
      </article>
    )
  }

  const post = loaded.post
  const author = typeof post.author === 'object' ? post.author : null
  const category = typeof post.category === 'object' ? post.category : null
  const checked = post.checkedAt ? new Date(post.checkedAt) : null
  const airac = checked ? airacCycle(checked) : null
  const path = `/posts/${post.slug}`

  const [notes, comments, relatedAll] = await Promise.all([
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
    listPosts(category ? { category: { equals: category.id } } : {}, 6),
  ])
  const related = relatedAll.filter((p) => p.id !== post.id).slice(0, 4)

  const t = lang === 'en'
    ? { checked: 'Checked', sources: 'Sources', noSources: 'No sources listed.', stale: 'This article was last checked over a year ago. Information may be out of date.' }
    : { checked: '確認日', sources: '出典', noSources: '出典の記載はありません。', stale: '確認日から1年以上たっています。情報が古い可能性があります。' }

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6" lang={lang}>
      <nav aria-label="パンくず" className="pt-8 text-sm text-stone-500" lang="ja">
        <Link href="/" className="link">
          ホーム
        </Link>
        {category ? (
          <>
            <span aria-hidden className="mx-2 text-stone-300">/</span>
            <Link href={`/categories/${category.slug}`} className="link">
              {category.name}
            </Link>
          </>
        ) : null}
      </nav>

      <header className="pt-6 pb-8">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{post.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-stone-500">
          {post.publishedAt ? <time className="font-mono tabular-nums">{formatDate(post.publishedAt)}</time> : null}
          {author ? <span>{author.penName}</span> : null}
          {post.visibility === 'members' ? <Badge>会員限定</Badge> : null}
        </div>
      </header>

      {/* 出典パネル: 航空チャートの欄外注記のように、確認日とAIRACを等幅で並べる */}
      <section aria-label={t.sources} className="card mb-10 overflow-hidden text-sm">
        <dl className="grid grid-cols-2 divide-x divide-stone-200 border-b border-stone-200 bg-stone-100/60">
          <div className="px-4 py-3">
            <dt className="eyebrow text-stone-500">{t.checked}</dt>
            <dd className="mt-1 font-mono text-base tabular-nums text-stone-900">{checked ? formatDate(post.checkedAt) : '—'}</dd>
          </div>
          <div className="px-4 py-3">
            <dt className="eyebrow text-stone-500">AIRAC</dt>
            <dd className="mt-1 font-mono text-base tabular-nums text-stone-900">{airac?.ident ?? '—'}</dd>
          </div>
        </dl>
        <div className="px-4 py-3">
          <p className="eyebrow mb-2 text-stone-500">{t.sources}</p>
          {post.sources?.length ? (
            <ol className="list-decimal space-y-1 pl-5 marker:font-mono marker:text-stone-400">
              {post.sources.map((s) => (
                <li key={s.id}>
                  {s.url ? (
                    <a href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="link">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                  {s.checkedAt ? <span className="ml-2 font-mono text-xs tabular-nums text-stone-400">{formatDate(s.checkedAt)}</span> : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-stone-500">{t.noSources}</p>
          )}
        </div>
        {isStale(post.checkedAt) ? (
          <p role="note" className="flex gap-2 border-t border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
            <span aria-hidden className="font-mono font-semibold">!</span>
            {t.stale}
          </p>
        ) : null}
      </section>

      <RichText id="post-body" data={post.content as SerializedEditorState} />
      {member ? <ReadTracker postId={post.id} targetId="post-body" /> : null}

      {notes.docs.length > 0 ? (
        <section aria-labelledby="notes-h" className="mt-14">
          <h2 id="notes-h" className="mb-4 text-xl font-semibold tracking-tight">
            背景情報・出典の追加
          </h2>
          <ul className="space-y-3">
            {notes.docs.map((n) => (
              <li key={n.id} className="border-l-2 border-fuchsia-800/40 pl-4">
                <p className="leading-relaxed whitespace-pre-wrap text-stone-800">{n.body}</p>
                {n.sources?.length ? (
                  <ul className="mt-2 space-y-1 text-sm">
                    {n.sources.map((s) => (
                      <li key={s.id}>
                        {s.url ? (
                          <a href={s.url} rel="noopener noreferrer nofollow ugc" target="_blank" className="link">
                            {s.title}
                          </a>
                        ) : (
                          s.title
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-2 text-xs text-stone-400">会員からの{n.kind === 'addition' ? '追加' : '提案'}（書き手が確認済み）</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-14">
        <UnofficialNotice settings={settings} lang={lang} />
      </div>
      <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE} />

      {/* 行き止まりを作らない: 同じカテゴリの記事へつなぐ */}
      {related.length > 0 ? (
        <section aria-labelledby="related-h" className="mt-14" lang="ja">
          <h2 id="related-h" className="mb-4 text-xl font-semibold tracking-tight">
            {category ? `${category.name}の記事` : 'ほかの記事'}
          </h2>
          <PostList posts={related} />
          {category ? (
            <p className="mt-4 text-right text-sm">
              <Link href={`/categories/${category.slug}`} className="link">
                {category.name}の記事をすべて見る →
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}

      {member && stage >= 1 ? (
        <section aria-label="会員の操作" className="mt-14 space-y-3" lang="ja">
          <details className="disclosure">
            <summary>誤り報告・情報提供</summary>
            <div>
              <ActionForm action={submitReport} submitLabel="送信する">
                <input type="hidden" name="postId" value={post.id} />
                <label className="field">
                  種類
                  <select name="type" defaultValue="errorReport" className="input">
                    <option value="errorReport">誤り報告</option>
                    <option value="infoProvision">情報提供</option>
                  </select>
                </label>
                <label className="field">
                  内容
                  <textarea name="body" required maxLength={4000} className="input" />
                </label>
                <label className="field">
                  <span>
                    根拠となる公開資料のURL <span className="hint">（任意）</span>
                  </span>
                  <input type="url" name="sourceUrl" className="input" placeholder="https://" />
                </label>
                <p className="hint">個人を特定できる情報、内部資料、非公開の運用は書かないでください。</p>
              </ActionForm>
            </div>
          </details>

          {stage >= 2 && tierAtLeast(member.tier, 'platinum') ? (
            <details className="disclosure">
              <summary>背景情報・出典を{member.tier === 'diamond' ? '追加する' : '提案する'}</summary>
              <div>
                <ActionForm action={submitBackgroundNote} submitLabel="送信する">
                  <input type="hidden" name="postId" value={post.id} />
                  <label className="field">
                    内容
                    <textarea name="body" required maxLength={2000} className="input" />
                  </label>
                  <label className="field">
                    出典の資料名
                    <input type="text" name="sourceTitle" maxLength={200} className="input" />
                  </label>
                  <label className="field">
                    出典のURL
                    <input type="url" name="sourceUrl" className="input" placeholder="https://" />
                  </label>
                  <p className="hint">書き手が承認するまで公開されません。</p>
                </ActionForm>
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      {comments ? (
        <section aria-labelledby="comments-h" className="mt-14" lang="ja">
          <h2 id="comments-h" className="mb-4 flex items-baseline gap-3 text-xl font-semibold tracking-tight">
            コメント
            <span className="font-mono text-sm font-normal tabular-nums text-stone-400">{comments.docs.length}</span>
          </h2>
          {comments.docs.length === 0 ? <p className="text-sm text-stone-500">まだコメントはありません。</p> : null}
          <ul className="divide-y divide-stone-200">
            {comments.docs.map((c) => {
              const mine = member && c.member != null && String(typeof c.member === 'object' ? c.member.id : c.member) === String(member.id)
              return (
                <li key={c.id} className="py-4">
                  <p className="flex flex-wrap gap-x-3 text-sm">
                    <span className="font-semibold text-stone-800">{c.authorName}</span>
                    <time className="font-mono tabular-nums text-stone-400">{formatDate(c.createdAt)}</time>
                  </p>
                  <p className="mt-1 leading-relaxed whitespace-pre-wrap text-stone-800">{c.body}</p>
                  {mine ? (
                    <div className="mt-2">
                      <ActionForm action={deleteComment} submitLabel="自分のコメントを削除" resetOnSuccess={false} quiet>
                        <input type="hidden" name="commentId" value={c.id} />
                        <input type="hidden" name="path" value={path} />
                      </ActionForm>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {member?.tier === 'diamond' ? (
            <div className="card mt-6 p-4 sm:p-5">
              <ActionForm action={postComment} submitLabel="コメントする">
                <input type="hidden" name="postId" value={post.id} />
                <input type="hidden" name="path" value={path} />
                <label className="field">
                  コメント
                  <textarea name="body" required maxLength={1000} className="input" />
                  <span className="hint">投稿と同時に公開されます。編集はできません。</span>
                </label>
              </ActionForm>
            </div>
          ) : (
            <p className="mt-4 text-sm text-stone-500">コメントできるのはダイヤモンド会員だけです。個別の相談には応じていません。</p>
          )}
        </section>
      ) : null}
    </article>
  )
}
