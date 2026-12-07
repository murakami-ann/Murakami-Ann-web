import { marked } from 'marked'

import { LEGAL_DRAFT, LEGAL_EFFECTIVE_DATE } from '@/content/legal'

import { PageBand } from './PageBand'

/** 規約類の表示。本文は運営者が管理する固定の文章なので、HTMLとして描画してよい */
export const LegalDoc = ({ title, markdown }: { title: string; markdown: string }) => (
  <article lang="ja" data-ja-only>
    <PageBand>
      <h1 className="page-title">{title}</h1>
      <p className="mt-3 text-sm text-brown">制定日 {LEGAL_EFFECTIVE_DATE}</p>
    </PageBand>
    <div className="section section-paper pt-10 sm:pt-14">
      <div className="mx-auto max-w-[860px] px-5">
        <div className="card px-5 py-8 sm:px-12 sm:py-12">
          {LEGAL_DRAFT && process.env.NODE_ENV !== 'production' ? (
            <p role="note" className="caution mb-10">
              これは案です。会員登録を公開する前に運営者が確定させてください。
            </p>
          ) : null}
          <div className="prose-murakami" dangerouslySetInnerHTML={{ __html: marked.parse(markdown, { async: false }) as string }} />
        </div>
      </div>
    </div>
  </article>
)
