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

import { Breadcrumb } from '../../Breadcrumb'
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
      <article className="mx-auto max-w-6xl px-4 sm:px-8" lang={lang}>
        <header className="max-w-[40em] pt-12 pb-8">
          <Badge>会員限定</Badge>
          <h1 className="page-title mt-3">{loaded.post.title}</h1>
        </header>
        <div className="max-w-[40em] border-t-4 border-ink pt-6" lang="ja">
          {suspendedMember ? (
            <p>このアカウントは利用停止中のため、会員限定記事を読めません。</p>
          ) : (
            <>
              <p className="font-serif text-xl">この記事は会員（ブロンズ以上）が読めます</p>
              <p className="mt-2 text-muted">メールアドレスだけで登録できます。登録は無料です。</p>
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
        <div className="mt-16">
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
    <article className="mx-auto max-w-6xl px-4 sm:px-8" lang={lang}>
      <Breadcrumb items={[{ href: '/', label: 'ホーム' }, ...(category ? [{ href: `/categories/${category.slug}`, label: category.name }] : [])]} />

      <header className="max-w-[40em] pt-6 pb-8">
        <h1 className="page-title">{post.title}</h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.9375rem] text-muted">
          {post.publishedAt ? <time className="figures">{formatDate(post.publishedAt)}</time> : null}
          {author ? <span>{author.penName}</span> : null}
          {post.visibility === 'members' ? <Badge>会員限定</Badge> : null}
        </p>
      </header>

      {/* 出典: 航空図の欄外注記のように、確認日とAIRACを数字で大きく見せる */}
      <section aria-label={t.sources} className="mb-12 max-w-[40em] border-y border-ink py-4">
        <dl className="flex flex-wrap gap-x-10 gap-y-2">
          <div>
            <dt className="text-[0.8125rem] text-muted">{t.checked}</dt>
            <dd className="figures text-[1.375rem] leading-tight font-semibold">{checked ? formatDate(post.checkedAt) : '—'}</dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-muted">AIRAC</dt>
            <dd className="figures text-[1.375rem] leading-tight font-semibold">{airac?.ident ?? '—'}</dd>
          </div>
        </dl>
        <div className="mt-4 text-[0.9375rem]">
          <p className="text-[0.8125rem] text-muted">{t.sources}</p>
          {post.sources?.length ? (
            <ol className="mt-1 list-decimal space-y-1 pl-5 marker:font-sign marker:text-muted">
              {post.sources.map((s) => (
                <li key={s.id}>
                  {s.url ? (
                    <a href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="link">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                  {s.checkedAt ? <span className="figures ml-2 text-sm text-muted">{formatDate(s.checkedAt)}</span> : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-1 text-muted">{t.noSources}</p>
          )}
        </div>
        {isStale(post.checkedAt) ? (
          <p role="note" className="caution mt-4">
            {t.stale}
          </p>
        ) : null}
      </section>

      <RichText id="post-body" data={post.content as SerializedEditorState} />
      {member ? <ReadTracker postId={post.id} targetId="post-body" /> : null}

      <div className="max-w-[40em]">
        {notes.docs.length > 0 ? (
          <section aria-labelledby="notes-h" className="mt-16">
            <h2 id="notes-h" className="section-title mb-4">
              背景情報・出典の追加
            </h2>
            <ul className="space-y-6">
              {notes.docs.map((n) => (
                <li key={n.id} className="border-l-2 border-sign pl-4">
                  <p className="leading-relaxed whitespace-pre-wrap">{n.body}</p>
                  {n.sources?.length ? (
                    <ul className="mt-2 space-y-1 text-[0.9375rem]">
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
                  <p className="mt-2 text-[0.8125rem] text-muted">会員からの{n.kind === 'addition' ? '追加' : '提案'}（書き手が確認済み）</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="mt-16">
          <UnofficialNotice settings={settings} lang={lang} />
        </div>
        <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE} />

        {related.length > 0 ? (
          <section aria-labelledby="related-h" className="mt-16" lang="ja">
            <h2 id="related-h" className="section-title mb-5">
              {category ? `${category.name}の記事` : 'ほかの記事'}
            </h2>
            <PostList posts={related} />
            {category ? (
              <p className="mt-4 text-[0.9375rem]">
                <Link href={`/categories/${category.slug}`} className="link">
                  {category.name}の記事をすべて見る
                </Link>
              </p>
            ) : null}
          </section>
        ) : null}

        {member && stage >= 1 ? (
          <section aria-label="会員の操作" className="mt-16" lang="ja">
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
          <section aria-labelledby="comments-h" className="mt-16" lang="ja">
            <h2 id="comments-h" className="section-title mb-4">
              コメント <span className="figures ml-1 text-base font-normal text-muted">{comments.docs.length}</span>
            </h2>
            {comments.docs.length === 0 ? <p className="text-muted">まだコメントはありません。</p> : null}
            <ul>
              {comments.docs.map((c) => {
                const mine = member && c.member != null && String(typeof c.member === 'object' ? c.member.id : c.member) === String(member.id)
                return (
                  <li key={c.id} className="border-b border-rule py-5">
                    <p className="flex flex-wrap gap-x-4 text-[0.9375rem]">
                      <span className="font-semibold">{c.authorName}</span>
                      <time className="figures text-muted">{formatDate(c.createdAt)}</time>
                    </p>
                    <p className="mt-1 leading-relaxed whitespace-pre-wrap">{c.body}</p>
                    {mine ? (
                      <div className="mt-3">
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
              <div className="mt-8">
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
              <p className="mt-4 text-[0.9375rem] text-muted">コメントできるのはダイヤモンド会員だけです。個別の相談には応じていません。</p>
            )}
          </section>
        ) : null}
      </div>
    </article>
  )
}
