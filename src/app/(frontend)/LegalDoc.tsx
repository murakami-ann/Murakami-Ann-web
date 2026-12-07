import { marked } from 'marked'

import { LEGAL_DRAFT, LEGAL_EFFECTIVE_DATE } from '@/content/legal'

/** 規約類の表示。本文は運営者が管理する固定の文章なので、HTMLとして描画してよい */
export const LegalDoc = ({ title, markdown }: { title: string; markdown: string }) => (
  <article className="wrap">
    <h1>{title}</h1>
    {LEGAL_DRAFT && process.env.NODE_ENV !== 'production' ? (
      <p className="callout-warn">これは案です。会員登録を公開する前に運営者が確定させてください。</p>
    ) : null}
    <p className="hint">制定日: {LEGAL_EFFECTIVE_DATE}</p>
    <div className="prose" dangerouslySetInnerHTML={{ __html: marked.parse(markdown, { async: false }) as string }} />
  </article>
)
