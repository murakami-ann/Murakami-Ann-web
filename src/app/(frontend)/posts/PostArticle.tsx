import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import type { ReactNode } from 'react'

import { RichText } from '@/components/RichText'
import { airacCycle, isStale } from '@/lib/airac'
import { categoryHref } from '@/lib/categories'
import { catLang, catName } from '@/lib/i18n'
import { getDict } from '@/lib/lang'
import { formatDate } from '@/lib/posts'
import type { Post } from '@/payload-types'

import { Breadcrumb } from '../Breadcrumb'
import { PageBand } from '../PageBand'
import { Badge } from '../PostList'

/**
 * 記事ページの見出し部分と本文部分。公開ページ（posts/[slug]）とプレビュー（preview/posts/[id]）で同じものを使う。
 */

/** 見出し（パンくず・タイトル・公開日・ペンネーム）。notice はタイトルの上に出す */
export const PostHead = async ({
  post,
  lang,
  notice,
}: {
  post: Post
  lang: 'ja' | 'en'
  notice?: ReactNode
}) => {
  const { lang: ui, t: ui18n } = await getDict()
  const author = typeof post.author === 'object' ? post.author : null
  const category = typeof post.category === 'object' ? post.category : null
  return (
    <PageBand lang={lang}>
      <Breadcrumb
        lang={ui}
        label={ui === 'en' ? 'Breadcrumb' : 'パンくず'}
        items={[
          { href: '/', label: ui18n.home },
          ...(category
            ? [
                {
                  href: categoryHref(category),
                  label: catName(category, ui),
                  lang: catLang(category, ui),
                },
              ]
            : []),
        ]}
      />
      {notice}
      <p className="mt-4 flex flex-wrap gap-1.5" lang={ui}>
        {post.visibility === 'members' ? <Badge>{ui18n.membersOnly}</Badge> : null}
      </p>
      <h1 className="page-title mt-3 max-w-[30em]">{post.title}</h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.9375rem] text-brown">
        {post.publishedAt ? (
          <time className="tabular-nums">{formatDate(post.publishedAt).replaceAll('-', '.')}</time>
        ) : null}
        {author ? <span>{author.penName}</span> : null}
      </p>
    </PageBand>
  )
}

/** 見出し画像・出典パネル・本文 */
export const PostBodyTop = ({ post, lang }: { post: Post; lang: 'ja' | 'en' }) => {
  const checked = post.checkedAt ? new Date(post.checkedAt) : null
  const airac = checked ? airacCycle(checked) : null
  const t =
    lang === 'en'
      ? {
          checked: 'Checked',
          sources: 'Sources',
          noSources: 'No sources listed.',
          stale: 'This article was last checked over a year ago. Information may be out of date.',
        }
      : {
          checked: '確認日',
          sources: '出典',
          noSources: '出典の記載はありません。',
          stale: '確認日から1年以上たっています。情報が古い可能性があります。',
        }
  const hero = post.heroImage && typeof post.heroImage === 'object' ? post.heroImage : null
  const heroUrl = hero ? hero.sizes?.wide?.url || hero.url : null

  return (
    <>
      {heroUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={heroUrl} alt={hero?.alt ?? ''} className="mb-10 w-full rounded-lg" />
      ) : null}

      {/* 出典パネル: 確認日とAIRACを大きく */}
      <section aria-label={t.sources} className="mb-10 rounded-lg border-2 border-brown/20">
        <dl className="grid grid-cols-2 divide-x divide-brown/20 bg-brown/5">
          <div className="px-5 py-3">
            <dt className="text-[0.8125rem] font-bold text-brown">{t.checked}</dt>
            <dd className="text-xl font-bold tabular-nums">
              {checked ? formatDate(post.checkedAt) : '—'}
            </dd>
          </div>
          <div className="px-5 py-3">
            <dt className="text-[0.8125rem] font-bold text-brown">AIRAC</dt>
            <dd className="text-xl font-bold tabular-nums">{airac?.ident ?? '—'}</dd>
          </div>
        </dl>
        <div className="border-t-2 border-brown/20 px-5 py-4 text-[0.9375rem]">
          <p className="text-[0.8125rem] font-bold text-brown">{t.sources}</p>
          {post.sources?.length ? (
            <ol className="mt-1 list-decimal space-y-1 pl-5 marker:font-bold marker:text-brown">
              {post.sources.map((s) => (
                <li key={s.id}>
                  {s.url ? (
                    <a
                      href={s.url}
                      rel="noopener noreferrer nofollow"
                      target="_blank"
                      className="link"
                    >
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                  {s.checkedAt ? (
                    <span className="ml-2 text-sm text-sub tabular-nums">
                      {formatDate(s.checkedAt)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-1 text-sub">{t.noSources}</p>
          )}
          {isStale(post.checkedAt) ? (
            <p role="note" className="caution mt-4">
              {t.stale}
            </p>
          ) : null}
        </div>
      </section>

      <RichText id="post-body" data={post.content as SerializedEditorState} />
    </>
  )
}
