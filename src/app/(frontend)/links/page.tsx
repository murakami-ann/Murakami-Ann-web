import type { Metadata } from 'next'

import { getDict } from '@/lib/lang'
import { getViewer } from '@/lib/viewer'

import { Breadcrumb } from '../Breadcrumb'
import { EmptyState } from '../PostList'
import { PageBand } from '../PageBand'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict()
  return { title: t.linksTitle }
}

/** 関連リンク。運営側が管理画面（運営 › 関連リンク）で「リンク一覧」ごとに編集する。外部リンクは別タブで開く */
export default async function LinksPage() {
  const { payload } = await getViewer()
  const { lang, t } = await getDict()
  const data = await payload.findGlobal({ slug: 'relatedLinks', depth: 0 })
  const groups = (data.lists ?? []).filter((g) => g.links?.length)

  return (
    <>
      <PageBand>
        <Breadcrumb lang={lang} label={lang === 'en' ? 'Breadcrumb' : 'パンくず'} items={[{ href: '/', label: t.home }]} />
        <h1 className="page-title mt-4">{t.linksTitle}</h1>
        <p className="mt-3 max-w-[40em] text-brown">{t.linksIntro}</p>
      </PageBand>
      <section className="section section-paper">
        <div className="mx-auto grid max-w-[860px] gap-12 px-5">
          {groups.length === 0 ? <EmptyState title={t.linksEmpty} /> : null}
          {groups.map((g) => (
            <section key={g.id ?? g.title} aria-labelledby={`g-${g.id}`}>
              <h2
                id={`g-${g.id}`}
                lang={lang === 'en' && !g.titleEn ? 'ja' : undefined}
                className="mb-4 border-l-[6px] border-brown pl-3 text-xl font-bold"
              >
                {lang === 'en' && g.titleEn ? g.titleEn : g.title}
              </h2>
              {(lang === 'en' ? g.descriptionEn : g.description) ? (
                <p className="-mt-1 mb-4 text-[0.9375rem] text-sub">{lang === 'en' ? g.descriptionEn : g.description}</p>
              ) : null}
              <ul className="grid gap-3">
                {(g.links ?? []).map((l) => {
                  const label = lang === 'en' && l.labelEn ? l.labelEn : l.label
                  const note = lang === 'en' ? l.noteEn : l.note
                  return (
                    <li key={l.id ?? l.url}>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card group flex flex-col gap-1 px-5 py-4 transition-shadow hover:shadow-[0_6px_24px_rgb(57_30_11/0.14)] sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                      >
                        <span className="min-w-0">
                          <span className="block font-bold text-brown group-hover:underline">{label}</span>
                          {note ? <span className="mt-0.5 block text-sm text-sub">{note}</span> : null}
                        </span>
                        <span className="shrink-0 text-[0.8125rem] break-all text-sub">
                          {l.url.replace(/^https:\/\//, '').replace(/\/$/, '')}
                          <span aria-hidden> ↗</span>
                          <span className="sr-only">（{t.external}）</span>
                        </span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </>
  )
}
