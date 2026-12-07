import { marked } from 'marked'

import { LEGAL_DRAFT, LEGAL_EFFECTIVE_DATE } from '@/content/legal'

/** 規約類の表示。本文は運営者が管理する固定の文章なので、HTMLとして描画してよい */
export const LegalDoc = ({ title, markdown }: { title: string; markdown: string }) => (
  <article className="mx-auto max-w-3xl px-4 sm:px-6">
    <header className="pt-12 pb-8">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 font-mono text-sm tabular-nums text-stone-500">制定日 {LEGAL_EFFECTIVE_DATE}</p>
    </header>
    {LEGAL_DRAFT && process.env.NODE_ENV !== 'production' ? (
      <p role="note" className="mb-8 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        これは案です。会員登録を公開する前に運営者が確定させてください。
      </p>
    ) : null}
    <div className="prose-murakami" dangerouslySetInnerHTML={{ __html: marked.parse(markdown, { async: false }) as string }} />
  </article>
)
