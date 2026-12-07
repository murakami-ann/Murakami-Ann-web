import { marked } from 'marked'

import { LEGAL_DRAFT, LEGAL_EFFECTIVE_DATE } from '@/content/legal'

/** 規約類の表示。本文は運営者が管理する固定の文章なので、HTMLとして描画してよい */
export const LegalDoc = ({ title, markdown }: { title: string; markdown: string }) => (
  <article className="mx-auto max-w-6xl px-4 sm:px-8">
    <header className="max-w-[40em] pt-14 pb-10">
      <h1 className="page-title">{title}</h1>
      <p className="mt-3 text-sm text-muted">
        制定日 <span className="figures text-base text-ink">{LEGAL_EFFECTIVE_DATE}</span>
      </p>
    </header>
    {LEGAL_DRAFT && process.env.NODE_ENV !== 'production' ? (
      <p role="note" className="caution mb-10 max-w-[40em]">
        これは案です。会員登録を公開する前に運営者が確定させてください。
      </p>
    ) : null}
    <div className="prose-murakami" dangerouslySetInnerHTML={{ __html: marked.parse(markdown, { async: false }) as string }} />
  </article>
)
