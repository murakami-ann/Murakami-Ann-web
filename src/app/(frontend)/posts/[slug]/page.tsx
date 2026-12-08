import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ActionForm } from '@/components/ActionForm'
import { DiscordLink } from '@/components/DiscordLink'
import { AdSlot } from '@/components/AdSense'
import { ReadTracker } from '@/components/ReadTracker'
import { UnofficialNotice } from '@/components/UnofficialNotice'
import { commentGate } from '@/lib/commentGate'
import { categoryHref } from '@/lib/categories'
import { getMembershipStage } from '@/lib/env'
import { catName } from '@/lib/i18n'
import { getDict } from '@/lib/lang'
import { formatDate, listPosts } from '@/lib/posts'
import { lexicalToPlain } from '@/lib/richtext'
import { tierAtLeast } from '@/lib/tiers'
import { getViewer } from '@/lib/viewer'

import { Breadcrumb } from '../../Breadcrumb'
import { PostBodyTop, PostHead } from '../PostArticle'
import { PageBand } from '../../PageBand'
import { Badge, PostList } from '../../PostList'
import { deleteComment, postComment, submitBackgroundNote, submitReport } from '../../actions'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ discord?: string }> }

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
    where: {
      and: [
        { slug: { equals: slug } },
        { _status: { equals: 'published' } },
        { visibility: { equals: 'members' } },
      ],
    },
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

export default async function PostPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { discord: discordResult } = await searchParams
  const loaded = await loadPost(slug)
  if (!loaded) notFound()

  const { payload, user, member, suspendedMember } = await getViewer()
  const stage = getMembershipStage()
  const lang = loaded.post.language === 'en' ? 'en' : 'ja'
  // 画面の文言（パンくず・関連記事）は表示言語、本文まわりは記事の言語に従う
  const { lang: ui, t: ui18n } = await getDict()
  const crumbLabel = ui === 'en' ? 'Breadcrumb' : 'パンくず'
  const settings = await payload.findGlobal({ slug: 'siteSettings', depth: 0 })

  if (loaded.locked) {
    return (
      <>
        <PageBand lang={lang}>
          <Breadcrumb lang={ui} label={crumbLabel} items={[{ href: '/', label: ui18n.home }]} />
          <p className="mt-4">
            <Badge>{ui18n.membersOnly}</Badge>
          </p>
          <h1 className="page-title mt-3 max-w-[30em]">{loaded.post.title}</h1>
        </PageBand>
        <div className="section section-paper" lang={lang}>
          <div className="mx-auto max-w-[760px] px-5">
            <div className="card p-6 text-center sm:p-10" lang="ja">
              {suspendedMember ? (
                <p>このアカウントは利用停止中のため、会員限定記事を読めません。</p>
              ) : (
                <>
                  <p className="text-xl font-bold">この記事は会員（ブロンズ以上）が読めます</p>
                  <p className="mt-2 text-sub">
                    メールアドレスだけで登録できます。登録は無料です。
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Link className="btn-primary" href="/account/register">
                      会員登録
                    </Link>
                    <Link
                      className="btn-white border-2 border-ink shadow-none"
                      href={`/account/login?next=/posts/${slug}`}
                    >
                      ログイン
                    </Link>
                  </div>
                </>
              )}
            </div>
            <div className="mt-10">
              <UnofficialNotice settings={settings} lang={lang} />
            </div>
          </div>
        </div>
      </>
    )
  }

  const post = loaded.post
  const category = typeof post.category === 'object' ? post.category : null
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
    listPosts(
      {
        and: [category ? { category: { equals: category.id } } : {}, { language: { equals: ui } }],
      },
      6,
    ),
  ])
  const related = relatedAll.filter((p) => p.id !== post.id).slice(0, 4)

  return (
    <article lang={lang}>
      <PostHead post={post} lang={lang} />

      <div className="section section-paper pt-10 sm:pt-14">
        <div className="mx-auto max-w-[860px] px-5">
          <div className="card px-5 py-8 sm:px-12 sm:py-12">
            <PostBodyTop post={post} lang={lang} />
            {member ? <ReadTracker postId={post.id} targetId="post-body" /> : null}

            {notes.docs.length > 0 ? (
              <section aria-labelledby="notes-h" className="mt-14">
                <h2 id="notes-h" className="mb-4 text-xl font-bold">
                  背景情報・出典の追加
                </h2>
                <ul className="space-y-4">
                  {notes.docs.map((n) => (
                    <li key={n.id} className="rounded-lg bg-paper px-5 py-4">
                      <p className="leading-relaxed whitespace-pre-wrap">{n.body}</p>
                      {n.sources?.length ? (
                        <ul className="mt-2 space-y-1 text-[0.9375rem]">
                          {n.sources.map((s) => (
                            <li key={s.id}>
                              {s.url ? (
                                <a
                                  href={s.url}
                                  rel="noopener noreferrer nofollow ugc"
                                  target="_blank"
                                  className="link"
                                >
                                  {s.title}
                                </a>
                              ) : (
                                s.title
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <p className="mt-2 text-[0.8125rem] text-sub">
                        会員からの{n.kind === 'addition' ? '追加' : '提案'}（書き手が確認済み）
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="mt-14">
              <UnofficialNotice settings={settings} lang={lang} />
            </div>
          </div>

          <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE} />

          {member && stage >= 1 ? (
            <section aria-label="会員の操作" className="mt-10" lang="ja">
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
                    <p className="hint">
                      個人を特定できる情報、内部資料、非公開の運用は書かないでください。
                    </p>
                  </ActionForm>
                </div>
              </details>

              {stage >= 2 && tierAtLeast(member.tier, 'platinum') ? (
                <details className="disclosure">
                  <summary>
                    背景情報・出典を{member.tier === 'diamond' ? '追加する' : '提案する'}
                  </summary>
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
                        <input
                          type="url"
                          name="sourceUrl"
                          className="input"
                          placeholder="https://"
                        />
                      </label>
                      <p className="hint">書き手が承認するまで公開されません。</p>
                    </ActionForm>
                  </div>
                </details>
              ) : null}
            </section>
          ) : null}

          {comments ? (
            <section
              aria-labelledby="comments-h"
              className="card mt-10 px-5 py-8 sm:px-10"
              lang="ja"
            >
              <h2 id="comments-h" className="mb-4 text-xl font-bold">
                コメント{' '}
                <span className="ml-1 text-base font-normal text-sub">
                  {comments.docs.length}件
                </span>
              </h2>
              {comments.docs.length === 0 ? (
                <p className="text-sub">まだコメントはありません。</p>
              ) : null}
              <ul>
                {comments.docs.map((c) => {
                  const mine =
                    member &&
                    c.member != null &&
                    String(typeof c.member === 'object' ? c.member.id : c.member) ===
                      String(member.id)
                  return (
                    <li key={c.id} className="border-b border-line py-5 last:border-b-0">
                      <p className="flex flex-wrap gap-x-4 text-[0.9375rem]">
                        <span className="font-bold">{c.authorName}</span>
                        <time className="text-sub tabular-nums">{formatDate(c.createdAt)}</time>
                      </p>
                      <p className="mt-1 leading-relaxed whitespace-pre-wrap">{c.body}</p>
                      {mine ? (
                        <div className="mt-3">
                          <ActionForm
                            action={deleteComment}
                            submitLabel="自分のコメントを削除"
                            resetOnSuccess={false}
                            quiet
                          >
                            <input type="hidden" name="commentId" value={c.id} />
                            <input type="hidden" name="path" value={path} />
                          </ActionForm>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
              {commentGate(member) === 'ok' ? (
                <div className="mt-6">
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
              ) : member && tierAtLeast(member.tier, 'platinum') ? (
                <div className="mt-6">
                  <DiscordLink member={member} next={path} result={discordResult} />
                </div>
              ) : (
                <p className="mt-4 text-[0.9375rem] text-sub">
                  コメントできるのは、Discordを連携して指定のサーバーに参加しているプラチナ以上の会員だけです。個別の相談には応じていません。
                </p>
              )}
            </section>
          ) : null}
        </div>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-h" className="section" lang={ui}>
          <div className="container-wide">
            <div className="section-head">
              <h2 id="related-h">
                {category ? ui18n.articlesIn(catName(category, ui)) : ui18n.otherPosts}
              </h2>
            </div>
            <PostList posts={related} lang={ui} />
            {category ? (
              <p className="mt-10 text-center">
                <Link href={categoryHref(category)} className="btn">
                  {ui18n.allIn(catName(category, ui))}
                </Link>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
    </article>
  )
}
